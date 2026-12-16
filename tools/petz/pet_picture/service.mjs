// The pet picture renderer (port tool, tools/petz/pet_picture): it watches the rehoming store's folder, read only
// (server/petz/rehoming.py: available/ and claimed/), and draws each waiting pet's set for the rehoming bot into
// PICTURES_DIR, one pet at a time, each in a child process of its own (child.mjs) with a heap cap and a time limit.
//
// What the rehoming bot reads (rehome_bot/drawn.py in the bot's repository):
// - PICTURES_DIR/<id>/ holds still.png, anim-01.gif, anim-02.gif ... (no gap) and set.json (set.mjs setContract,
//   version 1), written last and atomically (a temporary name in the same folder, then a rename), so that a folder
//   with set.json is complete. report.json beside them says how the set was made (set.mjs setReport); the bot does not
//   read it.
// - PICTURES_DIR/<id>.failed holds a failure code, source and bundle identity, and retry markers when applicable.
//   It contains no player text. The bot then posts the pet's own small picture.
// - PICTURES_DIR/.heartbeat, written at the start of every pass and every HEARTBEAT_SECONDS while the service runs,
//   whatever it does (a child drawing, the wait between passes): the time in milliseconds, its modification time the
//   last sign of life. The bot takes one older than two minutes for a stopped renderer.
// The bot reads them as UID 10001, the user of the image: whoever runs the service, its folders are given mode 0755 and
// its files 0644, set explicitly rather than left to the umask.
// <id> is the pet's ID as the store names its file, 24 lower-case hexadecimal digits (PET_ID), checked before it names
// any path. A pet whose file has gone keeps its folder and its .failed for KEEP_SECONDS, so that the bot can show the
// still again when it takes the buttons away, and loses them on the first pass after. A full set that exceeds the
// time or memory limit gets one more attempt with just one animation. Nothing is written outside
// PICTURES_DIR and the cache folder.
import { readdir, stat, lstat, mkdir, writeFile, rename, rm, readFile, chmod } from 'node:fs/promises';
import { join } from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { randomBytes } from 'node:crypto';
import { bundleManifest, folderSource, httpSource, pruneCache } from './bundle.mjs';
import { SET, animationFile, writeSetJson } from './set.mjs';

export const PET_ID = /^[0-9a-f]{24}$/;
// The store's file names (server/petz/rehoming.py AVAILABLE and CLAIMED).
const AVAILABLE = /^([0-9a-f]{24})\.([0-9a-f]{32})\.([0-9a-f]{32})\.pet$/;
const CLAIMED = /^([0-9a-f]{24})\.([0-9a-f]{32})\.([0-9a-f]{32})\.([0-9]{1,12})(?:\.([0-9]{1,12}))?\.pet$/;
const CHILD = fileURLToPath(new URL('./child.mjs', import.meta.url));
// Why the renderer gave up on a pet, the reason of its .failed: its file could not be read as a pet, its breed is not in
// the bundle, the bundle's format is not one this tool reads, the drawing failed or went beyond its limits
// (render.mjs DRAW_LIMITS, set.mjs SET), the child ran out of time or memory or ended without an answer, or its
// pictures did not keep to the contract.
export const FAILURES = Object.freeze(['pet-unreadable', 'breed-missing', 'bundle-format', 'draw-failed', 'limits', 'timeout', 'memory',
 'child-failed', 'output-invalid']);
// A child's answers that leave the pet waiting, without a .failed: its file went while it was drawn (what it has goes as
// any pet's that left), or the bundle could not be fetched (a later pass tries again).
const WAITING = new Set(['pet-gone', 'bundle-unavailable']);
// The service's limits: seconds between passes, seconds a pet's child may take, its heap in MiB, the most pets a pass
// takes up, the most folders a pass removes, seconds a pet's pictures stay after its file has gone, seconds between
// heartbeats (the bot waits two minutes).
export const SERVICE = Object.freeze({ interval: 30, timeout: 60, heap: 768, queue: 20, removals: 100, keep: 600, heartbeat: 10 });
// What the bot's user may do with the folder's entries: read a file, read and enter a folder.
const FILE_MODE = 0o644, FOLDER_MODE = 0o755;
const MAX_OUTPUT = 1024 * 1024;
// Earlier drawings failed on inherited outline colour -1. Retry those failure records once.
const DRAW_VERSION = 2;
// A child's environment: PATH and, on Windows, SystemRoot (which Windows' network layer needs), none of the service's
// own settings.
const childEnvironment = () => ({ PATH: process.env.PATH ?? '', ...(process.env.SystemRoot ? { SystemRoot: process.env.SystemRoot } : {}) });

