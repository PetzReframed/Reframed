// The converted ball models a prepared Babyz page draws live (babyz/live-drawing.md#on-the-pages): the Nursery's
// resting dolls once, and the baby's frames, each time the page shows one. A drawing has the form of the prepared
// shapes: a path of one-pixel runs for each color, then each iris as a circle in a group clipped to the pixels of its
// eye it shows on. So the camera, the gaze control and the frames' hit data work with it as they do with the prepared
// shapes of a baby that the page cannot draw live. A frame of the high chair's ends with what it draws after the ball
// the chair's tray follows, in a group of its own, as a prepared chair frame does
// (babyz/kitchen.md#the-prepared-kitchen). The pose view prepares the first entry frame's group for the page's first
// paint. The page makes the other frames' groups itself and works the data of their balls out as it shows them. A frame
// is drawn with the layers its place names: the frames that a layered action, the mouth and the brows add to it
// (babyz/live-drawing.md#the-layers), and the tears. The module also steps the baby's eyelids and draws the irises
// and the lids of every frame it shows, live or prepared, as pixels in the eyes' groups
// (babyz/live-drawing.md#the-eyelids).
import {createNativeDepthOrder, createNativeDepthOrderState, stepNativeDepthOrder, updateNativeDepthOrderGroups}
  from "../shared/renderer.js";
import {rotateNativeAddedOffsetInPlace, rotateRawOffset} from "../shared/texture-orientation.js";
import {afterTilt, alignToyDepth, drawBallModel, drawEye, drawPictureSurfaces, eyeBasis, keptIris, projectBallModel,
        savedAttachmentTurns} from "./ball-model-drawing.mjs";
import {createWardrobe, dressedForm, garmentModel} from "./clothing.mjs";
import {createEyes, drawnEyes} from "./eyes.mjs";
import {gamePalette, writeGameDib} from "./game-dib.mjs";
import {createLook} from "./look.mjs";
import {RAW_POSE_SOURCE, createLazyFrameLookup, createLazyLayersProxy, modifyRawPosePositions, preconvertBabyzTexture}
  from "./raw-poses.mjs";

const SVG = "http://www.w3.org/2000/svg", XHTML = "http://www.w3.org/1999/xhtml";
const LAZY_FRAMES = Symbol.for("babyz.lazyFrames"), LAZY_LAYERS = Symbol.for("babyz.lazyLayers");
// The name among a place's layers that shows the baby's tears with its frame (web/babyz/entry-playback.mjs showLayers).
const TEARS = "tears";
const short = value => (value << 16) >> 16;

// The SVG path data of runs, each [x, y, width] one pixel high, in the order of their rows and columns, as
// tools/babyz/ball_raster.py run_path writes it. Runs on consecutive rows that overlap join one outline: down along
// their right ends, back along the last run and up along their left ends, so that a fill paints exactly their pixels.
export function runPath(runs) {
  if (!runs.length) return "";
  const outlines = [];
  let above = [], aboveStart = 0, current = [], row = null;
  for (let r = 0; r < runs.length; r++) {
    const run = runs[r], x = run[0], y = run[1], width = run[2];
    if (y !== row) {
      above = row === y - 1 ? current : [];
      aboveStart = 0;
      current = [];
      row = y;
    }
    let outline = null;
    for (let i = aboveStart; i < above.length; i++) {
      const candidate = above[i];
      if (candidate === null) continue;
      const last = candidate[candidate.length - 1], left = last[0], length = last[2];
      if (left < x + width && x < left + length) {
        outline = candidate;
        above[i] = null;
        if (i === aboveStart) while (aboveStart < above.length && above[aboveStart] === null) aboveStart++;
        break;
      }
    }
    if (outline === null) {
      outline = [];
      outlines.push(outline);
    }
    outline.push(run);
    current.push(outline);
  }
  const pair = (x, y) => `${x}${y < 0 ? "" : " "}${y}`;
  let path = "", hasPrevious = false, prevX = 0, prevY = 0;
  for (let o = 0; o < outlines.length; o++) {
    const outline = outlines[o], count = outline.length;
    const first = outline[0], x = first[0], y = first[1], width = first[2];
    const last = outline[count - 1];
    let cmd = "", pendingV = 0;
    const emitH = dh => {
      if (dh === 0) return;
      if (pendingV !== 0) {
        cmd += "v" + pendingV;
        pendingV = 0;
      }
      cmd += "h" + dh;
    };
    const emitV = dv => {
      if (pendingV === 0) pendingV = dv;
      else if ((dv > 0) === (pendingV > 0)) pendingV += dv;
      else {
        cmd += "v" + pendingV;
        pendingV = dv;
      }
    };
    emitH(width);
    let right = x + width;
    for (let i = 1; i < count; i++) {
      const run = outline[i], nextRight = run[0] + run[2];
      emitV(1);
      emitH(nextRight - right);
      right = nextRight;
    }
    emitV(1);
    emitH(last[0] - right);
    let left = last[0];
    for (let i = count - 2; i >= 0; i--) {
      const nextLeft = outline[i][0];
      emitV(-1);
      emitH(nextLeft - left);
      left = nextLeft;
    }
    if (pendingV !== 0) cmd += "v" + pendingV;
    // Each closed outline leaves the current point at its start, so a later one moves relative to it.
    path += (hasPrevious ? `m${pair(x - prevX, y - prevY)}` : `M${pair(x, y)}`) + cmd + "z";
    hasPrevious = true;
    prevX = x;
    prevY = y;
  }
  return path;
}

// Whether a path of runPath paints the pixel at (x, y): its outlines share no pixel, so it does where an odd number of
// their vertical edges lie on the pixel's row and not right of it.
export function pathCovers(path) {
  const edges = new Map();
  let x = 0, y = 0, startX = 0, startY = 0;
  const edgeTo = end => {
    const low = y < end ? y : end, high = y < end ? end : y;
    for (let row = low; row < high; row++) {
      let rowEdges = edges.get(row);
      if (rowEdges === undefined) edges.set(row, rowEdges = []);
      rowEdges.push(x);
    }
    y = end;
  };
  for (const [, move, dx, dy, axis, length] of path.matchAll(/([Mm])(-?\d+) ?(-?\d+)|([hv])(-?\d+)|z/g)) {
    if (move) {
      if (move === "M") {
        x = Number(dx);
        y = Number(dy);
      } else {
        x += Number(dx);
        y += Number(dy);
      }
      startX = x;
      startY = y;
    } else if (axis === "h") x += Number(length);
    else if (axis === "v") edgeTo(y + Number(length));
    else {
      edgeTo(startY);
      x = startX;
    }
  }
  return (column, row) => {
    const rowEdges = edges.get(row);
    if (rowEdges === undefined) return false;
    let count = 0;
    for (let i = 0; i < rowEdges.length; i++) if (rowEdges[i] <= column) count++;
    return (count & 1) === 1;
  };
}

// The runs of a 0/1 mask's non-zero pixels, each [x, y, width] at (left, top), row by row.
function maskRuns(mask, width, height, left, top) {
  const runs = [];
  for (let row = 0; row < height; row++) {
    const rowOffset = row * width;
    let column = 0;
    while (column < width) {
      if (!mask[rowOffset + column]) {
        column++;
        continue;
      }
      let end = column + 1;
      while (end < width && mask[rowOffset + end]) end++;
      runs.push([left + column, top + row, end - column]);
      column = end;
    }
  }
  return runs;
}

// Runs at (left, top) grouped by 24-bit RGB color for RGBA pixels, of those alone that the optional masks or `shown` take.
function collectColorRuns({width, height, data}, left, top, after = null, before = null, shown = null) {
  const colors = new Map();
  const afterPixels = after?.pixels ?? null, beforePixels = before?.pixels ?? null;
  for (let row = 0; row < height; row++) {
    const rowOffset = row * width;
    let column = 0;
    while (column < width) {
      const pixel = rowOffset + column, offset = pixel << 2;
      if (!data[offset + 3] || (afterPixels !== null && !afterPixels[pixel]) ||
          (beforePixels !== null && beforePixels[pixel]) || (shown !== null && !shown(pixel))) {
        column++;
        continue;
      }
      const color = (data[offset] << 16) | (data[offset + 1] << 8) | data[offset + 2];
      let end = column + 1;
      while (end < width) {
        const nextPixel = rowOffset + end, nextOffset = nextPixel << 2;
        if (!data[nextOffset + 3] ||
            ((data[nextOffset] << 16) | (data[nextOffset + 1] << 8) | data[nextOffset + 2]) !== color ||
            (afterPixels !== null && !afterPixels[nextPixel]) ||
            (beforePixels !== null && beforePixels[nextPixel]) ||
            (shown !== null && !shown(nextPixel))) break;
        end++;
      }
      let runs = colors.get(color);
      if (runs === undefined) colors.set(color, runs = []);
      runs.push([left + column, top + row, end - column]);
      column = end;
    }
  }
  return colors;
}

// A path of runs at (left, top) for each color of RGBA pixels, of those alone that the optional masks or `shown` take.
function colorPaths(picture, left, top, after = null, before = null, shown = null) {
  let markup = "";
  for (const [color, runs] of collectColorRuns(picture, left, top, after, before, shown)) {
    markup += `<path fill="#${color.toString(16).padStart(6, "0")}" d="${runPath(runs)}"/>`;
  }
  return markup;
}

function makeCanvas(doc) {
  const host = doc?.mainDocument ?? doc;
  if (host?.createElement) return host.createElement("canvas");
  return doc?.createElementNS?.(XHTML, "canvas") ?? null;
}

function canBlitCanvases(doc, places, data) {
  if (data?.dataset?.render === "svg" || !doc?.createElementNS || !places?.length) return false;
  for (const place of places) if (!place?.ownerSVGElement || !place.parentNode) return false;
  const probe = makeCanvas(doc);
  const context = probe?.getContext?.("2d");
  return Boolean(context?.createImageData && context?.putImageData);
}

// Blits a direct RGBA surface `{width, height, data}` onto a 2D `<canvas>`, reusing `state.imageData` when the
// frame dimensions match.
export function blitSurfaceToCanvas(canvas, surface, state = null) {
  const {width, height, data} = surface;
  if (canvas.width !== width) canvas.width = width;
  if (canvas.height !== height) canvas.height = height;
  if (width <= 0 || height <= 0) return state;
  const context = state?.context ?? canvas.getContext("2d");
  let imageData = state?.imageData ?? null;
  if (!imageData || imageData.width !== width || imageData.height !== height) {
    imageData = context.createImageData(width, height);
  }
  imageData.data.set(data);
  context.putImageData(imageData, 0, 0);
  if (state) state.imageData = imageData;
  return state ?? {context, imageData};
}

// A picture of drawBallModel as SVG, moved by (dx, dy): a path of runs for each color, then each iris as a circle in a
// group clipped to the pixels of its eye it shows on, its clip named `${clipId}-${eye}`. The group names the eye's ball
// and its half-width, and takes the eyelids (bindLiveModels), and the circle where the frame puts the iris from the
// eye's center, which the gaze moves on. With lookAtUser each iris lies on its eye's center, where
// the prepared pictures' gaze control puts it. With overId, a picture that carries `over` ends with a group of that id:
// the colors and irises of what the picture draws after its ball, which follow those of the rest. Drawn whole, the
// markup gives the same picture, and a page draws the group again over what the original draws after that ball, the
// high chair's tray (web/babyz/entry-playback.mjs drawParts). A baby holding a toy in the chair supplies an id by
// ball. The first group includes the second, so drawing it again also draws everything in front of the second ball.
export function pictureMarkup(picture, {dx = 0, dy = 0, clipId = "live-eye", lookAtUser = false, overId = null} = {}) {
  const {bounds, width, height} = picture, left = bounds[0] + dx, top = bounds[1] + dy;
  const over = overId === null ? null : picture.over ?? null;
  const part = (after, before) => {
    let markup = colorPaths(picture, left, top, after, before);
    for (const iris of picture.irises) {
      if ((after && !after.eyes.includes(iris.eye)) || before?.eyes.includes(iris.eye)) continue;
      const id = `${clipId}-${iris.eye}`, [x, y] = lookAtUser ? [iris.eyeX, iris.eyeY] : [iris.x, iris.y];
      const clip = maskRuns(iris.clip, width, height, left, top);
      // An iris with a ring carries its width: the circle's stroke, which lies inside the iris's half-width
      // (tools/babyz/pose_lines.py room_primitives).
      const ring = iris.ring ? ` stroke="${iris.ringColor}" stroke-width="${iris.ring}"` : "";
      markup += `<clipPath id="${id}"><path d="${runPath(clip)}"/></clipPath><g data-eye="${iris.eye} ${iris.half}" ` +
        `clip-path="url(#${id})"><circle data-iris="${iris.iris}" ` +
        `data-eye-center="${iris.eyeX + dx},${iris.eyeY + dy}" data-iris-from="${iris.from}" ` +
        `cx="${x + dx}" cy="${y + dy}" ` +
        `r="${iris.radius - (iris.ring ?? 0) / 2}" fill="${iris.color}"${ring}/></g>`;
    }
    return markup;
  };
  let markup = part(null, over), groups = 0;
  for (let split = over; split; split = split.next) {
    const id = typeof overId === "string" ? overId : overId[split.ball];
    markup += `<g id="${id}">${part(split, split.next)}`;
    groups++;
  }
  return markup + "</g>".repeat(groups);
}

// The depth-order state of a fresh baby: InitAddedBallz gives group 0 the level 100, every other group an added ball
// names 0 and the rest -1, and the sort takes the base balls and the added balls up to the last one of group 0 or of
// the head (VA 0x4840b9, MorphAddedBallz VA 0x48488c). The tears lie on the head, so it takes them shown or not, and
// the levels their groups get while they are up change nothing here: every sort of the baby is exact (drawBallModel).
export function babyDepthOrder(form) {
  const groups = form.addedGroups;
  const maxBalls = Math.max(645, form.balls.length);
  const groupActivity = Array.from({length: 16}, (_, group) => group === 0 ? 100 : groups.includes(group) ? 0 : -1);
  return updateNativeDepthOrderGroups(createNativeDepthOrderState(form.baseBallCount, form.balls.length, maxBalls),
                                      {groupActivity, addedGroups: groups, headBalls: form.tears}, maxBalls);
}

// The records of a frame's `count` base balls from the packed form the pages carry (tools/babyz/baby_model.py
// pack_frame): for each ball, in order, three signed 16-bit little-endian words of position and three signed bytes of
// frame angles, in base64.
export function unpackFrame(text, count) {
  const bytes = Uint8Array.from(atob(text), character => character.charCodeAt(0));
  if (bytes.length !== 9 * count) throw new Error("A packed live frame does not hold its balls' records.");
  const view = new DataView(bytes.buffer);
  return Array.from({length: count}, (_, ball) => {
    const at = 9 * ball;
    return [view.getInt16(at, true), view.getInt16(at + 2, true), view.getInt16(at + 4, true),
            view.getInt8(at + 6), view.getInt8(at + 7), view.getInt8(at + 8)];
  });
}

// A layer frame's moves from the packed form the pages carry (tools/babyz/baby_model.py pack_layer): for each ball it
// moves, the ball's index as a byte and its move along X, Y and Z as three signed bytes, in base64.
export function unpackLayer(text) {
  const bytes = Uint8Array.from(atob(text), character => character.charCodeAt(0));
  if (bytes.length % 4) throw new Error("A packed layer frame does not hold whole moves.");
  const view = new DataView(bytes.buffer);
  return Array.from({length: bytes.length / 4}, (_, place) =>
    [bytes[4 * place], view.getInt8(4 * place + 1), view.getInt8(4 * place + 2), view.getInt8(4 * place + 3)]);
}

