import test from "node:test";
import assert from "node:assert/strict";
import { createNativeRuntimeMemory } from "../../web/shared/native-runtime-memory.js";
import { createNativeActorStorage } from "../../web/petz/native-actor-storage.js";
import { createNativeAlpoConstruction } from "../../web/petz/native-alpo-construction.js";
import { createNativeAlpoInitialization } from "../../web/petz/native-alpo-initialization.js";
import { createNativeScriptQueue } from "../../web/petz/native-script-queue.js";
import { createNativeStackScheduling } from "../../web/petz/native-stack-scheduling.js";
import { nativeStackStorage, nativeStackWords, resolveNativeStack } from "../../web/petz/native-stack-storage.js";
import { nativeBallzDwords } from "../../web/petz/native-ballz-storage.js";

const setup = () => createNativeRuntimeMemory({ allocateBytes: size => new Uint8Array(size).fill(0xa5) });

test("pet word vectors share index accessors while keeping separate bytes and lifetimes", () => {
  const heap = setup(), allocate = heap.hostServices.allocateNativePetConstruction;
  const stack = allocate(64), ballz = allocate(64);
  const a = nativeStackWords(stack), b = nativeBallzDwords(ballz);
  const first = Object.getOwnPropertyDescriptor(a, 12), second = Object.getOwnPropertyDescriptor(b, 12);
  assert.equal(first.get, second.get);
  assert.equal(first.set, second.set);
  a[12] = -42; b[12] = 19;
  assert.equal(new DataView(stack.buffer, stack.byteOffset).getInt32(48, true), -42);
  assert.equal(new DataView(ballz.buffer, ballz.byteOffset).getInt32(48, true), 19);
  heap.hostServices.freeNativePetConstruction(stack);
  assert.throws(() => a[12], /freed/);
  assert.equal(b[12], 19);
  assert.deepEqual(structuredClone(b), b.slice());
});

test("stack projection preserves bytes, aliases saved tables and rejects stale word access", () => {
  const heap = setup(), raw = heap.hostServices.allocateNativePetConstruction(0xa4);
  assert.equal(nativeStackStorage(raw), raw); assert.ok(raw.every(byte => byte === 0xa5));
  const target = {}, data = new DataView(raw.buffer);
  raw.savedStates[3] = target;
  assert.equal(heap.readPointer(raw, 8 + 3 * 4), target);
  raw.savedPositions[4] = -23;
  assert.equal(data.getInt32(0x5c + 16, true), -23);
  assert.equal(resolveNativeStack({}, raw), raw);
  assert.equal(resolveNativeStack({ stacks: { old: target } }, "old"), target);
  const words = raw.savedPositions;
  heap.hostServices.freeNativePetConstruction(raw);
  assert.throws(() => words[4], /freed/);
});

test("real script internals construct byte-owned stacks and selectors consumed by native queue and scheduling", () => {
  const heap = setup(), world = { ...heap.hostServices, getShlGlobals: () => null, nextRandom: () => 43 };
  const raw = world.allocateNativePetConstruction(0x3c6c), actor = createNativeActorStorage(heap, raw, "alpo");
  createNativeAlpoConstruction(actor, world).construct(1);
  Object.assign(actor.execution, { field2d4c: 12, field2d50: 2, field2d54: 1 });
  createNativeAlpoInitialization(actor, world).initScriptInternals(undefined, undefined, undefined, null);
  const stack = actor.stackReset.activeStack;
  assert.ok(stack instanceof Uint8Array); assert.equal(actor.stackReset.stacks, undefined);
  assert.equal(heap.readPointer(raw, 0x3418), stack);
  assert.equal(heap.readPointer(raw, 0x3400), stack);
  assert.equal(stack.field94, 12); assert.equal(stack.field90, 0); assert.equal(stack.field98, 0);
  assert.equal(new DataView(stack.buffer).getUint32(0, true), 0x5ab464);
  assert.ok(stack.savedStates.every(value => value === null));
  assert.ok(stack.savedPositions.every(value => value === (0xa5a5a5a5 | 0)));
  assert.deepEqual(nativeStackWords(actor.execution.field33f4), Array(150).fill(10));
  const queue = createNativeScriptQueue(actor, world);
  queue.insertElement(stack, 31, 0); queue.insertElement(stack, 32, 1);
  const words = heap.readPointer(stack, 0x9c);
  assert.equal(new DataView(words.buffer, words.byteOffset).getInt32(0, true), 31);
  assert.equal(new DataView(words.buffer, words.byteOffset).getInt32(4, true), 32);
  assert.equal(createNativeStackScheduling(actor, world).getStackRemaining(), 2);
  stack.field98 = 1;
  assert.equal(createNativeStackScheduling(actor, world).getStackRemaining(), 1);
  stack.field90 = 0; stack.field98 = 0; actor.execution.field2dc0 = 0;
  queue.pushScript([0x40000033, 0x4000002f, 10, 12, 12], 1);
  assert.deepEqual(stack.words.slice(0, stack.field90), [11, 12]);
  assert.equal(actor.execution.field2dc0, 1);
  Object.assign(actor.execution, { field3028: 7, field302c: 8, field3030: 9 });
  createNativeStackScheduling(actor, world).pushStackList();
  assert.equal(actor.stackReset.activeStack, actor.stackReset.stackSlots[1]);
  assert.equal(heap.readPointer(raw, 0x3418), actor.stackReset.stackSlots[1]);
  assert.equal(stack.field88, 7); assert.equal(stack.field8c, 9);
});

test('stack cursor and count alias the same live scalar accessors after heap byte routing changes', () => {
  const heap = createNativeRuntimeMemory({allocateBytes: n => new Uint8Array(n)});
  const raw = heap.hostServices.allocateNativePetConstruction(0xa4);
  const stack = nativeStackStorage(raw), words = nativeStackWords(raw);
  stack.field90 = -7;
  assert.equal(words[0x90 / 4], -7);
  words[0x98 / 4] = 0xffffffff;
  assert.equal(stack.field98, -1);
  const originalBytes = heap.bytes, other = new Uint8Array(0xa4);
  const visits = [];
  heap.bytes = (value, offset, length) => {
    if (value === raw && length === 4) {
      visits.push(offset);
      return other.subarray(offset, offset + length);
    }
    return originalBytes(value, offset, length);
  };
  stack.field90 = 0x12345678;
  assert.equal(words[0x90 / 4], 0x12345678);
  assert.equal(stack.field98, 0);
  assert.deepEqual(visits, [0x90, 0x90, 0x98]);
  heap.bytes = originalBytes;
  assert.equal(stack.field90, -7);
  heap.hostServices.freeNativePetConstruction(raw);
  assert.throws(() => stack.field98, /freed/);
});
