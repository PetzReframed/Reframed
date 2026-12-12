// A saved pet drawn outside the game by the editor's preview (port tool, tools/petz/pet_picture): the pet's two LNZ
// definitions and its age and fatness from its file, the breed's resources as the editor reads them
// (editor/preview-model.js createPreviewModels over browser-pet-editor-tool.js createBrowserPetEditorPreview), the
// model the editor draws (individual-model.js individualRenderer), and its frames drawn at the game's own size (view
// scale 1) on a transparent canvas (canvas.mjs), without the shadow the editor draws under the pet. Nothing here
// enlarges a picture: canvas.mjs enlargeRgba is a separate step.
// The pet is posed as in the portrait the game takes of it (native-pet-picture.js): its head shot (headShot), standing
// in three-quarter view with its head turned to the viewer. A view (VIEWS) poses it as the editor does instead.
// The ranking of a species' clips (rankClips) reads their raw frames only, so a survey can choose which clips to draw.
import { inspectPetAppearance } from '../../../web/petz/pet-save.js';
import { decodeLnzText, encodeLnzText } from '../../../web/petz/editor/lnz-text.js';
import { lnzSections } from '../../../web/petz/custom-breed-file.js';
import { NATIVE_BASE_BODY_AREAS } from '../../../web/petz/native-lnz-ball-groups.js';
import { individualRenderer } from '../../../web/petz/individual-model.js';
import { projectModel, ballVisibleAtFrame } from '../../../web/shared/renderer.js';
import { eyelidExpressionTargets, blinkTrace } from '../../../web/petz/eyelids.js';
import { decodeRawFrameDirectory } from '../../../web/petz/raw-frame-directory.js';
import { decodeRawBallFrame } from '../../../web/petz/raw-frame-data.js';
import { installSoftwareCanvas, SoftwareCanvas, opaqueBounds, cropRgba } from './canvas.mjs';

// The editor's open eyes (visual-editor.js NEUTRAL_EYES with its first expression, "normal") and its view presets, in
// 1/256 of a turn (visual-editor.js viewPresets).
const NEUTRAL_EYES = Object.freeze({ leftClosure: 20, rightClosure: 20, leftSlant: 10, rightSlant: 10 });
export const VIEWS = Object.freeze({ front: 0, 'three-quarter': 32, left: -64, right: 64, back: 128 });
// The head shot of a pet whose definition has none (the Bunny's definitions have none), by its skeleton: the shipped
// Calico's for a cat's, the German Shepherd's for a dog's. Most shipped breeds of each skeleton have these turns: the
// standing frame 0, the body turned 51/256 of a turn and the head turned back by 51. Rows as [Head Shot] writes them.
const SPECIES_HEAD_SHOTS = Object.freeze({
 cat: Object.freeze(['0', '51', '0', '0', '-51', '0', '0', '29 29', '17 17', '0 0']),
 dog: Object.freeze(['0', '51', '0', '3', '-51', '5', '8', '35 35', '23 23', '0 0']),
});
// The clip a pet's animation is drawn in by default, by its skeleton (a bunny has the cat's, a pig the dog's): a cat's
// stretch (the head dips, the eyes close and the tail sweeps back, so the whole body moves, on a bunny too) and a dog's
// tail wag, the paws still, each starting and ending in the standing frame 0 the head shots
// name. Taken from the standing ranking of the raw frames (rankClips, shortlistClips); the survey's sheets show the
// other candidates.
export const DEFAULT_ANIMATIONS = Object.freeze({ cat: 91, dog: 427 });
// What the headless draw takes of one pet, so that a crafted file cannot hold a drawing for long: its balls within
// maxSide x maxSide pixels at the game's size, and in one frame at most pixelBudget pixels composed (drawFrames,
// canvas.mjs drawImage), both well beyond what a pet of the game needs.
export const DRAW_LIMITS = Object.freeze({ maxSide: 512, pixelBudget: 2000000 });
const inRange = value => Math.min(100, Math.max(0, value));
// An angle in 1/256 of a turn as the same angle from -128 to 127.
const turn = value => ((value + 128) % 256 + 256) % 256 - 128;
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

