// Custom .bmp textures for hexed Babyz saves (port addition), kept in Babyz's own Local Files database
// (storage.mjs BABYZ_LOCAL_FILES_DATABASE) through the shared store (../shared/browser-local-files-store-core.js)
// as lossless JPEG XL packages (../shared/browser-picture-keep.js). File Manager, Import Baby, Back Up and Restore,
// and Image Maker read and write the original bitmap bytes through this store.
import {BabyzFileError, PHOTO_NAME_LIMIT, photoName} from "./local-files-plan.mjs";
import {loadShared} from "./photos.mjs";
import {decodeBabyzTextureBitmap} from "./raw-poses.mjs";
import {readBabySaveParts} from "./save-copy.mjs";
import {BABYZ_LOCAL_FILES_DATABASE, babyzLocalFilesExists} from "./storage.mjs";

export const BABYZ_TEXTURES_FOLDER = "textures";
export const BABYZ_TEXTURE_BYTES = 4 * 1024 * 1024;
export const BABYZ_TEXTURE_LIMIT = 512;
export const BABYZ_TEXTURE_TOTAL_BYTES = 64 * 1024 * 1024;
export const BABYZ_SKINZ_FOLDER = "skinz";
export const BABYZ_SKIN_BYTES = 16 * 1024 * 1024;
export const BABYZ_SKIN_LIMIT = 128;
export const BABYZ_SKIN_TOTAL_BYTES = 64 * 1024 * 1024;
export const NATIVE_SKIN_BMP_BYTES = 54 + 800 * 600 * 3;

const SAVE_BODY_MARKER = Uint8Array.of(0x70, 0x66, 0x6d, 0x61, 0x67, 0x69, 0x63, 0x31, 0x00);
const SAVE_CACHE_END = Uint8Array.of(0x00, 0xaa, 0xcc, 0xbb, 0x03);
const SAVE_CACHE_MARKER_OFFSET = 6907;
const SAVE_FIRST_CACHE_OFFSET = 6916;
const SAVE_AGE_OFFSET = 0xe08;

let checkPalette = null;
function validationPalette() {
  if (!checkPalette) {
    checkPalette = Array.from({length: 256}, (_, index) => {
      if (index === 253) return "#ff00ff";
      const hex = index.toString(16).padStart(2, "0");
      return `#${hex}${hex}${hex}`;
    });
  }
  return checkPalette;
}

export function textureStem(fileName) {
  const leaf = String(fileName ?? "").trim().split(/[\\/]/).pop() ?? "";
  return leaf.replace(/\.bmp$/i, "").trim().toUpperCase();
}

export function checkTextureBitmap(bytes) {
  if (!(bytes instanceof Uint8Array) || bytes.length < 54 || bytes[0] !== 0x42 || bytes[1] !== 0x4d) {
    throw new BabyzFileError("bitmap", "It is not a Windows bitmap (.bmp).");
  }
  if (bytes.length > BABYZ_TEXTURE_BYTES) {
    throw new BabyzFileError("bitmap", "Each texture bitmap can be up to 4 MB.");
  }
  let decoded;
  try {
    decoded = decodeBabyzTextureBitmap(bytes, validationPalette());
  } catch {
    throw new BabyzFileError(
      "bitmap",
      "Use an uncompressed Windows bitmap (.bmp) up to 1024 × 1024 pixels.",
    );
  }
  return {width: decoded.width, height: decoded.height};
}

function matchesBytes(bytes, at, marker) {
  if (at < 0 || at + marker.length > bytes.length) return false;
  for (let i = 0; i < marker.length; i++) {
    if (bytes[at + i] !== marker[i]) return false;
  }
  return true;
}

function findSequence(bytes, marker, from) {
  const limit = bytes.length - marker.length;
  outer: for (let at = Math.max(0, from); at <= limit; at++) {
    for (let i = 0; i < marker.length; i++) {
      if (bytes[at + i] !== marker[i]) continue outer;
    }
    return at;
  }
  return -1;
}

