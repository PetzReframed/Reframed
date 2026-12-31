import test from 'node:test';
import assert from 'node:assert/strict';
import { createNativeRuntimeMemory } from '../../web/shared/native-runtime-memory.js';
import { createNativeActorStorage } from '../../web/petz/native-actor-storage.js';
import { nativeScriptActionRecords, nativeScriptActionWord } from '../../web/petz/native-script-action-storage.js';
import { createNativeStackCommandStep } from '../../web/petz/native-stack-playback.js';
import { nativeStackStorage, nativeStackWords } from '../../web/petz/native-stack-storage.js';
import { createNativeLayeredActions } from '../../web/petz/native-layered-actions.js';
import { createNativeStoredActions } from '../../web/petz/native-stored-actions.js';
import { createNativeActionTransitions } from '../../web/petz/native-action-transitions.js';

test('layered playback keeps the live source packed until a script callback asks for it', () => {
  const heap = createNativeRuntimeMemory({allocateBytes: size => new Uint8Array(size)});
  const allocate = heap.hostServices.allocateNativePetConstruction;
  const actor = createNativeActorStorage(heap, allocate(0x4be4), 'pet'), s = actor.execution;
  s.field33a0 = allocate(32); s.field33a4 = 1;
  Object.assign(nativeScriptActionRecords(s.field33a0)[0], {field4: 2, field1a: 1, field1c: 0});
  const source = allocate(257 * 4), raw = new DataView(source.buffer, source.byteOffset);
  s.field33c4 = allocate(4); s.field3390 = source;
  raw.setInt32(0, 254, true); raw.setInt32(255 * 4, 17, true); raw.setInt32(256 * 4, 0x40000063, true);
  const stack = nativeStackStorage(allocate(0xa4));
  stack.words = allocate(128); stack.field90 = 0; stack.field98 = 0; stack.field84 = -1; stack.field94 = 32;
  actor.stackReset.secondaryStacks[0] = stack;
  const world = {}, api = createNativeLayeredActions(actor, world);
  const define = Object.defineProperty;
  let cells = 0;
  try {
    Object.defineProperty = (value, index, descriptor) => {
      if (Array.isArray(value) && value.length === 257 && typeof index === 'number') cells++;
      return define(value, index, descriptor);
    };
    api.pushLayeredAction(0, 1, 1, 0, 8);
  } finally { Object.defineProperty = define; }
  assert.deepEqual(stack.words.slice(0, stack.field90), [0x4000003e, 8, 0, 17]);
  assert.equal(cells, 0);
  world.pushLayeredScript = (_, words, offset) => {
    assert.equal(offset, 255);
    assert.equal(words[offset], 17);
    assert.equal(words, nativeStackWords(source));
    words[offset] = -31;
  };
  api.pushLayeredAction(0, 1, 1, 0, 8);
  assert.equal(raw.getInt32(255 * 4, true), -31);
  delete world.pushLayeredScript;
  api.pushLayeredAction(0, 1, 1, 0, 8);
  assert.equal(stack.words[stack.field90 - 1], -31);
});

test('heap-backed actions and neutral graph queue the real transition before the requested body', () => {
  const heap = createNativeRuntimeMemory({ allocateBytes: size => new Uint8Array(size).fill(0xa5) }), allocate = heap.hostServices.allocateNativePetConstruction;
  const actor = createNativeActorStorage(heap, allocate(0x4be4), 'pet'), s = actor.execution;
  Object.assign(s, { field33a4: 2, field33ec: 2, field33f0: 0, field3016: 2,
    field3022: 0, field3028: 0, field301e: -2, field301a: -3, flag3015: 0, field2dc0: 0 });
  s.field33a0 = allocate(64);
  const rows = nativeScriptActionRecords(s.field33a0);
  Object.assign(rows[0], { field4: 1, field8: 1, fieldc: 1, field18: -32768, field1a: 0, field1c: 0 });
  Object.assign(rows[1], { field4: 1, field8: 0, fieldc: 1, field1a: 0, field1c: 3 });
  s.field33c8 = allocate(16); nativeStackWords(s.field33c8).splice(0, 4, 0, 1, 0, 0);
  s.field33c4 = allocate(24);
  nativeStackWords(s.field33c4).splice(0, 6, 3, 70, 0x40000063, 3, 80, 0x40000063);
  s.field33f4 = allocate(600); nativeStackWords(s.field33f4).fill(9);
  const stack = nativeStackStorage(allocate(0xa4));
  stack.words = allocate(256); stack.field90 = 0; stack.field98 = 0;
  stack.field94 = 64; stack.field84 = -1; actor.stackReset.activeStack = stack;
  const world = {
    getPrimaryActionWords: (_, source) => nativeStackWords(source),
    pushTransitionToNeutralPos: (_, target) => createNativeActionTransitions(actor, world).pushTransitionToNeutralPos(target),
    virtualPushStoredAction: (_, ...args) => createNativeStoredActions(actor, world).pushStoredAction(...args),
  };
  const api = createNativeStoredActions(actor, world);
  assert.equal(api.getNumDialogElements(0), -32768);
  assert.equal(api.pushStoredAction(0, 0, 0), 0);
  assert.deepEqual(stack.words.slice(0, stack.field90), [
    0x40000002, 1, 80, 0x40000003, 0x40000001,
    0x40000002, 0, 70, 0x40000003, 0x40000001,
  ]);
  assert.equal(s.field2dc0, 1); assert.equal(s.field3028, 1);
  assert.equal(actor.stackReset.neutralGraph, undefined);
  // A later native graph pointer replacement is observed; no mirrored graph.
  const replacement = allocate(16); nativeStackWords(replacement).fill(0);
  nativeStackWords(replacement)[1] = 17; s.field33c8 = replacement;
  const path = [-1, -1, -1, -1, -1];
  assert.equal(createNativeActionTransitions(actor, world).buildTransition(path, 0, 1), true);
  assert.deepEqual(path, [17, -1, -1, -1, -1]);
});

