import test from "node:test";
import assert from "node:assert/strict";
import { createNativePetting, NATIVE_PETTING_ACTIONS } from "../../web/petz/native-petting.js";
import { createNativePettingCleanup } from "../../web/petz/native-petting-cleanup.js";

test("shared goal cleanup keeps the petting task and looks up the cursor service on execution", () => {
  const actor = {}, world = {};
  const goals = createNativePettingCleanup(actor, world);
  const petting = createNativePetting(actor, world, goals);
  assert.equal(petting.cleanUpAfterPetting, goals.cleanUpAfterPetting);
  const pending = petting.cleanUpAfterPettingTask();
  const sentinel = new Error("cursor callback");
  world.getPettingCursorManager = function(receiver) {
    assert.equal(this, world);
    assert.equal(receiver, actor);
    throw sentinel;
  };
  assert.throws(() => pending.next(), error => error === sentinel);
  assert.throws(() => petting.cleanUpAfterPetting(), error => error === sentinel);
});

function fixture(kind = 0) {
  const actor = { execution: { flag4a75: 9, field339c: 1500 }, stateMachine: { field4: 0x34 },
    pettingModes: Array.from({ length: 40 }, (_, i) => i + 10) };
  const calls = [];
  const world = {
    getScriptCallbackGlobals() { return { field30: 1 }; },
    getAdjValue(owner, adjective) { assert.equal(owner, actor); assert.equal(adjective, 1); return kind; },
    whichBallBeingPet() { return -1; },
    nextRandom() { return 0; },
    resetStack(...args) { calls.push(["reset", ...args]); },
    pushStoredAction(...args) { calls.push(["cue", ...args]); return 23; },
    newState(...args) { calls.push(["state", ...args]); },
  };
  return { actor, world, calls, native: createNativePetting(actor, world) };
}

test("cursor movement retains the native unset-X sentinel and rounded, wrapped distance", () => {
  const f = fixture(), s = f.actor.execution;
  s.field4a64 = -1;
  assert.equal(f.native.getCursorMovement(), 1);
  const cursor = {};
  f.world.getCursorSprite = () => cursor;
  f.world.getPettingRelativePoint = (actor, target) => {
    assert.equal(actor, f.actor); assert.equal(target, cursor);
    return { x: 3, y: 4 };
  };
  Object.assign(s, { field4a64: 0, field4a68: 0 });
  assert.equal(f.native.getCursorMovement(), 5);
  for (const [x, y, result] of [[1, 1, 1], [2, 2, 3], [0, 0, 0], [46341, 0, 0], [65536, 0, 0]]) {
    f.world.getPettingRelativePoint = () => ({ x, y });
    assert.equal(f.native.getCursorMovement(), result);
  }
  s.field4a64 = 2147483647;
  f.world.getPettingRelativePoint = () => ({ x: -2147483648, y: 0 });
  assert.equal(f.native.getCursorMovement(), 1);
  f.world.getPettingRelativePoint = () => Promise.resolve({ x: 0, y: 0 });
  assert.throws(() => f.native.getCursorMovement(), /synchronous getPettingRelativePoint/);
});

