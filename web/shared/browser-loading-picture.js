// Custom loading screen pictures managed through File > File Manager across Petz Reframed,
// Oddballz Reframed, and Babyz Reframed. Stored as uncompressed 24-bit Windows BMP files in
// each game's Local Files store ("splash" folder, losslessly packed as JPEG XL by the store)
// and mirrored into CacheStorage when selected so page loads display the chosen logo without
// waiting on IndexedDB or the JXL decoder worker.
import {LocalFileError} from './browser-local-files-core.js';

export const LOADING_SCREEN_FOLDER = 'splash';
export const LOADING_SCREEN_DEFAULT_ID = 'Default';
export const LOADING_SCREEN_DEFAULT_NAME = 'Default.bmp';
export const LOADING_SCREEN_MAX_SIDE = 4096;
export const LOADING_SCREEN_MAX_BYTES = 16 * 1024 * 1024;
export const LOADING_PICTURE_CACHE = 'reframed-loading-pictures-v1';

export const PETZ_LOADING_PICTURE_KEY = 'petz-port.loading-picture';
export const ODDBALLZ_LOADING_PICTURE_NAME = 'loading-picture';
export const BABYZ_LOADING_PICTURE_KEY = 'babyz:loading-picture';

const MiB = 1024 * 1024;
const reject = (code, detail) => { throw new LocalFileError(code, detail); };

export function customLoadingCacheUrl(game) {
  return `/__reframed-loading-screen/${encodeURIComponent(String(game))}.bmp`;
}

export function normalizeSelectedLoadingScreen(raw) {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim().replace(/^custom:/i, '');
  if (!trimmed) return null;
  const lower = trimmed.toLowerCase();
  if (lower === 'default' || lower === 'default.bmp' || lower === 'default.jxl') return null;
  if (/[/\\\x00-\x1f]/.test(trimmed) || trimmed.length > 240) return null;
  return trimmed;
}

export function readSelectedLoadingScreen(storage, key) {
  try {
    return normalizeSelectedLoadingScreen(storage?.getItem?.(key));
  } catch {
    return null;
  }
}

export function writeSelectedLoadingScreen(storage, key, value) {
  const normalized = normalizeSelectedLoadingScreen(value);
  try {
    if (normalized) storage?.setItem?.(key, normalized);
    else storage?.removeItem?.(key);
  } catch {
    // Preference still applies for the active session when site storage denies writes.
  }
  return normalized;
}

export function rgbaToLoadingBmpBytes(image) {
  const w = image?.width | 0, h = image?.height | 0, src = image?.rgba;
  if (w < 1 || h < 1 || w > LOADING_SCREEN_MAX_SIDE || h > LOADING_SCREEN_MAX_SIDE ||
      !(src instanceof Uint8Array || src instanceof Uint8ClampedArray) || src.length < w * h * 4) {
    reject('splash-size', `${Math.max(0, w)} x ${Math.max(0, h)}`);
  }
  const stride = (w * 3 + 3) & ~3;
  const size = 54 + stride * h;
  if (size > LOADING_SCREEN_MAX_BYTES) reject('too-large', String(LOADING_SCREEN_MAX_BYTES / MiB));
  const bmp = new Uint8Array(size);
  const dv = new DataView(bmp.buffer);
  dv.setUint16(0, 0x4d42, true);
  dv.setUint32(2, size, true);
  dv.setUint32(10, 54, true);
  dv.setUint32(14, 40, true);
  dv.setInt32(18, w, true);
  dv.setInt32(22, h, true);
  dv.setUint16(26, 1, true);
  dv.setUint16(28, 24, true);
  dv.setUint32(34, stride * h, true);
  for (let y = 0; y < h; y++) {
    let so = (h - 1 - y) * w * 4, doff = 54 + y * stride;
    for (let x = 0; x < w; x++) {
      const a = src[so + 3];
      if (a === 255) {
        bmp[doff++] = src[so + 2];
        bmp[doff++] = src[so + 1];
        bmp[doff++] = src[so];
      } else if (a === 0) {
        // Composite transparent pixels over the loading frame's #285b60 backdrop.
        bmp[doff++] = 0x60;
        bmp[doff++] = 0x5b;
        bmp[doff++] = 0x28;
      } else {
        const inv = 255 - a;
        bmp[doff++] = Math.round((src[so + 2] * a + 0x60 * inv) / 255);
        bmp[doff++] = Math.round((src[so + 1] * a + 0x5b * inv) / 255);
        bmp[doff++] = Math.round((src[so] * a + 0x28 * inv) / 255);
      }
      so += 4;
    }
  }
  return bmp;
}

