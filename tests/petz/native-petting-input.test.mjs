import test from "node:test";
import assert from "node:assert/strict";
import { createNativePetting } from "../../web/petz/native-petting.js";
import { createNativePettingContact } from "../../web/petz/native-petting-contact.js";
import { createNativePettingCursor, NATIVE_PETTING_CURSOR_COMMANDS as cursorCommands }
  from "../../web/petz/native-petting-cursor.js";
import { createNativeCartesianPoseCache, createNativeCartesianPoseState,
  createNativeCartesianPoseFrame } from "../../web/petz/native-cartesian-pose-cache.js";

test('default petting bounds read live adoption sprite global66aacc and preserve explicit override', () => {
  const target = { execution: { field0: { address: 0x5b9e98 }, field140: 1, field144: 2, field148: 30, field14c: 40 } };
  const world = { global66aacc: target, getScriptCallbackGlobals: () => ({ field274: 0 }) };
  const contact = createNativePettingContact({}, world);
  const bounds = contact.getPettingAreaRect();
  assert.deepEqual(bounds, { left: 1, top: 2, right: 30, bottom: 40 });
  target.execution.field148 = 50;
  assert.equal(contact.getPettingAreaRect().right, 50); assert.equal(bounds.right, 30);
  world.getPettingDefaultArea = () => ({ execution: { ...target.execution, field140: 9 } });
  assert.equal(contact.getPettingAreaRect().left, 9);
  delete world.getPettingDefaultArea; delete world.global66aacc;
  assert.throws(() => contact.getPettingAreaRect(), /default area global66aacc/);
});

function fixture() {
  const resources = { field150: 3, field10c0: 1,
    fieldc: { field184: { field8: 3, fieldc: 1 } },
    field9a20: [0, 1, 2, 3], field9cc: [1],
    field184: { field35cc: [0, 0, 0, 0] } };
  const frame = { field0: -10, field2: -20, field144: [5, 5, 5, 5],
    field544: { points: [[0, 0], [0, 0], [0, 0], [0, 0]] } };
  const actor = { execution: { field3080: resources, flag496c: 0,
    field3d50: { flag20: 1 }, flag4a74: 0, flag4a7c: 0, flag4916: 0,
    field3b6c: 0, field3b64: null, field3d44: {}, field3310: 3,
    flag4a75: 1, flag3e35: 0 }, stateMachine: { field4: 0 },
    pettingModes: Array(40).fill(5) };
  const shell = { field274: 0, flag2da: 1, field30: 1 };
  const calls = [], point = { x: 110, y: 220 }, cursor = {}, empty = {};
  const backup = new Uint32Array(144), pixels = Uint32Array.from({ length: 144 }, (_, i) => 0xff000000 + i);
  let descriptor;
  const world = {
    getScriptCallbackGlobals: () => shell,
    getPettingHeldSprite: () => null,
    isPettingSceneConstrained: () => false,
    getCursorSprite: () => cursor,
    getPettingRelativeRect: () => ({ left: 100, top: 200, right: 120, bottom: 240 }),
    getPettingRelativePoint: (_, target) => {
      calls.push(["point", target === actor ? "actor" : "cursor"]); return point;
    },
    getPettingCartesianPose: (a, node, base) => {
      assert.equal(a, actor); assert.equal(node, resources); assert.equal(base, 0x31b8);
      calls.push(["geometry"]); return frame;
    },
    getModelBall: (_, ball) => ball === 30 ? 67 : ball,
    getPettingDefaultArea: () => empty,
    getPettingSpriteRect: () => ({ left: 0, top: 0, right: 1000, bottom: 1000 }),
    queryPettingGoal: (a, manager, ...args) => {
      assert.equal(manager, actor.execution.field3d50); assert.deepEqual(args, [-1, 0, 0, 100]);
      calls.push(["goal"]); return 0;
    },
    getEmptySprite: () => empty,
    rewardPetting: (_, target, at, ...args) => {
      assert.equal(target, empty); assert.equal(at, cursor); assert.deepEqual(args, [0, 1]);
      calls.push(["reward"]);
    },
    beginPettingInteraction: () => calls.push(["begin"]),
    readPettingTraitDescriptor: (_, owner, trait, out) => {
      assert.equal(owner, actor.execution.field3d44); assert.equal(trait, 37);
      assert.deepEqual(out, { field0: { address: 0x5b68a0 }, field4: -1, field8: 0, fieldc: 100,
        flag10: 1, flag11: 0, flag12: 0, field14: 0, field18: 60, field1c: 0 });
      descriptor = out; out.field4 = 4; calls.push(["trait"]);
    },
    getPettingFuzzCursor: () => ({ field3650: pixels }),
    getPettingFuzzBackup: () => backup,
    getIsNewborn: () => false,
    getAdjValue: () => 0,
    resetStack: (_, ...args) => calls.push(["reset", ...args]),
    newState: (_, state) => { calls.push(["state", state]); actor.stateMachine.field4 = state; },
    cleanUpAfterPetting: () => calls.push(["cleanup"]),
    updatePettingCursor: () => calls.push(["contact"]),
    updatePettingFuzz: () => calls.push(["mode"]),
  };
  return { actor, world, shell, resources, frame, point, calls, pixels, backup,
    descriptor: () => descriptor, petting: createNativePetting(actor, world),
    contact: createNativePettingContact(actor, world) };
}