function stoppedFixture() {
  const f = fixture();
  f.shell = { flag2da: 1, flag2db: 0, flag2dc: 0, flag2dd: 0 };
  f.point = { x: 10, y: 20 };
  f.rect = { left: 10, top: 20, right: 30, bottom: 40 };
  f.world.getPettingRelativeRect = (actor, target) => {
    assert.equal(actor, f.actor); assert.equal(target, f.actor); return f.rect;
  };
  f.world.getScriptCallbackGlobals = () => f.shell;
  f.world.getCursorSprite = () => ({});
  f.world.getPettingRelativePoint = () => f.point;
  f.world.getCursorMovement = () => 1;
  return f;
}
test("stopping uses a ten-pixel expanded half-open rectangle and all four button-history bytes", () => {
  const f = stoppedFixture();
  for (const [x, y, stopped] of [[0, 10, false], [39, 49, false], [-1, 20, true],
    [40, 20, true], [10, 9, true], [10, 50, true]]) {
    f.point = { x, y };
    assert.equal(f.native.hasUserStoppedPetting(), stopped);
  }
  f.point = { x: 20, y: 30 };
  for (const name of Object.keys(f.shell)) {
    Object.keys(f.shell).forEach(key => { f.shell[key] = key === name ? 1 : 0; });
    assert.equal(f.native.hasUserStoppedPetting(), false);
  }
  Object.keys(f.shell).forEach(key => { f.shell[key] = 0; });
  assert.equal(f.native.hasUserStoppedPetting(), true);
  f.shell = { flag2da: 1 };
  assert.equal(f.native.hasUserStoppedPetting(), false, "Later bytes are not read after the first pressed byte.");
});
test("stopping preserves fresh shell/point reads and the brush-only stationary exception", () => {
  const f = stoppedFixture(), reads = [];
  f.world.getScriptCallbackGlobals = () => {
    reads.push("shell");
    return reads.length === 1 ? { flag2da: 0 } : { flag2db: 1 };
  };
  f.world.getCursorMovement = () => { reads.push("movement"); return 0; };
  f.world.getPettingRelativePoint = () => { reads.push("point"); return f.point; };
  f.world.isUserHoldingBrush = () => { reads.push("brush"); return true; };
  assert.equal(f.native.hasUserStoppedPetting(), false);
  assert.deepEqual(reads, ["shell", "shell", "movement", "point", "brush"]);
  f.world.getScriptCallbackGlobals = () => ({ flag2da: 1 });
  f.world.isUserHoldingBrush = () => false;
  assert.equal(f.native.hasUserStoppedPetting(), true);
  delete f.world.getCursorMovement;
  Object.assign(f.actor.execution, { field4a64: 0, field4a68: 0 });
  let points = 0;
  f.world.getPettingRelativePoint = () => ++points === 1 ? { x: 1, y: 0 } : { x: 40, y: 20 };
  assert.equal(f.native.hasUserStoppedPetting(), true);
  assert.equal(points, 2, "Final containment uses a fresh cursor point, not the movement snapshot.");
});
test("expanded stop bounds retain signed overflow rather than clamping screen coordinates", () => {
  const f = stoppedFixture();
  f.rect.left = -2147483648;
  assert.equal(f.native.hasUserStoppedPetting(), true);
  f.rect = { left: 10, top: 20, right: 2147483647, bottom: 40 };
  assert.equal(f.native.hasUserStoppedPetting(), true);
});

test('stopping resolves native relative bounds from actual actor storage without a rectangle callback',async()=>{
  const {createNativeRuntimeMemory}=await import('../../web/shared/native-runtime-memory.js');
  const {createNativeActorStorage}=await import('../../web/petz/native-actor-storage.js');
  const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),actor=createNativeActorStorage(heap,heap.hostServices.allocateNativePetConstruction(0x4be4),'pet');
  Object.assign(actor.execution,{field0:{address:0x5b88c0},field140:10,field144:20,field148:30,field14c:40});
  const point={x:39,y:49},world={global66ab54:null,getScriptCallbackGlobals:()=>({flag2da:1}),getCursorSprite:()=>({}),getPettingRelativePoint:()=>point,getCursorMovement:()=>1};
  const api=createNativePetting(actor,world);assert.equal(api.hasUserStoppedPetting(),false);point.x=40;assert.equal(api.hasUserStoppedPetting(),true);
  actor.execution.field148=31;assert.equal(api.hasUserStoppedPetting(),false);assert.deepEqual(heap.stackDiagnostics(),{frames:0,bytes:0});
});

