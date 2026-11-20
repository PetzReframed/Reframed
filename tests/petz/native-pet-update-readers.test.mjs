import test from 'node:test';
import assert from 'node:assert/strict';
import { createNativeRuntimeMemory } from '../../web/shared/native-runtime-memory.js';
import { createNativeAreaStorage } from '../../web/petz/native-area-construction.js';
import { nativePetzInfoTraits } from '../../web/petz/native-petz-info-storage.js';
import { getNativePetUpdateSceneName, getNativePetUpdateBrainValue } from '../../web/petz/native-pet-update.js';

test('RunUpdate scene getter follows current Area pointer and original ANSI bytes on every call', () => {
  const heap = createNativeRuntimeMemory({ allocateBytes: n => new Uint8Array(n) });
  const first = createNativeAreaStorage(heap, heap.hostServices.allocateNativePetConstruction(0xaf4));
  const second = createNativeAreaStorage(heap, heap.hostServices.allocateNativePetConstruction(0xaf4));
  first.field32a.set([78, 117, 114, 115, 101, 114, 121, 0]); second.field32a.set([0xe9, 0]);
  const world = { global66a820: first };
  assert.equal(getNativePetUpdateSceneName(world), 'Nursery');
  world.global66a820 = second; assert.equal(getNativePetUpdateSceneName(world), '\u00e9');
  second.field32a.fill(65); assert.throws(() => getNativePetUpdateSceneName(world), /terminated/);
});
test('embedded Biorhythm getter uses byte offsets134/160 and the current allocation without decay or RNG', () => {
  const heap = createNativeRuntimeMemory({ allocateBytes: n => new Uint8Array(n) });
  const allocation = heap.hostServices.allocateNativePetConstruction(9 * 0x2c);
  const rows = nativePetzInfoTraits(allocation), brain = { field0: allocation }, actor = {};
  for (const index of [7, 8]) { rows[index].field0 = { address: 0x5a95bc }; rows[index].field4 = 31 + index; }
  const before = allocation.slice();
  assert.equal(getNativePetUpdateBrainValue(actor, brain, 0x134, {}), 38);
  assert.equal(getNativePetUpdateBrainValue(actor, brain, 0x160, {}), 39);
  assert.deepEqual(allocation, before);
  rows[7].field4 = -12; assert.equal(getNativePetUpdateBrainValue(actor, brain, 0x134, {}), -12);
  const unknown = {}; rows[7].field0 = unknown;
  assert.throws(() => getNativePetUpdateBrainValue(actor, brain, 0x134, {}), /unknown getter/);
  assert.equal(getNativePetUpdateBrainValue(actor, brain, 0x134, {
    invokePetStartupBiorhythm(owner, receiver, table, slot) {
      assert.equal(owner, actor); assert.equal(receiver, rows[7]); assert.equal(table, unknown); assert.equal(slot, 12); return 42;
    },
  }), 42);
});
