// Web Worker for Breed Converter: renders live source/converted pet previews
// in isolation from the main thread without uploading any user files.
import { openNativeApplicationBundle } from '../native-application-loader.js';
import { createBrowserPictureKeeper } from '../../shared/browser-picture-keep.js';
import { nativeBunnyLooksPacket } from '../native-bunny-looks.js';
import { createPreviewModels } from '../editor/preview-model.js';
import { previewDefinitions } from '../editor/saved-appearance.js';
import { inspectPetAppearance, savedBodyFatness } from '../pet-save.js';
import { compileReframedPetToBinary, isReframedPetSaveBytes } from '../reframed-pet-save.js';
import { readPaletteFile, readActPalette } from '../../shared/browser-palette-file.js';
import { BaseTexturePreview, prepareBodyModel } from '../texture-body.js';

let bundlePromise = null;

async function getBundle() {
  if (!bundlePromise) {
    const keeper = createBrowserPictureKeeper({ slots: 1, Worker: null });
    bundlePromise = openNativeApplicationBundle({ pictureKeeper: keeper, cacheStorage: null })
      .finally(() => keeper.close());
  }
  return bundlePromise;
}

function paletteHexList(bytes, name) {
  const table = /\.act$/i.test(name) ? readActPalette(bytes) : readPaletteFile(bytes);
  return Array.from({ length: 256 }, (_, i) => '#' + [2, 1, 0]
    .map(c => table[i * 4 + c].toString(16).padStart(2, '0')).join(''));
}

async function renderPreviewFrames(payload) {
  const {
    petBytes,
    species,
    stage,
    clipIndex,
    paletteBytes,
    paletteName,
    textureFiles = [],
    yaw = 0,
    pitch = 0,
    roll = 0,
    blink = false,
  } = payload;
  let binary = petBytes;
  if (isReframedPetSaveBytes(binary)) binary = compileReframedPetToBinary(binary, { target: 'source' });
  const pet = inspectPetAppearance(binary, { needs: 'report', allowPetz4: true, savedColors: true });
  const age = stage === 'juvenile' ? 12 : 100;
  const fatness = savedBodyFatness(binary, pet);
  const defs = previewDefinitions(pet, { loose: true, seed: pet.lnzVariationSeed });
  const engine = species === 'dog' ? 'dog' : 'cat';

  const bundle = await getBundle();
  const app = bundle.payload({ partial: true });
  const breeds = app.breeds.filter(p => p.species === engine);
  const own = breeds.find(p =>
    p.modules[0].container.split('/').pop().split('.')[0].toLowerCase() === pet.breedName.toLowerCase());
  const packet = nativeBunnyLooksPacket(
    own ?? breeds.find(p => p.modules[0].container.split('/').pop().split('.')[0].toLowerCase() === (engine === 'cat' ? 'calico' : 'scottie')),
    app.bunnyLooks,
  );
  if (!packet) throw new Error('Could not load species animation bundle.');

  const kind = engine.toUpperCase();
  const clip = Number.isInteger(clipIndex) && clipIndex >= 0 ? clipIndex : 0;
  const wanted = new Set([`BHD:${kind}`, `LNZ:${kind}MASTER`, `BDT:${kind}${clip}`]);
  const libraryRows = packet.modules[1].resources.filter(r => wanted.has(`${r.type}:${r.name.toUpperCase()}`));
  const palRow = app.palette.resources.find(r => r.name === 'PALETTE');

  const pictures = new Map();
  for (const tf of textureFiles) {
    pictures.set(tf.name.replace(/^.*[\\/]/, '').replace(/\.bmp$/i, '').toUpperCase(), tf.bytes);
  }
  const stock = [];
  for (const source of [packet.modules[0], packet.modules[1], app.bunnyLooks]) {
    for (const row of source?.resources ?? []) {
      if (row.type !== 'BMP') continue;
      const key = row.name.toUpperCase();
      if (!pictures.has(key)) stock.push(row);
    }
  }
  const needed = [palRow, packet.breedModule, ...libraryRows, ...stock].filter(Boolean);
  const fileSet = new Set(needed.filter(r => r?.encoded?.$nativeBytes).map(r => r.encoded.$nativeBytes[0]));
  for (const file of fileSet) await bundle.loadModules([file]);
  bundle.attach(needed);

  const defaultPalette = Array.from({ length: 256 }, (_, i) => {
    const start = 54 + 4 * i;
    return '#' + [2, 1, 0].map(c => palRow.encoded[start + c].toString(16).padStart(2, '0')).join('');
  });
  const paletteOverride = paletteBytes ? paletteHexList(paletteBytes, paletteName || 'palette.bmp') : null;
  for (const row of stock) {
    const key = row.name.toUpperCase();
    if (!pictures.has(key) && row.encoded instanceof Uint8Array) pictures.set(key, row.encoded);
  }

  const breed = { id: packet.breedId, species: engine, container: packet.modules[0].container };
  const models = createPreviewModels(
    request => ({
      ready: true,
      module: packet.breedModule.encoded,
      resources: request.resources.map(({ type, name }) => ({
        type,
        name,
        bytes: type === 'BMP'
          ? [pictures.get(name)]
          : [null, libraryRows.find(row => row.type === type && row.name.toUpperCase() === name)?.encoded],
      })),
    }),
    { missingTextures: 'undrawn', looseTextures: true, loose: true, paletteOverride, defaultPalette },
  );

  const loaded = await models.load({
    adult: defs.adult,
    juvenile: defs.juvenile,
    furSeed: pet.lnzVariationSeed,
    breed,
    animation: clip,
  });
  const model = prepareBodyModel({ ...loaded.base, ...loaded.nativePasses() }, {
    attachments: true,
    projections: true,
    moves: true,
    head: true,
    extensions: true,
    legs: true,
    ears: true,
    feet: true,
    sizes: true,
    scales: true,
    ageAnatomy: true,
    age,
    fatness,
    allowInactiveProjections: true,
    actorRotations: loaded.base.frames.map(() => ({ yaw, pitch, roll, tilt: 0 })),
  });
  const preview = new BaseTexturePreview(model, loaded.pixels, {
    paintballs: true,
    eyelids: blink ? model.frames.map(() => ({ leftClosure: 100, rightClosure: 100, leftSlant: 0, rightSlant: 0 })) : null,
  });
  const width = 520, height = 360;
  const canvas = new OffscreenCanvas(width, height);
  const ctx = canvas.getContext('2d');
  const shots = [];
  for (let i = 0; i < Math.min(model.frames.length, 24); i++) {
    ctx.clearRect(0, 0, width, height);
    preview.draw(ctx, i, { width, height, centerX: width / 2, centerY: height * 0.56, scale: 0.75 });
    shots.push(await createImageBitmap(canvas));
  }
  return { shots, frameCount: shots.length };
}

self.addEventListener('message', async event => {
  const { id, type, payload } = event.data ?? {};
  if (type !== 'render') return;
  try {
    const result = await renderPreviewFrames(payload);
    self.postMessage({ id, ok: true, shots: result.shots, frameCount: result.frameCount }, result.shots);
  } catch (error) {
    self.postMessage({ id, ok: false, error: String(error?.message ?? error) });
  }
});
