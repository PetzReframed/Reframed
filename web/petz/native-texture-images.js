import { createNativeRawMemory, NATIVE_RAW_MEMORY_VTABLE } from "./native-raw-memory.js";
import { createNativeMemoryDestruction } from "./native-memory-destruction.js";
import { createNativeTextureLoading } from "./native-texture-loading.js";
import { createNativeReferenceLink, NATIVE_REFERENCE_LINK_BASE_VTABLE,
  NATIVE_TEXTURE_REFERENCE_LINK_VTABLE, NATIVE_TEXTURE_CACHE_LINK_VTABLE } from "./native-reference-link.js";
import { nativeByteDataView, nativeRuntimeMemoryFor } from "../shared/native-runtime-memory.js";
import { nativeMemoryStorage } from "./native-memory-storage.js";

// XTextureData491820/4918e0/4918c0; XTexture lock492410, unlock492560,
// source-only unlock4925b0, palette-cache build492600. Complete native bodies.
// Source4919a0 defaults to native-texture-loading.js; optional
// loadNativeTextureSource(data,texture) overrides that entire body.
// All world services are synchronous, actor-free, this=world.
// Allocation/free, XMemory and reference-link services reuse existing ABIs.
// destroyRawMemory(memory,1) is optional for known XMemory, mandatory otherwise;
// known deleting memory uses freeRawMemoryObject, not an invented receiver free.
// allocateRawMemory(memory,size,flags) dispatches unknown allocation virtuals.
// ErrorType exceptions use nativeCode and canonical getRawMemoryErrorState.
// Neither missing pixels nor bad indices are replaced with successful defaults.
export const NATIVE_TEXTURE_DATA_VTABLE = Object.freeze({ address: 0x5ab52c });
export const NATIVE_TEXTURE_VTABLE = Object.freeze({ address: 0x5ab550 });
const COUNTED_HEAD = Object.freeze({ address: 0x5a9530 });
const HEAD_BASE = Object.freeze({ address: 0x5a76d0 });
export const NATIVE_TEXTURE_REMAP = Object.freeze([
  Object.freeze([0,1,1,2,2,3,3,4,4,5]), Object.freeze([0,1,1,2,3,3,4,5,5,6]),
  Object.freeze([0,1,2,2,3,4,5,6,6,7]), Object.freeze([0,1,2,3,4,5,5,6,7,8]),
  Object.freeze([0,1,2,3,4,5,6,7,8,9]), Object.freeze([1,2,3,4,5,5,6,7,8,9]),
  Object.freeze([2,3,4,4,5,6,7,7,8,9]), Object.freeze([3,4,4,5,6,6,7,8,8,9]),
  Object.freeze([4,5,5,6,6,7,7,8,8,9]), Object.freeze([5,5,6,6,7,7,8,8,9,9]),
]);
export const NATIVE_TEXTURE_BAND_REMAP = Object.freeze([
  Object.freeze([0,0,0,1,1,1,2,2,2,2]), Object.freeze([1,1,1,1,2,2,3,3,4,4]),
  Object.freeze([2,2,2,2,2,3,4,4,5,6]), Object.freeze([3,3,3,3,4,5,5,6,7,8]),
  Object.freeze([4,4,4,4,4,5,6,7,8,9]), Object.freeze([5,6,6,7,7,8,8,8,9,9]),
  Object.freeze([5,5,6,6,7,7,8,8,9,9]), Object.freeze([6,6,6,7,7,7,8,8,9,9]),
  Object.freeze([6,5,5,6,6,7,7,8,8,9]), Object.freeze([7,7,7,8,8,8,8,9,9,9]),
]);
const fail = name => { throw new Error(`Native texture images requires ${name}.`); };
const nil = value => value === null || value === 0;
const record = value => {
  if (!value || typeof value !== "object" || Array.isArray(value)) fail("live receiver");
  return value;
};
const pointer = value => {
  if (value === undefined || typeof value === "boolean") fail("explicit pointer or null");
  return value;
};
const signed = value => {
  if (!Number.isInteger(value) || value < -2147483648 || value > 2147483647) fail("signed DWORD");
  return value;
};
const byte = value => {
  if (!Number.isInteger(value) || value < 0 || value > 255) fail("byte flag");
  return value;
};
const slot = (array, index) => {
  if (!Array.isArray(array) || index < 0 || index >= array.length) fail("allocated variant slot");
  return index;
};
const bytes = value => {
  if (!(value instanceof Uint8Array)) fail("live pixel bytes");
  return value;
};
const pixel = (value, index) => {
  const backing = bytes(value);
  if (index < 0 || index >= backing.length) fail("in-bounds pixel access");
  return backing;
};

