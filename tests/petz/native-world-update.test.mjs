import test from "node:test";
import assert from "node:assert/strict";
import { createNativeWorldUpdate, NATIVE_WORLD_SCENE_VTABLE } from "../../web/petz/native-world-update.js";
import { createNativeReferenceLink, NATIVE_REFERENCE_LINK_VTABLE } from "../../web/petz/native-reference-link.js";
import { createNativeRuntimeMemory } from "../../web/shared/native-runtime-memory.js";
import { createNativeActorStorage } from "../../web/petz/native-actor-storage.js";
import { createNativeAlpoConstruction } from "../../web/petz/native-alpo-construction.js";
import { createNativeUpdateInterfaceConstruction } from "../../web/petz/native-update-interface-construction.js";
import { createNativeHostInitialization } from "../../web/petz/native-host-initialization.js";
import { createNativeSceneMembership } from "../../web/petz/native-scene-membership.js";
import { createNativeOberonStorage, createNativeOberonConstruction, bindNativeOberonGlobals } from "../../web/petz/native-oberon-construction.js";

test("world phases traverse constructed byte-backed Host actors with real ordinal collection", () => {
  const heap = createNativeRuntimeMemory({ allocateBytes: size => new Uint8Array(size).fill(0xa5) });
  const events = [], world = { ...heap.hostServices, global66a678: 0,
    getScriptCallbackGlobals: () => ({ field278: 0, flag2b: 0, field378: 0 }),
    getPettingScene: () => null, resolveReferenceLinkHead: (actor, offset) => actor.execution[`field${offset.toString(16)}`],
    readNativeHostOption() {}, writeNativeHostOption() {},
    dispatchWorldSpriteUpdate(actor, receiver, phase) { events.push([actor, receiver, phase, world.global66a678]); },
    // Collision/render/change bodies are explicit boundaries in this traversal test.
    updateWorldSceneCollisions: () => events.push("collision"),
    collectWorldFrameOutput: output => {
      assert.equal(output.field0, manager.field58);
      assert.equal(output.field4, manager.field5c);
      assert.equal(heap.bytes(output).byteOffset, heap.bytes(manager).byteOffset + 0x58);
      events.push("collect");
    },
    publishWorldFrameOutput: output => { assert.equal(output.field0, manager.field58); events.push("publish"); },
    resolveWorldSceneChanges: () => events.push("resolve"),
    global66a098: reference(), global66a088: reference(),
  };
  const manager = createNativeOberonStorage(heap, heap.registerStaticStorage(new Uint8Array(0x64).fill(0xa5)));
  bindNativeOberonGlobals(world, manager); createNativeOberonConstruction(world).construct(manager);
  const scene = createNativeUpdateInterfaceConstruction(world).construct(world.allocateNativePetConstruction(0x228), 1);
  createNativeHostInitialization({}, world).init(scene, 3, 0, 0);
  const actors = Array.from({ length: 2 }, () => {
    const actor = createNativeActorStorage(heap, world.allocateNativePetConstruction(0x3c6c), "alpo");
    createNativeAlpoConstruction(actor, world).construct(1); return actor;
  });
  const membership = createNativeSceneMembership(world);
  for (const actor of actors) membership.add(scene, actor, -1);
  manager.field4.fieldc = scene;
  const before = heap.diagnostics();
  createNativeWorldUpdate({ flag2da: 0, flag2d0: 0 }, world).updateWorld();
  assert.deepEqual(actors.map(actor => actor.execution.field3b94), [0, 1]);
  assert.deepEqual(events, [0, 4, 8].flatMap(phase => actors.slice().reverse().map(actor => [actor, actor.execution.field3430, phase, 1]))
    .concat(["collision", "collect", "publish", "resolve"]));
  assert.equal(world.global66a678, 0); assert.deepEqual(heap.diagnostics(), before);
});

