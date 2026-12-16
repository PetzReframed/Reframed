// AssemblyScript source of the WebAssembly pixel kernels (port performance
// addition), loaded by web/native-wasm-kernels.js. `npm run build:wasm` builds
// web/native-wasm-kernels.wasm (SIMD) and web/native-wasm-kernels-scalar.wasm
// (no SIMD) from this file; both .wasm files are committed, so serving the game
// needs no build step.
//
// Kernels take byte offsets in private memory. Display and comparison
// callers copy data into scratch. A drawing worker can instead register a
// fixed view of its own instance as the destination for speculative draws.

// First scratch byte, 16-aligned, after anything the compiler placed in memory.
export function scratchBase(): usize {
  return (__heap_base + 15) & ~15;
}

// bgrToRgba(src,dst,n): n pixels of BGR bytes at src become the opaque RGBA
// bytes R,G,B,255 at dst (the display StretchBlt word 0xff000000|b<<16|g<<8|r
// stored little-endian). SIMD takes four pixels per step with a 16-byte load
// of which 12 bytes are used, so the caller leaves 4 readable bytes after the
// input; the scalar loop does the rest.
export function bgrToRgba(src: usize, dst: usize, n: i32): void {
  if (ASC_FEATURE_SIMD) {
    const pick = i8x16(2, 1, 0, 16, 5, 4, 3, 16, 8, 7, 6, 16, 11, 10, 9, 16);
    const alpha = i8x16(0, 0, 0, -1, 0, 0, 0, -1, 0, 0, 0, -1, 0, 0, 0, -1);
    while (n >= 4) {
      v128.store(dst, v128.or(i8x16.swizzle(v128.load(src), pick), alpha));
      src += 12; dst += 16; n -= 4;
    }
  }
  while (n > 0) {
    store<u32>(dst, 0xff000000 | (<u32>load<u8>(src) << 16) | (<u32>load<u8>(src, 1) << 8) | <u32>load<u8>(src, 2));
    src += 3; dst += 4; n--;
  }
}

// The uploaded DIB spans contiguous memory but its logical rows can run
// backwards and can include a physical pitch wider than the clipped output.
export function bgrRowsToRgba(src: usize, dst: usize, width: i32, rows: i32, pitch: i32): void {
  for (let y = 0; y < rows; y++) {
    bgrToRgba(src, dst, width);
    src += <usize>pitch;
    dst += <usize>width * 4;
  }
}

// motionMask(current,previous,mask,owner,n,z) -> any: over n packed pixels, a
// pixel whose BGR bytes differ gets mask byte 1 and owner word z; otherwise mask
// byte 0 and its owner word unchanged. Returns nonzero when any pixel differed.
// SIMD takes four pixels per step (16-byte loads of which 12 bytes are used, so
// the caller leaves 4 readable bytes after both inputs).
export function motionMask(current: usize, previous: usize, mask: usize, owner: usize, n: i32, z: i32): i32 {
  let any: i32 = 0;
  if (ASC_FEATURE_SIMD) {
    const zs = i16x8.splat(<i16>z);
    const blue = i8x16(0, 3, 6, 9, 16, 16, 16, 16, 16, 16, 16, 16, 16, 16, 16, 16);
    const green = i8x16(1, 4, 7, 10, 16, 16, 16, 16, 16, 16, 16, 16, 16, 16, 16, 16);
    const red = i8x16(2, 5, 8, 11, 16, 16, 16, 16, 16, 16, 16, 16, 16, 16, 16, 16);
    const words = i8x16(0, 0, 1, 1, 2, 2, 3, 3, 16, 16, 16, 16, 16, 16, 16, 16);
    while (n >= 4) {
      const ne = i8x16.ne(v128.load(current), v128.load(previous));
      const pixels = v128.or(v128.or(i8x16.swizzle(ne, blue), i8x16.swizzle(ne, green)), i8x16.swizzle(ne, red));
      const lanes = i32x4.extract_lane(pixels, 0);
      store<i32>(mask, lanes & 0x01010101);
      any |= lanes;
      v128.store64_lane(owner, v128.bitselect(zs, v128.load64_zero(owner), i8x16.swizzle(pixels, words)), 0);
      current += 12; previous += 12; mask += 4; owner += 8; n -= 4;
    }
  }
  while (n > 0) {
    const differs = i32(load<u8>(current) != load<u8>(previous)) | i32(load<u8>(current, 1) != load<u8>(previous, 1)) | i32(load<u8>(current, 2) != load<u8>(previous, 2));
    store<u8>(mask, <u8>differs);
    store<u16>(owner, select<u16>(<u16>z, load<u16>(owner), differs != 0));
    any |= differs;
    current += 3; previous += 3; mask += 1; owner += 2; n--;
  }
  return any;
}

// A private drawing surface should contain only its unused palette colour
// after clearing the captured rectangle. Even one escaped channel rejects it.
export function sameByte(src: usize, n: usize, value: u8): bool {
  if (ASC_FEATURE_SIMD) {
    const expected = i8x16.splat(value);
    while (n >= 64) {
      const a = v128.xor(v128.load(src), expected);
      const b = v128.xor(v128.load(src + 16), expected);
      const c = v128.xor(v128.load(src + 32), expected);
      const d = v128.xor(v128.load(src + 48), expected);
      if (v128.any_true(v128.or(v128.or(a, b), v128.or(c, d)))) return false;
      src += 64;
      n -= 64;
    }
  }
  while (n > 0) {
    if (load<u8>(src++) != value) return false;
    n--;
  }
  return true;
}

// Both ranges include any partial final word of a texture or lookup table.
export function equalBytes(src: usize, other: usize, n: usize): bool {
  if (ASC_FEATURE_SIMD) {
    while (n >= 64) {
      const a = v128.xor(v128.load(src), v128.load(other));
      const b = v128.xor(v128.load(src + 16), v128.load(other + 16));
      const c = v128.xor(v128.load(src + 32), v128.load(other + 32));
      const d = v128.xor(v128.load(src + 48), v128.load(other + 48));
      if (v128.any_true(v128.or(v128.or(a, b), v128.or(c, d)))) return false;
      src += 64;
      other += 64;
      n -= 64;
    }
  }
  while (n > 0) {
    if (load<u8>(src++) != load<u8>(other++)) return false;
    n--;
  }
  return true;
}
