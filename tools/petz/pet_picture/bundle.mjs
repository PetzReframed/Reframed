// The breeds of the game's built bundle, for the pet pictures (port tool, tools/petz/pet_picture): the bundle the server
// sends as /api/native-application/, read through the game's own loader (native-application-loader.js
// openNativeApplicationBundle: every file checked against the manifest's size and SHA-256, a JPEG XL form rebuilt by
// the vendored decoder on this thread). Opening reads the manifest and the packets; a breed's byte files (its module,
// its species library, Petz 5 Rez.dll's segment) are loaded when a pet of that breed is first drawn, and its packet
// becomes a provider as the game makes one (createNativeStartupResourcesFromPayload), the Bunny's with its look
// textures (native-bunny-looks.js nativeBunnyLooksPacket). The providers share one module registry and one editor reader
// (browser-pet-editor-tool.js createBrowserPetEditorPreview).
// The bundle comes from a folder (folderSource: build/resources/petz/native-application, for the tests and the
// command-line tool) or from a running game server (httpSource: its /api/native-application/ address), whose
// content-addressed files are kept in a cache folder.
import { readFile, writeFile, rename, readdir, unlink, mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { createHash, webcrypto, randomBytes } from 'node:crypto';
import { openNativeApplicationBundle } from '../../../web/petz/native-application-loader.js';
import { createBrowserPictureKeeper } from '../../../web/shared/browser-picture-keep.js';
import { createNativeResourceModuleRegistry, createNativeStartupResourcesFromPayload } from '../../../web/petz/native-texture-resources.js';
import { createNativeClothingResourcesFromPayload } from '../../../web/petz/native-clothing-resources.js';
import { createBrowserPetEditorPreview } from '../../../web/petz/browser-pet-editor-tool.js';
import { nativeBunnyLooksPacket } from '../../../web/petz/native-bunny-looks.js';
import { prepareCustomBreedFile } from '../../../web/petz/custom-breed-file.js';

const BUNNY = 'Catz/Bunny.cat';
// The bundle formats the loader reads (native-application-loader.js); another is refused with code 'bundle-format'.
export const BUNDLE_FORMATS = Object.freeze(['petz-native-application-v1', 'petz-native-application-v2']);
// A bundle file's name: the manifest, or a content-addressed file named by its SHA-256.
const NAME = /^(?:manifest|[0-9a-f]{64})\.(?:json|bin)$/, ADDRESSED = /^([0-9a-f]{64})\.(?:json|bin)$/;
const stem = container => container.slice(container.lastIndexOf('/') + 1).replace(/\.[^.]*$/, '');
const sha256 = bytes => createHash('sha256').update(bytes).digest('hex');
const failed = (code, message) => Object.assign(Error(message), { code });
// A response as the loader reads one.
const answer = bytes => ({ ok: true, status: 200, json: async () => JSON.parse(new TextDecoder().decode(bytes)),
 arrayBuffer: async () => bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) });
const nameOf = url => String(url).slice(String(url).lastIndexOf('/') + 1).replace(/\?.*$/, '');
// The byte files a packet refers into ({$nativeBytes: [file, offset, size(, 1)]}).
function byteFiles(value, names = new Set()) {
 if (!value || typeof value !== 'object' || ArrayBuffer.isView(value)) return names;
 if (Array.isArray(value.$nativeBytes)) { if (typeof value.$nativeBytes[0] === 'string') names.add(value.$nativeBytes[0]); return names; }
 for (const child of Array.isArray(value) ? value : Object.values(value)) byteFiles(child, names);
 return names;
}

// A bundle in a folder: the loader's fetch over its files.
export function folderSource(directory) {
 return async url => {
  const name = nameOf(url);
  if (!NAME.test(name)) return { ok: false, status: 404 };
  try { return answer(await readFile(join(directory, name))); } catch (error) { if (error?.code === 'ENOENT') return { ok: false, status: 404 }; throw error; }
 };
}