function reference(resource = null) {
  const result = { field0: NATIVE_REFERENCE_LINK_VTABLE, fieldc: resource };
  result.field4 = result; result.field8 = result;
  return result;
}

function fixture(count = 2) {
  const events = [];
  const sprites = Array.from({ length: count }, (_, index) => ({
    index, execution: { field3430: { field0: { address: 0x5b7df4 } } },
  }));
  const scene = { field0: NATIVE_WORLD_SCENE_VTABLE, flag8: 1, field10c: 3,
    field110: sprites, field114: count };
  const shell = { flag29: 0, flag2b: 0, flag1d: 0, flag2c4: 0,
    flag2da: 0, flag2d0: 0, field274: 1, field348: 0, field34a: 0,
    field368: 0, field370: 100, field2f8: 123, field2fc: 456 };
  const cursor = {};
  const cursorManager = { field4: 0, field124: { words: [40, 41], field90: 2, field98: 0 },
    field12c: 0, field130: -1, field134: 1, field138: 0, field11c: -1, field120: -1 };
  const manager = { field4: reference(scene), field14: reference(), field24: reference(), field58: [] };
  const world = {
    global66a810: manager, global66a678: 0,
    global66a098: reference(), global66a088: reference(),
    getCursorSprite(self) { assert.equal(this, world); assert.equal(self, shell); return cursor; },
    getPettingCursorManager(self) { assert.equal(self, cursor); return cursorManager; },
    updateWorldCursorPosition(self, out, x, y) {
      assert.equal(self, cursor); assert.deepEqual([x, y], [123, 456]);
      out.x = x; out.y = y; events.push("position");
    },
    applyPettingCursorFrame(self, value, frame) {
      assert.equal(self, cursor); assert.equal(value, cursorManager);
      events.push(["cursor", frame, shell.field368]);
    },
    collectWorldSpriteOrdinals(value) { assert.equal(value, manager); events.push("ordinals"); },
    dispatchWorldSpriteUpdate(sprite, receiver, slot) {
      assert.equal(this, world); assert.equal(receiver, sprite.execution.field3430);
      events.push([sprite.index, slot, shell.field368, world.global66a678]);
    },
    updateWorldSceneCollisions(value, flag) {
      assert.equal(value, manager.field4.fieldc); assert.equal(flag, 0); events.push("collisions");
    },
    collectWorldFrameOutput(output, flags) {
      assert.equal(output, manager.field58); assert.equal(flags, 16); events.push("collect");
    },
    publishWorldFrameOutput(output) { assert.equal(output, manager.field58); events.push("publish"); },
    resolveWorldSceneChanges(value) { assert.equal(value, manager); events.push("resolve"); },
    nextRandom() { events.push("random"); return 32767; },
  };
  return { shell, world, cursor, cursorManager, manager, scene, sprites, events,
    runtime: createNativeWorldUpdate(shell, world) };
}

test("one global tick and cursor pump precede all three reverse actor phases and global services", () => {
  const f = fixture(3);
  f.runtime.update();
  assert.equal(f.shell.field368, 1);
  assert.equal(f.shell.field370, 99);
  assert.equal(f.cursorManager.field124.field98, 1);
  assert.equal(f.world.global66a678, 0);
  assert.deepEqual(f.events, ["position", ["cursor", 40, 1], "ordinals",
    ...[0, 4, 8].flatMap(slot => [2, 1, 0].map(index => [index, slot, 1, 1])),
    "collisions", "collect", "publish", "resolve"]);
});

test('ant visitors advance once after native actor phases and before ordering and drawing',()=>{
 const f=fixture(1);
 f.world.nativeBackyardAnts={sceneGate:scene=>{assert.equal(scene,f.scene);return null;},update:scene=>{assert.equal(scene,f.scene);f.events.push('ants');}};
 f.runtime.update();
 assert.equal(f.events.filter(event=>event==='ants').length,1);
 assert.ok(f.events.indexOf('ants')>f.events.findIndex(event=>Array.isArray(event)&&event[1]===8));
 assert.ok(f.events.indexOf('ants')<f.events.indexOf('collisions'));
 assert.ok(!f.events.includes('random'));
 f.shell.flag29=1;f.events.length=0;f.runtime.update();
 assert.ok(!f.events.includes('ants'));
});

