import { copyNativeTextureBytes } from "./native-texture-images.js";

// Direct file-image loader439c30, palette size460070, conversions439730/
// 439a00 and row reversal439de0. This is deliberately not a BMP validator:
// fixed offsets, 32-bit products, ignored compression/bfOffBits, and the
// original allocation/ownership order are retained.
// allocateNativePetConstruction(size) -> Uint8Array|null/0 (uninitialized);
// freeNativePetConstruction(pointer). Both are synchronous, this=world.
// getNativeBitmapDibPalette() -> live RGBQUAD bytes at662cd8 is required only
// when 24->32 conversion reads color253. Invalid native pointers/uninitialized
// stack values fail explicitly rather than inventing pixels.
const fail = name => { throw new Error(`Native texture DIB requires ${name}.`); };
const nil = value => value === null || value === 0;
const pointer = value => {
  if (value === undefined || typeof value === "boolean") fail("explicit pointer or null");
  return value;
};
const record = value => {
  if (!value || typeof value !== "object" || Array.isArray(value)) fail("live DIB record");
  return value;
};
const flag = value => {
  if (typeof value === "boolean") return Number(value);
  if (!Number.isInteger(value) || value < 0 || value > 255) fail("byte flag");
  return value;
};
const u32 = value => {
  if (!Number.isInteger(value) || value < -2147483648 || value > 0xffffffff) fail("DWORD");
  return value >>> 0;
};
function span(bytes, offset, count) {
  if (!(bytes instanceof Uint8Array) || offset < 0 || offset + count > bytes.length) {
    fail("in-bounds native byte pointer");
  }
  return bytes.subarray(offset, offset + count);
}
function read(bytes, offset, size) {
  const part = span(bytes, offset, size);
  const view = new DataView(part.buffer, part.byteOffset, part.byteLength);
  return size === 1 ? view.getUint8(0) : size === 2 ? view.getUint16(0, true) : view.getUint32(0, true);
}
const put = (bytes, offset, value) => { span(bytes, offset, 1)[0] = value; };
function copy(destination, to, source, from, count) {
  if (count) copyNativeTextureBytes(span(destination, to, count), span(source, from, count), count);
}
const rowSize = dib => Math.imul(u32(dib.field8), u32(dib.field4)) >>> 3;
const bounded = count => {
  if (count > 1048576) fail("bounded native row traversal");
  return count;
};
const disjoint = (a, b, end) => a.buffer !== b.buffer || a.byteOffset + end <= b.byteOffset || b.byteOffset + b.length <= a.byteOffset;
const nativeSubarray=Uint8Array.prototype.subarray;
const bufferResizable=Object.getOwnPropertyDescriptor(ArrayBuffer.prototype,'resizable')?.get;
const typedArrayPrototype = Object.getPrototypeOf(Uint8Array.prototype);
const nativeSet = typedArrayPrototype.set;
const nativeCopyWithin = typedArrayPrototype.copyWithin;
function plainDibBytes(bytes){
  return ArrayBuffer.isView(bytes)&&Object.getPrototypeOf(bytes)===Uint8Array.prototype&&
    !Object.hasOwn(bytes,'subarray')&&!Object.hasOwn(bytes,'constructor')&&!Object.hasOwn(bytes,'length')&&
    !Object.hasOwn(bytes,'buffer')&&!Object.hasOwn(bytes,'byteOffset')&&!Object.hasOwn(bytes,'byteLength')&&
    bytes.subarray===nativeSubarray&&bytes.constructor===Uint8Array&&bytes.buffer instanceof ArrayBuffer&&
    !(bufferResizable&&bufferResizable.call(bytes.buffer));
}
// convert's pixel loops with their per-byte bounds checks hoisted:
// the same bytes, taken only when every read and write is in bounds and the
// output does not overlap the input. Palette reads keep the loop's order.
function convertInBounds(output, input, palette, oldBits, bits, rows, width, sourceStride, targetStride, key) {
  if (rows === 0 || width === 0 || rows > 1048576 || !(output instanceof Uint8Array) || !(input instanceof Uint8Array)) return false;
  const inputEnd = (rows - 1) * sourceStride + width * (oldBits >>> 3), outputEnd = (rows - 1) * targetStride + width * (bits >>> 3);
  if (inputEnd > input.length || outputEnd > output.length || !disjoint(output, input, outputEnd)) return false;
  if (oldBits === 8 && (!(palette instanceof Uint8Array) || palette.length < 1024)) return false;
  if (oldBits === 16) {
    // 439730/439a00 read one little-endian RGB555 word, including at odd
    // offsets. Both admitted planes here have tightly packed complete rows.
    const channels = bits >>> 3;
    for (let from = 0, to = 0; from < inputEnd; from += 2, to += channels) {
      const pixel = input[from] | (input[from + 1] << 8);
      output[to] = (pixel & 31) << 3;
      output[to + 1] = (pixel >>> 2) & 248;
      output[to + 2] = (pixel >>> 7) & 248;
      if (channels === 4) output[to + 3] = 255;
    }
    return true;
  }
  const sourceBytes=oldBits>>>3;
  for (let y = 0; y < rows; y++) {
    let from = y * sourceStride, to = y * targetStride;
    for (let x = 0; x < width; x++) {
      if (oldBits === 8) {
        const index = input[from++] * 4;
        output[to] = palette[index]; output[to + 1] = palette[index + 1]; output[to + 2] = palette[index + 2];
        if (bits === 32) output[to + 3] = index === 253 * 4 ? 0 : 255;
      } else {
        const blue = input[from], green = input[from + 1], red = input[from + 2]; from += sourceBytes;
        output[to] = blue; output[to + 1] = green; output[to + 2] = red;
        if (bits === 32) {
          const color = blue | (green << 8) | (red << 16);
          output[to + 3] = color === 0 || (key !== null && color === (key & 0xffffff)) ? 0 : 255;
        }
      }
      to += bits >>> 3;
    }
  }
  return true;
}

