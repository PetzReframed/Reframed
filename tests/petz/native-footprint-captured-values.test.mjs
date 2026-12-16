import assert from 'node:assert/strict';
import test from 'node:test';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeActorStorage} from '../../web/petz/native-actor-storage.js';
import {createNativeFootprint} from '../../web/petz/native-footprint.js';

function fixture(overrides) {
  const heap = createNativeRuntimeMemory({allocateBytes: size => new Uint8Array(size).fill(0xa5)});
  const world = {...heap.hostServices, ...overrides};
  const raw = world.allocateNativePetConstruction(0x3c6c);
  const actor = createNativeFootprint(world).construct(raw, 1);
  return {heap, raw, actor, reset: actor.stackReset};
}
const descriptor = reset => Object.getOwnPropertyDescriptor(reset, 'capturedValues');

test('a footprint projects all 100 signed blend fields on first use', () => {
  const {heap, raw, actor, reset} = fixture();
  assert.equal(typeof descriptor(reset).get, 'function');
  assert.equal(reset.requestedFudgers, heap.pointerWords(raw, 0x2c48, 59));
  assert.equal(createNativeActorStorage(heap, raw), actor);
  const bytes = new DataView(raw.buffer, raw.byteOffset, raw.byteLength);
  bytes.setInt32(0x2df8, -23, true);
  const before = raw.slice(), values = reset.capturedValues;
  assert.deepEqual(raw, before);
  assert.equal(values[0], -23);
  assert.equal(reset.capturedValues, values);
  assert.ok(Array.isArray(values));
  assert.equal(values.length, 100);
  for (let i = 0; i < 100; i++) {
    values[i] = -100 - i;
    assert.equal(bytes.getInt32(0x2df8 + 4 * i, true), -100 - i);
    bytes.setInt32(0x2df8 + 4 * i, i + 7, true);
    assert.equal(values[i], i + 7);
  }
  assert.equal(raw[0x2df8 + 400], before[0x2df8 + 400]);
});

test('assigning captured values before first use replaces the property without touching the actor', () => {
  for (const value of [undefined, null, [1, 2]]) {
    const {raw, reset} = fixture(), before = raw.slice();
    reset.capturedValues = value;
    assert.equal(reset.capturedValues, value);
    assert.deepEqual(descriptor(reset), {value, writable: true, enumerable: true, configurable: true});
    assert.deepEqual(raw, before);
  }
});

test('a footprint can expose its blend array after release but cannot access its cells', () => {
  for (const early of [true, false]) {
    const {heap, raw, reset} = fixture();
    const prior = early && reset.capturedValues;
    heap.hostServices.freeNativePetConstruction(raw);
    const values = reset.capturedValues;
    if (early) assert.equal(values, prior);
    assert.equal(values.length, 100);
    assert.throws(() => values[0], /freed/);
    assert.throws(() => { values[99] = 3; }, /freed/);
  }
});

test('custom footprint constructors receive the existing blend array', () => {
  for (const name of ['constructNativeFootprintAlpo', 'constructNativeScriptSprite', 'constructNativeSprite']) {
    const stop = new Error('constructor reached');
    const overrides = {[name](actor) {
      const property = descriptor(actor.stackReset);
      assert.ok(Array.isArray(property.value));
      assert.equal(property.value.length, 100);
      throw stop;
    }};
    assert.throws(() => fixture(overrides), error => error === stop);
  }
});