export function checkLoadingScreenBmpHead(head, size) {
  if (!(head instanceof Uint8Array) || !Number.isSafeInteger(size) || size < 58) reject('splash-format', 'size');
  if (size > LOADING_SCREEN_MAX_BYTES) reject('too-large', String(LOADING_SCREEN_MAX_BYTES / MiB));
  if (head.length < 54 || head[0] !== 0x42 || head[1] !== 0x4d) reject('splash-format', 'header');
  const dv = new DataView(head.buffer, head.byteOffset, head.byteLength);
  if (dv.getUint32(14, true) !== 40 || dv.getUint32(10, true) !== 54 ||
      dv.getUint16(26, true) !== 1 || dv.getUint32(30, true) !== 0) {
    reject('splash-format', 'format');
  }
  const width = dv.getInt32(18, true), rawHeight = dv.getInt32(22, true), height = Math.abs(rawHeight);
  const bits = dv.getUint16(28, true);
  if (bits !== 24 || width < 1 || height < 1 || width > LOADING_SCREEN_MAX_SIDE || height > LOADING_SCREEN_MAX_SIDE) {
    reject('splash-size', `${Math.abs(width)} x ${height}, ${bits}-bit`);
  }
  const stride = (width * 3 + 3) & ~3;
  if (size < 54 + stride * height) reject('splash-format', 'size');
  return {width, height};
}

export function checkLoadingScreenBmp(bytes) {
  if (!(bytes instanceof Uint8Array)) reject('splash-format', 'bytes');
  return checkLoadingScreenBmpHead(bytes, bytes.length);
}