// Port addition: WM_MOUSEWHEEL keeps its delta for Case input (native-case-phases.js wheel).
// A delta no Case input took (or kept as a partial notch) is dropped at the end of the update.
test("a wheel delta no Case input keeps is dropped at the end of the update", () => {
  const f = fixture(0);
  f.world.nativeMouseWheelDelta = -360; f.runtime.update();
  assert.equal(f.world.nativeMouseWheelDelta, 0);
  f.world.nativeMouseWheelDelta = -40; f.world.nativeMouseWheelKept = true; f.runtime.update();
  assert.equal(f.world.nativeMouseWheelDelta, -40, "a partial notch kept over the inventory stays");
  assert.equal(f.world.nativeMouseWheelKept, false);
  f.runtime.update(); assert.equal(f.world.nativeMouseWheelDelta, 0, "and is dropped once no Case keeps it");
  f.shell.flag29 = 1; f.world.nativeMouseWheelDelta = 120; f.runtime.update();
  assert.equal(f.world.nativeMouseWheelDelta, 120, "a paused update runs no input and drops nothing");
});

test("pause still positions the cursor, but does not touch time, queues, actors or reset", () => {
  const f = fixture();
  f.shell.flag29 = 1; f.shell.flag2c4 = 1;
  delete f.world.getPettingCursorManager;
  f.runtime.update();
  assert.deepEqual(f.events, ["position"]);
  assert.equal(f.shell.field368, 0); assert.equal(f.shell.field370, 100);
  assert.equal(f.shell.flag2c4, 1);
});

test("signed shell tick wraps natively without a clock or rollover reset", () => {
  for (const [before, after] of [[2147483647, -2147483648], [-1, 0]]) {
    const f = fixture(0); f.shell.field368 = before;
    f.runtime.update(); assert.equal(f.shell.field368, after);
  }
});

test("native input state is required, not initialized implicitly", () => {
  const f = fixture(); delete f.shell.field368;
  assert.throws(() => f.runtime.update(), /field368/);
  assert.equal(Object.hasOwn(f.shell, "field368"), false);
  assert.equal(f.shell.field370, 100);
  assert.deepEqual(f.events, ["position"]);
});

test("cursor delivery failure preserves consumed frame and stops before scene services", () => {
  const f = fixture(); delete f.world.applyPettingCursorFrame;
  assert.throws(() => f.runtime.update(), /getCursorFrameMainWindow/);
  assert.equal(f.shell.field368, 1); assert.equal(f.shell.field370, 99);
  assert.equal(f.cursorManager.field124.field98, 1);
  assert.equal(f.cursorManager.field11c, 40); assert.equal(f.cursorManager.field138, 1);
  assert.deepEqual(f.events, ["position"]);
});

test("cursor reset 45f0f0 follows world services, clears before delivery, preserves +120", () => {
  const f = fixture(0); f.shell.flag2c4 = 1; f.cursorManager.field120 = 50;
  f.runtime.update();
  assert.equal(f.shell.flag2c4, 0);
  assert.equal(f.cursorManager.field124.field90, 0);
  assert.equal(f.cursorManager.field124.field98, 0);
  assert.equal(f.cursorManager.field130, -1);
  assert.equal(f.cursorManager.field128, 0); assert.equal(f.cursorManager.field11c, 0);
  assert.equal(f.cursorManager.field120, 50);
  assert.deepEqual(f.events.slice(-2), ["resolve", ["cursor", 0, 1]]);
});

