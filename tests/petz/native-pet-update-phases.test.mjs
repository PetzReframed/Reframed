import test from "node:test";
import assert from "node:assert/strict";
import { createNativePetUpdatePhases } from "../../web/petz/native-pet-update-phases.js";
import { createNativeWorldUpdate, NATIVE_WORLD_SCENE_VTABLE } from "../../web/petz/native-world-update.js";
import { NATIVE_REFERENCE_LINK_VTABLE } from "../../web/petz/native-reference-link.js";
import { createNativeRuntimeMemory } from "../../web/shared/native-runtime-memory.js";

function reference(target = null, vtable = NATIVE_REFERENCE_LINK_VTABLE) {
  const value = { field0: vtable, fieldc: target };
  value.field4 = value; value.field8 = value;
  return value;
}
function fixture() {
  const events = [], cursor = {};
  const frame = { field0: 0, field2: 0, field144: [10],
    field544: { points: [[50, 50, 0]] } };
  const resources = { fieldc: { field184: { field8: 1, fieldc: 0 } }, field150: 1,
    field9a20: [0], field9cc: [], field184: { field35cc: [0], field74: [19], field3218: null } };
  const actor = { kind: "pet", id: 1, guidHex: "ab".repeat(16), field130: { field4: 0 },
    stateMachine: { field4: 0 }, execution: {
      field3430: { field0: { address: 0x5b888c }, flag8: 1, field10c: 3, field114: 0, field110: [] },
      field140: 0, field144: 0, field148: 100, field14c: 100,
      field3c38: null, flag3e0c: 0, field3ed8: reference(null, { address: 0x5b6400 }), field3b64: null,
      field3080: resources, field31cc: 100, field3b6c: 0,
      field4b64: { field462c: {}, field12d10: 150 },
      field3ba0: null, field3ba4: 0, field3ba8: 0,
    } };
  const shell = { field2f8: 50, field2fc: 50, flag2da: 0, flag2db: 0,
    flag2d0: 0, flag2d1: 0, field30: 1 };
  const salon = {};
  const world = { global66a088: reference(), global66a098: reference(),
    global66a810: { field4: reference(salon) }, global66a678: 0,
    getScriptCallbackGlobals: () => shell,
    findPetUpdateScene: (_, name) => { assert.equal(name, "Salon"); events.push("find"); return salon; },
    getPettingCartesianPose: (owner, resource, base) => {
      assert.equal(owner, actor); assert.equal(resource, resources); assert.equal(base, 0x31b8);
      events.push("pose"); return frame;
    },
    isPettingSceneConstrained: () => false,
    getModelBall: (_, ball) => { assert.equal(ball, 2); events.push("map"); return 0; },
    getCursorSprite: () => { events.push("cursor"); return cursor; },
    grabPetUpdateSprite: (owner, target, who, flag) => {
      assert.equal(owner, actor); assert.equal(who, cursor); assert.equal(flag, 0);
      events.push(["grab", target]);
    },
    petStateMachineNewState: (owner, value) => {
      assert.equal(owner, actor); assert.equal(value, 9);
      events.push("new-state"); actor.stateMachine.field4 = value;
    },
    allocatePetUpdateRectHistory: (owner, bytes) => {
      assert.equal(owner, actor); events.push(["allocate", bytes]);
      return Array(bytes / 4).fill(777);
    },
    freePetUpdateRectHistory: (owner, old) => {
      assert.equal(owner, actor); events.push(["free", old]);
    },
  };
  const base = (receiver, slot) => {
    assert.equal(receiver, actor.execution.field3430); events.push(["base", slot]);
  };
  return { actor, state: actor.execution, frame, resources, shell, world, events, cursor, salon,
    base, api: createNativePetUpdatePhases(actor, world, base) };
}
const named = f => f.events.map(event => Array.isArray(event) ? event[0] : event);

test("distinct phases call the genuine native scene traversal with canonical receivers", () => {
  const f = fixture();
  const child = { execution: { field3430: {
    field0: NATIVE_WORLD_SCENE_VTABLE, flag8: 1, field10c: 3, field114: 1, field110: [null],
  } } };
  f.state.field3430.field110 = [child];
  f.state.field3430.field114 = 1;
  const scene = createNativeWorldUpdate(f.shell, f.world);
  const api = createNativePetUpdatePhases(f.actor, f.world, scene.updateScenePhase);
  api.runInputPhase();
  api.runHistoryPhase();
  assert.equal(f.world.global66a678, 0);
  assert.deepEqual([f.state.flag3666, f.state.flag3690, f.state.flag3b9c], [1, 1, 0]);
  assert.deepEqual(f.state.field3ba0, [0, 0, 100, 100]);
  assert.equal(f.state.field3ba4, 1);
  assert.equal("runUpdate" in api, false);
});

