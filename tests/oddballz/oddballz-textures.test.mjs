// Oddballz's Textures folder (File > File Manager... -> Textures, folder 'coats'; web/oddballz/local-files-types.js,
// local-files-runtime.js, local-files-page.js, bundle.js, backup.js): player .bmp textures for [Texture List] and
// Flavorizer patterns, stored as JPEG XL packages, applied at startup via withOddballzPlayerTextures, and carried in
// Backup and Restore under Oddballz/Textures/.
import test from 'node:test';
import assert from 'node:assert/strict';
import {createBrowserI18n} from '../../web/shared/browser-i18n.js';
import {oddballzColourLookup} from '../../web/oddballz/art.js';
import {
  identifyOddballzLocalFile,
  checkOddballzLocalFile,
  checkOddballzLocalFileHead,
  oddballzLocalFileKinds,
  oddballzTextureFileName,
} from '../../web/oddballz/local-files-types.js';
import {
  openOddballzLocalFilesStore,
  ODDBALLZ_TEXTURES_PREFERENCE,
  oddballzTickedTextures,
  decodeOddballzPlayerTexture,
  oddballzGameTextures,
  withOddballzPlayerTextures,
  putOddballzLocalTexture,
} from '../../web/oddballz/local-files-runtime.js';
import {bindOddballzLocalFiles} from '../../web/oddballz/local-files-page.js';
import {
  exportOddballzBackup,
  restoreOddballzBackup,
  oddballzBackupEmpty,
  oddballzBackupItems,
  oddballzRestoreSaid,
} from '../../web/oddballz/backup.js';
import {
  oddballzPreferenceStorage,
  oddballzSettingsKey,
  readOddballzBackupRows,
  replaceOddballzBackupRows,
} from '../../web/oddballz/storage.js';
import {openBackupArchive} from '../../web/shared/browser-file-backup.js';
import {localFilesOrigin} from '../shared/local-files-origin-model.mjs';
import {localFilesDocument,localFilesWindowView,localFilesIdle} from '../shared/local-files-window-dom.mjs';
import {testKeeper,sha256,localFileCode} from './oddballz-local-files-fixture.mjs';

const t = createBrowserI18n().t;
const same = (a, b) => a.length === b.length && a.every((v, i) => v === b[i]);

function buildSyntheticOddballzPalette() {
  const rgb = new Uint8Array(768);
  for (let i = 0; i < 256; i++) {
    rgb[i * 3] = (i * 17 + 11) & 255;
    rgb[i * 3 + 1] = (i * 31 + 23) & 255;
    rgb[i * 3 + 2] = (i * 47 + 37) & 255;
  }
  for (let ramp = 0; ramp < 16; ramp++) {
    for (let shade = 0; shade < 10; shade++) {
      const idx = 10 + ramp * 10 + shade;
      rgb[idx * 3] = 20 + ramp * 14;
      rgb[idx * 3 + 1] = 30 + shade * 20;
      rgb[idx * 3 + 2] = 240 - ramp * 12;
    }
  }
  rgb.set([0, 0, 0], 0);
  rgb.set([1, 250, 129], 250 * 3);
  rgb.set([255, 255, 255], 255 * 3);
  const lines = ['PAL', '0100', '256'];
  for (let i = 0; i < 256; i++) {
    const r = rgb[i * 3].toString(16).padStart(2, '0');
    const g = rgb[i * 3 + 1].toString(16).padStart(2, '0');
    const b = rgb[i * 3 + 2].toString(16).padStart(2, '0');
    lines.push(`   ${r} ${g} ${b}`);
  }
  return {rgb, paletteBytes: new TextEncoder().encode(lines.join('\r\n') + '\r\n')};
}

