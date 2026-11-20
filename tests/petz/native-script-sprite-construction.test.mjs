import test from "node:test";
import assert from "node:assert/strict";
import {
  createNativeScriptSpriteConstruction, NATIVE_SCRIPT_SPRITE_CONSTRUCTION_VTABLES as T,
  NATIVE_SCRIPT_SPRITE_VBTABLE,
} from "../../web/petz/native-script-sprite-construction.js";
import {
  createNativeAlpoConstruction, NATIVE_ALPO_VBTABLE, NATIVE_ALPO_UPDATE_VBTABLE,
} from "../../web/petz/native-alpo-construction.js";
import { createNativeFudgerControls } from "../../web/petz/native-fudger-controls.js";
import { createNativeFudgerSetup } from "../../web/petz/native-fudger-setup.js";
import { createNativeFrameReference } from "../../web/petz/native-frame-reference.js";
import { NATIVE_REFERENCE_LINK_VTABLE } from "../../web/petz/native-reference-link.js";

function fixture() {
  const actor = { execution: {}, fudgers: {}, stackReset: {} };
  const events = [], allocations = [];
  const world = {
    constructNativeSprite(receiver, flag) {
      assert.equal(this, world);
      assert.equal(receiver, actor);
      assert.equal(flag, 0);
      events.push(["base", flag]);
    },
    allocateNativePetConstruction(bytes) {
      assert.equal(this, world);
      events.push(["allocate", bytes]);
      const allocation = bytes === 0x1c ? { untouched: 123 } : new Array(bytes / 4).fill(0x1234);
      allocations.push(allocation);
      return allocation;
    },
    freeNativePetConstruction(allocation) {
      assert.equal(this, world);
      events.push(["free", allocation]);
    },
    nextUnixTime() { assert.fail("ScriptSprite must not sample time"); },
    nextRandom() { assert.fail("ScriptSprite must not consume RNG"); },
    setEyesTarget() { assert.fail("constructor dispatch must use its own ScriptSprite vtable"); },
  };
  const api = createNativeScriptSpriteConstruction(actor, world);
  return { actor, state: actor.execution, world, api, events, allocations };
}

test("complete constructor returns actor and preserves exact allocation order and raw identities", () => {
  const f = fixture(), { execution, fudgers, stackReset } = f.actor;
  assert.equal(f.api.construct(1), f.actor);
  assert.equal(f.actor.execution, execution);
  assert.equal(f.actor.fudgers, fudgers);
  assert.equal(f.actor.stackReset, stackReset);
  assert.deepEqual(f.events, [["base", 0], ...[28, 0, 28, 0, 0, 0, 0, 0, 0, 0, 0].map(n => ["allocate", n])]);
  assert.equal(f.state.field0, T.root);
  assert.equal(f.actor.field130, NATIVE_SCRIPT_SPRITE_VBTABLE);
  const head = f.state.field3430;
  assert.equal(head.field0, T.head);
  assert.equal(head.field4, head);
  assert.equal(head.field8, head);
  assert.equal(f.state.field3434, head);
  assert.equal(f.state.field3438, head);
  assert.equal(f.state.field3168, f.allocations[0]);
  assert.equal(f.state.field329c, f.allocations[2]);
  for (const [index, offset] of [[4, 0x3390], [5, 0x33a0], [6, 0x33ac],
    [7, 0x33b8], [8, 0x33c8], [9, 0x33d4], [10, 0x33e0]]) {
    assert.equal(f.state[`field${offset.toString(16)}`], f.allocations[index]);
    assert.equal(f.state[`field${(offset + 4).toString(16)}`], 0);
    assert.equal(f.state[`field${(offset + 8).toString(16)}`], 0);
  }
});

