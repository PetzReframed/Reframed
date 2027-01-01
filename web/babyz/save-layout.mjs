// PetzInfo::StreamOut (0x60135c), in the order documented in babyz/save-layout.md.
// Only a complete walk of both babies can authorize edits to variable-length records.
import {normalizePetzAngle} from "../shared/native-arithmetic.js";
import {validFamiliarToys} from "./adoption-tail.mjs";
import {hasDependentPortrait, readBabySaveParts} from "./save-copy.mjs";

const encoder = new TextEncoder();
const marker = encoder.encode("pfmagic1\0"), comments = encoder.encode("pfmagic3\0");
const textures = encoder.encode("[Texture List]"), cacheEnd = Uint8Array.of(0, 0xaa, 0xcc, 0xbb, 3);

// Linez::StreamOut (0x4ba42b) terminates the lengths and both brow lists with -1.
// The lash color is a direct palette index (ReallyLoadLinezFile, 0x4bead8).
function savedEyelashes(rows) {
  if (rows.length !== 6 || rows.some(row => !row.length) || rows.slice(1, 4).some(row => row.length !== 1)) return;
  const [lengths, [angle], [spacing], [color], left, right] = rows;
  for (const list of [lengths, left, right]) if (list.at(-1) === -1) list.pop();
  if (lengths.length === 1 || lengths.length > 30 || lengths.some(length => length < 0 || length > 100) ||
      Math.abs(angle) > 64 || spacing < 0 || spacing > 100 || color < -1 || color > 255 ||
      [left, right].some(list => list.length > 645 || list.some(ball => ball < 0 || ball >= 645))) return;
  return color < 0 || !lengths.length ? null : {lengths, angle, spacing, color, brows: [left, right]};
}

// ClothingInfo::GetType compares the case-sensitive names at 0x77c2a8.
// ClothingAdjustment::StreamOut writes one row per kind (0x442dce).
const clothingKinds = ["Diaper", "Coveralls", "Jumper", "Onesie", "Pants", "Shirt", "Socks", "Hat", "Hat2",
  "NoseThing", "NoseThing2", "Glasses", "EarringL", "EarringR", "EarringL2", "EarringR2", "Tail",
  "Bubble1", "Bubble2", "Bubble3"];

function savedClothingAdjustments(rows) {
  if (!rows?.length || rows.length > clothingKinds.length) return;
  const adjustments = {};
  for (const row of rows) {
    const [name, ...fields] = row.split(/\s*,\s*|\s+/, 6);
    const kind = clothingKinds.indexOf(name) + 1;
    if (!kind || row[name.length] === "," || adjustments[kind] || fields.length !== 4 ||
        !fields.slice(0, 3).every(value => /^[+-]?\d{1,3}$/.test(value)) ||
        !/^\+?(?:\d{1,3}(?:\.\d{0,12})?|\.\d{1,12})$/.test(fields[3])) return;
    // Bound the translation and multiplier like [Move] and [Default Scales].
    const values = fields.map(Number);
    if (values.slice(0, 3).some(value => Math.abs(value) > 96) || values[3] < .5 || values[3] > 1.5) return;
    adjustments[kind] = values;
  }
  return adjustments;
}

