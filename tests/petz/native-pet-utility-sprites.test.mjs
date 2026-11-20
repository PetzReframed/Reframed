import test from "node:test";
import assert from "node:assert/strict";
import { createNativePetUtilitySprites, NATIVE_UTILITY_SPRITE_VTABLES as T,
  NATIVE_UTILITY_SPRITE_VBTABLE, NATIVE_UTILITY_UPDATE_VBTABLE } from "../../web/petz/native-pet-utility-sprites.js";
import { NATIVE_PET_CONSTRUCTION_VTABLES } from "../../web/petz/native-pet-construction.js";
import { NATIVE_REFERENCE_LINK_BASE_VTABLE } from "../../web/petz/native-reference-link.js";

function fixture() {
  const actor = { execution: {} }, actors = [], allocations = [], frees = [], events = [];
  for (const offset of [0x4ad0, 0x4ae0, 0x4af0]) {
    const ref = { field0: NATIVE_PET_CONSTRUCTION_VTABLES.reference4ad0, fieldc: null };
    ref.field4 = ref; ref.field8 = ref;
    actor.execution[`field${offset.toString(16)}`] = ref;
    Object.defineProperty(actor.execution, `field${(offset + 12).toString(16)}`, {
      get: () => ref.fieldc, set: value => { ref.fieldc = value; }, configurable: true,
    });
  }
  const manager = { field4: { fieldc: null }, field34: [], field38: 0, field4c: null, field50: 0, field54: 0 };
  const registry = { get actors() { return manager.field4c; }, get count() { return manager.field50; }, minimumId: 100 };
  const shell = { flag2b: 0, field378: 0, field380: [], field374: [] };
  const world = {
    global66a810: manager,
    allocateNativePetConstruction(size) {
      assert.equal(this, world);
      const allocation = size === 0x3c6c ? { execution: {}, fudgers: {}, stackReset: {} }
        : size === 28 ? {} : new Array(size / 4).fill(0x1234);
      allocations.push({ size, allocation });
      if (size === 0x3c6c) actors.push(allocation);
      return allocation;
    },
    freeNativePetConstruction(allocation) { assert.equal(this, world); frees.push(allocation); },
    getAlpoInitializationRegistry() { return registry; },
    getReservedAlpoInitializationIds() { return { entries: [], count: 0 }; },
    getScriptCallbackGlobals() { return shell; },
    resolveReferenceLinkHead(target, offset) { return target.execution[`field${offset.toString(16)}`]; },
    comparePetLifecycleSceneNames(owner, a, b) {
      assert.equal(owner, actor); events.push(["compare", a, b]);
      return a.toLowerCase().localeCompare(b.toLowerCase()); // explicit test CRT locale
    },
  };
  const api = createNativePetUtilitySprites(actor, world);
  return { actor, actors, allocations, frees, events, manager, registry, shell, world, api };
}
const name = bytes => String.fromCharCode(...bytes).split("\0")[0];

test("three actual Utility→Alpo→Script→Sprite constructions share references and live ID registry", () => {
  const f = fixture();
  assert.equal(f.api.setup(), undefined);
  assert.equal(f.actors.length, 3);
  assert.equal(f.manager.field50, 3);
  assert.equal(f.manager.field54, 4);
  assert.deepEqual(f.manager.field4c.slice(0, 3), f.actors);
  assert.deepEqual(f.actors.map(a => a.execution.field3694), [4000, 4001, 4002]);
  for (const [index, utility] of f.actors.entries()) {
    const s = utility.execution, ref = f.actor.execution[`field${(0x4ad0 + index * 16).toString(16)}`];
    assert.equal(s.field0, T.root);
    assert.equal(s.field3430.field0, T.update);
    assert.equal(s.field364c.field0, T.member364c);
    assert.equal(s.field130, NATIVE_UTILITY_SPRITE_VBTABLE);
    assert.equal(s.field3434, NATIVE_UTILITY_UPDATE_VBTABLE);
    assert.equal(s.field3c60.field0, T.head);
    assert.equal(s.field3c60.field4, ref);
    assert.equal(ref.field4, s.field3c60);
    assert.equal(ref.fieldc, utility);
    assert.equal(s.field3692, 211);
    assert.equal(s.field3ac4, -1);
    assert.equal(name(s.field3696), "Utility");
    assert.equal(name(s.field3796), "Utility");
    assert.equal(name(s.field39c4), "Utility");
    assert.equal(s.flag3b68, 1);
    assert.equal(Object.keys(utility.fudgers).length, 59);
    assert.equal(s.field160.length, 200); // real Sprite backing, not a Script stub
    assert.equal(utility.stackReset.stacks, undefined);
  }
  assert.equal(f.registry.actors, f.manager.field4c);
  assert.ok(f.allocations.some(a => a.size === 0 && f.frees.includes(a.allocation)));
});

