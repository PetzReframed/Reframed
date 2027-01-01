// Sanitized [Texture List] path hints, structured per-item texture status details,
// and game-specific missing-texture / missing-palette notices for Image Maker.

const KNOWN_GAME_ROOT_RE = /(?:^|[\\/])(Resource|art|ptzfiles|Downloaded[ _]Textures|Textures|Clothes|Toyz|Palettes)(?:[\\/]|$)/i;
const MACHINE_SEGMENT_RE = /(?:^|[\\/])(Users|Documents and Settings|Documents|Desktop|Downloads|AppData|Temp|tmp|home|var|private|Volumes)(?:[\\/]|$)/i;

export function normalizeTextureStem(rawName) {
  const leaf = (String(rawName ?? "").trim().split(/[\\/]/).pop() ?? "").trim();
  if (!leaf) return "";
  return leaf.replace(/\.[^.]*$/, "").trim().toUpperCase();
}

export function sanitizeAuthoredTexturePath(rawToken) {
  const cleaned = String(rawToken ?? "")
    .trim()
    .replace(/^["']+|["']+$/g, "")
    .trim();
  if (!cleaned) return { stem: "", fileName: "", hintPath: "" };

  const normalizedSlashes = cleaned.replace(/\//g, "\\");
  const segments = normalizedSlashes.split(/\\+/).filter(Boolean);
  const rawLeaf = segments.at(-1) ?? "";
  const stem = rawLeaf.replace(/\.[^.]*$/, "").trim().toUpperCase();
  if (!stem) return { stem: "", fileName: "", hintPath: "" };

  const baseWithoutExt = rawLeaf.replace(/\.[^.]*$/, "").trim();
  const safeBase = /^[\x20-\x7e]+$/.test(baseWithoutExt) && !/[\\/:*?"<>|]/.test(baseWithoutExt)
    ? baseWithoutExt
    : stem;
  const fileName = `${safeBase}.bmp`;

  // Never surface drive letters, parent traversals, or personal folder names.
  let hintSegments = [];
  const rootMatch = KNOWN_GAME_ROOT_RE.exec(normalizedSlashes);
  if (rootMatch) {
    const idx = segments.findIndex(seg => seg.toLowerCase() === rootMatch[1].toLowerCase());
    if (idx >= 0) hintSegments = segments.slice(idx);
  } else if (
    segments.length > 1 &&
    !/^[a-z]:$/i.test(segments[0]) &&
    !segments.includes("..") &&
    !MACHINE_SEGMENT_RE.test(normalizedSlashes)
  ) {
    hintSegments = segments.slice();
  }

  let hintPath = "";
  if (hintSegments.length > 1) {
    const folderParts = hintSegments
      .slice(0, -1)
      .filter(seg => seg && seg !== "." && seg !== ".." && /^[\x20-\x7e]+$/.test(seg) && !/[:*?"<>|]/.test(seg));
    if (folderParts.length) {
      hintPath = `${folderParts.join("\\")}\\${fileName}`;
    }
  }

  return { stem, fileName, hintPath };
}

export function extractLnzAuthoredTexturePaths(lines) {
  const map = new Map();
  for (const raw of lines ?? []) {
    const stripped = String(raw ?? "").split(";")[0].trim();
    if (!stripped) continue;
    const token = stripped.split(/[\s,]+/)[0] ?? "";
    if (!token) continue;
    const info = sanitizeAuthoredTexturePath(token);
    if (!info.stem) continue;
    const prev = map.get(info.stem);
    if (!prev || (!prev.hintPath && info.hintPath)) {
      map.set(info.stem, { fileName: info.fileName, hintPath: info.hintPath });
    }
  }
  return map;
}

const DEFAULT_FOLDER_LOWER = new Set([
  "resource\\textures",
  "textures",
  "art\\textures",
]);

function folderOfHintPath(hintPath) {
  if (!hintPath || !hintPath.includes("\\")) return "";
  return hintPath.slice(0, hintPath.lastIndexOf("\\"));
}

export function buildTextureDetailsList(entries) {
  const byStem = new Map();
  for (const item of entries ?? []) {
    if (!item) continue;
    const stem = normalizeTextureStem(item.stem || item.fileName || item.rawPath);
    if (!stem) continue;
    const parsed = item.rawPath ? sanitizeAuthoredTexturePath(item.rawPath) : null;
    const fileName = item.fileName || parsed?.fileName || `${stem}.bmp`;
    const hintPath = item.hintPath || parsed?.hintPath || "";
    const status = item.status || "bundled";
    const source = typeof item.source === "string" && item.source.trim() ? item.source.trim() : "";

    let rec = byStem.get(stem);
    if (!rec) {
      rec = {
        stem,
        fileName,
        hintPath,
        status,
        sources: source ? [source] : [],
      };
      byStem.set(stem, rec);
      continue;
    }
    if (!rec.hintPath && hintPath) rec.hintPath = hintPath;
    if (status === "missing") rec.status = "missing";
    else if (rec.status !== "missing" && (status === "uploaded" || status === "localFiles")) {
      rec.status = status;
    }
    if (source && !rec.sources.includes(source)) {
      rec.sources.push(source);
    }
  }

  return [...byStem.values()].sort((a, b) => {
    const aMissing = a.status === "missing" ? 0 : 1;
    const bMissing = b.status === "missing" ? 0 : 1;
    if (aMissing !== bMissing) return aMissing - bMissing;
    return a.stem.localeCompare(b.stem, "en");
  });
}

function formatSingleMissingItem(detail) {
  const name = detail.fileName || `${detail.stem}.bmp`;
  const qualifiers = [];
  const nonDefaultSources = (detail.sources ?? []).filter(
    s => s && s !== "coat" && s !== "appearance" && s !== "toy",
  );
  if (nonDefaultSources.length) {
    qualifiers.push(nonDefaultSources.join(", "));
  }
  const folder = folderOfHintPath(detail.hintPath);
  if (folder && !DEFAULT_FOLDER_LOWER.has(folder.toLowerCase())) {
    qualifiers.push(`in ${folder}`);
  }
  return qualifiers.length ? `${name} (${qualifiers.join("; ")})` : name;
}

export function formatMissingTexturesNotice({
  game = "petz",
  kind = "pet",
  breedName = "",
  needsCustomBreed = false,
  details = [],
} = {}) {
  const missing = (details ?? []).filter(d => d && d.status === "missing");
  if (!missing.length) return "";

  const previewLimit = 6;
  const shown = missing.slice(0, previewLimit).map(formatSingleMissingItem);
  const extraCount = missing.length - shown.length;
  const listText = extraCount > 0
    ? `${shown.join(", ")} (+${extraCount} more in Hex options)`
    : shown.join(", ");
  const noun = missing.length === 1 ? "Missing texture" : "Missing textures";

  if (game === "babyz") {
    return `${noun}: ${listText}. Check the download folder or your Babyz Resource\\Textures folder, then drop the .bmp ${missing.length === 1 ? "file" : "files"} here or add ${missing.length === 1 ? "it" : "them"} under Hex options → Textures… (or in Babyz File Manager → Textures).`;
  }
  if (game === "oddballz") {
    return `${noun}: ${listText}. Check the download folder or your Oddballz art\\textures folder, then drop the .bmp ${missing.length === 1 ? "file" : "files"} here or add ${missing.length === 1 ? "it" : "them"} under Hex options → Textures… (or in Oddballz File Manager → Textures).`;
  }
  if (needsCustomBreed && breedName && kind !== "toy") {
    return `${noun}: ${listText}. If ${missing.length === 1 ? "it is" : "they are"} packed inside the ${breedName} breed file, add that breed under Hex options → Breed…; otherwise check the download folder or Petz Resource\\Textures and add the .bmp ${missing.length === 1 ? "file" : "files"} under Hex options → Textures….`;
  }
  return `${noun}: ${listText}. Check the download folder or your Petz Resource\\Textures folder, then drop the .bmp ${missing.length === 1 ? "file" : "files"} here or add ${missing.length === 1 ? "it" : "them"} under Hex options → Textures… (or in Petz File Manager → Textures).`;
}

export function formatMissingPaletteNotice({ game = "petz", paletteName = "", kind = "pet" } = {}) {
  const clean = String(paletteName ?? "").trim().replace(/^.*[\\/]/, "");
  if (!clean) return "";
  const display = /\.(?:bmp|palette\.json|act)$/i.test(clean) ? clean : `${clean}.bmp`;
  const subject = kind === "toy"
    ? "item’s"
    : game === "babyz"
      ? "baby’s"
      : game === "oddballz"
        ? "creature’s"
        : "pet’s";
  return `Add ${display} under Hex options to use your ${subject} own colors (or install it in File Manager → Palettes).`;
}