test("reset frame failure cannot roll back the cleared pending flag or cursor queue", () => {
  const f = fixture(0); f.shell.flag2c4 = 1;
  f.world.applyPettingCursorFrame = (_cursor, _manager, frame) => {
    if (frame === 0) throw new Error("platform failure");
  };
  assert.throws(() => f.runtime.update(), /platform failure/);
  assert.equal(f.shell.flag2c4, 0); assert.equal(f.cursorManager.field124.field90, 0);
  assert.equal(f.cursorManager.field128, 0);
});

test("admission countdown gates differ in admission mode; default mode can remain negative", () => {
  for (const [mode, countdown, entered] of [[0, 1, false], [0, 0, false],
    [1, 2, false], [1, 1, true], [1, 0, true]]) {
    const f = fixture(); f.shell.flag2b = mode; f.shell.field370 = countdown;
    f.world.runWorldAdmissionSelection = () => f.events.push("selection");
    f.runtime.updateAdmission();
    assert.equal(f.events.includes("selection"), entered);
    assert.equal(f.shell.field370, entered ? 180 : countdown - 1);
  }
});

test("startup flags select the final nonzero word on ticks 1 or 80, but never bypass default countdown", () => {
  for (const [tick, second, countdown, expected] of [
    [1, 0, 0, 0], [80, 1, 0, 1], [2, 1, 0, null], [1, 1, 2, null],
  ]) {
    const f = fixture(); Object.assign(f.shell, { field348: 1, field34a: second,
      field368: tick, field370: countdown });
    f.world.runWorldAdmissionPrelude = (_shell, context) => {
      f.events.push(context.startupIndex); return false;
    };
    f.runtime.updateAdmission();
    assert.deepEqual(f.events, expected === null ? [] : [expected, "random"]);
  }
});

test("admission mode startup forces the path even while countdown remains positive", () => {
  const f = fixture(); Object.assign(f.shell, { flag2b: 1, field348: 1,
    field34a: 1, field368: 80, field370: 300 });
  f.world.runWorldAdmissionSelection = (_shell, context) => assert.equal(context.startupIndex, 1);
  f.runtime.updateAdmission(); assert.equal(f.shell.field370, 180);
});

test("startup word zero and mode zero short-circuit unreached state reads", () => {
  const f = fixture(); delete f.shell.field274; delete f.shell.field34a;
  f.runtime.updateAdmission(); assert.equal(f.shell.field370, 99);
  f.shell.field348 = 1; f.shell.field274 = 0; f.shell.field370 = 100;
  delete f.shell.field368;
  f.runtime.updateAdmission(); assert.equal(f.shell.field370, 99);
});

test("flag1d tick20 startup permits prelude; prelude branch and live mode control selection", () => {
  for (const [select, mutate, expected] of [[false, false, false], [true, false, true],
    [false, true, true]]) {
    const f = fixture(); Object.assign(f.shell, { flag1d: 1, field368: 20, field370: 1 });
    f.world.runWorldAdmissionPrelude = (shell, context) => {
      assert.equal(context.startupIndex, -1); f.events.push("prelude");
      if (mutate) shell.flag2b = 1;
      return select;
    };
    f.world.runWorldAdmissionSelection = () => f.events.push("selection");
    f.runtime.updateAdmission();
    assert.deepEqual(f.events, expected ? ["prelude", "selection", "random"] : ["prelude", "random"]);
    assert.equal(f.shell.field370, mutate ? 180 : 620);
  }
});

test("admission mode tick20 bypasses positive countdown only with flag1d", () => {
  for (const enabled of [0, 1]) {
    const f = fixture(); Object.assign(f.shell, { flag2b: 1, flag1d: enabled,
      field368: 20, field370: 10 });
    f.world.runWorldAdmissionSelection = () => f.events.push("selection");
    f.runtime.updateAdmission();
    assert.deepEqual(f.events, enabled ? ["selection", "random"] : []);
  }
});

