// Custom Carrying Case skins and preferences for Babyz Reframed, shared directly with Petz Reframed:
// - Button colors share Petz Reframed's "petz.case.buttonColors" setting (and mirror into
//   BABYZ_PETZ_CASE_COLORS_KEY so Babyz backups carry them too).
// - Selected Case skin shares Petz Reframed's "CASE SKINNAME" option checkpoint (and mirrors into
//   BABYZ_PETZ_CASE_SKIN_KEY).
// - Custom 800x600 24-bit .bmp (and converted .png) Case skins share Petz Reframed's Local Files
//   IndexedDB ("petz-local-files.v1", folder "skinz") as lossless JPEG XL packages, with transparent
//   fallback to any skins kept in Babyz's own Local Files database (BABYZ_LOCAL_FILES_DATABASE).

import {createCaseButtonColors} from "../shared/browser-case-colors.js";
import {BabyzFileError, PHOTO_NAME_LIMIT, photoName} from "./local-files-plan.mjs";
import {loadShared} from "./photos.mjs";
import {BABYZ_STORAGE_PREFIX, babyzDatabaseExists} from "./storage.mjs";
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

export const PETZ_CASE_COLORS_KEY = "petz.case.buttonColors";
export const PETZ_LOCAL_FILES_DATABASE = "petz-local-files.v1";
export const PETZ_LOCAL_FILES_ACTIVE_KEY = "petz-local-files.active";
const PETZ_OPTION_CHECKPOINT_KEY = "petz-native.application.v1:world-checkpoint.v1";
const PETZ_OPTION_REGISTRY_KEY = "petz-native.application.v1:80000002:SOFTWARE\\STUDIOMYTHOS\\PETZ 5\\4.00.00";
const PETZ_CASE_SKIN_VALUE_NAME = "CASE SKINNAME";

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

function skinFileNameFromNormalized(normalized) {
  if (normalized.startsWith("custom:")) return normalized.slice(7);
  const bundled = BUNDLED_CASE_SKINS.find(skin => skin.id.toLowerCase() === normalized.toLowerCase());
  return bundled ? bundled.name : "Default.bmp";
}

function readPetzRegistrySkinName(storage) {
  if (!storage) return null;
  try {
    let regRaw = null;
    const checkpointRaw = storage.getItem(PETZ_OPTION_CHECKPOINT_KEY);
    if (checkpointRaw !== null) {
      const checkpoint = JSON.parse(checkpointRaw);
      const found = Array.isArray(checkpoint?.entries)
        ? checkpoint.entries.find(row => Array.isArray(row) && row[0] === PETZ_OPTION_REGISTRY_KEY)
        : null;
      if (found) regRaw = found[1];
    }
    if (regRaw === null) regRaw = storage.getItem(PETZ_OPTION_REGISTRY_KEY);
    if (!regRaw) return null;
    const data = JSON.parse(regRaw);
    const row = Array.isArray(data?.values)
      ? data.values.find(v => String(v?.name ?? "").toUpperCase() === PETZ_CASE_SKIN_VALUE_NAME)
      : null;
    if (!Array.isArray(row?.bytes) || !row.bytes.length) return null;
    const end = row.bytes.indexOf(0);
    const slice = end >= 0 ? row.bytes.slice(0, end) : row.bytes;
    const path = String.fromCharCode(...slice).trim();
    if (!path) return null;
    const leaf = path.split(/[\\/]/).pop() ?? "";
    return leaf ? normalizeSelectedCaseSkin(leaf) : null;
  } catch {
    return null;
  }
}

