import { createNativeReferenceLink, NATIVE_REFERENCE_LINK_BASE_VTABLE,
  NATIVE_TEXTURE_REFERENCE_LINK_VTABLE } from "./native-reference-link.js";
import { createNativeTextureImages, copyNativeTextureDescriptor, copyNativeTextureBytes,
  NATIVE_TEXTURE_DATA_VTABLE, NATIVE_TEXTURE_VTABLE } from "./native-texture-images.js";
import { createNativeTextureSources } from "./native-texture-sources.js";
import { nativeRuntimeMemoryFor } from "../shared/native-runtime-memory.js";

// Owning pointer copy42b4f0, XTexture copy4920f0, destructor492200,
// deleting wrapper4920d0 and counted-link cleanup4927d0.
// Pixel/resource decoding is not performed by these native bodies.
// Allocators supply actual 0x144-byte texture storage; no backing is invented.
// Actor-free synchronous world services (this=world):
// allocateNativePetConstruction(bytes), freeNativePetConstruction(allocation);
// getRawMemoryLibrary(library) [virtual8], deleteRawMemoryLibrary(library,1);
// destroyNativeTextureData(head,1) [head virtual8, only last-reference release];
// linkNativeTextureData(link,head) [virtual4, only a replaced/unknown link table];
// destroyNativeTexture(texture,1) overrides deleting virtual0 (unknown tables
// require it). Shared reference-link hooks apply to unknown/reentrant vtables.
// constructSource491f80 accepts NUL-terminated byte paths and uses the real
// weak registry in native-texture-sources.js; no source pixels are loaded here.
export { NATIVE_TEXTURE_VTABLE } from "./native-texture-images.js";
export const NATIVE_TEXTURE_BASE_VTABLE = Object.freeze({ address: 0x5a8a84 });
export const NATIVE_TEXTURE_LINK_VTABLE = NATIVE_TEXTURE_REFERENCE_LINK_VTABLE;
const fail = name => { throw new Error(`Native texture ownership requires ${name}.`); };
const nil = value => value === null || value === 0;
const record = value => {
  if (!value || typeof value !== "object" || Array.isArray(value)) fail("live texture/link record");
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
const slot = (array, index) => {
  if (!Array.isArray(array) || index < 0 || index >= array.length || index >= 1048576) fail("allocated texture slot");
  return index;
};
function prefix(texture) {
  const bytes = record(texture).field4;
  if (!(bytes instanceof Uint8Array) || bytes.length < 0x120) fail("live 0x120-byte texture prefix");
  return bytes;
}

const storageViews = new WeakMap();
export function createNativeTextureStorage(bytes) {
  if (!(bytes instanceof Uint8Array) || bytes.length !== 0x144) fail("allocated 0x144-byte storage");
  const heap = nativeRuntimeMemoryFor(bytes);
  if (heap && storageViews.has(bytes)) return storageViews.get(bytes);
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const liveData = () => { if (heap) heap.bytes(bytes); return view; };
  const texture = { field4: bytes.subarray(4, 0x124), field18: bytes.subarray(0x18, 0x11c), field128: {} };
  if (heap) {
    for (const name of ["field4", "field18"]) {
      const range = texture[name];
      Object.defineProperty(texture, name, { enumerable: true, configurable: true,
        get: () => { heap.bytes(bytes); return range; },
      });
    }
    Object.defineProperty(texture, "backing", { value: bytes });
    Object.defineProperty(texture.field128, "backing", { value: bytes.subarray(0x128, 0x138) });
    heap.bindView(texture, heap.owner(bytes));
    heap.bindView(texture.field128, heap.owner(bytes));
    for (const [owner, base, offsets] of [[texture, 0, [0, 0x124]], [texture.field128, 0x128, [0, 4, 8, 12]]]) {
      for (const offset of offsets) Object.defineProperty(owner, `field${offset.toString(16)}`, {
        enumerable: true,
        get: () => heap.readPointer(bytes, base + offset),
        set: value => heap.writePointer(bytes, base + offset, value),
      });
    }
    storageViews.set(bytes, texture);
  }
  for (const [name, offset, width] of [
    ["field8", 8, 4], ["fieldc", 12, 4], ["field10", 16, 4], ["field14", 20, 4],
    ["field11c", 0x11c, 1], ["field120", 0x120, 4],
    ["field138", 0x138, 1], ["field13c", 0x13c, 4], ["field140", 0x140, 4],
  ]) {
    Object.defineProperty(texture, name, { enumerable: true,
      get: () => width === 1 ? liveData().getUint8(offset) : liveData().getInt32(offset, true),
      set: value => width === 1 ? liveData().setUint8(offset, value) : liveData().setInt32(offset, value, true),
    });
  }
  Object.defineProperty(texture, "field134", { enumerable: true,
    get: () => texture.field128.fieldc, set: value => { texture.field128.fieldc = value; },
  });
  return texture;
}
const textureView = value => value instanceof Uint8Array && nativeRuntimeMemoryFor(value)
  ? createNativeTextureStorage(value) : value;

export function createNativeTextureOwnership(world) {
  const links = createNativeReferenceLink(world);
  const images = createNativeTextureImages(world);
  const call = (name, ...args) => {
    if (typeof world?.[name] !== "function") fail(name);
    const value = world[name].call(world, ...args);
    if (value && typeof value.then === "function") fail(`synchronous ${name}`);
    return value;
  };
  const release = head => {
    if (!nil(head) && signed(record(head).fieldc) <= 0) {
      if (world?.destroyNativeTextureData === undefined && head.field0 === NATIVE_TEXTURE_DATA_VTABLE) {
        images.destroyData(head, 1);
      } else call("destroyNativeTextureData", head, 1);
    }
  };
  function clearLink(link) {
    link.field0 = NATIVE_TEXTURE_LINK_VTABLE;
    try {
      const previous = pointer(link.fieldc);
      if (!nil(previous)) {
        if (link.field4 !== link) {
          record(previous).fieldc = (signed(previous.fieldc) - 1) | 0;
          links.detach(link);
        }
        link.fieldc = null;
        release(previous);
      }
    } catch (error) {
      if (!Number.isInteger(error?.nativeCode)) throw error;
      link.field0 = NATIVE_REFERENCE_LINK_BASE_VTABLE;
      links.detach(link);
      throw error;
    }
    link.field0 = NATIVE_REFERENCE_LINK_BASE_VTABLE;
    links.detach(link);
  }
  function constructCopy(texture, source) {
    texture = textureView(texture);
    record(texture).field0 = NATIVE_TEXTURE_BASE_VTABLE;
    let linkReady = false;
    try {
      copyNativeTextureDescriptor(prefix(texture), prefix(source));
      const link = record(texture.field128);
      link.field8 = link; link.field4 = link; link.fieldc = null;
      link.field0 = NATIVE_TEXTURE_LINK_VTABLE;
      texture.field0 = NATIVE_TEXTURE_VTABLE;
      linkReady = true;
      const library = pointer(source.field124);
      texture.field124 = nil(library) ? null : pointer(call("getRawMemoryLibrary", library));
      assignCounted(link, pointer(source.field134));
      texture.field13c = -1; texture.field140 = -1; texture.field138 = 0;
      return texture;
    } catch (error) {
      if (!Number.isInteger(error?.nativeCode)) throw error;
      if (linkReady) clearLink(texture.field128);
      texture.field0 = NATIVE_TEXTURE_BASE_VTABLE;
      throw error;
    }
  }
  function assignCounted(link, target) {
    const previous = pointer(link.fieldc);
    if (target !== previous) {
      if (link.field4 !== link) {
        record(previous).fieldc = (signed(previous.fieldc) - 1) | 0;
        links.detach(link);
      }
      link.fieldc = target;
      if (!nil(target)) {
        if (link.field0 === NATIVE_TEXTURE_LINK_VTABLE) links.link(link, target);
        else call("linkNativeTextureData", link, target);
        record(target).fieldc = (signed(target.fieldc) + 1) | 0;
      }
      release(previous);
    }
  }
  function constructSource(texture, libraries, path, width, height, flag, color, coat = false) {
    texture = textureView(texture);
    record(texture).field0 = NATIVE_TEXTURE_BASE_VTABLE;
    let baseReady = false, linkReady = false;
    try {
      if (!Number.isInteger(flag) || flag < 0 || flag > 255) fail("source flag byte");
      texture.field11c = flag;
      texture.fieldc = signed(width);
      texture.field120 = signed(color);
      texture.field10 = signed(height);
      texture.field14 = ((width + 3) | 0) & ~3;
      const descriptor = prefix(texture);
      new DataView(descriptor.buffer, descriptor.byteOffset, descriptor.byteLength).setInt32(0, 0, true);
      texture.field8 = 0;
      if (!(path instanceof Uint8Array)) fail("NUL-terminated source path bytes");
      const end = path.indexOf(0);
      if (end < 0) fail("NUL-terminated source path bytes");
      baseReady = true;
      copyNativeTextureBytes(texture.field18, path, end + 1);
      const link = record(texture.field128);
      link.field8 = link; link.field4 = link; link.fieldc = null;
      link.field0 = NATIVE_TEXTURE_LINK_VTABLE;
      linkReady = true;
      texture.field0 = NATIVE_TEXTURE_VTABLE;
      texture.field124 = nil(pointer(libraries)) ? null : pointer(call("getRawMemoryLibrary", libraries));
      assignCounted(link, createNativeTextureSources(world).lookup(texture, coat));
      texture.field13c = -1; texture.field140 = -1; texture.field138 = 0;
      return texture;
    } catch (error) {
      if (!Number.isInteger(error?.nativeCode)) throw error;
      if (linkReady) clearLink(texture.field128);
      if (baseReady) texture.field0 = NATIVE_TEXTURE_BASE_VTABLE;
      throw error;
    }
  }
  function destroy(texture, flags = 1) {
    record(texture);
    if (!Number.isInteger(flags) || flags < 0 || flags > 0xffffffff) fail("unsigned destructor flags");
    if (world?.destroyNativeTexture !== undefined || texture.field0 !== NATIVE_TEXTURE_VTABLE) {
      return call("destroyNativeTexture", texture, flags);
    }
    texture.field0 = NATIVE_TEXTURE_VTABLE;
    let linkStarted = false;
    try {
      const library = pointer(texture.field124);
      if (!nil(library)) {
        call("deleteRawMemoryLibrary", library, 1);
        texture.field124 = null;
      }
      linkStarted = true;
      clearLink(record(texture.field128));
    } catch (error) {
      if (!Number.isInteger(error?.nativeCode)) throw error;
      if (!linkStarted) clearLink(record(texture.field128));
      texture.field0 = NATIVE_TEXTURE_BASE_VTABLE;
      throw error;
    }
    texture.field0 = NATIVE_TEXTURE_BASE_VTABLE;
    if (flags & 1) call("freeNativePetConstruction", texture);
    return texture;
  }
  function clearSlot(array, index) {
    const previous = pointer(array[slot(array, index)]);
    if (!nil(previous)) {
      destroy(previous, 1);
      array[index] = null;
    }
  }
  function copySlot(destination, destinationIndex, source, sourceIndex) {
    clearSlot(destination, destinationIndex);
    if (nil(pointer(source[slot(source, sourceIndex)]))) {
      destination[destinationIndex] = null;
      return;
    }
    const allocation = pointer(call("allocateNativePetConstruction", 0x144));
    if (nil(allocation)) {
      destination[destinationIndex] = null;
      return;
    }
    let copy;
    try {
      copy = constructCopy(allocation, source[sourceIndex]);
    } catch (error) {
      if (Number.isInteger(error?.nativeCode)) call("freeNativePetConstruction", allocation);
      throw error;
    }
    destination[destinationIndex] = copy;
  }
  return { constructCopy, constructSource, destroy, clearSlot, copySlot,
    lockPixels: images.lockPixels, unlockPixels: images.unlockPixels, unlockSourcePixels: images.unlockSourcePixels };
}
