// A converted Babyz ball model drawn live with Petz 5's ball renderer in web/shared (babyz/live-drawing.md): a resting
// doll from tools/babyz/doll_model.py, or a frame of the baby from tools/babyz/baby_model.py. The form holds one
// frame's ball records after the pose routines and the added balls' attachment, the LNZ fields the renderer reads, the
// textures and the palette. The module scales and turns the balls as GetCartesianCoordinates does, orders them as
// XBallz::ZOrder does and draws the balls, their paint balls, the irises, the faces, the lines between them and the
// lashes of an appearance that has them as XBallz::DisplayBallzFrame does (Babyz.exe VA 0x48c419), each through the
// shared rasterizers. The pages show the drawing through web/babyz/live-models.mjs.
import {NativeRandom} from "../shared/native-random.js";
import {normalizePetzAngle} from "../shared/native-arithmetic.js";
import {nativeBallSize, rasterNativeBall, rasterNativeClippedCircle, rgbColor} from "../shared/ball-surface.js";
import {NativeSurfaceLookups, rasterNativeLine, rasterNativeQuad} from "../shared/line-surface.js";
import {nativePaintballGeometry} from "../shared/paintball-geometry.js";
import {createNativeDepthOrder, modelDrawSequence, stepNativeDepthOrder, stepNativeDepthOrderState}
  from "../shared/renderer.js";
import {nativeActorTilt, nativeAngleTrig, rawOrientationTrace, rotateHeadPoint, rotateHeadPointInPlace,
        rotateNativeActorPointInPlace, rotationBasis, transformNativeActorPoint} from "../shared/texture-orientation.js";
import {drawnEyes, upperLid} from "./eyes.mjs";

// GetCartesianCoordinates parks an added ball of an inactive group at this point (VA 0x487a00-0x487a1f).
const PARKED = 0x5000;
// The game builds its fuzzy circle tables from rand() seeded by the system timer. The port seeds it with 1, as the
// prepared pictures do (tools/babyz/ball_raster.py FUZZ_SEED).
const FUZZ_SEED = 1;
// XDrawPort::XCopyBitsWithOutline writes this palette index on the pixels of the outline (VA 0x47921d).
const OUTLINE = 0xf4;
const short = value => (value << 16) >> 16;

// ToySprite3D::AlignToPoints measures the projected separation of two balls twice, adjusting the Z scale
// after each pass (0x67ca40-0x67cd19). The hand alone allows only shrinkage. With the baby holding
// the Spoon or Milk Bottle at the mouth, the toy can also stretch (0x67b146-0x67b14a, 0x67b236).
export function alignToyDepth(frame, first, second, distance, stretch) {
  const base = frame.scales.points;
  let scale = base;
  for (let pass = 0; pass < 2; pass++) {
    const {points} = projectBallModel(frame);
    const [x, y] = points[first];
    const length = Math.round(Math.hypot(x - points[second][0], y - points[second][1]));
    if (!length) break;
    scale = Math.trunc(scale * distance / length);
    if (!stretch) scale = Math.min(base, scale);
    if (scale === base && !pass) break;
    frame.pointTransform ??= {auxiliaryRotation: {yaw: 0, pitch: 0, roll: 0, tilt: 0}};
    frame.pointTransform.scaleOffsets = [0, 0, scale - base];
  }
}

// The iris and the lids DrawEyeball draws on an eye of half-width `half` (VA 0x48e3ba), as the RGBA pixels of the
// square about the eye's center, with alpha 0 beside them. The iris is filled as a ball is and kept inside the eye's
// circle: a circle of half-width `radius` at (x, y) from the center, with `ring` pixels of its edge in `ringColor`.
// `lids` holds each lid as [color, runs], a run [x, y, width] from the center, in the order they are drawn.
const lidColorWords = new Map();
function packedLidColor(fill) {
  let word = lidColorWords.get(fill);
  if (word === undefined) {
    const [r, g, b] = rgbColor(fill);
    word = new Uint32Array(Uint8Array.of(r, g, b, 255).buffer)[0];
    lidColorWords.set(fill, word);
  }
  return word;
}

export function drawEye(half, {x, y, radius, color, ring, ringColor}, lids) {
  const size = 2 * half, bounds = {left: x - radius, top: y - radius, right: x + radius, bottom: y + radius};
  const data = rasterNativeClippedCircle({parent: {radius: half, fuzz: 0, outline: -1},
    geometry: {extent: 2 * radius, bounds}, lookup: surfaceLookups().fur,
    material: {color, outlineColor: ring ? ringColor : null, fuzz: 0, outline: ring ? ring + 1 : -1}})?.data ??
    new Uint8ClampedArray(size * size * 4);
  const pixels32 = new Uint32Array(data.buffer, data.byteOffset, data.length >> 2);
  for (const [fill, runs] of lids) {
    const word = packedLidColor(fill);
    let fallbackPixel = null;
    for (const [left, top, width] of runs) {
      if (width <= 0) continue;
      const start = (top + half) * size + left + half, end = start + width;
      if (start >= 0 && end <= pixels32.length) pixels32.fill(word, start, end);
      else {
        fallbackPixel ??= [...rgbColor(fill), 255];
        for (let column = 0; column < width; column++) data.set(fallbackPixel, (start + column) * 4);
      }
    }
  }
  return {width: size, height: size, data};
}

function projectActorPoint(model, position, actor) {
  return transformNativeActorPoint(position, model.scales.points, model.pointTransform, actor).map(short);
}
let lookups = null;
// The surfaces of untextured balls, which depend only on a ball's size and material: a frame draws most of its balls
// as the frame before drew them. Textured ball surfaces are cached per immutable texture source with a bounded cap.
const ballSurfaces = new Map();
const texturedBallSurfaces = new WeakMap();
const MAX_TEXTURED_BALL_SURFACES = 2048;
const surfaceWords = new WeakMap();

function wordsOfSurfaceData(data) {
  let words = surfaceWords.get(data);
  if (!words) {
    words = new Uint32Array(data.buffer, data.byteOffset, data.length >> 2);
    surfaceWords.set(data, words);
  }
  return words;
}

function surfaceLookups() {
  if (lookups === null) {
    const random = new NativeRandom(FUZZ_SEED);
    lookups = new NativeSurfaceLookups(() => random.next()).forPort(true);
  }
  return lookups;
}

function ballSurface(options) {
  if (options.source !== null) {
    let byKey = texturedBallSurfaces.get(options.source);
    if (!byKey) texturedBallSurfaces.set(options.source, byKey = new Map());
    const key = `${options.radius} ${options.fuzz} ${options.outline} ${options.color} ${options.outlineColor} ${options.horizontal} ${options.vertical}`;
    let surface = byKey.get(key);
    if (surface === undefined) {
      if (byKey.size >= MAX_TEXTURED_BALL_SURFACES) byKey.delete(byKey.keys().next().value);
      byKey.set(key, surface = rasterNativeBall(options));
    }
    return surface;
  }
  const key = `${options.radius} ${options.fuzz} ${options.outline} ${options.color} ${options.outlineColor}`;
  let surface = ballSurfaces.get(key);
  if (surface === undefined) ballSurfaces.set(key, surface = rasterNativeBall(options));
  return surface;
}

