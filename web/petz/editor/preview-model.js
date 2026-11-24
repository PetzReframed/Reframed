import { encodeLnzText } from "./lnz-text.js";
import { lnzSections, readBreedModule } from "../custom-breed-file.js";
import { decodeRawFrameDirectory } from "../raw-frame-directory.js";
import { decodeRawBallFrame } from "../raw-frame-data.js";
import { createNativeLiveRawResources } from "../native-live-raw-resources.js";
import { materializeNativeIndividualFrames } from "../native-individual-resources.js";
import { remapIndividualTexture } from "../individual-model.js";
import { NATIVE_TEXTURE_REMAP, NATIVE_TEXTURE_BAND_REMAP } from "../native-texture-images.js";
import { NATIVE_BASE_BODY_AREAS } from "../native-lnz-ball-groups.js";
import { NATIVE_HEAD_FLAGS } from "../native-base-ball-sizes.js";
import { nativeDefinitionColor, nativeCircleColor } from "../color-state.js";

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
// holds the two assemblies equal. Only what the editor's renderer reads is made: the script-motion fields (default glue
// ball; frame headings are left empty) and the native passes the editor does not turn on (head rotation, frame
// composition, shading, actor tilt, depth order) are not, nor are the checks of their rows.
// The errors are the server's sentences, thrown as they are (an editor shows them as its preview errors).

const fail = message => { throw new Error(message); };
const int32 = value => Number.isInteger(value) && value >= -2147483648 && value <= 2147483647;
// Python's int() of a whole float: -0 becomes 0.
const whole = value => value + 0;
const title = word => word[0].toUpperCase() + word.slice(1);
const rows = (sections, name) => sections.get(name) ?? [];
// assets.py numbers: the numbers at the start of a row (the same rule lnz-fields.js reads its tokens by).
const numbers = line => {
  const prefix = /^[\s,\d.+-]+/.exec(line);
  return prefix ? Array.from(prefix[0].matchAll(/[-+]?(?:\d+(?:\.\d*)?|\.\d+)/g), match => Number(match[0])) : [];
};
const MAX_DEFINITION = 262144;
// Body categories 1 to 20 (the original's DAT_005aaaa0 order); category 16 has no named section.
const BODY_GROUPS = Object.freeze(["body balls", "right leg balls", "left leg balls", "right hand balls",
  "left hand balls", "right foot balls", "left foot balls", "head balls", "right arm balls", "left arm balls",
  "right ear balls", "left ear balls", "tail balls", "whisker balls", "jowlz balls", null, "right brow balls",
  "left brow balls", "extra balls", "extra head balls"]);
// Head size scaling selects the head categories, feet scaling the hand and foot categories 4 to 7
// (native-base-ball-sizes.js); the head's pivot ball is the species'.
const HEAD_PIVOTS = Object.freeze({ cat: 24, dog: 52 });
const inHead = category => NATIVE_HEAD_FLAGS[category] === 1;
const inFeet = category => category >= 4 && category <= 7;

// One of the pet's definitions, checked as the server's individual preview checks it.
export function previewDefinition(text, label, species) {
  if (typeof text !== "string" || !text || text.length > MAX_DEFINITION || text.includes("\0")) {
    fail(`Individual ${label} LNZ must contain 1 to ${MAX_DEFINITION} characters without NUL`);
  }
  let bytes;
  try { bytes = encodeLnzText(text); } catch { fail(`Individual ${label} LNZ is not Windows-1252 text`); }
  if (text.split(/\r\n|\r|\n/).some(line => line.split(";", 1)[0].trim().startsWith("#"))) {
    fail("Individual preview requires resolved LNZ, without random variation blocks");
  }
  const sections = lnzSections(bytes);
  if (rows(sections, "default linez file").length) {
    fail("Individual preview requires complete embedded definitions, not file inheritance");
  }
  const own = sections.get("species");
  if (!own || own.length !== 1 || own[0] !== (species === "cat" ? "1" : "2")) {
    fail("Saved LNZ species does not match the selected resource breed");
  }
  if (rows(sections, "add ball").length + rows(sections, "ballz info").length > 512) {
    fail("Individual preview supports at most 512 balls");
  }
  return sections;
}

// textures.py individual: a saved row is "<path>.bmp <mode> 256 256"; the texture is the path's file name.
export function previewTextureList(sections) {
  const definitions = rows(sections, "texture list").map(row => {
    const parts = row.split(/\s+/);
    if (parts.length !== 4 || parts[2] !== "256" || parts[3] !== "256" || parts[1].length > 3) {
      fail("Saved texture preview requires four fields with native 256/256 tiling defaults");
    }
    const match = /^(\S+\.bmp)\s+(-?\d+)$/i.exec(`${parts[0]} ${parts[1]}`);
    if (!match) fail(`Unsupported Texture List row: ${parts[0]} ${parts[1]}`);
    const file = match[1].slice(Math.max(match[1].lastIndexOf("\\"), match[1].lastIndexOf("/")) + 1);
    const mode = Number(match[2]);
    if (mode < 0 || mode >= 150 || (mode >= 2 && mode < 10)) fail(`Unsupported texture remap mode: ${mode}`);
    return { name: file.slice(0, -4).toUpperCase(), mode };
  });
  if (definitions.length > 256) fail("Saved texture list exceeds 256 entries");
  return definitions;
}

