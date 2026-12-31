import assert from 'node:assert/strict';
import test from 'node:test';
import { inflateSync } from 'node:zlib';
import { atlas, companions, onlineTextures, render } from '../../tools/petz/online/render.mjs';
import { withLooseTextures } from '../../tools/petz/pet_picture/attachments.mjs';
import { previewDefinition, previewTextureList } from '../../web/petz/editor/preview-model.js';
import { validateEncodedPhoto } from '../../web/shared/browser-photo-encoding.js';
import { CHECK_PALETTE, paletteBitmap } from '../petz/custom-breed-fixture.mjs';

test('online sprites use four transparent frames per row with a common scale and floor', () => {
 const indices = [0, 1, 2, 3];
 const rows = indices.map(row => ({
  box: { left: -1, top: -1, width: 2, height: 1 },
  images: indices.map(column => ({
   width: 2, height: 1, origin: { x: -1, y: -1 },
   frames: [Uint8ClampedArray.of(11, row, column, 255, 17, row, column, 255)],
  })),
 }));
 const png = Buffer.from(atlas(rows), 'base64');
 validateEncodedPhoto(png, 'png');
 assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20), png[25]], [896, 896, 6]);
 // The shared photo encoder writes one IDAT, with a zero filter per scanline.
 const pixels = inflateSync(png.subarray(41, 41 + png.readUInt32BE(33)));
 for (const row of indices) for (const column of indices) {
  const pixel = (x, y) => {
   const offset = (224 * row + y) * (4 * 896 + 1) + 1 + 4 * (224 * column + x);
   return [...pixels.subarray(offset, offset + 4)];
  };
  assert.deepEqual(pixel(4, 112), [11, row, column, 255]);
  assert.deepEqual(pixel(219, 219), [17, row, column, 255]);
  for (const [x, y] of [[4, 111], [3, 112], [220, 219], [219, 220]]) assert.equal(pixel(x, y)[3], 0);
 }
});

test('online companions decode the palette and coat bitmap without opening upload paths', () => {
 const appearance = { species: 'cat', breedName: 'Hexcat' };
 const bitmap = paletteBitmap(CHECK_PALETTE), data = Buffer.from(bitmap).toString('base64');
 const coat = { folder: 'textures', name: 'Coat.bmp', data };
 const palette = { folder: 'palettes', name: 'Tint.bmp', data };
 const result = companions([coat, palette], appearance);
 assert.equal(result.palette[140], '#ff00c8');
 assert.deepEqual(result.textures.get('COAT'), bitmap);
 for (const files of [[{ ...coat, name: '../coat.bmp' }], [coat, { ...coat, name: 'coat.bmp' }],
  [palette, palette], [{ ...coat, folder: 'other' }], [{ ...coat, data: data + '!' }],
  [{ folder: 'catz', name: 'Other.cat', data }], Array(65).fill(coat)]) {
  assert.throws(() => companions(files, appearance));
 }
});

test('online texture aliases preserve loose and built-in lookups, order, remaps and original save text', () => {
 const adult = '[Species]\r\n2\r\n[Texture List]\r\nTextures\\Spotted Coat.bmp 1 128 256\r\n'
  + 'T0.bmp 30 64,64\r\nSpotted Coat.bmp 0\r\n[Other]\r\nUnrelated.bmp 1 32 64';
 const saved = { species: 'dog', adult };
 const loose = Uint8Array.of(1), builtIn = Uint8Array.of(2);
 const read = ({ resources }) => ({ resources: resources.map(item =>
  ({ ...item, bytes: [item.name === 'T0' ? builtIn : null] })) });
 const { appearance, source } = onlineTextures(saved, withLooseTextures(read, new Map([['SPOTTED COAT', loose]])));
 assert.equal(saved.adult, adult);
 assert.ok(appearance.adult.endsWith('[Other]\r\nUnrelated.bmp 1 32 64'));
 const parse = text => previewTextureList(previewDefinition(text, 'adult', 'dog'));
 assert.throws(() => parse(adult));
 const rows = parse(appearance.adult);
 assert.deepEqual(rows.map(row => row.mode), [1, 30, 0]);
 const resources = [{ type: 'BHD', name: 'DOG' }, ...rows.map(({ name }) => ({ type: 'BMP', name }))];
 const answer = source({ resources });
 assert.deepEqual(answer.resources.map(row => row.name), resources.map(row => row.name));
 assert.deepEqual(answer.resources.map(row => row.bytes[0]), [null, loose, builtIn, loose]);
});

test('online texture aliases reject malformed rows, invalid extents, remaps and excessive lists', () => {
 for (const row of ['Coat.bmp 2 256 256', 'Coat.bmp 150', 'Coat.bmp 1 0 256', 'Coat.bmp 0 257 64',
  'Coat.bmp 1 128', 'Coat.png 1 128 256', 'Coat.bmp 1 128 256 extra', 'Coat.bmp 1\n'.repeat(257)]) {
  assert.throws(() => onlineTextures({ species: 'cat', adult: '[Species]\n1\n[Texture List]\n' + row }));
 }
});

test('the renderer accepts only a local absolute bundle path', async () => {
 for (const source of ['https://lobby.example/bundle', 'relative/bundle']) {
  await assert.rejects(render(source, { pet: '' }), /Unsupported/);
 }
});