test("base failure prevents later writes; absent and asynchronous traversal are rejected", () => {
  const f = fixture();
  assert.throws(() => createNativePetUpdatePhases(f.actor, f.world).runHistoryPhase(), /updateScenePhase/);
  assert.equal(f.state.flag3666, undefined);
  const api = createNativePetUpdatePhases(f.actor, f.world, () => {
    f.state.field3ed8.fieldc = f.actor; return Promise.resolve();
  });
  assert.throws(() => api.runInputPhase(), /synchronous child/);
  assert.equal(f.state.field3ed8.fieldc, f.actor);
  assert.equal(f.actor.stateMachine.field4, 0);
});

test("history inserts newest RECT at front, caps by decrement not clamping and retains storage", () => {
  for (const count of [1, 7, 8, 9]) {
    const f = fixture(), storage = Array.from({ length: 40 }, (_, i) => i + 1000);
    const before = [...storage];
    Object.assign(f.state, { field3ba0: storage, field3ba4: count, field3ba8: 10 });
    f.api.runHistoryPhase();
    const afterCount = count >= 8 ? count : count + 1;
    assert.equal(f.state.field3ba4, afterCount);
    assert.equal(f.state.field3ba0, storage);
    assert.deepEqual(storage.slice(0, 4), [0, 0, 100, 100]);
    assert.deepEqual(storage.slice(4, afterCount * 4), before.slice(0, (afterCount - 1) * 4));
    assert.deepEqual(storage.slice(afterCount * 4), before.slice(afterCount * 4));
    assert.deepEqual(named(f), ["base"]);
  }
});

test("history growth doubles capacity, copies live entries, frees old storage then shifts", () => {
  const f = fixture(), old = [1, 2, 3, 4, 5, 6, 7, 8];
  Object.assign(f.state, { field3ba0: old, field3ba4: 2, field3ba8: 2 });
  f.world.freePetUpdateRectHistory = (owner, value) => {
    assert.equal(value, old); assert.equal(owner, f.actor);
    assert.equal(f.state.field3ba8, 4); assert.equal(f.state.field3ba4, 2);
    assert.deepEqual(f.state.field3ba0.slice(0, 8), old);
    f.state.field140 = -100; f.events.push("free");
  };
  f.api.runHistoryPhase();
  assert.deepEqual(f.state.field3ba0, [-100, 0, 100, 100, ...old, 777, 777, 777, 777]);
  assert.deepEqual(named(f), ["base", "allocate", "free"]);
});

test("shared heap history preserves signed DWORD rectangles across growth and overlapping shifts", () => {
  const f = fixture(), heap = createNativeRuntimeMemory({ allocateBytes: size => new Uint8Array(size) });
  f.world.allocatePetUpdateRectHistory = (_actor, size) => heap.hostServices.allocateNativePetConstruction(size);
  f.world.freePetUpdateRectHistory = (_actor, old) => heap.hostServices.freeNativePetConstruction(old);
  const newest = [];
  for (let frame = 0; frame < 12; frame++) {
    const coordinates = [-2000000000 + frame * 1000, -1024 - frame, 65536 + frame, 480 + frame];
    ['field140', 'field144', 'field148', 'field14c'].forEach((key, i) => { f.state[key] = coordinates[i]; });
    f.api.runHistoryPhase();
    newest.unshift(coordinates); newest.length = Math.min(newest.length, 8);
    const raw = heap.bytes(f.state.field3ba0), view = new DataView(raw.buffer, raw.byteOffset, raw.length);
    assert.equal(f.state.field3ba4, newest.length);
    assert.deepEqual(Array.from({ length: newest.length * 4 }, (_, i) => view.getInt32(i * 4, true)), newest.flat());
    assert.equal(heap.diagnostics().heapAllocations, 1);
  }
});

test("history allocation failure preserves capacity, flags and pre-decrement", () => {
  const f = fixture(), old = Array(32).fill(1);
  Object.assign(f.state, { field3ba0: old, field3ba4: 8, field3ba8: 2 });
  f.world.allocatePetUpdateRectHistory = () => { throw new Error("allocation failed"); };
  assert.throws(() => f.api.runHistoryPhase(), /allocation failed/);
  assert.deepEqual([f.state.field3ba4, f.state.field3ba8, f.state.flag3666, f.state.flag3690, f.state.flag3b9c],
    [7, 8, 1, 1, 0]);
  assert.equal(f.state.field3ba0, old);
});

