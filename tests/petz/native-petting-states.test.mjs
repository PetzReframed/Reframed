import test from "node:test";
import assert from "node:assert/strict";
import { createNativePettingStates } from "../../web/petz/native-petting-states.js";
import { createNativePetting } from "../../web/petz/native-petting.js";
import { createNativePetState, constructNativeGlobalPetStateMachine } from "../../web/petz/native-pet-state.js";
import { createNativeStoredActions } from "../../web/petz/native-stored-actions.js";
import { createNativeActionTransitions } from "../../web/petz/native-action-transitions.js";
import { createNativeScriptQueue } from "../../web/petz/native-script-queue.js";
import { createNativeFrameUpdate } from "../../web/petz/native-frame-update.js";
import { createNativeStackCommandStep } from "../../web/petz/native-stack-playback.js";
import { createNativePrimaryActionCommands } from "../../web/petz/native-primary-action-commands.js";
import { NATIVE_PETTING_CURSOR_COMMANDS as cursorCommands } from "../../web/petz/native-petting-cursor.js";
import { createNativeWorldUpdate, NATIVE_WORLD_SCENE_VTABLE } from "../../web/petz/native-world-update.js";
import { NATIVE_REFERENCE_LINK_VTABLE } from "../../web/petz/native-reference-link.js";
import { createNativePetEmotions, createNativeEmotionManager } from "../../web/petz/native-pet-emotions.js";
import {NATIVE_CURSOR_TABLES} from '../../web/petz/native-cursor-construction.js';

// Explicit control-test boundaries, NOT substitutes for gameplay host services.
function fixture({ species = 0, mode = 2, region = 0, movement = 0, stopped = false,
  newborn = false, intimate = false, brush = false, mask = 1, skip = false } = {}) {
  const actor = { kind: "pet", id: 1, guidHex: "ab".repeat(16),
    execution: { field4b90: 10, field4b68: 0, flag4b6c: 0, field3e9c: 0, field302c: 999,
      flag4a75: 0, field4a64: -1, field4a68: -1, field4a6c: mode },
    stateMachine: { field4: 0x34, field8: 0x34 }, pettingModes: Array(40).fill(mode) };
  const globals = { field30: 1, flag2da: 0, field2c8: null, field2cc: { field1c: 1 } };
  const calls = [], draws = [];
  let pops = 0;
  const world = {
    getScriptCallbackGlobals: () => globals,
    getAdjValue: () => species,
    getIsNewborn: () => newborn,
    nextRandom() { draws.push(396); return 396; },
    popPetScript(_, output) {
      calls.push(["pop"]);
      if (skip || pops++ > 0) return true;
      output.value = mask;
      return false;
    },
    getStackRemaining: () => 10,
    getOtherSuitablePet: () => false,
    getCursorMovement: () => movement,
    whichRegionBeingPet: () => region,
    hasUserStoppedPetting: () => stopped,
    isPetGettingMoreIntimate: () => intimate,
    isUserHoldingBrush: () => brush,
    mapTraitToRange: () => 3,
    getTraitValue2: () => 50,
    canGoToSleepAfterPetting: () => false,
    getCursorSprite: () => ({ kind: "cursor" }),
    getSpriteLocation: () => ({ x: 10, y: 20 }),
  };
  for (const name of ["pushUAction", "pushCatAction", "pushDogAction", "newState",
    "mapAndPlayPetSound", "setPurring", "lookAtUser", "lookForward", "lookAtRandomPoint",
    "eyesNormal", "eyesClosed", "eyesPleased", "eyesWideOpen", "eyesSad",
    "resetStack", "resetEyelids", "cleanUpAfterPetting",
    "incrementTraitValue3", "setHeadTracking", "setPettingDeviceRate", "pettingDeviceCommand7"]) {
    world[name] = (_, ...args) => calls.push([name, ...args]);
  }
  return { actor, world, globals, calls, draws, states: createNativePettingStates(actor, world) };
}
const cues = f => f.calls.filter(([name]) => name === "pushUAction").map(([, cue]) => cue);
function randoms(f, values) {
  f.world.nextRandom = () => {
    assert(values.length > 0, "Unexpected random draw");
    const value = values.shift();
    f.draws.push(value);
    return value;
  };
}

