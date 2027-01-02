// Saved animation and pose setups library for Image Maker (/tools/image-maker/).
// Reuses Reframed's shared Local Files store core, desktop resources store,
// virtual folder index, 72-hour Recycle Bin, and classic File Manager window,
// plus bounded ZIP backup/export and import/restore of saved JSON setups.

import { zipSync, Inflate } from "../../vendor/fflate.js";
import { classicPushButton } from "../../shared/browser-classic-dialog-style.js";
import { backupArchiveFilename, crc32 } from "../../shared/browser-file-backup.js";
import { createFileManagerFolders } from "../../shared/browser-file-manager-folders.js";
import { createBrowserI18n } from "../../shared/browser-i18n.js";
import { LocalFileError } from "../../shared/browser-local-files-core.js";
import {
  localFileDigest,
  localFileKey,
  openLocalFilesStoreCore,
} from "../../shared/browser-local-files-store-core.js";
import {
  createLocalFilesWindow,
  localFilesSize,
} from "../../shared/browser-local-files-window.js";
import { isZipBytes } from "../../shared/reframed-package-zip.js";
import { createDesktopLocalFiles } from "../../shared/desktop-local-files.js";
import { createRecycleBin } from "../browser-recycle-bin.js";

export const IMAGE_MAKER_SETUPS_DATABASE = "image-maker.setups.v1";
export const IMAGE_MAKER_SETUPS_FOLDER = "setups";
export const IMAGE_MAKER_SETUPS_RECYCLE_SCOPE = "image-maker-setups";
export const IMAGE_MAKER_SETUPS_BACKUP_FORMAT = "reframed.image-maker.setups-backup.v1";
export const IMAGE_MAKER_SETUPS_BACKUP_VERSION = 1;
export const SETUP_ARCHIVE_FORMAT_KEY = "image-maker.setup-archive-format";
export const SETUP_ARCHIVE_FORMATS = Object.freeze(["zip", "json"]);
export const DEFAULT_SETUP_ARCHIVE_FORMAT = "zip";

export const IMAGE_MAKER_SETUPS_LIMITS = Object.freeze({
  files: 1000,
  fileBytes: 2 * 1024 * 1024,
  archiveBytes: 64 * 1024 * 1024,
  totalBytes: 64 * 1024 * 1024,
  nameLength: 100,
  maxDepth: 16,
  inflateStallBytes: 128 * 1024,
});

const encoder = new TextEncoder();
const decoder = new TextDecoder("utf-8", { fatal: true });
const RESERVED_DEVICE = /^(?:CON|PRN|AUX|NUL|CLOCK\$|COM[1-9¹²³]|LPT[1-9¹²³])$/i;
const SETUP_OBJECT_KEYS = Object.freeze([
  "animationPreset",
  "chain",
  "pose",
  "animation",
  "globalFrame",
  "placement",
  "body",
  "bodyPaint",
  "clothes",
  "itemPalette",
  "actorRotation",
  "eyelids",
  "gaze",
]);
const GAME_DISPLAY = Object.freeze({
  petz: "Petz",
  oddballz: "Oddballz",
  babyz: "Babyz",
});

export function readStoredSetupArchiveFormat(storage) {
  try {
    const raw = storage?.getItem?.(SETUP_ARCHIVE_FORMAT_KEY);
    if (raw === "json" || raw === "zip") return raw;
  } catch {
    // Ignore storage read errors in restricted contexts.
  }
  return DEFAULT_SETUP_ARCHIVE_FORMAT;
}

export function writeStoredSetupArchiveFormat(storage, format) {
  const clean = format === "json" ? "json" : "zip";
  try {
    storage?.setItem?.(SETUP_ARCHIVE_FORMAT_KEY, clean);
  } catch {
    // Ignore storage quota or restricted-mode errors.
  }
  return clean;
}

export function normalizeAnimationSetupFilename(rawName) {
  if (typeof rawName !== "string") throw new LocalFileError("name", "empty");
  let trimmed = rawName.trim().normalize("NFC");
  if (!trimmed) throw new LocalFileError("name", "empty");
  if (/\.json$/i.test(trimmed)) {
    trimmed = trimmed.slice(0, -5).trim();
  }
  trimmed = trimmed.replace(/\s+/g, " ");
  if (!trimmed || trimmed.startsWith(".") || trimmed.endsWith(".") || trimmed.endsWith(" ")) {
    throw new LocalFileError("name", "characters");
  }
  for (let i = 0; i < trimmed.length; i++) {
    const code = trimmed.charCodeAt(i);
    if (code < 0x20 || code === 0x7f || /[\\/:*?"<>|]/.test(trimmed[i])) {
      throw new LocalFileError("name", "characters");
    }
  }
  const stemHead = trimmed.split(".")[0]?.trim() ?? "";
  if (RESERVED_DEVICE.test(stemHead)) {
    throw new LocalFileError("name", "reserved");
  }
  const full = `${trimmed}.json`;
  if (full.length > IMAGE_MAKER_SETUPS_LIMITS.nameLength) {
    throw new LocalFileError("name", "length");
  }
  return full;
}

export function isAnimationSetupObject(parsed) {
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return false;
  if (parsed.format === IMAGE_MAKER_SETUPS_BACKUP_FORMAT) return false;
  if (typeof parsed.schema === "string" && parsed.schema.startsWith("reframed.image-maker.pose")) {
    return true;
  }
  return SETUP_OBJECT_KEYS.some(key => Object.hasOwn(parsed, key));
}

export function summarizeAnimationSetup(parsed) {
  if (!isAnimationSetupObject(parsed)) return "Animation setup";
  const parts = [];
  const game = typeof parsed.game === "string" ? GAME_DISPLAY[parsed.game.toLowerCase()] ?? "" : "";
  if (game) parts.push(game);
  if (parsed.kind === "toy") {
    parts.push("Toy");
  } else if (typeof parsed.species === "string" && parsed.species.trim()) {
    const sp = parsed.species.trim();
    parts.push(sp[0].toUpperCase() + sp.slice(1));
  }
  const steps = Array.isArray(parsed.chain?.steps) ? parsed.chain.steps.length : 0;
  if (steps > 1) {
    parts.push(`${steps} steps`);
  } else if (typeof parsed.animationPreset?.presetId === "string" && parsed.animationPreset.presetId) {
    parts.push(parsed.animationPreset.presetId);
  } else if (Number.isInteger(parsed.animationPreset?.clip)) {
    parts.push(`Clip ${parsed.animationPreset.clip}`);
  } else if (Number.isInteger(parsed.animation)) {
    parts.push(`Clip ${parsed.animation}`);
  } else if (steps === 1) {
    parts.push("1 step");
  }
  return parts.join(" · ") || "Animation setup";
}

export function validateAnimationSetupBytes(name, bytes) {
  const normalizedName = normalizeAnimationSetupFilename(name);
  if (normalizedName.toLowerCase() !== String(name ?? "").trim().normalize("NFC").toLowerCase()) {
    throw new LocalFileError("name", "characters");
  }
  if (!(bytes instanceof Uint8Array) || bytes.length === 0) {
    throw new LocalFileError("empty");
  }
  if (bytes.length > IMAGE_MAKER_SETUPS_LIMITS.fileBytes) {
    throw new LocalFileError("too-large", "2");
  }
  let text;
  try {
    text = decoder.decode(bytes);
  } catch {
    throw new LocalFileError("setup-invalid");
  }
  let parsed;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new LocalFileError("setup-invalid");
  }
  if (!isAnimationSetupObject(parsed)) {
    throw new LocalFileError("setup-invalid");
  }
  return {
    name: normalizedName,
    parsed,
    summary: summarizeAnimationSetup(parsed),
  };
}

