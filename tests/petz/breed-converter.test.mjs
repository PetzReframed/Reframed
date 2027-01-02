// Tests for Breed Converter (web/petz/converter/convert.js) and its public UI copy.
// Builds synthetic pets in the game's binary layout without depending on saved player files.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {
  CONVERTER_SPECIES_DEFAULTS,
  convertPetToTargetBreed,
  detectAttachmentGroups,
  packagePetAsAdoptableBreed,
  remapLnzSkeletonAndParts,
} from '../../web/petz/converter/convert.js';
import { inspectPetAppearance } from '../../web/petz/pet-save.js';
import { inspectReframedBreed } from '../../web/petz/reframed-breed-format.js';
import { isReframedPetSaveBytes, compileReframedPetToBinary } from '../../web/petz/reframed-pet-save.js';
import { TEST_PETS, ADOPTION_NAMES } from './test-pets.js';

const enc = text => Uint8Array.from(text, c => c.charCodeAt(0));
const STATE = enc('p.f.magicpetzIII\0');
const FAMILY = enc('PfMaGiCpEtZIII\0');
const PICTURE = enc('PFMAGICPETZIII\0');
const LNZ_END = Uint8Array.of(0xaa, 0xcc, 0xbb, 3);
const i32 = v => { const b = new Uint8Array(4); new DataView(b.buffer).setInt32(0, v, true); return b; };
const cat = (...parts) => {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let at = 0;
  for (const p of parts) { out.set(p, at); at += p.length; }
  return out;
};
const zeros = n => new Uint8Array(n);
const fill = (n, v) => new Uint8Array(n).fill(v);
const text = v => cat(i32(v.length), enc(v));
const sum = b => { let s = 0; for (const v of b) s += v; return s & 0xffff; };
const ancestry = (name, breed) => cat(fill(16, 7), text(name), text(breed), text('Owner Alpha'), fill(12, 3), zeros(1), Uint8Array.of(0, 0));
const genome = () => {
  const half = cat(...[41, 22, 25].map(n => cat(i32(n), fill(15 * n, 5))));
  return cat(half, half);
};
const picture = () => {
  const d = new Uint8Array(40 + 25920 + 5024);
  const v = new DataView(d.buffer);
  v.setUint32(0, 40, true);
  v.setInt32(4, 108, true);
  v.setInt32(8, 80, true);
  v.setUint16(12, 1, true);
  v.setUint16(14, 24, true);
  v.setUint32(20, 25920, true);
  d.fill(0x44, 40, 40 + 25920);
  return d;
};

function makeBallzInfo(count = 67) {
  return Array.from({ length: count }, (_, i) => `${10 + (i % 200)}, 0, 0, 0, 0, 0, 10, -1`).join('\r\n');
}

const SAMPLE_CAT_ADULT = [
  '[Num Ballz]',
  '67',
  '[Species]',
  '1',
  '[Breed Name]',
  'Tabby',
  '[Sounds]',
  '\\ptzfiles\\cat\\ta\\tasnd.txt',
  '[Default Scales]',
  '120',
  '120',
  '[Texture List]',
  '\\Art\\Textures\\Coat.bmp 0 256 256',
  '\\Art\\Textures\\Hair.bmp 1 256 256',
  '[Ballz Info]',
  makeBallzInfo(67),
  '[Add Ball]',
  '36, 0, -10, 0, 12, 10, 0, 0, 0, 0, 0, 1, 0, 1, -1',
  '36, 0, -20, 0, 12, 10, 0, 0, 0, 0, 0, 1, 0, 1, -1',
  '24, 0, -5, 5, 10, 8, 0, 0, 0, 0, 0, 8, 0, 1, -1',
  '3, 0, 5, -5, 10, 10, 0, 0, 0, 0, 0, 13, 0, 1, -1',
  '3, 0, 10, -8, 10, 10, 0, 0, 0, 0, 0, 13, 0, 1, -1',
  '[Omissions]',
  '43',
  '44',
  '45',
  '46',
  '47',
  '48',
  '[Move]',
  '43 0 20 0 3',
  '6 0 1 0',
  '[Project Ball]',
  '3 43 10',
  '36 67 20',
  '3 70 15',
  '24 69 5',
  '[Linez]',
  '24, 36, 0, -1, -1, -1, 100, 100',
  '3, 43, 0, -1, -1, -1, 100, 100',
  '',
].join('\r\n');

const SAMPLE_CAT_JUV = [
  '[Num Ballz]',
  '67',
  '[Species]',
  '1',
  '[Breed Name]',
  'Tabby',
  '[Default Scales]',
  '85',
  '85',
  '[Ballz Info]',
  makeBallzInfo(67),
  '',
].join('\r\n');

