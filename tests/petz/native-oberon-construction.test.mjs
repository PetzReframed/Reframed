import test from 'node:test';
import assert from 'node:assert/strict';
import { createNativeRuntimeMemory } from '../../web/shared/native-runtime-memory.js';
import { createNativeOberonStorage, bindNativeOberonGlobals, createNativeOberonConstruction, nativeOberonSceneReferences } from '../../web/petz/native-oberon-construction.js';

function fixture() {
  const heap = createNativeRuntimeMemory({ allocateBytes: size => new Uint8Array(size).fill(0xa5) });
  const raw = heap.registerStaticStorage(new Uint8Array(0x64).fill(0xa5));
  const manager = createNativeOberonStorage(heap, raw), events = [], exits = [];
  const world = { ...heap.hostServices,
    allocateNativePetConstruction(size) { events.push(['allocate', size]); return heap.hostServices.allocateNativePetConstruction(size); },
    freeNativePetConstruction(value) { events.push(['free', value]); heap.hostServices.freeNativePetConstruction(value); },
    getPettingScene() { events.push(['petting']); return null; },
    registerNativeExitHandler(callback) { events.push(['atexit']); exits.push(callback); return 0; },
  };
  bindNativeOberonGlobals(world, manager);
  return { heap, raw, manager, events, exits, world, ops: createNativeOberonConstruction(world) };
}
test('static constructor owns exactly four malloc(0) vectors, initializes reference rings and registers exit last', () => {
  const f = fixture();
  assert.ok(f.raw.every(value => value === 0xa5));
  assert.equal(f.ops.initialize(), f.manager);
  assert.deepEqual(f.events.map(event => event[0]), ['allocate', 'allocate', 'allocate', 'allocate', 'petting', 'atexit']);
  assert.ok(f.events.filter(event => event[0] === 'allocate').every(event => event[1] === 0));
  for (const name of ['field4', 'field14', 'field24']) {
    const reference = f.manager[name];
    assert.equal(reference.field0.address, 0x5b5fec);
    assert.equal(reference.field4, reference); assert.equal(reference.field8, reference); assert.equal(reference.fieldc, null);
  }
  assert.equal(f.manager.field0.address, 0x5b7af4);
  assert.deepEqual([0x38, 0x3c, 0x44, 0x48, 0x50, 0x54, 0x5c, 0x60].map(offset => new DataView(f.raw.buffer).getInt32(offset, true)), new Array(8).fill(0));
  assert.equal(f.manager.actorCount, 0); assert.deepEqual(f.manager.actors, []);
  const pointers = [f.manager.field58, f.manager.field4c, f.manager.field40, f.manager.field34];
  f.exits[0]();
  assert.deepEqual(f.events.filter(event => event[0] === 'free').map(event => event[1]), pointers);
  assert.equal(f.heap.diagnostics().heapAllocations, 0);
});
test('manager fields reload live words and keep the original slice for a replaced reader', () => {
  const heap = createNativeRuntimeMemory({ allocateBytes: size => new Uint8Array(new ArrayBuffer(size + 8), 4, size) });
  const raw = heap.hostServices.allocateNativePetConstruction(0x64);
  const manager = createNativeOberonStorage(heap, raw), world = {};
  bindNativeOberonGlobals(world, manager);
  const scene = {}, registry = {};
  world.global66a820 = scene;
  world.global66a85c = registry;
  assert.equal(world.global66a820, scene);
  assert.equal(world.global66a85c, registry);
  const read = heap.readPointer, calls = [];
  heap.readPointer = function (view, offset) {
    assert.equal(this, heap);
    calls.push([view, offset]);
    return read(view, offset);
  };
  assert.equal(world.global66a820, scene);
  assert.equal(world.global66a85c, registry);
  assert.equal(calls[0][0], manager.field4.backing);
  assert.equal(calls[1][0], raw);
  assert.deepEqual(calls.map(call => call[1]), [12, 0x4c]);
  heap.readPointer = read;
  raw.copyWithin(0x10, 0x4c, 0x50);
  assert.equal(world.global66a820, registry);
  heap.hostServices.freeNativePetConstruction(raw);
  assert.throws(() => world.global66a820, /not been freed/);
  assert.throws(() => world.global66a85c, /not been freed/);
});