test("history free failure retains new allocation and copied data before insertion", () => {
  const f = fixture(), old = [9, 8, 7, 6];
  Object.assign(f.state, { field3ba0: old, field3ba4: 1, field3ba8: 1 });
  delete f.world.freePetUpdateRectHistory;
  assert.throws(() => f.api.runHistoryPhase(), /freePetUpdateRectHistory/);
  assert.notEqual(f.state.field3ba0, old);
  assert.deepEqual(f.state.field3ba0, [...old, 777, 777, 777, 777]);
  assert.equal(f.state.field3ba4, 1); assert.equal(f.state.field3ba8, 2);
});

test("history pointer reloaded after allocation and count mutations, rect remains live", () => {
  const f = fixture();
  f.world.getPettingSpriteRect = () => {
    f.state.field3ba4 = 1; f.state.field3ba8 = 2; f.state.field3ba0 = Array(8).fill(5);
    return { get left() { return f.state.field3ba0[0]; }, top: 2, right: 3, bottom: 4 };
  };
  f.api.runHistoryPhase();
  // Source aliases destination: the zero-fill precedes the first RECT read.
  assert.deepEqual(f.state.field3ba0, [0, 2, 3, 4, 5, 5, 5, 5]);
});

test("history getter failure occurs after flags and count decrement", () => {
  const f = fixture();
  f.state.field3ba4 = 8;
  f.world.getPettingSpriteRect = () => { throw new Error("bounds"); };
  assert.throws(() => f.api.runHistoryPhase(), /bounds/);
  assert.equal(f.state.field3ba4, 7);
  assert.equal(f.state.flag3666, 1);
});

test("input captures old mouse/rectangle before base but checks live cursor and rectangle afterward", () => {
  const f = fixture();
  f.state.field140 = 10; f.state.field144 = 10;
  f.shell.field2f8 = 30; f.shell.field2fc = 30;
  f.frame.field544.points = [[20, 20, 0]];
  f.frame.field144 = [5];
  f.state.field3b64 = {};
  f.world.castPetUpdateAttachment = () => { f.events.push("cast"); return null; };
  const api = createNativePetUpdatePhases(f.actor, f.world, (receiver, slot) => {
    f.base(receiver, slot);
    f.shell.field2f8 = 120; f.shell.field2fc = 120;
    Object.assign(f.state, { field140: 100, field144: 100, field148: 200, field14c: 200 });
  });
  api.runInputPhase();
  assert.deepEqual(named(f), ["base", "pose", "cast"]);
});

test("off-pet input reads all four saved edges and short-circuits the live cursor and bounds", () => {
  const f = fixture(), reads = [];
  let afterBase = false;
  for (const [key, coordinate] of [["field2f8", "x"], ["field2fc", "y"]]) {
    Object.defineProperty(f.shell, key, { get() {
      reads.push(coordinate);
      return afterBase ? -1 : 50;
    } });
  }
  f.world.getPettingSpriteRect = () => ({
    get left() { reads.push("left"); return 0; },
    get top() { reads.push("top"); return 0; },
    get right() { reads.push("right"); return 100; },
    get bottom() { reads.push("bottom"); return 100; },
  });
  const api = createNativePetUpdatePhases(f.actor, f.world, () => {
    reads.push("base");
    afterBase = true;
  });
  api.runInputPhase();
  assert.deepEqual(reads, ["x", "y", "left", "top", "right", "bottom", "base", "x", "left"]);
  assert.deepEqual(f.events, []);
});

test("hover reject paths still run common state9 tail without reaching later services", () => {
  for (const reject of ["holder", "held", "transient", "outside", "no-ball", "no-secondary", "flag"]) {
    const f = fixture();
    f.state.field3ed8.fieldc = f.actor;
    if (reject === "holder") f.state.field3c38 = {};
    if (reject === "held") f.world.global66a088.fieldc = {};
    if (reject === "transient") f.world.global66a098.fieldc = {};
    if (reject === "outside") f.shell.field2f8 = 100;
    if (reject === "no-ball") f.frame.field144 = [0];
    if (reject === "flag") { f.shell.flag2d0 = 1; f.state.flag3e0c = 1; }
    f.api.runInputPhase();
    assert.equal(f.actor.stateMachine.field4, 9, reject);
    assert.equal(named(f).filter(name => name === "new-state").length, 1, reject);
    assert.equal(named(f).includes("grab"), false, reject);
  }
});

test("left/secondary edges use independent live singleton reads and strict new-press tests", () => {
  for (const [a, b, c, d, lookup, grab] of [
    [0, 0, 0, 0, false, false], [1, 1, 0, 0, false, false],
    [1, 0, 1, 0, false, true], [0, 0, 1, 1, false, false],
    [1, 0, 1, 1, true, false],
  ]) {
    const f = fixture();
    Object.assign(f.shell, { flag2da: a, flag2db: b, flag2d0: c, flag2d1: d });
    f.world.queryPetUpdateAccessory = () => false;
    f.api.runInputPhase();
    assert.equal(named(f).includes("find"), lookup);
    assert.equal(named(f).includes("grab"), grab);
  }
});