test("all 59 Fudgers preserve padding/identity and work with existing controllers", () => {
  const f = fixture(), existing = { field24: 0xdead, fieldac: 0xbeef, untouched: 99 };
  f.actor.fudgers["0x1e0"] = existing;
  f.state.field204 = 0xdead;
  f.api.construct(1);
  assert.equal(f.actor.fudgers["0x1e0"], existing);
  assert.equal(Object.keys(f.actor.fudgers).length, 59);
  for (let i = 0; i < 59; i++) {
    const offset = 0x1e0 + i * 0xb8, fudger = f.actor.fudgers[`0x${offset.toString(16)}`];
    assert.equal(fudger.field14, -0x80000000);
    assert.equal(fudger.field18, 0x7ffffffe);
    assert.equal(fudger.field30, 0x7fffffff);
    assert.equal(fudger.field6c, -1);
    assert.equal(fudger.fieldb0, 0x9999999a);
    assert.equal(fudger.fieldb4, 0x3fc99999);
    assert.equal(fudger.fielda8, 147);
    assert.equal(fudger.field8, offset === 0x910 || offset === 0x9c8 ? 2 : 0);
  }
  assert.equal(existing.field24, 0xdead);
  assert.equal(existing.fieldac, 0xbeef);
  assert.equal(existing.untouched, 99);
  createNativeFudgerControls(f.actor, f.world).setFudgerNow(0x1e0, 32);
  assert.equal(f.state.field200, 32);
  assert.equal(f.state.flag1e4, 1);
  f.state.field210 = 123;
  createNativeFudgerSetup(f.actor, f.world).resetStackFudger(0x1e0);
  assert.equal(existing.field10, 123);
  assert.equal(f.state.field1e8, 2);
});

test("constructor never invents action stacks, selectors, or untouched scalar values", () => {
  const f = fixture();
  const marker = { marker: 1 };
  Object.assign(f.state, { field3418: "active", field33f4: marker, field3035: 91, field2d54: 5,
    field2df0: 44, field3014: 82, flag3015: 81 });
  f.actor.stackReset.stacks = { active: marker };
  const stacks = f.actor.stackReset.stacks;
  f.api.construct(1);
  assert.equal(f.actor.stackReset.stacks, stacks);
  assert.equal(f.actor.stackReset.activeStack, "active");
  assert.equal(f.actor.stackReset.selectorValues, marker);
  assert.equal(f.state.field2df0, 44);
  assert.equal(f.state.field2d54, 5);
  assert.equal(f.state.field3035, 91);
  assert.equal(f.state.field3014, 82);
  assert.equal(f.state.flag3015, 81);
  assert.deepEqual(f.actor.stackReset.stackSlots, new Array(6).fill(null));
  assert.deepEqual(f.actor.stackReset.secondaryStacks, new Array(5).fill(null));
  const empty = fixture();
  empty.api.construct(1);
  assert.equal(empty.actor.stackReset.activeStack, undefined);
  assert.equal(empty.actor.stackReset.selectorValues, undefined);
  assert.equal(empty.actor.stackReset.stacks, undefined);
});

test("action, stack, reference and vbtable aliases remain live in both directions", () => {
  const f = fixture();
  f.api.construct(1);
  const data = f.actor.stackReset, action = [], table = { field4: 0x3300 }, target = {};
  assert.equal(data.normalActions, f.state.field33a0);
  assert.equal(data.specialActions, f.state.field33ac);
  data.normalActions = action;
  assert.equal(f.state.field33a0, action);
  f.state.field3404 = "stack";
  assert.equal(data.stackSlots[1], "stack");
  data.secondaryStacks[4] = "layer";
  assert.equal(f.state.field342c, "layer");
  data.activeStack = "stack";
  assert.equal(f.state.field3418, "stack");
  f.state.field33f4 = action;
  assert.equal(data.selectorValues, action);
  f.actor.field130 = table;
  assert.equal(f.state.field130, table);
  f.state.field330c = target;
  assert.equal(f.state.field3300.fieldc, target);
  f.state.field3300.fieldc = null;
  assert.equal(f.state.field330c, null);
});