export function serializeAnimationSetupBytes(payload) {
  if (!isAnimationSetupObject(payload)) {
    throw new LocalFileError("setup-invalid");
  }
  const bytes = encoder.encode(JSON.stringify(payload, null, 2) + "\n");
  if (bytes.length > IMAGE_MAKER_SETUPS_LIMITS.fileBytes) {
    throw new LocalFileError("too-large", "2");
  }
  return bytes;
}

const STEP_POSE_KEYS = Object.freeze([
  "view",
  "motion",
  "customAngles",
  "customTilt",
  "customHead",
  "actorRotation",
  "headRotation",
  "expression",
  "eyelids",
  "gazeMode",
  "gazeX",
  "gazeY",
  "blink",
]);

const STEP_PLACEMENT_KEYS = Object.freeze([
  "useStepPlacement",
  "glidePlacement",
  "stepPlacement",
]);

const SECTION_TOP_KEYS = Object.freeze({
  animation: Object.freeze(["animation", "frame", "globalFrame", "animationPreset", "chain", "connectedToy"]),
  pose: Object.freeze(["pose", "actorRotation", "headRotation", "gaze", "eyelids", "blink", "angleUnits"]),
  placement: Object.freeze(["placement"]),
  timing: Object.freeze(["timing"]),
  body: Object.freeze(["body"]),
  paint: Object.freeze(["bodyPaint", "coatPalette", "itemPalette"]),
  clothes: Object.freeze(["clothes", "clothPalettes", "clothesSlug", "hexFlags"]),
});

export function detectAnimationSetupSections(parsed) {
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    return {
      animation: false,
      pose: false,
      placement: false,
      timing: false,
      body: false,
      paint: false,
      clothes: false,
    };
  }
  const hasTop = keys => keys.some(k => parsed[k] !== undefined);
  const steps = Array.isArray(parsed.chain?.steps) ? parsed.chain.steps : [];
  const preset = parsed.animationPreset && typeof parsed.animationPreset === "object"
    ? parsed.animationPreset
    : null;
  const hasStepPose =
    (preset && STEP_POSE_KEYS.some(k => preset[k] !== undefined)) ||
    steps.some(st => st && typeof st === "object" && STEP_POSE_KEYS.some(k => st[k] !== undefined));
  const hasStepPlacement = steps.some(
    st => st && typeof st === "object" && (Boolean(st.useStepPlacement) || Boolean(st.stepPlacement)),
  );
  return {
    animation: hasTop(SECTION_TOP_KEYS.animation),
    pose: hasTop(SECTION_TOP_KEYS.pose) || hasStepPose,
    placement: hasTop(SECTION_TOP_KEYS.placement) || hasStepPlacement,
    timing: hasTop(SECTION_TOP_KEYS.timing),
    body: hasTop(SECTION_TOP_KEYS.body),
    paint: hasTop(SECTION_TOP_KEYS.paint),
    clothes: hasTop(SECTION_TOP_KEYS.clothes),
  };
}

export function filterAnimationSetupSections(parsed, sections = {}, fallbackSource = null) {
  if (!isAnimationSetupObject(parsed)) {
    throw new LocalFileError("setup-invalid");
  }
  const out = structuredClone(parsed);
  const fallback =
    fallbackSource && typeof fallbackSource === "object" && !Array.isArray(fallbackSource)
      ? fallbackSource
      : null;

  for (const [sec, keys] of Object.entries(SECTION_TOP_KEYS)) {
    const wanted = sections[sec] !== false;
    if (wanted && fallback) {
      for (const k of keys) {
        if (out[k] === undefined && fallback[k] !== undefined) {
          out[k] = structuredClone(fallback[k]);
        }
      }
    } else if (!wanted) {
      for (const k of keys) {
        delete out[k];
      }
    }
  }

  const keepPose = sections.pose !== false;
  const keepPlacement = sections.placement !== false;

  if (out.animationPreset && typeof out.animationPreset === "object") {
    if (!keepPose) {
      for (const k of STEP_POSE_KEYS) delete out.animationPreset[k];
    } else if (fallback?.animationPreset && typeof fallback.animationPreset === "object") {
      for (const k of STEP_POSE_KEYS) {
        if (out.animationPreset[k] === undefined && fallback.animationPreset[k] !== undefined) {
          out.animationPreset[k] = structuredClone(fallback.animationPreset[k]);
        }
      }
    }
  }

  if (Array.isArray(out.chain?.steps)) {
    const fbSteps = Array.isArray(fallback?.chain?.steps) ? fallback.chain.steps : [];
    out.chain.steps = out.chain.steps.map((step, idx) => {
      if (!step || typeof step !== "object") return step;
      const copy = { ...step };
      const fbStep = fbSteps[idx] && typeof fbSteps[idx] === "object" ? fbSteps[idx] : null;
      if (!keepPose) {
        for (const k of STEP_POSE_KEYS) delete copy[k];
      } else if (fbStep) {
        for (const k of STEP_POSE_KEYS) {
          if (copy[k] === undefined && fbStep[k] !== undefined) {
            copy[k] = structuredClone(fbStep[k]);
          }
        }
      }
      if (!keepPlacement) {
        for (const k of STEP_PLACEMENT_KEYS) delete copy[k];
      } else if (fbStep) {
        for (const k of STEP_PLACEMENT_KEYS) {
          if (copy[k] === undefined && fbStep[k] !== undefined) {
            copy[k] = structuredClone(fbStep[k]);
          }
        }
      }
      return copy;
    });
  }

  if (typeof out.schema !== "string" || !out.schema.startsWith("reframed.image-maker.pose")) {
    out.schema = "reframed.image-maker.pose.v1";
  }
  return out;
}

export function filterAnimationSetupForBatch(
  parsed,
  { applyBody = false, applyPaint = false, applyClothes = false } = {},
) {
  if (!isAnimationSetupObject(parsed)) {
    throw new LocalFileError("setup-invalid");
  }
  const out = structuredClone(parsed);
  if (!applyBody) {
    for (const k of SECTION_TOP_KEYS.body) delete out[k];
  }
  if (!applyPaint) {
    for (const k of SECTION_TOP_KEYS.paint) delete out[k];
  }
  if (!applyClothes) {
    delete out.clothes;
    delete out.clothPalettes;
    delete out.clothesSlug;
  }
  return out;
}

export function nextDuplicateAnimationSetupName(existingNames, sourceName) {
  const cleanSource = normalizeAnimationSetupFilename(sourceName);
  const rawStem = cleanSource.replace(/\.json$/i, "");
  const baseStem = rawStem.replace(/\s+\(copy(?:\s+\d+)?\)$/i, "").trim() || rawStem;
  const taken = new Set(
    [...(existingNames ?? [])]
      .filter(n => typeof n === "string")
      .map(n => n.trim().normalize("NFC").toLowerCase()),
  );
  for (let n = 1; n <= IMAGE_MAKER_SETUPS_LIMITS.files + 10; n++) {
    const suffix = n === 1 ? " (copy)" : ` (copy ${n})`;
    const maxBase = Math.max(1, IMAGE_MAKER_SETUPS_LIMITS.nameLength - 5 - suffix.length);
    let trimmedBase = baseStem.slice(0, maxBase).replace(/[.\s]+$/g, "");
    if (!trimmedBase || RESERVED_DEVICE.test(trimmedBase.split(".")[0] ?? "")) {
      trimmedBase = "Setup";
    }
    const candidate = normalizeAnimationSetupFilename(`${trimmedBase}${suffix}`);
    if (!taken.has(candidate.toLowerCase())) {
      return candidate;
    }
  }
  throw new LocalFileError("store-count", String(IMAGE_MAKER_SETUPS_LIMITS.files));
}

