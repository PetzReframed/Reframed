// Ear/foot, face/head and alignment modifiers (twelfth pass) read and write
// raw-frame points (createNativeRawFrameStorage) through the frame bytes
// instead of building alias rows. Seeded frames, groups, ball counts,
// percentages and areas (with in-range and out-of-range balls and plain-object
// frames) must give the same bytes, calls and failures as the former code
// (*-twelfth-reference.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { createNativeRawFrameStorage } from '../../web/petz/native-raw-frame-storage.js';
import * as NEW_EARS from '../../web/petz/native-raw-ears-feet.js';
import * as OLD_EARS from './native-raw-ears-feet-twelfth-reference.js';
import * as NEW_FACE from '../../web/petz/native-raw-face-head.js';
import * as OLD_FACE from './native-raw-face-head-twelfth-reference.js';
import * as NEW_ALIGN from '../../web/petz/native-raw-frame-alignment.js';
import * as OLD_ALIGN from './native-raw-frame-alignment-twelfth-reference.js';

function rng(seed) { return () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const hash = bytes => { let h = 2166136261; for (let i = 0; i < bytes.length; i++) h = Math.imul(h ^ bytes[i], 16777619); return h >>> 0; };

function run(EARS, FACE, ALIGN, seed) {
  const random = rng(seed), int = (low, high) => low + Math.floor(random() * (high - low + 1)), out = [];
  // Cat and dog modifiers reach balls up to 65; some frames have fewer.
  const balls = random() < 0.8 ? int(66, 70) : int(20, 66), frames = new Map(), raws = [], calls = [], actor = {};
  for (let i = 0; i < 3; i++) {
    const offset = 16 + i * 40;
    if (random() < 0.8) {
      const bytes = new Uint8Array(16 + balls * 10 + 8); for (let b = 0; b < bytes.length; b++) bytes[b] = int(0, 255);
      bytes[14 + balls * 10] = 0; bytes[15 + balls * 10] = 0; frames.set(offset, createNativeRawFrameStorage(bytes, balls)); raws.push(bytes);
    } else frames.set(offset, { points: Array.from({ length: balls }, () => [int(-300, 300), int(-300, 300), int(-300, 300)]) });
  }
  const area = () => random() < 0.9 ? int(0, 20) : int(21, 22);
  const params = { field118f8: int(-40, 40), field118f0: int(-40, 40), field74: Array.from({ length: balls + 2 }, area) };
  const node = { field164: 'root', fieldc: { field184: params }, field150: random() < 0.8 ? balls : int(balls - 3, balls + 3), field144: new Array(4).fill(9998) };
  const header = { fieldae: [random() < 0.9 ? 3 : int(-1, 4)], field496: ['group'], fieldc66: [...frames.keys()] };
  const world = {
    getRawFrameNode(_a, key) { calls.push(['node', key]); return node; },
    getRawModificationHeader(_a, key) { calls.push(['header', key]); return header; },
    lockRawFrameMemory(_a, key, first, second) { calls.push(['lock', key, first, second]); return { locked: key }; },
    getRawFramePointer(_a, group, offset) { calls.push(['frame', group, offset]); return frames.get(offset); },
    unlockRawFrameMemory(_a, key) { calls.push(['unlock', key]); },
  };
  const ears = EARS.createNativeRawEarsFeet(actor, world), face = FACE.createNativeRawFaceHead(actor, world), align = ALIGN.createNativeRawFrameAlignment(actor, world);
  for (let step = 0; step < 4; step++) {
    const r = random(), species = random() < 0.5 ? 'cat' : 'dog', percent = int(-80, 160);
    try {
      if (r < 0.2) out.push(['ears', ears.extendEars('key', 0, species, percent)]);
      else if (r < 0.4) out.push(['feet', ears.enlargeFeet('key', 0, species, percent)]);
      else if (r < 0.6) out.push(['face', face.extendFace('key', 0, species, percent)]);
      else if (r < 0.8) out.push(['head', face.enlargeHead('key', 0, species, percent)]);
      else out.push(['align', align.updateAlignment('key', 0, species), [...node.field144]]);
    } catch (error) { out.push(['error', error.message]); }
  }
  out.push(['calls', JSON.stringify(calls)], ['bytes', raws.map(hash)]);
  out.push(['plain', JSON.stringify([...frames.values()].filter(f => !raws.some(b => f.bytes === b)).map(f => f.points))]);
  return out;
}

test('raw frame fast paths in ears/feet, face/head and alignment match the former code', () => {
  let completed = 0, failed = 0;
  for (let seed = 1; seed <= 800; seed++) {
    const before = run(OLD_EARS, OLD_FACE, OLD_ALIGN, seed), after = run(NEW_EARS, NEW_FACE, NEW_ALIGN, seed);
    assert.deepEqual(after, before, `seed ${seed}`);
    completed += before.filter(([kind]) => ['ears', 'feet', 'face', 'head', 'align'].includes(kind)).length;
    failed += before.filter(([kind]) => kind === 'error').length;
  }
  assert.ok(completed > 1500 && failed > 300, `coverage ${completed} completed, ${failed} failed`);
});