// Accepts uncompressed 1-bit, 4-bit, 8-bit, 24-bit, or 32-bit Windows BMPs and normalizes non-24-bit
// variants into a standard bottom-up 24-bit BMP.
export function normalizeLoadingScreenBmp(bytes) {
  if (!(bytes instanceof Uint8Array) || bytes.length < 54 || bytes[0] !== 0x42 || bytes[1] !== 0x4d) {
    reject('splash-format', 'header');
  }
  if (bytes.length > LOADING_SCREEN_MAX_BYTES) reject('too-large', String(LOADING_SCREEN_MAX_BYTES / MiB));
  const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const dibSize = dv.getUint32(14, true);
  if (![40, 108, 124].includes(dibSize) || bytes.length < 14 + dibSize || dv.getUint16(26, true) !== 1) {
    reject('splash-format', 'header');
  }
  const width = dv.getInt32(18, true), rawHeight = dv.getInt32(22, true), height = Math.abs(rawHeight);
  const bits = dv.getUint16(28, true), compression = dv.getUint32(30, true), offset = dv.getUint32(10, true);
  if (width < 1 || height < 1 || width > LOADING_SCREEN_MAX_SIDE || height > LOADING_SCREEN_MAX_SIDE) {
    reject('splash-size', `${Math.abs(width)} x ${height}`);
  }
  if (bits === 24 && dibSize === 40 && compression === 0 && offset === 54 && rawHeight > 0) {
    const info = checkLoadingScreenBmp(bytes);
    return {bytes, width: info.width, height: info.height, converted: false};
  }
  if (![1, 4, 8, 24, 32].includes(bits) || (compression !== 0 && !(bits === 32 && compression === 3))) {
    reject('splash-format', 'compression');
  }
  const srcStride = Math.ceil((width * bits) / 32) * 4;
  if (offset < 14 + dibSize || bytes.length < offset + srcStride * height) reject('splash-format', 'size');
  const rgba = new Uint8Array(width * height * 4);
  const topDown = rawHeight < 0;
  let paletteOffset = 14 + dibSize, paletteCount = 0;
  if (bits <= 8) {
    const used = dv.getUint32(46, true);
    paletteCount = used > 0 ? used : 1 << bits;
    if (offset < paletteOffset + paletteCount * 4) reject('splash-format', 'palette');
  }
  let rShift = 16, gShift = 8, bShift = 0, aMask = 0xff000000 >>> 0, aShift = 24;
  if (bits === 32 && compression === 3 && bytes.length >= 14 + 40 + 12) {
    const maskOffset = dibSize >= 56 ? 54 : 14 + dibSize;
    if (bytes.length >= maskOffset + 12) {
      const rMask = dv.getUint32(maskOffset, true), gMask = dv.getUint32(maskOffset + 4, true), bMask = dv.getUint32(maskOffset + 8, true);
      const shiftOf = m => m ? Math.ctz32 ? 31 - Math.clz32(m & -m) : Math.round(Math.log2(m & -m)) : 0;
      if (rMask && gMask && bMask) {
        rShift = shiftOf(rMask);
        gShift = shiftOf(gMask);
        bShift = shiftOf(bMask);
        aMask = dibSize >= 56 && bytes.length >= maskOffset + 16 ? dv.getUint32(maskOffset + 12, true) : 0;
        aShift = aMask ? shiftOf(aMask) : 0;
      }
    }
  }
  for (let y = 0; y < height; y++) {
    const sy = topDown ? y : height - 1 - y;
    const rowStart = offset + sy * srcStride;
    let dst = y * width * 4;
    for (let x = 0; x < width; x++) {
      if (bits === 24) {
        const p = rowStart + x * 3;
        rgba[dst] = bytes[p + 2];
        rgba[dst + 1] = bytes[p + 1];
        rgba[dst + 2] = bytes[p];
        rgba[dst + 3] = 255;
      } else if (bits === 32) {
        const word = dv.getUint32(rowStart + x * 4, true);
        rgba[dst] = (word >>> rShift) & 0xff;
        rgba[dst + 1] = (word >>> gShift) & 0xff;
        rgba[dst + 2] = (word >>> bShift) & 0xff;
        rgba[dst + 3] = aMask ? ((word & aMask) >>> aShift) & 0xff : 255;
      } else {
        let index = 0;
        if (bits === 8) index = bytes[rowStart + x];
        else if (bits === 4) index = (bytes[rowStart + (x >> 1)] >> ((x & 1) ? 0 : 4)) & 0x0f;
        else index = (bytes[rowStart + (x >> 3)] >> (7 - (x & 7))) & 1;
        if (index >= paletteCount) reject('splash-format', 'palette');
        const c = paletteOffset + index * 4;
        rgba[dst] = bytes[c + 2];
        rgba[dst + 1] = bytes[c + 1];
        rgba[dst + 2] = bytes[c];
        rgba[dst + 3] = 255;
      }
      dst += 4;
    }
  }
  const out = rgbaToLoadingBmpBytes({width, height, rgba});
  return {bytes: out, width, height, converted: true};
}

export const isPngBytes = bytes =>
  bytes instanceof Uint8Array && bytes.length >= 8 &&
  bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47 &&
  bytes[4] === 0x0d && bytes[5] === 0x0a && bytes[6] === 0x1a && bytes[7] === 0x0a;

export const isJxlCandidate = (fileName, bytes) =>
  bytes instanceof Uint8Array && bytes.length >= 2 && (
    /\.jxl$/i.test(String(fileName ?? '')) ||
    (bytes[0] === 0xff && bytes[1] === 0x0a) ||
    (bytes.length >= 12 && bytes[0] === 0x00 && bytes[1] === 0x00 && bytes[2] === 0x00 && bytes[3] === 0x0c &&
     bytes[4] === 0x4a && bytes[5] === 0x58 && bytes[6] === 0x4c && bytes[7] === 0x20)
  );

