import { copyNativeTextureBytes } from "./native-texture-images.js";

// Complete439e90. Lock/stride precede view calls; the lock is never released,
// even on false returns or exceptions. Source pointer/stride are captured
// before lock, width after stride, depth after the destination-depth virtual.
// Direct 8-bit calls use synchronous world.getNativeBitmapDibPalette():
// live 1024-byte BGR0 table corresponding to global662cd8. Resolved with
// this=world at the first nontransparent load, then retained for live reads.
// 32-bit count is (width*depth)>>>3 PIXELS, not bytes; preserve this native bug.
// Host pointers are Uint8Array views; invalid accesses fail, never clip.
const fail = name => { throw new Error(`Native texture DIB drawing requires ${name}.`); };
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
const count = (width, depth) => Math.imul(width, signed(depth)) >>> 3;
function pixel(bytes, offset) {
  if (!(bytes instanceof Uint8Array) || offset < 0 || offset >= bytes.length) fail("in-bounds pixel access");
  return bytes;
}
function tail(bytes, offset) {
  if (!(bytes instanceof Uint8Array) || offset < 0 || offset > bytes.length) fail("in-bounds pixel pointer");
  return bytes.subarray(offset);
}

export function createNativeTextureDibDrawing(world, views) {
  function getPalette() {
    if (typeof world?.getNativeBitmapDibPalette !== "function") fail("getNativeBitmapDibPalette");
    const palette = world.getNativeBitmapDibPalette.call(world);
    if (palette && typeof palette.then === "function") fail("synchronous getNativeBitmapDibPalette");
    if (!(palette instanceof Uint8Array) || palette.length < 1024) fail("getNativeBitmapDibPalette (1024 BGR0 bytes)");
    return palette;
  }
  function blitDib(dib, surface, area, sourcePoint) {
    if (!Number.isInteger(dib?.field20) || dib.field20 < 0 || dib.field20 > 255) fail("byte flag");
    if (dib.field20 === 0) return false;
    const sourceStride = count(signed(dib.field4), dib.field8), source = pointer(dib.fieldc);
    const destination = views.lock(surface), destinationStride = views.stride(surface);
    let width = signed(dib.field4), x = 0, y = 0;
    const reverse = !nil(pointer(area)), boundsOut = {};
    if (reverse) {
      const offset = views.origin(surface, {});
      x = add(signed(offset.field0), signed(area.field0));
      const bounds = views.rectangle(surface, boundsOut), position = views.origin(surface, {});
      y = sub(sub(sub(sub(signed(bounds.fieldc), signed(bounds.field4)), signed(area.field4)), signed(position.field4)), 1);
      width = sub(signed(area.field8), signed(area.field0));
    }
    if (!nil(pointer(sourcePoint))) {
      x = sub(x, signed(sourcePoint.field0));
      y = add(y, signed(sourcePoint.field4));
    }
    let bounds = views.rectangle(surface, boundsOut);
    if ((x >>> 0) >= (sub(signed(bounds.field8), signed(bounds.field0)) >>> 0)) return false;
    bounds = views.rectangle(surface, boundsOut);
    if ((y >>> 0) >= (sub(signed(bounds.fieldc), signed(bounds.field4)) >>> 0)) return false;
    let destinationOffset = add(Math.imul(destinationStride, y), count(x, views.bitDepth(surface)));
    const depth = signed(dib.field8);
    if (depth !== 8 && depth !== 24 && depth !== 32) return true;
    let sourceOffset = 0, conversionDepth = depth, palette = null;
    for (let row = 0; row < (signed(dib.field0) >>> 0); row++) {
      if (row >= 1048576) fail("bounded bitmap row traversal");
      if (depth === 24) {
        const length = count(width, dib.field8);
        if (length) copyNativeTextureBytes(tail(destination, destinationOffset), tail(source, sourceOffset), length);
        destinationOffset = reverse ? sub(destinationOffset, destinationStride) : add(destinationOffset, destinationStride);
        sourceOffset = add(sourceOffset, sourceStride);
      } else {
        for (let column = 0; column < (depth === 32 ? count(width, conversionDepth) : width >>> 0); column++) {
          if (column >= 1048576) fail("bounded bitmap column traversal");
          if (depth === 32) {
            // Reads/writes interleave, so overlapping buffers are not memmove.
            for (let component = 0; component < 3; component++) {
              const value = pixel(source, sourceOffset)[sourceOffset];
              pixel(destination, destinationOffset)[destinationOffset] = value;
              sourceOffset = add(sourceOffset, 1);
              destinationOffset = add(destinationOffset, 1);
            }
            sourceOffset = add(sourceOffset, 1);
            conversionDepth = signed(dib.field8);
          } else {
            const index = pixel(source, sourceOffset)[sourceOffset];
            sourceOffset = add(sourceOffset, 1);
            if (index !== 250) {
              palette ??= getPalette();
              const offset = index * 4, blue = palette[offset], green = palette[offset + 1], red = palette[offset + 2];
              pixel(destination, destinationOffset)[destinationOffset] = blue;
              pixel(destination, destinationOffset + 1)[destinationOffset + 1] = green;
              pixel(destination, destinationOffset + 2)[destinationOffset + 2] = red;
            }
            destinationOffset = add(destinationOffset, 3);
          }
        }
        const rowBytes = Math.imul(width, 3);
        destinationOffset = add(destinationOffset, reverse ? sub(rowBytes, destinationStride) : sub(destinationStride, rowBytes));
      }
      if (destinationOffset < 0) break;
    }
    return true;
  }
  return { blitDib, getPalette };
}
