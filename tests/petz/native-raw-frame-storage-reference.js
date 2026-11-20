// Reference copy of web/petz/native-raw-frame-storage.js before the tenth speed pass (per-element
// closures). native-raw-frame-storage-fast.test.mjs compares the current module with it.
// Layout: raw-frame-data.js and server/petz/assets.py animation_frames; trailer:
// raw-frame-size-data.js and animation_size_changes: i16 count, then i16/i16
// ball/delta pairs at 14 + 10*ballCount. The 954-byte allocation is not a layout.
//
// The caller owns the exact Uint8Array view and its lifetime. No copying,
// initialization, semantic count/ball validation or implicit allocation occurs.
// Arrays expose fixed capacity, including inactive trailer rows. Count writes
// never resize/clear rows; incomplete spare row bytes remain untouched. Slice
// the input to a BDT frame boundary, or supply the full scratch allocation.
// Fields accept safe integer Numbers and wrap to their native widths. Array
// row replacement copies values through existing aliases (never rebinds them).
//
// nativeRawFrameStorageData(frame) returns {bytes, data, ballCount} for a frame
// built here, whose frozen fields read and write exactly those bytes, else null.
const storages = new WeakMap();
export function nativeRawFrameStorageData(frame) { return storages.get(frame) ?? null; }
export function createNativeRawFrameStorage(bytes, ballCount) {
  if (!(bytes instanceof Uint8Array)) {
    throw new TypeError("Native raw frame storage requires Uint8Array bytes.");
  }
  if (!Number.isInteger(ballCount) || ballCount < 1 || ballCount > 256) {
    throw new RangeError("Native raw frame ball count requires an integer from 1 to 256.");
  }
  const trailer = 14 + ballCount * 10;
  if (bytes.byteLength < trailer + 2) {
    throw new RangeError("Native raw frame storage requires the fixed frame and trailer count.");
  }
  const data = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const integer = value => {
    if (!Number.isSafeInteger(value)) {
      throw new TypeError("Native raw frame field requires a safe integer Number.");
    }
    return value;
  };
  const field = (target, key, offset, kind) => {
    const read = `get${kind}`, write = `set${kind}`;
    Object.defineProperty(target, key, {
      enumerable: true,
      get: () => data[read](offset, true),
      set: value => data[write](offset, integer(value), true),
    });
  };
  const row = (length, offset, stride, kind) => {
    const values = new Array(length);
    for (let i = 0; i < length; i++) field(values, i, offset + i * stride, kind);
    return Object.freeze(values);
  };
  const rows = (length, make, keys, isPoint) => {
    const values = new Array(length);
    for (let i = 0; i < length; i++) {
      // Building an alias reads no bytes; each is created once, on first use.
      let alias = null;
      Object.defineProperty(values, i, {
        enumerable: true,
        get: () => alias ??= make(i),
        set: value => {
          if (isPoint ? !(Array.isArray(value) || ArrayBuffer.isView(value)) || value.length !== 3 :
            !value || typeof value !== "object" || Array.isArray(value) || ArrayBuffer.isView(value)) {
            throw new TypeError("Native raw frame replacement requires a complete row.");
          }
          const captured = keys.map(key => integer(value[key]));
          alias ??= make(i);
          keys.forEach((key, index) => { alias[key] = captured[index]; });
        },
      });
    }
    return Object.freeze(values);
  };
  // Trailer capacity reaches the end of the supplied bytes (a whole BDT group
  // for frame pointers), so its fixed row array is built on first read.
  let sizeChanges = null;
  const frame = {
    points: rows(ballCount, i => row(3, 14 + i * 10, 2, "Int16"), [0, 1, 2], true),
    rotations: rows(ballCount, i => row(3, 20 + i * 10, 1, "Int8"), [0, 1, 2], true),
    trailingBytes: row(ballCount, 23, 10, "Uint8"),
    get sizeChanges() {
      return sizeChanges ??= rows(Math.floor((bytes.byteLength - trailer - 2) / 4), i => {
        const change = {};
        field(change, "ball", trailer + 2 + i * 4, "Int16");
        field(change, "delta", trailer + 4 + i * 4, "Int16");
        return Object.freeze(change);
      }, ["ball", "delta"], false);
    },
  };
  for (const [i, name] of ["field0", "field2", "field4", "field6", "field8", "fielda"].entries()) {
    field(frame, name, i * 2, "Int16");
  }
  field(frame, "fieldc", 12, "Uint16");
  field(frame, "sizeChangeCount", trailer, "Int16");
  Object.defineProperty(frame, "bytes", { value: bytes });
  storages.set(frame, { bytes, data, ballCount });
  return Object.freeze(frame);
}