// The pets the store holds, by ID: the file of each (in available/ or claimed/; a pending upload is not one yet), its
// size and its modification time in whole milliseconds.
export async function rehomedPets(rehomingDir) {
 const pets = new Map();
 for (const [folder, pattern] of [['available', AVAILABLE], ['claimed', CLAIMED]]) {
  const entries = await readdir(join(rehomingDir, folder), { withFileTypes: true }).catch(error => {
   if (error?.code === 'ENOENT') return [];
   throw error;
  });
  for (const entry of entries) {
   const match = pattern.exec(entry.name);
   if (!match || !entry.isFile()) continue;
   const path = join(rehomingDir, folder, entry.name), info = await stat(path).catch(() => null);
   if (info) pets.set(match[1], { id: match[1], path, size: info.size, mtimeMs: Math.trunc(info.mtimeMs) });
  }
 }
 return pets;
}

// Whether a set's contract, as a child answered it, keeps to the contract (set.mjs setContract: these keys and no
// others) and to the limits, before it is installed.
export function contractValid(set, { size, fileBytes, maxSide }) {
 const whole = (value, low, high) => Number.isInteger(value) && value >= low && value <= high;
 const keys = (item, names) => item !== null && typeof item === 'object' && !Array.isArray(item) && Object.keys(item).sort().join() === names;
 const picture = (item, file) => item.file === file && whole(item.width, 1, maxSide) && whole(item.height, 1, maxSide) && whole(item.bytes, 1, fileBytes);
 return keys(set, 'animations,still,version') && set.version === 1 && keys(set.still, 'bytes,file,height,width') &&
  picture(set.still, 'still.png') && Array.isArray(set.animations) && set.animations.length <= size &&
  set.animations.every((item, index) => keys(item, 'bytes,clip,durationMs,file,frames,height,width') && picture(item, animationFile(index)) &&
   item.width === set.still.width && item.height === set.still.height && whole(item.clip, 0, 4095) && whole(item.frames, 1, 400) &&
   item.durationMs === item.frames * 50);
}

