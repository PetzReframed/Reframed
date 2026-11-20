// Sprite loading and pixel encoding share one copy (and byte helper) across
// instances instead of a closure per instance. Seeded packets (byte tails,
// truncation) and pixel runs (appends to an earlier payload), each through a
// new instance, must give the same heap bytes, allocation sizes and failures
// as the former code (*-reference.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { createNativeRuntimeMemory } from '../../web/shared/native-runtime-memory.js';
import * as NEW_LOADING from '../../web/petz/native-sprite-loading.js';
import * as OLD_LOADING from './native-sprite-loading-reference.js';
import * as NEW_ENCODING from '../../web/petz/native-sprite-pixel-encoding.js';
import * as OLD_ENCODING from './native-sprite-pixel-encoding-reference.js';

function rng(seed) { return () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function packet(random, count, name, payload) {
  const text = name ? new TextEncoder().encode(name + '\0') : new Uint8Array();
  const bytes = new Uint8Array(1 + text.length + 8 + count * 24 + 4 + payload.length), view = new DataView(bytes.buffer);
  bytes[0] = name.length; bytes.set(text, 1);
  let at = 1 + text.length; view.setInt32(at, 32, true); view.setUint32(at + 4, count, true); at += 8;
  for (let i = 0; i < count * 6; i++, at += 4) view.setInt32(at, (random() * 0xffffffff) | 0, true);
  view.setUint32(at, payload.length, true); bytes.set(payload, at + 4); return bytes;
}
function run(L, E, seed) {
  const random = rng(seed), out = [], sizes = [];
  const heap = createNativeRuntimeMemory({ allocateBytes: n => { sizes.push(n); return new Uint8Array(n).fill(0xa5); } }), world = { ...heap.hostServices };
  const sprite = L.createNativeSpriteLoading(world).construct(world.allocateNativePetConstruction(0x28));
  const dump = () => [sprite.field0, sprite.field4, sprite.fieldc, sprite.field1c, sprite.field20, ...[sprite.field8, sprite.field10, sprite.field18].map(p => p === null || p === 0 ? p : Array.from(heap.bytes(p)).join())].join('|');
  for (let step = 0; step < 6; step++) {
    try {
      if (random() < 0.5) {
        const name = 'abcdefghij'.slice(0, Math.floor(random() * 10)), payload = Uint8Array.from({ length: Math.floor(random() * 19) }, () => (random() * 256) | 0);
        let bytes = packet(random, Math.floor(random() * 5), name, payload);
        if (random() < 0.2) bytes = bytes.subarray(0, Math.floor(random() * bytes.length));
        out.push(['load', L.createNativeSpriteLoading(world).load(sprite, bytes), dump()]);
      } else {
        const width = 1 + Math.floor(random() * 9), height = 1 + Math.floor(random() * 3), words = Array.from({ length: width * height }, () => random() < 0.3 ? 0 : (random() < 0.8 ? 0xff000000 : 0) | ((random() * 0xffffff) | 0));
        const pixels = world.allocateNativePetConstruction(words.length * 4), data = new DataView(heap.bytes(pixels).buffer); words.forEach((v, i) => data.setUint32(i * 4, v >>> 0, true));
        const frame = heap.registerStackStorage(new Uint8Array(24)); new DataView(frame.buffer).setUint16(8, height, true); new DataView(frame.buffer).setUint16(10, width, true);
        out.push(['encode', E.createNativeSpritePixelEncoding(world).encode(sprite, frame, { field4: width, fieldc: pixels }, { field0: 0, field4: 0 }), dump()]);
        heap.releaseStackStorage(frame);
      }
    } catch (error) { out.push(['error', error.message]); }
  }
  out.push(['sizes', sizes.join()]);
  return out;
}
test('sprite loading and pixel encoding through new instances match the former code', () => {
  let tails = 0, errors = 0;
  for (let seed = 1; seed <= 500; seed++) {
    const before = run(OLD_LOADING, OLD_ENCODING, seed), after = run(NEW_LOADING, NEW_ENCODING, seed);
    assert.deepEqual(after, before, `seed ${seed}`);
    tails += before.filter(([kind, , state]) => kind !== 'error' && typeof state === 'string' && Number(state.split('|')[1]) % 4).length;
    errors += before.filter(([kind]) => kind === 'error').length;
  }
  assert.ok(tails > 500 && errors > 100, `coverage ${tails} tails, ${errors} failures`);
});
