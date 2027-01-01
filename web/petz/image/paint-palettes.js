// Body-part paint systems (Oddballz Flavorizer ramps/patterns and Petz Paint Can
// bands/custom RGB ramps) and per-item 256-color BMP palette helpers for Image Maker.

import {
  PALETTE_FILE_LIMITS,
  PaletteFileError,
  isReframedPaletteJsonBytes,
  paletteFileName,
  readActPalette,
  readPaletteFile,
} from "../../shared/browser-palette-file.js";
import {
  NATIVE_COLOR_GROUP_COUNT,
  nativeCircleColor,
  nativeDefinitionColor,
} from "../color-state.js";
import { NATIVE_BASE_BODY_AREAS } from "../native-lnz-ball-groups.js";
import {
  NATIVE_TOY_COLOR_COUNT,
  isCustomToyColor,
  packToyPaint,
  toyPaintRamp,
} from "../toy-paint-color.js";
import { encodeLnzText } from "../editor/lnz-text.js";
import { inspectLnzFields, overrideColorIndex } from "../editor/lnz-fields.js";
import { looseColorTableIndex } from "../editor/preview-model.js";
import { previewDefinitions } from "../editor/saved-appearance.js";
import { ODDBALLZ_RAMPS } from "../../oddballz/raster.js";
import { oddballzShownPalette } from "../../oddballz/art.js";

export {
  NATIVE_TOY_COLOR_COUNT,
  PALETTE_FILE_LIMITS,
  PaletteFileError,
  isCustomToyColor,
  packToyPaint,
};

export const ODDBALLZ_RAMP_NAMES = Object.freeze([
  "White",
  "Gray",
  "Charcoal",
  "Dark Brown",
  "Yellow",
  "Orange",
  "Pink",
  "Red",
  "Magenta",
  "Olive Tan",
  "Emerald Green",
  "Royal Blue",
  "Lavender",
  "Peach",
  "Chestnut",
  "Navy Blue",
]);

const ODDBALLZ_PATTERN_LABELS = Object.freeze({
  ANT4: "Ants 1",
  ANT6: "Ants 2",
  ANT7: "Ants 3",
  BLUPURP: "Blue & Purple",
  COW2: "Cow Spots 1",
  COW3: "Cow Spots 2",
  DALMAT1: "Dalmatian 1",
  DALMAT2: "Dalmatian 2",
  ELFANT10: "Elephant Skin",
  FEATHERS: "Feathers",
  HAIR10: "Shaggy Hair",
  LAVA: "Lava",
  LEOPARD: "Leopard 1",
  LEOPARD2: "Leopard 2",
  PETRI: "Petri Dish",
  PLUSH: "Plush",
  POLKA1: "Polka Dots 1",
  POLKA3: "Polka Dots 2",
  POLKA12: "Polka Dots 3",
  POLKA15: "Polka Dots 4",
  PURP: "Purple Swirl",
  SNAKE1: "Snake Scales",
  SUEDE10: "Suede",
  TERRY_CL: "Terry Cloth",
});

export const PETZ_PAINT_BAND_NAMES = Object.freeze([
  "White",
  "Gray",
  "Black",
  "Cream",
  "Rust",
  "Orange",
  "Pink",
  "Red",
  "Dark Brown",
  "Gold",
  "Blue Gray",
  "Taupe",
  "Green",
  "Royal Blue",
  "Sky Blue",
  "Yellow",
  "Ice Blue",
  "Coral",
]);

function byteHex(value) {
  return (value & 255).toString(16).padStart(2, "0");
}

export function rgbToHex(r, g, b) {
  return `#${byteHex(r)}${byteHex(g)}${byteHex(b)}`;
}

