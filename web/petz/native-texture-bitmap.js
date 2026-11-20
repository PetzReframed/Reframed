import {isNativePaintFilmTable} from './native-paint-module.js';
import {isNativeGoldfishFilmTable} from './native-goldfish.js';
import {isNativeXmasDecorationFilmTable} from './native-xmas-decoration.js';
import {isNativeLegacyEasterEggFilmTable} from './native-legacy-easter-tables.js';
import {isNativePropellerPlaneFilmTable} from './native-propeller-plane.js';
import {isNativeSurpriseFilmTable} from './native-surprise.js';
import {isNativeTumbleweedFilmTable} from './native-tumbleweed.js';
import {isNativeDesertTortoiseFilmTable} from './native-desert-tortoise.js';
import {isNativeCircusCannonFilmTable} from './native-circus-cannon.js';
import {isNativeConfettiFilmstripTable} from './native-confetti-ball.js';
import {isNativeKitchenFilmTable} from './native-kitchen-prop-tables.js';
import {isNativeNurseryFilmTable} from './native-nursery-prop-construction.js';
import {isNativeEnchantedBoxFilmTable} from './native-enchanted-box-construction.js';
import {isNativePillowFilmstripTable} from './native-toy-resource-initialization.js';
import {isNativeTreatFilmstripTable} from './native-sprite-treat-box.js';
import {isNativeCrumbFilmstripTable} from './native-sprite-food.js';
import {isNativeMistFilmstripTable} from './native-sprite-spray.js';
import {isNativePomPomFilmstripTable} from './native-yellow-cat-dancer.js';
import {isNativeSnowballFilmstripTable} from './native-snowball.js';
import {isNativePirateFlagFilmstripTable} from './native-pirate-flag.js';
import {isNativeRagdollFilmstripTable} from './native-toy-ragdoll.js';
import {isNativeEditorIconsTable} from './native-editor-area-construction.js';
import {isNativeAdoptionBackgroundFilmTable} from './native-adoption-background-initialization.js';
import {isNativeFamilyRoomFireFilmTable} from './native-family-room-background.js';
import {createNativeSpriteLoading} from './native-sprite-loading.js';
import {createNativeStackDestruction} from './native-stack-destruction.js';
import {nativeStackStorage,NATIVE_STACK_VTABLE} from './native-stack-storage.js';
import { createNativeRawMemory } from "./native-raw-memory.js";
import { createNativeMemoryLoading } from "./native-memory-loading.js";
import { createNativeMemoryDestruction } from "./native-memory-destruction.js";
import { createNativeTextureDrawing } from "./native-texture-drawing.js";
import { createNativeTextureDib } from "./native-texture-dib.js";
import { createNativeTextureCodec } from "./native-texture-codec.js";
export { NATIVE_TEXTURE_BITMAP_SURFACE_VTABLE } from "./native-bitmap-surface.js";
import { NATIVE_TEXTURE_BITMAP_SURFACE_VTABLE } from "./native-bitmap-surface.js";
import { nativeRuntimeMemoryFor } from "../shared/native-runtime-memory.js";