test("petting entry initializes original fields and falls through to the real skip ABI", () => {
  const f = fixture({ skip: true });
  f.states.executePetting(1, 0);
  assert.deepEqual(f.calls, [["lookAtUser"], ["eyesNormal"], ["pop"]]);
  assert.equal(f.globals.field2c8, f.actor);
  for (const key of ["flag4b6c", "field4b90", "field4b68"]) assert.equal(f.actor.execution[key], 0);
  assert.equal(f.actor.execution.field4a64, -1);
  assert.equal(f.actor.execution.field4a68, -1);
  assert.equal(f.draws.length, 1);
});
test("entry sound preserves newborn binary and adult five-way choices", () => {
  for (const [options, words, expected] of [
    [{ newborn: true }, [0, 4], 14], [{ species: 1 }, [0, 8], 47], [{ species: 0 }, [0, 12], 30],
  ]) {
    const f = fixture({ ...options, skip: true });
    randoms(f, words);
    f.states.executePetting(1, 0);
    assert.equal(f.calls[0][1], expected);
    assert.equal(f.draws.length, 2);
  }
});
test("petting exits preserve purring on self-transition, clear it otherwise, and never pop", () => {
  for (const next of [0x34, 0x35, 0x37]) {
    const f = fixture();
    f.actor.stateMachine.field8 = next;
    f.states.executePetting(0, 1);
    assert.deepEqual(f.calls, next === 0x34 ? [] : [["setPurring", 0]]);
  }
  const f = fixture();
  f.states.executePetting(1, 1);
  assert.deepEqual(f.calls, [["lookAtUser"], ["eyesNormal"]]);
  assert.equal(f.globals.field2c8, f.actor);
});
test("upset checks EXIT, ignores entry, and only consumes masks from executed pops", () => {
  const exited = fixture();
  exited.states.executeUpsetPetting(undefined, 1);
  assert.deepEqual(exited.calls, [["resetEyelids"]]);
  for (const enter of [0, 1]) {
    for (const skip of [true, false]) {
      for (const mask of [0, 1, 2, 3]) {
        const f = fixture({ skip, mask, mode: 3 });
        f.states.executeUpsetPetting(enter, 0);
        assert.deepEqual(f.calls, [["pop"], ...(!skip && (mask & 1) ? [["newState", 0x34]] : [])]);
      }
    }
  }
  const f = fixture({ mode: 2 });
  f.states.executeUpsetPetting(1, 0);
  assert.deepEqual(f.calls, [["pop"], ["cleanUpAfterPetting"]]);
});
test("normal ongoing frame skips action selection; completion performs another skip-aware pop", () => {
  const moving = fixture({ mask: 0 });
  moving.states.executePetting(0, 0);
  assert.deepEqual(moving.calls, [["pop"]]);
  assert.equal(moving.actor.execution.field4b90, 11);
  const done = fixture();
  done.states.executePetting(0, 0);
  assert.deepEqual(cues(done), [1]);
  assert.equal(done.actor.execution.field4b68, 1);
  assert.equal(done.actor.execution.flag4b6c, 1);
  assert.equal(done.calls.filter(([n]) => n === "pop").length, 2);
  assert.equal(done.globals.field2c8, null, "Skipped second pop must not publish the petted actor.");
  done.world.popPetScript = (_, out) => { out.value = 1; return false; };
  done.states.executePetting(0, 0);
  assert.equal(done.globals.field2c8, done.actor);
});
test("short stack captures actual cursor point then clears the capture byte", () => {
  const f = fixture({ mask: 0 });
  delete f.world.getStackRemaining;
  f.actor.stackReset = { activeStack: 0, stacks: [{ field90: 6, field98: 2 }] };
  f.actor.execution.flag4b6c = 1;
  f.states.executePetting(0, 0);
  assert.equal(f.actor.execution.field4a64, 10);
  assert.equal(f.actor.execution.field4a68, 20);
  assert.equal(f.actor.execution.flag4b6c, 0);
});

