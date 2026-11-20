import { nativeLnzFurAllocationView, nativeLnzFurAllocationOwner } from "./native-lnz-fur-storage.js";

// Fur finish46bab0, marking filters46bc50/46be10 and reached vector helpers.
// Complete original-byte evidence: tests/petz/test_native_lnz_fur_finish.py.
//
// finish(fur) uses the live 0xb0 receiver. field0 is its owner LnZ; field4 is
// ten area DWORDs, field2c the fifteen-entry group map. All integer backing is
// Int32Array. Vectors use {field0:backing,field4:count,field8:capacity}; field68
// stores two DWORDs per pair (area,ball), field94/a0 one DWORD per ball.
// field80 backs an Array of 0x38 marking records: field4/10 input/output ball
// vectors, field1c/28 input/output three-DWORD vectors (ball,paint,flag+padding),
// field0 type, field34 color. The third DWORD's upper24 bits remain live.
//
// Required only when reached, synchronous with this=world:
// allocateNativePetConstruction(bytes) -> real Uint8Array/Int32Array or null;
// freeNativePetConstruction(allocation). A zero-size allocation still occurs
// on shrink-to-zero. Pointer/capacity stores and all completed writes survive
// failure. There is no exception catch, RNG, rollback, or synthesized backing.
// The native519180 destructor is an actual RET8. Missing/out-of-range backing
// fails at its first reached access, including native negative-index cases.
const fail = name => { throw new Error(`Native LnZ fur finish requires ${name}.`); };
const signed = value => {
  if (!Number.isInteger(value) || value < -2147483648 || value > 2147483647) fail("signed DWORD");
  return value;
};
const record = value => {
  if (!value || typeof value !== "object" || Array.isArray(value) || ArrayBuffer.isView(value)) fail("live record");
  return value;
};
const pointer = value => {
  if (value === undefined || typeof value === "boolean") fail("explicit pointer or null");
  return value;
};
const nil = value => value === null || value === 0;
function slot(values, index) {
  index = (Math.imul(index, 4) >>> 0) / 4;
  if (!(values instanceof Int32Array) || index >= values.length) fail(`DWORD backing[${index}]`);
  return index;
}
const read = (values, index) => values[slot(values, index)];
const write = (values, index, value) => { values[slot(values, index)] = value; };
function row(values, index, stride) {
  index = (Math.imul(index, stride) >>> 0) / stride;
  if (!Array.isArray(values) || !Number.isInteger(index) || index >= values.length) fail(`record backing[${index}]`);
  return record(values[index]);
}
const band = value => value >= 10 && value < 150;
const normalized = value => band(value) ? (Math.trunc((value - 10) / 10) + 1) * 10 : value;

