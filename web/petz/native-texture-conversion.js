import { createNativeRawMemory } from "./native-raw-memory.js";
import { copyNativeTextureBytes } from "./native-texture-images.js";

//437e54..437fe6 and4380b0..438403. These are NOT DIB format converters:
// destination allocation, field8 and row stride retain the source depth.
// Scratch GlobalAlloc bytes are uninitialized. 16-bit output reads a DWORD
// from each 3-byte pixel, including the final byte beyond a packed last row.
// Host pointers must expose that backing storage; never fabricate heap bytes.
const fail = name => { throw new Error(`Native texture conversion requires ${name}.`); };
function span(bytes, offset, count) {
  if (!(bytes instanceof Uint8Array) || !Number.isInteger(offset) || !Number.isInteger(count) ||
      offset < 0 || count < 0 || offset + count > bytes.length) fail("in-bounds native byte pointer");
  return bytes.subarray(offset, offset + count);
}
function read(bytes, offset, size = 1) {
  const part = span(bytes, offset, size);
  const view = new DataView(part.buffer, part.byteOffset, part.byteLength);
  return size === 1 ? part[0] : size === 2 ? view.getUint16(0, true) : view.getUint32(0, true);
}
const put = (bytes, offset, value) => { span(bytes, offset, 1)[0] = value; };
function copy(to, from, offset, count) {
  if (count) copyNativeTextureBytes(span(to, 0, count), span(from, offset, count), count);
}
const stride = (bits, width) => ((Math.imul(bits, width) >>> 3) + 3) & ~3;

// Optional surface adapter supplies the native virtual pixel lock and the
// direct kind-dependent depth selection; omission retains type2-only callers.
export function createNativeTextureConversion(world, surface) {
  const memory = createNativeRawMemory(world);
  const call = (name, ...args) => {
    if (typeof world?.[name] !== "function") fail(name);
    const result = world[name].call(world, ...args);
    if (result && typeof result.then === "function") fail(`synchronous ${name}`);
    return result;
  };
  function indexed(bitmap, input, header, width, height, sourceStride, targetStride, destination = null) {
    const source = input.field4, output = destination ?? (surface ? surface.lock(bitmap) : bitmap.field11c.fieldc);
    const bits = read(header, 28, 2);
    // The native switch has no 8-bit case, even when source and DIB are8.
    if (![16, 24, 32].includes(bits)) return;
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const from = 54 + y * sourceStride + x * (bits >>> 3);
        let cell;
        if (bits === 16) {
          const pixel = read(source, from, 2);
          cell = ((((pixel >> 9) & 0x3c) | (pixel & 0x3c0)) >> 2) | ((pixel & 0x1e) << 7);
        } else {
          cell = ((read(source, from) & 0xf0) << 4) |
            (read(source, from + 1) & 0xf0) | (read(source, from + 2) >>> 4);
        }
        put(output, y * targetStride + x, read(call("getNativeBitmapPaletteLookup"), cell));
      }
    }
  }
  function differing(bitmap, input, header, width, height, sourceStride, temporary) {
    const scratchStride = (Math.trunc((Math.imul(width, 3) << 3) / 8) + 3) & ~3;
    const size = Math.imul(scratchStride, height) | 0;
    memory.allocate(temporary, size, 0);
    const scratch = memory.lock(temporary, 0, 0);
    const bits = read(header, 28, 2);
    if (bits === 24) {
      copy(scratch, input.field4, 54, size >>> 0);
    } else if ([8, 16, 32].includes(bits)) {
      let start = 54;
      if (bits === 8) start += Math.imul(read(header, 46, 4) || 256, 4);
      const source = input.field4;
      for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) {
          const from = start + y * sourceStride + x * (bits >>> 3);
          const to = y * scratchStride + x * 3;
          if (bits === 8) {
            for (let c = 0; c < 3; c++) put(scratch, to + c, read(source, 54 + read(source, from) * 4 + c));
          } else if (bits === 16) {
            const pixel = read(source, from, 2);
            put(scratch, to, pixel << 3);
            put(scratch, to + 1, (pixel >> 2) & 0xf8);
            put(scratch, to + 2, (pixel >> 7) & 0xf8);
          } else {
            for (let c = 0; c < 3; c++) put(scratch, to + c, read(source, from + c));
          }
        }
      }
    }
    // Unsupported source depths deliberately leave the allocated scratch
    // untouched, then still execute the display-depth switch.
    const source = temporary.field4, output = surface ? surface.lock(bitmap) : bitmap.field11c.fieldc;
    if (!surface && bitmap.fieldc !== 2) fail("type2 conversion surface");
    const targetStride = stride(surface ? surface.depth(bitmap) : bitmap.field11c.field8, width);
    const globals = call("getShlGlobals");
    if (!Number.isInteger(globals?.field298)) fail("live display depth field298");
    const targetBits = globals.field298;
    if (targetBits === 24) {
      copy(output, source, 0, size >>> 0);
    } else if (targetBits === 16 || targetBits === 32) {
      for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) {
          const from = y * scratchStride + x * 3;
          const to = y * targetStride + x * (targetBits >>> 3);
          if (targetBits === 16) {
            const color = read(source, from, 4) & 0xffffff;
            const pixel = ((color >> 3) & 0x1f) + ((color >> 6) & 0x3e0) + ((color >> 9) & 0x7c00);
            put(output, to, pixel); put(output, to + 1, pixel >>> 8);
          } else {
            for (let c = 0; c < 3; c++) put(output, to + c, read(source, from + c));
            put(output, to + 3, 0);
          }
        }
      }
    }
    //438320 jumps to destruction for every other display depth (including8).
  }
  return { indexed, differing };
}