test("secondary held branch jumps directly to state check without rereading reference target", () => {
  const f = fixture(); f.shell.flag2d0 = 1;
  let reads = 0;
  Object.defineProperty(f.state.field3ed8, "fieldc", { get: () => ++reads === 1 ? f.actor : null });
  f.api.runInputPhase();
  assert.equal(reads, 1);
  assert.equal(f.actor.stateMachine.field4, 9);
});

test("pending reference alone owns +3ee4, preserves identity/links and suppresses repeated state9", () => {
  const f = fixture(), pending = f.state.field3ed8, target = {};
  f.state.field3c38 = {};
  Object.defineProperty(f.state, "field3ee4", {
    get() { throw new Error("duplicate scalar alias read"); },
    set() { throw new Error("duplicate scalar alias write"); },
  });
  f.api.runInputPhase();
  assert.equal(named(f).includes("new-state"), false);
  pending.fieldc = target;
  f.api.runInputPhase();
  f.api.runInputPhase();
  assert.equal(named(f).filter(name => name === "new-state").length, 1);
  assert.equal(f.state.field3ed8, pending);
  assert.equal(pending.fieldc, target);
  assert.equal(pending.field4, pending); assert.equal(pending.field8, pending);
  assert.equal(pending.field0.address, 0x5b6400);
});

test("pending target is reloaded after base traversal and accepts pointers, never integer sentinels", () => {
  const f = fixture(), target = {};
  f.state.field3c38 = {};
  const api = createNativePetUpdatePhases(f.actor, f.world, (receiver, slot) => {
    f.base(receiver, slot); f.state.field3ed8.fieldc = target;
  });
  api.runInputPhase();
  assert.equal(f.actor.stateMachine.field4, 9);
  assert.equal(f.state.field3ed8.fieldc, target);
  assert.equal("field3ee4" in f.state, false);
  for (const invalid of [0, 1, -1, undefined]) {
    f.state.field3ed8.fieldc = invalid;
    assert.throws(() => f.api.runInputPhase(), /field3ed8.fieldc/);
  }
  f.state.field3ed8.fieldc = null;
  delete f.actor.stateMachine;
  f.api.runInputPhase(); // null target does not reach the state-machine read
});

test("input flag service reads are not coalesced and old mouse remains the hit target", () => {
  const f = fixture();
  const observations = [];
  f.world.getScriptCallbackGlobals = () => {
    observations.push(observations.length);
    switch (observations.length) {
      case 1: return { field2f8: 50, field2fc: 50 };
      case 2: return { flag2da: 1 };
      case 3: return { flag2db: 1 };
      case 4: return { flag2d0: 1 };
      case 5: return { flag2d1: 1 };
      case 6: return { field2f8: 55, field2fc: 55 };
      default: throw new Error("extra singleton read");
    }
  };
  f.api.runInputPhase();
  assert.equal(observations.length, 6);
  assert.deepEqual(named(f), ["base", "pose"]);
});

test("attachment links the real transient reference using shared native intrusive linking", () => {
  const f = fixture(), head = reference();
  f.state.field3b64 = {};
  f.world.castPetUpdateAttachment = (owner, attachment) => {
    assert.equal(owner, f.actor); assert.equal(attachment, f.state.field3b64); return attachment;
  };
  f.world.resolveReferenceLinkHead = function (target, offset) {
    assert.equal(this, f.world); assert.equal(target, f.actor); assert.equal(offset, 0x130); return head;
  };
  f.api.runInputPhase();
  assert.equal(f.world.global66a098.fieldc, f.actor);
  assert.equal(head.field4, f.world.global66a098);
  assert.equal(head.field8, f.world.global66a098);
});

test("secondary pickup uses native size division, mapped Cartesian ball, grab then real state dispatcher", () => {
  const f = fixture(); f.shell.flag2d0 = 1;
  f.api.runInputPhase();
  assert.deepEqual(named(f), ["base", "pose", "map", "pose", "cursor", "grab", "new-state"]);
  assert.equal(f.events.find(event => event[0] === "grab")[1], f.actor);
  assert.equal(f.actor.stateMachine.field4, 9);
});