function flipInBounds(pixels, scratch, stride, rows, pairs) {
  const byteCount = rows * stride;
  if (!pairs || !stride || byteCount > 0xffffffff || Object.hasOwn(Uint8Array, Symbol.species) ||
      Object.hasOwn(Uint8Array.prototype, "set") || Object.hasOwn(Uint8Array.prototype, "subarray") ||
      Object.getOwnPropertyDescriptor(typedArrayPrototype, "set")?.value !== nativeSet ||
      Object.getOwnPropertyDescriptor(typedArrayPrototype, "subarray")?.value !== nativeSubarray ||
      !plainDibBytes(pixels) || !plainDibBytes(scratch) || byteCount > pixels.length ||
      stride > scratch.length || !disjoint(pixels, scratch, byteCount)) return false;

  // The last saved top row remains in the allocator's scratch at release.
  const row = scratch.length === stride ? scratch : scratch.subarray(0, stride);
  let top = 0, bottom = byteCount - stride;
  for (let y = 0; y < pairs; y++) {
    nativeSet.call(row, pixels.subarray(top, top + stride));
    nativeCopyWithin.call(pixels, top, bottom, bottom + stride);
    nativeSet.call(pixels, row, bottom);
    top += stride;
    bottom -= stride;
  }
  return true;
}

export function nativeDibPaletteSize(header) {
  const core = read(header, 0, 4) === 12;
  const used = core ? 0 : read(header, 32, 4);
  const bits = used ? 0 : read(header, core ? 10 : 14, 2);
  const count = used ? used & 0xffff : bits === 1 ? 2 : bits === 4 ? 16 : bits === 8 ? 256 : 0;
  return count * (core ? 3 : 4);
}