function continuationFixture() {
  const f = fixture();
  delete f.world.updatePettingCursor;
  delete f.world.updatePettingFuzz;
  delete f.world.getModelBall;
  f.ball = 8;
  f.region = 2;
  f.manager = { field124: { field90: 0, field98: 0 } };
  Object.assign(f.actor.execution, { flag4a76: 0, field4a78: 0,
    field4a4c: -1, field4a50: -1, field4a54: -1, field4a58: 0, field4a5c: 0, field4a60: 0 });
  Object.assign(f.resources.fieldc.field184, { field8: 67, fieldc: 1,
    field74: Array(68).fill(0), field3218: null, field1da70: new Int32Array(70).fill(99) });
  f.world.whichBallBeingPet = () => f.ball;
  f.world.whichRegionBeingPet = () => f.region;
  f.world.getPettingCursorManager = () => f.manager;
  f.world.isPettingCursorFeedbackSuppressed = () => false;
  f.world.setPettingCursorAction = (actor, cursor, action) => {
    assert.equal(actor, f.actor); assert.equal(cursor, f.world.getCursorSprite());
    f.calls.push(["cursor", action]);
  };
  f.world.queuePettingCursorCommand = (actor, manager, command, value) => {
    assert.equal(actor, f.actor); assert.equal(manager, f.manager);
    f.calls.push(["command", command, value]);
  };
  return f;
}

test("continuing HandlePetting runs native cursor and fuzz consumers without host substitutes", () => {
  const f = continuationFixture();
  delete f.world.whichBallBeingPet;
  delete f.world.whichRegionBeingPet;
  f.resources.fieldc.field184.field8 = 3;
  f.actor.stateMachine.field4 = 0x34;
  f.petting.handlePetting();
  assert.equal(f.actor.execution.flag4a76, 1);
  assert.equal(f.resources.fieldc.field184.field1da70[3], 1);
  f.petting.handlePetting();
  assert.equal(f.actor.execution.flag4a76, 0);
  assert.equal(f.resources.fieldc.field184.field1da70[3], 2);
  assert(f.calls.some(([name, value]) => name === "cursor" && value === 11));
  f.petting.handlePetting();
  f.shell.flag2da = 0;
  f.petting.handlePetting();
  assert.equal(f.actor.execution.field4a78, 0);
  assert.equal(f.actor.execution.field4a4c, -1);
  assert.equal(f.resources.fieldc.field184.field1da70[3], 2);
  assert.deepEqual(f.calls.filter(([name]) => name === "command"), [["command", 4, 1], ["command", 5, 1]]);
});

test("active input queues original cursor frames, respects the busy gate and queues release in order", () => {
  const f = continuationFixture();
  delete f.world.isPettingCursorFeedbackSuppressed;
  delete f.world.setPettingCursorAction;
  delete f.world.queuePettingCursorCommand;
  Object.assign(f.world.getCursorSprite(), { execution: { flag18: 0 } });
  const stack = { words: Array(4096).fill(0), field90: 0, field98: 0 };
  Object.assign(f.manager, { field124: stack, field128: 0, field130: -1, field12c: 0,
    field134: 2, field138: 0, field11c: -100,
    commandLengths: cursorCommands.map(row => row.length),
    commandTransitions: cursorCommands.map(row => [row[0], row.at(-1)]) });
  let draws = 0;
  const frames = [];
  f.world.nextRandom = () => { draws++; return 12; };
  f.world.applyPettingCursorFrame = (actor, manager, frame) => {
    assert.equal(actor, f.actor); assert.equal(manager, f.manager); frames.push(frame);
  };
  const cursor = createNativePettingCursor(f.actor, f.world);
  f.actor.stateMachine.field4 = 0x34;
  f.petting.handlePetting();
  f.petting.handlePetting();
  const activeFrames = [8, 10].flatMap(index => cursorCommands[index].slice(1));
  assert.deepEqual(stack.words.slice(0, stack.field90), activeFrames);
  assert.equal(draws, 1, "Disabled native sound still consumes the original selection draw.");
  f.petting.handlePetting();
  assert.equal(f.actor.execution.flag4a76, 0, "A busy cursor does not classify/arm another feedback action.");
  while (stack.field98 < stack.field90) cursor.tickPettingCursor(f.manager);
  assert.deepEqual(frames, activeFrames);
  f.petting.handlePetting();
  f.region = 0;
  f.petting.handlePetting();
  assert.equal(f.manager.field128, 0);
  assert.deepEqual(stack.words.slice(0, stack.field90),
    [9, 4, 5].flatMap(index => cursorCommands[index].slice(1)));
  const held = {};
  f.world.getPettingHeldSprite = () => held;
  f.world.getPettingHeldType = (_, target, adjective) => {
    assert.equal(target, held); assert.equal(adjective, 2); return 6;
  };
  assert.equal(f.petting.isUserHoldingBrush(), true);
});

