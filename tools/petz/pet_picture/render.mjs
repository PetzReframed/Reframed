// A saved pet drawn outside the game by the editor's preview (port tool, tools/petz/pet_picture): the pet's two LNZ
// definitions and its age and fatness from its file, the breed's resources as the editor reads them
// (editor/preview-model.js createPreviewModels over browser-pet-editor-tool.js createBrowserPetEditorPreview), the
// model the editor draws (individual-model.js individualRenderer, with the editor's view and open eyes), and its frames
// drawn at the game's own size (view scale 1) on a transparent canvas (canvas.mjs), without the shadow the editor
// draws under the pet. Nothing here enlarges a picture: canvas.mjs enlargeRgba is a separate step.
// The ranking of a species' clips (rankClips) reads their raw frames only, so a survey can choose which clips to draw.
import { inspectPetAppearance } from '../../../web/petz/pet-save.js';
import { decodeLnzText, encodeLnzText } from '../../../web/petz/editor/lnz-text.js';
import { lnzSections } from '../../../web/petz/custom-breed-file.js';
import { NATIVE_BASE_BODY_AREAS } from '../../../web/petz/native-lnz-ball-groups.js';
import { individualRenderer } from '../../../web/petz/individual-model.js';
import { projectModel, ballVisibleAtFrame } from '../../../web/petz/renderer.js';
import { eyelidExpressionTargets } from '../../../web/petz/eyelids.js';
import { decodeRawFrameDirectory } from '../../../web/petz/raw-frame-directory.js';
import { decodeRawBallFrame } from '../../../web/petz/raw-frame-data.js';
import { installSoftwareCanvas, SoftwareCanvas, opaqueBounds, cropRgba } from './canvas.mjs';

// The editor's open eyes (visual-editor.js NEUTRAL_EYES with its first expression, "normal") and its view presets, in
// 1/256 of a turn (visual-editor.js viewPresets).
const NEUTRAL_EYES = Object.freeze({ leftClosure: 20, rightClosure: 20, leftSlant: 10, rightSlant: 10 });
export const VIEWS = Object.freeze({ front: 0, 'three-quarter': 32, left: -64, right: 64, back: 128 });
// The clip a pet is drawn in by default, by its skeleton (the engine's species: a bunny has the cat's, a pig the
// dog's): a front-facing sitting pose with a gentle loop, picked by eye from the tool's contact sheets of the test pets
// built by role. The ranking alone put a pose lying on the side first.
export const DEFAULT_CLIPS = Object.freeze({ cat: 63, dog: 412 });
const inRange = value => Math.min(100, Math.max(0, value));
// The numbers at the start of an LNZ row (preview-model.js numbers, server/petz/assets.py numbers).
const numbers = line => {
 const prefix = /^[\s,\d.+-]+/.exec(line);
 return prefix ? Array.from(prefix[0].matchAll(/[-+]?(?:\d+(?:\.\d*)?|\.\d+)/g), match => Number(match[0])) : [];
};

// What the drawing reads of a pet file: the strict inspection the editor opens a file with (saved needs outside 0 to
// 100 are reported, not refused), the two definitions as the editor decodes them, the saved age and fatness as saved.
export function petAppearance(bytes) {
 const inspection = inspectPetAppearance(bytes, { needs: 'report' });
 const definition = stage => { const { offset, byteLength } = inspection.appearance[stage]; return decodeLnzText(bytes.subarray(offset, offset + byteLength)); };
 const need = name => inspection.biorhythms.find(item => item.name === name).value;
 return { breedName: inspection.breedName, species: inspection.species, ageBand: inspection.ageBand,
  adult: definition('adult'), juvenile: definition('juvenile'), age: need('Age'), fatness: need('Fatness') };
}

// The editor's source of breed resources (browser-pet-editor-options.js preview) over a reader made by
// createBrowserPetEditorPreview: no request lists the breeds, a request reads copies of one breed's resources.
export function previewSource(reader) {
 return request => {
  if (request === undefined) return { ready: true, breeds: reader.breeds() };
  const answer = reader.read(request.breed, request);
  return answer ? { ready: true, ...answer } : { ready: true, refused: { code: 'breed', args: {} } };
 };
}

// The breed row of a pet, chosen as the editor chooses it: the breed whose file has the pet's breed name, of its species.
export function breedRow(reader, { breedName, species }) {
 const name = String(breedName).toLowerCase();
 return reader.breeds().find(row => row.species === species && row.name.toLowerCase() === name) ?? null;
}