test("countdown decrement wraps before signed comparison", () => {
  const f = fixture(); f.shell.field370 = -2147483648;
  f.runtime.updateAdmission(); assert.equal(f.shell.field370, 2147483647);
});

test("missing admission consumer fails after countdown decrement without random reset", () => {
  const f = fixture(); Object.assign(f.shell, { flag2b: 1, field370: 1 });
  assert.throws(() => f.runtime.updateAdmission(), /allocateNativePetConstruction/);
  assert.equal(f.shell.field370, 0); assert.deepEqual(f.events, []);
});

test("shared RNG is called exactly once after admission and validates the raw stream", () => {
  const f = fixture(); Object.assign(f.shell, { flag2b: 1, field370: 0 });
  f.world.runWorldAdmissionSelection = () => {};
  f.world.nextRandom = () => 0;
  f.runtime.updateAdmission(); assert.equal(f.shell.field370, 40);
  f.shell.field370 = 0; f.world.nextRandom = () => 0.5;
  assert.throws(() => f.runtime.updateAdmission(), /MSVCRT/);
  assert.equal(f.shell.field370, -1);
});

test("phase gates and null children match the distinct base virtuals", () => {
  for (const [mode, slots] of [[0, [4]], [1, [0, 4]], [2, [0, 4]], [3, [0, 4, 8]]]) {
    const f = fixture(3); f.scene.field110[2] = null; f.scene.field10c = mode;
    for (const slot of [0, 4, 8]) f.runtime.updateScenePhase(f.scene, slot);
    assert.deepEqual([...new Set(f.events.map(e => e[1]))], slots);
    assert.deepEqual(f.events.filter(e => e[1] === 0).map(e => e[0]),
      mode === 0 ? [] : mode === 1 ? [1] : [1, 0]);
  }
  const f = fixture(); f.scene.flag8 = 0; delete f.scene.field10c; delete f.scene.field114;
  for (const slot of [0, 4, 8]) f.runtime.updateScenePhase(f.scene, slot);
  assert.deepEqual(f.events, []);
});

test("child allocation is reloaded, count is captured, and live mode1 stops phase0", () => {
  const f = fixture(3);
  f.world.dispatchWorldSpriteUpdate = (sprite, _receiver, slot) => {
    f.events.push(sprite.index);
    if (sprite.index === 2) {
      f.scene.field110 = [f.sprites[2], null, null];
      f.scene.field114 = 0;
      if (slot === 0) f.scene.field10c = 1;
    }
  };
  f.runtime.updateScenePhase(f.scene, 4);
  assert.deepEqual(f.events, [2, 2]);
  f.scene.field110 = f.sprites; f.scene.field114 = 3; f.events.length = 0;
  f.runtime.updateScenePhase(f.scene, 0); assert.deepEqual(f.events, [2]);
});

test("nested base scenes retain depth and derived callback receiver identity", () => {
  const f = fixture(1);
  const leaf = { index: 99, execution: { field3430: {} } };
  f.sprites[0].execution.field3430 = { field0: NATIVE_WORLD_SCENE_VTABLE, flag8: 1,
    field10c: 3, field110: [leaf], field114: 1 };
  f.runtime.updateScenePhase(f.scene, 8);
  assert.deepEqual(f.events, [[99, 8, 0, 2]]);
  assert.equal(f.world.global66a678, 0);
});

test("actor failure preserves completed writes and native non-unwound traversal depth", () => {
  const f = fixture(2);
  f.world.dispatchWorldSpriteUpdate = sprite => {
    sprite.changed = true; throw new Error("actor failure");
  };
  assert.throws(() => f.runtime.update(), /actor failure/);
  assert.equal(f.world.global66a678, 1);
  assert.equal(f.sprites[1].changed, true); assert.equal(f.sprites[0].changed, undefined);
  assert.equal(f.shell.field368, 1); assert.equal(f.cursorManager.field124.field98, 1);
  assert.deepEqual(f.events, ["position", ["cursor", 40, 1], "ordinals"]);
});

