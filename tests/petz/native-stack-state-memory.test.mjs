import test from "node:test";
import assert from "node:assert/strict";
import { createNativeRuntimeMemory } from "../../web/shared/native-runtime-memory.js";
import { createNativeAlpoInitialization } from "../../web/petz/native-alpo-initialization.js";
import { saveNativeStackState, restoreNativeStackState } from "../../web/petz/native-stack-state.js";
import { createNativeStackDestruction } from "../../web/petz/native-stack-destruction.js";

function fixture() {
  const heap = createNativeRuntimeMemory({ allocateBytes: size => new Uint8Array(size).fill(0xa5) });
  const host = heap.hostServices, init = createNativeAlpoInitialization({ execution: {}, stackReset: {} }, host);
  const stack = init.constructStack(host.allocateNativePetConstruction(0xa4));
  init.initStack(stack, 4);
  stack.field58 = -12; stack.field90 = 3; stack.field98 = 2;
  stack.words[0] = 10; stack.words[1] = -2147483648; stack.words[2] = 2147483647;
  return { heap, host, stack, wordOwner: heap.readPointer(stack, 0x9c) };
}

test("native Save/Restore owns raw snapshots and restores the pointer before copying its data", () => {
  const { heap, host, stack, wordOwner } = fixture(), original = stack.slice(0x58, 0xa0);
  const baseline = heap.diagnostics();
  saveNativeStackState(stack);
  const header = stack.savedStates[0], data = stack.savedWords[0];
  assert.ok(header instanceof Uint8Array); assert.equal(header.length, 72);
  assert.deepEqual(header, original); assert.equal(data.length, 12);
  assert.equal(heap.readPointer(header, 68), wordOwner);
  assert.equal(heap.diagnostics().heapAllocations, baseline.heapAllocations + 2);
  stack.words[0] = 99;
  const alternate = host.allocateNativePetConstruction(16); stack.words = alternate;
  stack.savedPositions[9] = 88; stack.field58 = 6; stack.field90 = 0;
  restoreNativeStackState(stack);
  assert.deepEqual(stack.slice(0x58, 0xa0), original);
  assert.equal(heap.readPointer(stack, 0x9c), wordOwner);
  assert.deepEqual(stack.words.slice(0, 3), [10, -2147483648, 2147483647]);
  assert.ok(alternate.every(byte => byte === 0xa5));
  assert.equal(stack.savedStates[0], null); assert.equal(stack.savedWords[0], null);
  assert.throws(() => heap.bytes(header), /freed/); assert.throws(() => heap.bytes(data), /freed/);
  host.freeNativePetConstruction(alternate);
  assert.deepEqual(heap.diagnostics(), baseline);
});

test("saved-state allocations read live depth after callbacks and retain failure prefixes", () => {
  const { heap, host, stack } = fixture(), allocate = host.allocateNativePetConstruction;
  let calls = 0;
  host.allocateNativePetConstruction = size => { const result = allocate(size); if (++calls === 1) stack.field4 = 1; return result; };
  saveNativeStackState(stack);
  assert.equal(stack.savedStates[0], null); assert.equal(stack.savedWords[0], null);
  assert.equal(stack.savedStates[1].length, 72); assert.equal(stack.savedWords[1].length, 12);
  assert.equal(stack.field4, 2); restoreNativeStackState(stack); assert.equal(stack.field4, 1);
  host.allocateNativePetConstruction = () => null;
  assert.throws(() => saveNativeStackState(stack), /owned allocation/);
  assert.equal(stack.savedStates[1], null); assert.equal(stack.field4, 1);
  assert.equal(heap.diagnostics().heapAllocations, 2);
});

test("zero and wrapped lengths still own malloc-zero snapshots without dereferencing null words", () => {
  for (const length of [0, 0x40000000, -2147483648, -1073741824]) {
    const { heap, stack } = fixture(), baseline = heap.diagnostics();
    stack.words = null; stack.field90 = length;
    saveNativeStackState(stack);
    assert.equal(stack.savedWords[0].byteLength, 0);
    restoreNativeStackState(stack);
    assert.equal(stack.field90, length); assert.equal(stack.words, null);
    assert.deepEqual(heap.diagnostics(), baseline);
  }
});

test("zero-length raw snapshots preserve retired pointer DWORDs without resolving or dereferencing them", () => {
  const { heap, host, stack, wordOwner } = fixture();
  stack.field90 = 0;
  const pointerBytes = stack.slice(0x9c, 0xa0);
  host.freeNativePetConstruction(wordOwner);
  const before = heap.diagnostics();
  saveNativeStackState(stack);
  assert.equal(stack.field4, 1); assert.equal(stack.savedWords[0].byteLength, 0);
  assert.deepEqual(stack.savedStates[0].slice(68, 72), pointerBytes);
  restoreNativeStackState(stack);
  assert.equal(stack.field4, 0); assert.deepEqual(stack.slice(0x9c, 0xa0), pointerBytes);
  assert.throws(() => heap.readPointer(stack, 0x9c), /freed/);
  assert.deepEqual(heap.diagnostics(), before);
  stack.words = null; createNativeStackDestruction(host).deleteStack(stack, 1);
});