function writePetzRegistrySkinName(storage, normalized) {
  if (!storage) return;
  try {
    const fileName = skinFileNameFromNormalized(normalized);
    const winPath = normalized === "Default" ? "\\Skinz\\default.bmp" : `C:\\Petz\\Skinz\\${fileName}`;
    const bytes = new Array(260).fill(0);
    for (let i = 0; i < Math.min(259, winPath.length); i++) bytes[i] = winPath.charCodeAt(i) & 0xff;
    const nextRow = {name: PETZ_CASE_SKIN_VALUE_NAME, type: 3, bytes};

    const checkpointRaw = storage.getItem(PETZ_OPTION_CHECKPOINT_KEY);
    if (checkpointRaw !== null) {
      const checkpoint = JSON.parse(checkpointRaw);
      if (checkpoint?.version === 1 && Array.isArray(checkpoint.entries)) {
        const entries = checkpoint.entries.map(pair => [...pair]);
        const idx = entries.findIndex(pair => pair[0] === PETZ_OPTION_REGISTRY_KEY);
        const currentRaw = idx >= 0 ? entries[idx][1] : storage.getItem(PETZ_OPTION_REGISTRY_KEY);
        const parsed = currentRaw ? JSON.parse(currentRaw) : {version: 1, values: []};
        const values = Array.isArray(parsed?.values) ? parsed.values.slice() : [];
        const rowIdx = values.findIndex(v => String(v?.name ?? "").toUpperCase() === PETZ_CASE_SKIN_VALUE_NAME);
        if (rowIdx >= 0) values[rowIdx] = nextRow;
        else values.push(nextRow);
        const updatedRaw = JSON.stringify({version: 1, values});
        if (idx >= 0) entries[idx][1] = updatedRaw;
        else entries.push([PETZ_OPTION_REGISTRY_KEY, updatedRaw]);
        storage.setItem(PETZ_OPTION_CHECKPOINT_KEY, JSON.stringify({version: 1, entries}));
        return;
      }
    }
    const existingRaw = storage.getItem(PETZ_OPTION_REGISTRY_KEY);
    const parsed = existingRaw ? JSON.parse(existingRaw) : {version: 1, values: []};
    const values = Array.isArray(parsed?.values) ? parsed.values.slice() : [];
    const rowIdx = values.findIndex(v => String(v?.name ?? "").toUpperCase() === PETZ_CASE_SKIN_VALUE_NAME);
    if (rowIdx >= 0) values[rowIdx] = nextRow;
    else values.push(nextRow);
    storage.setItem(PETZ_OPTION_REGISTRY_KEY, JSON.stringify({version: 1, values}));
  } catch {
    // Keep session and Babyz storage keys intact if Petz option storage cannot be updated.
  }
}

export function readSelectedCaseSkin(storage) {
  const shared = readPetzRegistrySkinName(storage);
  if (shared) return shared;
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
  writePetzRegistrySkinName(storage, normalized);
  return normalized;
}

