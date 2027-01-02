// Tests for [Species] 3 equine anatomy support and deterministic Verlet horse hair physics.
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createHorseHairState,
  invalidateHorseHairPoseCache,
  parseHorseHairFromLnzCollection,
  parseHorseHairSections,
  stepHorseHairState,
} from '../../web/petz/native-horse-hair-physics.js';
import { NATIVE_BASE_BODY_AREAS, updateNativeLnzBallGroups } from '../../web/petz/native-lnz-ball-groups.js';
import { createNativeRawFrameModification } from '../../web/petz/native-raw-frame-modification.js';
import { createNativeSpeciesPoseMods } from '../../web/petz/native-species-pose-mods.js';
import { previewDefinition } from '../../web/petz/editor/preview-model.js';

function horseBasePoints({ headY = -165, headZ = -125 } = {}) {
  const pts = Array.from({ length: 100 }, () => [0, -100, 0]);
  pts[2] = [0, -109, 0];
  pts[3] = [0, -112, 65];
  pts[6] = [0, -101, -62];
  pts[24] = [0, headY, headZ];
  pts[34] = [-15, -55, 55];
  pts[35] = [15, -55, 55];
  pts[36] = [0, Math.round((headY - 101) / 2), Math.round((headZ - 62) / 2)];
  pts[37] = [0, headY + 3, headZ - 62];
  pts[43] = [0, -120, 80];
  pts[19] = [-22, -10, -89];
  pts[22] = [30, -14, -55];
  pts[51] = [57, -10, 44];
  pts[54] = [-62, -11, 27];
  return pts;
}

function sampleSpec() {
  const map = new Map([
    ['horse mane', ['20 -1 14 70 70 71 72 73']],
    ['horse forelock', ['24 12 65 74 75 76']],
    ['horse tail', ['43 16 75 2 77 78 79 80']],
  ]);
  return parseHorseHairSections(map);
}

test('parseHorseHairSections returns null when absent and parses mane, forelock, and tail chains', () => {
  assert.equal(parseHorseHairSections(new Map()), null);
  assert.equal(parseHorseHairSections(new Map([['other', ['1 2 3']]])), null);
  const spec = sampleSpec();
  assert.equal(spec.mane.length, 1);
  assert.equal(spec.forelock.length, 1);
  assert.equal(spec.tail.length, 1);
  assert.equal(spec.all.length, 3);
  assert.deepEqual(spec.mane[0].balls, [70, 71, 72, 73]);
  assert.deepEqual(spec.forelock[0].balls, [74, 75, 76]);
  assert.deepEqual(spec.tail[0].balls, [77, 78, 79, 80]);

  const enc = s => Uint8Array.from([...s].map(c => c.charCodeAt(0)).concat(0));
  const collection = {
    field4: 2,
    field0: [
      { field0: enc('[Horse Mane]'), field8: 1, field4: [enc('50 1 12 60 81 82')] },
      { field0: enc('[Horse Tail]'), field8: 1, field4: [enc('43 15 80 3 83 84 85')] },
    ],
  };
  const fromColl = parseHorseHairFromLnzCollection(collection);
  assert.equal(fromColl.mane.length, 1);
  assert.equal(fromColl.tail.length, 1);
  assert.equal(fromColl.forelock.length, 0);
});

test('horse hair solver is deterministic and uses zero shared RNG', () => {
  const origRandom = Math.random;
  Math.random = () => { throw new Error('Math.random must not be called'); };
  try {
    const spec = sampleSpec();
    const pts = horseBasePoints();
    const simA = createHorseHairState(spec, pts);
    const simB = createHorseHairState(spec, pts);
    const resA = stepHorseHairState(spec, simA, pts, { steps: 15, velocity: [0, 0, -4] });
    const resB = stepHorseHairState(spec, simB, pts, { steps: 15, velocity: [0, 0, -4] });
    assert.deepEqual([...resA.positions.entries()], [...resB.positions.entries()]);
    assert.equal(resA.maxDelta, resB.maxDelta);
  } finally {
    Math.random = origRandom;
  }
});