test("outer and LoadInfo allocations independently request IDs before each registration", () => {
  const f = fixture(), calls = [];
  f.world.getUniqueAlpoInitializationId = (owner, start) => {
    assert.equal(owner, f.actor); calls.push([start, f.manager.field50]); return start + f.manager.field50;
  };
  f.api.setup();
  assert.deepEqual(calls, [[4000, 0], [4000, 0], [4000, 1], [4001, 1], [4000, 2], [4002, 2]]);
  assert.deepEqual(f.actors.map(a => a.execution.field3694), [4000, 4002, 4004]);
});

test("default registration translates Crib, removes old scene, adds, orders then appends", () => {
  const f = fixture(), utility = { execution: { field3b64: { old: true } } };
  const previous = utility.execution.field3b64, crib = { field32a: "Berceau" };
  f.shell.field378 = 2; f.shell.field380 = ["Other", "cRiB"]; f.shell.field374 = ["Autre", "Berceau"];
  f.manager.field34 = [{ fieldc: null }, { fieldc: crib }]; f.manager.field38 = 2;
  f.manager.field4.fieldc = crib;
  f.world.removeNativeUtilityFromScene = (scene, a) => {
    assert.equal(scene, previous); assert.equal(a, utility); assert.equal(a.execution.flag3b68, 1);
    assert.equal(f.manager.field50, 0); f.events.push("remove"); a.execution.field3b64 = null;
  };
  f.world.addNativeUtilityToScene = (scene, a, index) => {
    assert.equal(scene, crib); assert.equal(index, -1); f.events.push("add"); a.execution.field3b64 = scene;
  };
  f.world.collectWorldSpriteOrdinals = manager => { assert.equal(manager, f.manager); f.events.push("order"); };
  assert.equal(f.api.register(utility), utility);
  assert.deepEqual(f.events.slice(-3), ["remove", "add", "order"]);
  assert.equal(f.manager.field4c[0], utility);
});

test("missing actual scene consumer preserves flag and never publishes registry success", () => {
  const f = fixture(), crib = { field32a: "Crib" };
  f.manager.field34 = [{ fieldc: crib }]; f.manager.field38 = 1;
  assert.throws(() => f.api.setup(), /byte flag/);
  const utility = f.actors[0];
  assert.equal(f.actor.execution.field4adc, utility);
  assert.equal(utility.execution.field3694, 4000);
  assert.equal(utility.execution.flag3b68, 1);
  assert.equal(f.manager.field50, 0);
  assert.ok(!f.frees.includes(utility));
});

test("duplicate registration still performs scene-order consumer but never reallocates", () => {
  const f = fixture(); f.api.setup();
  const utility = f.actors[0], count = f.allocations.length;
  f.manager.field4.fieldc = {};
  let orders = 0; f.world.collectWorldSpriteOrdinals = () => { orders++; };
  assert.equal(f.api.register(utility), utility);
  assert.equal(orders, 1); assert.equal(f.allocations.length, count); assert.equal(f.manager.field50, 3);
});

test("null root malloc clears old reference and reaches ID allocation before null initialize failure", () => {
  const f = fixture(), ref = f.actor.execution.field4ad0, old = {};
  ref.fieldc = old;
  const calls = [];
  f.world.allocateNativePetConstruction = size => { calls.push(size); return null; };
  f.world.getUniqueAlpoInitializationId = (owner, start) => { calls.push(start); return 4000; };
  assert.throws(() => f.api.setup(), /actor owner/);
  assert.equal(ref.fieldc, null);
  assert.deepEqual(calls, [0x3c6c, 4000]);
});

test("native constructor exception cleans virtual head and frees actual root; contract error preserves it", () => {
  for (const native of [false, true]) {
    const f = fixture(), error = new Error("base failed");
    if (native) error.nativeCode = 9;
    f.world.constructNativeScriptSprite = () => { throw error; };
    assert.throws(() => f.api.setup(), value => value === error);
    const utility = f.actors[0];
    assert.equal(f.frees.includes(utility), native);
    assert.equal(f.actor.execution.field4adc, null);
    assert.equal(utility.execution.field3c60.field0 === NATIVE_REFERENCE_LINK_BASE_VTABLE, native);
  }
});

