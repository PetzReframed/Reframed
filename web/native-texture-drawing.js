import {isNativeEditorDrawPortTable} from './native-editor-area-construction.js';
import {nativeRuntimeMemoryFor,nativeRuntimeByteDataView} from './native-runtime-memory.js';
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
  function rectangle(surface, output) {
    if (world?.getNativeTextureRectangle !== undefined || record(surface).field0 !== NATIVE_TEXTURE_VTABLE) {
      return record(call("getNativeTextureRectangle", surface, output));
    }
    const prefix = surface.field4;
    if (!(prefix instanceof Uint8Array) || prefix.length < 16) fail("texture rectangle bytes");
    const view = new DataView(prefix.buffer, prefix.byteOffset, prefix.byteLength);
    for (let i = 0; i < 4; i++) output[areaFields[i]] = view.getInt32(i * 4, true);
    return output;
  }
  function origin(surface, output) {
    if (world?.getNativeTextureOrigin !== undefined || record(surface).field0 !== NATIVE_TEXTURE_VTABLE) {
      return record(call("getNativeTextureOrigin", surface, output));
    }
    output.field0 = 0; output.field4 = 0;
    return output;
  }
  function stride(surface) {
    return world?.getNativeTextureStride === undefined && record(surface).field0 === NATIVE_TEXTURE_VTABLE
      ? signed(surface.field14) : signed(call("getNativeTextureStride", surface));
  }
  function lock(surface) {
    return pointer(world?.lockNativeTexturePixels === undefined && record(surface).field0 === NATIVE_TEXTURE_VTABLE
      ? createNativeTextureImages(world).lockPixels(surface) : call("lockNativeTexturePixels", surface));
  }
  function unlock(surface) {
    return world?.unlockNativeTexturePixels === undefined && record(surface).field0 === NATIVE_TEXTURE_VTABLE
      ? createNativeTextureImages(world).unlockPixels(surface) : call("unlockNativeTexturePixels", surface);
  }
  function bitDepth(surface) {
    return world?.getNativeTextureBitDepth === undefined && record(surface).field0 === NATIVE_TEXTURE_VTABLE
      ? 8 : signed(call("getNativeTextureBitDepth", surface));
  }
  const { blitDib, getPalette: palette } = createNativeTextureDibDrawing(world, { rectangle, origin, stride, lock, bitDepth });
  const sprites = createNativeTextureSprite(world);
  function blitIndexed(dib, surface, area, sourcePoint) {
    record(dib);
    if (byte(dib.field20) === 0 || signed(dib.field8) !== 8) return false;
    const offset = origin(surface, {});
    let x = add(offset.field0, record(area).field0);
    const bounds = rectangle(surface, {}), position = origin(surface, {});
    let y = sub(sub(sub(bounds.fieldc, bounds.field4), position.field4), area.field4);
    y = sub(y, 1);
    if (!nil(pointer(sourcePoint))) {
      x = sub(x, record(sourcePoint).field0);
      y = add(y, sourcePoint.field4);
    }
    const copiedWidth = signed(dib.field4) >>> 0, source = pointer(dib.fieldc);
    const destination = lock(surface), destinationStride = stride(surface);
    let destinationOffset = add(Math.imul(destinationStride, y), x), sourceOffset = 0;
    const rows = Math.min(signed(dib.field0) >>> 0, sub(area.fieldc, area.field4) >>> 0);
    for (let row = 0; row < rows; row++) {
      if (row >= 1048576) fail("bounded bitmap row traversal");
      if (copiedWidth) copyNativeTextureBytes(tail(destination, destinationOffset), tail(source, sourceOffset), copiedWidth);
      destinationOffset = sub(destinationOffset, destinationStride);
      sourceOffset = add(sourceOffset, dib.field4);
    }
    return true;
  }
  function draw(bitmap, frame, surface, requested, clip, color) {
    record(bitmap);
    const initialKind = signed(bitmap.fieldc);
    if (initialKind !== 2 && (initialKind !== 1 || world?.drawNativeBitmap !== undefined)) {
      return call("drawNativeBitmap", bitmap, frame, surface, requested, clip, color);
    }
    let width, height;
    if (initialKind === 1) {
      const bounds = sprites.rectangle(bitmap.field148, {}, frame);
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
    const pointOut = {}, boundsOut = {};
    if (add(origin(surface, pointOut).field0, area.field0) < 0) {
      const position = origin(surface, pointOut);
      sourcePoint.field0 = sub(sourcePoint.field0, add(position.field0, area.field0));
      area.field0 = (-signed(origin(surface, pointOut).field0)) | 0;
    }
    if (add(origin(surface, pointOut).field4, area.field4) < 0) {
      const position = origin(surface, pointOut);
      sourcePoint.field4 = sub(sourcePoint.field4, add(position.field4, area.field4));
      area.field4 = (-signed(origin(surface, pointOut).field4)) | 0;
    }
    let bounds = rectangle(surface, boundsOut), extent = sub(bounds.field8, bounds.field0);
    if (add(origin(surface, pointOut).field0, area.field8) > extent) {
      bounds = rectangle(surface, boundsOut);
      const position = origin(surface, pointOut);
      area.field8 = sub(sub(bounds.field8, bounds.field0), position.field0);
    }
    bounds = rectangle(surface, boundsOut); extent = sub(bounds.fieldc, bounds.field4);
    if (add(origin(surface, pointOut).field4, area.fieldc) > extent) {
      bounds = rectangle(surface, boundsOut);
      const position = origin(surface, pointOut);
      area.fieldc = sub(sub(bounds.fieldc, bounds.field4), position.field4);
    }
    if (area.field0 >= area.field8 || area.field4 >= area.fieldc ||
        sourcePoint.field0 < 0 || sourcePoint.field0 >= width ||
        sourcePoint.field4 < 0 || sourcePoint.field4 >= height) return;
    const kind = signed(bitmap.fieldc);
    if (kind === 2) {
      if (signed(bitmap.field11c.field8) === 8) blitIndexed(bitmap.field11c, surface, area, sourcePoint);
      else if (world?.blitNativeBitmapDib !== undefined) call("blitNativeBitmapDib", bitmap.field11c, surface, area, sourcePoint);
      else blitDib(bitmap.field11c, surface, area, sourcePoint);
    } else if (kind === 1) {
      if (world?.drawNativeBitmapSpriteClipped !== undefined) {
        call("drawNativeBitmapSpriteClipped", bitmap, frame, surface, area, sourcePoint);
      } else sprites.drawClipped(bitmap, frame, surface, area, sourcePoint);
    }
  }
  return { draw, blitIndexed, blitDib, rectangle, origin, stride, bitDepth, lock, unlock, palette };
}
