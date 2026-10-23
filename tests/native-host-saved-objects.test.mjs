import test from 'node:test';
import assert from 'node:assert/strict';
import { createNativeRuntimeMemory } from '../web/native-runtime-memory.js';
import { createNativeHostSavedObjects } from '../web/native-host-saved-objects.js';
import { constructNativeSpriteReference, NATIVE_SPRITE_REFERENCE_LINK_VTABLE } from '../web/native-reference-link.js';
import { createNativeHeapRecordViews } from '../web/native-actor-storage.js';

test('empty Host saved objects owns a real zero-capacity allocation and reads original option key', () => {
  const heap = createNativeRuntimeMemory({ allocateBytes: n => new Uint8Array(n) });
  const host = { flag8: 1, field9: new TextEncoder().encode('Room\0') }, calls = [];
  const world = { ...heap.hostServices,
    allocateNativePetConstruction(size) { assert.equal(size, 0); calls.push('allocate'); return heap.hostServices.allocateNativePetConstruction(size); },
    freeNativePetConstruction(owner) { calls.push('free'); heap.hostServices.freeNativePetConstruction(owner); },
    readNativeHostOption(receiver, key, cell, size, mode, zero) {
      assert.equal(receiver, host); assert.equal(key, "Host Room's ListSize");
      assert.deepEqual([cell.field0, size, mode, zero], [0, 4, 3, 0]); calls.push('read');
    },
  };
  createNativeHostSavedObjects(world).load(host);
  assert.deepEqual(calls, ['allocate', 'read', 'free']);
  calls.length = 0; host.flag8 = 0;
  createNativeHostSavedObjects(world).load(host);
  assert.deepEqual(calls, ['allocate', 'free']);
});
test('native option exception retires vector; nonempty saved rows remain an explicit boundary', () => {
  for (const native of [true, false]) {
    const host = { flag8: 1, field9: Uint8Array.of(0) }, owner = {}, freed = [];
    const world = { allocateNativePetConstruction: () => owner,
      freeNativePetConstruction: value => freed.push(value),
      readNativeHostOption(_host, _key, cell) {
        if (native) throw Object.assign(new Error('native option failure'), { nativeCode: 1 });
        cell.field0 = 1;
      },
    };
    assert.throws(() => createNativeHostSavedObjects(world).load(host), native ? /native option failure/ : /loadNativeHostSavedObjectRows/);
    assert.deepEqual(freed, native ? [owner] : []);
  }
});
test('static SpriteReference constructor writes actual ring and null resource tokens', () => {
  const heap = createNativeRuntimeMemory({ allocateBytes: n => new Uint8Array(n) });
  const raw = heap.registerStaticStorage(new Uint8Array(16).fill(0xa5));
  const reference = createNativeHeapRecordViews(heap, raw).record(0, 16);
  assert.equal(constructNativeSpriteReference(reference), reference);
  assert.equal(reference.field0, NATIVE_SPRITE_REFERENCE_LINK_VTABLE);
  assert.equal(reference.field4, reference); assert.equal(reference.field8, reference);
  assert.equal(reference.fieldc, null); assert.equal(new DataView(raw.buffer).getUint32(12, true), 0);
});