test("raw snapshot copies beyond legacy trace budget use the actual allocated backing", () => {
  const { heap, host, stack, wordOwner } = fixture(), count = 1048577;
  const large = host.allocateNativePetConstruction(count * 4);
  const input = new DataView(large.buffer, large.byteOffset, large.byteLength);
  input.setUint32(0, 0x12345678, true); input.setUint32((count - 1) * 4, 0xabcdef01, true);
  stack.words = large; stack.field90 = count; stack.field94 = count;
  host.freeNativePetConstruction(wordOwner);
  saveNativeStackState(stack);
  const saved = stack.savedWords[0], output = new DataView(saved.buffer, saved.byteOffset, saved.byteLength);
  assert.equal(saved.byteLength, count * 4);
  assert.equal(output.getUint32(0, true), 0x12345678);
  assert.equal(output.getUint32((count - 1) * 4, true), 0xabcdef01);
  createNativeStackDestruction(host).deleteStack(stack, 1);
  assert.equal(heap.diagnostics().heapAllocations, 0);
});

test("restore frees the header before a short data destination faults and retains copied words", () => {
  const { heap, host, stack } = fixture(); saveNativeStackState(stack);
  const header = stack.savedStates[0], savedWords = stack.savedWords[0], short = host.allocateNativePetConstruction(8);
  heap.writePointer(header, 68, short);
  assert.throws(() => restoreNativeStackState(stack), /in-bounds/);
  assert.equal(stack.field4, 0); assert.equal(stack.savedStates[0], null);
  assert.equal(stack.savedWords[0], savedWords);
  assert.throws(() => heap.bytes(header), /freed/);
  assert.deepEqual(stack.words, [10, -2147483648]);
});

test("free callbacks cannot redirect the already captured header slot", () => {
  const { host, stack } = fixture(); saveNativeStackState(stack);
  const free = host.freeNativePetConstruction, header = stack.savedStates[0];
  host.freeNativePetConstruction = value => {
    free(value);
    if (value === header) stack.field4 = 1;
  };
  assert.throws(() => restoreNativeStackState(stack), /owned allocation/);
  assert.equal(stack.savedStates[0], null); assert.equal(stack.field4, 1);
  assert.ok(stack.savedWords[0] instanceof Uint8Array);
});

test("deleting Stack releases nested snapshots in native order and frees its original root", () => {
  const { heap, host, stack, wordOwner } = fixture();
  for (let i = 0; i < 3; i++) { stack.words[0] = i; saveNativeStackState(stack); }
  const expected = Array.from({ length: 3 }, (_, i) => [stack.savedStates[i], stack.savedWords[i]]).flat();
  expected.push(wordOwner, stack);
  const freed = [], free = host.freeNativePetConstruction;
  host.freeNativePetConstruction = pointer => { freed.push(pointer); free(pointer); };
  assert.equal(createNativeStackDestruction(host).deleteStack(stack, 1), stack);
  assert.deepEqual(freed, expected);
  assert.equal(heap.diagnostics().heapAllocations, 0); assert.equal(heap.diagnostics().allocatedBytes, 0);
});

test("nondeleting Stack retains count and root while destructor failures keep the reached prefix", () => {
  const { heap, host, stack } = fixture(); saveNativeStackState(stack);
  const header = stack.savedStates[0], data = stack.savedWords[0], free = host.freeNativePetConstruction;
  const failure = new Error("free data");
  host.freeNativePetConstruction = pointer => { if (pointer === data) throw failure; free(pointer); };
  assert.throws(() => createNativeStackDestruction(host).destroy(stack), error => error === failure);
  assert.equal(stack.savedStates[0], null); assert.equal(stack.savedWords[0], data);
  assert.throws(() => heap.bytes(header), /freed/); assert.equal(stack.field4, 1);
  host.freeNativePetConstruction = free;
  createNativeStackDestruction(host).deleteStack(stack, 0);
  assert.equal(stack.field4, 1); assert.equal(stack.words, null);
  assert.equal(heap.diagnostics().heapAllocations, 1);
  free(stack); assert.equal(heap.diagnostics().heapAllocations, 0);
});

test("destructor reloads snapshot depth after each data release", () => {
  const { heap, host, stack } = fixture(); saveNativeStackState(stack); saveNativeStackState(stack);
  const firstData = stack.savedWords[0], secondHeader = stack.savedStates[1], free = host.freeNativePetConstruction;
  host.freeNativePetConstruction = pointer => { free(pointer); if (pointer === firstData) stack.field4 = 1; };
  createNativeStackDestruction(host).destroy(stack);
  assert.equal(stack.savedStates[1], secondHeader); assert.equal(heap.bytes(secondHeader).length, 72);
  assert.equal(stack.words, null);
  host.freeNativePetConstruction = free; stack.field4 = 2;
  createNativeStackDestruction(host).deleteStack(stack, 1);
  assert.equal(heap.diagnostics().allocatedBytes, 0);
});