test('gravity drapes downward (+Y), gallop streams backward (+Z), and grazing drapes forward (-Z)', () => {
  const spec = sampleSpec();
  const standPts = horseBasePoints();
  const simStand = createHorseHairState(spec, standPts);
  const stand = stepHorseHairState(spec, simStand, standPts, { steps: 24 });
  // Tail tip (80) drapes lower (+Y larger) than dock (43).
  assert.ok(stand.positions.get(80)[1] > standPts[43][1]);

  // Moving forward (-Z velocity) streams tail tip and mane tip backward (+Z larger).
  const simGallop = createHorseHairState(spec, standPts);
  const gallop = stepHorseHairState(spec, simGallop, standPts, { steps: 16, velocity: [0, 0, -6] });
  assert.ok(gallop.positions.get(80)[2] > stand.positions.get(80)[2]);
  assert.ok(gallop.positions.get(73)[2] > stand.positions.get(73)[2]);

  // Grazing drops head(24) below chest(6): forelock/mane drape forward (-Z smaller).
  const grazePts = horseBasePoints({ headY: -40, headZ: -175 });
  const simGraze = createHorseHairState(spec, grazePts);
  const graze = stepHorseHairState(spec, simGraze, grazePts, { steps: 20 });
  assert.ok(graze.positions.get(73)[2] < stand.positions.get(73)[2]);
  assert.ok(graze.positions.get(76)[1] <= -10, 'forelock never clips below floor plane');
});

test('tail swish oscillates laterally and cache invalidation skips settled frames', () => {
  const spec = sampleSpec();
  const pts = horseBasePoints();
  const sim = createHorseHairState(spec, pts);
  const left = stepHorseHairState(spec, sim, pts, { steps: 4, swishPhase: 16, swishAmplitude: 6 });
  const right = stepHorseHairState(spec, sim, pts, { steps: 32, swishPhase: 16, swishAmplitude: 6 });
  assert.notEqual(left.positions.get(80)[0], right.positions.get(80)[0]);

  const node = { field10cc: [{ field130: 1 }, { field130: 1 }] };
  assert.equal(invalidateHorseHairPoseCache(node, 0), false);
  assert.equal(node.field10cc[0].field130, 1);
  assert.equal(invalidateHorseHairPoseCache(node, 3), true);
  assert.equal(node.field10cc[0].field130, 0);
  assert.equal(node.field10cc[1].field130, 0);

  // steps: 0 returns cached positions with maxDelta 0.
  const cached = stepHorseHairState(spec, sim, pts, { steps: 0 });
  assert.equal(cached.maxDelta, 0);
});

test('[Species] 3 is accepted by ball groups, raw frame modification, pose mods, and previewDefinition', () => {
  assert.equal(NATIVE_BASE_BODY_AREAS.horse, NATIVE_BASE_BODY_AREAS.cat);
  const lnz = {
    field8: 67,
    fieldc: 0,
    field18: 3,
    field70: 0,
    field74: new Int32Array(67),
    field35cc: new Uint8Array(67),
    field15110: new Int32Array(0),
    field87d4: new Int32Array(670),
    field37d4: new Int32Array(0),
    field10014: new Int32Array(48),
  };
  updateNativeLnzBallGroups(lnz);
  assert.equal(lnz.field74[24], 8);
  assert.equal(lnz.field74[43], 13);

  const stages = [];
  const params = { field18: 3, field118d8: 0, field118e4: 0, field118e8: 0, field118dc: 0, field118ec: 100, field118e0: 100, field118f4: 100, field12904: 0, field1b26c: 0 };
  const mod = createNativeRawFrameModification({}, {
    getRawFrameNode: () => ({ fieldc: { field184: params } }),
    updateRawFrameAlignment: (_a, _k, _g, sp) => stages.push(sp),
  });
  mod.modify(0, 0);
  assert.deepEqual(stages, ['cat']);

  const legs = [];
  const pose = createNativeSpeciesPoseMods({}, {
    getRawFrameNode: () => ({ fieldc: { field184: { field18: 3 } } }),
    extendCatLegs: (_a, _k, _f, fore, hind) => legs.push([fore, hind]),
  });
  pose.apply(0, {}, { field1c: 10, field20: 5 });
  assert.deepEqual(legs, [[10, 5]]);

  const sections = previewDefinition('[Species]\n3\n[Ballz Info]\n10,0,0,0,0,0,10,-1\n', 'adult', 'horse');
  assert.equal(sections.get('species')[0], '3');
  const catCompat = previewDefinition('[Species]\n3\n[Ballz Info]\n10,0,0,0,0,0,10,-1\n', 'adult', 'cat');
  assert.equal(catCompat.get('species')[0], '3');
});