// options: rehomingDir, picturesDir, cacheDir (default PICTURES_DIR/.cache), bundle ({url} of a game server, or {dir}),
// interval, timeout, keep, heartbeat (seconds), heap (MiB), queue, removals (SERVICE), size, bytes, fileBytes, maxSide
// (set.mjs SET), seed (the fur's). command and args: how a child is started (by default this Node with child.mjs), log:
// where a line of JSON about each event goes, clock: the time in milliseconds.
export function createService({ rehomingDir, picturesDir, cacheDir = join(picturesDir, '.cache'), bundle, interval = SERVICE.interval,
 timeout = SERVICE.timeout, heap = SERVICE.heap, queue = SERVICE.queue, removals = SERVICE.removals, keep = SERVICE.keep,
 heartbeat = SERVICE.heartbeat, size = SET.size, bytes = SET.bytes, fileBytes = SET.fileBytes, maxSide = SET.maxSide, seed = 1,
 command = process.execPath, args = job => [`--max-old-space-size=${heap}`, CHILD, JSON.stringify(job)],
 log = line => console.log(JSON.stringify(line)), clock = Date.now }) {
 const source = bundle?.url ? httpSource({ url: bundle.url, cacheDir }) : folderSource(bundle.dir);
 const sets = { size, bytes, fileBytes, maxSide };
 // A pet waiting on an unavailable bundle file goes behind the other jobs in the next pass.
 const deferred = new Map();
 let sequence = 0;
 // left: since when (clock) each pet with pictures has been missing from the store.
 let stopping = false, child = null, wake = null, pruned = null, left = new Map();

 async function writeAtomic(file, text) {
  const temporary = join(picturesDir, `.${randomBytes(6).toString('hex')}.tmp`);
  await writeFile(temporary, text);
  await chmod(temporary, FILE_MODE);
  await rename(temporary, file);
 }
 // Written in place: the bot reads its modification time only, and a pass's sweep may run while it is written.
 async function beat() {
  const file = join(picturesDir, '.heartbeat');
  await writeFile(file, `${clock()}\n`);
  await chmod(file, FILE_MODE);
 }
 async function failure(id) {
  return readFile(join(picturesDir, `${id}.failed`), 'utf8').then(JSON.parse).catch(() => null);
 }
 async function fail(pet, reason, manifest) {
  await rm(join(picturesDir, pet.id), { recursive: true, force: true });
  await writeAtomic(join(picturesDir, `${pet.id}.failed`), JSON.stringify({ version: 1, reason,
   ...(reason === 'draw-failed' ? { drawVersion: DRAW_VERSION } : {}),
   source: { size: pet.size, mtimeMs: pet.mtimeMs }, bundle: manifest?.id ?? null, ...(pet.single ? { single: true } : {}) }) + '\n');
  log({ event: 'failed', id: pet.id, reason });
 }

 // Removes, at most removals of them, the folders and failures of pets the store has not held for keep seconds, and
 // the staging folders and temporary files a stopped pass left. Only names of these forms are touched. A pet is never
 // removed on the pass that first misses it: the store moves a pet between available/ and claimed/ by a rename, which
 // one listing can miss, and the next finds it again.
 async function sweep(pets) {
  const now = clock(), seen = new Map();
  let removed = 0;
  for (const entry of await readdir(picturesDir, { withFileTypes: true })) {
   const folder = entry.isDirectory() && PET_ID.test(entry.name) ? entry.name : null;
   const failed = entry.isFile() ? /^([0-9a-f]{24})\.failed$/.exec(entry.name)?.[1] ?? null : null;
   const leftover = (entry.isDirectory() && /^\.staging-[0-9a-f]{24}$/.test(entry.name)) || (entry.isFile() && /^\.[0-9a-f]{12}\.tmp$/.test(entry.name));
   const id = folder ?? failed, gone = id !== null && !pets.has(id);
   if (gone) seen.set(id, left.get(id) ?? now);
   if (removed < removals && (leftover || (gone && now - seen.get(id) >= keep * 1000))) {
    await rm(join(picturesDir, entry.name), { recursive: true, force: true });
    removed++;
   }
  }
  left = seen;
  return removed;
 }

 // The bundle's manifest, {id, names}, or {error}: an error of the bundle's format is a failure of every pet waiting,
 // one of reaching it leaves them waiting for a later pass.
 async function probe() {
  try {
   const manifest = await bundleManifest(source);
   if (pruned !== manifest.id) { await pruneCache(cacheDir, manifest); pruned = manifest.id; }
   return manifest;
  } catch (error) {
   return { error: error?.code === 'bundle-format' ? 'bundle-format' : 'bundle-unavailable', id: error?.id ?? null };
  }
 }

 // Discord needs the whole set. A leftover index alone cannot supply the files the bot checks.
 async function complete(id) {
  const folder = join(picturesDir, id);
  const set = await readFile(join(folder, 'set.json'), 'utf8').then(JSON.parse).catch(() => null);
  if (!contractValid(set, SET) || !await filesPresent(folder, set)) return false;
  if (!size || set.animations.length) return true;
  // SET_SIZE=0 leaves every candidate untried. Keep a still if the renderer actually tried the clips.
  const report = await readFile(join(folder, 'report.json'), 'utf8').then(JSON.parse).catch(() => null);
  const rejected = report?.rejected;
  return !(Array.isArray(rejected) && rejected.length && rejected.every(item => item?.reason === 'cap'));
 }

 async function filesPresent(folder, set) {
  const present = await Promise.all([set.still, ...set.animations].map(item =>
   lstat(join(folder, item.file)).then(info => info.isFile() && info.size === item.bytes, () => false)));
  return present.every(Boolean);
 }

 // Try the oldest new jobs first, then jobs deferred by a bundle fetch in the order they last ran.
 async function pending(pets, manifest) {
  const chosen = [];
  for (const id of deferred.keys()) if (!pets.has(id)) deferred.delete(id);
  const order = pet => deferred.get(pet.id) ?? 0;
  for (const pet of [...pets.values()].sort((a, b) => order(a) - order(b) || a.mtimeMs - b.mtimeMs || a.id.localeCompare(b.id))) {
   if (chosen.length >= queue) break;
   if (await complete(pet.id)) continue;
   const last = await failure(pet.id);
   const changed = !last || last.source?.size !== pet.size || last.source?.mtimeMs !== pet.mtimeMs ||
    (last.reason === 'draw-failed' && (last.drawVersion ?? 1) < DRAW_VERSION) ||
    (last.reason === 'bundle-format' && manifest.id !== null && last.bundle !== manifest.id);
   if (changed) chosen.push(pet);
   else if (size > 1 && !last.single && (last.reason === 'timeout' || last.reason === 'memory')) {
    chosen.push({ ...pet, single: true });
   }
  }
  return chosen;
 }

 // A child's answer: {ok: true, set} or {ok: false, reason}.
 function runChild(job) {
  return new Promise(resolve => {
   let output = '', ended = false, timedOut = false;
   const worker = spawn(command, args(job), { stdio: ['ignore', 'pipe', 'ignore'], env: childEnvironment() });
   child = worker;
   const timer = setTimeout(() => { timedOut = true; worker.kill('SIGKILL'); }, timeout * 1000);
   worker.stdout.on('data', data => { if (output.length < MAX_OUTPUT) output += data; });
   const finish = (code, signal) => {
    if (ended) return;
    ended = true;
    clearTimeout(timer);
    child = null;
    const answer = (() => { try { return JSON.parse(output.trim().split('\n').at(-1)); } catch { return null; } })();
    if (timedOut) resolve({ ok: false, reason: 'timeout' });
    else if (code === 0 && answer?.ok === true) resolve({ ok: true, set: answer.set });
    else if (code === 2 && answer?.ok === false && (FAILURES.includes(answer.reason) || WAITING.has(answer.reason))) resolve({ ok: false, reason: answer.reason });
    else resolve({ ok: false, reason: signal === 'SIGABRT' || code === 134 ? 'memory' : 'child-failed' });
   };
   worker.on('error', () => finish(null, null));
   worker.on('close', finish);
  });
 }

 async function draw(pet, manifest) {
  deferred.delete(pet.id);
  if (manifest.error === 'bundle-format') return fail(pet, 'bundle-format', manifest);
  const staging = join(picturesDir, `.staging-${pet.id}`), started = clock();
  await rm(staging, { recursive: true, force: true });
  await mkdir(staging);
  await chmod(staging, FOLDER_MODE);
  const limits = pet.single ? { ...sets, size: 1 } : sets;
  const result = await runChild({ pet: pet.path, filesDir: join(rehomingDir, 'files', pet.id), out: staging, bundle: bundle.url ? { url: bundle.url, cacheDir } : { dir: bundle.dir },
   cacheDir, ...limits, seed });
  if (result.ok && contractValid(result.set, limits)) {
   const listed = [result.set.still, ...result.set.animations];
   const files = await readdir(staging).catch(() => []);
   if (await filesPresent(staging, result.set) && files.every(name => name === 'report.json' || listed.some(item => item.file === name))) {
    // The child's files have the modes its umask gave them; the bot's user must read them.
    for (const name of files) await chmod(join(staging, name), FILE_MODE);
    const target = join(picturesDir, pet.id);
    await rm(target, { recursive: true, force: true });
    await rename(staging, target);
    await writeSetJson(target, result.set);
    await rm(join(picturesDir, `${pet.id}.failed`), { force: true });
    log({ event: 'drawn', id: pet.id, animations: result.set.animations.length, ms: clock() - started });
    return;
   }
  }
  await rm(staging, { recursive: true, force: true });
  if (result.reason === 'bundle-unavailable') {
   deferred.set(pet.id, ++sequence);
   log({ event: 'waiting', id: pet.id, reason: result.reason });
  }
  if (stopping || WAITING.has(result.reason)) return;
  await fail(pet, result.ok ? 'output-invalid' : result.reason, manifest);
 }

 // One pass: the heartbeat, the pets that left, then the pets waiting, one at a time.
 async function pass() {
  if (await mkdir(picturesDir, { recursive: true }) !== undefined) await chmod(picturesDir, FOLDER_MODE);
  await beat();
  const pets = await rehomedPets(rehomingDir), removed = await sweep(pets), manifest = await probe();
  if (manifest.error === 'bundle-unavailable') log({ event: 'bundle', state: 'unavailable' });
  const chosen = manifest.error === 'bundle-unavailable' ? [] : await pending(pets, manifest);
  log({ event: 'pass', pets: pets.size, removed, queued: chosen.length });
  for (const pet of chosen) {
   if (stopping) break;
   await draw(pet, manifest);
  }
 }

 // Passes until stopped, and the heartbeat every heartbeat seconds meanwhile: from this process, so that it goes on
 // while a child draws and between passes.
 async function run() {
  const ticker = setInterval(() => beat().catch(() => {}), heartbeat * 1000);
  try {
   while (!stopping) {
    try { await pass(); } catch (error) { log({ event: 'pass-failed', error: String(error?.message ?? error) }); }
    if (stopping) break;
    await new Promise(resolve => {
     const timer = setTimeout(resolve, interval * 1000);
     wake = () => { clearTimeout(timer); resolve(); };
    });
    wake = null;
   }
  } finally { clearInterval(ticker); }
 }

 // Stops after the pet in hand: its child is ended and its staging folder removed.
 function stop() {
  stopping = true;
  if (child) {
   const ending = child;
   ending.kill('SIGTERM');
   setTimeout(() => ending.kill('SIGKILL'), 2000).unref?.();
  }
  wake?.();
 }
 return { pass, run, stop };
}