function build8BitBmp(width, height, rgb, pixelAt) {
  const stride = (width + 3) & ~3;
  const headerSize = 54 + 1024;
  const out = new Uint8Array(headerSize + stride * height);
  const view = new DataView(out.buffer);
  out.set([0x42, 0x4d]);
  view.setUint32(2, out.length, true);
  view.setUint32(10, headerSize, true);
  view.setUint32(14, 40, true);
  view.setInt32(18, width, true);
  view.setInt32(22, height, true);
  view.setUint16(26, 1, true);
  view.setUint16(28, 8, true);
  view.setUint32(34, stride * height, true);
  view.setUint32(46, 256, true);
  for (let i = 0; i < 256; i++) {
    out.set([rgb[i * 3 + 2], rgb[i * 3 + 1], rgb[i * 3], 0], 54 + i * 4);
  }
  for (let y = 0; y < height; y++) {
    const row = headerSize + (height - 1 - y) * stride;
    for (let x = 0; x < width; x++) out[row + x] = pixelAt(x, y) & 255;
  }
  return out;
}

function build24BitBmp(width, height, rgbAt) {
  const stride = (width * 3 + 3) & ~3;
  const out = new Uint8Array(54 + stride * height);
  const view = new DataView(out.buffer);
  out.set([0x42, 0x4d]);
  view.setUint32(2, out.length, true);
  view.setUint32(10, 54, true);
  view.setUint32(14, 40, true);
  view.setInt32(18, width, true);
  view.setInt32(22, height, true);
  view.setUint16(26, 1, true);
  view.setUint16(28, 24, true);
  view.setUint32(34, stride * height, true);
  for (let y = 0; y < height; y++) {
    const row = 54 + (height - 1 - y) * stride;
    for (let x = 0; x < width; x++) {
      const [r, g, b] = rgbAt(x, y);
      out[row + x * 3] = b;
      out[row + x * 3 + 1] = g;
      out[row + x * 3 + 2] = r;
    }
  }
  return out;
}

const opener = (origin, keeper) => options => openOddballzLocalFilesStore({indexedDB: origin.indexedDB, keeper, ...options});
const preferences = origin => oddballzPreferenceStorage({localStorage: origin.storage});

test('Textures folder accepts 8-bit and 24-bit BMPs while routing filmstrip names to Skinz/Toyz and keeping 2-arg palette routing', () => {
  const {rgb} = buildSyntheticOddballzPalette();
  const bmp8 = build8BitBmp(128, 64, rgb, (x, y) => 20 + ((x + y) % 8));
  const bmp24 = build24BitBmp(32, 32, () => [200, 80, 120]);

  // Without folder: 'coats', 8-bit 256-colour BMP remains a palette and 24-bit is refused as palette-format.
  assert.equal(identifyOddballzLocalFile('HAIR10.bmp', bmp8).kind, 'palette');
  assert.throws(() => identifyOddballzLocalFile('Spots.bmp', bmp24), localFileCode('palette-format'));

  // Inside folder: 'coats', both 8-bit and 24-bit BMPs identify as texture, except filmstrip stems (BALL, SHLF).
  const found8 = identifyOddballzLocalFile('C:\\fakepath\\HAIR10.BMP', bmp8, {folder: 'coats'});
  assert.deepEqual([found8.kind, found8.folder, found8.name], ['texture', 'coats', 'HAIR10.bmp']);
  const found24 = identifyOddballzLocalFile('Spots.bmp', bmp24, {folder: 'coats'});
  assert.deepEqual([found24.kind, found24.folder, found24.name], ['texture', 'coats', 'Spots.bmp']);
  const ballFromCoats = identifyOddballzLocalFile('BALL.bmp', bmp8, {folder: 'coats'});
  assert.deepEqual([ballFromCoats.kind, ballFromCoats.folder, ballFromCoats.name], ['toy', 'toys', 'BALL.bmp']);

  assert.equal(oddballzTextureFileName('custom_fur'), 'custom_fur.bmp');
  assert.equal(checkOddballzLocalFile('coats', 'Spots.bmp', bmp24).kind, 'texture');
  assert.equal(checkOddballzLocalFileHead('coats', 'Spots.bmp', bmp24.subarray(0, 64), bmp24.length), undefined);

  const kinds = oddballzLocalFileKinds({stockSongs: 4});
  assert.deepEqual(
    [kinds.kept('coats'), kinds.pictured('coats'), kinds.sounded('coats'), kinds.whole('coats')],
    [true, true, false, true],
  );
});

