// One upload per child process. Only the server's installed bundle is opened.
import { isAbsolute, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { checkLocalFile } from '../../../web/petz/browser-local-files-types.js';
import { createPreviewModels, previewDefinition, previewTextureList } from '../../../web/petz/editor/preview-model.js';
import { paletteFileName, readPaletteFile } from '../../../web/shared/browser-palette-file.js';
import { encodePhotoRgbaPng } from '../../../web/shared/browser-photo-encoding.js';
import { projectModel } from '../../../web/shared/renderer.js';
import { withLooseTextures } from '../pet_picture/attachments.mjs';
import { openBundleBreeds } from '../pet_picture/bundle.mjs';
import { installSoftwareCanvas, SoftwareCanvas } from '../pet_picture/canvas.mjs';
import { clipRenderer, drawFrames, loadClip, petAppearance, previewSource } from '../pet_picture/render.mjs';
import { unionBox } from '../pet_picture/set.mjs';

const MiB = 1024 * 1024, CELL = 224, SIDE = CELL * 4;
const LIMITS = new Map([['catz', 4 * MiB], ['dogz', 4 * MiB], ['palettes', 8 * MiB],
 ['textures', 54 + 3 * MiB], ['sounds', 32 * MiB]]);

// BDT group and four local frame indices. Rows are idle, walk, petting
// and held. Use the species' original frame ranges without running scripts.
// CAT actions 210, 1, 207, 43. DOG tail wag, then actions 11, 31, 3.
const ROWS = {
 cat: [[0, 0, 5, 10, 15], [384, 10, 15, 20, 25], [192, 25, 30, 35, 40], [243, 13, 16, 20, 23]],
 dog: [[427, 0, 7, 14, 21], [104, 6, 10, 13, 17], [61, 0, 3, 6, 9], [74, 0, 4, 8, 12]],
};

function invalid() { throw Error('Unsupported pet or companion file.'); }

function decode(value, limit) {
 if (typeof value !== 'string' || !value || value.length > 4 * Math.ceil(limit / 3)) invalid();
 const bytes = Buffer.from(value, 'base64');
 if (!bytes.length || bytes.length > limit || bytes.toString('base64') !== value) invalid();
 return new Uint8Array(bytes.buffer, bytes.byteOffset, bytes.length);
}

// As for pictureAttachments, file names identify resources. The server
// supplies the contents in memory, so no player-provided path is opened.
export function companions(files, appearance) {
 if (!Array.isArray(files) || files.length > 64) invalid();
 const result = { breed: null, textures: new Map(), palette: null };
 let remaining = 32 * MiB;
 for (const { folder, name, data } of files) {
  if (!LIMITS.has(folder) || typeof name !== 'string' || name.length > 108 || /[\\/:*?"<>|\x00-\x1f]/.test(name)) invalid();
  const bytes = decode(data, Math.min(remaining, LIMITS.get(folder)));
  remaining -= bytes.length;
  if (folder === 'sounds') continue;
  if (folder === 'textures') {
   const key = name.slice(0, -4).toUpperCase();
   const { width, height, bits } = checkLocalFile(folder, name, bytes).info;
   if (bits !== 8 || width > 256 || height > 256 || result.textures.has(key)) invalid();
   result.textures.set(key, bytes);
  } else if (folder === 'palettes') {
   if (result.palette) invalid();
   paletteFileName(name);
   const table = readPaletteFile(bytes);
   result.palette = Array.from({ length: 256 }, (_, index) => '#' + [2, 1, 0]
    .map(channel => table[4 * index + channel].toString(16).padStart(2, '0')).join(''));
  } else {
   const { breedName, species } = appearance;
   if (result.breed || folder !== species + 'z' || name.toLowerCase() !== breedName.toLowerCase() + '.' + species) invalid();
   result.breed = { name, bytes };
  }
 }
 return result;
}

// The preview samples a 256-pixel square even when a save gives a different
// tiling extent. Keep each bitmap at its own size. A private name per row
// lets the whitespace-delimited preview look up filenames containing spaces.
export function onlineTextures(saved, read) {
 const parse = text => previewDefinition(text, 'adult', saved.species);
 const rows = parse(saved.adult).get('texture list') ?? [];
 if (!rows.length) return { appearance: saved, source: read };
 if (rows.length > 256) invalid();
 const names = new Map();
 let active = false, index = 0;
 const adult = saved.adult.replace(/[^\r\n]+/g, line => {
  const text = line.split(/;|\/\//, 1)[0].trim();
  if (text.startsWith('[')) active = !index && /^\[texture list\]/i.test(text);
  if (!active || !text || text.startsWith('[') || index === rows.length) return line;
  const match = /^(.{1,255}\.bmp)[ \t]+(-?\d{1,3})(?:[ \t]+(\d{1,3})(?:[ \t]*,[ \t]*|[ \t]+)(\d{1,3}))?$/i.exec(text);
  if (!match || match.slice(3).some(size => size !== undefined && (+size < 1 || +size > 256))) invalid();
  const name = match[1].split(/[\\/]/).at(-1).slice(0, -4);
  if (!name || name.trim() !== name || /[\x00-\x1f]/.test(name)) invalid();
  const alias = 'T' + index++;
  names.set(alias, name.toUpperCase());
  return alias + '.bmp ' + match[2] + ' 256 256';
 });
 if (index !== rows.length || previewTextureList(parse(adult)).length !== rows.length) invalid();
 function source(request) {
  if (!request?.resources) return read(request);
  const resources = request.resources.map(item => item.type === 'BMP'
   ? { ...item, name: names.get(item.name) } : item);
  const result = read({ ...request, resources });
  for (const [i, item] of (result.resources ?? []).entries()) item.name = request.resources[i].name;
  return result;
 }
 return { appearance: { ...saved, adult }, source };
}

async function row(models, breed, appearance, [clip, ...frames], index) {
 const loaded = await loadClip({ models, breed, appearance, clip });
 const renderer = clipRenderer(loaded, appearance, { yaw: -48, blink: index === 0 ? frames[2] : null });
 try {
  const images = frames.map(frame => {
   const image = drawFrames(renderer, [frame]);
   if (image.clipped || image.coverage[0] < .9) invalid();
   // The walk already travels along the floor. Remove its horizontal
   // displacement at the torso so the lobby can place the pet each tick.
   if (index === 1) {
    const torso = appearance.species === 'cat' ? 2 : 48;
    image.origin.x -= Math.round(projectModel(renderer.model, 0, 0, 1, frame)[torso].x);
   }
   return image;
  });
  return { images, box: unionBox(images) };
 } finally {
  renderer.dispose();
 }
}

export function atlas(rows) {
 const canvas = new SoftwareCanvas(SIDE, SIDE), context = canvas.getContext('2d');
 const scale = (CELL - 8) / Math.max(...rows.map(({ box }) => Math.max(box.width, box.height)));
 rows.forEach(({ images, box }, index) => {
  const left = (CELL - box.width * scale) / 2, top = (index + 1) * CELL - 4 - box.height * scale;
  images.forEach(({ origin, frames, width, height }, column) => {
   const source = new SoftwareCanvas(width, height);
   source.data.set(frames[0]);
   context.drawImage(source, column * CELL + left + (origin.x - box.left) * scale,
    top + (origin.y - box.top) * scale, width * scale, height * scale);
  });
 });
 const png = encodePhotoRgbaPng(SIDE, SIDE, canvas.data);
 if (png.length > 2 * MiB) invalid();
 return Buffer.from(png).toString('base64');
}

export async function render(directory, { pet, files = [] }) {
 if (!isAbsolute(directory)) invalid();
 const saved = petAppearance(decode(pet, MiB)), support = companions(files, saved);
 const bundle = await openBundleBreeds(directory), breed = await bundle.breedFor(saved, support.breed);
 if (!breed) invalid();
 installSoftwareCanvas();
 const { appearance, source } = onlineTextures(saved, withLooseTextures(previewSource(bundle.reader), support.textures));
 const models = createPreviewModels(source, { paletteOverride: support.palette });
 const rows = [];
 for (const spec of ROWS[appearance.species]) rows.push(await row(models, breed, appearance, spec, rows.length));
 return { png: atlas(rows) };
}

async function input() {
 const chunks = [];
 let size = 0;
 for await (const chunk of process.stdin) {
  if ((size += chunk.length) > 44 * MiB + 65536) invalid();
  chunks.push(chunk);
 }
 return JSON.parse(Buffer.concat(chunks).toString('utf8'));
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
 try {
  const output = await render(process.argv[2], await input());
  process.stdout.write(JSON.stringify(output) + '\n');
 } catch {
  process.stdout.write(JSON.stringify({ error: 'Could not render this pet with its companion files.' }) + '\n');
  process.exitCode = 2;
 }
}