// A bundle from a running game server: url, the address its files are under (http or https, as
// http://game:8081/api/native-application/), and no default, so that no machine is named here. A content-addressed
// file is kept in cacheDir under its own name once its bytes hash to that name, and read from there again after the
// same check; the manifest is fetched every time. timeoutMs bounds each request. fetchImpl: the platform's fetch.
export function httpSource({ url, cacheDir, timeoutMs = 30000, fetchImpl = globalThis.fetch }) {
 let base;
 try { base = new URL(String(url).endsWith('/') ? url : `${url}/`); } catch { throw failed('bundle-url', 'The bundle address is not a URL.'); }
 if (!['http:', 'https:'].includes(base.protocol) || base.username || base.password || base.search || base.hash) {
  throw failed('bundle-url', 'The bundle address must be a plain http or https URL.');
 }
 if (typeof cacheDir !== 'string' || !cacheDir) throw TypeError('The bundle from a server needs a cache folder.');
 return async requested => {
  const name = nameOf(requested), addressed = ADDRESSED.exec(name);
  if (!NAME.test(name)) return { ok: false, status: 404 };
  if (addressed) {
   const kept = await readFile(join(cacheDir, name)).catch(error => { if (error?.code === 'ENOENT') return null; throw error; });
   if (kept && sha256(kept) === addressed[1]) return answer(kept);
  }
  let response;
  try { response = await fetchImpl(new URL(name, base), { signal: AbortSignal.timeout(timeoutMs) }); }
  catch (error) { throw failed('bundle-unavailable', `The bundle could not be fetched: ${error?.message ?? error}`); }
  if (!response.ok) return { ok: false, status: response.status };
  const bytes = new Uint8Array(await response.arrayBuffer());
  if (addressed) {
   if (sha256(bytes) !== addressed[1]) return { ok: false, status: 502 };
   await mkdir(cacheDir, { recursive: true });
   const temporary = join(cacheDir, `.${name}.${randomBytes(6).toString('hex')}.tmp`);
   await writeFile(temporary, bytes);
   await rename(temporary, join(cacheDir, name));
  }
  return answer(bytes);
 };
}

// The bundle's manifest, read through source (a loader's fetch): its identity (the SHA-256 of its bytes) and the file
// names it holds. A format the loader does not read is refused with code 'bundle-format' (the error carries the
// manifest's identity as id), a manifest that cannot be read with 'bundle-unavailable'.
export async function bundleManifest(source) {
 let response;
 try { response = await source('/native-application/manifest.json'); }
 catch (error) { throw error?.code ? error : failed('bundle-unavailable', `The bundle could not be read: ${error?.message ?? error}`); }
 if (!response?.ok) throw failed('bundle-unavailable', `The bundle's manifest answered ${response?.status}.`);
 const bytes = new Uint8Array(await response.arrayBuffer()), id = sha256(bytes);
 let manifest;
 try { manifest = JSON.parse(new TextDecoder().decode(bytes)); } catch { throw Object.assign(failed('bundle-format', 'The bundle\'s manifest is not JSON.'), { id }); }
 if (!BUNDLE_FORMATS.includes(manifest?.format)) throw Object.assign(failed('bundle-format', 'The bundle\'s format is not one this tool reads.'), { id });
 const names = new Set();
 (function walk(value) {
  if (typeof value === 'string') { if (ADDRESSED.test(value)) names.add(value); return; }
  if (value && typeof value === 'object') for (const child of Object.values(value)) walk(child);
 })(manifest);
 return { id, format: manifest.format, names };
}