test('action views preserve signed short fields, raw mutation and allocation lifetime', () => {
  const heap = createNativeRuntimeMemory({ allocateBytes: size => new Uint8Array(size).fill(0xa5) }), raw = heap.hostServices.allocateNativePetConstruction(32);
  const rows = nativeScriptActionRecords(raw), bytes = heap.bytes(raw), data = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  data.setInt16(26, -32768, true); data.setInt32(8, 19, true);
  assert.equal(rows[0].field1a, -32768); assert.equal(rows[0].field8, 19);
  rows[0].field18 = -7; assert.equal(data.getInt16(24, true), -7);
  heap.hostServices.freeNativePetConstruction(raw);
  assert.throws(() => rows[0].field8, /freed|live|allocation/i);
  assert.throws(() => nativeScriptActionRecords(raw), /freed|live|allocation/i);
});

test('actionStart reads the low WORD without discarding the loaded DWORD upper bytes', () => {
  const heap = createNativeRuntimeMemory({ allocateBytes: size => new Uint8Array(size).fill(0xa5) }), allocate = heap.hostServices.allocateNativePetConstruction;
  const actor = createNativeActorStorage(heap, allocate(0x4be4), 'pet'), s = actor.execution;
  Object.assign(s, { field33a4: 1, field301e: -1, field1d8: 0, flag2d60: 0 });
  s.field33a0 = allocate(32);
  const row = nativeScriptActionRecords(s.field33a0)[0];
  Object.assign(row, { field10: 0x1234fffe, field8: 7, field16: 3 });
  assert.equal(nativeScriptActionWord(row, 0x10), -2);
  const stack = nativeStackStorage(allocate(0xa4));
  stack.words = allocate(12);
  stack.words.splice(0, 3, 0x40000002, 0, 42);
  stack.field90 = 3; stack.field98 = 0; s.field3418 = stack;
  const result = createNativeStackCommandStep(actor, { enablePrimaryActions: true }).stepCommands();
  assert.equal(result.frame, 42);
  assert.equal(s.flag3014, 1);
  assert.equal(s.field302c, 7);
  assert.equal(row.field10, 0x1234fffe);
});

test("neutral transitions follow raw graph changes and pointer replacements between successive reads", () => {
  const heap = createNativeRuntimeMemory({ allocateBytes: size => new Uint8Array(size) });
  const allocate = heap.hostServices.allocateNativePetConstruction;
  const actor = createNativeActorStorage(heap, allocate(0x4be4), "pet"), s = actor.execution;
  const first = allocate(16), second = allocate(16);
  const write = (raw, value) => new DataView(raw.buffer, raw.byteOffset).setInt32(4, value, true);
  s.field33ec = 2;
  s.field33c8 = first;
  const transitions = createNativeActionTransitions(actor, {});
  const output = [0, 0, 0, 0, 0];
  const read = () => {
    assert.equal(transitions.buildTransition(output, 0, 1), true);
    return output[0];
  };
  write(first, -3);
  assert.equal(read(), -3);
  write(first, 7);
  assert.equal(read(), 7);
  write(second, 16);
  s.field33c8 = second;
  assert.equal(read(), 16);
  const bytes = heap.bytes;
  let calls = 0;
  heap.bytes = (...args) => {
    if (args[0] === second && args[1] === 4 && args[2] === 4 && ++calls === 2) write(second, 21);
    return bytes(...args);
  };
  try { assert.equal(read(), 21); } finally { heap.bytes = bytes; }
  assert.equal(calls, 2);
  s.field33c8 = allocate(4);
  assert.throws(read, /exceed neutral graph physical bounds/);
  s.field33c8 = allocate(6);
  assert.throws(read, /aligned DWORD backing/);
  s.field33c8 = first;
  assert.equal(read(), 7);
  heap.hostServices.freeNativePetConstruction(first);
  assert.throws(read, /allocation that has not been freed/);
});