export function copyNativeTextureDescriptor(destination, source) {
  copyNativeTextureBytes(destination, source, 0x120);
}

// Only ordinary private views can omit the native destination/source tails.
function directRowBytes(bytes) {
  return ArrayBuffer.isView(bytes) && Object.getPrototypeOf(bytes) === Uint8Array.prototype &&
    !Object.hasOwn(bytes, 'subarray') && !Object.hasOwn(bytes, 'set') && !Object.hasOwn(bytes, 'constructor') &&
    !Object.hasOwn(bytes, 'buffer') && !Object.hasOwn(bytes, 'length') && !Object.hasOwn(bytes, 'byteOffset') && !Object.hasOwn(bytes, 'byteLength') &&
    Object.getPrototypeOf(bytes.buffer) === ArrayBuffer.prototype;
}
// The caller has checked each complete range and excluded overlap. Preserve
// individual stores for shared memory or externally described views.
export function copyShortNativeTextureBytes(destination, source, to, from, count, views) {
  let i = 0;
  if (count >= 12 && Number.isInteger(to) && Number.isInteger(from) && Number.isInteger(count) &&
      (views?.input || (directRowBytes(source) && directRowBytes(destination) && !source.buffer.resizable && !destination.buffer.resizable))) {
    const input = views?.input ?? nativeByteDataView(source), output = views?.output ?? nativeByteDataView(destination);
    if (views && !views.input) { views.input = input; views.output = output; }
    for (; i + 4 <= count; i += 4) output.setUint32(to + i, input.getUint32(from + i, true), true);
  }
  for (; i < count; i++) destination[to + i] = source[from + i];
}
export function copyNativeTextureRow(destination, source, destinationOffset, sourceOffset, count, tail) {
  if (directRowBytes(destination) && directRowBytes(source) && destinationOffset >= 0 && destinationOffset <= destination.length &&
      sourceOffset >= 0 && sourceOffset <= source.length && count <= destination.length - destinationOffset && count <= source.length - sourceOffset &&
      (destination.buffer !== source.buffer || destination.byteOffset + destinationOffset + count <= source.byteOffset + sourceOffset ||
       source.byteOffset + sourceOffset + count <= destination.byteOffset + destinationOffset)) {
    if (count <= 48) copyShortNativeTextureBytes(destination, source, destinationOffset, sourceOffset, count);
    else destination.set(source.subarray(sourceOffset, sourceOffset + count), destinationOffset);
    return;
  }
  copyNativeTextureBytes(tail(destination, destinationOffset), tail(source, sourceOffset), count);
}

export function copyNativeTextureBytes(destination, source, count) {
  bytes(destination); bytes(source);
  if (!Number.isInteger(count) || count < 0 || count > 0xffffffff) fail("unsigned byte copy count");
  // An in-bounds copy between disjoint bytes cannot observe the word order.
  if (count <= source.length && count <= destination.length && (destination.buffer !== source.buffer ||
      destination.byteOffset + count <= source.byteOffset || source.byteOffset + count <= destination.byteOffset)) {
    destination.set(source.subarray(0, count)); return;
  }
  let i = 0;
  for (; i + 4 <= count; i += 4) {
    // The original forward copy loads a full word before its first store.
    const a = pixel(source, i)[i], b = pixel(source, i + 1)[i + 1];
    const c = pixel(source, i + 2)[i + 2], d = pixel(source, i + 3)[i + 3];
    pixel(destination, i)[i] = a;
    pixel(destination, i + 1)[i + 1] = b;
    pixel(destination, i + 2)[i + 2] = c;
    pixel(destination, i + 3)[i + 3] = d;
  }
  for (; i < count; i++) pixel(destination, i)[i] = pixel(source, i)[i];
}

