import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeActorStorage, createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';
import {NATIVE_BREED_STARTUP_EVIDENCE} from '../../web/petz/native-breed-startup-values.js';
import {NATIVE_FOOTPRINT_TABLES} from '../../web/petz/native-footprint.js';
import {NATIVE_CASE_TABLES} from '../../web/petz/native-case-construction.js';
import {createNativeSceneCandidateQuery, NATIVE_PET_SCENE_PREDICATE} from '../../web/petz/native-scene-candidate-query.js';
import {familyToyRoots, familyToyRows} from './native-family-toy-get-speed.js';
import {authoredChildBinding} from './admitted-breed-fixture.mjs';

// node tests/petz/benchmark-native-scene-candidates.mjs <baseline-commit>
// Load the former query with the same dependencies so both see the same registered table identities.
const revision = process.argv[2];
if (!revision || revision.startsWith('-')) throw Error('Supply the baseline Git revision.');
const modulePath = 'web/petz/native-scene-candidate-query.js';
const root = new URL('../../', import.meta.url);
const moduleUrl = new URL(modulePath, root);
const source = execFileSync('git', ['show', revision + ':' + modulePath], {cwd:fileURLToPath(root), encoding:'utf8'});
const absoluteImports = source.replace(/(\bfrom\s*['"])(\.[^'"]+)(['"])/g,
  (_, start, path, end) => start + new URL(path, moduleUrl).href + end);
const before = (await import('data:text/javascript;base64,' + Buffer.from(absoluteImports).toString('base64'))).createNativeSceneCandidateQuery;
const breeds = await Promise.all(NATIVE_BREED_STARTUP_EVIDENCE.slice(0, 2).map(row => authoredChildBinding(row)));

function fixture(pets, footprints, toys, collect = false) {
  const heap = createNativeRuntimeMemory({allocateBytes:size => new Uint8Array(size)});
  const world = {...heap.hostServices};
  function record(size, pointer, bytes = []) {
    const raw = world.allocateNativePetConstruction(size);
    const views = createNativeHeapRecordViews(heap, raw);
    views.pointers.add(pointer);
    return views.record(0, size, {bytes});
  }
  const scene = record(0x118, 0x110), filter = record(16, 0);
  filter.field0 = NATIVE_PET_SCENE_PREDICATE;
  filter.fieldc = 0;
  const tables = [NATIVE_CASE_TABLES.root];
  for (let i = 0; i < pets; i++) tables.push(breeds[i % breeds.length].vtable);
  for (let i = 0; i < footprints; i++) tables.push(NATIVE_FOOTPRINT_TABLES.root);
  for (const row of familyToyRows.slice(0, toys)) tables.push(familyToyRoots(row)[0]);
  scene.field114 = tables.length;
  scene.field110 = world.allocateNativePetConstruction(tables.length * 4);
  for (const [i, table] of tables.entries()) {
    const actor = collect && i > 0 && i <= pets
      ? createNativeActorStorage(heap, world.allocateNativePetConstruction(0x4be4), 'pet')
      : {execution:record(0x1cc, 0, [0x1c8])};
    actor.execution.field0 = table;
    actor.execution.flag1c8 = 0;
    heap.writePointer(scene.field110, i * 4, actor);
  }
  return {scene, filter, output:collect ? record(12, 0) : null, heap, world, before:before(world), after:createNativeSceneCandidateQuery(world)};
}

// --collect measures the ordered list used by social awareness, including
// allocation and release of a fresh result, instead of just counting matches.
const collect = process.argv.includes('--collect');
// Use longer batches around the copy thresholds for coarse thread CPU clocks.
const cpu = process.argv.includes('--thread-cpu');
const sizes = cpu ? [7, 8, 10, 12, 13, 14, 15, 16] : [2, 10, 20, 50, 80];
const cases = collect ? sizes.map(n => [n, 12, 0]) : [[2, 0, 0], [8, 12, 0], [8, 12, 20]];
for (const [pets, footprints, toys] of cases) {
  const f = fixture(pets, footprints, toys, collect);
  function query(api, check) {
    const {output, world, heap, scene, filter} = f;
    output.field0 = world.allocateNativePetConstruction(1);
    output.field4 = output.field8 = 0;
    const count = api.query(scene, output, filter);
    if (check) for (let i = 0; i < pets; i++)
      assert.ok(heap.readPointer(output.field0, 4 * i) === heap.readPointer(scene.field110, 4 * (i + 1)));
    world.freeNativePetConstruction(output.field0);
    return count;
  }
  function measure(api, iterations) {
    let total = 0;
    const start = cpu ? process.threadCpuUsage() : performance.now();
    for (let i = 0; i < iterations; i++) total += collect ? query(api, i === 0) : api.count(f.scene, f.filter);
    const used = cpu ? process.threadCpuUsage(start) : null;
    const elapsed = used ? (used.user + used.system) / 1000 : performance.now() - start;
    assert.equal(total, pets * iterations);
    return elapsed;
  }
  measure(f.before, 100);
  measure(f.after, 100);
  const iterations = collect ? Math.ceil((cpu ? 90000 : 9000) / (pets + footprints)) : 1500;
  const rounds = [];
  for (let i = 0; i < (cpu ? 8 : 6); i++) {
    const times = {};
    for (const name of i % 2 ? ['after', 'before'] : ['before', 'after']) times[name] = measure(f[name], iterations);
    rounds.push(times);
  }
  console.log(JSON.stringify({pets, footprints, toys, iterations, units:cpu ? 'thread CPU ms per round' : 'ms per round', rounds}));
}
