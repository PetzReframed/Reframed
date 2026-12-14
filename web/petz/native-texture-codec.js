import { createNativeRawMemory } from "./native-raw-memory.js";
import { createNativeMemoryDestruction } from "./native-memory-destruction.js";
import { nativeDibPaletteSize } from "./native-texture-dib.js";
import { copyNativeTextureBytes } from "./native-texture-images.js";
import { createNativeTextureConversion } from "./native-texture-conversion.js";
import { createNativeBitmapSurface } from "./native-bitmap-surface.js";

//4376e0, destination437d20, direct DIB allocation43a180, and
// palette tables464c00. All world services are synchronous with this=world.
// getNativeBitmapDibPalette() -> live1024 BGR0 bytes at662cd8;
// getNativeBitmapPaletteLookup() -> live4096 bytes at[66560c];
// getNativeBitmapColorMap() -> live256 bytes at663388.
// Tables are initialized explicitly, not regenerated on every decode.
const fail = name => { throw new Error(`Native texture codec requires ${name}.`); };
const nil = value => value === null || value === 0;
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
function copy(to, offset, from, start, count) {
  if (count) copyNativeTextureBytes(span(to, offset, count), span(from, start, count), count);
}
const quantize = (b, g, r) => ((b & 0xf0) << 4) | (g & 0xf0) | (r >>> 4);
const aligned = width => (width + (width % 4 ? 4 - width % 4 : 0)) | 0;

// Data calculation of464c00. Call once when the native palette is initialized;
// returned arrays remain live, including later caller mutations.
export function createNativeBitmapPaletteTables(palette) {
  span(palette, 0, 1024);
  const lookup = new Uint8Array(4096), colorMap = new Uint8Array(256);
  for (let cell = 0; cell < 4096; cell++) {
    const r = (cell & 15) * 17, g = ((cell >>> 4) & 15) * 17, b = (cell >>> 8) * 17;
    let best = 0x30000, index = -1;
    for (let i = 1; i < 255; i++) {
      const db = palette[i * 4] - b, dg = palette[i * 4 + 1] - g, dr = palette[i * 4 + 2] - r;
      const distance = db * db + dg * dg + dr * dr;
      if (distance < best) { best = distance; index = i; }
    }
    lookup[cell] = index;
  }
  for (const i of [...Array(10).keys(), ...Array.from({ length: 10 }, (_, n) => n + 238)]) {
    lookup[quantize(palette[i * 4], palette[i * 4 + 1], palette[i * 4 + 2])] = i;
  }
  for (let i = 0; i < 256; i++) colorMap[i] = lookup[quantize(palette[i * 4], palette[i * 4 + 1], palette[i * 4 + 2])];
  for (let i = 10; i < 150; i++) colorMap[i] = i;
  return { lookup, colorMap };
}

