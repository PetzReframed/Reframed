import { createNativeLnzInputStream } from "./native-lnz-texture-row.js";
import { readNativeLnzDouble } from "./native-lnz-float-stream.js";
import { nativeDefinitionColor } from "./color-state.js";
import { nativeRuntimeMemoryFor } from "../shared/native-runtime-memory.js";

// Selected Linez47122c..471395 and Paint Ballz471d17..4720e2, with scanners,
// adjacency472dd0, paint474230/474dd0 and vector42c6f0/42ca90/4744e0.
// Line backing is the existing512*10 Int32Array at37d4/87d4. Adjacency IDs
// are BYTES, including wrapping past255 and writes into the following fields.
// Bounds fail at the supplied allocation, not a guessed per-ball list limit.
// Paint vectors are field8dc[ball].field8: {field0:storage,field4:count,field8:capacity}.
// allocateNativePetConstruction(bytes) supplies raw Uint8Array bytes or
// createNativeLnzPaintStorage's owned Array; freeNativePetConstruction releases
// that exact allocation identity, including malloc0.
// getNativeLnzPaintColorScratch() supplies28 actual writable bytes for474230's
// stack XColor:459820 writes six DWORDs and byte24; padding25..27 is copied,
// never assigned a guessed value. The scratch must outlive the synchronous call.
// getNativeLnzParserLocale() must return"C"; nextLine(section) is433050.
// All services are synchronous, this=world. No replacement backing/rollback.
// loadPaintBallz's optional third argument is the actual inherited parent
// scratch DWORD. In470570 it is the terminal whisker-loop index:471c97 clears
// [esp+10],471cdd updates it, and471d7b passes that same cell to >>int.
// Direct calls without that value fail if their first extraction leaves it
// unread; successful reads persist across rows.
// readLine(DataView,stream,flag,thickness) [472a80] and readPaint(DataView,stream)
// [474230] also serve clothing. They operate on the supplied live scratch/record,
// do not initialize unrelated bytes, and leave stream ownership with the caller.
const fail = name => { throw new Error(`Native LnZ lines/paint requires ${name}.`); };
const signed = value => {
  if (!Number.isInteger(value) || value < -0x80000000 || value > 0x7fffffff) fail("signed DWORD");
  return value;
};
const record = value => {
  if (!value || typeof value !== "object" || Array.isArray(value)) fail("live record");
  return value;
};
const nil = value => value === null || value === 0;
const bounded = index => {
  if (!Number.isSafeInteger(index) || index < 0) fail("nonnegative record index");
};
function view(bytes) {
  if (!(bytes instanceof Uint8Array)) fail("actual byte backing");
  return new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
}

// Layout adapter over caller-owned allocation bytes. It does not initialize them.
export function createNativeLnzPaintStorage(backing) {
  if (!(backing instanceof Uint8Array) || backing.length % 0x90) fail("0x90-stride paint allocation");
  const storage = [];
  const memory = nativeRuntimeMemoryFor(backing);
  Object.defineProperty(storage, "backing", { value: backing });
  for (let offset = 0; offset < backing.length; offset += 0x90) {
    const bytes = backing.subarray(offset, offset + 0x90), data = view(bytes), row = { backing: bytes };
    for (let field = 0; field < 0x90; field += 4) {
      Object.defineProperty(row, `field${field.toString(16)}`, { enumerable: true,
        get: () => { memory?.bytes(backing); return data.getInt32(field, true); },
        set: value => { memory?.bytes(backing); data.setInt32(field, signed(value), true); } });
    }
    storage.push(row);
  }
  if (memory) memory.bindView(storage, backing);
  return storage;
}
function paint(storage, index) {
  bounded(index);
  if (storage instanceof Uint8Array) {
    if ((index + 1) * 0x90 > storage.length) fail("allocated paint record");
    return new DataView(storage.buffer, storage.byteOffset + index * 0x90, 0x90);
  }
  if (!Array.isArray(storage) || index >= storage.length) fail("allocated paint record");
  const backing = record(storage[index]).backing;
  if (!(backing instanceof Uint8Array) || backing.length !== 0x90) fail("live0x90 paint backing");
  return view(backing);
}
function dword(data, offset) {
  return { get value() { return data.getInt32(offset, true); },
    set value(value) { data.setInt32(offset, value, true); } };
}

