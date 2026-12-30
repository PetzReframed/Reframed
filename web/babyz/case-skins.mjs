// Custom Carrying Case skins and preferences for Babyz Reframed.
// Custom 800x600 24-bit .bmp (and converted .png) Case skins share Babyz's Local Files database
// (storage.mjs BABYZ_LOCAL_FILES_DATABASE) under the "skinz" folder as lossless JPEG XL packages.

import {createCaseButtonColors} from "../shared/browser-case-colors.js";
import {BabyzFileError, PHOTO_NAME_LIMIT, photoName} from "./local-files-plan.mjs";
import {loadShared} from "./photos.mjs";
import {BABYZ_STORAGE_PREFIX} from "./storage.mjs";
import {
  BABYZ_SKIN_BYTES,
  BABYZ_SKIN_LIMIT,
  BABYZ_SKIN_TOTAL_BYTES,
  BABYZ_SKINZ_FOLDER,
  checkSkinBitmap,
  NATIVE_SKIN_BMP_BYTES,
  openBabyzTextureStore,
} from "./textures.mjs";

export {
  BABYZ_SKIN_BYTES,
  BABYZ_SKIN_LIMIT,
  BABYZ_SKIN_TOTAL_BYTES,
  BABYZ_SKINZ_FOLDER,
  checkSkinBitmap,
  NATIVE_SKIN_BMP_BYTES,
};

export const BABYZ_PETZ_CASE_ENABLED_KEY = BABYZ_STORAGE_PREFIX + "petz-case-enabled";
export const BABYZ_PETZ_CASE_SKIN_KEY = BABYZ_STORAGE_PREFIX + "petz-case-skin";
export const BABYZ_PETZ_CASE_COLORS_KEY = BABYZ_STORAGE_PREFIX + "petz-case-button-colors";
export const BABYZ_PETZ_DOOR_LOCKED_KEY = BABYZ_STORAGE_PREFIX + "petz-door-locked";
export const BABYZ_PETZ_CASE_LOCKS_KEY = BABYZ_STORAGE_PREFIX + "petz-case-locks";
export const BABYZ_PETZ_CASE_HIDE_SEARCH_KEY = BABYZ_STORAGE_PREFIX + "petz-case-hide-search";
export const BABYZ_PETZ_CASE_HIDE_MENU_KEY = BABYZ_STORAGE_PREFIX + "petz-case-hide-menu";
export const BABYZ_PETZ_CASE_STATE_KEY = BABYZ_STORAGE_PREFIX + "petz-case-state";

export const BUNDLED_CASE_SKINS = Object.freeze([
  Object.freeze({id: "Default", name: "Default.bmp", label: "Default", size: NATIVE_SKIN_BMP_BYTES}),
  Object.freeze({id: "Mythos Case", name: "Mythos Case.bmp", label: "Mythos Case", size: NATIVE_SKIN_BMP_BYTES}),
  Object.freeze({id: "Travel", name: "Travel.bmp", label: "Travel", size: NATIVE_SKIN_BMP_BYTES}),
]);

export function normalizeSelectedCaseSkin(raw) {
  if (typeof raw !== "string" || !raw.trim()) return "Default";
  const value = raw.trim();
  if (value.toLowerCase().startsWith("custom:")) {
    const leaf = value.slice(7).trim();
    return leaf ? "custom:" + leaf.toLowerCase() : "Default";
  }
  const bundled = BUNDLED_CASE_SKINS.find(
    skin => skin.id.toLowerCase() === value.toLowerCase() || skin.name.toLowerCase() === value.toLowerCase(),
  );
  if (bundled) return bundled.id;
  if (/\.bmp$/i.test(value)) return "custom:" + value.toLowerCase();
  return "Default";
}

export function makeBottomUpSkinBmpBuffer(rgba) {
  const bytes = new Uint8Array(NATIVE_SKIN_BMP_BYTES);
  const view = new DataView(bytes.buffer);
  view.setUint16(0, 0x4d42, true);
  view.setUint32(2, bytes.length, true);
  view.setUint32(10, 54, true);
  view.setUint32(14, 40, true);
  view.setInt32(18, 800, true);
  view.setInt32(22, 600, true);
  view.setUint16(26, 1, true);
  view.setUint16(28, 24, true);
  for (let y = 0; y < 600; y++) {
    const srcRow = (599 - y) * 800 * 4;
    let dst = 54 + y * 800 * 3;
    for (let x = 0; x < 800; x++, dst += 3) {
      const p = srcRow + x * 4;
      bytes[dst] = rgba[p + 2];
      bytes[dst + 1] = rgba[p + 1];
      bytes[dst + 2] = rgba[p];
    }
  }
  return bytes;
}

