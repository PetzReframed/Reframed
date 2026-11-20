import { nativeRuntimeMemoryFor } from '../shared/native-runtime-memory.js';
import { createNativeHeapRecordViews } from './native-actor-storage.js';
import { createNativeTraitMapping } from './native-trait-mapping.js';
import { randomSample } from './goal-selection.js';
import { createNativeGenomeLnz } from './native-genome-lnz.js';
import { nativePigBunnyBreed } from './native-pigs-bunnies.js';
import { createNativeGenomePhenotypes } from './native-genome-phenotypes.js';

// Genome4bc580, chromosome4bd6d0/4be4f0, Allele4bdb10/4bdcb0,
// Combine4bdd60, factories4bce90/4bcf30, descriptors532640/532bc0,
// CreateGenome4becc0/4bed10 and gene setters5813e0/581510.
// These are projections of real shared heap bytes, including untouched padding.
// Cat/Dog body-gene creation uses the actual temporary LnZ and phenotype
// lookup. Base PetSprite's false virtual18/14 skips that branch.
// Shared services: allocate/freeNativePetConstruction, nextRandom; concrete
// virtual overrides are actor-first and checked only when reached. The LnZ
// branch additionally needs actual stack bytes and the XExists platform ABI.
const fail = detail => { throw new Error(`Native genome startup requires ${detail}.`); };
const nil = value => value === null || value === 0;
const truth = value => typeof value === 'boolean' ? value : (value & 255) !== 0;
const known = actor => [0x5b7e28, 0x5b88c0, 0x5b92d8].includes(actor?.execution?.field0?.address);
const views = new WeakMap();
function projection(raw, size) {
  const heap = nativeRuntimeMemoryFor(raw);
  if (!heap) {
    if (!raw || typeof raw !== 'object') fail('live allocated receiver');
    return raw;
  }
  let context = views.get(raw);
  if (!context) { context = createNativeHeapRecordViews(heap, raw); views.set(raw, context); }
  for (const offset of size === 16 ? [4] : size === 24 ? [0, 12] : []) context.pointers.add(offset);
  const view = context.record(0, size);
  if (raw instanceof Uint8Array && !Object.hasOwn(raw, 'field0')) {
    for (let offset = 0; offset + 4 <= size; offset += 4) {
      const name = `field${offset.toString(16)}`;
      Object.defineProperty(raw, name, { get: () => view[name], set: value => { view[name] = value; } });
    }
  }
  return raw;
}
export function nativeGenomeValues(raw, stride = 20) {
  const heap = nativeRuntimeMemoryFor(raw);
  if (!heap) return raw;
  let context = views.get(raw);
  if (!context) { context = createNativeHeapRecordViews(heap, raw); views.set(raw, context); }
  return new Proxy({}, { get(_target, name) {
    if (name === 'length') return heap.bytes(raw).length / stride;
    if (typeof name !== 'string' || !/^\d+$/.test(name)) return undefined;
    return context.record(Number(name) * stride, stride, { unsigned: stride === 32 ? [0x1c] : [] });
  } });
}
// nativeGenomeValues(raw, stride)[index] for a non-negative integer index,
// without building the Proxy: the same lookups, context and cached record.
const VALUE_TYPES = { unsigned: [0x1c] }, PLAIN_TYPES = { unsigned: [] };
export function nativeGenomeValueAt(raw, stride, index) {
  const heap = nativeRuntimeMemoryFor(raw);
  if (!heap) return raw[index];
  let context = views.get(raw);
  if (!context) { context = createNativeHeapRecordViews(heap, raw); views.set(raw, context); }
  return context.record(index * stride, stride, stride === 32 ? VALUE_TYPES : PLAIN_TYPES);
}
const pointers = raw => nativeRuntimeMemoryFor(raw)?.pointerWords(raw) ?? raw;
const defaultAllele = value => {
  value.fieldc = 100; value.flag10 = 1; value.flag11 = 0; value.flag12 = 0;
  value.field0 = 0x5b6888; value.field4 = -1; value.field8 = 0;
  return value;
};
const defaultValue = value => {
  defaultAllele(value); value.field14 = 0; value.field18 = 60; value.field1c = 0; value.field0 = 0x5b68a0;
  return value;
};
const assignAllele = (to, from) => {
  to.flag12 = from.flag12; to.field4 = from.field4;
  if (from.flag12 === 0) to.field8 = from.field8;
  to.fieldc = from.fieldc; to.flag10 = from.flag10; to.flag11 = from.flag11;
};
const mean = (a, b) => Math.trunc(((a + b) | 0) / 2);