export function parseHexRgbTuple(hex) {
  if (typeof hex !== "string" || !/^#[0-9a-f]{6}$/i.test(hex)) return null;
  const n = Number.parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export function paletteBgraToHex(bgra) {
  if (!(bgra instanceof Uint8Array) || bgra.length < 1024) {
    throw TypeError("Palette table requires 1024 BGRA bytes.");
  }
  return Array.from({ length: 256 }, (_, i) => {
    const at = i * 4;
    return rgbToHex(bgra[at + 2], bgra[at + 1], bgra[at]);
  });
}

export function paletteBgraToRgb768(bgra) {
  if (!(bgra instanceof Uint8Array) || bgra.length < 1024) {
    throw TypeError("Palette table requires 1024 BGRA bytes.");
  }
  const out = new Uint8Array(768);
  for (let i = 0; i < 256; i++) {
    const src = i * 4;
    const dst = i * 3;
    out[dst] = bgra[src + 2];
    out[dst + 1] = bgra[src + 1];
    out[dst + 2] = bgra[src];
  }
  return out;
}

export function paletteHexToRgbTable(hexPalette) {
  return Array.from({ length: 256 }, (_, index) => {
    const tuple = parseHexRgbTuple(hexPalette?.[index]);
    return tuple ?? [index, index, index];
  });
}

export function palettePreviewStops(hexPalette) {
  const sampleIndices = [12, 52, 72, 92, 112, 122, 132, 142];
  return sampleIndices.map(idx => hexPalette?.[idx] ?? "#808080");
}

export function buildOddballzPaintSwatches(rgb768) {
  const { first, length, count } = ODDBALLZ_RAMPS;
  return Object.freeze(
    Array.from({ length: count }, (_, selector) => {
      const stops = Array.from({ length }, (__, shade) => {
        const idx = first + selector * length + shade;
        const at = idx * 3;
        return rgbToHex(rgb768[at], rgb768[at + 1], rgb768[at + 2]);
      });
      return Object.freeze({
        selector,
        label: ODDBALLZ_RAMP_NAMES[selector] ?? `Color ${selector + 1}`,
        hex: stops[2],
        stops: Object.freeze(stops),
      });
    }),
  );
}

export function isPaletteCandidateFileName(fileName) {
  return /\.(?:bmp|palette\.json|act)$/i.test(String(fileName ?? "").trim());
}

export function parsePaletteBmpFile(bytes, fileName) {
  const leaf = (String(fileName ?? "").trim().split(/[\\/]/).pop() ?? "").trim();
  let name;
  let bgra;
  if (/\.act$/i.test(leaf)) {
    const stem = leaf.replace(/\.act$/i, "");
    name = paletteFileName(`${stem}.bmp`);
    bgra = readActPalette(bytes);
  } else if (isReframedPaletteJsonBytes(bytes)) {
    const normalized = /\.palette\.json$/i.test(leaf)
      ? leaf
      : `${leaf.replace(/\.json$/i, "") || "palette"}.palette.json`;
    name = paletteFileName(normalized);
    bgra = readPaletteFile(bytes);
  } else {
    name = paletteFileName(leaf);
    bgra = readPaletteFile(bytes);
  }
  const hex = paletteBgraToHex(bgra);
  const rgb768 = paletteBgraToRgb768(bgra);
  const oddballzRgb = oddballzShownPalette(bgra);
  return {
    name,
    bgra,
    hex,
    rgb768,
    oddballzRgb,
    previewStops: palettePreviewStops(hex),
    petzBands: buildPetzPaintSwatches(hex),
    oddballzRamps: buildOddballzPaintSwatches(oddballzRgb),
  };
}

export function formatOddballzPatternLabel(stem) {
  const upper = String(stem ?? "").trim().toUpperCase();
  if (ODDBALLZ_PATTERN_LABELS[upper]) return ODDBALLZ_PATTERN_LABELS[upper];
  return upper
    .split(/[_\s-]+/)
    .filter(Boolean)
    .map(part => part[0] + part.slice(1).toLowerCase())
    .join(" ") || "Pattern";
}

function disambiguatePartLabels(rawParts, fallbackPrefix = "Part") {
  const counts = new Map();
  for (const part of rawParts) {
    const label = part.label || `${fallbackPrefix} ${part.id}`;
    counts.set(label, (counts.get(label) ?? 0) + 1);
  }
  const seen = new Map();
  return rawParts.map(part => {
    const base = part.label || `${fallbackPrefix} ${part.id}`;
    if ((counts.get(base) ?? 0) <= 1) return { id: part.id, label: base };
    const next = (seen.get(base) ?? 0) + 1;
    seen.set(base, next);
    return { id: part.id, label: `${base} (${next})` };
  });
}

function summarizeOddballzAreaLabel(areaId, ballIndices, model, baseCount) {
  const regionHits = new Map();
  const bump = (name, weight = 1) => regionHits.set(name, (regionHits.get(name) ?? 0) + weight);
  const kb = model.keyBalls ?? {};

  for (const idx of ballIndices) {
    const anchor = idx < baseCount ? idx : (model.added[idx - baseCount]?.base ?? -1);
    const checkIdx = idx < baseCount ? idx : idx;
    let matched = false;

    if (idx === kb.head) {
      bump("Head", 4);
      matched = true;
    }
    if (idx === kb.chin || idx === kb.jaw || idx === kb.tongue1 || idx === kb.tongue2) {
      bump("Chin & jaw", 3);
      matched = true;
    }
    if (idx === kb.chest || idx === kb.neck || idx === kb.butt) {
      bump("Body", 3);
      matched = true;
    }

    const rArm = Boolean(model.limbs?.[0]?.[checkIdx] || (anchor >= 0 && model.limbs?.[0]?.[anchor]));
    const lArm = Boolean(model.limbs?.[1]?.[checkIdx] || (anchor >= 0 && model.limbs?.[1]?.[anchor]));
    const rLeg = Boolean(model.limbs?.[2]?.[checkIdx] || (anchor >= 0 && model.limbs?.[2]?.[anchor]));
    const lLeg = Boolean(model.limbs?.[3]?.[checkIdx] || (anchor >= 0 && model.limbs?.[3]?.[anchor]));
    const rHand = Boolean(model.limbs?.[4]?.[checkIdx] || (anchor >= 0 && model.limbs?.[4]?.[anchor]));
    const lHand = Boolean(model.limbs?.[5]?.[checkIdx] || (anchor >= 0 && model.limbs?.[5]?.[anchor]));
    const rFoot = Boolean(model.limbs?.[6]?.[checkIdx] || (anchor >= 0 && model.limbs?.[6]?.[anchor]));
    const lFoot = Boolean(model.limbs?.[7]?.[checkIdx] || (anchor >= 0 && model.limbs?.[7]?.[anchor]));
    const inHead = Boolean(model.limbs?.[8]?.[checkIdx] || (anchor >= 0 && model.limbs?.[8]?.[anchor]));

    if (rHand || lHand) {
      bump(rHand && !lHand ? "Right hand" : lHand && !rHand ? "Left hand" : "Hands", 2);
      matched = true;
    } else if (rArm || lArm) {
      bump(rArm && !lArm ? "Right arm" : lArm && !rArm ? "Left arm" : "Arms", 2);
      matched = true;
    }

    if (rFoot || lFoot) {
      bump(rFoot && !lFoot ? "Right foot" : lFoot && !rFoot ? "Left foot" : "Feet", 2);
      matched = true;
    } else if (rLeg || lLeg) {
      bump(rLeg && !lLeg ? "Right leg" : lLeg && !rLeg ? "Left leg" : "Legs", 2);
      matched = true;
    }

    if (inHead && idx !== kb.head) {
      bump(idx >= baseCount ? "Head details" : "Head & ears", 2);
      matched = true;
    }

    const baseProbe = idx < baseCount ? idx : anchor;
    if (!matched) {
      if (baseProbe >= 43 && baseProbe <= 48) bump("Tail", 3);
      else if (baseProbe >= 0 && baseProbe <= 8) bump("Body", 2);
      else bump("Details", 1);
    }
  }

  // Merge left+right pairs when both appear in the same area.
  for (const [left, right, plural] of [
    ["Left hand", "Right hand", "Hands"],
    ["Left arm", "Right arm", "Arms"],
    ["Left foot", "Right foot", "Feet"],
    ["Left leg", "Right leg", "Legs"],
  ]) {
    if (regionHits.has(left) && regionHits.has(right)) {
      bump(plural, regionHits.get(left) + regionHits.get(right));
      regionHits.delete(left);
      regionHits.delete(right);
    }
  }
  if (regionHits.has("Head") && regionHits.has("Head & ears")) {
    bump("Head", regionHits.get("Head & ears"));
    regionHits.delete("Head & ears");
  }

  const ranked = [...regionHits.entries()].sort((a, b) => b[1] - a[1]);
  if (!ranked.length) return `Area ${areaId + 1}`;
  if (ranked.length === 1 || ranked[0][1] >= ranked[1][1] * 2.5) {
    return ranked[0][0];
  }
  const first = ranked[0][0];
  const second = ranked[1][0];
  if (first.includes("&") || second.includes("&")) return first;
  return `${first} & ${second.toLowerCase()}`;
}

export function inspectOddballzPaintConfig(model, baseBallCount, rgb768, patternStems = []) {
  const { count } = ODDBALLZ_RAMPS;
  const ramps = buildOddballzPaintSwatches(rgb768);

  const patterns = patternStems.map((stem, index) => Object.freeze({
    selector: count + index,
    stem,
    label: formatOddballzPatternLabel(stem),
  }));

  const excluded = new Set([
    ...(model.eyes ?? []),
    ...(model.irises ?? []),
    model.keyBalls?.nose,
    model.keyBalls?.nostril1,
    model.keyBalls?.nostril2,
  ].filter(v => Number.isInteger(v) && v >= 0));

  const ballsByArea = new Map();
  for (let i = 0; i < baseBallCount; i++) {
    if (model.omitted?.[i] || excluded.has(i)) continue;
    const area = model.areas?.[i] ?? -1;
    if (area < 0) continue;
    if (!ballsByArea.has(area)) ballsByArea.set(area, []);
    ballsByArea.get(area).push(i);
  }
  for (let j = 0; j < (model.added?.length ?? 0); j++) {
    const row = model.added[j];
    if (!row || row.group !== 0) continue;
    const idx = baseBallCount + j;
    if (excluded.has(idx)) continue;
    const area = row.area ?? -1;
    if (area < 0) continue;
    if (!ballsByArea.has(area)) ballsByArea.set(area, []);
    ballsByArea.get(area).push(idx);
  }

  const rawParts = [...ballsByArea.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([area, indices]) => ({
      id: area,
      label: summarizeOddballzAreaLabel(area, indices, model, baseBallCount),
    }));

  return Object.freeze({
    mode: "oddballz",
    parts: Object.freeze(disambiguatePartLabels(rawParts, "Area").map(p => Object.freeze(p))),
    ramps: Object.freeze(ramps),
    patterns: Object.freeze(patterns),
  });
}

export function buildPetzPaintSwatches(hexPalette) {
  return Object.freeze(
    Array.from({ length: NATIVE_TOY_COLOR_COUNT }, (_, band) => {
      const stops = Array.from({ length: 10 }, (__, shade) => hexPalette?.[10 + band * 10 + shade] ?? "#808080");
      return Object.freeze({
        band,
        label: PETZ_PAINT_BAND_NAMES[band] ?? `Color ${band + 1}`,
        hex: stops[2],
        stops: Object.freeze(stops),
      });
    }),
  );
}

const PETZ_CATEGORY_LABELS = Object.freeze({
  1: "Body",
  2: "Right hind leg",
  3: "Left hind leg",
  4: "Right front paw",
  5: "Left front paw",
  6: "Right hind paw",
  7: "Left hind paw",
  8: "Head",
  9: "Right front leg",
  10: "Left front leg",
  11: "Right ear",
  12: "Left ear",
  13: "Tail",
  15: "Snout & jowls",
  17: "Right brow",
  18: "Left brow",
});

function summarizePetzGroupLabel(groupId, categories, paintMarkCount) {
  if (!categories.length) {
    return paintMarkCount > 0 ? "Spots & markings" : `Group ${groupId + 1}`;
  }
  const counts = new Map();
  const bump = (name, weight = 1) => counts.set(name, (counts.get(name) ?? 0) + weight);
  for (const cat of categories) {
    const label = PETZ_CATEGORY_LABELS[cat];
    if (label) bump(label, 1);
  }

  for (const [a, b, merged] of [
    ["Right ear", "Left ear", "Ears"],
    ["Right brow", "Left brow", "Brows"],
    ["Right front paw", "Left front paw", "Front paws"],
    ["Right hind paw", "Left hind paw", "Hind paws"],
    ["Right front leg", "Left front leg", "Front legs"],
    ["Right hind leg", "Left hind leg", "Hind legs"],
  ]) {
    if (counts.has(a) && counts.has(b)) {
      bump(merged, counts.get(a) + counts.get(b));
      counts.delete(a);
      counts.delete(b);
    }
  }
  if (counts.has("Front paws") && counts.has("Hind paws")) {
    bump("Paws", counts.get("Front paws") + counts.get("Hind paws"));
    counts.delete("Front paws");
    counts.delete("Hind paws");
  }
  if (counts.has("Front legs") && counts.has("Hind legs")) {
    bump("Legs", counts.get("Front legs") + counts.get("Hind legs"));
    counts.delete("Front legs");
    counts.delete("Hind legs");
  }

  const ranked = [...counts.entries()].sort((a, b) => b[1] - a[1]);
  if (!ranked.length) return paintMarkCount > 0 ? "Spots & markings" : `Group ${groupId + 1}`;
  if (ranked.length === 1 || ranked[0][1] >= ranked[1][1] * 2.5) return ranked[0][0];
  const [first, second] = [ranked[0][0], ranked[1][0]];
  if (first.includes("&") || second.includes("&")) return first;
  return `${first} & ${second.toLowerCase()}`;
}

function extractPetzLnzGroupMembership(lnzText, species, seed = 1) {
  const fields = inspectLnzFields(encodeLnzText(lnzText), { loose: true, seed });
  const baseRows = fields.sections.get("ballz info") ?? [];
  const addRows = fields.sections.get("add ball") ?? [];
  const paintRows = fields.sections.get("paint ballz") ?? [];
  const whiskerRows = fields.sections.get("whiskers") ?? [];
  const omitRows = fields.sections.get("omissions") ?? [];
  const eyeRows = fields.sections.get("eyes") ?? [];
  const overrideRows = fields.sections.get("color info override") ?? [];
  const lidRows = fields.sections.get("256 eyelid color") ?? [];

  const baseCount = baseRows.length;
  const baseAreas = NATIVE_BASE_BODY_AREAS[species] ?? NATIVE_BASE_BODY_AREAS.dog;

  const whiskerTips = new Set();
  for (const { tokens } of whiskerRows) {
    if (tokens.length < 2) continue;
    if (tokens[0].value === tokens[1].value) break;
    whiskerTips.add(Math.trunc(tokens[1].value));
  }

  const omitted = new Set();
  for (const { tokens } of omitRows) {
    if (tokens.length) omitted.add(Math.trunc(tokens[0].value));
  }

  const eyeBalls = new Set();
  for (const { tokens } of eyeRows.slice(0, 2)) {
    for (const tok of tokens.slice(0, 2)) eyeBalls.add(Math.trunc(tok.value));
  }

  const colorOverrides = new Map();
  for (const { tokens } of overrideRows) {
    if (tokens.length >= 2) {
      colorOverrides.set(Math.trunc(tokens[0].value), overrideColorIndex(Math.trunc(tokens[1].value)));
    }
  }

  const ballEntries = [];
  for (let i = 0; i < baseCount; i++) {
    const tokens = baseRows[i]?.tokens ?? [];
    const rawColor = Math.trunc(tokens[0]?.value ?? 248);
    const group = Math.trunc(tokens[6]?.value ?? -1);
    const category = baseAreas[i] ?? 0;
    const origColor = colorOverrides.has(i)
      ? colorOverrides.get(i)
      : (rawColor >= 0 && rawColor < 256 ? nativeDefinitionColor(rawColor) : looseColorTableIndex(rawColor));
    ballEntries.push({
      index: i,
      group: group >= 0 && group < NATIVE_COLOR_GROUP_COUNT ? group : -1,
      category,
      origColor,
      paintable: !whiskerTips.has(i) && !eyeBalls.has(i) && category !== 19 && category !== 20,
      visible: !omitted.has(i),
    });
  }

  for (let j = 0; j < addRows.length; j++) {
    const index = baseCount + j;
    const tokens = addRows[j]?.tokens ?? [];
    const parent = Math.trunc(tokens[0]?.value ?? -1);
    const rawColor = Math.trunc(tokens[4]?.value ?? 248);
    let category = Math.trunc(tokens[10]?.value ?? 0);
    if (category === 0 && parent >= 0 && parent < ballEntries.length) {
      category = ballEntries[parent].category;
    }
    const group = Math.trunc(tokens[11]?.value ?? -1);
    const addGroup = Math.trunc(tokens[12]?.value ?? 0);
    const origColor = colorOverrides.has(index)
      ? colorOverrides.get(index)
      : (rawColor >= 0 && rawColor < 256 ? nativeDefinitionColor(rawColor) : looseColorTableIndex(rawColor));
    ballEntries.push({
      index,
      group: group >= 0 && group < NATIVE_COLOR_GROUP_COUNT ? group : -1,
      category,
      origColor,
      paintable: !whiskerTips.has(index) && category !== 19 && category !== 20,
      visible: !omitted.has(index) && addGroup === 0,
    });
  }

  const paintGroupCounts = new Int32Array(NATIVE_COLOR_GROUP_COUNT);
  for (const { tokens } of paintRows) {
    const group = Math.trunc(tokens[9]?.value ?? -1);
    if (group >= 0 && group < NATIVE_COLOR_GROUP_COUNT) paintGroupCounts[group]++;
  }

  const rawLidGroup = lidRows[0]?.tokens?.[1]?.value;
  const eyelidGroup = Number.isFinite(rawLidGroup) && Math.trunc(rawLidGroup) >= 0 && Math.trunc(rawLidGroup) < NATIVE_COLOR_GROUP_COUNT
    ? Math.trunc(rawLidGroup)
    : -1;

  return { ballEntries, paintGroupCounts, eyelidGroup };
}

export function inspectPetzPaintConfig(adultText, species, furSeed, hexPalette) {
  const { ballEntries, paintGroupCounts } = extractPetzLnzGroupMembership(adultText, species, furSeed);
  const categoriesByGroup = new Map();
  for (const entry of ballEntries) {
    if (!entry.paintable || entry.group < 0) continue;
    if (!categoriesByGroup.has(entry.group)) categoriesByGroup.set(entry.group, []);
    if (entry.visible && entry.category > 0) categoriesByGroup.get(entry.group).push(entry.category);
  }
  for (let g = 0; g < NATIVE_COLOR_GROUP_COUNT; g++) {
    if (paintGroupCounts[g] > 0 && !categoriesByGroup.has(g)) {
      categoriesByGroup.set(g, []);
    }
  }

  const rawParts = [...categoriesByGroup.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([group, cats]) => ({
      id: group,
      label: summarizePetzGroupLabel(group, cats, paintGroupCounts[group]),
    }));

  return Object.freeze({
    mode: "petz",
    supportsCustomRgb: true,
    parts: Object.freeze(disambiguatePartLabels(rawParts, "Group").map(p => Object.freeze(p))),
    bands: buildPetzPaintSwatches(hexPalette),
  });
}

function nearestShadedPaletteIndex(hexPalette, r, g, b) {
  let bestDist = Infinity;
  let chosen = 12;
  for (let i = 10; i < 150; i++) {
    const rgb = parseHexRgbTuple(hexPalette?.[i]);
    if (!rgb) continue;
    const dr = rgb[0] - r;
    const dg = rgb[1] - g;
    const db = rgb[2] - b;
    const dist = dr * dr + dg * dg + db * db;
    if (dist < bestDist) {
      bestDist = dist;
      chosen = i;
    }
  }
  return chosen;
}

function buildCustomRampPalette(baseHexPalette, start, packedColor) {
  const ramp = toyPaintRamp(packedColor);
  const next = baseHexPalette.slice();
  for (let s = 0; s < 10; s++) {
    const at = s * 4;
    next[start + s] = rgbToHex(ramp[at + 2], ramp[at + 1], ramp[at]);
  }
  return next;
}

function normalizePetzGroupChoice(rawChoice, baseHexPalette) {
  if (rawChoice === null || rawChoice === undefined || rawChoice === "" || rawChoice === "default") {
    return null;
  }
  if (typeof rawChoice === "string" && /^#[0-9a-f]{6}$/i.test(rawChoice)) {
    const rgb = parseHexRgbTuple(rawChoice);
    const packed = packToyPaint(rgb);
    const groupColor = nearestShadedPaletteIndex(baseHexPalette, rgb[0], rgb[1], rgb[2]);
    const start = groupColor - (groupColor % 10);
    return {
      groupColor,
      start,
      customHex: rawChoice.toLowerCase(),
      customPalette: buildCustomRampPalette(baseHexPalette, start, packed),
    };
  }
  const num = Number(rawChoice);
  if (Number.isInteger(num) && isCustomToyColor(num)) {
    const r = (num >> 16) & 255;
    const g = (num >> 8) & 255;
    const b = num & 255;
    const groupColor = nearestShadedPaletteIndex(baseHexPalette, r, g, b);
    const start = groupColor - (groupColor % 10);
    return {
      groupColor,
      start,
      customHex: rgbToHex(r, g, b),
      customPalette: buildCustomRampPalette(baseHexPalette, start, num),
    };
  }
  if (Number.isInteger(num) && num >= 0 && num < NATIVE_TOY_COLOR_COUNT) {
    const groupColor = 12 + 10 * num;
    return {
      groupColor,
      start: 10 + 10 * num,
      customHex: null,
      customPalette: null,
    };
  }
  return null;
}

export function serializePetzBodyPaintKey(rawPaint) {
  const groups = rawPaint?.groups;
  if (!groups || typeof groups !== "object") return "";
  const pairs = [];
  for (let g = 0; g < NATIVE_COLOR_GROUP_COUNT; g++) {
    const v = groups[g] ?? groups[String(g)];
    if (v === undefined || v === null || v === "" || v === "default") continue;
    pairs.push(`${g}:${String(v).toLowerCase()}`);
  }
  return pairs.join(",");
}

// Apply Reframed Paint Can group selections onto a Petz { adult, juvenile } appearance.
export function applyPetzPaintToAppearance(appearance, rawPaint, activePetPaletteHex) {
  const groupsInput = rawPaint?.groups;
  if (!groupsInput || typeof groupsInput !== "object") {
    return { appearance, customPaint: null };
  }

  const chosenByGroup = new Map();
  for (let g = 0; g < NATIVE_COLOR_GROUP_COUNT; g++) {
    const raw = groupsInput[g] ?? groupsInput[String(g)];
    const parsed = normalizePetzGroupChoice(raw, activePetPaletteHex);
    if (parsed) chosenByGroup.set(g, parsed);
  }
  if (!chosenByGroup.size) {
    return { appearance, customPaint: null };
  }

  const paintStage = lnzText => {
    const { ballEntries, eyelidGroup } = extractPetzLnzGroupMembership(
      lnzText,
      appearance.species,
      appearance.furSeed,
    );
    const ballColors = new Map();
    const ballCustomPalettes = new Map();
    const groupColors = Array(NATIVE_COLOR_GROUP_COUNT).fill(-1);
    const groupCustomPalettes = new Map();

    for (const [group, choice] of chosenByGroup) {
      groupColors[group] = choice.groupColor;
      if (choice.customPalette) groupCustomPalettes.set(group, choice.customPalette);
    }

    for (const entry of ballEntries) {
      if (!entry.paintable || !chosenByGroup.has(entry.group)) continue;
      const choice = chosenByGroup.get(entry.group);
      const shade = entry.origColor >= 10 && entry.origColor < 150 ? (entry.origColor - 10) % 10 : 2;
      const value = Math.max(choice.start, Math.min(choice.start + 9, choice.groupColor + shade - 2));
      ballColors.set(entry.index, value);
      if (choice.customPalette) {
        ballCustomPalettes.set(entry.index, choice.customPalette);
      }
    }

    const eyelidOverride = eyelidGroup >= 0 && chosenByGroup.has(eyelidGroup)
      ? chosenByGroup.get(eyelidGroup).groupColor
      : null;
    const eyelidPalette = eyelidGroup >= 0 && groupCustomPalettes.has(eyelidGroup)
      ? groupCustomPalettes.get(eyelidGroup)
      : null;

    return {
      ballColors,
      groupColors,
      eyelidOverride,
      paintedBalls: new Set(ballColors.keys()),
      ballCustomPalettes,
      groupCustomPalettes,
      eyelidPalette,
    };
  };

  const adultStage = paintStage(appearance.adult);
  const juvStage = appearance.juvenile === appearance.adult
    ? adultStage
    : paintStage(appearance.juvenile);

  const adultRewritten = previewDefinitions({
    appearance: {
      ballColors: adultStage.ballColors,
      groupColors: adultStage.groupColors,
      eyelidOverride: adultStage.eyelidOverride,
      adult: { text: appearance.adult },
      juvenile: { text: appearance.adult },
    },
  }, { loose: true, seed: appearance.furSeed }).adult;

  const juvenileRewritten = appearance.juvenile === appearance.adult
    ? adultRewritten
    : previewDefinitions({
      appearance: {
        ballColors: juvStage.ballColors,
        groupColors: juvStage.groupColors,
        eyelidOverride: juvStage.eyelidOverride,
        adult: { text: appearance.juvenile },
        juvenile: { text: appearance.juvenile },
      },
    }, { loose: true, seed: appearance.furSeed }).adult;

  const hasCustom = adultStage.groupCustomPalettes.size > 0;
  return {
    appearance: {
      ...appearance,
      adult: adultRewritten,
      juvenile: juvenileRewritten,
    },
    customPaint: hasCustom
      ? {
        paintedBalls: adultStage.paintedBalls,
        ballPalettes: adultStage.ballCustomPalettes,
        groupPalettes: adultStage.groupCustomPalettes,
        eyelidPalette: adultStage.eyelidPalette,
      }
      : null,
  };
}

// Build combined per-part palette routing (native-pet-palettes.js drawParts)
// across Custom RGB Paint Can groups and per-garment Clothes palettes, isolating
// shared texture slots so each part remaps against its own 256-color table.
export function isolatePartPaletteTextures(bodyModel, textureSources, {
  customPaint = null,
  clothingPalettes = null,
} = {}) {
  const ballPalettes = new Map();
  const linePalettes = new Map();
  const lineEdgePalettes = new Map();
  const paintballPalettes = new Map();
  const texturePalettes = new Map();
  const paintedBalls = new Set(customPaint?.paintedBalls ?? []);
  let eyelidPalette = customPaint?.eyelidPalette ?? null;

  if (customPaint?.ballPalettes) {
    for (const [idx, pal] of customPaint.ballPalettes) ballPalettes.set(idx, pal);
  }

  if (clothingPalettes) {
    // Clothing overrides underlying painted fur balls (native-pet-palettes.js worn -> paintParts).
    for (const coveredIdx of clothingPalettes.coveredBalls ?? []) {
      ballPalettes.delete(coveredIdx);
      paintedBalls.delete(coveredIdx);
    }
    for (const [idx, pal] of clothingPalettes.balls ?? []) {
      if (pal) ballPalettes.set(idx, pal);
    }
    for (const [idx, pal] of clothingPalettes.lines ?? []) {
      if (pal) {
        linePalettes.set(idx, pal);
        lineEdgePalettes.set(idx, pal);
      }
    }
    for (const [idx, pal] of clothingPalettes.paintballs ?? []) {
      if (pal) paintballPalettes.set(idx, pal);
    }
    for (const [texIdx, pal] of clothingPalettes.textures ?? []) {
      if (pal) texturePalettes.set(texIdx, pal);
    }
  }

  const hasAny =
    ballPalettes.size > 0 ||
    linePalettes.size > 0 ||
    paintballPalettes.size > 0 ||
    texturePalettes.size > 0 ||
    Boolean(customPaint?.groupPalettes?.size) ||
    Boolean(eyelidPalette);
  if (!hasAny) return { bodyModel, partPalettes: null };

  // Propagate ball palettes to lines that lack explicit garment palette assignments
  // (native-pet-palettes.js lines 118-126).
  const lines = bodyModel.lines.map((line, lineIdx) => {
    let linePal = linePalettes.get(lineIdx) ?? null;
    if (!linePal) {
      if (line.colorIndex < 0 || paintedBalls.has(line.start) || paintedBalls.has(line.end)) {
        const owner = line.colorIndex === -1 ? line.start : line.end;
        linePal = ballPalettes.get(owner) ?? null;
      } else {
        const aPal = ballPalettes.get(line.start) ?? null;
        const bPal = ballPalettes.get(line.end) ?? null;
        if (aPal && aPal === bPal) linePal = aPal;
      }
      if (linePal) linePalettes.set(lineIdx, linePal);
    }
    const edgePal = lineEdgePalettes.get(lineIdx);
    if (!edgePal) return line;
    const resolveEdge = rawIdx => {
      if (rawIdx === undefined || rawIdx < 0) return null;
      const mapped = rawIdx < 256 ? nativeDefinitionColor(rawIdx) : looseColorTableIndex(rawIdx, edgePal.length);
      return edgePal[mapped < edgePal.length ? mapped : 0] ?? edgePal[0];
    };
    return {
      ...line,
      ...(line.rawLeftColor !== undefined ? { leftColor: resolveEdge(line.rawLeftColor) } : {}),
      ...(line.rawRightColor !== undefined ? { rightColor: resolveEdge(line.rawRightColor) } : {}),
    };
  });

  // Ensure any pet coat texture shared between un-overridden balls and Custom RGB
  // painted balls gets a dedicated textureSources slot per palette.
  let nextTexIndex = 0;
  for (const key of textureSources.keys()) if (key >= nextTexIndex) nextTexIndex = key + 1;
  const clonedTexByKey = new Map();
  const paletteIds = new WeakMap();
  let nextPalId = 1;
  const idOfPal = pal => {
    if (!paletteIds.has(pal)) paletteIds.set(pal, nextPalId++);
    return paletteIds.get(pal);
  };
  const assignIsolatedTexture = (texIdx, pal) => {
    if (texIdx < 0 || !pal || !textureSources.has(texIdx)) return texIdx;
    if (texturePalettes.get(texIdx) === pal) return texIdx;
    const cKey = `${texIdx}:${idOfPal(pal)}`;
    if (clonedTexByKey.has(cKey)) return clonedTexByKey.get(cKey);
    const tile = textureSources.get(texIdx);
    const newIdx = nextTexIndex++;
    textureSources.set(newIdx, tile);
    texturePalettes.set(newIdx, pal);
    clonedTexByKey.set(cKey, newIdx);
    return newIdx;
  };

  const balls = bodyModel.balls.map((ball, idx) => {
    const pal = ballPalettes.get(idx);
    if (!pal) return ball;
    const tex = assignIsolatedTexture(ball.texture, pal);
    const color = pal[nativeCircleColor(ball.colorIndex)] ?? ball.color;
    let outlineColor = ball.outlineColor;
    if (ball.outline !== -1 && ball.outline !== -3 && Number.isInteger(ball.outlineColorIndex)) {
      if (ball.outlineColorIndex === -1) outlineColor = pal[0];
      else {
        const mapped = ball.outlineColorIndex >= 0 && ball.outlineColorIndex < 256
          ? nativeCircleColor(nativeDefinitionColor(ball.outlineColorIndex))
          : looseColorTableIndex(ball.outlineColorIndex, pal.length);
        outlineColor = pal[mapped] ?? pal[0];
      }
    }
    return { ...ball, color, outlineColor, texture: tex };
  });

  const paintballs = (bodyModel.paintballs ?? []).map((mark, markIdx) => {
    let pal = paintballPalettes.get(markIdx) ?? null;
    if (!pal && mark.colorGroup >= 0 && customPaint?.groupPalettes?.has(mark.colorGroup)) {
      pal = customPaint.groupPalettes.get(mark.colorGroup);
    }
    if (!pal) pal = ballPalettes.get(mark.ball) ?? null;
    if (!pal) return mark;
    paintballPalettes.set(markIdx, pal);
    const tex = assignIsolatedTexture(mark.texture, pal);
    let outlineColor = mark.outlineColor;
    if (![-1, -3, -4].includes(mark.outline) && Number.isInteger(mark.outlineColorIndex) && mark.outlineColorIndex !== -1) {
      const mapped = mark.outlineColorIndex >= 0 && mark.outlineColorIndex < 256
        ? nativeCircleColor(nativeDefinitionColor(mark.outlineColorIndex))
        : looseColorTableIndex(mark.outlineColorIndex, pal.length);
      outlineColor = pal[mapped] ?? pal[0];
    }
    return { ...mark, outlineColor, texture: tex };
  });

  const eyes = eyelidPalette && bodyModel.eyes
    ? {
      ...bodyModel.eyes,
      lidColor: eyelidPalette[nativeCircleColor(bodyModel.eyes.colorIndex)] ?? bodyModel.eyes.lidColor,
    }
    : bodyModel.eyes;

  return {
    bodyModel: {
      ...bodyModel,
      balls,
      lines,
      paintballs,
      ...(eyes ? { eyes } : {}),
    },
    partPalettes: {
      balls: ballPalettes,
      lines: linePalettes,
      paintballs: paintballPalettes,
      textures: texturePalettes,
      eyelidPalette,
    },
  };
}

// Rewrite shaded material colors in place after prepareNativeShading for any
// balls, lines, paintballs, or eyelids assigned a per-part palette.
export function applyPartPalettesToShadedModel(shadedModel, partPalettes) {
  if (!partPalettes) return shadedModel;
  const frames = shadedModel.nativeShading?.frames;
  if (!Array.isArray(frames)) return shadedModel;

  const remappedFrames = frames.map(material => {
    const balls = partPalettes.balls.size
      ? material.balls.map((ball, idx) => {
        const pal = partPalettes.balls.get(idx);
        if (!pal) return ball;
        const resolvedIdx = nativeCircleColor(ball.colorIndex);
        return { ...ball, color: pal[resolvedIdx] ?? ball.color };
      })
      : material.balls;

    const lines = partPalettes.lines.size
      ? material.lines.map((line, idx) => {
        const pal = partPalettes.lines.get(idx);
        if (!pal) return line;
        const resolvedIdx = nativeCircleColor(line.textureColorIndex ?? line.colorIndex);
        return { ...line, color: pal[resolvedIdx] ?? line.color };
      })
      : material.lines;

    const paintballs = partPalettes.paintballs.size
      ? material.paintballs.map((mark, idx) => {
        const pal = partPalettes.paintballs.get(idx);
        if (!pal) return mark;
        const resolvedIdx = nativeCircleColor(mark.colorIndex);
        return { ...mark, color: pal[resolvedIdx] ?? mark.color };
      })
      : material.paintballs;

    return { ...material, balls, lines, paintballs };
  });

  return {
    ...shadedModel,
    ...(partPalettes.eyelidPalette && shadedModel.eyes
      ? {
        eyes: {
          ...shadedModel.eyes,
          lidColor: partPalettes.eyelidPalette[nativeCircleColor(shadedModel.eyes.colorIndex)] ?? shadedModel.eyes.lidColor,
        },
      }
      : {}),
    nativeShading: {
      ...shadedModel.nativeShading,
      frames: remappedFrames,
    },
  };
}

// Build per-part palette routing for a 3D Petz toy when Addballz uses a distinct palette
// from base Ballz (native-pet-palettes.js extra / drawParts for toyz).
export function build3dToyAddballzRouting(preparedClip, textureSources, addedPaletteHex) {
  const baseCount = preparedClip.baseBallCount;
  const totalCount = preparedClip.balls.length;
  if (!addedPaletteHex || totalCount <= baseCount) {
    return { preparedClip, partPalettes: null };
  }
  const balls = new Map();
  for (let i = baseCount; i < totalCount; i++) {
    balls.set(i, addedPaletteHex);
  }
  const paintballs = new Map();
  (preparedClip.paintballs ?? []).forEach((mark, idx) => {
    if (mark.ball >= baseCount) paintballs.set(idx, addedPaletteHex);
  });
  const lines = new Map();
  (preparedClip.lines ?? []).forEach((line, idx) => {
    if (line.start >= baseCount && line.end >= baseCount) lines.set(idx, addedPaletteHex);
  });
  return isolatePartPaletteTextures(preparedClip, textureSources, {
    clothingPalettes: {
      coveredBalls: new Set(),
      balls,
      lines,
      paintballs,
      textures: new Map(),
    },
  });
}

const BABYZ_CHEEK_NOSE_BASE_BALLS = new Set([8, 9, 82, 83, 84, 85, 86]);
const BABYZ_COMPACT_FOOT_BALLS = new Set([
  47, 48, 49, 50, 51, 52, 53, 54, 55, 56, 57, 58, 88, 89, 90, 91, 92, 93, 98, 99, 100, 101, 119,
]);

const BABYZ_CLOTH_CONFLICTS = Object.freeze({
  1: [1, 2, 3, 4, 5, 18, 19, 20],
  2: [1, 2, 3, 4, 5, 6, 18, 19, 20],
  3: [1, 2, 3, 4, 5, 6, 7, 18, 19, 20],
  4: [1, 2, 3, 4, 5, 6, 18, 19, 20],
  5: [1, 2, 3, 4, 5, 18, 19, 20],
  6: [2, 3, 4, 6],
  7: [3, 7],
  18: [1, 2, 3, 4, 5, 18],
  19: [1, 2, 3, 4, 5, 19],
  20: [1, 2, 3, 4, 5, 20],
});

export function babyzClothCategoryForKind(kind) {
  switch (kind) {
    case 1:
    case 2:
    case 3:
    case 4:
      return "onesies";
    case 5:
      return "pants";
    case 6:
      return "shirts";
    case 7:
      return "socks";
    case 8:
    case 9:
      return "hats";
    case 10:
    case 11:
    case 13:
    case 14:
    case 15:
    case 16:
      return "face";
    case 12:
      return "glasses";
    case 17:
    case 18:
    case 19:
    case 20:
      return "accessories";
    default:
      return "other";
  }
}

export function toggleBabyzWornGarment(wornIds, targetId, kindOf) {
  if (wornIds.includes(targetId)) {
    return wornIds.filter(id => id !== targetId);
  }
  const kind = kindOf(targetId);
  if (!Number.isInteger(kind) || kind < 1) {
    return [...wornIds, targetId];
  }
  const conflicts = new Set(BABYZ_CLOTH_CONFLICTS[kind] ?? [kind]);
  const kept = wornIds.filter(id => !conflicts.has(kindOf(id)));
  return [...kept, targetId];
}

export function extractBabyzPaintMembership(resolvedSections, parseLnzNumbers) {
  const baseRows = resolvedSections?.["ballz info"] ?? [];
  const addedRows = resolvedSections?.["add ball"] ?? [];
  const baseCount = baseRows.length;
  const omittedSet = new Set(
    (resolvedSections?.omissions ?? []).map(r => Math.trunc(parseLnzNumbers(r)[0] ?? -1)),
  );
  const keyBalls = (resolvedSections?.["key balls"] ?? []).map(r => Math.trunc(parseLnzNumbers(r)[0] ?? -1));
  const headKeyBall = keyBalls[0] >= 0 && keyBalls[0] < baseCount
    ? keyBalls[0]
    : (baseCount === 120 ? 63 : 0);

  const eyeRows = resolvedSections?.eyes ?? [];
  const eyeScleraSet = new Set();
  const irisSet = new Set();
  if (eyeRows.length >= 2) {
    for (const v of parseLnzNumbers(eyeRows[0]).slice(0, 2)) eyeScleraSet.add(Math.trunc(v));
    for (const v of parseLnzNumbers(eyeRows[1]).slice(0, 2)) irisSet.add(Math.trunc(v));
  }

  const clearTexSlots = new Set();
  const texRows = resolvedSections?.["texture list"] ?? [];
  texRows.forEach((row, idx) => {
    const token = String(row ?? "").trim().split(/\s+/)[0] ?? "";
    const stem = token.split(/[\\/]/).pop()?.replace(/\.[^.]+$/, "") ?? "";
    if (/^clear$/i.test(stem)) clearTexSlots.add(idx);
  });

  const range = (from, to) => Array.from({ length: to - from + 1 }, (_, i) => from + i);
  const ballPartByIndex = new Map();
  const cheekNoseBalls = new Set();
  const assignBalls = (partId, indices) => {
    for (const idx of indices) {
      if (idx >= 0 && idx < baseCount + addedRows.length && !eyeScleraSet.has(idx) && !irisSet.has(idx)) {
        ballPartByIndex.set(idx, partId);
      }
    }
  };

  const hairBalls = [];
  if (baseCount === 120) {
    for (const b of BABYZ_CHEEK_NOSE_BASE_BALLS) cheekNoseBalls.add(b);
    assignBalls("head", [
      7, 8, 9, 12, 13, 14, 15, 63,
      73, 74, 75, 76, 77, 78, 79, 80, 81, 82, 83, 84, 85, 86,
      96, 97, 108, 109, 110, 111, 112, 113, 114, 115,
    ]);
    assignBalls("ears", range(16, 29));
    assignBalls("brows", range(37, 46));
    assignBalls("body", [4, 10, 11, 66, 67, 70]);
    assignBalls("arms", [30, 31, 94, 95, 116, 117]);
    assignBalls("hands", [...range(47, 58), ...range(88, 93), ...range(98, 101)]);
    assignBalls("legs", [71, 72]);
    assignBalls("feet", [0, 1, 2, 3, 5, 6, 59, 60, 61, 62, 64, 65, ...range(102, 107)]);

    for (let slot = 0; slot < addedRows.length; slot++) {
      const idx = baseCount + slot;
      if (omittedSet.has(idx)) continue;
      const fields = parseLnzNumbers(addedRows[slot]).map(Math.trunc);
      if (fields.length < 13) continue;
      const parent = fields[0];
      const addGroup = fields[12];
      const texSlot = fields.length >= 14 ? fields[13] : -1;
      if (addGroup !== 0 || clearTexSlots.has(texSlot)) continue;
      if (parent >= 82 && parent <= 86) {
        cheekNoseBalls.add(idx);
        ballPartByIndex.set(idx, "head");
      } else if (idx >= 132 || parent === headKeyBall || ballPartByIndex.get(parent) === "head") {
        hairBalls.push(idx);
        ballPartByIndex.set(idx, "hair");
      }
    }
  } else {
    const headSet = new Set(
      (resolvedSections?.["head balls"] ?? []).map(r => Math.trunc(parseLnzNumbers(r)[0] ?? -1)),
    );
    if (baseCount === 12) cheekNoseBalls.add(8);
    for (let i = 0; i < baseCount; i++) {
      if (omittedSet.has(i) || eyeScleraSet.has(i) || irisSet.has(i)) continue;
      if (headSet.has(i) || i === headKeyBall) {
        ballPartByIndex.set(i, "head");
      } else if (BABYZ_COMPACT_FOOT_BALLS.has(i) || (baseCount === 12 && i === 11)) {
        ballPartByIndex.set(i, "hands");
      } else {
        ballPartByIndex.set(i, "body");
      }
    }
    for (let slot = 0; slot < addedRows.length; slot++) {
      const idx = baseCount + slot;
      if (omittedSet.has(idx)) continue;
      const fields = parseLnzNumbers(addedRows[slot]).map(Math.trunc);
      if (fields.length < 13) continue;
      const parent = fields[0];
      const addGroup = fields[12];
      const texSlot = fields.length >= 14 ? fields[13] : -1;
      if (addGroup !== 0 || clearTexSlots.has(texSlot)) continue;
      if (parent === headKeyBall || headSet.has(parent)) {
        hairBalls.push(idx);
        ballPartByIndex.set(idx, "hair");
      } else if (ballPartByIndex.has(parent)) {
        ballPartByIndex.set(idx, ballPartByIndex.get(parent));
      }
    }
  }

  let hasHairPaints = false;
  let hasCheekPaints = false;
  for (const rawPaint of resolvedSections?.["paint ballz"] ?? []) {
    const vals = parseLnzNumbers(rawPaint);
    if (vals.length < 9) continue;
    const ball = Math.trunc(vals[0]);
    const diameter = vals[1];
    const outline = Math.trunc(vals[8]);
    if (outline !== -1 || diameter <= 0 || diameter > 100) continue;
    if (ball === headKeyBall || ballPartByIndex.get(ball) === "hair") hasHairPaints = true;
    else if (cheekNoseBalls.has(ball)) hasCheekPaints = true;
  }

  const hasEyelids = Boolean(resolvedSections?.["256 eyelid color"]?.length);
  const hasEyelashes = Boolean(resolvedSections?.["eyelash info"]?.length);
  const hasPartBalls = id => {
    for (const [idx, partId] of ballPartByIndex) {
      if (partId === id && !omittedSet.has(idx)) return true;
    }
    return false;
  };

  const orderedDefs = [
    ["head", "Head & face", hasPartBalls("head")],
    ["ears", "Ears", hasPartBalls("ears")],
    ["hair", "Hair", hairBalls.length > 0 || hasHairPaints],
    ["brows", "Eyebrows & lashes", hasPartBalls("brows") || hasEyelashes],
    ["eyelids", "Eyelids", hasEyelids],
    ["irises", "Irises", irisSet.size > 0],
    ["cheeks", "Cheeks & freckles", hasCheekPaints],
    ["body", "Body", hasPartBalls("body")],
    ["arms", "Arms", hasPartBalls("arms")],
    ["hands", "Hands", hasPartBalls("hands")],
    ["legs", "Legs", hasPartBalls("legs")],
    ["feet", "Feet", hasPartBalls("feet")],
  ];
  const parts = orderedDefs
    .filter(([, , present]) => present)
    .map(([id, label]) => Object.freeze({ id, label }));

  return {
    baseCount,
    headKeyBall,
    eyeScleraSet,
    irisSet,
    cheekNoseBalls,
    ballPartByIndex,
    parts: Object.freeze(parts),
  };
}

export function inspectBabyzPaintConfig(resolvedSections, parseLnzNumbers, hexPalette) {
  const membership = extractBabyzPaintMembership(resolvedSections, parseLnzNumbers);
  return Object.freeze({
    mode: "babyz",
    supportsCustomRgb: true,
    parts: membership.parts,
    bands: buildPetzPaintSwatches(hexPalette),
  });
}

function normalizeBabyzPartChoice(rawChoice, baseHexPalette) {
  if (rawChoice === null || rawChoice === undefined || rawChoice === "" || rawChoice === "default") {
    return null;
  }
  if (typeof rawChoice === "string" && /^#[0-9a-f]{6}$/i.test(rawChoice)) {
    const rgb = parseHexRgbTuple(rawChoice);
    const packed = packToyPaint(rgb);
    const start = 20;
    return {
      key: rawChoice.toLowerCase(),
      start,
      midColor: start + 3,
      customHex: rawChoice.toLowerCase(),
      customPalette: buildCustomRampPalette(baseHexPalette, start, packed),
    };
  }
  const num = Number(rawChoice);
  if (Number.isInteger(num) && isCustomToyColor(num)) {
    const r = (num >> 16) & 255;
    const g = (num >> 8) & 255;
    const b = num & 255;
    const hex = rgbToHex(r, g, b);
    const start = 20;
    return {
      key: hex,
      start,
      midColor: start + 3,
      customHex: hex,
      customPalette: buildCustomRampPalette(baseHexPalette, start, num),
    };
  }
  if (Number.isInteger(num) && num >= 0 && num < NATIVE_TOY_COLOR_COUNT) {
    const start = 10 + 10 * num;
    return {
      key: String(num),
      start,
      midColor: start + 3,
      customHex: null,
      customPalette: null,
    };
  }
  return null;
}

export function serializeBabyzBodyPaintKey(rawPaint) {
  const groups = rawPaint?.groups;
  if (!groups || typeof groups !== "object") return "";
  const pairs = [];
  for (const key of Object.keys(groups).sort()) {
    const v = groups[key];
    if (v === undefined || v === null || v === "" || v === "default") continue;
    pairs.push(`${key}:${String(v).toLowerCase()}`);
  }
  return pairs.join(",");
}

function shadeOfPaletteColor(colorIndex, paletteHex) {
  if (colorIndex >= 10 && colorIndex < 190) {
    return (colorIndex - 10) % 10;
  }
  const rgb = parseHexRgbTuple(paletteHex?.[colorIndex]);
  if (!rgb) return 3;
  const lum = 0.299 * rgb[0] + 0.587 * rgb[1] + 0.114 * rgb[2];
  return Math.max(0, Math.min(9, Math.round((1 - lum / 255) * 9)));
}

export function applyBabyzBodyPaintToForm(baseForm, membership, rawPaint, activePaletteHex) {
  const groupsInput = rawPaint?.groups;
  if (!groupsInput || typeof groupsInput !== "object") return baseForm;

  const chosenByPart = new Map();
  for (const part of membership.parts) {
    const choice = normalizeBabyzPartChoice(groupsInput[part.id], activePaletteHex);
    if (choice) chosenByPart.set(part.id, choice);
  }
  if (!chosenByPart.size) return baseForm;

  const textures = baseForm.textures.slice();
  const isolatedTexCache = new Map();
  const remapTextureForChoice = (texIdx, choice) => {
    if (texIdx === null || texIdx === undefined || texIdx < 0 || texIdx >= textures.length) {
      return texIdx;
    }
    const cacheKey = `${texIdx}|${choice.key}`;
    if (isolatedTexCache.has(cacheKey)) return isolatedTexCache.get(cacheKey);
    const orig = textures[texIdx];
    const remappedColors = orig.colors.map(c =>
      c < 0 ? -1 : choice.start + shadeOfPaletteColor(c, activePaletteHex),
    );
    const nextIdx = textures.length;
    textures.push({
      ...orig,
      colors: remappedColors,
      ...(choice.customPalette ? { palette: choice.customPalette } : {}),
    });
    isolatedTexCache.set(cacheKey, nextIdx);
    return nextIdx;
  };

  const balls = baseForm.balls.map((ball, idx) => {
    if (membership.irisSet.has(idx)) {
      const irisChoice = chosenByPart.get("irises");
      if (!irisChoice) return ball;
      if (ball.outline >= 2 && ball.outlineColor >= 0) {
        const shade = shadeOfPaletteColor(ball.outlineColor, activePaletteHex);
        return {
          ...ball,
          outlineColor: irisChoice.start + shade,
          ...(irisChoice.customPalette ? { outlinePalette: irisChoice.customPalette } : {}),
        };
      }
      const shade = shadeOfPaletteColor(ball.fill, activePaletteHex);
      return {
        ...ball,
        fill: irisChoice.start + shade,
        ...(irisChoice.customPalette ? { palette: irisChoice.customPalette } : {}),
      };
    }

    const partId = membership.ballPartByIndex.get(idx);
    const choice = partId ? chosenByPart.get(partId) : null;
    if (!choice) return ball;
    const shade = shadeOfPaletteColor(ball.fill, activePaletteHex);
    const nextFill = choice.start + shade;
    const nextTex = ball.texture !== null ? remapTextureForChoice(ball.texture, choice) : null;
    const sameRampOutline =
      ball.outlineColor >= 10 &&
      ball.outlineColor < 190 &&
      ball.fill >= 10 &&
      ball.fill < 190 &&
      Math.floor((ball.outlineColor - 10) / 10) === Math.floor((ball.fill - 10) / 10);
    const nextOutlineColor = sameRampOutline
      ? choice.start + ((ball.outlineColor - 10) % 10)
      : ball.outlineColor;
    return {
      ...ball,
      fill: nextFill,
      outlineColor: nextOutlineColor,
      texture: nextTex,
      ...(choice.customPalette
        ? {
          palette: choice.customPalette,
          outlinePalette: sameRampOutline ? choice.customPalette : activePaletteHex,
        }
        : {}),
    };
  });

  const paintBalls = baseForm.paintBalls.map(paint => {
    let partId = null;
    if (paint.ball === membership.headKeyBall || membership.ballPartByIndex.get(paint.ball) === "hair") {
      partId = "hair";
    } else if (membership.cheekNoseBalls.has(paint.ball)) {
      partId = "cheeks";
    } else {
      partId = membership.ballPartByIndex.get(paint.ball) ?? null;
    }
    const choice = partId ? chosenByPart.get(partId) : null;
    if (!choice) return paint;
    const shade = shadeOfPaletteColor(paint.fill, activePaletteHex);
    return {
      ...paint,
      fill: choice.start + shade,
      texture: paint.texture !== null ? remapTextureForChoice(paint.texture, choice) : null,
      ...(choice.customPalette ? { palette: choice.customPalette } : {}),
    };
  });

  let lidColors = baseForm.lidColors ? { ...baseForm.lidColors } : null;
  const headChoice = chosenByPart.get("head");
  if (lidColors && headChoice && membership.headKeyBall >= 0 && membership.headKeyBall < balls.length) {
    const skinBall = balls[membership.headKeyBall];
    const skinPal = skinBall.palette ?? activePaletteHex;
    lidColors.skin = skinPal[skinBall.fill] ?? lidColors.skin;
  }
  const lidChoice = chosenByPart.get("eyelids");
  if (lidChoice) {
    const lidPal = lidChoice.customPalette ?? activePaletteHex;
    const skinFallback = membership.headKeyBall >= 0 && membership.headKeyBall < balls.length
      ? (balls[membership.headKeyBall].palette ?? activePaletteHex)[balls[membership.headKeyBall].fill]
      : activePaletteHex[43];
    lidColors = {
      ...(lidColors ?? { skin: skinFallback }),
      upper: lidPal[lidChoice.midColor] ?? lidPal[0],
    };
  }

  let eyelashes = baseForm.eyelashes;
  const browChoice = chosenByPart.get("brows");
  if (eyelashes && browChoice) {
    eyelashes = {
      ...eyelashes,
      color: browChoice.start + 7,
      ...(browChoice.customPalette ? { palette: browChoice.customPalette } : {}),
    };
  }

  return {
    ...baseForm,
    balls,
    paintBalls,
    textures,
    ...(lidColors ? { lidColors } : {}),
    ...(eyelashes ? { eyelashes } : {}),
  };
}