// XBitmap434980/434a70/434a50, reset434ba0, file load4361b0;
// DIB4396d0/4396f0 and reached type2 rectangle439490.
// Codec4376e0 defaults to native-texture-codec.js; optional override:
// decodeNativeBitmapMemory(bitmap,memory,250,forcePalette).
// Direct439c30 defaults to native-texture-dib.js; optional override:
// loadNativeBitmapDib(dib,bytes,thirdFlag,secondFlag).
// Type2 drawing defaults to native-texture-drawing.js; drawNativeBitmap can
// override the entire435540 body and is required for initial non-type2 modes.
// Other-mode/unknown-surface rectangles require getNativeBitmapRectangle.
// Synchronous actor-free world services retain this=world.
export const NATIVE_TEXTURE_BITMAP_VTABLE = Object.freeze({ address: 0x5a8a78 });
const LIBRARY_BASE = Object.freeze({ address: 0x5aa31c });
const VIEW_BASE = Object.freeze({ address: 0x5a8a84 });
const fail = name => { throw new Error(`Native texture bitmap requires ${name}.`); };
const nil = value => value === null || value === 0;
const pointer = value => {
  if (value === undefined || typeof value === "boolean") fail("explicit pointer or null");
  return value;
};
const record = value => {
  if (!value || typeof value !== "object" || Array.isArray(value)) fail("live record");
  return value;
};
const signed = value => {
  if (!Number.isInteger(value) || value < -2147483648 || value > 2147483647) fail("signed DWORD");
  return value;
};
const byte = value => {
  if (typeof value === "boolean") return Number(value);
  if (!Number.isInteger(value) || value < 0 || value > 255) fail("byte flag");
  return value;
};
const unsigned = value => {
  if (!Number.isInteger(value) || value < 0 || value > 0xffffffff) fail("unsigned DWORD");
  return value;
};

const bitmapViews = new WeakSet();
export function createNativeTextureBitmapStorage(backing) {
  if (!(backing instanceof Uint8Array) || backing.length !== 0x150) fail("allocated 0x150-byte bitmap");
  const heap = nativeRuntimeMemoryFor(backing);
  if (heap) {
    heap.bytes(backing);
    if (bitmapViews.has(backing)) return backing;
    const data = () => { const raw = heap.bytes(backing); return new DataView(raw.buffer, raw.byteOffset, raw.byteLength); };
    const dib = { backing: heap.bytes(backing, 0x11c, 0x28) };
    heap.bindView(dib, heap.owner(backing));
    Object.defineProperty(backing, "field11c", { value: dib, enumerable: true });
    const path = heap.bytes(backing, 0x10, 0x100);
    Object.defineProperty(backing, "field10", { enumerable: true, get: () => { heap.bytes(backing); return path; } });
    for (const offset of [0, 4, 8, 0x114, 0x148]) Object.defineProperty(backing, `field${offset.toString(16)}`, {
      enumerable: true, get: () => heap.readPointer(backing, offset), set: value => heap.writePointer(backing, offset, value),
    });
    for (const [offset, width] of [[0xc, 4], [0x110, 1], [0x112, 2], [0x118, 1]]) Object.defineProperty(backing, `field${offset.toString(16)}`, {
      enumerable: true,
      get: () => width === 4 ? data().getInt32(offset, true) : width === 2 ? data().getUint16(offset, true) : data().getUint8(offset),
      set: value => width === 4 ? data().setInt32(offset, value, true) : width === 2 ? data().setUint16(offset, value, true) : data().setUint8(offset, value),
    });
    Object.defineProperty(dib, "fieldc", { enumerable: true,
      get: () => heap.readPointer(backing, 0x128), set: value => heap.writePointer(backing, 0x128, value),
    });
    for (const offset of [0, 4, 8, 0x10, 0x14, 0x18, 0x1c, 0x20, 0x21, 0x24]) {
      const small = offset === 0x20 || offset === 0x21;
      Object.defineProperty(dib, `field${offset.toString(16)}`, { enumerable: true,
        get: () => small ? data().getUint8(0x11c + offset) : data().getInt32(0x11c + offset, true),
        set: value => small ? data().setUint8(0x11c + offset, value) : data().setInt32(0x11c + offset, value, true),
      });
    }
    bitmapViews.add(backing); return backing;
  }
  const view = new DataView(backing.buffer, backing.byteOffset, backing.byteLength);
  const bitmap = { field10: backing.subarray(0x10, 0x110), field11c: {} };
  for (const [offset, width] of [[0xc, 4], [0x110, 1], [0x112, 2], [0x118, 1]]) {
    Object.defineProperty(bitmap, `field${offset.toString(16)}`, { enumerable: true,
      get: () => width === 4 ? view.getInt32(offset, true) : width === 2 ? view.getUint16(offset, true) : view.getUint8(offset),
      set: value => width === 4 ? view.setInt32(offset, value, true) : width === 2 ? view.setUint16(offset, value, true) : view.setUint8(offset, value),
    });
  }
  for (const offset of [0, 4, 8, 0x10, 0x14, 0x18, 0x1c, 0x20, 0x21, 0x24]) {
    const small = offset === 0x20 || offset === 0x21;
    Object.defineProperty(bitmap.field11c, `field${offset.toString(16)}`, { enumerable: true,
      get: () => small ? view.getUint8(0x11c + offset) : view.getInt32(0x11c + offset, true),
      set: value => small ? view.setUint8(0x11c + offset, value) : view.setInt32(0x11c + offset, value, true),
    });
  }
  return bitmap;
}