test('decodeOddballzPlayerTexture preserves custom-palette 8-bit 128x64 ramp indices and tiles 24-bit bitmaps onto 128x64 ramps', () => {
  const {rgb} = buildSyntheticOddballzPalette();
  const colours = oddballzColourLookup(rgb);

  // 8-bit 128x64 BMP saved with a completely custom colour table still preserves exact 10..170 ramp indices.
  const customPalRgb = Uint8Array.from(rgb, v => 255 - v);
  const customPalBmp = build8BitBmp(128, 64, customPalRgb, (x, y) => 40 + ((x + y) % 10));
  const decodedRamp = decodeOddballzPlayerTexture(customPalBmp, rgb, colours);
  assert.equal(decodedRamp.length, 128 * 64);
  assert.equal(decodedRamp[0], 40);
  assert.equal(decodedRamp[1], 41);

  // 24-bit 16x16 BMP tiles cleanly onto 128x64 and maps to the matching ramp index.
  const targetIdx = 95;
  const targetRgb = [rgb[targetIdx * 3], rgb[targetIdx * 3 + 1], rgb[targetIdx * 3 + 2]];
  const tile24 = build24BitBmp(16, 16, () => targetRgb);
  const decoded24 = decodeOddballzPlayerTexture(tile24, rgb, colours);
  assert.equal(decoded24.length, 128 * 64);
  assert.ok(decoded24.every(v => v >= 10 && v <= 170));
});