function drawSmallBalls(sections) {
  const list = rows(sections, "draw small balls");
  if (!list.length) return true;
  const values = numbers(list[0]);
  if (list.length !== 1 || values.length !== 1 || !int32(values[0])) {
    fail("Invalid [Draw Small Balls]: expected one signed 32-bit integer");
  }
  return values[0] !== 0;
}

function extensionSpecs(sections) {
  const result = {};
  for (const name of ["body", "face"]) {
    const list = rows(sections, `${name} extension`);
    if (!list.length) { result[name] = 0; continue; }
    const values = numbers(list[0]);
    if (list.length !== 1 || values.length !== 1 || !int32(values[0])) {
      fail(`Invalid [${title(name)} Extension]: expected one signed 32-bit integer`);
    }
    result[name] = whole(values[0]);
  }
  return result;
}

function legExtensionSpecs(sections) {
  const list = rows(sections, "leg extension");
  if (!list.length) return { front: 0, hind: 0 };
  if (list.length !== 2) fail("Leg Extension requires front and hind offsets on two lines");
  const result = {};
  ["front", "hind"].forEach((name, index) => {
    const values = numbers(list[index]);
    if (values.length !== 1 || !int32(values[0])) fail("Invalid [Leg Extension]: expected signed 32-bit integer offsets");
    result[name] = whole(values[0]);
  });
  return result;
}

function thinFatSpecs(sections, ballCount) {
  if (!Number.isInteger(ballCount) || ballCount < 1 || ballCount > 512) fail("Thin/Fat requires 1 to 512 base and added balls");
  const list = rows(sections, "thin/fat");
  if (list.length > 512) fail("Thin/Fat preview supports at most 512 rows");
  return list.map(row => {
    const values = numbers(row);
    if (values.length !== 3 || !values.every(int32)) fail("Invalid [Thin/Fat]: expected ball index and two signed 32-bit offsets");
    const [ball, thin, fat] = values.map(whole);
    if (ball < 0 || ball >= ballCount) fail("Thin/Fat ball index is outside the base and added balls");
    return { ball, thin, fat };
  });
}

function sizeOverrideSpecs(sections, ballCount) {
  if (!Number.isInteger(ballCount) || ballCount < 1 || ballCount > 512) {
    fail("Ball Size Override requires 1 to 512 base and added balls");
  }
  const list = rows(sections, "ball size override");
  if (list.length > 512) fail("Ball Size Override preview supports at most 512 rows");
  return list.map(row => {
    const values = numbers(row);
    if (values.length !== 2 || !values.every(int32)) fail("Invalid [Ball Size Override]: expected ball index and signed 32-bit size");
    const [ball, size] = values.map(whole);
    if (ball < 0 || ball >= ballCount) fail("Ball Size Override index is outside the base and added balls");
    return { ball, size };
  });
}

function defaultScaleSpecs(sections) {
  const list = rows(sections, "default scales");
  if (!list.length) return { points: 100, balls: 130 };
  if (list.length !== 2) fail("Default Scales requires point and ball factors on two lines");
  const result = {};
  ["points", "balls"].forEach((name, index) => {
    const values = numbers(list[index]);
    if (!/^\s*[+-]?[0-9]+(?:\s|$)/.test(list[index]) || values.length !== 1 || !int32(values[0])) {
      fail("Invalid [Default Scales]: expected signed 32-bit integer factors");
    }
    result[name] = whole(values[0]);
  });
  return result;
}

function earExtensionSpecs(sections) {
  const list = rows(sections, "ear extension");
  if (!list.length) return { percent: 100 };
  const values = numbers(list[0]);
  if (list.length !== 1 || values.length !== 1 || !int32(values[0])) {
    fail("Invalid [Ear Extension]: expected one signed 32-bit integer");
  }
  return { percent: whole(values[0]) };
}

function whiskerSpecs(sections, count) {
  const list = rows(sections, "whiskers");
  if (!Number.isInteger(count) || count < 1 || count > 512 || list.length > 16) {
    fail("Whiskers require 1 to 512 balls and at most 16 connections");
  }
  const result = [];
  for (const line of list) {
    const row = numbers(line);
    if (![2, 3].includes(row.length) || !row.every(int32)) fail("Invalid [Whiskers] row: expected two or three signed integers");
    const [start, end] = row.map(whole);
    if (start < 0 || start >= count || end < 0 || end >= count) fail("Whisker endpoint is outside the breed geometry");
    if (start === end) break;
    result.push({ start, end });
  }
  return result;
}