test('intimacy maps its history span through the retained Personality owner by default',()=>{
  const f=fixture(),s=f.actor.execution,indices=[];s.field0={address:0x5b88c0};s.field3d44={field14:f.actor};s.field4b64={field5bb84:null};
  f.world.getPettingModeHistory=(_,index)=>{indices.push(index);return 3;};
  assert.equal(f.native.isPetGettingMoreIntimate(),true);assert.equal(Math.max(...indices),7);
  s.field3d44=null;assert.throws(()=>f.native.isPetGettingMoreIntimate(),/live Personality owner/);
});
for (const [kind, mode, threshold] of [[0, 2, 15], [0, 3, 15], [0, 4, 15], [0, 5, 5],
  [1, 2, 15], [1, 3, 75], [1, 4, 5], [1, 5, 5]]) {
  test(`intimacy species ${kind} mode ${mode} uses the exact ${threshold}% boundary`, () => {
    const f = fixture(kind);
    f.actor.pettingModes.fill(mode);
    f.world.mapTraitToRange = (actor, ...args) => {
      assert.equal(actor, f.actor); assert.deepEqual(args, [1, 10, 6]); return 6;
    };
    f.world.nextRandom = () => (threshold - 1) * 4;
    assert.equal(f.native.isPetGettingMoreIntimate(), true);
    f.world.nextRandom = () => threshold * 4;
    assert.equal(f.native.isPetGettingMoreIntimate(), false);
  });
}
test("intimacy compares older then newer modes and stops reading/RNG after a mismatch", () => {
  const f = fixture(), reads = [];
  f.world.mapTraitToRange = () => 10;
  f.world.getPettingModeHistory = (_, index) => { reads.push(index); return index === 2 ? 3 : 2; };
  delete f.world.nextRandom;
  assert.equal(f.native.isPetGettingMoreIntimate(), false);
  assert.deepEqual(reads, [1, 0, 2, 1]);
});
test("intimacy rereads live mode branches and uses native low-byte chance overrides", () => {
  const f = fixture(1), values = [2, 2, 4];
  f.world.mapTraitToRange = () => 1;
  f.world.getPettingModeHistory = () => values.shift();
  f.world.percentChance = (actor, threshold) => {
    assert.equal(actor, f.actor); assert.equal(threshold, 5); return 256;
  };
  assert.equal(f.native.isPetGettingMoreIntimate(), false);
  assert.deepEqual(values, []);
  f.world.mapTraitToRange = () => Promise.resolve(6);
  assert.throws(() => f.native.isPetGettingMoreIntimate(), /synchronous mapTraitToRange/);
});

test("native petting owns initialization and shifts the original 40-slot mode storage", () => {
  const f = fixture(), original = f.actor.pettingModes;
  f.native.setPettingMode(7);
  assert.equal(f.actor.pettingModes, original);
  assert.deepEqual(original, [7, ...Array.from({ length: 39 }, (_, i) => i + 10)]);
  assert.equal(f.native.getPettingModeHistory(39), 48);
  f.native.initPettingModes();
  assert.deepEqual(original, Array(40).fill(0));
  assert.throws(() => f.native.getPettingModeHistory(-1), /0\.\.39/);
  assert.throws(() => f.native.getPettingModeHistory(40), /0\.\.39/);
  delete f.actor.pettingModes;
  assert.throws(() => f.native.initPettingModes(), /40-slot/);
});

