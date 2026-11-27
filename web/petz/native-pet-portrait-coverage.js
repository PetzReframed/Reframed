// Port-owned metadata. Native XBitmap serialization continues to write only its original DIB.
const coverage = new WeakMap();
const stackedDraws = new WeakMap();
export function watchStackedPortrait(surface, cancel) {
 stackedDraws.set(surface, cancel);
}
export function finishStackedPortrait(surface) {
 stackedDraws.delete(surface);
}
export function cancelStackedPortrait(surface) {
 const cancel = stackedDraws.get(surface);
 if (cancel) { stackedDraws.delete(surface); cancel(); }
}
export function nativePetPortraitCoverage(handle) {
 return coverage.get(handle) ?? null;
}
export function bindNativePetPortraitCoverage(handle, mask) {
 if (!handle || typeof handle !== 'object') return;
 if (mask instanceof Uint8Array) coverage.set(handle, mask);
 else coverage.delete(handle);
}

// The private 24-bit Ballz surface is bottom-up. Only palette-valued drawing is eligible.
// Reserve a colour absent from both drawing palettes and restore untouched bytes before DIB export.
export function beginPortraitCoverage(pixels, stride, surfaceHeight, width, height, palettes) {
 if (!(pixels instanceof Uint8Array) || !Number.isSafeInteger(width) || width <= 0 ||
     !Number.isSafeInteger(height) || height <= 0 || stride < width * 3 ||
     surfaceHeight < height || pixels.length < stride * surfaceHeight) return null;
 const used = new Set();
 for (const palette of palettes) {
  if (!(palette instanceof Uint8Array) || palette.length < 1024) return null;
  for (let i = 0; i < 1024; i += 4)
   used.add(palette[i] | palette[i + 1] << 8 | palette[i + 2] << 16);
 }
 let marker = 0xfe01fe;
 while (used.has(marker)) marker = (marker + 1) & 0xffffff;
 const b = marker & 255, g = marker >> 8 & 255, r = marker >> 16;
 const original = new Uint8Array(width * height * 3);
 for (let y = 0; y < height; y++) {
  const row = (surfaceHeight - 1 - y) * stride;
  original.set(pixels.subarray(row, row + width * 3), y * width * 3);
  for (let p = row; p < row + width * 3; p += 3) {
   pixels[p] = b; pixels[p + 1] = g; pixels[p + 2] = r;
  }
 }
 return () => {
  const mask = new Uint8Array(Math.ceil(width * height / 8));
  for (let y = 0; y < height; y++) {
   let p = (surfaceHeight - 1 - y) * stride;
   for (let x = 0; x < width; x++, p += 3) {
    const i = y * width + x;
    if (pixels[p] === b && pixels[p + 1] === g && pixels[p + 2] === r) {
     pixels[p] = original[3*i]; pixels[p+1] = original[3*i+1]; pixels[p+2] = original[3*i+2];
    } else mask[i >> 3] |= 1 << (i & 7);
   }
  }
  return mask;
 };
}

export function combinePortraitCoverage(first, second, width, height, w, h, padding) {
 const primary = nativePetPortraitCoverage(first), partner = nativePetPortraitCoverage(second);
 if (!primary || !partner) { bindNativePetPortraitCoverage(first, null); return; }
 const result = new Uint8Array(primary.length);
 for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
  let sx = x;
  if (padding > 1 && x >= 1 && x <= width - padding) sx += padding - 1;
  const i = y * width + x, s = y * width + sx;
  const px = x - (width - w), py = y - (height - h - 1), j = py * w + px;
  if (((padding <= 1 || x < width-padding+2) && (primary[s >> 3] & (1 << (s & 7)))) ||
      (px >= 0 && py >= 0 && py < h && (partner[j >> 3] & (1 << (j & 7)))))
   result[i >> 3] |= 1 << (i & 7);
 }
 bindNativePetPortraitCoverage(first, result);
}