function moveSpecs(sections, count) {
  const list = rows(sections, "move");
  if (!Number.isInteger(count) || count < 1 || count > 256 || list.length > 512) {
    fail("Move requires 1 to 256 base balls and at most 512 rules");
  }
  return list.map(line => {
    const row = numbers(line).map(whole);
    if (![4, 5].includes(row.length) || !row.every(Number.isInteger)) fail("Invalid [Move] row: expected four or five integers");
    const target = row[0], reference = row.length === 5 ? row[4] : target;
    if (target < 0 || target >= count || reference < 0 || reference >= count) {
      fail("Move target and reference must be base skeleton balls");
    }
    const offset = row.slice(1, 4);
    if (offset.some(value => value < -32768 || value > 32767)) fail("Move preview supports signed 16-bit local offsets");
    return { target, reference, offset };
  });
}

function projectBallSpecs(sections, count) {
  const list = rows(sections, "project ball");
  if (!Number.isInteger(count) || count < 1 || count > 512 || list.length > 512) {
    fail("Project Ball requires 1 to 512 balls and at most 512 rules");
  }
  return list.map(line => {
    const row = numbers(line).map(whole);
    if (row.length !== 3 || !row.every(Number.isInteger)) fail("Invalid [Project Ball] row: expected three integers");
    const [anchor, target, percent] = row;
    if (anchor < 0 || anchor >= count || target < 0 || target >= count) fail("Project Ball endpoint is outside the breed geometry");
    if (!int32(percent)) fail("Project Ball percentage must fit a signed 32-bit integer");
    return { anchor, target, percent };
  });
}

function addedAnatomySpecs(sections, baseCount) {
  if (!Number.isInteger(baseCount) || baseCount < 1 || baseCount > 256) fail("Age added balls require 1 to 256 base balls");
  const list = rows(sections, "add ball");
  if (list.length + baseCount > 512) fail("Age added balls support at most 512 total balls");
  const result = [];
  list.forEach((line, index) => {
    const row = numbers(line);
    if (row.length < 13 || row.length > 15 || !row.every(int32)) fail("Age [Add Ball] requires 13 to 15 signed integers");
    let parent = whole(row[0]), offset = row.slice(1, 4).map(whole);
    if (parent < 0 || parent >= baseCount + index) fail("Age added-ball parent must be a base ball or an earlier added ball");
    if (parent >= baseCount) {
      const previous = result[parent - baseCount];
      parent = previous.parent;
      offset = offset.map((value, axis) => (value + previous.offset[axis]) | 0);
    }
    if (offset.some(value => value < -32768 || value > 32767)) {
      fail("Age added-ball preview supports signed 16-bit flattened offsets");
    }
    result.push({ parent, offset, fuzz: whole(row[7]), sizeValue: whole(row[10]) });
  });
  for (const override of sizeOverrideSpecs(sections, baseCount + result.length)) {
    if (override.ball >= baseCount) result[override.ball - baseCount].sizeValue = override.size;
  }
  return result;
}

// Head or feet enlargement: percentage and balance, the members (the body categories the area selects, after the
// definition's own group rows from LNZ version 2 and its whisker ends), BHD sizes and the breed's size offsets.
function enlargementSpecs(sections, species, sizes, area) {
  const areas = NATIVE_BASE_BODY_AREAS[species];
  if (!areas || sizes.length !== 67) fail(`${title(area)} preview requires a stock 67-ball cat or dog skeleton`);
  const integers = (line, count, label) => {
    const values = numbers(line);
    if (values.length !== count || !values.every(int32)) fail(`Invalid [${label}]: expected ${count} signed 32-bit integers`);
    return values.map(whole);
  };
  const label = `${title(area)} Enlargement`, list = rows(sections, `${area} enlargement`);
  if (list.length && list.length !== 2) fail(`${label} requires percentage and balance on two lines`);
  const [percent, balance] = list.length ? list.map(row => integers(row, 1, label)[0]) : [100, 0];
  const included = area === "head" ? inHead : inFeet;
  const bodyAreas = [...areas];
  const members = new Set(bodyAreas.flatMap((category, ball) => included(category) ? [ball] : []));
  const versions = rows(sections, "lnz version");
  if (versions.length > 1) fail("Invalid [LNZ Version]");
  const version = versions.length ? integers(versions[0], 1, "LNZ Version")[0] : 1;
  if (version > 1) {
    BODY_GROUPS.forEach((name, index) => {
      if (name === null) return;
      const category = index + 1, list = rows(sections, name);
      if (list.length > 512) fail("Body-area preview supports at most 512 entries per group");
      for (const row of list) {
        const ball = integers(row, 1, name)[0];
        if (ball < 0 || ball >= 512) fail(`Invalid [${name}] ball index`);
        if (ball < sizes.length) {
          bodyAreas[ball] = category;
          if (included(category)) members.add(ball);
          else members.delete(ball);
        }
      }
    });
  }
  for (const whisker of whiskerSpecs(sections, 512)) {
    if (whisker.end < sizes.length) {
      bodyAreas[whisker.end] = 14;
      if (area === "head") members.add(whisker.end);
      else members.delete(whisker.end);
    }
  }
  const offsets = rows(sections, "ballz info").map(row => {
    const values = numbers(row);
    if (values.length < 6) fail(`${title(area)} preview requires Ballz Info size offsets`);
    if (!int32(values[5])) fail("Invalid [Ballz Info size]: expected 1 signed 32-bit integers");
    return whole(values[5]);
  });
  if (offsets.length !== sizes.length || sizes.some(size => !Number.isInteger(size) || size < -32768 || size > 32767)) {
    fail(`${title(area)} preview requires matching BHD sizes and breed offsets`);
  }
  for (const row of sizeOverrideSpecs(sections, sizes.length + rows(sections, "add ball").length)) {
    if (row.ball < sizes.length) offsets[row.ball] = row.size;
  }
  return { percent, balance, ...(area === "head" ? { pivot: HEAD_PIVOTS[species], bodyAreas } : {}),
    balls: [...members].sort((a, b) => a - b), baseSizes: [...sizes], sizeOffsets: offsets };
}