test('short-stack capture uses the canonical cursor midpoint without an injected location reader',()=>{
 const f=fixture({mask:0});delete f.world.getSpriteLocation;
 f.actor.execution.field0={address:0x5b7e28};f.actor.execution.flag4b6c=1;f.world.getStackRemaining=()=>4;
 const cursor={execution:{field0:NATIVE_CURSOR_TABLES.root,field140:-15,field144:12,field148:8,field14c:21}};
 f.world.getCursorSprite=()=>cursor;f.world.global66ab54=null;
 f.states.executePetting(0,0);assert.deepEqual([f.actor.execution.field4a64,f.actor.execution.field4a68,f.actor.execution.flag4b6c],[-3,16,0]);
});
test("peer event uses and destroys a real intrusive local reference", () => {
  const f = fixture({ mask: 0 });
  f.actor.execution.field4b90 = 0;
  const peer = {}, head = {}, empty = {};
  let reference;
  head.field4 = head; head.field8 = head;
  f.world.getOtherSuitablePet = (_, ref, role) => {
    assert.equal(role, -1);
    reference = ref;
    ref.fieldc = peer; ref.field4 = head; ref.field8 = head;
    head.field4 = ref; head.field8 = ref;
    return 1;
  };
  f.world.getEmptySprite = () => empty;
  f.world.pushEvent = (...args) => assert.deepEqual(args, [peer, 43, empty, f.actor]);
  f.states.executePetting(0, 0);
  assert.equal(head.field4, head);
  assert.equal(head.field8, head);
  assert.equal(reference.fieldc, peer);
  assert.equal(reference.field0.address, 0x5a76ac);
});
test("peer event defaults to the Empty singleton and the peer's own Pet+790", () => {
  // 4d4ad2 calls 4eace0 (mov eax,[66acf8]); 4d4adc calls PEER vtable+790.
  const f = fixture({ mask: 0 });
  f.actor.execution.field4b90 = 0;
  const table = { address: 0x123456 }, peer = { execution: { field0: table } }, empty = { kind: "empty" };
  const head = {}; head.field4 = head; head.field8 = head;
  f.world.getOtherSuitablePet = (_, ref) => {
    ref.fieldc = peer; ref.field4 = head; ref.field8 = head;
    head.field4 = ref; head.field8 = ref;
    return 1;
  };
  f.world.global66acf8 = empty;
  const pushed = [];
  f.world.invokeUnknownNativePetEventOwnerVirtual = (...args) => pushed.push(args);
  f.states.executePetting(0, 0);
  assert.deepEqual(pushed, [[peer, table, 0x790, 0x2b, empty, f.actor]]);
  assert.equal(head.field4, head);
});
test("native region switch and stopped-petting branches return before queue continuation", () => {
  const switcher = fixture({ region: 3 });
  randoms(switcher, [396, 0]);
  switcher.world.petRegionSwitch = (_, region) => switcher.calls.push(["switch", region]);
  switcher.states.executePetting(0, 0);
  assert.deepEqual(switcher.calls.at(-1), ["switch", 3]);
  assert.equal(switcher.actor.execution.field4b68, 0);
  for (const newborn of [false, true]) {
    const f = fixture({ stopped: true, newborn });
    randoms(f, newborn ? [396, 0] : [396, 396, 0]);
    f.states.executePetting(0, 0);
    assert.deepEqual(f.calls.at(-1), newborn ? ["cleanUpAfterPetting"] : ["newState", 0x35]);
  }
});
for (const [mode, species, stopped, expected] of [
  [3,0,false,169], [3,0,true,164], [4,1,false,187], [4,1,true,200],
  [4,0,false,186], [5,0,false,166], [5,1,true,165],
]) {
  test(`mode ${mode}, species ${species}, stopped ${stopped}: exact mode cue`, () => {
    const f = fixture({ mode, species, stopped });
    f.states.executePetting(0, 0);
    assert.deepEqual(cues(f), [expected]);
  });
}
test("mode six transitions without incrementing action count or popping again", () => {
  const f = fixture({ mode: 6 });
  f.states.executePetting(0, 0);
  assert.deepEqual(f.calls.at(-1), ["newState", 0x36]);
  assert.equal(f.actor.execution.field4b68, 0);
});
test("newborn action and intimacy/brush updates use the shared real mode history", () => {
  const young = fixture({ newborn: true });
  young.states.executePetting(0, 0);
  assert.deepEqual(cues(young), [428]);
  const intimate = fixture({ species: 1, intimate: true });
  randoms(intimate, [396, 396, 0, 0]);
  intimate.states.executePetting(0, 0);
  assert.equal(intimate.actor.pettingModes[0], 4);
  assert.equal(intimate.actor.pettingModes[1], 3);
  assert.deepEqual(cues(intimate), [187]);
  const brushed = fixture({ mode: 5, brush: true });
  brushed.states.executePetting(0, 0);
  assert.equal(brushed.actor.pettingModes[0], 2);
  assert.deepEqual(cues(brushed), [1]);
});
for (const [neutral, movement, expected] of [
  [118,9,167], [118,10,168], [61,9,169], [61,10,170], [116,9,171],
  [116,10,172], [24,0,173], [67,0,174],
]) {
  test(`normal mode native neutral ${neutral}, movement ${movement}`, () => {
    const f = fixture({ region: 1, movement });
    f.actor.execution.field302c = neutral;
    f.states.executePetting(0, 0);
    assert.deepEqual(cues(f), [expected]);
  });
}
for (const [region, movement, expected] of [
  [1,9,175], [1,10,176], [2,9,177], [2,10,178], [7,9,194],
  [7,10,180], [6,9,185], [6,10,184],
]) {
  test(`normal mode native region ${region}, movement ${movement}`, () => {
    const f = fixture({ region, movement });
    f.states.executePetting(0, 0);
    assert.deepEqual(cues(f), [expected]);
  });
}
test("rough movement paths preserve probability order, action mapping and head tracking", () => {
  const f = fixture({ region: 6, movement: 31 });
  randoms(f, [396, 396, 396, 0, 0]);
  f.states.executePetting(0, 0);
  assert.deepEqual(cues(f), [182]);
  const g = fixture({ region: 6, movement: 31 });
  randoms(g, [396, 396, 396, 396, 0]);
  g.world.getBadPetReaction = () => 3;
  g.states.executePetting(0, 0);
  assert.deepEqual(cues(g), [97]);
  assert.deepEqual(g.calls.find(([n]) => n === "pushCatAction"), ["pushCatAction", 108]);
  assert.deepEqual(g.calls.find(([n]) => n === "setHeadTracking").slice(1), [1, { kind: "cursor" }, 0, 2500, 0]);
  const dog = fixture({ species: 1, region: 6, movement: 31 });
  dog.world.getBadPetReaction = () => 2;
  randoms(dog, [396, 396, 396, 396]);
  dog.states.executePetting(0, 0);
  assert.deepEqual(dog.calls.find(([n]) => n === "pushDogAction"), ["pushDogAction", 219]);
});
test("active petting device rate and purr branches preserve the controller rate backing", () => {
  const f = fixture({ mask: 0, mode: 9 });
  f.globals.flag2da = 1;
  randoms(f, [0, 396]);
  f.states.executePetting(0, 0);
  assert.deepEqual(f.calls.slice(1), [["setPettingDeviceRate", f.globals.field2cc, Math.fround(.6)], ["setPurring", 2]]);
  assert.equal(f.globals.field2cc.field1c, 1, "The actual sound subsystem owns success/state writes.");
  const g = fixture({ mask: 0 });
  g.globals.field2cc.field1c = Math.fround(.6);
  g.states.executePetting(0, 0);
  assert.deepEqual(g.calls.slice(1), [["setPettingDeviceRate", g.globals.field2cc, 1], ["pettingDeviceCommand7", g.globals.field2cc]]);
});
test("mode-three gaze case zero deliberately falls through to LookForward", () => {
  const f = fixture({ mask: 0, mode: 3, species: 1 });
  f.globals.flag2da = 1; f.globals.field2cc.field1c = Math.fround(.6);
  randoms(f, [396, 0, 0, 396, 396]);
  f.states.executePetting(0, 0);
  assert.deepEqual(f.calls, [["pop"], ["lookAtUser"], ["lookForward"]]);
});
test("mode four/five sleep checks are nested under the initial sound probability", () => {
  for (const mode of [4, 5]) {
    const f = fixture({ mask: 0, mode, species: 1 });
    f.globals.flag2da = 1; f.globals.field2cc.field1c = Math.fround(.6);
    f.actor.execution.field4b90 = 1000;
    f.world.canGoToSleepAfterPetting = () => true;
    randoms(f, [0, 0, 0]);
    f.states.executePetting(0, 0);
    assert.equal(f.draws.length, 3);
    assert.deepEqual(f.calls.map(([n]) => n), ["pop", "mapAndPlayPetSound"]);
  }
});
test("mode-two sound and expression branches retain every random draw in order", () => {
  const f = fixture({ mask: 0, mode: 2 });
  f.globals.flag2da = 1; f.globals.field2cc.field1c = Math.fround(.6);
  randoms(f, [396, 0, 0, 0, 4, 0, 4, 396]);
  f.states.executePetting(0, 0);
  assert.deepEqual(f.calls, [["pop"], ["mapAndPlayPetSound", 26], ["lookForward"], ["eyesPleased"]]);
  const g = fixture({ mask: 0, mode: 2, species: 1 });
  g.actor.execution.field4b68 = 3;
  g.globals.flag2da = 1; g.globals.field2cc.field1c = Math.fround(.6);
  randoms(g, [0, 4, 396, 396, 396]);
  g.states.executePetting(0, 0);
  assert.deepEqual(g.calls, [["pop"], ["mapAndPlayPetSound", 52]]);
});
for (const selection of [1, 2]) {
  test(`mode-three native sound, gaze and eyes selection ${selection}`, () => {
    const f = fixture({ mask: 0, mode: 3, species: 1 });
    f.globals.flag2da = 1; f.globals.field2cc.field1c = Math.fround(.6);
    randoms(f, [0, 4, 0, selection * 4, 0, selection * 4, 396]);
    f.states.executePetting(0, 0);
    assert.deepEqual(f.calls, [["pop"], ["mapAndPlayPetSound", 52],
      [selection === 1 ? "lookAtRandomPoint" : "lookForward"],
      [selection === 1 ? "eyesClosed" : "eyesPleased"]]);
  });
}
test("mode-three random gaze without a host reaches Pet+3a8 LookRandom 4b7330", () => {
  // Scene soak: the petting stroke reached this branch with no lookAtRandomPoint boundary.
  const f = fixture({ mask: 0, mode: 3, species: 1 });
  delete f.world.lookAtRandomPoint;
  f.globals.flag2da = 1; f.globals.field2cc.field1c = Math.fround(.6);
  randoms(f, [0, 4, 0, 4, 0, 4, 396]);
  // The fixture's actor is not heap-backed, so LookRandom's first act (its shared-actor check) stops it.
  assert.throws(() => f.states.executePetting(0, 0), /^Error: Native random gaze requires shared actor\.$/);
  assert.deepEqual(f.calls, [["pop"], ["mapAndPlayPetSound", 52]]);
});
test("ongoing newborn, cat-mode-four and already-purring branches do not share invented probabilities", () => {
  for (const [options, words, expected] of [
    [{ newborn: true }, [0, 4, 396], ["mapAndPlayPetSound", 14]],
    [{ mode: 4 }, [396, 0, 0, 0, 396], ["mapAndPlayPetSound", 31]],
    [{ mode: 9, purring: true }, [0, 0, 396], ["setPurring", 0]],
  ]) {
    const f = fixture({ ...options, mask: 0 });
    f.globals.flag2da = 1; f.globals.field2cc.field1c = Math.fround(.6);
    if (options.purring) f.actor.execution.field3e9c = 1;
    randoms(f, words);
    f.states.executePetting(0, 0);
    assert.deepEqual(f.calls, [["pop"], expected]);
  }
});
test("native shell-zero action branches and mapped-trait probability remain distinct", () => {
  for (const [region, neutral, expected] of [[1,116,27], [7,999,180], [6,999,180]]) {
    const f = fixture({ region });
    f.globals.field30 = 0; f.actor.execution.field302c = neutral;
    f.states.executePetting(0, 0);
    assert.deepEqual(cues(f), [expected]);
  }
  for (const shellMode of [0, 1]) {
    const f = fixture({ region: 6 });
    f.globals.field30 = shellMode;
    randoms(f, [396, 396, 0]);
    f.states.executePetting(0, 0);
    assert.deepEqual(cues(f), [shellMode === 0 ? 603 : 188]);
  }
});
test("rough-petting nonaggressive and unknown virtual reactions do not invent cues", () => {
  for (const reaction of [4, 1, 5]) {
    const f = fixture({ region: 6, movement: 31 });
    f.world.getBadPetReaction = () => reaction;
    randoms(f, [396, 396, 396, 396]);
    f.states.executePetting(0, 0);
    assert.deepEqual(cues(f), reaction === 4 ? [181] : []);
    assert.equal(f.actor.execution.field4b68, 1);
  }
});
test("peer lifetime is released even when its event consumer throws", () => {
  const f = fixture({ mask: 0 }), peer = {}, head = {};
  f.actor.execution.field4b90 = 0;
  head.field4 = head; head.field8 = head;
  f.world.getOtherSuitablePet = (_, ref) => {
    ref.fieldc = peer; ref.field4 = head; ref.field8 = head;
    head.field4 = ref; head.field8 = ref;
    return true;
  };
  f.world.getEmptySprite = () => ({});
  f.world.pushEvent = () => { throw new Error("event rejected"); };
  assert.throws(() => f.states.executePetting(0, 0), /event rejected/);
  assert.equal(head.field4, head); assert.equal(head.field8, head);
});
test("unimplemented consumers, asynchronous callbacks, and invalid skip ABI fail rather than fake gameplay", () => {
  const f = fixture({ mode: 2 });
  delete f.world.cleanUpAfterPetting;
  assert.throws(() => f.states.executeUpsetPetting(0, 0), /getPettingCursorManager/);
  for (const result of [0, 1, undefined, Promise.resolve(false)]) {
    const g = fixture();
    g.world.popPetScript = () => result;
    assert.throws(() => g.states.executePetting(0, 0), /popPetScript/);
    assert.equal(g.actor.execution.field4b90, 10);
  }
  const g = fixture();
  g.world.newState = () => Promise.resolve();
  g.actor.pettingModes.fill(6);
  assert.throws(() => g.states.executePetting(0, 0), /synchronous newState/);
  assert.equal(g.actor.execution.flag4b6c, 1);
  assert.equal(g.states.dispatchPettingState(0x38, 1, 0), false);
});

