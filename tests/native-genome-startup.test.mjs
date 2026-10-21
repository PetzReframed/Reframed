import test from 'node:test';
import assert from 'node:assert/strict';
import { createNativeRuntimeMemory } from '../web/native-runtime-memory.js';
import { createNativeGenomeStartup, nativeGenomeValues } from '../web/native-genome-startup.js';

function fixture(samples = []) {
  const sizes = [], freed = [], heap = createNativeRuntimeMemory({ allocateBytes: size => {
    sizes.push(size); return new Uint8Array(size).fill(0xa5);
  } });
  let draws = 0;
  const actor = { execution: { field0: { address: 0x5b7e28 }, field3ac8: 0, field4b64: { field5bc84: null } } };
  const world = { ...heap.hostServices, nextRandom: () => samples[draws++] ?? 0,
    freeNativePetConstruction(raw) { freed.push(raw); heap.hostServices.freeNativePetConstruction(raw); } };
  const api = createNativeGenomeStartup(actor, world);
  return { heap, actor, world, api, sizes, freed, draws: () => draws };
}
test('Genome owns two real grown pointer vectors and six distinct correctly typed chromosomes', () => {
  const f = fixture(), raw = f.world.allocateNativePetConstruction(24), genome = f.api.construct(raw);
  assert.equal(genome, raw); assert.equal(f.draws(), 0);
  assert.deepEqual([genome.field4, genome.field8, genome.field10, genome.field14], [3, 4, 3, 4]);
  assert.deepEqual(f.sizes, [24, 0, 0, 16, 820, 4, 16, 820, 4, 16, 440, 8, 16, 440, 8, 16, 500, 16, 16, 500, 16]);
  for (const half of [genome.field0, genome.fieldc]) {
    const chromosomes = f.heap.pointerWords(half);
    assert.deepEqual([...half.subarray(12)], [0xa5, 0xa5, 0xa5, 0xa5]);
    for (const [index, count, table] of [[0, 41, 0x5b68b8], [1, 22, 0x5b6870], [2, 25, 0x5b6864]]) {
      const chromosome = chromosomes[index];
      assert.deepEqual([chromosome.field0, chromosome.field8, chromosome.fieldc], [table, count, count]);
      const entries = nativeGenomeValues(chromosome.field4);
      for (let i = 0; i < count; i++) {
        assert.deepEqual([entries[i].field4, entries[i].field8, entries[i].fieldc, entries[i].flag10], [-1, 0, 100, 1]);
        assert.equal(entries[i].flag12, Number(index === 0 && (i < 8 || [37, 38, 39].includes(i))));
      }
      assert.equal(chromosome.field4[19], 0); // native vector memset, not allocator clearing
    }
  }
  assert.notEqual(f.heap.pointerWords(genome.field0)[0], f.heap.pointerWords(genome.fieldc)[0]);
});
const allele = (base, variation = 0, bits = 0) => ({ field0: 0x5b6888, field4: base, field8: variation,
  fieldc: 100, flag10: 1, flag11: 0, flag12: bits });
test('Combine distinguishes bitfield/unset/locked/scalar branches and exact shared draw counts', () => {
  let f = fixture([0]), out = { field8: 0x12345678 };
  f.api.combine(allele(2, 7, 1), allele(8, 9, 1), out);
  assert.equal(out.field4, 10); assert.equal(out.field8, 0x12345678); assert.equal(f.draws(), 1);
  f = fixture([399]); out = f.api.combine(allele(-1), { ...allele(90, 5), flag10: 0 });
  assert.deepEqual([out.field4, out.field8, out.flag10, f.draws()], [90, 5, 0, 1]);
  f = fixture([200, 100, 0]); out = f.api.combine(allele(-10, -5), allele(3, 2));
  assert.deepEqual([out.field4, out.field8, f.draws()], [-3, -1, 3]); // truncation toward zero
  f = fixture([200, 0, 12, 0]); out = f.api.combine(allele(10), allele(20));
  assert.equal(out.field4, 13); assert.equal(f.draws(), 4);
  f = fixture([200, 0, 0]); out = f.api.combine(allele(10), allele(10));
  assert.equal(out.field4, 10); assert.equal(f.draws(), 3); // rand2 equal bounds does not draw
  f = fixture([0]); out = f.api.combine({ ...allele(70), flag11: 1 }, allele(90));
  assert.equal(out.field4, -1); assert.equal(f.draws(), 1);
});
test('CreateGenome populates actual scalar/bitfield records before attitude factories', () => {
  const f = fixture(), genome = f.api.construct(f.world.allocateNativePetConstruction(24));
  const old = f.world.allocateNativePetConstruction(8); f.actor.execution.field4b64.field5bc84 = old;
  f.api.create(genome);
  const sprite = nativeGenomeValues(f.heap.pointerWords(genome.field0)[0].field4);
  const behavior = nativeGenomeValues(f.heap.pointerWords(genome.field0)[1].field4);
  assert.deepEqual([sprite[8].field4, sprite[8].fieldc, sprite[15].field4, sprite[24].field4], [50, 0, 0, 80]);
  assert.deepEqual([sprite[6].field4, sprite[7].field4, sprite[37].field4, sprite[38].field4, sprite[39].field4], [16, 2, 2, 2, 1]);
  assert.deepEqual([behavior[0].field4, behavior[0].flag10, behavior[17].field4, behavior[21].field4], [50, 0, 1, 50]);
  assert.equal(f.actor.execution.field4b64.field5bc84, null); assert.ok(f.freed.includes(old));
  const a = f.api.createSpriteAttitudes(genome), b = f.api.createBehaviorAttitudes(genome);
  assert.equal(a.field0, 0x5bf474); assert.equal(b.field0, 0x5bf44c);
  assert.equal(nativeGenomeValues(a.field4, 32)[6].field4, 16);
  assert.equal(nativeGenomeValues(b.field4, 32)[17].field4, 1);
  assert.equal(nativeGenomeValues(b.field4, 32)[17].field1c, 0);
});
test('native constructor allocation failure unwinds vector owners; host errors retain prefixes', () => {
  for (const native of [false, true]) {
    const f = fixture(), raw = f.world.allocateNativePetConstruction(24), allocate = f.world.allocateNativePetConstruction;
    let calls = 0;
    f.world.allocateNativePetConstruction = size => { if (++calls === 4) throw Object.assign(new Error('allocator'), native ? { nativeCode: 1 } : {}); return allocate(size); };
    assert.throws(() => f.api.construct(raw), /allocator/);
    assert.equal(raw.field4, 0); assert.equal(raw.field10, 0);
    assert.equal(f.freed.length, native ? 3 : 0);
    if (native) { assert.equal(raw.field0, null); assert.equal(raw.fieldc, null); }
  }
});
test('descriptor native failures free its owned vector and receiver; ordinary errors do not', () => {
  for (const native of [false, true]) {
    const f = fixture(), genome = f.api.construct(f.world.allocateNativePetConstruction(24));
    f.world.nextRandom = () => { throw Object.assign(new Error('random'), native ? { nativeCode: 7 } : {}); };
    const before = f.heap.diagnostics().allocatedBytes;
    assert.throws(() => f.api.createBehaviorAttitudes(genome), /random/);
    assert.equal(f.heap.diagnostics().allocatedBytes - before, native ? 0 : 720);
  }
});
