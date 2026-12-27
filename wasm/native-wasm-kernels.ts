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
    while (n >= 16) {
      const v0 = v128.load(src);
      const v1 = v128.load(src + 16);
      const v2 = v128.load(src + 32);
      const o0 = v128.or(i8x16.shuffle(v0, v0, 2, 1, 0, 0, 5, 4, 3, 0, 8, 7, 6, 0, 11, 10, 9, 0), alpha);
      const o1 = v128.or(i8x16.shuffle(v0, v1, 14, 13, 12, 0, 17, 16, 15, 0, 20, 19, 18, 0, 23, 22, 21, 0), alpha);
      const o2 = v128.or(i8x16.shuffle(v1, v2, 10, 9, 8, 0, 13, 12, 11, 0, 16, 15, 14, 0, 19, 18, 17, 0), alpha);
      const o3 = v128.or(i8x16.shuffle(v2, v2, 6, 5, 4, 0, 9, 8, 7, 0, 12, 11, 10, 0, 15, 14, 13, 0), alpha);
      v128.store(dst, o0);
      v128.store(dst + 16, o1);
      v128.store(dst + 32, o2);
      v128.store(dst + 48, o3);
      src += 48; dst += 64; n -= 16;
    }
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
    const zero = i8x16.splat(0);
    const blue = i8x16(0, 3, 6, 9, 16, 16, 16, 16, 16, 16, 16, 16, 16, 16, 16, 16);
    const green = i8x16(1, 4, 7, 10, 16, 16, 16, 16, 16, 16, 16, 16, 16, 16, 16, 16);
    const red = i8x16(2, 5, 8, 11, 16, 16, 16, 16, 16, 16, 16, 16, 16, 16, 16, 16);
    const words = i8x16(0, 0, 1, 1, 2, 2, 3, 3, 16, 16, 16, 16, 16, 16, 16, 16);
    while (n >= 16) {
      const ne0 = i8x16.ne(v128.load(current), v128.load(previous));
      const ne1 = i8x16.ne(v128.load(current + 16), v128.load(previous + 16));
      const ne2 = i8x16.ne(v128.load(current + 32), v128.load(previous + 32));
      if (!v128.any_true(v128.or(v128.or(ne0, ne1), ne2))) {
        v128.store(mask, zero);
        current += 48; previous += 48; mask += 16; owner += 32; n -= 16;
        continue;
      }
      const p0 = v128.or(v128.or(i8x16.swizzle(ne0, blue), i8x16.swizzle(ne0, green)), i8x16.swizzle(ne0, red));
      const l0 = i32x4.extract_lane(p0, 0);
      store<i32>(mask, l0 & 0x01010101);
      if (l0 != 0) {
        any |= l0;
        v128.store64_lane(owner, v128.bitselect(zs, v128.load64_zero(owner), i8x16.swizzle(p0, words)), 0);
      }
      const sb1 = i8x16.shuffle(ne0, ne1, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 0, 0, 0, 0);
      const p1 = v128.or(v128.or(i8x16.swizzle(sb1, blue), i8x16.swizzle(sb1, green)), i8x16.swizzle(sb1, red));
      const l1 = i32x4.extract_lane(p1, 0);
      store<i32>(mask, l1 & 0x01010101, 4);
      if (l1 != 0) {
        any |= l1;
        v128.store64_lane(owner + 8, v128.bitselect(zs, v128.load64_zero(owner + 8), i8x16.swizzle(p1, words)), 0);
      }
      const sb2 = i8x16.shuffle(ne1, ne2, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 0, 0, 0, 0);
      const p2 = v128.or(v128.or(i8x16.swizzle(sb2, blue), i8x16.swizzle(sb2, green)), i8x16.swizzle(sb2, red));
      const l2 = i32x4.extract_lane(p2, 0);
      store<i32>(mask, l2 & 0x01010101, 8);
      if (l2 != 0) {
        any |= l2;
        v128.store64_lane(owner + 16, v128.bitselect(zs, v128.load64_zero(owner + 16), i8x16.swizzle(p2, words)), 0);
      }
      const sb3 = i8x16.shuffle(ne2, ne2, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 0, 0, 0, 0);
      const p3 = v128.or(v128.or(i8x16.swizzle(sb3, blue), i8x16.swizzle(sb3, green)), i8x16.swizzle(sb3, red));
      const l3 = i32x4.extract_lane(p3, 0);
      store<i32>(mask, l3 & 0x01010101, 12);
      if (l3 != 0) {
        any |= l3;
        v128.store64_lane(owner + 24, v128.bitselect(zs, v128.load64_zero(owner + 24), i8x16.swizzle(p3, words)), 0);
      }
      current += 48; previous += 48; mask += 16; owner += 32; n -= 16;
    }
    while (n >= 4) {
      const ne = i8x16.ne(v128.load(current), v128.load(previous));
      const pixels = v128.or(v128.or(i8x16.swizzle(ne, blue), i8x16.swizzle(ne, green)), i8x16.swizzle(ne, red));
      const lanes = i32x4.extract_lane(pixels, 0);
      store<i32>(mask, lanes & 0x01010101);
      if (lanes != 0) {
        any |= lanes;
        v128.store64_lane(owner, v128.bitselect(zs, v128.load64_zero(owner), i8x16.swizzle(pixels, words)), 0);
      }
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

@inline function signExtend16(value: i32): i32 {
  return (value << 16) >> 16;
}

// GenerateBlendFrame (455520) per-ball coordinate blend over 10-byte packed
// raw-frame ball records (signed-short x, y, z at +0, +2, +4; rotation/tail
// bytes +6..+9 preserved in output).
export function blendRawFramePoints(
  source: usize, target: usize, output: usize, balls: i32,
  cos: i32, sin: i32, hasAngle: i32,
  xOffset: i32, yOffset: i32, zOffset: i32,
  weight: i32, otherWeight: i32
): void {
  if (ASC_FEATURE_SIMD) {
    const vc = i32x4.splat(cos), vs = i32x4.splat(sin);
    const vxOff = i32x4.splat(xOffset), vyOff = i32x4.splat(yOffset), vzOff = i32x4.splat(zOffset);
    const vw = i32x4.splat(weight), vow = i32x4.splat(otherWeight);
    while (balls >= 4) {
      let tx = i32x4(<i32>load<i16>(target), <i32>load<i16>(target, 10), <i32>load<i16>(target, 20), <i32>load<i16>(target, 30));
      const ty = i32x4(<i32>load<i16>(target, 2), <i32>load<i16>(target, 12), <i32>load<i16>(target, 22), <i32>load<i16>(target, 32));
      let tz = i32x4(<i32>load<i16>(target, 4), <i32>load<i16>(target, 14), <i32>load<i16>(target, 24), <i32>load<i16>(target, 34));
      const fx = i32x4(<i32>load<i16>(source), <i32>load<i16>(source, 10), <i32>load<i16>(source, 20), <i32>load<i16>(source, 30));
      const fy = i32x4(<i32>load<i16>(source, 2), <i32>load<i16>(source, 12), <i32>load<i16>(source, 22), <i32>load<i16>(source, 32));
      const fz = i32x4(<i32>load<i16>(source, 4), <i32>load<i16>(source, 14), <i32>load<i16>(source, 24), <i32>load<i16>(source, 34));
      if (hasAngle != 0) {
        const rz = i32x4.shr_s(i32x4.sub(i32x4.mul(vc, tz), i32x4.mul(vs, tx)), 8);
        const rx = i32x4.shr_s(i32x4.add(i32x4.mul(vs, tz), i32x4.mul(vc, tx)), 8);
        tx = i32x4.shr_s(i32x4.shl(rx, 16), 16);
        tz = i32x4.shr_s(i32x4.shl(rz, 16), 16);
      }
      const sx = i32x4.add(i32x4.mul(i32x4.add(tx, vxOff), vow), i32x4.mul(fx, vw));
      const sy = i32x4.add(i32x4.mul(i32x4.add(ty, vyOff), vow), i32x4.mul(fy, vw));
      const sz = i32x4.add(i32x4.mul(i32x4.add(tz, vzOff), vow), i32x4.mul(fz, vw));

      store<i16>(output, <i16>(i32x4.extract_lane(sx, 0) / 100));
      store<i16>(output, <i16>(i32x4.extract_lane(sy, 0) / 100), 2);
      store<i16>(output, <i16>(i32x4.extract_lane(sz, 0) / 100), 4);
      store<i16>(output, <i16>(i32x4.extract_lane(sx, 1) / 100), 10);
      store<i16>(output, <i16>(i32x4.extract_lane(sy, 1) / 100), 12);
      store<i16>(output, <i16>(i32x4.extract_lane(sz, 1) / 100), 14);
      store<i16>(output, <i16>(i32x4.extract_lane(sx, 2) / 100), 20);
      store<i16>(output, <i16>(i32x4.extract_lane(sy, 2) / 100), 22);
      store<i16>(output, <i16>(i32x4.extract_lane(sz, 2) / 100), 24);
      store<i16>(output, <i16>(i32x4.extract_lane(sx, 3) / 100), 30);
      store<i16>(output, <i16>(i32x4.extract_lane(sy, 3) / 100), 32);
      store<i16>(output, <i16>(i32x4.extract_lane(sz, 3) / 100), 34);

      source += 40; target += 40; output += 40; balls -= 4;
    }
  }
  while (balls > 0) {
    let x: i32 = <i32>load<i16>(target);
    const y: i32 = <i32>load<i16>(target, 2);
    let z: i32 = <i32>load<i16>(target, 4);
    const firstX: i32 = <i32>load<i16>(source);
    const firstY: i32 = <i32>load<i16>(source, 2);
    const firstZ: i32 = <i32>load<i16>(source, 4);
    if (hasAngle != 0) {
      const rotatedZ = signExtend16((cos * z - sin * x) >> 8);
      x = signExtend16((sin * z + cos * x) >> 8);
      z = rotatedZ;
    }
    store<i16>(output, <i16>(((x + xOffset) * otherWeight + firstX * weight) / 100));
    store<i16>(output, <i16>(((y + yOffset) * otherWeight + firstY * weight) / 100), 2);
    store<i16>(output, <i16>(((z + zOffset) * otherWeight + firstZ * weight) / 100), 4);
    source += 10; target += 10; output += 10; balls--;
  }
}

// GenerateDiffFrame (455920) per-ball coordinate difference and RotateBallPoint
// (XZ by byte 7, XY by byte 8, YZ by byte 6) over 10-byte packed records.
// trig holds 257 signed-short cosines followed by 257 signed-short sines for
// angles -128..128.
export function diffRawFramePoints(
  source: usize, target: usize, output: usize, trig: usize,
  balls: i32, noRotate: i32
): void {
  const sinBase: usize = trig + 514;
  if (ASC_FEATURE_SIMD) {
    while (balls >= 4) {
      let dx = i32x4.sub(
        i32x4(<i32>load<i16>(target), <i32>load<i16>(target, 10), <i32>load<i16>(target, 20), <i32>load<i16>(target, 30)),
        i32x4(<i32>load<i16>(source), <i32>load<i16>(source, 10), <i32>load<i16>(source, 20), <i32>load<i16>(source, 30))
      );
      let dy = i32x4.sub(
        i32x4(<i32>load<i16>(target, 2), <i32>load<i16>(target, 12), <i32>load<i16>(target, 22), <i32>load<i16>(target, 32)),
        i32x4(<i32>load<i16>(source, 2), <i32>load<i16>(source, 12), <i32>load<i16>(source, 22), <i32>load<i16>(source, 32))
      );
      let dz = i32x4.sub(
        i32x4(<i32>load<i16>(target, 4), <i32>load<i16>(target, 14), <i32>load<i16>(target, 24), <i32>load<i16>(target, 34)),
        i32x4(<i32>load<i16>(source, 4), <i32>load<i16>(source, 14), <i32>load<i16>(source, 24), <i32>load<i16>(source, 34))
      );
      if (v128.any_true(v128.or(v128.or(dx, dy), dz))) {
        if (noRotate == 0) {
          const r1a = <i32>load<i8>(output, 7), r1b = <i32>load<i8>(output, 17), r1c = <i32>load<i8>(output, 27), r1d = <i32>load<i8>(output, 37);
          if ((r1a | r1b | r1c | r1d) != 0) {
            const c = i32x4(<i32>load<i16>(trig + <usize>((r1a + 128) << 1)), <i32>load<i16>(trig + <usize>((r1b + 128) << 1)), <i32>load<i16>(trig + <usize>((r1c + 128) << 1)), <i32>load<i16>(trig + <usize>((r1d + 128) << 1)));
            const s = i32x4(<i32>load<i16>(sinBase + <usize>((r1a + 128) << 1)), <i32>load<i16>(sinBase + <usize>((r1b + 128) << 1)), <i32>load<i16>(sinBase + <usize>((r1c + 128) << 1)), <i32>load<i16>(sinBase + <usize>((r1d + 128) << 1)));
            const tx = i32x4.shr_s(i32x4.add(i32x4.mul(c, dx), i32x4.mul(s, dz)), 8);
            dz = i32x4.shr_s(i32x4.sub(i32x4.mul(c, dz), i32x4.mul(s, dx)), 8);
            dx = tx;
          }
          const r2a = <i32>load<i8>(output, 8), r2b = <i32>load<i8>(output, 18), r2c = <i32>load<i8>(output, 28), r2d = <i32>load<i8>(output, 38);
          if ((r2a | r2b | r2c | r2d) != 0) {
            const c = i32x4(<i32>load<i16>(trig + <usize>((r2a + 128) << 1)), <i32>load<i16>(trig + <usize>((r2b + 128) << 1)), <i32>load<i16>(trig + <usize>((r2c + 128) << 1)), <i32>load<i16>(trig + <usize>((r2d + 128) << 1)));
            const s = i32x4(<i32>load<i16>(sinBase + <usize>((r2a + 128) << 1)), <i32>load<i16>(sinBase + <usize>((r2b + 128) << 1)), <i32>load<i16>(sinBase + <usize>((r2c + 128) << 1)), <i32>load<i16>(sinBase + <usize>((r2d + 128) << 1)));
            const tx = i32x4.shr_s(i32x4.add(i32x4.mul(c, dx), i32x4.mul(s, dy)), 8);
            dy = i32x4.shr_s(i32x4.sub(i32x4.mul(c, dy), i32x4.mul(s, dx)), 8);
            dx = tx;
          }
          const r0a = <i32>load<i8>(output, 6), r0b = <i32>load<i8>(output, 16), r0c = <i32>load<i8>(output, 26), r0d = <i32>load<i8>(output, 36);
          if ((r0a | r0b | r0c | r0d) != 0) {
            const c = i32x4(<i32>load<i16>(trig + <usize>((r0a + 128) << 1)), <i32>load<i16>(trig + <usize>((r0b + 128) << 1)), <i32>load<i16>(trig + <usize>((r0c + 128) << 1)), <i32>load<i16>(trig + <usize>((r0d + 128) << 1)));
            const s = i32x4(<i32>load<i16>(sinBase + <usize>((r0a + 128) << 1)), <i32>load<i16>(sinBase + <usize>((r0b + 128) << 1)), <i32>load<i16>(sinBase + <usize>((r0c + 128) << 1)), <i32>load<i16>(sinBase + <usize>((r0d + 128) << 1)));
            const ty = i32x4.shr_s(i32x4.add(i32x4.mul(c, dy), i32x4.mul(s, dz)), 8);
            dz = i32x4.shr_s(i32x4.sub(i32x4.mul(c, dz), i32x4.mul(s, dy)), 8);
            dy = ty;
          }
        }
        const ox = i32x4.add(i32x4(<i32>load<i16>(output), <i32>load<i16>(output, 10), <i32>load<i16>(output, 20), <i32>load<i16>(output, 30)), dx);
        const oy = i32x4.add(i32x4(<i32>load<i16>(output, 2), <i32>load<i16>(output, 12), <i32>load<i16>(output, 22), <i32>load<i16>(output, 32)), dy);
        const oz = i32x4.add(i32x4(<i32>load<i16>(output, 4), <i32>load<i16>(output, 14), <i32>load<i16>(output, 24), <i32>load<i16>(output, 34)), dz);
        store<i16>(output, <i16>i32x4.extract_lane(ox, 0)); store<i16>(output, <i16>i32x4.extract_lane(oy, 0), 2); store<i16>(output, <i16>i32x4.extract_lane(oz, 0), 4);
        store<i16>(output, <i16>i32x4.extract_lane(ox, 1), 10); store<i16>(output, <i16>i32x4.extract_lane(oy, 1), 12); store<i16>(output, <i16>i32x4.extract_lane(oz, 1), 14);
        store<i16>(output, <i16>i32x4.extract_lane(ox, 2), 20); store<i16>(output, <i16>i32x4.extract_lane(oy, 2), 22); store<i16>(output, <i16>i32x4.extract_lane(oz, 2), 24);
        store<i16>(output, <i16>i32x4.extract_lane(ox, 3), 30); store<i16>(output, <i16>i32x4.extract_lane(oy, 3), 32); store<i16>(output, <i16>i32x4.extract_lane(oz, 3), 34);
      }
      source += 40; target += 40; output += 40; balls -= 4;
    }
  }
  while (balls > 0) {
    let x: i32 = <i32>load<i16>(target) - <i32>load<i16>(source);
    let y: i32 = <i32>load<i16>(target, 2) - <i32>load<i16>(source, 2);
    let z: i32 = <i32>load<i16>(target, 4) - <i32>load<i16>(source, 4);
    if ((x | y | z) != 0) {
      if (noRotate == 0) {
        const r0: i32 = <i32>load<i8>(output, 6);
        const r1: i32 = <i32>load<i8>(output, 7);
        const r2: i32 = <i32>load<i8>(output, 8);
        if (r1 != 0) {
          const off = <usize>((r1 + 128) << 1);
          const c = <i32>load<i16>(trig + off), s = <i32>load<i16>(sinBase + off);
          const t = (c * x + s * z) >> 8; z = (c * z - s * x) >> 8; x = t;
        }
        if (r2 != 0) {
          const off = <usize>((r2 + 128) << 1);
          const c = <i32>load<i16>(trig + off), s = <i32>load<i16>(sinBase + off);
          const t = (c * x + s * y) >> 8; y = (c * y - s * x) >> 8; x = t;
        }
        if (r0 != 0) {
          const off = <usize>((r0 + 128) << 1);
          const c = <i32>load<i16>(trig + off), s = <i32>load<i16>(sinBase + off);
          const t = (c * y + s * z) >> 8; z = (c * z - s * y) >> 8; y = t;
        }
      }
      store<i16>(output, <i16>(<i32>load<i16>(output) + x));
      store<i16>(output, <i16>(<i32>load<i16>(output, 2) + y), 2);
      store<i16>(output, <i16>(<i32>load<i16>(output, 4) + z), 4);
    }
    source += 10; target += 10; output += 10; balls--;
  }
}

// Rare weather (native-rare-weather-drawing.js) thunderstorm/darkening blend:
// each row r uses precomputed signed terms [keep, bTerm, gTerm, rTerm] at
// rowTerms + r * 16 where bTerm = floor(blue * alpha) + 128. When hasBefore is
// nonzero, pixels matching before (tightly packed width * 3 per row) are left
// untouched.
export function shadeWeatherStormRect(
  pixels: usize, before: usize, hasBefore: i32,
  width: i32, rows: i32, pitch: i32, rowTerms: usize
): void {
  const beforeRowBytes: usize = <usize>(width * 3);
  for (let r = 0; r < rows; r++) {
    const tOff: usize = rowTerms + <usize>(r * 16);
    const keep: i32 = load<i32>(tOff);
    const bTerm: i32 = load<i32>(tOff, 4);
    const gTerm: i32 = load<i32>(tOff, 8);
    const rTerm: i32 = load<i32>(tOff, 12);
    let p: usize = <usize>(<i32>pixels + r * pitch);
    let x: i32 = 0;
    if (ASC_FEATURE_SIMD && hasBefore == 0 && keep >= 0 && keep <= 256 && bTerm >= 0 && gTerm >= 0 && rTerm >= 0) {
      const maxTerm: i32 = bTerm > gTerm ? (bTerm > rTerm ? bTerm : rTerm) : (gTerm > rTerm ? gTerm : rTerm);
      if (maxTerm <= 65535 && 255 * keep + maxTerm <= 65535) {
        const vk16 = i16x8.splat(<i16>keep);
        let t3 = i16x8.splat(<i16>bTerm);
        t3 = i16x8.replace_lane(t3, 1, <i16>gTerm);
        t3 = i16x8.replace_lane(t3, 2, <i16>rTerm);
        const tBGR = i16x8.shuffle(t3, t3, 0, 1, 2, 0, 1, 2, 0, 1);
        const tRBG = i16x8.shuffle(t3, t3, 2, 0, 1, 2, 0, 1, 2, 0);
        const tGRB = i16x8.shuffle(t3, t3, 1, 2, 0, 1, 2, 0, 1, 2);
        while (x + 16 <= width) {
          const v0 = v128.load(p);
          const v1 = v128.load(p + 16);
          const v2 = v128.load(p + 32);
          const lo0 = i16x8.shr_u(i16x8.add(i16x8.mul(i16x8.extend_low_i8x16_u(v0), vk16), tBGR), 8);
          const hi0 = i16x8.shr_u(i16x8.add(i16x8.mul(i16x8.extend_high_i8x16_u(v0), vk16), tRBG), 8);
          const lo1 = i16x8.shr_u(i16x8.add(i16x8.mul(i16x8.extend_low_i8x16_u(v1), vk16), tGRB), 8);
          const hi1 = i16x8.shr_u(i16x8.add(i16x8.mul(i16x8.extend_high_i8x16_u(v1), vk16), tBGR), 8);
          const lo2 = i16x8.shr_u(i16x8.add(i16x8.mul(i16x8.extend_low_i8x16_u(v2), vk16), tRBG), 8);
          const hi2 = i16x8.shr_u(i16x8.add(i16x8.mul(i16x8.extend_high_i8x16_u(v2), vk16), tGRB), 8);
          v128.store(p, i8x16.narrow_i16x8_u(lo0, hi0));
          v128.store(p + 16, i8x16.narrow_i16x8_u(lo1, hi1));
          v128.store(p + 32, i8x16.narrow_i16x8_u(lo2, hi2));
          p += 48; x += 16;
        }
      }
    }
    if (hasBefore != 0) {
      let bPtr: usize = before + <usize>r * beforeRowBytes + <usize>(x * 3);
      for (; x < width; x++, p += 3, bPtr += 3) {
        const pb = <i32>load<u8>(p), pg = <i32>load<u8>(p, 1), pr = <i32>load<u8>(p, 2);
        if (pb == <i32>load<u8>(bPtr) && pg == <i32>load<u8>(bPtr, 1) && pr == <i32>load<u8>(bPtr, 2)) continue;
        store<u8>(p, <u8>((pb * keep + bTerm) >> 8));
        store<u8>(p, <u8>((pg * keep + gTerm) >> 8), 1);
        store<u8>(p, <u8>((pr * keep + rTerm) >> 8), 2);
      }
    } else {
      for (; x < width; x++, p += 3) {
        store<u8>(p, <u8>((<i32>load<u8>(p) * keep + bTerm) >> 8));
        store<u8>(p, <u8>((<i32>load<u8>(p, 1) * keep + gTerm) >> 8), 1);
        store<u8>(p, <u8>((<i32>load<u8>(p, 2) * keep + rTerm) >> 8), 2);
      }
    }
  }
}

// Rare weather fog blend over 32-pixel horizontal grid spans using precomputed
// integer grid opacities (round(density(grid, y, wind) * 256)) stored row-major
// with cols entries per row starting at baseGrid = left & ~31.
export function shadeWeatherFogRect(
  pixels: usize, before: usize, hasBefore: i32,
  left: i32, right: i32, rows: i32, pitch: i32,
  alphas: usize, cols: i32, blue: i32, green: i32, red: i32
): void {
  const baseGrid: i32 = left & ~31;
  const width: i32 = right - left;
  const beforeRowBytes: usize = <usize>(width * 3);
  if (ASC_FEATURE_SIMD && hasBefore == 0 && blue >= 0 && blue <= 255 && green >= 0 && green <= 255 && red >= 0 && red <= 255) {
    let c3 = i16x8.splat(<i16>blue);
    c3 = i16x8.replace_lane(c3, 1, <i16>green);
    c3 = i16x8.replace_lane(c3, 2, <i16>red);
    const cBGR = i16x8.shuffle(c3, c3, 0, 1, 2, 0, 1, 2, 0, 1);
    const cRBG = i16x8.shuffle(c3, c3, 2, 0, 1, 2, 0, 1, 2, 0);
    const cGRB = i16x8.shuffle(c3, c3, 1, 2, 0, 1, 2, 0, 1, 2);
    const v16 = i16x8.splat(16), v256 = i16x8.splat(256), vHalf = i16x8.splat(128), vStep = i16x8.splat(8);
    const vRamp = i16x8(0, 1, 2, 3, 4, 5, 6, 7);
    for (let r = 0; r < rows; r++) {
      const rowAlphas: usize = alphas + <usize>(r * cols * 4);
      let p: usize = <usize>(<i32>pixels + r * pitch);
      let x: i32 = left;
      while (x < right) {
        const grid: i32 = x & ~31;
        const end: i32 = grid + 32 < right ? grid + 32 : right;
        const colIdx: i32 = (grid - baseGrid) >> 5;
        const a: i32 = load<i32>(rowAlphas + <usize>(colIdx * 4));
        const b: i32 = load<i32>(rowAlphas + <usize>((colIdx + 1) * 4));
        const delta: i32 = b - a;
        if (x + 8 <= end && a >= 0 && a <= 256 && b >= 0 && b <= 256) {
          const va = i16x8.splat(<i16>a), vd = i16x8.splat(<i16>delta);
          let vOff = i16x8.add(i16x8.splat(<i16>(x - grid)), vRamp);
          while (x + 8 <= end) {
            const alpha8 = i16x8.add(va, i16x8.shr_s(i16x8.add(i16x8.mul(vd, vOff), v16), 5));
            const keep8 = i16x8.sub(v256, alpha8);
            const v0 = v128.load(p);
            const v1 = v128.load64_zero(p + 16);
            const a0 = i16x8.shuffle(alpha8, alpha8, 0, 0, 0, 1, 1, 1, 2, 2);
            const k0 = i16x8.shuffle(keep8, keep8, 0, 0, 0, 1, 1, 1, 2, 2);
            const a1 = i16x8.shuffle(alpha8, alpha8, 2, 3, 3, 3, 4, 4, 4, 5);
            const k1 = i16x8.shuffle(keep8, keep8, 2, 3, 3, 3, 4, 4, 4, 5);
            const a2 = i16x8.shuffle(alpha8, alpha8, 5, 5, 6, 6, 6, 7, 7, 7);
            const k2 = i16x8.shuffle(keep8, keep8, 5, 5, 6, 6, 6, 7, 7, 7);
            const out0 = i16x8.shr_u(i16x8.add(i16x8.add(i16x8.mul(i16x8.extend_low_i8x16_u(v0), k0), i16x8.mul(cBGR, a0)), vHalf), 8);
            const out1 = i16x8.shr_u(i16x8.add(i16x8.add(i16x8.mul(i16x8.extend_high_i8x16_u(v0), k1), i16x8.mul(cRBG, a1)), vHalf), 8);
            const out2 = i16x8.shr_u(i16x8.add(i16x8.add(i16x8.mul(i16x8.extend_low_i8x16_u(v1), k2), i16x8.mul(cGRB, a2)), vHalf), 8);
            v128.store(p, i8x16.narrow_i16x8_u(out0, out1));
            v128.store64_lane(p + 16, i8x16.narrow_i16x8_u(out2, out2), 0);
            vOff = i16x8.add(vOff, vStep);
            p += 24; x += 8;
          }
        }
        for (; x < end; x++, p += 3) {
          const alpha: i32 = a + ((delta * (x - grid) + 16) >> 5);
          const keep: i32 = 256 - alpha;
          store<u8>(p, <u8>((<i32>load<u8>(p) * keep + blue * alpha + 128) >> 8));
          store<u8>(p, <u8>((<i32>load<u8>(p, 1) * keep + green * alpha + 128) >> 8), 1);
          store<u8>(p, <u8>((<i32>load<u8>(p, 2) * keep + red * alpha + 128) >> 8), 2);
        }
      }
    }
    return;
  }
  for (let r = 0; r < rows; r++) {
    const rowAlphas: usize = alphas + <usize>(r * cols * 4);
    let p: usize = <usize>(<i32>pixels + r * pitch);
    let bPtr: usize = before + <usize>r * beforeRowBytes;
    let x: i32 = left;
    while (x < right) {
      const grid: i32 = x & ~31;
      const end: i32 = grid + 32 < right ? grid + 32 : right;
      const colIdx: i32 = (grid - baseGrid) >> 5;
      const a: i32 = load<i32>(rowAlphas + <usize>(colIdx * 4));
      const delta: i32 = load<i32>(rowAlphas + <usize>((colIdx + 1) * 4)) - a;
      if (hasBefore != 0) {
        for (; x < end; x++, p += 3, bPtr += 3) {
          const pb = <i32>load<u8>(p), pg = <i32>load<u8>(p, 1), pr = <i32>load<u8>(p, 2);
          if (pb == <i32>load<u8>(bPtr) && pg == <i32>load<u8>(bPtr, 1) && pr == <i32>load<u8>(bPtr, 2)) continue;
          const alpha: i32 = a + ((delta * (x - grid) + 16) >> 5);
          const keep: i32 = 256 - alpha;
          store<u8>(p, <u8>((pb * keep + blue * alpha + 128) >> 8));
          store<u8>(p, <u8>((pg * keep + green * alpha + 128) >> 8), 1);
          store<u8>(p, <u8>((pr * keep + red * alpha + 128) >> 8), 2);
        }
      } else {
        for (; x < end; x++, p += 3) {
          const alpha: i32 = a + ((delta * (x - grid) + 16) >> 5);
          const keep: i32 = 256 - alpha;
          store<u8>(p, <u8>((<i32>load<u8>(p) * keep + blue * alpha + 128) >> 8));
          store<u8>(p, <u8>((<i32>load<u8>(p, 1) * keep + green * alpha + 128) >> 8), 1);
          store<u8>(p, <u8>((<i32>load<u8>(p, 2) * keep + red * alpha + 128) >> 8), 2);
        }
      }
    }
  }
}