// A texture as the shared renderer reads it: top-down RGBA, each pixel value through the palette index it takes on
// the ball's color. A transparent pixel keeps alpha 0, which leaves it out of a ball. It takes the color `clear`,
// which the palette does not hold: the shared rasterizers of lines and paint balls draw every texture pixel they copy,
// and withoutClear takes the pixels of that color out of their surfaces.
function textureSource(texture, palette, clear) {
  const activePalette = texture.palette ?? palette;
  const pixels = Uint8Array.from(atob(texture.pixels), character => character.charCodeAt(0));
  if (pixels.length !== texture.width * texture.height || texture.colors.length !== 256) {
    throw new Error("A model texture needs one pixel value per pixel and a palette index for each value.");
  }
  const data = new Uint8ClampedArray(pixels.length * 4);
  let transparent = false;
  pixels.forEach((value, pixel) => {
    const index = texture.colors[value];
    if (index >= 0) data.set([...rgbColor(activePalette[index]), 255], pixel * 4);
    else {
      data.set(clear, pixel * 4);
      transparent = true;
    }
  });
  return {
    width: texture.width,
    height: texture.height,
    ...(texture.surfaceWidth !== undefined ? {surfaceWidth: texture.surfaceWidth} : {}),
    ...(texture.surfaceHeight !== undefined ? {surfaceHeight: texture.surfaceHeight} : {}),
    data,
    transparent,
  };
}

// The sources of a form's textures with the color of their transparent pixels, kept by the form's texture list: every
// frame of a form reads the same textures in the same palette.
const textureSources = new WeakMap();

function modelSources(model) {
  const {textures, palette} = model;
  if (!textures.length) return {sources: [], clear: null};
  let held = textureSources.get(textures);
  if (held?.palette !== palette) {
    const colors = new Set(palette.map(color => color.toLowerCase()));
    for (const tex of textures) {
      if (Array.isArray(tex.palette)) {
        for (const color of tex.palette) colors.add(color.toLowerCase());
      }
    }
    let value = 0;
    while (colors.has(`#${value.toString(16).padStart(6, "0")}`)) value++;
    const clear = [value >> 16, value >> 8 & 255, value & 255];
    held = {palette, clear, sources: textures.map(texture => textureSource(texture, palette, clear))};
    textureSources.set(textures, held);
  }
  return held;
}

// A line's or a paint ball's surface without the pixels it copied from the transparent pixels of its texture. The
// textured branches of XDrawPort::XDrawLine and XDrawClipCircle pass over a texture pixel of index 253 (VA 0x4a6d68,
// 0x4a4891), as the prepared pictures do (tools/babyz/ball_raster.py quad_pixels, paint_pixels).
function withoutClear(surface, source, clear) {
  if (surface && source?.transparent) {
    const {data} = surface;
    for (let at = 0; at < data.length; at += 4) {
      if (data[at] === clear[0] && data[at + 1] === clear[1] && data[at + 2] === clear[2]) data[at + 3] = 0;
    }
  }
  return surface;
}

// The after-tilt of a model at its turn, `model.yaw`: XBallz::CalcAfterTilt lowers the form's base by a tenth of the
// turn's distance from a quarter turn, the turn taken with the heading of the frame angles of the form's facer ball,
// `actorTilt.referenceBall`, -1 for none (VA 0x486fa7). A form without `actorTilt` is drawn untilted.
export function afterTilt(model) {
  const {base, referenceBall} = model.actorTilt ?? {base: 0, referenceBall: -1};
  return nativeActorTilt(base, model.yaw ?? 0, referenceBall >= 0 ? model.frame[referenceBall].slice(3) : null);
}

// DrawEyeball keeps an iris within half the radius of its eye's center, truncating each part (VA 0x48e671-0x48e739):
// where it draws an iris at (x, y) from the center of an eye of half-width `half`.
export function keptIris([x, y], half) {
  const limit = half >> 1, apart = x * x + y * y;
  if (apart <= limit * limit) return [x, y];
  const factor = half / (2 * Math.sqrt(apart));
  return [Math.trunc(x * factor), Math.trunc(y * factor)];
}

const NO_TURN = () => null;

// How a model's head is turned, `model.headTurn`, as its yaw, its nod and its tilt to the side in 256ths of a turn: a
// function that answers it for a ball of `model.head.balls` and null for any other ball. The game turns such a ball's
// frame angles with the head before the sprite's own turn (XBallz::RotateBallPoint, VA 0x4871c2).
export function headTurns({head, headTurn}) {
  if (!head || !headTurn?.some(Boolean)) return NO_TURN;
  const balls = new Set(head.balls);
  return index => balls.has(index) ? headTurn : null;
}

// IsAnArmRBall (0x4273d0) selects areas 4 and 9, disjoint from the head.
// The right shoulder itself (key ball 11) belongs to the torso.
const RIGHT_ARM = new Set([31, 48, 50, 52, 54, 56, 58, 89, 91, 93, 99, 101, 117, 119, 120, 121]);
const LEFT_ARM = new Set([30, 47, 49, 51, 53, 55, 57, 88, 90, 92, 98, 100, 116]);

// SetBodyAreaDefaults (0x4b89b2) resolves the parent first. A head attachment
// can then take a connected limb's turn. The original scans incident lines
// backwards, overwriting each match, so the first qualifying line wins.
export function savedAttachmentTurns(form, areas) {
  const head = new Set(form.head.balls), right = [], left = [];
  function areaOf(index) {
    if (areas.has(index)) return areas.get(index);
    if (head.has(index)) return 8;
    if (RIGHT_ARM.has(index)) return 4;
    return LEFT_ARM.has(index) ? 5 : 1;
  }
  for (const [index, area] of areas) {
    if (!area) areas.set(index, areaOf(form.attached[index][0]));
  }
  for (const [index, initial] of areas) {
    if (!form.balls[index].shown) continue;
    let area = initial;
    if (area === 8) {
      for (const {start, end} of form.lines ?? []) {
        const other = index === start ? end : index === end ? start : -1;
        if (other < 0 || !form.balls[other].shown) continue;
        const candidate = areaOf(other);
        if (candidate === 1 || candidate === 8) continue;
        area = candidate;
        areas.set(index, area);
        break;
      }
    }
    if ([8, 11, 12, 14, 15, 16, 17, 18, 20].includes(area)) head.add(index);
    else head.delete(index);
    if (area === 4 || area === 9) right.push(index);
    if (area === 5 || area === 10) left.push(index);
  }
  return {...form, head: {...form.head, balls: [...head].sort((a, b) => a - b)},
    rightArmExtras: right, leftArmExtras: left};
}

function rightArm(model, index) {
  return RIGHT_ARM.has(index) || model.rightArmExtras?.includes(index);
}
function partTurns(model) {
  const head = headTurns(model);
  return model.armTurn ? index => rightArm(model, index) ? model.armTurn : head(index) : head;
}

// IsATorsoBall (0x427410) includes all head areas (also hair and headwear), arm
// areas 4, 5, 9 and 10 of the baby's body table (0x6cc8cc), and five other balls.
// The two grip points 120 and 121 inherit area 4 from ball 119 in each stock form.
const TORSO = new Set([10, 11, 94, 95, 122, ...RIGHT_ARM, ...LEFT_ARM]);
function torsoTurns({torsoTurn, head, rightArmExtras, leftArmExtras}) {
  if (!torsoTurn) return NO_TURN;
  const headBalls = head?.balls ? new Set(head.balls) : null;
  return index => TORSO.has(index) || headBalls?.has(index) ||
    rightArmExtras?.includes(index) || leftArmExtras?.includes(index) ? torsoTurn : null;
}