for (const [sample, eyes] of [[0, "eyesNormal"], [4, "eyesWideOpen"], [8, "eyesSad"], [12, "eyesSad"]]) {
  test(`MayEndPetting entry snapshots mode before ${eyes} and falls through to skip`, () => {
    const f = fixture({ mode: 5, skip: true });
    randoms(f, [sample]);
    assert.equal(f.states.dispatchPettingState(0x35, 1, 0), true);
    assert.equal(f.actor.execution.field4a6c, 5);
    assert.deepEqual(f.calls, [["lookAtUser"], [eyes], ["pop"]]);
  });
}
test("MayEndPetting exit looks forward; enter plus exit initializes before returning", () => {
  const f = fixture();
  f.states.executeMayEndPetting(0, 1);
  assert.deepEqual(f.calls, [["lookForward"]]);
  f.calls.length = 0;
  randoms(f, [4]);
  f.states.executeMayEndPetting(1, 1);
  assert.deepEqual(f.calls, [["lookAtUser"], ["eyesWideOpen"], ["lookForward"]]);
});
for (const species of [0, 1]) {
  test(`MayEndPetting species ${species} ongoing sound has exact four choices before completion`, () => {
    const f = fixture({ species, mask: 0 });
    randoms(f, [0, 8]);
    f.states.executeMayEndPetting(0, 0);
    assert.deepEqual(f.calls, [["pop"], ["mapAndPlayPetSound", species === 0 ? 31 : 47]]);
  });
}
test("MayEndPetting resumes only with captured coordinates, movement, contact and native contact flag", () => {
  const f = fixture({ region: 3, movement: 1 });
  f.actor.execution.field4a64 = 10; f.actor.execution.field4a68 = 20;
  f.globals.flag2da = 1;
  f.states.executeMayEndPetting(0, 0);
  assert.deepEqual(f.calls, [["pop"], ["lookAtUser"], ["resetStack", 1, 5],
    ["pushUAction", 190], ["newState", 0x37]]);
  assert.equal(f.actor.pettingModes[0], 1);
  for (const position of [[-1,20], [10,-1]]) {
    const g = fixture({ region: 3, movement: 1, mode: 1 });
    [g.actor.execution.field4a64, g.actor.execution.field4a68] = position;
    delete g.world.getCursorMovement;
    g.globals.flag2da = 1;
    g.states.executeMayEndPetting(0, 0);
    assert.deepEqual(g.calls.at(-1), ["cleanUpAfterPetting"]);
  }
});
for (const [mode, samples, expected, expectedDraws] of [
  [2, [396,36], 1, 2], [2, [396,40], 2, 2],
  [3, [396,0], 2, 2], [3, [396,396,0], 2, 3], [3, [396,396,396], 3, 3],
]) {
  test(`MayEndPetting mode ${mode} decay samples ${samples} preserve native short-circuit draws`, () => {
    const f = fixture({ mode });
    f.world.mapTraitToRange = (_, trait, min, max) => {
      assert.deepEqual([trait, min, max], [2,20,50]); return 21;
    };
    randoms(f, [...samples]);
    f.states.executeMayEndPetting(0, 0);
    assert.equal(f.actor.pettingModes[0], expected);
    assert.equal(f.draws.length, expectedDraws);
    assert.deepEqual(cues(f), [mode === 2 ? 1 : 164], "Cue uses the entry snapshot, not the decremented mode.");
    assert.equal(f.calls.filter(([name]) => name === "pop").length, 2);
  });
}
for (const snapshot of [2,3,4,5,6,99]) {
  test(`MayEndPetting entry snapshot ${snapshot} selects the original table and always second-pops`, () => {
    const f = fixture({ mode: 3 });
    f.actor.execution.field4a6c = snapshot;
    f.states.executeMayEndPetting(0, 0);
    assert.deepEqual(cues(f), snapshot === 2 ? [1] : snapshot === 3 ? [164]
      : snapshot <= 6 ? [165] : []);
    assert.equal(f.calls.at(-1)[0], "pop");
  });
}
test("MayEndPetting low modes reach actual cleanup without synthesizing an idle state", () => {
  for (const mode of [-1,0,1]) {
    const f = fixture({ mode });
    delete f.world.cleanUpAfterPetting;
    assert.throws(() => f.states.executeMayEndPetting(0, 0), /getPettingCursorManager/);
    assert.equal(f.actor.stateMachine.field4, 0x34);
    assert.equal(f.calls.filter(([n]) => n === "pop").length, 1);
  }
});
test("AfterPetting entry resets (1,5), chooses native UAction189, then falls through to playback", () => {
  const f = fixture({ skip: true });
  delete f.world.canGoToSleepAfterPetting;
  randoms(f, [200]);
  assert.equal(f.states.dispatchPettingState(0x36, 1, 0), true);
  assert.deepEqual(f.calls, [["resetStack",1,5], ["pushUAction",189], ["pop"]]);
});
test("AfterPetting sleep branch has no cue and successful sleep returns even before the exit flag", () => {
  for (const asleep of [false,true]) {
    const f = fixture({ skip: true });
    f.world.canGoToSleepAfterPetting = () => { f.calls.push(["sleep"]); return asleep; };
    randoms(f, [0]);
    f.states.executeAfterPetting(1, 1);
    assert.deepEqual(f.calls, [["resetStack",1,5], ["sleep"], ...(!asleep ? [["resetEyelids"]] : [])]);
  }
});
test("AfterPetting exit and completion obey the same gate/output split as UpsetPetting", () => {
  const exited = fixture();
  exited.states.executeAfterPetting(0, 1);
  assert.deepEqual(exited.calls, [["resetEyelids"]]);
  for (const skip of [true,false]) {
    for (const mask of [0,1,2,3]) {
      const f = fixture({ skip, mask });
      f.states.executeAfterPetting(0, 0);
      assert.deepEqual(f.calls, [["pop"], ...(!skip && (mask & 1) ? [["cleanUpAfterPetting"]] : [])]);
    }
  }
});

