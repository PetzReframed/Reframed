// Body/leg extension and ball move/projection read and write the points and
// rotations of raw frames (createNativeRawFrameStorage) through their bytes
// instead of building alias rows. Seeded frames, parameters and indexes
// (in and out of range, negative, plain-object frames) must give the same
// bytes, calls and failures as the former code (*-eleventh-reference.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { createNativeRawFrameStorage, nativeRawFrameStorageData } from '../../web/petz/native-raw-frame-storage.js';
import * as NEW_LEGS from '../../web/petz/native-raw-body-legs.js';
import * as OLD_LEGS from './native-raw-body-legs-eleventh-reference.js';
import * as NEW_BALLS from '../../web/petz/native-raw-ball-modifiers.js';
import * as OLD_BALLS from './native-raw-ball-modifiers-eleventh-reference.js';

function rng(seed) { return () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const hash = bytes => { let h = 2166136261; for (let i = 0; i < bytes.length; i++) h = Math.imul(h ^ bytes[i], 16777619); return h >>> 0; };

function run(LEGS, BALLS, seed, packed = false) {
  const random = rng(seed), int = (low, high) => low + Math.floor(random() * (high - low + 1)), out = [];
  const balls = int(60, 70), frames = new Map(), raws = [], calls = [], actor = {};
  for (let i = 0; i < 3; i++) {
    const offset = 16 + i * 40;
    if (random() < 0.8) {
      const bytes = new Uint8Array(16 + balls * 10 + 8); for (let b = 0; b < bytes.length; b++) bytes[b] = int(0, 255);
      bytes[14 + balls * 10] = 0; bytes[15 + balls * 10] = 0; frames.set(offset, createNativeRawFrameStorage(bytes, balls)); raws.push(bytes);
    } else frames.set(offset, { points: Array.from({ length: balls }, () => [int(-300, 300), int(-300, 300), int(-300, 300)]), rotations: Array.from({ length: balls }, () => [int(-128, 127), int(-128, 127), int(-128, 127)]) });
  }
  const index = () => random() < 0.9 ? int(0, balls - 1) : random() < 0.5 ? int(balls, balls + 3) : int(-2, -1);
  const params = {
    field12904: int(0, 4), field12908: Array.from({ length: 4 }, () => ({ field0: index(), field4: int(-60, 60), field8: int(-60, 60), fieldc: int(-60, 60), field10: index() })),
    field1b26c: int(0, 4), field1b270: Array.from({ length: 4 }, () => ({ field0: index(), field4: index(), field8: int(-150, 250) })),
  };
  if (packed) {
    // Truncate at different words. A skipped target must not require a
    // percentage, and a late failure must leave the preceding stores intact.
    const moves = params.field12908.flatMap(row => Object.values(row));
    const projections = params.field1b270.flatMap(row => Object.values(row));
    params.field12908 = new Int32Array(moves.slice(0, seed % 21));
    params.field1b270 = new Int32Array(projections.slice(0, seed % 13));
  }
  const node = { field164: 'root', fieldc: { field184: params }, field150: random() < 0.8 ? balls : int(balls - 3, balls + 3), field144: [1] };
  const header = { fieldae: [random() < 0.9 ? 3 : int(-1, 4)], field496: ['group'], fieldc66: [...frames.keys()] };
  const world = {
    getRawFrameNode(_a, key) { calls.push(['node', key]); return node; },
    getRawModificationHeader(_a, key) { calls.push(['header', key]); return header; },
    lockRawFrameMemory(_a, key, first, second) { calls.push(['lock', key, first, second]); return 'locked'; },
    getRawFramePointer(_a, group, offset) { calls.push(['frame', group, offset]); return frames.get(offset); },
    unlockRawFrameMemory(_a, key) { calls.push(['unlock', key]); },
  };
  const legs = LEGS.createNativeRawBodyLegs(actor, world), modifiers = BALLS.createNativeRawBallModifiers(actor, world);
  for (let step = 0; step < 4; step++) {
    const r = random(), species = random() < 0.5 ? 'cat' : 'dog';
    try {
      if (r < 0.3) out.push(['body', legs.extendBody('key', 0, species, int(-80, 120))]);
      else if (r < 0.6) out.push(['legs', legs.extendLegs('key', 0, species, int(-80, 120), int(-80, 120))]);
      else if (r < 0.8) out.push(['move', modifiers.moveBallz('key', 0)]);
      else out.push(['project', modifiers.projectBallz('key', 0)]);
    } catch (error) { out.push(['error', error.message]); }
  }
  out.push(['calls', JSON.stringify(calls)], ['bytes', raws.map(hash)]);
  out.push(['plain', JSON.stringify([...frames.values()].filter(f => !raws.some(b => f.bytes === b)).map(f => [f.points, f.rotations]))]);
  return out;
}

test('raw frame fast paths in body/leg extension and ball modifiers match the former code', () => {
  let completed = 0, failed = 0;
  for (let seed = 1; seed <= 600; seed++) {
    const before = run(OLD_LEGS, OLD_BALLS, seed), after = run(NEW_LEGS, NEW_BALLS, seed);
    assert.deepEqual(after, before, `seed ${seed}`);
    completed += before.filter(([kind]) => kind !== 'error' && kind.length <= 7 && !['calls', 'bytes', 'plain'].includes(kind)).length;
    failed += before.filter(([kind]) => kind === 'error').length;
  }
  assert.ok(completed > 600 && failed > 200, `coverage ${completed} completed, ${failed} failed`);
});

test('a body coordinate read can replace the writer before the first translated store', () => {
  const frame = createNativeRawFrameStorage(new Uint8Array(676), 66);
  const packed = nativeRawFrameStorageData(frame), data = packed.data;
  data.setInt16(14 + 6 * 10, 90, true);
  const legs = NEW_LEGS.createNativeRawBodyLegs({}, {
    getRawFrameNode: () => ({ field164: 1 }),
    getRawModificationHeader: () => ({ fieldae: [1], field496: [1], fieldc66: [0] }),
    lockRawFrameMemory: () => 1, getRawFramePointer: () => frame, unlockRawFrameMemory() {},
  });
  let reads = 0;
  const first = 14 + 3 * 10;
  data.getInt16 = function(offset, little) {
    if (offset === first && ++reads === 2) {
      this.setInt16 = () => { throw new Error('coordinate write'); };
    }
    return DataView.prototype.getInt16.call(this, offset, little);
  };
  assert.throws(() => legs.extendBody(1, 0, 'cat', 12), /coordinate write/);
  assert.equal(data.getInt16(first, true), 0);
});

test('Move checks all three packed rotation bytes before reading the target', () => {
  const frame = createNativeRawFrameStorage(new Uint8Array(26), 1);
  const reads = [], data = nativeRawFrameStorageData(frame).data;
  data.getInt8 = at => { reads.push(at); return at === 20 ? 128 : 0; };
  const move = { get field0() { assert.fail('target read'); }, field4: 1, field8: 2, fieldc: 3, field10: 0 };
  const modifiers = NEW_BALLS.createNativeRawBallModifiers({}, {
    getRawFrameNode: () => ({ field164: 1, fieldc: { field184: { field12904: 1, field12908: [move] } } }),
    getRawModificationHeader: () => ({ fieldae: [1], field496: [1], fieldc66: [0] }),
    lockRawFrameMemory: () => 1, getRawFramePointer: () => frame,
    unlockRawFrameMemory() { assert.fail('unlock after invalid rotation'); },
  });
  assert.throws(() => modifiers.moveBallz(1, 0), /signed rotation bytes/);
  assert.deepEqual(reads, [20, 22, 21]);
});

test('packed Move and Project targets stay live across rotation and ball-count reads', () => {
  const move = new Int32Array([0, 12, -4, 8, 0]);
  const project = new Int32Array([0, 0, 100]);
  const params = { field12904: 1, field12908: move, field1b26c: 1, field1b270: project };
  const frame = {
    points: [[0, 0, 0], [0, 0, 0]],
    rotations: [Object.defineProperty([0, 0, 0], 1, { get() { move[0] = 1; return 0; } })],
  };
  const node = { field164: 1, fieldc: { field184: params },
    get field150() { project[1] = 1; project[2] = 50; return 2; } };
  const modifiers = NEW_BALLS.createNativeRawBallModifiers({}, {
    getRawFrameNode: () => node,
    getRawModificationHeader: () => ({ fieldae: [1], field496: [1], fieldc66: [0] }),
    lockRawFrameMemory: () => 1, getRawFramePointer: () => frame, unlockRawFrameMemory() {},
  });
  modifiers.moveBallz(1, 0);
  assert.deepEqual(frame.points, [[0, 0, 0], [12, -4, 8]]);
  modifiers.projectBallz(1, 0);
  assert.deepEqual(frame.points, [[0, 0, 0], [6, -2, 4]]);
});

test('packed Move and Project rules match the checked accessors through truncated rows', () => {
  for (let seed = 1; seed <= 260; seed++) {
    assert.deepEqual(run(NEW_LEGS, NEW_BALLS, seed, true), run(OLD_LEGS, OLD_BALLS, seed, true), `seed ${seed}`);
  }
});