// The eyes: the definition's [Eyes] or the master's (right and left eye, then right and left iris), the lid colour of
// [256 eyelid color] (master, then the definition), each drawn colour through the circle's draw-time aliases.
function eyeSpecs(master, sections, balls, colors) {
  const list = sections.has("eyes") ? sections.get("eyes") : rows(master, "eyes");
  if (list.length !== 2) fail("Eye preview requires two [Eyes] rows");
  const pairs = list.map(numbers);
  if (pairs.some(pair => pair.length !== 2 || pair.some(value => !Number.isInteger(value) || value < 0 || value >= balls.length))) {
    fail("Eye preview requires valid base eye and iris indices");
  }
  const ids = pairs.flat().map(whole);
  if (new Set(ids).size !== 4) fail("Eye preview requires four distinct eye and iris balls");
  let color = 244, material = 0;
  for (const source of [master, sections]) {
    const lid = rows(source, "256 eyelid color");
    if (!lid.length) continue;
    const values = numbers(lid[0]);
    if (lid.length !== 1 || values.length < 1 || values.length > 2 || !values.every(int32)) fail("Invalid [256 eyelid color] row");
    color = nativeDefinitionColor(whole(values[0]));
    if (values.length === 2) material = whole(values[1]);
  }
  const drawn = index => {
    const entry = nativeCircleColor(index);
    if (!Number.isInteger(entry) || entry < 0 || entry >= colors.length) fail("Eye color is outside the breed palette");
    return colors[entry];
  };
  const side = (ball, iris) => ({ ball, iris, color: drawn(balls[ball].colorIndex), irisColor: drawn(balls[iris].colorIndex) });
  return { right: side(ids[0], ids[2]), left: side(ids[1], ids[3]),
    lidColor: drawn(color), colorIndex: color, defaultColorIndex: color, material };
}

function paintballSpecs(sections, ballCount, colors) {
  const list = rows(sections, "paint ballz");
  if (list.length > 512) fail("Paint Ballz exceeds the 512-marking preview limit");
  const textures = rows(sections, "texture list").length;
  const paintColor = value => {
    if (value === -1) return null;
    const resolved = nativeDefinitionColor(value);
    if (value < 0 || value > 255 || resolved < 0 || resolved >= colors.length) fail("Paint Ballz color exceeds the breed palette");
    return colors[resolved];
  };
  return list.map(line => {
    const row = numbers(line);
    if (![11, 12].includes(row.length) || !row.every(Number.isFinite)) fail("Paint Ballz requires 11 or 12 finite values per marking");
    if (row.some((value, index) => (index < 2 || index >= 5) && !int32(value))) {
      fail("Paint Ballz indices, size, materials and projection flag must be signed 32-bit integers");
    }
    const ball = whole(row[0]), percent = whole(row[1]);
    if (ball < 0 || ball >= ballCount || percent < 0 || percent > 100) {
      fail("Paint Ballz requires an existing parent and size from 0 through 100 percent");
    }
    const length = Math.hypot(row[2], row[3], row[4]);
    if (length === 0 || !Number.isFinite(length)) fail("Paint Ballz direction must have a finite nonzero length");
    const [fill, edge, fuzz, outline, group, texture] = row.slice(5, 11).map(whole);
    if (fill < 0 || texture < -1 || texture >= textures) fail("Paint Ballz requires a palette fill and a valid texture index or -1");
    const color = paintColor(fill), outlineColor = paintColor(edge);
    return { ball, sizePercent: percent, direction: row.slice(2, 5), colorIndex: fill, color,
      outlineColorIndex: edge, outlineColor: [-1, -3, -4].includes(outline) ? null : outlineColor,
      fuzz, outline, colorGroup: group, texture, project: row.length === 12 ? row[11] !== 0 : true };
  });
}