// The base balls' records of a frame with the baby's layers added (babyz/live-drawing.md#the-layers). `layers` names
// them as the place that shows the frame does: pairs "<reference>:<frame>" separated by spaces, in the order of their
// slots. XBallz::GetCartesianCoordinates adds each slot's frame to the frame below it through GenerateDiffFrame: a ball
// that the frame has elsewhere than the slot's reference frame goes that far, the move turned by the ball's own frame
// angles, which no layer changes, and its place kept in 16-bit words (VA 0x4876f4-0x4877ff, 0x4864e5-0x48669e).
// `form.layers` holds each pair's moves, unpacked the first time they are asked for and kept, and a pair it does not
// hold adds nothing. The frame's own records are left as they are.
const offsetScratch = new Int32Array(3);
const isOffsetWord = value => typeof value === "number" && Number.isInteger(value) && value >= -65535 && value <= 65535;
const isAngleByte = value => typeof value === "number" && (value << 24 >> 24) === value;

function addRotatedRecord(record, dx, dy, dz) {
  if (Array.isArray(record) && record.length === 6 && isOffsetWord(dx) && isOffsetWord(dy) && isOffsetWord(dz) &&
      isAngleByte(record[3]) && isAngleByte(record[4]) && isAngleByte(record[5])) {
    offsetScratch[0] = dx;
    offsetScratch[1] = dy;
    offsetScratch[2] = dz;
    rotateNativeAddedOffsetInPlace(offsetScratch, record[3], record[4], record[5]);
    return [short(record[0] + offsetScratch[0]), short(record[1] + offsetScratch[1]), short(record[2] + offsetScratch[2]),
            record[3], record[4], record[5]];
  }
  const turned = rotateRawOffset([dx, dy, dz], record.slice(3));
  return record.map((value, axis) => axis < 3 ? short(value + turned[axis]) : value);
}

function layeredRecords(form, records, layers) {
  let layered = records;
  const formLayers = form.layers;
  if (!formLayers) return layered;
  for (let i = 0; i < layers.length; i++) {
    const pair = layers[i];
    if (!pair) continue;
    let entry = formLayers[pair];
    if (entry == null) continue;
    if (typeof entry === "string") entry = formLayers[pair] = unpackLayer(entry);
    if (!entry.length) continue;
    if (layered === records) layered = records.slice();
    for (let m = 0; m < entry.length; m++) {
      const move = entry[m], ball = move[0];
      layered[ball] = addRotatedRecord(layered[ball], move[1], move[2], move[3]);
    }
  }
  return layered;
}

function attachedRecord(records, place) {
  if (place.length === 4) return addRotatedRecord(records[place[0]], place[1], place[2], place[3]);
  const [parent, ...offset] = place;
  const record = records[parent], turned = rotateRawOffset(offset, record.slice(3));
  return record.map((value, axis) => axis < 3 ? short(value + turned[axis]) : value);
}

// The prepared frames already include the seeded Move and Project Ball rows.
// A saved face that differs must start from the unmodified points, including
// the two ends of every expression layer. Keep the common stock path intact.
function savedFace(projection, branch, saved, form) {
  const geometry = projection?.geometry;
  if (!geometry || (!saved.moves && !saved.project)) return;
  const {indices, percentages} = geometry;
  const initial = percentages[branch];
  // The fixed projection anchor supplies angles but cannot itself move.
  const moves = saved.moves?.length <= 5 && saved.moves.every(row => indices.indexOf(row[0]) > 0 &&
    row.slice(1, 4).every(value => Math.abs(value) <= 96) &&
    (row.length === 4 || indices.includes(row[4]))) ? saved.moves : geometry.moves;
  // A projection onto an added ball has no effect on the base skeleton.
  const valid = saved.project?.length <= 2 &&
    saved.project.every(([a, b]) => a >= 0 && a < form.balls.length && b >= 0 && b < form.balls.length);
  const rows = valid && saved.project.filter(([, ball]) => ball < form.baseBallCount);
  const [anchor, target, percent] = rows?.length === 1 ? rows[0] : [];
  const scale = anchor === indices[0] && target === projection.ball && percent >= 50 && percent <= 150 ?
    percent : initial;
  if (scale === initial && moves.length === geometry.moves.length &&
      moves.every((row, i) => row.length === geometry.moves[i].length &&
        row.every((v, j) => v === geometry.moves[i][j]))) return;
  return {geometry, moves, target: projection.ball, scale};
}

function facePoints({geometry, moves, target, scale}, number) {
  const {indices, frames} = geometry, rawRecords = frames[number];
  const records = Array.isArray(rawRecords) ? rawRecords : unpackFrame(rawRecords, indices.length);
  const points = {};
  for (let i = 1; i < indices.length; i++) points[indices[i]] = records[i].slice(0, 3);
  // MoveBallz (0x4803ec) turns each offset by its reference and accumulates
  // signed-short changes to the target before any projection.
  for (const [ball, x, y, z, reference = ball] of moves) {
    const record = records[indices.indexOf(reference)];
    const delta = rotateRawOffset([x, y, z], record.slice(3));
    points[ball] = delta.map((v, i) => short(points[ball][i] + v));
  }
  // MoveBallz then ProjectBallz. Division truncates toward zero on each axis.
  points[target] = points[target].map((v, i) => {
    const origin = records[0][i];
    return short(origin + Math.trunc((v - origin) * scale / 100));
  });
  return points;
}

function adjustFaceLayers(layers, face) {
  const frames = new Map();
  function points(number) {
    if (!frames.has(number)) frames.set(number, facePoints(face, number));
    return frames.get(number);
  }
  for (const [first, last] of face.geometry.pairs) {
    const before = points(first), after = points(last), key = first + ":" + last;
    const moves = typeof layers[key] === "string" ? unpackLayer(layers[key]) : layers[key] ?? [];
    const adjusted = moves.filter(([ball]) => !Object.hasOwn(before, ball));
    for (const index of Object.keys(before)) {
      const offset = after[index].map((v, i) => v - before[index][i]);
      if (offset.some(Boolean)) adjusted.push([Number(index), ...offset]);
    }
    layers[key] = adjusted;
  }
}

// _parseFile restarts the same sequence for every LNZ. Letter choices share a
// separate table filled from Z to A (0x46036c). Neither consumes gameplay draws.
export function variationDraw(seed) {
  function sequence(state) {
    const values = [];
    return index => {
      while (index >= values.length) {
        state = (Math.imul(state, 214013) + 2531011) >>> 0;
        values.push((state >>> 18) & 8191);
      }
      return values[index];
    };
  }
  const numbered = sequence(seed), letters = sequence(seed + 1);
  return index => typeof index === "string" ? letters(90 - index.charCodeAt(0)) : numbered(index);
}

// The hairstyle replaces only the suffix after the fixed attachments. Its paint and
// texture choices share the same draws as the face, even when a branch is empty.
function adoptionDetails(form, details, textures, draw) {
  const choose = ([index, options]) => options[draw(index) % options.length];
  const {start, lineAt, lineCount} = details, hair = choose(details.hair);
  const material = item => item.texture == null ? item : {...item, texture: form.textures.length + item.texture};
  const balls = form.balls.slice(0, start);
  for (const [index, texture] of details.baseTextures ?? []) {
    balls[index] = material({...balls[index], texture});
  }
  for (const [index, targets, colors] of details.fills) {
    const fill = choose([index, colors]);
    for (const ball of targets) balls[ball] = {...balls[ball], fill};
  }
  const attached = Object.fromEntries(Object.entries(form.attached).filter(([ball]) => Number(ball) < start));
  const lines = form.lines.slice();
  lines.splice(lineAt, lineCount, ...hair.lines);
  return {...form, lines, balls: balls.concat(hair.balls.map(material)), attached: {...attached, ...hair.attached},
    addedGroups: form.addedGroups.slice(0, start - form.baseBallCount).concat(hair.groups),
    head: form.head && {...form.head, balls: form.head.balls.filter(ball => ball < start).concat(hair.head)},
    paintBalls: details.paints.flatMap(choose).map(material),
    textures: form.textures.concat(details.textures.map(slot => textures[choose(slot)]))};
}

// XTexture::CreateRemap (0x4fc0d7) uses the fill's shade to select a row at 0x789364.
const TEXTURE_SHADES = [
  [0, 1, 1, 2, 2, 3, 3, 4, 4, 5], [0, 1, 1, 2, 3, 3, 4, 5, 5, 6],
  [0, 1, 2, 2, 3, 4, 5, 6, 6, 7], [0, 1, 2, 3, 4, 5, 5, 6, 7, 8],
  [0, 1, 2, 3, 4, 5, 6, 7, 8, 9], [1, 2, 3, 4, 5, 5, 6, 7, 8, 9],
  [2, 3, 4, 4, 5, 6, 7, 7, 8, 9], [3, 4, 4, 5, 6, 6, 7, 8, 8, 9],
  [4, 5, 5, 6, 6, 7, 7, 8, 8, 9], [5, 5, 6, 6, 7, 7, 8, 8, 9, 9],
];

function remappedTexture(texture, mode, fill) {
  const base = fill - fill % 10;
  // GetTextureOffset (0x418930) shifts only the first ten indices for a partial remap.
  const colors = texture.colors.map(value => {
    if (value < 0) return value;
    if (mode >= 2) return value < 10 ? base + value : value;
    if (value >= 10 && value <= 229) return base + TEXTURE_SHADES[fill % 10][value % 10];
    return (value + base - 10) & 255;
  });
  return {...texture, colors};
}

