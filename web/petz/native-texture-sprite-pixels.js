import { copyNativeTextureBytes } from "./native-texture-images.js";
import { runNativeTextureSpriteKernel } from "./native-texture-sprite-pixels-kernel.js";
import { nativeByteDataView } from "../shared/native-runtime-memory.js";
import {cancelStackedPortrait} from './native-pet-portrait-coverage.js';
import {nativeToySpriteTint} from './native-filmstrip-color-remap.js';

// Borrow the whole fixed byte view; readers still use the live frame offset.
// Delegated metadata and growable or shared storage keep the native window.
export function fixedSpriteDataView(bytes) {
  if (!ArrayBuffer.isView(bytes) || Object.getPrototypeOf(bytes) !== Uint8Array.prototype ||
      Object.hasOwn(bytes, 'buffer') || Object.hasOwn(bytes, 'byteOffset') ||
      Object.hasOwn(bytes, 'length') || Object.hasOwn(bytes, 'byteLength')) return null;
  return bytes.buffer instanceof ArrayBuffer && !bytes.buffer.resizable ? nativeByteDataView(bytes) : null;
}

// Complete43a970. field8 is the original encoded allocation; field18 contains
// 24-byte descriptors (+8 height, +a width, +c allocation offset, +14 mode).
// A frame starts with its total byte length INCLUDING that DWORD. Runs are
// decoded to BGR triples regardless of the destination's reported depth.
const fail = name => { throw new Error(`Native texture sprite pixels requires ${name}.`); };
const nil = value => value === null || value === 0;
const signed = value => {
  if (!Number.isInteger(value) || value < -2147483648 || value > 2147483647) fail("signed DWORD");
  return value;
};
const pointer = value => {
  if (value === undefined || typeof value === "boolean") fail("explicit pointer or null");
  return value;
};
const add = (a, b) => (a + b) | 0;
const sub = (a, b) => (a - b) | 0;
function bytes(value, offset, count = 1) {
  if (!(value instanceof Uint8Array) || offset < 0 || offset + count > value.length) fail("in-bounds encoded or pixel access");
  return value;
}
function tail(value, offset) {
  return bytes(value, offset, 0).subarray(offset);
}

let scratchInUse = false;
const scratchOrigin = { field0: 0, field4: 0 };
const scratchBounds = { field0: 0, field4: 0, field8: 0, fieldc: 0 };