//474495..4744d3 keeps every intermediate in x87 registers. The startup
// control word selects53 significand bits but retains the extended exponent
// range. Represent finite positive values as m*2**e,1<=m<2; each arithmetic
// operation still rounds once to53 bits. A final subnormal qword store rounds
// a second time, independently of the register multiply's53-bit result.
export function normalizedDirection(x, y, z) {
  if (![x, y, z].every(Number.isFinite) || (x === 0 && y === 0 && z === 0)) {
    const inverse = 1 / Math.sqrt((x * x + y * y) + z * z);
    return [inverse * x, inverse * y, inverse * z];
  }
  const bits = new DataView(new ArrayBuffer(8));
  const normalize = (m, e) => m >= 2 ? { m: m / 2, e: e + 1 } :
    m < 1 && m !== 0 ? { m: m * 2, e: e - 1 } : { m, e };
  const parts = value => {
    const magnitude = Math.abs(value);
    if (magnitude === 0) return { m: 0, e: 0 };
    bits.setFloat64(0, magnitude, true);
    let exponent = (bits.getUint32(4, true) >>> 20) & 2047;
    if (exponent === 0) {
      // Exact scaling normalizes even the smallest binary64 subnormal.
      bits.setFloat64(0, magnitude * 2 ** 52, true);
      exponent = ((bits.getUint32(4, true) >>> 20) & 2047) - 52;
    }
    bits.setUint32(4, (bits.getUint32(4, true) & 0xfffff) | 0x3ff00000, true);
    return { m: bits.getFloat64(0, true), e: exponent - 1023 };
  };
  const multiply = (a, b) => a.m === 0 || b.m === 0 ? { m: 0, e: 0 } :
    normalize(a.m * b.m, a.e + b.e);
  const add = (a, b) => {
    if (a.m === 0) return b;
    if (b.m === 0) return a;
    if (a.e < b.e) [a, b] = [b, a];
    // Beyond53 exponent bits the smaller positive addend is strictly below
    // half an ULP of a. At exactly53 bits, retain ties for nearest-even.
    return a.e - b.e > 53 ? a : normalize(a.m + b.m * 2 ** (b.e - a.e), a.e);
  };
  const store = value => {
    if (value.m === 0) return 0;
    if (value.e >= -1022) return value.m * 2 ** value.e;
    bits.setFloat64(0, value.m, true);
    const significand = (bits.getBigUint64(0, true) & ((1n << 52n) - 1n)) | (1n << 52n);
    const shift = BigInt(-1022 - value.e);
    const whole = significand >> shift, remainder = significand - (whole << shift);
    const half = 1n << (shift - 1n);
    const rounded = whole + BigInt(remainder > half || (remainder === half && (whole & 1n) !== 0n));
    return Number(rounded) * Number.MIN_VALUE;
  };
  const values = [x, y, z].map(parts);
  const sum = add(add(multiply(values[0], values[0]), multiply(values[1], values[1])), multiply(values[2], values[2]));
  const odd = sum.e & 1;
  const root = normalize(Math.sqrt(sum.m * (odd ? 2 : 1)), (sum.e - odd) / 2);
  const inverse = normalize(1 / root.m, -root.e);
  return values.map((value, index) => {
    const result = store(multiply(value, inverse));
    return [x, y, z][index] < 0 || Object.is([x, y, z][index], -0) ? -result : result;
  });
}