// The house carries a single animation. The adoption forms share its frame angles and size changes,
// with their own materials, attached balls and projected positions (tools/babyz/baby_model.py).
export function houseAppearance(source, name, saved, seed) {
  if (!source?.frames) return null;
  if (!source.appearances) return source;
  const {appearances, ...stock} = source;
  if (!Object.hasOwn(appearances.forms, name)) return stock;
  const choice = appearances.forms[name];
  const {headBall, sizeDifferences} = choice;
  const draw = seed ? variationDraw(seed) : null;
  // The master and the selected style both start from draw zero.
  const projection = appearances.projection;
  const branch = draw && projection ? draw(0) % projection.choices.length : projection?.choices.indexOf(null);
  const patch = draw && projection && projection.choices[branch];
  let placement;
  let {form, lids, garmentSizes} = choice;
  if (choice.details && draw) form = adoptionDetails(form, choice.details, appearances.textures, draw);
  // Match custom player textures first, then converted stock tiles. CleanupTextureInfo (0x4b879e)
  // clears a missing bitmap on balls, polygons and paint alike. Keep unsupported rows separate.
  const remapped = new Map();
  function savedTexture(textures, slot, fill) {
    if (slot < 0 || fill < 10 || fill > 229) return null;
    const name = saved.textureNames?.[slot];
    if (!name) return -1;
    const mode = saved.textureModes?.[slot] ?? 0;
    const tileSize = saved.textureTiles?.[slot] ?? [256, 256];
    const customRaw = stock.customTextures instanceof Map ? (stock.customTextures.get(name) ?? null) : null;
    if (customRaw) {
      const customKey = `custom:${name}:${mode}:${tileSize[0]}x${tileSize[1]}:${fill}`;
      if (!remapped.has(customKey)) {
        let converted = null;
        try {
          converted = preconvertBabyzTexture(customRaw, mode, tileSize, fill, stock.palette);
        } catch {
          converted = null;
        }
        remapped.set(customKey, converted);
      }
      const customEntry = remapped.get(customKey);
      if (customEntry) {
        const index = textures.indexOf(customEntry);
        return index < 0 ? textures.push(customEntry) - 1 : index;
      }
    }
    const tile = appearances.textureNames?.indexOf(name) ?? -1;
    if (tile < 0) return null;
    let entry = appearances.textures[tile];
    const customTile = tileSize[0] !== 256 || tileSize[1] !== 256;
    if (customTile) {
      if (!entry || typeof entry !== "object" || entry.width > tileSize[0] || entry.height > tileSize[1]) {
        return -1;
      }
    }
    if (mode || customTile) {
      const key = `${tile}:${mode}:${tileSize[0]}x${tileSize[1]}:${fill}`;
      if (!remapped.has(key)) {
        let next = mode ? remappedTexture(entry, mode, fill) : {...entry};
        if (customTile) {
          next = {...next};
          if (tileSize[0] !== 256) next.surfaceWidth = tileSize[0];
          else delete next.surfaceWidth;
          if (tileSize[1] !== 256) next.surfaceHeight = tileSize[1];
          else delete next.surfaceHeight;
        }
        remapped.set(key, next);
      }
      entry = remapped.get(key);
    }
    const index = textures.indexOf(entry);
    return index < 0 ? textures.push(entry) - 1 : index;
  }
  const materials = saved?.balls?.length === form.baseBallCount && saved.balls;
  if (sizeDifferences && (materials || (seed && choice.variants?.length))) {
    garmentSizes = {...garmentSizes};
    const balls = form.balls.map(ball => ({...ball}));
    function resize(index, difference) {
      const change = difference - sizeDifferences[index];
      if (Object.hasOwn(garmentSizes, index)) garmentSizes[index] += change;
      balls[index].diameter += change;
    }
    if (materials) {
      const textures = [...(form.textures ?? [])];
      for (const [index, row] of materials.entries()) {
        if (!row) continue;
        const [fill, outlineColor, , fuzz, outline, difference, , slot] = row;
        const texture = savedTexture(textures, slot, fill);
        if (texture === -1) continue;
        Object.assign(balls[index], {fill, outlineColor, fuzz, outline, texture});
        resize(index, difference);
      }
      if (textures.length) form = {...form, textures};
    } else {
      for (const [index, field, targets, values] of choice.variants) {
        const value = values[draw(index) % values.length];
        if (field === "upper") lids = {...lids, upper: stock.palette[value]};
        for (const target of targets) {
          if (field === "size") resize(target, value);
          else balls[target][field] = value;
        }
      }
    }
    form = {...form, balls};
    if (headBall >= 0) lids = {...lids, skin: stock.palette[balls[headBall].fill]};
  }
  // Use the seeded form's attachment order. Its hidden landing, mouth and
  // tear anchors control play and must never move with a cosmetic edit.
  const sameForm = saved && (!saved.form || saved.form === name) && (!saved.balls || materials);
  let fixed = form.balls.length - form.baseBallCount;
  // The same number can name a different attachment on another hairstyle.
  function sameBall(index, count = form.balls.length) {
    if (index < form.baseBallCount) return true;
    const offset = index - form.baseBallCount;
    return index < count && saved.added?.length === count - form.baseBallCount &&
      form.attached[index]?.[0] === saved.added[offset][0];
  }
  function validOmissions(count) {
    return saved.omissions?.every(index => index !== headBall && index < count &&
      (!form.balls[index]?.shown || sameBall(index, count)));
  }
  function extendsStyle(rows) {
    return sameForm && rows.length > fixed && form.addedGroups.every((group, i) => {
      const attachment = form.attached[form.baseBallCount + i];
      return group === rows[i][12] && (!attachment || rows[i][0] === attachment[0]);
    });
  }
  function extendsMaster(rows) {
    if (!sameForm || !choice.details) return false;
    const masterFixed = choice.details.start - choice.form.baseBallCount;
    if (rows.length < masterFixed) return false;
    for (let i = 0; i < masterFixed; i++) {
      const attachment = choice.form.attached[choice.form.baseBallCount + i];
      if (attachment && rows[i][0] !== attachment[0]) return false;
    }
    return true;
  }
  const useMasterAttachments = Boolean(
    saved?.added && !(saved.added.length === fixed || extendsStyle(saved.added)) && extendsMaster(saved.added),
  );
  if (useMasterAttachments) {
    const {start, lineAt, lineCount} = choice.details;
    const masterFixed = start - choice.form.baseBallCount;
    const seededHairLines = form.lines.length - choice.form.lines.length + lineCount;
    const lines = form.lines.slice();
    lines.splice(lineAt, Math.max(0, seededHairLines));
    form = {
      ...form,
      lines,
      balls: form.balls.slice(0, start),
      attached: Object.fromEntries(Object.entries(form.attached).filter(([ball]) => Number(ball) < start)),
      addedGroups: form.addedGroups.slice(0, masterFixed),
      head: form.head && {...form.head, balls: form.head.balls.filter(ball => ball < start)},
    };
    fixed = masterFixed;
  }
  let attachmentAreas;
  if (saved?.added && (useMasterAttachments || saved.added.length === fixed || extendsStyle(saved.added))) {
    // InitBabySprite sets group 1 to 100 (0x5837d0). It includes the hidden landing
    // point and the first tooth. All stock forms omit both ends of that line.
    const omissions = sameForm && validOmissions(form.baseBallCount + saved.added.length);
    const attached = {...form.attached}, balls = form.balls.slice(), textures = [...(form.textures ?? [])];
    const addedGroups = form.addedGroups.slice(), areas = new Map();
    for (const [offset, row] of saved.added.entries()) {
      const index = form.baseBallCount + offset;
      // ReallyLoadLinezFile initializes an omitted texture to -1 (0x4bca6e).
      const [parent, x, y, z, fill, outlineColor, , fuzz, , outline, diameter, area, group, slot = -1, reference = -1] = row;
      const tooth = group === 1 && addedGroups[offset] === 1 && (index === 124 || index === 125) &&
        parent === 112 && form.baseBallCount === 120 && omissions && !saved.omissions.includes(index);
      if (group !== 0 && !tooth) continue;
      if (offset < fixed && !tooth) {
        if (!balls[index].shown || addedGroups[offset] !== 0 || attached[index]?.[0] !== parent) continue;
      } else if (parent < 0 || parent >= form.baseBallCount) break;
      const relative = reference >= 0 && reference < form.baseBallCount && group === 0 && !saved.fixedAttachmentSizes;
      if ((!relative && reference !== -1) || diameter < (relative ? -100 : 1) || diameter > 100 || area < 0 || area > 20 ||
          Math.max(Math.abs(x), Math.abs(y), Math.abs(z)) > 2048 || fill < 0 || fill > 255 ||
          outlineColor < -1 || outlineColor > 255 || fuzz < -1 || fuzz > 8 || outline < -2 || outline > 3 ||
          slot < -1 || slot >= 256) continue;
      const texture = savedTexture(textures, slot, fill);
      if (texture === -1) continue;
      if (offset >= fixed) {
        if (offset !== addedGroups.length) break;
        addedGroups.push(0);
      }
      areas.set(index, area);
      attached[index] = [parent, x, y, z];
      balls[index] = {...balls[index], shown: true, diameter, fill, outlineColor, fuzz, outline, texture};
      if (relative) balls[index].sizeReference = reference;
      else delete balls[index].sizeReference;
    }
    // Lines and omissions address absolute indices. Never compact a partial extension.
    if (addedGroups.length === saved.added.length) {
      form = {...form, balls, attached, textures, addedGroups};
      if (form.head && areas.size) attachmentAreas = areas;
    }
  }
  let customPositions = null, customLayers = null;
  const originalScales = form.scales ?? stock.scales;
  // Resolve endpoints on this hairstyle before clothing adds any new balls.
  if (sameForm) {
    // FirstTimeBallMods (0x47ff3c) scales the BHD diameters alone. Apply the
    // difference to the form and garment anchors before frame and weight changes.
    if (saved.enlargement && appearances.baseSizes) {
      const balls = form.balls.slice();
      garmentSizes = {...garmentSizes};
      for (const [area, percent] of Object.entries(saved.enlargement)) {
        for (const i of (area === "head" ? form.head?.balls : appearances.feet) ?? []) {
          if (i >= form.baseBallCount) continue;
          const size = appearances.baseSizes[i];
          const delta = Math.trunc(size * percent / 100) - size;
          balls[i] = {...balls[i], diameter: balls[i].diameter + delta};
          if (Object.hasOwn(garmentSizes, i)) garmentSizes[i] += delta;
        }
      }
      form = {...form, balls};
    }
    const rawSource = appearances[RAW_POSE_SOURCE];
    const geometry = projection?.geometry;
    const fitsSavedFace = Boolean(
      geometry &&
      (!saved.moves || (
        saved.moves.length <= 5 &&
        saved.moves.every(row => geometry.indices.indexOf(row[0]) > 0 &&
          row.slice(1, 4).every(value => Math.abs(value) <= 96) &&
          (row.length === 4 || geometry.indices.includes(row[4])))
      )) &&
      (!saved.project || (
        saved.project.length <= 2 &&
        saved.project.every(([a, b]) => a >= 0 && a < form.balls.length && b >= 0 && b < form.balls.length) &&
        (() => {
          const baseRows = saved.project.filter(([, ball]) => ball < form.baseBallCount);
          return baseRows.length === 1 &&
            baseRows[0][0] === geometry.indices[0] &&
            baseRows[0][1] === projection.ball &&
            baseRows[0][2] >= 50 && baseRows[0][2] <= 150;
        })()
      )),
    );
    if (rawSource && (saved.moves || saved.project) && !fitsSavedFace) {
      const baseCount = form.baseBallCount, totalCount = form.balls.length;
      const validMoves = saved.moves?.every(([target, x, y, z, ref = target]) =>
        target >= 0 && target < baseCount && ref >= 0 && ref < baseCount &&
        x >= -32768 && x <= 32767 && y >= -32768 && y <= 32767 && z >= -32768 && z <= 32767);
      const validProject = saved.project?.every(([anchor, target, percent]) =>
        anchor >= 0 && anchor < totalCount && target >= 0 && target < totalCount &&
        Math.abs(percent) <= 1000);
      const activeMoves = validMoves
        ? saved.moves.map(([target, x, y, z, reference = target]) => ({target, reference, offset: [x, y, z]}))
        : rawSource.defaultMoves;
      const activeProjections = validProject
        ? saved.project.map(([anchor, target, percent]) => ({anchor, target, percent}))
        : (branch >= 0 && rawSource.branchProjections?.[branch]) ?? rawSource.defaultProjections;
      if (validMoves || validProject) {
        const modCache = new Map();
        const getCustomPositions = frameNumber => {
          if (!modCache.has(frameNumber)) {
            const rawFrame = rawSource.readRawFrame(frameNumber);
            modCache.set(
              frameNumber,
              modifyRawPosePositions(rawFrame.positions, rawFrame.rotations, baseCount, activeMoves, activeProjections),
            );
          }
          return modCache.get(frameNumber);
        };
        customPositions = createLazyFrameLookup(rawSource.directory.frameCount, frameNumber => {
          const cuPos = rawSource.cuPositions(frameNumber);
          const pos = getCustomPositions(frameNumber);
          let changed;
          for (let ball = 0; ball < baseCount; ball++) {
            const base = 3 * ball;
            if (pos[base] !== cuPos[base] || pos[base + 1] !== cuPos[base + 1] || pos[base + 2] !== cuPos[base + 2]) {
              changed ??= {};
              changed[ball] = [pos[base], pos[base + 1], pos[base + 2]];
            }
          }
          return changed;
        });
        customLayers = createLazyLayersProxy(rawSource.directory.frameCount, getCustomPositions);
      }
    } else {
      placement = savedFace(projection, branch, saved, form);
    }
    if (saved.scales && (saved.scales.points !== originalScales.points || saved.scales.balls !== originalScales.balls)) {
      form = {...form, scales: saved.scales};
    }
    if (saved.headLimits && form.head) form = {...form, head: {...form.head, ...saved.headLimits}};
    if (saved.fixedTextures) form = {...form, fixedTextures: saved.fixedTextures};
    if (saved.drawSmallBalls !== undefined) form = {...form, drawSmallBalls: saved.drawSmallBalls};
    if (saved.drawLinesBeforeBalls !== undefined) form = {...form, drawLinesBeforeBalls: saved.drawLinesBeforeBalls};
    const count = form.balls.length;
    if (saved.thinFat?.every(([index]) => sameBall(index))) form = {...form, thinFat: saved.thinFat};
    // Omission leaves the attachment in the pose. Keep stock anchors hidden and
    // require a visible head so even a malformed list cannot erase the frame.
    if (validOmissions(count)) {
      const hidden = new Set(saved.omissions);
      const balls = form.balls.map((ball, i) => ball.shown && hidden.has(i) ? {...ball, shown: false} : ball);
      const tears = (form.tears ?? stock.tears).filter(i => !hidden.has(i));
      form = {...form, balls, tears};
      // Only added balls lose their body area on omission (baby_appearance.py baby_head).
      if (form.head) form.head = {...form.head,
        balls: form.head.balls.filter(i => i < form.baseBallCount || !hidden.has(i))};
    }
    if (saved.lines && (!saved.added || saved.added.length === count - form.baseBallCount) &&
        saved.lines.every(({start, end}) => start < count && end < count)) form = {...form, lines: saved.lines};
    if (saved.polygons && (!saved.added || saved.added.length === count - form.baseBallCount) &&
        saved.polygons.every(({vertices}) => vertices.every(i => i < count))) {
      const textures = [...(form.textures ?? [])], polygons = [];
      for (const poly of saved.polygons) {
        if (poly.texture !== undefined) {
          const resolved = savedTexture(textures, poly.texture, poly.fill);
          if (resolved === -1) break;
          const next = {...poly};
          if (resolved === null) delete next.texture;
          else next.texture = resolved;
          polygons.push(next);
        } else {
          polygons.push(poly);
        }
      }
      if (polygons.length === saved.polygons.length) {
        form = {...form, polygons, ...(textures.length ? {textures} : {})};
      }
    }
    if (saved.eyes?.every(({eye, iris}) => eye < form.baseBallCount && iris < form.baseBallCount)) {
      form = {...form, eyes: saved.eyes};
      lids = {...lids, left: saved.eyes[1].eye};
    }
    if (attachmentAreas) form = savedAttachmentTurns(form, attachmentAreas);
    if (saved.eyelashes === null || saved.eyelashes?.brows.every(side => side.every(ball => ball < count))) {
      form = {...form, eyelashes: saved.eyelashes};
    }
  }
  if (saved?.fills) {
    // LoadChangedColors drops a marked ball's ordinary texture. DoDrawLine
    // (0x4906fb) inherits a marked line's end color unless it uses the start.
    const fills = saved.fills;
    const balls = form.balls.map((ball, i) => fills[i] === undefined ? ball :
      {...ball, fill: fills[i], texture: null});
    const lines = (form.lines ?? stock.lines).map(line =>
      line.fill >= 0 && (fills[line.start] !== undefined || fills[line.end] !== undefined)
        ? {...line, fill: -2} : line);
    form = {...form, balls, lines};
    if (headBall >= 0) lids = {...lids, skin: stock.palette[balls[headBall].fill]};
  }
  if (saved?.paint) {
    const textures = [...(form.textures ?? [])], paintBalls = [], spots = [];
    for (const [ball, size, x, y, z, fill, , fuzz, , , slot, project = 1] of saved.paint) {
      const texture = savedTexture(textures, slot, fill);
      if (texture === -1 || ball >= form.balls.length) break;
      const length = Math.hypot(x, y, z);
      const paint = {ball, size: Math.abs(size), direction: length ? [x / length, y / length, z / length] : [0, 0, 0],
        fill, fuzz, texture, project: !!project};
      if (size < 0) spots.push({...paint, at: paintBalls.length});
      else paintBalls.push(paint);
    }
    if (spots.length + paintBalls.length === saved.paint.length) form = {...form, paintBalls, spots, textures};
  }
  // CalcAfterTilt reads key ball 12. A negative reference leaves only the actor's turn.
  const tilt = form.actorTilt ?? stock.actorTilt;
  if (sameForm && tilt && saved.tiltBall >= -1 && saved.tiltBall < form.baseBallCount) {
    form = {...form, actorTilt: {...tilt, referenceBall: saved.tiltBall}};
  }
  // Read the skin after changed colors, without redirecting the head's gameplay anchors.
  if (sameForm && saved.lidSkinBall >= 0 && saved.lidSkinBall < form.baseBallCount) {
    lids = {...lids, skin: stock.palette[form.balls[saved.lidSkinBall].fill]};
  }
  if (saved?.lid !== undefined) lids = {...lids, upper: stock.palette[saved.lid]};
  const mapAppearanceFrame = (number, entry) => {
    const frame = {frame: entry.frame};
    if (customPositions) {
      if (customPositions[number]) frame.positions = customPositions[number];
    } else {
      const point = patch?.positions[number];
      if (point) frame.positions = {...appearances.positions[number], [projection.ball]: point};
      else if (appearances.positions[number]) frame.positions = appearances.positions[number];
    }
    // Added balls have the selected form's own sizes, including when CU had more of them.
    if (entry.diameters) frame.diameters = entry.diameters.slice(0, form.baseBallCount).map((size, ball) =>
      size - stock.balls[ball].diameter + form.balls[ball].diameter);
    return frame;
  };
  const frames = typeof stock.frames?.[LAZY_FRAMES] === "function"
    ? stock.frames[LAZY_FRAMES]((entry, number) => mapAppearanceFrame(number, entry))
    : Object.fromEntries(Object.entries(stock.frames).map(([number, entry]) =>
        [number, mapAppearanceFrame(number, entry)]));
  const clothing = stock.clothing && {...stock.clothing, garments: {...stock.clothing.garments}};
  for (const [item, garment] of Object.entries(clothing?.garments ?? {})) {
    if (!garment.added) continue;
    const fitted = clothing.garments[item] = {...garment, size: garmentSizes[garment.parent]};
    const adjustment = sameForm && saved.form === name && saved.clothingAdjustments?.[garment.kind];
    if (adjustment) fitted.adjustment = adjustment;
    // The packed factors are relative to the baby's scales (baby_model.py clothing_form).
    if (garment.scales && form.scales && form.scales !== originalScales) {
      const [points, balls, base] = garment.scales;
      fitted.scales = [points * originalScales.points / form.scales.points,
                       balls * originalScales.balls / form.scales.balls, base];
    }
  }
  const layers = customLayers ?? (typeof patch?.layers?.[LAZY_LAYERS] === "function"
    ? patch.layers[LAZY_LAYERS]()
    : typeof appearances.layers?.[LAZY_LAYERS] === "function"
      ? appearances.layers[LAZY_LAYERS](patch?.layers)
      : {...appearances.layers, ...patch?.layers});
  if (placement) {
    adjustFaceLayers(layers, placement);
    form = {...form, placement};
  }
  // The renderer reserves lids for closure and slant. Appearance colors belong to the eye overlay.
  return {...stock, ...form, frames, clothing, lidColors: lids, layers, landingBall: appearances.landingBall};
}

// The first read unpacks the frame. Face placement and layers leave the base balls' angles intact.
function frameEntry(form, number) {
  const entry = form.frames[number];
  if (!entry) throw new Error(`The baby's live form holds no frame ${number}.`);
  if (typeof entry.frame === "string") entry.frame = unpackFrame(entry.frame, form.baseBallCount);
  return entry;
}

