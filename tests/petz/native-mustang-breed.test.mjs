// Tests for Mustang.horse package, HORSE.bhd/HORSE.scp native binary loaders,
// authored multi-strand hair preservation, foal scale, and coat variants.
// Runs in an asset-free checkout with zero dependency on PETZ_GAME_DIR.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createNativeRuntimeMemory } from '../../web/shared/native-runtime-memory.js';
import { createNativeActorStorage } from '../../web/petz/native-actor-storage.js';
import { createNativePetConstruction } from '../../web/petz/native-pet-construction.js';
import { createNativeBallzHeader } from '../../web/petz/native-ballz-header.js';
import { createNativePetScriptLoading } from '../../web/petz/native-pet-script-loading.js';
import { readReframedZip } from '../../web/shared/reframed-package-zip.js';
import { inspectCustomBreedFile, lnzSections } from '../../web/petz/custom-breed-file.js';
import { decodeRawFrameDirectory } from '../../web/petz/raw-frame-directory.js';
import { assemblePreviewModel } from '../../web/petz/editor/preview-model.js';
import { createNativeLiveRawResources } from '../../web/petz/native-live-raw-resources.js';
import { materializeNativeIndividualFrames } from '../../web/petz/native-individual-resources.js';
import { prepareBodyModel } from '../../web/petz/texture-body.js';
import { createHorseHairState, stepHorseHairState } from '../../web/petz/native-horse-hair-physics.js';
import {
  HORSE_COAT_PRESETS,
  horseCoatSeed,
  decodeHorseCoatSeed,
  horseAdoptionChoice,
  applyHorseCoatToLnz,
} from '../../web/petz/native-horse-coats.js';

const SPECIES_ROOT = new URL('../../resources/petz/species/horsez/', import.meta.url);
const HORSEZ_ROOT = new URL('../../web/petz/horsez/', import.meta.url);

function loadMustangEntries() {
  const zipBytes = new Uint8Array(fs.readFileSync(new URL('Mustang.horse.zip', HORSEZ_ROOT)));
  const entries = readReframedZip(zipBytes, {
    maxArchiveBytes: 4e6,
    maxTotalBytes: 16e6,
    maxEntryBytes: 4e6,
    maxEntries: 768,
  });
  return { zipBytes, entries };
}

test('HORSE.bhd loads cleanly through createNativeBallzHeader with 0xc66 header', () => {
  const bhdBytes = new Uint8Array(fs.readFileSync(new URL('animations/HORSE.bhd', SPECIES_ROOT)));
  assert.equal(bhdBytes.length, 0xc66 + 240 * 4);
  const errorState = { code: 0, parameter: '' };
  const actor = {};
  const node = {
    field164: null, field10: null, field14: '\\ptzfiles\\cat\\horse\\', field118: 'HORSE',
    field138: [], field13c: 0, field140: 0, field144: [], field148: 0, field14c: 0,
  };
  const world = {
    allocateNativePetConstruction: size => size === 32 ? {} : new Array(size / 4),
    freeNativePetConstruction() {},
    getShlGlobals: () => null,
    getRawMemoryLibrary: value => value,
    loadRawMemoryFile(memObj, path) {
      assert.match(path, /HORSE\.bhd$/i);
      memObj.field18 = { bytes: bhdBytes };
      memObj.field8 = bhdBytes.length;
      return 0;
    },
    globalLock: handle => handle.bytes,
    globalUnlock() {},
    destroyRawMemory() {},
    getRawMemoryErrorState: () => errorState,
    reportRawMemoryDiagnostic() {},
  };
  createNativeBallzHeader(actor, world).load(node);
  assert.equal(node.field150, 67);
  assert.equal(node.field154, 240);
  assert.equal(node.field15c, 27);
});

test('HORSE.scp loads cleanly through createNativePetScriptLoading with 27 actions', () => {
  const scpBytes = new Uint8Array(fs.readFileSync(new URL('scripts/HORSE.scp', SPECIES_ROOT)));
  const heap = createNativeRuntimeMemory({ allocateBytes: size => new Uint8Array(size).fill(0xa5) });
  const error = { parameter: '', code: 0 };
  const world = {
    ...heap.hostServices,
    nextUnixTime: () => 123,
    nextRandom: () => 20,
    getShlGlobals: () => null,
    getNativeNullSprite: () => null,
    getRawMemoryErrorState: () => error,
    reportRawMemoryDiagnostic() {},
    resolveReferenceLinkHead: (actor, offset) => actor.execution[`field${offset.toString(16)}`],
    setAction() {},
    resetScriptInitialization() {},
  };
  const actor = createNativeActorStorage(heap, world.allocateNativePetConstruction(0x4be4), 'pet');
  createNativePetConstruction(actor, world).construct(1);
  createNativePetScriptLoading(actor, world).load('HORSE.scp', null, scpBytes, scpBytes.length);
  assert.equal(actor.execution.field339c, 27);
  assert.equal(actor.execution.field3016, 16);
});

test('Mustang.horse.zip passes inspectCustomBreedFile as ID 1033 in Horsez/', () => {
  const { zipBytes } = loadMustangEntries();
  const info = inspectCustomBreedFile('Mustang.horse.zip', zipBytes);
  assert.equal(info.id, 1033);
  assert.equal(info.species, 'cat');
  assert.equal(info.animal, 'horse');
  assert.equal(info.folder, 'Horsez');
  assert.equal(info.container, 'Horsez/Mustang.horse');
  assert.equal(info.parent, 'Tabby.cat');
  assert.equal(info.breedName, 'Mustang');
  assert.equal(info.palette, 'MBaySun');
  assert.equal(info.reframed, 'zip');
  assert.equal(info.replaces, null);
});

