import test from 'node:test';
import assert from 'node:assert/strict';
import { createNativeRuntimeMemory } from '../../web/shared/native-runtime-memory.js';
import { createNativeResourceLibrary, createBorrowedNativeResourceLibrary,
  nativeResourceLibraryStorage } from '../../web/petz/native-resource-library.js';
import { createNativePetLnzLibraries } from '../../web/petz/native-pet-lnz-libraries.js';

function fixture() {
  const allocated = [], queued = [];
  const heap = createNativeRuntimeMemory({ allocateBytes(size) {
    const value = new Uint8Array(size).fill(0xa5); allocated.push(value); return value;
  } });
  const world = { ...heap.hostServices, queueNativeResourceLibraryModule: value => queued.push(value) };
  return { heap, world, allocated, queued, api: createNativeResourceLibrary(world) };
}

test('Small uses the actual embedded ring bytes and the original malloc receiver', () => {
  const f = fixture(), raw = f.world.allocateNativePetConstruction(28), module = {};
  assert.equal(nativeResourceLibraryStorage(raw), raw);
  assert.ok(raw.every(value => value === 0xa5));
  assert.equal(f.api.constructSmall(raw, module, null), raw);
  const link = raw.field4;
  assert.equal(link.backing.byteOffset, raw.byteOffset + 4);
  assert.equal(f.heap.readPointer(raw, 8), link);
  assert.equal(f.heap.readPointer(raw, 12), link);
  const clone = f.api.clone(raw);
  assert.equal(clone, f.allocated[1]);
  assert.equal(f.heap.readPointer(raw, 8), clone.field4);
  assert.equal(f.heap.readPointer(clone, 12), link);
  f.api.deleteLibrary(raw, 1); assert.deepEqual(f.queued, []);
  assert.equal(clone.field4.field4, clone.field4);
  f.api.deleteLibrary(clone, 1); assert.deepEqual(f.queued, [module]);
  assert.throws(() => link.field4, /freed/);
  assert.equal(f.heap.diagnostics().allocatedBytes, 0);
});

test('prepared aggregate and recursive clones own live raw vectors on the common heap', () => {
  const f = fixture(), modules = [{}, {}], source = createBorrowedNativeResourceLibrary(modules);
  f.world.getScriptCallbackGlobals = () => ({ flag2b: 1 });
  const descriptors = { fielddc8: null, fielddcc: { field4: 1 } };
  const prepared = createNativePetLnzLibraries({}, f.world).prepare(descriptors, source);
  assert.equal(prepared, descriptors.fielddc8); assert.equal(prepared, f.allocated[0]);
  assert.equal(f.heap.readPointer(prepared, 4), prepared.field4);
  assert.equal(prepared.field8, 1);
  assert.deepEqual([...prepared.field10].slice(0, prepared.field14), [...modules, null]);
  const child = prepared.field4[0]; assert.ok(child instanceof Uint8Array);
  assert.equal(child.field4.length, 0); // Native malloc(0) still owns a real allocation.
  const cloned = f.api.clone(prepared);
  assert.notEqual(cloned.field4[0], child);
  const handles = cloned.field10;
  f.heap.writePointer(handles.backing, 0, modules[1]);
  assert.equal(handles[0], modules[1]); assert.equal(prepared.field10[0], modules[0]);
  f.api.deleteLibrary(cloned, 1); f.api.deleteLibrary(prepared, 1);
  assert.throws(() => handles[0], /freed/);
  assert.equal(f.heap.diagnostics().allocatedBytes, 0);
});

test('native constructor failures unwind completed shared-heap allocations only', () => {
  const f = fixture(), failure = Object.assign(new Error('native allocation'), { nativeCode: 4 });
  const allocate = f.world.allocateNativePetConstruction;
  let calls = 0;
  f.world.allocateNativePetConstruction = size => { if (++calls === 3) throw failure; return allocate(size); };
  assert.throws(() => f.api.clone(createBorrowedNativeResourceLibrary([{}])), error => error === failure);
  assert.equal(f.heap.diagnostics().allocatedBytes, 0);
  assert.equal(f.heap.diagnostics().heapAllocations, 0);
});