export function createNativeTextureSpritePixels(world, views) {
  return {blit:(sprite,frame,surface,area,sourcePoint)=>blitNativeTextureSpritePixels(views,sprite,frame,surface,area,sourcePoint,world?.desktopSpriteCoverage)};
}
export function blitNativeTextureSpritePixels(views,sprite,frame,surface,area,sourcePoint,desktopSpriteCoverage=false,clipPixels=false,itemWorld=null) {
    frame = signed(frame);
    if (frame < 0) return false;
    const frameCount = sprite.field1c;
    if (!Number.isInteger(frameCount) || frameCount < -2147483648 || frameCount > 0xffffffff) fail("DWORD frame count");
    if (frame >= (frameCount | 0)) return false;
    const descriptors = sprite.field18, descriptorOffset = Math.imul(frame, 24) >>> 0;
    const source = pointer(sprite.field8);
    if (nil(source)) return false;
    bytes(descriptors, descriptorOffset, 24);
    const table = fixedSpriteDataView(descriptors);
    const descriptor = table ?? new DataView(descriptors.buffer, descriptors.byteOffset + descriptorOffset, 24);
    const at = table ? descriptorOffset : 0;
    // Explicitly clipped draws may meet the viewport exactly as well as cross it.
    // Keep the native edge rejection only for callers using native sprite bounds.
    let crop=clipPixels&&(area.field8-area.field0<descriptor.getUint16(at+10,true)||
      area.fieldc-area.field4<descriptor.getUint16(at+8,true));
    let sourceOffset = descriptor.getUint32(at + 12, true);
    const destination = views.lock(surface);
    const pd = typeof views.directPortData === "function" ? views.directPortData(surface) : null;
    let stride, destinationOffset;
    if (pd !== null) {
      stride = pd.getInt32(28, true);
      const ox = pd.getInt32(12, true), oy = pd.getInt32(16, true);
      const sw = pd.getInt32(20, true), sh = pd.getInt32(24, true);
      let x = add(ox, signed(area.field0));
      let y = sub(sub(sub(sh, signed(area.field4)), oy), 1);
      if (!nil(pointer(sourcePoint))) {
        x = sub(x, signed(sourcePoint.field0)); y = add(y, signed(sourcePoint.field4));
      }
      const frameW = descriptor.getUint16(at + 10, true), frameH = descriptor.getUint16(at + 8, true);
      if (clipPixels && !crop) crop = x < 0 || x + frameW >= sw || y >= sh || y - frameH < 0;
      if (!crop && (x >= sw || y >= sh || x < 0 || y < 0 || add(x, frameW) >= sw || sub(y, frameH) < 0)) return false;
      destinationOffset = add(Math.imul(y, stride), Math.trunc(Math.imul(pd.getInt32(8, true), x) / 8));
    } else {
      stride = signed(views.stride(surface));
      const ownScratch = !scratchInUse;
      if (ownScratch) scratchInUse = true;
      try {
        const originOut = ownScratch ? scratchOrigin : { field0: 0, field4: 0 };
        const boundsOut = ownScratch ? scratchBounds : { field0: 0, field4: 0, field8: 0, fieldc: 0 };
        const origin = views.origin(surface, originOut);
        let x = add(signed(origin.field0), signed(area.field0));
        const bounds = views.rectangle(surface, boundsOut), position = views.origin(surface, originOut);
        let y = sub(sub(sub(sub(signed(bounds.fieldc), signed(bounds.field4)), signed(area.field4)), signed(position.field4)), 1);
        if (!nil(pointer(sourcePoint))) {
          x = sub(x, signed(sourcePoint.field0)); y = add(y, signed(sourcePoint.field4));
        }
        if(clipPixels&&!crop)crop=x<0||x+descriptor.getUint16(at+10,true)>=bounds.field8-bounds.field0||
          y>=bounds.fieldc-bounds.field4||y-descriptor.getUint16(at+8,true)<0;
        let checked = views.rectangle(surface, boundsOut);
        if (!crop && x >= sub(signed(checked.field8), signed(checked.field0))) return false;
        checked = views.rectangle(surface, boundsOut);
        if (!crop && (y >= sub(signed(checked.fieldc), signed(checked.field4)) || x < 0 || y < 0)) return false;
        checked = views.rectangle(surface, boundsOut);
        // Right-edge equality is rejected; y-height must remain nonnegative.
        if (!crop && (add(x, descriptor.getUint16(at + 10, true)) >= sub(signed(checked.field8), signed(checked.field0)) ||
            sub(y, descriptor.getUint16(at + 8, true)) < 0)) return false;
        destinationOffset = add(Math.imul(y, stride), Math.trunc(Math.imul(signed(views.bitDepth(surface)), x) / 8));
      } finally { if (ownScratch) scratchInUse = false; }
    }
    bytes(source, sourceOffset, 4);
    const stream = fixedSpriteDataView(source);
    const length = stream ? stream.getUint32(sourceOffset, true) : new DataView(source.buffer, source.byteOffset + sourceOffset, 4).getUint32(0, true);
    sourceOffset = add(sourceOffset, 4);
    const mode = descriptor.getUint32(at + 20, true);
    // Indexed modes 1 and 4 write only palette colours or skip pixels.
    // Restore the true underlying colour before any literal RGB or blend.
    if (mode === 2 || mode === 3) cancelStackedPortrait(surface);
    // A successful kernel draw needs no scalar run readers or writers.
    // True-colour frames have no indices. Use the game's 12-bit bitmap lookup
    // before blending each source colour, preserving the original opacity.
    const lookup = itemWorld && (mode === 2 || mode === 3) ? itemWorld.getNativeBitmapPaletteLookup() : null;
    const desktopBlend = mode === 3 && desktopSpriteCoverage === true;
    const tint = mode === 1 && nativeToySpriteTint(source);
    if (mode >= 1 && mode <= 4 && (tint || lookup || crop || desktopBlend || !runNativeTextureSpriteKernel(views, sprite, descriptors, descriptor, source, destination,
        sourceOffset, destinationOffset, length, stride, mode, at))) {
      let column = 0, row = 0, palette = null, runs = 0;
      const read = () => bytes(source, sourceOffset)[sourceOffset++];
      const skip = count => { destinationOffset = add(destinationOffset, Math.imul(count, 3)); };
      function writeIndex(index) {
        // The literal was just read, including any source offsets skipped by clipping.
        const shade = tint && tint.shades[sourceOffset - 1];
        const colors = shade ? tint.ramp : (palette ??= views.palette());
        const offset = (shade ? shade - 1 : index) * 4;
        for (let component = 0; component < 3; component++) {
          const value = bytes(colors, offset + component)[offset + component];
          bytes(destination, destinationOffset)[destinationOffset] = value;
          destinationOffset = add(destinationOffset, 1);
        }
      }
      function mapped(count, opacity, leading) {
        const table = itemWorld.nativePetPalettes.spriteTable;
        for (let i = 0; i < count; i++) {
          const cell = ((read() & 240) << 4) | (read() & 240) | (read() >>> 4);
          const start = lookup[cell] * 4;
          const keyed = desktopBlend && destination[destinationOffset] === 3 &&
            destination[destinationOffset + 1] === 254 && destination[destinationOffset + 2] === 1;
          if (keyed && (row + column + leading + i) % 3 >= opacity) { skip(1); continue; }
          for (let channel = 0; channel < 3; channel++) {
            const value = table[start + channel], out = bytes(destination, destinationOffset);
            out[destinationOffset] = keyed || opacity === 3 ? value :
              Math.trunc((value * opacity + out[destinationOffset] * (3 - opacity)) / 3);
            destinationOffset++;
          }
        }
      }
      function copy(count) {
        if(count===0)return;
        const size = Math.imul(count, 3);
        copyNativeTextureBytes(tail(destination, destinationOffset), tail(source, sourceOffset), size);
        sourceOffset = add(sourceOffset, size); destinationOffset = add(destinationOffset, size);
      }
      function beforeEnd() {
        const live = pointer(sprite.field8);
        if (!(live instanceof Uint8Array) || live.buffer !== source.buffer) fail("comparable live encoded allocation");
        return source.byteOffset + sourceOffset < live.byteOffset + descriptor.getUint32(at + 12, true) + length;
      }
      while (beforeEnd()) {
        if (++runs > 1048576) fail("bounded encoded run traversal");
        const control = read(), runLength = (control & (mode === 3 ? 63 : 127)) || (mode === 3 ? 64 : 128);
        let count = runLength, leading = 0, trailing = 0, entrySize = 0;
        if (crop) {
          const left = sourcePoint.field0, top = sourcePoint.field4;
          leading = Math.max(0, Math.min(runLength, left - column));
          count = row < top || row >= top + area.fieldc - area.field4 ? 0 :
            Math.max(0, Math.min(runLength, left + area.field8 - area.field0 - column) - leading);
          trailing = runLength - leading - count;
          // A repeated palette run stores one index for the entire run. Its handler reads it even for zero pixels.
          if (mode === 3) entrySize = (control >>> 6) === 0 ? 0 : 3;
          else if (!(control & 128)) entrySize = mode === 2 ? 3 : 1;
          skip(leading);
          sourceOffset += leading * entrySize;
        }
        if (mode === 1) {
          if (control & 128) skip(count);
          else for (let i = 0; i < count; i++) writeIndex(read());
        } else if (mode === 2) {
          if (control & 128) skip(count);
          else if (lookup) mapped(count, 3, leading);
          else copy(count);
        } else if (mode === 3) {
          const operation = control >>> 6;
          if (operation === 0) skip(count);
          else if (lookup) mapped(count, operation, leading);
          else if (operation === 3) copy(count);
          else if (desktopBlend && sourceOffset >= 0 && sourceOffset + count*3 <= source.length &&
                   destinationOffset >= 0 && destinationOffset + count*3 <= destination.length) {
            // A 24-bit keyed window has only two coverage levels. Keep one or two
            // pixels per three at the native sprite's own coordinates, so an edge
            // moves with the toy and never stores a blend with the green backdrop.
            for (let i = 0; i < count; i++, sourceOffset += 3, destinationOffset += 3) {
              if (destination[destinationOffset] === 3 && destination[destinationOffset+1] === 254 && destination[destinationOffset+2] === 1) {
                if ((row + column + leading + i) % 3 < operation) {
                  destination[destinationOffset] = source[sourceOffset];
                  destination[destinationOffset+1] = source[sourceOffset+1];
                  destination[destinationOffset+2] = source[sourceOffset+2];
                }
              } else {
                for (let channel = 0; channel < 3; channel++) {
                  const dst = destinationOffset + channel;
                  destination[dst] = Math.trunc((source[sourceOffset+channel]*operation + destination[dst]*(3-operation))/3);
                }
              }
            }
          }
          else for (let i = 0; i < count * 3; i++) {
            let old, value;
            if (operation === 1) {
              old = bytes(destination, destinationOffset)[destinationOffset]; value = read();
            } else {
              value = read(); old = bytes(destination, destinationOffset)[destinationOffset];
            }
            bytes(destination, destinationOffset)[destinationOffset] = Math.trunc(
              (operation === 1 ? value + old * 2 : old + value * 2) / 3);
            destinationOffset = add(destinationOffset, 1);
          }
        } else if (control & 128) {
          const index = read();
          if (index === 253) skip(count);
          else for (let i = 0; i < count; i++) writeIndex(index);
        } else {
          for (let i = 0; i < count; i++) {
            const index = read();
            if (index === 253) skip(1);
            else writeIndex(index);
          }
        }
        if (crop) { skip(trailing); sourceOffset += trailing * entrySize; }
        column = (column + runLength) >>> 0;
        const width = descriptor.getUint16(at + 10, true);
        if (column >= width) {
          if (width === 0) fail("nonzero run row divisor");
          row++;
          column %= width;
          // Even a run spanning several rows adjusts the pointer only ONCE.
          destinationOffset = sub(sub(destinationOffset, stride), width * 3);
        }
      }
    }
    views.unlock(surface);
    return true;
}
