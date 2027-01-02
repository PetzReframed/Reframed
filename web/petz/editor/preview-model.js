import { encodeLnzText } from "./lnz-text.js";
import { createLnzVariationState, lnzNumberTokens } from "./lnz-fields.js";
import { lnzSections, readBreedModule } from "../custom-breed-file.js";
import { decodeRawFrameDirectory } from "../raw-frame-directory.js";
import { decodeRawBallFrame } from "../raw-frame-data.js";
import { createNativeLiveRawResources } from "../native-live-raw-resources.js";
import { materializeNativeIndividualFrames } from "../native-individual-resources.js";
import { remapIndividualTexture } from "../individual-model.js";
import { NATIVE_TEXTURE_REMAP, NATIVE_TEXTURE_BAND_REMAP } from "../native-texture-images.js";
import { createNativeBitmapPaletteTables } from "../native-texture-codec.js";
import { NATIVE_BASE_BODY_AREAS } from "../native-lnz-ball-groups.js";
import { NATIVE_HEAD_FLAGS } from "../native-base-ball-sizes.js";
import { parseHorseHairSections } from "../native-horse-hair-physics.js";
import { nativeDefinitionColor, nativeCircleColor } from "../color-state.js";
import { PetEditorRefusal } from "./pet-editor-refusal.js";

// Tools > Editor (port addition): the visual editor's preview of a pet's two definitions, assembled in the browser from
// the game's own resources. The game hands over copies of what it loads its pets from (the breed's startup resource
// packet: the species skeleton and animations, the master definition, the breed module and the coat textures;
// application.petEditor.preview, browser-pet-editor-options.js), and this module makes of them the model, raw frames
// and coat tiles the individual preview draws (individual-model.js individualRenderer over texture-body.js and
// renderer.js). Nothing is asked of the server.
// The model is the one server/petz/assets.py individual_model and server/petz/textures.py TextureLibrary.individual
// assemble for the development pages, made here from the same rows by the same rules, with the client's existing
// readers: lnz_sections is custom-breed-file.js lnzSections, the BHD/BDT readers raw-frame-directory.js and
// raw-frame-data.js, raw frames come through the native raw-frame cache (native-individual-resources.js), the body
// areas, colour aliases and texture shade tables are the native ones. tests/petz/pet-editor-preview-original.test.mjs
// holds the two assemblies equal. One rule here is the game's and not the server's: a coat texture's pixels are read
// through the texture's own colour table, as the game's bitmap decode reads them (previewTextureSources). The two agree
// on a texture whose pixels are not 0 or 255 and have the palette's own colours, as the coats that test compares do.
// Only what the editor's renderer reads is made: the script-motion fields (default glue ball; frame headings are left
// empty), frame composition and automatic tilt are omitted. Head turns, depth order and shading read the extra
// key balls only on request so ordinary previews still accept definitions without those keys.
// The errors are the server's sentences, each a refusal of the catalog (pet-editor-refusal.js:
// petEditor.refusal.model.<code>) whose English message is that sentence; the editor's error line says it in the page's
// words. A section's name, a texture's, a file's and the numbers are values; a word the sentence is made of (a life
// stage, a body area, the kind of an index) has a sentence of its own.

const fail = (code, values) => { throw new PetEditorRefusal(code, values); };
const int32 = value => Number.isInteger(value) && value >= -2147483648 && value <= 2147483647;
// Python's int() of a whole float: -0 becomes 0.
const whole = value => value + 0;
const title = word => word[0].toUpperCase() + word.slice(1);
const rows = (sections, name) => sections.get(name) ?? [];
// assets.py numbers: the numbers at the start of a row.
const numbers = (line, section) => Array.from(lnzNumberTokens(line, section), match => Number(match[0]));
const MAX_DEFINITION = 262144;
// Body categories 1 to 20 (the original's DAT_005aaaa0 order); category 16 has no named section.
export const BODY_GROUPS = Object.freeze(["body balls", "right leg balls", "left leg balls", "right hand balls",
  "left hand balls", "right foot balls", "left foot balls", "head balls", "right arm balls", "left arm balls",
  "right ear balls", "left ear balls", "tail balls", "whisker balls", "jowlz balls", null, "right brow balls",
  "left brow balls", "extra balls", "extra head balls"]);
// Head size scaling selects the head categories, feet scaling the hand and foot categories 4 to 7
// (native-base-ball-sizes.js); the head's pivot ball is the species'.
const HEAD_PIVOTS = Object.freeze({ cat: 24, dog: 52, horse: 24 });
const inHead = category => NATIVE_HEAD_FLAGS[category] === 1;
const inFeet = category => category >= 4 && category <= 7;
// 470a5f initializes all 14 added-ball words before reading columns; column 6 is discarded scratch.
const ADD_BALL_DEFAULTS = Object.freeze([-1, 0, 0, 0, 248, -1, 0, 0, -1, -1, 0, 0, 0, -1, -1]);
const BALLZ_INFO_DEFAULTS = Object.freeze([248, 244, 0, 0, 2, 0, -1, -1]);
const PAINT_BALL_DEFAULTS = Object.freeze([0, 0, 0, 0, 0, 244, 244, 0, -1, -1, -1, 1]);
const clampInt32 = value => Math.max(-2147483648, Math.min(2147483647, Math.trunc(value))) + 0;
const clampInt16 = value => Math.max(-32768, Math.min(32767, Math.trunc(value))) + 0;
const looseInt = (line, fallback = 0) => {
  if (typeof line !== "string") return fallback;
  const value = numbers(line)[0];
  return value !== undefined && Number.isFinite(value) ? clampInt32(value) : fallback;
};
const looseAddBallRow = line => {
  const parsed = numbers(line);
  return ADD_BALL_DEFAULTS.map((fallback, index) => index < parsed.length ? clampInt32(parsed[index]) : fallback);
};
const looseBallzInfoRow = line => {
  const parsed = numbers(line);
  return BALLZ_INFO_DEFAULTS.map((fallback, index) => index < parsed.length ? clampInt32(parsed[index]) : fallback);
};
const looseBallOutline = mode => mode === -4 ? -1 : mode < -4 ? 1 : mode;
const looseTextureIndex = (index, count) => !Number.isInteger(index) || index < -1 || index >= count ? -1 : index;
// XDrawPort::sColorIndexTranslateTable (663388, native-palette-spans.js):
// indices outside 0..255 read sCircleDeltaOffsetMemory count/capacity bytes
// below the table (-96..-1) and 0 elsewhere, without definition aliases.
const LOOSE_DELTA_VECTOR_COUNT = Object.freeze([0xc1, 0x20, 0, 0]);
export const looseColorTableIndex = (value, limit = 256) => {
  let resolved = 0;
  if (value >= 0 && value < 256) resolved = value;
  else if (value >= -96 && value < 0) {
    const at = (value + 96) % 12;
    if (at >= 4) resolved = LOOSE_DELTA_VECTOR_COUNT[at & 3];
  }
  return resolved < limit ? resolved : 0;
};

export function looseLnzSections(bytes, seed) {
  const sections = new Map(), variation = createLnzVariationState(seed);
  let current = null, text = "";
  for (const byte of bytes) text += String.fromCharCode(byte);
  for (const raw of text.split(/\r\n|\r|\n/)) {
    if (!/[^ \t]/.test(raw)) { current = null; variation.reset(); continue; }
    const line = raw.split(/;|\/\//, 1)[0].replace(/^[ \t]+|[ \t]+$/g, "");
    if (!line) continue;
    const header = /^\[([^\]]+)\]/.exec(line);
    if (header) {
      const name = header[1].toLowerCase();
      current = null;
      if (!sections.has(name)) sections.set(name, current = []);
      variation.reset();
    } else if (line.startsWith("#")) {
      variation.directive(line);
    } else if (current !== null && variation.active()) {
      current.push(line);
    }
  }
  return sections;
}

