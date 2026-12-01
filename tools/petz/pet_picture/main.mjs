// Pictures of saved pets drawn outside the game by the editor's preview, and what drawing them costs (port tool for the
// rehoming bot's drawn pictures). It reads pet files and the game's built bundle and writes pictures and measurements
// into the folder given with --out, nothing else.
//
//   node tools/petz/pet_picture/main.mjs COMMAND --out DIR [options] PET...
//
// PET: a .pet file, or a folder whose .pet files are all taken. COMMAND:
//   rank    each species' clips ranked as idle loops from their raw frames, nothing drawn: DIR/clips-<species>.json
//   render  each pet, each of its clips: frame 0 as still-<n>.png and the clip as clip-<n>.gif, each also enlarged
//           (-x<factor>); the clips are --cat-clips or --dog-clips, else --clips, else --clip, else the skeleton's
//           default (render.mjs DEFAULT_CLIPS: 63 for cats and bunnies, 412 for dogs and pigs)
//   sheet   each pet: sheet.png, the first, middle and last frame of each of its clips (--cat-clips or --dog-clips,
//           else --clips, else the shortlist)
//   survey  rank, sheet, and render of --clip (else the skeleton's default), with each pet's measurements.json
// Options:
//   --bundle DIR      the built bundle; default PETZ_ASSETS_DIR/native-application, else build/resources/petz/native-application
//                     of this repository
//   --clip N          one clip for every pet
//   --clips LIST      clips for every pet, numbers and ranges: 0-12,40,52-55
//   --cat-clips LIST  clips for the pets of the cat skeleton (cats and bunnies), before --clips
//   --dog-clips LIST  clips for the pets of the dog skeleton (dogs and pigs), before --clips
//   --shortlist N     how many clips the shortlist takes (default 24); the rule is render.mjs SHORTLIST
//   --view V          front (default), three-quarter, left, right, back, or a turn from -128 to 128 (1/256 of a turn;
//                     a negative one as --view=-64)
//   --seed N          the fur's seed (default 1): the same seed draws the same pixels
//   --frames N        the most frames a GIF takes (default 80)
//   --sheet-scale N   the sheet's whole enlargement (default 1)
//   --depth-order     the game's draw order (texture-body.js prepareNativeDepthOrder), which the editor leaves off
//   --shading         the game's depth shading (prepareNativeShading), which the editor leaves off
// A pet's files go to DIR/<its file name without .pet>/. One JSON line is printed per pet, then one with the totals.
// Times are milliseconds and file sizes bytes. Memory is in MiB and is the process's: rss, heapUsed, external and
// arrayBuffers are the largest process.memoryUsage() values seen so far, maxRss the operating system's peak. A draw
// skips one fill a frame, the editor's shadow (stillFills 1, animationFills one a GIF frame). coverage is how much of
// the pet's balls is drawn (render.mjs frameCoverage): the still's, and the least of the animation's frames.
import { readFileSync, readdirSync, statSync, mkdirSync, writeFileSync, existsSync } from 'node:fs';
import { basename, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { createPreviewModels } from '../../../web/petz/editor/preview-model.js';
import { encodePhotoRgbaPng } from '../../../web/shared/browser-photo-encoding.js';
import { openBundleBreeds } from './bundle.mjs';
import { petAppearance, previewSource, loadClip, clipRenderer, drawFrames, speciesResource, rankClips, shortlistClips, SHORTLIST, VIEWS, DEFAULT_CLIPS } from './render.mjs';
import { installSoftwareCanvas, enlargementFactor, enlargeRgba, opaqueColours } from './canvas.mjs';
import { encodeAnimatedGif } from './gif.mjs';
import { composeSheet } from './sheet.mjs';

const COMMANDS = ['rank', 'render', 'sheet', 'survey'];
const stop = message => { console.error(message); process.exit(2); };
let parsed;
try {
 parsed = parseArgs({ allowPositionals: true, options: { out: { type: 'string' }, bundle: { type: 'string' }, clip: { type: 'string' },
  clips: { type: 'string' }, 'cat-clips': { type: 'string' }, 'dog-clips': { type: 'string' }, shortlist: { type: 'string' },
  view: { type: 'string' }, seed: { type: 'string' }, frames: { type: 'string' }, 'sheet-scale': { type: 'string' },
  'depth-order': { type: 'boolean' }, shading: { type: 'boolean' } } });
} catch (error) { stop(error.message); }
const { values: options, positionals: [command, ...inputs] } = parsed;
if (!COMMANDS.includes(command) || !inputs.length || !options.out) stop('usage: node tools/petz/pet_picture/main.mjs rank|render|sheet|survey --out DIR [options] PET...');
const whole = (name, fallback, low, high) => {
 const text = options[name];
 if (text === undefined) return fallback;
 if (!/^-?\d+$/.test(text) || Number(text) < low || Number(text) > high) stop(`--${name} takes a whole number from ${low} to ${high}.`);
 return Number(text);
};
function clipList(name) {
 const text = options[name];
 if (text === undefined) return null;
 const clips = [];
 for (const part of text.split(',')) {
  const match = /^(\d+)(?:-(\d+))?$/.exec(part.trim()), first = Number(match?.[1]), last = match?.[2] === undefined ? first : Number(match[2]);
  if (!match || last < first || last - first > 1000) stop(`--${name} takes numbers and ranges, as 0-12,40: ${part}`);
  for (let clip = first; clip <= last; clip++) clips.push(clip);
 }
 return [...new Set(clips)];
}
const yaw = options.view === undefined ? 0 : Object.hasOwn(VIEWS, options.view) ? VIEWS[options.view] : whole('view', 0, -128, 128);
const seed = whole('seed', 1, 0, 0xffffffff), maxFrames = whole('frames', 80, 1, 400), sheetScale = whole('sheet-scale', 1, 1, 4);
const shortlistCount = whole('shortlist', SHORTLIST.count, 1, 200), chosenClip = options.clip === undefined ? null : whole('clip', 0, 0, 4095);
const lists = { all: clipList('clips'), cat: clipList('cat-clips'), dog: clipList('dog-clips') };
const passes = { depthOrder: options['depth-order'] === true, shading: options.shading === true };
const root = fileURLToPath(new URL('../../../', import.meta.url)), out = resolve(options.out);
const bundleDir = resolve(options.bundle ?? join(process.env.PETZ_ASSETS_DIR || join(root, 'build', 'resources', 'petz'), 'native-application'));
if (!existsSync(join(bundleDir, 'manifest.json'))) stop(`There is no built bundle in ${bundleDir}: build the game's resources (python -m tools.petz.assets build) or name the bundle with --bundle or PETZ_ASSETS_DIR.`);
const pets = inputs.flatMap(path => {
 let status;
 try { status = statSync(path); } catch { stop(`There is no pet file or folder ${path}.`); }
 return status.isDirectory() ? readdirSync(path).filter(name => /\.pet$/i.test(name)).sort().map(name => join(path, name)) : [path];
});
if (!pets.length) stop('No .pet file was given.');
mkdirSync(out, { recursive: true });

const ms = value => Math.round(value * 10) / 10, mib = bytes => Math.round(bytes / 1048576 * 10) / 10;
const thousandths = value => Math.round(value * 1000) / 1000;
const peak = { rss: 0, heapUsed: 0, external: 0, arrayBuffers: 0 };
const memory = () => {
 const now = process.memoryUsage();
 for (const key of Object.keys(peak)) peak[key] = Math.max(peak[key], now[key]);
 return { ...Object.fromEntries(Object.entries(peak).map(([key, value]) => [key, mib(value)])), maxRss: mib(process.resourceUsage().maxRSS * 1024) };
};
const timing = times => {
 const sorted = [...times].sort((a, b) => a - b);
 return { count: times.length, first: ms(times[0]), median: ms(sorted[Math.floor(sorted.length / 2)]), max: ms(sorted.at(-1)), total: ms(times.reduce((a, b) => a + b, 0)) };
};

installSoftwareCanvas();
const started = performance.now(), { reader, breedFor } = await openBundleBreeds(bundleDir), bundleOpenMs = ms(performance.now() - started);
memory();
const models = createPreviewModels(previewSource(reader)), rankings = new Map();

// A species' ranking, made once (from the first pet of that species) and written beside the pets' folders.
function rank(species, breed, result) {
 if (!rankings.has(species)) {
  const start = performance.now(), rows = rankClips(speciesResource(reader, breed), species);
  rankings.set(species, rows);
  result.rankMs = ms(performance.now() - start);
  writeFileSync(join(out, `clips-${species}.json`), JSON.stringify({ species, rule: { ...SHORTLIST, count: shortlistCount },
   shortlist: shortlistClips(rows, { count: shortlistCount }), clips: rows }, null, 1) + '\n');
 }
 return rankings.get(species);
}

// The renderer of one clip of a pet with the passes asked for; the master definition is read only when a pass needs it.
async function renderer(pet, clip) {
 const loaded = await loadClip({ models, breed: pet.breed, appearance: pet.appearance, clip });
 return { loaded, drawer: clipRenderer(loaded, pet.appearance, { yaw, furSeed: seed, ...passes, master: passes.depthOrder || passes.shading ? pet.master() : null }) };
}

async function sheet(pet, clips, rows, dir) {
 const lines = [], errors = [], start = performance.now();
 for (const clip of clips) {
  try {
   const { drawer } = await renderer(pet, clip);
   try {
    const count = drawer.model.frames.length, drawn = drawFrames(drawer, [...new Set([0, Math.floor((count - 1) / 2), count - 1])]);
    lines.push({ label: [clip, count, rows?.[clip]?.closure ?? '-'], width: drawn.width, height: drawn.height, cells: drawn.frames });
   } finally { drawer.dispose(); }
  } catch (error) {
   errors.push({ clip, error: String(error?.message ?? error) });
   lines.push({ label: [clip, rows?.[clip]?.frames ?? '-', '-'], width: 0, height: 0, cells: [], error: true });
  }
 }
 const picture = composeSheet(lines, { scale: sheetScale }), png = encodePhotoRgbaPng(picture.width, picture.height, picture.data);
 writeFileSync(join(dir, 'sheet.png'), png);
 return { clips, width: picture.width, height: picture.height, bytes: png.length, ms: ms(performance.now() - start), errors };
}

async function render(pet, clip, dir) {
 const report = { clip };
 try {
  let start = performance.now();
  const loaded = await loadClip({ models, breed: pet.breed, appearance: pet.appearance, clip });
  report.modelMs = ms(performance.now() - start); start = performance.now();
  const drawer = clipRenderer(loaded, pet.appearance, { yaw, furSeed: seed, ...passes, master: passes.depthOrder || passes.shading ? pet.master() : null });
  report.rendererMs = ms(performance.now() - start);
  try {
   const clipFrames = drawer.model.frames.length, count = Math.min(clipFrames, maxFrames);
   const still = drawFrames(drawer, [0]), animation = drawFrames(drawer, Array.from({ length: count }, (_, frame) => frame));
   Object.assign(report, { clipFrames, frames: count,
    still: { width: still.width, height: still.height, ballBounds: still.ballBounds, colours: opaqueColours(still.frames).size,
     coverage: thousandths(still.coverage[0]) },
    animation: { width: animation.width, height: animation.height, ballBounds: animation.ballBounds, colours: opaqueColours(animation.frames).size,
     coverage: thousandths(Math.min(...animation.coverage)) },
    drawMs: timing(animation.times), stillDrawMs: ms(still.times[0]), clipped: still.clipped || animation.clipped,
    skipped: { stillFills: still.fills, animationFills: animation.fills, clips: still.clips + animation.clips } });
   const outputs = report.outputs = {}, put = (name, bytes) => { writeFileSync(join(dir, name), bytes); outputs[name] = bytes.length; };
   start = performance.now();
   const stillFactor = enlargementFactor(still.width, still.height);
   put(`still-${clip}.png`, encodePhotoRgbaPng(still.width, still.height, still.frames[0]));
   put(`still-${clip}-x${stillFactor}.png`, encodePhotoRgbaPng(still.width * stillFactor, still.height * stillFactor, enlargeRgba(still.frames[0], still.width, still.height, stillFactor)));
   report.pngMs = ms(performance.now() - start); start = performance.now();
   try {
    const factor = enlargementFactor(animation.width, animation.height);
    put(`clip-${clip}.gif`, encodeAnimatedGif({ width: animation.width, height: animation.height, frames: animation.frames }));
    put(`clip-${clip}-x${factor}.gif`, encodeAnimatedGif({ width: animation.width * factor, height: animation.height * factor,
     frames: animation.frames.map(data => enlargeRgba(data, animation.width, animation.height, factor)) }));
   } catch (error) {
    if (error?.code !== 'colours') throw error;
    report.gifError = error.message;
   }
   report.gifMs = ms(performance.now() - start);
  } finally { drawer.dispose(); }
 } catch (error) {
  report.error = String(error?.message ?? error);
 }
 return report;
}

let failed = 0;
for (const file of pets) {
 const result = { pet: basename(file), passes }, dir = join(out, basename(file).replace(/\.pet$/i, ''));
 try {
  const appearance = petAppearance(new Uint8Array(readFileSync(file)));
  Object.assign(result, { breed: appearance.breedName, species: appearance.species, ageBand: appearance.ageBand, age: appearance.age, fatness: appearance.fatness });
  const start = performance.now(), breed = await breedFor(appearance);
  result.breedMs = ms(performance.now() - start);
  if (!breed) throw Error(`The bundle has no breed ${appearance.breedName} of the ${appearance.species} engine.`);
  mkdirSync(dir, { recursive: true });
  let master;
  const pet = { appearance, breed, master: () => master === undefined ? (master = speciesResource(reader, breed)('LNZ', `${appearance.species.toUpperCase()}MASTER`)) : master };
  // render draws the clips it is given and needs no ranking; the others rank the species' clips.
  const rows = command === 'render' ? null : rank(appearance.species, breed, result);
  let shortlist = rows ? shortlistClips(rows, { count: shortlistCount }) : null;
  if (shortlist && !shortlist.length) {
   // No clip passes the rule: the clips that come back to their first frame best, so that a sheet still shows some.
   shortlist = rows.filter(row => row.frames >= 2 && !row.missing).sort((a, b) => a.closure - b.closure || a.amplitude - b.amplitude).slice(0, shortlistCount).map(row => row.clip);
   result.warning = 'No clip passes the shortlist rule; the shortlist takes the clips with the lowest closure.';
  }
  if (shortlist) result.shortlist = shortlist;
  const given = lists[appearance.species] ?? lists.all, chosen = chosenClip ?? DEFAULT_CLIPS[appearance.species];
  if (command === 'sheet' || command === 'survey') result.sheet = await sheet(pet, given ?? shortlist, rows, dir);
  if (command === 'render' || command === 'survey') {
   result.render = [];
   for (const clip of command === 'render' ? given ?? [chosen] : [chosen]) result.render.push(await render(pet, clip, dir));
   if (result.render.some(report => report.error)) failed++;
  }
 } catch (error) {
  failed++;
  result.error = String(error?.message ?? error);
 }
 result.memory = memory();
 if (existsSync(dir)) writeFileSync(join(dir, 'measurements.json'), JSON.stringify(result, null, 1) + '\n');
 console.log(JSON.stringify(result));
}
console.log(JSON.stringify({ pets: pets.length, failed, bundleOpenMs, totalMs: ms(performance.now() - started), memory: memory() }));
process.exit(failed ? 1 : 0);
