import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createNativeBreedStartupValues, NATIVE_BREED_STARTUP_EVIDENCE } from '../../web/petz/native-breed-startup-values.js';
import { createNativeRuntimeMemory } from '../../web/shared/native-runtime-memory.js';
const original = { skip: !process.env.PETZ_GAME_DIR };
const bytes = name => readFileSync(join(process.env.PETZ_GAME_DIR, 'Resource', name.endsWith('.cat') ? 'Catz' : 'Dogz', name));
async function binding(name, samples) {
  let draws = 0;
  const provider = await createNativeBreedStartupValues({}, bytes(name), { nextRandom: () => {
    assert.ok(draws < samples.length); return samples[draws++];
  } });
  const info = { field1c: -5, field28: -6, flag5bbb1: 0 };
  const actor = { execution: { field0: provider.vtable, field4b64: info } };
  return { provider, info, actor, draws: () => draws };
}
test('unknown bytes never authorize a concrete breed virtual', async () => {
  await assert.rejects(createNativeBreedStartupValues({}, new Uint8Array(64), {}), /verified shipped/);
});
test('all shipped concrete modules execute their verified guarded or RET branches', original, async () => {
  assert.equal(NATIVE_BREED_STARTUP_EVIDENCE.length, 32);
  for (const row of NATIVE_BREED_STARTUP_EVIDENCE) {
    //90% false; Alley has no chance branch, Bunny only writes the special byte.
    const f = await binding(row.name, [360]); f.provider.initializePetStartupBreedValues(f.actor);
    const special = ['Bunny.cat','Pig.dog'].includes(row.name);
    const alley = row.name === 'Alley Cat.cat';
    assert.deepEqual(f.info, { field1c: alley ? 62 : -5, field28: alley ? 101 : -6, flag5bbb1: special ? 1 : 0 }, row.name);
    assert.equal(f.draws(), ['noop','bunny'].includes(row.kind) ? 0 : 1, row.name);
  }
});
test('concrete RNG ranges and ordering preserve each breed variation', original, async () => {
  for (const [name, expected, draws] of [
    ['B+W Shorthair.cat', [53,100,0], 2], ['Persian.cat', [13,100,0], 2],
    ['Orange Shorthair.cat', [33,77,0], 3], ['Siamese.cat', [53,87,0], 3],
    ['Poodle.dog', [53,87,0], 3], ['Chihuahua.dog', [33,-6,0], 2],
    ['Pig.dog', [53,100,1], 2], ['Bulldog.dog', [53,100,0], 2],
  ]) {
    const f = await binding(name, [0,12,28]); f.provider.initializePetStartupBreedValues(f.actor);
    assert.deepEqual([f.info.field1c,f.info.field28,f.info.flag5bbb1], expected, name);
    assert.equal(f.draws(), draws);
  }
});
test('shared preferred vtable addresses remain distinct module identities in heap tokens', original, async () => {
  const aOwner = {}, bOwner = {};
  const a = await createNativeBreedStartupValues(aOwner, bytes('Alley Cat.cat'), { nextRandom: () => 0 });
  const b = await createNativeBreedStartupValues(bOwner, bytes('Chinchilla Persian.cat'), {});
  assert.equal(a.vtable.rva, b.vtable.rva);
  const heap = createNativeRuntimeMemory({ allocateBytes: n => new Uint8Array(n) });
  const left = heap.token(a.vtable), right = heap.token(b.vtable);
  assert.notEqual(left, right); assert.equal(heap.resolvePointer(left), a.vtable); assert.equal(heap.resolvePointer(right), b.vtable);
  assert.equal((await createNativeBreedStartupValues(aOwner, bytes('Alley Cat.cat'), {})).vtable, a.vtable);
  await assert.rejects(createNativeBreedStartupValues(aOwner, bytes('Chinchilla Persian.cat'), {}), /unchanging module owner/);
  assert.throws(() => a.initializePetStartupBreedValues({ execution: { field0: b.vtable } }), /module-owned/);
  assert.throws(() => a.initializePetStartupBreedValues({ execution: { field0: { address: 0x10003d20 } } }), /module-owned/);
});
test('breed RNG captures receiver before draw then reloads PetzInfo for next store', original, async () => {
  const first = {}, second = {}, third = {}; let draws = 0, actor;
  const provider = await createNativeBreedStartupValues({}, bytes('Orange Shorthair.cat'), {
    nextRandom() {
      draws++;
      if (draws === 2) actor.execution.field4b64 = second;
      if (draws === 3) actor.execution.field4b64 = third;
      return 0;
    },
  });
  actor = { execution: { field0: provider.vtable, field4b64: first } };
  provider.initializePetStartupBreedValues(actor);
  assert.deepEqual(first, { field1c: 30 }); assert.deepEqual(second, { field28: 70 }); assert.deepEqual(third, {});
});
test('module-verified inherited personality getter stays live and rejects foreign actors', original, async () => {
  const f = await binding('Alley Cat.cat', []), first = {}, next = {};
  f.actor.execution.field3d44 = first;
  assert.equal(f.provider.getPetStartupPersonality(f.actor), first);
  f.actor.execution.field3d44 = next;
  assert.equal(f.provider.getPetStartupPersonality(f.actor), next);
  assert.throws(() => f.provider.getPetStartupPersonality({ execution: { field0: { address: 0x5b7e28 }, field3d44: first } }), /module-owned/);
});