test("raw BallStates retain owners and clear all 77 DWORDs twice without freeing", () => {
  const f = fixture();
  f.api.construct(1);
  for (const offset of [0x3084, 0x31b8]) {
    for (let i = 0; i < 0x134; i += 4) {
      const word = f.state[`field${(offset + i).toString(16)}`];
      if (i === 0xe4) {
        assert.equal(word.untouched, 123);
        assert.equal(word.field4, 0);
        assert.equal(word.field8, 0);
        assert.equal(word.fieldc.field0, NATIVE_REFERENCE_LINK_VTABLE);
        assert.equal(word.fieldc.field4, word.fieldc);
        assert.equal(word.fieldc.field8, word.fieldc);
        assert.equal(word.fieldc.fieldc, null);
      } else assert.equal(word, i === 0xa0 ? -2 : 0);
    }
  }
  // InitBallStates follows ResetHeadEyes, so it clears the eyes-mode word again.
  assert.equal(f.state.field3240, 0);
  assert.equal(f.state.flag2d49, 1);
  assert.equal(f.state.flag2d48, undefined);
  const retained = f.state.field3168;
  createNativeFrameReference(f.actor, f.world).initBallStates();
  assert.equal(f.state.field3168, retained);
  assert.equal(f.events.filter(e => e[0] === "free").length, 0);
});

test("signed/unaligned defaults, layered values, and byte flags are exact", () => {
  const f = fixture();
  f.api.construct(1);
  for (const [field, value] of Object.entries({
    field3354: 0x343c, field3310: -1, field2d3c: 147, field2d40: 0x9999999a,
    field2d44: 0x3fc99999, field301a: -12, field3028: -12, field302c: -12,
    field301e: -11, field3016: 0, field3022: 0, field3030: -1,
    field3038: 6, field303c: 24, field3040: 24, flag3388: 1, flag3389: 0,
    flag2d34: 0, flag2d35: 0, flag2d36: 0, flag2d37: 0, flag2dbc: 0,
  })) assert.equal(f.state[field], value, field);
  for (let i = 0; i < 5; i++) {
    assert.equal(f.state[`field${(0x2d68 + 4 * i).toString(16)}`], -1);
    assert.equal(f.state[`field${(0x2d7c + 4 * i).toString(16)}`], -1);
    assert.equal(f.state[`field${(0x2d90 + 4 * i).toString(16)}`], 0);
    assert.equal(f.state[`field${(0x2da4 + 4 * i).toString(16)}`], undefined);
  }
});

test("derived flag0 preserves UpdateInterface vbtable and existing adjusted head", () => {
  const f = fixture(), update = { field4: NATIVE_ALPO_UPDATE_VBTABLE };
  const head = { field4: "next", field8: "prev", fieldc: "unwritten" };
  Object.assign(f.state, { field130: NATIVE_ALPO_VBTABLE, field3430: update,
    field3434: NATIVE_ALPO_UPDATE_VBTABLE, field3c60: head });
  f.api.construct(0);
  assert.equal(f.state.field130, NATIVE_ALPO_VBTABLE);
  assert.equal(f.state.field3430, update);
  assert.equal(update.field4, NATIVE_ALPO_UPDATE_VBTABLE);
  assert.equal(f.state.field3434, NATIVE_ALPO_UPDATE_VBTABLE);
  assert.deepEqual(head, { field0: T.head, field4: "next", field8: "prev", fieldc: "unwritten" });
});

test("real Alpo-to-ScriptSprite chain preserves the shared virtual base", () => {
  const f = fixture();
  f.world.constructNativeScriptSprite = (actor, flag) => {
    assert.equal(actor, f.actor);
    return f.api.construct(flag);
  };
  assert.equal(createNativeAlpoConstruction(f.actor, f.world).construct(1), f.actor);
  assert.equal(f.state.field130, NATIVE_ALPO_VBTABLE);
  assert.equal(f.state.field3434, NATIVE_ALPO_UPDATE_VBTABLE);
  assert.equal(f.state.field3430.field4, NATIVE_ALPO_UPDATE_VBTABLE);
  assert.equal(f.actor.fudgers["0x910"].field8, 2);
  assert.equal(f.allocations.length, 17);
});

