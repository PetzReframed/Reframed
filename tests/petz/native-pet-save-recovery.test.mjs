import assert from 'node:assert/strict';
import test from 'node:test';
import {createNativePetSaveFraming} from '../../web/petz/native-pet-save-framing.js';
import {authoredCurrentSave, setupAuthoredSave} from './native-authored-save-fixture.mjs';

test('a thumbnail allocation failure preserves the elapsed history adjustment', () => {
  const day = 86400;
  const timestamp = 1699999900;
  const history = [{tag: 0x504c4159, time: timestamp, value: 35}];
  const bytes = authoredCurrentSave(undefined, {history});
  const marker = Buffer.from('PFMAGICPETZIII\0');
  const thumbnail = Buffer.from(bytes).indexOf(marker);
  assert.ok(thumbnail > 0x330);
  const {heap, world, input, info, read, retire} = setupAuthoredSave(bytes);
  world.nextUnixTime = () => 1700000000 + 3 * day;
  const allocate = world.allocateNativePetConstruction;
  const failure = Object.assign(new Error('thumbnail allocation failed'), {nativeCode: 1});
  world.allocateNativePetConstruction = size => {
    if (size === 8 && input.position === thumbnail + marker.length) throw failure;
    return allocate(size);
  };
  assert.throws(() => read(false), error => error === failure);
  assert.equal(input.position, thumbnail + marker.length);
  assert.equal(heap.readPointer(info, 0x1404), null);
  const rows = heap.readPointer(info.field5bb78, 0);
  const row = heap.readPointer(rows, 0);
  const times = heap.bytes(heap.readPointer(row, 8), 0, 4);
  assert.equal(new DataView(times.buffer, times.byteOffset, 4).getInt32(0, true), timestamp + 2 * day);
  retire();
});

test('a failed save restores the thumbnail and can immediately be retried', () => {
  const {heap, world, header, info, read, retire} = setupAuthoredSave(authoredCurrentSave());
  assert.equal(read(false), true);
  const framing = createNativePetSaveFraming(world);
  const thumbnail = heap.readPointer(info, 0x1404);
  assert.ok(thumbnail);
  const before = heap.diagnostics();
  const write = world.writeNativePetSaveStream;
  const failure = {nativeCode: 7};
  world.writeNativePetSaveStream = () => {
    assert.equal(heap.readPointer(info, 0x1404), null);
    throw failure;
  };
  assert.throws(() => framing.frame(header, info), error => error === failure);
  assert.equal(heap.readPointer(info, 0x1404), thumbnail);
  assert.deepEqual(heap.diagnostics(), before);
  assert.equal(heap.stackDiagnostics().frames, 0);
  world.writeNativePetSaveStream = write;
  const retry = framing.frame(header, info);
  assert.equal(retry.success, true);
  const restored = setupAuthoredSave(retry.bytes);
  assert.equal(restored.read(false), true);
  assert.ok(restored.heap.readPointer(restored.info, 0x1404));
  restored.retire();
  retire();
});
