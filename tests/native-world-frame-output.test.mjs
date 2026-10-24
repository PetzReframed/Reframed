import test from 'node:test';
import assert from 'node:assert/strict';
import { createNativeRuntimeMemory } from '../web/native-runtime-memory.js';
import { createNativeHeapRecordViews } from '../web/native-actor-storage.js';
import { createNativeWorldFrameOutput, nativeWorldFrameOutputVector, NATIVE_WORLD_OUTPUT_PREDICATE } from '../web/native-world-frame-output.js';
import { createNativeOberonStorage } from '../web/native-oberon-construction.js';

function fixture() {
  const memory = createNativeRuntimeMemory({ allocateBytes: n => new Uint8Array(n).fill(0xa5) });
  const world = { ...memory.hostServices, getNativeWorldFrameOutputStackBytes: size => new Uint8Array(size).fill(0xcc) };
  const manager = createNativeOberonStorage(memory, world.allocateNativePetConstruction(0x64));
  manager.field58 = world.allocateNativePetConstruction(1); manager.field5c = 0; manager.field60 = 0;
  const vector = nativeWorldFrameOutputVector(manager), api = createNativeWorldFrameOutput(world);
  const actor = unavailable => ({ execution: { field0: { address: 0x5bbe20 }, flag1c8: Number(unavailable), field3430: { flag8: 1, field110: [], field114: 0 } } });
  const scene = children => ({ field110: children, field114: children.length, field118: children.length, flag109: 0 });
  return { memory, world, manager, vector, api, actor, scene };
}
test('collect captures current scene before allocation and aliases actual Oberon output bytes', () => {
  const f = fixture(), first = f.actor(false), hidden = f.actor(true), last = f.actor(false);
  const original = f.scene([first, null, hidden, last]), replacement = f.scene([hidden]);
  f.world.global66a820 = original;
  const allocate = f.world.allocateNativePetConstruction;
  f.world.allocateNativePetConstruction = size => { f.world.global66a820 = replacement; return allocate(size); };
  assert.equal(f.api.collect(f.vector, 0x10), 2);
  assert.equal(f.manager.field5c, 2); assert.equal(f.manager.field60, 2);
  assert.deepEqual(f.memory.pointerWords(f.manager.field58), [first, last]);
  assert.equal(nativeWorldFrameOutputVector(f.manager), f.vector);
  assert.equal(f.memory.stackDiagnostics().frames, 0);
  assert.equal(f.api.collect(f.vector, 0x10), 0); assert.equal(f.manager.field5c, 0);
});
test('flags0 is nonrecursive and retains post-predicate source slot across allocation callbacks', () => {
  const f = fixture(), first = f.actor(false), second = f.actor(false), replacement = f.actor(false);
  const scene = f.scene([first]); first.execution.field3430 = f.scene([second]);
  const predicate = f.api.constructPredicate({});
  f.world.isNativeSceneActorUnavailable = target => {
    assert.equal(target, first);
    scene.field110 = [second];
    f.vector.field8 = 0; // forces append reserve after source slot capture
    return false;
  };
  const allocate = f.world.allocateNativePetConstruction;
  let allocations = 0;
  f.world.allocateNativePetConstruction = size => {
    if (++allocations === 2) scene.field110 = [replacement];
    return allocate(size);
  };
  assert.equal(f.api.enumerate(scene, f.vector, predicate), 1);
  assert.equal(f.memory.pointerWords(f.vector.field0)[0], second);
  assert.equal(allocations, 2);
});
test('predicate reloads its table after actor virtual68 and dispatches actual captured virtual14', () => {
  const f = fixture(), actor = f.actor(false), predicate = f.api.constructPredicate({}, 2), foreign = {};
  f.world.isNativeSceneActorUnavailable = () => { predicate.field0 = foreign; return false; };
  f.world.invokeNativeWorldScenePredicate = (receiver, table, slot, target, flag) => {
    assert.equal(receiver, predicate); assert.equal(table, foreign); assert.equal(slot, 0x14);
    assert.equal(target, actor); assert.equal(flag, 0); return 0x100;
  };
  assert.equal(f.api.invokePredicate(predicate, NATIVE_WORLD_OUTPUT_PREDICATE, 0xc, actor), actor);
});
test('native errors release temporary storage; ordinary host errors retain it', () => {
  for (const native of [false, true]) {
    const f = fixture(), error = new Error('predicate'); if (native) error.nativeCode = 9;
    f.world.global66a820 = f.scene([f.actor(false)]);
    f.world.isNativeSceneActorUnavailable = () => { throw error; };
    const before = f.memory.diagnostics().heapAllocations;
    assert.throws(() => f.api.collect(f.vector, 0x10), value => value === error);
    assert.equal(f.memory.stackDiagnostics().frames, native ? 0 : 1);
    assert.equal(f.memory.diagnostics().heapAllocations, before + (native ? 0 : 1));
  }
});
test('predicate destruction reloads child linkage and finishes under base link table', () => {
  const f = fixture(), predicate = f.api.constructPredicate({}), child = { field0: {} };
  predicate.field4 = child; predicate.field8 = child;
  f.world.invokeNativeWorldScenePredicate = (receiver, captured, slot) => {
    assert.equal(receiver, child); assert.equal(captured, child.field0); assert.equal(slot, 0);
    assert.equal(predicate.field0.address, 0x5a76d0);
    predicate.field4 = predicate; predicate.field8 = predicate;
  };
  f.api.destroyPredicate(predicate); assert.equal(predicate.field0.address, 0x5a76ac);
});

test('native child destruction errors detach predicate base while ordinary errors retain linkage', () => {
  for (const native of [false, true]) {
    const f = fixture(), predicate = f.api.constructPredicate({}), child = { field0: {} };
    predicate.field4 = child; predicate.field8 = child; child.field4 = predicate; child.field8 = predicate;
    const error = new Error('child'); if (native) error.nativeCode = 9;
    f.world.invokeNativeWorldScenePredicate = () => { throw error; };
    assert.throws(() => f.api.destroyPredicate(predicate), value => value === error);
    assert.equal(predicate.field0.address, native ? 0x5a76ac : 0x5a76d0);
    assert.equal(predicate.field4, native ? predicate : child);
    assert.equal(child.field8, native ? child : predicate);
  }
});

test('flags2 collects visible descendants of hidden parents and skips null slots using actual shared traversal',()=>{const f=fixture(),hidden=f.actor(true),child=f.actor(false),last=f.actor(false);hidden.execution.field3430={...f.scene([null,child]),flag8:1};f.world.global66a820=f.scene([hidden,null,last]);assert.equal(f.api.collect(f.vector,2),2);assert.deepEqual(f.memory.pointerWords(f.vector.field0).slice(0,2),[child,last]);assert.equal(f.memory.stackDiagnostics().frames,0);});
