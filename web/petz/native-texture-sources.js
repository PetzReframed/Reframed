import { createNativeTextureImages, isNativeCoatSource } from "./native-texture-images.js";
import { createNativeReferenceLink, destroyNativeReferenceArray,
  NATIVE_TEXTURE_CACHE_LINK_VTABLE } from "./native-reference-link.js";
import { nativeRuntimeMemoryFor } from "../shared/native-runtime-memory.js";

// Lookup491ca0, weak assignment492870, reserve4929d0 and initialization492ad0.
// getNativeTextureCache() exposes globals669700/704/708 as field0/4/8.
// compareNativeTexturePaths(leftBytes,rightBytes) is the synchronous CRT
// _stricmp boundary, including its locale; it must return a signed integer.
// allocateNativeTextureCache/freeNativeTextureCache optionally override cache
// allocation. Defaults use the same generic heap as images; raw pointer/count
// publication precedes any reached16-byte record projection.
const fail = message => { throw new Error(`Native texture sources requires ${message}.`); };
const record = value => {
  if (!value || typeof value !== "object" || Array.isArray(value)) fail("live record");
  return value;
};
const nil = value => value === null || value === 0;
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
const entry = (array, index) => {
  array = cacheView(array);
  if (!Array.isArray(array) || index < 0 || index >= array.length || index >= 1048576) fail("allocated cache entry");
  return record(array[index]);
};
const prefix = texture => {
  const value = record(texture).field4;
  if (!(value instanceof Uint8Array) || value.length < 0x120) fail("texture descriptor bytes");
  return value;
};

const cacheViews = new WeakMap();
const cacheView = value => value instanceof Uint8Array ? createNativeTextureCacheStorage(value) : value;
export function createNativeTextureCacheStorage(backing) {
  if (!(backing instanceof Uint8Array) || backing.length % 16) fail("allocated 16-byte cache records");
  const heap = nativeRuntimeMemoryFor(backing);
  if (heap) heap.bytes(backing);
  if (cacheViews.has(backing)) return cacheViews.get(backing);
  const result = Array.from({ length: backing.length / 16 }, () => ({}));
  Object.defineProperty(result, "backing", { value: backing });
  if (heap) {
    heap.bindView(result, heap.owner(backing));
    for (let i = 0; i < result.length; i++) {
      const bytes = heap.bytes(backing, i * 16, 16), reference = i === 0 ? backing : result[i];
      Object.defineProperty(reference, "backing", { value: bytes });
      heap.bindView(reference, heap.owner(backing)); result[i] = reference;
      for (const offset of [0, 4, 8, 12]) Object.defineProperty(reference, `field${offset.toString(16)}`, {
        enumerable: true, get: () => heap.readPointer(bytes, offset), set: value => heap.writePointer(bytes, offset, value),
      });
    }
  }
  cacheViews.set(backing, result);
  return result;
}

// The weak cache keys on path, dimensions and remap mode. A Test Pen
// draft can reuse a live texture's name while supplying different pixels.
// Give each trial its own lookup table and retire it after the actors.
export function isolateTrialTextureCache(world) {
  const previous = world.getNativeTextureCache;
  const cache = { field0: null, field4: 0, field8: 0 };
  world.getNativeTextureCache = () => cache;
  return () => {
    world.getNativeTextureCache = previous;
    if (cache.field4) destroyNativeReferenceArray(cacheView(cache.field0), 0, cache.field4, world);
    if (!nil(cache.field0)) (world.freeNativeTextureCache ?? world.freeNativePetConstruction).call(world, cache.field0);
  };
}

