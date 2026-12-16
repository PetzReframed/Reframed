// A pet's set for a post (port tool, tools/petz/pet_picture): its still, then animations of the same pet that a viewer
// steps through. The animations are the clips compatible with the still (render.mjs compatibleClips), taken in the
// order of render.mjs nextInSet (the skeleton's default clip first, then each time the clip least like those taken),
// each drawn posed by the pet's head shot and kept when its pictures are sound (unsound), up to a number, a size and a
// byte budget. Every picture of a set shares one framing (unionBox, reframe): the pet stands in the same place in the
// still and in every animation, so that stepping through them does not shift it. The pictures are enlarged for a chat
// (canvas.mjs enlargementFactor), all by the same factor.
// A set's folder holds still.png, anim-01.gif, anim-02.gif... (animationFile), report.json (setReport: how the set was
// made, for people) and set.json (setContract: what the rehoming bot reads), written last (writeSetFolder).
import { writeFile, rename, chmod } from 'node:fs/promises';
import { join } from 'node:path';
import { loadClip, clipRenderer, drawFrames, headShot, frameClip, speciesResource, compatibleClips, nextInSet,
 DEFAULT_ANIMATIONS } from './render.mjs';
import { enlargementFactor, enlargeRgba, opaqueColours } from './canvas.mjs';
import { encodeAnimatedGif, GIF_COLOURS } from './gif.mjs';
import { encodePhotoRgbaPng } from '../../../web/shared/browser-photo-encoding.js';

// size: the most animations a set takes (a Discord message takes 10 attachments: the still and nine). bytes: what the
// enlarged still and animations may take together (8 MiB); over it, the last animations are dropped first. fileBytes
// and maxSide: what one posted file may weigh (4 MiB) and measure a side (1024 pixels); an animation over either is
// dropped, a still over either fails the set. coverage: the least share of the pet's balls a drawn frame may cover
// (render.mjs frameCoverage). growth: how far an animation's pictures may reach beyond the still's box, as a multiple
// of the still's width and of its height (a jump or a roll that leaves the frame goes beyond).
export const SET = Object.freeze({ size: 9, bytes: 8 * 1024 * 1024, fileBytes: 4 * 1024 * 1024, maxSide: 1024, coverage: .9,
 growth: 1.5 });
// An animation's frame lasts the game's update, 1/20 s (gif.mjs: a delay of 5/100 s).
const FRAME_MS = 50;
const hundredths = value => Math.round(value * 100) / 100, thousandths = value => Math.round(value * 1000) / 1000;
const limits = message => Object.assign(RangeError(message), { code: 'limits' });
// The file name of the set's animation at index (from 0).
export const animationFile = index => `anim-${String(index + 1).padStart(2, '0')}.gif`;

// The box, in the pet's own coordinates, that holds drawings of render.mjs drawFrames (each placed by its origin).
export function unionBox(drawings) {
 const left = Math.min(...drawings.map(drawn => drawn.origin.x)), top = Math.min(...drawings.map(drawn => drawn.origin.y));
 const right = Math.max(...drawings.map(drawn => drawn.origin.x + drawn.width));
 const bottom = Math.max(...drawings.map(drawn => drawn.origin.y + drawn.height));
 return { left, top, width: right - left, height: bottom - top };
}

// A drawing's frames placed in a box of the pet's coordinates, transparent around them.
export function reframe(drawn, box) {
 const dx = drawn.origin.x - box.left, dy = drawn.origin.y - box.top, row = drawn.width * 4;
 return drawn.frames.map(data => {
  const out = new Uint8ClampedArray(box.width * box.height * 4);
  for (let y = 0; y < drawn.height; y++) out.set(data.subarray(y * row, (y + 1) * row), ((y + dy) * box.width + dx) * 4);
  return out;
 });
}