test("public lift fixture finds a valid right-click when another ball completely hides the neck", async () => {
  const {liftPoint} = await import('./native-back-yard-selected-dig-fixture.js');
  const f = fixture(); f.state.field3694 = 3000;
  f.resources.fieldc.field184.field8 = f.resources.field150 = 2;
  f.resources.field9a20 = [0, 1]; f.resources.field184.field35cc = [0, 0];
  f.frame.field144 = [10, 20]; f.frame.field544.points = [[50, 50, 0], [50, 50, 0]];
  f.world.getShlGlobals = () => f.shell;
  const client = {clientWidth:100,clientHeight:100,getBoundingClientRect:()=>({left:10,top:20,width:200,height:300})};
  const R = {owners:{world:f.world,manager:{actors:[f.actor],actorCount:1},windows:{clientElement:()=>client}}};
  const point = liftPoint(R,3000);
  assert.equal(point.ball,0); assert.equal(point.picked,1);
  assert.deepEqual(point.native,[50,50]); assert.deepEqual([point.x,point.y],[110,170]);
  assert.equal(f.actor.stateMachine.field4,0); assert.equal(named(f).includes('grab'),false);
  [f.shell.field2f8,f.shell.field2fc]=point.native; f.shell.flag2d0=1;
  f.api.runInputPhase();
  assert.equal(f.actor.stateMachine.field4,9); assert.equal(named(f).includes('grab'),true);
  f.resources.field184.field35cc=[1,1];
  assert.equal(liftPoint(R,3000).missing,true);
});

test("focus edges are half-open, size multiplication wraps and divide traps are not hidden", () => {
  for (const [mouse, expected] of [[0, true], [99, true], [100, false]]) {
    const f = fixture(); f.shell.flag2d0 = 1;
    // Ordinary picker must accept every tested point, independently of focus.
    f.frame.field144[0] = 200; f.state.field148 = 200;
    f.shell.field2f8 = mouse;
    f.api.runInputPhase();
    assert.equal(named(f).includes("grab"), expected);
  }
  const f = fixture(); f.shell.flag2d0 = 1; f.state.field4b64.field12d10 = 0;
  assert.throws(() => f.api.runInputPhase(), /division/);
  assert.equal(named(f).includes("map"), false);
  f.state.field31cc = 0x40000000; f.state.field4b64.field12d10 = -1;
  assert.throws(() => f.api.runInputPhase(), /division/);
  f.state.field4b64.field12d10 = 150;
  f.api.runInputPhase(); // wrapped negative extent: empty focus, never grabbed
  assert.equal(named(f).includes("grab"), false);
});

test("state13 startup gate skips constraint/geometry, but field30 bypasses it", () => {
  const f = fixture(); f.shell.flag2d0 = 1; f.shell.field30 = 0; f.actor.stateMachine.field4 = 13;
  delete f.world.isPettingSceneConstrained;
  f.api.runInputPhase();
  assert.deepEqual(named(f), ["base", "pose"]);
  f.shell.field30 = 1;
  assert.throws(() => f.api.runInputPhase(), /getPettingScene/);
});

test("grab permission states12/65 consume exactly one shared raw random word with native thresholds", () => {
  for (const [state, raw, grabbed] of [[12, 36, true], [12, 40, false], [65, 76, true], [65, 80, false], [9, 80, true]]) {
    const f = fixture(); f.shell.flag2d0 = 1; f.actor.stateMachine.field4 = state;
    f.world.nextRandom = function () { assert.equal(this, f.world); f.events.push("random"); return raw; };
    f.api.runInputPhase();
    assert.equal(named(f).includes("grab"), grabbed);
    assert.equal(named(f).filter(name => name === "random").length, state === 9 ? 0 : 1);
  }
  const f = fixture(); f.shell.flag2d0 = 1; f.actor.stateMachine.field4 = 12;
  assert.throws(() => f.api.runInputPhase(), /nextRandom/);
  f.world.nextRandom = () => 32768;
  assert.throws(() => f.api.runInputPhase(), /MSVCRT/);
});

test("two scene-reference acquisitions link and unlink around distinct consumers", () => {
  const f = fixture(), head = reference();
  const scene = { field130: { field4: 4 }, execution: {
    field140: 0, field144: 0, field148: 100, field14c: 100,
  } };
  f.shell.flag2d0 = 1; f.state.field3b6c = -30000;
  f.world.isPettingSceneConstrained = () => true;
  let reads = 0;
  f.world.getPettingScene = () => { reads++; assert.equal(head.field4, head); return scene; };
  f.world.resolveReferenceLinkHead = (target, offset) => {
    assert.equal(target, scene); assert.equal(offset, 0x134); return head;
  };
  f.world.petUpdateSceneAllowsGrab = (_, target) => {
    assert.equal(target, scene); assert.equal(head.field4.fieldc, scene); return true;
  };
  f.api.runInputPhase();
  assert.equal(reads, 2); assert.equal(head.field4, head); assert.equal(head.field8, head);
  assert.equal(named(f).includes("grab"), false);
  f.state.field3b6c = 0; f.api.runInputPhase();
  assert.equal(named(f).includes("grab"), true);
});