// Coat and garment tiles can have the same path and descriptor but different
// row order. Keep that choice on the shared source, outside the native layout.
const coatSources = new WeakSet();
export const isNativeCoatSource = data => coatSources.has(data);

const dataViews = new WeakSet();
export function createNativeTextureDataStorage(backing) {
  if (!(backing instanceof Uint8Array) || backing.length !== 0x184) fail("allocated 0x184-byte storage");
  const heap = nativeRuntimeMemoryFor(backing);
  if (heap) {
    heap.bytes(backing);
    if (dataViews.has(backing)) return backing;
    // Retain the malloc pointer itself: head self-links and published raw tokens
    // must resolve to this same usable receiver, including after byte copies.
    const live = () => { const raw = heap.bytes(backing); return new DataView(raw.buffer, raw.byteOffset, raw.byteLength); };
    for (const offset of [0, 4, 8]) Object.defineProperty(backing, `field${offset.toString(16)}`, {
      enumerable: true, get: () => heap.readPointer(backing, offset), set: value => heap.writePointer(backing, offset, value),
    });
    for (const offset of [0xc, 0x10, 0x14, 0x18, 0x1c, 0x20, 0x12c, 0x17c, 0x180]) Object.defineProperty(backing, `field${offset.toString(16)}`, {
      enumerable: true, get: () => live().getInt32(offset, true), set: value => live().setInt32(offset, value, true),
    });
    for (const offset of [0x128, 0x130]) Object.defineProperty(backing, `field${offset.toString(16)}`, {
      enumerable: true, get: () => live().getUint8(offset), set: value => live().setUint8(offset, value),
    });
    for (const [name, start, end] of [["descriptor", 0x10, 0x130], ["field24", 0x24, 0x128]]) {
      const range = heap.bytes(backing, start, end - start);
      Object.defineProperty(backing, name, { enumerable: true, get: () => { heap.bytes(backing); return range; } });
    }
    const memory = nativeMemoryStorage(heap.bytes(backing, 0x134, 0x20));
    Object.defineProperty(backing, "field134", { value: memory, enumerable: true });
    Object.defineProperty(backing, "field154", { value: heap.pointerWords(backing, 0x154, 10), enumerable: true });
    for (const [offset, inner] of [[0x138, "field4"], [0x14c, "field18"], [0x150, "field1c"]]) Object.defineProperty(backing, `field${offset.toString(16)}`, {
      enumerable: true, get: () => memory[inner], set: value => { memory[inner] = value; },
    });
    dataViews.add(backing);
    return backing;
  }
  const view = new DataView(backing.buffer, backing.byteOffset, backing.byteLength);
  const data = { descriptor: backing.subarray(0x10, 0x130), field24: backing.subarray(0x24, 0x128),
    field134: {}, field154: new Array(10) };
  for (const offset of [0x10, 0x14, 0x18, 0x1c, 0x20, 0x12c, 0x17c, 0x180]) {
    Object.defineProperty(data, `field${offset.toString(16)}`, { enumerable: true,
      get: () => view.getInt32(offset, true), set: value => view.setInt32(offset, value, true),
    });
  }
  for (const offset of [0x128, 0x130]) {
    Object.defineProperty(data, `field${offset.toString(16)}`, { enumerable: true,
      get: () => view.getUint8(offset), set: value => view.setUint8(offset, value),
    });
  }
  for (const [offset, inner] of [[0x138, "field4"], [0x14c, "field18"], [0x150, "field1c"]]) {
    Object.defineProperty(data, `field${offset.toString(16)}`, { enumerable: true,
      get: () => data.field134[inner], set: value => { data.field134[inner] = value; },
    });
  }
  return data;
}