function buildPet({
  version = 0x0acb0003,
  name = TEST_PETS.femaleCat.name,
  breed = 'Tabby',
  folder = 'Catz',
  ending = 'cat',
  species = 0,
  adult = SAMPLE_CAT_ADULT,
  juvenile = SAMPLE_CAT_JUV,
} = {}) {
  const old = version === 0x0acb0002;
  const header = new Uint8Array(0x330);
  const view = new DataView(header.buffer);
  view.setInt16(0, 3001, true);
  header.set(enc(name), 2);
  header.set(enc(breed), 0x102);
  header.set(enc(`\\Resource\\${folder}\\${breed}.${ending}`), 0x202);
  view.setInt32(0x310, species, true);
  view.setUint32(0x314, 1, true);
  view.setUint32(0x318, version, true);
  header.fill(9, 0x320, 0x330);
  const slots = () => zeros(old ? 0xd04 : 0xdc8);
  const aggregate = () => cat(enc(adult), zeros(1), LNZ_END, enc(juvenile), zeros(1), LNZ_END, fill(4, 6), slots(), i32(1), Uint8Array.of(4, 0), text('record'));
  const traits = fill(22 * 23, 3);
  const info = () => cat(
    STATE, fill(1 + 32 + 1 + 32 + 0x960, 1),
    ...Array.from({ length: 9 }, () => i32(50)),
    fill(10, 2), i32(512), fill(512, 3), i32(15), fill(60, 4), i32(512), fill(2048, 5), fill(4, 6),
    STATE, aggregate(), STATE, Uint8Array.of(1, 0, 0, 0),
    i32(1), fill(8, 7), i32(1), i32(11), i32(0), i32(1), fill(40, 8), genome(),
    ...(old ? [] : [i32(0)]),
    STATE, i32(41), fill(41 * 23, 2), i32(22), traits, i32(1), i32(1), i32(9), fill(18, 4),
    i32(0), i32(1), i32(12), i32(0), i32(1), fill(33, 5),
    FAMILY, fill(4, 6), ancestry(name, breed), text('Owner Alpha'), text('Likes naps'),
    fill(4, 7), i32(1), text('a row'), fill(4, 8),
    Uint8Array.of(0), ...(old ? [] : [fill(64, 0)]),
    fill(13, 9), i32(1), fill(24, 1), i32(0), i32(0),
  );
  const payload = info();
  view.setUint16(0x31e, sum(payload), true);
  view.setUint16(0x31c, sum(header), true);
  return cat(header, payload, PICTURE, i32(picture().length), picture());
}

test('convertPetToTargetBreed moves a cat save to another cat breed with valid checksums and LNZ', () => {
  const src = buildPet({ version: 0x0acb0002 });
  const moved = convertPetToTargetBreed(src, {
    targetSpeciesKey: 'catz',
    targetBreedName: 'Calico',
    petName: TEST_PETS.maleCat.name,
    outputFormat: 'pet',
    restoreTailBase: true,
  });
  assert.ok(moved.fileName.endsWith('.pet'));
  const info = inspectPetAppearance(moved.bytes, { allowPetz4: true, needs: 'report' });
  assert.equal(info.name, TEST_PETS.maleCat.name);
  assert.equal(info.breedName, 'Calico');
  assert.equal(info.definitionPath, '\\Resource\\Catz\\Calico.cat');
  assert.equal(info.species, 'cat');
  assert.equal(info.payloadChecksumVerified, true);
  assert.deepEqual(moved.summary.restoredTailBalls, [43, 44, 45, 46, 47, 48]);
  assert.equal(moved.summary.removedTailMoves, 1);
  assert.equal(moved.summary.removedProjections, 1);
  assert.match(info.appearance.adult.text, /\[Breed Name\]\r\nCalico/);
  assert.doesNotMatch(info.appearance.adult.text, /43 0 20 0 3/);
  assert.doesNotMatch(info.appearance.adult.text, /3 43 10/);
  assert.match(info.appearance.adult.text, /6 0 1 0/);
});

test('convertPetToTargetBreed remaps joints across Cat and Dog skeletons and supports pet.json output', () => {
  const src = buildPet();
  const moved = convertPetToTargetBreed(src, {
    targetSpeciesKey: 'dogz',
    targetBreedName: 'Scottie',
    outputFormat: 'pet.json',
    remapSkeleton: true,
  });
  assert.ok(moved.fileName.endsWith('.pet.json'));
  assert.equal(isReframedPetSaveBytes(moved.bytes), true);
  const compiled = compileReframedPetToBinary(moved.bytes, { target: 'source' });
  const info = inspectPetAppearance(compiled, { allowPetz4: true, needs: 'report' });
  assert.equal(info.species, 'dog');
  assert.equal(info.breedName, 'Scottie');
  assert.equal(info.definitionPath, '\\Resource\\Dogz\\Scottie.dog');
  assert.equal(moved.summary.mappedSkeleton, true);
  assert.match(info.appearance.adult.text, /\[Species\]\r\n2/);
  // Cat head 24 maps to dog head 52; cat neck 36 maps to dog neck 54.
  assert.match(info.appearance.adult.text, /52, 54, 0, -1, -1, -1, 100, 100/);
});