// The service's options from command-line options (flags, as main.mjs parses them) over environment variables (env):
// REHOMING_DIR, PICTURES_DIR, CACHE_DIR, BUNDLE_URL (or --bundle DIR, a bundle folder), INTERVAL_SECONDS,
// TIMEOUT_SECONDS, HEAP_MB, QUEUE_SIZE, REMOVALS_PER_PASS, KEEP_SECONDS, HEARTBEAT_SECONDS, SET_SIZE, SET_BYTES,
// FILE_BYTES, MAX_SIDE. A heartbeat is at most 30 seconds apart, and a set at most what the bot takes (set.mjs SET).
// Throws a sentence that names what is missing or wrong.
export function serviceOptions(flags, env) {
 const pick = (flag, name) => flags[flag] ?? env[name];
 const number = (flag, name, fallback, low, high) => {
  const text = pick(flag, name);
  if (text === undefined || text === '') return fallback;
  if (!/^[0-9]{1,10}$/.test(text) || Number(text) < low || Number(text) > high) throw Error(`${name} (--${flag}) takes a whole number from ${low} to ${high}.`);
  return Number(text);
 };
 const rehomingDir = pick('rehoming', 'REHOMING_DIR'), picturesDir = pick('pictures', 'PICTURES_DIR');
 if (!rehomingDir) throw Error('Set REHOMING_DIR (--rehoming) to the rehoming store\'s folder.');
 if (!picturesDir) throw Error('Set PICTURES_DIR (--pictures) to the folder the pictures go to.');
 const url = pick('bundle-url', 'BUNDLE_URL'), dir = flags.bundle;
 if (!url && !dir) throw Error('Set BUNDLE_URL (--bundle-url) to the game server\'s bundle address, as http://game:8081/api/native-application/.');
 return { rehomingDir, picturesDir, cacheDir: pick('cache', 'CACHE_DIR') || join(picturesDir, '.cache'), bundle: url ? { url } : { dir },
  interval: number('interval', 'INTERVAL_SECONDS', SERVICE.interval, 1, 86400), timeout: number('timeout', 'TIMEOUT_SECONDS', SERVICE.timeout, 5, 3600),
  heap: number('heap', 'HEAP_MB', SERVICE.heap, 128, 16384), queue: number('queue', 'QUEUE_SIZE', SERVICE.queue, 1, 10000),
  removals: number('removals', 'REMOVALS_PER_PASS', SERVICE.removals, 1, 100000), keep: number('keep', 'KEEP_SECONDS', SERVICE.keep, 1, 604800),
  heartbeat: number('heartbeat', 'HEARTBEAT_SECONDS', SERVICE.heartbeat, 1, 30), size: number('set-size', 'SET_SIZE', SET.size, 0, SET.size),
  bytes: number('set-bytes', 'SET_BYTES', SET.bytes, 1024, 1073741824), fileBytes: number('file-bytes', 'FILE_BYTES', SET.fileBytes, 1024, SET.fileBytes),
  maxSide: number('max-side', 'MAX_SIDE', SET.maxSide, 64, SET.maxSide) };
}