test("root scene pointer is reloaded between phases and before collision service", () => {
  const f = fixture(0), roots = [{}, {}, {}, {}];
  f.manager.field4.fieldc = roots[0];
  f.world.dispatchWorldSceneUpdate = (receiver, slot) => {
    const index = slot / 4; assert.equal(receiver, roots[index]);
    f.manager.field4.fieldc = roots[index + 1]; f.events.push(slot);
  };
  f.runtime.updateWorld();
  assert.deepEqual(f.events, ["ordinals", 0, 4, 8, "collisions", "collect", "publish", "resolve"]);
});

test("scene transition performs exit, resolve, references, entry, resolve and consumes no tick", () => {
  const f = fixture(), next = {};
  f.manager.field14.fieldc = next;
  f.world.dispatchWorldSceneLifecycle = (receiver, slot) => {
    assert.equal(receiver, slot === 0x74 ? f.scene : next); f.events.push(slot);
  };
  f.world.assignWorldSceneReference = (ref, value) => {
    assert.equal(ref, value === f.scene ? f.manager.field24 : f.manager.field4);
    ref.fieldc = value; f.events.push(value === f.scene ? "previous" : "current");
  };
  delete f.shell.flag29;
  f.runtime.update();
  assert.deepEqual(f.events, ["position", 0x74, "resolve", "previous", "current", 0x70, "resolve"]);
  assert.equal(f.shell.field368, 0);
});

test('scene travel releases ant food references before native scene exit retires its actors',()=>{
 const f=fixture(0),next={};f.manager.field14.fieldc=next;
 f.world.nativeBackyardAnts={sceneGate:area=>{assert.equal(area,next);f.events.push('ant-assets');return null;},reset:()=>f.events.push('ant-release')};
 f.world.dispatchWorldSceneLifecycle=(_area,slot)=>f.events.push(slot);
 f.world.assignWorldSceneReference=(reference,area)=>{reference.fieldc=area;};
 f.runtime.update();
 assert.ok(f.events.indexOf('ant-assets')<f.events.indexOf('ant-release'));
 assert.ok(f.events.indexOf('ant-release')<f.events.indexOf(0x74));
 assert.equal(f.shell.field368,0);
});

test("transition assignment failure retains previous-reference ownership and stops before entry", () => {
  const f = fixture(); f.manager.field14.fieldc = {};
  f.world.dispatchWorldSceneLifecycle = () => {};
  f.world.assignWorldSceneReference = (ref, value) => {
    if (ref === f.manager.field4) throw new Error("link failure");
    ref.fieldc = value;
  };
  assert.throws(() => f.runtime.update(), /link failure/);
  assert.equal(f.manager.field24.fieldc, f.scene);
  assert.equal(f.manager.field4.fieldc, f.scene);
  assert.equal(f.shell.field368, 0);
});

test("transient and held reference rings detach at their native points, without destruction", () => {
  const f = fixture(0);
  const head = reference();
  const transient = { field130: { field4: 0 }, head };
  f.world.resolveReferenceLinkHead = resource => resource.head;
  const links = createNativeReferenceLink(f.world);
  links.assign(f.world.global66a098, transient);
  links.assign(f.world.global66a088, transient);
  f.world.resolveWorldSceneChanges = () => {
    assert.equal(f.world.global66a098.fieldc, null);
    assert.equal(head.field4, f.world.global66a088);
  };
  f.world.releaseWorldHeldSprite = (sprite, a, b) => {
    assert.equal(sprite, transient); assert.deepEqual([a, b], [0, 0]);
    assert.equal(f.world.global66a088.fieldc, transient);
  };
  f.runtime.updateWorld();
  assert.equal(f.world.global66a088.fieldc, null);
  assert.equal(head.field4, head); assert.equal(head.field8, head);
});