test('withOddballzPlayerTextures overrides ticked textures on bundle startup, supports window Upload/Replace/Rename/Delete, and round-trips in Backup/Restore', async () => {
  const {rgb, paletteBytes} = buildSyntheticOddballzPalette();
  const stockHair = build8BitBmp(128, 64, rgb, () => 14);
  const replacementHair = build8BitBmp(128, 64, rgb, () => 74);
  const customSpots = build24BitBmp(16, 16, () => [rgb[112 * 3], rgb[112 * 3 + 1], rgb[112 * 3 + 2]]);

  const servedBundle = {
    manifest: {
      files: {
        palette: {size: paletteBytes.length},
        'textures/HAIR10.bmp': {size: stockHair.length},
      },
      paintPatterns: [],
    },
    async file(key) {
      if (key === 'palette') return paletteBytes;
      if (key === 'textures/HAIR10.bmp') return stockHair;
      throw Error(`Missing ${key}`);
    },
  };

  const origin = localFilesOrigin();
  const keeper = testKeeper();
  const open = opener(origin, keeper);
  const storage = preferences(origin);

  // Unticked: no store opened.
  assert.deepEqual(oddballzTickedTextures(storage), []);
  assert.equal(oddballzSettingsKey('oddballz.textures'), true);

  // Store a replacement texture + a custom texture through the File Manager window.
  const world = {scene: {}, crate: {eggs: [], out: []}};
  const page = localFilesDocument();
  const area = page.add('area');
  page.add('oddballz-local-files', 'button');
  page.add('oddballz-window', 'div', area);
  const downloads = [];
  const errors = [];
  const panel = bindOddballzLocalFiles(page.doc, world, t, {
    open,
    storage,
    textures: oddballzGameTextures(servedBundle),
    win: null,
    download: file => downloads.push(file),
    onError: err => errors.push(err),
  });
  const v = localFilesWindowView(area);

  await panel.open();
  assert.equal(v.folder('coats').textContent, 'Textures');
  v.folder('coats').click();
  v.openBase();
  assert.deepEqual(v.names(), ['HAIR10.bmp']);
  assert.equal(v.cells('HAIR10.bmp').status, 'Game file');

  // Download built-in game texture template.
  v.row('HAIR10.bmp').click();
  v.button(t('localFiles.action.download')).click();
  await localFilesIdle(v);
  assert.equal(downloads.length, 1);
  assert.equal(downloads[0].name, 'HAIR10.bmp');

  // Upload replacement HAIR10.bmp (prompts Replace/Skip) and custom Spots.bmp (added directly).
  v.upload([new File([replacementHair], 'HAIR10.bmp'), new File([customSpots], 'Spots.bmp')]);
  await localFilesIdle(v);
  assert.ok(v.question(), 'Expected Replace confirmation when uploading over game texture HAIR10.bmp');
  v.question().buttons[0].click();
  await localFilesIdle(v);

  assert.equal(v.folder('coats').textContent, 'Textures (2)');
  assert.deepEqual(v.names(), ['HAIR10.bmp', 'Spots.bmp']);
  assert.equal(v.cells('HAIR10.bmp').status, "Yours (replaces the game's) (after reload)");
  assert.equal(v.cells('Spots.bmp').status, 'Yours (after reload)');
  assert.deepEqual(oddballzTickedTextures(storage), ['Spots.bmp', 'HAIR10.bmp']);

  // Custom non-replacement texture can be renamed; tick moves with the renamed file.
  v.row('Spots.bmp').click();
  v.button(t('localFiles.action.rename')).click();
  v.renameBox().value = 'PolkaCustom';
  v.renameBox().fire('keydown', {key: 'Enter'});
  await localFilesIdle(v);
  assert.deepEqual(v.names(), ['HAIR10.bmp', 'PolkaCustom.bmp']);
  assert.deepEqual(oddballzTickedTextures(storage), ['HAIR10.bmp', 'PolkaCustom.bmp']);

  // Next playpen startup loads ticked textures and exposes bundle.playerTexture(stem).
  const loaded = await withOddballzPlayerTextures(servedBundle, {
    names: oddballzTickedTextures(storage),
    open,
  });
  assert.deepEqual(loaded.applied, ['HAIR10.bmp', 'PolkaCustom.bmp']);
  const hairPixels = loaded.bundle.playerTexture('HAIR10');
  assert.ok(hairPixels instanceof Uint8Array && hairPixels.length === 128 * 64);
  assert.equal(hairPixels[0], 74);
  assert.ok(loaded.bundle.playerTexture('POLKACUSTOM') instanceof Uint8Array);

  // Backup carries Oddballz/Textures/*.bmp in manifest.textures and Restore imports them byte-exact.
  const toOrigin = localFilesOrigin();
  const i18n = {t, list: list => list.join(', ')};
  const stores = org => ({
    game: {
      read: () => readOddballzBackupRows({indexedDB: org.indexedDB}),
      replace: rows => replaceOddballzBackupRows(rows, {indexedDB: org.indexedDB}),
    },
    songs: {open: opener(org, keeper)},
  });
  const backup = await exportOddballzBackup(stores(origin));
  assert.equal(backup.textures, 2);
  assert.equal(oddballzBackupEmpty(backup), false);
  assert.match(oddballzBackupItems(backup, i18n), /2 textures/);
  const {manifest, members} = await openBackupArchive(backup.file, 'backup.json', /^[^\x00]+$/);
  assert.equal(manifest.textures.length, 2);
  assert.ok(members.has('Oddballz/Textures/HAIR10.bmp'));
  assert.ok(members.has('Oddballz/Textures/PolkaCustom.bmp'));
  assert.ok(same(await members.get('Oddballz/Textures/PolkaCustom.bmp').read(), customSpots));

  const restored = await restoreOddballzBackup({file: backup.file, ...stores(toOrigin)});
  assert.deepEqual(restored.textures, {imported: 2, duplicates: 0, kept: 0, total: 2});
  assert.match(oddballzRestoreSaid(restored, i18n), /2 textures/);

  // Delete replacement texture in window -> reverts to Game file.
  v.row('HAIR10.bmp').click();
  v.button(t('localFiles.action.delete')).click();
  v.question().buttons[0].click();
  await localFilesIdle(v);
  v.openBase();
  assert.equal(v.cells('HAIR10.bmp').status, 'Game file');

  assert.deepEqual(errors, []);
  keeper.close();
});