// assets.py breed_geometry: balls (base, then added), omissions, Move as fixed shifts of the decoded frames (the base
// frames the model keeps), Linez, whiskers and paint markings.
function breedGeometry(sections, sizes, frames, colors) {
  const rowValues = (section, line, minimum) => {
    const row = numbers(line);
    if (row.length < minimum || !row.every(Number.isFinite)) fail(`Invalid [${section}] row: expected at least ${minimum} finite values`);
    return row;
  };
  const index = (value, count, label) => {
    if (!Number.isInteger(value) || value < 0 || value >= count) fail(`Invalid ${label} index ${value} (count ${count})`);
    return whole(value);
  };
  const color = (value, allowNone = false) => {
    if (allowNone && value === -1) return null;
    const resolved = nativeDefinitionColor(index(value, 256, "palette"));
    if (resolved >= colors.length) fail("LNZ color exceeds the breed palette");
    return colors[resolved];
  };
  const base = rows(sections, "ballz info").map(line => rowValues("Ballz Info", line, 8));
  if (base.length !== sizes.length) fail("Ballz Info count does not match the species skeleton");
  const balls = base.map((row, ball) => ({
    radius: Math.max(0, (sizes[ball] + row[5]) / 2),
    color: color(row[0]), colorIndex: nativeDefinitionColor(Math.trunc(row[0])), outlineColor: color(row[1], true),
    fuzz: row[3], outline: row[4], texture: row[7], visible: true, omitted: false, parent: null,
  }));
  for (const line of rows(sections, "add ball")) {
    const row = rowValues("Add Ball", line, 13);
    const parent = index(row[0], balls.length, "addball parent");
    const reference = row.length >= 15 && row[14] !== -1 ? index(row[14], sizes.length, "size reference") : null;
    const diameter = row[10] + (reference !== null ? balls[reference].radius * 2 : 0);
    if (diameter < 0 && reference === null && row[10] !== -1) fail("Negative addball diameter without a valid size reference");
    balls.push({
      radius: Math.max(0, diameter / 2), sizeValue: row[10],
      color: color(row[4]), colorIndex: nativeDefinitionColor(Math.trunc(row[4])),
      outlineColor: color(row[5], true), fuzz: row[7],
      outline: row[9], texture: row.length >= 14 ? row[13] : -1,
      visible: row[12] === 0, omitted: false, parent, offset: row.slice(1, 4),
      addGroup: row[12], sizeReference: reference,
    });
  }
  for (const line of rows(sections, "omissions")) {
    const ball = balls[index(rowValues("Omissions", line, 1)[0], balls.length, "omitted ball")];
    ball.visible = false;
    ball.omitted = true;
  }
  if (!balls.some(ball => ball.visible && ball.radius > 0)) fail("Breed has no visible geometry");
  const points = frames.map(frame => frame.map(point => [...point]));
  if (!points.length || points.some(frame => frame.length !== sizes.length)) fail("Animation frame does not match the species skeleton");
  for (const line of rows(sections, "move")) {
    const row = rowValues("Move", line, 4), ball = index(row[0], sizes.length, "moved base ball");
    for (const frame of points) for (let axis = 0; axis < 3; axis++) frame[ball][axis] += row[axis + 1];
  }
  const before = sections.has("draw linez before ballz") ? sections.get("draw linez before ballz") : ["1"];
  const beforeValues = before.length === 1 ? numbers(before[0]) : [];
  if (beforeValues.length !== 1 || !int32(beforeValues[0])) fail("Invalid [Draw Linez Before Ballz]: expected one signed 32-bit integer");
  const defaultDrawAfter = beforeValues[0] === 0;
  const lines = rows(sections, "linez").map(line => {
    const row = rowValues("Linez", line, 8);
    const start = index(row[0], balls.length, "line start"), end = index(row[1], balls.length, "line end");
    if (Math.min(row[6], row[7]) < 0) fail("Line thickness percentages cannot be negative");
    const textureBall = row[3] === -1 ? start : row[3] === -2 ? end : null;
    let drawAfter = defaultDrawAfter;
    if (row.length > 9) {
      if (!int32(row[9])) fail("Line draw-after override must be a signed 32-bit integer");
      if (row[9] !== -1) drawAfter = row[9] !== 0;
    }
    return {
      start, end, fuzz: row[2],
      color: textureBall !== null ? balls[textureBall].color : color(row[3]),
      textureBall, colorIndex: nativeDefinitionColor(Math.trunc(row[3])),
      leftColor: color(row[4], true), rightColor: color(row[5], true),
      startWidth: row[6] / 100, endWidth: row[7] / 100, drawAfter, extra: row.slice(8),
    };
  });
  const whiskers = whiskerSpecs(sections, balls.length);
  for (const whisker of whiskers) balls[whisker.end].whiskerTip = true;
  return { baseBallCount: sizes.length, balls, lines, whiskers, frames: points,
    paintballs: paintballSpecs(sections, balls.length, colors) };
}