// The pose of the portrait the game takes of a pet (native-pet-picture.js): its adult definition's [Head Shot], read as
// the game reads it (native-lnz-loading.js loadHeadShot), else the head shot of its skeleton (SPECIES_HEAD_SHOTS). The
// rows: a frame of the species' animations, the body's three angles, the head's three, the eyelids' heights and tilts
// (right, then left) and the eyes' target. The body's angles are the actor's yaw, pitch and roll (the pose's +40, +48
// and +44, native-ballz-pen.js), the head's the look state's head angles (+54, +58, +5c), the eyelids its closures
// (+70, +74) and slants (+64, +60), the target its gaze (+80, +84, texture-body.js readNativeLookState). Angles are in
// 1/256 of a turn.
export function headShot(appearance) {
 const own = lnzSections(encodeLnzText(appearance.adult)).get('head shot') ?? null;
 const rows = own ?? SPECIES_HEAD_SHOTS[appearance.species];
 const row = (index, count) => {
  const values = numbers(rows[index] ?? '').slice(0, count);
  if (values.length !== count || !values.every(Number.isInteger)) throw Error(`Row ${index + 1} of a [Head Shot] needs ${count} whole number${count > 1 ? 's' : ''}.`);
  return values;
 };
 const [frame] = row(0, 1), body = [1, 2, 3].map(index => turn(row(index, 1)[0])), head = [4, 5, 6].map(index => turn(row(index, 1)[0]));
 const [rightClosure, leftClosure] = row(7, 2), [rightSlant, leftSlant] = row(8, 2), [x, y] = row(9, 2);
 return { source: own ? 'definition' : 'species', frame, actorRotation: { yaw: body[0], pitch: body[1], roll: body[2], tilt: 0 },
  headRotation: head, eyelids: { leftClosure, rightClosure, leftSlant, rightSlant }, gaze: x || y ? { mode: 1, x, y } : null };
}