test("invalid explicit base override fails after virtual-base initialization", () => {
  const f = fixture();
  f.world.constructNativeSprite = null;
  assert.throws(() => f.api.construct(1), /constructNativeSprite/);
  assert.equal(f.actor.field130, NATIVE_SCRIPT_SPRITE_VBTABLE);
  assert.equal(f.state.field3430.field0, T.linkHead);
  assert.deepEqual(f.actor.fudgers, {});
  assert.deepEqual(f.allocations, []);
});

test("asynchronous base and allocation services fail without rollback or cleanup", () => {
  const f = fixture();
  f.world.constructNativeSprite = function () {
    this.sideEffect = 9;
    return Promise.resolve();
  };
  assert.throws(() => f.api.construct(1), /synchronous constructNativeSprite/);
  assert.equal(f.world.sideEffect, 9);
  const g = fixture();
  g.world.allocateNativePetConstruction = () => Promise.resolve({});
  assert.throws(() => g.api.construct(1), /synchronous allocateNativePetConstruction/);
  assert.equal(Object.keys(g.actor.fudgers).length, 59);
  assert.equal(g.state.field3168, 0);
  assert.equal(g.state.field31b8, undefined);
});

test("null retained owner faults after the native memset and pointer publication", () => {
  const f = fixture();
  f.world.allocateNativePetConstruction = () => null;
  f.state.field3124 = 99;
  f.state.field31b8 = 88;
  assert.throws(() => f.api.construct(1), /nonnull BallState retained record/);
  assert.equal(f.state.field3168, null);
  assert.equal(f.state.field3124, 0); // a0=-2 has not yet been stored
  assert.equal(f.state.field31b8, 88);
  assert.equal(f.state.field3080, null);
});

test("zero-byte null allocations remain null and do not short-circuit later calls", () => {
  const f = fixture(), allocate = f.world.allocateNativePetConstruction;
  f.world.allocateNativePetConstruction = function (bytes) {
    const value = allocate.call(this, bytes);
    return bytes === 0 ? null : value;
  };
  f.api.construct(1);
  assert.equal(f.events.length, 12);
  assert.equal(f.state.field3168.field0, null);
  assert.equal(f.actor.stackReset.normalActions, null);
  assert.equal(f.state.field33e0, null);
});

test("callbacks can populate a live Ballz reference and release uses native unlink/count order", () => {
  const f = fixture(), allocate = f.world.allocateNativePetConstruction;
  const resource = { field174: 1 }, head = {};
  let seen = false;
  f.world.allocateNativePetConstruction = function (bytes) {
    const result = allocate.call(this, bytes);
    if (f.allocations.length === 11) {
      const ref = f.state.field3074;
      head.field4 = head.field8 = ref;
      ref.field4 = ref.field8 = head;
      ref.fieldc = resource;
    }
    return result;
  };
  f.world.destroyNativeScriptBallz = function (value, flags) {
    assert.equal(this, f.world);
    assert.equal(value, resource);
    assert.equal(flags, 1);
    assert.equal(value.field174, 0);
    assert.equal(f.state.field3080, null);
    assert.equal(head.field4, head);
    assert.equal(head.field8, head);
    seen = true;
  };
  f.api.construct(1);
  assert.equal(seen, true);
});

test("unlinked resource with positive count is cleared without destruction", () => {
  const f = fixture(), allocate = f.world.allocateNativePetConstruction;
  const resource = { field174: 3 };
  f.world.allocateNativePetConstruction = function (bytes) {
    const result = allocate.call(this, bytes);
    if (f.allocations.length === 11) f.state.field3080 = resource;
    return result;
  };
  f.api.construct(1);
  assert.equal(resource.field174, 3);
  assert.equal(f.state.field3080, null);
});

test("invalid flags and conflicting canonical projections reject without invented repairs", () => {
  const f = fixture();
  assert.throws(() => f.api.construct(0.5), /virtual-base flag DWORD/);
  assert.deepEqual(f.events, []);
  f.actor.stackReset.normalActions = [];
  f.state.field33a0 = [];
  assert.throws(() => f.api.construct(1), /one shared field33a0/);
  assert.equal(f.events.length, 1);
});
