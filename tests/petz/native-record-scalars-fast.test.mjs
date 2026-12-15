// tryWriteNativeHeapRecordScalars stores numbers straight into non-pointer
// slots and nativeHeapRecordHasDirectFields reads the prototype once. Seeded
// records (plain, Fudger, own aliases, replaced prototypes, pointer slots,
// freed owners) and name lists (flags, Object.prototype names, out-of-range
// fields, non-numbers) must give the same results, bytes and later reads as
// the former code (native-actor-storage-eleventh-reference.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { createNativeRuntimeMemory } from '../../web/shared/native-runtime-memory.js';
import * as NEW from '../../web/petz/native-actor-storage.js';
import * as OLD from './native-actor-storage-eleventh-reference.js';

test('scalar batches respect late pointer checks and slot changes on an interior record', () => {
  const heap = createNativeRuntimeMemory({ allocateBytes: n => new Uint8Array(n) });
  const raw = heap.hostServices.allocateNativePetConstruction(128);
  const views = NEW.createNativeHeapRecordViews(heap, raw), record = views.record(64, 16);
  const store = () => NEW.tryWriteNativeHeapRecordScalars(record, ['field0', 'fieldc'], [37, 41]);
  const slots = views.pointers;
  slots.add(4); slots.add(76);
  assert.equal(store(), false);
  slots.delete(76);
  const seen = [];
  slots.has = function (offset) { assert.equal(this, slots); seen.push(offset); return offset === 76; };
  assert.equal(store(), false);
  assert.deepEqual(seen, [64, 76]);
  assert.equal(raw[64], 0);
  delete slots.has;
  assert.equal(store(), true);
  assert.equal(record.fieldc, 41);
});

test('repeated Fudger stores preserve padding and recheck overrides, pointers and lifetime', () => {
  const heap = createNativeRuntimeMemory({ allocateBytes: n => new Uint8Array(n).fill(0xcd) });
  const raw = heap.hostServices.allocateNativePetConstruction(0x3c6c);
  const actor = NEW.createNativeActorStorage(heap, raw);
  const [first, second, shadowed, promoted, freed] = Object.values(actor.fudgers);
  const store = NEW.createNativeFudgerInitializer([[0, 123], [4, 0x103], [8, -7], [0x34, 1], [0xb4, 12345]]);
  assert.equal(store(first), true);
  assert.equal(store(second), true);
  assert.deepEqual(raw.slice(0x298, 0x350), raw.slice(0x1e0, 0x298));
  assert.deepEqual([...raw.slice(0x29c, 0x2a0)], [3, 0xcd, 0xcd, 0xcd]);
  assert.equal(second.field8, -7);
  assert.equal(second.fieldb4, 12345);
  Object.defineProperty(shadowed, 'fieldb4', { get: () => assert.fail('unexpected read') });
  const pointer = promoted.field8 = {};
  const before = raw.slice();
  assert.equal(store(shadowed), false);
  assert.equal(store(promoted), false);
  assert.equal(promoted.field8, pointer);
  assert.deepEqual(raw, before);
  heap.hostServices.freeNativePetConstruction(raw);
  assert.throws(() => store(freed), /freed/);
});

function rng(seed) { return () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const hash = bytes => { let h = 2166136261; for (let i = 0; i < bytes.length; i++) h = Math.imul(h ^ bytes[i], 16777619); return h >>> 0; };
function run(S, seed) {
  const random = rng(seed), pick = a => a[Math.floor(random() * a.length)], out = [];
  const heap = createNativeRuntimeMemory({ allocateBytes: n => new Uint8Array(n).fill(seed & 255) });
  const records = [], raws = [];
  for (let i = 0; i < 3; i++) {
    const raw = heap.hostServices.allocateNativePetConstruction(0x60); raws.push(raw);
    const views = S.createNativeHeapRecordViews(heap, raw); if (random() < 0.5) views.pointers.add(8 + 4 * Math.floor(random() * 4));
    records.push(views.record(0, 0x40, random() < 0.3 ? { bytes: [4], words: [0x10] } : undefined));
  }
  if (random() < 0.7) { const raw = heap.hostServices.allocateNativePetConstruction(0x3c74); raws.push(raw); const actor = S.createNativeActorStorage(heap, raw, 'alpo'); records.push(actor.fudgers['0x1e0'], actor.fudgers['0x298'], actor.execution); }
  const names = ['field0', 'field4', 'field8', 'fieldc', 'field10', 'field14', 'field3c', 'field40', 'flag5', 'flag3c', 'constructor', 'toString', 'other', 'field1e0', 'field1e4', 'flag1e4', 'field3c70'];
  for (let step = 0; step < 25; step++) {
    const r = random(), record = pick(records);
    try {
      if (r < 0.06) Object.defineProperty(record, pick(names), { configurable: true, enumerable: true, value: 7, writable: true });
      else if (r < 0.09) Object.setPrototypeOf(record, random() < 0.5 ? Object.prototype : Object.getPrototypeOf(pick(records)));
      else if (r < 0.11) heap.hostServices.freeNativePetConstruction(heap.owner(pick(raws)));
      else if (r < 0.5) { const list = Array.from({ length: Math.floor(random() * 6) }, () => pick(names)); out.push(['direct', S.nativeHeapRecordHasDirectFields(record, list, random() < 0.5)]); }
      else {
        const list = Array.from({ length: Math.floor(random() * 6) }, () => pick(names));
        const values = list.map(() => random() < 0.08 ? null : random() < 0.05 ? 'x' : ((random() * 0xffffffff) | 0));
        if (random() < 0.05) values.push(1);
        out.push(['write', S.tryWriteNativeHeapRecordScalars(record, list, values)]);
      }
    } catch (error) { out.push(['error', error.message]); }
  }
  for (const record of records) for (const name of names) { try { out.push([name, record[name]]); } catch (error) { out.push([name, error.message]); } }
  for (const raw of raws) out.push(['bytes', hash(raw)]);
  return out;
}
test('direct-field checks and scalar stores match the former code over seeded records', () => {
  let stored = 0;
  for (let seed = 1; seed <= 400; seed++) {
    const before = run(OLD, seed), after = run(NEW, seed);
    assert.deepEqual(after, before, `seed ${seed}`); stored += before.filter(([kind, value]) => kind === 'write' && value === true).length;
  }
  assert.ok(stored > 800, `coverage ${stored}`);
});
