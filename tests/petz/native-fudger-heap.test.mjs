import test from 'node:test';
import assert from 'node:assert/strict';
import { createNativeRuntimeMemory } from '../../web/shared/native-runtime-memory.js';
import { prepareNativeBallzStorage } from '../../web/petz/native-ballz-storage.js';
import { createNativeActorStorage } from '../../web/petz/native-actor-storage.js';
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