const regions = [
  [0,4,4,6,7,2,2,2,2,1,1,1,1,6,6,1,1,3,3,3,3,3,3,3,3,1,7,7,1,1,2,2,2,6,6,3,3,2,2,2,2,2,4,4,5,5,5,5,5,5,4,4,4,4,4,4,2,2,1,1,1,1,1,1,3,3],
  [0,4,1,1,1,1,1,1,6,1,3,3,3,4,3,1,2,6,1,2,7,4,4,4,3,4,1,1,1,1,1,1,6,1,3,3,3,4,3,1,2,6,1,2,7,4,4,4,3,6,7,2,2,1,2,2,1,2,5,5,5,5,5,5,2,2],
];
for (const kind of [0, 1]) {
  test(`native contact classifier preserves every ${kind === 0 ? "cat" : "dog"} ball mapping`, () => {
    const f = fixture(kind), observed = [];
    for (let ball = -1; ball <= 64; ball++) {
      f.world.whichBallBeingPet = () => ball;
      observed.push(f.native.whichRegionBeingPet());
    }
    assert.deepEqual(observed, regions[kind]);
    for (const ball of [-2147483648, -2, 65, 2147483647]) {
      f.world.whichBallBeingPet = () => ball;
      assert.equal(f.native.whichRegionBeingPet(), 6);
    }
  });
  for (const region of [3, 4]) {
    test(`native region ${region}, species ${kind}: mode then reset, exact mapped cue, state`, () => {
      const f = fixture(kind), ua = region === 3 ? 190 : 193;
      f.world.resetStack = (...args) => {
        assert.equal(f.actor.pettingModes[0], 1);
        f.calls.push(["reset", ...args]);
      };
      assert.equal(f.native.petRegionSwitch(region), undefined);
      assert.deepEqual(f.calls, [["reset", f.actor, 1, 5],
        ["cue", f.actor, NATIVE_PETTING_ACTIONS[ua][kind], -1, 0], ["state", f.actor, 0x37]]);
      assert.equal(f.actor.execution.flag4a75, 9);
      assert.equal(f.actor.stateMachine.field4, 0x34, "Transition belongs to the state engine, not this producer.");
    });
  }
  for (const raw of [0, 199, 200, 399, 400]) {
    test(`native region 5 species ${kind}, raw rand ${raw}: real reaction predicate`, () => {
      const f = fixture(kind); let draws = 0;
      f.world.nextRandom = () => { draws++; return raw; };
      f.native.petRegionSwitch(5);
      const bad = (raw >> 2) % 100 < 50;
      assert.equal(draws, 1);
      assert.deepEqual(f.calls, [["reset", f.actor, 1, 5],
        ["cue", f.actor, bad ? [108, 219][kind] : [210, 305][kind], -1, 0],
        ["state", f.actor, 0x37]]);
    });
  }
  test(`species ${kind} direct action bounds use the original fallback UAction 1`, () => {
    const f = fixture(kind);
    f.actor.execution.field339c = [108, 219][kind];
    f.native.petRegionSwitch(5);
    assert.deepEqual(f.calls[1], ["cue", f.actor, [210, 305][kind], -1, 0]);
  });
}

test("classifier reads contact first and rereads species on the non-cat branch", () => {
  const f = fixture(), events = [], kinds = [2, 1];
  f.world.whichBallBeingPet = () => { events.push("ball"); return 1; };
  f.world.getAdjValue = () => { events.push("species"); return kinds.shift(); };
  assert.equal(f.native.whichRegionBeingPet(), 1);
  assert.deepEqual(events, ["ball", "species", "species"]);
  f.world.getAdjValue = () => 2;
  assert.equal(f.native.whichRegionBeingPet(), 6);
  delete f.world.whichBallBeingPet;
  assert.throws(() => f.native.whichRegionBeingPet(), /getPettingHeldSprite/);
});

for (const state of [0x33, 0x34, 0x35, 0x36, 0x37, 0x38]) {
  test(`native AmIPetting state ${state} and ordinary region use shared state-machine ownership`, () => {
    const f = fixture();
    f.actor.stateMachine.field4 = state;
    f.actor.execution.field3d04 = 0x1234;
    assert.equal(f.native.amIPetting(), state >= 0x34 && state <= 0x37);
    f.native.petRegionSwitch(6);
    assert.equal(f.actor.pettingModes[0], state === 0x34 ? 3 : 2);
    assert.equal(f.actor.execution.flag4a75, 0);
    assert.deepEqual(f.calls, [["state", f.actor, 0x34]]);
  });
}

test("shell mode zero ignores even a missing region and cannot queue reaction cues", () => {
  const f = fixture();
  f.world.getScriptCallbackGlobals = () => ({ field30: 0 });
  f.actor.execution.flag4a75 = 0;
  delete f.world.resetStack;
  delete f.world.pushStoredAction;
  f.native.petRegionSwitch(undefined);
  assert.equal(f.actor.pettingModes[0], 2);
  assert.deepEqual(f.calls, [["state", f.actor, 0x34]]);
});