test('Mustang.horse assembles across adult/foal and clips 0, 2, 4, 10, 15 with preserved forelock fan', () => {
  const { entries } = loadMustangEntries();
  const adult = lnzSections(entries.get('lnz/TB.lnz'));
  const juvenile = lnzSections(entries.get('lnz/TBBABY.lnz'));
  const master = lnzSections(entries.get('lnz/HORSEMASTER.lnz'));
  const bhdBytes = entries.get('headers/HORSE.bhd');
  const directory = decodeRawFrameDirectory(bhdBytes);
  const palette = Array.from({ length: 256 }, () => '#808080');

  for (const animation of [0, 2, 4, 10, 15]) {
    const group = entries.get(`animations/HORSE${animation}.bdt`);
    const assembled = assemblePreviewModel({
      species: 'horse',
      file: 'Mustang.horse',
      adult,
      juvenile,
      master,
      directory,
      group,
      animation,
      palette,
      textureCount: 2,
      loose: true,
    });
    assert.ok(assembled.horseHair);
    assert.equal(assembled.horseHair.tail.length, 7);
    assert.equal(assembled.horseHair.mane.length, 18);
    assert.equal(assembled.horseHair.forelock.length, 7);

    const groups = new Map([[animation, group]]);
    const resources = createNativeLiveRawResources({
      actor: assembled,
      rootKey: `mustang-test-${animation}`,
      species: 'horse',
      directoryBytes: bhdBytes,
      groups,
    });
    const { model: base } = materializeNativeIndividualFrames(assembled, resources, groups);
    for (const age of [100, 15]) {
      const prepared = prepareBodyModel(base, {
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
        fatness: 0,
        allowInactiveProjections: true,
      });
      const frame = prepared.frames[0];
      assert.equal(frame.length, 344);
      for (const [x, y, z] of frame) {
        assert.ok(Number.isFinite(x) && Number.isFinite(y) && Number.isFinite(z));
      }
      if (animation === 0 && age === 100) {
        const forelockXs = [];
        for (let b = 323; b <= 343; b++) forelockXs.push(frame[b][0]);
        assert.ok(Math.max(...forelockXs) - Math.min(...forelockXs) > 15, 'forelock fan width preserved');
      }
    }
  }

  // Direct 40-tick Verlet step remains finite and obeys floor clamp.
  const standGroup = entries.get('animations/HORSE0.bdt');
  const standAssembled = assemblePreviewModel({
    species: 'horse',
    file: 'Mustang.horse',
    adult,
    juvenile,
    master,
    directory,
    group: standGroup,
    animation: 0,
    palette,
    textureCount: 2,
    loose: true,
  });
  const resources = createNativeLiveRawResources({
    actor: standAssembled,
    rootKey: 'mustang-verlet-40',
    species: 'horse',
    directoryBytes: bhdBytes,
    groups: new Map([[0, standGroup]]),
  });
  const { model: standBase } = materializeNativeIndividualFrames(standAssembled, resources, new Map([[0, standGroup]]));
  const standPrepared = prepareBodyModel(standBase, {
    attachments: true,
    projections: true,
    moves: true,
    allowInactiveProjections: true,
  });
  const sim = createHorseHairState(standPrepared.horseHair, standPrepared.frames[0]);
  const res = stepHorseHairState(standPrepared.horseHair, sim, standPrepared.frames[0], {
    velocity: [0, 0, -6],
    swishAmplitude: 2,
    steps: 40,
  });
  assert.ok(res.positions.size > 0);
  for (const [x, y, z] of res.positions.values()) {
    assert.ok(Number.isFinite(x) && Number.isFinite(y) && Number.isFinite(z));
    assert.ok(y <= 0, `hair ball Y (${y}) stays above floor plane`);
  }
});

test('horse coat codes round-trip deterministically and preserve white blaze on recolor', () => {
  assert.ok(HORSE_COAT_PRESETS.length >= 7);
  for (const preset of HORSE_COAT_PRESETS) {
    const seed = horseCoatSeed({ coatId: preset.id, marking: 'star_and_socks', variant: 1234 });
    const decoded = decodeHorseCoatSeed(seed);
    assert.equal(decoded.coat.id, preset.id);
    assert.equal(decoded.marking, 'star_and_socks');
    assert.equal(decoded.variant, 1234);
  }
  const c1 = horseAdoptionChoice(77);
  const c2 = horseAdoptionChoice(77);
  assert.deepEqual(c1, c2);

  const { entries } = loadMustangEntries();
  const baseLnz = Buffer.from(entries.get('lnz/TB.lnz')).toString('latin1');
  const buckskin = applyHorseCoatToLnz(baseLnz, { coat: HORSE_COAT_PRESETS.find(c => c.id === 'buckskin'), marking: 'star_and_socks' });
  assert.doesNotMatch(buckskin, /\[Palette\]/);
  const chestnut = applyHorseCoatToLnz(baseLnz, { coat: HORSE_COAT_PRESETS.find(c => c.id === 'chestnut'), marking: 'none' });
  assert.match(chestnut, /64\s+244/);
  const sun = applyHorseCoatToLnz(baseLnz, { coat: HORSE_COAT_PRESETS.find(c => c.id === 'sun'), marking: 'none' });
  assert.match(sun, /\[Palette\]\nMBaySun/);
});