export async function duplicateAnimationSetup({ store, tree = null, key }) {
  const file = await store.read(key);
  if (!file) throw new LocalFileError("missing");
  const rows = await store.list();
  const existing = rows
    .filter(r => r.folder === IMAGE_MAKER_SETUPS_FOLDER)
    .map(r => r.name);
  const duplicateName = nextDuplicateAnimationSetupName(existing, file.name);
  const nowSec = Math.trunc(Date.now() / 1000);
  const record = await store.put({
    folder: IMAGE_MAKER_SETUPS_FOLDER,
    name: duplicateName,
    bytes: file.bytes,
    stat: { mtime: nowSec, ctime: nowSec },
    replace: false,
  });
  const cat = tree?.category?.(IMAGE_MAKER_SETUPS_FOLDER) ?? null;
  if (cat && tree) {
    try {
      const folderPath = resolveTreeFolderPaths(cat).pathForFile(file.name);
      if (folderPath.length) {
        tree.placeImports([
          {
            category: IMAGE_MAKER_SETUPS_FOLDER,
            file: record.name,
            parent: "",
            path: folderPath,
          },
        ]);
      }
    } catch {
      // Keep duplicated setup at root if folder tree placement fails.
    }
  }
  return {
    ...record,
    stem: record.name.replace(/\.json$/i, ""),
  };
}

