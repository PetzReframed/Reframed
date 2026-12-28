// Companion filenames are resource identifiers only. The store uses numbered
// files and a manifest (server/petz/rehoming.py), never a player-supplied path.
import { createHash } from 'node:crypto';
import { lstat, open } from 'node:fs/promises';
import { join } from 'node:path';
import { readPaletteFile, paletteFileName } from '../../../web/shared/browser-palette-file.js';
import { previewDefinition, previewTextureList } from '../../../web/petz/editor/preview-model.js';
import { checkLocalFile } from '../../../web/petz/browser-local-files-types.js';

const MiB = 1024 * 1024;
const limits = new Map([['catz', 4 * MiB], ['dogz', 4 * MiB], ['palettes', 8 * MiB],
 ['textures', 54 + 3 * MiB], ['sounds', 32 * MiB]]);
function invalid() { throw Error('Invalid picture attachment.'); }

async function boundedFile(path, limit) {
 const stat = await lstat(path);
 if (!stat.isFile() || stat.size < 1 || stat.size > limit) invalid();
 const handle = await open(path, 'r');
 try {
  const bytes = new Uint8Array(stat.size);
  // Keep the allocation bounded even if the file grows.
  for (let at = 0; at < bytes.length;) {
   const { bytesRead } = await handle.read(bytes, at, bytes.length - at, at);
   if (!bytesRead) invalid();
   at += bytesRead;
  }
  return bytes;
 } finally { await handle.close(); }
}

export async function pictureAttachments(directory, appearance) {
 const result = { breed: null, palette: null, textures: new Map() };
 if (!directory) return result;
 let rows;
 try {
  if (!(await lstat(directory)).isDirectory()) invalid();
  rows = JSON.parse(new TextDecoder().decode(await boundedFile(join(directory, 'manifest.json'), 65536)));
 } catch (error) { if (error.code === 'ENOENT') return result; throw error; }
 if (!Array.isArray(rows) || rows.length > 64) invalid();
 const { species, breedName } = appearance;
 let total = 0, requested;
 for (const [index, row] of rows.entries()) {
  const { folder, name, bytes: size, sha256 } = row;
  if (!limits.has(folder) || typeof name !== 'string' || name.length > 108 || /[\\/:*?"<>|\x00-\x1f]/.test(name) ||
      !Number.isSafeInteger(size) || size < 1 || size > limits.get(folder) || (total += size) > 32 * MiB) invalid();
  if (folder === 'sounds') continue;
  const texture = name.slice(0, -4).toUpperCase();
  if (folder === 'textures') {
   requested ??= new Set(previewTextureList(previewDefinition(appearance.adult, 'adult', species), { looseTextures: true }).map(item => item.name));
   if (!requested.has(texture)) continue;
   if (result.textures.has(texture)) invalid();
  } else if (folder === 'palettes') {
   if (result.palette) invalid();
   paletteFileName(name);
  } else if (result.breed || folder !== species + 'z' || name.toLowerCase() !== breedName.toLowerCase() + '.' + species) invalid();
  const bytes = await boundedFile(join(directory, index + '.bin'), size);
  if (bytes.length !== size || createHash('sha256').update(bytes).digest('hex') !== sha256) invalid();
  if (folder === 'textures') {
   const { width, height, bits } = checkLocalFile(folder, name, bytes).info;
   if ((bits === 8 || bits === 24) && width <= 1024 && height <= 1024) result.textures.set(texture, bytes);
  } else if (folder === 'palettes') {
   const table = readPaletteFile(bytes);
   result.palette = Array.from({ length: 256 }, (_, i) => '#' + [2, 1, 0]
    .map(channel => table[4 * i + channel].toString(16).padStart(2, '0')).join(''));
  } else result.breed = { name, bytes };
 }
 return result;
}

export function withLooseTextures(source, textures) {
 if (!textures.size) return source;
 return request => {
  const answer = source(request);
  for (const row of answer.resources ?? []) {
   // As in native-texture-bitmap-base.js, try a loose bitmap only after library lookup fails.
   if (row.type === 'BMP' && textures.has(row.name) && !row.bytes.some(Boolean)) row.bytes = [textures.get(row.name)];
  }
  return answer;
 };
}