test("publication failure preserves both references; held release failure preserves held owner", () => {
  for (const stage of ["publish", "held"]) {
    const f = fixture(0), target = {};
    f.world.global66a098.fieldc = target; f.world.global66a088.fieldc = target;
    if (stage === "publish") f.world.publishWorldFrameOutput = () => { throw new Error("publish"); };
    else f.world.releaseWorldHeldSprite = () => { throw new Error("held"); };
    assert.throws(() => f.runtime.updateWorld(), new RegExp(stage));
    assert.equal(f.world.global66a098.fieldc, stage === "publish" ? target : null);
    assert.equal(f.world.global66a088.fieldc, target);
  }
});

test("held release obeys input gates and reloads global after the virtual", () => {
  for (const gate of ["flag2da", "flag2d0"]) {
    const f = fixture(0); f.shell[gate] = 1;
    delete f.world.global66a088;
    f.runtime.updateWorld();
  }
  const f = fixture(0), replacement = reference({});
  f.world.global66a088.fieldc = {};
  f.world.releaseWorldHeldSprite = () => { f.world.global66a088 = replacement; };
  f.runtime.updateWorld(); assert.equal(replacement.fieldc, null);
});

test("asynchronous consumers reject immediately and do not advance later services", () => {
  const f = fixture();
  f.world.collectWorldSpriteOrdinals = () => Promise.resolve();
  assert.throws(() => f.runtime.update(), /synchronous collectWorldSpriteOrdinals/);
  assert.equal(f.shell.field368, 1);
  assert.equal(f.world.global66a678, 0);
});

test("known pet tables use three distinct defaults, not three RunUpdate calls", () => {
  for (const address of [0x5b7df4, 0x5b888c, 0x5b92a4]) {
    const f = fixture(1);
    f.sprites[0].execution.field3430.field0 = { address };
    delete f.world.dispatchWorldSpriteUpdate;
    f.world.runAlpoUpdate = actor => {
      assert.equal(actor, f.sprites[0]); throw new Error("reached real pet base");
    };
    assert.throws(() => f.runtime.updateScenePhase(f.scene, 8), /reached real pet base/);
    const actor = f.sprites[0], state = actor.execution;
    Object.assign(f.shell, { flag2db: 0, flag2d1: 0 });
    Object.assign(actor, { kind: "pet", id: 1, guidHex: "ab".repeat(16) });
    Object.assign(state.field3430, { flag8: 1, field10c: 3, field110: [], field114: 0 });
    const history = new Int32Array(32);
    Object.assign(state, { field140: 0, field144: 0, field148: 100, field14c: 100,
      field3c38: null, field3ed8: reference(), field3ba0: history, field3ba4: 0, field3ba8: 8,
      flag3666: 0, flag3690: 0, flag3b9c: 1 });
    f.world.getScriptCallbackGlobals = () => f.shell;
    f.runtime.updateScenePhase(f.scene, 0);
    f.runtime.updateScenePhase(f.scene, 4);
    assert.equal(state.field3ba4, 1);
    assert.equal(state.field3ba0, history);
    assert.deepEqual(Array.from(history.slice(0, 4)), [0, 0, 100, 100]);
    assert.deepEqual([state.flag3666, state.flag3690, state.flag3b9c], [1, 1, 0]);
    assert.equal(f.shell.field368, 0);
  }
});

test("default pet base uses this scheduler for nested children without ticking global services", () => {
  const f = fixture(1), parent = f.sprites[0];
  const child = { execution: { field3430: { field0: { address: 0x5b888c },
    flag8: 0 }, field3c38: null, flag3669: 0 } };
  Object.assign(parent.execution.field3430, { flag8: 1, field10c: 3,
    field110: [child], field114: 1 });
  delete f.world.dispatchWorldSpriteUpdate;
  f.world.getCursorSprite = actor => { assert.equal(actor, child); return f.cursor; };
  f.world.updatePetLifecycle = actor => {
    assert.equal(actor, child); throw new Error("real nested lifecycle");
  };
  assert.throws(() => f.runtime.updateScenePhase(f.scene, 8), /real nested lifecycle/);
  assert.equal(f.world.global66a678, 2);
  assert.equal(f.shell.field368, 0);
  assert.equal(f.cursorManager.field124.field98, 0);
});