export function createNativeGenomeStartup(actor, world) {
  const call = (name, ...args) => {
    if (typeof world?.[name] !== 'function') fail(name);
    const result = world[name].call(world, ...args);
    if (result && typeof result.then === 'function') fail(`synchronous ${name}`);
    return result;
  };
  const alloc = size => call('allocateNativePetConstruction', size);
  const free = raw => call('freeNativePetConstruction', raw);
  const draw = () => randomSample(() => call('nextRandom')) >> 2;
  const range = (lo, hi) => hi <= lo ? lo : lo + draw() % ((hi - lo + 1) | 0);
  function chance(percent) {
    if (world?.percentChance !== undefined) return truth(call('percentChance', actor, percent));
    if (!known(actor)) fail('percentChance for unknown virtual2b8');
    return draw() % 100 < percent;
  }
  function species() {
    if (world?.getPetStartupSpecies !== undefined) return call('getPetStartupSpecies', actor, 1);
    if (known(actor)) {
      const value = actor.execution.field3ac8;
      if (!Number.isInteger(value)) fail('live field3ac8 species value');
      return value;
    }
    fail('getPetStartupSpecies for unknown virtual18c');
  }
  function chromosome(raw, count, table, source = null) {
    const result = projection(raw, 16);
    result.field4 = null; result.field8 = source ? source.field8 : 0;
    count = source ? source.field8 : count; result.fieldc = count;
    result.field4 = alloc(count * 20);
    if (!source) result.field0 = 0x5b687c;
    const data = result.field4, heap = nativeRuntimeMemoryFor(data);
    if (heap) heap.bytes(data).fill(0);
    const values = nativeGenomeValues(data);
    for (let i = 0; i < count; i++) {
      if (!heap && !values[i]) values[i] = {};
      defaultAllele(values[i]);
    }
    if (!source) { result.field8 = count; result.field0 = table; }
    if (source) {
      for (let i = 0; i < count; i++) assignAllele(values[i], nativeGenomeValues(source.field4)[i]);
      result.field0 = table;
    } else if (table === 0x5b68b8) {
      for (const i of [0, 1, 2, 3, 4, 5, 6, 7, 37, 38, 39]) values[i].flag12 = 1;
    }
    return result;
  }
  function append(genome, offset, value) {
    const pk = `field${offset.toString(16)}`, nk = `field${(offset + 4).toString(16)}`, ck = `field${(offset + 8).toString(16)}`;
    const count = genome[nk], wanted = (count + 1) | 0;
    if (wanted > genome[ck]) {
      const capacity = Math.max(wanted, (genome[ck] * 2) | 0, 1), previous = genome[pk];
      genome[ck] = capacity;
      const raw = alloc(capacity * 4); genome[pk] = raw;
      const next = pointers(raw), old = pointers(previous);
      for (let i = 0; i < count; i++) next[i] = null;
      for (let i = 0; i < count; i++) next[i] = old[i];
      if (!nil(previous)) free(previous);
    }
    genome[nk] = wanted;
    pointers(genome[pk])[count] = null;
    pointers(genome[pk])[count] = value;
  }
  // 4be7f0 / deleting wrapper4bebb0. Capture the entry allocation and
  // count before dispatch, then reload field4 for the final free.
  const destructionCount = value => {
    if (!Number.isInteger(value) || value < -0x80000000 || value > 0xffffffff)
      fail('destruction count DWORD');
    return value >>> 0;
  };
  function deleteChromosome(raw, flags = 1) {
    const chromosome = projection(raw, 16);
    chromosome.field0 = 0x5b687c;
    const count = destructionCount(chromosome.field8), values = nativeGenomeValues(chromosome.field4);
    for (let i = 0; i < count; i++) {
      const value = values[i];
      if (value?.field0 === 0x5b6888) value.field0 = 0x5b6888;
      else call('deleteNativeGenomeAllele', actor, value, 0);
    }
    if (!nil(chromosome.field4)) { free(chromosome.field4); chromosome.field4 = null; }
    if (flags & 1) free(raw);
    return raw;
  }
  // 533020 /532620: descriptor vector owns32-byte DataValues.
  function deleteAttitudes(raw, flags = 1) {
    const descriptor = projection(raw, 16);
    descriptor.field0 = 0x5bf444;
    const count = destructionCount(descriptor.field8), values = nativeGenomeValues(descriptor.field4, 32);
    for (let i = 0; i < count; i++) {
      const value = values[i];
      if ([0x5b68a0, 0x5b6888].includes(value?.field0)) value.field0 = 0x5b6888;
      else call('deleteNativeGenomeDataValue', actor, value, 0);
    }
    if (!nil(descriptor.field4)) { free(descriptor.field4); descriptor.field4 = null; }
    if (flags & 1) free(raw);
    return raw;
  }
  // 4bcdc0 / deleting wrapper4dc7d0. Each half captures its own count
  // and pointer. Native SEH frees the two pointer vectors, never additional
  // chromosome objects. Contract errors preserve the reached write prefix.
  function destroy(raw) {
    const genome = projection(raw, 24);
    let state = 1;
    const release = key => {
      if (!nil(genome[key])) { free(genome[key]); genome[key] = null; }
    };
    try {
      for (const [key, countKey] of [['field0', 'field4'], ['fieldc', 'field10']]) {
        const count = destructionCount(genome[countKey]), entries = pointers(genome[key]);
        for (let i = 0; i < count; i++) {
          const chromosome = entries[i];
          if (nil(chromosome)) continue;
          if ([0x5b6864, 0x5b6870, 0x5b687c, 0x5b68b8].includes(chromosome?.field0))
            deleteChromosome(chromosome, 1);
          else call('deleteNativeGenomeChromosome', actor, chromosome, 1);
          entries[i] = null;
        }
      }
      state = 0; release('fieldc');
      state = -1; release('field0');
    } catch (error) {
      if (Number.isInteger(error?.nativeCode)) {
        if (state === 1) release('fieldc');
        if (state >= 0) release('field0');
      }
      throw error;
    }
  }
  function deleteGenome(raw, flags = 1) {
    destroy(raw);
    if (flags & 1) free(raw);
    return raw;
  }
  function construct(raw) {
    const genome = projection(raw, 24);
    let vectors = 0;
    try {
      genome.field0 = null; genome.field4 = 0; genome.field8 = 0; genome.field0 = alloc(0); vectors = 1;
      genome.fieldc = null; genome.field10 = 0; genome.field14 = 0; genome.fieldc = alloc(0); vectors = 2;
      for (const [count, table] of [[41, 0x5b68b8], [22, 0x5b6870], [25, 0x5b6864]]) {
        let first = alloc(16);
        if (!nil(first)) {
          try { first = chromosome(first, count, table); }
          catch (error) { if (Number.isInteger(error?.nativeCode)) free(first); throw error; }
        }
        append(genome, 0, first);
        if (nil(first)) fail('live chromosome clone receiver');
        let second = alloc(16);
        if (!nil(second)) {
          try { second = chromosome(second, count, table, first); }
          catch (error) { if (Number.isInteger(error?.nativeCode)) free(second); throw error; }
        }
        append(genome, 12, second);
      }
    } catch (error) {
      //599990/599998 destroy ONLY pointer-vector storage, not published
      // chromosome objects. Native failure can intentionally leave those alive.
      if (Number.isInteger(error?.nativeCode)) {
        for (const key of vectors === 2 ? ['fieldc', 'field0'] : vectors === 1 ? ['field0'] : []) {
          if (!nil(genome[key])) { free(genome[key]); genome[key] = null; }
        }
      }
      throw error;
    }
    return genome;
  }
  function alleleValue(value) {
    if (value.field0 === 0x5b6888) return value.field4;
    return call('getNativeGenomeAlleleValue', actor, value);
  }
  function combine(a, b, output = {}) {
    // Output's bitfield variation DWORD is intentionally untouched.
    const value = defaultValue({}); value.flag12 = a.flag12;
    if (a.flag12 !== 0) value.field4 = a.field4 === -1 ? b.field4 : b.field4 === -1 ? a.field4 : a.field4 | b.field4;
    else if (a.field4 === -1) { value.field4 = alleleValue(b); value.field8 = b.field8; }
    else if (b.field4 === -1) { value.field4 = alleleValue(a); value.field8 = a.field8; }
    else if (a.flag11 === 0) {
      const av = alleleValue(a), bv = alleleValue(b);
      if (draw() % 100 < 50) value.field4 = draw() % 100 < 50 ? av : bv;
      else value.field4 = draw() % 100 < 25 ? range(Math.min(av, bv), Math.max(av, bv)) : mean(av, bv);
      value.field8 = mean(a.field8, b.field8);
    }
    value.fieldc = mean(a.fieldc, b.fieldc);
    value.flag10 = draw() % 100 < 50 ? a.flag10 : b.flag10;
    assignAllele(output, value); output.field0 = 0x5b68a0;
    output.field14 = 0; output.field18 = 60; output.field1c = 0;
    return output;
  }
  function attitudes(genome, index, count, table) {
    let result = alloc(16);
    if (nil(result)) return null;
    result = projection(result, 16);
    let vectorReady = false;
    try {
    // Factories cast second before first, before entering the constructor.
    const expected = index === 0 ? 0x5b68b8 : 0x5b6870;
    const cast = value => {
      if (nil(value)) return null;
      if (value.field0 === expected) return value;
      if ([0x5b68b8, 0x5b6870, 0x5b6864, 0x5b687c].includes(value.field0)) return null;
      return call('castNativeGenomeChromosome', actor, value, index);
    };
    const second = cast(pointers(genome.fieldc)[index]), first = cast(pointers(genome.field0)[index]);
    result.field4 = null; result.field8 = 0; result.fieldc = count;
    result.field4 = alloc(count * 32); result.field0 = 0x5bf444;
    vectorReady = true;
    const heap = nativeRuntimeMemoryFor(result.field4);
    if (heap) heap.bytes(result.field4).fill(0);
    const values = nativeGenomeValues(result.field4, 32);
    for (let i = 0; i < count; i++) {
      if (!heap && !values[i]) values[i] = {};
      defaultValue(values[i]);
    }
    result.field8 = count; result.field0 = table;
    for (let i = 0; i < result.field8; i++) {
      if (nil(first) || nil(second)) fail('live chromosome after descriptor construction');
      const temporary = combine(nativeGenomeValues(first.field4)[i], nativeGenomeValues(second.field4)[i]);
      createNativeTraitMapping(actor, world).assign(values[i], temporary);
      temporary.field0 = 0x5b6888;
    }
    return result;
    } catch (error) {
      if (Number.isInteger(error?.nativeCode)) {
        if (vectorReady) {
          result.field0 = 0x5bf444;
          const values = nativeGenomeValues(result.field4, 32);
          for (let i = 0; i < result.field8; i++) values[i].field0 = 0x5b6888;
          if (!nil(result.field4)) { free(result.field4); result.field4 = null; }
        }
        free(result);
      }
      throw error;
    }
  }
  function gene(genome, half, category, index) {
    return nativeGenomeValues(pointers(genome[half === 0 ? 'field0' : 'fieldc'])[category].field4)[index];
  }
  function set(genome, half, category, index, base, variation = 0, weight = 100, enabled = 1, bitfield = 0) {
    const value = gene(genome, half, category, index);
    value.flag12 = bitfield; value.field4 = base;
    if (!bitfield) value.field8 = variation;
    value.fieldc = weight; value.flag10 = enabled; value.flag11 = 0;
  }
  const both = (genome, category, index, ...args) => {
    set(genome, 0, category, index, ...args); set(genome, 1, category, index, ...args);
  };
  function chooseGene(genome, category, index, kind, concrete = false) {
    const hook = category === 0 ? 'setPetStartupSpriteGene' : 'setPetStartupBehaviorGene';
    if (!concrete && world?.[hook] !== undefined) return call(hook, actor, genome, index, kind);
    if (!concrete && !known(actor)) fail(`${hook} for unknown virtual${category === 0 ? '974' : '970'}`);
    let base = 0;
    if (kind === 1) base = range(0, 20);
    else if (kind === 2) base = range(30, 70);
    else if (kind === 3) base = range(80, 100);
    else if (kind === 4) base = 50;
    else if (kind === 5) base = 100;
    else if (kind === 6) base = range(0, 100);
    set(genome, 0, category, index, base, range(0, 50), 100, Number(category === 0));
    set(genome, 1, category, index, base, range(0, 50), 100, Number(category === 0));
  }
  function createBody(genome) {
    for (const index of [8, 9, 10, 12, 14, 21, 22]) both(genome, 0, index, 50, 0, 0);
    const sprite = (index, kind) => chooseGene(genome, 0, index, kind);
    const behavior = (index, kind) => chooseGene(genome, 1, index, kind);
    sprite(11, 5); sprite(13, 5); sprite(15, chance(50) ? 0 : 5); sprite(16, 0); sprite(17, 6);
    for (let half = 0; half < 2; half++) {
      const variation = range(0, 25), base = chance(90) ? 0 : 100;
      set(genome, half, 0, 18, base, variation, 100, 0);
    }
    const usual19 = chance(90);
    for (let half = 0; half < 2; half++) {
      const dog = species() === 1;
      const base = usual19 ? (dog ? range(50, 100) : range(0, 25)) : (dog ? range(0, 25) : range(75, 100));
      set(genome, half, 0, 19, base, range(0, 25));
    }
    const usual20 = chance(90);
    for (let half = 0; half < 2; half++) {
      const base = species() === 1 ? (usual20 ? range(50, 100) : range(0, 25)) : 0;
      set(genome, half, 0, 20, base, range(0, 25));
    }
    sprite(23, 5); sprite(24, species() === 0 ? 3 : 1); sprite(25, 5); sprite(26, 5);
    sprite(27, species() === 0 ? 3 : 1); sprite(29, 0); sprite(28, 2); sprite(30, 0);
    sprite(31, species() === 0 ? 3 : 1); sprite(32, chance(species() === 0 ? 90 : 20) ? 0 : 5);
    sprite(33, 5); sprite(34, 5); sprite(35, chance(50) ? 3 : 1);
    sprite(36, chance(species() === 0 ? 95 : 75) ? 5 : 0);
    const select = items => items[draw() % items.length];
    both(genome, 0, 6, 1 << (chance(95) ? select([4, 5, 2, 3]) : select([7, 9, 0, 1, 8, 11])), 0, 100, 1, 1);
    const unusual = (species() === 1 && chance(95)) || chance(5);
    both(genome, 0, 7, 1 << select(unusual ? [1, 1, 1, 1, 11, 7] : [0, 2, 2, 3, 7, 4]), 0, 100, 1, 1);
    both(genome, 0, 37, chance(15) ? 1 << (chance(50) ? range(1, 7) : range(8, 24)) : 1, 0, 100, 1, 1);
    let bit = 0;
    if (chance(50)) { bit = range(1, 6); if (bit === 6 && species() !== 0) bit = 0; }
    both(genome, 0, 38, 1 << bit, 0, 100, 1, 1); both(genome, 0, 39, 1, 0, 100, 1, 1);
    for (let half = 0; half < 2; half++) set(genome, half, 0, 40, 100, range(25, 75));
    for (let index = 0; index < 7; index++) both(genome, 1, index, 50, 0, 100, 0);
    behavior(7, 3); behavior(8, 3); behavior(9, Number(species() === 0)); behavior(10, 2); behavior(11, 1);
    behavior(12, Number(chance(15))); behavior(13, 0); behavior(14, 2); behavior(15, 2);
    behavior(16, species() === 1 || chance(10) ? 5 : 0);
    both(genome, 1, 17, 1, 0, 100, 0);
    behavior(18, 5); behavior(19, 0); behavior(20, 2); behavior(21, 4);
    let body;
    if (world?.isPetStartupGenomeDog !== undefined) body = truth(call('isPetStartupGenomeDog', actor));
    else if (known(actor)) body = actor.execution.field0.address === 0x5b92d8;
    else fail('isPetStartupGenomeDog for unknown virtual18');
    if (!body) {
      if (world?.isPetStartupGenomeCat !== undefined) body = truth(call('isPetStartupGenomeCat', actor));
      else if (known(actor)) body = actor.execution.field0.address === 0x5b88c0;
      else fail('isPetStartupGenomeCat for unknown virtual14');
    }
    // Port switch (native-pigs-bunnies.js): a pig or bunny also gets the LnZ genes
    // its offspring descriptor 4c8260 reads; 4bed10 builds them only for cats and dogs.
    if (!body && nativePigBunnyBreed(world, actor) !== null) body = true;
    if (body) lnzGenes(genome);
  }
  // 4bed10's chromosome 2 (the LnZ genes BodyDef 4c8260 reads), from the adult LnZ.
  function lnzGenes(genome) {
      if (world?.createPetStartupBodyGenesFromLnz !== undefined) call('createPetStartupBodyGenesFromLnz', actor, genome);
      else createNativeGenomeLnz(actor, world).use(lnz => {
        const seed = lnz.field8b0.field104;
        let breed;
        if (world?.getPetStartupGenomeBreed !== undefined) breed = call('getPetStartupGenomeBreed', actor);
        else { if (!known(actor)) fail('getPetStartupGenomeBreed for unknown virtual188'); breed = actor.execution.field3692; }
        breed = (breed << 16) >> 16;
        both(genome, 2, 1, breed, seed);
        both(genome, 2, 2, lnz.field118fc);
        for (let i = 3; i <= 10; i++) both(genome, 2, i, breed, seed);
        both(genome, 2, 11, breed, seed);
        const phenotypes = createNativeGenomePhenotypes(world);
        for (const i of [12, 13, 14, 15, 16, 17, 18, 19, 20, 23, 24]) {
          both(genome, 2, i, phenotypes.map(i, lnz));
        }
        both(genome, 2, 21, breed, seed); both(genome, 2, 22, breed, seed);
      });
  }
  // Port switch (native-pigs-bunnies.js): a pig or bunny saved without LnZ genes
  // (Petz 4 and switch-off saves: 4bb2e0/4bed10 skip them) gets them before mating.
  function ensureLnzGenes(genome) {
    if (nativePigBunnyBreed(world, actor) === null) return false;
    if (gene(genome, 0, 2, 1).field4 !== -1) return false;
    lnzGenes(genome); return true;
  }
  function create(genome) {
    if (world?.invokePetStartupCreateGenome !== undefined) call('invokePetStartupCreateGenome', actor, genome);
    else { if (!known(actor)) fail('invokePetStartupCreateGenome for unknown virtual450'); createBody(genome); }
    const info = actor?.execution?.field4b64;
    if (!info || info.field5bc84 === undefined) fail('live PetzInfo array5bc84');
    if (!nil(info.field5bc84)) { free(info.field5bc84); info.field5bc84 = null; }
    actor.execution.field4b64.field5bc84 = null;
  }
  return { construct, destroy, deleteGenome, deleteChromosome, deleteAttitudes, create, combine, createBody, ensureLnzGenes,
    constructChromosome: chromosome, appendChromosome: append, initializeAllele: defaultAllele, copyAllele: assignAllele, initializeDataValue: defaultValue,
    setSpriteGene: (genome, index, kind) => chooseGene(genome, 0, index, kind, true),
    setBehaviorGene: (genome, index, kind) => chooseGene(genome, 1, index, kind, true),
    createSpriteAttitudes: genome => attitudes(genome, 0, 41, 0x5bf474),
    createBehaviorAttitudes: genome => attitudes(genome, 1, 22, 0x5bf44c) };
}