// One clip of the pet's look, as the editor loads it (createPreviewModels load). Its coat tiles are ImageData, which
// the software canvas provides in Node.
export function loadClip({ models, breed, appearance, clip }) {
 installSoftwareCanvas();
 return models.load({ breed, adult: appearance.adult, juvenile: appearance.juvenile, animation: clip });
}

// [Key Balls] as server/petz/assets.py _key_ball_references reads them: the master's rows, replaced by the definition's
// when it has the section; the first number of each row is a base ball, or negative for none.
function keyBalls(master, definition, count, slots) {
 let references = slots.map(() => -1);
 for (const sections of [master, definition]) {
  const rows = sections.get('key balls');
  if (!rows) continue;
  references = slots.map(row => {
   if (rows.length <= row) return -1;
   const value = numbers(rows[row])[0];
   if (!Number.isInteger(value) || value < -(2 ** 31) || value >= count) throw Error('A [Key Balls] row is neither a base ball nor a negative none.');
   return value;
  });
 }
 return references;
}
// The head's members as server/petz/assets.py head_rotation_specs finds them: the base head balls, each added ball of a
// head body area (its own column, else its parent's; a head ball added takes the area of the last line neighbour of
// another area, lines read from the last), and the whisker ends.
function headMembers(base, definition) {
 const count = base.baseBallCount, categories = [...NATIVE_BASE_BODY_AREAS[base.species]];
 (definition.get('add ball') ?? []).forEach((line, index) => {
  const values = numbers(line), area = values[11], parent = base.attachments.balls[index]?.parent;
  if (values.length < 13 || !Number.isInteger(area) || area < 0 || area > 20) throw Error('An added ball of the head needs a body area from 0 to 20.');
  if (!Number.isInteger(parent) || parent < 0 || parent >= count + index) throw Error('An added ball of the head needs an earlier parent ball.');
  categories.push(area || categories[parent]);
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
 const members = new Set(base.head.balls);
 for (let ball = count; ball < categories.length; ball++) if ([8, 11, 12, 14, 15, 16, 17, 18, 20].includes(categories[ball])) members.add(ball);
 for (const { end } of [...base.whiskers, ...base.attachments.whiskers]) members.add(end);
 return [...members].sort((a, b) => a - b);
}
// What the game's draw order and depth shading read of a pet, and the editor's model leaves out because the editor
// turns neither pass on (preview-model.js): its key balls and, for the order, the head's members, read from the same rows
// as the server's individual model reads them (depth_order_specs, shading_specs, head_rotation_specs). master: the
// species' master definition's bytes, or null for a breed that names none.
export function nativePassSpecs(base, appearance, master) {
 const masterSections = master ? lnzSections(master) : new Map(), definition = lnzSections(encodeLnzText(appearance.adult));
 const count = base.baseBallCount, order = keyBalls(masterSections, definition, count, [0, 3, 6, 4, 5]), neck = keyBalls(masterSections, definition, count, [2])[0];
 return { depthOrder: { headBall: order[0], mouthBalls: order.slice(1) },
  shading: { referenceBalls: keyBalls(masterSections, definition, count, [1, 8]) },
  headRotation: { pivot: neck >= 0 ? neck : null, balls: headMembers(base, definition) } };
}

// The renderer of a loaded clip, as the editor makes it (visual-editor.js makeRenderer): a copy of the loaded model, the
// saved age and fatness at the nearest of 0 and 100, open eyes, the view as an actor rotation (yaw in 1/256 of a turn).
// furSeed: the same seed gives the same fur (individual-model.js); null takes the page's shared fur, as the editor does.
// depthOrder, shading: the game's draw order (texture-body.js prepareNativeDepthOrder) and depth shading
// (prepareNativeShading), which the editor leaves off; either needs master, the species' master definition (or null).
export function clipRenderer(loaded, appearance, { yaw = 0, furSeed = 1, depthOrder = false, shading = false, master = null } = {}) {
 if (!Number.isInteger(yaw) || yaw < -128 || yaw > 128) throw RangeError('A view is a turn of -128 to 128 (1/256 of a turn).');
 const base = depthOrder || shading ? { ...loaded.base, ...nativePassSpecs(loaded.base, appearance, master) } : { ...loaded.base };
 return individualRenderer(base, loaded.pixels, inRange(appearance.age), inRange(appearance.fatness), null,
  { eyelids: eyelidExpressionTargets(NEUTRAL_EYES, 'normal'), actorRotation: { yaw, pitch: 0, roll: 0, tilt: 0 }, furSeed,
   depthOrder, shading, textureSources: shading ? loaded.textureSources : null });
}

// A frame's bounds as renderer.js drawModel measures them (visual-editor.js frameBounds), with the top as well.
export function frameBallBounds(model, frame) {
 const radii = model.frameRadii?.[frame];
 let left = Infinity, right = -Infinity, top = Infinity, bottom = -Infinity;
 for (const point of projectModel(model, 0, 0, 1, frame)) {
  if (!ballVisibleAtFrame(model, point.index, frame)) continue;
  const radius = radii?.[point.index] ?? model.balls[point.index].radius;
  left = Math.min(left, point.x - radius); right = Math.max(right, point.x + radius);
  top = Math.min(top, point.y - radius); bottom = Math.max(bottom, point.y + radius);
 }
 return { left, right, top, bottom };
}

// How much of a drawn frame's balls is drawn: of the pixels in the core of every ball the preview draws as a ball (not
// a whisker's tip, which its whisker stands for, nor an iris, which the eye pass draws inside its eye), the share that
// is not transparent. A ball of radius r at (x, y) covers the disc of radius r - 1/2 about (x - 1/2, y - 1/2), each
// row moved sideways by at most half its fuzz, rounded up (ball-surface.js nativeBallSize, NativeFuzzLookup and
// rasterNativeBall). Its core is the disc of radius r - 1 - that half about the same point, which the ball's pixels
// cover however its rows move: a pet drawn whole has a coverage of 1, one whose coat drew nothing a small one.
// data: the canvas's RGBA, width x height; (x0, y0): where the frame's origin lands on it.
export function frameCoverage(model, frame, data, width, height, x0, y0) {
 const radii = model.frameRadii?.[frame], irises = new Set([model.eyes?.left?.iris, model.eyes?.right?.iris]);
 const core = new Uint8Array(width * height);
 for (const point of projectModel(model, 0, 0, 1, frame)) {
  const ball = model.balls[point.index];
  if (!ballVisibleAtFrame(model, point.index, frame) || ball.whiskerTip || irises.has(point.index)) continue;
  const r = (radii?.[point.index] ?? ball.radius) - 1 - Math.ceil(Math.min(7, Math.max(0, ball.fuzz)) / 2);
  if (r <= 0) continue;
  // A pixel is in the core when its centre (px + 1/2, py + 1/2) is within r of (x - 1/2, y - 1/2).
  const cx = x0 + point.x - 1, cy = y0 + point.y - 1;
  for (let y = Math.max(0, Math.ceil(cy - r)); y <= Math.min(height - 1, Math.floor(cy + r)); y++) {
   const half = Math.sqrt(r * r - (y - cy) ** 2), row = y * width;
   core.fill(1, row + Math.max(0, Math.ceil(cx - half)), row + Math.min(width - 1, Math.floor(cx + half)) + 1);
  }
 }
 let total = 0, drawn = 0;
 for (let pixel = 0; pixel < core.length; pixel++) {
  if (!core[pixel]) continue;
  total++;
  if (data[pixel * 4 + 3]) drawn++;
 }
 return total ? drawn / total : 0;
}

// The frames at view scale 1, in one framing for all of them (the editor keeps one for a clip), each on a transparent
// canvas, cropped to the box of every pixel any of them drew. drawModel centres a frame on its own bounds, so the draw
// origin of each frame is moved by the difference: every ball lands at the same place it has in the clip's box.
// Answers {width, height, frames: [RGBA], times: [ms a frame], coverage: [a frame's frameCoverage], ballBounds,
// clipped, fills, clips}: clipped when a drawn pixel touched the canvas edge (the margin was too small), fills and
// clips what the software canvas skipped.
export function drawFrames(renderer, frames, { margin = 64 } = {}) {
 installSoftwareCanvas();
 const model = renderer.model, bounds = frames.map(frame => frameBallBounds(model, frame));
 if (!frames.length || bounds.some(box => !Number.isFinite(box.left + box.right + box.top + box.bottom))) {
  throw Error('Every frame drawn needs a visible ball.');
 }
 const left = Math.min(...bounds.map(box => box.left)), right = Math.max(...bounds.map(box => box.right));
 const top = Math.min(...bounds.map(box => box.top)), bottom = Math.max(...bounds.map(box => box.bottom));
 const width = Math.ceil(right - left) + 2 * margin, height = Math.ceil(bottom - top) + 2 * margin;
 const canvas = new SoftwareCanvas(width, height), context = canvas.getContext('2d');
 const drawn = [], times = [], coverage = [];
 frames.forEach((frame, index) => {
  const box = bounds[index], start = performance.now();
  renderer.draw(context, frame, true, { x: margin - left + (box.left + box.right) / 2, y: margin - top + box.bottom, angle: 0, viewScale: 1 });
  times.push(performance.now() - start);
  drawn.push(canvas.data.slice());
  coverage.push(frameCoverage(model, frame, canvas.data, width, height, margin - left, margin - top));
 });
 let box = null;
 for (const data of drawn) {
  const own = opaqueBounds(data, width, height);
  if (own) box = box ? { left: Math.min(box.left, own.left), top: Math.min(box.top, own.top), right: Math.max(box.right, own.right), bottom: Math.max(box.bottom, own.bottom) } : own;
 }
 if (!box) throw Error('The frames drew no pixel.');
 const clipped = box.left === 0 || box.top === 0 || box.right === width || box.bottom === height;
 if (clipped && margin < 256) return drawFrames(renderer, frames, { margin: 256 });
 return { width: box.right - box.left, height: box.bottom - box.top, frames: drawn.map(data => cropRgba(data, width, box)), times,
  coverage, ballBounds: { width: right - left, height: bottom - top }, clipped,
  fills: context.skipped.fill, clips: context.skipped.clip };
}

// A species' resource read through the reader of one of its breeds: the species library's copy (the second module).
export function speciesResource(reader, breed) {
 return (type, name) => reader.read(breed.id, { resources: [{ type, name }] })?.resources[0]?.bytes[1] ?? null;
}

const hundredths = value => Math.round(value * 100) / 100;
// The species' clips ranked as idle loops from their raw frames alone (BHD and each BDT group, before any breed shapes
// them): frames; loop, the mean distance of a ball between the last frame and the first; step, the mean distance a
// ball moves from one frame to the next; amplitude, the largest mean distance from the first frame; closure, loop / step
// (about 1 or less for a clip whose last frame leads back to its first); aspect, the height of the first frame's
// skeleton over its width in the front view (a sitting pet is taller than wide, one lying down wider). The raw frames
// carry no glue, so a walk ranks as if in place. read(type, name) answers a resource's bytes or null.
export function rankClips(read, species) {
 const kind = species.toUpperCase(), directory = decodeRawFrameDirectory(read('BHD', kind)), count = directory.ballCount;
 return directory.groups.map((offsets, clip) => {
  if (!offsets.length) return { clip, frames: 0 };
  const bytes = read('BDT', `${kind}${clip}`);
  if (!bytes) return { clip, frames: offsets.length, missing: true };
  const points = offsets.map(offset => decodeRawBallFrame(bytes, offset, count).points), n = points.length;
  const mean = (a, b) => { let sum = 0; for (let i = 0; i < count; i++) { const p = points[a][i], q = points[b][i]; sum += Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]); } return sum / count; };
  let step = 0, amplitude = 0;
  for (let frame = 1; frame < n; frame++) { step += mean(frame, frame - 1); amplitude = Math.max(amplitude, mean(frame, 0)); }
  step = n > 1 ? step / (n - 1) : 0;
  const loop = n > 1 ? mean(n - 1, 0) : 0, xs = points[0].map(point => point[0]), ys = points[0].map(point => point[1]);
  const aspect = (Math.max(...ys) - Math.min(...ys)) / Math.max(1, Math.max(...xs) - Math.min(...xs));
  return { clip, frames: n, loop: hundredths(loop), step: hundredths(step), amplitude: hundredths(amplitude),
   closure: n > 1 ? hundredths(loop / Math.max(step, .5)) : 0, aspect: hundredths(aspect) };
 });
}

// The first clips to look at for an idle loop: of a length a short loop has, moving a little but not much, coming back
// to their first frame; poses taller than wide first, then the gentlest. The thresholds are a first guess for a survey,
// not a rule of the game.
export const SHORTLIST = Object.freeze({ count: 24, minFrames: 8, maxFrames: 80, minAmplitude: 1, maxAmplitude: 25, maxClosure: 1.5 });
export function shortlistClips(ranking, rule = {}) {
 const r = { ...SHORTLIST, ...rule };
 return ranking.filter(row => row.frames >= r.minFrames && row.frames <= r.maxFrames && !row.missing &&
   row.amplitude >= r.minAmplitude && row.amplitude <= r.maxAmplitude && row.closure <= r.maxClosure)
  .sort((a, b) => (b.aspect >= 1) - (a.aspect >= 1) || a.amplitude - b.amplitude || a.closure - b.closure || a.clip - b.clip)
  .slice(0, r.count).map(row => row.clip);
}