test('frame publication precedes suspension; live held-input gate and cursor reset run only after resumption',()=>{const f=fixture(1),held={},intent={kind:'pet-write'};f.world.global66a088.fieldc=held;f.shell.flag2c4=1;f.world.resolveWorldSceneChangesTask=function*(manager){assert.equal(manager,f.manager);f.events.push('save');assert.equal(yield intent,true);};f.world.releaseWorldHeldSprite=(target,a,b)=>{assert.equal(target,held);assert.deepEqual([a,b],[0,0]);f.events.push('release-held');};const task=f.runtime.updateTask();assert.deepEqual(task.next(),{done:false,value:intent});assert.equal(f.shell.field368,1);assert.equal(f.shell.field370,99);assert.equal(f.shell.flag2c4,1);assert.equal(f.world.global66a088.fieldc,held);assert.equal(f.events.at(-2),'publish');assert.equal(task.next(true).done,true);assert.equal(f.world.global66a088.fieldc,null);assert.equal(f.shell.flag2c4,0);assert.equal(f.events.filter(x=>x==='publish').length,1);assert.equal(f.events.filter(x=>x==='release-held').length,1);assert.deepEqual(f.events.at(-1),['cursor',0,1]);});


test("pending actor save retains traversal and defers later actors, collision, publication and scene changes",()=>{
 const f=fixture(3),events=[],intent={kind:'durable-save'},replacement={index:9,execution:{field3430:{field0:{}}}};
 delete f.world.dispatchWorldSpriteUpdate;
 f.world.dispatchWorldSpriteUpdateTask=function*(actor,receiver,slot){
  assert.equal(this,f.world);assert.equal(receiver,actor.execution.field3430);events.push([actor.index,slot]);
  if(actor.index===2&&slot===8){const result=yield intent;assert.equal(result,17);events.push('committed');}
 };
 const task=f.runtime.updateTask();assert.deepEqual(task.next(),{done:false,value:intent});
 assert.equal(f.world.global66a678,1);assert.equal(f.shell.field368,1);assert.equal(f.shell.field370,99);
 assert.deepEqual(events,[0,4].flatMap(slot=>[2,1,0].map(i=>[i,slot])).concat([[2,8]]));
 assert.equal(f.events.some(e=>['collisions','collect','publish','resolve'].includes(e)),false);
 // A suspended traversal retains its initial index but reloads live child storage.
 f.scene.field110=[f.sprites[0],replacement];f.scene.field114=0;
 assert.deepEqual(task.next(17),{done:true,value:undefined});
 assert.deepEqual(events.slice(-3),['committed',[9,8],[0,8]]);
 assert.deepEqual(f.events.slice(-4),['collisions','collect','publish','resolve']);
 assert.equal(f.world.global66a678,0);assert.equal(f.shell.field368,1);assert.equal(f.shell.field370,99);
});

test("failed pending actor save preserves native traversal depth and skips every later service",()=>{
 const f=fixture(2),error={nativeCode:19},events=[];
 f.world.dispatchWorldSpriteUpdateTask=function*(actor,receiver,slot){events.push([actor.index,slot]);if(slot===8){yield 'save';throw error;}};
 const task=f.runtime.updateWorldTask();assert.equal(task.next().value,'save');
 assert.throws(()=>task.next(),e=>e===error);assert.equal(f.world.global66a678,1);
 assert.deepEqual(events.at(-1),[1,8]);assert.deepEqual(f.events,['ordinals']);
});
