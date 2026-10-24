import test from "node:test";
import assert from "node:assert/strict";
import { createNativePetUpdate } from "../web/native-pet-update.js";
import { createNativePetState, constructNativeGlobalPetStateMachine } from "../web/native-pet-state.js";
import { createNativePetEmotions, createNativeEmotionManager } from "../web/native-pet-emotions.js";
import { NATIVE_AREA_TABLES } from '../web/native-area-construction.js';

function reference(target = null) {
  const value = { field0: { address: 0x5b57ec }, fieldc: target };
  value.field4 = value; value.field8 = value;
  return value;
}
function fixture() {
  const events = [];
  const actor = { kind: "pet", id: 1, guidHex: "ab".repeat(16),
    stateMachine: { field4: 0x34, flag40: 0, flag41: 0 }, execution: {
      field4b64: { flag5bc80: 1, field9b0: {}, field5bbb8: {} },
      field4bd4: 7, field3e1c: 0, flag4912: 1, flag4913: 1, field3ed0: 3,
      flag3ed4: 0, flag4916: 0, field4930: reference(), field4928: 0,
      field3d54: {}, field3d50: { flag20: 0 }, field3d48: {},
      field3d4c: null, field330c: null, flag490c: 1, flag496c: 0,
    } };
  const shell = { flag19: 0, flag2da: 1, field540: {} };
  const world = {
    getPetUpdateSceneName: () => "Family Room",
    getScriptCallbackGlobals: () => shell,
    getAdjValue: () => 0,
  };
  for (const name of ["runAlpoUpdate", "updatePetLifecycle", "handleCatnipped", "handleEvents",
    "handleMiscEnvironment", "handleMiscLayering", "handleSocialAwareness", "handleUserTugging",
    "handlePetting", "handleBiorhythms", "updatePetEmotions", "updatePetGoals", "updatePetGlobalState",
    "updatePetState", "handleCaseZSort", "updatePetSliders", "updateShiftSprite", "updatePetCarriedSprite"]) {
    world[name] = function (owner, ...args) {
      assert.equal(this, world); assert.equal(owner, actor); events.push([name, ...args]);
    };
  }
  return { actor, state: actor.execution, shell, world, events, api: createNativePetUpdate(actor, world) };
}
const names = f => f.events.map(([name]) => name);

test('base update attachment default casts Host to Area and preserves explicit overrides', () => {
  const f = fixture(), area = { field0: NATIVE_AREA_TABLES.root };
  delete f.world.runAlpoUpdate;
  Object.assign(f.state, { field3430: {}, field3c38: null, flag3669: 1, field3b64: area });
  f.world.getCursorSprite = () => ({});
  f.world.emptyPetSoundQueue = () => f.events.push(['empty-sound']);
  const update = createNativePetUpdate(f.actor, f.world, () => {});
  update.runUpdate(); assert.equal(names(f)[0], 'empty-sound');
  f.events.length = 0;
  f.world.castPetUpdateAttachment = (owner, attachment) => { assert.equal(owner, f.actor); assert.equal(attachment, area); return null; };
  update.runUpdate(); assert.equal(names(f).includes('empty-sound'), false);
});

test('unknown attachment uses canonical Host RTTI with Area target and retains synchronous failure', () => {
  const f = fixture(), host = { field0: {} };
  delete f.world.runAlpoUpdate;
  Object.assign(f.state, { field3430: {}, field3c38: null, flag3669: 1, field3b64: host });
  f.world.getCursorSprite = () => ({});
  f.world.castNativeHost = function (actor, receiver, type) {
    assert.equal(this, f.world); assert.equal(actor, f.actor); assert.equal(receiver, host); assert.equal(type, 'Area'); return null;
  };
  const update = createNativePetUpdate(f.actor, f.world, () => {});
  update.runUpdate();
  f.world.castNativeHost = () => Promise.resolve(null);
  assert.throws(() => update.runUpdate(), /synchronous castNativeAreaHost/);
});