test('resizable scene and registry fields keep live bounds after shrink and regrowth', () => {
  const buffer = new ArrayBuffer(0x64, { maxByteLength: 0x80 });
  const heap = createNativeRuntimeMemory({ allocateBytes: size => new Uint8Array(buffer, 0, size) });
  const manager = createNativeOberonStorage(heap, heap.hostServices.allocateNativePetConstruction(0x64));
  manager.field4.fieldc = {};
  manager.field4c = {};
  buffer.resize(0);
  assert.throws(() => manager.field4c, /in-bounds/);
  assert.throws(() => manager.field4.fieldc, /in-bounds/);
  buffer.resize(0x64);
  assert.equal(manager.field4c, null);
  assert.equal(manager.field4.fieldc, null);
});

test('scene references keep heap failures after a transferred buffer or slice rebind', () => {
  const heap = createNativeRuntimeMemory({ allocateBytes: size => new Uint8Array(size) });
  const allocate = heap.hostServices.allocateNativePetConstruction;
  const raw = allocate(0x64), manager = createNativeOberonStorage(heap, raw);
  heap.bindView(manager.field14.backing, allocate(16));
  assert.throws(() => manager.field14.fieldc, /within owned allocation/);
  structuredClone(raw.buffer, { transfer: [raw.buffer] });
  assert.throws(() => manager.field4c, /in-bounds/);
  assert.throws(() => manager.field4.fieldc, /in-bounds/);
});

