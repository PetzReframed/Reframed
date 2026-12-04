import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';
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

function fixture(pets, footprints, toys) {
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
    const execution = record(0x1cc, 0, [0x1c8]);
    execution.field0 = table;
    execution.flag1c8 = 0;
    heap.writePointer(scene.field110, i * 4, {execution});
  }
  return {scene, filter, before:before(world), after:createNativeSceneCandidateQuery(world)};
}

for (const [pets, footprints, toys] of [[2, 0, 0], [8, 12, 0], [8, 12, 20]]) {
  const f = fixture(pets, footprints, toys);
  function measure(api, iterations) {
    let total = 0;
    const start = performance.now();
    for (let i = 0; i < iterations; i++) total += api.count(f.scene, f.filter);
    const elapsed = performance.now() - start;
    assert.equal(total, pets * iterations);
    return elapsed;
  }
  measure(f.before, 100);
  measure(f.after, 100);
  const iterations = 1500;
  const rounds = [];
  for (let i = 0; i < 6; i++) {
    const times = {};
    for (const name of i % 2 ? ['after', 'before'] : ['before', 'after']) times[name] = measure(f[name], iterations);
    rounds.push(times);
  }
  console.log(JSON.stringify({pets, footprints, toys, iterations, units:'ms per round', rounds}));
}