// Removes from cacheDir the content-addressed files the manifest does not name (an earlier bundle's), the rankings of
// another bundle (child.mjs cachedRanking) and the temporary files of writes that did not finish, at most limit.
export async function pruneCache(cacheDir, manifest, limit = 10000) {
 let removed = 0;
 const entries = await readdir(cacheDir).catch(error => { if (error?.code === 'ENOENT') return []; throw error; });
 for (const name of entries) {
  if (removed >= limit) break;
  const ranking = /^rank-([0-9a-f]{16})-(?:cat|dog)\.json$/.exec(name);
  if ((ADDRESSED.test(name) && !manifest.names.has(name)) || (ranking && ranking[1] !== manifest.id.slice(0, 16)) ||
      /^(?:\.[0-9a-f]{64}\.(?:json|bin)|rank-[0-9a-f]{16}-(?:cat|dog)\.json)\.[0-9a-f]{12}\.tmp$/.test(name)) {
   await unlink(join(cacheDir, name));
   removed++;
  }
 }
 return removed;
}

// source: a bundle folder (a path), or a loader's fetch (folderSource, httpSource). Answers {reader, breedFor(appearance),
// manifest}; breedFor answers the editor's breed row of a pet's breed ({breedName, species}) once its resources are in,
// or null when the bundle has no such breed.
export async function openBundleBreeds(source) {
 const fetchImpl = typeof source === 'string' ? folderSource(source) : source;
 const manifest = await bundleManifest(fetchImpl);
 const bundle = await openNativeApplicationBundle({ manifestUrl: '/native-application/manifest.json', fetchImpl, cryptoImpl: webcrypto,
  cacheStorage: null, pictureKeeper: createBrowserPictureKeeper({ Worker: null }) });
 const payload = bundle.payload({ partial: true });
 if (!Array.isArray(payload.breeds)) throw Error('The bundle has no breed packets.');
 const registry = createNativeResourceModuleRegistry(), breeds = [], reader = createBrowserPetEditorPreview({ breeds, registry }), made = new Set();
 async function customPacket(file, species) {
  // Packet construction follows shared LNZ references. It needs their contents
  // first, but only the directory entries of the animations and bitmaps.
  const library = species === 'cat' ? 'Catz 5 Rez.dll' : 'Dogz 5 Rez.dll';
  const definitions = payload.breeds.flatMap(packet => packet.modules.slice(1)
   .filter(module => module.container === library || module.container === 'Petz 5 Rez.dll')
   .flatMap(module => module.resources.filter(row => row.type === 'LNZ')));
  await bundle.loadModules([...byteFiles(definitions)]);
  bundle.attach(definitions);
  return prepareCustomBreedFile({ fileName: file.name, bytes: file.bytes, stockPackets: payload.breeds }).packet;
 }
 async function breedFor({ breedName, species }, file = null) {
  const name = String(breedName).toLowerCase();
  const packet = file ? await customPacket(file, species) :
   payload.breeds.find(p => p?.species === species && typeof p.modules?.[0]?.container === 'string' && stem(p.modules[0].container).toLowerCase() === name);
  if (!packet) return null;
  if (!made.has(packet.breedId)) {
   const bunny = packet.modules[0].container === BUNNY, files = byteFiles(packet);
   // Each clothing packet includes the full common bitmap library. A breed packet
   // only lists that breed's textures, while a saved coat can use any of them.
   const common = !made.size && payload.clothes?.[0];
   if (common) byteFiles(common, files);
   if (bunny) byteFiles(payload.bunnyLooks, files);
   await bundle.loadModules([...files]);
   if (common) {
    bundle.attach(common);
    await createNativeClothingResourcesFromPayload({ payload: common, clothingId: common.clothingId,
     moduleRegistry: registry, resourceRoot: 'C:\\Petz\\Resource' });
   }
   bundle.attach(packet);
   if (bunny) bundle.attach(payload.bunnyLooks);
   const provider = await createNativeStartupResourcesFromPayload({ payload: bunny ? nativeBunnyLooksPacket(packet, payload.bunnyLooks) : packet,
    breedId: packet.breedId, moduleRegistry: registry });
   breeds.push({ provider });
   made.add(packet.breedId);
  }
  return reader.breeds().find(row => row.id === packet.breedId) ?? null;
 }
 return { reader, breedFor, manifest };
}