export function createNativeTextureBitmap(world) {
  const memory = createNativeRawMemory(world), loading = createNativeMemoryLoading(world);
  const destruction = createNativeMemoryDestruction(world);
  const call = (name, ...args) => {
    if (typeof world?.[name] !== "function") fail(name);
    const result = world[name].call(world, ...args);
    if (result && typeof result.then === "function") fail(`synchronous ${name}`);
    return result;
  };
  function zeroDib(dib) {
    for (const name of ["field24", "field14", "field10", "field1c", "field18", "field20", "field21"]) dib[name] = 0;
  }
  function clearDib(dib) {
    const previous = pointer(record(dib).fieldc);
    zeroDib(dib);
    if (!nil(previous)) call("freeNativePetConstruction", previous);
    dib.fieldc = null;
  }
  function destroyBase(bitmap) {
    bitmap.field0 = LIBRARY_BASE;
    const library = pointer(bitmap.field4);
    if (!nil(library)) { call("deleteRawMemoryLibrary", library, 1); bitmap.field4 = null; }
  }
  function clearMembers(bitmap, wordFirst = false) {
    clearDib(record(bitmap.field11c));
    const auxiliary = pointer(bitmap.field114);
    if (!nil(auxiliary)) { if(world.destroyNativeBitmapAuxiliary!==undefined)call("destroyNativeBitmapAuxiliary", auxiliary, 1);
      else {const stack=nativeStackStorage(auxiliary);if(stack.field0!==NATIVE_STACK_VTABLE)call("destroyNativeBitmapAuxiliary", auxiliary, 1);else createNativeStackDestruction(world).deleteStack(stack,1);} bitmap.field114 = null; }
    bitmap.field114 = null; bitmap.fieldc = 0;
    if (wordFirst) bitmap.field112 = 0;
    if (!(bitmap.field10 instanceof Uint8Array) || !bitmap.field10.length) fail("bitmap filename bytes");
    bitmap.field10[0] = 0; bitmap.field110 = 0;
    if (!wordFirst) bitmap.field112 = 0;
    bitmap.field118 = 0;
  }
  function releaseSprites(bitmap) {
    const shared = pointer(bitmap.field148);
    if (nil(shared)) return;
    shared.field0 = (signed(record(shared).field0) - 1) | 0;
    if (shared.field0 === 0) {
      for (let i = 0; i < unsigned(shared.field88); i++) {
        const array = shared.field84, heap = nativeRuntimeMemoryFor(array);
        if (heap ? i * 4 + 4 > heap.bytes(array).length : !Array.isArray(array) || i >= array.length) fail("allocated bitmap sprite entry");
        const value = pointer(heap ? heap.readPointer(array, i * 4) : array[i]);
        if (!nil(value)) {
          if(world.destroyNativeBitmapSpriteData!==undefined)call("destroyNativeBitmapSpriteData", value);
          else createNativeSpriteLoading(world).destroy(value);
          call("freeNativePetConstruction", value);
        }
      }
      shared.field88 = 0;
    }
    bitmap.field148 = null;
  }
  function reset(bitmap) {
    record(bitmap);
    releaseSprites(bitmap);
    clearMembers(bitmap, true);
  }
  function construct(bitmap, libraries) {
    if (bitmap instanceof Uint8Array && nativeRuntimeMemoryFor(bitmap)) bitmap = createNativeTextureBitmapStorage(bitmap);
    record(bitmap).field0 = LIBRARY_BASE; bitmap.field4 = null;
    bitmap.field8 = VIEW_BASE;
    let dibReady = false;
    try {
      zeroDib(record(bitmap.field11c)); bitmap.field11c.fieldc = null;
      dibReady = true;
      bitmap.field0 = NATIVE_TEXTURE_BITMAP_VTABLE;
      bitmap.field8 = NATIVE_TEXTURE_BITMAP_SURFACE_VTABLE;
      bitmap.field4 = nil(pointer(libraries)) ? null : pointer(call("getRawMemoryLibrary", libraries));
      bitmap.field114 = null; bitmap.field148 = null;
      clearMembers(bitmap);
      return bitmap;
    } catch (error) {
      if (!Number.isInteger(error?.nativeCode)) throw error;
      if (dibReady) clearDib(bitmap.field11c);
      bitmap.field8 = VIEW_BASE;
      destroyBase(bitmap);
      throw error;
    }
  }
  function destroy(bitmap, flags = 1) {
    record(bitmap); unsigned(flags);
    if (world?.destroyNativeBitmap !== undefined || bitmap.field0 !== NATIVE_TEXTURE_BITMAP_VTABLE && !isNativeNurseryFilmTable(bitmap.field0) && !isNativeKitchenFilmTable(bitmap.field0) && !isNativeEnchantedBoxFilmTable(bitmap.field0) && !isNativeFamilyRoomFireFilmTable(bitmap.field0) && !isNativePillowFilmstripTable(bitmap.field0) && !isNativeTreatFilmstripTable(bitmap.field0) && !isNativeCrumbFilmstripTable(bitmap.field0) && !isNativeMistFilmstripTable(bitmap.field0) && !isNativePomPomFilmstripTable(bitmap.field0) && !isNativeRagdollFilmstripTable(bitmap.field0) && !isNativeSnowballFilmstripTable(bitmap.field0) && !isNativeLegacyEasterEggFilmTable(bitmap.field0) && !isNativeCircusCannonFilmTable(bitmap.field0) && !isNativeConfettiFilmstripTable(bitmap.field0) && !isNativeTumbleweedFilmTable(bitmap.field0) && !isNativeDesertTortoiseFilmTable(bitmap.field0) && !isNativePaintFilmTable(bitmap.field0) && !isNativeGoldfishFilmTable(bitmap.field0) && !isNativeXmasDecorationFilmTable(bitmap.field0) && !isNativePropellerPlaneFilmTable(bitmap.field0) && !isNativeSurpriseFilmTable(bitmap.field0) && !isNativePirateFlagFilmstripTable(bitmap.field0) && !isNativeEditorIconsTable(bitmap.field0) && !isNativeAdoptionBackgroundFilmTable(bitmap.field0)) {
      return call("destroyNativeBitmap", bitmap, flags);
    }
    bitmap.field0 = NATIVE_TEXTURE_BITMAP_VTABLE; bitmap.field8 = NATIVE_TEXTURE_BITMAP_SURFACE_VTABLE;
    let dibStarted = false, baseStarted = false;
    try {
      releaseSprites(bitmap);
      clearMembers(bitmap);
      dibStarted = true;
      clearDib(bitmap.field11c);
      bitmap.field8 = VIEW_BASE;
      baseStarted = true;
      destroyBase(bitmap);
    } catch (error) {
      if (!Number.isInteger(error?.nativeCode)) throw error;
      if (!dibStarted) clearDib(bitmap.field11c);
      if (!baseStarted) { bitmap.field8 = VIEW_BASE; destroyBase(bitmap); }
      throw error;
    }
    if (flags & 1) call("freeNativePetConstruction", bitmap);
    return bitmap;
  }
  function load(bitmap, path, compressed, secondFlag, thirdFlag) {
    record(bitmap);
    const temporary = memory.construct({}, pointer(bitmap.field4));
    let destroying = false;
    try {
      let result = false;
      if (!nil(pointer(path)) && loading.load(temporary, path, "rb", 0, true) === 0) {
        if (byte(bitmap.field110)) { releaseSprites(bitmap); clearMembers(bitmap); }
        if (byte(compressed)) {
          bitmap.fieldc = 2;
          if (world?.decodeNativeBitmapMemory === undefined) createNativeTextureCodec(world).decode(bitmap, temporary, 250, 1);
          else call("decodeNativeBitmapMemory", bitmap, temporary, 250, 1);
          result = true;
        } else {
          const pixels = pointer(memory.lock(temporary, 0, 0));
          if (!nil(pixels)) {
            result = byte(world?.loadNativeBitmapDib === undefined
              ? createNativeTextureDib(world).load(bitmap.field11c, pixels, thirdFlag, secondFlag)
              : call("loadNativeBitmapDib", bitmap.field11c, pixels, thirdFlag, secondFlag)) !== 0;
            memory.unlock(temporary);
          }
        }
        if (result) { bitmap.fieldc = 2; bitmap.field110 = 1; }
      }
      destroying = true;
      destruction.destroy(temporary);
      return result;
    } catch (error) {
      if (Number.isInteger(error?.nativeCode) && !destroying) destruction.destroy(temporary);
      throw error;
    }
  }
  // Complete memory overload436380: unlike file loading this owns no XMemory.
  function loadMemory(bitmap, input, compressed, secondFlag, thirdFlag) {
    record(bitmap);
    if (byte(bitmap.field110)) { releaseSprites(bitmap); clearMembers(bitmap); }
    let result;
    if (byte(compressed)) {
      bitmap.fieldc = 2;
      if (world?.decodeNativeBitmapMemory === undefined) createNativeTextureCodec(world).decode(bitmap, input, 250, 1);
      else call("decodeNativeBitmapMemory", bitmap, input, 250, 1);
      result = true;
    } else {
      const pixels = pointer(memory.lock(input, 0, 0));
      if (nil(pixels)) return false;
      result = byte(world?.loadNativeBitmapDib === undefined
        ? createNativeTextureDib(world).load(bitmap.field11c, pixels, thirdFlag, secondFlag)
        : call("loadNativeBitmapDib", bitmap.field11c, pixels, thirdFlag, secondFlag)) !== 0;
      memory.unlock(input);
    }
    if (result) { bitmap.fieldc = 2; bitmap.field110 = 1; }
    return result;
  }
  function rectangle(bitmap, output) {
    record(bitmap); record(output);
    if (world?.getNativeBitmapRectangle !== undefined ||
        bitmap.field8 !== NATIVE_TEXTURE_BITMAP_SURFACE_VTABLE || signed(bitmap.fieldc) !== 2) {
      return call("getNativeBitmapRectangle", bitmap, output);
    }
    const dib = record(bitmap.field11c), width = signed(dib.field4), height = signed(dib.field0);
    output.field0 = 0; output.field4 = 0; output.field8 = width; output.fieldc = height;
    return output;
  }
  const draw = (bitmap, frame, texture, area, clip, color) => world?.drawNativeBitmap === undefined
    ? createNativeTextureDrawing(world).draw(bitmap, frame, texture, area, clip, color)
    : call("drawNativeBitmap", bitmap, frame, texture, area, clip, color);
  return { construct, destroy, reset, load, loadMemory, rectangle, draw };
}