test("fuzz history shifts pairs, decays old strengths, clears all balls and preserves allocation tail", () => {
  const f = continuationFixture(), s = f.actor.execution, p = f.resources.fieldc.field184;
  Object.assign(s, { field4a4c: 7, field4a50: 6, field4a54: 5, field4a58: 4, field4a5c: 3, field4a60: 2 });
  f.petting.updatePettingFuzz();
  assert.deepEqual([s.field4a4c, s.field4a50, s.field4a54, s.field4a58, s.field4a5c, s.field4a60],
    [8, 7, 6, 5, 3, 2]);
  assert.deepEqual([...p.field1da70.slice(5, 9)], [0, 2, 3, 5]);
  assert.deepEqual([...p.field1da70.slice(67)], [0, 99, 99]);
  f.ball = -1;
  f.petting.updatePettingFuzz();
  assert.deepEqual([s.field4a4c, s.field4a50, s.field4a54], [-1, 8, 7]);
  assert.equal(p.field1da70[8], 4);
});

test("unchanged and excluded contacts retain history but still update fuzz", () => {
  for (const species of [0, 1]) {
    const f = continuationFixture(), s = f.actor.execution;
    f.world.getAdjValue = () => species;
    s.field4a4c = 8;
    for (const ball of [8, ...[10, 11, 12, 13, 14].map(value => f.contact.getModelBall(value))]) {
      f.ball = ball;
      f.petting.updatePettingFuzz();
      assert.deepEqual([s.field4a4c, s.field4a50, s.field4a54], [8, -1, -1]);
    }
    assert.equal(s.field4a58, 6);
    f.petting.updatePettingFuzz(); assert.equal(s.field4a58, 7);
    f.petting.updatePettingFuzz(); assert.equal(s.field4a58, 6);
  }
});

test("fuzz strength uses signed wrap before comparison and decay", () => {
  const f = continuationFixture(), s = f.actor.execution;
  Object.assign(s, { field4a4c: 8, field4a58: 2147483647, field4a5c: -2147483648, field4a60: 0 });
  f.petting.updatePettingFuzz();
  assert.deepEqual([s.field4a58, s.field4a5c, s.field4a60], [-2147483648, 2147483647, 0]);
  assert.equal(f.resources.fieldc.field184.field1da70[8], -2147483648);
});

test("native fuzz exclusions preserve colors 19/20 and masked balls, not every textured color", () => {
  const f = continuationFixture(), p = f.resources.fieldc.field184;
  for (const color of [19, 20]) {
    p.field74[8] = color;
    delete p.field3218;
    f.petting.setPettingFuzz(8, 7);
    assert.equal(p.field1da70[8], 99);
  }
  p.field74[8] = 21;
  p.field3218 = { field18: new Uint8Array(68) };
  p.field3218.field18[8] = 255;
  f.petting.setPettingFuzz(8, 7); assert.equal(p.field1da70[8], 99);
  p.field3218.field18[8] = 0;
  f.petting.setPettingFuzz(8, 7); assert.equal(p.field1da70[8], 7);
  p.field3218 = 0;
  f.petting.setPettingFuzz(8, 6); assert.equal(p.field1da70[8], 6);
});

test("fuzz clear override runs after history writes and duplicate balls use last native write", () => {
  const f = continuationFixture(), s = f.actor.execution;
  Object.assign(s, { field4a4c: 8, field4a50: 8, field4a54: 8, field4a58: 4, field4a5c: 3, field4a60: 2 });
  f.world.clearPettingFuzz = function (actor) {
    assert.equal(this, f.world); assert.equal(actor, f.actor);
    assert.equal(s.field4a58, 5);
    f.petting.clearPettingFuzz();
  };
  f.petting.updatePettingFuzz();
  assert.equal(f.resources.fieldc.field184.field1da70[8], 1);
  f.world.clearPettingFuzz = () => Promise.resolve();
  assert.throws(() => f.petting.updatePettingFuzz(), /synchronous clearPettingFuzz/);
  assert.equal(s.field4a58, 6);
});

test("invalid fuzz storage fails explicitly without swallowing prior native writes", () => {
  const f = continuationFixture(), p = f.resources.fieldc.field184;
  p.field1da70 = new Float32Array(68);
  assert.throws(() => f.petting.updatePettingFuzz(), /DWORD array fuzz/);
  assert.equal(f.actor.execution.field4a58, 1);
  p.field1da70 = new Int32Array(2).fill(9);
  assert.throws(() => f.petting.clearPettingFuzz(), /fuzz\[2\]/);
  assert.deepEqual([...p.field1da70], [0, 0]);
  p.field8 = -2; p.fieldc = 1;
  assert.throws(() => f.petting.clearPettingFuzz(), /nonnegative fuzz clear count/);
  p.field8 = 0; p.fieldc = 0;
  delete p.field1da70;
  f.petting.clearPettingFuzz();
  let reads = 0;
  p.field8 = 3;
  const fuzz = new Int32Array(3).fill(9);
  Object.defineProperty(p, "field1da70", { get: () => { reads++; return fuzz; } });
  f.petting.clearPettingFuzz();
  assert.equal(reads, 1);
  assert.deepEqual([...fuzz], [0, 0, 0]);
});