// The Spoon also aims the YZ rotation at +0x44, separate from XY (+0x48) and the final after-tilt.
function actorRotation(model) {
  return {yaw: model.yaw ?? 0, pitch: model.roll, roll: model.rotationYZ ?? 0,
          tilt: model.tilt ?? afterTilt(model)};
}

// The way the two eyes of a model look, which the eyelids and the lashes follow: the rows of the eyes' average basis
// that give the up and the across direction, each component truncated as DrawEyeball truncates it (XBallz::CalcEyeDir,
// VA 0x48e2a7), for the model's actor rotation `actor` (projectBallModel). Null for a model without two eyes.
export function eyeBasis(model, actor = actorRotation(model)) {
  if (model.eyes?.length !== 2) return null;
  const turnOf = headTurns(model), torsoOf = torsoTurns(model);
  const bases = model.eyes.map(({eye}) => rotationBasis(model.frame[eye].slice(3), turnOf(eye), actor, torsoOf(eye)));
  const average = row => bases[0][row].map((value, axis) => Math.trunc((value + bases[1][row][axis]) / 2) || 0);
  return [average(1), average(0)];
}

const projectScratch = new Int32Array(3);
const isSigned16 = value => typeof value === "number" && (value << 16 >> 16) === value;
const isSigned32 = value => typeof value === "number" && (value | 0) === value;
const isTurnAngle = value => typeof value === "number" && Number.isInteger(value) && value >= -128 && value <= 128;
const isTurnTriple = turn => Array.isArray(turn) && turn.length === 3 &&
  isTurnAngle(turn[0]) && isTurnAngle(turn[1]) && isTurnAngle(turn[2]);
const hasSigned16XYZ = record => Array.isArray(record) && record.length >= 3 &&
  isSigned16(record[0]) && isSigned16(record[1]) && isSigned16(record[2]);

// The model's balls placed as GetCartesianCoordinates places them: each ball's point, scaled, turned by the sprite's
// yaw, `model.yaw` in 256ths of a turn, then by its roll and its after-tilt, and stored as signed shorts, each ball's
// half-width, and the frame rectangle relative to the model origin. UpdateFudgers keeps the rotation fudger, the turn
// about the upright axis, at BallState offset 0x40, which sRotatePoint takes first and turns x and z with
// (VA 0x4e5b89, 0x486c2a); the roll is its angle in x and y. GetCartesianCoordinates keeps the after-tilt at offset
// 0x4c and sRotatePoint turns y and z by it last (VA 0x4883fa-0x488402, 0x4885d6-0x48860d). A model given a `tilt`
// keeps it, as byte 0x50 of the ball state keeps GetCartesianCoordinates from working it out (VA 0x4883d3). Before all
// that the balls of the head turn about the ball `model.head.neck`, as the layers and the attachment leave it, and
// keep their places as signed shorts (DoBodypartRotation, VA 0x486dc0).
export function projectBallModel(model) {
  const {balls, frame} = model;
  const actor = actorRotation(model);
  const turnOf = partTurns(model), torsoOf = torsoTurns(model);
  const pointScale = model.scales.points;
  const fastActor = model.pointTransform == null && isSigned32(pointScale) &&
    isTurnAngle(actor.yaw) && isTurnAngle(actor.pitch) && isTurnAngle(actor.roll) && isTurnAngle(actor.tilt);
  const points = new Array(frame.length);
  for (let index = 0; index < frame.length; index++) {
    const record = frame[index];
    if (record === null) {
      points[index] = [PARKED, PARKED, PARKED];
      continue;
    }
    const turn = turnOf(index), torso = torsoOf(index);
    const pivotRecord = turn ? frame[model.armTurn && rightArm(model, index) ? 95 : model.head.neck] : null;
    const bellyRecord = torso ? frame[4] : null;
    if (fastActor && hasSigned16XYZ(record) &&
        (!turn || (isTurnTriple(turn) && hasSigned16XYZ(pivotRecord))) &&
        (!torso || (isTurnTriple(torso) && hasSigned16XYZ(bellyRecord)))) {
      let px = record[0], py = record[1], pz = record[2];
      if (turn) {
        projectScratch[0] = px - pivotRecord[0];
        projectScratch[1] = py - pivotRecord[1];
        projectScratch[2] = pz - pivotRecord[2];
        rotateHeadPointInPlace(projectScratch, turn[0], turn[1], turn[2]);
        px = short(projectScratch[0] + pivotRecord[0]);
        py = short(projectScratch[1] + pivotRecord[1]);
        pz = short(projectScratch[2] + pivotRecord[2]);
      }
      // The torso turns about key ball 9, the belly, after the other body parts (0x487475).
      if (torso) {
        projectScratch[0] = px - bellyRecord[0];
        projectScratch[1] = py - bellyRecord[1];
        projectScratch[2] = pz - bellyRecord[2];
        rotateHeadPointInPlace(projectScratch, torso[0], torso[1], torso[2]);
        px = short(projectScratch[0] + bellyRecord[0]);
        py = short(projectScratch[1] + bellyRecord[1]);
        pz = short(projectScratch[2] + bellyRecord[2]);
      }
      projectScratch[0] = Math.imul(px, pointScale) >> 8;
      projectScratch[1] = Math.imul(py, pointScale) >> 8;
      projectScratch[2] = Math.imul(pz, pointScale) >> 8;
      rotateNativeActorPointInPlace(projectScratch, actor.yaw, actor.pitch, actor.roll, actor.tilt);
      points[index] = [short(projectScratch[0]), short(projectScratch[1]), short(projectScratch[2])];
      continue;
    }
    let position = record.slice(0, 3);
    if (turn) {
      const pivot = model.armTurn && rightArm(model, index) ? 95 : model.head.neck;
      position = rotateHeadPoint(position, turn, frame[pivot].slice(0, 3)).map(short);
    }
    if (torso) position = rotateHeadPoint(position, torso, frame[4].slice(0, 3)).map(short);
    points[index] = projectActorPoint(model, position, actor);
  }
  // DoDynamicBallSizeMods gives each ball half its diameter at the ball scale, one pixel for a small ball when the
  // model asks for it, clamped to 0..64 (VA 0x488dec-0x488e72).
  const ballScale = model.scales.balls, drawSmallBalls = model.drawSmallBalls;
  function baseHalf(ball) {
    const half = Math.imul(ball.diameter, ballScale) >> 9;
    return drawSmallBalls && ball.diameter > 0 && half <= 0 ? 1 : short(half);
  }
  const halves = new Array(balls.length);
  // GetCartesianCoordinates takes the extremes of the shown balls' squares and widens them by five pixels.
  let left = 9999, top = 9999, right = -9999, bottom = -9999;
  for (let index = 0; index < balls.length; index++) {
    const ball = balls[index];
    // A referenced Add Ball stores a signed radius offset. Read the current
    // base radius before clipping it, even if that base ball is omitted.
    const rawHalf = ball.sizeReference === undefined ? baseHalf(ball) :
      short(baseHalf(balls[ball.sizeReference]) + (Math.imul(ball.diameter, ballScale) >> 8));
    const half = rawHalf <= 0 ? 0 : rawHalf >= 64 ? 64 : rawHalf;
    halves[index] = half;
    if (!ball.shown) continue;
    const point = points[index], x = point[0], y = point[1];
    if (x - half < left) left = x - half;
    if (x + half > right) right = x + half;
    if (y - half < top) top = y - half;
    if (y + half > bottom) bottom = y + half;
  }
  return {actor, points, halves, bounds: [short(left - 5), short(top - 5), short(right + 5), short(bottom + 5)]};
}

