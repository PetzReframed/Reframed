import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { inflateSync } from 'node:zlib';
import { TEST_PETS } from '../petz/test-pets.js';
import { prepareUpload } from '../../web/online/upload.js';
import { validateEncodedPhoto } from '../../web/shared/browser-photo-encoding.js';
import { BUILT_PET_REQUIRED, builtPetBytes, nativeBuiltPetAvailable } from '../petz/native-built-pet-fixture.js';

const renderer = fileURLToPath(new URL('../../tools/petz/online/render.mjs', import.meta.url));
const assets = process.env.PETZ_ASSETS_DIR || fileURLToPath(new URL('../../build/resources/petz/', import.meta.url));
const bundle = resolve(assets, 'native-application');
const skip = (!nativeBuiltPetAvailable() && BUILT_PET_REQUIRED)
 || (!existsSync(resolve(bundle, 'manifest.json')) && 'Build the runtime assets or set PETZ_ASSETS_DIR');

for (const role of ['maleCat', 'maleDog']) test(`online poses animate a newly adopted ${role}`, { skip }, async () => {
 const bytes = Buffer.from(await builtPetBytes(role));
 const upload = await prepareUpload([new File([bytes], TEST_PETS[role].name + '.pet')]);
 assert.deepEqual(upload, { pet: bytes.toString('base64'), files: [] });
 const result = spawnSync(process.execPath, ['--max-old-space-size=256', renderer, bundle], {
  input: JSON.stringify(upload), encoding: 'utf8', timeout: 60000, maxBuffer: 3 * 1024 * 1024,
 });
 assert.ifError(result.error);
 assert.equal(result.status, 0, result.stderr || result.stdout.slice(0, 120));
 const output = JSON.parse(result.stdout);
 assert.deepEqual(Object.keys(output), ['png']);
 const png = Buffer.from(output.png, 'base64');
 validateEncodedPhoto(png, 'png');
 assert.ok(png.length <= 2 * 1024 * 1024);
 assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20), png[25]], [896, 896, 6]);
 const pixels = inflateSync(png.subarray(41, 41 + png.readUInt32BE(33)));
 for (const [row, pose] of ['idle', 'walk', 'petting', 'held'].entries()) {
  const frames = new Set();
  for (let column = 0; column < 4; column++) {
   const hash = createHash('sha256');
   let count = 0;
   for (let y = 0; y < 224; y++) {
    const start = (row * 224 + y) * (896 * 4 + 1) + 1 + column * 224 * 4;
    const line = pixels.subarray(start, start + 224 * 4);
    hash.update(line);
    for (let x = 0; x < 224; x++) if (line[4 * x + 3]) {
     assert.ok(x > 0 && y > 0 && x < 223 && y < 223, `${pose} touches cell edge`);
     count++;
    }
   }
   assert.ok(count > 100, `${pose} frame ${column} has too few visible pixels`);
   frames.add(hash.digest('hex'));
  }
  assert.ok(frames.size > 1, `${pose} repeats a single frame`);
 }
});
