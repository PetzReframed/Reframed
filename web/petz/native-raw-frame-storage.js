// The BHD offset table starts two bytes off a DWORD boundary. Read from
// the locked bytes until someone requests the public, writable array.
const packedDirectories = new WeakMap();
export function installNativeRawFrameOffsets(header, data, makeCells) {
  const count = Math.floor((data.byteLength - 0xc66) / 4);
  let offsets;
  const read = () => {
    packedDirectories.delete(header);
    return offsets ??= makeCells(0xc66, count, 4);
  };
  Object.defineProperty(header, "fieldc66", {
    configurable: true, enumerable: true, get: read,
    set(value) {
      Object.defineProperty(this, "fieldc66", { configurable: true, enumerable: true, writable: true, value });
      packedDirectories.delete(this);
    },
  });
  packedDirectories.set(header, { data, count, read });
}

// Capture the table at the original lookup point. A modification may replace
// the header's array while the current loop still reads the previous one.
export function nativeRawFrameOffsetReader(header, item) {
  const packed = packedDirectories.get(header);
  if (packed && Object.getOwnPropertyDescriptor(header, "fieldc66")?.get === packed.read) {
    return index => Number.isInteger(index) && index >= 0 && index < packed.count
      ? packed.data.getUint32(0xc66 + index * 4, true)
      : item(packed.read(), index, "fieldc66");
  }
  const offsets = header.fieldc66;
  return index => item(offsets, index, "fieldc66");
}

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
//
// Frames stay cached for their group's lifetime (pointer identity), so array
// elements carry no closures of their own: each element accessor is shared
// and finds its array's state in a private field. A frame's state is a
// private field too, not a WeakMap entry.
class StampTarget { constructor(target) { return target; } }
class FrameData extends StampTarget {
  #data;
  constructor(frame, data) { super(frame); this.#data = data; }
  static get(value) { return typeof value === "object" && value !== null && #data in value ? value.#data : null; }
}
class RowState extends StampTarget {
  #state;
  constructor(values, state) { super(values); this.#state = state; }
  static of(values) { return values.#state; }
}
export function nativeRawFrameStorageData(frame) { return FrameData.get(frame); }
const integer = value => {
  if (!Number.isSafeInteger(value)) {
    throw new TypeError("Native raw frame field requires a safe integer Number.");
  }
  return value;
};
// Element i of a row: the native field at offset + i * stride. Each accessor
// is kept as its complete property descriptor, so defining an element
// allocates nothing.
const elementAccessors = [];
const elementAccessor = i => elementAccessors[i] ??= {
  enumerable: true,
  get() { const s = RowState.of(this); return s.data[s.read](s.offset + i * s.stride, true); },
  set(value) { const s = RowState.of(this); s.data[s.write](s.offset + i * s.stride, integer(value), true); },
};
const readNames = { Int8: "getInt8", Uint8: "getUint8", Int16: "getInt16", Uint16: "getUint16" };
const writeNames = { Int8: "setInt8", Uint8: "setUint8", Int16: "setInt16", Uint16: "setUint16" };
// Row i of a table: its alias, created once on first use; a replacement
// copies a complete row through it.
const tableAccessors = [];
const tableAccessor = i => tableAccessors[i] ??= {
  enumerable: true,
  get() {
    const s = RowState.of(this), aliases = s.aliases ??= new Array(this.length);
    return aliases[i] ??= s.make(i);
  },
  set(value) {
    const s = RowState.of(this);
    if (s.isPoint ? !(Array.isArray(value) || ArrayBuffer.isView(value)) || value.length !== 3 :
      !value || typeof value !== "object" || Array.isArray(value) || ArrayBuffer.isView(value)) {
      throw new TypeError("Native raw frame replacement requires a complete row.");
    }
    const captured = s.keys.map(key => integer(value[key]));
    const aliases = s.aliases ??= new Array(this.length);
    const alias = aliases[i] ??= s.make(i);
    s.keys.forEach((key, index) => { alias[key] = captured[index]; });
  },
};
export function createNativeRawFrameStorage(bytes, ballCount) {
  return frameStorage(bytes, ballCount, false);
}

// The group cache holds every frame visited by alignment, even when all
// consumers use the packed DataView. Only these long-lived internal frames
// defer the arrays. Standalone frames keep their own data properties.
export function createCachedRawFrameStorage(bytes, ballCount) {
  return frameStorage(bytes, ballCount, true);
}

function frameStorage(bytes, ballCount, cached) {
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
  const field = (target, key, offset, kind) => {
    const read = `get${kind}`, write = `set${kind}`;
    Object.defineProperty(target, key, {
      enumerable: true,
      get: () => data[read](offset, true),
      set: value => data[write](offset, integer(value), true),
    });
  };
  const row = (length, offset, stride, kind) => {
    const values = new RowState(new Array(length), { data, offset, stride, read: readNames[kind], write: writeNames[kind] });
    for (let i = 0; i < length; i++) Object.defineProperty(values, i, elementAccessor(i));
    return Object.freeze(values);
  };
  // Building an alias reads no bytes; each is created once, on first use.
  const rows = (length, make, keys, isPoint) => {
    // Packed geometry can read a frame without requesting any row aliases.
    const values = new RowState(new Array(length), { make, keys, isPoint, aliases: null });
    for (let i = 0; i < length; i++) Object.defineProperty(values, i, tableAccessor(i));
    return Object.freeze(values);
  };
  // Trailer capacity reaches the end of the supplied bytes (a whole BDT group
  // for frame pointers), so its fixed row array is built on first read.
  let points, rotations, trailingBytes, sizeChanges;
  const frame = {
    get points() { return points ??= rows(ballCount, i => row(3, 14 + i * 10, 2, "Int16"), [0, 1, 2], true); },
    get rotations() { return rotations ??= rows(ballCount, i => row(3, 20 + i * 10, 1, "Int8"), [0, 1, 2], true); },
    get trailingBytes() { return trailingBytes ??= row(ballCount, 23, 10, "Uint8"); },
    get sizeChanges() {
      return sizeChanges ??= rows(Math.floor((bytes.byteLength - trailer - 2) / 4), i => {
        const change = {};
        field(change, "ball", trailer + 2 + i * 4, "Int16");
        field(change, "delta", trailer + 4 + i * 4, "Int16");
        return Object.freeze(change);
      }, ["ball", "delta"], false);
    },
  };
  if (!cached) {
    for (const name of ["points", "rotations", "trailingBytes"]) {
      Object.defineProperty(frame, name, { value: frame[name] });
    }
  }
  for (const [i, name] of ["field0", "field2", "field4", "field6", "field8", "fielda"].entries()) {
    field(frame, name, i * 2, "Int16");
  }
  field(frame, "fieldc", 12, "Uint16");
  field(frame, "sizeChangeCount", trailer, "Int16");
  Object.defineProperty(frame, "bytes", { value: bytes });
  new FrameData(frame, { bytes, data, ballCount });
  return Object.freeze(frame);
}