for (let region = 1; region <= 7; region++) {
  for (const mode of [0, 2]) {
    test(`cursor feedback region ${region}, mode ${mode}, occurs on every second eligible update`, () => {
      const f = continuationFixture();
      f.region = region; f.actor.pettingModes[0] = mode;
      f.petting.updatePettingCursor();
      assert.equal(f.actor.execution.field4a78, region);
      assert.deepEqual(f.calls, []);
      f.petting.updatePettingCursor();
      assert.deepEqual(f.calls, [["cursor", (mode === 2 ? [11, 14, 11, 11, 11, 10, 11]
        : [11, 10, 10, 10, 11, 10, 11])[region - 1]]]);
      f.petting.updatePettingCursor();
      assert.equal(f.calls.length, 1);
    });
  }
}

test("cursor gate short-circuits before contact and suppressed feedback leaves state intact", () => {
  const f = continuationFixture();
  f.manager.field124.field90 = 1;
  delete f.world.isPettingCursorFeedbackSuppressed;
  f.petting.updatePettingCursor();
  assert.equal(f.actor.execution.flag4a76, 0);
  f.manager.field124.field98 = 1;
  delete f.world.getPettingHeldSprite;
  assert.throws(() => f.petting.updatePettingCursor(), /getPettingHeldSprite/);
  f.world.isPettingCursorFeedbackSuppressed = () => 257;
  f.world.whichRegionBeingPet = () => { throw new Error("must not classify"); };
  f.petting.updatePettingCursor();
  f.world.isPettingCursorFeedbackSuppressed = () => Promise.resolve(false);
  assert.throws(() => f.petting.updatePettingCursor(), /synchronous isPettingCursorFeedbackSuppressed/);
});

test("losing contact clears feedback and queues both native commands with fresh manager ownership", () => {
  const f = continuationFixture();
  f.region = 0;
  f.petting.updatePettingCursor();
  assert.deepEqual(f.calls, []);
  f.actor.execution.flag4a76 = 1;
  const original = f.world.queuePettingCursorCommand;
  f.world.queuePettingCursorCommand = (...args) => {
    original(...args);
    f.manager = { field124: { field90: 0, field98: 0 } };
  };
  f.petting.updatePettingCursor();
  assert.deepEqual(f.calls, [["command", 4, 1], ["command", 5, 1]]);
  assert.equal(f.actor.execution.flag4a76, 0);
});

test("out-of-range cursor region still reads mode after clearing feedback", () => {
  const f = continuationFixture();
  f.region = 8; f.actor.execution.flag4a76 = 1;
  f.world.getPettingModeHistory = (_, index) => {
    assert.equal(index, 0); assert.equal(f.actor.execution.flag4a76, 0);
    f.calls.push(["mode"]); return 2;
  };
  f.petting.updatePettingCursor();
  assert.deepEqual(f.calls, [["mode"]]);
});