test("pet RunUpdate preserves the original input, manager, state and render-maintenance order", () => {
  const f = fixture();
  f.api.runUpdate();
  assert.deepEqual(names(f), ["runAlpoUpdate", "updatePetLifecycle", "handleEvents",
    "handleMiscEnvironment", "handleMiscLayering", "handleSocialAwareness", "handleUserTugging",
    "handlePetting", "handleBiorhythms", "handleEvents", "updatePetEmotions", "updatePetGoals",
    "updatePetGlobalState", "updatePetState", "handleCaseZSort", "updateShiftSprite"]);
  assert.deepEqual([f.state.field4bd4, f.state.field3e1c, f.state.field3ed0,
    f.state.flag4912, f.state.flag4913, f.state.flag490c], [0, 1, 2, 0, 0, 0]);
  assert.equal(f.events.find(([name]) => name === "updatePetGoals")[1], f.state.field3d50);
});
test("RunUpdate uses the constructed original global state machine, not a trait callback", () => {
  const f = fixture();
  delete f.world.updatePetGlobalState;
  const machine = constructNativeGlobalPetStateMachine({});
  f.state.field3d48 = machine;
  for (const [name, event] of [["flag41", "global-exit"], ["flag40", "global-entry"]]) {
    Object.defineProperty(machine, name, { get() { f.events.push([event]); return 0; } });
  }
  f.api.runUpdate();
  const start = names(f).indexOf("updatePetGoals");
  assert.deepEqual(names(f).slice(start, start + 4),
    ["updatePetGoals", "global-exit", "global-entry", "updatePetState"]);
});

test("RunUpdate reaches actual native lifecycle before events without a lifecycle override", () => {
  const f = fixture();
  delete f.world.updatePetLifecycle;
  Object.defineProperty(f.state.field4b64, "flag5bbb0", {
    get() { f.events.push(["native-lifecycle"]); return 0; },
  });

  test("RunUpdate advances a genuinely constructed EmotionManager at its original threshold", () => {
    const f = fixture(), manager = createNativeEmotionManager();
    f.state.field3ce8 = null;
    const emotions = createNativePetEmotions(f.actor, f.world);
    emotions.initEmotions(manager);
    for (let i = 0; i < 39; i++) emotions.updateEmotions(manager);
    assert.equal(manager.field10, 1);
    f.state.field3d54 = manager;
    delete f.world.updatePetEmotions;
    f.api.runUpdate();
    assert.equal(f.state.field3d54, manager);
    assert.equal(manager.field10, 20);
    assert.equal(f.state.field3e1c, 1);
  });
  f.api.runUpdate();
  assert.deepEqual(names(f).slice(0, 3), ["runAlpoUpdate", "native-lifecycle", "handleEvents"]);
  assert.equal(f.state.field3e1c, 1);
});

test("base update traverses native children before grabbed ownership and rereads after release", () => {
  const f = fixture(), cursor = {}, backing = {};
  delete f.world.runAlpoUpdate;
  Object.assign(f.state, { field3430: backing, field3c38: cursor, flag3669: 1, field3b64: {} });
  f.world.getCursorSprite = () => cursor;
  f.world.runUpdateGrabbed = () => { f.events.push(["grabbed"]); f.state.field3c38 = null; };
  f.world.castPetUpdateAttachment = (_, attachment) => {
    assert.equal(attachment, f.state.field3b64); f.events.push(["cast"]); return attachment;
  };
  f.world.emptyPetSoundQueue = () => f.events.push(["empty-sound"]);
  const update = createNativePetUpdate(f.actor, f.world, (receiver, slot) => {
    assert.equal(receiver, backing); assert.equal(slot, 8); f.events.push(["children"]);
  });
  update.runUpdate();
  assert.deepEqual(names(f).slice(0, 5), ["children", "grabbed", "cast", "empty-sound", "updatePetLifecycle"]);
  delete f.world.emptyPetSoundQueue;
  f.state.field0={address:0x5b7e28}; // Pet2bc is the verified405ce0 empty body.
  update.runUpdate();
  f.state.flag3669 = 0;
  delete f.world.castPetUpdateAttachment;
  update.runUpdate();
  assert.throws(() => createNativePetUpdate(f.actor, f.world).runUpdate(), /native child updateScenePhase/);
});

