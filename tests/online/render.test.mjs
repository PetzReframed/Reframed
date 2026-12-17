import assert from 'node:assert/strict';
import test from 'node:test';
import { inflateSync } from 'node:zlib';
import { atlas, companions, render } from '../../tools/petz/online/render.mjs';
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

test('the renderer accepts only a local absolute bundle path', async () => {
 for (const source of ['https://lobby.example/bundle', 'relative/bundle']) {
  await assert.rejects(render(source, { pet: '' }), /Unsupported/);
 }
});