export function createNativeTextureImages(world) {
  const memory = createNativeRawMemory(world), destruction = createNativeMemoryDestruction(world);
  const links = createNativeReferenceLink(world);
  const call = (name, ...args) => {
    if (typeof world?.[name] !== "function") fail(name);
    const result = world[name].call(world, ...args);
    if (result && typeof result.then === "function") fail(`synchronous ${name}`);
    return result;
  };
  function deleteMemory(value) {
    if (world?.destroyRawMemory !== undefined || record(value).field0 !== NATIVE_RAW_MEMORY_VTABLE) {
      call("destroyRawMemory", value, 1);
    } else destruction.deleteMemory(value, 1);
  }
  function clearHead(data) {
    data.field0 = HEAD_BASE;
    try {
      let steps = 0;
      while (data.field4 !== data) {
        if (++steps > 1048576) fail("terminating reference ring");
        const link = record(data.field4);
        if (link.field0 === NATIVE_TEXTURE_REFERENCE_LINK_VTABLE ||
            link.field0 === NATIVE_TEXTURE_CACHE_LINK_VTABLE) links.unlink(link);
        else call("unlinkReferenceLink", link, link.field0);
      }
    } catch (error) {
      if (!Number.isInteger(error?.nativeCode)) throw error;
      data.field0 = NATIVE_REFERENCE_LINK_BASE_VTABLE;
      links.detach(data);
      throw error;
    }
    data.field0 = NATIVE_REFERENCE_LINK_BASE_VTABLE;
    links.detach(data);
  }
  function constructData(data, libraries, descriptor, coat = false) {
    if (data instanceof Uint8Array && nativeRuntimeMemoryFor(data)) data = createNativeTextureDataStorage(data);
    record(data);
    data.field8 = data; data.field4 = data; data.fieldc = 0; data.field0 = COUNTED_HEAD;
    try {
      copyNativeTextureDescriptor(data.descriptor, descriptor);
      data.field130 = 0;
      memory.construct(data.field134, libraries);
      data.field0 = NATIVE_TEXTURE_DATA_VTABLE;
      for (let i = 0; i < 10; i++) data.field154[slot(data.field154, i)] = null;
      data.field180 = -1; data.field17c = -1;
      if (coat) coatSources.add(data);
      else coatSources.delete(data);
      return data;
    } catch (error) {
      if (Number.isInteger(error?.nativeCode)) clearHead(data);
      throw error;
    }
  }
  function destroyData(data, flags = 1) {
    record(data);
    if (!Number.isInteger(flags) || flags < 0 || flags > 0xffffffff) fail("unsigned destructor flags");
    data.field0 = NATIVE_TEXTURE_DATA_VTABLE;
    let memoryStarted = false, headStarted = false;
    try {
      const variants = data.field154;
      for (let i = 0; i < 10; i++) {
        const value = pointer(variants[slot(variants, i)]);
        if (!nil(value)) { deleteMemory(value); variants[i] = null; }
      }
      memoryStarted = true;
      destruction.destroy(data.field134);
      headStarted = true;
      clearHead(data);
    } catch (error) {
      if (!Number.isInteger(error?.nativeCode)) throw error;
      if (!memoryStarted) destruction.destroy(data.field134);
      if (!headStarted) clearHead(data);
      throw error;
    }
    if (flags & 1) call("freeNativePetConstruction", data);
    return data;
  }
  const variant = (data, texture) => {
    const index = signed(texture.field13c), array = record(data).field154;
    return { array, index: slot(array, index) };
  };
  function source(data, texture) {
    if (nil(pointer(data.field134.field18)) || nil(memory.lock(data.field134, 1, 0))) {
      if (world?.loadNativeTextureSource === undefined) createNativeTextureLoading(world).load(data, texture);
      else call("loadNativeTextureSource", data, texture);
    }
    return pointer(data.field134.field4);
  }
  function buildVariant(texture) {
    record(texture);
    let length = Math.imul((signed(texture.field10) - signed(texture.field8)) | 0, signed(texture.field14));
    const captured = record(texture.field134), input = source(captured, texture);
    const data = record(texture.field134);
    let target = variant(data, texture);
    if (nil(pointer(target.array[target.index]))) {
      const allocation = pointer(call("allocateNativePetConstruction", 0x20));
      let created = null;
      if (!nil(allocation)) {
        try { created = memory.construct(allocation, null); }
        catch (error) {
          if (Number.isInteger(error?.nativeCode)) call("freeNativePetConstruction", allocation);
          throw error;
        }
      }
      target = variant(data, texture);
      target.array[target.index] = created;
    }
    target = variant(data, texture);
    const allocated = record(target.array[target.index]);
    if (world?.allocateRawMemory === undefined && allocated.field0 === NATIVE_RAW_MEMORY_VTABLE) {
      memory.allocate(allocated, length, 2);
    } else call("allocateRawMemory", allocated, length, 2);
    target = variant(data, texture);
    const output = memory.lock(target.array[target.index], 0, 0);
    const collapsed = byte(texture.field11c) !== 0 && signed(texture.field120) < 0;
    // The loop makes no calls and writes only the separate variant allocation:
    // the texture's row and band fields are read once, at their first use.
    let row, table, ownBand;
    for (let i = 0; i < length; i++) {
      let value = pixel(input, i)[i];
      if (value >= 10 && value < 150) {
        const shade = (value - 10) % 10;
        if (table === undefined) {
          row = signed(texture.field13c);
          table = collapsed ? NATIVE_TEXTURE_REMAP : NATIVE_TEXTURE_BAND_REMAP;
          if (row < 0 || row >= table.length) fail("native remap table row");
        }
        const remapped = table[row][shade];
        if (collapsed) value = remapped + 10;
        else {
          const band = Math.trunc((value - 10) / 10);
          ownBand ??= signed(texture.field120);
          value = band === ownBand ? remapped : remapped + (band + 1) * 10;
        }
      }
      pixel(output, i)[i] = value;
    }
    memory.unlock(record(texture.field134).field134);
  }
  function lockPixels(texture) {
    record(texture);
    if (byte(texture.field138) !== 0 || signed(texture.field13c) < 0 || signed(texture.field140) < 0) {
      return source(record(texture.field134), texture);
    }
    const data = record(texture.field134);
    texture.field138 = 1;
    try {
      let target = variant(data, texture), cached = pointer(target.array[target.index]);
      if (nil(cached) || nil(memory.lock(cached, 1, 0))) buildVariant(texture);
      target = variant(data, texture);
      const result = pointer(record(target.array[target.index]).field4);
      texture.field138 = 0;
      return result;
    } catch (error) {
      if (!Number.isInteger(error?.nativeCode)) throw error;
      const target = variant(data, texture), cached = pointer(target.array[target.index]);
      if (!nil(cached)) { deleteMemory(cached); target.array[target.index] = null; }
      texture.field138 = 0;
      const state = record(call("getRawMemoryErrorState"));
      call("reportRawMemoryDiagnostic", 0x63ac58, 0x644e30, 0x14d, state.code);
      const current = record(call("getRawMemoryErrorState"));
      const raised = new Error(`Native texture lock failed (${current.code}): ${current.parameter}`);
      raised.code = raised.nativeCode = current.code; raised.parameter = current.parameter;
      throw raised;
    }
  }
  function unlockPixels(texture) {
    record(texture);
    let index;
    if (byte(texture.field138) !== 0 || (index = signed(texture.field13c)) < 0 || signed(texture.field140) < 0) {
      memory.unlock(record(texture.field134).field134);
    } else {
      const array = record(texture.field134).field154;
      memory.unlock(array[slot(array, index)]);
    }
  }
  const unlockSourcePixels = texture => memory.unlock(record(record(texture).field134).field134);
  return { constructData, destroyData, lockPixels, unlockPixels, unlockSourcePixels, buildVariant };
}
