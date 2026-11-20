import test from 'node:test';
import assert from 'node:assert/strict';
import { createNativeRuntimeMemory } from '../../web/shared/native-runtime-memory.js';
import { createNativeSpriteLoading } from '../../web/petz/native-sprite-loading.js';

function fixture() {
  const sizes = [], memory = createNativeRuntimeMemory({ allocateBytes: size => {
    sizes.push(size); return new Uint8Array(size).fill(0xa5);
  } });
  const world = { ...memory.hostServices }, loader = createNativeSpriteLoading(world);
  const raw = world.allocateNativePetConstruction(0x28), sprite = loader.construct(raw);
  return { memory, world, loader, raw, sprite, sizes };
}
function packet(count, name = 'Icon', payload = new Uint8Array([8, 9, 10, 11, 12])) {
  const text = name ? new TextEncoder().encode(name + '\0') : new Uint8Array();
  const bytes = new Uint8Array(1 + text.length + 8 + count * 24 + 4 + payload.length);
  const view = new DataView(bytes.buffer); bytes[0] = name.length; bytes.set(text, 1);
  let at = 1 + text.length; view.setInt32(at, 32, true); view.setUint32(at + 4, count, true); at += 8;
  for (let frame = 0; frame < count; frame++) for (let word = 0; word < 6; word++) {
    view.setInt32(at, frame * 100 + word, true); at += 4;
  }
  view.setUint32(at, payload.length, true); bytes.set(payload, at + 4); return bytes;
}
test('constructor retains unwritten scalar bytes and owns the native zero-capacity allocation', () => {
  const f = fixture();
  assert.deepEqual(f.sizes, [0x28, 1]);
  assert.equal(f.sprite.field0, -1515870811); assert.equal(f.sprite.field14, -1515870811);
  assert.equal(f.sprite.fieldc, 0); assert.equal(f.raw[0xd], 0xa5);
  assert.deepEqual(f.memory.bytes(f.sprite.field18), new Uint8Array(1));
  assert.equal(f.sprite.field20, 0); assert.equal(f.sprite.field1c, 0);
});
test('original vector doubling copies six DWORD frames, owns payload/name and reuses capacity on reload', () => {
  const f = fixture(), input = packet(3);
  assert.equal(f.loader.load(f.sprite, input), true);
  assert.deepEqual(f.sizes, [0x28, 1, 5, 24, 48, 96, 5]);
  assert.equal(f.sprite.field0, 32); assert.equal(f.sprite.field1c, 3); assert.equal(f.sprite.field20, 4);
  assert.equal(new TextDecoder().decode(f.memory.bytes(f.sprite.field10)), 'Icon\0');
  const frames = new DataView(f.memory.bytes(f.sprite.field18).buffer);
  assert.equal(frames.getInt32(48 + 20, true), 205);
  assert.deepEqual(f.memory.bytes(f.sprite.field18).subarray(72), new Uint8Array(24));
  input.fill(0); assert.deepEqual(f.memory.bytes(f.sprite.field8), new Uint8Array([8, 9, 10, 11, 12]));
  const retained = f.sprite.field18, oldName = f.sprite.field10, oldData = f.sprite.field8;
  f.loader.load(f.sprite, packet(1, '', new Uint8Array()));
  assert.equal(f.sprite.field18, retained); assert.equal(f.sprite.field1c, 1); assert.equal(f.sprite.field20, 4);
  assert.equal(f.sprite.field10, null); assert.equal(f.sprite.field8, null);
  assert.throws(() => f.memory.bytes(oldName), /freed/); assert.throws(() => f.memory.bytes(oldData), /freed/);
  f.loader.destroy(f.sprite);
  assert.equal(f.memory.diagnostics().heapAllocations, 1); // non-deleting destructor
  f.world.freeNativePetConstruction(f.sprite); assert.equal(f.memory.diagnostics().heapAllocations, 0);
});
test('truncated reached frame preserves incremented count and earlier copied DWORDs', () => {
  const f = fixture(), input = packet(1, '').subarray(0, 9 + 8);
  assert.throws(() => f.loader.load(f.sprite, input), RangeError);
  assert.equal(f.sprite.field1c, 1); assert.equal(f.sprite.field20, 1);
  const frame = new DataView(f.memory.bytes(f.sprite.field18).buffer);
  assert.equal(frame.getInt32(4, true), 1); assert.equal(frame.getInt32(8, true), 0);
});
test('allocation exception leaves published capacity and old vector intact', () => {
  const f = fixture(), old = f.sprite.field18, error = Object.assign(new Error('native allocation'), { nativeCode: 1 });
  f.world.allocateNativePetConstruction = () => { throw error; };
  assert.throws(() => f.loader.load(f.sprite, packet(1, '')), value => value === error);
  assert.equal(f.sprite.field20, 1); assert.equal(f.sprite.field1c, 0); assert.equal(f.sprite.field18, old);
});
test('native destructor unwind releases frame vector while retaining the failed member prefix', () => {
  const f = fixture(); f.loader.load(f.sprite, packet(1));
  const name = f.sprite.field10, free = f.world.freeNativePetConstruction;
  const error = Object.assign(new Error('native free failure'), { nativeCode: 2 });
  f.world.freeNativePetConstruction = value => { if (value === name) throw error; free(value); };
  assert.throws(() => f.loader.destroy(f.sprite), value => value === error);
  assert.equal(f.sprite.field10, name); assert.equal(f.sprite.field18, null);
});