// The pixels of a drawing that take the outline's color when XDrawPort::XCopyBitsWithOutline copies the drawing out of
// its own port (VA 0x478f62, babyz/live-drawing.md#the-outline-around-the-baby), as tools/babyz/pose_lines.py
// outline_pixels marks them. `drawn` is a mask of the drawing's pixels in the frame rectangle, `width` by `height`.
// The routine walks the rows from the bottom one, each from the left, then the columns from the left one, each from
// the bottom, and marks the first and the last pixel of every run of drawn pixels it passes. A walk does not start
// again where a row or a column ends: a run at the left edge starts only if the row below does not end drawn, a run at
// the bottom edge only if the column to its left does not, and a run that reaches the right or the top edge has no
// end. With `under`, a mask of the part of a parted drawing that was copied before this one, a run's start that lies
// on it and a run's end that one of its pixels follows are not marked (XCopyBitsWithOutlineAndMask, VA 0x4794d4).
export function outlineEdges(drawn, width, height, under = null) {
  const edges = new Uint8Array(width * height);
  if (under === null) {
    for (let y = 0, at = 0; y < height; y++) {
      for (let x = 0; x < width; x++, at++) {
        if (!drawn[at]) continue;
        const row = x ? !drawn[at - 1] : y === height - 1 || !drawn[at + 2 * width - 1];
        const column = y < height - 1 ? !drawn[at + width] : !x || !drawn[x - 1];
        if (row || column || (x + 1 < width && !drawn[at + 1]) || (y && !drawn[at - width])) edges[at] = 1;
      }
    }
    return edges;
  }
  for (let y = 0, at = 0; y < height; y++) {
    for (let x = 0; x < width; x++, at++) {
      if (!drawn[at]) continue;
      const row = x ? !drawn[at - 1] : y === height - 1 || !drawn[at + 2 * width - 1];
      const column = y < height - 1 ? !drawn[at + width] : !x || !drawn[x - 1];
      if (((row || column) && !under[at]) || (x + 1 < width && !drawn[at + 1] && !under[at + 1]) ||
          (y && !drawn[at - width] && !under[at - width])) edges[at] = 1;
    }
  }
  return edges;
}

// XDrawPort::XDrawLine (VA 0x4a5f7e): the pixels of a line one pixel wide, from its start to its end, both included.
// It steps along the longer side, and along the rows when both are equal, and moves one pixel across whenever the
// error, which starts at minus the longer side and grows by twice the shorter one, is 0 or more. The Cuckoo Clock's
// module keeps the same walk for its hands (web/babyz/cuckoo-clock.mjs linePixels), as a page holds that module whole.
export function eyelashPixels([x, y], [endX, endY]) {
  const dx = Math.abs(endX - x), dy = Math.abs(endY - y);
  const stepX = endX < x ? -1 : 1, stepY = endY < y ? -1 : 1;
  const pixels = [];
  if (dy < dx) {
    for (let error = -dx; ; x += stepX) {
      error += 2 * dy;
      pixels.push([x, y]);
      if (x === endX) break;
      if (error >= 0) {
        y += stepY;
        error -= 2 * dx;
      }
    }
  } else {
    for (let error = -dy; ; y += stepY) {
      error += 2 * dx;
      pixels.push([x, y]);
      if (y === endY) break;
      if (error >= 0) {
        x += stepX;
        error -= 2 * dy;
      }
    }
  }
  return pixels;
}

// A point of a lash as XBallz::DrawEyelashes rounds it (VA 0x48fafa-0x48fb8d): to the nearer integer, a half toward
// zero.
function nearest(value) {
  const whole = Math.trunc(value);
  if (value > 0) return value - whole > 0.5 ? whole + 1 : whole;
  return (whole - value > 0.5 ? whole - 1 : whole) || 0;
}

const sine = angle => nativeAngleTrig(angle)[1], cosine = angle => nativeAngleTrig(angle)[0];

// The lashes XBallz::DrawEyelashes draws on an eye (VA 0x48fa56), as lines [[x, y], [endX, endY]] in the model's
// coordinates. The first argument is the form's [Eyelash Info] (tools/babyz/baby_appearance.py baby_eyelashes) and
// `left` whether the eye is the second ball of [Eyes], whose lashes take the lengths from the last. (x, y) is the eye's
// center and `half` its half-width: the routine reads the eye's square, x ± half and y ± half, from what DrawEyeball
// keeps of the upper lid, with the lid's angle a and height h (web/babyz/eyes.mjs upperLid). XDrawPort::XFillCircleEx
// turns the angle of a lid it fills round to 128 - a in the block itself (VA 0x4a5ef4-0x4a5f08), and DrawEyeball keeps
// the block after that fill (VA 0x48f5e3-0x48f6a1), so the routine reads 128 - a. `facing` is the turn of the baby
// and of its head together. A point divided by 256 is truncated toward zero, and the products and quotients of the
// floating-point steps are taken in the routine's order.
export function eyelashLines({lengths, angle, spacing}, left, [x, y], half, {edge: lid, height}, facing) {
  // The turn, brought within half a turn either way, hides the left lashes outside -45 through 60 and the right ones
  // outside -60 through 45 (VA 0x48fcd4-0x48fd45).
  let turn = facing;
  if (turn > 128) turn -= 256;
  if (turn < -128) turn += 256;
  if (left ? turn < -45 || turn > 60 : turn < -60 || turn > 45) return [];
  // The lashes start on a line across the point `reach` from the square's middle, taken one pixel to the left, toward
  // (sin a, -cos a) (VA 0x48fa80-0x48fcd1), the side where DrawEyeball has the lid's edge, half - h from the middle
  // (VA 0x48f04b-0x48f3bc): 3 pixels past that edge, on the lid.
  const edge = normalizePetzAngle(128 - lid);
  const size = 2 * half, count = lengths.length, apart = Math.trunc(size * spacing / 200);
  const reach = Math.trunc(size / 2) - height + 3;
  const startX = x - 1 + Math.trunc(reach * sine(edge) / 256), startY = y + Math.trunc(reach * cosine(edge) / 256);
  const along = normalizePetzAngle(edge + 64), back = normalizePetzAngle(edge - 127);
  // A lash shortens toward a point beside its start as the lid closes, and turns over past it once the lid is about
  // two thirds closed: to k percent, 128 - trunc(200 h / size) within -100 through 100 (VA 0x4900d5-0x490122).
  const shown = Math.max(-100, Math.min(100, 100 - (Math.trunc(height * 200 / size) - 28)));
  const lines = [];
  for (let lash = 0; lash < count; lash++) {
    // Even steps from one end of the line to the other, of the spread angle from -angle to angle and of the place
    // from -apart to apart (VA 0x48fd6a-0x48fdc2).
    const spread = Math.trunc(2 * angle * lash / (count - 1)) - angle;
    const offset = -apart + 2 * apart * lash / (count - 1);
    const fromX = startX - nearest(sine(along) * offset / 256), fromY = startY - nearest(cosine(along) * offset / 256);
    const length = lengths[left ? count - 1 - lash : lash], turned = normalizePetzAngle(64 - edge + spread);
    const toX = fromX + Math.trunc(length * cosine(turned) / 256);
    const toY = fromY + Math.trunc(length * sine(turned) / 256);
    // The routine reads the cosine table 64 entries on for the spread (VA 0x490050), an angle the form keeps within
    // 64 either way.
    const pull = length * cosine(spread + 64) / 256;
    const pivotX = fromX - cosine(back) * pull / 256, pivotY = sine(back) * pull / 256 + fromY;
    lines.push([[fromX, fromY], [nearest((toX - pivotX) * shown / 100 + pivotX),
                                 nearest((toY - pivotY) * shown / 100 + pivotY)]]);
  }
  return lines;
}