// Where a frame of a species' animations is: its clip (the BHD's group) and its place there. read(type, name) answers
// a species resource's bytes.
export function frameClip(read, species, frame) {
 const ends = decodeRawFrameDirectory(read('BHD', species.toUpperCase())).groupEnds, clip = ends.findIndex(end => frame < end);
 if (!Number.isInteger(frame) || frame < 0 || clip < 0) throw RangeError(`The ${species}'s animations have no frame ${frame}.`);
 return { clip, frame: frame - (clip ? ends[clip - 1] : 0) };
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
// What the game's draw order, depth shading and head turn read of a pet, and the editor's model leaves out because the
// editor turns none of them on (preview-model.js): its key balls and the head's members (the neck, key ball 2, is the
// pivot of the head's turn), read from the same rows as the server's individual model reads them (depth_order_specs,
// shading_specs, head_rotation_specs). master: the species' master definition's bytes, or null for a breed that names
// none.
export function nativePassSpecs(base, appearance, master) {
 const masterSections = master ? lnzSections(master) : new Map(), definition = lnzSections(encodeLnzText(appearance.adult));
 const count = base.baseBallCount, order = keyBalls(masterSections, definition, count, [0, 3, 6, 4, 5]), neck = keyBalls(masterSections, definition, count, [2])[0];
 return { depthOrder: { headBall: order[0], mouthBalls: order.slice(1) },
  shading: { referenceBalls: keyBalls(masterSections, definition, count, [1, 8]) },
  headRotation: { pivot: neck >= 0 ? neck : null, balls: headMembers(base, definition) } };
}

// The renderer of a loaded clip, as the editor makes it (visual-editor.js makeRenderer): a copy of the loaded model and
// the saved age and fatness at the nearest of 0 and 100, posed by pose, a head shot (headShot: the body's angles as the
// actor's rotation, the head turned about the neck by the head's, its eyelids and eye target), or else by yaw, a view
// from -128 to 128 (1/256 of a turn) with the editor's open eyes. blink: the frame of the clip at which the eyes close
// once as the game blinks them (eyelids.js blinkTrace: shut for three updates), or null.
// furSeed: the same seed gives the same fur (individual-model.js); null takes the page's shared fur, as the editor does.
// depthOrder, shading: the game's draw order (texture-body.js prepareNativeDepthOrder) and depth shading
// (prepareNativeShading), which the editor leaves off. These and the head's turn read the key balls and the head's
// members (nativePassSpecs) of the definition, else of master, the species' master definition (or null).
export function clipRenderer(loaded, appearance, { pose = null, yaw = 0, blink = null, furSeed = 1, depthOrder = false, shading = false, master = null } = {}) {
 if (pose === null && (!Number.isInteger(yaw) || yaw < -128 || yaw > 128)) throw RangeError('A view is a turn of -128 to 128 (1/256 of a turn).');
 const base = pose || depthOrder || shading ? { ...loaded.base, ...nativePassSpecs(loaded.base, appearance, master) } : { ...loaded.base };
 if (pose && base.headRotation.pivot === null) throw Error('The head shot turns the head about the neck, and the pet names no neck ([Key Balls]).');
 const eyes = pose?.eyelids ?? eyelidExpressionTargets(NEUTRAL_EYES, 'normal');
 const eyelids = blink === null ? eyes
  : blinkTrace(eyes, base.frames.length, { initialCountdown: blink, closeSample: 0, reopenSample: 0 }).map(row => row.eyes);
 return individualRenderer(base, loaded.pixels, inRange(appearance.age), inRange(appearance.fatness), null,
  { eyelids, gaze: pose?.gaze ?? null, actorRotation: pose?.actorRotation ?? { yaw, pitch: 0, roll: 0, tilt: 0 },
   headRotation: pose?.headRotation ?? null, furSeed, depthOrder, shading, textureSources: shading ? loaded.textureSources : null });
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
// Answers {width, height, frames: [RGBA], origin, times: [ms a frame], coverage: [a frame's frameCoverage], ballBounds,
// clipped, fills, clips}: origin, where the pictures' top left pixel is in the pet's own coordinates at view scale 1
// (the same for every clip of a pet in one pose, so that pictures of several clips can share one framing); clipped
// when a drawn pixel touched the canvas edge (the margin was too small); fills and clips what the software canvas
// skipped. Beyond DRAW_LIMITS the drawing stops with an error of code 'limits'.
export function drawFrames(renderer, frames, { margin = 64, maxSide = DRAW_LIMITS.maxSide, pixelBudget = DRAW_LIMITS.pixelBudget } = {}) {
 installSoftwareCanvas();
 const model = renderer.model, bounds = frames.map(frame => frameBallBounds(model, frame));
 if (!frames.length || bounds.some(box => !Number.isFinite(box.left + box.right + box.top + box.bottom))) {
  throw Error('Every frame drawn needs a visible ball.');
 }
 const left = Math.min(...bounds.map(box => box.left)), right = Math.max(...bounds.map(box => box.right));
 const top = Math.min(...bounds.map(box => box.top)), bottom = Math.max(...bounds.map(box => box.bottom));
 if (right - left > maxSide || bottom - top > maxSide) {
  throw Object.assign(RangeError(`The pet's balls reach beyond ${maxSide} x ${maxSide} pixels.`), { code: 'limits' });
 }
 const width = Math.ceil(right - left) + 2 * margin, height = Math.ceil(bottom - top) + 2 * margin;
 const canvas = new SoftwareCanvas(width, height), context = canvas.getContext('2d');
 const drawn = [], times = [], coverage = [];
 frames.forEach((frame, index) => {
  const box = bounds[index], start = performance.now();
  context.area = 0;
  context.budget = pixelBudget;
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
 if (clipped && margin < 256) return drawFrames(renderer, frames, { margin: 256, maxSide, pixelBudget });
 return { width: box.right - box.left, height: box.bottom - box.top, frames: drawn.map(data => cropRgba(data, width, box)),
  origin: { x: Math.round(box.left - margin + left), y: Math.round(box.top - margin + top) }, times,
  coverage, ballBounds: { width: right - left, height: bottom - top }, clipped,
  fills: context.skipped.fill, clips: context.skipped.clip };
}

// A species' resource read through the reader of one of its breeds: the species library's copy (the second module).
export function speciesResource(reader, breed) {
 return (type, name) => reader.read(breed.id, { resources: [{ type, name }] })?.resources[0]?.bytes[1] ?? null;
}

const hundredths = value => Math.round(value * 100) / 100;
// The parts of a skeleton the ranking follows, by the native body areas of its balls (native-lnz-ball-groups.js): the
// torso, the head (head, ears, jowls and brows), the tail and the paws (the hands, areas 4 and 5, and the feet, 6 and 7).
const PARTS = Object.freeze({ torso: [1], head: [8, 11, 12, 15, 17, 18], tail: [13], paws: [4, 5, 6, 7] });
// Whether a raw frame stands on all four legs, y growing downward: every paw (the lowest ball of each of the four hand
// and foot areas) within 10 units of the ground line (the lowest of them), and the torso level and carried high (its
// height at most half its length, which runs along z in the front view, and its lowest ball at least half its length
// above the ground). A sitting pet holds its torso upright, a lying one has it on the ground.
function standingFrame(points, areas) {
 const paws = new Map([[4, -Infinity], [5, -Infinity], [6, -Infinity], [7, -Infinity]]);
 let ground = -Infinity, top = Infinity, bottom = -Infinity, near = Infinity, far = -Infinity;
 points.forEach(([, y, z], ball) => {
  const area = areas[ball];
  if (paws.has(area)) { paws.set(area, Math.max(paws.get(area), y)); ground = Math.max(ground, y); }
  if (area === 1) { top = Math.min(top, y); bottom = Math.max(bottom, y); near = Math.min(near, z); far = Math.max(far, z); }
 });
 const length = far - near;
 return [...paws.values()].every(y => ground - y <= 10) && 2 * (bottom - top) <= length && 2 * (ground - bottom) >= length;
}

// The species' clips ranked from their raw frames alone (BHD and each BDT group, before any breed shapes them), as the
// animation of a standing pet: frames; loop, the mean distance of a ball between the last frame and the first; step,
// the mean distance a ball moves from one frame to the next; closure, loop / step (about 1 or less for a clip whose last
// frame leads back to its first); standing, whether its first and last frames stand on all four legs (standingFrame);
// start and end, the mean distance of a ball in its first and in its last frame from the standing frame reference (a
// frame of the species' animations, the head shots' frame 0); tail and head, the largest mean distance a ball of the
// tail or the head moves from its place in the first frame, measured from the torso's centre so that only the part's
// own motion counts; paws, the same for the paws measured as they stand (a step moves them); body, the farthest the
// torso's centre moves. In raw units. The raw frames carry no glue, so a walk ranks as if in place. read(type, name)
// answers a resource's bytes or null.
export function rankClips(read, species, { reference = 0 } = {}) {
 const kind = species.toUpperCase(), directory = decodeRawFrameDirectory(read('BHD', kind)), count = directory.ballCount;
 const areas = NATIVE_BASE_BODY_AREAS[species];
 const members = Object.fromEntries(Object.entries(PARTS).map(([part, list]) => [part, areas.flatMap((area, ball) => list.includes(area) ? [ball] : [])]));
 const framesOf = clip => {
  const bytes = read('BDT', `${kind}${clip}`);
  return bytes ? directory.groups[clip].map(offset => decodeRawBallFrame(bytes, offset, count).points) : null;
 };
 const at = frameClip(read, species, reference), stance = framesOf(at.clip)[at.frame];
 const distance = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);
 const mean = (a, b) => { let sum = 0; for (let ball = 0; ball < count; ball++) sum += distance(a[ball], b[ball]); return sum / count; };
 const centre = points => [0, 1, 2].map(axis => members.torso.reduce((sum, ball) => sum + points[ball][axis], 0) / members.torso.length);
 return directory.groups.map((offsets, clip) => {
  if (!offsets.length) return { clip, frames: 0 };
  const points = framesOf(clip);
  if (!points) return { clip, frames: offsets.length, missing: true };
  const n = points.length, first = points[0], origin = centre(first), motion = { tail: 0, head: 0, paws: 0 };
  let step = 0, body = 0;
  for (let frame = 1; frame < n; frame++) {
   step += mean(points[frame], points[frame - 1]);
   const shift = centre(points[frame]).map((value, axis) => value - origin[axis]);
   body = Math.max(body, Math.hypot(...shift));
   for (const part of ['tail', 'head', 'paws']) {
    const carried = part === 'paws' ? [0, 0, 0] : shift;
    const moved = members[part].reduce((sum, ball) => sum + distance(points[frame][ball].map((value, axis) => value - carried[axis]), first[ball]), 0);
    motion[part] = Math.max(motion[part], moved / members[part].length);
   }
  }
  step = n > 1 ? step / (n - 1) : 0;
  const loop = n > 1 ? mean(points[n - 1], first) : 0;
  return { clip, frames: n, loop: hundredths(loop), step: hundredths(step), closure: n > 1 ? hundredths(loop / Math.max(step, .5)) : 0,
   standing: standingFrame(first, areas) && standingFrame(points[n - 1], areas), start: hundredths(mean(first, stance)),
   end: hundredths(mean(points[n - 1], stance)), tail: hundredths(motion.tail), head: hundredths(motion.head),
   paws: hundredths(motion.paws), body: hundredths(body) };
 });
}

// The first clips to look at for the animation of a standing pet: of a length a short loop has, coming back to its
// first frame, starting and ending standing near the standing frame, its paws and torso staying in place and its tail
// or head moving clearly; the liveliest first. The thresholds, in raw units, are a first guess for a survey, not a rule
// of the game.
export const SHORTLIST = Object.freeze({ count: 24, minFrames: 8, maxFrames: 80, maxClosure: 1.5, maxStart: 10, maxPaws: 10,
 maxBody: 45, minMotion: 60 });
export function shortlistClips(ranking, rule = {}) {
 const r = { ...SHORTLIST, ...rule };
 return ranking.filter(row => !row.missing && row.standing && row.frames >= r.minFrames && row.frames <= r.maxFrames &&
   row.closure <= r.maxClosure && row.start <= r.maxStart && row.paws <= r.maxPaws && row.body <= r.maxBody &&
   row.tail + row.head >= r.minMotion)
  .sort((a, b) => b.tail + b.head - (a.tail + a.head) || a.closure - b.closure || a.clip - b.clip)
  .slice(0, r.count).map(row => row.clip);
}

// The rule for an animation that may follow a pet's still in a post (set.mjs drawSet), over rankClips' measures in raw
// units (a quarter to three quarters of a pixel a unit at the game's size, by the pet's scale and age):
// - standing on four legs in its first and its last frame;
// - start and end at most 10 from the head shot's standing frame, a few pixels: the first frame follows the still and
//   the last leads back to the first without a visible jump;
// - in place: paws at most 30, still or stepping where they stand (a walk moves them by 100 and more), and the torso's
//   centre at most 45 from where it starts;
// - motion that shows: the tail's, the head's or the body's at least 40;
// - 16 to 80 frames, 0.8 to 4 seconds at the game's 20 updates a second. A shorter clip reads as a twitch (the cat
//   skeleton's 427: 6 frames of the head alone); a longer one makes a slow loop and a large file.
export const COMPATIBLE = Object.freeze({ minFrames: 16, maxFrames: 80, maxStart: 10, maxEnd: 10, maxPaws: 30, maxBody: 45,
 minMotion: 40 });
export function compatibleClips(ranking, rule = {}) {
 const r = { ...COMPATIBLE, ...rule };
 return ranking.filter(row => !row.missing && row.standing && row.frames >= r.minFrames && row.frames <= r.maxFrames &&
  row.start <= r.maxStart && row.end <= r.maxEnd && row.paws <= r.maxPaws && row.body <= r.maxBody &&
  Math.max(row.tail, row.head, row.body) >= r.minMotion);
}

// What moves in a clip: the shares of its motion that its tail, head, body and paws have (rankClips). Two tail wags have
// nearly the same shares, a tail wag and a look around very different ones.
export function motionShares(row) {
 const parts = [row.tail, row.head, row.body, row.paws], sum = parts.reduce((total, value) => total + value, 0);
 return parts.map(value => sum ? value / sum : 0);
}
// The next animation of a set, from candidates (rows of rankClips) after those taken: with nothing taken, the clip
// numbered first if it is a candidate, else the liveliest (tail + head + body); then the candidate least like any taken,
// whose nearest taken animation is farthest by motionShares, the livelier of two as far, then the lower clip.
export function nextInSet(candidates, taken, first = null) {
 const lively = row => row.tail + row.head + row.body;
 const before = (a, b) => lively(a) > lively(b) || (lively(a) === lively(b) && a.clip < b.clip);
 if (!taken.length) {
  const named = candidates.find(row => row.clip === first);
  return named ?? candidates.reduce((best, row) => !best || before(row, best) ? row : best, null);
 }
 const shares = taken.map(motionShares);
 let best = null, far = -1;
 for (const row of candidates) {
  const own = motionShares(row), nearest = Math.min(...shares.map(other => Math.hypot(...own.map((value, part) => value - other[part]))));
  if (nearest > far + 1e-9 || (Math.abs(nearest - far) <= 1e-9 && before(row, best))) { best = row; far = nearest; }
 }
 return best;
}
