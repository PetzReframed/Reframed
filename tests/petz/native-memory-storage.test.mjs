import test from "node:test";
import assert from "node:assert/strict";
import { createNativeRuntimeMemory } from "../../web/shared/native-runtime-memory.js";
import { nativeMemoryStorage } from "../../web/petz/native-memory-storage.js";
import { createNativeRawMemory } from "../../web/petz/native-raw-memory.js";
import { createNativeTextureStorage, createNativeTextureOwnership } from "../../web/petz/native-texture-ownership.js";
import { createNativeLnzClothingConstruction, createNativeLnzClothingRecordStorage,
  nativeLnzClothingPointerView, nativeLnzClothingPointerOwner } from "../../web/petz/native-lnz-clothing-construction.js";

const setup = () => createNativeRuntimeMemory({ allocateBytes: size => new Uint8Array(size).fill(0xa5) });

test("XMemory constructor aliases its original allocation and preserves unnamed padding", () => {
  const heap = setup(), world = { ...heap.hostServices, getShlGlobals: () => null };
  const raw = world.allocateNativePetConstruction(32), data = new DataView(raw.buffer);
  assert.equal(nativeMemoryStorage(raw), raw);
  assert.ok(raw.every(byte => byte === 0xa5));
  const library = {}, ops = createNativeRawMemory({ ...world, getRawMemoryLibrary: () => library });
  assert.equal(ops.construct(raw, {}), raw);
  assert.equal(data.getUint32(0, true), 0x5a8bac);
  assert.deepEqual([...raw.subarray(0x11, 0x14)], [0xa5, 0xa5, 0xa5]);
  assert.equal(heap.readPointer(raw, 28), library);
  data.setInt32(20, 37, true); assert.equal(raw.field14, 37);
  assert.equal(heap.resolvePointer(raw.pointerToken), raw);
  ops.allocate(raw, 9, 1);
  const bytes = ops.lock(raw, 0, 0);
  assert.equal(heap.readPointer(raw, 4), bytes);
  assert.ok(bytes.every(byte => byte === 0));
  assert.equal(data.getInt32(12, true), 1);
  ops.free(raw); world.freeNativePetConstruction(raw);
  assert.equal(heap.diagnostics().allocatedBytes, 0);
  assert.throws(() => raw.field14, /freed/);
});

test("clothing vector growth retains record bytes and nested pointer ownership in a generic heap", () => {
  const heap = setup(), world = heap.hostServices, api = createNativeLnzClothingConstruction(world);
  const raw = world.allocateNativePetConstruction(0x110);
  const row = createNativeLnzClothingRecordStorage(raw, "flat");
  api.initializeRecord(row, "flat");
  const part = api.appendVector(row, 0xe0, "part"); part.field0 = 17;
  const paint = api.appendVector(part, 0x24, "paint"); paint.field18 = 83;
  assert.equal(new DataView(row.fielde0.buffer).getInt32(0, true), 17);
  assert.equal(heap.readPointer(row.fielde0, 0x24), part.field24);
  api.appendVector(row, 0xe0, "part");
  const moved = api.vectorEntry(row, 0xe0, "part", 0);
  assert.equal(moved.field0, 17);
  assert.equal(api.vectorEntry(moved, 0x24, "paint", 0).field18, 83);
  api.destroyRecord(row, "flat"); world.freeNativePetConstruction(raw);
  assert.equal(heap.diagnostics().heapAllocations, 0);
});

test("clothing texture slots share pointer bytes without treating record payload as pointers", () => {
  const heap = setup(), raw = heap.hostServices.allocateNativePetConstruction(8);
  const words = nativeLnzClothingPointerView(raw), texture = {};
  words[0] = texture; words[1] = null;
  assert.equal(heap.readPointer(raw, 0), texture);
  raw.copyWithin(4, 0, 4); assert.equal(words[1], texture);
  assert.equal(nativeLnzClothingPointerOwner(words), raw);
  heap.hostServices.freeNativePetConstruction(raw);
});

test("owning texture copies use the generic heap and keep embedded links in their original bytes", () => {
  const heap = setup(), world = heap.hostServices;
  const sourceRaw = world.allocateNativePetConstruction(0x144), source = createNativeTextureStorage(sourceRaw);
  source.field124 = null; source.field134 = null;
  const slotsRaw = world.allocateNativePetConstruction(4), slots = heap.pointerWords(slotsRaw);
  slots[0] = null;
  const textures = createNativeTextureOwnership(world);
  textures.copySlot(slots, 0, [source], 0);
  const copy = slots[0], raw = heap.owner(copy);
  assert.notEqual(raw, sourceRaw);
  assert.equal(createNativeTextureStorage(raw), copy);
  assert.deepEqual([...copy.field4], [...source.field4]);
  assert.equal(heap.readPointer(raw, 0x12c), copy.field128);
  assert.equal(heap.readPointer(raw, 0x130), copy.field128);
  assert.equal(heap.readPointer(raw, 0x134), null);
  assert.equal(heap.owner(copy.field128), raw);
  textures.clearSlot(slots, 0); assert.equal(slots[0], null);
  world.freeNativePetConstruction(sourceRaw); world.freeNativePetConstruction(slotsRaw);
  assert.equal(heap.diagnostics().allocatedBytes, 0);
});

test("freed clothing and texture projections reject scalar and byte-range access", () => {
  const heap = setup(), host = heap.hostServices;
  const rowRaw = host.allocateNativePetConstruction(0x110);
  const row = createNativeLnzClothingRecordStorage(rowRaw, "flat");
  const textureRaw = host.allocateNativePetConstruction(0x144);
  const texture = createNativeTextureStorage(textureRaw);
  host.freeNativePetConstruction(rowRaw); host.freeNativePetConstruction(textureRaw);
  for (const read of [() => row.field4, () => row.field8, () => texture.field8, () => texture.field4, () => texture.field18]) {
    assert.throws(read, /freed/);
  }
  assert.throws(() => { row.field4 = 1; }, /freed/);
  assert.throws(() => { texture.field8 = 1; }, /freed/);
});

test("XMemory scalar fields read and write the bytes each access returns", () => {
  const heap = setup(), host = heap.hostServices, raw = host.allocateNativePetConstruction(32), other = host.allocateNativePetConstruction(32);
  const bytes = heap.bytes;let target = raw, calls = 0;
  heap.bytes = function (value, ...rest) { calls++; return bytes.call(this, value === raw && !rest.length ? target : value, ...rest); };
  nativeMemoryStorage(raw); calls = 0;
  raw.field8 = 5; raw.field10 = 7; target = other; raw.field8 = -6;
  const values = [raw.field8, raw.field10]; target = raw; values.push(raw.field8, raw.field10);
  target = host.allocateNativePetConstruction(32).subarray(0, 32); values.push(raw.fieldc);
  assert.deepEqual(values, [-6, 0xa5, 5, 7, -0x5a5a5a5b]);
  assert.equal(calls, 8, "bytes() is consulted on every access");
  assert.deepEqual([new DataView(raw.buffer).getInt32(8, true), new DataView(other.buffer).getInt32(8, true)], [5, -6]);
  host.freeNativePetConstruction(raw); target = raw;
  assert.throws(() => raw.field8, /freed/); assert.throws(() => { raw.field10 = 1; }, /freed/);
});
