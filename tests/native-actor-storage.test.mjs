import test from "node:test";
import assert from "node:assert/strict";
import { createNativeRuntimeMemory } from "../web/native-runtime-memory.js";
import { createNativeActorStorage, nativeActorDwords } from "../web/native-actor-storage.js";
import { createNativeAlpoConstruction } from "../web/native-alpo-construction.js";
import { createNativeScriptSpriteConstruction } from "../web/native-script-sprite-construction.js";
import { createNativeSpriteConstruction } from "../web/native-sprite-construction.js";
import { createNativeFudgerControls } from "../web/native-fudger-controls.js";
import { createNativePetConstruction } from "../web/native-pet-construction.js";

function fixture(kind, size) {
  const allocations = [];
  const memory = createNativeRuntimeMemory({ allocateBytes(size) {
    const raw = new Uint8Array(size).fill(0xa5); allocations.push(raw); return raw;
  } });
  const world = memory.hostServices, raw = world.allocateNativePetConstruction(size);
  const actor = createNativeActorStorage(memory, raw, kind);
  return { memory, world, raw, actor, allocations, data: new DataView(raw.buffer) };
}

test("actual Sprite, ScriptSprite and Alpo constructors use one size-agnostic byte allocator", () => {
  for (const [kind, size, factory, table] of [["sprite", 0x1d8, createNativeSpriteConstruction, 0x5ab3bc],
    ["script", 0x343c, createNativeScriptSpriteConstruction, 0x5aa794],
    ["alpo", 0x3c6c, createNativeAlpoConstruction, 0x5b5510]]) {
    const f = fixture(kind, size);
    assert.equal(factory(f.actor, f.world).construct(1), f.actor);
    assert.equal(f.actor.execution.field0.address, table);
    assert.equal(f.data.getUint32(0, true), table);
    assert.equal(f.memory.owner(f.actor), f.raw);
    assert.ok(f.allocations.every(raw => raw instanceof Uint8Array));
    assert.equal(f.raw[0x13e], 0xa5, "unwritten Sprite padding survives");
    if (kind !== "sprite") {
      const retained = f.actor.execution.field3168;
      assert.equal(f.memory.owner(retained).length, 0x1c);
      assert.equal(retained.fieldc.field4, retained.fieldc);
      assert.equal(retained.fieldc.field8, retained.fieldc);
      assert.equal(retained.fieldc.fieldc, null);
      assert.equal(f.memory.readPointer(f.raw, 0x3168), retained);
    }
    if (kind === "alpo") {
      assert.deepEqual([...nativeActorDwords(f.actor.execution.field3c18)], Array(20).fill(0));
      assert.ok(nativeActorDwords(f.actor.execution.field3ba0).every(word => word === (0xa5a5a5a5 | 0)));
      assert.equal(f.raw[0x3439], 0); assert.equal(f.raw[0x343a], 0xa5);
      assert.equal(f.raw[0x354c], 0); assert.equal(f.raw[0x354d], 0xa5);
      assert.equal(f.data.getInt16(0x3694, true), -1);
      assert.ok(f.raw.subarray(0x3696, 0x3796).every(byte => byte === 0));
    }
  }
});

test("Fudgers, reference links and action-stack aliases observe the same raw bytes", () => {
  const f = fixture("alpo", 0x3c6c); createNativeAlpoConstruction(f.actor, f.world).construct(1);
  createNativeFudgerControls(f.actor, f.world).setFudgerNow(0x1e0, -123);
  assert.equal(f.data.getInt32(0x200, true), -123);
  assert.equal(f.actor.execution.field200, -123);
  assert.equal(f.raw[0x1e4], 1); assert.equal(f.raw[0x1e5], 0xa5);
  assert.equal(f.actor.fudgers["0x1e0"].fieldb0, 0x9999999a);
  f.data.setInt32(0x200, 456, true); assert.equal(f.actor.fudgers["0x1e0"].field20, 456);
  const target = {};
  f.actor.stackReset.stackSlots[2] = target;
  assert.equal(f.actor.execution.field3408, target);
  assert.equal(f.memory.readPointer(f.raw, 0x3408), target);
  f.actor.execution.field3408 = null; assert.equal(f.actor.stackReset.stackSlots[2], null);
  f.actor.execution.field3b58.fieldc = target;
  assert.equal(f.actor.execution.field3b64, target);
  assert.equal(f.memory.readPointer(f.raw, 0x3b64), target);
});

test("view creation preserves allocation bytes and caller-owned root identity", () => {
  const f = fixture("utility", 0x3c6c);
  assert.ok(f.raw.every(value => value === 0xa5));
  assert.equal(createNativeActorStorage(f.memory, f.raw, "utility"), f.actor);
  assert.equal(f.actor.execution.field3694, -23131);
  f.world.freeNativePetConstruction(f.actor);
  assert.equal(f.memory.diagnostics().heapAllocations, 0);
  assert.throws(() => f.actor.execution.field3694, /freed/);
  assert.throws(() => f.world.freeNativePetConstruction(f.raw), /freed/);
});

test("fresh projections decode copied pointer bytes before any constructor writes", () => {
  const f = fixture("pet", 0x4be4), target = {};
  const raw = f.world.allocateNativePetConstruction(0x4be4);
  for (const offset of [0x20, 0x130, 0x3168, 0x33f8, 0x3540, 0x3b64, 0x3d48, 0x4adc]) {
    f.memory.writePointer(f.raw, offset, target);
  }
  raw.set(f.raw);
  const copy = createNativeActorStorage(f.memory, raw, "pet");
  for (const offset of [0x20, 0x130, 0x3168, 0x33f8, 0x3540, 0x3b64, 0x3d48, 0x4adc]) {
    assert.equal(copy.execution[`field${offset.toString(16)}`], target);
  }
  assert.equal(copy.execution.field4ad0.fieldc, target);
  new DataView(raw.buffer).setUint32(0x4adc, 0, true);
  assert.equal(copy.execution.field4ad0.fieldc, null);
});

test("real outer PetSprite preserves raw initialization before its reached PetzInfo constructor", () => {
  const f = fixture("pet", 0x4be4), boundary = new Error("PetzInfo backing provider");
  Object.assign(f.world, {
    nextUnixTime: () => 123, nextRandom: () => 20, getNativeNullSprite: () => null,
    constructNativePetzInfo(allocation) {
      assert.equal(allocation.byteLength, 0x5bc88); throw boundary;
    },
  });
  assert.throws(() => createNativePetConstruction(f.actor, f.world).construct(1), error => error === boundary);
  assert.equal(f.data.getUint32(0, true), 0x5b7e28);
  assert.equal(f.data.getUint32(0x3d00, true), 0x5b7dc0);
  assert.equal(f.data.getInt32(0x3d08, true), 0xa5a5a5a5 | 0, "requested state remains allocator bytes");
  assert.equal(f.data.getInt32(0x3d34, true), 0xa5a5a5a5 | 0, "timestamp remains allocator bytes");
  assert.equal(f.raw[0x3e14], 0);
  assert.equal(f.data.getInt16(0x3e16, true), -1);
  assert.equal(f.memory.readPointer(f.raw, 0x4adc), null);
  assert.equal(f.actor.execution.field2c.byteOffset, f.raw.byteOffset + 0x2c);
});