test("second constructor native failure retains first published, registered utility", () => {
  const f = fixture(), allocate = f.world.allocateNativePetConstruction;
  const error = Object.assign(new Error("second failed"), { nativeCode: 5 });
  f.world.allocateNativePetConstruction = function(size) {
    if (f.actors.length === 2 && size === 800) throw error;
    return allocate.call(this, size);
  };
  assert.throws(() => f.api.setup(), e => e === error);
  assert.equal(f.manager.field50, 1);
  assert.equal(f.actor.execution.field4adc, f.actors[0]);
  assert.equal(f.actor.execution.field4aec, null);
  assert.equal(f.frees.includes(f.actors[0]), false);
  assert.equal(f.frees.includes(f.actors[1]), true);
});

test("initialization failure after publication does not run constructor-only root unwind", () => {
  const f = fixture(), error = Object.assign(new Error("ID failed"), { nativeCode: 1 });
  f.world.getUniqueAlpoInitializationId = () => { throw error; };
  assert.throws(() => f.api.setup(), e => e === error);
  assert.equal(f.actor.execution.field4adc, f.actors[0]);
  assert.equal(f.frees.includes(f.actors[0]), false);
});

test("initialize captures its dispatch table before LoadInfo ID callbacks", () => {
  const f = fixture(), utility = { execution: { field0: { address: 123 }, field3b64: null } };
  const captured = utility.execution.field0;
  f.world.getUniqueAlpoInitializationId = () => { utility.execution.field0 = T.root; return 512; };
  let received;
  f.world.initializeNativeUtilitySprite = (a, table, info, value) => {
    assert.equal(a, utility); assert.equal(table, captured); assert.equal(value, -1); received = info;
  };
  f.api.initialize(utility, 512, Uint8Array.of(65, 0));
  assert.equal(received.field0, 512);
  assert.equal(name(received.field2), "A");
  assert.equal(name(received.field102), "A");
  assert.equal(name(received.field330), "A");
  assert.equal(received.field306, undefined);
  assert.equal(received.field318, 0x0acb0003);
  assert.deepEqual(Array.from(received.field320), new Array(16).fill(0));
});

test("WORD -1 LoadInfo suppresses inner ID request and retains native constant second argument", () => {
  const f = fixture(), utility = { execution: { field0: {}, field3b64: null } };
  f.world.getUniqueAlpoInitializationId = () => assert.fail("-1 must skip inner ID allocation");
  f.world.initializeNativeUtilitySprite = (a, t, info, value) => {
    assert.equal(info.field0, -1); assert.equal(value, -1);
  };
  f.api.initialize(utility, 65535, null);
});

test("registry growth publishes capacity before allocation and keeps null malloc failure prefix", () => {
  const f = fixture(), utility = { execution: { field3b64: null } }, previous = {};
  f.manager.field4c = [previous]; f.manager.field50 = 1; f.manager.field54 = 1;
  f.world.allocateNativePetConstruction = size => {
    assert.equal(size, 8); assert.equal(f.manager.field54, 2); assert.equal(f.manager.field4c[0], previous); return null;
  };
  assert.throws(() => f.api.register(utility), /allocated pointer backing/);
  assert.equal(f.manager.field4c, null); assert.equal(f.manager.field50, 1);
  assert.equal(f.frees.length, 0);
});

test("registry append captures pointer before live count setter and preserves allocator tail", () => {
  const f = fixture(), utility = { execution: { field3b64: null } }, output = [99, 88], replacement = [77, 66];
  f.manager.field4c = output; f.manager.field54 = 2;
  let count = 0;
  Object.defineProperty(f.manager, "field50", { get: () => count,
    set(value) { count = value; f.manager.field4c = replacement; } });
  f.api.register(utility);
  assert.equal(output[0], utility); assert.equal(output[1], 88);
  assert.deepEqual(replacement, [77, 66]);
});

test("incomplete manager or translation backing fails after registration flag", () => {
  const f = fixture(), utility = { execution: { field3b64: null } };
  f.shell.field378 = 1;
  assert.throws(() => f.api.register(utility), /allocated pointer backing/);
  assert.equal(utility.execution.flag3b68, 1); assert.equal(f.manager.field50, 0);
});