// ReallyLoadLinezFile (0x4bc6a5) reads seven single values and three pairs.
// BABYMASTER follows the numbers with captions, including "R / L eyelid height".
function savedHeadShot(rows) {
  if (rows?.length !== 10) return;
  const values = [];
  for (const [i, row] of rows.entries()) {
    const fields = row.replace(/\s+[A-Za-z(].*$/, "").split(/[,\s]+/);
    if (fields.length !== (i < 7 ? 1 : 2) || !fields.every(field => /^[+-]?\d{1,6}$/.test(field))) return;
    values.push(...fields.map(Number));
  }
  const [number, yaw, roll, tilt, turn, nod, cock, rightClosure, leftClosure, rightSlant, leftSlant, x, y] = values;
  if (number < 0 || [yaw, roll, tilt, turn, nod, cock, rightSlant, leftSlant, x, y].some(n => Math.abs(n) > 256) ||
      [rightClosure, leftClosure].some(n => n < 0 || n > 100)) return;
  // A full turn is 256. The renderer takes signed half-turns for the body and head only.
  return {number, yaw: normalizePetzAngle(yaw), roll: normalizePetzAngle(roll), tilt: normalizePetzAngle(tilt),
          head: [turn, nod, cock].map(normalizePetzAngle),
          lids: {rightClosure, leftClosure, rightSlant, leftSlant}, iris: [x, y]};
}

// Keep original slot numbers, even for textures the house cannot draw. Only a
// resource name is used to match a converted stock tile. Never open a saved path.
function savedLinez(cache, formOnly = false) {
  const balls = [], lids = [], names = [], modes = [], tiles = [], paint = [], added = [];
  const forms = [], lines = [], lashes = [], thinFat = [];
  const display = new Map();
  let rows, formSections = 0, lineSections = 0, lashSections = 0, sizeSections = 0;
  const text = new TextDecoder("windows-1252").decode(cache);
  for (const raw of text.split(/[\r\n]+/)) {
    const line = raw.split(/;|\/\//, 1)[0].trim();
    if (line.startsWith("[")) {
      const section = line.toLowerCase();
      rows = section === "[little one]" ? forms : formOnly ? null :
        section === "[ballz info]" ? balls : section === "[256 eyelid color]" ? lids :
        section === "[texture list]" ? names : section === "[paint ballz]" ? paint :
        section === "[add ball]" ? added :
        section === "[linez]" ? lines : section === "[eyelash info]" ? lashes :
        section === "[thin/fat]" ? thinFat : null;
      if (!formOnly && (section === "[default scales]" || section === "[draw small balls]" ||
          section === "[draw linez before ballz]" || section === "[head rotation limits]" ||
          section === "[head tilt limits]" || section === "[omissions]" || section === "[move]" ||
          section === "[project ball]" || section === "[adjust clothing]" || section === "[no texture rotate]" ||
          section === "[head enlargement]" || section === "[feet enlargement]" || section === "[head shot]" ||
          section === "[polygons]" || section === "[eyes]" || section === "[key balls]")) {
        // Keep one copy of each setting. A duplicate invalidates only that setting.
        rows = display.has(section) ? null : [];
        display.set(section, rows);
      }
      if (rows === forms) formSections++;
      if (rows === lines) lineSections++;
      if (rows === lashes) lashSections++;
      if (rows === thinFat) sizeSections++;
    } else if (line && rows === forms) {
      if (forms.length < 2) forms.push(line);
    } else if (line && rows === names) {
      if (names.length >= 256) continue;
      const [file, mode, width = "256", height = "256"] = line.split(/[,\s]+/, 5);
      const stem = file.split(/[\\/]/).pop().replace(/\.bmp$/i, "");
      const tileW = /^\d+$/.test(width) ? Number(width) : 0;
      const tileH = /^\d+$/.test(height) ? Number(height) : 0;
      const valid = /^\d+$/.test(mode) && Number(mode) <= 0x7fffffff &&
        tileW >= 1 && tileW <= 1024 && tileH >= 1 && tileH <= 1024 && /^[\w-]{1,64}$/.test(stem);
      names.push(valid ? stem.toUpperCase() : null);
      modes.push(valid ? Number(mode) : 0);
      tiles.push(valid ? [tileW, tileH] : [256, 256]);
    } else if (line && rows === paint) {
      if (paint.length > 645) continue;
      const fields = line.split(/[,\s]+/, 13);
      paint.push(fields.every((text, i) => i >= 2 && i <= 4 ?
        /^[+-]?(?:\d{1,8}(?:\.\d{0,12})?|\.\d{1,12})(?:e[+-]?\d{1,2})?$/i.test(text) :
        /^[+-]?\d{1,6}$/.test(text)) ? fields.map(Number) : []);
    } else if (line && rows && rows === display.get("[head shot]")) {
      if (rows.length <= 10) rows.push(line);
    } else if (line && rows && rows === display.get("[adjust clothing]")) {
      if (rows.length <= clothingKinds.length) rows.push(line);
    } else if (line && rows) {
      // Keep one excess row and field so an oversized section fails as a whole.
      const polygons = rows === display.get("[polygons]");
      const limit = rows === balls || rows === display.get("[move]") ? 120 : rows === added ? 525 :
        polygons || rows === lines || rows === thinFat ||
        rows === display.get("[omissions]") || rows === display.get("[no texture rotate]") ? 645 :
        rows === display.get("[project ball]") ? 64 :
        rows === display.get("[key balls]") ? 13 : rows === lashes ? 6 :
        rows === display.get("[default scales]") || rows === display.get("[eyes]") ||
        rows === display.get("[head enlargement]") || rows === display.get("[feet enlargement]") ? 2 : 1;
      if (rows.length > limit) continue;
      // The original lists can name a key ball or eye after its numeric fields.
      const fields = rows === display.get("[key balls]") || rows === display.get("[eyes]") ?
        line.replace(/\s+[A-Za-z].*$/, "") : rows === display.get("[omissions]") ? line.replace(/\s+tooth$/i, "") : line;
      const values = fields.split(/[,\s]+/, rows === added ? 16 : rows === lines || polygons ? 11 : rows === lashes ? 647 : 9);
      rows.push(values.every(text => /^[+-]?\d{1,6}$/.test(text)) ? values.map(Number) : []);
    }
  }
  const result = {};
  // The stock cache names its own small form. Never follow a path from a save.
  if (formSections === 1 && forms.length === 1 && /^[a-z]{2,4}\.lnz$/i.test(forms[0])) {
    result.form = forms[0].slice(0, -4).toUpperCase();
  }
  if (formOnly) return result;
  // DrawEyeball uses key ball 0's fill for the lower and side lids.
  const keys = display.get("[key balls]");
  if (keys?.length && keys.length <= 13 && keys.every(row => row.length === 1 && row[0] >= -1 && row[0] < 120)) {
    if (keys[0][0] >= 0) result.lidSkinBall = keys[0][0];
    if (keys.length === 13) result.tiltBall = keys[12][0];
  }
  // [Eyes] (0x4f0f62) lists the right and left eyes first, then their irises in the same order.
  const eyes = display.get("[eyes]");
  if (eyes?.length === 2 && eyes.every(row => row.length === 2 && row.every(index => index >= 0)) &&
      new Set(eyes.flat()).size === 4) {
    result.eyes = eyes[0].map((eye, side) => ({eye, iris: eyes[1][side]}));
  }
  const headShot = savedHeadShot(display.get("[head shot]"));
  if (headShot) result.headShot = headShot;
  const adjustments = savedClothingAdjustments(display.get("[adjust clothing]"));
  if (adjustments) result.clothingAdjustments = adjustments;
  for (const area of ["head", "feet"]) {
    const pair = display.get("[" + area + " enlargement]");
    if (pair?.length !== 2 || !pair.every(row => row.length === 1)) continue;
    const percent = pair[0][0] + pair[1][0];
    if (percent !== 100 && percent >= 50 && percent <= 150) (result.enlargement ??= {})[area] = percent;
  }
  const scales = display.get("[default scales]");
  // Limit imported point spacing and diameters to half through one and a half times stock.
  if (scales?.length === 2 && scales.every(row => row.length === 1 && row[0] >= 50 && row[0] <= 150)) {
    result.scales = {points: scales[0][0], balls: scales[1][0]};
  }
  for (const [section, field] of [["[draw small balls]", "drawSmallBalls"],
                                 ["[draw linez before ballz]", "drawLinesBeforeBalls"]]) {
    const flag = display.get(section);
    if (flag?.length === 1 && flag[0].length === 1 && [0, 1].includes(flag[0][0])) result[field] = !!flag[0][0];
  }
  // Head turns use signed 256ths of a turn and include the neutral pose.
  for (const [section, axis] of [["[head rotation limits]", "yaw"], ["[head tilt limits]", "pitch"]]) {
    const rows = display.get(section);
    if (rows?.length !== 1 || rows[0].length !== 2) continue;
    const [low, high] = rows[0];
    if (low >= -128 && low <= 0 && high >= 0 && high <= 128) {
      (result.headLimits ??= {})[axis] = [low, high];
    }
  }
  // MoveBallz defaults the rotation reference to the target (0x4bd44f).
  // The house checks both indices against the points packed for each pose.
  const moves = display.get("[move]");
  if (moves?.length && moves.length <= 120 && moves.every(row =>
      (row.length === 4 || (row.length === 5 && row[4] >= 0)) &&
      row[0] >= 0 && row.slice(1, 4).every(value => value >= -32768 && value <= 32767))) {
    result.moves = moves.map(row => row[4] === row[0] ? row.slice(0, 4) : row);
  }
  const project = display.get("[project ball]");
  if (project?.length && project.length <= 64 && project.every(row => row.length === 3)) result.project = project;
  const fixed = display.get("[no texture rotate]");
  if (fixed?.length && fixed.length <= 645 && fixed.every(row =>
      row.length === 1 && ((row[0] >= 0 && row[0] < 645) || (row[0] === -1 && fixed.length === 1)))) {
    result.fixedTextures = fixed.flat();
  }
  const omissions = display.get("[omissions]");
  if (omissions?.length && omissions.length <= 645 &&
      omissions.every(row => row.length === 1 && row[0] >= 0 && row[0] < 645)) {
    const indices = omissions.flat();
    if (new Set(indices).size === indices.length) result.omissions = indices;
  }
  // Keep the stock section if even one ball has invalid or excessive drawing parameters.
  if (balls.length && balls.every(row => row.length === 8 && row[0] >= 0 && row[0] <= 255 &&
      row[1] >= -1 && row[1] <= 255 && row[3] >= -1 && row[3] <= 8 && row[4] >= -2 && row[4] <= 3 &&
      Math.abs(row[5]) <= 32 && row[7] >= -1)) result.balls = balls;
  // Linez::StreamOut (0x4ba42b) writes each changed ball once. The two signed
  // diameter adjustments replace the entire table, including zeroes for unlisted balls.
  if (sizeSections === 1 && thinFat.length && thinFat.length <= 645 &&
      thinFat.every(row => row.length === 3 && row[0] >= 0 && row[0] < 645 &&
        Math.abs(row[1]) <= 32 && Math.abs(row[2]) <= 32) &&
      new Set(thinFat.map(row => row[0])).size === thinFat.length) result.thinFat = thinFat;
  // PaintBallInfo::Parse (0x4c32da) also accepts a final projection flag.
  // Keep all seventeen dormant marks together so illness indices cannot shift,
  // or allow hexed saves that stripped all negative marks.
  const spotCount = paint.filter(row => row[1] < 0).length;
  if (paint.length && paint.length <= 645 && (spotCount === 17 || spotCount === 0) &&
      paint.every(row => (row.length === 11 || row.length === 12) && row[0] >= 0 &&
        row[1] !== 0 && Math.abs(row[1]) <= 100 && Number.isFinite(Math.hypot(row[2], row[3], row[4])) &&
        row[5] >= 0 && row[5] <= 255 && row[7] >= 0 && row[7] <= 8 && row[8] === -1 &&
        row[10] >= -1 && row[10] < 256)) result.paint = paint;
  if (added.length && added.length <= 525 && added.every(row => row.length >= 13 && row.length <= 15)) {
    result.added = added;
  }
  // Linez translates four reserved indices on input. The binary overrides below
  // already contain palette indices and do not go through that translation.
  const aliases = {0: 244, 255: 245, 8: 248, 9: 7};
  const color = value => aliases[value] ?? value;
  // A -1 edge inherits the fill (0x4bddb1); outline -2 resolves from the edges.
  const polygons = display.get("[polygons]");
  if (polygons?.length && polygons.length <= 645 && polygons.every(row =>
    (row.length === 9 || row.length === 10) && row.slice(0, 4).every(vertex => vertex >= 0) &&
    row[4] >= 0 && row[4] <= 255 && row[5] >= -1 && row[5] <= 255 && row[6] >= -1 && row[6] <= 255 &&
    row[7] >= -1 && row[7] <= 8 && row[8] >= -1 && row[8] < 256 &&
    (row.length === 9 || (row[9] >= -2 && row[9] <= 1)))) {
    result.polygons = polygons.map(row => {
      const fill = color(row[4]);
      const rawLeft = row[5], rawRight = row[6];
      const left = rawLeft === -1 ? -1 : color(rawLeft);
      const right = rawRight === -1 ? -1 : color(rawRight);
      const fuzz = Math.max(0, row[7]);
      const texture = row[8];
      const rawOutline = row.length === 10 ? row[9] : -1;
      const outline = rawOutline === -2 ? (rawLeft === -1 && rawRight === -1 ? -1 : 0) : rawOutline;
      const entry = {vertices: row.slice(0, 4), fill};
      if (left >= 0 && left !== fill) entry.left = left;
      if (right >= 0 && right !== fill) entry.right = right;
      if (fuzz > 0) entry.fuzz = fuzz;
      if (texture >= 0) entry.texture = texture;
      if (outline !== -1) entry.outline = outline;
      return entry;
    });
  }
  const hasTexturedPolygon = result.polygons?.some(poly => poly.texture !== undefined);
  if ((result.balls || result.paint || result.added || hasTexturedPolygon) && names.length) {
    result.textureNames = names;
    if (modes.some(Boolean)) result.textureModes = modes;
    if (tiles.some(([w, h]) => w !== 256 || h !== 256)) result.textureTiles = tiles;
  }
  // ParseALineSpec (0x4c1374) resolves the outline from the two edge colors.
  if (lineSections === 1 && lines.length && lines.length <= 645 && lines.every(row =>
    (row.length === 9 || row.length === 10) && row[0] >= 0 && row[1] >= 0 && row[2] >= -1 && row[2] <= 8 &&
    row[3] >= -2 && row[3] <= 255 && row[4] >= -1 && row[4] <= 255 && row[5] >= -1 && row[5] <= 255 &&
    row[6] >= 0 && row[6] <= 200 && row[7] >= 0 && row[7] <= 200 && row[8] >= -2 && row[8] <= 1 &&
    (row.length === 9 || (row[9] >= -1 && row[9] <= 3)))) {
    result.lines = lines.map(([start, end, fuzz, fill, left, right, startWidth, endWidth, outline, mode = -1]) =>
      ({start, end, fuzz, fill: color(fill), left: color(left), right: color(right), startWidth, endWidth,
        outline: outline === -2 ? (left === -1 && right === -1 ? -1 : 0) : outline, mode}));
  }
  const eyelashes = lashSections === 1 ? savedEyelashes(lashes) : undefined;
  if (eyelashes !== undefined) result.eyelashes = eyelashes;
  for (const row of result.balls ?? []) [row[0], row[1]] = [color(row[0]), color(row[1])];
  for (const row of result.added ?? []) [row[4], row[5]] = [color(row[4]), color(row[5])];
  for (const row of result.paint ?? []) row[5] = color(row[5]);
  if (lids.length === 1 && [1, 2].includes(lids[0].length) && lids[0][0] >= 0 && lids[0][0] <= 255) {
    result.lid = color(lids[0][0]);
  }
  return result;
}

export function parseLinezText(text) {
  return savedLinez(encoder.encode(text));
}

function savedMaterials({cache, differing}, colors, view) {
  // UpdateLinezFileStuff weights the second cache by 100 - age (0x58be95–0x58beb4).
  // At full age (100), weight is zero and the first cache supplies the complete form.
  const age = view.getInt32(0xe08, true);
  const activeCache = cache ?? (differing && age === 100 ? differing[0] : null);
  const result = activeCache ? savedLinez(activeCache) : {};
  // GetOneStrVal (0x4b9b68) stores the Little one name separately. Agreement
  // on that name identifies a stock model, never a common set of drawing rows.
  if (differing && !activeCache) {
    const {form} = savedLinez(differing[0], true);
    if (form && savedLinez(differing[1], true).form === form) result.form = form;
  }
  // UpdateLinezFileStuff applies these binary colors after averaging both forms
  // (0x58bf48). They remain usable even when neither text cache can stand for both.
  if (view.getUint8(colors.flags) && !view.getUint8(colors.flags + 1)) {
    const lid = view.getInt32(colors.flags + 2, true);
    if (lid >= 0 && lid <= 255) result.lid = lid;
    const fills = [];
    for (let i = 0; i < 645; i++) {
      if (!view.getUint8(colors.mask + i)) continue;
      const fill = view.getInt32(colors.balls + 4 * i, true);
      if (fill >= 0 && fill <= 255) fills[i] = fill;
    }
    if (fills.length) result.fills = fills;
    for (const row of result.paint ?? []) {
      const group = row[9];
      if (group < 0 || group >= 15) continue;
      const fill = view.getInt32(colors.groups + 4 * group, true);
      if (fill >= 0 && fill <= 255) row[5] = fill;
    }
  }
  if (Object.keys(result).length) return result;
}

// Keep the validated range private. A copied set of offsets or a different save
// cannot authorize a lookup in the original baby's relationship list.
const relationshipTable = Symbol("relationships");

export function savedBabyRelations(bytes, layout) {
  const table = layout?.[relationshipTable];
  if (!table || table.bytes !== bytes) return null;
  const reader = meetingReader(table);
  return reader && {uuid: reader.uuid, lookup: peer => reader.find(peer)?.entry};
}

// Only the primary baby's two complete, counted lists can travel in a copy.
export function savedPlaymates(bytes) {
  return readLayout(bytes, ({relationships: table}) => {
    const reader = meetingReader(table), start = table.start - 4;
    return reader && {...reader, start, split: table.end - start, end: table.throwsEnd,
      data: bytes.subarray(start, table.throwsEnd)};
  });
}

function meetingReader(table) {
  const {bytes} = table;
  // SetLoadInfo copies the four DWORDs from LoadInfo +0x320 to +0x4130
  // (0x63ffad-0x63ffcf). Use their raw order for both sides of UuidEqual.
  const id = bytes.subarray(0x320, 0x330);
  if (!id.some(Boolean)) return null;
  const uuid = Array.from(id, byte => byte.toString(16).padStart(2, "0")).join("");
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  function find(peer) {
    if (typeof peer !== "string" || peer === uuid || !/^[0-9a-f]{32}$/.test(peer) || /^0+$/.test(peer)) return;
    const key = Uint8Array.from({length: 16}, (_, i) => parseInt(peer.slice(i * 2, i * 2 + 2), 16));
    // Scan for just the other baby. Never allocate a map from a count in a file.
    function* matches(start, end) {
      rows: for (let at = start; at < end; at += 24) {
        for (let i = 0; i < 16; i++) if (bytes[at + i] !== key[i]) continue rows;
        yield at;
      }
    }
    let found, offset;
    for (const at of matches(table.start, table.end)) {
      const lastInteraction = view.getInt32(at + 16, true), value = view.getInt32(at + 20, true);
      if (found || lastInteraction < 0 || value < 0 || value > 100) return;
      found = {value, lastInteraction};
      offset = at;
    }
    // A hit appends a row, including for an existing target. GenerateNewGoal
    // reads the last matching timestamp (0x453dd1–0x453eb9). Zero is significant.
    let invalidThrow = false;
    for (const at of matches(table.throws, table.throwsEnd)) {
      if (!found) return; // An orphan throw cannot be assigned to a fresh introduction.
      const lastThrow = view.getInt32(at + 16, true);
      if (lastThrow >= 0) found.lastThrow = lastThrow;
      else {
        delete found.lastThrow;
        invalidThrow = true;
      }
    }
    return {key, entry: found, offset, invalidThrow};
  }
  return {uuid, find};
}

export function savedBabyLayout(bytes) {
  return readLayout(bytes);
}

// SetChickenPoxLevel (0x597e0d) walks the paint diameters in order. Allow
// palette substitutions elsewhere, keeping even the signs of special colors.
function recoloredStock(cache, stock) {
  const end = stock.indexOf(0), second = end + cacheEnd.length;
  if (end < 0 || stock.length !== 2 * second + 4 || !cacheEnd.every((n, i) => stock[end + i] === n) ||
      !stock.subarray(0, second).every((n, i) => stock[second + i] === n)) return false;
  const decoder = new TextDecoder("windows-1252");
  const expected = decoder.decode(stock.subarray(0, end)).split("\n");
  const actual = decoder.decode(cache).split("\n", expected.length + 1);
  if (actual.length !== expected.length) return false;
  const color = text => /^(?:0|[1-9]\d{0,2})$/.test(text) && Number(text) <= 255;
  let section, header;
  for (const [i, row] of expected.entries()) {
    if (row.startsWith("[")) {
      if (actual[i] !== row) return false;
      section = row;
      header = i;
    }
    if (actual[i] === row) continue;
    const colors = section === "[Linez]" ? [3, 4, 5] : section === "[Ballz Info]" ? [0, 1] :
      section === "[Add Ball]" ? [4, 5] : section === "[256 Eyelid Color]" ||
      (section === "[Eyelash Info]" && i === header + 4) ? [0] : null;
    if (!colors) return false;
    const fields = row.split(" "), saved = actual[i].split(" ", fields.length + 1);
    if (fields.length !== saved.length || !fields.every((value, j) => value === saved[j] ||
        (colors.includes(j) && color(value) && color(saved[j])))) return false;
  }
  return true;
}

// Both primary caches must still agree byte for byte. Only a pair of empty counts can grow.
export function emptySpotLists(bytes, record) {
  return readLayout(bytes, ({records, spotLists}) => {
    if (!records?.cache || bytes.subarray(spotLists, spotLists + 8).some(Boolean)) return null;
    const stock = record.subarray(0, record.length - 21 * 196 - 4);
    if (!bytes.subarray(0x484, 0x488).every((value, i) =>
      value === bytes[records.slots - 4 + i] && value === stock[stock.length - 4 + i])) return null;
    const exact = records.slots - records.first === stock.length && stock.every((n, i) => bytes[records.first + i] === n);
    return exact || recoloredStock(records.cache, stock) ? spotLists : null;
  });
}

// Self and cursor, then up to 512 further introductions.
export const MAX_SPRITE_KEYS = 514;

// Work from the checked keys, never the rounded scores used in play. Every
// association must belong to exactly one sprite and one goal, with a strength
// and timestamp. Keep the original order, including any other goals.
export function savedToyMatrix(bytes) {
  let matrix;
  try {
    matrix = readLayout(bytes, ({matrix}) => matrix);
  } catch {
    return null;
  }
  if (!matrix) return null;
  const {keys, end, values, times, events} = matrix;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const start = keys - 4, count = view.getUint32(start, true), links = view.getUint32(values - 4, true);
  if (count < 2 || count > MAX_SPRITE_KEYS || links < count || view.getUint32(times - 4, true) !== links) return null;
  const uuid = bytes.subarray(0x320, 0x330);
  if (!uuid.some(Boolean)) return null;
  const toys = [], babies = new Set(), sprites = new Map(), goals = new Set();
  let introduction;
  for (let at = keys, row = 0; at < end; row++) {
    const size = view.getUint32(at, true), id = at + 4 + size * 4;
    const kind = view.getInt16(id + 16, true);
    if (!size || !kind) return null;
    const identity = bytes.subarray(id, id + 16);
    if (row === 0 && !uuid.every((byte, i) => identity[i] === byte)) return null;
    if ((row === 1) !== (kind === 100)) return null;
    if (identity.some(Boolean)) {
      // Known babies share class -1. A toy with that class has no UUID.
      const key = identity.join();
      if (kind !== -1 || babies.has(key)) return null;
      babies.add(key);
    } else if (row > 1) toys.push(kind);
    for (let pos = at + 4; pos < id; pos += 4) {
      const index = view.getUint32(pos, true);
      if (index >= links || sprites.has(index) || Math.abs(view.getInt32(values + index * 4, true)) > 100 ||
          view.getInt32(times + index * 4, true) < 0) return null;
      sprites.set(index, row);
    }
    at = id + 18;
  }
  if (sprites.size !== links || !validFamiliarToys(toys)) return null;
  for (let at = end + 4; at < values - 4;) {
    const size = view.getUint32(at, true), id = at + 4 + size * 4;
    const goal = view.getInt16(id, true), rows = new Set();
    if (!size || goals.has(goal)) return null;
    goals.add(goal);
    for (let pos = at + 4; pos < id; pos += 4) {
      const index = view.getUint32(pos, true), row = sprites.get(index);
      if (row === undefined || rows.has(row)) return null;
      rows.add(row);
      sprites.delete(index);
    }
    if (goal === 20000 && rows.has(0) && rows.has(1)) introduction = {at, id, size};
    at = id + 2;
  }
  if (!introduction || sprites.size) return null;
  return {start, end: events, data: bytes.subarray(start, events), count, toys, links, goalsAt: end, introduction, values, times};
}

function readLayout(bytes, select) {
  const {bodyEnd} = readBabySaveParts(bytes);
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const body = bytes.subarray(0, bodyEnd);
  const invalid = new Error("Unrecognized Babyz save layout.");
  let at = 0x435;
  function take(size) {
    if (size > bodyEnd - at) throw invalid;
    const start = at;
    at += size;
    return start;
  }
  function matches(start, data) {
    return data.every((byte, i) => body[start + i] === byte);
  }
  function expect(data) {
    if (!matches(take(data.length), data)) throw invalid;
  }
  function flag() {
    const value = body[take(1)];
    if (value > 1) throw invalid;
    return value === 1;
  }
  // Every entry takes at least one byte. Never allocate storage from a file count.
  function count() {
    const n = view.getUint32(take(4), true);
    if (n > bodyEnd - at) throw invalid;
    return n;
  }
  function array(width, expected) {
    const n = count();
    if (expected !== undefined && n !== expected) throw invalid;
    return take(n * width);
  }
  function cache() {
    at = body.indexOf(0, at);
    if (at < 0) throw invalid;
    expect(cacheEnd);
  }
  function appearance() {
    // LnzInfo::StreamIn reads each cache separately. LoadClothes (0x5e933b)
    // uses the single wardrobe after both, even when the forms differ.
    const first = at;
    cache();
    const second = at;
    cache();
    const end = at;
    const known = matches(first, textures) && matches(second, textures);
    const paired = at - second === second - first && matches(second, body.subarray(first, second));
    take(4);
    const slots = take(21 * 196);
    for (let n = count(); n > 0; n--) {
      take(2);
      array(1);
    }
    if (!known) return null;
    const left = body.subarray(first, second - cacheEnd.length);
    return {first, slots, cache: paired ? left : null,
      differing: paired ? null : [left, body.subarray(second, end - cacheEnd.length)]};
  }
  function genome() {
    for (let i = 0; i < 2; i++) {
      for (const alleles of [43, 10, 25]) array(15, alleles);
    }
  }
  function ancestry() {
    // AncestryInfo (0x60ca73) stores an unconditional root, then two optional
    // branches per node. Walk pending branches without recursing on input.
    function node() {
      take(16);
      for (let i = 0; i < 3; i++) array(1);
      take(13);
    }
    node();
    for (let pending = 2; pending > 0; pending--) {
      if (flag()) {
        node();
        pending += 2;
      }
    }
  }
  function pet() {
    expect(marker);
    take(74 + 0x960 + 9 * 4); // POD and nine brain values
    take(4);
    const colors = {flags: take(6), mask: array(1, 645), groups: array(4, 15), balls: array(4, 645)};
    take(4);
    expect(marker);
    const records = appearance();
    const wordsAt = at;
    for (let n = count(); n > 0; n--) {
      take(8);
      array(4);
    }
    take(16 + 9); // development stages and diaper
    const spotLists = at;
    array(4);
    array(4);
    const initialFatness = view.getInt32(take(33) + 5, true);
    const preferences = {};
    if (initialFatness >= 0 && initialFatness <= 100) preferences.initialFatness = initialFatness;
    // GetAFavoriteConcept draws by index. Repeated favorites carry extra weight,
    // while a dislike only answers a membership check.
    function concepts(key, low, high, unique = false) {
      const values = [];
      for (let row = array(4); row < at; row += 4) {
        const value = view.getInt32(row, true);
        if (value >= low && value <= high) values.push(value);
      }
      if (values.length) preferences[key] = unique ? [...new Set(values)].sort((a, b) => a - b) : values;
    }
    concepts("favoriteToys", 88, 107);
    concepts("favoriteFoods", 108, 116);
    concepts("dislikedToys", 88, 107, true);
    concepts("dislikedFoods", 108, 116, true);
    // PetzInfo +0x954d0, before the next 24-byte list (0x6016e0-0x601738).
    const relationships = {bytes, start: array(24), end: at, throws: array(24), throwsEnd: at};
    const names = take(256);

    expect(marker);
    take(3);
    const extra = flag();
    for (let n = count(); n > 0; n--) { // veterinary history
      take(8);
      array(4);
      array(4);
    }
    array(40);
    genome();
    if (extra) {
      genome();
      appearance();
      ancestry();
      take(5);
    }
    expect(marker);
    const sprites = array(23, 43), goals = array(23, 10);
    const keys = at + 4;
    for (let n = count(); n > 0; n--) {
      array(4);
      take(18);
    }
    const end = at;
    for (let n = count(); n > 0; n--) {
      array(4);
      take(2);
    }
    const matrix = {keys, end, values: array(4), times: array(4), events: array(33)};
    expect(comments);
    take(4);
    array(1);
    array(1);
    take(4);
    for (let n = count(); n > 0; n--) {
      array(1);
      take(4);
    }
    return {spotLists, wordsAt, records, colors, names, sprites, goals, matrix, relationships, preferences, dependent: flag()};
  }
  // An ordinary toy uses a zero UUID and a signed class ID. The first key for
  // that class gives indices into the value and time lists (0x5b7a47–0x5b7b67).
  function toyAssociations({keys, end, values, times, events}) {
    const result = new Map();
    const limit = Math.min(times - values - 4, events - times - 4) / 4;
    for (let pos = keys; pos < end;) {
      const length = view.getUint32(pos, true), indices = pos + 4;
      const uuid = indices + length * 4;
      pos = uuid + 18;
      const kind = view.getInt16(uuid + 16, true);
      if (!kind || !length || result.has(kind) || body.subarray(uuid, uuid + 16).some(Boolean)) continue;
      let total = 0, used = 0;
      for (let i = 0; i < length; i++) {
        const index = view.getUint32(indices + i * 4, true);
        if (index >= limit) break;
        const value = view.getInt32(values + index * 4, true);
        if (Math.abs(value) > 100) break;
        total += value;
        used++;
      }
      if (used === length) result.set(kind, Math.trunc(total / length) || 0);
    }
    return result;
  }
  function tail() {
    take(13);
    for (let i = 0; i < 3; i++) array(24);
  }
  try {
    const primary = pet();
    const {spotLists, wordsAt, records, names, sprites, goals, matrix, relationships, preferences, dependent} = primary;
    if (dependent !== hasDependentPortrait(bytes, bodyEnd)) return null;
    if (dependent) {
      if (pet().dependent) return null;
      tail();
    }
    tail();
    if (at !== bodyEnd) return null;
    // Primary records can change length only after the dependent, both tails
    // and the number of portraits agree. The entire suffix moves together.
    if (select) return select(primary);

    const layout = {spotLists, wordsAt, ...preferences};
    Object.defineProperty(layout, relationshipTable, {value: relationships});
    // PetzInfoPOD +0x54 follows the save time. A zero asks Linez for a fresh draw (0x4bc279).
    const variationSeed = view.getUint32(0x484, true);
    if (variationSeed) layout.variationSeed = variationSeed;
    if (records) {
      layout.wardrobeAt = [records.slots, names];
      const materials = savedMaterials(records, primary.colors, view);
      if (materials) layout.materials = materials;
    }
    // One DataValue per behavioral attitude. The mask flag follows the value and
    // range (0x5e1ec2, 0x5e1ed4). A mask never decays and -1 is the unknown value.
    function attitude(row) {
      const value = view.getInt32(row, true), range = view.getInt32(row + 4, true), mask = body[row + 8];
      const drift = view.getInt32(row + 15, true), rate = view.getInt32(row + 19, true);
      if (mask > 1 || Math.abs(drift) > 100) return;
      if (!mask && (value < -1 || value > 100 || range < 0 || range > 100 ||
          (drift && (rate <= 0 || rate * 60 > 0xffffffff)))) return;
      return {value, range, mask: Boolean(mask), drift, rate: mask || !drift ? 0 : rate};
    }
    const goalRows = Array.from({length: 10}, (_, i) => attitude(goals + i * 23));
    const spriteRows = [];
    for (let i = 0; i < 43; i++) {
      const row = sprites + 23 * i;
      const weight = view.getInt32(row + 9, true);
      if (!weight) continue;
      const saved = attitude(row);
      if (saved && saved.value !== -1) spriteRows[i] = {...saved, weight, mode: body[row + 13]};
    }
    layout.attitudes = {goals: goalRows, sprites: spriteRows, associations: toyAssociations(matrix)};
    // Only an existing adjustment on a known numeric row can move toward zero.
    // Keep the checked primary offsets off the page's dataset.
    const driftRows = [];
    for (const [group, start] of [["sprites", sprites], ["goals", goals]]) {
      layout.attitudes[group].forEach((row, index) => {
        if (row?.rate && row.value !== -1) driftRows.push({group, index, at: start + 23 * index + 15, drift: row.drift});
      });
    }
    if (driftRows.length) Object.defineProperty(layout, "driftRows", {value: driftRows});
    const first = goalRows[0];
    if (first && first.value >= 0 && first.value <= 100) layout.traitZero = [first.value, first.drift, first.rate];
    return layout;
  } catch (error) {
    if (error !== invalid) throw error;
    return null;
  }
}