// The model's picture: its frame rectangle relative to the model origin, its RGBA pixels with alpha 0 where nothing
// is drawn, its drawn balls deepest first as [ball, x, y, half-width], and each iris as the prepared pictures draw it:
// a circle laid over the pixels, shown only on the pixels of its `clip` mask, with a `ring` of that many pixels in
// `ringColor` inside its edge when the iris ball's outline gives it one, and `from`, where the iris ball lies from the
// eye's center before DrawEyeball keeps it near. Given `depthOrder`, a depth-order state
// of the shared renderer (createNativeDepthOrderState), the balls are sorted from the order it holds and the picture
// carries the next state as `depthOrder`. Without one they are sorted from ball order, as the prepared pictures are.
// Given `overBall`, a ball the picture draws that is no iris, the picture carries as `over` what it draws after that
// ball, its paint balls, its iris and the faces it completes: `pixels`, a mask of the pixels last drawn then, and
// `eyes`, the eyes drawn then. XBallz::DisplayBallzFrame draws the sprite a ball state names for a ball at that point,
// before the lines drawn after the ball (VA 0x48dbf4-0x48dc37): the high chair of a seated baby, which draws its tray
// (babyz/kitchen.md#high-chairs). Without such a ball `over` is null. With `inPlace` a ball that the picture leaves out
// parts it too: the sprite held at an omitted ball comes where that ball lies in the draw order (VA 0x48d4bd-0x48d4fe),
// before everything that belongs to the next drawn ball. With [held ball, tray ball], both split the drawing in
// depth order. The first split names its ball and holds the second as `next`. A ball the model lacks has no effect.
// With `outline` set, the pixels outlineEdges marks take palette color 244, and no iris shows on them.
// A save portrait requests the mask as well so the DIB writer can distinguish the outline from other blacks.
// A model that carries `eyelashes`, its form's [Eyelash Info]
// (eyelashLines), and `lids`, the lids' channels, is drawn with the lashes where DisplayBallzFrame draws them, in their
// color: what is drawn after them covers them, the outline goes round them, and no iris shows on them, so they lie
// over the lids that a page draws on an iris's pixels (web/babyz/live-models.mjs).
export function drawBallModel(model, depthOrder = null, overBall = null, inPlace = false, projected = null) {
  const fixed = model.fixedTextures && new Set(model.fixedTextures);
  const {palette, balls, frame} = model;
  const {fur, lineFur} = surfaceLookups();
  const {actor, points, halves, bounds} = projected ?? projectBallModel(model);
  const turnOf = partTurns(model), torsoOf = torsoTurns(model);
  const drawn = index => balls[index].shown && halves[index] > 0;
  const width = bounds[2] - bounds[0], height = bounds[3] - bounds[1];
  const data = new Uint8ClampedArray(width * height * 4), pixels32 = new Uint32Array(data.buffer);
  // The drawing that last covered each pixel, so that an iris shows only where nothing drawn after it covers its eye.
  const owner = new Int32Array(width * height).fill(-1);
  let drawing = 0;
  const [held, tray] = Array.isArray(overBall) ? overBall : [overBall];
  const wantsOutline = Boolean(model.outline && palette.length > OUTLINE);
  const splits = [];
  let edges = model.keepOutlineMask ? new Uint8Array(width * height) : null;
  // XBallz::HandleOutlineDraw copies each part with an outline where the earlier parts have not drawn (VA 0x48c1db).
  // Keep the covered pixels at each split, before a later drawing can hide them.
  let under = null;
  function outline(middle = false) {
    if (!wantsOutline) return;
    const start = splits.length ? splits[splits.length - 1].at : 0;
    const drawnMask = new Uint8Array(owner.length);
    for (let i = 0; i < owner.length; i++) if (owner[i] >= start) drawnMask[i] = 1;
    if (!splits.length && !middle && under === null) {
      edges = outlineEdges(drawnMask, width, height, null);
      under = drawnMask;
      return;
    }
    edges ??= new Uint8Array(width * height);
    // At the second sprite the game copies the middle part into the mask before outlining that same part
    // (0x48c323-0x48c398). The last part keeps this combined mask.
    if (middle) for (let i = 0; i < drawnMask.length; i++) if (drawnMask[i]) under[i] = 1;
    const boundary = outlineEdges(drawnMask, width, height, under);
    for (let i = 0; i < edges.length; i++) if (drawnMask[i]) edges[i] = boundary[i];
    under ??= drawnMask;
  }
  function part(ball) {
    outline(splits.length === 1);
    splits.push({ball, at: drawing});
  }
  // Lays a surface placed relative to (x, y) on the picture, adding the pixels it covers to `covered` when given one.
  const put = (surface, x, y, covered = null) => {
    const source = surface.data, baseX = x + surface.offsetX - bounds[0], baseY = y + surface.offsetY - bounds[1];
    const rowStart = baseY < 0 ? -baseY : 0, rowEnd = Math.min(surface.height, height - baseY);
    const colStart = baseX < 0 ? -baseX : 0, colEnd = Math.min(surface.width, width - baseX);
    if (rowStart < rowEnd && colStart < colEnd) {
      const source32 = wordsOfSurfaceData(source);
      for (let row = rowStart; row < rowEnd; row++) {
        const fromRow = row * surface.width, toRow = (baseY + row) * width + baseX;
        for (let column = colStart; column < colEnd; column++) {
          const fromPixel = fromRow + column;
          if (source[(fromPixel << 2) + 3]) {
            const pixel = toRow + column;
            pixels32[pixel] = source32[fromPixel];
            owner[pixel] = drawing;
            if (covered !== null) covered.push(pixel);
          }
        }
      }
    }
    drawing++;
  };
  const {sources, clear} = modelSources(model);
  let paints = null;
  // DrawPaintBallz walks a ball's paint list from its last row (VA 0x48b8a0-0x48b8f6).
  if (model.paintBalls.length) {
    paints = new Array(balls.length);
    for (let i = model.paintBalls.length - 1; i >= 0; i--) {
      const paint = model.paintBalls[i];
      (paints[paint.ball] ??= []).push(paint);
    }
  }
  const eyes = new Map((model.eyes ?? []).map(({eye, iris}) => [eye, iris]));
  const irises = new Set(eyes.values());
  // Each ball's faces, a face once for each corner it names the ball, in [Polygons] order. A face whose corners are
  // all drawn balls is drawn once each corner has been (DrawAllPolygons, VA 0x48bdeb).
  const polygons = model.polygons ?? [];
  let faces = null, visits = null, faceCorners = null;
  if (polygons.length) {
    faces = new Array(balls.length);
    visits = new Int32Array(polygons.length);
    faceCorners = new Int32Array(polygons.length);
    for (let index = 0; index < polygons.length; index++) {
      const face = polygons[index];
      if (!face.vertices.every(drawn)) continue;
      faceCorners[index] = new Set(face.vertices).size;
      for (const vertex of face.vertices) (faces[vertex] ??= []).push(index);
    }
  }
  // BabySprite::RunUpdate asks every update's display for the exact sort (VA 0x58749a, the flag written at 0x58766a),
  // which XBallz::DisplayBallzFrame makes from the order the frame before left (VA 0x48d10e): balls of equal depth keep
  // that order.
  const depths = new Array(points.length);
  for (let i = 0; i < points.length; i++) depths[i] = points[i][2];
  const keys = {depths, headBall: -1, eyeBalls: [-1, -1], mouthBalls: [-1, -1, -1, -1]};
  const maxBalls = Math.max(645, balls.length);
  const next = depthOrder === null ? null : stepNativeDepthOrderState(depthOrder, {...keys, forceReset: true}, maxBalls);
  const order = next?.order ?? stepNativeDepthOrder(createNativeDepthOrder(balls.length, maxBalls), {...keys, threshold: 0}, maxBalls);
  // A line's draw mode puts it before the first of its balls (0), after the last (1), right after its first ball (2)
  // or right after its second (3), and -1 takes the model's [Draw Linez Before Ballz]: XBallz::DrawAllLines walks a
  // ball's lines from the last row, before the ball for mode 0 and after it for the others (VA 0x48bbe4). A line to
  // an iris is left out, as the prepared pictures leave it out. The shared sequence places the lines of modes 0 and
  // 1. A line of mode 2 or 3 between two drawn balls is `pinned` to its ball and drawn among the lines the sequence
  // draws after that ball, as the prepared pictures draw it (tools/babyz/pose_lines.py room_primitives). `row` is a
  // line's place in the model's rows.
  const lines = [];
  let pinned = null;
  for (let row = 0; row < model.lines.length; row++) {
    const line = model.lines[row];
    if (irises.has(line.start) || irises.has(line.end)) continue;
    const mode = (line.mode ?? -1) === -1 ? Number(!model.drawLinesBeforeBalls) : line.mode;
    if (mode < 2) lines.push({...line, row, drawAfter: mode === 1});
    else if (drawn(line.start) && drawn(line.end)) {
      pinned ??= new Array(balls.length);
      (pinned[mode === 2 ? line.start : line.end] ??= []).push({...line, row});
    }
  }
  const seqBalls = new Array(balls.length), seqPoints = new Array(points.length);
  for (let index = 0; index < balls.length; index++) {
    seqBalls[index] = {visible: balls[index].shown, radius: halves[index]};
    const p = points[index];
    seqPoints[index] = {index, x: p[0], y: p[1], depth: p[2]};
  }
  const sequence = modelDrawSequence({balls: seqBalls, lines}, seqPoints, {ballOrder: order, irises});
  const drawLine = line => {
    const [ax, ay] = points[line.start], [bx, by] = points[line.end];
    // A line of color -1 or -2 takes the color and texture of its first or second ball.
    const inherited = line.fill === -1 ? line.start : line.fill === -2 ? line.end : null;
    const linePal = line.palette ?? (inherited !== null ? (balls[inherited].palette ?? palette) : palette);
    const edgePal = line.edgePalette ?? line.palette ?? palette;
    const texture = inherited === null ? null : balls[inherited].texture;
    const source = texture === null ? null : sources[texture];
    const surface = withoutClear(rasterNativeLine({
      color: linePal[inherited === null ? line.fill : balls[inherited].fill],
      leftColor: line.left < 0 ? null : edgePal[line.left], rightColor: line.right < 0 ? null : edgePal[line.right],
      outline: line.outline, lookup: lineFur, source, skipOversizedTexture: true,
      a: {x: ax, y: ay}, b: {x: bx, y: by}, startRadius: halves[line.start], endRadius: halves[line.end],
      startWidth: line.startWidth / 100, endWidth: line.endWidth / 100, fuzz: line.fuzz}), source, clear);
    if (surface) put(surface, ax, ay);
  };
  // The pinned lines of the ball drawn last that are still to draw, from the last row. Those of a row after `row` are
  // drawn before the sequence's line of that row, and all of them before anything else.
  let pending = null;
  const drawPinned = (row = -1) => {
    while (pending && pending.length && pending[pending.length - 1].row > row) drawLine(pending.pop());
  };
  const shownIrises = [];
  // The drawn balls that come before an omitted ball in whose place the picture parts.
  let before = inPlace && balls[held] && !drawn(held)
    ? new Set(order.slice(0, order.indexOf(held)).filter(index => drawn(index) && !irises.has(index))) : null;
  // The lashes of a form with [Eyelash Info], drawn when the model carries the lids' channels, `model.lids`
  // (web/babyz/eyes.mjs createEyes), whose upper lids they follow: the left eye's, of the second ball of [Eyes], then
  // the right eye's, each side with the balls its brow list marks, the number of balls the list names and how many of
  // the marked ones the draw order has passed. XBallz::DisplayBallzFrame counts each marked ball it passes, drawn or
  // not (VA 0x48d17c-0x48d1f4). It draws a side's lashes after the block of the drawn ball at which the count equals
  // the list's, once the lines drawn after that ball are drawn (VA 0x48dcd2-0x48de1d), and a side not drawn by then
  // after the last ball (VA 0x48de29-0x48dee1), all before the outline. A side whose eye is not drawn draws nothing.
  const lashes = [];
  if (model.eyelashes && model.lids && model.eyes?.length === 2) {
    const [up, across] = eyeBasis(model, actor), facing = (model.yaw ?? 0) + (model.headTurn?.[0] ?? 0);
    for (const left of [true, false]) {
      const {eye} = model.eyes[left ? 1 : 0], brows = model.eyelashes.brows[left ? 0 : 1];
      const lid = upperLid({half: halves[eye], left, up, across}, model.lids);
      const lines = drawn(eye) ? eyelashLines(model.eyelashes, left, points[eye], halves[eye], lid, facing) : [];
      lashes.push({marks: new Set(brows), named: brows.length, seen: 0, done: false, lines});
    }
  }
  // XDrawPort::XDrawLine draws nothing of a line with an end outside its port (VA 0x4a5f9a-0x4a6035). The sprite's
  // port begins at the frame's top-left corner, and DisplayBallzFrame makes it at least 300 pixels wide and high once
  // a frame is larger than the first one it drew there (VA 0x48cc5b, 0x48cca7, 0x48cf09). The picture shows the
  // frame's part of it.
  const portWidth = Math.max(300, width), portHeight = Math.max(300, height);
  const inPort = ([px, py]) => px >= bounds[0] && py >= bounds[1] && px < bounds[0] + portWidth &&
    py < bounds[1] + portHeight;
  const drawLashes = side => {
    const lashPal = model.eyelashes.palette ?? palette;
    const color = [...rgbColor(lashPal[model.eyelashes.color]), 255];
    side.done = true;
    for (const line of side.lines) {
      if (!line.every(inPort)) continue;
      for (const [px, py] of eyelashPixels(...line)) {
        const column = px - bounds[0], row = py - bounds[1];
        if (column >= width || row >= height) continue;
        data.set(color, (row * width + column) * 4);
        owner[row * width + column] = drawing;
      }
    }
    drawing++;
  };
  // Passes the draw order on to the drawn ball `index`, counting the marked balls, and draws each side whose count is
  // reached.
  let slot = 0;
  const passLashes = index => {
    while (slot < order.length) {
      const passed = order[slot++];
      for (const side of lashes) if (side.marks.has(passed)) side.seen++;
      if (passed === index) break;
    }
    for (const side of lashes) if (!side.done && side.seen === side.named) drawLashes(side);
  };
  // The drawn ball whose block is still open: the lines drawn after it and its pinned lines, and then the lashes'
  // check, close it.
  let open = null;
  const close = () => {
    drawPinned();
    if (open !== null && lashes.length) passLashes(open);
    open = null;
  };
  for (const shape of sequence) {
    const opens = !(shape.kind === "line" && shape.line.drawAfter);
    if (opens) close();
    if (before?.size === 0 && opens) {
      part(held);
      before = null;
    }
    if (shape.kind === "line") {
      drawPinned(shape.line.drawAfter ? shape.line.row : -1);
      drawLine(shape.line);
      continue;
    }
    const index = shape.point.index, ball = balls[index], [x, y] = points[index], half = halves[index];
    const source = ball.texture === null ? null : sources[ball.texture], torso = torsoOf(index);
    let turnH = 0, turnV = 0;
    if (source && !fixed?.has(-1) && !fixed?.has(index)) {
      // SetBallTextureInfo turns the basis by the frame, body part, torso and sprite angles (0x48b33a).
      const {size, fuzz} = nativeBallSize(half, ball.fuzz, ball.outline), part = turnOf(index);
      const [first] = rawOrientationTrace([frame[index].slice(3)], source.width, source.height, size + fuzz,
                                          part && [part], null, [actor], torso, null,
                                          source.surfaceWidth, source.surfaceHeight);
      turnH = first.horizontal;
      turnV = first.vertical;
    }
    const ballPal = ball.palette ?? palette;
    const ballOutlinePal = ball.outlinePalette ?? ballPal;
    const iris = eyes.get(index), covered = iris !== undefined && drawn(iris) ? [] : null;
    put(ballSurface({radius: half, fuzz: ball.fuzz, color: ballPal[ball.fill], lookup: fur, source,
      horizontal: turnH, vertical: turnV, outline: ball.outline,
      outlineColor: ball.outlineColor < 0 ? null : ballOutlinePal[ball.outlineColor]}), x, y, covered);
    // A drawn ball's paint follows it inside its circle (VA 0x48d9eb-0x48da50), its texture moved by the textured
    // ball's angles (VA 0x48bb79-0x48bbd4).
    const ballPaints = paints?.[index];
    if (ballPaints) {
      const parent = {radius: half, fuzz: ball.fuzz, outline: ball.outline};
      const parentExtent = nativeBallSize(half, ball.fuzz, ball.outline).extent;
      for (const paint of ballPaints) {
        const geometry = nativePaintballGeometry({parentExtent, sizePercent: paint.size, direction: paint.direction,
          project: paint.project, allowZeroDirection: true, rotation: frame[index].slice(3), headRotation: turnOf(index),
          torsoRotation: torso, actorRotation: actor});
        if (!geometry) continue;
        const paintPal = paint.palette ?? ballPal;
        const paintOutlinePal = paint.outlinePalette ?? paintPal;
        const painted = paint.texture === null ? null : sources[paint.texture];
        const surface = withoutClear(rasterNativeClippedCircle({parent, geometry, lookup: fur,
          material: {color: paintPal[paint.fill],
                     outlineColor: paint.outlineColor >= 0 ? paintOutlinePal[paint.outlineColor] : null,
                     fuzz: paint.fuzz, outline: paint.outline ?? -1},
          source: painted, horizontal: turnH, vertical: turnV}), painted, clear);
        if (surface) put(surface, x, y);
      }
    }
    // An eye's iris follows its paint balls (DrawEyeball, VA 0x48da55-0x48da96). The prepared pictures draw it as a
    // circle of the iris's radius on the eye's pixels, which the lines and balls drawn after it cover.
    if (covered) {
      const from = [points[iris][0] - x, points[iris][1] - y], [dx, dy] = keptIris(from, half);
      // DrawEyeball draws the iris with the iris ball's outline mode and outline color (VA 0x48e3ba): a mode of 2 or
      // more is a ring of mode - 1 pixels inside the circle, and a ring as thick as the circle fills it. The picture
      // carries the ring's width and color as the prepared pictures draw them, as the circle's stroke
      // (tools/babyz/pose_lines.py room_primitives).
      const irisBall = balls[iris];
      const irisPal = irisBall.palette ?? palette;
      const irisOutlinePal = irisBall.outlinePalette ?? irisPal;
      const {fill, outline, outlineColor} = irisBall;
      const ring = outline >= 2 && outlineColor >= 0 ? outline - 1 : 0, whole = 2 * ring >= 2 * halves[iris] - 1;
      shownIrises.push({eye: index, iris, half, eyeX: x, eyeY: y, x: x + dx, y: y + dy, from, radius: halves[iris],
                        color: ring && whole ? irisOutlinePal[outlineColor] : irisPal[fill],
                        ...(ring && !whole ? {ring, ringColor: irisOutlinePal[outlineColor]} : {}), after: drawing, covered});
    }
    const ballFaces = faces?.[index];
    if (ballFaces) {
      for (let f = ballFaces.length - 1; f >= 0; f--) {
        const face = ballFaces[f];
        visits[face]++;
        if (visits[face] !== faceCorners[face]) continue;
        // DoDrawPolygon fills the face through XDrawLine with its corners moved one pixel up and left
        // (VA 0x490391-0x4903e7).
        const poly = polygons[face];
        const polyPal = poly.palette ?? palette;
        const edgePal = poly.edgePalette ?? polyPal;
        const polySource = poly.texture == null ? null : sources[poly.texture] ?? null;
        const surface = withoutClear(rasterNativeQuad({
          vertices: poly.vertices.map(vertex => ({x: points[vertex][0] - 1, y: points[vertex][1] - 1})),
          color: polyPal[poly.fill],
          leftColor: poly.left !== undefined && poly.left >= 0 ? edgePal[poly.left] : null,
          rightColor: poly.right !== undefined && poly.right >= 0 ? edgePal[poly.right] : null,
          outline: poly.outline ?? -1,
          fuzz: poly.fuzz ?? 0,
          source: polySource,
          skipOversizedTexture: true,
          lookup: lineFur,
        }), polySource, clear);
        if (surface) put(surface, 0, 0);
      }
    }
    if (index === held || index === tray) part(index);
    before?.delete(index);
    pending = pinned?.[index] ?? null;
    open = index;
  }
  close();
  if (before) part(held);
  for (const side of lashes) if (!side.done) drawLashes(side);
  outline();
  if (under) {
    const color = rgbColor(palette[OUTLINE]);
    for (let pixel = 0; pixel < edges.length; pixel++) if (edges[pixel]) data.set(color, pixel * 4);
  }
  let over = null;
  for (const {ball, at} of splits.reverse()) {
    const pixels = new Uint8Array(width * height);
    for (let pixel = 0; pixel < pixels.length; pixel++) if (owner[pixel] >= at) pixels[pixel] = 1;
    // An eye's iris is noted after the eye and its paint balls, so the eyes drawn later were noted after the split.
    const eyes = shownIrises.filter(iris => iris.after > at).map(iris => iris.eye);
    over = {ball, pixels, eyes, next: over};
  }
  const drawnBalls = [];
  for (let i = 0; i < order.length; i++) {
    const index = order[i];
    if (drawn(index)) drawnBalls.push([index, points[index][0], points[index][1], halves[index]]);
  }
  return {bounds, width, height, data,
    ...(model.keepOutlineMask ? {outlineMask: edges} : {}),
    ...(model.gripBall !== undefined ? {grip: points[model.gripBall]} : {}),
    balls: drawnBalls,
    irises: shownIrises.map(({after, covered, ...iris}) => {
      const clip = new Uint8Array(width * height);
      for (const at of covered) if (owner[at] < after && (!edges || !edges[at])) clip[at] = 1;
      return {...iris, clip};
    }), depthOrder: next, over};
}

