import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createNativeRuntimeMemory } from '../../web/shared/native-runtime-memory.js';
import { createNativeBreedInitialization } from '../../web/petz/native-breed-initialization.js';
import { NATIVE_BREED_INITIALIZATION_EVIDENCE } from '../../web/petz/native-breed-initialization-evidence.js';
const original = { skip: !process.env.PETZ_GAME_DIR };
const bytes = name => new Uint8Array(readFileSync(join(process.env.PETZ_GAME_DIR, 'Resource', name.endsWith('.cat') ? 'Catz' : 'Dogz', name)));

test('all32 native wrapper arguments retain explicit paths and consume no random values', original, async () => {
  assert.equal(NATIVE_BREED_INITIALIZATION_EVIDENCE.length, 32);
  let noops = 0;
  for (const expected of NATIVE_BREED_INITIALIZATION_EVIDENCE) {
    const api = await createNativeBreedInitialization({}, bytes(expected.name), { nextRandom() { throw new Error('unexpected RNG'); } });
    const info = {}, args = api.normalArguments(info, 0x101);
    assert.equal(args[0], info); assert.equal(args[1], expected.name.endsWith('.cat') ? 0 : 1);
    assert.equal(args[2], expected.lnz); assert.equal(args[3], expected.primaryScript); assert.equal(args[4], expected.breedScript);
    assert.deepEqual(args.slice(5), [1, expected.name === 'Calico.cat' ? 75 : 50]);
    const alternate = api.breedArguments(info, 'explicit.lnz', true, 0x100);
    if (expected.alternateKind === 'noop') { assert.equal(alternate, null); noops++; }
    else if (expected.alternateKind === 'fixed') assert.deepEqual(alternate, api.normalArguments(info, true));
    else { assert.equal(alternate[2], 'explicit.lnz'); assert.equal(alternate[6], 0); assert.equal(api.breedArguments(info, 'explicit.lnz', true, 0x101)[6], 100); }
  }
  assert.equal(noops, 13);
});

test('Poodle selects PD.LNZ exactly and inherited alternate464 is a genuine no-op', original, async () => {
  const api = await createNativeBreedInitialization({}, bytes('Poodle.dog'), { initializeNativePetSprite() { throw new Error('must not initialize'); } });
  assert.equal(api.normalArguments({}, 0)[2], '\\PtzFiles\\dog\\pd\\pd.lnz');
  api.initBreed({ execution: { field0: api.vtable } }, {}, 'RAW_PD', true, true);
});

async function fixture(name) {
  const memory = createNativeRuntimeMemory({ allocateBytes: n => new Uint8Array(n).fill(0xa5) });
  const actor = memory.hostServices.allocateNativePetConstruction(0x4c10), genome = memory.hostServices.allocateNativePetConstruction(0x34);
  const calls = [], world = { initializeNativePetSprite(owner, ...args) { assert.equal(owner, actor); calls.push(['init', args]); } };
  const api = await createNativeBreedInitialization({}, bytes(name), world);
  actor.execution = { field0: api.vtable, field4b64: { field5bbb4: genome }, field364c: { field0: {} } };
  world.loadNativeBreedBanner = (owner, receiver, table, path, output) => {
    assert.equal(owner, actor); assert.equal(receiver, actor.execution.field364c); assert.equal(table, receiver.field0);
    assert.equal(output.byteOffset, memory.bytes(actor).byteOffset + 0x3650);
    assert.equal(output.length, 12);
    calls.push(['events', path]);
  };
  return { api, actor, memory, genome, world, calls };
}

test('normal wrapper observes live genome after bootstrap and retains source module after root changes', original, async () => {
  const f = await fixture('Alley Cat.cat');
  f.world.initializeNativePetSprite = () => { f.genome[0x30] = 0; f.actor.execution.field0 = {}; };
  f.api.initNormal(f.actor, {}, true);
  assert.deepEqual(f.calls, [['events', '\\PtzFiles\\cat\\BEvent_cat_Mixed.txt']]);
  assert.throws(() => f.api.initNormal(f.actor, {}, true), /canonical module/);
});

test('Sheepdog clears only its byte before behavior load; alternate has no behavior load', original, async () => {
  const f = await fixture('Sheepdog.dog'); f.genome[0x30] = 1;
  f.api.initNormal(f.actor, {}, false);
  assert.equal(f.actor[0x4bd8], 0); assert.equal(f.actor[0x4bd9], 0xa5);
  assert.equal(f.calls[1][0], 'events'); f.calls.length = 0;
  f.actor[0x4bd8] = 9; f.api.initBreed(f.actor, {}, 'caller.lnz', false, true);
  assert.equal(f.calls.length, 1); assert.equal(f.actor[0x4bd8], 0);
});

test('unknown behavior and special tails remain explicit after completed bootstrap', original, async () => {
  const f = await fixture('Bunny.cat');
  assert.throws(() => f.api.initNormal(f.actor, {}, false), /getNativeBreedInitializationStackBytes/);
  assert.deepEqual(f.calls.map(c => c[0]), ['init', 'events']);
  const g = await fixture('Alley Cat.cat'); delete g.world.loadNativeBreedBanner;
  assert.throws(() => g.api.initNormal(g.actor, {}, false), /loadNativeBreedBanner/);
  assert.equal(g.calls.length, 1);
});