test("nursery threshold uses two live case-insensitive ANSI reads, strict >20 and signed increment", () => {
  const f = fixture();
  f.world.getPetUpdateSceneName = () => "NURSERY\0ignored";
  f.state.field4bd4 = 19;
  f.api.runUpdate(); assert.equal(f.shell.flag19, 0);
  f.api.runUpdate(); assert.equal(f.shell.flag19, 1);
  f.state.field4bd4 = 2147483647; f.shell.flag19 = 0;
  f.api.runUpdate();
  assert.equal(f.state.field4bd4, -2147483648); assert.equal(f.shell.flag19, 0);
  let reads = 0;
  f.state.field4bd4 = 20;
  f.world.getPetUpdateSceneName = () => ++reads === 1 ? "Nursery" : "Family Room";
  f.api.runUpdate(); assert.equal(f.state.field4bd4, 21); assert.equal(f.shell.flag19, 0);
});

for (const queued of [true, false]) {
  test(`pet notice preserves actual pointer test and ${queued ? "queue" : "window"} delivery`, () => {
    const f = fixture(), data = f.state.field4b64;
    data.flag5bc80 = 0;
    f.world.getPetUpdateBrainValue = (_, brain, offset) => {
      assert.equal(brain, data.field9b0); return offset === 0x134 ? 10 : 50;
    };
    f.world.getPetUpdateNamePointer = (_, text) => { assert.equal(text, data.field5bbb8); return 0x123456; };
    f.world.isPetUpdateNoticeQueued = () => { assert.equal(data.flag5bc80, 1); return queued; };
    f.world.getMyAdoptedPetIndex = (_, active) => { assert.equal(active, 1); return 3; };
    f.world.queuePetUpdateNotice = (_, notice) => {
      assert.deepEqual(notice, { field0: 12, field8: 3 });
      assert.equal("field4" in notice, false); f.events.push(["notice"]);
    };
    f.world.postPetUpdateMessage = (_, ...args) => {
      assert.deepEqual(args, [f.shell.field540, 0x865, 0x84a50000, 3]); f.events.push(["notice"]);
    };
    f.api.runUpdate();
    assert.equal(data.flag5bc80, 1);
    assert.equal(names(f)[2], "notice");
  });
}
test("notice thresholds and Adoption Center exclusion do not read later unavailable consumers", () => {
  for (const [first, scene, second, pointer] of [[11, "Family Room"], [10, "Adoption Center"],
    [10, "Family Room", 49], [10, "Family Room", 50, 0x5b6428]]) {
    const f = fixture();
    f.state.field4b64.flag5bc80 = 0;
    f.world.getPetUpdateSceneName = () => scene;
    f.world.getPetUpdateBrainValue = (_, brain, offset) => offset === 0x134 ? first : second;
    f.world.getPetUpdateNamePointer = () => pointer;
    f.api.runUpdate();
    assert.equal(f.state.field4b64.flag5bc80, 0);
  }
});
test("catnip, input latch and update counters retain signed wrap and write-before-callback", () => {
  const f = fixture();
  Object.assign(f.state, { field3e1c: 2147483647, field3ed0: -2147483648, flag3ed4: 1, flag4916: 1 });
  f.shell.flag2da = 0;
  f.world.handleCatnipped = (_, value) => {
    assert.equal(value, 0); assert.equal(f.state.flag3ed4, 0);
    assert.equal(f.state.field3ed0, 2147483647);
  };
  f.api.runUpdate();
  assert.equal(f.state.field3e1c, -2147483648); assert.equal(f.state.flag4916, 0);
  f.state.field3ed0 = 0;
  f.api.runUpdate(); assert.equal(f.state.field3ed0, 0);
});
test("linked pet references detach both owners before events, retaining record identities", () => {
  const f = fixture(), other = { execution: { field3b7c: reference({}), field3b8c: 9 } };
  const link = f.state.field4930;
  link.fieldc = other;
  f.world.handleEvents = () => {
    assert.equal(link.fieldc, null); assert.equal(other.execution.field3b7c.fieldc, null);
    assert.equal(other.execution.field3b8c, -1);
  };
  f.api.runUpdate();
  assert.equal(f.state.field4930, link);
});
test("dependent countdown skips every normal update and retains flag490c even when the goal is queued", () => {
  const f = fixture();
  f.state.field4928 = 2;
  f.api.runUpdate();
  assert.deepEqual(names(f), ["runAlpoUpdate", "updatePetLifecycle", "handleEvents"]);
  assert.equal(f.state.flag490c, 1);
  f.world.carryBaby = () => true;
  f.state.field4900 = 65535;
  f.world.queuePetUpdateCarryGoal = (_, id) => { assert.equal(id, -1); f.events.push(["carry-goal"]); };
  f.events.length = 0; f.api.runUpdate();
  assert.deepEqual(names(f), ["runAlpoUpdate", "updatePetLifecycle", "handleEvents", "carry-goal"]);
  assert.equal(f.state.flag490c, 1);
  f.state.field4928 = 1; f.world.carryBaby = () => false;
  delete f.world.queuePetUpdateCarryGoal;
  f.api.runUpdate(); assert.equal(f.state.field4928, 0);
});
test("normal update defaults reach native petting/GoalManager gates and actual state dispatch", () => {
  const f = fixture();
  for (const name of ["handlePetting", "updatePetGoals", "updatePetState"]) delete f.world[name];
  f.world.dispatchPetState = (actor, machine, enter, exit) => {
    assert.equal(actor, f.actor); assert.equal(machine, f.actor.stateMachine);
    assert.deepEqual([enter, exit], [0, 0]); f.events.push(["dispatch"]);
  };
  f.api.runUpdate();
  assert(names(f).includes("dispatch"));
  assert(!names(f).includes("handlePetting"));
});
test("carried sprite receives original state exclusions, UBall mapping and disable byte", () => {
  for (const [state, enabled] of [[0x18, false], [0x1b, false], [0x34, true]]) {
    const f = fixture(), target = {};
    f.state.field330c = target; f.state.field3310 = 7; f.state.flag496c = 255;
    f.actor.stateMachine.field4 = state;
    f.state.field3d4c = {};
    f.world.getPetUpdateTargetAdjective = (_, value, index) => {
      assert.equal(value, target); return index === 0 ? 6 : 100;
    };
    f.api.runUpdate();
    assert.deepEqual(f.events.at(-1), ["updatePetCarriedSprite", target, enabled, true, 255]);
    assert.equal(f.state.flag490c, 0);
    assert(names(f).indexOf("updatePetSliders") < names(f).indexOf("updateShiftSprite"));
  }
});
test("missing and async real services leave native preceding writes visible", () => {
  const f = fixture();
  f.world.handleBiorhythms = () => { throw new Error("biorhythm service failed"); };
  assert.throws(() => f.api.runUpdate(), /biorhythm service failed/);
  assert.equal(f.state.field3e1c, 1); assert.equal(f.state.flag490c, 1);
  f.world.runAlpoUpdate = () => Promise.resolve();
  assert.throws(() => f.api.runUpdate(), /synchronous runAlpoUpdate/);
  assert.equal(f.state.field3e1c, 1);
});
test("StateMachine UpdateState forwards its live entry/exit bytes without new transitions", () => {
  const f = fixture(), machine = f.actor.stateMachine;
  machine.flag40 = 3; machine.flag41 = 9;
  f.world.dispatchPetState = (_, backing, enter, exit) => {
    assert.equal(backing, machine); assert.deepEqual([enter, exit], [3, 9]); backing.field4 = 0x35;
  };
  createNativePetState(f.actor, f.world).updateState();
  assert.equal(machine.field4, 0x35);
  assert.deepEqual([machine.flag40, machine.flag41], [3, 9]);
});