function anatomyParameters(sections, species, sizes, ballCount, added) {
  const head = enlargementSpecs(sections, species, sizes, "head"), feet = enlargementSpecs(sections, species, sizes, "feet");
  return { extensions: extensionSpecs(sections), legs: legExtensionSpecs(sections), ears: earExtensionSpecs(sections),
    head: { percent: head.percent, balance: head.balance }, feet: { percent: feet.percent, balance: feet.balance },
    sizeOffsets: head.sizeOffsets, moves: moveSpecs(sections, sizes.length),
    thinFat: thinFatSpecs(sections, ballCount), projections: projectBallSpecs(sections, ballCount), added };
}

// The compact individual model (individual_model without the four raw fields the raw-frame cache restores: raw frames,
// frame rotations, frame flags and size changes). adult, juvenile and master are section maps; directory the decoded
// species BHD, group the animation's BDT bytes, palette the breed's colours.
export function assemblePreviewModel({ species, file, adult, juvenile, master, directory, group, animation, palette }) {
  const animations = directory.groups;
  if (!Number.isInteger(animation) || animation < 0 || animation >= animations.length) {
    fail(`Animation must be between 0 and ${animations.length - 1}`);
  }
  const sizes = directory.sizes;
  const frames = animations[animation].map(offset => decodeRawBallFrame(group, offset, sizes.length).points);
  if (!frames.length) fail("Animation has no frames");
  const geometry = breedGeometry(adult, sizes, frames, palette);
  const count = geometry.baseBallCount, first = animation === 0 ? 0 : directory.groupEnds[animation - 1];
  const head = enlargementSpecs(adult, species, sizes, "head");
  const overrides = sizeOverrideSpecs(adult, geometry.balls.length);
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
  const own = balls.slice(0, count), inBase = row => row.start < count && row.end < count;
  const model = {
    baseBallCount: count, geometryVersion: 2, breed: file.replace(/\.[^.]*$/, ""), species,
    balls: own, lines: geometry.lines.filter(inBase), whiskers: geometry.whiskers.filter(inBase),
    paintballs: geometry.paintballs.filter(row => row.ball < count),
    frames: geometry.frames.map(frame => frame.slice(0, count)),
    frameHeadings: frames.map(() => null), animation, animationCount: animations.length, frameIds: null,
    resourceFrameIds: frames.map((_, index) => first + index),
    source: { breed: file, lnz: "saved-adult", skeleton: species === "cat" ? "Catz 5 Rez.dll" : "Dogz 5 Rez.dll",
      appearance: "individual-saved-lnz" },
    limitations: [], palette,
    extensions: extensionSpecs(adult), legs: legExtensionSpecs(adult), head,
    eyes: eyeSpecs(master, adult, own, palette),
    ears: earExtensionSpecs(adult), feet: enlargementSpecs(adult, species, sizes, "feet"), scales: defaultScaleSpecs(adult),
    sizing: { baseSizes: [...sizes], sizeOffsets: [...head.sizeOffsets], drawSmallBalls: drawSmallBalls(adult), overrides,
      thinFat: thinFatSpecs(adult, geometry.balls.length) },
    moves: moveSpecs(adult, count), projections: projectBallSpecs(adult, geometry.balls.length),
    attachments: {
      balls: balls.slice(count), lines: geometry.lines.filter(line => !inBase(line)),
      whiskers: geometry.whiskers.filter(row => !inBase(row)), paintballs: geometry.paintballs.filter(row => row.ball >= count),
    },
  };
  // The juvenile definition is checked as a complete geometry of the same skeleton.
  breedGeometry(juvenile, sizes, [frames[0]], palette);
  const adultAdded = addedAnatomySpecs(adult, sizes.length), juvenileAdded = addedAnatomySpecs(juvenile, sizes.length);
  model.ageScales = {
    scope: "partial-anatomy", adult: defaultScaleSpecs(adult), juvenile: defaultScaleSpecs(juvenile),
    anatomy: {
      adult: anatomyParameters(adult, species, sizes, sizes.length + adultAdded.length, adultAdded),
      juvenile: anatomyParameters(juvenile, species, sizes, sizes.length + juvenileAdded.length, juvenileAdded),
    },
  };
  return model;
}