export function createNativeLnzLinesPaint(world, { nextLine }) {
  const call = (name, ...args) => {
    if (typeof world?.[name] !== "function") fail(name);
    const result = world[name].call(world, ...args);
    if (result && typeof result.then === "function") fail(`synchronous ${name}`);
    return result;
  };
  const line = section => {
    if (typeof nextLine !== "function") fail("nextLine");
    const value = nextLine.call(world, section);
    if (value && typeof value.then === "function") fail("synchronous nextLine");
    return value;
  };
  const streamFor = bytes => {
    if (call("getNativeLnzParserLocale") !== "C") fail("explicit C locale");
    return createNativeLnzInputStream(bytes);
  };
  function lineView(lnz, field) {
    const values = lnz[field];
    if (!(values instanceof Int32Array) || values.length < 512 * 10) fail(`${field}512*40-byte backing`);
    return new DataView(values.buffer, values.byteOffset, 512 * 40);
  }
  function address(data, offset, width) {
    if (!Number.isInteger(offset) || offset < 0 || offset + width > data.byteLength) fail("native backing access");
    return offset;
  }
  function readLine(data, stream, flag, thickness) {
    data.setInt32(0x14, -1, true); data.setInt32(0x18, 244, true);
    data.setInt32(8, 0, true); data.setInt32(0x1c, 244, true);
    data.setInt32(0xc, thickness, true); data.setInt32(0x10, thickness, true);
    const options = { outline: -2, flag: -1 };
    for (const offset of [0, 4, 8, 0x14, 0x18, 0x1c, 0xc, 0x10]) {
      stream.integer(dword(data, offset)); stream.skipComma();
    }
    stream.integer(options, "outline"); stream.skipComma(); stream.integer(options, "flag");
    let outline = options.outline;
    if (outline === -2) outline = data.getInt32(0x18, true) === -1 && data.getInt32(0x1c, true) === -1 ? -1 : 0;
    data.setInt32(0x20, outline, true);
    data.setUint8(0x24, options.flag === -1 ? flag : Number(options.flag !== 0));
    for (const offset of [0x14, 0x18, 0x1c]) data.setInt32(offset, nativeDefinitionColor(data.getInt32(offset, true)), true);
  }
  function addLine(adjacency, row, index) {
    for (const offset of [0, 4]) {
      const start = Math.imul(row.getInt32(offset, true), 40);
      const count = adjacency.getInt32(address(adjacency, start, 4), true);
      adjacency.setUint8(address(adjacency, (start + count + 4) | 0, 1), index & 255);
      adjacency.setInt32(start, (adjacency.getInt32(start, true) + 1) | 0, true);
    }
    if (row.getUint8(0x24)) {
      for (const offset of [0, 4]) adjacency.setUint8(address(adjacency, (Math.imul(row.getInt32(offset, true), 40) + 36) | 0, 1), 1);
    }
    for (const offset of [0, 4]) adjacency.setUint8(address(adjacency, (Math.imul(row.getInt32(offset, true), 40) + 37) | 0, 1), 0);
  }
  function loadLinez(lnz, section, lineThickness) {
    lnz.field37cc = 0; lnz.field37d0 = 0;
    const rows = lineView(lnz, "field37d4");
    for (let i = 0; i < 5120; i++) rows.setInt32(i * 4, 0, true);
    const adjacency = lineView(lnz, "field87d4");
    for (let i = 0; i < 5120; i++) adjacency.setInt32(i * 4, 0, true);
    let count = 0;
    for (let bytes = line(section); bytes !== null; bytes = line(section)) {
      const stream = streamFor(bytes);
      try {
        const offset = address(rows, Math.imul(count, 40), 40);
        const row = new DataView(rows.buffer, rows.byteOffset + offset, 40);
        readLine(row, stream, Number(signed(lnz.field3220) === 0), signed(lineThickness));
        const omitted = index => {
          if (!(lnz.field35cc instanceof Uint8Array) || index < 0 || index >= lnz.field35cc.length || index >= 512) fail("omission byte backing");
          return lnz.field35cc[index] !== 0;
        };
        if (!omitted(row.getInt32(0, true)) && !omitted(row.getInt32(4, true))) {
          addLine(adjacency, row, count); count = (count + 1) | 0;
        }
        // Rejected endpoints only reach the original diagnostic RET4098f0.
      } finally { stream.destroy(); }
    }
    lnz.field37cc = count; lnz.field37d0 = count;
  }
  function appendAdjacency(lnz, index) {
    const rows = lineView(lnz, "field37d4"), adjacency = lineView(lnz, "field87d4");
    const offset = address(rows, Math.imul(signed(index), 40), 40);
    addLine(adjacency, new DataView(rows.buffer, rows.byteOffset + offset, 40), index);
  }
  //472e60 clears all512 adjacency records, then uses the live total line count.
  function rebuildLines(lnz) {
    const adjacency = lineView(lnz, "field87d4");
    for (let i = 0; i < 5120; i++) adjacency.setInt32(i * 4, 0, true);
    for (let index = 0; index < signed(lnz.field37d0); index++) {
      const rows = lineView(lnz, "field37d4"), offset = address(rows, Math.imul(index, 40), 4);
      if (rows.getInt32(offset, true) >= 0) appendAdjacency(lnz, index);
    }
  }
  function constructPaint(data) {
    for (const offset of [0x4c, 0x58, 0x5c, 0x60, 0x6c, 0x70, 0x74, 0x78, 0x7c, 0x80, 0x84, 0x88]) data.setInt32(offset, 0, true);
    data.setInt32(0x50, 244, true); data.setInt32(0x54, 244, true);
    data.setUint8(0x64, 0); data.setInt32(0x68, -1, true);
  }
  function initializePaint(storage, count) {
    if (count < 0) fail("nonnegative paint initialization count (native unsigned byte span)");
    for (let index = 0; index < count; index++) {
      const row = paint(storage, index);
      for (let offset = 0; offset < 0x90; offset += 4) row.setUint32(offset, 0, true);
    }
    for (let index = 0; index < count; index++) constructPaint(paint(storage, index));
  }
  function copyPaint(to, from) {
    for (let offset = 0; offset < 0x44; offset += 4) to.setUint32(offset, from.getUint32(offset, true), true);
    to.setUint8(0x44, from.getUint8(0x44));
    to.setUint32(0x48, from.getUint32(0x48, true), true);
    for (let offset = 0x4c; offset <= 0x68; offset += 4) to.setUint32(offset, from.getUint32(offset, true), true);
    for (const offset of [0x6c, 0x74, 0x70, 0x78, 0x7c, 0x80, 0x84, 0x88]) to.setUint32(offset, from.getUint32(offset, true), true);
  }
  function resize(vector, capacity) {
    const previous = vector.field0;
    vector.field8 = capacity;
    const raw = call("allocateNativePetConstruction", Math.imul(capacity, 0x90) >>> 0);
    const allocation = nativeRuntimeMemoryFor(raw) ? createNativeLnzPaintStorage(raw) : raw;
    const initializedCount = signed(vector.field4);
    vector.field0 = allocation;
    initializePaint(allocation, initializedCount);
    const count = signed(vector.field4), destination = vector.field0;
    for (let index = 0; index < count; index++) copyPaint(paint(destination, index), paint(previous, index));
    if (!nil(previous)) call("freeNativePetConstruction", previous);
  }
  function readPaint(data, stream) {
    data.setInt32(0x3c, 0, true); data.setInt32(0x40, 0, true);
    data.setInt32(0x1c, -1, true); data.setInt32(0x24, -1, true);
    data.setUint8(0x44, 1); data.setInt32(0x48, -1, true);
    const scratch = call("getNativeLnzPaintColorScratch");
    if (!(scratch instanceof Uint8Array) || scratch.length < 28) fail("28-byte paint color scratch backing");
    const color = view(scratch);
    for (let offset = 0; offset < 24; offset += 4) color.setInt32(offset, offset === 4 || offset === 8 ? 244 : 0, true);
    color.setUint8(24, 0);
    for (let offset = 0; offset < 28; offset += 4) data.setUint32(0x4c + offset, color.getUint32(offset, true), true);
    data.setInt32(0x68, -1, true);
    for (let offset = 0x6c; offset <= 0x88; offset += 4) data.setInt32(offset, 0, true);
    for (const offset of [0x30, 0x2c, 0x28]) data.setInt32(offset, 0, true);
    stream.integer(dword(data, 0x18)); stream.skipComma();
    for (const offset of [0, 8, 0x10]) { readNativeLnzDouble(stream, data, offset); stream.skipComma(); }
    for (const offset of [0x38, 0x54, 0x58, 0x68, 0x48, 0x34]) {
      stream.integer(dword(data, offset)); stream.skipComma();
    }
    stream.whitespace();
    if (!(stream.state & 1)) {
      const project = { value: data.getUint8(0x44) };
      stream.integer(project); stream.skipComma(); data.setUint8(0x44, Number(project.value !== 0));
    }
    for (const offset of [0x38, 0x54]) data.setInt32(offset, nativeDefinitionColor(data.getInt32(offset, true)), true);
    data.setInt32(0x50, data.getInt32(0x38, true), true);
    if ([-1, -4, -3].includes(data.getInt32(0x68, true))) data.setInt32(0x54, -1, true);
    const x = data.getFloat64(0, true), y = data.getFloat64(8, true), z = data.getFloat64(0x10, true);
    const direction = normalizedDirection(x, y, z);
    for (const [index, offset] of [0, 8, 0x10].entries()) {
      const normalized = direction[index];
      if (Number.isNaN(normalized)) {
        data.setUint32(offset, 0, true); data.setUint32(offset + 4, 0xfff80000, true);
      } else data.setFloat64(offset, normalized, true);
    }
  }
  function loadPaintBallz(lnz, section, initialParent) {
    const scratch = initialParent === undefined ? {} : { parent: signed(initialParent) };
    const row = index => {
      bounded(index);
      if (!Array.isArray(lnz.field8dc) || index >= 512 || index >= lnz.field8dc.length) fail("512 paint parent rows");
      return record(lnz.field8dc[index]);
    };
    for (let bytes = line(section); bytes !== null; bytes = line(section)) {
      const stream = streamFor(bytes);
      try {
        stream.integer(scratch, "parent"); stream.skipComma();
        if (scratch.parent === undefined) fail("initialized paint parent scratch DWORD");
        const vector = record(row(signed(scratch.parent)).field8);
        const needed = (signed(vector.field4) + 1) | 0, capacity = signed(vector.field8);
        if (needed > capacity) resize(vector, Math.max(needed, (capacity * 2) | 0, 1));
        const count = (signed(vector.field4) + 1) | 0;
        vector.field4 = count;
        const data = paint(vector.field0, count - 1);
        for (let offset = 0; offset < 0x90; offset += 4) data.setUint32(offset, 0, true);
        constructPaint(data); readPaint(data, stream);
        const texture = data.getInt32(0x34, true);
        if (texture >= 0 && signed(lnz.field14) <= 1) data.setInt32(0x34, signed(row(texture).field0), true);
      } finally { stream.destroy(); }
    }
    for (let index = 0; index < 512; index++) {
      const vector = record(row(index).field8), count = signed(vector.field4);
      if (count < signed(vector.field8)) resize(vector, count);
    }
  }
  //46e430 traverses all512 parent rows backwards, preserving unused padding.
  function copyRows(destination, source) {
    for (let index = 511; index >= 0; index--) {
      const from = record(source.field8dc?.[index]), to = record(destination.field8dc?.[index]);
      to.field0 = signed(from.field0);
      to.field4 = signed(from.field4) & 255;
      const input = record(from.field8), output = record(to.field8), count = signed(input.field4);
      const capacity = signed(output.field8);
      if (count > capacity) resize(output, Math.max(count, capacity << 1, 1));
      const previous = signed(output.field4);
      if (count > previous) {
        //42ca90 memsets the whole new tail before running constructors.
        const storage = output.field0;
        for (let i = previous; i < count; i++) for (let offset = 0; offset < 0x90; offset += 4) paint(storage, i).setUint32(offset, 0, true);
        for (let i = previous; i < count; i++) constructPaint(paint(storage, i));
      }
      output.field4 = count;
      const sourceStorage = input.field0, destinationStorage = output.field0;
      for (let i = 0; i < count; i++) copyPaint(paint(destinationStorage, i), paint(sourceStorage, i));
    }
  }
  return { loadLinez, loadPaintBallz, readLine, readPaint, copyRows, addLine: appendAdjacency, rebuildLines };
}