// One frame of the baby's form as a model to draw, turned by `yaw`, the rotation fudger's value in 256ths of a turn,
// with the layers `layers` added (layeredRecords) and with the tears where TEARS is among them.
// GetCartesianCoordinates gives an added ball the record of its base
// ball, as the layers leave it, and adds the ball's own offset turned by that record's angles
// (VA 0x487a51-0x487b07): `form.attached` names both. It parks the balls of a group at level 0 (VA 0x487a00-0x487a1f),
// the tears' while they are not up, and a ball without a place here is parked too. `headTurn` turns the head of a form
// that names one, as [yaw, pitch, roll] (headTurns in web/babyz/ball-model-drawing.mjs).
function babyFrameModel(form, number, yaw, layers = "", headTurn = null) {
  const entry = frameEntry(form, number), names = layers.split(" "), tears = names.includes(TEARS) ? form.tears : [];
  if (form.placement && !entry.placed) {
    entry.positions = {...entry.positions, ...facePoints(form.placement, number)};
    entry.placed = true;
  }
  if (entry.positions) {
    entry.frame = entry.frame.slice();
    for (const [ball, point] of Object.entries(entry.positions)) {
      entry.frame[ball] = [...point, ...entry.frame[ball].slice(3)];
    }
    delete entry.positions;
  }
  const records = layeredRecords(form, entry.frame, names);
  // A frame's own sizes are those of the baby without clothes: its balls keep what a garment adds, and the balls that
  // the clothes bring keep their size.
  const sized = (ball, index) => entry.diameters?.[index] === undefined ? ball.diameter
    : entry.diameters[index] + (form.grown?.[index] ?? 0);
  const balls = entry.diameters || tears.length ? form.balls.map((ball, index) => ({
    ...ball, diameter: sized(ball, index), shown: ball.shown || tears.includes(index)})) : form.balls;
  const frame = balls.map((_, index) => {
    if (index < form.baseBallCount) return records[index];
    const place = form.tears.includes(index) && !tears.length ? null : form.attached[index];
    if (!place) return null;
    return attachedRecord(records, place);
  });
  return {...form, frame, balls, yaw, headTurn};
}

// One frame of the baby's form (tools/babyz/baby_model.py live_frames) drawn on the depth order the frame drawn before
// it left, or on a fresh baby's, turned by `yaw`. With `overBall` the picture carries what it draws after that ball,
// and with `inPlace` also for a ball it leaves out (drawBallModel). With `layers` the frame is drawn with those layers
// added, and with `headTurn` with its head turned (babyFrameModel).
export function drawBabyFrame(form, number, depthOrder = null, yaw = 0, overBall = null, layers = "", headTurn = null,
                              inPlace = false) {
  const model = babyFrameModel(form, number, yaw, layers, headTurn);
  return drawBallModel(model, depthOrder ?? babyDepthOrder(form), overBall, inPlace);
}

// A portrait and the Back Yard visitor draw the gaze into the picture itself. Use the same eye
// clips as the live overlay so nearer balls and the outline still cover the irises and lids.
function paintEyes(picture, frame, gaze, actor) {
  const {width, data, irises, bounds: [left, top]} = picture, {lidColors: colors, lids} = frame;
  const pixels = new Uint32Array(data.buffer);
  const turn = frame.yaw + (frame.headTurn?.[0] ?? 0);
  const [up, across] = eyeBasis(frame, actor);
  for (const eye of irises) {
    const {half, eyeX, eyeY, clip} = eye;
    const drawn = drawnEyes({half, left: eye.eye === Number(colors.left), up, across, turn,
                             iris: keptIris(gaze(eye.from), half)}, lids);
    const overlay = drawEye(half, {...eye, x: drawn.iris[0], y: drawn.iris[1]},
      [[colors.skin, drawn.lids.lower], [colors.upper, drawn.lids.upper], [colors.skin, drawn.lids.side]]);
    const ink = new Uint32Array(overlay.data.buffer);
    for (let y = 0; y < overlay.height; y++) {
      const row = (eyeY - top - half + y) * width + eyeX - left - half;
      for (let x = 0; x < overlay.width; x++) {
        const i = y * overlay.width + x;
        if (clip[row + x] && overlay.data[i * 4 + 3]) pixels[row + x] = ink[i];
      }
    }
  }
  picture.irises = []; // pictureMarkup must not draw the SVG circles over the lids.
}

export function drawGazingFrame(form, number, depthOrder, yaw, head, lids, gaze) {
  const frame = babyFrameModel({...form, lids}, number, yaw, "", head);
  const picture = drawBallModel(frame, depthOrder ?? babyDepthOrder(form));
  if (frame.lidColors?.skin && frame.lidColors.upper && picture.irises.length) paintEyes(picture, frame, gaze);
  return picture;
}

// The data of a frame's group that depends on where its balls lie, relative to the form's origin, as
// tools/babyz/pose_preview.py entry_pose_view writes it for a prepared group. Drawn balls are deepest first in the
// displayed order, or sorted from ball order for a pose read ahead of time. Each gives [ball, x, y, half-width].
// The frame rectangle takes in their squares widened by five pixels. Each attribute in `ballPoints` gets a point
// or a list of points separated by spaces, as for the paws (babyz/autonomous-play.md#the-crawl). The landing ball's
// attribute comes with the rectangle's height. With `layers` and `headTurn` the balls lie where those leave them
// (babyFrameModel), as the original measures them. For two eyes the eyelids follow the up and across directions
// of their average basis, each component truncated as DrawEyeball truncates it (Babyz.exe VA 0x48e3ba).
function frameAttributesFromProjected(model, projected, [cx, cy], ballPoints, drawnOrder) {
  const {actor, points, halves} = projected;
  const maxBalls = Math.max(645, model.balls.length);
  const order = drawnOrder ?? stepNativeDepthOrder(createNativeDepthOrder(model.balls.length, maxBalls), {
    depths: points.map(point => point[2]), headBall: -1, eyeBalls: [-1, -1], mouthBalls: [-1, -1, -1, -1], threshold: 0
  }, maxBalls);
  let left = Infinity, top = Infinity, right = -Infinity, bottom = -Infinity;
  const hitBalls = [];
  for (let i = 0; i < order.length; i++) {
    const index = order[i], half = halves[index];
    if (!model.balls[index].shown || half <= 0) continue;
    const [x, y] = points[index];
    if (x - half < left) left = x - half;
    if (y - half < top) top = y - half;
    if (x + half > right) right = x + half;
    if (y + half > bottom) bottom = y + half;
    hitBalls.push([index, x - cx, y - cy, half]);
  }
  left -= 5;
  top -= 5;
  right += 5;
  bottom += 5;
  const attributes = {
    "data-hit-balls": JSON.stringify(hitBalls),
    "data-hold-center": `${Math.trunc((left + right) / 2) - cx},${Math.trunc((top + bottom) / 2) - cy}`};
  for (const [name, ball] of Object.entries(ballPoints)) {
    attributes[name] = Array.isArray(ball)
      ? ball.map(index => `${points[index][0] - cx},${points[index][1] - cy}`).join(" ")
      : `${points[ball][0] - cx},${points[ball][1] - cy}`;
    if (name === "data-landing-ball") attributes["data-frame-height"] = String(bottom - top);
    if (name === "data-hand-ball") attributes["data-hand-angles"] = model.frame[ball].slice(3).join(",");
  }
  const basis = eyeBasis(model, actor);
  if (basis) attributes["data-eye-basis"] = basis.join(" ");
  return attributes;
}

export function liveFrameAttributes(form, number, ballPoints = {}, yaw = 0, layers = "", headTurn = null,
                                    drawnOrder = null) {
  const model = babyFrameModel(form, number, yaw, layers, headTurn);
  return frameAttributesFromProjected(model, projectBallModel(model), form.origin, ballPoints, drawnOrder);
}

// Where a 3D toy that shows the frame `next` lies when it showed the rectangle `shown`, both about the toy's place.
// ScriptSprite::PopScriptOnHoldPoint keeps the middle of the drawn rectangle when the frame changes (VA 0x4d5ed1), and
// XSprite::GetDrawPoint halves the sums of its edges toward zero (VA 0x42c6f7-0x42c718), which for a rectangle on the
// screen rounds down. Once the toy lies still the page keeps the bottom of the rectangle instead, as it does for the
// Rattle (babyz/toys.md#the-rattle). AlpoSprite::ClipToPlaypen (VA 0x64268f), which SetDrawRect, SetDrawPoint and
// SetHoldPoint call, then moves a toy whose rectangle leaves the room back in, past the right and bottom edges first
// and then past the left and top ones. While the toy moves, the motion of the movable toys keeps it in the room, so the
// page clips the place `at` of a still toy only, to the room, `room` as [width, height]. The answer is the shift of the
// frame, the rectangle it then shows and the toy's place.
export function turnedPlace(shown, next, moving, at, room) {
  const middle = (low, high) => Math.floor((low + high) / 2);
  const dx = middle(shown[0], shown[2]) - middle(next[0], next[2]);
  const dy = moving ? middle(shown[1], shown[3]) - middle(next[1], next[3]) : shown[3] - next[3];
  const rect = [next[0] + dx, next[1] + dy, next[2] + dx, next[3] + dy];
  if (moving) return {shift: [dx, dy], rect, place: at};
  const clip = (low, high, size) => {
    const back = Math.min(0, size - high);
    return back + Math.max(0, -(low + back));
  };
  return {shift: [dx, dy], rect, place: [at[0] + clip(at[0] + rect[0], at[0] + rect[2], room[0]),
                                         at[1] + clip(at[1] + rect[1], at[1] + rect[3], room[1])]};
}

// How far the model origin moves on the screen when the baby's turn changes from `fromYaw` to `toYaw` after frame
// `number`, and frame `next` follows it. XBallz::MoveFrameRect moves the sprite's rectangle by the change in the
// frame's projected top-left, and works the frame before out again at the new frame's turn and after-tilt
// (VA 0x485102), so the rectangle keeps the top-left the frame before had at its own turn and tilt. A page that draws
// every frame about the model origin moves that origin by the difference of the frame before's top-left at the two.
// The frame before is worked out both times with the layers and the head's turn it was shown with, `layers` and
// `headTurn`: its ball state takes the new one's turn and tilt and keeps the rest (VA 0x485192-0x4851c2). So new layers
// and a new turn of the head alone move nothing. The roll is the ball state's, which UpdateFudgers has already changed
// (VA 0x4e5b6b), so a new roll, `toRoll` after `fromRoll`, moves the origin as a new turn does.
export function turnShift(form, number, fromYaw, toYaw, next = number, layers = "", headTurn = null,
                          fromRoll = form.roll, toRoll = fromRoll) {
  const sameFacing = fromYaw === toYaw && fromRoll === toRoll;
  if (sameFacing && (next === number || !(form.actorTilt?.referenceBall >= 0))) return [0, 0];
  // The facer can tilt between poses even at a fixed yaw. Check its angles before projecting either rectangle.
  const tiltAt = (pose, yaw) => afterTilt({actorTilt: form.actorTilt, frame: frameEntry(form, pose).frame, yaw});
  const tilt = tiltAt(next, toYaw);
  if (sameFacing && tiltAt(number, fromYaw) === tilt) return [0, 0];
  const previous = babyFrameModel(form, number, fromYaw, layers, headTurn);
  const before = projectBallModel({...previous, roll: fromRoll}).bounds;
  const after = projectBallModel({...previous, yaw: toYaw, roll: toRoll, tilt}).bounds;
  return [before[0] - after[0], before[1] - after[1]];
}

// One frame of a turning toy at its model's roll, as the movable toys show the Rattle's prepared ones
// (web/babyz/intercom.mjs): centred on the toy's point, which is where the hand holds it (ScriptSprite::GetHoldPoint
// gives the middle of the draw rectangle of a toy without a hold ball, VA 0x4d5df6). The whole rectangle takes the
// pointer, as a prepared picture's does.
function toyFrame(doc, model, grip = null, kind = "Doll") {
  const picture = drawBallModel(model), {bounds: [left, top], width, height} = picture;
  const x = -(width >> 1), y = -(height >> 1), frame = doc.createElementNS(SVG, "g");
  let hold = "0,0";
  if (grip !== null) {
    const [, px, py] = picture.balls.find(([id]) => id === grip);
    hold = `${px + x - left},${py + y - top}`;
  }
  const attributes = {"data-toy-frame": grip === null ? "Turn" : kind, "data-roll": model.roll,
                      "data-hold": hold, x, y, width, height, display: "none"};
  for (const [name, value] of Object.entries(attributes)) frame.setAttribute(name, String(value));
  if (picture.grip) {
    const [px, py] = picture.grip;
    frame.setAttribute(kind === "Dropper" ? "data-tip" : "data-baby-hold", `${px + x - left},${py + y - top}`);
  }
  frame.innerHTML = `<rect x="${x}" y="${y}" width="${width}" height="${height}" fill="none"/>` +
    pictureMarkup(picture, {dx: x - left, dy: y - top});
  return frame;
}

// Sprite_Dropper::SetMedicine changes only balls 0 and 1 (0x6255dc). Its tip is ball 0 and the hand holds 4.
function drawDropper(doc, detail) {
  const {model, yaw, rotationYZ, distance, mouth, dose, room} = detail;
  const balls = dose ? model.balls : model.balls.map((ball, i) => i < 2 ? {...ball, fill: 63} : ball);
  const frame = {...model, balls, yaw, rotationYZ, gripBall: 0};
  if (distance) alignToyDepth(frame, 0, 4, distance, Boolean(mouth));
  else frame.pointTransform = detail.pointTransform;
  // As for the Spoon, a nearly end-on view can stretch to a wrapped rectangle. Keep its unscaled depth.
  if (frame.pointTransform?.scaleOffsets[2] > 0) {
    const {bounds: [l, t, r, b]} = projectBallModel(frame);
    if (r <= l || b <= t || r - l > room.width || b - t > room.height) frame.pointTransform = undefined;
  }
  detail.pointTransform = frame.pointTransform;
  detail.frame = toyFrame(doc, frame, 4, "Dropper");
}

// The doll shares one skeleton across its turns. Ball 6 follows the hand even when the
// transition changes the bounds. Attach in file order since the clown has chains of added balls.
export function playableDollFrame(doc, data, {name, action, index = 0, yaw = 0, roll = 0, rotationYZ = 0}) {
  const model = data.models[name], sequence = data.actions[action], number = sequence[index];
  const {frames, attached} = model;
  if (typeof frames[number] === "string") {
    const records = unpackFrame(frames[number], model.balls.length - attached.length);
    for (const place of attached) records.push(place ? attachedRecord(records, place) : null);
    frames[number] = records;
  }
  // Sprite_Doll uses the hidden first added ball when carried by a baby (0x69c677). The big bear has none.
  const pose = {...model, frame: frames[number], palette: data.palette, yaw, roll, rotationYZ,
                gripBall: frames[number][18] ? 18 : undefined};
  return {frame: toyFrame(doc, pose, 6), count: sequence.length};
}

// Makes the groups of the frames the pose view leaves to the page, `form.groups` as [id, frame number, data], beside
// the first entry frame's group: each with that data and the frame's number. The playback finds them by their ids as
// it finds prepared groups. The data of a frame's balls joins when the frame is first shown or read (bindLiveModels):
// worked out for the house page's 2,849 groups at the start it would take about a second.
function liveGroup(doc, number, data) {
  const group = doc.createElementNS(SVG, "g");
  for (const [name, value] of Object.entries(data)) group.setAttribute(name, value);
  group.setAttribute("data-live-frame", String(number));
  return group;
}

function makeLiveGroups(doc, form) {
  const parent = doc.getElementById("entry-reference-0")?.parentNode;
  if (!parent || !form.groups) return;
  for (const [id, number, data] of form.groups) {
    const group = liveGroup(doc, number, data);
    group.setAttribute("id", id);
    parent.append(group);
  }
}

