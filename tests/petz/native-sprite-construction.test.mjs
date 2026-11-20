import test from "node:test";
import assert from "node:assert/strict";
import {
  createNativeSpriteConstruction, NATIVE_SPRITE_CONSTRUCTION_VTABLES as T,
  NATIVE_SPRITE_VBTABLE,
} from "../../web/petz/native-sprite-construction.js";
import {
  createNativeScriptSpriteConstruction, NATIVE_SCRIPT_SPRITE_CONSTRUCTION_VTABLES as S,
  NATIVE_SCRIPT_SPRITE_VBTABLE,
} from "../../web/petz/native-script-sprite-construction.js";

function fixture() {
  const events = [], allocations = [], writes = [];
  const execution = new Proxy({}, {
    set(target, property, value) {
      writes.push([property, value]);
      target[property] = value;
      return true;
    },
  });
  const actor = { execution, fudgers: {}, stackReset: {} };
  const world = {
    allocateNativePetConstruction(size) {
      assert.equal(this, world);
      events.push(size);
      const allocation = new Array(size / 4).fill(0x12345678);
      allocations.push(allocation);
      return allocation;
    },
    freeNativePetConstruction() { assert.fail("constructor must not free"); },
    nextRandom() { assert.fail("constructor must not draw RNG"); },
    nextUnixTime() { assert.fail("constructor must not sample time"); },
  };
  return { actor, state: execution, world, events, allocations, writes,
    api: createNativeSpriteConstruction(actor, world) };
}

test("standalone constructor retains ABI and all four allocation identities", () => {
  const f = fixture(), { execution, fudgers, stackReset } = f.actor;
  assert.equal(f.api.construct(1), f.actor);
  assert.equal(f.actor.execution, execution);
  assert.equal(f.actor.fudgers, fudgers);
  assert.equal(f.actor.stackReset, stackReset);
  assert.equal(f.state.field0, T.root);
  assert.equal(f.actor.field130, NATIVE_SPRITE_VBTABLE);
  assert.deepEqual(f.events, [800, 200, 800, 200]);
  for (const [index, offset] of [0x160, 0x16c, 0x194, 0x1a0].entries()) {
    assert.equal(f.state[`field${offset.toString(16)}`], f.allocations[index]);
    assert.equal(f.state[`field${(offset + 4).toString(16)}`], 0);
    assert.equal(f.state[`field${(offset + 8).toString(16)}`], 50);
    assert.ok(f.allocations[index].every(value => value === 0x12345678));
  }
  const head = f.state.field1cc;
  assert.equal(head.field0, T.head);
  assert.equal(head.field4, head);
  assert.equal(head.field8, head);
  assert.equal(f.state.field1d0, head);
  assert.equal(f.state.field1d4, head);
  const marker = {};
  f.state.field1d0 = marker;
  assert.equal(head.field4, marker);
  head.field8 = marker;
  assert.equal(f.state.field1d4, marker);
  f.actor.field130 = marker;
  assert.equal(f.state.field130, marker);
  f.state.field130 = NATIVE_SPRITE_VBTABLE;
  assert.equal(f.actor.field130, NATIVE_SPRITE_VBTABLE);
});

test("exact native flat store order includes base vtables, vector stores, reverse clears", () => {
  const f = fixture(), head = { field4: "next", field8: "prev" };
  f.state.field130 = { field4: 0x3300 };
  f.state.field3430 = head;
  f.writes.length = 0;
  f.api.construct(0);
  const expected = [
    ["field0", T.baseRoot], ["field4", 0], ["field0", T.base], ["flag18", 0],
    ...[0x1c, 0x20, 0x28, 0x24].map(n => [`field${n.toString(16)}`, 0]),
    ["flag2c", 0], ["fieldc", 0], ["field10", 0], ["flag14", 0], ["field8", 100],
  ];
  for (const [index, base] of [0x160, 0x194].entries()) {
    for (const [j, offset] of [base, base + 12].entries()) {
      expected.push([`field${(offset + 8).toString(16)}`, 50],
        [`field${offset.toString(16)}`, null], [`field${(offset + 4).toString(16)}`, 0],
        [`field${offset.toString(16)}`, f.allocations[index * 2 + j]]);
    }
    for (const [offset, value] of [[0x18, 2000], [0x2c, 0], [0x30, -1]]) {
      expected.push([`field${(base + offset).toString(16)}`, value]);
    }
  }
  expected.push(["field0", T.root], ["flag136", 0], ["flag137", 0], ["field138", 0],
    ["flag13c", 0], ["flag13d", 1]);
  for (const offset of [0x150, 0x154, 0x158, 0x15c, 0x140, 0x144, 0x148, 0x14c,
    0x198, 0x1a4, 0x1b0, 0x1b4, 0x1b8, 0x1bc,
    0x164, 0x170, 0x17c, 0x180, 0x184, 0x188]) {
    expected.push([`field${offset.toString(16)}`, 0]);
  }
  expected.push(["flag1c8", 0], ["flag134", 0], ["flag135", 0]);
  assert.deepEqual(f.writes, expected);
  assert.deepEqual(head, { field0: T.head, field4: "next", field8: "prev" });
});

