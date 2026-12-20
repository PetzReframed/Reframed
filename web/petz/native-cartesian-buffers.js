// Petz 5.exe SHA256:
// 908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab.
// Read-only PeFile + Capstone verification (exclusive end addresses):
// 45ada0..45adc0 f699cfcd971a0890b5730b9ec59856139f2c3b4490b713b5d66e910d024b5b76
// 45adf0..45aed2 1fd2c3728b381b1bf3ee8b721a68acb78fb63219726e528be927d5b37157447e
// 45b0b0..45b0d2 a5effc7f8825482e90f168d956034b85cb6988b70a190895c055ca12a3350138
// 406510..40652c 4ab70c4a36d09cb336842ba1e0dc224e48f6f30fbaf665abb7294f580f883569
// Pins: 45ae39=894608 (capacity BEFORE allocation), 45ae4a=8906 (pointer),
// 45ae71=8b2f/45ae74=892b, 45ae76=8b6f04/45ae79=896b04,
// 45ae7c=668b7f08/45ae80=66897b08 (ordered DWORD/DWORD/WORD copy).
// 45ae96 calls 519180=c20800 (RET 8, NOT a DispatchGoals callback).
// 45aea0 calls 406510 (free NONNULL old pointer); 45aec5=897e04 (count LAST).
// 45adb3/45b0c5=f3ab and 45adba/45b0cc=f3aa (DWORDs then leftover bytes).
//
// frame.field544 is the allocation object, field548 signed count, field54c
// signed capacity. Begin with null/0/0. A storage object's bytes are explicit
// host-owned memory; ordinary Array-shaped geometry aliases cover its FULL
// capacity, not its count. Each record is i16 XYZ, i8 rotation[3], u8 trailing.
// Do not replace rows: write individual elements. JSON includes only geometry.
//
// Required synchronous callbacks, checked only when reached:
// allocateCartesianRecords(byteLength, frame): native 463ff0 boundary; return
// createNativeCartesianRecordStorage(explicit Uint8Array), or null for native
// allocation failure. byteLength is the uint32 wrapped capacity*10 (before
// 463ff0's min-one allocation policy, which the host owns). The EXACT returned
// object becomes field544, even on subsequent initialization/copy failure.
// freeCartesianRecords(oldStorage, frame): native 463fe0 via 406510; the EXACT
// old allocation identity, after copy and before tail zeroing/count publication.
// There is no fallback allocator, automatic cleanup, rollback or destructor hook.
// Allocator bytes beyond initialized/copied records remain untouched.
//
// Arithmetic follows signed x86 compares/wrapped i32 double and uint32 byte
// lengths. Negative resize counts can be stored just as native; they do NOT
// mean an empty range in zero-fill helpers. Memory accesses are bounded to the
// supplied views, faulting at the first unavailable DWORD/WORD/byte, preserving
// earlier writes. We do not emulate access beyond the host's explicit storage.
// clearRadii uses existing frame.field144 Array/Int16Array; it never allocates.
const fail = name => { throw new Error(`Native Cartesian buffers require ${name}.`); };
const signed = (value, name) => {
  if (!Number.isInteger(value) || value < -0x80000000 || value > 0x7fffffff) fail(name);
  return value;
};
const view = storage => {
  if (!(storage?.bytes instanceof Uint8Array)) fail("explicit record bytes");
  return new DataView(storage.bytes.buffer, storage.bytes.byteOffset, storage.bytes.byteLength);
};
const access = (data, offset, size) => {
  if (offset < 0 || offset + size > data.byteLength) fail("bounded record storage");
};
const storeZero = (data, offset, size) => {
  access(data, offset, size);
  if (size === 4) data.setUint32(offset, 0, true);
  else data.setUint8(offset, 0);
};
function zeroRecords(storage, offset, count) {
  const length = Math.imul(count, 10) >>> 0;
  if (!length) return;
  const data = view(storage), wordsEnd = length - (length & 3);
  let cursor = 0;
  for (; cursor < wordsEnd; cursor += 4) storeZero(data, offset + cursor, 4);
  for (; cursor < length; cursor++) storeZero(data, offset + cursor, 1);
}