test('global66a820 and registry aliases share canonical bytes and never create a duplicate scene', () => {
  const f = fixture(); f.ops.construct(f.manager);
  const scene = {}; f.world.global66a820 = scene;
  assert.equal(f.manager.field4.fieldc, scene);
  f.heap.writePointer(f.raw, 0x10, null); assert.equal(f.world.global66a820, null);
  const allocation = f.world.allocateNativePetConstruction(8);
  f.world.freeNativePetConstruction(f.manager.field4c);
  f.manager.field4c = allocation; f.manager.field50 = 2; f.manager.field54 = 2;
  const actor = {}; f.manager.actors[1] = actor;
  assert.equal(f.heap.readPointer(allocation, 4), actor);
  assert.equal(f.manager.actorCount, 2);
  assert.equal(f.world.global66a85c,allocation);assert.equal(f.world.global66a860,2);assert.equal(f.world.global66a864,2);
  f.world.global66a860=1;assert.equal(new DataView(f.raw.buffer,f.raw.byteOffset).getInt32(0x50,true),1);
  f.manager.field50=2;assert.equal(f.world.global66a860,2);
  f.ops.destroy(f.manager);
});
// 66a840 is g_Oberon +30: the previous-scene reference (+24) target that the
// scene change assigns before entry. MovePetz (4af810, 4af86f) reads it for a
// null s_PetzList row (its _stricmp with "Nursery" is discarded).
test('global66a840 aliases the previous-scene reference target (Oberon +24 fieldc, native +30)', () => {
  const f = fixture(); f.ops.construct(f.manager);
  const scene = {}; f.manager.field24.fieldc = scene;
  assert.equal(f.world.global66a840, scene);
  assert.equal(f.heap.readPointer(f.raw, 0x30), scene);
  f.heap.writePointer(f.raw, 0x30, null); assert.equal(f.world.global66a840, null);
  f.ops.destroy(f.manager);
});
test('native constructor exception unwinds only completed vectors; host failure retains reached allocations', () => {
  for (const native of [false, true]) {
    const f = fixture(), allocate = f.world.allocateNativePetConstruction;
    const failure = Object.assign(new Error('third allocation'), native ? { nativeCode: 7 } : {});
    let calls = 0;
    f.world.allocateNativePetConstruction = function(size) { if (++calls === 3) throw failure; return allocate.call(this, size); };
    assert.throws(() => f.ops.initialize(), error => error === failure);
    assert.equal(f.exits.length, 0);
    assert.equal(f.heap.diagnostics().heapAllocations, native ? 0 : 2);
    assert.equal(f.manager.field4c, null);
    assert.equal(f.manager.field0, 0xa5a5a5a5);
    if (native) assert.equal(f.manager.field4.field0.address, 0x5a76ac);
  }
});
test('constructor observes mutations from allocator callbacks before native clear and does not clear vector40 count', () => {
  const f = fixture(), allocate = f.world.allocateNativePetConstruction;
  let calls = 0;
  f.world.allocateNativePetConstruction = function(size) {
    const result = allocate.call(this, size);
    if (++calls === 4) { f.manager.field44 = 9; f.manager.field50 = 8; f.manager.field5c = 7; }
    return result;
  };
  f.ops.construct(f.manager);
  assert.equal(f.manager.field44, 9); assert.equal(f.manager.field50, 0); assert.equal(f.manager.field5c, 0);
  f.ops.destroy(f.manager);
});
test('nonnull petting temporary links and unlinks the actual resource ring without changing global target', () => {
  const f = fixture(), head = {}; head.field4 = head; head.field8 = head;
  const scene = { field130: { field4: 0x20 } };
  f.world.getPettingScene = () => scene;
  f.world.resolveReferenceLinkHead = function(resource, offset) { assert.equal(resource, scene); assert.equal(offset, 0x150); return head; };
  f.ops.construct(f.manager);
  assert.equal(head.field4, head); assert.equal(head.field8, head);
  assert.equal(f.world.getPettingScene(), scene);
  f.ops.destroy(f.manager);
});
test('failed native exit registration does not roll back the completed constructor', () => {
  const f = fixture(), failure = Object.assign(new Error('atexit'), { nativeCode: 9 });
  f.world.registerNativeExitHandler = () => { throw failure; };
  assert.throws(() => f.ops.initialize(), error => error === failure);
  assert.equal(f.heap.diagnostics().heapAllocations, 4);
  f.ops.destroy(f.manager);
});
test('scene-reference vector records share raw tokens and destructor captures traversal but reloads freed pointer', () => {
  const f = fixture(); f.ops.construct(f.manager);
  f.world.freeNativePetConstruction(f.manager.field34);
  const old = f.world.allocateNativePetConstruction(32), replacement = f.world.allocateNativePetConstruction(0);
  f.manager.field34 = old; f.manager.field38 = 2; f.manager.field3c = 2;
  const references = f.manager.sceneReferences;
  assert.equal(references, nativeOberonSceneReferences(old));
  for (const reference of references) {
    reference.field0 = { address: 0x5b5fec }; reference.field4 = reference; reference.field8 = reference; reference.fieldc = null;
    assert.equal(reference.field4, reference);
  }
  references[0].field0 = { address: 0x123456 };
  f.world.destroyRetainedReference = function(reference, flags) {
    assert.equal(reference, references[0]); assert.equal(flags, 0);
    f.manager.field34 = replacement; f.manager.field38 = 0;
  };
  f.ops.destroy(f.manager);
  assert.equal(references[1].field0.address, 0x5a76ac);
  assert.equal(f.manager.field34, null);
  assert.equal(f.heap.diagnostics().heapAllocations, 1);
  f.world.freeNativePetConstruction(old);
});
test('destructor native failure retires remaining completed members without retrying failed free', () => {
  const f = fixture(); f.ops.construct(f.manager);
  const output = f.manager.field58, originalFree = f.world.freeNativePetConstruction;
  const failure = Object.assign(new Error('output free'), { nativeCode: 4 });
  f.world.freeNativePetConstruction = function(value) { if (value === output) throw failure; originalFree.call(this, value); };
  assert.throws(() => f.ops.destroy(f.manager), error => error === failure);
  assert.equal(f.manager.field58, output);
  assert.equal(f.manager.field4c, null); assert.equal(f.manager.field40, null); assert.equal(f.manager.field34, null);
  assert.equal(f.manager.field24.field0.address, 0x5a76ac);
  assert.equal(f.heap.diagnostics().heapAllocations, 1);
  originalFree.call(f.world, output);
});
test('all-null malloc results remain native empty vectors and still complete static construction', () => {
  const f = fixture(); f.world.allocateNativePetConstruction = () => null;
  f.ops.initialize();
  assert.equal(f.exits.length, 1);
  for (const key of ['field34', 'field40', 'field4c', 'field58']) assert.equal(f.manager[key], null);
  f.exits[0](); assert.equal(f.heap.diagnostics().heapAllocations, 0);
});