export function createBabyzCaseButtonColors(storage, apply = () => {}) {
  try {
    if (storage && storage.getItem(PETZ_CASE_COLORS_KEY) === null) {
      const legacyBabyz = storage.getItem(BABYZ_PETZ_CASE_COLORS_KEY);
      if (legacyBabyz) storage.setItem(PETZ_CASE_COLORS_KEY, legacyBabyz);
    }
  } catch {
    // Ignore read-only storage during migration check.
  }
  const shared = createCaseButtonColors(storage, async colors => {
    try {
      storage?.setItem(BABYZ_PETZ_CASE_COLORS_KEY, JSON.stringify(colors));
    } catch {
      // Best-effort mirror for Babyz backups.
    }
    await apply(colors);
  });
  return shared;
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

let sharedSkinKeeper = null;

async function openPetzSharedSkinStore({indexedDB, storage = null, keeper = null, load = loadShared, create = true} = {}) {
  if (!indexedDB) {
    if (!create) return null;
    throw new BabyzFileError("unavailable", "This browser does not allow IndexedDB storage for local files.");
  }
  if (!create && !await babyzDatabaseExists(indexedDB, PETZ_LOCAL_FILES_DATABASE)) return null;
  const [{openLocalFilesStoreCore}, {LocalFileError, localFileLimits}, pictureKeep] = await Promise.all([
    load("browser-local-files-store-core.js"),
    load("browser-local-files-core.js"),
    keeper ? Promise.resolve(null) : load("browser-picture-keep.js"),
  ]);
  const activeKeeper = keeper ?? (sharedSkinKeeper ??= pictureKeep.browserPictureKeeper());
  const validate = (folder, name, bytes) => {
    if (folder !== BABYZ_SKINZ_FOLDER) return true;
    try {
      photoName(name);
      checkSkinBitmap(bytes);
      return true;
    } catch (error) {
      throw new LocalFileError(error?.code ?? "skin-format", error?.message ?? "");
    }
  };
  const kinds = Object.freeze({
    kept: folder => typeof folder === "string" && folder.length > 0,
    check: validate,
    checkStored: validate,
    checkHead(folder, name, head, size) {
      if (folder !== BABYZ_SKINZ_FOLDER) return;
      try {
        photoName(name);
      } catch (error) {
        throw new LocalFileError(error?.code ?? "name", error?.message ?? "");
      }
      if (size !== NATIVE_SKIN_BMP_BYTES || head.length < 2 || head[0] !== 0x42 || head[1] !== 0x4d) {
        throw new LocalFileError("skin-size");
      }
    },
    pictured: (folder, name) => ["skinz", "splash", "palettes", "textures"].includes(folder) && !/\.json$/i.test(String(name ?? "")),
    sounded: folder => folder === "songz",
    whole: () => false,
    folderLimits: folder => folder === BABYZ_SKINZ_FOLDER
      ? {files: BABYZ_SKIN_LIMIT, totalBytes: BABYZ_SKIN_TOTAL_BYTES}
      : null,
  });
  let core;
  try {
    core = await openLocalFilesStoreCore({
      name: PETZ_LOCAL_FILES_DATABASE,
      indexedDB,
      limits: localFileLimits(),
      keeper: activeKeeper,
      kinds,
      create,
    });
  } catch (error) {
    if (!create && error?.code === "store" && error?.detail === "absent") return null;
    throw error;
  }
  const syncActiveCount = async () => {
    if (!storage) return;
    try {
      const rows = await core.list();
      if (rows.length > 0) storage.setItem(PETZ_LOCAL_FILES_ACTIVE_KEY, String(rows.length));
      else storage.removeItem?.(PETZ_LOCAL_FILES_ACTIVE_KEY);
    } catch {
      // Ignore read-only storage when syncing active count.
    }
  };
  return {
    ...core,
    async put(entry) {
      const kept = await core.put(entry);
      await syncActiveCount();
      return kept;
    },
    async remove(key, id) {
      const res = await core.remove(key, id);
      await syncActiveCount();
      return res;
    },
    async restoreFiles(entries) {
      const res = await core.restoreFiles(entries);
      await syncActiveCount();
      return res;
    },
  };
}

export function openBabyzCaseSkinStore({indexedDB, storage = null, keeper = null, load = loadShared, create = true} = {}) {
  return openPetzSharedSkinStore({indexedDB, storage, keeper, load, create});
}

export function babyzCaseSkinStore({indexedDB, storage = null, keeper = null, load = loadShared} = {}) {
  return {
    open: ({create = false} = {}) => openBabyzCaseSkinStore({indexedDB, storage, keeper, load, create}),
    async listSkins() {
      const [sharedStore, legacyStore] = await Promise.all([
        openPetzSharedSkinStore({indexedDB, storage, keeper, load, create: false}).catch(() => null),
        openBabyzTextureStore({indexedDB, keeper, load, create: false}).catch(() => null),
      ]);
      try {
        const byKey = new Map();
        if (legacyStore) {
          for (const row of await legacyStore.list()) {
            if (row.folder === BABYZ_SKINZ_FOLDER) byKey.set(row.key, row);
          }
        }
        if (sharedStore) {
          for (const row of await sharedStore.list()) {
            if (row.folder === BABYZ_SKINZ_FOLDER) byKey.set(row.key, row);
          }
        }
        return [...byKey.values()].sort((a, b) => (a.key < b.key ? -1 : a.key > b.key ? 1 : 0));
      } finally {
        sharedStore?.close();
        legacyStore?.close();
      }
    },
    async readSkin(nameOrKey) {
      const raw = String(nameOrKey ?? "").toLowerCase().replace(/^custom:/, "");
      const key = raw.startsWith(BABYZ_SKINZ_FOLDER + "\\") ? raw : BABYZ_SKINZ_FOLDER + "\\" + raw;
      const sharedStore = await openPetzSharedSkinStore({indexedDB, storage, keeper, load, create: false}).catch(() => null);
      if (sharedStore) {
        try {
          const found = await sharedStore.read(key);
          if (found) return found;
        } finally {
          sharedStore.close();
        }
      }
      const legacyStore = await openBabyzTextureStore({indexedDB, keeper, load, create: false}).catch(() => null);
      if (!legacyStore) return null;
      try {
        return await legacyStore.read(key);
      } finally {
        legacyStore.close();
      }
    },
    async removeSkin(key, id) {
      let removed = false;
      const sharedStore = await openPetzSharedSkinStore({indexedDB, storage, keeper, load, create: false}).catch(() => null);
      if (sharedStore) {
        try {
          const rows = await sharedStore.list();
          const match = rows.find(r => r.key === key);
          if (match) {
            await sharedStore.remove(key, match.id);
            removed = true;
          }
        } finally {
          sharedStore.close();
        }
      }
      const legacyStore = await openBabyzTextureStore({indexedDB, keeper, load, create: false}).catch(() => null);
      if (legacyStore) {
        try {
          const rows = await legacyStore.list();
          const match = rows.find(r => r.key === key);
          if (match) {
            await legacyStore.remove(key, id ?? match.id);
            removed = true;
          }
        } finally {
          legacyStore.close();
        }
      }
      return removed;
    },
    async putSkin({name, bytes, replace = false, time = Math.trunc(Date.now() / 1000)}) {
      photoName(name);
      checkSkinBitmap(bytes);
      const store = await openBabyzCaseSkinStore({indexedDB, storage, keeper, load, create: true});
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