export function createNativeCartesianRecordStorage(bytes) {
  if (!(bytes instanceof Uint8Array)) fail("explicit Uint8Array record storage");
  const data = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const count = Math.floor(bytes.byteLength / 10);
  // The packed geometry paths only need the table length and DataView.
  // Build rows on demand and share each axis accessor across the frame.
  const table = (offset, size) => {
    const rowOffset = Symbol("coordinate byte offset");
    const address = (row, axis) => {
      const start = row[rowOffset];
      if (start === undefined) fail("a row from this coordinate table");
      return start + axis * size;
    };
    const axes = [0, 1, 2].map(axis => ({
      enumerable: true,
      get() {
        const at = address(this, axis);
        return size === 2 ? data.getInt16(at, true) : data.getInt8(at);
      },
      set(value) {
        const at = address(this, axis);
        if (size === 2) data.setInt16(at, value, true);
        else data.setUint8(at, value);
      },
    }));
    const makeRow = i => {
      const row = new Array(3);
      Object.defineProperty(row, rowOffset, { value: i * 10 + offset });
      for (let j = 0; j < 3; j++) Object.defineProperty(row, j, axes[j]);
      return Object.freeze(row);
    };
    const rows = new Array(count);
    for (let i = 0; i < count; i++) {
      let row;
      Object.defineProperty(rows, i, { enumerable: true, get: () => row ??= makeRow(i) });
    }
    return Object.freeze(rows);
  };
  const trailingBytes = new Array(count);
  for (let i = 0; i < count; i++) Object.defineProperty(trailingBytes, i, {
    enumerable: true,
    get: () => data.getUint8(i * 10 + 9),
    set: value => data.setUint8(i * 10 + 9, value),
  });
  const storage = {
    points: table(0, 2),
    rotations: table(6, 1),
    trailingBytes: Object.freeze(trailingBytes),
  };
  Object.defineProperty(storage, "bytes", { value: bytes });
  recordData.set(storage.points, data);
  return storage;
}
// The frozen points array of a record storage reads and writes exactly
// data.getInt16/setInt16(ball * 10 + axis * 2); its rotations and trailing
// bytes are the bytes at +6..+9 of the same 10-byte record. Null otherwise.
const recordData = new WeakMap();
export function nativeCartesianRecordData(points) { return recordData.get(points) ?? null; }

export function createNativeCartesianBuffers(world) {
  const call = (name, ...args) => {
    if (typeof world?.[name] !== "function") fail(name);
    const result = world[name].call(world, ...args);
    if (result && typeof result.then === "function") fail(`synchronous ${name}`);
    return result;
  };
  function resize(frame, count) {
    signed(count, "signed count");
    const capacity = signed(frame.field54c, "signed field54c");
    if (capacity < count) {
      const nextCapacity = Math.max(1, capacity << 1, count);
      const old = frame.field544;
      frame.field54c = nextCapacity;
      const allocated = call("allocateCartesianRecords", Math.imul(nextCapacity, 10) >>> 0, frame);
      const initialCount = signed(frame.field548, "signed field548");
      frame.field544 = allocated;
      zeroRecords(allocated, 0, initialCount);
      const copyCount = signed(frame.field548, "signed field548");
      if (copyCount > 0) {
        const destination = view(frame.field544), source = view(old);
        for (let record = 0; record < copyCount; record++) {
          for (const [offset, size] of [[0, 4], [4, 4], [8, 2]]) {
            const address = record * 10 + offset;
            access(source, address, size);
            const value = size === 4 ? source.getUint32(address, true) : source.getUint16(address, true);
            access(destination, address, size);
            if (size === 4) destination.setUint32(address, value, true);
            else destination.setUint16(address, value, true);
          }
        }
      }
      if (old !== null && old !== 0) call("freeCartesianRecords", old, frame);
    }
    const previous = signed(frame.field548, "signed field548");
    if (previous < count) {
      zeroRecords(frame.field544, Math.imul(previous, 10) >>> 0, (count - previous) | 0);
    }
    frame.field548 = count;
    return frame;
  }
  function clearRadii(frame, count) {
    signed(count, "signed radius count");
    const length = Math.imul(count, 2) >>> 0;
    if (!length) return;
    const radii = frame.field144;
    if (!Array.isArray(radii) && !(radii instanceof Int16Array)) fail("explicit field144 short storage");
    const wordsEnd = length - (length & 3);
    let cursor = 0;
    for (; cursor < wordsEnd; cursor += 4) {
      if (cursor + 4 > radii.length * 2) fail("bounded radius storage");
      radii[cursor / 2] = 0;
      radii[cursor / 2 + 1] = 0;
    }
    for (; cursor < length; cursor++) {
      if (cursor >= radii.length * 2) fail("bounded radius storage");
      const index = cursor >>> 1, shift = (cursor & 1) * 8;
      radii[index] = ((radii[index] & ~(0xff << shift)) << 16) >> 16;
    }
  }
  return { resize, clearRadii };
}
