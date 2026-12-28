import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { CHECK_PALETTE, makeHexedBreed, paletteBitmap } from './custom-breed-fixture.mjs';
import { pictureAttachments, withLooseTextures } from '../../tools/petz/pet_picture/attachments.mjs';
import { openBundleBreeds } from '../../tools/petz/pet_picture/bundle.mjs';

const appearance = { species: 'cat', breedName: 'Hexcat', adult: '[Species]\n1\n[Texture List]\nTextures\\Coat.bmp 1 256 256\n' };
const row = (folder, name, bytes) => ({ folder, name, bytes: bytes.length, sha256: createHash('sha256').update(bytes).digest('hex') });
async function directory(t) {
 const path = await mkdtemp(join(tmpdir(), 'pet-picture-files-'));
 t.after(() => rm(path, { recursive: true, force: true }));
 return path;
}

test('pictures use the attached colour table and only fill missing coat bitmaps', async t => {
 const dir = await directory(t), bitmap = paletteBitmap(CHECK_PALETTE);
 assert.deepEqual(await pictureAttachments(dir, appearance), { breed: null, textures: new Map(), palette: null });
 // The sound bank and the unused texture have no backing files. Neither should be opened.
 await writeFile(join(dir, 'manifest.json'), JSON.stringify([row('sounds', 'Set.pzsound', bitmap),
  row('textures', 'Coat.bmp', bitmap), row('textures', 'Unused.bmp', bitmap), row('palettes', 'Tint.bmp', bitmap)]));
 for (const index of [1, 3]) await writeFile(join(dir, index + '.bin'), bitmap);
 const files = await pictureAttachments(dir, appearance);
 assert.equal(files.palette[140], '#ff00c8');
 assert.equal(files.palette.length, 256);
 assert.deepEqual([...files.textures.keys()], ['COAT']);
 const source = original => ({ resources: [{ type: 'BMP', name: 'COAT', bytes: [null, original, null] }] });
 assert.equal(withLooseTextures(source, new Map()), source);
 const read = withLooseTextures(source, files.textures), stock = Uint8Array.of(1);
 assert.deepEqual(read(null).resources[0].bytes, [bitmap]);
 assert.deepEqual(read(stock).resources[0].bytes, [null, stock, null]);
});

test('a picture rejects changed bytes, oversized declarations and mismatched breed names', async t => {
 const dir = await directory(t), bytes = Uint8Array.of(1, 2);
 const entry = row('catz', 'Hexcat.cat', bytes);
 await writeFile(join(dir, '0.bin'), bytes);
 for (const change of [{ sha256: '0'.repeat(64) }, { bytes: 4 * 1024 * 1024 + 1 }, { name: 'Other.cat' }, { name: '../Hexcat.cat' }]) {
  await writeFile(join(dir, 'manifest.json'), JSON.stringify([{ ...entry, ...change }]));
  await assert.rejects(pictureAttachments(dir, appearance), /Invalid picture attachment/);
 }
});

test('pictures accept custom Texture List surface dimensions on attached coat bitmaps', async t => {
 const dir = await directory(t), bitmap = paletteBitmap(CHECK_PALETTE, { width: 32, height: 32 });
 const custom = { species: 'dog', breedName: 'Hexdog', adult: '[Species]\n2\n[Texture List]\n\\resource\\textures\\custom\\Badge.bmp 0 32 32\n' };
 await writeFile(join(dir, 'manifest.json'), JSON.stringify([row('textures', 'Badge.bmp', bitmap)]));
 await writeFile(join(dir, '0.bin'), bitmap);
 const files = await pictureAttachments(dir, custom);
 assert.deepEqual([...files.textures.keys()], ['BADGE']);
});

const bundleDir = join(process.env.PETZ_ASSETS_DIR || fileURLToPath(new URL('../../build/resources/petz/', import.meta.url)), 'native-application');
test('the bundle supplies the shared animation library for an attached custom breed',
 { skip: !existsSync(join(bundleDir, 'manifest.json')) && 'Requires the built native application bundle' }, async t => {
 const dir = await directory(t), bundle = await openBundleBreeds(bundleDir);
 const parent = await bundle.breedFor({ species: 'cat', breedName: 'Calico' });
 const original = bundle.reader.read(parent.id, { module: true }).module;
 const bytes = makeHexedBreed(original, { parentName: 'Calico', name: appearance.breedName, id: 21001 });
 await writeFile(join(dir, 'manifest.json'), JSON.stringify([row('catz', 'Hexcat.cat', bytes)]));
 await writeFile(join(dir, '0.bin'), bytes);
 const files = await pictureAttachments(dir, appearance);
 const renderer = await openBundleBreeds(bundleDir), breed = await renderer.breedFor(appearance, files.breed);
 assert.equal(breed.name, appearance.breedName);
 const answer = renderer.reader.read(breed.id, { module: true, resources: [{ type: 'BHD', name: 'CAT' }] });
 assert.deepEqual(answer.module, bytes);
 assert.ok(answer.resources[0].bytes[1].length);
});