test("COMPOSITION: contact, gestures, native state/SCP execution and cleanup resume the actual goal plan", () => {
  const f = fixture({ region: 1 }), a = f.actor, s = a.execution, world = f.world;
  let tick = 12;
  const raw = { words: Array(128).fill(0), field90: 0, field94: 0, field98: 0,
    field84: -1, savedPositions: Array(10).fill(0) };
  const source = [2, 7, 8, 0x40000063];
  const action = { field4: 1, field8: 0, fieldc: 0, field10: 0, field14: 0, field16: 3,
    field18: 0, field1a: 0, field1c: 0 };
  Object.assign(s, { field3e18: tick, field31fc: 0, field3200: 0,
    flag2d49: 0, field3068: 0, field306c: 0, field2d64: 0, flag2d60: 0,
    field31b8: 4, field3084: 3, field31bc: 0, field3088: 0, field31f8: 20,
    field2f94: 0, field304c: 12, field302c: 0, field3028: 0, field3030: -1,
    field3374: null, field3384: null, field2f90: 0, field2df4: 0, field2df0: 0,
    field3364: 0, field2d54: 0, flag2dc4: 0, field32ec: 0,
    field3080: { field150: 3 }, field33c4: source, field33a4: 269,
    field2dc0: 0, field301e: -1, flag3015: 0, field1d8: 0, flag3389: 0 });
  a.stackReset = { activeStack: 0, stacks: [raw], selectorValues: Array(150).fill(0),
    normalActions: Array(269).fill(action) };
  a.fudgers = { "0xb38": { field8: 0, field4: 0, field20: 0 },
    "0xa80": { field8: 0, field4: 0, field20: 0 } };
  a.drawRect = { left: 10, top: 20, right: 50, bottom: 70 };
  Object.assign(a.stateMachine, { field4: 0, field8: 0, field38: 0, field3c: 0,
    field34: 0, flag40: 0, flag41: 0 });
  for (let offset = 0xc; offset <= 0x30; offset += 4) a.stateMachine[`field${offset.toString(16)}`] = 0;
  const machine = createNativePetState(a, world);
  const queue = createNativeScriptQueue(a, world);
  const stored = createNativeStoredActions(a, world);
  const transitions = createNativeActionTransitions(a, world);
  const primary = createNativePrimaryActionCommands(a, world);
  const core = createNativeStackCommandStep(a, world);
  const frames = createNativeFrameUpdate(a, world);
  const petting = createNativePetting(a, world);
  delete world.pushUAction; delete world.getStackRemaining; delete world.whichRegionBeingPet;
  delete world.getCursorMovement; delete world.hasUserStoppedPetting; delete world.isPetGettingMoreIntimate;
  delete world.cleanUpAfterPetting;
  Object.assign(s, { flag496c: 0, flag4a74: 0, flag4a7c: 0, flag4916: 0,
    field3d50: { flag20: 1 }, field3d44: {}, field3b6c: 0, field3b64: null, field3310: 7 });
  Object.assign(s.field3080, { field150: 9, fieldc: { field184: { field8: 9, fieldc: 0 } },
    field9a20: Array.from({ length: 9 }, (_, i) => i), field184: { field35cc: Array(9).fill(0) } });
  f.globals.field274 = 0;
  Object.assign(f.globals, { flag2db: 0, flag2dc: 0, flag2dd: 0 });
  const fuzz = new Int32Array(9).fill(3);
  s.field3080.fieldc.field184.field1da70 = fuzz;
  s.field338c = 0;
  s.field3d50.field10 = a;
  s.field3d50.field14 = Array.from({ length: 10 }, () => ({
    field4: 20000, field34: 1, field38: 10, flag138: 0,
    field40: { field4: 100, field34: 1, field38: 5, field44: 19, field48: 19, field4c: -1 },
  }));
  const resumedPlan = s.field3d50.field14[0].field40;
  const cursorManager = { field128: 2, field12c: 0, field138: 0, field134: 2,
    field124: { words: Array(4096).fill(0), field90: 0, field98: 0 },
    commandLengths: cursorCommands.map(row => row.length),
    commandTransitions: cursorCommands.map(row => [row[0], row.at(-1)]) };
  Object.assign(world, {
    getPettingCursorManager: () => cursorManager,
    dispatchPettingPlan(owner, plan) {
      assert.equal(owner, a); assert.equal(plan, resumedPlan);
      assert.equal(plan.field34, 1); assert([4, 5].includes(plan.field38));
      f.calls.push(["plan-dispatch", plan.field4, plan.field38]);
    },
    getPettingHeldSprite: () => null,
    getPettingDefaultArea: () => ({}),
    getPettingSpriteRect: () => ({ left: 0, top: 0, right: 1000, bottom: 1000 }),
    getPettingRelativePoint: () => ({ x: 30, y: 50 }),
    getPettingRelativeRect: () => a.drawRect,
    isPettingSceneConstrained: () => false,
    getPettingCartesianPose: () => ({ field0: 0, field2: 0, field144: Array(9).fill(5),
      field544: { points: Array(9).fill([20, 30, 0]) } }),
    queryPettingGoal: () => 0,
    getEmptySprite: () => ({}),
    // Explicit control-fixture host effects; no replacement runtime is installed.
    rewardPetting: () => f.calls.push(["reward"]),
    beginPettingInteraction: () => f.calls.push(["begin"]),
    readPettingTraitDescriptor: (_, owner, trait, out) => { out.field4 = -1; },
    getPettingFuzzCursor: () => ({ field3650: new Uint32Array(144) }),
    getPettingFuzzBackup: () => new Uint32Array(144),
    nextMilliseconds: () => tick * 17,
    newState: (_, next) => machine.newState(next),
    petStateMachineNewState: (_, next) => machine.baseNewState(next),
    dispatchPetState(_, state, enter, exit) {
      if (state.field4 === 0 && !enter && exit) return; // Prior-state exit is an inert fixture boundary.
      if (!f.states.dispatchPettingState(state.field4, enter, exit)) {
        throw new Error(`Unreconstructed state ${state.field4}`);
      }
    },
    getPrimaryActionWords: (_, base) => base,
    pushStoredAction: (_, ...args) => stored.pushStoredAction(...args),
    pushTransitionToNeutralPos: (_, neutral) => transitions.pushTransitionToNeutralPos(neutral),
    popPetScript: (_, output) => frames.popPetScript(output),
    getPetFrameUpdateTick: () => tick,
    enablePrimaryActions: true,
    executePrimaryActionCommand: (_, ...args) => primary.execute(...args),
    getFrameUpdateDrawRect: () => a.drawRect,
    stepStackCommands: (_, context) => core.stepCommands(context),
    saveStackPlaybackReference(_, increment) {
      s.field3084 = s.field31b8; s.field3088 = s.field31bc; s.flag2d49 = 1;
      if (increment) s.field31bc++;
    },
    // Explicit inert geometry/physics fixture; queue, core, state and gate are REAL.
    updateFrameUpdateFrame() {},
    getFrameUpdateAlignment: () => 64,
    moveStackPlaybackRect() {},
    getFrameUpdateHoldPoint: () => ({ x: 20, y: 30 }),
    constrainFrameUpdateRect() {}, contactFrameUpdate() {},
    publishFrameUpdateRect: (_, context) => { a.drawRect = context.drawRect; },
    queueFrameUpdateAlignment: (_, self, align, end) => queue.queueStackWords([align, end]),
    getStackPlaybackResources: () => s.field3080,
    getStackPlaybackGlueBall: () => 1,
    checkStackPlaybackAlignment: () => 0,
    moveStackPlaybackRectBall() {},
    getStackPlaybackOtherPet: () => null,
  });
  // Keep contact active through the first action; release precedes the continuation.
  f.globals.flag2da = 1;
  petting.handlePetting();
  assert.equal(a.stateMachine.field4, 0x34);
  assert.equal(a.pettingModes[0], 2);
  assert.equal(raw.field90, 0, "Entry's same-tick skip does not manufacture queued frames.");
  delete world.newState; // Continuation uses the executor's actual StateMachine default.
  tick++;
  f.states.executePetting(0, 0);
  assert.equal(s.field3030, 268, "Native mode-two region-one UAction175 was mapped, loaded and started.");
  assert.equal(s.field31b8, 8, "Real command core consumed alignment frame 7 and yielded frame 8.");
  assert.equal(s.field3e18, tick);
  assert.equal(s.field4b68, 1);
  const cursor = raw.field98;
  f.states.executePetting(0, 0);
  assert.equal(raw.field98, cursor, "Same-tick executor does not advance actual queued words.");
  tick++;
  f.globals.flag2da = 0;
  world.nextRandom = () => 0;
  world.mapTraitToRange = (_, trait) => trait === 2 ? 20 : 3;
  f.states.executePetting(0, 0);
  assert.equal(a.stateMachine.field4, 0x35, "Actual native state machine enters the now-supported continuation.");
  assert.equal(a.stateMachine.fieldc, 0x35);
  assert.equal(s.field4a6c, 2, "MayEndPetting snapshots the original mode.");
  assert.equal(a.pettingModes[0], 1, "Its native mode-decay executes after the prior action completes.");
  assert.equal(s.field3030, 210, "Snapshot mode 2 queues and actually starts mapped UAction1.");
  assert.equal(s.field31b8, 8);
  assert.equal(s.field3e18, tick, "MayEndPetting's second pop passes through the real frame gate.");
  assert.equal(s.flag214, 1);
  tick++;
  f.states.executeMayEndPetting(0, 0);
  assert.equal(s.field3030, -1, "The continuation's own actionDone executes before cleanup.");
  assert.equal(a.stateMachine.field4, 0x35, "Cleanup does not invent an idle transition.");
  assert.deepEqual([...fuzz], Array(9).fill(0));
  assert.deepEqual(cursorManager.field124.words.slice(0, cursorManager.field124.field90), cursorCommands[9].slice(1));
  assert.equal(cursorManager.field128, 0);
  assert.deepEqual(f.calls.filter(([name]) => name === "plan-dispatch"), [["plan-dispatch", 100, 4]]);
  assert.equal(resumedPlan.field38, 5);
  assert.equal(resumedPlan.field44, 20);
  assert.equal(resumedPlan.field48, 20);

  const reference = target => {
    const value = { field0: NATIVE_REFERENCE_LINK_VTABLE, fieldc: target };
    value.field4 = value; value.field8 = value; return value;
  };
  Object.assign(s, { field3430: { field0: { address: 0x5b888c }, flag8: 1, field10c: 3,
    field110: [], field114: 0 }, field3c38: null, flag3669: 0,
    field4b64: { flag5bc80: 1, flag5bbb0: 0 }, field4bd4: 0, field3e1c: 0, field3ed0: 0,
    flag3ed4: 0, field4930: reference(null), field4928: 0,
    field3d54: createNativeEmotionManager(), field3ce8: null,
    field3d48: constructNativeGlobalPetStateMachine({}),
    field3d4c: null, field330c: null, flag490c: 1 });
  createNativePetEmotions(a, world).initEmotions(s.field3d54);
  const history = new Int32Array(32);
  Object.assign(s, { field3ed8: reference(null), field3ba0: history, field3ba4: 0, field3ba8: 8,
    flag3666: 0, flag3690: 0, flag3b9c: 1 });
  for (const [field, side] of [["field140", "left"], ["field144", "top"],
    ["field148", "right"], ["field14c", "bottom"]]) {
    Object.defineProperty(s, field, {
      get() { return a.drawRect[side]; }, set(value) { a.drawRect[side] = value; },
    });
  }
  const scene = { field0: NATIVE_WORLD_SCENE_VTABLE, flag8: 1, field10c: 3,
    field110: [a], field114: 1 };
  Object.assign(f.globals, { flag29: 0, flag2b: 0, flag1d: 0, flag2c4: 0, flag2d0: 0,
    field274: 1, field348: 0, field34a: 0, field368: tick, field370: 100,
    field2f8: 30, field2fc: 50 });
  const runtimeCursor = {}, order = [];
  const getPose = world.getPettingCartesianPose;
  world.getPettingCartesianPose = function (...args) {
    order.push(["contact", f.globals.field368]); return getPose.apply(this, args);
  };
  let dirtyFlag = s.flag3666;
  Object.defineProperty(s, "flag3666", {
    get() { return dirtyFlag; },
    set(value) { dirtyFlag = value; order.push(["history", f.globals.field368]); },
  });
  Object.defineProperty(s.field4b64, "flag5bbb0", {
    get() { order.push(["lifecycle", f.globals.field368]); return 0; },
  });
  const runtime = createNativeWorldUpdate(f.globals, world);
  Object.assign(world, {
    global66a810: { field4: reference(scene), field14: reference(null), field24: reference(null), field58: [] },
    global66a678: 0, global66a098: reference(null), global66a088: reference(null),
    getCursorSprite: () => runtimeCursor,
    getPetFrameUpdateTick: () => f.globals.field368,
    getPetUpdateSceneName: () => "Family Room",
    getPettingSpriteRect: (_owner, target) => target.drawRect,
    // Explicit subsystem fixtures, not production implementations of the other interactions.
    handleEvents: () => order.push("events"),
    handleMiscEnvironment: () => order.push("environment"),
    handleMiscLayering: () => order.push("layering"),
    handleSocialAwareness: () => order.push("social"),
    handleUserTugging: () => order.push("tugging"),
    handleBiorhythms: () => order.push("biorhythms"),
    handleCaseZSort: () => order.push("case-z"),
    updateShiftSprite: () => order.push("shift"),
    updateWorldCursorPosition: (_cursor, point, x, y) => { point.x = x; point.y = y; },
    applyPettingCursorFrame: (_cursor, manager, frame) => {
      assert.equal(manager, cursorManager); order.push(["cursor", frame, f.globals.field368]);
    },
    collectWorldSpriteOrdinals: () => order.push("ordinals"),
    updateWorldSceneCollisions: () => order.push("collisions"),
    collectWorldFrameOutput: () => order.push("collect"),
    publishWorldFrameOutput: () => order.push("publish"),
    resolveWorldSceneChanges: () => order.push("resolve"),
  });
  runtime.update();
  assert.equal(f.globals.field368, tick + 1);
  assert.equal(f.globals.field370, 99);
  assert.deepEqual(order.filter(Array.isArray).slice(0, 4), [
    ["cursor", 123, tick + 1], ["contact", tick + 1], ["history", tick + 1], ["lifecycle", tick + 1],
  ]);
  assert.equal(s.field3ba4, 1);
  assert.equal(s.field3ba0, history);
  assert.deepEqual(Array.from(history.slice(0, 4)), [10, 20, 50, 70]);
  assert.equal(world.global66a678, 0);
  assert.equal(s.field3e1c, 1);
  assert.equal(s.field3d54.field10, 39);
  assert.equal(s.flag490c, 0);
  assert.equal(resumedPlan.field44, 22);
  assert.deepEqual(f.calls.filter(([name]) => name === "plan-dispatch").slice(-2),
    [["plan-dispatch", 100, 5], ["plan-dispatch", 100, 4]]);
});

