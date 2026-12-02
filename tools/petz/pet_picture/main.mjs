// Pictures of saved pets drawn outside the game by the editor's preview, and what drawing them costs (port tool for the
// rehoming bot's drawn pictures). It reads pet files and the game's built bundle and writes pictures and measurements
// into the folder given with --out, nothing else.
//
//   node tools/petz/pet_picture/main.mjs COMMAND --out DIR [options] PET...
//   node tools/petz/pet_picture/main.mjs serve [service options]
//
// serve runs the renderer service (service.mjs: the rehoming store's waiting pets drawn into PICTURES_DIR for the
// rehoming bot) until it is ended (SIGTERM or SIGINT). Its options, each over its environment variable: --rehoming DIR
// (REHOMING_DIR), --pictures DIR (PICTURES_DIR), --cache DIR (CACHE_DIR, default PICTURES_DIR/.cache), --bundle-url URL
// (BUNDLE_URL; or --bundle DIR, a bundle folder), --interval (INTERVAL_SECONDS), --timeout (TIMEOUT_SECONDS), --heap
// (HEAP_MB), --queue (QUEUE_SIZE), --removals (REMOVALS_PER_PASS), --keep (KEEP_SECONDS), --heartbeat
// (HEARTBEAT_SECONDS), --set-size (SET_SIZE), --set-bytes (SET_BYTES), --file-bytes (FILE_BYTES), --max-side (MAX_SIDE).
//
// PET: a .pet file, or a folder whose .pet files are all taken. A pet is posed as in the portrait the game takes of it
// (render.mjs headShot: its definition's [Head Shot], else its skeleton's): standing, the body in three-quarter view and
// the head turned to the viewer. COMMAND:
//   rank    each species' clips ranked from their raw frames as the animation of a standing pet, nothing drawn:
//           DIR/clips-<species>.json, with the shortlist (render.mjs SHORTLIST) and the clips compatible with the
//           still (render.mjs compatibleClips); a line with the count of compatible clips is printed per species
//   set     each pet's post (set.mjs drawSet), in DIR/<pet>/ as the service writes it: still.png, then anim-01.gif,
//           anim-02.gif... in order, enlarged and in one framing, report.json (why each other compatible clip was
//           dropped) and set.json (each file's clip, frames, duration, size and bytes), written last; here
//           measurements.json follows it. Always in the head shot's pose, ignoring --view and the passes
//   render  each pet: the frame its head shot names as still.png, and each of its clips as clip-<n>.gif, each also
//           enlarged (-x<factor>); the clips are --cat-clips or --dog-clips, else --clips, else --clip, else the
//           skeleton's default animation (render.mjs DEFAULT_ANIMATIONS: 91 for cats and bunnies, 427 for dogs and pigs)
//   sheet   each pet: sheet.png, the first, middle and last frame of each of its clips (--cat-clips or --dog-clips,
//           else --clips, else the shortlist), labelled with the clip, its frame count and its tail's and head's motion
//   survey  rank, sheet, and render of --clip (else the default animation), with each pet's measurements.json
// Options:
//   --bundle DIR      the built bundle; default PETZ_ASSETS_DIR/native-application, else build/resources/petz/native-application
//                     of this repository
//   --bundle-url URL  the bundle of a running game server instead, as http://game:8081/api/native-application/, its
//                     files kept in --cache DIR (default DIR/.bundle-cache)
//   --clip N          one clip for every pet
//   --clips LIST      clips for every pet, numbers and ranges: 0-12,40,52-55
//   --cat-clips LIST  clips for the pets of the cat skeleton (cats and bunnies), before --clips
//   --dog-clips LIST  clips for the pets of the dog skeleton (dogs and pigs), before --clips
//   --shortlist N     how many clips the shortlist takes (default 24); the rule is render.mjs SHORTLIST
//   --view V          head-shot (default), or a view of the editor's with the head not turned and open eyes: front,
//                     three-quarter, left, right, back, or a turn from -128 to 128 (1/256 of a turn; a negative one as
//                     --view=-64)
//   --no-blink        no blink in the animation (by default the eyes close once in its middle, as the game blinks)
//   --set-size N      the most animations of a set (default 9: a Discord message takes the still and nine)
//   --set-bytes N     what a set's enlarged files may take together (default 8388608, 8 MiB); the last go first
//   --file-bytes N    what one file of a set may take (default 4194304, 4 MiB)
//   --max-side N      the most pixels a side of a set's file may measure (default 1024)
//   --seed N          the fur's seed (default 1): the same seed draws the same pixels
//   --frames N        the most frames a GIF takes (default 80)
//   --sheet-scale N   the sheet's whole enlargement (default 1)
//   --depth-order     the game's draw order (texture-body.js prepareNativeDepthOrder), which the editor leaves off
//   --shading         the game's depth shading (prepareNativeShading), which the editor leaves off
// A pet's files go to DIR/<its file name without .pet>/. One JSON line is printed per pet, then one with the totals.
// Times are milliseconds and file sizes bytes. Memory is in MiB and is the process's: rss, heapUsed, external and
// arrayBuffers are the largest process.memoryUsage() values seen so far, maxRss the operating system's peak. A draw
// skips one fill a frame, the editor's shadow (fills). coverage is how much of the pet's balls is drawn (render.mjs
// frameCoverage): the still's, and the least of an animation's frames.
import { readFileSync, readdirSync, statSync, mkdirSync, writeFileSync, existsSync } from 'node:fs';
import { basename, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { createPreviewModels } from '../../../web/petz/editor/preview-model.js';
import { encodePhotoRgbaPng } from '../../../web/shared/browser-photo-encoding.js';
import { openBundleBreeds, httpSource } from './bundle.mjs';
import { petAppearance, previewSource, loadClip, clipRenderer, drawFrames, speciesResource, rankClips, shortlistClips, headShot, frameClip,
 compatibleClips, SHORTLIST, VIEWS, DEFAULT_ANIMATIONS } from './render.mjs';
import { installSoftwareCanvas, enlargementFactor, enlargeRgba, opaqueColours } from './canvas.mjs';
import { encodeAnimatedGif } from './gif.mjs';
import { composeSheet } from './sheet.mjs';
import { drawSet, writeSetFolder, SET } from './set.mjs';
import { createService, serviceOptions } from './service.mjs';

const COMMANDS = ['rank', 'render', 'sheet', 'survey', 'set'];
const stop = message => { console.error(message); process.exit(2); };
let parsed;
try {
 parsed = parseArgs({ allowPositionals: true, options: { out: { type: 'string' }, bundle: { type: 'string' }, 'bundle-url': { type: 'string' },
  cache: { type: 'string' }, clip: { type: 'string' }, clips: { type: 'string' }, 'cat-clips': { type: 'string' }, 'dog-clips': { type: 'string' },
  shortlist: { type: 'string' }, view: { type: 'string' }, 'no-blink': { type: 'boolean' }, seed: { type: 'string' }, frames: { type: 'string' },
  'sheet-scale': { type: 'string' }, 'depth-order': { type: 'boolean' }, shading: { type: 'boolean' }, 'set-size': { type: 'string' },
  'set-bytes': { type: 'string' }, 'file-bytes': { type: 'string' }, 'max-side': { type: 'string' }, rehoming: { type: 'string' },
  pictures: { type: 'string' }, interval: { type: 'string' }, timeout: { type: 'string' }, heap: { type: 'string' }, queue: { type: 'string' },
  removals: { type: 'string' }, keep: { type: 'string' }, heartbeat: { type: 'string' } } });
} catch (error) { stop(error.message); }
const { values: options, positionals: [command, ...inputs] } = parsed;
if (command === 'serve') {
 let service;
 try { service = createService(serviceOptions(options, process.env)); } catch (error) { stop(error.message); }
 for (const signal of ['SIGTERM', 'SIGINT']) process.on(signal, () => service.stop());
 await service.run();
 process.exit(0);
}
if (!COMMANDS.includes(command) || !inputs.length || !options.out) stop('usage: node tools/petz/pet_picture/main.mjs rank|render|sheet|survey|set --out DIR [options] PET..., or serve');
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
// The pose: the head shot's (yaw null), or a view of the editor's.
const view = options.view ?? 'head-shot';
const yaw = view === 'head-shot' ? null : Object.hasOwn(VIEWS, view) ? VIEWS[view] : whole('view', 0, -128, 128);
const seed = whole('seed', 1, 0, 0xffffffff), maxFrames = whole('frames', 80, 1, 400), sheetScale = whole('sheet-scale', 1, 1, 4);
const shortlistCount = whole('shortlist', SHORTLIST.count, 1, 200), chosenClip = options.clip === undefined ? null : whole('clip', 0, 0, 4095);
const lists = { all: clipList('clips'), cat: clipList('cat-clips'), dog: clipList('dog-clips') };
const passes = { depthOrder: options['depth-order'] === true, shading: options.shading === true }, blink = options['no-blink'] !== true;
const setSize = whole('set-size', SET.size, 1, SET.size), setBytes = whole('set-bytes', SET.bytes, 1, 2 ** 31 - 1);
const fileBytes = whole('file-bytes', SET.fileBytes, 1, 2 ** 31 - 1), maxSide = whole('max-side', SET.maxSide, 64, 16384);
const root = fileURLToPath(new URL('../../../', import.meta.url)), out = resolve(options.out);
const bundleDir = resolve(options.bundle ?? join(process.env.PETZ_ASSETS_DIR || join(root, 'build', 'resources', 'petz'), 'native-application'));
let bundleSource = bundleDir;
if (options['bundle-url']) {
 try { bundleSource = httpSource({ url: options['bundle-url'], cacheDir: resolve(options.cache ?? join(out, '.bundle-cache')) }); } catch (error) { stop(error.message); }
} else if (!existsSync(join(bundleDir, 'manifest.json'))) {
 stop(`There is no built bundle in ${bundleDir}: build the game's resources (python -m tools.petz.assets build) or name the bundle with --bundle, --bundle-url or PETZ_ASSETS_DIR.`);
}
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
// What a drawing measures: its size, the box of its balls, its colours, its coverage and what the canvas skipped.
const measured = drawn => ({ width: drawn.width, height: drawn.height, ballBounds: drawn.ballBounds, colours: opaqueColours(drawn.frames).size,
 coverage: thousandths(Math.min(...drawn.coverage)), clipped: drawn.clipped, fills: drawn.fills, clips: drawn.clips });

installSoftwareCanvas();
let opened;
const started = performance.now();
try { opened = await openBundleBreeds(bundleSource); } catch (error) { stop(`The bundle could not be opened: ${error?.message ?? error}`); }
const { reader, breedFor } = opened, bundleOpenMs = ms(performance.now() - started);
memory();
// A texture the breed lacks is left undrawn, as the game draws a ball whose texture did not load (preview-model.js).
const models = createPreviewModels(previewSource(reader), { missingTextures: 'undrawn' }), rankings = new Map();

// A species' ranking, made once (from the first pet of that species), written beside the pets' folders, and its count
// of clips compatible with the still printed.
function rank(species, read, result) {
 if (!rankings.has(species)) {
  const start = performance.now(), rows = rankClips(read, species), compatible = compatibleClips(rows).map(row => row.clip);
  rankings.set(species, rows);
  result.rankMs = ms(performance.now() - start);
  writeFileSync(join(out, `clips-${species}.json`), JSON.stringify({ species, rule: { ...SHORTLIST, count: shortlistCount },
   shortlist: shortlistClips(rows, { count: shortlistCount }), compatible, clips: rows }, null, 1) + '\n');
  console.log(JSON.stringify({ species, clips: rows.length, compatible: compatible.length }));
 }
 return rankings.get(species);
}

// A pet's post in its folder, as the service writes it (set.mjs drawSet and writeSetFolder).
async function post(pet, rows, dir) {
 const start = performance.now();
 const set = await drawSet({ models, reader, breed: pet.breed, appearance: pet.appearance, ranking: rows, size: setSize, bytes: setBytes,
  fileBytes, maxSide, blink, furSeed: seed });
 const contract = await writeSetFolder(dir, set, { size: setSize, budget: setBytes, ms: ms(performance.now() - start) });
 return { compatible: set.compatible, animations: contract.animations.length, bytes: set.bytes, rejected: set.rejected.filter(item => item.reason !== 'cap').length,
  missingTextures: set.missingTextures, ms: ms(performance.now() - start) };
}

// The renderer of a loaded clip of a pet in the pose asked for, blinking at a frame or not; the master definition is
// read only when the pose or a pass needs it.
function drawer(pet, loaded, blinkAt = null) {
 const pose = yaw === null ? pet.shot : null, master = pose || passes.depthOrder || passes.shading ? pet.master() : null;
 return clipRenderer(loaded, pet.appearance, { pose, yaw: yaw ?? 0, blink: blinkAt, furSeed: seed, ...passes, master });
}
const renderer = async (pet, clip) => drawer(pet, await loadClip({ models, breed: pet.breed, appearance: pet.appearance, clip }));

async function sheet(pet, clips, rows, dir) {
 const lines = [], errors = [], start = performance.now();
 for (const clip of clips) {
  const label = [clip, rows?.[clip]?.frames ?? '-', Math.round(rows?.[clip]?.tail ?? 0), Math.round(rows?.[clip]?.head ?? 0)];
  try {
   const posed = await renderer(pet, clip);
   try {
    const count = posed.model.frames.length, drawn = drawFrames(posed, [...new Set([0, Math.floor((count - 1) / 2), count - 1])]);
    lines.push({ label, width: drawn.width, height: drawn.height, cells: drawn.frames });
   } finally { posed.dispose(); }
  } catch (error) {
   errors.push({ clip, error: String(error?.message ?? error) });
   lines.push({ label, width: 0, height: 0, cells: [], error: true });
  }
 }
 const picture = composeSheet(lines, { scale: sheetScale }), png = encodePhotoRgbaPng(picture.width, picture.height, picture.data);
 writeFileSync(join(dir, 'sheet.png'), png);
 return { clips, width: picture.width, height: picture.height, bytes: png.length, ms: ms(performance.now() - start), errors };
}

// The still: the frame the head shot names, in its clip.
async function still(pet, dir) {
 const report = { clip: pet.frame.clip, frame: pet.frame.frame };
 try {
  let start = performance.now();
  const posed = await renderer(pet, pet.frame.clip);
  report.loadMs = ms(performance.now() - start);
  try {
   start = performance.now();
   const drawn = drawFrames(posed, [pet.frame.frame]), factor = enlargementFactor(drawn.width, drawn.height);
   Object.assign(report, measured(drawn), { drawMs: ms(performance.now() - start) });
   start = performance.now();
   const outputs = report.outputs = {}, put = (name, bytes) => { writeFileSync(join(dir, name), bytes); outputs[name] = bytes.length; };
   put('still.png', encodePhotoRgbaPng(drawn.width, drawn.height, drawn.frames[0]));
   put(`still-x${factor}.png`, encodePhotoRgbaPng(drawn.width * factor, drawn.height * factor, enlargeRgba(drawn.frames[0], drawn.width, drawn.height, factor)));
   report.pngMs = ms(performance.now() - start);
  } finally { posed.dispose(); }
 } catch (error) {
  report.error = String(error?.message ?? error);
 }
 return report;
}

// An animation: the clip's frames (at most --frames), blinking once in their middle unless --no-blink.
async function animation(pet, clip, dir) {
 const report = { clip };
 try {
  let start = performance.now();
  const loaded = await loadClip({ models, breed: pet.breed, appearance: pet.appearance, clip });
  const clipFrames = loaded.base.frames.length, count = Math.min(clipFrames, maxFrames), blinkAt = blink ? Math.floor(count / 2) : null;
  report.modelMs = ms(performance.now() - start); start = performance.now();
  const posed = drawer(pet, loaded, blinkAt);
  report.rendererMs = ms(performance.now() - start);
  try {
   const drawn = drawFrames(posed, Array.from({ length: count }, (_, frame) => frame));
   Object.assign(report, { clipFrames, frames: count, blink: blinkAt }, measured(drawn), { drawMs: timing(drawn.times) });
   const outputs = report.outputs = {}, put = (name, bytes) => { writeFileSync(join(dir, name), bytes); outputs[name] = bytes.length; };
   start = performance.now();
   try {
    const factor = enlargementFactor(drawn.width, drawn.height);
    put(`clip-${clip}.gif`, encodeAnimatedGif({ width: drawn.width, height: drawn.height, frames: drawn.frames }));
    put(`clip-${clip}-x${factor}.gif`, encodeAnimatedGif({ width: drawn.width * factor, height: drawn.height * factor,
     frames: drawn.frames.map(data => enlargeRgba(data, drawn.width, drawn.height, factor)) }));
   } catch (error) {
    if (error?.code !== 'colours') throw error;
    report.gifError = error.message;
   }
   report.gifMs = ms(performance.now() - start);
  } finally { posed.dispose(); }
 } catch (error) {
  report.error = String(error?.message ?? error);
 }
 return report;
}

let failed = 0;
for (const file of pets) {
 const result = { pet: basename(file), view, passes }, dir = join(out, basename(file).replace(/\.pet$/i, ''));
 try {
  const appearance = petAppearance(new Uint8Array(readFileSync(file)));
  Object.assign(result, { breed: appearance.breedName, species: appearance.species, ageBand: appearance.ageBand, age: appearance.age, fatness: appearance.fatness });
  const start = performance.now(), breed = await breedFor(appearance);
  result.breedMs = ms(performance.now() - start);
  if (!breed) throw Error(`The bundle has no breed ${appearance.breedName} of the ${appearance.species} engine.`);
  mkdirSync(dir, { recursive: true });
  const read = speciesResource(reader, breed), shot = headShot(appearance), frame = frameClip(read, appearance.species, shot.frame);
  result.headShot = { source: shot.source, frame: shot.frame, clip: frame.clip, index: frame.frame, body: shot.actorRotation,
   head: shot.headRotation, eyelids: shot.eyelids };
  let master;
  const pet = { appearance, breed, shot, frame, master: () => master === undefined ? (master = read('LNZ', `${appearance.species.toUpperCase()}MASTER`)) : master };
  // render draws the clips it is given and needs no ranking; the others rank the species' clips.
  const rows = command === 'render' ? null : rank(appearance.species, read, result);
  let shortlist = rows ? shortlistClips(rows, { count: shortlistCount }) : null;
  if (shortlist && !shortlist.length) {
   // No clip passes the rule: the clips that come back to their first frame best, so that a sheet still shows some.
   shortlist = rows.filter(row => row.frames >= 2 && !row.missing).sort((a, b) => a.closure - b.closure || a.clip - b.clip).slice(0, shortlistCount).map(row => row.clip);
   result.warning = 'No clip passes the shortlist rule; the shortlist takes the clips with the lowest closure.';
  }
  if (shortlist) result.shortlist = shortlist;
  const given = lists[appearance.species] ?? lists.all, chosen = chosenClip ?? DEFAULT_ANIMATIONS[appearance.species];
  if (command === 'sheet' || command === 'survey') result.sheet = await sheet(pet, given ?? shortlist, rows, dir);
  if (command === 'render' || command === 'survey') {
   result.still = await still(pet, dir);
   result.render = [];
   for (const clip of command === 'render' ? given ?? [chosen] : [chosen]) result.render.push(await animation(pet, clip, dir));
   if (result.still.error || result.render.some(report => report.error)) failed++;
  }
  if (command === 'set') result.set = await post(pet, rows, dir);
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