test('detectAttachmentGroups and remapLnzSkeletonAndParts extract dynamic hair chains cleanly', () => {
  const detected = detectAttachmentGroups(SAMPLE_CAT_ADULT, 'cat');
  assert.equal(detected.addedCount, 5);
  assert.deepEqual(detected.hiddenTailBalls, [43, 44, 45, 46, 47, 48]);
  assert.equal(detected.tailMoveRows, 1);
  assert.equal(detected.tailProjectRows, 1);
  assert.equal(detected.groups.length, 3);

  const res = remapLnzSkeletonAndParts(SAMPLE_CAT_ADULT, {
    sourceFamily: 'cat',
    targetFamily: 'cat',
    targetSpeciesKey: 'horsez',
    targetBreedName: 'Sample',
    targetLnzSpecies: CONVERTER_SPECIES_DEFAULTS.horsez.lnzSpecies,
    targetSounds: CONVERTER_SPECIES_DEFAULTS.horsez.sounds,
    restoreTailBase: true,
    bindDynamicHairParts: true,
  });
  assert.equal(res.summary.maneStrands, 1);
  assert.equal(res.summary.forelockStrands, 1);
  assert.equal(res.summary.tailStrands, 1);
  assert.match(res.text, /\[Species\]\r\n3/);
  assert.match(res.text, /\[Horse Mane\]/);
  assert.match(res.text, /\[Horse Forelock\]/);
  assert.match(res.text, /\[Horse Tail\]/);
  assert.doesNotMatch(res.text, /36 67 20/);
  assert.doesNotMatch(res.text, /3 70 15/);
  assert.doesNotMatch(res.text, /24 69 5/);
});

function makeBmp8(width = 4, height = 4) {
  const rowBytes = Math.ceil(width / 4) * 4;
  const headerSize = 14 + 40 + 256 * 4;
  const bytes = new Uint8Array(headerSize + rowBytes * height);
  const v = new DataView(bytes.buffer);
  bytes[0] = 0x42; bytes[1] = 0x4d;
  v.setUint32(2, bytes.length, true);
  v.setUint32(10, headerSize, true);
  v.setUint32(14, 40, true);
  v.setInt32(18, width, true);
  v.setInt32(22, height, true);
  v.setUint16(26, 1, true);
  v.setUint16(28, 8, true);
  v.setUint32(34, rowBytes * height, true);
  v.setUint32(46, 256, true);
  for (let i = 0; i < 256; i++) {
    bytes[54 + i * 4] = i;
    bytes[54 + i * 4 + 1] = i;
    bytes[54 + i * 4 + 2] = i;
  }
  return bytes;
}

test('packagePetAsAdoptableBreed exports valid reframed-breed-v1 ZIP and JSON archives', () => {
  const src = buildPet();
  const fakeBmp = makeBmp8(4, 4);
  const zipped = packagePetAsAdoptableBreed(src, {
    targetSpeciesKey: 'catz',
    parentBreed: 'Calico.cat',
    breedName: 'MyConverterTest',
    petName: ADOPTION_NAMES.adopted,
    listedName: 'My Converter Test',
    breedId: 12000,
    zip: true,
    textures: [{ name: 'Coat.bmp', bytes: fakeBmp }],
    palette: 'CustomPal',
    paletteFile: { name: 'CustomPal.bmp', bytes: fakeBmp },
  });
  assert.equal(zipped.fileName, 'MyConverterTest.cat.zip');
  assert.ok(zipped.warnings.some(w => w.includes('CustomPal.bmp')));
  const desc = inspectReframedBreed(zipped.fileName, zipped.bytes);
  assert.equal(desc.species, 'cat');
  assert.equal(desc.breedName, 'MyConverterTest');
  assert.equal(desc.id, 12000);

  const jsonOut = packagePetAsAdoptableBreed(src, {
    targetSpeciesKey: 'dogz',
    parentBreed: 'Scottie.dog',
    breedName: 'AutoPupBreed',
    listedName: 'Auto Pup',
    breedId: 12001,
    zip: false,
    juvenileMode: 'auto',
    juvenileScalePercent: 60,
    remapSkeleton: true,
  });
  assert.equal(jsonOut.fileName, 'AutoPupBreed.dog.json');
  const descJson = inspectReframedBreed(jsonOut.fileName, jsonOut.bytes);
  assert.equal(descJson.species, 'dog');
  assert.equal(descJson.id, 12001);
  const parsed = JSON.parse(new TextDecoder().decode(jsonOut.bytes));
  assert.ok(parsed.lnz.AUTOPUPBKIT.some(l => l === '72'));
});

test('Breed Converter player-facing copy and chooser entry stay species-neutral', () => {
  const converterHtml = fs.readFileSync(new URL('../../web/petz/converter/index.html', import.meta.url), 'utf8');
  const chooserHtml = fs.readFileSync(new URL('../../web/games/index.html', import.meta.url), 'utf8');
  const uiEn = JSON.parse(fs.readFileSync(new URL('../../web/content/ui-en.json', import.meta.url), 'utf8'));
  const visibleConverter = converterHtml.replace(/accept="[^"]*"/g, '');
  assert.doesNotMatch(visibleConverter, /\bhorsez?\b/i);
  assert.doesNotMatch(chooserHtml, /\bhorsez?\b/i);
  assert.doesNotMatch(uiEn['chooser.converterDescription'], /\bhorsez?\b/i);
});
