// The breeds of the game's built bundle, for the pet pictures (port tool, tools/petz/pet_picture): the folder the server
// sends as /api/native-application/ (build/resources/petz/native-application), read through the game's own loader
// (native-application-loader.js openNativeApplicationBundle: every file checked against the manifest's size and
// SHA-256, a JPEG XL form rebuilt by the vendored decoder on this thread). Opening reads the manifest and the packets;
// a breed's byte files (its module, its species library, Petz 5 Rez.dll's segment) are loaded when a pet of that breed
// is first drawn, and its packet becomes a provider as the game makes one (createNativeStartupResourcesFromPayload),
// the Bunny's with its look textures (native-bunny-looks.js nativeBunnyLooksPacket). The providers share one module
// registry and one editor reader (browser-pet-editor-tool.js createBrowserPetEditorPreview).
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { webcrypto } from 'node:crypto';
import { openNativeApplicationBundle } from '../../../web/petz/native-application-loader.js';
import { createBrowserPictureKeeper } from '../../../web/shared/browser-picture-keep.js';
import { createNativeResourceModuleRegistry, createNativeStartupResourcesFromPayload } from '../../../web/petz/native-texture-resources.js';
import { createBrowserPetEditorPreview } from '../../../web/petz/browser-pet-editor-tool.js';
import { nativeBunnyLooksPacket } from '../../../web/petz/native-bunny-looks.js';

const BUNNY = 'Catz/Bunny.cat';
const stem = container => container.slice(container.lastIndexOf('/') + 1).replace(/\.[^.]*$/, '');
// The byte files a packet refers into ({$nativeBytes: [file, offset, size(, 1)]}).
function byteFiles(value, names = new Set()) {
 if (!value || typeof value !== 'object' || ArrayBuffer.isView(value)) return names;
 if (Array.isArray(value.$nativeBytes)) { if (typeof value.$nativeBytes[0] === 'string') names.add(value.$nativeBytes[0]); return names; }
 for (const child of Array.isArray(value) ? value : Object.values(value)) byteFiles(child, names);
 return names;
}

// directory: the bundle's folder. Answers {reader, breedFor(appearance)}; breedFor answers the editor's breed row of a
// pet's breed ({breedName, species}) once its resources are in, or null when the bundle has no such breed.
export async function openBundleBreeds(directory) {
 const fetchImpl = async url => {
  const name = url.slice(url.lastIndexOf('/') + 1).replace(/\?.*$/, '');
  if (!/^(?:manifest|[0-9a-f]{64})\.(?:json|bin)$/.test(name)) return { ok: false, status: 404 };
  let bytes;
  try { bytes = await readFile(join(directory, name)); } catch (error) { if (error?.code === 'ENOENT') return { ok: false, status: 404 }; throw error; }
  return { ok: true, status: 200, json: async () => JSON.parse(new TextDecoder().decode(bytes)),
   arrayBuffer: async () => bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) };
 };
 const bundle = await openNativeApplicationBundle({ manifestUrl: '/native-application/manifest.json', fetchImpl, cryptoImpl: webcrypto,
  cacheStorage: null, pictureKeeper: createBrowserPictureKeeper({ Worker: null }) });
 const payload = bundle.payload({ partial: true });
 if (!Array.isArray(payload.breeds)) throw Error('The bundle has no breed packets.');
 const registry = createNativeResourceModuleRegistry(), breeds = [], reader = createBrowserPetEditorPreview({ breeds, registry }), made = new Set();
 async function breedFor({ breedName, species }) {
  const name = String(breedName).toLowerCase();
  const packet = payload.breeds.find(p => p?.species === species && typeof p.modules?.[0]?.container === 'string' && stem(p.modules[0].container).toLowerCase() === name);
  if (!packet) return null;
  if (!made.has(packet.breedId)) {
   const bunny = packet.modules[0].container === BUNNY, files = byteFiles(packet);
   if (bunny) byteFiles(payload.bunnyLooks, files);
   await bundle.loadModules([...files]);
   bundle.attach(packet);
   if (bunny) bundle.attach(payload.bunnyLooks);
   const provider = await createNativeStartupResourcesFromPayload({ payload: bunny ? nativeBunnyLooksPacket(packet, payload.bunnyLooks) : packet,
    breedId: packet.breedId, moduleRegistry: registry });
   breeds.push({ provider });
   made.add(packet.breedId);
  }
  return reader.breeds().find(row => row.id === packet.breedId) ?? null;
 }
 return { reader, breedFor };
}