export function createNativeTextureSources(world) {
  const links = createNativeReferenceLink(world), images = createNativeTextureImages(world);
  const call = (name, ...args) => {
    if (typeof world?.[name] !== "function") fail(name);
    const result = world[name].call(world, ...args);
    if (result && typeof result.then === "function") fail(`synchronous ${name}`);
    return result;
  };
  function assign(link, target) {
    const previous = pointer(link.fieldc);
    if (previous !== target) {
      links.detach(link);
      link.fieldc = target;
      if (!nil(target)) {
        if (link.field0 === NATIVE_TEXTURE_CACHE_LINK_VTABLE) links.link(link, target);
        else call("linkNativeTextureData", link, target);
      }
    }
    return target;
  }
  function initialize(array, start, count) {
    signed(count);
    if (count < 0) fail("nonnegative cache initialization count");
    for (let i = 0; i < count; i++) {
      const link = entry(array, start + i);
      link.field0 = 0; link.field4 = 0; link.field8 = 0; link.fieldc = 0;
    }
    for (let i = 0; i < count; i++) {
      const link = entry(array, start + i);
      link.field8 = link; link.field4 = link; link.fieldc = null;
      link.field0 = NATIVE_TEXTURE_CACHE_LINK_VTABLE;
    }
  }
  function reserve(cache, requested) {
    const capacity = signed(cache.field8);
    if (signed(requested) <= capacity) return cache;
    const old = pointer(cache.field0), grown = Math.max(1, (capacity * 2) | 0, requested);
    cache.field8 = grown;
    const allocated = pointer(call(world?.allocateNativeTextureCache === undefined ? "allocateNativePetConstruction" : "allocateNativeTextureCache", (grown * 16) >>> 0));
    const initializedCount = signed(cache.field4);
    cache.field0 = allocated;
    initialize(allocated, 0, initializedCount);
    const count = signed(cache.field4), destination = cache.field0;
    for (let i = 0; i < count; i++) assign(entry(destination, i), pointer(entry(old, i).fieldc));
    const retiredCount = signed(cache.field4);
    if (retiredCount !== 0) destroyNativeReferenceArray(cacheView(old), 0, retiredCount, world);
    if (!nil(old)) call(world?.freeNativeTextureCache === undefined ? "freeNativePetConstruction" : "freeNativeTextureCache", old);
    return cache;
  }
  function lookup(texture, coat = false) {
    const cache = record(call("getNativeTextureCache"));
    let hole = -1;
    for (let i = (signed(cache.field4) - 1) | 0; i >= 0; i--) {
      const candidate = pointer(entry(cache.field0, i).fieldc);
      if (nil(candidate)) { hole = i; continue; }
      if (isNativeCoatSource(candidate) !== coat) continue;
      const descriptor = prefix(texture);
      if (signed(call("compareNativeTexturePaths", record(candidate).field24, descriptor.subarray(0x14))) !== 0) continue;
      const view = new DataView(descriptor.buffer, descriptor.byteOffset, descriptor.byteLength);
      if (signed(candidate.field10) !== view.getInt32(0, true) ||
          signed(candidate.field14) !== view.getInt32(4, true) ||
          signed(candidate.field18) !== view.getInt32(8, true) ||
          signed(candidate.field1c) !== view.getInt32(12, true) ||
          byte(candidate.field128) !== view.getUint8(0x118) ||
          signed(candidate.field12c) !== view.getInt32(0x11c, true)) continue;
      const live = record(entry(cache.field0, i).fieldc);
      if (byte(live.field130) === 0) return live;
    }
    const allocation = pointer(call("allocateNativePetConstruction", 0x184));
    let data = null;
    if (!nil(allocation)) {
      try { data = images.constructData(allocation, pointer(record(texture).field124), prefix(texture), coat); }
      catch (error) {
        if (Number.isInteger(error?.nativeCode)) call("freeNativePetConstruction", allocation);
        throw error;
      }
    }
    if (hole >= 0) {
      assign(entry(cache.field0, hole), data);
      return data;
    }
    const temporary = { field0: NATIVE_TEXTURE_CACHE_LINK_VTABLE, fieldc: null };
    temporary.field4 = temporary; temporary.field8 = temporary;
    try {
      assign(temporary, data);
      reserve(cache, (signed(cache.field4) + 1) | 0);
      const array = cache.field0, count = (signed(cache.field4) + 1) | 0;
      cache.field4 = count;
      initialize(array, count - 1, 1);
      assign(entry(array, count - 1), pointer(temporary.fieldc));
    } catch (error) {
      if (Number.isInteger(error?.nativeCode)) links.destroy(temporary, 0);
      throw error;
    }
    links.destroy(temporary, 0);
    return data;
  }
  return { lookup, reserve, assign };
}