export async function prepareLoadingScreenUpload(fileName, bytes, {pngToBmp = null, decodeJxl = null} = {}) {
  if (!(bytes instanceof Uint8Array) || !bytes.length) reject('empty');
  if (bytes.length > LOADING_SCREEN_MAX_BYTES) reject('too-large', String(LOADING_SCREEN_MAX_BYTES / MiB));
  const leaf = String(fileName ?? '').trim().replace(/^.*[\\/]/, '');
  const stem = leaf.replace(/\.[^.]+$/, '') || 'Loading';
  const targetName = stem + '.bmp';
  if (targetName.toLowerCase() === LOADING_SCREEN_DEFAULT_NAME.toLowerCase()) reject('original-name');
  if (bytes[0] === 0x42 && bytes[1] === 0x4d) {
    const normalized = normalizeLoadingScreenBmp(bytes);
    return {name: targetName, bytes: normalized.bytes, width: normalized.width, height: normalized.height, converted: normalized.converted || leaf.toLowerCase() !== targetName.toLowerCase()};
  }
  if (isPngBytes(bytes)) {
    const convert = pngToBmp ?? (await import('./browser-picture-png.js')).browserPngToBmp;
    let bmp;
    try {
      bmp = convert(bytes);
    } catch (error) {
      reject('png-unreadable', error?.reason ?? '');
    }
    const info = checkLoadingScreenBmp(bmp);
    return {name: targetName, bytes: bmp, width: info.width, height: info.height, converted: true};
  }
  if (isJxlCandidate(leaf, bytes)) {
    const decode = decodeJxl ?? (async raw => (await import('./browser-picture-keep.js')).browserPictureKeeper().chosen(raw));
    let image;
    try {
      image = await decode(bytes);
    } catch {
      reject('splash-format', 'jxl');
    }
    if (!image?.rgba) reject('splash-format', 'jxl');
    const bmp = rgbaToLoadingBmpBytes(image);
    return {name: targetName, bytes: bmp, width: image.width, height: image.height, converted: true};
  }
  reject('splash-format', 'kind');
}

export async function readBundledLoadingScreenBmp(url, {view = globalThis, fetchImpl = null, decodeJxl = null} = {}) {
  const fetchFn = fetchImpl ?? (typeof view?.fetch === 'function' ? view.fetch.bind(view) : globalThis.fetch?.bind(globalThis));
  if (typeof fetchFn !== 'function') throw new LocalFileError('missing');
  const response = await fetchFn(url);
  if (!response?.ok) throw new LocalFileError('missing');
  const bytes = new Uint8Array(await response.arrayBuffer());
  const decode = decodeJxl ?? (async raw => (await import('./browser-picture-keep.js')).browserPictureKeeper().chosen(raw));
  const image = await decode(bytes);
  if (!image?.rgba) throw new LocalFileError('splash-format');
  return rgbaToLoadingBmpBytes(image);
}

async function openPictureCache(view = globalThis, {create = true} = {}) {
  try {
    const storage = view?.caches ?? globalThis.caches;
    if (typeof storage?.open !== 'function') return null;
    if (!create) {
      if (typeof storage.has === 'function' && !(await storage.has(LOADING_PICTURE_CACHE))) return null;
      if (typeof storage.has !== 'function' && typeof storage.keys === 'function' &&
          !(await storage.keys()).includes(LOADING_PICTURE_CACHE)) {
        return null;
      }
    }
    return await storage.open(LOADING_PICTURE_CACHE);
  } catch {
    return null;
  }
}

export async function cacheCustomLoadingScreen(view, game, name, bmpBytes) {
  const normalized = normalizeSelectedLoadingScreen(name);
  const valid = Boolean(normalized && bmpBytes instanceof Uint8Array);
  const cache = await openPictureCache(view, {create: valid});
  if (!cache) return false;
  const url = customLoadingCacheUrl(game);
  if (!valid) {
    try { await cache.delete(url); } catch {}
    return false;
  }
  const BlobCtor = view?.Blob ?? globalThis.Blob;
  const ResponseCtor = view?.Response ?? globalThis.Response;
  if (typeof BlobCtor !== 'function' || typeof ResponseCtor !== 'function') return false;
  try {
    await cache.put(url, new ResponseCtor(new BlobCtor([bmpBytes], {type: 'image/bmp'}), {
      headers: {
        'Content-Type': 'image/bmp',
        'X-Reframed-Loading-Name': normalized.toLowerCase(),
      },
    }));
    return true;
  } catch {
    return false;
  }
}

export async function clearCustomLoadingScreenCache(view, game) {
  return cacheCustomLoadingScreen(view, game, null, null);
}

export async function readCachedCustomLoadingScreen(view, game, expectedName) {
  const normalized = normalizeSelectedLoadingScreen(expectedName);
  if (!normalized) return null;
  const cache = await openPictureCache(view, {create: false});
  if (!cache) return null;
  try {
    const cached = await cache.match(customLoadingCacheUrl(game));
    if (!cached || cached.headers?.get?.('X-Reframed-Loading-Name') !== normalized.toLowerCase()) return null;
    const blob = await cached.blob();
    return blob && blob.size > 54 ? blob : null;
  } catch {
    return null;
  }
}