export function createNativeLnzFurFinish(world) {
  function call(name, ...args) {
    if (typeof world?.[name] !== "function") fail(name);
    const value = world[name](...args);
    if (value && typeof value.then === "function") fail(`synchronous ${name}`);
    return value;
  }
  function initialize(backing, first, count, width) {
    const words = width === 1 ? count >>> 0 : Math.imul(count, 12) >>> 2;
    for (let word = 0; word < words; word++) write(backing, first + word, 0);
    if (width === 3) {
      for (let entry = 0; entry < (count >>> 0); entry++) {
        write(backing, first + entry * 3, -1);
        write(backing, first + entry * 3 + 1, -1);
        // The earlier memset already cleared the complete flag/padding DWORD.
        write(backing, first + entry * 3 + 2, read(backing, first + entry * 3 + 2) & ~255);
      }
    }
  }
  function reallocate(vector, capacity, width) {
    const old = pointer(vector.field0);
    vector.field8 = capacity;
    const allocation = nativeLnzFurAllocationView(pointer(call("allocateNativePetConstruction", Math.imul(capacity, width * 4) >>> 0)), "ints");
    const count = signed(vector.field4);
    vector.field0 = allocation;
    initialize(allocation, 0, count, width);
    const copyCount = signed(vector.field4), destination = pointer(vector.field0);
    for (let entry = 0; entry < copyCount; entry++) {
      for (let word = 0; word < width; word++) {
        const offset = entry * width + word;
        write(destination, offset, read(old, offset));
      }
    }
    if (!nil(old)) call("freeNativePetConstruction", nativeLnzFurAllocationOwner(old));
  }
  function reserve(vector, requested, width) {
    const capacity = signed(vector.field8);
    if (requested > capacity) reallocate(vector, Math.max(1, capacity << 1, requested), width);
  }
  function append(vector, values) {
    const width = values.length;
    const requested = (signed(vector.field4) + 1) | 0;
    if (width === 1) {
      // The caller tests capacity, then42e0b0 rereads it for growth.
      if (requested > signed(vector.field8)) reallocate(vector, Math.max(1, signed(vector.field8) << 1, requested), 1);
    } else reserve(vector, requested, width);
    const count = (signed(vector.field4) + 1) | 0;
    // DWORD append captures its destination before publishing count; the
    // triple append reloads its pointer after that store (46bf33/46bf39).
    let backing;
    if (width === 1) backing = pointer(vector.field0);
    vector.field4 = count;
    if (width === 3) backing = pointer(vector.field0);
    const offset = Math.imul(count - 1, width);
    initialize(backing, offset, 1, width);
    for (let word = 0; word < width; word++) write(backing, offset + word, values[word]);
  }
  function shrink(vector, width) {
    const count = signed(vector.field4);
    if (count < signed(vector.field8)) reallocate(vector, count, width);
  }
  function resize(vector, total, clear) {
    reserve(vector, total, 1);
    const count = signed(vector.field4);
    if (total > count) initialize(pointer(vector.field0), count, (total - count) | 0, 1);
    // Shrinking invokes only the verified empty519180 destructor.
    const backing = pointer(vector.field0);
    vector.field4 = total;
    if (clear) initialize(pointer(vector.field0), 0, signed(vector.field4), 1);
    else for (let i = 0; i < total; i++) write(backing, i, -1);
  }
  function explicitArea(fur, ball) {
    const vector = record(fur.field68), count = signed(vector.field4);
    if (count > 0) {
      const backing = pointer(vector.field0);
      for (let i = 0; i < count; i++) if (read(backing, i * 2 + 1) === ball) return read(backing, i * 2);
    }
    return -1;
  }
  const referenceBall = (fur, ball) => {
    const group = read(record(fur.field94).field0, ball);
    return read(fur.field4, Math.imul((group - 14) | 0, 2));
  };
  function filterBalls(fur, index) {
    const marking = row(record(fur.field80).field0, index, 0x38);
    const output = record(marking.field10);
    marking.field34 = -1; output.field4 = 0;
    const input = record(marking.field4);
    for (let i = 0; i < signed(input.field4); i++) {
      const ball = read(input.field0, i);
      const group = read(record(fur.field94).field0, ball), owner = record(fur.field0);
      const ref = read(fur.field4, Math.imul((group - 14) | 0, 2));
      const base = normalized(read(owner.fielddfd4, ref));
      const color = read(record(fur.field0).fielddfd4, ball);
      if (base === color || (band(base) && band(color) && Math.trunc((base - 10) / 10) === Math.trunc((color - 10) / 10))) {
        write(record(fur.fielda0).field0, ball, -1);
      } else {
        marking.field34 = normalized(read(record(fur.field0).fielddfd4, ball));
        append(output, [ball]);
      }
    }
    shrink(output, 1);
  }
  function filterPaints(fur, index) {
    const marking = row(record(fur.field80).field0, index, 0x38), output = record(marking.field28);
    output.field4 = 0;
    const input = record(marking.field1c);
    for (let i = 0; i < signed(input.field4); i++) {
      const backing = pointer(input.field0), owner = record(fur.field0);
      const ball = read(backing, i * 3), paintIndex = read(backing, i * 3 + 1);
      let flags = read(backing, i * 3 + 2);
      const paints = record(row(owner.field8dc, ball, 0x14).field8);
      if (signed(paints.field4) <= paintIndex) continue;
      const paint = row(paints.field0, paintIndex, 0x90), color = normalized(signed(paint.field38));
      let base = -1;
      if (signed(paint.field48) >= 0) base = normalized(read(owner.fielddfd4, referenceBall(fur, ball)));
      if (signed(marking.field34) < 0 && color !== base) marking.field34 = color;
      if (color !== signed(marking.field34)) flags = (flags & ~255) | 1;
      append(output, [ball, paintIndex, flags]);
    }
    if (signed(marking.field0) === 1 && signed(record(marking.field10).field4) <= 0) output.field4 = 0;
    shrink(output, 3);
  }
  function finish(fur) {
    record(fur);
    let owner = record(fur.field0);
    resize(record(fur.field94), (signed(owner.fieldc) + signed(owner.field8)) | 0, true);
    owner = record(fur.field0);
    resize(record(fur.fielda0), (signed(owner.fieldc) + signed(owner.field8)) | 0, false);
    const groups = record(fur.field94);
    for (let ball = 0; ball < signed(groups.field4); ball++) {
      const group = read(record(fur.field0).fieldf7d4, ball);
      let area = explicitArea(fur, ball);
      if (group >= 0) {
        const mapped = read(fur.field2c, group);
        if (mapped >= 0) area = mapped;
        else if (area < 0) area = 0;
      }
      write(groups.field0, ball, (area + 14) | 0);
    }
    const markings = record(fur.field80), membership = record(fur.fielda0);
    for (let index = 0; index < signed(markings.field4); index++) {
      const marking = row(markings.field0, index, 0x38), input = record(marking.field4);
      for (let i = 0; i < signed(input.field4); i++) {
        const backing = input.field0, destination = membership.field0;
        write(destination, read(backing, i), index);
      }
    }
    if (fur.fieldac instanceof Uint8Array) {
      if (fur.fieldac.length === 0) fail("flag byte backing");
      fur.fieldac[0] = 1;
    } else fur.fieldac = 1;
    for (let index = 0; index < signed(markings.field4); index++) {
      filterBalls(fur, index); filterPaints(fur, index);
    }
  }
  return Object.freeze({ finish });
}
