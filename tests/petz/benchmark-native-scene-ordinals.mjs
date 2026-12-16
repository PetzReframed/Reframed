import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {allocateNativeAutomaticBytes,createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeActorStorage} from '../../web/petz/native-actor-storage.js';
import {NATIVE_FOOTPRINT_TABLES} from '../../web/petz/native-footprint.js';
import {createNativeSceneMembership} from '../../web/petz/native-scene-membership.js';

// Compare both ordinal walks on the same heap, including allocation and release.
const revision = process.argv[2];
assert.ok(revision && !revision.startsWith('-'), 'Supply the baseline Git revision.');
const root = new URL('../../', import.meta.url), path = 'web/petz/native-scene-membership.js';
const source = execFileSync('git', ['show', revision + ':' + path], {cwd:fileURLToPath(root), encoding:'utf8'});
const absolute = source.replace(/(from\s*['"])(\.[^'"]+)(['"])/g,
  (_, start, name, end) => start + new URL(name, new URL(path, root)).href + end);
const before = await import('data:text/javascript;base64,' + Buffer.from(absolute).toString('base64'));

function fixture(total, split, heapActors) {
  const heap = createNativeRuntimeMemory({allocateBytes:allocateNativeAutomaticBytes});
  const world = {...heap.hostServices}, allocate = world.allocateNativePetConstruction;
  const versions = [before.createNativeSceneMembership(world), createNativeSceneMembership(world)];
  function actor() {
    const a = heapActors ? createNativeActorStorage(heap, allocate(0x3c6c), 'alpo') : {execution:{field3430:{flag8:0}}};
    a.execution.field0 = NATIVE_FOOTPRINT_TABLES.root;
    a.execution.flag1c8 = 0;
    a.execution.field3b94 = -1;
    return a;
  }
  function tree(actors) {
    const raw = allocate(actors.length * 4);
    actors.forEach((a, i) => heap.writePointer(raw, 4 * i, a));
    return {flag8:1, field114:actors.length, field110:raw};
  }
  const sequence = Array.from({length:total}, actor);
  const top = split ? [...sequence.slice(0, split), ...sequence.slice(split + 16)] : sequence;
  if (split) Object.assign(sequence[split - 1].execution.field3430, tree(sequence.slice(split, split + 16)));
  world.global66a810 = {field4:{fieldc:tree(top)}};
  const live = heap.diagnostics().heapAllocations;
  return (version, iterations) => {
    for (const a of sequence) a.execution.field3b94 = -1;
    const start = process.threadCpuUsage();
    for (let i = 0; i < iterations; i++) versions[version].collectOrdinals(world.global66a810);
    const used = process.threadCpuUsage(start);
    sequence.forEach((a, i) => assert.equal(a.execution.field3b94, i));
    assert.equal(heap.diagnostics().heapAllocations, live);
    return (used.user + used.system) / 1000;
  };
}

const reverse = Number(process.argv.includes('--reverse'));
for (const [count, split, heapActors] of [[10,0,true], [38,18,true], [80,42,true], [140,88,true], [80,42,false]]) {
  const run = fixture(count, split, heapActors), cpu = [0,0], iterations = Math.ceil(28000 / count);
  for (let round = 0; round < 10; round++) {
    for (const i of (round + reverse) % 2 ? [1,0] : [0,1]) {
      const elapsed = run(i, iterations);
      if (round >= 2) cpu[i] += elapsed;
    }
  }
  console.log(JSON.stringify({count, split, heapActors, iterations, threadMs:cpu}));
}
