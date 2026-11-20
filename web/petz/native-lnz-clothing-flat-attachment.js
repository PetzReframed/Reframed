import { createNativeLnzClothingConstruction, createNativeLnzClothingRecordStorage,
  nativeLnzClothingPointerView } from "./native-lnz-clothing-construction.js";
import { createNativeLnzLinesPaint } from "./native-lnz-lines-paint.js";
import { nativeLnzAddedDefinition } from "./native-lnz-added-storage.js";
import { nativeRuntimeMemoryFor } from "../shared/native-runtime-memory.js";

// Flat virtual+10 attachment4275a0..427bd9 and+14 detachment427be0..427e3f.
// record.fieldc8 is the live Ballz receiver; its fieldc.field184 is captured
// once as the LnZ. Container attachment owns bindings and texture clones.
// Scalars/geometry alias the actual LnZ arrays; no replacement state is made.
// Temporary base-ball map and copied part paint vectors use the shared malloc
// owner. Only integer nativeCode exceptions unwind completed local owners.
//4098f0 diagnostic calls are verified RET, not required platform services.
const fail = name => { throw new Error(`Native flat clothing attachment requires ${name}.`); };
const nil = value => value === null || value === 0;
const key = offset => `field${offset.toString(16)}`;
const signed = value => {
  if (!Number.isInteger(value) || value < -2147483648 || value > 2147483647) fail("signed DWORD");
  return value;
};
// A shared-heap XBallz pointer resolves to its allocation, decorated in place
// with the record's fields (453920 storage); other byte arrays are not records.
const record = value => {
  if (!value || typeof value !== "object" || Array.isArray(value) ||
    (ArrayBuffer.isView(value) && !(nativeRuntimeMemoryFor(value) && value.backing instanceof Uint8Array))) fail("live record");
  return value;
};
function index(array, offset, Type = Int32Array) {
  if (!(array instanceof Type) || !Number.isSafeInteger(offset) || offset < 0 || offset >= array.length) fail("actual indexed backing");
  return offset;
}
const read = (array, offset) => signed(array[index(array, offset)]);
const write = (array, offset, value) => { array[index(array, offset)] = signed(value); };
const fields = [0xd7d4, 0xdfd4, 0xe7d4, 0x1ca70, 0xefd4, 0x1d270, 0xf7d4];