test("contact picker uses reverse native draw order, activity and omissions, not nearest distance", () => {
  const f = fixture(), pick = () => f.contact.pickCartesianBall(f.resources, { x: 100, y: 200 }, f.point);
  assert.equal(pick(), 3);
  f.resources.field9cc[0] = 0;
  assert.equal(pick(), 2);
  f.resources.field184.field35cc[2] = 1;
  assert.equal(pick(), 1);
  f.resources.field9a20 = [2, 1, 3, 0];
  assert.equal(pick(), 0);
  f.resources.field184.field35cc.fill(1);
  assert.equal(pick(), -1);
});
for (const [x, y, result] of [[105, 220, -1], [115, 220, -1], [110, 215, -1],
  [110, 225, -1], [106, 216, 3], [114, 224, 3]]) {
  test(`native contact strict bounds at ${x},${y}`, () => {
    const f = fixture();
    assert.equal(f.contact.pickCartesianBall(f.resources, { x: 100, y: 200 }, { x, y }), result);
  });
}
test("contact computation preserves signed short prefixes and i32 addition overflow", () => {
  const f = fixture();
  f.frame.field0 = 0; f.frame.field2 = 0;
  f.frame.field544.points.fill([20, 0]);
  assert.equal(f.contact.pickCartesianBall(f.resources,
    { x: 2147483640, y: 0 }, { x: -2147483636, y: 0 }), 3);
  f.frame.field144.fill(0);
  assert.equal(f.contact.pickCartesianBall(f.resources, { x: 0, y: 0 }, { x: 20, y: 0 }), -1);
  f.frame.field144.fill(-1);
  assert.equal(f.contact.pickCartesianBall(f.resources, { x: 0, y: 0 }, { x: 20, y: 0 }), -1);
});
test("empty counts still acquire native geometry but never read draw-order or target arrays", () => {
  const f = fixture();
  f.resources.fieldc.field184 = { field8: 0, fieldc: 0 };
  delete f.resources.field9a20;
  assert.equal(f.contact.pickCartesianBall(f.resources, { x: 0, y: 0 }, {}), -1);
  assert.deepEqual(f.calls, [["geometry"]]);
});
test("contact picker consumes an actual warm native Cartesian cache and publishes its bounds", () => {
  const f = fixture();
  const frame = createNativeCartesianPoseFrame(new Uint8Array(0x548));
  frame.field130 = 1; frame.field0 = -10; frame.field2 = -20;
  frame.field6 = 10; frame.field8 = 20;
  frame.field144 = new Int16Array(frame.bytes.buffer, 0x144, 512);
  frame.field144.set([5, 5, 5, 5]);
  frame.field544 = { points: Array(4).fill([0, 0, 0]) };
  f.resources.field10cc = [frame];
  const state = createNativeCartesianPoseState(new Uint32Array(77));
  const cache = createNativeCartesianPoseCache(f.actor, { getRawFrameNode: () => f.resources });
  f.world.getPettingCartesianPose = (_, node, base) => {
    assert.equal(node, f.resources); assert.equal(base, 0x31b8);
    return cache.get(node, state);
  };
  assert.equal(f.contact.whichBallBeingPet(), 3);
  assert.deepEqual([state.field104, state.field108, state.field10c, state.field110], [-10, -20, 10, 20]);
  assert.equal(f.resources.field7b28, 0);
});
test("held-object type and shell gate return mapped ball zero without touching geometry", () => {
  const f = fixture(), held = {};
  f.world.getPettingHeldSprite = () => held;
  f.world.getPettingHeldType = (_, target, adjective) => {
    assert.equal(target, held); assert.equal(adjective, 2); return 5;
  };
  delete f.world.getPettingCartesianPose;
  assert.equal(f.contact.whichBallBeingPet(), 0);
  f.world.getPettingHeldType = () => 6;
  f.shell.flag2da = 0;
  assert.equal(f.contact.whichBallBeingPet(), 0);
});
for (const excluded of [30, 21, 20]) {
  test(`native mapped-ball exclusion ${excluded}`, () => {
    const f = fixture();
    f.world.getModelBall = (_, index) => index === excluded ? 3 : index;
    assert.equal(f.contact.whichBallBeingPet(), 0);
  });
}
function sceneFixture(f) {
  const head = {}; head.field4 = head; head.field8 = head;
  const scene = { field130: { field4: 8 } };
  f.world.getPettingScene = () => scene;
  f.world.resolveReferenceLinkHead = (target, offset) => {
    assert.equal(target, scene); assert.equal(offset, 0x138); return head;
  };
  f.world.isPettingSceneConstrained = () => true;
  f.world.matchesPettingScene = (_, target, mode) => {
    assert.equal(target, scene); assert.equal(mode, 1);
    assert.equal(head.field4.fieldc, scene); return true;
  };
  f.world.getFrameUpdateHoldPoint = () => ({ x: 10, y: 20 });
  f.world.getPettingSpriteRect = () => ({ left: 10, top: 20, right: 30, bottom: 40 });
  return { head, scene };
}
test("scene exclusion uses half-open bounds and detaches both real temporary references", () => {
  const f = fixture(), { head } = sceneFixture(f);
  assert.equal(f.contact.whichBallBeingPet(), 0);
  assert.equal(head.field4, head); assert.equal(head.field8, head);
  f.world.getFrameUpdateHoldPoint = () => ({ x: 30, y: 20 });
  assert.equal(f.contact.whichBallBeingPet(), 3);
  assert.equal(head.field4, head);
});
test("null scene can be rejected by the match virtual; failing consumers still unlink acquired references", () => {
  const f = fixture();
  f.world.isPettingSceneConstrained = () => true;
  f.world.getPettingScene = () => null;
  f.world.matchesPettingScene = (_, target) => { assert.equal(target, null); return false; };
  assert.equal(f.contact.whichBallBeingPet(), 3);
  const { head } = sceneFixture(f);
  f.world.matchesPettingScene = () => { throw new Error("scene query failed"); };
  assert.throws(() => f.contact.whichBallBeingPet(), /scene query failed/);
  assert.equal(head.field4, head); assert.equal(head.field8, head);
});
test("HandlePetting runs native contact -> region -> reset -> state, owns history and exact fuzz copy", () => {
  const f = fixture();
  f.petting.handlePetting();
  assert.equal(f.actor.stateMachine.field4, 0x34);
  assert.deepEqual(f.actor.pettingModes, [2, ...Array(39).fill(0)]);
  assert.deepEqual(f.backup, f.pixels);
  assert.deepEqual(f.calls.filter(([name]) => ["goal", "reward", "begin", "trait", "reset", "state"].includes(name)),
    [["goal"], ["reward"], ["begin"], ["trait"], ["reset", 1, 5], ["state", 0x34]]);
  assert.deepEqual(f.descriptor().field0, { address: 0x5b6888 });
  for (const field of ["field4a58", "field4a5c", "field4a60", "flag4a75", "flag4a76", "field4b90"]) {
    assert.equal(f.actor.execution[field], 0, field);
  }
  assert.equal(f.actor.execution.field4a78, 6);
  assert.equal(f.calls.filter(([name]) => name === "geometry").length, 2, "Entry rereads live contact for its region.");
});
test("disabled, inactive manager and state41 return before consuming any world inputs", () => {
  for (const set of [f => { f.actor.execution.flag496c = 1; },
    f => { f.actor.execution.field3d50.flag20 = 0; }, f => { f.actor.stateMachine.field4 = 0x41; }]) {
    const f = fixture(); set(f);
    for (const key of Object.keys(f.world)) delete f.world[key];
    f.petting.handlePetting();
    assert.deepEqual(f.calls, []);
  }
});
test("entry rejects mapped default contact, disabled interaction, and inside -30000 mode", () => {
  for (const set of [f => { f.point.x = -100; }, f => { f.actor.execution.flag4916 = 1; },
    f => { f.actor.execution.field3b6c = -30000; }]) {
    const f = fixture(); set(f); f.petting.handlePetting();
    assert.equal(f.descriptor(), undefined);
    assert.equal(f.actor.stateMachine.field4, 0);
    assert(!f.calls.some(([name]) => name === "goal"));
  }
});
test("area rectangle is snapshotted before relative-point side effects and original top/left are inclusive", () => {
  const f = fixture();
  const rect = { left: 110, top: 220, right: 120, bottom: 240 };
  f.world.getPettingSpriteRect = () => rect;
  f.world.getPettingRelativePoint = () => { rect.left = 999; return f.point; };
  f.actor.execution.field3b6c = -30000;
  f.petting.handlePetting();
  assert.equal(f.descriptor(), undefined);
  assert.equal(f.actor.stateMachine.field4, 0);
  rect.left = 110;
  f.point.x = 120;
  f.world.getPettingRelativePoint = () => f.point;
  f.world.whichBallBeingPet = () => 3;
  f.petting.handlePetting();
  assert.equal(f.actor.stateMachine.field4, 0x34);
});
test("real scene area references are released before later petting consumers run", () => {
  const f = fixture(), { head } = sceneFixture(f);
  f.shell.field274 = 1;
  f.world.isPettingSceneConstrained = () => false;
  const query = f.world.queryPettingGoal;
  f.world.queryPettingGoal = (...args) => { assert.equal(head.field4, head); return query(...args); };
  f.petting.handlePetting();
  assert.equal(f.actor.stateMachine.field4, 0x34);
  assert.equal(head.field4, head);
});
test("eligible attachment resets stack zero and defers entry even when a goal is active", () => {
  const f = fixture(), attachment = {};
  f.actor.execution.field3b64 = attachment;
  f.world.queryPettingGoal = () => 1;
  f.world.castPettingAttachment = (_, value) => { assert.equal(value, attachment); return value; };
  f.world.pettingAttachmentIsActive = () => true;
  f.world.pettingAttachmentAllowsRelease = () => 0x101;
  f.petting.handlePetting();
  assert.equal(f.actor.execution.flag4a7c, 1);
  assert(f.calls.some(row => JSON.stringify(row) === '["reset",0,5]'));
  assert.equal(f.descriptor(), undefined);
});
test("goal and incompatible holder rejection do not start reward or region selection", () => {
  for (const kind of ["goal", "holder", "state43", "state3d"]) {
    const f = fixture();
    if (kind === "goal") f.world.queryPettingGoal = () => 1;
    if (kind === "holder") {
      f.world.whichBallBeingPet = () => 3;
      f.world.getPettingHeldSprite = () => ({});
      f.world.getPettingHeldType = () => 5;
    }
    if (kind === "state43") f.actor.stateMachine.field4 = 0x43;
    if (kind === "state3d") f.actor.stateMachine.field4 = 0x3d;
    f.petting.handlePetting();
    assert.equal(f.descriptor(), undefined);
    assert(!f.calls.some(([name]) => name === "reward"));
    assert.equal(f.actor.execution.field4a58, 0, "Native history clear precedes these rejection branches.");
  }
});
test("active state, pending attachment and state30 use original cleanup versus continuation gates", () => {
  for (const state of [0x34, 0x35, 0x36, 0x37, 0x30, 0]) {
    const f = fixture();
    f.actor.stateMachine.field4 = state;
    if (state === 0) f.actor.execution.flag4a7c = 1;
    f.world.queryPettingGoal = () => 1;
    f.petting.handlePetting();
    assert.deepEqual(f.calls.filter(([name]) => ["cleanup", "contact", "mode"].includes(name)),
      state >= 0x34 ? [["cleanup"]] : [["contact"], ["mode"]]);
  }
});
test("continuation observes live held type and refuses missing consumers instead of claiming completion", () => {
  const f = fixture();
  f.actor.stateMachine.field4 = 0x34;
  f.world.getPettingHeldSprite = () => ({});
  f.world.getPettingHeldType = () => 5;
  f.petting.handlePetting();
  assert.deepEqual(f.calls, [["goal"]]);
  f.world.getPettingHeldType = () => 6;
  delete f.world.updatePettingCursor;
  assert.throws(() => f.petting.handlePetting(), /getPettingCursorManager/);
});
test("trait bit descriptor uses its least significant set bit and the shared shifted percentage draw", () => {
  for (const [bits, sample, expected] of [[2, 296, 1], [2, 300, 0], [6, 0, 1], [4, 0, 0], [-1, 0, 0]]) {
    const f = fixture(); let draws = 0;
    const read = f.world.readPettingTraitDescriptor;
    f.world.readPettingTraitDescriptor = (...args) => { read(...args); args[3].field4 = bits; };
    f.world.nextRandom = () => { draws++; return sample; };
    f.petting.handlePetting();
    assert.equal(f.actor.execution.flag3e35, expected);
    assert.equal(draws, bits === 2 || bits === 6 ? 1 : 0);
  }
});
test("native newborn sound and held-sprite drop request precede region selection", () => {
  const f = fixture(); f.actor.execution.field3310 = -1;
  f.world.pettingAlignmentRequest = (_, ...args) => f.calls.push(["alignment", ...args]);
  f.world.getIsNewborn = () => true;
  f.world.iLoveYouMom = (_, goal) => f.calls.push(["sound", goal]);
  f.petting.handlePetting();
  assert(f.calls.some(row => JSON.stringify(row) === '["alignment",-1,666]'));
  assert.deepEqual(f.calls.filter(([name]) => ["sound", "reset", "state"].includes(name)),
    [["sound", 34], ["reset", 1, 5], ["state", 0x34]]);
});