// A certificate draws the last sitting frame of action 2. Project just that frame so reviewing
// a different appearance never unpacks the active baby's animation or changes its wardrobe.
export function adoptionPortrait(model, number, {appearance, seed, materials, outfit, fatness}) {
  if (!model?.frames?.[number]) return null;
  const single = {...model, frames: {[number]: {...model.frames[number]}}};
  const form = houseAppearance(single, appearance, materials ?? null, seed);
  const wardrobe = form.clothing && createWardrobe(form.clothing, form.balls.length);
  if (wardrobe) {
    if (outfit) wardrobe.wear(outfit);
    wardrobe.need();
  }
  const baby = sizedBody(dressedForm(form, wardrobe?.state().worn), bodyLevel(fatness));
  // Look at the player with the first live frame's level lids, independent of the current baby's blink.
  return drawGazingFrame(baby, number, null, 0, null, createEyes(() => 0).lids, () => [0, 0]);
}

const STOCK_HEAD_SHOT = {
  number: 1123, yaw: -43, roll: 0, tilt: -1, head: [43, 7, 0],
  lids: {leftClosure: 32, rightClosure: 32, leftSlant: 26, rightSlant: 26}, iris: [1, -2],
};

// BabySprite::CreateHeadShot (0x588b3c) uses the [Head Shot] pose. Work on a private frame
// so taking a portrait cannot unpack or move the playing baby's frame or alter the clothes it wears.
function headshotPixels(model, {appearance, seed, materials, outfit, fatness, spots} = {}) {
  const saved = !materials?.form || materials.form === appearance ? materials?.headShot : null;
  const shot = saved && model?.frames?.[saved.number] ? saved : STOCK_HEAD_SHOT;
  const {number, yaw, head, lids} = shot;
  const entry = model?.frames?.[number];
  if (!entry || !Array.isArray(model.palette) ||
      (appearance && !Object.hasOwn(model.appearances?.forms ?? {}, appearance))) return null;
  let palette;
  try {
    palette = gamePalette(model.palette);
  } catch {
    return null;
  }
  const single = {...model, frames: {[number]: {...entry}}};
  const form = houseAppearance(single, appearance, materials, seed);
  const colors = form.lidColors;
  if (!form.head || form.eyes?.length !== 2 || !colors?.skin || !colors.upper ||
      (materials?.balls && (!appearance || materials.balls.length !== form.baseBallCount))) return null;
  const wardrobe = form.clothing && createWardrobe(form.clothing, form.balls.length);
  if (outfit && (!wardrobe?.wear(outfit) || wardrobe.state().worn.length !== outfit.worn.length)) return null;
  if (!outfit) wardrobe?.need();
  const dressed = dressedForm(spottedForm(form, spots ?? ""), wardrobe?.state().worn);
  const pose = {...sizedBody(dressed, bodyLevel(fatness)), lids, roll: shot.roll, rotationYZ: shot.tilt, outline: true};
  const frame = babyFrameModel(pose, number, yaw, "", head);
  const projected = projectBallModel(frame);
  const {actor, bounds: [left, top, right, bottom]} = projected;
  // A full room is already larger than the stock pose. Bound the work before allocating the frame's surfaces.
  if (!(right > left && bottom > top && right - left <= 1024 && bottom - top <= 768)) return null;
  const picture = drawBallModel({...frame, keepOutlineMask: true}, babyDepthOrder(frame), null, false, projected);
  if (picture.irises.length !== 2) return null;
  paintEyes(picture, frame, () => shot.iris, actor);
  const {width, height, data, outlineMask} = picture, pixels = new Uint32Array(data.buffer);

  // Snapshot centres a 200 by 150 rectangle on the frame's midpoint, truncating toward zero
  // (0x588cbf–0x588d7f). XDib stores just the DIB. The .baby writer supplies the length.
  const dx = left + 100 - Math.trunc((left + right) / 2);
  const dy = top + 75 - Math.trunc((top + bottom) / 2);
  const first = Math.max(0, -dx), end = Math.min(width, 200 - dx);
  const portrait = new Uint32Array(200 * 150), outline = new Uint8Array(portrait.length);
  for (let y = Math.max(0, -dy); y < Math.min(height, 150 - dy); y++) {
    const start = y * width + first, stop = y * width + end, to = (y + dy) * 200 + dx + first;
    portrait.set(pixels.subarray(start, stop), to);
    outline.set(outlineMask.subarray(start, stop), to);
  }
  return {rgba: new Uint8Array(portrait.buffer), outline, palette};
}

export function babyHeadshot(model, options) {
  const pixels = headshotPixels(model, options);
  if (!pixels) return null;
  const dib = new Uint8Array(40 + 1024 + 200 * 150);
  writeGameDib(dib, 200, 150, pixels.rgba, pixels.palette, {background: 177, outlineMask: pixels.outline});
  return dib;
}

// The unmodified house model and original CU eyelid colours are shared by the playing baby and its guests.
function houseModel(doc) {
  const main = doc.mainDocument ?? doc;
  const source = main.getElementById("baby-live");
  if (!source?.liveForm && !source?.textContent) return null;
  const {model, lids} = liveSource(main, source);
  return {...model, lidColors: lids};
}

// Earlier downloads skipped material rows whose bitmaps were missing.
// Reconstruct just those unsupported slots when checking the old picture.
export function earlierPictureMaterials(doc, materials) {
  if (!materials?.textureNames) return materials;
  const stock = houseModel(doc)?.appearances?.textureNames ?? [];
  if (!materials.textureNames.some(name => name && !stock.includes(name))) return materials;
  return {...materials, textureNames: materials.textureNames.map(name => stock.includes(name) ? name : null)};
}

export function houseHeadshot(doc, options) {
  return babyHeadshot(houseModel(doc), options);
}

export function housePalette(doc) {
  return houseModel(doc)?.palette ?? null;
}

export function houseWardrobeCatalog(doc) {
  return houseModel(doc)?.clothing?.garments ?? null;
}

const CREATOR_EXPRESSIONS = {
  happy: {lids: {leftClosure: 26, rightClosure: 26, leftSlant: 22, rightSlant: 22}, head: [0, 4, 0], iris: [0, -1]},
  curious: {lids: {leftClosure: 8, rightClosure: 8, leftSlant: 0, rightSlant: 0}, head: [0, 0, 0], iris: [0, 0]},
  wink: {lids: {leftClosure: 10, rightClosure: 84, leftSlant: 16, rightSlant: 24}, head: [-10, 4, 7], iris: [1, -1]},
  sleepy: {lids: {leftClosure: 58, rightClosure: 58, leftSlant: -10, rightSlant: -10}, head: [0, -6, 5], iris: [0, 1]},
  cheeky: {lids: {leftClosure: 22, rightClosure: 22, leftSlant: -22, rightSlant: -22}, head: [10, -3, -5], iris: [-1, -1]},
};

const CREATOR_BACKDROPS = {
  cream: {top: [248, 244, 234], bottom: [232, 224, 208], shadow: [198, 188, 170]},
  sky: {top: [232, 242, 252], bottom: [206, 224, 242], shadow: [174, 194, 216]},
  mint: {top: [232, 246, 236], bottom: [208, 228, 214], shadow: [176, 200, 184]},
  classic: {top: [224, 220, 212], bottom: [198, 194, 186], shadow: [164, 160, 152]},
};

function creatorPoseFrame(doc, model, pose) {
  if (pose === "closeup") return STOCK_HEAD_SHOT.number;
  const groups = model?.groups ?? [];
  const matchPrefix = (...prefixes) => {
    for (const prefix of prefixes) {
      const hit = groups.find(([id]) => id.startsWith(prefix));
      if (hit && model.frames?.[hit[1]]) return hit[1];
    }
    return null;
  };
  if (pose === "standing") {
    const found = matchPrefix("walk-23-", "stand-", "landing-23-", "crib-24-");
    if (found !== null) return found;
  } else if (pose === "crawling") {
    const found = matchPrefix("crawl-", "music-3-16-", "landing-16-");
    if (found !== null) return found;
  } else if (pose === "reaching") {
    const found = matchPrefix("reach-", "crib-24-");
    if (found !== null) return found;
  }
  const sitting = groups.findLast?.(([id]) => id.startsWith("planner-"))?.[1] ??
    Number(doc.getElementById?.("entry-reference-0")?.dataset?.liveFrame);
  return model?.frames?.[sitting] ? sitting : STOCK_HEAD_SHOT.number;
}

export function drawCreatorPreview(doc, canvas, {
  appearance = "",
  seed,
  materials = null,
  outfit = null,
  fatness = 50,
  spots = "",
  pose = "sitting",
  expression = "happy",
  yaw = -24,
  backdrop = "cream",
} = {}) {
  const model = houseModel(doc);
  if (!model || !canvas?.getContext) return false;
  const number = creatorPoseFrame(doc, model, pose);
  const entry = model.frames?.[number];
  if (!entry) return false;
  const single = {...model, frames: {[number]: {...entry}}};
  const form = houseAppearance(single, appearance, materials, seed);
  if (!form?.head || form.eyes?.length !== 2 || !form.lidColors?.skin || !form.lidColors?.upper) return false;
  const wardrobe = form.clothing && createWardrobe(form.clothing, form.balls.length);
  if (wardrobe) {
    if (outfit) wardrobe.wear(outfit);
    wardrobe.need();
  }
  const dressed = dressedForm(spottedForm(form, spots), wardrobe?.state().worn);
  const expr = CREATOR_EXPRESSIONS[expression] ?? CREATOR_EXPRESSIONS.happy;
  const clampedYaw = Math.max(-128, Math.min(127, Math.trunc(Number(yaw) || 0)));
  const gazeHead = [
    Math.max(-42, Math.min(42, expr.head[0] - Math.trunc(clampedYaw * 0.6))),
    expr.head[1],
    expr.head[2],
  ];
  const posed = {
    ...sizedBody(dressed, bodyLevel(fatness)),
    lids: expr.lids,
    roll: 0,
    rotationYZ: pose === "closeup" ? STOCK_HEAD_SHOT.tilt : 0,
    outline: true,
  };
  const frame = babyFrameModel(posed, number, clampedYaw, "", gazeHead);
  const projected = projectBallModel(frame);
  const {actor, bounds: [left, top, right, bottom]} = projected;
  if (!(right > left && bottom > top && right - left <= 1024 && bottom - top <= 768)) return false;
  const picture = drawBallModel({...frame, keepOutlineMask: true}, babyDepthOrder(frame), null, false, projected);
  if (picture.irises.length === 2) {
    paintEyes(picture, frame, () => expr.iris, actor);
  }
  const cw = canvas.width || 220, ch = canvas.height || 210;
  const context = canvas.getContext("2d");
  if (!context) return false;
  const output = context.createImageData(cw, ch);
  const buf = output.data;
  const bg = CREATOR_BACKDROPS[backdrop] ?? CREATOR_BACKDROPS.cream;
  const horizonY = Math.trunc(ch * 0.78);
  for (let y = 0; y < ch; y++) {
    const t = y < horizonY ? (y / Math.max(1, horizonY)) * 0.65 : 0.65 + ((y - horizonY) / Math.max(1, ch - horizonY)) * 0.35;
    const r = Math.round(bg.top[0] + (bg.bottom[0] - bg.top[0]) * t);
    const g = Math.round(bg.top[1] + (bg.bottom[1] - bg.top[1]) * t);
    const b = Math.round(bg.top[2] + (bg.bottom[2] - bg.top[2]) * t);
    for (let x = 0; x < cw; x++) {
      const idx = (y * cw + x) * 4;
      buf[idx] = r;
      buf[idx + 1] = g;
      buf[idx + 2] = b;
      buf[idx + 3] = 255;
    }
  }
  const pw = picture.width, ph = picture.height;
  const pad = pose === "closeup" ? 4 : 10;
  const scale = pose === "closeup"
    ? 1
    : Math.min(1, (cw - pad * 2) / Math.max(1, pw), (ch - pad * 2) / Math.max(1, ph));
  const dw = Math.max(1, Math.round(pw * scale));
  const dh = Math.max(1, Math.round(ph * scale));
  const dx = Math.trunc((cw - dw) / 2);
  const dy = pose === "closeup" ? Math.trunc((ch - dh) / 2) : Math.max(pad, Math.trunc((ch - dh) * 0.56));
  if (pose !== "closeup") {
    const sx = cw / 2, sy = Math.min(ch - 8, dy + dh - 3);
    const rx = Math.max(24, Math.min(cw * 0.36, dw * 0.42)), ry = 7;
    for (let y = Math.max(0, Math.floor(sy - ry)); y <= Math.min(ch - 1, Math.ceil(sy + ry)); y++) {
      for (let x = Math.max(0, Math.floor(sx - rx)); x <= Math.min(cw - 1, Math.ceil(sx + rx)); x++) {
        const norm = ((x - sx) / rx) ** 2 + ((y - sy) / ry) ** 2;
        if (norm <= 1) {
          const idx = (y * cw + x) * 4;
          const a = 0.45 * (1 - norm);
          buf[idx] = Math.round(buf[idx] * (1 - a) + bg.shadow[0] * a);
          buf[idx + 1] = Math.round(buf[idx + 1] * (1 - a) + bg.shadow[1] * a);
          buf[idx + 2] = Math.round(buf[idx + 2] * (1 - a) + bg.shadow[2] * a);
        }
      }
    }
  }
  const srcData = picture.data, outlineMask = picture.outlineMask;
  for (let y = 0; y < dh; y++) {
    const py = dy + y;
    if (py < 0 || py >= ch) continue;
    const sy = Math.min(ph - 1, Math.floor(y / scale));
    for (let x = 0; x < dw; x++) {
      const px = dx + x;
      if (px < 0 || px >= cw) continue;
      const sx = Math.min(pw - 1, Math.floor(x / scale));
      const si = sy * pw + sx;
      const sa = srcData[si * 4 + 3];
      const di = (py * cw + px) * 4;
      if (sa) {
        buf[di] = srcData[si * 4];
        buf[di + 1] = srcData[si * 4 + 1];
        buf[di + 2] = srcData[si * 4 + 2];
        buf[di + 3] = 255;
      } else if (outlineMask?.[si]) {
        buf[di] = 20;
        buf[di + 1] = 18;
        buf[di + 2] = 18;
        buf[di + 3] = 255;
      }
    }
  }
  context.putImageData(output, 0, 0);
  canvas.hidden = false;
  return true;
}

// The menu uses the same pose without quantizing it or creating a save.
export function drawRosterPortrait(doc, canvas, options) {
  const pixels = headshotPixels(houseModel(doc), options);
  if (!pixels) return;
  const context = canvas.getContext("2d");
  const picture = context.createImageData(200, 150);
  picture.data.set(pixels.rgba);
  context.putImageData(picture, 0, 0);
  canvas.hidden = false;
}

function showAdoptionPortraits(doc, base, choices) {
  const portraits = doc.getElementById("adoption-portraits");
  if (!portraits) return;
  const model = houseModel(doc);
  const number = base.model.groups?.findLast(([id]) => id.startsWith("planner-"))?.[1] ??
    Number(base.first?.dataset?.liveFrame);
  const previews = [];
  for (const [index, choice] of choices.entries()) {
    const picture = adoptionPortrait(model, number, choice);
    if (!picture) continue;
    const [x, y] = picture.bounds;
    const preview = doc.createElementNS(SVG, "svg");
    preview.setAttribute("viewBox", [x, y, picture.width, picture.height].join(" "));
    preview.setAttribute("aria-hidden", "true");
    preview.innerHTML = pictureMarkup(picture, {clipId: "certificate-eye-" + index, lookAtUser: true});
    previews.push(preview);
  }
  portraits.replaceChildren(...previews);
}

