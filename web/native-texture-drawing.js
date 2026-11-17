import {isNativeEditorDrawPortTable} from './native-editor-area-construction.js';
import {nativeRuntimeMemoryFor,nativeRuntimeByteDataView,nativeRuntimePointerWordsAreDirect} from './native-runtime-memory.js';
import { createNativeTextureImages, copyNativeTextureBytes, NATIVE_TEXTURE_VTABLE } from "./native-texture-images.js";
import { createNativeTextureDibDrawing } from "./native-texture-dib-drawing.js";
import { createNativeTextureSprite } from "./native-texture-sprite.js";

// Type1/type2 entry paths of435540; complete indexed DIB blit43a210.
// Drawing can reenter source loading through the destination pixel virtual.
// Pixel factories and vtable identities are used only at call time.
// Known texture views: rectangle4925d0, origin439360, stride51bc70.
// Other surfaces require getNativeTextureRectangle/Origin/Stride and
// lockNativeTexturePixels. Every service is synchronous and this=world.
// Nonindexed439e90 defaults to native-texture-dib-drawing.js; blitNativeBitmapDib
// overrides that body. Unknown surfaces also require getNativeTextureBitDepth.
// Sprite bounds and reached4358f5 default to native-texture-sprite.js.
// drawNativeBitmap retains its initial sprite/unknown-mode override;
// drawNativeBitmapSpriteClipped overrides the reached4358f5 tail.
const fail = name => { throw new Error(`Native texture drawing requires ${name}.`); };
const nil = value => value === null || value === 0;
const record = value => {
  if (!value || typeof value !== "object" || Array.isArray(value)) fail("live record");
  return value;
};
const signed = value => {
  if (!Number.isInteger(value) || value < -2147483648 || value > 2147483647) fail("signed DWORD");
  return value;
};
const pointer = value => {
  if (value === undefined || typeof value === "boolean") fail("explicit pointer or null");
  return value;
};
const byte = value => {
  if (!Number.isInteger(value) || value < 0 || value > 255) fail("byte flag");
  return value;
};
const add = (a, b) => (signed(a) + signed(b)) | 0;
const sub = (a, b) => (signed(a) - signed(b)) | 0;
const areaFields = ["field0", "field4", "field8", "fieldc"];
function tail(bytes, offset) {
  if (!(bytes instanceof Uint8Array) || offset < 0 || offset > bytes.length) fail("in-bounds pixel pointer");
  return bytes.subarray(offset);
}
// Only ordinary views use the offset copy: custom view methods/properties retain their original calls.
function directIndexedBytes(bytes) {
  return ArrayBuffer.isView(bytes) && Object.getPrototypeOf(bytes) === Uint8Array.prototype &&
    !Object.hasOwn(bytes, 'subarray') && !Object.hasOwn(bytes, 'set') && !Object.hasOwn(bytes, 'constructor') &&
    !Object.hasOwn(bytes, 'buffer') && !Object.hasOwn(bytes, 'length') && !Object.hasOwn(bytes, 'byteOffset') && !Object.hasOwn(bytes, 'byteLength') &&
    Object.getPrototypeOf(bytes.buffer) === ArrayBuffer.prototype;
}
function copyIndexedRow(destination, source, destinationOffset, sourceOffset, count) {
  if (directIndexedBytes(destination) && directIndexedBytes(source) && destinationOffset >= 0 && destinationOffset <= destination.length &&
      sourceOffset >= 0 && sourceOffset <= source.length && count <= destination.length - destinationOffset && count <= source.length - sourceOffset &&
      (destination.buffer !== source.buffer || destination.byteOffset + destinationOffset + count <= source.byteOffset + sourceOffset ||
       source.byteOffset + sourceOffset + count <= destination.byteOffset + destinationOffset)) {
    // The former disjoint copy made two tails and a source subview per row.
    if (count <= 48) for (let i = 0; i < count; i++) destination[destinationOffset + i] = source[sourceOffset + i];
    else destination.set(source.subarray(sourceOffset, sourceOffset + count), destinationOffset);
    return;
  }
  copyNativeTextureBytes(tail(destination, destinationOffset), tail(source, sourceOffset), count);
}