// The coat textures the model draws, as [texture index, colour] pairs in order: visible balls but whisker tips, line
// coats of a line's endpoint, paint markings; colours 10 to 149 only.
export function previewTextureRequests(model, textureCount) {
  const balls = [...model.balls, ...model.attachments.balls], requests = new Map();
  const add = (index, color) => requests.set(`${index}:${color}`, [index, color]);
  for (const ball of balls) {
    const index = ball.texture;
    if (!Number.isInteger(index) || index < -1 || index >= textureCount) fail("Individual ball texture index is outside its saved Texture List");
    if (ball.visible && !ball.whiskerTip && index >= 0 && ball.colorIndex >= 10 && ball.colorIndex < 150) add(index, ball.colorIndex);
  }
  for (const line of [...model.lines, ...model.attachments.lines]) {
    const owner = line.textureBall;
    if (owner === null || owner === undefined) continue;
    if ((owner !== line.start && owner !== line.end) || owner < 0 || owner >= balls.length) {
      fail("Individual inherited line texture must reference an endpoint");
    }
    const ball = balls[owner], color = line.textureColorIndex ?? ball.colorIndex;
    if (balls[line.start].visible && balls[line.end].visible && ball.texture >= 0 && color >= 10 && color < 150) add(ball.texture, color);
  }
  for (const mark of [...model.paintballs, ...model.attachments.paintballs]) {
    if (!Number.isInteger(mark.ball) || mark.ball < 0 || mark.ball >= balls.length) fail("Individual paintball parent is outside its ball inventory");
    if (!Number.isInteger(mark.texture) || mark.texture < -1 || mark.texture >= textureCount) {
      fail("Individual paintball texture index is outside its saved Texture List");
    }
    const ball = balls[mark.ball];
    if (ball.visible && !ball.whiskerTip && mark.texture >= 0 && mark.colorIndex >= 10 && mark.colorIndex < 150) add(mark.texture, mark.colorIndex);
  }
  if (requests.size > 64) fail("Individual preview exceeds the 64-texture limit");
  return [...requests.values()].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
}

// A bitmap resource's header: a .bmp file (BM) or a packed DIB.
function bitmapLayout(bytes) {
  const file = bytes.length >= 2 && bytes[0] === 0x42 && bytes[1] === 0x4d, base = file ? 14 : 0;
  if (bytes.length < base + 40) fail("Texture requires a bounded, uncompressed 8-bit Windows bitmap");
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  return { file, base, view, header: view.getUint32(base, true), width: view.getInt32(base + 4, true),
    height: view.getInt32(base + 8, true), planes: view.getUint16(base + 12, true), bits: view.getUint16(base + 14, true),
    compression: view.getUint32(base + 16, true), used: view.getUint32(base + 32, true) };
}

function bitmapColors(layout) {
  const count = layout.used || 256, start = layout.base + 40;
  if (count > 256) fail("Invalid bitmap palette count");
  if (start + count * 4 > layout.view.byteLength) fail("Truncated bitmap palette");
  const hex = at => layout.view.getUint8(at).toString(16).padStart(2, "0");
  return Array.from({ length: count }, (_, index) => {
    const at = start + index * 4;
    return `#${hex(at + 2)}${hex(at + 1)}${hex(at)}`;
  });
}

// textures.py indexed_bitmap: an uncompressed 8-bit bitmap's palette indices, top row first.
export function indexedBitmap(bytes) {
  const layout = bitmapLayout(bytes), { width, height, view } = layout;
  if (layout.planes !== 1 || layout.bits !== 8 || layout.compression !== 0 || width <= 0 || height === 0 ||
      width * Math.abs(height) > 1024 * 1024 || layout.header !== 40) {
    fail("Texture requires a bounded, uncompressed 8-bit Windows bitmap");
  }
  const colors = bitmapColors(layout), rowCount = Math.abs(height), stride = (width + 3) & ~3;
  const start = layout.file ? view.getUint32(10, true) : 40 + colors.length * 4;
  if (start < layout.base + 40 + colors.length * 4 || start + stride * rowCount > bytes.length) {
    fail("Texture bitmap pixels are truncated or overlap the palette");
  }
  const indices = new Uint8Array(width * rowCount);
  for (let y = 0; y < rowCount; y++) {
    const at = start + (height > 0 ? rowCount - 1 - y : y) * stride;
    indices.set(bytes.subarray(at, at + width), y * width);
  }
  if (indices.some(value => value >= colors.length)) fail("Texture pixel index exceeds its palette");
  return { width, height: rowCount, indices, colors };
}