// Share the packed animation. Remember the entry, lids and script pivots before the first
// baby's appearance and drawing move them. Each baby unpacks its own frames and layer moves.
const liveSources = new WeakMap();
function liveSource(doc, source) {
  if (!liveSources.has(source)) {
    liveSources.set(source, {
      model: source.liveForm ?? JSON.parse(source.textContent),
      first: doc.getElementById("entry-reference-0")?.cloneNode?.(false),
      lids: {...doc.getElementById("baby-eyes")?.dataset},
      scripts: doc.getElementById("baby-scripts")?.dataset.scripts,
    });
  }
  return liveSources.get(source);
}

// A playmate needs only the groups its playback asks for. Give each a distinct SVG id so
// that drawing, measuring or releasing a frame leaves the other babies' drawings alone.
function playmateFrames(doc, prefix, base, form) {
  const main = doc.mainDocument, parent = main.getElementById("entry-reference-0").parentNode;
  const groups = base.groups ??= new Map((base.model.groups ?? []).map(entry => [entry[0], entry]));
  const made = new Map();
  doc.setFrameResolver(request => {
    const id = request.startsWith(prefix) ? request.slice(prefix.length) : request;
    if (made.has(id)) return made.get(id);
    const frame = groups.get(id);
    let group;
    if (frame) {
      group = liveGroup(doc, frame[1], frame[2]);
    } else if (id === "entry-reference-0") {
      group = base.first.cloneNode(false);
    } else if (id === "baby-face" && form.face) {
      group = doc.createElementNS(SVG, "g");
      group.setAttribute("data-face", JSON.stringify(form.face));
    } else if (id.startsWith("layered-")) {
      group = main.getElementById(id)?.cloneNode(true);
      if (!group) return null;
      const scripts = form.layerScripts?.[id.slice("layered-".length)];
      if (scripts) group.setAttribute("data-poses", scripts.join(";"));
      else group.removeAttribute("data-poses");
    } else if (id.endsWith("-over-toy") || id.endsWith("-over-tray")) {
      return main.getElementById(prefix + id);
    } else {
      return null;
    }
    group.setAttribute("id", prefix + id);
    parent.append(group);
    made.set(id, group);
    return group;
  });
  return () => {
    for (const group of made.values()) group.remove?.();
    made.clear();
  };
}

// Puts the baby's layers where the playback reads them (web/babyz/entry-playback.mjs createFace, pushLayered): each
// layered group gets the frames of its scripts as data-poses, the scripts separated by ";", and #baby-face, a group
// made beside the first entry frame's, carries the mouth's and the brows' layer types with their scripts as data-face.
// A page whose form holds no layers gets neither, so its playback keeps none and its frames are drawn as they are.
function publishLayers(doc, form) {
  for (const node of doc.querySelectorAll?.('[id^="layered-"]') ?? []) {
    if (typeof node?.id !== "string" || !node.id.startsWith("layered-")) continue;
    if (form?.layerScripts?.[node.id.slice("layered-".length)]) continue;
    node.removeAttribute?.("data-poses");
  }
  for (const [name, scripts] of Object.entries(form?.layerScripts ?? {})) {
    doc.getElementById("layered-" + name)?.setAttribute("data-poses", scripts.join(";"));
  }
  const existing = doc.getElementById("baby-face");
  if (!form?.face) {
    existing?.remove?.();
    return;
  }
  const parent = doc.getElementById("entry-reference-0")?.parentNode;
  if (!existing && !parent) return;
  const face = existing ?? doc.createElementNS(SVG, "g");
  face.setAttribute("id", "baby-face");
  face.setAttribute("data-face", JSON.stringify(form.face));
  if (!existing) parent.append(face);
}

// HandleBiorhythms (0x55a40b) truncates the distance from the ordinary range before
// adding it to or subtracting it from 50. Missing care data leaves the body unchanged.
function bodyLevel(value) {
  if (!(value >= 0 && value <= 100)) return 50;
  if (value < 20) return 50 - Math.trunc((20 - value) * 50 / 20);
  return value > 75 ? 50 + (value - 75) * 2 : 50;
}

// XBallz::SetFatness (0x488a99) starts from the original diameters on each change.
// Frames with their own diameters add the same adjustment alongside garment growth.
function sizedBody(form, level) {
  if (level === 50 || !form.thinFat) return form;
  const balls = form.balls.slice(), grown = {...form.grown};
  for (const [index, thin, fat] of form.thinFat) {
    const change = level < 50 ? thin : fat;
    const delta = change - Math.trunc(change * (level < 50 ? level : 100 - level) / 50);
    balls[index] = {...form.balls[index], diameter: form.balls[index].diameter + delta};
    grown[index] = (form.grown?.[index] ?? 0) + delta;
  }
  return {...form, balls, grown};
}

// The baby's form with the spots of the chicken pox that `shown` names, a "1" for each of form.spots that shows, among
// its paint balls where the original's list holds them: each spot's `at` counts the paint balls before it
// (tools/babyz/baby_model.py, babyz/illness.md#the-spots).
function spottedForm(form, shown) {
  if (!form.spots || !shown.includes("1")) return form;
  const paintBalls = form.paintBalls.slice();
  for (let spot = form.spots.length - 1; spot >= 0; spot--) {
    const {at, ...paint} = form.spots[spot] ?? {};
    if (shown[spot] === "1" && at !== undefined) paintBalls.splice(at, 0, paint);
  }
  return {...form, paintBalls};
}