test('petting held-sprite drop defaults to native attachment dispatch and preserves unknown tables',()=>{
 const f=fixture();Object.assign(f.actor.execution,{field0:{address:0x5b7e28},field3310:-1,field32fc:null});
 f.petting.handlePetting();assert.equal(f.actor.stateMachine.field4,52);assert.equal(f.actor.execution.field32fc,null);
 const g=fixture();Object.assign(g.actor.execution,{field0:{address:7},field3310:-1,field32fc:null});
 assert.throws(()=>g.petting.handlePetting(),/invokeUnknownNativeScriptSpriteAttachmentVirtual/);
 assert.deepEqual(g.descriptor().field0,{address:0x5b6888});
});
test("failure preserves earlier native side effects and destroys the reached descriptor", () => {
  const f = fixture();
  delete f.world.getPettingFuzzBackup;
  assert.throws(() => f.petting.handlePetting(), /getPettingFuzzBackup/);
  assert.deepEqual(f.actor.pettingModes, Array(40).fill(0));
  assert.deepEqual(f.descriptor().field0, { address: 0x5b6888 });
  assert.equal(f.actor.stateMachine.field4, 0);
  assert(f.calls.some(([name]) => name === "reward"));
});
test("missing geometry, asynchronous callbacks and invalid descriptors fail explicitly", () => {
  const f = fixture();
  f.world.getPettingCartesianPose = () => Promise.resolve(f.frame);
  assert.throws(() => f.petting.handlePetting(), /synchronous/);
  delete f.world.getPettingCartesianPose;
  assert.throws(() => f.contact.whichBallBeingPet(), /getPettingCartesianPose/);
  const g = fixture();
  g.world.readPettingTraitDescriptor = (_, owner, trait, out) => { out.field4 = 0; };
  assert.throws(() => g.petting.handlePetting(), /nonzero trait descriptor bits/);
});