export function createNativeTextureDib(world) {
  const call = (name, ...args) => {
    if (typeof world?.[name] !== "function") fail(name);
    const result = world[name].call(world, ...args);
    if (result && typeof result.then === "function") fail(`synchronous ${name}`);
    return result;
  };
  const allocate = size => pointer(call("allocateNativePetConstruction", size));
  const release = pixels => call("freeNativePetConstruction", pixels);
  const globalPalette = {};
  function convert(dib, palette, bits) {
    record(dib);
    if (nil(pointer(dib.fieldc))) return true;
    dib.field24 = u32(dib.field8);
    if (bits === 32 && dib.field24 === 32) { dib.field21 = 1; return true; }
    const product = Math.imul(u32(dib.field4), u32(dib.field0));
    const size = bits === 32 ? (product << 5) >>> 3 : (Math.imul(product, 3) << 3) >>> 3;
    const output = allocate(size);
    const oldBits = u32(dib.field8);
    const width = u32(dib.field4), rows = u32(dib.field0), input = pointer(dib.fieldc);
    const sourceStride = rowSize(dib);
    const targetStride = bits === 32 ? (width << 5) >>> 3 : (Math.imul(width, 3) << 3) >>> 3;
    if (oldBits === 8 && nil(pointer(palette))) return false; // Original leaks output here.
    let key = null;
    if (oldBits === 24 && bits === 32 && !nil(pointer(palette))) {
      const colors = palette === globalPalette ? call("getNativeBitmapDibPalette") : palette;
      key = read(colors, 253 * 4, 4);
    }
    if (oldBits === bits) {
      copy(output, 0, input, 0, Math.imul(rows, sourceStride) >>> 0);
    } else if ((oldBits === 8 || oldBits === 24 ||
        ((oldBits === 16 || oldBits === 32) && width*(oldBits>>>3)===sourceStride && width*(bits>>>3)===targetStride &&
         rows*Math.max(sourceStride,targetStride)<=0xffffffff && !Object.hasOwn(Uint8Array,Symbol.species) && plainDibBytes(input) && plainDibBytes(output))) &&
        convertInBounds(output, input, palette, oldBits, bits, rows, width, sourceStride, targetStride, key)) {
      // Converted above.
    } else if ([8, 16, 24, 32].includes(oldBits)) {
      for (let y = 0; y < bounded(rows); y++) {
        for (let x = 0; x < width; x++) {
          const from = (Math.imul(y, sourceStride) + Math.imul(x, oldBits >>> 3)) >>> 0;
          const to = (Math.imul(y, targetStride) + Math.imul(x, bits >>> 3)) >>> 0;
          if (oldBits === 8) {
            // The source index is reread for each component, as in the original.
            for (let c = 0; c < 3; c++) put(output, to + c, read(palette, read(input, from, 1) * 4 + c, 1));
            if (bits === 32) put(output, to + 3, read(input, from, 1) === 253 ? 0 : 255);
          } else if (oldBits === 16) {
            const pixel = read(input, from, 2);
            put(output, to, pixel << 3);
            put(output, to + 1, (pixel >> 2) & 0xf8);
            put(output, to + 2, (pixel >> 7) & 0xf8);
            if (bits === 32) put(output, to + 3, 255);
          } else {
            const blue = read(input, from, 1); put(output, to, blue);
            const green = read(input, from + 1, 1); put(output, to + 1, green);
            const red = read(input, from + 2, 1); put(output, to + 2, red);
            if (bits === 32) {
              const color = blue | (green << 8) | (red << 16);
              put(output, to + 3, color === 0 || (key !== null && color === (key & 0xffffff)) ? 0 : 255);
            }
          }
        }
      }
    }
    // Unsupported conversion depths also publish untouched allocator bytes.
    release(pointer(dib.fieldc));
    dib.fieldc = output; dib.field8 = bits;
    return true;
  }
  const convert32 = (dib, palette) => convert(dib, palette, 32);
  const convert24 = (dib, palette) => convert(dib, palette, 24);
  function flip(dib) {
    record(dib);
    const stride = rowSize(dib), scratch = allocate(stride), pixels = pointer(dib.fieldc);
    const rows = u32(dib.field0), pairs = bounded(rows >>> 1);
    if (!flipInBounds(pixels, scratch, stride, rows, pairs)) {
      let top = 0, bottom = Math.imul((rows - 1) | 0, stride) >>> 0;
      for (let y = 0; y < pairs; y++) {
        copy(scratch, 0, pixels, top, stride);
        copy(pixels, top, pixels, bottom, stride);
        copy(pixels, bottom, scratch, 0, stride);
        top = (top + stride) >>> 0; bottom = (bottom - stride) >>> 0;
      }
    }
    release(scratch);
  }
  function load(dib, file, thirdFlag, secondFlag) {
    record(dib);
    const previous = pointer(dib.fieldc);
    for (const field of ["field24", "field14", "field10", "field1c", "field18", "field20", "field21"]) dib[field] = 0;
    if (!nil(previous)) release(previous);
    dib.fieldc = null;
    if (nil(pointer(file))) return false;
    dib.field4 = read(file, 18, 4) | 0;
    const height = read(file, 22, 4) | 0;
    dib.field0 = Math.abs(height) | 0;
    dib.field8 = read(file, 28, 2);
    const rowProduct = Math.imul(dib.field8, dib.field4), packed = rowProduct >>> 3;
    const padded = (packed + ((4 - (packed & 3)) & 3)) >>> 0;
    dib.fieldc = allocate(Math.imul(rowProduct, dib.field0) >>> 3);
    let start, palette;
    if (dib.field8 === 8) {
      start = 54 + (nativeDibPaletteSize(span(file, 14, file.length - 14)) & 0xffff);
      palette = span(file, 54, file.length - 54);
    } else if ([16, 24, 32].includes(dib.field8)) {
      start = 54; palette = globalPalette;
    } else {
      //439d0b uses the second flag DWORD as a source pointer, with an
      // uninitialized stack palette. There is no native unsupported-BMP error.
      fail("native stack/source-pointer state for unsupported loader depth");
    }
    const copied = rowSize(dib);
    for (let y = 0; y < bounded(u32(dib.field0)); y++) {
      copy(dib.fieldc, Math.imul(y, copied) >>> 0, file, (start + Math.imul(y, padded)) >>> 0, copied);
    }
    if (flag(secondFlag)) convert24(dib, palette);
    else convert32(dib, palette);
    if (height > 0 && !flag(thirdFlag)) flip(dib);
    dib.field20 = 1;
    return true;
  }
  return { load, convert32, convert24, flip };
}