// Draws the page's dolls, makes the live frames' groups the pose view leaves out and follows the places that show the
// baby, a room page's #room-entry-pose and the house page's rooms: when one is given a frame the page draws live, the
// frame is drawn there on the depth order the baby's last drawing left, in whatever room that was, at the turn of the
// place's data-turn, the rotation fudger's value that the playback gives the baby
// (babyz/autonomous-play.md#turning-back-into-the-room), and at the roll of its data-roll, the roll fudger's
// (babyz/clothing.md#the-changing-table-on-the-pages). Its group then carries the data its balls give there.
// The module runs before the playback's, which finds every group in place when it starts. The playback sends
// babyz-baby-frame, whose listener runs at once, when it shows a frame: the module draws it then, so that the playback
// reads the frame's data at its turn, and answers in the event's detail how far a new turn moves the model origin
// (turnShift). An event whose detail names a group to `read` draws nothing: the module works that group's data out at
// the place's turn, for a frame the playback reads for an alignment only (babyz/autonomous-play.md#the-script-queue).
// The playback names the baby's layers and its tears in the place's data-layers (showLayers there): a live frame is
// drawn with them and carries its data with them, and is drawn again when they change while it is shown.
//
// Where the pose view names the colors of the eyelids, #baby-eyes (tools/babyz/pose_preview.py entry_pose_view), the
// module steps the baby's eyes every 30 milliseconds and draws the lids in the eyes' groups of the frame shown, live or
// prepared, over the iris, which the upper lid pushes (babyz/live-drawing.md#the-eyelids). A live frame of a form whose
// appearance has lashes is drawn with them, and drawn again when the lids move (babyz/live-drawing.md#the-lashes),
// whereas a prepared frame shows none. The playback asks for an expression, or a script aims a lid, with
// babyz-baby-eyes. It asks for a look with babyz-baby-look, whose detail names a look of web/babyz/look.mjs as `kind`
// with what that look takes. The head and the irises move toward their aims with each frame the playback shows, before
// the frame is drawn, and the event of the frame answers the head's turn as `head`
// (babyz/live-drawing.md#the-turn-of-the-head). The eyes are the one baby's, whatever room it is in.
//
// A live form that holds garments draws the baby in those it wears (clothing.mjs). babyz-baby-clothes asks about them
// and changes them: its detail can `put` a garment on by its name, `take` off the one on a ball, with `table` on the
// changing table, put on a diaper the baby `need`s, take `all` off, as the tub does, or put the bubble `suit` on. The
// event answers `done`, whether that changed the clothes, with the garment's `kind` and the name of the one `taken`,
// the garments `removed`, each with its `name` and `kind`, and always `state`, the `kinds` of the garments worn, the
// `balls` the clothes restyle or bring and whether the baby is `diapered` and `suited`. A baby the page does not draw
// live answers nothing. The baby starts in the clothes the storage put on #baby-live (storage-page.mjs), and a
// babyz-clothes event tells it the state after each change.
// A live form whose appearance holds the spots of the chicken pox draws those that the last babyz-illness event, detail
// {sick, spots}, names (spottedForm, babyz/illness.md#the-spots).
// babyz-garment-frame asks for the `frame` of an added garment in the hand at a `roll`, and babyz-garments-ready tells
// the movable toys that the page draws them.
export function bindLiveModels(doc, clock = globalThis, {prefix = "", source} = {}) {
  if (!prefix) {
    doc.addEventListener("babyz-dropper-frame", ({detail}) => drawDropper(doc, detail));
    doc.addEventListener("babyz-rattle-frame", ({detail}) => {
      const {model, yaw, roll, rotationYZ} = detail;
      detail.frame = toyFrame(doc, {...model, yaw, roll, rotationYZ}, 0, "Rattle");
    });
  }
  const dolls = !prefix && doc.getElementById("live-dolls");
  if (dolls) {
    const {palette, models} = JSON.parse(dolls.textContent);
    for (const group of doc.querySelectorAll("[data-live-model]")) {
      group.innerHTML = pictureMarkup(drawBallModel({...models[group.dataset.liveModel], palette}));
    }
  }
  const data = doc.getElementById("baby-live"), eyeData = doc.getElementById("baby-eyes");
  const lidColors = eyeData?.dataset;
  if (!data && !lidColors) return;
  const base = data && liveSource(doc.mainDocument ?? doc, source ?? data);
  const hasLiveFrames = Boolean(base?.model?.frames);
  function buildForm() {
    let nextForm = data && hasLiveFrames
      ? houseAppearance(base.model, data.dataset?.appearance, data.savedMaterials, Number(data.dataset?.seed))
      : null;
    if (!nextForm) return null;
    // The default form has no projection of its own. Keep its unpacking cache private too.
    if (nextForm.frames === base.model.frames) {
      const frames = typeof nextForm.frames?.[LAZY_FRAMES] === "function"
        ? nextForm.frames[LAZY_FRAMES](entry => ({...entry}))
        : Object.fromEntries(Object.entries(nextForm.frames).map(([id, frame]) => [id, {...frame}]));
      const layers = typeof nextForm.layers?.[LAZY_LAYERS] === "function"
        ? nextForm.layers[LAZY_LAYERS]()
        : {...nextForm.layers};
      nextForm = {...nextForm, frames, layers};
    }
    if (lidColors && base?.lids) Object.assign(lidColors, base.lids);
    if (nextForm.lidColors && lidColors) Object.assign(lidColors, nextForm.lidColors);
    if (base?.scripts) {
      const scriptData = doc.getElementById("baby-scripts");
      if (scriptData) scriptData.dataset.scripts = base.scripts;
    }
    // The stock belly is also the pillow pivot. Other pages still need it for torso tracking.
    if (nextForm.baseBallCount > 4 && nextForm.ballPoints?.["data-pillow-ball"] !== 4) {
      nextForm.ballPoints = {...nextForm.ballPoints, "data-belly-ball": 4};
    }
    // ShedTears uses the two universal eye points even if a saved appearance
    // omits the balls or shrinks them out of the hit list.
    if (nextForm.baseBallCount === 120) {
      nextForm.ballPoints = {...nextForm.ballPoints, "data-eye-points": [35, 36]};
    }
    if (nextForm.baseBallCount === 120 && nextForm.ballPoints?.["data-hand-ball"] === 91) {
      nextForm.ballPoints = {...nextForm.ballPoints, "data-right-shoulder": 95};
    }
    // Older house pages can lack the drum and book pivot in their base scripts.
    const idle = nextForm.landingBall !== undefined && doc.getElementById("baby-scripts");
    if (idle?.dataset?.scripts) {
      const scripts = JSON.parse(idle.dataset.scripts);
      if (scripts.pivotBalls && (scripts.drum || scripts.toyLanding)) {
        const pivots = [...new Set([...scripts.pivotBalls, nextForm.landingBall])].sort((a, b) => a - b);
        scripts.pivotBalls = pivots;
        nextForm.ballPoints = {...nextForm.ballPoints, "data-pivots": pivots};
        if (scripts.drum) scripts.drum.ball = nextForm.landingBall;
        if (scripts.toyLanding) scripts.toyLanding.ball = nextForm.landingBall;
        idle.dataset.scripts = JSON.stringify(scripts);
      }
    }
    return nextForm;
  }
  let form = buildForm();
  let cleanupPlaymateFrames = null;
  if (form) {
    if (prefix) {
      cleanupPlaymateFrames = playmateFrames(doc, prefix, base, form);
      if (form.lidColors && lidColors) Object.assign(lidColors, form.lidColors);
    } else {
      doc.addEventListener("babyz-adoption-preview", ({detail}) => showAdoptionPortraits(doc, base, detail));
      doc.addEventListener("babyz-bind-live-playmate", ({detail}) => {
        bindLiveModels(detail.doc, clock, {prefix: detail.prefix, source: data});
      });
      makeLiveGroups(doc, form);
      publishLayers(doc, form);
    }
  }
  // The playback asks for the yawn, the burp and the hiccups with a blink, and a yawn or the hiccups put off the
  // blink's next step (entry-playback.mjs blinked).
  const eyes = lidColors && createEyes(() => Math.floor(clock.Math.random() * 32768), (blink, countdown) => {
    const detail = {blink, countdown};
    doc.dispatchEvent?.(new CustomEvent("babyz-baby-blink", {detail}));
    return detail.countdown;
  });
  let look = createLook(form?.head);
  const gaze = doc.getElementById("pose-gaze"), shown = new Map();
  const places = doc.querySelectorAll("#room-entry-pose, use[data-house-baby]");
  const currentPlace = () => places.length === 1 ? places[0] : doc.getElementById("room-entry-pose");
  const canvasMode = Boolean(form) && canBlitCanvases(doc, places, data);
  // The turns and the layers each group's data from the balls was last worked out with, and the baby's depth order.
  const written = new WeakMap();
  let depthOrder = null;
  // The baby's clothes, its form in them and how often they changed.
  const storage = doc.getElementById("babyz-storage");
  function buildWardrobe(targetForm) {
    const nextWardrobe = targetForm?.clothing && createWardrobe(targetForm.clothing, targetForm.balls.length, storage?.dataset);
    if (nextWardrobe) {
      if (data.dataset?.clothes) nextWardrobe.wear(JSON.parse(data.dataset.clothes));
      // A baby that arrives in a room without a diaper gets one, and the bubble suit's garments come off
      // (BabySprite::SwitchToNewEnvironment, VA 0x58e93a-0x58ea39, babyz/clothing.md#the-bath-on-the-pages).
      if (storage?.dataset.continuingVisit !== "true" || storage.dataset.room !== "Clothes Closet") nextWardrobe.need();
    }
    return nextWardrobe;
  }
  let wardrobe = buildWardrobe(form);
  const care = doc.getElementById("baby-care") ?? doc.getElementById("babyz-storage");
  let level = bodyLevel(Number(care?.dataset?.fatness)), spots = "";
  const appearance = () => sizedBody(dressedForm(spottedForm(form, spots), wardrobe?.state().worn), level);
  let dressed = form && appearance(), dressing = 0;
  function computeOrigin(targetForm, targetDressed) {
    if (targetForm?.lidColors && targetDressed) {
      // The pose view uses the first frame's center as the origin for every pose and hit target.
      const first = doc.getElementById("entry-reference-0").dataset.liveFrame;
      const center = liveFrameAttributes({...targetDressed, origin: [0, 0]}, first)["data-hold-center"];
      targetForm.origin = targetDressed.origin = center.split(",").map(Number);
    }
    return targetForm?.origin ?? [0, 0];
  }
  let [x, y] = computeOrigin(form, dressed);
  function redraw() {
    dressed = appearance();
    dressing++;
    const place = currentPlace();
    if (place && place.dataset?.babyAbsent !== "true") show(place);
  }
  let disposed = false;
  const onTexturesChanged = event => {
    if (disposed) return;
    const customTextures = event?.detail?.customTextures;
    if (base?.model && customTextures instanceof Map) base.model.customTextures = customTextures;
    if (!form || !data?.savedMaterials?.textureNames) return;
    const nextForm = houseAppearance(base.model, data.dataset?.appearance, data.savedMaterials,
                                     Number(data.dataset?.seed));
    if (!nextForm) return;
    form = {...form, balls: nextForm.balls, textures: nextForm.textures, paintBalls: nextForm.paintBalls,
      spots: nextForm.spots, polygons: nextForm.polygons};
    redraw();
  };
  (doc.mainDocument ?? doc).addEventListener?.("babyz-textures-changed", onTexturesChanged);
  const layersOf = place => place.getAttribute("data-layers") ?? "";
  // A frame of the high chair's names the ball the chair's tray is drawn after (data-tray-ball,
  // tools/babyz/pose_preview.py TRAY_BALL). Its drawing ends with what follows that ball in a group named after the
  // frame, as a prepared chair frame does, which the playback draws again over the tray. In the same way the place
  // names the ball at which the baby holds a toy (data-held-ball), and the group follows the toy.
  const ballNumber = value => /^\d+$/.test(value) && Number.isSafeInteger(Number(value)) ? Number(value) : null;
  const markup = ({id, picture, held, tray}) => pictureMarkup(picture, {
    dx: -x, dy: -y, clipId: `live-eye-${id}`, lookAtUser: Boolean(gaze?.checked),
    overId: {[tray]: `${id}-over-tray`, [held]: `${id}-over-toy`}});
  const placeCanvases = new WeakMap();
  const groupSkeletons = new WeakMap();
  const snapshotSurfaces = new WeakMap();
  const cloneWrapped = new WeakSet();
  let cloningGroup = false;
  function createCanvasSlot(kind) {
    const layer = doc.createElementNS(SVG, "g");
    layer.setAttribute("data-live-layer", kind);
    layer.setAttribute("pointer-events", "none");
    layer.setAttribute("display", "none");
    const foreign = doc.createElementNS(SVG, "foreignObject");
    foreign.setAttribute("pointer-events", "none");
    foreign.setAttribute("overflow", "visible");
    const canvas = makeCanvas(doc);
    if (canvas.style) {
      Object.assign(canvas.style, {
        display: "block", width: "100%", height: "100%", margin: "0", padding: "0",
        imageRendering: "pixelated", pointerEvents: "none",
      });
    }
    canvas.setAttribute?.("style",
      "display:block;width:100%;height:100%;margin:0;padding:0;image-rendering:pixelated;pointer-events:none");
    if (foreign.append) foreign.append(canvas);
    else foreign.appendChild(canvas);
    if (layer.append) layer.append(foreign);
    else layer.appendChild(foreign);
    return {group: layer, foreign, canvas, context: canvas.getContext("2d"), imageData: null, box: "",
            surface: null, shown: false};
  }
  function paintCanvasSlot(slot, surface) {
    if (!surface || surface.width <= 0 || surface.height <= 0) {
      slot.surface = null;
      slot.shown = false;
      if (slot.group.getAttribute("display") !== "none") slot.group.setAttribute("display", "none");
      return;
    }
    if (slot.surface === surface && slot.shown) return;
    slot.surface = surface;
    const box = `${surface.x},${surface.y},${surface.width},${surface.height}`;
    if (slot.box !== box) {
      slot.box = box;
      slot.foreign.setAttribute("x", String(surface.x));
      slot.foreign.setAttribute("y", String(surface.y));
      slot.foreign.setAttribute("width", String(surface.width));
      slot.foreign.setAttribute("height", String(surface.height));
    }
    blitSurfaceToCanvas(slot.canvas, surface, slot);
    slot.shown = true;
  }
  function syncSlotPlacement(slot, anchor) {
    if (!slot) return;
    const hidden = !slot.shown || !anchor || anchor.getAttribute("display") === "none";
    if (hidden) {
      if (slot.group.getAttribute("display") !== "none") slot.group.setAttribute("display", "none");
      return;
    }
    if (slot.group.getAttribute("display") !== null) slot.group.removeAttribute("display");
    const transform = anchor.getAttribute("transform");
    if (transform !== null) {
      if (slot.group.getAttribute("transform") !== transform) slot.group.setAttribute("transform", transform);
    } else if (slot.group.getAttribute("transform") !== null) {
      slot.group.removeAttribute("transform");
    }
  }
  function appendChildNode(parent, child) {
    if (parent.append) parent.append(child);
    else parent.appendChild(child);
  }
  function clearGroupChildren(node) {
    if (node.replaceChildren) node.replaceChildren();
    else if (Array.isArray(node.children)) node.children.length = 0;
    node.innerHTML = "";
  }
  function makeBoundsSlot(left, top, width, height) {
    const slot = doc.createElementNS(SVG, "g");
    if (width > 0 && height > 0) {
      const box = doc.createElementNS(SVG, "path");
      box.setAttribute("d", `M${left} ${top}h${width}v${height}h-${width}z`);
      box.setAttribute("fill", "none");
      appendChildNode(slot, box);
    }
    return slot;
  }
  function appendSurfacePaths(slot, surface) {
    if (!slot || !surface) return;
    for (const [color, runs] of collectColorRuns(surface, surface.x, surface.y)) {
      const path = doc.createElementNS(SVG, "path");
      path.setAttribute("fill", `#${color.toString(16).padStart(6, "0")}`);
      path.setAttribute("d", runPath(runs));
      appendChildNode(slot, path);
    }
  }
  function installSplitClone(splitNode, group, splitIndex) {
    if (!splitNode?.cloneNode || cloneWrapped.has(splitNode)) return;
    cloneWrapped.add(splitNode);
    const nativeClone = splitNode.cloneNode.bind(splitNode);
    splitNode.cloneNode = function cloneLiveSplit(deep = false) {
      const copy = nativeClone(deep);
      if (cloningGroup) return copy;
      const surfaces = deep ? snapshotSurfaces.get(group) : null;
      if (!surfaces) return copy;
      let current = copy;
      for (let i = splitIndex; i < surfaces.parts.over.length; i++) {
        const part = surfaces.parts.over[i];
        const target = i === splitIndex ? current :
          Array.from(current.children ?? []).find(child => child.id === part.id);
        appendSurfacePaths(target?.firstElementChild ?? target?.children?.[0],
                           {x: part.x, y: part.y, width: part.width, height: part.height, data: part.slice});
        if (target) current = target;
      }
      return copy;
    };
  }
  function updateCanvasGroupSkeleton(group, surfaces) {
    const {x: left, y: top, width, height} = surfaces.whole;
    const overIds = surfaces.parts.over.map(part => part.id);
    const key = `${left},${top},${width},${height}:${overIds.join(",")}`;
    snapshotSurfaces.set(group, surfaces);
    if (groupSkeletons.get(group) !== key) {
      clearGroupChildren(group);
      appendChildNode(group, makeBoundsSlot(left, top, width, height));
      let current = group;
      overIds.forEach((splitId, index) => {
        const splitNode = doc.createElementNS(SVG, "g");
        splitNode.setAttribute("id", splitId);
        appendChildNode(splitNode, makeBoundsSlot(left, top, width, height));
        installSplitClone(splitNode, group, index);
        appendChildNode(current, splitNode);
        current = splitNode;
      });
      groupSkeletons.set(group, key);
    }
    if (group.cloneNode && !cloneWrapped.has(group)) {
      cloneWrapped.add(group);
      const nativeClone = group.cloneNode.bind(group);
      group.cloneNode = function cloneLiveGroup(deep = false) {
        const wasCloning = cloningGroup;
        cloningGroup = true;
        let copy;
        try {
          copy = nativeClone(deep);
        } finally {
          cloningGroup = wasCloning;
        }
        const currentSurfaces = deep ? snapshotSurfaces.get(group) : null;
        if (!currentSurfaces) return copy;
        const {over} = currentSurfaces.parts;
        appendSurfacePaths(copy.firstElementChild ?? copy.children?.[0],
                           over.length ? currentSurfaces.parts.base : currentSurfaces.whole);
        let node = copy;
        for (const part of over) {
          const splitGroup = Array.from(node.children ?? []).find(child => child.id === part.id);
          appendSurfacePaths(splitGroup?.firstElementChild ?? splitGroup?.children?.[0],
                             {x: part.x, y: part.y, width: part.width, height: part.height, data: part.slice});
          if (splitGroup) node = splitGroup;
        }
        return copy;
      };
    }
  }
  function ensurePlaceView(place) {
    if (!placeCanvases.has(place)) {
      const svg = place.ownerSVGElement;
      const mirror = svg.parentNode?.querySelector?.("#mirror-image") ?? null;
      placeCanvases.set(place, {
        svg, mirror, body: createCanvasSlot("body"), tray: null, toy: null,
        mirrorBody: null, mirrorToy: null, traySurface: null, toySurface: null, wholeSurface: null,
      });
    }
    return placeCanvases.get(place);
  }
  function findChildUse(svg, attribute) {
    if (svg.querySelector) return svg.querySelector(`use[${attribute}]`);
    return Array.from(svg.children ?? []).find(node => node.localName === "use" && node.hasAttribute?.(attribute)) ?? null;
  }
  function insertBeforeNode(parent, node, reference) {
    if (reference.previousSibling === node) return;
    if (reference.before) reference.before(node);
    else parent.insertBefore(node, reference);
  }
  function insertAfterNode(parent, node, reference) {
    if (reference.nextSibling === node) return;
    if (reference.after) reference.after(node);
    else parent.insertBefore(node, reference.nextSibling ?? null);
  }
  function syncPlaceCanvases(place) {
    if (!canvasMode || !place) return;
    const view = ensurePlaceView(place);
    const frame = shown.get(place);
    insertBeforeNode(place.parentNode, view.body.group, place);
    syncSlotPlacement(view.body, frame?.picture ? place : null);
    const trayUse = findChildUse(view.svg, "data-baby-over-tray");
    const activeTray = Boolean(frame?.picture && view.traySurface && trayUse &&
      trayUse.getAttribute("href") === `#${frame.id}-over-tray`);
    if (trayUse && (view.tray || activeTray)) {
      view.tray ??= createCanvasSlot("over-tray");
      if (activeTray && view.traySurface) paintCanvasSlot(view.tray, view.traySurface);
      insertAfterNode(trayUse.parentNode, view.tray.group, trayUse);
      syncSlotPlacement(view.tray, activeTray ? trayUse : null);
    } else if (view.tray) {
      syncSlotPlacement(view.tray, null);
    }
    const toyUse = findChildUse(view.svg, "data-baby-over-toy");
    const activeToy = Boolean(frame?.picture && view.toySurface && toyUse &&
      toyUse.getAttribute("href") === `#${frame.id}-over-toy`);
    if (toyUse && (view.toy || activeToy)) {
      view.toy ??= createCanvasSlot("over-toy");
      if (activeToy && view.toySurface) paintCanvasSlot(view.toy, view.toySurface);
      insertAfterNode(toyUse.parentNode, view.toy.group, toyUse);
      syncSlotPlacement(view.toy, activeToy ? toyUse : null);
    } else if (view.toy) {
      syncSlotPlacement(view.toy, null);
    }
    if (view.mirror && view.svg.id) {
      const reflection = Array.from(view.mirror.children ?? []).find(
        node => node.localName === "use" && node.getAttribute("href") === `#${view.svg.id}`);
      if (reflection && frame?.picture && view.wholeSurface) {
        view.mirrorBody ??= createCanvasSlot("mirror-body");
        paintCanvasSlot(view.mirrorBody, view.wholeSurface);
        insertBeforeNode(view.mirror, view.mirrorBody.group, reflection);
        syncSlotPlacement(view.mirrorBody, place);
        if (activeToy && view.toySurface) {
          view.mirrorToy ??= createCanvasSlot("mirror-over-toy");
          paintCanvasSlot(view.mirrorToy, view.toySurface);
          insertAfterNode(view.mirror, view.mirrorToy.group, reflection);
          syncSlotPlacement(view.mirrorToy, toyUse);
        } else if (view.mirrorToy) {
          syncSlotPlacement(view.mirrorToy, null);
        }
      } else {
        syncSlotPlacement(view.mirrorBody, null);
        syncSlotPlacement(view.mirrorToy, null);
      }
    }
  }
  function renderCanvasFrame(frame) {
    const {place, id, group, picture, turn, head, held, tray} = frame;
    const basisText = eyes && group?.dataset.eyeBasis;
    const basis = basisText ? basisText.split(" ").map(row => row.split(",").map(Number)) : null;
    const facing = turn + (head?.[0] ?? 0);
    const lookUser = Boolean(gaze?.checked);
    const aims = picture.irises.map(iris => keptIris(lookUser ? [0, 0] : look.iris(iris.from), iris.half));
    const eyeKey = [
      basis ? Object.values(eyes.lids).join(",") : "",
      facing,
      lookUser ? 1 : 0,
      ...aims.flat(),
    ].join(" ");
    if (frame.eyeKey === eyeKey) {
      syncPlaceCanvases(place);
      return;
    }
    frame.eyeKey = eyeKey;
    const overId = {[tray]: `${id}-over-tray`, [held]: `${id}-over-toy`};
    const surfaces = drawPictureSurfaces(picture, {
      dx: -x, dy: -y, lookAtUser: lookUser,
      gaze: from => lookUser ? [0, 0] : look.iris(from),
      lids: basis ? eyes.lids : null,
      lidColors: basis ? lidColors : null,
      basis, turn: facing, overId,
    });
    frame.surfaces = surfaces;
    updateCanvasGroupSkeleton(group, surfaces);
    const view = ensurePlaceView(place);
    view.wholeSurface = surfaces.whole;
    const trayPart = surfaces.parts.over.find(part => part.id === `${id}-over-tray`) ?? null;
    const toyPart = surfaces.parts.over.find(part => part.id === `${id}-over-toy`) ?? null;
    view.traySurface = trayPart;
    view.toySurface = toyPart;
    paintCanvasSlot(view.body, surfaces.whole);
    if (view.tray) paintCanvasSlot(view.tray, trayPart);
    if (view.toy) paintCanvasSlot(view.toy, toyPart);
    syncPlaceCanvases(place);
  }
  function write(group, turn, layers, head, roll, torsoTurn, armTurn, picture, prepared = null) {
    // The data of a live group from its frame's balls at a turn and a roll of the baby and a turn of its head, with the
    // layers its place names.
    const key = `${dressing} ${turn} ${roll} ${head} ${torsoTurn} ${armTurn} ${layers}`;
    // HitTestForClothes reads the displayed depth order backwards (0x48a1b9–0x48a1e2).
    // A cached or read-ahead pose can have the same coordinates but a different order at ties.
    if (written.get(group) === key) {
      if (picture) group.setAttribute("data-hit-balls", JSON.stringify(picture.balls.map(
        ([ball, bx, by, half]) => [ball, bx - x, by - y, half])));
      return;
    }
    const attributes = prepared
      ? frameAttributesFromProjected(prepared.model, prepared.projected, dressed.origin, form.ballPoints ?? {},
                                     picture?.depthOrder.order)
      : liveFrameAttributes({...dressed, roll, torsoTurn, armTurn}, group.dataset.liveFrame,
                            form.ballPoints, turn, layers, head, picture?.depthOrder.order);
    for (const [name, value] of Object.entries(attributes)) group.setAttribute(name, value);
    written.set(group, key);
  }
  // Draws the irises and the lids of a frame, live or prepared, in the groups of its eyes, on the pixels the groups are
  // clipped to. The markup's circle and clip path stay for a page that draws no lids. They are taken away here: the
  // original draws an iris from pixels as any ball, and a browser ignores a clip path inside a closed element, as the
  // house page's pose view is. The gaze moves an iris from where the frame puts it, and the eye keeps it near its
  // center (keptIris). `drawn` holds what each eye was last drawn from.
  const drawn = new WeakMap();
  function drawEyes(frame) {
    if (canvasMode) {
      if (frame.picture) {
        renderCanvasFrame(frame);
        return;
      }
      syncPlaceCanvases(frame.place);
    }
    const {group, turn, head} = frame;
    const basis = eyes && group?.dataset.eyeBasis;
    if (!basis) return;
    const [up, across] = basis.split(" ").map(row => row.split(",").map(Number));
    for (const eye of group.querySelectorAll("[data-eye]")) {
      const [ball, half] = eye.dataset.eye.split(" ").map(Number), circle = eye.firstElementChild;
      const [x, y] = circle.dataset.eyeCenter.split(",").map(Number);
      const aim = gaze?.checked ? [0, 0] : look.iris(circle.dataset.irisFrom.split(",").map(Number));
      const at = keptIris(aim, half), facing = turn + (head?.[0] ?? 0);
      const key = [...Object.values(eyes.lids), facing, ...at].join(" ");
      if (!drawn.has(eye)) {
        circle.setAttribute("display", "none");
        eye.removeAttribute("clip-path");
        drawn.set(eye, {place: eye.appendChild(doc.createElementNS(SVG, "g")),
                        covers: pathCovers(eye.previousElementSibling.firstElementChild.getAttribute("d"))});
      }
      const last = drawn.get(eye);
      if (last.key === key) continue;
      last.key = key;
      const {iris, lids} = drawnEyes({half, left: ball === Number(lidColors.left), up, across, turn: facing, iris: at},
                                     eyes.lids);
      const ring = Number(circle.getAttribute("stroke-width"));
      const picture = drawEye(half, {x: iris[0], y: iris[1], radius: Number(circle.getAttribute("r")) + ring / 2,
        color: circle.getAttribute("fill"), ring, ringColor: circle.getAttribute("stroke")},
        [[lidColors.skin, lids.lower], [lidColors.upper, lids.upper], [lidColors.skin, lids.side]]);
      last.place.innerHTML = colorPaths(picture, x - half, y - half, null, null, pixel =>
        last.covers(x - half + pixel % picture.width, y - half + Math.trunc(pixel / picture.width)));
    }
  }
  // The lids' channels a frame's lashes are drawn with: none for a form whose appearance has no lashes or a page that
  // draws no lids.
  const lashLids = () => form?.eyelashes && eyes ? Object.values(eyes.lids).join(" ") : "";
  // Draws a live frame from what its record holds, its lashes with the lids as they are now, which the record keeps.
  function paint(frame) {
    const {group, number, turn, roll, layers, head, held, tray, torsoTurn, armTurn} = frame;
    const overBall = tray === null ? held : held === null ? tray : [held, tray];
    frame.lids = lashLids();
    const model = babyFrameModel({...dressed, roll, torsoTurn, armTurn, lids: eyes?.lids}, number, turn, layers, head);
    const projected = projectBallModel(model);
    frame.picture = drawBallModel(model, depthOrder ?? babyDepthOrder(model), overBall, held !== null, projected);
    depthOrder = frame.picture.depthOrder;
    if (canvasMode) frame.eyeKey = null;
    else group.innerHTML = markup(frame);
    return {model, projected};
  }
  function show(place) {
    // The frame name also becomes part of SVG clip and foreground IDs.
    const name = /^#([\w.:-]+)$/.exec(place.getAttribute("href"))?.[1] ?? "";
    const id = name.startsWith(prefix) ? name : prefix + name;
    const turn = Number(place.getAttribute("data-turn") ?? 0);
    const roll = Number(place.getAttribute("data-roll") ?? 0);
    const layers = layersOf(place), last = shown.get(place), group = doc.getElementById(id);
    const held = ballNumber(place.getAttribute("data-held-ball")), tray = ballNumber(group?.dataset.trayBall);
    // A prepared frame exists at turn 0 only with its head ahead, as it was prepared, and no layer is added to it.
    const number = form ? group?.dataset.liveFrame : undefined, head = number === undefined ? null : look.head();
    const torsoTurn = number === undefined ? null : look.torso();
    const armTurn = number === undefined ? null : look.arm();
    if (last?.id === id && last.turn === turn && last.roll === roll && last.layers === layers &&
        String(last.torsoTurn) === String(torsoTurn) && String(last.armTurn) === String(armTurn) &&
        String(last.head) === String(head) && last.dressing === dressing && last.held === held && last.tray === tray) {
      if (canvasMode) syncPlaceCanvases(place);
      return last;
    }
    const frame = {place, id, group, picture: null, turn: 0, roll: 0, layers, head, torsoTurn, armTurn, dressing,
                   held, tray, eyeKey: null, surfaces: null};
    shown.set(place, frame);
    if (number !== undefined) {
      const prepared = paint(Object.assign(frame, {number, turn, roll}));
      write(group, turn, layers, head, roll, torsoTurn, armTurn, frame.picture, prepared);
      // The hand can cross the tray in depth. Tell the playback which pair of <use> goes behind the other,
      // including a pickup that changed data-held-ball after the frame was first shown.
      if (frame.picture.over?.next) {
        const toyFirst = frame.picture.over.ball === held;
        place.dispatchEvent?.(new CustomEvent("babyz-tray-order", {detail: {toyFirst}}));
      }
    }
    drawEyes(frame);
    // All rooms use this baby's same SVG groups. Returning to another room
    // that referenced this group must repaint its turn and hit areas.
    for (const [other, previous] of shown) {
      if (other !== place && previous.group === group) shown.delete(other);
    }
    // A live frame that no place shows any more gives its shapes up, as it is drawn again when it is next shown. The
    // page would otherwise gather about a hundred elements for each of the baby's frames as it plays.
    if (last?.picture && Array.from(shown.values()).every(other => other.group !== last.group)) {
      snapshotSurfaces.delete(last.group);
      groupSkeletons.delete(last.group);
      if (canvasMode) clearGroupChildren(last.group);
      else last.group.innerHTML = "";
    }
    return frame;
  }
  // What a look at a point starts from: where the neck lies in the scene in the frame the place shows, the ball the
  // hand picks the baby up by, and the baby's turn in that frame.
  function sight(place, torsoTarget, armTarget) {
    const frame = shown.get(place), data = frame?.group?.dataset;
    const at = /^translate\((\S+) (\S+)\)$/.exec(place.getAttribute("transform"))?.slice(1).map(Number);
    const point = pair => pair && at ? pair.split(",").map((value, axis) => at[axis] + Number(value)) : null;
    return {neck: point(data?.grabCenter), belly: point(torsoTarget && (data?.bellyBall ?? data?.pillowBall)),
            shoulder: point(armTarget && data?.rightShoulder), turn: frame?.turn ?? 0};
  }
  doc.addEventListener("babyz-baby-look", ({detail}) => look[detail.kind](detail, sight(detail.place)));
  doc.addEventListener("babyz-baby-frame", event => {
    // XBallz::MoveFrameRect works the previous pose out again at the new turn, roll and tilt
    // (VA 0x485102), keeping the layers and head turn it was shown with. A prepared frame lies at turn 0.
    const {place, read} = event.detail;
    if (read !== undefined) {
      const group = doc.getElementById(read);
      if (form && group?.dataset.liveFrame !== undefined) {
        write(group, Number(place.getAttribute("data-turn") ?? 0), layersOf(place), look.head(),
              Number(place.getAttribute("data-roll") ?? 0), look.torso(), look.arm());
      }
      return;
    }
    const {torsoTarget, armTarget} = event.detail;
    look.step(sight(place, torsoTarget, armTarget), torsoTarget, armTarget);
    const last = shown.get(place), now = show(place);
    if (last === now) drawEyes(now);
    if (now.head) event.detail.head = now.head;
    if (last?.number !== undefined && (last.number !== now.number || last.turn !== now.turn || last.roll !== now.roll)) {
      const before = last.torsoTurn || last.armTurn ? {...dressed, torsoTurn: last.torsoTurn, armTurn: last.armTurn} : dressed;
      event.detail.shift = turnShift(before, last.number, last.turn, now.turn, now.number ?? last.number, last.layers,
                                     last.head, last.roll, now.roll);
    }
  });
  // A mutation is delivered before the page draws again, so a frame is in place by the time the page shows it.
  const observer = new MutationObserver(records => {
    if (canvasMode) {
      for (const place of places) {
        if (records.some(record => record.target === place)) syncPlaceCanvases(place);
      }
    }
    // A queued mutation from the previous room must not replace the active
    // drawing. Explicit frame requests still prepare hidden arrivals and cribs.
    const current = currentPlace();
    if (records.some(record => record.target === current)) show(current);
  });
  const placeFilter = canvasMode
    ? ["id", "href", "data-layers", "data-held-ball", "transform", "display"]
    : ["href", "data-layers", "data-held-ball"];
  const partObserver = canvasMode ? new MutationObserver(records => {
    const isLiveLayer = node => node?.getAttribute?.("data-live-layer") || node?.parentNode?.getAttribute?.("data-live-layer");
    if (records.every(record => isLiveLayer(record.target))) return;
    for (const place of places) syncPlaceCanvases(place);
  }) : null;
  const observedMirrors = new WeakSet();
  for (const place of places) {
    observer.observe(place, {attributeFilter: placeFilter});
    if (partObserver) {
      const view = ensurePlaceView(place);
      partObserver.observe(view.svg, {childList: true, subtree: true, attributes: true,
                                      attributeFilter: ["href", "transform", "display"]});
      if (view.mirror && !observedMirrors.has(view.mirror)) {
        observedMirrors.add(view.mirror);
        partObserver.observe(view.mirror, {childList: true});
      }
    }
    if (place === currentPlace()) show(place);
  }
  doc.addEventListener("babyz-baby-clothes", ({detail}) => {
    if (!wardrobe) return;
    const {put, take, need, all, suit} = detail, before = String(wardrobe.state().worn);
    if (put !== undefined) Object.assign(detail, {done: wardrobe.put(put), kind: form.clothing.garments[put]?.kind});
    if (take !== undefined) {
      const taken = wardrobe.take(take, detail.table);
      Object.assign(detail, {done: taken !== null, taken, kind: form.clothing.garments[taken]?.kind});
    }
    if (need) wardrobe.need();
    if (all) detail.removed = wardrobe.takeAll().map(name => ({name, kind: form.clothing.garments[name].kind}));
    if (suit) detail.done = wardrobe.suit();
    Object.assign(detail, {state: wardrobe.state(), balls: wardrobe.balls(), diapered: wardrobe.diapered(),
                           suited: wardrobe.suited()});
    detail.kinds = detail.state.worn.map(name => form.clothing.garments[name].kind);
    if (String(detail.state.worn) === before) return;
    // XBallz::ClothesAddBallzChanged starts the depth order afresh with the new number of balls (VA 0x48480a).
    depthOrder = null;
    redraw();
    doc.dispatchEvent(new CustomEvent("babyz-clothes", {detail: detail.state}));
  });
  doc.addEventListener("babyz-garment-frame", ({detail}) => {
    if (!wardrobe) return;
    const {garment, roll, rotationYZ} = detail;
    detail.frame = toyFrame(doc, {...garmentModel(form, garment), roll, rotationYZ});
  });
  if (wardrobe) doc.dispatchEvent(new Event("babyz-garments-ready"));
  doc.addEventListener("babyz-illness", ({detail}) => {
    if (!form?.spots || (detail.spots ?? "") === spots) return;
    spots = detail.spots ?? "";
    redraw();
  });
  doc.addEventListener("babyz-care-fields", ({detail}) => {
    if (!form?.thinFat || !Number.isInteger(detail?.fatness)) return;
    const next = bodyLevel(detail.fatness);
    if (next === level) return;
    level = next;
    redraw();
  });
  gaze?.addEventListener("change", () => {
    for (const frame of shown.values()) {
      if (!frame.picture) continue;
      if (canvasMode) frame.eyeKey = null;
      else frame.group.innerHTML = markup(frame);
      drawEyes(frame);
    }
  });
  let eyeStepRunning = false;
  function scheduleEyeStep() {
    if (!eyes || disposed || eyeStepRunning) return;
    eyeStepRunning = true;
    clock.setTimeout(function step() {
      if (disposed) {
        eyeStepRunning = false;
        return;
      }
      // A playmate can stay in its own crib or travel while the primary baby stays behind.
      // Its scope follows that playmate's place and only the primary gets babyz-baby-return.
      if (prefix && !doc.visible()) {
        clock.setTimeout(step, 30);
        return;
      }
      const pose = doc.getElementById("room-entry-pose");
      // The cursor alone checks a baby left in the Nursery. Keep the blink countdown and
      // its voice cues where they were until the player returns (babyz/sleep.md#the-crib-and-travel).
      if (!prefix && pose?.dataset?.babyAbsent === "true") {
        eyeStepRunning = false;
        doc.addEventListener("babyz-baby-return", scheduleEyeStep, {once: true});
        return;
      }
      eyes.step();
      const frame = shown.get(pose);
      // Lashes follow the lids, so a live frame with lashes is drawn again, as it was shown, when the lids have moved.
      if (frame?.picture && frame.lids !== lashLids()) paint(frame);
      if (frame) drawEyes(frame);
      clock.setTimeout(step, 30);
    }, 30);
  }
  if (prefix) {
    doc.addEventListener("babyz-dispose-playmate", () => {
      disposed = true;
      (doc.mainDocument ?? doc).removeEventListener?.("babyz-textures-changed", onTexturesChanged);
      observer.disconnect();
      partObserver?.disconnect();
      for (const place of places) {
        const view = placeCanvases.get(place);
        view?.mirrorBody?.group?.remove?.();
        view?.mirrorToy?.group?.remove?.();
      }
      cleanupPlaymateFrames?.();
    }, {once: true});
  } else {
    doc.addEventListener("babyz-rebind-live-baby", ({detail} = {}) => {
      for (const frame of shown.values()) {
        if (!frame.group) continue;
        snapshotSurfaces.delete(frame.group);
        groupSkeletons.delete(frame.group);
        if (canvasMode) clearGroupChildren(frame.group);
        else frame.group.innerHTML = "";
      }
      shown.clear();
      if (canvasMode) {
        for (const place of places) syncPlaceCanvases(place);
      }
      if (detail?.empty || doc.getElementById("room-entry-pose")?.dataset?.babyAbsent === "true") {
        wardrobe = null;
        depthOrder = null;
        spots = "";
        dressing++;
        return;
      }
      form = buildForm();
      publishLayers(doc, form);
      look = createLook(form?.head);
      depthOrder = null;
      wardrobe = buildWardrobe(form);
      level = bodyLevel(Number(care?.dataset?.fatness));
      spots = "";
      dressed = form && appearance();
      [x, y] = computeOrigin(form, dressed);
      dressing++;
      if (wardrobe) doc.dispatchEvent(new Event("babyz-garments-ready"));
      const current = currentPlace();
      if (current && current.dataset?.babyAbsent !== "true") show(current);
      scheduleEyeStep();
    });
  }
  if (!eyes) return;
  eyeData.bothShut = () => eyes.lids.leftClosure === 100 && eyes.lids.rightClosure === 100;
  doc.addEventListener("babyz-baby-eyes", ({detail}) => {
    if (detail.blink) eyes.blink();
    if (detail.fudger === undefined) eyes.ask(detail.expression, detail.tired, detail.now);
    else eyes.aim(detail.fudger, detail.target);
  });
  scheduleEyeStep();
}