export function createNativeTextureDrawing(world) {
  const call = (name, ...args) => {
    const receiver=args[0],memory=nativeRuntimeMemoryFor(receiver),table=memory?memory.readPointer(receiver,0):receiver?.field0;
    if (world?.[name]===undefined && (table?.address===0x5aa34c||isNativeEditorDrawPortTable(table))) {
      // nativeRuntimeByteDataView(surface): a DataView over heap.bytes(surface)
      // with its checks and failures, or null when no heap owns surface.
      const surface=args[0],d=nativeRuntimeByteDataView(surface);if(!d)fail('shared XDrawPort');const out=args[1];
      if(name==='getNativeTextureOrigin'){out.field0=d.getInt32(12,true);out.field4=d.getInt32(16,true);return out;}
      if(name==='getNativeTextureRectangle'){out.field0=0;out.field4=0;out.field8=d.getInt32(20,true);out.fieldc=d.getInt32(24,true);return out;}
      if(name==='getNativeTextureStride')return d.getInt32(28,true);
      if(name==='lockNativeTexturePixels')return nativeRuntimeMemoryFor(surface).readPointer(surface,0x94);
      if(name==='unlockNativeTexturePixels')return;
      if(name==='getNativeTextureBitDepth')return d.getInt32(8,true);
    }
    if (typeof world?.[name] !== "function") fail(name);
    const result = world[name].call(world, ...args);
    if (result && typeof result.then === "function") fail(`synchronous ${name}`);
    return result;
  };
  // The surface services below take call()'s steps for their own name, with
  // no argument arrays: port() is its XDrawPort test and DataView (null when
  // call() would ask world), serve() its world call. A memo (draw's geometry,
  // blitIndexed, one sprite frame blit) keeps the table and DataView that port
  // resolved for a surface while only reads have run since: each resolution
  // would return them again. serve() and the texture lock clear it, as world
  // code may run there; null resolves on every call.
  const fresh = () => ({ held: false, surface: null, table: null, data: null, pure: true });
  function port(memo, name, surface) {
    let table;
    if (memo !== null && memo.held && memo.surface === surface) table = memo.table;
    else {
      const memory = nativeRuntimeMemoryFor(surface);
      table = memory ? memory.readPointer(surface, 0) : surface?.field0;
      // Held only for a heap whose byte and pointer methods are its own.
      if (memo !== null) { memo.held = memory !== null && nativeRuntimePointerWordsAreDirect(memory); memo.surface = surface; memo.table = table; memo.data = null; }
    }
    if (world?.[name] !== undefined || !(table?.address === 0x5aa34c || isNativeEditorDrawPortTable(table))) return null;
    if (memo !== null && memo.data !== null) return memo.data;
    const d = nativeRuntimeByteDataView(surface); if (!d) fail('shared XDrawPort');
    if (memo !== null) memo.data = d;
    return d;
  }
  // serve(memo, name, surface[, output]): call() with the same arguments.
  function serve(memo, name, surface, output) {
    if (memo !== null) { memo.held = false; memo.pure = false; }
    if (typeof world?.[name] !== "function") fail(name);
    const result = arguments.length === 3 ? world[name].call(world, surface) : world[name].call(world, surface, output);
    if (result && typeof result.then === "function") fail(`synchronous ${name}`);
    return result;
  }
  function rectangleIn(memo, surface, output) {
    if (world?.getNativeTextureRectangle !== undefined || record(surface).field0 !== NATIVE_TEXTURE_VTABLE) {
      const d = port(memo, "getNativeTextureRectangle", surface);
      if (d === null) return record(serve(memo, "getNativeTextureRectangle", surface, output));
      output.field0 = 0; output.field4 = 0; output.field8 = d.getInt32(20, true); output.fieldc = d.getInt32(24, true);
      return record(output);
    }
    const prefix = surface.field4;
    if (!(prefix instanceof Uint8Array) || prefix.length < 16) fail("texture rectangle bytes");
    const view = new DataView(prefix.buffer, prefix.byteOffset, prefix.byteLength);
    for (let i = 0; i < 4; i++) output[areaFields[i]] = view.getInt32(i * 4, true);
    return output;
  }
  function originIn(memo, surface, output) {
    if (world?.getNativeTextureOrigin !== undefined || record(surface).field0 !== NATIVE_TEXTURE_VTABLE) {
      const d = port(memo, "getNativeTextureOrigin", surface);
      if (d === null) return record(serve(memo, "getNativeTextureOrigin", surface, output));
      output.field0 = d.getInt32(12, true); output.field4 = d.getInt32(16, true);
      return record(output);
    }
    output.field0 = 0; output.field4 = 0;
    return output;
  }
  function strideIn(memo, surface) {
    if (world?.getNativeTextureStride === undefined && record(surface).field0 === NATIVE_TEXTURE_VTABLE) return signed(surface.field14);
    const d = port(memo, "getNativeTextureStride", surface);
    return signed(d === null ? serve(memo, "getNativeTextureStride", surface) : d.getInt32(28, true));
  }
  function lockIn(memo, surface) {
    if (world?.lockNativeTexturePixels === undefined && record(surface).field0 === NATIVE_TEXTURE_VTABLE) {
      if (memo !== null) memo.held = false;
      return pointer(createNativeTextureImages(world).lockPixels(surface));
    }
    const d = port(memo, "lockNativeTexturePixels", surface);
    return pointer(d === null ? serve(memo, "lockNativeTexturePixels", surface) : nativeRuntimeMemoryFor(surface).readPointer(surface, 0x94));
  }
  function bitDepthIn(memo, surface) {
    if (world?.getNativeTextureBitDepth === undefined && record(surface).field0 === NATIVE_TEXTURE_VTABLE) return 8;
    const d = port(memo, "getNativeTextureBitDepth", surface);
    return signed(d === null ? serve(memo, "getNativeTextureBitDepth", surface) : d.getInt32(8, true));
  }
  function rectangle(surface, output) { return rectangleIn(null, surface, output); }
  function origin(surface, output) { return originIn(null, surface, output); }
  function stride(surface) { return strideIn(null, surface); }
  function lock(surface) { return lockIn(null, surface); }
  function unlock(surface) {
    if (world?.unlockNativeTexturePixels === undefined && record(surface).field0 === NATIVE_TEXTURE_VTABLE) return createNativeTextureImages(world).unlockPixels(surface);
    return port(null, "unlockNativeTexturePixels", surface) === null ? serve(null, "unlockNativeTexturePixels", surface) : undefined;
  }
  function bitDepth(surface) { return bitDepthIn(null, surface); }
  const { blitDib, getPalette: palette } = createNativeTextureDibDrawing(world, { rectangle, origin, stride, lock, bitDepth });
  // The views of one sprite frame blit (43a970, native-texture-sprite-pixels.js).
  // From its lock to its depth read the blit makes no call but these (it reads
  // the sprite, its descriptor, area and sourcePoint), so they share one memo;
  // its palette (the run kernel's only call) and unlock end it.
  function held() {
    const memo = fresh();
    return {
      lock: surface => lockIn(memo, surface), stride: surface => strideIn(memo, surface),
      origin: (surface, output) => originIn(memo, surface, output), rectangle: (surface, output) => rectangleIn(memo, surface, output),
      bitDepth: surface => bitDepthIn(memo, surface),
      palette: () => { memo.held = false; return palette(); },
      unlock: surface => { memo.held = false; return unlock(surface); },
    };
  }
  const sprites = createNativeTextureSprite(world, { held });
  function blitIndexedIn(memo, dib, surface, area, sourcePoint) {
    record(dib);
    if (byte(dib.field20) === 0 || signed(dib.field8) !== 8) return false;
    const offset = originIn(memo, surface, {});
    let x = add(offset.field0, record(area).field0);
    const bounds = rectangleIn(memo, surface, {}), position = originIn(memo, surface, {});
    let y = sub(sub(sub(bounds.fieldc, bounds.field4), position.field4), area.field4);
    y = sub(y, 1);
    if (!nil(pointer(sourcePoint))) {
      x = sub(x, record(sourcePoint).field0);
      y = add(y, sourcePoint.field4);
    }
    const copiedWidth = signed(dib.field4) >>> 0, source = pointer(dib.fieldc);
    const destination = lockIn(memo, surface), destinationStride = strideIn(memo, surface);
    let destinationOffset = add(Math.imul(destinationStride, y), x), sourceOffset = 0;
    const rows = Math.min(signed(dib.field0) >>> 0, sub(area.fieldc, area.field4) >>> 0);
    for (let row = 0; row < rows; row++) {
      if (row >= 1048576) fail("bounded bitmap row traversal");
      if (copiedWidth) copyIndexedRow(destination, source, destinationOffset, sourceOffset, copiedWidth);
      destinationOffset = sub(destinationOffset, destinationStride);
      sourceOffset = add(sourceOffset, dib.field4);
    }
    return true;
  }
  function blitIndexed(dib, surface, area, sourcePoint) { return blitIndexedIn(fresh(), dib, surface, area, sourcePoint); }
  function draw(bitmap, frame, surface, requested, clip, color) {
    record(bitmap);
    const initialKind = signed(bitmap.fieldc);
    if (initialKind !== 2 && (initialKind !== 1 || world?.drawNativeBitmap !== undefined)) {
      return call("drawNativeBitmap", bitmap, frame, surface, requested, clip, color);
    }
    let width, height, shared, chosen;
    if (initialKind === 1) {
      const bounds = {};
      shared = bitmap.field148; chosen = sprites.bounds(shared, bounds, frame);
      width = sub(bounds.field8, bounds.field0); height = sub(bounds.fieldc, bounds.field4);
    } else {
      const dib = record(bitmap.field11c);
      width = signed(dib.field4); height = signed(dib.field0);
    }
    const area = {}, sourcePoint = { field0: 0, field4: 0 };
    for (const name of areaFields) area[name] = signed(record(requested)[name]);
    if (width === 0 || height === 0) return;
    if (width < sub(area.field8, area.field0)) area.field8 = add(area.field0, width);
    if (height < sub(area.fieldc, area.field4)) area.fieldc = add(area.field4, height);
    if (!nil(pointer(clip)) && clip !== requested &&
        !areaFields.every(name => signed(record(clip)[name]) === signed(requested[name]))) {
      if (area.field0 < signed(clip.field0)) sourcePoint.field0 = sub(clip.field0, area.field0);
      if (area.field4 < signed(clip.field4)) sourcePoint.field4 = sub(clip.field4, area.field4);
      if (area.field0 >= signed(clip.field8) || area.field4 >= signed(clip.fieldc) ||
          area.field8 <= signed(clip.field0) || area.fieldc <= signed(clip.field4)) {
        for (const name of areaFields) area[name] = 0;
      } else {
        area.field0 = Math.max(area.field0, clip.field0); area.field4 = Math.max(area.field4, clip.field4);
        area.field8 = Math.min(area.field8, clip.field8); area.fieldc = Math.min(area.fieldc, clip.fieldc);
      }
      if (area.field0 >= area.field8 || area.field4 >= area.fieldc) return;
    }
    // From here to the blit only the surface services and these reads run.
    const memo = fresh(), pointOut = {}, boundsOut = {};
    if (add(originIn(memo, surface, pointOut).field0, area.field0) < 0) {
      const position = originIn(memo, surface, pointOut);
      sourcePoint.field0 = sub(sourcePoint.field0, add(position.field0, area.field0));
      area.field0 = (-signed(originIn(memo, surface, pointOut).field0)) | 0;
    }
    if (add(originIn(memo, surface, pointOut).field4, area.field4) < 0) {
      const position = originIn(memo, surface, pointOut);
      sourcePoint.field4 = sub(sourcePoint.field4, add(position.field4, area.field4));
      area.field4 = (-signed(originIn(memo, surface, pointOut).field4)) | 0;
    }
    let bounds = rectangleIn(memo, surface, boundsOut), extent = sub(bounds.field8, bounds.field0);
    if (add(originIn(memo, surface, pointOut).field0, area.field8) > extent) {
      bounds = rectangleIn(memo, surface, boundsOut);
      const position = originIn(memo, surface, pointOut);
      area.field8 = sub(sub(bounds.field8, bounds.field0), position.field0);
    }
    bounds = rectangleIn(memo, surface, boundsOut); extent = sub(bounds.fieldc, bounds.field4);
    if (add(originIn(memo, surface, pointOut).field4, area.fieldc) > extent) {
      bounds = rectangleIn(memo, surface, boundsOut);
      const position = originIn(memo, surface, pointOut);
      area.fieldc = sub(sub(bounds.fieldc, bounds.field4), position.field4);
    }
    if (area.field0 >= area.field8 || area.field4 >= area.fieldc ||
        sourcePoint.field0 < 0 || sourcePoint.field0 >= width ||
        sourcePoint.field4 < 0 || sourcePoint.field4 >= height) return;
    const kind = signed(bitmap.fieldc);
    if (kind === 2) {
      if (signed(bitmap.field11c.field8) === 8) blitIndexedIn(memo, bitmap.field11c, surface, area, sourcePoint);
      else if (world?.blitNativeBitmapDib !== undefined) call("blitNativeBitmapDib", bitmap.field11c, surface, area, sourcePoint);
      else blitDib(bitmap.field11c, surface, area, sourcePoint);
    } else if (kind === 1) {
      if (world?.drawNativeBitmapSpriteClipped !== undefined) {
        call("drawNativeBitmapSpriteClipped", bitmap, frame, surface, area, sourcePoint);
      } else if (memo.pure && initialKind === 1) sprites.drawClipped(bitmap, frame, surface, area, sourcePoint, shared, chosen);
      else sprites.drawClipped(bitmap, frame, surface, area, sourcePoint);
    }
  }
  return { draw, blitIndexed, blitDib, rectangle, origin, stride, bitDepth, lock, unlock, palette };
}