export async function readBundledCaseSkinBmp(doc, skinId, {
  load = loadShared,
  fetch = doc?.defaultView?.fetch ?? globalThis.fetch,
} = {}) {
  const bundleEl = doc?.getElementById?.("babyz-petz-case");
  if (!bundleEl?.textContent) {
    throw new BabyzFileError("bundled-skin", "Start the house to download a built-in Case skin.");
  }
  let src = null;
  try {
    const skins = JSON.parse(bundleEl.textContent)?.skins;
    const folded = String(skinId ?? "").toLowerCase();
    const match = Array.isArray(skins)
      ? skins.find(item => String(item?.id ?? "").toLowerCase() === folded ||
          String(item?.name ?? "").toLowerCase() === folded)
      : null;
    src = match?.src ?? null;
  } catch {
    src = null;
  }
  if (typeof src !== "string" || !src) {
    throw new BabyzFileError("bundled-skin", "That built-in Case skin is not available on this page.");
  }
  const prefix = "data:image/png;base64,";
  let pngBytes;
  if (src.startsWith(prefix)) {
    const binary = atob(src.slice(prefix.length));
    pngBytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) pngBytes[i] = binary.charCodeAt(i);
  } else {
    if (typeof fetch !== "function") {
      throw new BabyzFileError("bundled-skin", "That built-in Case skin is not available on this page.");
    }
    const base = doc?.baseURI || doc?.location?.href || doc?.defaultView?.location?.href || "http://localhost/";
    let response;
    try {
      response = await fetch(new URL(src, base).href);
    } catch {
      response = null;
    }
    if (!response?.ok) {
      throw new BabyzFileError("bundled-skin", "That built-in Case skin could not be loaded.");
    }
    pngBytes = new Uint8Array(await response.arrayBuffer());
  }
  const {browserPngToBmp} = await load("browser-picture-png.js");
  const bmpBytes = browserPngToBmp(pngBytes);
  checkSkinBitmap(bmpBytes);
  return bmpBytes;
}

export function readSelectedCaseSkin(storage) {
  try {
    return normalizeSelectedCaseSkin(storage?.getItem(BABYZ_PETZ_CASE_SKIN_KEY));
  } catch {
    return "Default";
  }
}

export function writeSelectedCaseSkin(storage, value) {
  const normalized = normalizeSelectedCaseSkin(value);
  try {
    storage?.setItem(BABYZ_PETZ_CASE_SKIN_KEY, normalized);
  } catch {
    // Session preference still applies in memory.
  }
  return normalized;
}

export function createBabyzCaseButtonColors(storage, apply = () => {}) {
  return createCaseButtonColors(storage, apply, {
    key: BABYZ_PETZ_CASE_COLORS_KEY,
    legacyTextKey: null,
    legacyBackgroundKey: null,
  });
}

export async function prepareSkinUpload(fileName, bytes, {load = loadShared} = {}) {
  if (!(bytes instanceof Uint8Array)) {
    throw new BabyzFileError("skin-format", "Use an 800 × 600 24-bit Windows bitmap (.bmp) or PNG.");
  }
  const leaf = String(fileName ?? "").trim().split(/[\\/]/).pop() ?? "";
  if (/\.png$/i.test(leaf)) {
    const targetName = leaf.replace(/\.png$/i, ".bmp");
    if (!targetName || targetName.length > PHOTO_NAME_LIMIT) {
      throw new BabyzFileError("name", `Keep the filename within ${PHOTO_NAME_LIMIT} characters.`);
    }
    photoName(targetName);
    let bmpBytes;
    try {
      const {browserPngToBmp} = await load("browser-picture-png.js");
      bmpBytes = browserPngToBmp(bytes);
    } catch {
      throw new BabyzFileError("png-unreadable", "That PNG could not be read as an 800 × 600 Case skin.");
    }
    checkSkinBitmap(bmpBytes);
    return {name: targetName, bytes: bmpBytes, converted: true};
  }
  if (!/\.bmp$/i.test(leaf)) {
    throw new BabyzFileError("kind", "Skinz takes 800 × 600 24-bit Windows bitmaps (.bmp) or PNG images (.png).");
  }
  photoName(leaf);
  checkSkinBitmap(bytes);
  return {name: leaf, bytes, converted: false};
}

export function openBabyzCaseSkinStore({indexedDB, keeper = null, load = loadShared, create = true} = {}) {
  return openBabyzTextureStore({indexedDB, keeper, load, create});
}

export function babyzCaseSkinStore({indexedDB, keeper = null, load = loadShared} = {}) {
  return {
    open: ({create = false} = {}) => openBabyzCaseSkinStore({indexedDB, keeper, load, create}),
    async listSkins() {
      const store = await openBabyzCaseSkinStore({indexedDB, keeper, load, create: false});
      if (!store) return [];
      try {
        return (await store.list()).filter(row => row.folder === BABYZ_SKINZ_FOLDER);
      } finally {
        store.close();
      }
    },
    async readSkin(nameOrKey) {
      const store = await openBabyzCaseSkinStore({indexedDB, keeper, load, create: false});
      if (!store) return null;
      try {
        const raw = String(nameOrKey ?? "").toLowerCase().replace(/^custom:/, "");
        const key = raw.startsWith(BABYZ_SKINZ_FOLDER + "\\") ? raw : BABYZ_SKINZ_FOLDER + "\\" + raw;
        return await store.read(key);
      } finally {
        store.close();
      }
    },
    async putSkin({name, bytes, replace = false, time = Math.trunc(Date.now() / 1000)}) {
      photoName(name);
      checkSkinBitmap(bytes);
      const store = await openBabyzCaseSkinStore({indexedDB, keeper, load, create: true});
      try {
        return await store.put({
          folder: BABYZ_SKINZ_FOLDER,
          name,
          bytes,
          stat: {mtime: time, ctime: time},
          replace,
        });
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
          throw new Error("Skin backup has missing or malformed entries.");
        }
        checkSkinBitmap(bytes);
        const key = localFileKey(BABYZ_SKINZ_FOLDER, name);
        if (seen.has(key)) throw new Error("Skin backup lists duplicate filenames.");
        seen.add(key);
        let stat;
        try {
          stat = localFileTimes({ctime: entry.ctime, mtime: entry.mtime});
        } catch {
          throw new Error("Skin backup has invalid file times.");
        }
        totalBytes += bytes.length;
        if (totalBytes > BABYZ_SKIN_TOTAL_BYTES) {
          throw new Error("Skin backup exceeds the 64 MiB Case skin limit.");
        }
        return {
          key,
          folder: BABYZ_SKINZ_FOLDER,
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