export function createNativeLnzFlatClothingAttachment(world) {
  const clothing = createNativeLnzClothingConstruction(world), lines = createNativeLnzLinesPaint(world, {});
  function call(name, ...args) {
    if (typeof world?.[name] !== "function") fail(name);
    const result = world[name].call(world, ...args);
    if (result && typeof result.then === "function") fail(`synchronous ${name}`);
    return result;
  }
  const free = pointer => { if (!nil(pointer)) call("freeNativePetConstruction", pointer); };
  const part = (owner, offset, i) => clothing.vectorEntry(owner, offset, "part", i);
  const parent = (lnz, ball) => {
    if (!Array.isArray(lnz.field8dc) || !Number.isInteger(ball) || ball < 0 || ball >= lnz.field8dc.length) fail("paint parent backing");
    return record(lnz.field8dc[ball]);
  };
  function mask(lnz, ball, value) {
    const bytes = record(lnz.field3218).field18;
    bytes[index(bytes, ball, Uint8Array)] = value;
  }
  function texture(owner, value) {
    value = signed(value);
    if (value < 0) return -1;
    const pointers = nativeLnzClothingPointerView(owner.fieldd0);
    if (!Array.isArray(pointers) || value >= pointers.length || pointers[value] === undefined) fail("actual texture pointer slot");
    return nil(pointers[value]) ? -1 : (signed(owner.fieldcc) + value) | 0;
  }
  function group(lnz, value) {
    value = signed(value);
    if (value < 0) return -1;
    const selected = read(lnz.fieldffd8, value);
    if (selected >= 0) return selected;
    const count = signed(lnz.fieldffd4);
    // Both warning calls reach4098f0's RET. Native keeps the selected fallback.
    return count > 0 ? read(lnz.fieldffd8, value % count) : 0;
  }
  function copyPaint(to, from, detaching = false) {
    clothing.resizeVector(to, 0, "paint", signed(from.field4));
    const count = signed(to.field4);
    let source, destination;
    if (detaching) { destination = to.field0; source = from.field0; }
    else { source = from.field0; destination = to.field0; }
    for (let i = 0; i < count; i++) clothing.copyRecord(
      clothing.vectorEntry({field0: destination}, 0, "paint", i),
      clothing.vectorEntry({field0: source}, 0, "paint", i), "paint");
  }
  function paintVector(row) { return clothing.textureVector(row, 0x24); }
  function lineWords(lnz, line, row, toLnz) {
    const array = lnz.field37d4, offset = Math.imul(signed(line), 10);
    // REP MOVSD is forward, including overlapping backing.
    for (let word = 0; word < 10; word++) {
      if (toLnz) write(array, offset + word, signed(row[key(word * 4)]));
      else row[key(word * 4)] = read(array, offset + word);
    }
  }
  function attach(owner) {
    record(owner);
    const lnz = record(record(record(owner.fieldc8).fieldc).field184), count = signed(lnz.field8);
    const allocation = call("allocateNativePetConstruction", Math.imul(count, 4) >>> 0);
    let temporary = null, mapOwned = true;
    try {
      const bytes = allocation instanceof Int32Array ? new Uint8Array(allocation.buffer, allocation.byteOffset, allocation.byteLength) : allocation;
      let map;
      if (count > 0) {
        if (!(bytes instanceof Uint8Array) || bytes.byteOffset % 4 || bytes.length % 4) fail("actual DWORD map allocation");
        map = new Int32Array(bytes.buffer, bytes.byteOffset, bytes.length / 4);
        for (let i = 0; i < count; i++) write(map, i, 0);
      }
      if (signed(lnz.field18) === 0) { mapOwned = false; free(allocation); return; }
      owner.fielddc = signed(owner.fielde4);
      for (let i = 0; i < signed(owner.fielde4); i++) write(map, signed(part(owner, 0xe0, i).field0), (i + 1) | 0);
      for (let added = 10; added < signed(lnz.field10); added++) {
        const selected = (read(map, signed(nativeLnzAddedDefinition(lnz.field15110, added).field0)) - 1) | 0;
        if (selected <= 0) continue; // Native deliberately skips the first matching part.
        const source = part(owner, 0xe0, selected), local = createNativeLnzClothingRecordStorage(new Uint8Array(0x30), "part");
        for (let offset = 0; offset < 0x24; offset += 4) local[key(offset)] = signed(source[key(offset)]);
        clothing.copyConstructPaintVector(local, 0x24, source, 0x24);
        temporary = local;
        local.field0 = (signed(lnz.field8) + added) | 0;
        clothing.copyRecord(clothing.appendVector(owner, 0xe0, "part"), local, "part");
        // Clear the native unwind state before the normal48ad00 destructor.
        temporary = null;
        const pointer = local.field24; free(pointer); local.field24 = null;
      }
      clothing.copyVector(owner, 0xec, owner, 0xe0, "part");
      for (let i = 0; i < signed(owner.fieldf0); i++) {
        const ball = signed(part(owner, 0xe0, i).field0);
        for (let field = 0; field < fields.length; field++) part(owner, 0xec, i)[key((field + 1) * 4)] = read(lnz[key(fields[field])], ball);
        part(owner, 0xec, i).field20 = signed(parent(lnz, ball).field0);
        clothing.copyVector(part(owner, 0xec, i), 0x24, record(parent(lnz, ball).field8), 0, "paint");
      }
      for (let i = 0; i < signed(owner.fielde4); i++) {
        const ball = signed(part(owner, 0xe0, i).field0);
        for (let field = 0; field < 5; field++) write(lnz[key(fields[field])], ball, signed(part(owner, 0xe0, i)[key((field + 1) * 4)]));
        write(lnz.field1d270, ball, (read(lnz.field1d270, ball) + signed(part(owner, 0xe0, i).field18)) | 0);
        write(lnz.fieldf7d4, ball, group(lnz, part(owner, 0xe0, i).field1c));
        parent(lnz, ball).field0 = texture(owner, part(owner, 0xe0, i).field20);
        mask(lnz, ball, 1);
        const output = record(parent(lnz, ball).field8);
        copyPaint(output, paintVector(part(owner, 0xe0, i)));
        for (let paint = 0; paint < signed(output.field4); paint++) {
          const row = clothing.vectorEntry(output, 0, "paint", paint);
          row.field34 = texture(owner, row.field34); row.field48 = group(lnz, row.field48);
        }
      }
      clothing.resizeZeroedBallVector(owner, 0x104, signed(owner.fieldfc));
      for (let i = 0; i < signed(owner.fieldfc); i++) {
        const line = clothing.vectorEntry(owner, 0xf8, "line", i), backup = clothing.vectorEntry(owner, 0x104, "ball", i);
        line.field28 = -1;
        for (let candidate = 0; candidate < signed(lnz.field37cc); candidate++) {
          const a = read(lnz.field37d4, candidate * 10), b = read(lnz.field37d4, candidate * 10 + 1);
          if ((a === signed(line.field0) || a === signed(line.field4)) && (b === signed(line.field0) || b === signed(line.field4))) {
            line.field28 = candidate;
            lineWords(lnz, candidate, backup, false); lineWords(lnz, candidate, line, true); break;
          }
        }
      }
      lines.rebuildLines(lnz);
    } catch (error) {
      if (Number.isInteger(error?.nativeCode)) {
        try { if (temporary !== null) free(temporary.field24); }
        catch (cleanup) {
          if (Number.isInteger(cleanup?.nativeCode) && mapOwned) free(allocation);
          throw cleanup;
        }
        if (mapOwned) free(allocation);
      }
      throw error;
    }
    free(allocation);
  }
  function detach(owner) {
    record(owner);
    const lnz = record(record(record(owner.fieldc8).fieldc).field184);
    if (signed(lnz.field18) === 0) return;
    for (let i = 0; i < signed(owner.fielde4); i++) {
      const ball = signed(part(owner, 0xe0, i).field0);
      for (let field = 0; field < fields.length; field++) write(lnz[key(fields[field])], ball, signed(part(owner, 0xec, i)[key((field + 1) * 4)]));
      parent(lnz, ball).field0 = signed(part(owner, 0xec, i).field20);
      copyPaint(record(parent(lnz, ball).field8), paintVector(part(owner, 0xec, i)), true);
      mask(lnz, ball, 0);
    }
    clothing.resizeVector(owner, 0xe0, "part", signed(owner.fielddc));
    owner.fielddc = -1;
    for (let i = 0; i < signed(owner.fieldfc); i++) {
      const line = clothing.vectorEntry(owner, 0xf8, "line", i), saved = signed(line.field28);
      if (saved >= 0) {
        lineWords(lnz, saved, clothing.vectorEntry(owner, 0x104, "ball", i), true); line.field28 = -1;
      }
    }
    lines.rebuildLines(lnz);
  }
  return { attach, detach };
}