function collectCacheTextureStems(cacheBytes, out) {
  const text = new TextDecoder("windows-1252").decode(cacheBytes);
  let inTextures = false;
  for (const raw of text.split(/[\r\n]+/)) {
    const line = raw.split(/;|\/\//, 1)[0].trim();
    if (!line) continue;
    if (line.startsWith("[")) {
      inTextures = line.toLowerCase() === "[texture list]";
      continue;
    }
    if (!inTextures) continue;
    const [file] = line.split(/[,\s]+/, 2);
    const stem = textureStem(file);
    if (stem && /^[\w-]{1,64}$/.test(stem)) out.add(stem);
  }
}

// Extract the uppercase .bmp stems listed in a .baby file's active [Texture List] section(s),
// so companion texture bitmaps uploaded alongside a baby can be routed directly into Textures.
export function babySaveTextureStems(bytes) {
  const stems = new Set();
  if (!(bytes instanceof Uint8Array)) return stems;
  let bodyEnd;
  try {
    ({bodyEnd} = readBabySaveParts(bytes));
  } catch {
    return stems;
  }
  if (bodyEnd <= SAVE_FIRST_CACHE_OFFSET || !matchesBytes(bytes, SAVE_CACHE_MARKER_OFFSET, SAVE_BODY_MARKER)) {
    return stems;
  }
  const firstEnd = findSequence(bytes, SAVE_CACHE_END, SAVE_FIRST_CACHE_OFFSET);
  if (firstEnd <= SAVE_FIRST_CACHE_OFFSET || firstEnd >= bodyEnd) return stems;
  collectCacheTextureStems(bytes.subarray(SAVE_FIRST_CACHE_OFFSET, firstEnd), stems);
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const age = bodyEnd >= SAVE_AGE_OFFSET + 4 ? view.getInt32(SAVE_AGE_OFFSET, true) : 0;
  if (age < 100) {
    const secondStart = firstEnd + SAVE_CACHE_END.length;
    const secondEnd = findSequence(bytes, SAVE_CACHE_END, secondStart);
    if (secondEnd > secondStart && secondEnd <= bodyEnd) {
      collectCacheTextureStems(bytes.subarray(secondStart, secondEnd), stems);
    }
  }
  return stems;
}

export function checkSkinBitmap(bytes) {
  if (!(bytes instanceof Uint8Array) || bytes.length < 54 || bytes[0] !== 0x42 || bytes[1] !== 0x4d) {
    throw new BabyzFileError("skin-format", "Use an uncompressed 800 × 600 24-bit Windows bitmap (.bmp) or PNG.");
  }
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (view.getUint32(14, true) !== 40) {
    throw new BabyzFileError("skin-format", "Use an uncompressed 800 × 600 24-bit Windows bitmap (.bmp) or PNG.");
  }
  const width = view.getInt32(18, true);
  const height = view.getInt32(22, true);
  const bits = view.getUint16(28, true);
  if (width !== 800 || Math.abs(height) !== 600 || bits !== 24) {
    throw new BabyzFileError(
      "skin-size",
      `Case skins must be 800 × 600 24-bit bitmaps (received ${Math.abs(width)} × ${Math.abs(height)}, ${bits}-bit).`,
    );
  }
  if (bytes.length < NATIVE_SKIN_BMP_BYTES || view.getUint32(10, true) !== 54 ||
      view.getUint16(26, true) !== 1 || view.getUint32(30, true) !== 0) {
    throw new BabyzFileError("skin-format", "Use an uncompressed 800 × 600 24-bit Windows bitmap (.bmp) or PNG.");
  }
  if (bytes.length > BABYZ_SKIN_BYTES) {
    throw new BabyzFileError("too-large", "Each Case skin can be up to 16 MB.");
  }
  return {width: 800, height: 600, bottomUp: height > 0};
}

function createTextureKinds(LocalFileError) {
  const check = (folder, name, bytes) => {
    if (folder === BABYZ_SKINZ_FOLDER) {
      try {
        photoName(name);
        const info = checkSkinBitmap(bytes);
        return {folder, name, info};
      } catch (error) {
        if (error instanceof BabyzFileError && (error.code === "skin-size" || error.code === "skin-format")) {
          throw new LocalFileError(error.code);
        }
        throw new LocalFileError("skin-format");
      }
    }
    if (folder !== BABYZ_TEXTURES_FOLDER) throw new LocalFileError("unknown");
    try {
      photoName(name);
      const info = checkTextureBitmap(bytes);
      return {folder, name, info};
    } catch {
      throw new LocalFileError("texture-format");
    }
  };
  const checkHead = (folder, name, head, size) => {
    if (folder === BABYZ_SKINZ_FOLDER) {
      try {
        photoName(name);
      } catch {
        throw new LocalFileError("skin-format");
      }
      if (!Number.isSafeInteger(size) || size < NATIVE_SKIN_BMP_BYTES || size > BABYZ_SKIN_BYTES ||
          !(head instanceof Uint8Array) || head.length < 2 || head[0] !== 0x42 || head[1] !== 0x4d) {
        throw new LocalFileError("skin-format");
      }
      return;
    }
    if (folder !== BABYZ_TEXTURES_FOLDER) throw new LocalFileError("unknown");
    try {
      photoName(name);
    } catch {
      throw new LocalFileError("texture-format");
    }
    if (!Number.isSafeInteger(size) || size < 54 || size > BABYZ_TEXTURE_BYTES ||
        !(head instanceof Uint8Array) || head.length < 2 || head[0] !== 0x42 || head[1] !== 0x4d) {
      throw new LocalFileError("texture-format");
    }
  };
  return Object.freeze({
    kept: folder => folder === BABYZ_TEXTURES_FOLDER || folder === BABYZ_SKINZ_FOLDER,
    check,
    checkStored: check,
    checkHead,
    pictured: folder => folder === BABYZ_TEXTURES_FOLDER || folder === BABYZ_SKINZ_FOLDER,
    sounded: () => false,
    whole: () => true,
    folderLimits: folder => folder === BABYZ_TEXTURES_FOLDER
      ? {files: BABYZ_TEXTURE_LIMIT, totalBytes: BABYZ_TEXTURE_TOTAL_BYTES}
      : folder === BABYZ_SKINZ_FOLDER
        ? {files: BABYZ_SKIN_LIMIT, totalBytes: BABYZ_SKIN_TOTAL_BYTES}
        : null,
  });
}

export async function openBabyzTextureStore({
  indexedDB,
  keeper = null,
  load = loadShared,
  create = true,
} = {}) {
  if (!indexedDB) {
    if (!create) return null;
    const {LocalFileError} = await load("browser-local-files-core.js");
    throw new LocalFileError("store", "unavailable");
  }
  if (!create && !await babyzLocalFilesExists(indexedDB)) return null;
  const [storeCore, filesCore, keepMod] = await Promise.all([
    load("browser-local-files-store-core.js"),
    load("browser-local-files-core.js"),
    keeper ? Promise.resolve(null) : load("browser-picture-keep.js"),
  ]);
  const activeKeeper = keeper ?? keepMod.browserPictureKeeper();
  const kinds = createTextureKinds(filesCore.LocalFileError);
  const limits = {
    fileBytes: BABYZ_SKIN_BYTES,
    files: BABYZ_TEXTURE_LIMIT + BABYZ_SKIN_LIMIT,
    totalBytes: BABYZ_TEXTURE_TOTAL_BYTES + BABYZ_SKIN_TOTAL_BYTES,
    nameLength: PHOTO_NAME_LIMIT,
  };
  try {
    return await storeCore.openLocalFilesStoreCore({
      name: BABYZ_LOCAL_FILES_DATABASE,
      indexedDB,
      limits,
      keeper: activeKeeper,
      kinds,
      create,
    });
  } catch (error) {
    if (!create && error?.code === "store" && error?.detail === "absent") return null;
    throw error;
  }
}

export function babyzTextureStore({indexedDB, keeper = null, load = loadShared} = {}) {
  return {
    open: ({create = false} = {}) => openBabyzTextureStore({indexedDB, keeper, load, create}),
    async loadMap() {
      const store = await openBabyzTextureStore({indexedDB, keeper, load, create: false});
      if (!store) return new Map();
      try {
        const {files} = await store.loadFiles({folders: [BABYZ_TEXTURES_FOLDER]});
        const out = new Map();
        for (const row of files) {
          const stem = textureStem(row.name);
          if (stem && row.bytes instanceof Uint8Array) out.set(stem, row.bytes);
        }
        return out;
      } finally {
        store.close();
      }
    },
    async putFiles(items, {replace = true, time = Math.trunc(Date.now() / 1000)} = {}) {
      if (!items?.length) return [];
      for (const {name, bytes} of items) {
        photoName(name);
        checkTextureBitmap(bytes);
      }
      const store = await openBabyzTextureStore({indexedDB, keeper, load, create: true});
      try {
        const saved = [];
        for (const {name, bytes} of items) {
          saved.push(await store.put({
            folder: BABYZ_TEXTURES_FOLDER,
            name,
            bytes,
            stat: {mtime: time, ctime: time},
            replace,
          }));
        }
        return saved;
      } finally {
        store.close();
      }
    },
    async entries(list, bytesOf) {
      const {localFileKey, localFileTimes} = await load("browser-local-files-store-core.js");
      const seen = new Set();
      let totalBytes = 0;
      return list.map(({entry, name, member}) => {
        photoName(name);
        const bytes = bytesOf.get(member);
        if (!(bytes instanceof Uint8Array) || bytes.length !== entry.size) {
          throw new Error("Texture backup has missing or malformed entries.");
        }
        checkTextureBitmap(bytes);
        const key = localFileKey(BABYZ_TEXTURES_FOLDER, name);
        if (seen.has(key)) throw new Error("Texture backup lists duplicate filenames.");
        seen.add(key);
        let stat;
        try {
          stat = localFileTimes({ctime: entry.ctime, mtime: entry.mtime});
        } catch {
          throw new Error("Texture backup has invalid file times.");
        }
        totalBytes += bytes.length;
        if (totalBytes > BABYZ_TEXTURE_TOTAL_BYTES) {
          throw new Error("Texture backup exceeds the 64 MiB texture limit.");
        }
        return {
          key,
          folder: BABYZ_TEXTURES_FOLDER,
          name,
          id: entry.id,
          size: bytes.length,
          stat,
          bytes,
        };
      });
    },
  };
}