// Why a drawn animation cannot follow the still, or null: a frame touched the canvas's edge, a frame covers less than
// SET.coverage of the pet's balls, the frames draw more colours than a GIF holds beside its transparent one, or they
// reach farther than SET.growth times the still's width or height.
export function unsound(drawn, still) {
 if (drawn.clipped) return { reason: 'clipped' };
 const coverage = Math.min(...drawn.coverage);
 if (coverage < SET.coverage) return { reason: 'coverage', coverage: thousandths(coverage) };
 const colours = opaqueColours(drawn.frames).size;
 if (colours > GIF_COLOURS) return { reason: 'colours', colours };
 const box = unionBox([drawn, still]), growth = Math.max(box.width / still.width, box.height / still.height);
 if (growth > SET.growth) return { reason: 'bounds', growth: hundredths(growth) };
 return null;
}

// How many animations a byte budget takes after the still: the most from the first whose sizes, with the still's,
// stay within it.
export function withinBudget(still, sizes, budget) {
 let total = still, kept = 0;
 for (const size of sizes) {
  if (total + size > budget) break;
  total += size;
  kept++;
 }
 return kept;
}

// The set of a pet: models and reader as render.mjs uses them, breed the pet's row, appearance its petAppearance,
// ranking its species' rankClips. size, bytes, fileBytes and maxSide cap the set (SET); blink closes the eyes once in
// the middle of each animation. Answers {compatible: the count of compatible clips, framing: {width, height, factor},
// still: {clip, frame, png, bytes, coverage}, animations: [{clip, frames, durationMs, gif, bytes, coverage, colours,
// motion}] in order, rejected: [{clip, reason, ...}] (clipped, coverage, colours, bounds, side or error after drawing;
// file-bytes and budget after encoding; cap, not drawn because the set was full), bytes: the still's and the
// animations' together}. A still that cannot meet fileBytes or maxSide throws an error of code 'limits'.
export async function drawSet({ models, reader, breed, appearance, ranking, size = SET.size, bytes = SET.bytes, fileBytes = SET.fileBytes,
 maxSide = SET.maxSide, blink = true, furSeed = 1 }) {
 const read = speciesResource(reader, breed), species = appearance.species, pose = headShot(appearance);
 const master = read('LNZ', `${species.toUpperCase()}MASTER`);
 let missingTextures = [];
 async function draw(clip, frames, blinkAt = null) {
  const loaded = await loadClip({ models, breed, appearance, clip }), count = loaded.base.frames.length;
  missingTextures = loaded.missingTextures ?? [];
  const renderer = clipRenderer(loaded, appearance, { pose, blink: blinkAt === null ? null : blinkAt(count), furSeed, master });
  try { return drawFrames(renderer, frames(count)); } finally { renderer.dispose(); }
 }
 const at = frameClip(read, species, pose.frame), still = await draw(at.clip, () => [at.frame]);
 if (Math.max(still.width, still.height) > maxSide) throw limits(`The still is wider or higher than ${maxSide} pixels.`);
 const candidates = compatibleClips(ranking), rejected = [], taken = [];
 let remaining = candidates;
 while (taken.length < size && remaining.length) {
  const row = nextInSet(remaining, taken.map(item => item.row), DEFAULT_ANIMATIONS[species]);
  remaining = remaining.filter(other => other !== row);
  let drawn;
  try {
   drawn = await draw(row.clip, count => Array.from({ length: count }, (_, frame) => frame), blink ? count => Math.floor(count / 2) : null);
  } catch (error) {
   rejected.push({ clip: row.clip, reason: 'error', error: String(error?.message ?? error) });
   continue;
  }
  const why = unsound(drawn, still), box = why ? null : unionBox([still, ...taken.map(item => item.drawn), drawn]);
  if (why) rejected.push({ clip: row.clip, ...why });
  else if (Math.max(box.width, box.height) > maxSide) rejected.push({ clip: row.clip, reason: 'side' });
  else taken.push({ row, drawn });
 }
 for (const row of remaining) rejected.push({ clip: row.clip, reason: 'cap' });
 const box = unionBox([still, ...taken.map(item => item.drawn)]), longest = Math.max(box.width, box.height);
 const factor = Math.min(enlargementFactor(box.width, box.height), Math.floor(maxSide / longest));
 const width = box.width * factor, height = box.height * factor, enlarge = data => enlargeRgba(data, box.width, box.height, factor);
 const png = encodePhotoRgbaPng(width, height, enlarge(reframe(still, box)[0]));
 if (png.length > fileBytes) throw limits(`The still takes more than ${fileBytes} bytes.`);
 const encoded = [];
 for (const item of taken) {
  const gif = encodeAnimatedGif({ width: box.width, height: box.height, frames: reframe(item.drawn, box), scale: factor });
  if (gif.length > fileBytes) rejected.push({ clip: item.row.clip, reason: 'file-bytes', bytes: gif.length });
  else encoded.push({ ...item, gif });
 }
 const kept = withinBudget(png.length, encoded.map(item => item.gif.length), bytes);
 for (const { row, gif } of encoded.slice(kept)) rejected.push({ clip: row.clip, reason: 'budget', bytes: gif.length });
 const animations = encoded.slice(0, kept).map(({ row, drawn, gif }) => ({ clip: row.clip, frames: drawn.frames.length,
  durationMs: drawn.frames.length * FRAME_MS, gif, bytes: gif.length, coverage: thousandths(Math.min(...drawn.coverage)),
  colours: opaqueColours(drawn.frames).size, motion: { tail: row.tail, head: row.head, body: row.body, paws: row.paws } }));
 return { compatible: candidates.length, framing: { width, height, factor },
  still: { clip: at.clip, frame: at.frame, png, bytes: png.length, coverage: thousandths(Math.min(...still.coverage)) },
  animations, rejected, missingTextures, bytes: png.length + animations.reduce((total, item) => total + item.bytes, 0) };
}