export function sanitizeBatchSubfolderName(rawName) {
  let clean = String(rawName ?? "")
    .normalize("NFC")
    .replace(/\.json$/i, "")
    .replace(/[\\/:*?"<>|\x00-\x1f\x7f]+/g, "-")
    .replace(/\s+/g, " ")
    .replace(/^[.\s-]+|[.\s-]+$/g, "");
  if (!clean) clean = "Pose";
  if (RESERVED_DEVICE.test(clean.split(".")[0]?.trim() ?? "")) {
    clean = `${clean}-pose`;
  }
  if (clean.length > 100) {
    clean = clean.slice(0, 100).replace(/[.\s-]+$/g, "") || "Pose";
  }
  return clean;
}

export const IMAGE_MAKER_SETUP_KINDS = Object.freeze({
  kept: folder => folder === IMAGE_MAKER_SETUPS_FOLDER,
  check(folder, name, bytes) {
    if (folder !== IMAGE_MAKER_SETUPS_FOLDER) throw new LocalFileError("unknown");
    return validateAnimationSetupBytes(name, bytes);
  },
  checkStored(folder, name, bytes) {
    return IMAGE_MAKER_SETUP_KINDS.check(folder, name, bytes);
  },
  checkHead(folder, name, _head, size) {
    if (folder !== IMAGE_MAKER_SETUPS_FOLDER) throw new LocalFileError("unknown");
    normalizeAnimationSetupFilename(name);
    if (!Number.isSafeInteger(size) || size < 1) throw new LocalFileError("empty");
    if (size > IMAGE_MAKER_SETUPS_LIMITS.fileBytes) throw new LocalFileError("too-large", "2");
  },
  pictured: () => false,
  sounded: () => false,
  whole: () => true,
  folderLimits: () => null,
});

export function isDesktopImageMakerResources(view = globalThis) {
  return Boolean(
    view?.__REFRAMED_DESKTOP_IMAGE_MAKER__ === true &&
      view?.__REFRAMED_DESKTOP_RESOURCES__ === true,
  );
}

export async function openImageMakerSetupsStore({
  indexedDB = globalThis.indexedDB,
  fetch = globalThis.fetch,
  desktopResources = isDesktopImageMakerResources(),
  create = true,
} = {}) {
  const options = {
    name: IMAGE_MAKER_SETUPS_DATABASE,
    indexedDB,
    fetch,
    limits: IMAGE_MAKER_SETUPS_LIMITS,
    keeper: null,
    kinds: IMAGE_MAKER_SETUP_KINDS,
    create,
  };
  if (desktopResources) {
    return createDesktopLocalFiles(options);
  }
  return openLocalFilesStoreCore(options);
}

function cleanFolderSegment(segment) {
  if (typeof segment !== "string") throw new LocalFileError("name", "characters");
  const clean = segment.trim().normalize("NFC");
  if (
    !clean ||
    clean === "." ||
    clean === ".." ||
    clean.length > 80 ||
    clean.endsWith(".") ||
    clean.endsWith(" ") ||
    /[\\/:*?"<>|\x00-\x1f\x7f]/.test(clean) ||
    RESERVED_DEVICE.test(clean.split(".")[0] ?? "")
  ) {
    throw new LocalFileError("name", "characters");
  }
  return clean;
}

function normalizeFolderPath(folderPath) {
  if (!folderPath) return [];
  if (!Array.isArray(folderPath)) throw new LocalFileError("name", "characters");
  if (folderPath.length > IMAGE_MAKER_SETUPS_LIMITS.maxDepth) {
    throw new LocalFileError("store-count");
  }
  return folderPath.map(cleanFolderSegment);
}

export function resolveTreeFolderPaths(categoryTree) {
  if (!categoryTree) return { fileFolderPaths: new Map(), emptyFolderPaths: [] };
  const listed = categoryTree.list();
  const byId = new Map(listed.map(row => [row.id, row]));
  const pathById = new Map();
  function folderSegments(id) {
    if (!id) return [];
    if (pathById.has(id)) return pathById.get(id);
    const out = [];
    let cur = id;
    let guard = 0;
    while (cur && guard++ <= IMAGE_MAKER_SETUPS_LIMITS.maxDepth) {
      const row = byId.get(cur);
      if (!row) return [];
      out.unshift(row.name);
      cur = row.parent;
    }
    pathById.set(id, out);
    return out;
  }
  const hasChild = new Set();
  for (const row of listed) {
    folderSegments(row.id);
    if (row.parent) hasChild.add(row.parent);
  }
  return {
    folderSegments,
    pathForFile: fileName => folderSegments(categoryTree.folder(fileName)),
    allFolderPaths: listed.map(row => folderSegments(row.id)).filter(p => p.length > 0),
    leafFolderPaths: listed
      .filter(row => !hasChild.has(row.id))
      .map(row => folderSegments(row.id))
      .filter(p => p.length > 0),
  };
}

export function ensureTreeFolderPaths(categoryTree, folderPaths) {
  if (!categoryTree || !Array.isArray(folderPaths) || !folderPaths.length) return;
  for (const rawSegments of folderPaths) {
    const segments = normalizeFolderPath(rawSegments);
    let parent = "";
    for (const seg of segments) {
      const current = categoryTree.list();
      let found = current.find(
        row => row.parent === parent && row.name.toLowerCase() === seg.toLowerCase(),
      );
      if (!found) {
        const id = categoryTree.create(parent, seg);
        found = { id, parent, name: seg };
      }
      parent = found.id;
    }
  }
}

function inflateZipEntry(input, expectedSize) {
  try {
    if (expectedSize === 0) {
      if (input.length > IMAGE_MAKER_SETUPS_LIMITS.inflateStallBytes) {
        throw new LocalFileError("archive");
      }
      let extra = 0;
      const inflater = new Inflate(chunk => {
        extra += chunk.length;
      });
      inflater.push(input, true);
      if (extra !== 0) throw new LocalFileError("archive");
      return new Uint8Array(0);
    }
    const output = new Uint8Array(expectedSize);
    let written = 0;
    let stalled = 0;
    const inflater = new Inflate(chunk => {
      if (written + chunk.length > expectedSize) throw new LocalFileError("archive");
      output.set(chunk, written);
      written += chunk.length;
    });
    for (let offset = 0; offset < input.length; offset += 4096) {
      const piece = input.subarray(offset, offset + 4096);
      const before = written;
      inflater.push(piece, offset + 4096 >= input.length);
      stalled = written === before ? stalled + piece.length : 0;
      if (stalled > IMAGE_MAKER_SETUPS_LIMITS.inflateStallBytes) {
        throw new LocalFileError("archive");
      }
    }
    if (!input.length || written !== expectedSize) throw new LocalFileError("archive");
    return output;
  } catch (err) {
    if (err instanceof LocalFileError) throw err;
    throw new LocalFileError("archive");
  }
}

function readBoundedSetupZipEntries(bytes) {
  if (!(bytes instanceof Uint8Array) || !isZipBytes(bytes)) {
    throw new LocalFileError("archive");
  }
  if (bytes.length > IMAGE_MAKER_SETUPS_LIMITS.archiveBytes) {
    throw new LocalFileError("too-large", String(IMAGE_MAKER_SETUPS_LIMITS.archiveBytes / 1048576));
  }
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let eocd = -1;
  const minOffset = Math.max(0, bytes.length - 65557);
  for (let at = bytes.length - 22; at >= minOffset; at--) {
    if (view.getUint32(at, true) !== 0x06054b50) continue;
    const commentLen = view.getUint16(at + 20, true);
    if (at + 22 + commentLen === bytes.length) {
      eocd = at;
      break;
    }
  }
  if (eocd < 0) throw new LocalFileError("archive");
  const disk = view.getUint16(eocd + 4, true);
  const cdDisk = view.getUint16(eocd + 6, true);
  const diskEntries = view.getUint16(eocd + 8, true);
  const totalEntries = view.getUint16(eocd + 10, true);
  const cdSize = view.getUint32(eocd + 12, true);
  const cdOffset = view.getUint32(eocd + 16, true);
  if (disk !== 0 || cdDisk !== 0 || diskEntries !== totalEntries) {
    throw new LocalFileError("archive");
  }
  if (totalEntries > IMAGE_MAKER_SETUPS_LIMITS.files + 64) {
    throw new LocalFileError("store-count", String(IMAGE_MAKER_SETUPS_LIMITS.files));
  }
  if (cdOffset > eocd || cdSize > eocd - cdOffset) throw new LocalFileError("archive");

  const members = new Map();
  const seenLower = new Set();
  let cursor = cdOffset;
  const cdEnd = cdOffset + cdSize;
  let totalExpanded = 0;

  for (let i = 0; i < totalEntries; i++) {
    if (cursor + 46 > cdEnd || view.getUint32(cursor, true) !== 0x02014b50) {
      throw new LocalFileError("archive");
    }
    const flags = view.getUint16(cursor + 8, true);
    const method = view.getUint16(cursor + 10, true);
    const expectedCrc = view.getUint32(cursor + 16, true);
    const compressedSize = view.getUint32(cursor + 20, true);
    const uncompressedSize = view.getUint32(cursor + 24, true);
    const nameLen = view.getUint16(cursor + 28, true);
    const extraLen = view.getUint16(cursor + 30, true);
    const commentLen = view.getUint16(cursor + 32, true);
    const externalAttrs = view.getUint32(cursor + 38, true);
    const localOffset = view.getUint32(cursor + 42, true);
    const nextCursor = cursor + 46 + nameLen + extraLen + commentLen;
    if (nextCursor > cdEnd) throw new LocalFileError("archive");
    if (flags & 0x0001) throw new LocalFileError("archive");
    if (
      compressedSize === 0xffffffff ||
      uncompressedSize === 0xffffffff ||
      localOffset === 0xffffffff
    ) {
      throw new LocalFileError("archive");
    }
    if (((externalAttrs >>> 16) & 0xf000) === 0xa000) throw new LocalFileError("archive");
    let rawName;
    try {
      rawName = decoder.decode(bytes.subarray(cursor + 46, cursor + 46 + nameLen));
    } catch {
      throw new LocalFileError("archive");
    }
    cursor = nextCursor;
    const slashPath = rawName.replaceAll("\\", "/").replace(/^(?:\.\/)+/, "");
    if (!slashPath || slashPath.startsWith("/")) throw new LocalFileError("archive");
    if (slashPath.endsWith("/")) {
      if (uncompressedSize !== 0 || compressedSize !== 0) throw new LocalFileError("archive");
      normalizeFolderPath(slashPath.slice(0, -1).split("/"));
      continue;
    }
    const parts = slashPath.split("/");
    if (parts.length > IMAGE_MAKER_SETUPS_LIMITS.maxDepth + 1) {
      throw new LocalFileError("archive");
    }
    const leaf = parts.at(-1);
    const dirs = normalizeFolderPath(parts.slice(0, -1));
    const canonicalPath = [...dirs, leaf].join("/");
    const lower = canonicalPath.toLowerCase();
    if (seenLower.has(lower)) throw new LocalFileError("archive");
    seenLower.add(lower);

    if (method !== 0 && method !== 8) throw new LocalFileError("archive");
    if (uncompressedSize > IMAGE_MAKER_SETUPS_LIMITS.fileBytes) {
      throw new LocalFileError("too-large", "2");
    }
    totalExpanded += uncompressedSize;
    if (totalExpanded > IMAGE_MAKER_SETUPS_LIMITS.totalBytes) {
      throw new LocalFileError("store-quota", String(IMAGE_MAKER_SETUPS_LIMITS.totalBytes / 1048576));
    }
    if (localOffset + 30 > cdOffset || view.getUint32(localOffset, true) !== 0x04034b50) {
      throw new LocalFileError("archive");
    }
    const localFlags = view.getUint16(localOffset + 6, true);
    const localMethod = view.getUint16(localOffset + 8, true);
    const localNameLen = view.getUint16(localOffset + 26, true);
    const localExtraLen = view.getUint16(localOffset + 28, true);
    if ((localFlags & 0x0001) || localMethod !== method) throw new LocalFileError("archive");
    const dataStart = localOffset + 30 + localNameLen + localExtraLen;
    const dataEnd = dataStart + compressedSize;
    if (dataStart > cdOffset || dataEnd > cdOffset) throw new LocalFileError("archive");
    if (method === 0 && compressedSize !== uncompressedSize) throw new LocalFileError("archive");
    const slice = bytes.subarray(dataStart, dataEnd);
    const data = method === 0 ? slice.slice() : inflateZipEntry(slice, uncompressedSize);
    if (crc32(data) !== expectedCrc) throw new LocalFileError("archive");
    members.set(lower, { path: canonicalPath, dirs, leaf, bytes: data });
  }
  return members;
}

export async function encodeAnimationSetupsZip(entries, { folders = [] } = {}) {
  if (!Array.isArray(entries) || entries.length === 0) {
    throw new LocalFileError("empty");
  }
  if (entries.length > IMAGE_MAKER_SETUPS_LIMITS.files) {
    throw new LocalFileError("store-count", String(IMAGE_MAKER_SETUPS_LIMITS.files));
  }
  const fixedMtime = new Date("2000-01-01T00:00:00Z");
  const seenNames = new Set();
  const manifestFiles = [];
  const zipInput = {};
  let totalBytes = 0;

  const sorted = entries
    .map(entry => {
      const rawBytes =
        entry.bytes instanceof Uint8Array
          ? entry.bytes
          : typeof entry.text === "string"
            ? encoder.encode(entry.text)
            : serializeAnimationSetupBytes(entry.payload);
      const name = normalizeAnimationSetupFilename(entry.name);
      validateAnimationSetupBytes(name, rawBytes);
      const folderPath = normalizeFolderPath(entry.folderPath);
      const zipPath = [...folderPath, name].join("/");
      return {
        name,
        bytes: rawBytes,
        folderPath,
        zipPath,
        stat: entry.stat ?? null,
      };
    })
    .sort((a, b) => (a.zipPath < b.zipPath ? -1 : a.zipPath > b.zipPath ? 1 : 0));

  for (const item of sorted) {
    const lowerName = item.name.toLowerCase();
    if (seenNames.has(lowerName)) {
      throw new LocalFileError("exists", item.name);
    }
    seenNames.add(lowerName);
    totalBytes += item.bytes.length;
    if (totalBytes > IMAGE_MAKER_SETUPS_LIMITS.totalBytes) {
      throw new LocalFileError("store-quota", String(IMAGE_MAKER_SETUPS_LIMITS.totalBytes / 1048576));
    }
    const sha256 = await localFileDigest(item.bytes);
    const nowSec = Math.trunc(Date.now() / 1000);
    const mtime = Number.isInteger(item.stat?.mtime) ? item.stat.mtime : nowSec;
    const ctime = Number.isInteger(item.stat?.ctime) ? item.stat.ctime : mtime;
    manifestFiles.push({
      name: item.name,
      path: item.zipPath,
      folderPath: item.folderPath,
      size: item.bytes.length,
      sha256,
      mtime,
      ctime,
    });
  }

  const normalizedFolders = folders
    .map(normalizeFolderPath)
    .filter(p => p.length > 0)
    .sort((a, b) => a.join("/").localeCompare(b.join("/")));

  const manifest = {
    format: IMAGE_MAKER_SETUPS_BACKUP_FORMAT,
    version: IMAGE_MAKER_SETUPS_BACKUP_VERSION,
    files: manifestFiles,
    ...(normalizedFolders.length ? { folders: normalizedFolders } : {}),
  };
  zipInput["manifest.json"] = [
    encoder.encode(JSON.stringify(manifest, null, 2) + "\n"),
    { level: 6, mtime: fixedMtime },
  ];
  for (const item of sorted) {
    zipInput[item.zipPath] = [item.bytes, { level: 6, mtime: fixedMtime }];
  }
  const out = zipSync(zipInput);
  if (out.length > IMAGE_MAKER_SETUPS_LIMITS.archiveBytes) {
    throw new LocalFileError("too-large", String(IMAGE_MAKER_SETUPS_LIMITS.archiveBytes / 1048576));
  }
  return out;
}

export async function decodeAnimationSetupsZip(zipBytes) {
  const members = readBoundedSetupZipEntries(zipBytes);
  const manifestMember = members.get("manifest.json") ?? null;
  if (manifestMember) {
    let manifest = null;
    try {
      manifest = JSON.parse(decoder.decode(manifestMember.bytes));
    } catch {
      manifest = null;
    }
    if (manifest && manifest.format === IMAGE_MAKER_SETUPS_BACKUP_FORMAT) {
      if (
        manifest.version !== IMAGE_MAKER_SETUPS_BACKUP_VERSION ||
        !Array.isArray(manifest.files) ||
        manifest.files.length > IMAGE_MAKER_SETUPS_LIMITS.files
      ) {
        throw new LocalFileError("archive");
      }
      const entries = [];
      const seenNames = new Set();
      for (const item of manifest.files) {
        if (!item || typeof item !== "object" || typeof item.path !== "string") {
          throw new LocalFileError("archive");
        }
        const member = members.get(item.path.replaceAll("\\", "/").toLowerCase());
        if (!member) throw new LocalFileError("archive");
        const name = normalizeAnimationSetupFilename(item.name ?? member.leaf);
        const lowerName = name.toLowerCase();
        if (seenNames.has(lowerName)) throw new LocalFileError("archive");
        seenNames.add(lowerName);
        if (Number.isInteger(item.size) && member.bytes.length !== item.size) {
          throw new LocalFileError("archive");
        }
        if (typeof item.sha256 === "string") {
          const actual = await localFileDigest(member.bytes);
          if (actual !== item.sha256.toLowerCase()) throw new LocalFileError("archive");
        }
        const { parsed, summary } = validateAnimationSetupBytes(name, member.bytes);
        const folderPath = Array.isArray(item.folderPath)
          ? normalizeFolderPath(item.folderPath)
          : member.dirs;
        const nowSec = Math.trunc(Date.now() / 1000);
        const mtime = Number.isInteger(item.mtime) ? item.mtime : nowSec;
        const ctime = Number.isInteger(item.ctime) ? item.ctime : mtime;
        entries.push({
          name,
          bytes: member.bytes,
          parsed,
          summary,
          folderPath,
          stat: { mtime, ctime },
        });
      }
      const folders = Array.isArray(manifest.folders)
        ? manifest.folders.map(normalizeFolderPath).filter(p => p.length > 0)
        : [];
      if (!entries.length && !folders.length) {
        throw new LocalFileError("setup-empty-zip");
      }
      return { entries, folders, fromBackupManifest: true };
    }
  }

  const entries = [];
  const seenNames = new Set();
  const nowSec = Math.trunc(Date.now() / 1000);
  for (const member of members.values()) {
    if (member.path.toLowerCase() === "manifest.json") continue;
    if (!/\.json$/i.test(member.leaf)) continue;
    const name = normalizeAnimationSetupFilename(member.leaf);
    const lowerName = name.toLowerCase();
    if (seenNames.has(lowerName)) continue;
    const { parsed, summary } = validateAnimationSetupBytes(name, member.bytes);
    seenNames.add(lowerName);
    const dirs =
      member.dirs[0]?.toLowerCase() === "setups" ? member.dirs.slice(1) : member.dirs;
    entries.push({
      name,
      bytes: member.bytes,
      parsed,
      summary,
      folderPath: dirs,
      stat: { mtime: nowSec, ctime: nowSec },
    });
  }
  if (!entries.length) {
    throw new LocalFileError("setup-empty-zip");
  }
  return { entries, folders: [], fromBackupManifest: false };
}

export async function listSavedAnimationSetups({ store, tree = null }) {
  const { files } = await store.loadFiles({ folders: [IMAGE_MAKER_SETUPS_FOLDER] });
  const cat = tree?.category?.(IMAGE_MAKER_SETUPS_FOLDER) ?? null;
  if (cat) {
    try {
      cat.reconcile(files.map(row => row.name));
    } catch {
      // Ignore folder index reconciliation issues if storage is read-only.
    }
  }
  const paths = cat ? resolveTreeFolderPaths(cat) : null;
  return files
    .map(file => {
      let parsed = null;
      let summary = "Animation setup";
      try {
        const checked = validateAnimationSetupBytes(file.name, file.bytes);
        parsed = checked.parsed;
        summary = checked.summary;
      } catch {
        // Keep unreadable entries visible if any slipped through.
      }
      const folderPath = paths ? paths.pathForFile(file.name) : [];
      return {
        key: file.key,
        id: file.id,
        name: file.name,
        stem: file.name.replace(/\.json$/i, ""),
        size: file.size,
        stat: file.stat,
        bytes: file.bytes,
        parsed,
        summary,
        folderPath,
      };
    })
    .sort((a, b) => {
      const fa = a.folderPath.join("/");
      const fb = b.folderPath.join("/");
      return (
        fa.localeCompare(fb, "en", { sensitivity: "base" }) ||
        a.name.localeCompare(b.name, "en", { sensitivity: "base" })
      );
    });
}

export async function exportAllSetupsZip({ store, tree = null, fallbackSetup = null }) {
  const rows = await listSavedAnimationSetups({ store, tree });
  const cat = tree?.category?.(IMAGE_MAKER_SETUPS_FOLDER) ?? null;
  const allFolders = cat ? resolveTreeFolderPaths(cat).allFolderPaths : [];
  if (!rows.length) {
    if (!fallbackSetup) throw new LocalFileError("empty");
    const name = normalizeAnimationSetupFilename(fallbackSetup.name);
    const bytes =
      fallbackSetup.bytes instanceof Uint8Array
        ? fallbackSetup.bytes
        : serializeAnimationSetupBytes(fallbackSetup.payload);
    const zipBytes = await encodeAnimationSetupsZip([{ name, bytes, folderPath: [] }]);
    return {
      bytes: zipBytes,
      count: 1,
      filename: `${name.replace(/\.json$/i, "")}-setup.zip`,
    };
  }
  const zipBytes = await encodeAnimationSetupsZip(
    rows.map(row => ({
      name: row.name,
      bytes: row.bytes,
      folderPath: row.folderPath,
      stat: row.stat,
    })),
    { folders: allFolders },
  );
  return {
    bytes: zipBytes,
    count: rows.length,
    filename: backupArchiveFilename("image-maker-setups"),
  };
}

export async function importSetupsIntoLibrary({
  store,
  tree = null,
  inputs,
  replace = true,
}) {
  const cat = tree?.category?.(IMAGE_MAKER_SETUPS_FOLDER) ?? null;
  const saved = [];
  const placements = [];
  const extraFolders = [];

  for (const input of inputs) {
    const rawName = input.name ?? "setup.json";
    const bytes =
      input.bytes instanceof Uint8Array
        ? input.bytes
        : new Uint8Array(await input.arrayBuffer());
    if (isZipBytes(bytes) || /\.zip$/i.test(rawName)) {
      const decoded = await decodeAnimationSetupsZip(bytes);
      extraFolders.push(...decoded.folders);
      for (const entry of decoded.entries) {
        const record = await store.put({
          folder: IMAGE_MAKER_SETUPS_FOLDER,
          name: entry.name,
          bytes: entry.bytes,
          stat: entry.stat,
          replace,
        });
        if (entry.folderPath.length) {
          placements.push({
            category: IMAGE_MAKER_SETUPS_FOLDER,
            file: record.name,
            parent: "",
            path: entry.folderPath,
          });
        }
        saved.push({
          ...record,
          parsed: entry.parsed,
          summary: entry.summary,
          folderPath: entry.folderPath,
        });
      }
    } else {
      const cleanName = normalizeAnimationSetupFilename(rawName);
      const { parsed, summary } = validateAnimationSetupBytes(cleanName, bytes);
      const nowSec = Math.trunc(Date.now() / 1000);
      const record = await store.put({
        folder: IMAGE_MAKER_SETUPS_FOLDER,
        name: cleanName,
        bytes,
        stat: { mtime: nowSec, ctime: nowSec },
        replace,
      });
      saved.push({
        ...record,
        parsed,
        summary,
        folderPath: [],
      });
    }
  }

  if (cat && extraFolders.length) {
    try {
      ensureTreeFolderPaths(cat, extraFolders);
    } catch {
      // Ignore folder limit/storage errors while keeping saved files.
    }
  }
  if (tree && placements.length) {
    try {
      if (cat) {
        for (const item of placements) cat.removeFile(item.file);
      }
      tree.placeImports(placements);
    } catch {
      // Ignore folder placement write failure.
    }
  }
  return saved;
}

export function imageMakerSetupRefusal(error, t) {
  const code =
    error instanceof LocalFileError || typeof error?.code === "string"
      ? error.code
      : "other";
  const detail = String(error?.detail ?? "").slice(0, 80);
  if (code === "name") {
    const sub = ["empty", "length", "characters", "reserved"].includes(detail)
      ? detail
      : "characters";
    return t("localFiles.refused.name." + sub);
  }
  const known = new Set([
    "setup-invalid",
    "setup-empty-zip",
    "too-large",
    "empty",
    "archive",
    "exists",
    "file-changed",
    "missing",
    "store-count",
    "store-quota",
    "store-count-over",
    "store-over",
    "browser-quota",
    "store",
  ]);
  if (known.has(code)) {
    return t("localFiles.refused." + code, { detail });
  }
  return error?.message ? String(error.message) : t("localFiles.refused.other", { detail });
}

export function createImageMakerSetupsFileManager({
  container,
  storage = globalThis.localStorage ?? null,
  indexedDB = globalThis.indexedDB,
  fetch = globalThis.fetch,
  desktopResources = isDesktopImageMakerResources(),
  i18n = createBrowserI18n(),
  tree = storage ? createFileManagerFolders({ storage, game: "image-maker" }) : null,
  bin = createRecycleBin(IMAGE_MAKER_SETUPS_RECYCLE_SCOPE, { indexedDB }),
  openStore = () => openImageMakerSetupsStore({ indexedDB, fetch, desktopResources }),
  download = null,
  getFormat = () => readStoredSetupArchiveFormat(storage),
  setFormat = format => writeStoredSetupArchiveFormat(storage, format),
  canApply = () => false,
  onApplySetup = null,
  onLibraryChanged = null,
  onError = () => {},
} = {}) {
  const { t } = i18n;
  const RECYCLE = "recycle";
  let formatSelect = null;

  function syncFormatSelect() {
    if (formatSelect) formatSelect.value = getFormat();
  }

  const folders = [
    { id: IMAGE_MAKER_SETUPS_FOLDER, accepts: "setup" },
    { id: RECYCLE, unsupported: RECYCLE, fixed: true, uploads: false },
  ];

  const windowApi = createLocalFilesWindow({
    container,
    tree,
    folders,
    bounds: {
      fileBytes: IMAGE_MAKER_SETUPS_LIMITS.archiveBytes,
      nameLength: IMAGE_MAKER_SETUPS_LIMITS.nameLength,
    },
    openStore,
    download,
    reload: false,
    introKey: desktopResources
      ? "localFiles.imageMaker.desktopIntro"
      : "localFiles.imageMaker.intro",
    refusal: imageMakerSetupRefusal,
    i18n,
    onError,
    topTool(doc) {
      const wrap = doc.createElement("label");
      Object.assign(wrap.style, {
        display: "inline-flex",
        alignItems: "center",
        gap: "6px",
        whiteSpace: "nowrap",
      });
      const caption = doc.createElement("span");
      caption.textContent = t("localFiles.imageMaker.exportFormat");
      formatSelect = doc.createElement("select");
      formatSelect.className = "nd-combo";
      formatSelect.dataset.setupArchiveFormat = "true";
      formatSelect.setAttribute("aria-label", t("localFiles.imageMaker.exportFormat"));
      for (const [value, key] of [
        ["zip", "localFiles.imageMaker.formatZip"],
        ["json", "localFiles.imageMaker.formatJson"],
      ]) {
        const opt = doc.createElement("option");
        opt.value = value;
        opt.textContent = t(key);
        formatSelect.append(opt);
      }
      formatSelect.value = getFormat();
      formatSelect.addEventListener("change", () => {
        setFormat(formatSelect.value);
      });
      wrap.append(caption, formatSelect);
      return wrap;
    },
    folderActions: [
      {
        folder: IMAGE_MAKER_SETUPS_FOLDER,
        label: t("localFiles.imageMaker.apply"),
        allowed: entry => Boolean(entry && !entry.directory && entry.key && canApply()),
        open: (_control, { run, entry }) =>
          run(async () => {
            if (!entry || entry.directory) return "";
            if (!canApply()) return t("localFiles.imageMaker.selectCharacter");
            const file = await activeStore().read(entry.key);
            if (!file) throw new LocalFileError("missing");
            const { parsed } = validateAnimationSetupBytes(file.name, file.bytes);
            await onApplySetup?.(parsed, file.name);
            return t("localFiles.imageMaker.applied", { name: file.name });
          }),
      },
      {
        folder: RECYCLE,
        label: t("localFiles.action.restore"),
        allowed: entry => Boolean(entry && !entry.directory && entry.recycle),
        open: (_control, { run, entry }) =>
          run(async () => restoreRecycledEntry(entry)),
      },
    ],
    tool(doc) {
      const btn = classicPushButton(doc, t("localFiles.imageMaker.backupAll"));
      btn.dataset.backupAllSetups = "true";
      btn.addEventListener("click", () => {
        if (btn.disabled) return;
        void activeRun?.(async () => {
          const { bytes, count, filename } = await exportAllSetupsZip({
            store: activeStore(),
            tree,
          });
          download?.({ name: filename, bytes });
          return t("localFiles.imageMaker.backedUp", { count, name: filename });
        });
      });
      return btn;
    },
    session({
      p,
      size,
      megabytes,
      alive,
      run,
      message,
      result,
      focusList,
      ask,
    }) {
      p.dialog.style.pointerEvents = "auto";
      p.overlay.style.inset = "0";
      activeStoreGetter = () => p.store;
      activeRun = work =>
        run(async () => {
          try {
            return await work();
          } catch (err) {
            if (err?.code === "empty") {
              return t("localFiles.imageMaker.emptyLibrary");
            }
            throw err;
          }
        });
      syncFormatSelect();

      let recycled = [];
      const summaries = new Map();
      let pendingManifestFolders = [];
      let pendingManifestWork = Promise.resolve();

      const stopWatchingBin = bin.watch(async () => {
        if (!alive() || p.busy) return;
        recycled = await bin.list();
      });
      p.stopWatching = stopWatchingBin;

      async function notifyChanged() {
        await onLibraryChanged?.();
      }

      function setupEntries() {
        return p.rows
          .filter(row => row.folder === IMAGE_MAKER_SETUPS_FOLDER)
          .map(row => ({
            id: "own:" + row.key,
            key: row.key,
            name: row.name,
            size: row.size,
            digest: row.id,
            stat: row.stat,
            summary: summaries.get(row.key)?.summary ?? t("localFiles.type.setups"),
            status: "own",
            waiting: false,
            current: false,
            failed: null,
          }))
          .sort(
            (a, b) =>
              a.name.localeCompare(b.name, "en", { sensitivity: "base" }) ||
              (a.id < b.id ? -1 : 1),
          );
      }

      function recycleEntries() {
        return recycled.map(item => ({
          id: "recycle:" + item.id,
          key: "recycle:" + item.id,
          name: item.name,
          size: item.size,
          recycle: item,
          expiresText: new Date(item.expires).toLocaleString(),
          status: "own",
          waiting: false,
          current: false,
          failed: null,
        }));
      }

      restoreRecycledHandler = async entry => {
        const item = entry.recycle;
        if (!item) throw new LocalFileError("missing");
        await bin.restore(item.id, async saved => {
          const bytes =
            saved?.bytes instanceof Uint8Array
              ? saved.bytes
              : saved instanceof Uint8Array
                ? saved
                : null;
          if (!bytes) throw new LocalFileError("missing");
          const nowSec = Math.trunc(Date.now() / 1000);
          await p.store.put({
            folder: IMAGE_MAKER_SETUPS_FOLDER,
            name: item.name,
            bytes,
            stat: saved?.stat ?? { mtime: nowSec, ctime: nowSec },
            replace: false,
          });
          if (tree && Array.isArray(saved?.folderPath) && saved.folderPath.length) {
            try {
              tree.placeImports([
                {
                  category: IMAGE_MAKER_SETUPS_FOLDER,
                  file: item.name,
                  parent: "",
                  path: saved.folderPath,
                },
              ]);
            } catch {
              // Keep restored file at root if subfolder no longer fits.
            }
          }
        });
        await notifyChanged();
        return t("localFiles.done.recovered", {
          name: item.name,
          folder: t("localFiles.folder.setups"),
        });
      };

      return {
        entries(folder) {
          return folder === RECYCLE ? recycleEntries() : setupEntries();
        },
        async refresh() {
          await pendingManifestWork;
          const rows = await p.store.list();
          p.rows = rows;
          const cat = tree?.category?.(IMAGE_MAKER_SETUPS_FOLDER) ?? null;
          if (cat) {
            try {
              cat.reconcile(
                rows
                  .filter(r => r.folder === IMAGE_MAKER_SETUPS_FOLDER)
                  .map(r => r.name),
              );
              if (pendingManifestFolders.length) {
                ensureTreeFolderPaths(cat, pendingManifestFolders);
                pendingManifestFolders = [];
              }
            } catch {
              pendingManifestFolders = [];
            }
          }
          const loaded = await p.store.loadFiles({ folders: [IMAGE_MAKER_SETUPS_FOLDER] });
          const liveKeys = new Set();
          for (const file of loaded.files) {
            liveKeys.add(file.key);
            if (summaries.get(file.key)?.id === file.id) continue;
            try {
              const { summary } = validateAnimationSetupBytes(file.name, file.bytes);
              summaries.set(file.key, { id: file.id, summary });
            } catch {
              summaries.set(file.key, { id: file.id, summary: t("localFiles.type.setups") });
            }
          }
          for (const key of [...summaries.keys()]) {
            if (!liveKeys.has(key)) summaries.delete(key);
          }
          recycled = await bin.list();
        },
        count(folderRow) {
          if (folderRow.id === RECYCLE) return recycled.length;
          return p.rows.filter(r => r.folder === IMAGE_MAKER_SETUPS_FOLDER).length;
        },
        texts(entry) {
          if (p.folder === RECYCLE) {
            return [
              entry.name,
              t("localFiles.type.setups"),
              size(entry.size),
              entry.expiresText,
            ];
          }
          return [
            entry.name,
            t("localFiles.type.setups"),
            size(entry.size),
            entry.summary,
          ];
        },
        statusColumn(folder) {
          return folder === RECYCLE ? "localFiles.column.expires" : "localFiles.column.status";
        },
        check: () => null,
        downloads: folder => folder === IMAGE_MAKER_SETUPS_FOLDER && typeof download === "function",
        renames: folder => folder === IMAGE_MAKER_SETUPS_FOLDER,
        deletes: () => true,
        deletesMultiple: () => true,
        pressed(entry, { twice }) {
          if (!twice || entry.directory) return;
          if (p.folder === RECYCLE && entry.recycle) {
            void run(async () => restoreRecycledHandler(entry)).then(() => {
              if (alive()) focusList();
            });
            return;
          }
          if (p.folder === IMAGE_MAKER_SETUPS_FOLDER && entry.key) {
            if (!canApply()) {
              message(t("localFiles.imageMaker.selectCharacter"));
              return;
            }
            void run(async () => {
              const file = await p.store.read(entry.key);
              if (!file) throw new LocalFileError("missing");
              const { parsed } = validateAnimationSetupBytes(file.name, file.bytes);
              await onApplySetup?.(parsed, file.name);
              return t("localFiles.imageMaker.applied", { name: file.name });
            }).then(() => {
              if (alive()) focusList();
            });
          }
        },
        keyRefused(entry, key) {
          if (p.folder === RECYCLE) {
            if (key === "F2") {
              message(t("localFiles.unsupported.recycle"));
              return true;
            }
            if (key === "Enter" && entry.recycle) {
              void run(async () => restoreRecycledHandler(entry)).then(() => {
                if (alive()) focusList();
              });
              return true;
            }
          }
          return false;
        },
        prepareFolders(rows) {
          pendingManifestFolders = [];
          const tasks = [];
          for (let i = rows.length - 1; i >= 0; i--) {
            const row = rows[i];
            if (
              row.path.length === 0 &&
              row.file?.name?.toLowerCase() === "manifest.json"
            ) {
              const reader = row.file;
              rows.splice(i, 1);
              tasks.push(
                Promise.resolve(reader.text?.())
                  .then(txt => {
                    if (!txt) return;
                    const parsed = JSON.parse(txt);
                    if (
                      parsed?.format === IMAGE_MAKER_SETUPS_BACKUP_FORMAT &&
                      Array.isArray(parsed.folders)
                    ) {
                      pendingManifestFolders.push(...parsed.folders);
                    }
                  })
                  .catch(() => {}),
              );
            }
          }
          pendingManifestWork = Promise.all(tasks);
        },
        async addFile(file, given, conflicts) {
          if (isZipBytes(given) || /\.zip$/i.test(file.name)) {
            const decoded = await decodeAnimationSetupsZip(given);
            if (decoded.folders.length) {
              pendingManifestFolders.push(...decoded.folders);
            }
            for (const item of decoded.entries) {
              const key = localFileKey(IMAGE_MAKER_SETUPS_FOLDER, item.name);
              const existing = p.rows.find(r => r.key === key);
              if (existing) {
                conflicts.push({
                  found: {
                    folder: IMAGE_MAKER_SETUPS_FOLDER,
                    name: item.name,
                    bytes: item.bytes,
                    stat: item.stat,
                    folderPath: item.folderPath,
                  },
                  key,
                  mine: true,
                  game: false,
                });
              } else {
                await p.store.put({
                  folder: IMAGE_MAKER_SETUPS_FOLDER,
                  name: item.name,
                  bytes: item.bytes,
                  stat: item.stat,
                  replace: false,
                });
                p.rows = await p.store.list();
                result(
                  "added",
                  item.name,
                  t("localFiles.result.added", {
                    name: item.name,
                    folder: t("localFiles.folder.setups"),
                    note: item.summary,
                  }),
                  { folder: IMAGE_MAKER_SETUPS_FOLDER, ready: true },
                );
                p.chosen = "own:" + key;
              }
            }
            await notifyChanged();
            return;
          }
          const cleanName = normalizeAnimationSetupFilename(file.name);
          const { summary } = validateAnimationSetupBytes(cleanName, given);
          const key = localFileKey(IMAGE_MAKER_SETUPS_FOLDER, cleanName);
          const nowSec = Math.trunc(Date.now() / 1000);
          const stat = { mtime: nowSec, ctime: nowSec };
          if (p.rows.some(r => r.key === key)) {
            conflicts.push({
              found: {
                folder: IMAGE_MAKER_SETUPS_FOLDER,
                name: cleanName,
                bytes: given,
                stat,
                summary,
              },
              key,
              mine: true,
              game: false,
            });
            return;
          }
          await p.store.put({
            folder: IMAGE_MAKER_SETUPS_FOLDER,
            name: cleanName,
            bytes: given,
            stat,
            replace: false,
          });
          p.rows = await p.store.list();
          result(
            "added",
            cleanName,
            t("localFiles.result.added", {
              name: cleanName,
              folder: t("localFiles.folder.setups"),
              note: summary,
            }),
            { folder: IMAGE_MAKER_SETUPS_FOLDER, ready: true },
          );
          p.chosen = "own:" + key;
          await notifyChanged();
        },
        async keep(found, replace) {
          await p.store.put({
            folder: IMAGE_MAKER_SETUPS_FOLDER,
            name: found.name,
            bytes: found.bytes,
            stat: found.stat,
            replace,
          });
          if (tree && Array.isArray(found.folderPath) && found.folderPath.length) {
            try {
              tree.category(IMAGE_MAKER_SETUPS_FOLDER).removeFile(found.name);
              tree.placeImports([
                {
                  category: IMAGE_MAKER_SETUPS_FOLDER,
                  file: found.name,
                  parent: "",
                  path: found.folderPath,
                },
              ]);
            } catch {
              // Ignore folder update error.
            }
          }
          await notifyChanged();
          result(
            "added",
            found.name,
            t("localFiles.result.replaced", {
              name: found.name,
              folder: t("localFiles.folder.setups"),
              note: found.summary ?? t("localFiles.type.setups"),
            }),
            { folder: IMAGE_MAKER_SETUPS_FOLDER, ready: true },
          );
          p.chosen = "own:" + localFileKey(IMAGE_MAKER_SETUPS_FOLDER, found.name);
        },
        askDelete(entries) {
          if (!Array.isArray(entries)) return false;
          if (!entries.length) return true;
          const permanent = p.folder === RECYCLE;
          const text = permanent
            ? `Permanently delete ${entries.length} items from the Recycle Bin?`
            : `Move ${entries.length} saved animation setups to the Recycle Bin?`;
          ask({ kind: "delete", entries, permanent, text });
          return true;
        },
        deleteQuestion(q) {
          if (q.text) return q.text;
          const permanent = Boolean(q.permanent || q.entry?.recycle || p.folder === RECYCLE);
          const name = q.entry?.name ?? "";
          return permanent
            ? `Permanently delete “${name}” from the Recycle Bin?`
            : `Move “${name}” to the Recycle Bin?`;
        },
        async remove(q) {
          const list = q.entries ?? (q.entry ? [q.entry] : []);
          const permanent = Boolean(
            q.permanent || list.some(e => Boolean(e?.recycle)) || p.folder === RECYCLE,
          );
          if (permanent) {
            await bin.eraseMany(list.map(e => e.recycle?.id).filter(Boolean));
            return list.length === 1
              ? t("localFiles.done.deleted", { name: list[0].name })
              : `Deleted ${list.length} items from the Recycle Bin.`;
          }
          const cat = tree?.category?.(IMAGE_MAKER_SETUPS_FOLDER) ?? null;
          const paths = cat ? resolveTreeFolderPaths(cat) : null;
          for (const item of list) {
            const file = await p.store.read(item.key);
            if (!file) continue;
            const folderPath = paths ? paths.pathForFile(file.name) : [];
            await bin.add(
              { name: file.name, kind: "setups", size: file.size },
              { bytes: file.bytes, stat: file.stat, folderPath },
            );
            await p.store.remove(file.key, file.id);
            cat?.removeFile(file.name);
          }
          await notifyChanged();
          return list.length === 1
            ? t("localFiles.done.deleted", { name: list[0].name })
            : `Moved ${list.length} setups to the Recycle Bin.`;
        },
        async rename(entry, typed) {
          const cleanName = normalizeAnimationSetupFilename(typed);
          const updated = await p.store.rename({ key: entry.key, name: cleanName });
          try {
            tree?.category?.(IMAGE_MAKER_SETUPS_FOLDER)?.renameFile(entry.name, updated.name);
          } catch {
            // Keep renamed file even if folder preference could not update.
          }
          await notifyChanged();
          p.chosen = "own:" + updated.key;
          return t("localFiles.done.renamed", { from: entry.name, to: updated.name });
        },
        async read(entry) {
          const file = await p.store.read(entry.key);
          if (!file) throw new LocalFileError("missing");
          if (getFormat() === "zip") {
            const cat = tree?.category?.(IMAGE_MAKER_SETUPS_FOLDER) ?? null;
            const folderPath = cat ? resolveTreeFolderPaths(cat).pathForFile(file.name) : [];
            const zipBytes = await encodeAnimationSetupsZip([
              {
                name: file.name,
                bytes: file.bytes,
                folderPath,
                stat: file.stat,
              },
            ]);
            const zipName = `${file.name.replace(/\.json$/i, "")}-setup.zip`;
            return {
              name: zipName,
              bytes: zipBytes,
              done: t("localFiles.done.downloaded", { name: zipName }),
            };
          }
          return {
            name: file.name,
            bytes: file.bytes,
            done: t("localFiles.done.downloaded", { name: file.name }),
          };
        },
        usage() {
          const own = p.rows.filter(r => r.folder === IMAGE_MAKER_SETUPS_FOLDER);
          const usedBytes = own.reduce((sum, r) => sum + r.size, 0);
          if (desktopResources) {
            return `${own.length} saved setup(s), ${localFilesSize(t, usedBytes)} on disk.`;
          }
          return `${own.length} of ${IMAGE_MAKER_SETUPS_LIMITS.files} saved setup(s), ${megabytes(usedBytes)} MB of ${IMAGE_MAKER_SETUPS_LIMITS.totalBytes / 1048576} MB used.`;
        },
      };
    },
  });

  let activeStoreGetter = () => null;
  let activeRun = null;
  let restoreRecycledHandler = null;
  const activeStore = () => activeStoreGetter();
  const restoreRecycledEntry = entry => restoreRecycledHandler?.(entry);

  return {
    open(place = null) {
      syncFormatSelect();
      return windowApi.open(place);
    },
    close: () => windowApi.close(),
    get isOpen() {
      return windowApi.isOpen;
    },
    syncFormat: syncFormatSelect,
    tree,
    bin,
  };
}
