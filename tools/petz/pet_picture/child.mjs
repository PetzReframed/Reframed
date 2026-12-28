// One pet's set, drawn in a process of its own for the renderer service (service.mjs): it reads the pet's file, opens
// the bundle, draws the set (set.mjs drawSet) and writes its pictures and report.json into the folder it is given,
// never set.json, which the service writes once the folder is in place. Its answer is one JSON line on standard output:
// {ok: true, set: <set.json's contract>} or {ok: false, reason: <code>}: a code of service.mjs FAILURES, or pet-gone
// (the file went) or bundle-unavailable (the bundle could not be fetched), which leave the pet waiting.
//
//   node --max-old-space-size=MB tools/petz/pet_picture/child.mjs JOB
//
// JOB (JSON): {pet: the pet's file, out: the folder to write, bundle: {url, cacheDir} or {dir}, cacheDir: the folder of
// the cached rankings, optional filesDir for companion files, size, bytes, fileBytes, maxSide (set.mjs SET), seed (the fur's)}.
import { readFile, writeFile, rename, stat, mkdir } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { randomBytes } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { createPreviewModels } from '../../../web/petz/editor/preview-model.js';
import { CustomBreedError } from '../../../web/petz/custom-breed-file.js';
import { pictureAttachments, withLooseTextures } from './attachments.mjs';
import { openBundleBreeds, folderSource, httpSource } from './bundle.mjs';
import { petAppearance, previewSource, speciesResource, rankClips } from './render.mjs';
import { installSoftwareCanvas } from './canvas.mjs';
import { drawSet, writeSetFiles } from './set.mjs';

// The largest pet file read: the rehoming store keeps none larger than 1 MiB (server/petz/rehoming.py,
// PETZ_REHOMING_MAX_PET_BYTES).
const MAX_PET_BYTES = 1024 * 1024;
class Failure extends Error { constructor(reason) { super(reason); this.reason = reason; } }
const failure = reason => { throw new Failure(reason); };

// A species' ranking of a bundle (render.mjs rankClips), kept in cacheDir as rank-<bundle>-<species>.json.
export async function cachedRanking(cacheDir, bundleId, species, read) {
 const file = join(cacheDir, `rank-${bundleId.slice(0, 16)}-${species}.json`);
 const kept = await readFile(file, 'utf8').then(JSON.parse).catch(() => null);
 if (Array.isArray(kept)) return kept;
 const ranking = rankClips(read, species), temporary = `${file}.${randomBytes(6).toString('hex')}.tmp`;
 await mkdir(cacheDir, { recursive: true });
 await writeFile(temporary, JSON.stringify(ranking));
 await rename(temporary, file);
 return ranking;
}

async function drawPet(job) {
 const started = performance.now();
 let bytes;
 try {
  if ((await stat(job.pet)).size > MAX_PET_BYTES) failure('pet-unreadable');
  bytes = new Uint8Array(await readFile(job.pet));
 } catch (error) { if (error instanceof Failure) throw error; failure('pet-gone'); }
 let appearance, files;
 try {
  appearance = petAppearance(bytes);
  files = await pictureAttachments(job.filesDir, appearance);
 } catch { failure('pet-unreadable'); }
 let bundle;
 try {
  bundle = await openBundleBreeds(job.bundle.url ? httpSource({ url: job.bundle.url, cacheDir: job.bundle.cacheDir }) : folderSource(job.bundle.dir));
 } catch (error) { failure(error?.code === 'bundle-format' ? 'bundle-format' : 'bundle-unavailable'); }
 const breed = await bundle.breedFor(appearance, files.breed)
  .catch(error => failure(error instanceof CustomBreedError ? 'pet-unreadable' : 'bundle-unavailable'));
 if (!breed) failure('breed-missing');
 installSoftwareCanvas();
 const source = withLooseTextures(previewSource(bundle.reader), files.textures);
 const models = createPreviewModels(source, { missingTextures: 'undrawn', looseTextures: true, paletteOverride: files.palette });
 let set;
 try {
  const ranking = await cachedRanking(job.cacheDir, bundle.manifest.id, appearance.species, speciesResource(bundle.reader, breed));
  set = await drawSet({ models, reader: bundle.reader, breed, appearance, ranking, size: job.size, bytes: job.bytes,
   fileBytes: job.fileBytes, maxSide: job.maxSide, furSeed: job.seed });
 } catch (error) { failure(error?.code === 'limits' ? 'limits' : 'draw-failed'); }
 const contract = await writeSetFiles(job.out, set, { bundle: bundle.manifest.id, ms: Math.round(performance.now() - started) });
 return contract;
}

// Run as a process (not when a test imports cachedRanking).
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
 const say = value => new Promise(done => process.stdout.write(JSON.stringify(value) + '\n', done));
 let job = null;
 try { job = JSON.parse(process.argv[2]); } catch { job = null; }
 if (!job) await say({ ok: false, reason: 'child-failed' }).then(() => process.exit(2));
 await drawPet(job).then(set => say({ ok: true, set }).then(() => process.exit(0)),
  error => say({ ok: false, reason: error instanceof Failure ? error.reason : 'child-failed' }).then(() => process.exit(2)));
}
