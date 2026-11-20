import test from 'node:test';
import assert from 'node:assert/strict';
import { createNativeTraitMapping } from '../../web/petz/native-trait-mapping.js';
import { createNativeRuntimeMemory } from '../../web/shared/native-runtime-memory.js';
import { createNativePetTrickSelection } from '../../web/petz/native-pet-trick-selection.js';

const value = (extra = {}) => ({ field4: 40, field8: 7, fieldc: 100, flag10: 1,
  flag11: 0, flag12: 0, field14: 20, field18: 1, field1c: 100, ...extra });
function fixture(source = value()) {
  const info = { field5bb84: source === null ? null : { field4: [source] } };
  const actor = { execution: { field0: { address: 0x5b7e28 }, field4b64: info } };
  actor.execution.field3d44 = { field14: actor };
  let clocks = 0;
  const world = { nextMilliseconds: () => { clocks++; return 6120; } };
  return { actor, info, world, source, clocks: () => clocks, api: createNativeTraitMapping(actor, world) };
}

test('mapping decays source and local independently while retaining the local zero timestamp', () => {
  const f = fixture();
  assert.equal(f.api.map(0, 0, 100), 50); // source20->16, local16->10
  assert.equal(f.source.field14, 16); assert.equal(f.source.field1c, 420); assert.equal(f.clocks(), 2);
  assert.equal(f.api.map(0, 100, 0), 50);
  assert.equal(f.source.field14, 16); assert.equal(f.clocks(), 4);
});

test('only a null attitudes pointer produces native50; absent personality stays a boundary', () => {
  const f = fixture(null); delete f.world.nextMilliseconds;
  assert.equal(f.api.map(0, 25, 75), 50); assert.equal(f.api.map(0, 7, 7), 7);
  f.actor.execution.field3d44 = null;
  assert.throws(() => f.api.map(0, 25, 75), /live Personality owner/);
});

test('same endpoints still decay source, and INT_MIN modifier retains native NEG behavior', () => {
  const f = fixture(value({ field14: -2147483648 }));
  assert.equal(f.api.map(0, 8, 8), 8); assert.equal(f.source.field14, 0); assert.equal(f.clocks(), 1);
});

test('decay reads live modifier/period/stamp after clock and preserves assignment omissions', () => {
  const f = fixture();
  f.world.nextMilliseconds = () => { f.source.field14 = -3; f.source.field18 = 2; return 6120; };
  f.api.decay(f.source); assert.equal(f.source.field14, -1); assert.equal(f.source.field1c, 480);
  const target = value({ field8: 99, field1c: 1234 }), source = value({ flag12: 1, field4: 64, field14: 5 });
  f.api.assign(target, source); assert.equal(target.field8, 99); assert.equal(target.field1c, 1234);
  assert.equal(target.field4, 64); assert.equal(target.field14, 5);
});

test('raw personality and attitudes owners alias real source mutations without writing padding', () => {
  const f = fixture(), heap = createNativeRuntimeMemory({ allocateBytes: n => new Uint8Array(n).fill(0xa5) });
  const alloc = heap.hostServices.allocateNativePetConstruction;
  const personality = alloc(24), attitudes = alloc(12), traits = alloc(32);
  heap.writePointer(personality, 0x14, f.actor); heap.writePointer(attitudes, 4, traits);
  f.actor.execution.field3d44 = personality; f.info.field5bb84 = attitudes;
  const d = new DataView(traits.buffer);
  for (const [offset, number] of [[4,40],[8,7],[12,100],[20,20],[24,1],[28,100]]) d.setInt32(offset, number, true);
  traits[16] = 1; traits[17] = 0; traits[18] = 0;
  assert.equal(f.api.map(0, 0, 100), 50); assert.equal(d.getInt32(20,true), 16);
  assert.equal(d.getUint32(28,true), 420); assert.equal(traits[19], 0xa5);
  heap.hostServices.freeNativePetConstruction(traits);
  assert.throws(() => f.api.map(0, 0, 100), /freed|released/);
});

test('unknown virtual2ec requires explicit getter and follows the returned personality owner', () => {
  const f = fixture(null), other = fixture(value({ field14: 0, field4: 80 }));
  f.actor.execution.field0 = { module: {}, rva: 32 };
  assert.throws(() => f.api.map(0, 0, 100), /getPetStartupPersonality/);
  f.world.getPetStartupPersonality = actor => { assert.equal(actor, f.actor); return other.actor.execution.field3d44; };
  assert.equal(f.api.map(0, 0, 100), 80);
});

test('native zero DIV fails after reached clock without inventing modifier cleanup', () => {
  const f = fixture(value({ field18: 0 }));
  assert.throws(() => f.api.map(0, 0, 100), /DIV/); assert.equal(f.clocks(), 1);
  assert.equal(f.source.field14, 20); assert.equal(f.source.field1c, 100);
});

test('advanced trick selection uses native mapping with owned Personality instead of a mapping callback', () => {
  const f = fixture(null);
  Object.assign(f.actor.execution, { flag3e14: 0, field3ac8: 1 });
  Object.assign(f.world, { getScriptCallbackGlobals: () => ({ field274: 1 }),
    getPetStartupYoungAge: () => 1, nextRandom: () => 0 });
  assert.equal(createNativePetTrickSelection(f.actor, f.world).select(0).address, 0x652028);
});
