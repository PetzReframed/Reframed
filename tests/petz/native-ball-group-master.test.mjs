import test from 'node:test';
import assert from 'node:assert/strict';
import { createNativeRuntimeMemory } from '../../web/shared/native-runtime-memory.js';
import { createNativeBallGroupMaster } from '../../web/petz/native-ball-group-master.js';
import { createNativeRawFrameGroups } from '../../web/petz/native-raw-frame-groups.js';

function fixture() {
  const heap = createNativeRuntimeMemory({ allocateBytes: size => new Uint8Array(size).fill(0xa5) });
  const world = { ...heap.hostServices, getShlGlobals: () => null };
  const storage = heap.registerStaticStorage(new Uint8Array(0x3c).fill(0xa5));
  return { heap, world, storage, api: createNativeBallGroupMaster(world) };
}

test('global cache master retains static identity, self-linked heap ring, padding and original 2 MiB budget', () => {
  const f = fixture(), master = f.api.construct(f.storage), groups = createNativeRawFrameGroups(f.world);
  const head = groups.link(master);
  assert.equal(master, f.storage);
  assert.equal(master.field0, 0x5a94b4);
  assert.equal(head.field0, 0x5a94c4);
  assert.equal(head.field4, head); assert.equal(head.field8, head); assert.equal(head.fieldc, master);
  assert.equal(f.heap.readPointer(master, 0x24), head); assert.equal(f.heap.readPointer(master, 0x2c), master);
  assert.equal(master.field38, 0x200000); assert.equal(master.field30, 0); assert.equal(master.field34, 0);
  assert.deepEqual([...master.subarray(0x11, 0x14)], [0xa5, 0xa5, 0xa5]);
  new DataView(master.buffer, master.byteOffset).setInt32(0x38, 17, true);
  assert.equal(master.field38, 17);
  assert.equal(f.heap.diagnostics().allocatedBytes, 0);
});

test('constructed master owns actual groups and evicts older unlocked memory against its live budget', () => {
  const f = fixture(), master = f.api.construct(f.storage, 30), groups = createNativeRawFrameGroups(f.world);
  const node = { fieldc: { field180: master }, field10: null };
  const first = groups.allocate(node), second = groups.allocate(node);
  groups.allocateMemory(first, 25, 2); groups.allocateMemory(second, 20, 2);
  groups.touch(first); assert.equal(master.field34, 25);
  groups.touch(second); assert.equal(master.field34, 20);
  assert.equal(first.field18, null); assert.notEqual(second.field18, null);
  const head = groups.link(master);
  assert.equal(head.field4, groups.link(second)); assert.equal(head.field8, groups.link(first));
  groups.destroy(first); groups.destroy(second);
  assert.equal(master.field34, 0); assert.equal(head.field4, head); assert.equal(head.field8, head);
  assert.equal(f.heap.diagnostics().allocatedBytes, 0);
});

test('constructor preserves native prefix when the progress callback throws', () => {
  const f = fixture(), marker = new Error('platform callback');
  f.world.getShlGlobals = () => ({});
  f.world.updateInitGasGuage = () => { throw marker; };
  assert.throws(() => f.api.construct(f.storage), error => error === marker);
  assert.equal(f.storage.field0, 0x5a8bac);
  assert.equal(f.storage.field34, 0xa5a5a5a5 | 0);
  assert.deepEqual([...f.storage.subarray(0x20)], new Array(0x1c).fill(0xa5));
});