for(const state of[0x34,0x35,0x36,0x37])test(`petting state ${state} cleanup task suspends once and preserves native failure`,()=>{const f=fixture({mode:1,newborn:state===0x34,stopped:true});f.world.nextRandom=()=>0;f.world.cleanUpAfterPetting=()=>assert.fail('explicit task override wins');let count=0;const error={nativeCode:71};f.world.cleanUpAfterPettingTask=function*(a){assert.equal(this,f.world);assert.equal(a,f.actor);count++;yield 'cleanup';throw error;};const task=f.states.dispatchPettingStateTask(state,0,0);assert.equal(task.next().value,'cleanup');const before=f.calls.slice();assert.equal(count,1);assert.throws(()=>task.next(),e=>e===error);assert.deepEqual(f.calls,before);assert.equal(count,1);});
test('petting state transition task preserves prefix and explicit task precedence',()=>{const f=fixture({mode:3});f.world.newState=()=>assert.fail('task override wins');let count=0;f.world.newStateTask=function*(a,id){assert.equal(a,f.actor);assert.equal(id,0x34);count++;yield 'transition';};const task=f.states.executeUpsetPettingTask(0,0);assert.equal(task.next().value,'transition');assert.equal(count,1);assert.equal(task.next().done,true);assert.equal(count,1);});

