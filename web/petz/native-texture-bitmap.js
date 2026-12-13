import {createNativeTextureBitmapStorage} from './native-texture-bitmap-storage.js';
export {createNativeTextureBitmapStorage};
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
import {releaseNativeFilmstripColorRemap} from './native-filmstrip-color-remap.js';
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
    releaseNativeFilmstripColorRemap(world,bitmap);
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
  function load(bitmap, path, compressed, secondFlag, thirdFlag, fallback = null) {
    record(bitmap);
    const temporary = memory.construct({}, pointer(bitmap.field4));
    let destroying = false;
    try {
      let result = false;
      // A loose texture can fill a missing reference. The original library and
      // file lookup still take precedence. Flag 8 restricts the retry to disk.
      if (!nil(pointer(path)) && (loading.load(temporary, path, "rb", 0, !fallback) === 0 ||
          fallback && loading.load(temporary, fallback, "rb", 8, true) === 0)) {
        if (byte(bitmap.field110)) { releaseSprites(bitmap); clearMembers(bitmap); }
        if (byte(compressed)) {
          bitmap.fieldc = 2;
          if (world?.decodeNativeBitmapMemory === undefined) createNativeTextureCodec(world).decode(bitmap, temporary, 250, 1, Boolean(fallback));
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