test("constraint default retains nested references and live scene attachment comparison", () => {
  const f = fixture(), head = reference(), attachment = {};
  const scene = { field130: { field4: 0 }, execution: { field3b64: attachment } };
  f.shell.flag2d0 = 1;
  delete f.world.isPettingSceneConstrained;
  f.world.getPettingScene = () => scene;
  f.world.resolveReferenceLinkHead = () => head;
  f.world.castPetUpdateAttachment = () => {
    assert.notEqual(head.field4, head.field8); return f.salon;
  };
  f.world.petUpdateSceneAllowsGrab = () => false;
  f.api.runInputPhase();
  assert.equal(head.field4, head); assert.equal(head.field8, head);
  assert.equal(named(f).includes("grab"), true);
});

test("scene-reference failure unlinks without fabricating state transition", () => {
  const f = fixture(), head = reference(), scene = { field130: { field4: 0 } };
  f.shell.flag2d0 = 1; f.world.isPettingSceneConstrained = () => true;
  f.world.getPettingScene = () => scene; f.world.resolveReferenceLinkHead = () => head;
  f.world.petUpdateSceneAllowsGrab = () => { f.state.field3ed8.fieldc = f.actor; throw new Error("scene failed"); };
  assert.throws(() => f.api.runInputPhase(), /scene failed/);
  assert.equal(head.field4, head); assert.equal(head.field8, head);
  assert.equal(f.state.field3ed8.fieldc, f.actor); assert.equal(f.actor.stateMachine.field4, 0);
});

test("expanded Salon picker prefers qualifying clothing over earlier ordinary hit", () => {
  const f = fixture(); f.shell.flag2da = 1;
  f.resources.fieldc.field184.field8 = 2; f.resources.field150 = 2;
  f.resources.field9a20 = [0, 1];
  f.resources.field184.field35cc = [0, 0]; f.resources.field184.field74 = [19, 0];
  f.frame.field544.points = [[35, 50, 0], [50, 50, 0]]; f.frame.field144 = [10, 10];
  f.world.queryPetUpdateAccessory = (owner, manager, ball, descriptor) => {
    assert.equal(owner, f.actor); assert.equal(manager, f.state.field4b64.field462c); assert.equal(ball, 0);
    assert.equal(descriptor.field0, 0); assert.deepEqual([...descriptor.field4], Array(64).fill(0));
    assert.deepEqual([...descriptor.field44], Array(128).fill(0)); return false;
  };
  f.api.runInputPhase();
});

test("expanded picker activity, omission, garment flags, strict radius and ordinary fallback", () => {
  for (const [activity, omission, color, clothing, mouse, expected] of [
    [0, 0, 19, null, 50, null], [1, 1, 19, null, 50, null],
    [1, 0, 0, null, 50, 0], [1, 0, 0, null, 65, null],
    [1, 0, 0, { field18: [1] }, 65, 0], [1, 0, 20, null, 70, null],
    [1, 0, 20, null, 69, 0],
  ]) {
    const f = fixture(); f.shell.flag2da = 1; f.shell.field2f8 = mouse;
    f.resources.field150 = 0; f.resources.field9cc = [activity];
    Object.assign(f.resources.field184, { field35cc: [omission], field74: [color], field3218: clothing });
    let actual = null; f.world.queryPetUpdateAccessory = (_, manager, ball) => { actual = ball; return false; };
    f.api.runInputPhase(); assert.equal(actual, expected);
  }
});

test("restored Clothes Closet permits undressing and Toy Closet keeps ordinary pet input", () => {
  const clothes = {}, toys = {};
  for (const [scene, expected] of [[clothes, 1], [toys, 0]]) {
    const f = fixture();
    f.world.restoredRoomSet = true;
    f.world.global66a810.field4.fieldc = scene;
    f.world.findPetUpdateScene = (_, name) => ({ Salon: f.salon, "Clothes Closet": clothes })[name];
    f.shell.flag2da = 1;
    let queries = 0;
    f.world.queryPetUpdateAccessory = () => { queries++; return false; };
    f.api.runInputPhase();
    assert.equal(queries, expected);
  }
});