// Rasterizes one eye's iris and optional eyelids clipped to `iris.clip`, so nearer shapes, eyelashes and the outline
// cover them exactly as XBallz::DisplayBallzFrame leaves them. Coordinates `x` and `y` are in model space.
export function drawClippedEye(picture, iris, {lookAtUser = false, gaze = null, lids = null, lidColors = null,
                                               basis = null, turn = 0} = {}) {
  const {bounds: [left, top], width, height} = picture, {half, eyeX, eyeY, clip} = iris;
  const aim = lookAtUser ? [0, 0] : gaze ? gaze(iris.from) : iris.from;
  const at = keptIris(aim, half);
  let overlay;
  if (lids && lidColors?.skin && lidColors.upper && basis) {
    const drawn = drawnEyes({half, left: iris.eye === Number(lidColors.left), up: basis[0], across: basis[1],
                             turn, iris: at}, lids);
    overlay = drawEye(half, {...iris, x: drawn.iris[0], y: drawn.iris[1]},
      [[lidColors.skin, drawn.lids.lower], [lidColors.upper, drawn.lids.upper], [lidColors.skin, drawn.lids.side]]);
  } else {
    overlay = drawEye(half, {...iris, x: at[0], y: at[1]}, []);
  }
  const data = new Uint8ClampedArray(overlay.data.length);
  const source = new Uint32Array(overlay.data.buffer), target = new Uint32Array(data.buffer);
  const originX = eyeX - left - half, originY = eyeY - top - half;
  for (let row = 0; row < overlay.height; row++) {
    const py = originY + row;
    if (py < 0 || py >= height) continue;
    const rowOffset = py * width, eyeRow = row * overlay.width;
    for (let column = 0; column < overlay.width; column++) {
      const px = originX + column;
      if (px < 0 || px >= width) continue;
      const index = eyeRow + column;
      if (clip[rowOffset + px] && overlay.data[index * 4 + 3]) target[index] = source[index];
    }
  }
  return {eye: iris.eye, iris: iris.iris, x: eyeX - half, y: eyeY - half,
          width: overlay.width, height: overlay.height, data};
}

