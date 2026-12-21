// Ear/foot, face/head and alignment modifiers (twelfth pass) read and write
// raw-frame points (createNativeRawFrameStorage) through the frame bytes
// instead of building alias rows. Seeded frames, groups, ball counts,
// percentages and areas (with in-range and out-of-range balls and plain-object
// frames) must give the same bytes, calls and failures as the former code
// (*-twelfth-reference.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { createCachedRawFrameStorage, createNativeRawFrameStorage, nativeRawFrameStorageData } from '../../web/petz/native-raw-frame-storage.js';
import { createNativeRuntimeMemory } from '../../web/shared/native-runtime-memory.js';
import { prepareNativeBallzStorage } from '../../web/petz/native-ballz-storage.js';
import { createNativeLnzStorage } from '../../web/petz/native-lnz-storage.js';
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

function packedHead(FACE, mode) {
  const calls = [], bytes = [];
  let resolved = false;
  const unresolvedPointer = mode === 'ownerPointer' || mode === 'paramsPointer' ? word => {
    if (word !== 0x1234) return word;
    calls.push('resolve');
    if (resolved) return null;
    resolved = true;
    return mode === 'ownerPointer' ? node : params;
  } : undefined;
  const heap = createNativeRuntimeMemory({ allocateBytes: size => new Uint8Array(size), unresolvedPointer });
  const allocate = heap.hostServices.allocateNativePetConstruction;
  const node = prepareNativeBallzStorage(heap, allocate(0xb220));
  const params = createNativeLnzStorage(heap, allocate(0x1e274));
  node.fieldc = node; node.field184 = params; node.field150 = 66;
  params.field118f0 = 10; params.field74.fill(8);
  const world = {
    getRawFrameNode: () => node,
    getRawModificationHeader: () => ({ fieldae: [2], field496: ['group'], fieldc66: [0, 1] }),
    lockRawFrameMemory: () => ({}),
    getRawFramePointer(_actor, _group, index) {
      calls.push(index);
      const raw = index && mode === 'alias' ? node.subarray(0, 676) : Uint8Array.from({ length: 676 }, (_, i) => i * 37);
      bytes.push(raw);
      const frame = createCachedRawFrameStorage(raw, 66);
      if (!index) return frame;
      node.field150 = 2; params.field118f0 = 100;
      const areas = params.field74 = Int32Array.of(11, 12, 8);
      if (unresolvedPointer) new DataView(node.buffer, node.byteOffset).setUint32(mode === 'ownerPointer' ? 0xc : 0x184, 0x1234, true);
      if (mode === 'replace') areas[0] = 0;
      if (mode === 'count') Object.defineProperty(node, 'field150', { get() { calls.push('count'); return 1; } });
      if (mode === 'params') Object.defineProperty(node, 'field184', { get() { calls.push('params'); return params; } });
      if (mode === 'areas') Object.defineProperty(params, 'field74', { get() { calls.push('areas'); node.field150 = 1; return areas; } });
      if (mode === 'point') {
        const { data } = nativeRawFrameStorageData(frame);
        data.setInt16 = (...args) => { node.field150 = 1; DataView.prototype.setInt16.apply(data, args); };
      }
      if (mode === 'alias') {
        // Ball 32's Y and Z overlap the live count. Halving it skips ball 33.
        node.field150 = 66; params.field74 = new Int32Array(66);
        params.field74[32] = params.field74[33] = 8; raw[344] = 16;
      }
      if (mode === 'invalid') areas[1] = 21;
      if (mode === 'short') params.field74 = areas.subarray(0, 1);
      return frame;
    },
    unlockRawFrameMemory() { calls.push('unlock'); },
  };
  const write = DataView.prototype.setInt16;
  if (mode === 'prototype') {
    DataView.prototype.setInt16 = function(...args) {
      if (this.buffer === bytes.at(-1)?.buffer) node.field150 = 1;
      return write.apply(this, args);
    };
  }
  try { FACE.createNativeRawFaceHead({}, world).enlargeHead('key', 0, mode === 'alias' ? 'cat' : 'dog', 60); }
  catch (error) { calls.push(error.message); }
  finally { if (mode === 'prototype') DataView.prototype.setInt16 = write; }
  return { calls, bytes: bytes.map(raw => raw.slice()) };
}

test('packed head reads current count and areas per frame and preserves partial writes on failure', () => {
  for (const mode of ['replace', 'count', 'params', 'areas', 'point', 'prototype', 'alias', 'invalid', 'short']) {
    const expected = packedHead(OLD_FACE, mode);
    assert.deepEqual(packedHead(NEW_FACE, mode), expected, mode);
    if (mode === 'invalid' || mode === 'short') assert.match(expected.calls.at(-1), /requires (head flags|field74)/);
    else assert.equal(expected.calls.at(-1), 'unlock', mode);
  }
});

test('packed head resolves unknown owner and parameter pointers again for the second ball', () => {
  for (const mode of ['ownerPointer', 'paramsPointer']) {
    const expected = packedHead(OLD_FACE, mode);
    assert.deepEqual(expected.calls.slice(0, -1), [0, 1, 'resolve', 'resolve']);
    assert.match(expected.calls.at(-1), /requires (node\.fieldc|field184 params)/);
    assert.deepEqual(packedHead(NEW_FACE, mode), expected, mode);
  }
});