for(const room of ["Salon","Clothes Closet"])test(room+" accessory services run in native order with descriptor and sprite identities", () => {
  const f = fixture(), accessory = {}, loaded = {};
  if(room==="Clothes Closet"){
    const clothes={};f.world.restoredRoomSet=true;f.world.global66a810.field4.fieldc=clothes;
    f.world.findPetUpdateScene=(_,name)=>{f.events.push("find");return name==="Salon"?f.salon:clothes;};
  }
  f.shell.flag2da = 1;
  let name;
  f.world.queryPetUpdateAccessory = (_, manager, ball, descriptor) => {
    descriptor.field4[0] = 65; name = descriptor.field4; f.events.push("query"); return 0x101;
  };
  f.world.performPetUpdateAction = (_, action) => { assert.equal(action, 243); f.events.push("action"); };
  f.world.loadPetUpdateAccessory = (_, type, text, flag) => {
    assert.equal(type, 2); assert.equal(text, name); assert.equal(text[0], 65); assert.equal(flag, 0);
    f.events.push("load"); return loaded;
  };
  f.world.castPetUpdateAccessory = (_, value) => { assert.equal(value, loaded); f.events.push("cast"); return accessory; };
  f.world.notifyPetUpdateAccessory = (_, event, value, cursor) => {
    assert.equal(event, 16); assert.equal(value, accessory); assert.equal(cursor, f.cursor); f.events.push("notify");
  };
  f.world.setPetUpdateAccessoryFlags = (_, value, a, b) => {
    assert.equal(value, accessory); assert.deepEqual([a, b], [1, 0]); f.events.push("flags");
  };
  f.world.placePetUpdateAccessory = (_, value, a, b) => {
    assert.equal(value, accessory); assert.deepEqual([a, b], [0, -1]); f.events.push("place");
  };
  f.world.addPetUpdateAccessory = (_, manager, value, index) => {
    assert.equal(manager, f.world.global66a810); assert.equal(value, accessory); assert.equal(index, -1); f.events.push("add");
  };
  f.api.runInputPhase();
  assert.deepEqual(named(f), ["base", "find", ...(room==="Clothes Closet"?["find"]:[]), "pose", "query", "action", "load", "cast",
    "cursor", "notify", "flags", "cursor", "grab", "place", "add"]);
});

// Without world services the garment classes answer the Salon consumers (native-garment-sprite.js);
// a world service still takes precedence, and a promise still fails at the reached boundary.
test("Salon world consumers take precedence and promises fail at the reached boundary", () => {
  const f = fixture(); f.shell.flag2da = 1;
  f.world.queryPetUpdateAccessory = () => true;
  f.world.performPetUpdateAction = () => { f.state.field3ed8.fieldc = f.actor; return Promise.resolve(); };
  assert.throws(() => f.api.runInputPhase(), /synchronous performPetUpdateAction/);
  assert.equal(f.state.field3ed8.fieldc, f.actor); assert.equal(f.actor.stateMachine.field4, 0);
});

test("Salon null cast skips target effects but rereads changed pending state in common tail", () => {
  const f = fixture(); f.shell.flag2da = 1;
  f.world.queryPetUpdateAccessory = () => true;
  f.world.performPetUpdateAction = () => { f.state.field3ed8.fieldc = f.actor; };
  f.world.loadPetUpdateAccessory = () => null;
  f.world.castPetUpdateAccessory = (_, loaded) => { assert.equal(loaded, null); return null; };
  f.api.runInputPhase();
  assert.equal(f.actor.stateMachine.field4, 9);
  assert.equal(named(f).includes("grab"), false);
});

test("missing storage is rejected only on reached paths, never initialized", () => {
  const f = fixture();
  delete f.state.field4b64;
  f.state.field3c38 = {};
  f.api.runInputPhase();
  delete f.state.field3ed8;
  assert.throws(() => f.api.runInputPhase(), /field3ed8/);
  assert.equal("field3ed8" in f.state, false);
  const g = fixture();
  delete g.world.allocatePetUpdateRectHistory;
  assert.throws(() => g.api.runHistoryPhase(), /allocatePetUpdateRectHistory/);
  assert.equal(g.state.field3ba8, 1);
  assert.equal(g.state.field3ba0, null);
});
test('input Salon lookup defaults to live native area registry before rejecting outside cursor',()=>{const f=fixture();delete f.world.findPetUpdateScene;f.world.global66a810.field38=0;f.shell.field378=0;f.shell.flag2da=1;f.shell.field2f8=200;f.shell.field2fc=200;let reads=0;f.world.getShlGlobals=()=>{reads++;return f.shell;};f.api.runInputPhase();assert.equal(reads,1);assert.ok(!named(f).includes('grab'));assert.ok(!named(f).includes('new-state'));});


test('shared history memmove preserves untouched tail and live rectangle reads after zeroing',()=>{
 const f=fixture(),heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),raw=heap.hostServices.allocateNativePetConstruction(160),data=new DataView(raw.buffer);
 for(let i=0;i<40;i++)data.setInt32(i*4,i+100,true);
 Object.assign(f.state,{field3ba0:raw,field3ba4:7,field3ba8:10});
 f.world.getPettingSpriteRect=()=>({get left(){return data.getInt32(0,true);},top:-2,right:3,bottom:4});
 f.api.runHistoryPhase();
 assert.deepEqual(Array.from({length:40},(_,i)=>data.getInt32(i*4,true)),[0,-2,3,4,...Array.from({length:28},(_,i)=>100+i),...Array.from({length:8},(_,i)=>132+i)]);
});