test("base/vectors are visible in exact allocation order, before final vtable and clears", () => {
  const f = fixture(), originalAllocate = f.world.allocateNativePetConstruction;
  const snapshots = [];
  f.world.allocateNativePetConstruction = function(size) {
    snapshots.push({ ...f.state });
    return originalAllocate.call(this, size);
  };
  f.api.construct(1);
  for (const [index, offset] of [0x160, 0x16c, 0x194, 0x1a0].entries()) {
    const s = snapshots[index];
    assert.equal(s.field0, T.base);
    assert.equal(s.field8, 100);
    assert.equal(s[`field${offset.toString(16)}`], null);
    assert.equal(s[`field${(offset + 4).toString(16)}`], 0);
    assert.equal(s[`field${(offset + 8).toString(16)}`], 50);
    assert.equal(s.flag136, undefined);
    assert.equal(s.field17c, undefined);
    assert.equal(s.field1b0, undefined);
  }
  assert.equal(snapshots[1].field178, undefined);
  assert.equal(snapshots[2].field178, 2000);
  assert.equal(snapshots[3].field1ac, undefined);
});

test("derived vbtable/head identity and unrelated bytes or members survive", () => {
  const f = fixture(), vbtable = { field4: 0x3b30 };
  const next = {}, prev = {}, head = { field4: next, field8: prev, fieldc: "resource" };
  f.actor.field130 = vbtable;
  Object.assign(f.state, {
    field3c60: head, field3434: { address: 0x5b5820 }, field1cc: "not a head",
    field18: 99, flag19: 7, flag15: 8, field2c: 45, flag2d: 77,
    field30: 123, field12c: 789, field134: 42, flag13e: 12, field1c8: 300,
  });
  const preserved = { ...f.state };
  f.api.construct(0);
  assert.equal(f.actor.field130, vbtable);
  for (const [key, value] of Object.entries(preserved)) assert.equal(f.state[key], value);
  assert.deepEqual(head, { field0: T.head, field4: next, field8: prev, fieldc: "resource" });
  assert.equal(f.state.flag18, 0);
  assert.equal(f.state.flag134, 0);
  assert.equal(f.state.flag1c8, 0);
});

test("all nonzero DWORD flags construct the virtual base; invalid flags never mutate", () => {
  for (const value of [-0x80000000, -1, 2, 0xffffffff]) {
    const f = fixture();
    f.api.construct(value);
    assert.equal(f.state.field130, NATIVE_SPRITE_VBTABLE);
    assert.equal(f.state.field1cc.field4, f.state.field1cc);
  }
  for (const value of [undefined, null, true, 0.5, NaN, 0x100000000, -0x80000001]) {
    const f = fixture();
    assert.throws(() => f.api.construct(value), /virtual-base flag DWORD/);
    assert.deepEqual(f.writes, []);
    assert.deepEqual(f.events, []);
  }
});

test("null allocations are retained, and the actual RET helper never frees live elements", () => {
  const f = fixture();
  f.world.allocateNativePetConstruction = size => {
    f.events.push(size);
    if (f.events.length === 4) {
      f.state.field164 = 7;
      f.state.field170 = -1;
      f.state.field198 = 19;
    }
    return null;
  };
  f.api.construct(1);
  assert.deepEqual(f.events, [800, 200, 800, 200]);
  for (const offset of [0x160, 0x16c, 0x194, 0x1a0]) {
    assert.equal(f.state[`field${offset.toString(16)}`], null);
    assert.equal(f.state[`field${(offset + 4).toString(16)}`], 0);
  }
});

