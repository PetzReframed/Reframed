import test from 'node:test';
import assert from 'node:assert/strict';
import { createNativeRuntimeMemory } from '../../web/shared/native-runtime-memory.js';
import { prepareNativeBallzStorage } from '../../web/petz/native-ballz-storage.js';
import { createNativeFudgerStep } from '../../web/petz/native-fudger-step.js';
import { createNativeActorStorage, nativeFudgerAtTarget } from '../../web/petz/native-actor-storage.js';
import { createNativeFudgerPass } from '../../web/petz/native-fudger-pass.js';

test('Fudger pass reads the same actual Ballz activity cells that morphology writes', () => {
  const memory = createNativeRuntimeMemory({ allocateBytes: size => new Uint8Array(size) });
  const allocate = memory.hostServices.allocateNativePetConstruction;
  const actor = createNativeActorStorage(memory, allocate(0x4be4), 'pet');
  const ballz = prepareNativeBallzStorage(memory, allocate(0xb220));
  actor.execution.field3080 = ballz;
  ballz.fieldc = ballz;
  ballz.field184 = { field11900: 0, field118fc: 0 };
  ballz.field988.fill(-1);
  ballz.field988[3] = 45;
  ballz.field988[15] = 80;
  const changed = [];
  const world = { morphAddedBallz(owner, current, group, value, flag) {
    assert.equal(owner, actor); assert.equal(current, ballz); assert.equal(flag, false);
    changed.push([group, value]);
    current[`field${(0x988 + group * 4).toString(16)}`] = value + 1;
  } };
  createNativeFudgerPass(actor, world).updateFudgers();
  assert.deepEqual(changed, [[3, 45], [15, 80]]);
  assert.equal(ballz.field988[3], 46); assert.equal(ballz.field988[15], 81);
  assert.equal(actor.fudgers['0x2238'].field20, 45);
  assert.equal(actor.fudgers['0x2ad8'].field20, 80);
});

test('Aim at rest matches the full update including its velocity words, old output and angular clamps', () => {
  const memory = createNativeRuntimeMemory({ allocateBytes: size => new Uint8Array(size) });
  const actor = createNativeActorStorage(memory, memory.hostServices.allocateNativePetConstruction(0x4be4), 'pet');
  const f = actor.fudgers['0x1e0'], step = createNativeFudgerStep(actor, {});
  const raw = new DataView(f.backing.buffer, f.backing.byteOffset, f.backing.byteLength);
  // A forwarding receiver keeps every native field live and forces the full path.
  const full = createNativeFudgerStep({ fudgers: { '0x1e0': Object.create(f) } }, {});
  for (const kind of [0, 1, 2]) for (const target of [-257, -128, 0, 128, 255]) {
    for (const [velocity, acceleration, damping, eligible] of [
      [0, 0, 0, true], [0, 1.5, 0.85, true], [-0, 1, 1, false], [1, 1, 1, false],
      [0, -1, 1, false], [0, NaN, 1, false], [0, 1, -0, false], [0, 1, Infinity, false],
    ]) {
      f.field0 = kind; f.field8 = 2; f.field10 = target; f.field20 = 17; f.field14 = -50; f.field18 = 75;
      raw.setFloat64(0x28, velocity, true); raw.setFloat64(0x38, acceleration, true); raw.setFloat64(0x58, damping, true);
      const before = f.backing.slice(), expected = full.internalUpdate(0x1e0, target), after = f.backing.slice();
      f.backing.set(before);
      assert.equal(nativeFudgerAtTarget(f, target), eligible);
      assert.equal(step.internalUpdate(0x1e0, target), expected);
      assert.deepEqual(f.backing, after);
    }
  }
  f.field10 = 0; raw.setFloat64(0x58, 1, true);
  assert.equal(nativeFudgerAtTarget(f, 1), false);
  Object.defineProperty(f, 'field6c', { get() { throw Error('observed divisor'); } });
  assert.equal(nativeFudgerAtTarget(f, 0), false);
  assert.throws(() => step.internalUpdate(0x1e0, 0), /observed divisor/);
});

test('settled Aim rechecks changed bounds and promoted output slots after warmup', () => {
  const memory = createNativeRuntimeMemory({ allocateBytes: size => new Uint8Array(size) });
  const actor = createNativeActorStorage(memory, memory.hostServices.allocateNativePetConstruction(0x4be4), 'pet');
  const f = actor.fudgers['0x1e0'], step = createNativeFudgerStep(actor, {});
  Object.assign(f, { field0: 1, field8: 2, field10: 0, field14: -128, field18: 128, field20: 17,
    field28: 0, field2c: 0, field38: 0, field3c: 0, field58: 0, field5c: 0, field6c: 0 });
  assert.equal(step.internalUpdate(0x1e0, -0), 0);
  assert.equal(f.field1c, 17);
  f.field10 = 257;
  assert.equal(step.internalUpdate(0x1e0, 257), 1);
  f.field14 = 12;
  f.field18 = -11;
  assert.equal(nativeFudgerAtTarget(f, 257), true);
  assert.equal(step.internalUpdate(0x1e0, 257), -11);
  assert.equal(f.field1c, 1);

  const seen = [];
  Object.defineProperty(f, 'field18', { configurable: true, get() { seen.push(f.field20); return -11; } });
  assert.equal(nativeFudgerAtTarget(f, 257), false);
  assert.equal(step.internalUpdate(0x1e0, 257), -11);
  assert.deepEqual(seen, [12, 12]);
  delete f.field18;
  assert.equal(nativeFudgerAtTarget(f, 257), true);
  f.field20 = {};
  assert.equal(nativeFudgerAtTarget(f, 257), false);
  assert.throws(() => step.internalUpdate(0x1e0, 257), /field20/);
});