// One of the pet's definitions, checked as the server's individual preview checks it. label: its life stage, "adult"
// or "juvenile".
export function previewDefinition(text, label, species, { loose = false, seed } = {}) {
  if (typeof text !== "string" || !text || text.length > MAX_DEFINITION || text.includes("\0")) {
    fail(`model.${label}Length`, { max: MAX_DEFINITION });
  }
  let bytes;
  try { bytes = encodeLnzText(text); } catch { fail(`model.${label}Text`); }
  if (!loose && text.split(/\r\n|\r|\n/).some(line => line.split(/;|\/\//, 1)[0].trim().startsWith("#"))) {
    fail("model.variations");
  }
  const sections = loose ? looseLnzSections(bytes, seed) : lnzSections(bytes);
  if (rows(sections, "default linez file").length && (!loose || !rows(sections, "ballz info").length)) {
    fail("model.inheritance");
  }
  const own = sections.get("species");
  const actualSpecies = own ? (loose ? looseInt(own[0], -1) : whole(Math.trunc(numbers(own[0])[0]))) : -1;
  const speciesOk = species === "cat" ? (actualSpecies === 1 || actualSpecies === 3)
    : species === "horse" ? actualSpecies === 3
    : actualSpecies === 2;
  if (!own || (!loose && own.length !== 1) || !speciesOk ||
      (!loose && own[0] !== String(actualSpecies))) {
    fail("model.species");
  }
  const ballCount = loose ? 67 : rows(sections, "ballz info").length;
  if (rows(sections, "add ball").length + ballCount > 512) {
    fail("model.balls");
  }
  return sections;
}

// Saved rows normally include 256 256. The player's loose rows can omit both dimensions,
// as in native-lnz-texture-row.js, or specify a bounded tiling area.
export function previewTextureList(sections, { looseTextures = false, loose = false } = {}) {
  const size = value => looseTextures ? /^\d{1,4}$/.test(value) && +value >= (loose ? 0 : 1) && +value <= 1024 : value === "256";
  const sourceRows = loose ? rows(sections, "texture list").filter(row => !/^\s*end(?:\s|$)/i.test(row))
    : rows(sections, "texture list");
  const definitions = sourceRows.map(row => {
    // The native reader also accepts commas between fields.
    const normalized = loose ? row.replace(/,/g, " ").trim() : looseTextures ? row.replace(/,\s*(?=\d+$)/, " ") : row;
    const parts = normalized.split(/\s+/);
    if (loose) {
      // 46dfc0 reads >>path >>mode [>>width [>>height]] with 256 defaults and treats
      // non-bitmap/missing paths as undrawn texture slots without shifting later indices.
      const pathToken = parts[0] ?? "";
      const file = pathToken.slice(Math.max(pathToken.lastIndexOf("\\"), pathToken.lastIndexOf("/")) + 1);
      const name = /\.bmp$/i.test(file) ? file.slice(0, -4).toUpperCase() : "";
      const parsedMode = parts.length >= 2 ? Number(parts[1]) : 0;
      let mode = Number.isFinite(parsedMode) ? clampInt32(parsedMode) : 0;
      if (mode < 0) mode = 0;
      else if ((mode >= 2 && mode < 10) || mode >= 150) mode = 10;
      const dim = raw => {
        if (raw === undefined) return 256;
        const parsed = Number(raw);
        if (!Number.isFinite(parsed)) return 256;
        const value = Math.trunc(parsed);
        return value > 0 ? Math.min(value, 1024) : 256;
      };
      const width = dim(parts[2]), height = dim(parts[3]);
      const definition = { name, mode };
      if (width !== 256 || height !== 256) {
        definition.width = width;
        definition.height = height;
      }
      return definition;
    }
    const valid = looseTextures && parts.length === 2 || parts.length === 4 && size(parts[2]) && size(parts[3]);
    if (!valid || parts[1].length > 3) {
      fail("model.textureFields");
    }
    const match = /^(\S+\.bmp)\s+([+-]?\d+)$/i.exec(`${parts[0]} ${parts[1]}`);
    if (!match || parts[1].startsWith("+")) fail("model.textureRow", { row: `${parts[0]} ${parts[1]}` });
    const file = match[1].slice(Math.max(match[1].lastIndexOf("\\"), match[1].lastIndexOf("/")) + 1);
    const mode = Number(match[2]);
    if (mode < 0 || mode >= 150 || (mode >= 2 && mode < 10)) fail("model.remapMode", { mode });
    const definition = { name: file.slice(0, -4).toUpperCase(), mode };
    if (parts.length >= 4) {
      const width = Number(parts[2]) || 256, height = Number(parts[3]) || 256;
      if (width !== 256 || height !== 256) {
        definition.width = width;
        definition.height = height;
      }
    }
    return definition;
  });
  if (definitions.length > 256) {
    if (loose) return definitions.slice(0, 256);
    fail("model.textureCount");
  }
  return definitions;
}

function drawSmallBalls(sections, { loose = false } = {}) {
  const list = rows(sections, "draw small balls");
  if (!list.length) return true;
  if (loose) return looseInt(list[0], 1) !== 0;
  const values = numbers(list[0]);
  if (list.length !== 1 || values.length !== 1 || !int32(values[0])) {
    fail("model.drawSmallBalls");
  }
  return values[0] !== 0;
}

function extensionSpecs(sections, { loose = false } = {}) {
  const result = {};
  for (const name of ["body", "face"]) {
    const list = rows(sections, `${name} extension`);
    if (!list.length) { result[name] = 0; continue; }
    if (loose) { result[name] = looseInt(list[0], 0); continue; }
    const values = numbers(list[0]);
    if (list.length !== 1 || values.length !== 1 || !int32(values[0])) {
      fail("model.extension", { section: `${title(name)} Extension` });
    }
    result[name] = whole(values[0]);
  }
  return result;
}

function legExtensionSpecs(sections, { loose = false } = {}) {
  const list = rows(sections, "leg extension");
  if (!list.length) return { front: 0, hind: 0 };
  if (loose) return { front: looseInt(list[0], 0), hind: list.length >= 2 ? looseInt(list[1], 0) : 0 };
  if (list.length !== 2) fail("model.legLines");
  const result = {};
  ["front", "hind"].forEach((name, index) => {
    const values = numbers(list[index]);
    if (values.length !== 1 || !int32(values[0])) fail("model.legValues");
    result[name] = whole(values[0]);
  });
  return result;
}

function thinFatSpecs(sections, ballCount, { loose = false } = {}) {
  if (!Number.isInteger(ballCount) || ballCount < 1 || ballCount > 512) fail("model.thinFatBalls");
  const list = rows(sections, "thin/fat");
  if (!loose && list.length > 512) fail("model.thinFatRows");
  const result = [];
  for (const row of loose ? list.slice(0, 512) : list) {
    const parsed = numbers(row);
    if (loose) {
      if (parsed.length < 2) continue;
      const ball = clampInt32(parsed[0]), thin = clampInt32(parsed[1]), fat = parsed.length >= 3 ? clampInt32(parsed[2]) : 0;
      if (ball >= 0 && ball < ballCount) result.push({ ball, thin, fat });
      continue;
    }
    if (parsed.length !== 3 || !parsed.every(int32)) fail("model.thinFatRow");
    const [ball, thin, fat] = parsed.map(whole);
    if (ball < 0 || ball >= ballCount) fail("model.thinFatBall");
    result.push({ ball, thin, fat });
  }
  return result;
}

function sizeOverrideSpecs(sections, ballCount, { loose = false } = {}) {
  if (!Number.isInteger(ballCount) || ballCount < 1 || ballCount > 512) {
    fail("model.overrideBalls");
  }
  const list = rows(sections, "ball size override");
  if (!loose && list.length > 512) fail("model.overrideRows");
  const result = [];
  for (const row of loose ? list.slice(0, 512) : list) {
    const parsed = numbers(row);
    if (loose) {
      if (parsed.length < 2) continue;
      const ball = clampInt32(parsed[0]), size = clampInt32(parsed[1]);
      if (ball >= 0 && ball < ballCount) result.push({ ball, size });
      continue;
    }
    if (parsed.length !== 2 || !parsed.every(int32)) fail("model.overrideRow");
    const [ball, size] = parsed.map(whole);
    if (ball < 0 || ball >= ballCount) fail("model.overrideBall");
    result.push({ ball, size });
  }
  return result;
}

function defaultScaleSpecs(sections, { loose = false } = {}) {
  const list = rows(sections, "default scales");
  if (!list.length) return { points: 100, balls: 130 };
  if (loose) return { points: looseInt(list[0], 100), balls: list.length >= 2 ? looseInt(list[1], 130) : 130 };
  if (list.length !== 2) fail("model.scaleLines");
  const result = {};
  ["points", "balls"].forEach((name, index) => {
    const values = numbers(list[index]);
    if (!/^\s*[+-]?[0-9]+(?:\s|$)/.test(list[index]) || values.length !== 1 || !int32(values[0])) {
      fail("model.scaleValues");
    }
    result[name] = whole(values[0]);
  });
  return result;
}

function earExtensionSpecs(sections, { loose = false } = {}) {
  const list = rows(sections, "ear extension");
  if (!list.length) return { percent: 100 };
  if (loose) return { percent: looseInt(list[0], 100) };
  const values = numbers(list[0]);
  if (list.length !== 1 || values.length !== 1 || !int32(values[0])) {
    fail("model.earExtension");
  }
  return { percent: whole(values[0]) };
}

function whiskerSpecs(sections, count, { loose = false } = {}) {
  const list = rows(sections, "whiskers");
  if (!Number.isInteger(count) || count < 1 || count > 512 || (!loose && list.length > 16)) {
    fail("model.whiskers");
  }
  const result = [];
  for (const line of list.slice(0, 16)) {
    const parsed = numbers(line);
    if (loose) {
      if (parsed.length < 2) continue;
      const start = clampInt32(parsed[0]), end = clampInt32(parsed[1]);
      if (start === end) break;
      if (start >= 0 && start < count && end >= 0 && end < count) result.push({ start, end });
      continue;
    }
    if (![2, 3].includes(parsed.length) || !parsed.slice(0, 3).every(int32)) fail("model.whiskerRow");
    const [start, end] = parsed.map(whole);
    if (start < 0 || start >= count || end < 0 || end >= count) fail("model.whiskerEnd");
    if (start === end) break;
    result.push({ start, end });
  }
  return result;
}

function moveSpecs(sections, count, { loose = false } = {}) {
  const list = rows(sections, "move");
  if (!Number.isInteger(count) || count < 1 || count > 256 || (!loose && list.length > 512)) {
    fail("model.moves");
  }
  const result = [];
  for (const line of loose ? list.slice(0, 512) : list) {
    const parsed = numbers(line);
    if (loose) {
      if (parsed.length < 4) continue;
      const target = clampInt32(parsed[0]), reference = parsed.length >= 5 ? clampInt32(parsed[4]) : target;
      if (target < 0 || target >= count || reference < 0 || reference >= count) continue;
      result.push({ target, reference, offset: parsed.slice(1, 4).map(clampInt16) });
      continue;
    }
    const row = parsed.map(whole);
    if (![4, 5].includes(row.length) || !row.every(Number.isInteger)) fail("model.moveRow");
    const target = row[0], reference = row.length >= 5 ? row[4] : target;
    if (target < 0 || target >= count || reference < 0 || reference >= count) {
      fail("model.moveBalls");
    }
    const offset = row.slice(1, 4);
    if (offset.some(value => value < -32768 || value > 32767)) fail("model.moveOffset");
    result.push({ target, reference, offset });
  }
  return result;
}

function projectBallSpecs(sections, count, { loose = false } = {}) {
  const list = rows(sections, "project ball");
  if (!Number.isInteger(count) || count < 1 || count > 512 || (!loose && list.length > 512)) {
    fail("model.projections");
  }
  const result = [];
  for (const line of loose ? list.slice(0, 512) : list) {
    const parsed = numbers(line);
    if (loose) {
      if (parsed.length < 3) continue;
      const anchor = clampInt32(parsed[0]), target = clampInt32(parsed[1]), percent = clampInt32(parsed[2]);
      if (anchor >= 0 && anchor < count && target >= 0 && target < count) result.push({ anchor, target, percent });
      continue;
    }
    const row = parsed.map(whole);
    if (row.length !== 3 || !row.every(Number.isInteger)) fail("model.projectRow");
    const [anchor, target, percent] = row;
    if (anchor < 0 || anchor >= count || target < 0 || target >= count) fail("model.projectEnd");
    if (!int32(percent)) fail("model.projectPercent");
    result.push({ anchor, target, percent });
  }
  return result;
}

function addedAnatomySpecs(sections, baseCount, { loose = false } = {}) {
  if (!Number.isInteger(baseCount) || baseCount < 1 || baseCount > 256) fail("model.addedBase");
  const list = rows(sections, "add ball");
  if (list.length + baseCount > 512) fail("model.addedTotal");
  const result = [];
  list.forEach((line, index) => {
    const row = loose ? looseAddBallRow(line) : numbers(line);
    if ((!loose && (row.length < 13 || row.length > 15)) || !row.every(int32)) fail("model.addedRow");
    let parent = whole(row[0]), offset = row.slice(1, 4).map(whole);
    if (parent < 0 || parent >= baseCount + index) {
      if (!loose) fail("model.addedParent");
      parent = 0;
      offset = [0, 0, 0];
    } else if (parent >= baseCount) {
      const previous = result[parent - baseCount];
      parent = previous.parent;
      offset = offset.map((value, axis) => (value + previous.offset[axis]) | 0);
    }
    if (loose) offset = offset.map(clampInt16);
    else if (offset.some(value => value < -32768 || value > 32767)) {
      fail("model.addedOffset");
    }
    result.push({ parent, offset, fuzz: whole(row[7]), sizeValue: whole(row[10]) });
  });
  for (const override of sizeOverrideSpecs(sections, baseCount + result.length, { loose })) {
    if (override.ball >= baseCount) result[override.ball - baseCount].sizeValue = override.size;
  }
  return result;
}

// [Key Balls] as server/petz/assets.py _key_ball_references reads them: the master's rows, replaced by the definition's
// when it has the section; the first number of each row is a base ball, or negative for none.
function keyBalls(master, definition, count, slots, { loose = false } = {}) {
  let references = slots.map(() => -1);
  for (const sections of [master, definition]) {
    const rows = sections.get('key balls');
    if (!rows) continue;
    references = slots.map(row => {
      if (rows.length <= row) return -1;
      const raw = numbers(rows[row])[0];
      if (loose) {
        const value = raw === undefined ? 0 : whole(Math.trunc(raw));
        return !int32(value) || value >= count ? -1 : value;
      }
      if (!int32(raw) || raw >= count) throw Error('A [Key Balls] row is neither a base ball nor a negative none.');
      return raw;
    });
  }
  return references;
}
// The head's members as server/petz/assets.py head_rotation_specs finds them: the base head balls, each added ball of a
// head body area (its own column, else its parent's; a head ball added takes the area of the last line neighbour of
// another area, lines read from the last), and the whisker ends.
function headMembers(base, definition, { loose = false } = {}) {
  const count = base.baseBallCount, categories = [...NATIVE_BASE_BODY_AREAS[base.species]];
  (definition.get('add ball') ?? []).forEach((line, index) => {
    const values = loose ? looseAddBallRow(line) : numbers(line), area = values[11];
    const parent = base.attachments.balls[index]?.parent;
    if (values.length < 13 || !int32(area) || (!loose && (area < 0 || area > 20))) {
      throw Error('An added ball of the head needs a body area from 0 to 20.');
    }
    if (!Number.isInteger(parent) || parent < 0 || parent >= count + index) throw Error('An added ball of the head needs an earlier parent ball.');
    const omitted = base.attachments.balls[index]?.omitted;
    categories.push(area === 0 && (!loose || !omitted) ? categories[parent] : whole(area));
  });
  const lines = [...base.lines, ...base.attachments.lines];
  for (let ball = count; ball < categories.length; ball++) {
    if (categories[ball] !== 8) continue;
    let area = 8;
    for (let at = lines.length - 1; at >= 0; at--) {
      const { start, end } = lines[at];
      if (start !== ball && end !== ball) continue;
      const other = start === ball ? end : start;
      if (categories[other] !== 1 && categories[other] !== 8) area = categories[other];
    }
    categories[ball] = area;
  }
  const versions = rows(definition, 'lnz version');
  if (versions.length === 1 && (Number.parseInt(versions[0], 10) || 0) > 1) {
    BODY_GROUPS.forEach((name, index) => {
      if (name === null) return;
      for (const row of rows(definition, name)) {
        const ball = whole(Math.trunc(numbers(row)[0]));
        if (ball >= count && ball < categories.length) categories[ball] = index + 1;
      }
    });
  }
  const members = new Set(base.head.balls);
  for (let ball = count; ball < categories.length; ball++) if (inHead(categories[ball])) members.add(ball);
  for (const { end } of [...base.whiskers, ...base.attachments.whiskers]) members.add(end);
  return [...members].sort((a, b) => a - b);
}

// Read these keys only for renderers that turn the head, sort balls by depth or shade the coat.
export function previewPassSpecs(base, definition, masterSections, { loose = false } = {}) {
  const count = base.baseBallCount;
  const order = keyBalls(masterSections, definition, count, [0, 3, 6, 4, 5], { loose });
  const neck = keyBalls(masterSections, definition, count, [2], { loose })[0];
  // Scalar LNZ fields use the signed decimal prefix of the first row.
  const slope = definition.get("z shade slope")?.[0] ?? masterSections.get("z shade slope")?.[0];
  const contrast = Number.parseInt(slope, 10) || 0;
  if (!int32(contrast)) fail("model.integers", { section: "Z Shade Slope", count: 1 });
  return { depthOrder: { headBall: order[0], mouthBalls: order.slice(1) },
    shading: { referenceBalls: keyBalls(masterSections, definition, count, [1, 8], { loose }), contrast },
    headRotation: { pivot: neck >= 0 ? neck : null, balls: headMembers(base, definition, { loose }) } };
}

// Head or feet enlargement: percentage and balance, the members (the body categories the area selects, after the
// definition's own group rows from LNZ version 2 and its whisker ends), BHD sizes and the breed's size offsets.
function enlargementSpecs(sections, species, sizes, area, { loose = false } = {}) {
  const areas = NATIVE_BASE_BODY_AREAS[species];
  if (!areas || sizes.length !== 67) fail(`model.${area}Skeleton`);
  const integers = (line, count, label) => {
    const values = numbers(line);
    if (values.length !== count || !values.every(int32)) fail("model.integers", { section: label, count });
    return values.map(whole);
  };
  const label = `${title(area)} Enlargement`, list = rows(sections, `${area} enlargement`);
  if (!loose && list.length && list.length !== 2) fail("model.enlargementLines", { section: label });
  const [percent, balance] = loose
    ? [list.length >= 1 ? looseInt(list[0], 100) : 100, list.length >= 2 ? looseInt(list[1], 0) : 0]
    : list.length ? list.map(row => integers(row, 1, label)[0]) : [100, 0];
  const included = area === "head" ? inHead : inFeet;
  const bodyAreas = [...areas];
  const members = new Set(bodyAreas.flatMap((category, ball) => included(category) ? [ball] : []));
  const versions = rows(sections, "lnz version");
  if (!loose && versions.length > 1) fail("model.version");
  const version = versions.length ? (loose ? looseInt(versions[0], 1) : integers(versions[0], 1, "LNZ Version")[0]) : 1;
  if (version > 1) {
    BODY_GROUPS.forEach((name, index) => {
      if (name === null) return;
      const category = index + 1, list = rows(sections, name);
      if (!loose && list.length > 512) fail("model.groupEntries");
      for (const row of loose ? list.slice(0, 512) : list) {
        const ball = loose ? looseInt(row, -1) : integers(row, 1, name)[0];
        if (ball < 0 || ball >= 512) {
          if (loose) continue;
          fail("model.groupBall", { section: name });
        }
        if (ball < sizes.length) {
          bodyAreas[ball] = category;
          if (included(category)) members.add(ball);
          else members.delete(ball);
        }
      }
    });
  }
  for (const whisker of whiskerSpecs(sections, 512, { loose })) {
    if (whisker.end < sizes.length) {
      bodyAreas[whisker.end] = 14;
      if (area === "head") members.add(whisker.end);
      else members.delete(whisker.end);
    }
  }
  const ballRows = rows(sections, "ballz info");
  const offsets = loose
    ? Array.from({ length: sizes.length }, (_, ball) => {
      const line = ballRows[ball];
      return line === undefined ? 0 : clampInt16(looseBallzInfoRow(line)[5]);
    })
    : ballRows.map(row => {
      const values = numbers(row);
      if (values.length < 6) fail(`model.${area}Offsets`);
      if (!int32(values[5])) fail("model.sizeValue");
      return whole(values[5]);
    });
  if (offsets.length !== sizes.length || sizes.some(size => !Number.isInteger(size) || size < -32768 || size > 32767)) {
    fail(`model.${area}Sizes`);
  }
  for (const row of sizeOverrideSpecs(sections, sizes.length + rows(sections, "add ball").length, { loose })) {
    if (row.ball < sizes.length) offsets[row.ball] = row.size;
  }
  return { percent, balance, ...(area === "head" ? { pivot: HEAD_PIVOTS[species], bodyAreas } : {}),
    balls: [...members].sort((a, b) => a - b), baseSizes: [...sizes], sizeOffsets: offsets };
}

// The eyes: the definition's [Eyes] or the master's (right and left eye, then right and left iris), the lid colour of
// [256 eyelid color] (master, then the definition), each drawn colour through the circle's draw-time aliases.
function eyeSpecs(master, sections, balls, colors, { loose = false } = {}) {
  const ownEyes = sections.get("eyes");
  const list = loose ? (ownEyes?.length >= 2 ? ownEyes.slice(0, 2) : rows(master, "eyes").slice(0, 2))
    : (sections.has("eyes") ? sections.get("eyes") : rows(master, "eyes"));
  if (list.length !== 2) fail("model.eyeRows");
  const pairs = list.map(line => {
    const parsed = numbers(line);
    return loose ? parsed.slice(0, 2).map(clampInt32) : parsed;
  });
  if (pairs.some(pair => pair.length !== 2 || pair.some(value => !Number.isInteger(value) || value < 0 || value >= balls.length))) {
    fail("model.eyeIndices");
  }
  const ids = pairs.flat().map(whole);
  if (new Set(ids).size !== 4) fail("model.eyeBalls");
  let color = 244, material = 0;
  for (const source of [master, sections]) {
    const lid = rows(source, "256 eyelid color");
    if (!lid.length) continue;
    const values = numbers(lid[0]);
    if (loose) {
      if (!values.length) continue;
      const raw = clampInt32(values[0]);
      color = raw < 0 || raw >= 256 ? looseColorTableIndex(raw, colors.length) : nativeDefinitionColor(raw);
      if (values.length >= 2) material = clampInt32(values[1]);
      continue;
    }
    if (lid.length !== 1 || values.length < 1 || values.length > 2 || !values.every(int32)) fail("model.lidRow");
    const raw = whole(values[0]);
    color = nativeDefinitionColor(raw);
    if (values.length === 2) material = whole(values[1]);
  }
  const drawn = index => {
    const entry = nativeCircleColor(index);
    if (!Number.isInteger(entry) || entry < 0 || entry >= colors.length) {
      if (loose) return colors[0];
      fail("model.eyeColor");
    }
    return colors[entry];
  };
  const side = (ball, iris) => ({ ball, iris, color: drawn(balls[ball].colorIndex), irisColor: drawn(balls[iris].colorIndex) });
  return { right: side(ids[0], ids[2]), left: side(ids[1], ids[3]),
    lidColor: drawn(color), colorIndex: color, defaultColorIndex: color, material };
}

function paintballSpecs(sections, ballCount, colors, { loose = false, textureCount = rows(sections, "texture list").length } = {}) {
  const list = rows(sections, "paint ballz");
  if (list.length > (loose ? 4096 : 512)) fail("model.paintCount");
  const paintColor = (value, allowNone = false) => {
    if (allowNone && value === -1) return null;
    if (loose && (value < 0 || value > 255)) return colors[looseColorTableIndex(value, colors.length)];
    const resolved = nativeDefinitionColor(value);
    if (value < 0 || value > 255 || resolved < 0 || resolved >= colors.length) fail("model.paintColor");
    return colors[resolved];
  };
  const result = [];
  for (const line of list) {
    let row = numbers(line, "paint ballz");
    if (loose) {
      if (row.length < 6 || !row.slice(0, 12).every(Number.isFinite)) continue;
      row = PAINT_BALL_DEFAULTS.map((fallback, index) => {
        if (index >= row.length) return fallback;
        return index >= 2 && index < 5 ? row[index] : clampInt32(row[index]);
      });
    } else {
      if (![11, 12].includes(row.length) || !row.every(Number.isFinite)) fail("model.paintValues");
      if (row.some((value, index) => (index < 2 || index >= 5) && !int32(value))) {
        fail("model.paintIntegers");
      }
    }
    const ball = whole(row[0]), percent = whole(row[1]);
    if (ball < 0 || ball >= (loose ? 512 : ballCount)) {
      if (loose) continue;
      fail("model.paintParent");
    }
    if (ball >= ballCount) continue;
    const length = Math.hypot(row[2], row[3], row[4]);
    if (length === 0 || !Number.isFinite(length)) {
      if (loose) continue;
      fail("model.paintDirection");
    }
    let [fill, edge, fuzz, outline, group, texture] = row.slice(5, 11).map(whole);
    const rawFill = fill;
    if (loose) {
      texture = looseTextureIndex(texture, textureCount);
      if (fill < 0 || fill > 255) {
        const mapped = looseColorTableIndex(fill, colors.length);
        // nativePaintballColor applies nativeDefinitionColor (0 -> 244), so keep white entry 0 on 245.
        fill = mapped === 0 && colors.length > 245 ? 245 : mapped;
        texture = -1;
      }
      if (edge < -1) edge = -1;
      if (outline < -4) outline = -4;
      if (group >= 15) group = -1;
    }
    if (fill < 0 || texture < -1 || texture >= textureCount) fail("model.paintFill");
    const color = paintColor(rawFill), outlineColor = paintColor(edge, true);
    result.push({ ball, sizePercent: percent, direction: row.slice(2, 5), colorIndex: fill, color,
      outlineColorIndex: edge, outlineColor: [-1, -3, -4].includes(outline) ? null : outlineColor,
      fuzz, outline, colorGroup: group, texture, project: row.length === 12 ? row[11] !== 0 : true });
  }
  return result;
}

// assets.py breed_geometry: balls (base, then added), omissions, Move as fixed shifts of the decoded frames (the base
// frames the model keeps), Linez, whiskers and paint markings.
function breedGeometry(sections, sizes, frames, colors, enableTransparency = false,
  { loose = false, textureCount = rows(sections, "texture list").length } = {}) {
  const rowValues = (section, line, minimum) => {
    const row = numbers(line);
    if (row.length < minimum || !row.every(Number.isFinite)) fail("model.rowValues", { section, minimum });
    return row;
  };
  // field: the kind of index, petEditor.refusal.model.index.<field>.
  const index = (value, count, field) => {
    if (!Number.isInteger(value) || value < 0 || value >= count) fail(`model.index.${field}`, { value, count });
    return whole(value);
  };
  const ballColorIndex = value => {
    if (loose && (value < 0 || value >= 256)) return looseColorTableIndex(value, colors.length);
    return nativeDefinitionColor(index(value, 256, "palette"));
  };
  const color = (value, allowNone = false) => {
    if (allowNone && value === -1) return null;
    const resolved = ballColorIndex(value);
    if (resolved >= colors.length) fail("model.lnzColor");
    return colors[resolved];
  };
  // Mixed looks can inherit colour -1 from an unoutlined parent but keep a drawn edge.
  // nativeColorTableByte maps -1 to palette entry 0, without the definition alias for colour 0.
  const outlineColor = (value, mode) => {
    if (value === -1) return mode !== -1 && mode !== -3 ? colors[0] : null;
    if (loose && (value < 0 || value >= 256)) {
      return mode !== -1 && mode !== -3 ? colors[looseColorTableIndex(value, colors.length)] : null;
    }
    return color(value, true);
  };
  const rawBallRows = rows(sections, "ballz info");
  const base = loose
    ? Array.from({ length: sizes.length }, (_, ball) =>
      rawBallRows[ball] === undefined ? [...BALLZ_INFO_DEFAULTS] : looseBallzInfoRow(rawBallRows[ball]))
    : rawBallRows.map(line => rowValues("Ballz Info", line, 8));
  if (base.length !== sizes.length) fail("model.ballzCount");
  const balls = base.map((rawRow, ball) => {
    const row = rawRow;
    const outline = loose ? looseBallOutline(row[4]) : row[4];
    const outOfRangeColor = loose && (row[0] < 0 || row[0] >= 256);
    const texture = outOfRangeColor ? -1 : loose ? looseTextureIndex(row[7], textureCount) : row[7];
    return {
      radius: Math.max(0, (sizes[ball] + row[5]) / 2),
      color: color(row[0]), colorIndex: ballColorIndex(Math.trunc(row[0])),
      outlineColor: outlineColor(row[1], row[4]),
      ...(enableTransparency && { outlineColorIndex: row[1] }),
      fuzz: row[3], outline, texture, visible: true, omitted: false, parent: null,
    };
  });
  for (const line of rows(sections, "add ball")) {
    const row = loose ? looseAddBallRow(line) : rowValues("Add Ball", line, 13);
    let parent, offset = row.slice(1, 4), invalidParent = false;
    if (loose && (row[0] < 0 || row[0] >= balls.length)) {
      parent = 0;
      offset = [0, 0, 0];
      invalidParent = true;
    } else {
      parent = index(row[0], balls.length, "addballParent");
      if (loose && parent >= sizes.length) {
        const previous = balls[parent];
        parent = previous.parent;
        offset = offset.map((value, axis) => (value + previous.offset[axis]) | 0);
      }
    }
    if (loose) offset = offset.map(clampInt16);
    const hasReference = loose ? (row[14] >= 0 && row[14] < sizes.length) : row.length >= 15 && row[14] !== -1;
    const reference = hasReference ? index(row[14], sizes.length, "sizeReference") : null;
    const diameter = row[10] + (reference !== null ? balls[reference].radius * 2 : 0);
    if (!loose && diameter < 0 && reference === null && row[10] !== -1) fail("model.addedDiameter");
    const outline = loose ? looseBallOutline(row[9]) : row[9];
    const outOfRangeColor = loose && (row[4] < 0 || row[4] >= 256);
    const rawTexture = row.length >= 14 ? row[13] : -1;
    const texture = outOfRangeColor ? -1 : loose ? looseTextureIndex(rawTexture, textureCount) : rawTexture;
    balls.push({
      radius: Math.max(0, diameter / 2), sizeValue: row[10],
      color: color(row[4]), colorIndex: ballColorIndex(Math.trunc(row[4])),
      outlineColor: outlineColor(row[5], row[9]), fuzz: row[7],
      ...(enableTransparency && { outlineColorIndex: row[5] }),
      outline, texture,
      visible: !invalidParent && row[12] === 0, omitted: invalidParent, parent, offset,
      addGroup: loose && row[12] !== 0 ? 1 : row[12], sizeReference: reference,
    });
  }
  for (const line of rows(sections, "omissions")) {
    if (loose) {
      const parsed = numbers(line);
      if (!parsed.length) continue;
      const id = clampInt32(parsed[0]);
      if (id < 0 || id >= balls.length) continue;
      balls[id].visible = false;
      balls[id].omitted = true;
      continue;
    }
    const raw = rowValues("Omissions", line, 1)[0];
    const ball = balls[index(raw, balls.length, "omittedBall")];
    ball.visible = false;
    ball.omitted = true;
  }
  if (!balls.some(ball => ball.visible && ball.radius > 0)) fail("model.visible");
  const points = frames.map(frame => frame.map(point => [...point]));
  if (!points.length || points.some(frame => frame.length !== sizes.length)) fail("model.frame");
  for (const line of rows(sections, "move")) {
    if (loose) {
      const parsed = numbers(line);
      if (parsed.length < 4) continue;
      const id = clampInt32(parsed[0]);
      if (id < 0 || id >= sizes.length) continue;
      for (const frame of points) for (let axis = 0; axis < 3; axis++) frame[id][axis] += clampInt16(parsed[axis + 1]);
      continue;
    }
    const row = rowValues("Move", line, 4);
    const ball = index(row[0], sizes.length, "movedBall");
    for (const frame of points) for (let axis = 0; axis < 3; axis++) frame[ball][axis] += row[axis + 1];
  }
  const before = sections.has("draw linez before ballz") ? sections.get("draw linez before ballz") : ["1"];
  let defaultDrawAfter;
  if (loose) {
    defaultDrawAfter = (before.length ? looseInt(before[0], 1) : 1) === 0;
  } else {
    const beforeValues = before.length === 1 ? numbers(before[0]) : [];
    if (beforeValues.length !== 1 || !int32(beforeValues[0])) fail("model.drawLinezBefore");
    defaultDrawAfter = beforeValues[0] === 0;
  }
  const thicknessRow = rows(sections, "default linez thickness")[0];
  const defaultThickness = thicknessRow !== undefined ? (Number.parseInt(thicknessRow, 10) || 0) : 100;
  // The game keeps at most 512 lines (the LnZ's line records, 40 bytes each from +37d4 to +87d4).
  const linez = rows(sections, "linez");
  if (!loose && linez.length > 512) fail("model.linezCount");
  const lines = [];
  for (const line of linez) {
    let row;
    if (loose) {
      const parsed = numbers(line);
      if (parsed.length < 2) continue;
      row = parsed.map(clampInt32);
      const defaults = [0, 0, 0, -1, 244, 244, defaultThickness, defaultThickness];
      if (row.length < 8) row = [...row, ...defaults.slice(row.length)];
      if (row[0] < 0 || row[1] < 0 || row[0] >= balls.length || row[1] >= balls.length ||
          balls[row[0]].omitted || balls[row[1]].omitted) {
        continue;
      }
    } else {
      row = rowValues("Linez", line, 8);
    }
    const start = index(row[0], balls.length, "lineStart"), end = index(row[1], balls.length, "lineEnd");
    if (!loose && Math.min(row[6], row[7]) < 0) fail("model.lineThickness");
    const fill = loose && row[3] < -1 ? -2 : row[3];
    const textureBall = fill === -1 ? start : fill === -2 ? end : null;
    let drawAfter = defaultDrawAfter;
    if (row.length > 9) {
      if (!int32(row[9])) fail("model.lineDrawAfter");
      if (row[9] !== -1) drawAfter = row[9] !== 0;
    }
    const hiddenOutline = loose && row.length > 8 && ![-2, -1, 0, 1].includes(row[8]);
    const startWidth = hiddenOutline ? 0 : Math.max(0, row[6]) / 100;
    const endWidth = hiddenOutline ? 0 : Math.max(0, row[7]) / 100;
    lines.push({
      start, end, fuzz: row[2],
      color: textureBall !== null ? balls[textureBall].color : color(fill),
      textureBall, colorIndex: textureBall !== null ? fill : ballColorIndex(Math.trunc(fill)),
      leftColor: color(loose && row[4] < -1 ? -1 : row[4], true),
      rightColor: color(loose && row[5] < -1 ? -1 : row[5], true),
      ...(enableTransparency && { leftColorIndex: row[4], rightColorIndex: row[5] }),
      startWidth, endWidth, drawAfter, extra: hiddenOutline ? [-1] : row.slice(8),
    });
  }
  if (lines.length > 512) fail("model.linezCount");
  const whiskers = whiskerSpecs(sections, balls.length, { loose });
  for (const whisker of whiskers) balls[whisker.end].whiskerTip = true;
  return { baseBallCount: sizes.length, balls, lines, whiskers, frames: points,
    paintballs: paintballSpecs(sections, balls.length, colors, { loose, textureCount }) };
}

function anatomyParameters(sections, species, sizes, ballCount, added, { loose = false } = {}) {
  const head = enlargementSpecs(sections, species, sizes, "head", { loose });
  const feet = enlargementSpecs(sections, species, sizes, "feet", { loose });
  return { extensions: extensionSpecs(sections, { loose }), legs: legExtensionSpecs(sections, { loose }),
    ears: earExtensionSpecs(sections, { loose }),
    head: { percent: head.percent, balance: head.balance }, feet: { percent: feet.percent, balance: feet.balance },
    sizeOffsets: head.sizeOffsets, moves: moveSpecs(sections, sizes.length, { loose }),
    thinFat: thinFatSpecs(sections, ballCount, { loose }),
    projections: projectBallSpecs(sections, ballCount, { loose }), added };
}

// native-lnz-loading.js reads one integer per line, replacing the master's whole list if the section is present.
// The table has 512 slots even when the model draws only a subset of them.
function applyNoTextureRotate(balls, adult, master, { loose = false } = {}) {
  const list = adult.get("no texture rotate") ?? rows(master, "no texture rotate");
  for (const [index, line] of list.entries()) {
    const ball = Number.parseInt(line, 10) || 0;
    if (index === 0 && ball === -1) {
      for (const item of balls) item.noTextureRotate = true;
      return;
    }
    if (ball < 0 || ball >= 512) {
      if (loose) continue;
      fail("model.groupBall", { section: "No Texture Rotate" });
    }
    if (ball < balls.length) balls[ball].noTextureRotate = true;
  }
}

// The compact individual model (individual_model without the four raw fields the raw-frame cache restores: raw frames,
// frame rotations, frame flags and size changes). adult, juvenile and master are section maps; directory the decoded
// species BHD, group the animation's BDT bytes, palette the breed's colours.
export function assemblePreviewModel({ species, file, adult, juvenile, master, directory, group, animation, palette,
  enableTransparency = false, loose = false, textureCount }) {
  const animations = directory.groups;
  if (!Number.isInteger(animation) || animation < 0 || animation >= animations.length) {
    fail("model.animation", { last: animations.length - 1 });
  }
  const sizes = directory.sizes;
  const frames = animations[animation].map(offset => decodeRawBallFrame(group, offset, sizes.length).points);
  if (!frames.length) fail("model.frames");
  const geometry = breedGeometry(adult, sizes, frames, palette, enableTransparency, { loose, textureCount });
  const count = geometry.baseBallCount, first = animation === 0 ? 0 : directory.groupEnds[animation - 1];
  const head = enlargementSpecs(adult, species, sizes, "head", { loose });
  const overrides = sizeOverrideSpecs(adult, geometry.balls.length, { loose });
  let balls = geometry.balls;
  if (overrides.length) {
    balls = balls.map(ball => ({ ...ball }));
    for (const row of overrides) {
      if (row.ball < count) balls[row.ball].radius = Math.max(0, ((sizes[row.ball] + row.size) | 0) / 2);
      else balls[row.ball].sizeValue = row.size;
    }
    for (const ball of balls.slice(count)) {
      ball.radius = Math.max(0, ball.sizeValue / 2 + (ball.sizeReference !== null ? balls[ball.sizeReference].radius : 0));
    }
  }
  applyNoTextureRotate(balls, adult, master, { loose });
  const own = balls.slice(0, count), inBase = row => row.start < count && row.end < count;
  function splitConnections(rows) {
    const base = [], added = [], positions = [];
    rows.forEach((row, index) => {
      if (inBase(row)) base.push(row);
      else {
        added.push(row);
        positions.push(index);
      }
    });
    return [base, added, positions[0] < base.length ? positions : null];
  }
  const [lines, addedLines, linePositions] = splitConnections(geometry.lines);
  const [whiskers, addedWhiskers, whiskerPositions] = splitConnections(geometry.whiskers);
  const horseHair = parseHorseHairSections(adult);
  const model = {
    baseBallCount: count, geometryVersion: 2, breed: file.replace(/\.[^.]*$/, ""), species,
    ...(horseHair ? { horseHair } : {}),
    balls: own, lines, whiskers,
    paintballs: geometry.paintballs.filter(row => row.ball < count),
    frames: geometry.frames.map(frame => frame.slice(0, count)),
    frameHeadings: frames.map(() => null), animation, animationCount: animations.length, frameIds: null,
    resourceFrameIds: frames.map((_, index) => first + index),
    source: { breed: file, lnz: "saved-adult", skeleton: species === "cat" ? "Catz 5 Rez.dll" : "Dogz 5 Rez.dll",
      appearance: "individual-saved-lnz" },
    limitations: [], palette,
    extensions: extensionSpecs(adult, { loose }), legs: legExtensionSpecs(adult, { loose }), head,
    eyes: eyeSpecs(master, adult, own, palette, { loose }),
    ears: earExtensionSpecs(adult, { loose }), feet: enlargementSpecs(adult, species, sizes, "feet", { loose }),
    scales: defaultScaleSpecs(adult, { loose }),
    sizing: { baseSizes: [...sizes], sizeOffsets: [...head.sizeOffsets], drawSmallBalls: drawSmallBalls(adult, { loose }), overrides,
      thinFat: thinFatSpecs(adult, geometry.balls.length, { loose }) },
    moves: moveSpecs(adult, count, { loose }), projections: projectBallSpecs(adult, geometry.balls.length, { loose }),
    attachments: {
      balls: balls.slice(count), lines: addedLines,
      ...(linePositions && { linePositions }),
      whiskers: addedWhiskers,
      ...(whiskerPositions && { whiskerPositions }),
      paintballs: geometry.paintballs.filter(row => row.ball >= count),
    },
  };
  // The juvenile definition is checked as a complete geometry of the same skeleton.
  const child = breedGeometry(juvenile, sizes, [frames[0]], palette, false, { loose });
  const adultAdded = addedAnatomySpecs(adult, sizes.length, { loose });
  const juvenileAdded = addedAnatomySpecs(juvenile, sizes.length, { loose });
  model.ageScales = {
    scope: "partial-anatomy", adult: defaultScaleSpecs(adult, { loose }), juvenile: defaultScaleSpecs(juvenile, { loose }),
    anatomy: {
      adult: anatomyParameters(adult, species, sizes, sizes.length + adultAdded.length, adultAdded, { loose }),
      juvenile: { ...anatomyParameters(juvenile, species, sizes, sizes.length + juvenileAdded.length, juvenileAdded, { loose }),
        baseFuzz: child.balls.slice(0, count).map(ball => ball.fuzz),
        paintballs: child.paintballs.map(({ ball, sizePercent, direction, fuzz }) => ({ ball, sizePercent, direction, fuzz })) },
    },
  };
  return model;
}

// The coat textures the model draws, as [texture index, colour] pairs in order: visible balls but whisker tips, line
// coats of a line's endpoint, paint markings; colours 10 to 149 only.
export function previewTextureRequests(model, textureCount, { loose = false } = {}) {
  const balls = [...model.balls, ...model.attachments.balls], requests = new Map();
  const add = (index, color) => requests.set(`${index}:${color}`, [index, color]);
  for (const ball of balls) {
    const index = ball.texture;
    if (!Number.isInteger(index) || index < -1 || index >= textureCount) fail("model.ballTexture");
    if (ball.visible && !ball.whiskerTip && index >= 0 && ball.colorIndex >= 10 && ball.colorIndex < 150) add(index, ball.colorIndex);
  }
  for (const line of [...model.lines, ...model.attachments.lines]) {
    const owner = line.textureBall;
    if (owner === null || owner === undefined) continue;
    if ((owner !== line.start && owner !== line.end) || owner < 0 || owner >= balls.length) {
      fail("model.lineTexture");
    }
    const ball = balls[owner], color = line.textureColorIndex ?? ball.colorIndex;
    if (balls[line.start].visible && balls[line.end].visible && ball.texture >= 0 && color >= 10 && color < 150) add(ball.texture, color);
  }
  for (const mark of [...model.paintballs, ...model.attachments.paintballs]) {
    if (!Number.isInteger(mark.ball) || mark.ball < 0 || mark.ball >= balls.length) fail("model.paintBall");
    if (!Number.isInteger(mark.texture) || mark.texture < -1 || mark.texture >= textureCount) {
      fail("model.paintTexture");
    }
    const ball = balls[mark.ball];
    if (ball.visible && !ball.whiskerTip && mark.texture >= 0 && mark.colorIndex >= 10 && mark.colorIndex < 150) add(mark.texture, mark.colorIndex);
  }
  if (!loose && requests.size > 64) fail("model.textureLimit");
  return [...requests.values()].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
}

// A bitmap resource's header: a .bmp file (BM) or a packed DIB.
function bitmapLayout(bytes) {
  const file = bytes.length >= 2 && bytes[0] === 0x42 && bytes[1] === 0x4d, base = file ? 14 : 0;
  if (bytes.length < base + 40) fail("model.bitmap");
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  return { file, base, view, header: view.getUint32(base, true), width: view.getInt32(base + 4, true),
    height: view.getInt32(base + 8, true), planes: view.getUint16(base + 12, true), bits: view.getUint16(base + 14, true),
    compression: view.getUint32(base + 16, true), used: view.getUint32(base + 32, true) };
}

function bitmapColors(layout, maxColors = 256) {
  const count = layout.used || maxColors, start = layout.base + layout.header;
  if (count < 1 || count > 256) fail("model.paletteCount");
  if (start + count * 4 > layout.view.byteLength) fail("model.paletteTruncated");
  const hex = at => layout.view.getUint8(at).toString(16).padStart(2, "0");
  return Array.from({ length: count }, (_, index) => {
    const at = start + index * 4;
    return `#${hex(at + 2)}${hex(at + 1)}${hex(at)}`;
  });
}

function bitfieldChannel(mask) {
  mask >>>= 0;
  if (!mask) return () => 0;
  let shift = 0;
  while (((mask >>> shift) & 1) === 0) shift++;
  const max = (mask >>> shift) >>> 0;
  if (max !== 0xffffffff && ((max + 1) & max) !== 0) return null;
  return pixel => Math.round(((((pixel >>> 0) & mask) >>> shift) * 255) / max);
}

// textures.py indexed_bitmap: an uncompressed 8-bit bitmap's palette indices, top row first.
export function indexedBitmap(bytes) {
  return readBitmap(bytes);
}

// Validate a loose .bmp texture file using the same uncompressed/bitfield 1..32-bit rules as previewTextureSources
// (accepting top-down rows, short indexed palettes, and trailing bytes beyond pixel data).
export function validateTextureBitmap(bytes) {
  if (!(bytes instanceof Uint8Array) || bytes.length < 54 || bytes[0] !== 0x42 || bytes[1] !== 0x4d) {
    fail("model.bitmap");
  }
  readBitmap(bytes, { width: 1024, height: 1024, nearest: () => 0 });
  return bytes;
}

function readBitmap(bytes, texture = null) {
  const layout = bitmapLayout(bytes), { view, width: columns, bits, compression } = layout;
  const rows = Math.abs(layout.height);
  if (texture && (columns > 1024 || rows > 1024)) fail("model.textureSize");
  const validHeader = texture
    ? [40, 52, 56, 108, 124].includes(layout.header) && bytes.length >= layout.base + layout.header
    : layout.header === 40;
  const indexed = (texture ? (bits === 1 || bits === 4 || bits === 8) : bits === 8) && compression === 0;
  const direct = Boolean(texture) && (
    ((bits === 16 || bits === 24 || bits === 32) && compression === 0) ||
    ((bits === 16 || bits === 32) && compression === 3)
  );
  if (layout.planes !== 1 || (!indexed && !direct) || columns <= 0 || !rows ||
      columns * rows > 1024 * 1024 || !validHeader) {
    fail("model.bitmap");
  }
  let rChannel = null, gChannel = null, bChannel = null;
  if (direct && (bits === 16 || compression === 3)) {
    if (compression === 3 && bytes.length < layout.base + 52) fail("model.bitmap");
    const rMask = compression === 3 ? view.getUint32(layout.base + 40, true) : 0x7c00;
    const gMask = compression === 3 ? view.getUint32(layout.base + 44, true) : 0x03e0;
    const bMask = compression === 3 ? view.getUint32(layout.base + 48, true) : 0x001f;
    rChannel = bitfieldChannel(rMask);
    gChannel = bitfieldChannel(gMask);
    bChannel = bitfieldChannel(bMask);
    if (!rChannel || !gChannel || !bChannel || (!rMask && !gMask && !bMask)) fail("model.bitmap");
  }
  const colors = indexed ? bitmapColors(layout, 1 << bits) : null;
  const stride = ((columns * bits + 31) >>> 5) * 4;
  const header = compression === 3
    ? layout.base + Math.max(layout.header, 52)
    : layout.base + layout.header + (colors?.length ?? 0) * 4;
  const start = layout.file ? view.getUint32(10, true) : header;
  if (start < header || start + stride * rows > bytes.length) fail("model.pixels");
  // Native texture drawing clips a bottom-up DIB to the declared texture surface,
  // defaulting to 256 by 256 when the [Texture List] row omits dimensions.
  const width = texture ? Math.min(columns, texture.width ?? 256) : columns;
  const height = texture ? Math.min(rows, texture.height ?? 256) : rows;
  const indices = new Uint8Array(width * height);
  for (let y = 0; y < height; y++) {
    const at = start + (layout.height > 0 ? height - 1 - y : rows - height + y) * stride;
    const rowStart = y * width;
    if (bits === 8) {
      indices.set(bytes.subarray(at, at + width), rowStart);
    } else if (bits === 4) {
      for (let x = 0; x < width; x++) {
        const byte = bytes[at + (x >>> 1)];
        indices[rowStart + x] = (x & 1) === 0 ? (byte >>> 4) & 0x0f : byte & 0x0f;
      }
    } else if (bits === 1) {
      for (let x = 0; x < width; x++) {
        indices[rowStart + x] = (bytes[at + (x >>> 3)] >>> (7 - (x & 7))) & 1;
      }
    } else if (bits === 24) {
      for (let x = 0, p = at; x < width; x++, p += 3) {
        indices[rowStart + x] = texture.nearest(bytes[p], bytes[p + 1], bytes[p + 2]);
      }
    } else if (bits === 32 && compression === 0) {
      for (let x = 0, p = at; x < width; x++, p += 4) {
        indices[rowStart + x] = texture.nearest(bytes[p], bytes[p + 1], bytes[p + 2]);
      }
    } else if (bits === 16) {
      for (let x = 0, p = at; x < width; x++, p += 2) {
        const word = view.getUint16(p, true);
        indices[rowStart + x] = texture.nearest(bChannel(word), gChannel(word), rChannel(word));
      }
    } else {
      for (let x = 0, p = at; x < width; x++, p += 4) {
        const dword = view.getUint32(p, true);
        indices[rowStart + x] = texture.nearest(bChannel(dword), gChannel(dword), rChannel(dword));
      }
    }
  }
  if (colors && indices.some(value => value >= colors.length)) fail("model.pixelIndex");
  return { width, height, indices, colors };
}

// assets.py breed_palette: the colours of the breed module's first 8-bit bitmap, in the module's resource order.
export function breedPalette(moduleBytes, file, fallbackPalette = null) {
  let small = null;
  for (const resource of readBreedModule(moduleBytes).resources) {
    if (resource.type !== "BMP") continue;
    const bytes = moduleBytes.subarray(resource.offset, resource.offset + resource.size), layout = bitmapLayout(bytes);
    if (layout.bits !== 8) continue;
    if (layout.header !== 40) fail("model.breedBitmap");
    const colors = bitmapColors(layout);
    if (colors.length >= 245) return colors;
    small ??= colors;
  }
  if (fallbackPalette) return fallbackPalette;
  if (small) return small;
  return fail("model.breedPalette", { file });
}

// textures.py remap_pixels for every ball colour 10 to 149 (140 rows of 256 entries), with the original's two shade
// tables (native-texture-images.js): the first for remap mode 1, the second for the others.
export function textureRemaps(mode) {
  const remaps = new Uint8Array(140 * 256), fixedGroup = mode > 1 ? Math.floor((mode - 10) / 10) : -1;
  for (let target = 10; target < 150; target++) {
    const group = Math.trunc((target - 10) / 10), shade = (target - 10) % 10;
    const offset = (mode > 0 ? group : 0) * 10 + (fixedGroup >= 0 ? 10 : 0);
    for (let source = 0; source < 256; source++) {
      let value = source;
      if (source >= 10 && source < 150) {
        const sourceGroup = Math.trunc((source - 10) / 10), sourceShade = (source - 10) % 10;
        if (mode === 1) value = 10 + NATIVE_TEXTURE_REMAP[shade][sourceShade];
        else {
          value = NATIVE_TEXTURE_BAND_REMAP[shade][sourceShade];
          if (sourceGroup !== fixedGroup) value += 10 + sourceGroup * 10;
        }
      }
      if (fixedGroup < 0 || value < 10) value = (value + offset) & 255;
      remaps[(target - 10) * 256 + source] = value;
    }
  }
  return remaps;
}

// The same 12-bit lookup serves RGB coats and indexed colours outside the breed palette.
const bgr = color => [5, 3, 1].map(at => parseInt(color.slice(at, at + 2), 16));
function texturePaletteLookup(palette) {
  const tables = new Uint8Array(1024);
  palette.forEach((color, index) => tables.set(bgr(color), index * 4));
  const { lookup } = createNativeBitmapPaletteTables(tables);
  return (blue, green, red) => lookup[((blue & 0xf0) << 4) | (green & 0xf0) | (red >>> 4)];
}

// A texture's pixels as the game reads them, through the texture's own colour table (native-texture-codec.js decode,
// 4376e0, which the texture load 4919a0 reaches through 4361b0): a pixel keeps its index where the table's colour is
// the palette's. Pixel 0, pixel 255 and every pixel of another colour take the palette's nearest colour (the lookup
// 464c00 builds, createNativeBitmapPaletteTables). palette: the breed's colours, which this preview draws in.
// Petz 5's COTTONWHITE, the white bunny's coat, has a table of its own. Its specks are pixel 64, pale grey in that
// table, which the game reads as palette 11. Read raw, 64 is in the game palette's orange band. Its white, pixel 0, is
// read as 245.
function gameTextureIndices(indices, colors, palette, nearest) {
  const read = colors.map((color, index) => {
    if (index !== 0 && index !== 255 && color === palette[index]) return index;
    return nearest(...bgr(color));
  });
  return indices.map(index => read[index]);
}

// The indexed sources of the requested textures: one per texture index, found by name in the breed module, the
// species library and Petz 5 Rez.dll (bitmaps: name -> [bytes or null per module]), their pixels read as the game
// reads them (gameTextureIndices) against palette, the breed's colours.
export function previewTextureSources(requests, definitions, bitmaps, palette) {
  const sources = new Map(), remaps = new Map();
  let nearest;
  for (const [index] of requests) {
    if (sources.has(index)) continue;
    const { name, mode } = definitions[index];
    const found = (bitmaps.get(name) ?? []).filter(bytes => bytes instanceof Uint8Array);
    if (!found.length) fail("model.textureMissing", { name });
    if (found.some(bytes => bytes.length !== found[0].length || bytes.some((value, at) => value !== found[0][at]))) {
      fail("model.textureAmbiguous", { name });
    }
    nearest ??= texturePaletteLookup(palette);
    const { width, height, indices, colors } = readBitmap(found[0], { ...definitions[index], nearest });
    const surfaceWidth = definitions[index].width ?? 256, surfaceHeight = definitions[index].height ?? 256;
    if (!remaps.has(mode)) remaps.set(mode, textureRemaps(mode));
    sources.set(index, { width, height, indices: colors ? gameTextureIndices(indices, colors, palette, nearest) : indices,
      remaps: remaps.get(mode),
      ...(surfaceWidth !== 256 || surfaceHeight !== 256 ? { surfaceWidth, surfaceHeight } : {}) });
  }
  return sources;
}

// The preview of a pet's definitions, made from the game's resources. source(request) asks the game
// (application.petEditor.preview): source() lists the breeds, source({breed, module, resources}) reads them.
// load({breed, adult, juvenile, animation, signal}) answers {base, pixels, textureSources, missingTextures} as
// individual-model.js loadIndividualModel does; breed is a row of the list, adult and juvenile the two definitions as
// text. missingTextures: "refuse" (the editor's: a texture none of the breed's modules holds is the model.textureMissing
// refusal) or "undrawn" (port tool, tools/petz/pet_picture: as the game draws a ball whose texture did not load, without
// it, in its colour, native-lnz-textures.js reportNativeLnzTextureLoadFailure); the load names those it left out.
export function createPreviewModels(source, { missingTextures = "refuse", paletteOverride = null,
  defaultPalette = null, looseTextures = false, loose = false, enableTransparency = false } = {}) {
  if (typeof source !== "function") throw new TypeError("The editor's preview requires the game's resources.");
  if (missingTextures !== "refuse" && missingTextures !== "undrawn") {
    throw new TypeError("The editor's preview requires a missing-texture mode.");
  }
  const palettes = new Map();
  async function read(breed, request, signal) {
    const answer = await source({ breed: breed.id, ...request });
    signal?.throwIfAborted();
    if (answer?.refused) fail("model.noResources", { breed: breed.name });
    if (!answer?.ready || !Array.isArray(answer.resources)) fail("model.noAnswer");
    return answer;
  }
  async function load({ breed, adult, juvenile, animation, furSeed, signal }) {
    signal?.throwIfAborted();
    const rawSpecies = breed?.species;
    const isHorse = rawSpecies === "horse" || /^horsez\/|\.horse$/i.test(breed?.container ?? "");
    if (!isHorse && rawSpecies !== "cat" && rawSpecies !== "dog") fail("model.breedSpecies");
    const species = isHorse ? "horse" : rawSpecies;
    const definitions = { adult: previewDefinition(adult, "adult", species, { loose, seed: furSeed }),
      juvenile: previewDefinition(juvenile, "juvenile", species, { loose, seed: furSeed }) };
    const textures = previewTextureList(definitions.adult, { looseTextures, loose });
    const names = [...new Set(textures.map(texture => texture.name).filter(Boolean))];
    const kind = species.toUpperCase();
    const answer = await read(breed, { module: !palettes.has(breed.id), resources: [
      { type: "BHD", name: kind }, { type: "BDT", name: `${kind}${animation}` }, { type: "LNZ", name: `${kind}MASTER` },
      ...names.map(name => ({ type: "BMP", name })),
    ] }, signal);
    const found = new Map(answer.resources.map(row => [`${row.type}:${row.name}`, row.bytes]));
    const file = breed.container.slice(breed.container.lastIndexOf("/") + 1);
    if (!palettes.has(breed.id)) {
      if (!(answer.module instanceof Uint8Array)) fail("model.noModule");
      palettes.set(breed.id, breedPalette(answer.module, file, defaultPalette));
    }
    // Palette swaps affect drawing. Texture decoding still uses the breed's original colour indices.
    const originalPalette = palettes.get(breed.id), palette = paletteOverride ?? originalPalette;
    // Horse breeds carry BHD/BDT/MASTER in module 0; cat/dog breeds read from the species library (module 1).
    const library = (type, name) => (isHorse ? found.get(`${type}:${name}`)?.[0] : undefined)
      ?? found.get(`${type}:${name}`)?.[1] ?? fail("model.noResource", { type, name });
    const directoryBytes = library("BHD", kind), directory = decodeRawFrameDirectory(directoryBytes);
    if (!Number.isInteger(animation) || animation < 0 || animation >= directory.groups.length) {
      fail("model.animation", { last: directory.groups.length - 1 });
    }
    // The master gives a definition without [Eyes] or [256 Eyelid Color] its rows; a saved pet's definition has both,
    // since the game's LnZ writer always writes them (native-lnz-materialized-writing.js with
    // native-lnz-materialized-sections.js). A breed whose definitions name no master (the Bunny's BN.lnz has no
    // [Default Linez File]) does not have it in its packet, so the game holds none for it: the master is then empty,
    // and a definition without [Eyes] is refused by the eyes' own check (model.eyeRows).
    const masterBytes = (isHorse ? found.get(`LNZ:${kind}MASTER`)?.[0] : undefined) ?? found.get(`LNZ:${kind}MASTER`)?.[1];
    const group = library("BDT", `${kind}${animation}`), master = masterBytes ? lnzSections(masterBytes) : new Map();
    const assembled = assemblePreviewModel({ species, file, ...definitions, master, directory, group, animation, palette,
      enableTransparency, loose, textureCount: textures.length });
    const bitmaps = new Map(names.map(name => [name, found.get(`BMP:${name}`) ?? []]));
    const lacking = new Set(missingTextures === "undrawn"
      ? textures.flatMap(({ name }, index) => name && bitmaps.get(name)?.some(bytes => bytes instanceof Uint8Array) ? [] : [index])
      : loose ? textures.flatMap(({ name }, index) => name ? [] : [index]) : []);
    const bare = item => lacking.has(item.texture) ? { ...item, texture: -1 } : item;
    const compact = lacking.size ? { ...assembled, balls: assembled.balls.map(bare), paintballs: assembled.paintballs.map(bare),
      attachments: { ...assembled.attachments, balls: assembled.attachments.balls.map(bare),
        paintballs: assembled.attachments.paintballs.map(bare) } } : assembled;
    const requests = previewTextureRequests(compact, textures.length, { loose });
    const textureSources = previewTextureSources(requests, textures, bitmaps, originalPalette);
    if (enableTransparency) for (const tile of textureSources.values()) tile.transparentIndex = 253;
    const groups = new Map([[animation, group]]);
    const resources = createNativeLiveRawResources({ actor: compact, rootKey: `${species}-individual-original`, species,
      directoryBytes, groups });
    const { model: base } = materializeNativeIndividualFrames(compact, resources, groups, { signal });
    const pixels = new Map(requests.map(([index, color]) =>
      [`${index}:${color}`, remapIndividualTexture(textureSources.get(index), color, palette)]));
    return { base, pixels, textureSources,
      nativePasses: () => previewPassSpecs(base, definitions.adult, master, { loose }),
      missingTextures: [...new Set([...lacking].map(index => textures[index].name).filter(Boolean))] };
  }
  return Object.freeze({ load });
}
