import {isNativeEditorDrawPortTable} from './native-editor-area-tables.js';
import {nativeRuntimeMemoryFor,nativeRuntimeByteDataView,nativeRuntimePointerWordsAreDirect,nativeRuntimeSpan} from '../shared/native-runtime-memory.js';
import { createNativeTextureImages, copyNativeTextureRow, isNativeCoatSource, NATIVE_TEXTURE_VTABLE } from "./native-texture-images.js";
import { createNativeTextureDibDrawing } from "./native-texture-dib-drawing.js";
import { createNativeTextureSprite } from "./native-texture-sprite.js";
import {cancelStackedPortrait} from './native-pet-portrait-coverage.js';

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

class HeldSurface {
  constructor(ops) {
    this.ops = ops;
    this.held = false; this.surface = null; this.table = null; this.data = null; this.span = null; this.pure = true;
  }
  reset() {
    this.held = false; this.surface = null; this.table = null; this.data = null; this.span = null; this.pure = true;
    return this;
  }
  lock(surface) { return this.ops.lockIn(this, surface); }
  stride(surface) { return this.ops.strideIn(this, surface); }
  origin(surface, output) { return this.ops.originIn(this, surface, output); }
  rectangle(surface, output) { return this.ops.rectangleIn(this, surface, output); }
  bitDepth(surface) { return this.ops.bitDepthIn(this, surface); }
  palette() { this.held = false; return this.ops.palette(); }
  unlock(surface) { this.held = false; return this.ops.unlock(surface); }
  directPortData(surface) { return this.ops.directPortData(this, surface); }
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
  const fresh = () => ({ held: false, surface: null, table: null, data: null, span: null, pure: true });
  let cachedSurface = null, cachedSurfaceSpan = null;
  function surfaceSpanOf(surface) {
    if (surface === cachedSurface && cachedSurfaceSpan !== null) {
      const s = cachedSurfaceSpan;
      if (!s.life.freed && s.direct() && (!s.backed || surface.backing === s.held)) return s;
      cachedSurface = null; cachedSurfaceSpan = null;
    }
    const span = nativeRuntimeSpan(surface);
    if (span !== null && !span.life.freed && span.direct() && span.offset === 0 && span.length >= 4 && !(span.bytes.byteOffset & 3)) {
      cachedSurface = surface; cachedSurfaceSpan = span;
      return span;
    }
    return null;
  }
  function port(memo, name, surface) {
    let table, span = null;
    if (memo !== null && memo.held && memo.surface === surface) {
      table = memo.table; span = memo.span;
    } else {
      span = surfaceSpanOf(surface);
      if (span !== null) {
        table = (span.resolveWord ?? span.resolvePointer)(span.data.getUint32(0, true));
        if (memo !== null) {
          memo.held = nativeRuntimePointerWordsAreDirect(span.memory);
          memo.surface = surface; memo.table = table; memo.data = span.data; memo.span = span;
        }
      } else {
        span = null;
        const memory = nativeRuntimeMemoryFor(surface);
        table = memory ? memory.readPointer(surface, 0) : surface?.field0;
        // Held only for a heap whose byte and pointer methods are its own.
        if (memo !== null) {
          memo.held = memory !== null && nativeRuntimePointerWordsAreDirect(memory);
          memo.surface = surface; memo.table = table; memo.data = null; memo.span = null;
        }
      }
    }
    if (world?.[name] !== undefined || !(table?.address === 0x5aa34c || isNativeEditorDrawPortTable(table))) return null;
    if (memo !== null && memo.data !== null) return memo.data;
    if (span !== null) return span.data;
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
    if (d === null) return pointer(serve(memo, "lockNativeTexturePixels", surface));
    const s = memo !== null && memo.held && memo.surface === surface ? memo.span : surfaceSpanOf(surface);
    if (s !== null && !s.life.freed && s.direct() && s.length >= 0x98) {
      return pointer((s.resolveWord ?? s.resolvePointer)(s.data.getUint32(0x94, true)));
    }
    return pointer(nativeRuntimeMemoryFor(surface).readPointer(surface, 0x94));
  }
  function bitDepthIn(memo, surface) {
    if (world?.getNativeTextureBitDepth === undefined && record(surface).field0 === NATIVE_TEXTURE_VTABLE) return 8;
    const d = port(memo, "getNativeTextureBitDepth", surface);
    return signed(d === null ? serve(memo, "getNativeTextureBitDepth", surface) : d.getInt32(8, true));
  }
  function directPortData(memo, surface) {
    if (!memo.held || memo.surface !== surface || memo.data === null || memo.span === null ||
        memo.span.life.freed || !memo.span.direct() || memo.span.length < 32) return null;
    if (world?.getNativeTextureStride !== undefined || world?.getNativeTextureOrigin !== undefined ||
        world?.getNativeTextureRectangle !== undefined || world?.getNativeTextureBitDepth !== undefined) return null;
    if (record(surface).field0 === NATIVE_TEXTURE_VTABLE) return null;
    return memo.table?.address === 0x5aa34c || isNativeEditorDrawPortTable(memo.table) ? memo.data : null;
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
  const heldOps = { lockIn, strideIn, originIn, rectangleIn, bitDepthIn, palette, unlock, directPortData };
  let heldInUse = false;
  const sharedHeld = new HeldSurface(heldOps);
  function held() {
    if (!heldInUse) { heldInUse = true; return sharedHeld.reset(); }
    return new HeldSurface(heldOps);
  }
  function releaseHeld(handle) {
    if (handle === sharedHeld) { sharedHeld.reset(); heldInUse = false; }
  }
  const sprites = createNativeTextureSprite(world, { held, releaseHeld });
  let blitInUse = false;
  const blitOrigin = { field0: 0, field4: 0 };
  const blitBounds = { field0: 0, field4: 0, field8: 0, fieldc: 0 };
  function blitIndexedIn(memo, dib, surface, area, sourcePoint, clipTextureRow = false) {
    record(dib);
    if (byte(dib.field20) === 0 || signed(dib.field8) !== 8) return false;
    const ownBlit = !blitInUse;
    if (ownBlit) blitInUse = true;
    let x, y;
    try {
      const originOut = ownBlit ? blitOrigin : { field0: 0, field4: 0 };
      const boundsOut = ownBlit ? blitBounds : { field0: 0, field4: 0, field8: 0, fieldc: 0 };
      const offset = originIn(memo, surface, originOut);
      x = add(offset.field0, record(area).field0);
      const bounds = rectangleIn(memo, surface, boundsOut), position = originIn(memo, surface, originOut);
      y = sub(sub(sub(bounds.fieldc, bounds.field4), position.field4), area.field4);
      y = sub(y, 1);
    } finally { if (ownBlit) blitInUse = false; }
    if (!nil(pointer(sourcePoint))) {
      x = sub(x, record(sourcePoint).field0);
      y = add(y, sourcePoint.field4);
    }
    const sourceWidth = signed(dib.field4) >>> 0, source = pointer(dib.fieldc);
    const destination = lockIn(memo, surface), destinationStride = strideIn(memo, surface);
    // The last tile can straddle the right edge. Keep the row padding and
    // advance by the full source width even when only part of the tile fits.
    const copiedWidth = clipTextureRow && x >= 0 && x < destinationStride
      ? Math.min(sourceWidth, destinationStride - x) : sourceWidth;
    let destinationOffset = add(Math.imul(destinationStride, y), x), sourceOffset = 0;
    const rows = Math.min(signed(dib.field0) >>> 0, sub(area.fieldc, area.field4) >>> 0);
    // The coat sampler and indexed DIB both start at the bottom. Anchor the
    // pattern at tile row zero, even when the last repeat is only a partial one.
    const coat = clipTextureRow && isNativeCoatSource(surface.field134);
    for (let row = 0; row < rows; row++) {
      if (row >= 1048576) fail("bounded bitmap row traversal");
      const start = coat ? ((y - row) % dib.field0) * sourceWidth : sourceOffset;
      if (copiedWidth) copyNativeTextureRow(destination, source, destinationOffset, start, copiedWidth, tail);
      destinationOffset = sub(destinationOffset, destinationStride);
      sourceOffset = add(sourceOffset, dib.field4);
    }
    return true;
  }
  function blitIndexed(dib, surface, area, sourcePoint) { return blitIndexedIn(fresh(), dib, surface, area, sourcePoint); }
  let drawInUse = false;
  const drawBounds = { field0: 0, field4: 0, field8: 0, fieldc: 0 };
  const drawSelected = { index: 0, frame: 0 };
  const drawArea = { field0: 0, field4: 0, field8: 0, fieldc: 0 };
  const drawSourcePoint = { field0: 0, field4: 0 };
  const drawMemo = fresh();
  const drawPointOut = { field0: 0, field4: 0 };
  const drawBoundsOut = { field0: 0, field4: 0, field8: 0, fieldc: 0 };
  function draw(bitmap, frame, surface, requested, clip, color, clipSpritePixels=false) {
    record(bitmap);
    const initialKind = signed(bitmap.fieldc);
    if (initialKind !== 1) cancelStackedPortrait(surface);
    if (initialKind !== 2 && (initialKind !== 1 || world?.drawNativeBitmap !== undefined)) {
      return call("drawNativeBitmap", bitmap, frame, surface, requested, clip, color);
    }
    const ownDraw = !drawInUse;
    if (ownDraw) drawInUse = true;
    try {
      let width, height, shared, chosen;
      if (initialKind === 1) {
        const bounds = ownDraw ? drawBounds : { field0: 0, field4: 0, field8: 0, fieldc: 0 };
        shared = bitmap.field148; chosen = sprites.bounds(shared, bounds, frame, ownDraw ? drawSelected : undefined);
        width = sub(bounds.field8, bounds.field0); height = sub(bounds.fieldc, bounds.field4);
      } else {
        const dib = record(bitmap.field11c);
        width = signed(dib.field4); height = signed(dib.field0);
      }
      const req = record(requested);
      let a0 = signed(req.field0), a4 = signed(req.field4), a8 = signed(req.field8), ac = signed(req.fieldc);
      let sp0 = 0, sp4 = 0;
      if (width === 0 || height === 0) return;
      if (width < sub(a8, a0)) a8 = add(a0, width);
      if (height < sub(ac, a4)) ac = add(a4, height);
      if (!nil(pointer(clip)) && clip !== requested) {
        const c = record(clip);
        const r0 = signed(req.field0), c0 = signed(c.field0);
        let same = r0 === c0;
        let c4 = 0, c8 = 0, cc = 0;
        if (same) { const r4 = signed(req.field4); c4 = signed(c.field4); same = r4 === c4; }
        if (same) { const r8 = signed(req.field8); c8 = signed(c.field8); same = r8 === c8; }
        if (same) { const rc = signed(req.fieldc); cc = signed(c.fieldc); same = rc === cc; }
        if (!same) {
          c4 = signed(c.field4);
          if (a0 < c0) sp0 = sub(c0, a0);
          if (a4 < c4) sp4 = sub(c4, a4);
          c8 = signed(c.field8); cc = signed(c.fieldc);
          if (a0 >= c8 || a4 >= cc || a8 <= c0 || ac <= c4) {
            a0 = 0; a4 = 0; a8 = 0; ac = 0;
          } else {
            a0 = Math.max(a0, c0); a4 = Math.max(a4, c4);
            a8 = Math.min(a8, c8); ac = Math.min(ac, cc);
          }
          if (a0 >= a8 || a4 >= ac) return;
        }
      }
      const reuseArea = ownDraw && world?.blitNativeBitmapDib === undefined &&
        world?.drawNativeBitmapSpriteClipped === undefined && world?.blitNativeBitmapSpriteFrame === undefined;
      const area = reuseArea ? drawArea : { field0: a0, field4: a4, field8: a8, fieldc: ac };
      const sourcePoint = reuseArea ? drawSourcePoint : { field0: sp0, field4: sp4 };
      if (reuseArea) {
        area.field0 = a0; area.field4 = a4; area.field8 = a8; area.fieldc = ac;
        sourcePoint.field0 = sp0; sourcePoint.field4 = sp4;
      }
      // From here to the blit only the surface services and these reads run.
      const memo = ownDraw ? drawMemo : fresh();
      if (ownDraw) { memo.held = false; memo.surface = null; memo.table = null; memo.data = null; memo.span = null; memo.pure = true; }
      const directPort = world?.getNativeTextureOrigin === undefined && world?.getNativeTextureRectangle === undefined &&
        record(surface).field0 !== NATIVE_TEXTURE_VTABLE ? port(memo, "getNativeTextureOrigin", surface) : null;
      if (directPort !== null && memo.held) {
        const ox = directPort.getInt32(12, true), oy = directPort.getInt32(16, true);
        const sw = directPort.getInt32(20, true), sh = directPort.getInt32(24, true);
        if (((ox + area.field0) | 0) < 0) {
          sourcePoint.field0 = (sourcePoint.field0 - ((ox + area.field0) | 0)) | 0;
          area.field0 = (-ox) | 0;
        }
        if (((oy + area.field4) | 0) < 0) {
          sourcePoint.field4 = (sourcePoint.field4 - ((oy + area.field4) | 0)) | 0;
          area.field4 = (-oy) | 0;
        }
        if (((ox + area.field8) | 0) > sw) area.field8 = (sw - ox) | 0;
        if (((oy + area.fieldc) | 0) > sh) area.fieldc = (sh - oy) | 0;
      } else {
        const pointOut = ownDraw ? drawPointOut : {}, boundsOut = ownDraw ? drawBoundsOut : {};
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
      }
      if (area.field0 >= area.field8 || area.field4 >= area.fieldc ||
          sourcePoint.field0 < 0 || sourcePoint.field0 >= width ||
          sourcePoint.field4 < 0 || sourcePoint.field4 >= height) return;
      const kind = signed(bitmap.fieldc);
      if (kind !== initialKind && kind !== 1) cancelStackedPortrait(surface);
      if (kind === 2) {
        if (signed(bitmap.field11c.field8) === 8) {
          blitIndexedIn(memo, bitmap.field11c, surface, area, sourcePoint, surface.field0 === NATIVE_TEXTURE_VTABLE);
        } else if (world?.blitNativeBitmapDib !== undefined) {
          const a = reuseArea ? { field0: area.field0, field4: area.field4, field8: area.field8, fieldc: area.fieldc } : area;
          const p = reuseArea ? { field0: sourcePoint.field0, field4: sourcePoint.field4 } : sourcePoint;
          call("blitNativeBitmapDib", bitmap.field11c, surface, a, p);
        } else blitDib(bitmap.field11c, surface, area, sourcePoint);
      } else if (kind === 1) {
        if (world?.drawNativeBitmapSpriteClipped !== undefined) {
          const a = reuseArea ? { field0: area.field0, field4: area.field4, field8: area.field8, fieldc: area.fieldc } : area;
          const p = reuseArea ? { field0: sourcePoint.field0, field4: sourcePoint.field4 } : sourcePoint;
          call("drawNativeBitmapSpriteClipped", bitmap, frame, surface, a, p);
        } else {
          const cloneDynamic = reuseArea && !memo.pure && world?.blitNativeBitmapSpriteFrame !== undefined;
          const a = cloneDynamic ? { field0: area.field0, field4: area.field4, field8: area.field8, fieldc: area.fieldc } : area;
          const p = cloneDynamic ? { field0: sourcePoint.field0, field4: sourcePoint.field4 } : sourcePoint;
          if (memo.pure && initialKind === 1) sprites.drawClipped(bitmap, frame, surface, a, p, shared, chosen, clipSpritePixels);
          else sprites.drawClipped(bitmap, frame, surface, a, p, undefined, undefined, clipSpritePixels);
        }
      }
    } finally {
      if (ownDraw) {
        drawMemo.held = false; drawMemo.surface = null; drawMemo.table = null; drawMemo.data = null; drawMemo.span = null;
        drawInUse = false;
      }
    }
  }
  return { draw, blitIndexed, blitDib, rectangle, origin, stride, bitDepth, lock, unlock, palette };
}