function subsetSurface(wholePixels, width, height, x, y, mask) {
  const data = new Uint8ClampedArray(width * height * 4);
  const target = new Uint32Array(data.buffer);
  for (let pixel = 0; pixel < wholePixels.length; pixel++) {
    if (mask(pixel)) target[pixel] = wholePixels[pixel];
  }
  return {x, y, width, height, data};
}

// Composites a `drawBallModel` picture with its clipped irises and eyelids into direct RGBA surfaces positioned at
// `(bounds[0] + dx, bounds[1] + dy)`: `whole` for the complete frame, `eyes` for each clipped eye sub-surface, and
// `parts` for any high-chair tray or held-toy splits (`base` before the first split, plus each `over` split carrying
// both its cumulative foreground `data` and its disjoint `slice`).
export function drawPictureSurfaces(picture, {dx = 0, dy = 0, lookAtUser = false, gaze = null, lids = null,
                                              lidColors = null, basis = null, turn = 0, overId = null} = {}) {
  const {bounds: [left, top], width, height} = picture, x = left + dx, y = top + dy;
  const eyes = picture.irises.map(iris => drawClippedEye(picture, iris,
    {lookAtUser, gaze, lids, lidColors, basis, turn}));
  const wholeData = new Uint8ClampedArray(picture.data);
  const wholePixels = new Uint32Array(wholeData.buffer);
  for (const eye of eyes) {
    const ink = new Uint32Array(eye.data.buffer);
    const originX = eye.x - left, originY = eye.y - top;
    for (let row = 0; row < eye.height; row++) {
      const py = originY + row;
      if (py < 0 || py >= height) continue;
      const destRow = py * width, srcRow = row * eye.width;
      for (let column = 0; column < eye.width; column++) {
        const px = originX + column;
        if (px < 0 || px >= width) continue;
        const src = srcRow + column;
        if (eye.data[src * 4 + 3]) wholePixels[destRow + px] = ink[src];
      }
    }
  }
  const whole = {x, y, width, height, data: wholeData};
  const firstSplit = picture.over ?? null;
  if (!firstSplit) {
    return {whole, eyes: eyes.map(eye => ({...eye, x: eye.x + dx, y: eye.y + dy})), parts: {base: whole, over: []}};
  }
  const base = subsetSurface(wholePixels, width, height, x, y, pixel => !firstSplit.pixels[pixel]);
  const over = [];
  for (let split = firstSplit; split; split = split.next) {
    const id = typeof overId === "string" ? overId : overId?.[split.ball] ?? null;
    const cumulative = subsetSurface(wholePixels, width, height, x, y, pixel => Boolean(split.pixels[pixel]));
    const slice = split.next
      ? subsetSurface(wholePixels, width, height, x, y, pixel => Boolean(split.pixels[pixel] && !split.next.pixels[pixel]))
      : cumulative;
    over.push({ball: split.ball, id, x, y, width, height, data: cumulative.data, slice: slice.data});
  }
  return {whole, eyes: eyes.map(eye => ({...eye, x: eye.x + dx, y: eye.y + dy})), parts: {base, over}};
}

export function drawModelSurfaces(model, {depthOrder = null, overBall = null, inPlace = false, ...options} = {}) {
  const projected = projectBallModel(model);
  const picture = drawBallModel(model, depthOrder, overBall, inPlace, projected);
  const basis = options.basis !== undefined ? options.basis :
    (model.eyes?.length === 2 ? eyeBasis(model, projected.actor) : null);
  const turn = options.turn !== undefined ? options.turn : (model.yaw ?? 0) + (model.headTurn?.[0] ?? 0);
  const lids = options.lids !== undefined ? options.lids : model.lids ?? null;
  const lidColors = options.lidColors !== undefined ? options.lidColors : model.lidColors ?? null;
  return {picture, ...drawPictureSurfaces(picture, {...options, basis, turn, lids, lidColors})};
}