test('history reloads the destination after clearing the first rectangle', () => {
  const f = fixture(), heap = createNativeRuntimeMemory({allocateBytes: n => new Uint8Array(n).fill(7)});
  const allocate = heap.hostServices.allocateNativePetConstruction;
  const first = allocate(16), second = allocate(16);
  let reads = 0;
  Object.assign(f.state, {field3ba4: 0, field3ba8: 1});
  Object.defineProperty(f.state, 'field3ba0', {get() { return ++reads === 1 ? first : second; }});
  f.world.getPettingSpriteRect = () => ({left: -1, top: 2, right: 3, bottom: 4});
  f.api.runHistoryPhase();
  assert.equal(reads, 2);
  assert.deepEqual([...new Int32Array(first.buffer)], [0, 0, 0, 0]);
  assert.deepEqual([...new Int32Array(second.buffer)], [-1, 2, 3, 4]);
});

test('history rechecks heap access and lifetime between live rectangle edges', () => {
  for (const release of [false, true]) {
    const f = fixture(), heap = createNativeRuntimeMemory({allocateBytes: n => new Uint8Array(n).fill(7)});
    const raw = heap.hostServices.allocateNativePetConstruction(16), accesses = [];
    Object.assign(f.state, {field3ba0: raw, field3ba4: 0, field3ba8: 1});
    f.world.getPettingSpriteRect = () => ({
      left: -1, top: 2, bottom: 4,
      get right() {
        if (release) heap.hostServices.freeNativePetConstruction(raw);
        else {
          const bytes = heap.bytes;
          heap.bytes = (storage, offset, size) => {
            accesses.push([offset, size]);
            return bytes(storage, offset, size);
          };
        }
        return 3;
      },
    });
    if (release) assert.throws(() => f.api.runHistoryPhase(), /has not been freed/);
    else f.api.runHistoryPhase();
    assert.deepEqual(accesses, release ? [] : [[8, 4], [4, 4], [12, 4]]);
    assert.deepEqual([...new Int32Array(raw.buffer)], release ? [-1, 0, 0, 0] : [-1, 2, 3, 4]);
  }
});

test('short shared history preserves completed writes before the original diagnostic boundary',()=>{
 const f=fixture(),heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),raw=heap.hostServices.allocateNativePetConstruction(32),data=new DataView(raw.buffer);
 for(let i=0;i<8;i++)data.setInt32(i*4,i+10,true);
 Object.assign(f.state,{field3ba0:raw,field3ba4:2,field3ba8:3});
 assert.throws(()=>f.api.runHistoryPhase(),/in-bounds/);
 assert.deepEqual(Array.from({length:8},(_,i)=>data.getInt32(i*4,true)),[10,11,12,13,10,11,12,13]);
 assert.equal(f.state.field3ba4,3);
});

// Shared-heap history DWORDs on a base allocation are read and written through
// its span while the heap's methods are its own. A heap whose bytes method is
// an identical wrapper keeps the former four-byte subviews; both must leave
// the same bytes, counts and diagnostics, including the in-bounds failure.
test('shared history span accesses match the checked subview path',()=>{
 const run=wrap=>{
  const f=fixture(),heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)});let calls=0;
  if(wrap){const bytes=heap.bytes;heap.bytes=function(...args){calls++;return bytes.apply(this,args);};}
  f.world.allocatePetUpdateRectHistory=(_actor,size)=>heap.hostServices.allocateNativePetConstruction(size);
  f.world.freePetUpdateRectHistory=(_actor,old)=>heap.hostServices.freeNativePetConstruction(old);
  const log=[];
  for(let frame=0;frame<12;frame++){
   ['field140','field144','field148','field14c'].forEach((key,i)=>{f.state[key]=[-2000000000+frame*1000,-1024-frame,65536+frame,480+frame][i];});
   f.api.runHistoryPhase();log.push(f.state.field3ba4,f.state.field3ba8,[...heap.bytes(f.state.field3ba0)]);
  }
  const short=heap.hostServices.allocateNativePetConstruction(32);new Uint8Array(short.buffer,short.byteOffset,32).forEach((_,i,a)=>{a[i]=i;});
  Object.assign(f.state,{field3ba0:short,field3ba4:2,field3ba8:3});
  try{f.api.runHistoryPhase();log.push('no error');}catch(error){log.push(error.message);}
  log.push([...heap.bytes(short)],f.state.field3ba4,heap.diagnostics());
  return {log,calls};
 };
 const fast=run(false),checked=run(true);
 assert.deepEqual(fast.log,checked.log);
 assert.match(String(fast.log.at(-4)),/in-bounds/);
 assert.ok(checked.calls>100);
});