export function createNativeTextureCodec(world) {
  const memory = createNativeRawMemory(world), destruction = createNativeMemoryDestruction(world);
  const surface = createNativeBitmapSurface(world);
  const conversion = createNativeTextureConversion(world, surface);
  const call = (name, ...args) => {
    if (typeof world?.[name] !== "function") fail(name);
    const result = world[name].call(world, ...args);
    if (result && typeof result.then === "function") fail(`synchronous ${name}`);
    return result;
  };
  function allocateDib(dib, width, height, bits) {
    const old = dib.fieldc;
    if (old === undefined || typeof old === "boolean") fail("explicit DIB pointer or null");
    for (const field of ["field24", "field14", "field10", "field1c", "field18", "field20", "field21"]) dib[field] = 0;
    if (!nil(old)) call("freeNativePetConstruction", old);
    dib.field4 = width; dib.fieldc = null; dib.field0 = height; dib.field8 = bits;
    const size = Math.imul(Math.imul(width, height), bits) >>> 3;
    dib.fieldc = call("allocateNativePetConstruction", size);
    if (dib.fieldc === undefined || typeof dib.fieldc === "boolean") fail("explicit allocated DIB pointer or null");
    const clearSize = Math.imul(Math.imul(dib.field4, dib.field8), dib.field0) >>> 3;
    if (clearSize) span(dib.fieldc, 0, clearSize).fill(0);
    for (const field of ["field1c", "field18", "field14", "field10"]) dib[field] = 0;
    dib.field20 = 1;
  }
  function displayDepth() {
    const globals = call("getShlGlobals");
    if (!Number.isInteger(globals?.field298)) fail("live display depth field298");
    return globals.field298;
  }
  function highColor(bitmap, input) {
    const file = memory.lock(input, 0, 0);
    const allocationWidth = read(file, 18, 4) | 0, allocationHeight = read(file, 22, 4) | 0;
    const temporary = memory.construct({}, null);
    let destroying = false;
    try {
      const width = read(file, 18, 4) | 0, height = read(file, 22, 4) | 0;
      const bits = read(file, 28, 2);
      allocateDib(bitmap.field11c, allocationWidth, allocationHeight, bits);
      const stride = (Math.trunc(Math.imul(read(file, 28, 2), width) / 8) + 3) & ~3;
      const targetStride = ((Math.imul(surface.depth(bitmap), width) >>> 3) + 3) & ~3;
      if (surface.depth(bitmap) === 8) {
        conversion.indexed(bitmap, input, file, width, height, stride, targetStride);
      } else if (displayDepth() !== read(file, 28, 2)) {
        conversion.differing(bitmap, input, file, width, height, stride, temporary);
      } else {
        const source = input.field4;
        const output = surface.lock(bitmap);
        copy(output, 0, source, 54, Math.imul(stride, height) >>> 0);
        const copiedBits = read(file, 28, 2);
        if (copiedBits === 32) {
          const masked = surface.lock(bitmap);
          for (let i = 0; i < Math.imul(width, height); i++) span(masked, i * 4 + 3, 1)[0] = 0;
        } else if (copiedBits === 16) {
          const wordStride = ((width * 2 + 3) & ~3) >> 1;
          const masked = surface.lock(bitmap);
          for (let i = 0; i < Math.imul(wordStride, height); i++) span(masked, i * 2 + 1, 1)[0] &= 0x7f;
        }
      }
      destroying = true; destruction.destroy(temporary);
      //437d20 leaves the input lock held; the source memory owner releases it.
    } catch (error) {
      if (Number.isInteger(error?.nativeCode) && !destroying) destruction.destroy(temporary);
      throw error;
    }
  }
  function decode(bitmap, input, transparent = 250, forcePalette = 1, indexedTexture = false) {
    if (!Number.isInteger(transparent) || transparent < -2147483648 || transparent > 2147483647) fail("signed transparency DWORD");
    if (typeof forcePalette === "boolean") forcePalette = Number(forcePalette);
    if (!Number.isInteger(forcePalette) || forcePalette < 0 || forcePalette > 255) fail("forcePalette byte");
    const temporary = memory.construct({}, bitmap.field4);
    let destroying = false;
    try {
      const source = memory.lock(input, 0, 0);
      const header = span(source, 14, 40).slice();
      memory.unlock(input);
      const bits = read(header, 14, 2);
      // Loose RGB coats draw into a one-byte texture surface. Map their colors
      // through the game palette before the normal sprite transparency pass.
      const rgbTexture = indexedTexture && bits === 24;
      let useHighColor = bits > 8 && !rgbTexture;
      if (!useHighColor && !forcePalette && displayDepth() > 8) {
        let count = read(header, 32, 4) | 0;
        if (count === 0 || count > 228) count = 228;
        const file = memory.lock(input, 0, 0);
        for (let i = 10; i < count && !useHighColor; i++) {
          const palette = call("getNativeBitmapDibPalette");
          let found = false;
          for (let j = 0; j < 256; j++) {
            if ([0, 1, 2].every(c => read(file, 54 + i * 4 + c) === read(palette, j * 4 + c))) { found = true; break; }
          }
          if (!found) useHighColor = true;
        }
        // The precheck intentionally retains this input lock.
      }
      if (useHighColor) {
        highColor(bitmap, input);
      } else {
        const width = read(header, 4, 4) | 0, height = read(header, 8, 4) | 0;
        const stride = aligned(width), size = Math.imul(stride, height) | 0;
        memory.allocate(temporary, (size + 10) | 0, 0);
        const pixels = memory.lock(temporary, 0, 0), file = memory.lock(input, 0, 0);
        if (read(file, 26, 2) !== 1 || (!rgbTexture && bits !== 8)) {
          memory.unlock(input);
          const state = call("getRawMemoryErrorState");
          state.parameter = "(Not 8 bit art)"; state.code = 9;
          call("reportRawMemoryDiagnostic", 0x63ac58, 0x63e1c0, 0x128, 9);
          const error = new Error(`Native texture codec failed (${state.code}).`);
          error.code = error.nativeCode = state.code; error.parameter = state.parameter; throw error;
        }
        const dibHeader = span(file, 14, file.length - 14);
        const start = 14 + read(dibHeader, 0, 4) + (nativeDibPaletteSize(dibHeader) & 0xffff);
        if (rgbTexture) {
          conversion.indexed(bitmap, input, file, width, height, aligned(width * 3), stride, pixels);
        } else for (let y = 0; y < height; y++) {
          for (let x = 0; x < stride; x++) {
            const index = read(file, start + y * stride + x);
            const palette = call("getNativeBitmapDibPalette");
            const same = [0, 1, 2].every(c => read(file, 54 + index * 4 + c) === read(palette, index * 4 + c));
            const mapped = index !== 0 && index !== 255 && same ? index :
              read(call("getNativeBitmapPaletteLookup"), quantize(read(file, 54 + index * 4),
                read(file, 55 + index * 4), read(file, 56 + index * 4)));
            span(pixels, y * stride + x, 1)[0] = mapped;
          }
        }
        memory.unlock(input);
        if (transparent < 0 || transparent > 255) {
          allocateDib(bitmap.field11c, (width + 3) & ~3, height, 8);
          copy(bitmap.field11c.fieldc, 0, pixels, 0, size);
          surface.unlock(bitmap);
        } else {
          const special = transparent === 255 ? 244 : transparent === 0 ? 245 :
            transparent === 8 ? 7 : transparent === 9 ? 248 : transparent;
          const key = read(call("getNativeBitmapColorMap"), special);
          for (let y = 0; y < height; y++) span(pixels, y * stride + width, stride - width).fill(key);
          span(pixels, size + 2, 1)[0] = (key + 1) & 255;
          let leading = 0;
          while (read(pixels, leading) === key) leading++;
          let left = 0, right = width, bottom = 0, top = height - Math.trunc(leading / stride);
          if (leading >= size) { top = 0; right = 0; }
          else {
            let trailing = 0;
            while (read(pixels, size - trailing - 1) === key) trailing++;
            bottom = Math.trunc(trailing / stride);
            const rows = top - bottom, first = height - top;
            for (let x = 0; x < stride; x++) {
              let nonempty = false;
              for (let y = 0; y < rows; y++) if (read(pixels, (first + y) * stride + x) !== key) { nonempty = true; break; }
              if (nonempty) { left = x; break; }
            }
            for (let x = stride - 1; x >= 0; x--) {
              let nonempty = false;
              for (let y = 0; y < rows; y++) if (read(pixels, (first + y) * stride + x) !== key) { nonempty = true; break; }
              if (nonempty) { right = x + 1; break; }
            }
          }
          const outputWidth = aligned(right - left), outputHeight = top - bottom;
          allocateDib(bitmap.field11c, (right - left + 3) & ~3, outputHeight, 8);
          const output = surface.lock(bitmap);
          for (let y = outputHeight - 1; y >= 0; y--) {
            copy(output, y * outputWidth, pixels, size + (y - top) * stride + left, outputWidth);
          }
          surface.unlock(bitmap);
        }
        memory.unlock(temporary);
      }
      destroying = true; destruction.destroy(temporary);
    } catch (error) {
      if (Number.isInteger(error?.nativeCode) && !destroying) destruction.destroy(temporary);
      throw error;
    }
  }
  return { decode, allocateDib };
}