// assets.py breed_palette: the colours of the breed module's first 8-bit bitmap, in the module's resource order.
export function breedPalette(moduleBytes, file) {
  for (const resource of readBreedModule(moduleBytes).resources) {
    if (resource.type !== "BMP") continue;
    const bytes = moduleBytes.subarray(resource.offset, resource.offset + resource.size), layout = bitmapLayout(bytes);
    if (layout.bits !== 8) continue;
    if (layout.header !== 40) fail("Breed palette requires an 8-bit Windows bitmap");
    return bitmapColors(layout);
  }
  return fail(`No supported breed palette in ${file}`);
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

// The indexed sources of the requested textures: one per texture index, found by name in the breed module, the
// species library and Petz 5 Rez.dll (bitmaps: name -> [bytes or null per module]).
export function previewTextureSources(requests, definitions, bitmaps) {
  const sources = new Map(), remaps = new Map();
  for (const [index] of requests) {
    if (sources.has(index)) continue;
    const { name, mode } = definitions[index];
    const found = (bitmaps.get(name) ?? []).filter(bytes => bytes instanceof Uint8Array);
    if (!found.length) fail(`Texture ${name} has no matching local BMP resource`);
    if (found.some(bytes => bytes.length !== found[0].length || bytes.some((value, at) => value !== found[0][at]))) {
      fail(`Texture ${name} has ambiguous resource overrides`);
    }
    const { width, height, indices } = indexedBitmap(found[0]);
    if (width > 256 || height > 256) fail("Individual texture dimensions exceed the native tile");
    if (!remaps.has(mode)) remaps.set(mode, textureRemaps(mode));
    sources.set(index, { width, height, indices, remaps: remaps.get(mode) });
  }
  return sources;
}

// The preview of a pet's definitions, made from the game's resources. source(request) asks the game
// (application.petEditor.preview): source() lists the breeds, source({breed, module, resources}) reads them.
// load({breed, adult, juvenile, animation, signal}) answers {base, pixels, textureSources} as individual-model.js
// loadIndividualModel does; breed is a row of the list, adult and juvenile the two definitions as text.
export function createPreviewModels(source) {
  if (typeof source !== "function") throw new TypeError("The editor's preview requires the game's resources.");
  const palettes = new Map();
  async function read(breed, request, signal) {
    const answer = await source({ breed: breed.id, ...request });
    signal?.throwIfAborted();
    if (answer?.refused) fail(`The game holds no resources for the breed ${breed.name}.`);
    if (!answer?.ready || !Array.isArray(answer.resources)) fail("The game did not answer the preview's resource request.");
    return answer;
  }
  async function load({ breed, adult, juvenile, animation, signal }) {
    signal?.throwIfAborted();
    const species = breed?.species;
    if (species !== "cat" && species !== "dog") fail("Choose a cat or dog breed for the preview.");
    const definitions = { adult: previewDefinition(adult, "adult", species), juvenile: previewDefinition(juvenile, "juvenile", species) };
    const textures = previewTextureList(definitions.adult), names = [...new Set(textures.map(texture => texture.name))];
    const kind = species.toUpperCase();
    const answer = await read(breed, { module: !palettes.has(breed.id), resources: [
      { type: "BHD", name: kind }, { type: "BDT", name: `${kind}${animation}` }, { type: "LNZ", name: `${kind}MASTER` },
      ...names.map(name => ({ type: "BMP", name })),
    ] }, signal);
    const found = new Map(answer.resources.map(row => [`${row.type}:${row.name}`, row.bytes]));
    const file = breed.container.slice(breed.container.lastIndexOf("/") + 1);
    if (!palettes.has(breed.id)) {
      if (!(answer.module instanceof Uint8Array)) fail("The game did not give the breed module for the preview.");
      palettes.set(breed.id, breedPalette(answer.module, file));
    }
    const palette = palettes.get(breed.id);
    // The skeleton, animations and master definition are the species library's (the second module).
    const library = (type, name) => found.get(`${type}:${name}`)?.[1] ?? fail(`The game holds no ${type} resource ${name}.`);
    const directoryBytes = library("BHD", kind), directory = decodeRawFrameDirectory(directoryBytes);
    if (!Number.isInteger(animation) || animation < 0 || animation >= directory.groups.length) {
      fail(`Animation must be between 0 and ${directory.groups.length - 1}`);
    }
    const group = library("BDT", `${kind}${animation}`), master = lnzSections(library("LNZ", `${kind}MASTER`));
    const compact = assemblePreviewModel({ species, file, ...definitions, master, directory, group, animation, palette });
    const requests = previewTextureRequests(compact, textures.length);
    const bitmaps = new Map(names.map(name => [name, found.get(`BMP:${name}`) ?? []]));
    const textureSources = previewTextureSources(requests, textures, bitmaps);
    const groups = new Map([[animation, group]]);
    const resources = createNativeLiveRawResources({ actor: compact, rootKey: `${species}-individual-original`, species,
      directoryBytes, groups });
    const { model: base } = materializeNativeIndividualFrames(compact, resources, groups, { signal });
    const pixels = new Map(requests.map(([index, color]) =>
      [`${index}:${color}`, remapIndividualTexture(textureSources.get(index), color, palette)]));
    return { base, pixels, textureSources };
  }
  return Object.freeze({ load });
}