test('real petRegionSwitch task retains mode and flag writes across transition',()=>{const f=fixture({mode:2});const seen=[];f.world.setPettingMode=(a,mode)=>seen.push(mode);f.world.newStateTask=function*(a,id){assert.equal(a,f.actor);assert.equal(id,0x34);assert.equal(a.execution.flag4a75,0);yield 'region-transition';};f.actor.execution.flag4a75=1;const task=createNativePetting(f.actor,f.world).petRegionSwitchTask(0);assert.equal(task.next().value,'region-transition');assert.deepEqual(seen,[3]);assert.equal(task.next().done,true);assert.deepEqual(seen,[3]);});
test("AfterPetting sleep runs the native CanGoToSleepAfterPetting 4d6330 when no host binding exists", async () => {
  const f = fixture({ skip: true });
  delete f.world.canGoToSleepAfterPetting;
  // The goal token and its two empty references live in the Pet's native stack frame.
  const {createNativeRuntimeMemory}=await import('../../web/shared/native-runtime-memory.js'),{createNativeActorStorage}=await import('../../web/petz/native-actor-storage.js');
  const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),real=createNativeActorStorage(heap,heap.hostServices.allocateNativePetConstruction(0x4be4),'pet'),head={};head.field4=head;head.field8=head;
  Object.assign(real.execution,f.actor.execution,{field3d50:{field0:{address:0x5bf1ec}}});Object.assign(real,{stateMachine:f.actor.stateMachine,pettingModes:f.actor.pettingModes});const empty={field130:{field4:0},head};
  Object.assign(f.world,heap.hostServices,{global66acf8:empty,resolveReferenceLinkHead:a=>a.head});f.actor=real;f.states=createNativePettingStates(real,f.world);
  const added = [];
  f.world.invokeNativeSleepAfterPettingManagerVirtual = (_a, _m, _t, slot, ...args) => { added.push(slot === 0x10 ? [slot, args[0].field4, args[0].field38] : [slot, ...args]); };
  randoms(f, [0]);
  f.states.executeAfterPetting(1, 1);
  assert.deepEqual(added, [[0x34, -1, 0], [0x10, 86, 98]]);
  assert.equal(f.actor.execution.flag4a74, 1);
  assert.deepEqual(f.calls.slice(0, 1), [["resetStack",1,5]]);
});