test("failed allocation preserves reached stores and does not fabricate cleanup", () => {
  for (const bad of [undefined, 0, 12, "pointer", Promise.resolve({})]) {
    const f = fixture();
    f.world.allocateNativePetConstruction = () => bad;
    assert.throws(() => f.api.construct(1), /allocation object|synchronous allocate/);
    assert.equal(f.state.field0, T.base);
    assert.equal(f.state.field1cc.field0, T.linkHead);
    assert.equal(f.state.field168, 50);
    assert.equal(f.state.field160, null);
    assert.equal(f.state.field164, 0);
    assert.equal(f.state.field16c, undefined);
    assert.equal(f.state.flag134, undefined);
  }
  const f = fixture();
  delete f.world.allocateNativePetConstruction;
  assert.throws(() => f.api.construct(1), /requires allocateNativePetConstruction/);
  assert.equal(f.state.field8, 100);
});

test("derived table is checked only after allocations/root store; signed offsets are honored", () => {
  for (const vbtable of [undefined, null, { field4: 1.5 }, { field4: 0x80000000 }]) {
    const f = fixture();
    f.state.field130 = vbtable;
    assert.throws(() => f.api.construct(0), /virtual-base/);
    assert.deepEqual(f.events, [800, 200, 800, 200]);
    assert.equal(f.state.field0, T.root);
    assert.equal(f.state.field1c4, -1);
    assert.equal(f.state.flag136, undefined);
  }
  const f = fixture(), head = {};
  f.state.field130 = { field4: -0x100 };
  f.state.field30 = head;
  f.api.construct(0);
  assert.equal(head.field0, T.head);
});

test("mismatched existing vbtable aliases reject before native stores", () => {
  const f = fixture();
  f.actor.field130 = { field4: 0x3300 };
  f.state.field130 = { field4: 0x3300 };
  f.writes.length = 0;
  assert.throws(() => f.api.construct(0), /one shared field130/);
  assert.deepEqual(f.writes, []);
  assert.deepEqual(f.events, []);
});

test("RET helper still loads count before pointer and clears second history first", () => {
  const f = fixture(), reads = [];
  const target = f.state, watched = new Set([
    "field198", "field194", "field1a4", "field1a0",
    "field164", "field160", "field170", "field16c",
  ]);
  let clearing = false;
  f.actor.execution = new Proxy(target, {
    get(object, property) {
      if (clearing && watched.has(property)) reads.push(property);
      return object[property];
    },
    set(object, property, value) {
      if (property === "field0" && value === T.root) clearing = true;
      object[property] = value;
      return true;
    },
  });
  f.api.construct(1);
  assert.deepEqual(reads, [
    "field198", "field194", "field1a4", "field1a0",
    "field164", "field160", "field170", "field16c",
  ]);
});

test("root vtable store uses the previously captured derived vbtable", () => {
  const f = fixture(), firstHead = {}, otherHead = {};
  f.state.field130 = { field4: 0x3300 };
  f.state.field3430 = firstHead;
  f.state.field3c60 = otherHead;
  let root;
  Object.defineProperty(f.state, "field0", {
    get: () => root,
    set: value => {
      root = value;
      if (value === T.root) f.state.field130 = { field4: 0x3b30 };
    },
    configurable: true,
  });
  f.api.construct(0);
  assert.equal(firstHead.field0, T.head);
  assert.equal(otherHead.field0, undefined);
});

test("ScriptSprite can use the real Sprite default without new consumers or identity loss", () => {
  const f = fixture(), { execution, fudgers, stackReset } = f.actor;
  f.world.constructNativeSprite = function(actor, flag) {
    assert.equal(this, f.world);
    assert.equal(actor, f.actor);
    assert.equal(flag, 0);
    return createNativeSpriteConstruction(actor, this).construct(flag);
  };
  f.world.allocateNativePetConstruction = function(size) {
    assert.equal(this, f.world);
    f.events.push(size);
    return size === 28 ? {} : new Array(size / 4).fill(0x12345678);
  };
  assert.equal(createNativeScriptSpriteConstruction(f.actor, f.world).construct(1), f.actor);
  assert.deepEqual(f.events, [800, 200, 800, 200, 28, 0, 28, 0, 0, 0, 0, 0, 0, 0, 0]);
  assert.equal(f.actor.execution, execution);
  assert.equal(f.actor.fudgers, fudgers);
  assert.equal(f.actor.stackReset, stackReset);
  assert.equal(f.state.field130, NATIVE_SCRIPT_SPRITE_VBTABLE);
  assert.equal(f.state.field0, S.root);
  assert.equal(f.state.field3430.field0, S.head);
  assert.equal(f.state.field3430.field4, f.state.field3430);
  assert.equal(f.state.field3434, f.state.field3430);
  assert.equal(f.state.field1cc, undefined);
  assert.equal(f.state.field8, 100);
  assert.equal(f.state.field178, 2000);
  assert.equal(Object.keys(fudgers).length, 59);
});