test("percent virtual result tests AL, not truthiness or the full integer", () => {
  const f = fixture();
  delete f.world.nextRandom;
  // The production breed-module percentChance (420b90, SETL AL) returns a boolean.
  for (const [value, expected] of [[0, 4], [256, 4], [1, 3], [-1, 3], [0xffffffff, 3], [false, 4], [true, 3]]) {
    f.world.percentChance = (actor, threshold) => { assert.equal(threshold, 50); return value; };
    assert.equal(f.native.getBadPetReaction(), expected);
  }
});

test("overridden reaction 2 selects one of TWO native UActions, not a random range", () => {
  for (const raw of [0, 3, 4, 7, 8]) {
    const f = fixture(1), cues = [];
    f.world.getBadPetReaction = () => 2;
    f.world.nextRandom = () => raw;
    f.world.pushUAction = (_, cue) => cues.push(cue);
    f.native.petRegionSwitch(5);
    assert.deepEqual(cues, [96, (raw >> 2) % 2 === 1 ? 7 : 19]);
    assert.equal(f.calls.at(-1)[2], 0x37);
  }
});

test("unknown reaction still transitions, and unknown species does not execute a dog-only cue", () => {
  const f = fixture(2);
  f.native.petRegionSwitch(5);
  assert.deepEqual(f.calls, [["reset", f.actor, 1, 5], ["state", f.actor, 0x37]]);
  f.calls.length = 0;
  f.world.getBadPetReaction = () => 99;
  f.native.petRegionSwitch(5);
  assert.deepEqual(f.calls, [["reset", f.actor, 1, 5], ["state", f.actor, 0x37]]);
});

test("callbacks are synchronous, live, receiver-preserving and retain preceding writes on failure", () => {
  const f = fixture();
  f.world.resetStack = function () {
    assert.equal(this, f.world);
    assert.equal(f.actor.pettingModes[0], 1);
    this.pushUAction = function (_, cue) {
      assert.equal(this, f.world);
      assert.equal(cue, 190);
      throw new Error("cue blocked");
    };
  };
  assert.throws(() => f.native.petRegionSwitch(3), /cue blocked/);
  assert.equal(f.actor.pettingModes[0], 1);
  assert.deepEqual(f.calls, []);
  for (const name of ["getScriptCallbackGlobals", "resetStack", "pushStoredAction", "newState"]) {
    const g = fixture();
    g.world[name] = () => Promise.resolve(0);
    assert.throws(() => g.native.petRegionSwitch(3), new RegExp(`synchronous ${name}`));
  }
  for (const name of ["getScriptCallbackGlobals", "resetStack", "pushStoredAction", "newState"]) {
    const g = fixture();
    delete g.world[name];
    assert.throws(() => g.native.petRegionSwitch(3), new RegExp(name));
  }
});

test("executor-only mapped cues retain native missing-map fallback and species rereads", () => {
  const f = fixture();
  f.native.pushUAction(197);
  assert.deepEqual(f.calls, [["cue", f.actor, 330, -1, 0]]);
  f.calls.length = 0;
  const species = [0, 1];
  f.world.getAdjValue = () => species.shift();
  f.native.pushUAction(198);
  assert.deepEqual(f.calls, [["cue", f.actor, 273, -1, 0]]);
  const dog = fixture(1);
  assert.throws(() => dog.native.pushDogAction(100000), /field33b0/);
  dog.actor.execution.field33b0 = 1;
  dog.native.pushDogAction(100000);
  dog.native.pushDogAction(100001);
  assert.deepEqual(dog.calls, [["cue", dog.actor, 100000, -1, 0], ["cue", dog.actor, 305, -1, 0]]);
});

test('contact default reads actual held-reference fieldc and retains explicit missing-global boundary',()=>{
 const f=fixture();delete f.world.whichBallBeingPet;f.world.global66a088={fieldc:null};
 f.world.getScriptCallbackGlobals=()=>({flag2da:0});
 assert.doesNotThrow(()=>f.native.whichRegionBeingPet());
 f.world.global66a088.fieldc={};let seen;f.world.getPettingHeldType=(_,held,index)=>{seen=[held,index];return 7;};
 f.native.whichRegionBeingPet();assert.deepEqual(seen,[f.world.global66a088.fieldc,2]);
});