test("original universal-ball mapping preserves -1 no-contact and live species reads", () => {
  const f = fixture(); delete f.world.getModelBall;
  assert.deepEqual([0, 3, 20, 21, 30].map(ball => f.contact.getModelBall(ball)), [-1, 7, 66, 65, 67]);
  f.world.getAdjValue = () => 1;
  assert.equal(f.contact.getModelBall(3), 51);
  f.world.getAdjValue = () => 2;
  assert.equal(f.contact.getModelBall(3), 51);
  f.shell.flag2da = 0;
  assert.equal(f.petting.whichBallBeingPet(), -1);
  assert.equal(f.petting.whichRegionBeingPet(), 6, "The separate region classifier rejects non-cat/dog species.");
  f.world.getAdjValue = () => 1;
  assert.equal(f.petting.whichRegionBeingPet(), 0);
  assert.throws(() => f.contact.getModelBall(31), /universal ball/);
});
test("native fuzz snapshot is exactly 144 forward DWORD stores, including overlapping views", () => {
  const f = fixture(), memory = Uint32Array.from({ length: 146 }, (_, i) => i + 17);
  f.world.getPettingFuzzCursor = () => ({ field3650: memory.subarray(0, 144) });
  f.world.getPettingFuzzBackup = () => memory.subarray(1);
  f.petting.handlePetting();
  assert.deepEqual(Array.from(memory.slice(1, 145)), Array(144).fill(17));
  assert.equal(memory[145], 162, "The byte after the native copy is untouched.");
});
test("false RTTI/attachment predicates do not synthesize a deferred release", () => {
  for (const branch of ["cast", "active", "release"]) {
    const f = fixture(), attached = {}; f.actor.execution.field3b64 = attached;
    f.world.castPettingAttachment = () => branch === "cast" ? null : attached;
    f.world.pettingAttachmentIsActive = () => branch === "active" ? 256 : 1;
    f.world.pettingAttachmentAllowsRelease = () => branch === "release" ? 256 : 1;
    f.petting.handlePetting();
    assert.equal(f.actor.execution.flag4a7c, 0);
    assert.equal(f.actor.stateMachine.field4, 0x34);
  }
});
test("held type 6 bypasses state43/3d rejection and is the actual reward target", () => {
  for (const state of [0x43, 0x3d]) {
    const f = fixture(), held = {};
    f.actor.stateMachine.field4 = state;
    f.world.getPettingHeldSprite = () => held;
    f.world.getPettingHeldType = () => 6;
    f.world.rewardPetting = (_, target) => assert.equal(target, held);
    f.petting.handlePetting();
    assert.equal(f.actor.stateMachine.field4, 0x34);
  }
});
test("flag4a74 alone does not run either the new-entry or continuing path", () => {
  const f = fixture(); f.actor.execution.flag4a74 = 1;
  f.petting.handlePetting();
  assert.deepEqual(f.calls, []);
});
test("contact resources are borrowed live and omitted/inactive entries never read unavailable geometry", () => {
  const f = fixture();
  f.resources.field184.field35cc[2] = 1;
  f.resources.field9cc[0] = 0;
  f.frame.field144.length = 2;
  f.frame.field544.points.length = 2;
  assert.equal(f.contact.whichBallBeingPet(), 1);
  f.world.getPettingCartesianPose = function () {
    assert.equal(this, f.world);
    f.resources.field9a20[3] = 1;
    return f.frame;
  };
  assert.equal(f.contact.whichBallBeingPet(), 1);
});
test("entry failures during descriptor population still execute native destruction", () => {
  const f = fixture(); let descriptor;
  f.world.readPettingTraitDescriptor = (_, owner, trait, out) => {
    descriptor = out; throw new Error("trait source unavailable");
  };
  assert.throws(() => f.petting.handlePetting(), /trait source unavailable/);
  assert.deepEqual(descriptor.field0, { address: 0x5b6888 });
  assert(f.calls.some(([name]) => name === "reward"));
});
test("fuzz storage cannot silently truncate native DWORDs to bytes or floats", () => {
  for (const array of [new Uint8Array(144), new Float32Array(144), new Uint32Array(143)]) {
    const f = fixture();
    f.world.getPettingFuzzBackup = () => array;
    assert.throws(() => f.petting.handlePetting(), /144 DWORD fuzz backup/);
    assert.deepEqual(f.descriptor().field0, { address: 0x5b6888 });
  }
});
import { nativeAdoptionAreaTables } from "../../web/petz/native-download-area-construction.js";
test("a slot pet hosted by the Adoption Center Area casts to no AlpoSprite and starts petting (51ed79)", () => {
  const f = fixture(), module = { container: "Area/Adoption Center.env", sha256: "45470f0ea8ee6fce089dea9f974d9d0c94667debed0165b18df5728168b7d1e6" };
  f.actor.execution.field3b64 = { field0: nativeAdoptionAreaTables(module).root };
  assert.equal(f.world.castPettingAttachment, undefined);
  f.petting.handlePetting();
  assert.equal(f.actor.execution.flag4a7c, 0);
  assert.equal(f.actor.stateMachine.field4, 0x34);
  assert.equal(f.calls.some(row => JSON.stringify(row) === '["reset",0,5]'), false);
});
import { nativeSurpriseTables, NATIVE_SURPRISE_CONTAINER, NATIVE_SURPRISE_SHA256 } from "../../web/petz/native-surprise.js";
import { NATIVE_AREA_TABLES as AREA_TABLES } from "../../web/petz/native-area-construction.js";
// 51ed79 casts Host +3b64 to AlpoSprite through the world's castNativeHost; +8 is
// GetIsAlpo 4cfdb0 (true for every class) and +240 IsBasketLike: Sprite_Bask
// 4cfdb0, Sprite_Pres 4a0be0 (open and lying in an Area), every other class 4b2670.
test("a pet hosted by a basket, an open Surprise, a pet or the cursor casts and asks +240 through the class bodies", () => {
  const surprise = nativeSurpriseTables({ container: NATIVE_SURPRISE_CONTAINER, sha256: NATIVE_SURPRISE_SHA256 }).surprise.root;
  const area = { field0: AREA_TABLES.root };
  const cases = [
    ["Sprite_Bask", { execution: { field0: { address: 0x5abcd0 } } }, true],
    ["open Surprise in an Area", { execution: { field0: surprise, field3430: { field10c: 3 }, field3b64: area } }, true],
    ["closed Surprise", { execution: { field0: surprise, field3430: { field10c: 0 }, field3b64: area } }, false],
    ["PetSprite", { execution: { field0: { address: 0x5b7e28 } } }, false],
    ["CursorSprite", { execution: { field0: { address: 0x5b64c8 } } }, false],
  ];
  for (const [label, owner, release] of cases) {
    const f = fixture(), host = { field0: { address: 0x7777 } }, casts = [];
    f.actor.execution.field3b64 = host;
    f.world.castNativeHost = (actor, value, type) => { casts.push([actor, value, type]); return owner; };
    f.petting.handlePetting();
    assert.deepEqual(casts, [[f.actor, host, "AlpoSprite"]], label);
    assert.equal(f.actor.execution.flag4a7c, release ? 1 : 0, label);
    assert.equal(f.calls.some(row => JSON.stringify(row) === '["reset",0,5]'), release, label);
    assert.equal(f.actor.stateMachine.field4, release ? 0 : 0x34, label);
  }
});