// What the rehoming bot reads of a set (set.json, version 1): the still's file, size and bytes, then each animation's
// file, clip, frame count, duration, size and bytes, in the order they are posted. Every file of a set has the same
// size (one framing).
export function setContract(set) {
 const { width, height } = set.framing;
 return { version: 1, still: { file: 'still.png', width, height, bytes: set.still.bytes },
  animations: set.animations.map((animation, index) => ({ file: animationFile(index), clip: animation.clip, frames: animation.frames,
   durationMs: animation.durationMs, width, height, bytes: animation.bytes })) };
}

// How a set was made, for people (report.json; the bot does not read it): the count of compatible clips, the framing,
// the still's clip, frame and coverage, each animation's coverage, colours and motion, why each other compatible clip
// was dropped, and the textures the pet's breed lacks (left undrawn). extra: further facts to keep (the caps, the time
// it took).
export function setReport(set, extra = {}) {
 return { version: 1, compatible: set.compatible, framing: set.framing, bytes: set.bytes,
  still: { file: 'still.png', clip: set.still.clip, frame: set.still.frame, coverage: set.still.coverage },
  animations: set.animations.map((animation, index) => ({ file: animationFile(index), clip: animation.clip, coverage: animation.coverage,
   colours: animation.colours, motion: animation.motion })),
  rejected: set.rejected, missingTextures: set.missingTextures ?? [], ...extra };
}

// Writes a set's pictures and report.json into dir, an existing folder, without set.json. Answers the contract.
export async function writeSetFiles(dir, set, extra = {}) {
 await writeFile(join(dir, 'still.png'), set.still.png);
 for (const [index, animation] of set.animations.entries()) await writeFile(join(dir, animationFile(index)), animation.gif);
 await writeFile(join(dir, 'report.json'), JSON.stringify(setReport(set, extra), null, 1) + '\n');
 return setContract(set);
}

// Writes a whole set into dir: its files, then set.json last (writeSetJson), so that a folder with set.json is
// complete. Answers the contract.
export async function writeSetFolder(dir, set, extra = {}) {
 const contract = await writeSetFiles(dir, set, extra);
 await writeSetJson(dir, contract);
 return contract;
}

// set.json written atomically: a temporary name in the same folder, then a rename. Its mode, 0644, is set rather than
// left to the umask, so that the rehoming bot's user reads it whoever wrote it.
export async function writeSetJson(dir, contract) {
 const temporary = join(dir, '.set.json.tmp');
 await writeFile(temporary, JSON.stringify(contract, null, 1) + '\n');
 await chmod(temporary, 0o644);
 await rename(temporary, join(dir, 'set.json'));
}
