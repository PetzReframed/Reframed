import test from "node:test";
import assert from "node:assert/strict";
import { createNativeGoalInsertion } from "../../web/petz/native-goal-insertion.js";
import { createNativePetManagers } from "../../web/petz/native-pet-managers.js";
import { createNativeGoalTokens, createNativeInteractionTokens } from "../../web/petz/native-petting-cleanup.js";
import { NATIVE_SPRITE_REFERENCE_LINK_VTABLE } from "../../web/petz/native-reference-link.js";
import { createNativeRuntimeMemory } from "../../web/shared/native-runtime-memory.js";
import { initializeNativeBehaviorRegistries, getNativeGoalRegistry } from "../../web/petz/native-behavior-registry.js";
import { createNativeEnchantedBoxBehaviorRegistration, nativeEnchantedBoxBehaviorTables } from "../../web/petz/native-enchanted-box-behavior-registration.js";
import { NATIVE_ENCHANTED_BOX_RESOURCE_INVENTORY } from "../../web/petz/native-enchanted-box-resource-inventory.js";

function reference() {
  const ref = { field0: NATIVE_SPRITE_REFERENCE_LINK_VTABLE, fieldc: null };
  ref.field4 = ref; ref.field8 = ref;
  return ref;
}
function resource() { return { field130: { field4: 0 }, head: reference() }; }
function ring(head) {
  const result = [];
  for (let ref = head.field4; ref !== head; ref = ref.field4) {
    assert.ok(result.length < 100, "closed reference ring");
    assert.equal(ref.field4.field8, ref); result.push(ref);
  }
  return result;
}
function fixture() {
  const events = [];
  const actor = { execution: { field0: { address: 0x5b7e28 }, field3ce4: 0,
    field3b7c: reference(), field3b8c: 77, field3ef8: reference(), field3ef4: null } };
  const world = {
    allocateNativePetConstruction(bytes) { return bytes === 0 || bytes === 0xc80 ? [] : {}; },
    nextUnixTime(value) { assert.equal(this, world); assert.equal(value, null); events.push("time"); return 123; },
    resolveReferenceLinkHead(target, offset) {
      assert.equal(this, world); assert.equal(offset, 0x130); return target.head;
    },
    printPettingGoals(owner, manager) { assert.equal(this, world); events.push(["print", owner, manager]); },
  };
  const managers = createNativePetManagers(actor, world), gm = {};
  managers.constructGoalManager(gm); managers.initGoalManager(gm);
  actor.execution.field3d50 = gm; events.length = 0;
  const tokens = createNativeGoalTokens(actor, world);
  const interaction = createNativeInteractionTokens(world);
  const make = (id = 95, priority = 99, first = null, second = null) => {
    const token = tokens.constructGoal({});
    token.field4 = id; token.field38 = priority;
    token.field28 = 3; token.field2c = 4; token.field30 = 5;
    interaction.links.assign(token.field8, first); interaction.links.assign(token.field18, second);
    return token;
  };
  return { actor, world, gm, events, tokens, interaction, make,
    add: input => createNativeGoalInsertion(actor, world).addGoal(gm, input) };
}
function fill(f, priorities) {
  priorities.forEach((priority, index) => {
    const token = f.gm.field14[index]; token.field4 = index + 100; token.field38 = priority;
  });
}

test("startup goal inserts into constructed disabled manager, retaining slots, embedded plans and input links", () => {
  const f = fixture(), first = resource(), second = resource();
  const input = f.make(95, 99, first, second), storage = f.gm.field14, slots = [...storage];
  const plans = slots.map(g => g.field40), refs = slots.map(g => g.field8);
  input.field34 = 5; input.flag138 = 1; input.field134 = 123; input.field13c = 456;
  input.field40.field4 = 777;
  assert.equal(f.add(input), undefined);
  assert.equal(f.gm.field14, storage); assert.equal(storage.length, 10);
  slots.forEach((g, i) => {
    assert.equal(storage[i], g); assert.equal(g.field40, plans[i]); assert.equal(g.field8, refs[i]);
  });
  assert.deepEqual([slots[0].field4, slots[0].field38, slots[0].field28,
    slots[0].field2c, slots[0].field30], [95, 99, 3, 4, 5]);
  assert.deepEqual([slots[0].field34, slots[0].flag138, slots[0].field134,
    slots[0].field13c, slots[0].field40.field4], [0, 0, 0, 0, -1]);
  assert.deepEqual([f.gm.field18, f.gm.field1c, f.gm.flag20], [10, 10, 0]);
  assert.equal(f.actor.execution.field3b8c, -1);
  assert.deepEqual(ring(first.head), [slots[0].field8, input.field8]);
  assert.deepEqual(ring(second.head), [slots[0].field18, input.field18]);
  f.interaction.destroy(input);
  assert.deepEqual(ring(first.head), [slots[0].field8]);
  assert.deepEqual(ring(second.head), [slots[0].field18]);
  assert.deepEqual(f.events, []);
});

test("proven owner +310 blocks IDs86/87 only with parameter1, and ID88 always, except priority100", () => {
  for (const table of [0x5b7e28, 0x5b88c0, 0x5b92d8]) {
    for (const [id, parameter, blocked] of [[86, 1, true], [87, 1, true], [88, 9, true],
      [86, 0, false], [87, 2, false], [89, 1, false]]) {
      for (const priority of [99, 100]) {
        const f = fixture(); f.actor.execution.field0.address = table;
        fill(f, [20]); f.gm.field14[0].field4 = id; f.gm.field14[0].field28 = parameter;
        f.add(f.make(95, priority));
        assert.equal(f.gm.field14[0].field4, blocked && priority !== 100 ? id : 95);
      }
    }
  }
});

test("owner gate is invoked before zero priority and uses low-byte native booleans", () => {
  for (const result of [0x100, 0x101, false, true]) {
    const f = fixture(); f.actor.execution.field0 = { address: 123 };
    f.world.callNativePetGoalOwnerVirtual = (owner, offset) => {
      assert.equal(owner, f.actor); assert.equal(offset, 0x310); f.events.push(offset); return result;
    };
    f.add({ field38: 0 });
    assert.deepEqual(f.events, [0x310]); assert.equal(f.gm.field14[0].field4, -1);
  }
});

test("willingness receives raw targets and writable priority local, does not overwrite input priority or use return", () => {
  const f = fixture(), first = resource(), second = resource(), input = f.make(95, 75, first, second);
  fill(f, [80, 79]);
  f.world.adjustPetGoalWillingness = function (owner, id, pointer, a, b) {
    assert.equal(this, f.world); assert.equal(owner, f.actor); assert.equal(id, 95);
    assert.deepEqual(pointer, { value: 75 }); assert.equal(a, first); assert.equal(b, second);
    pointer.value = 99; return false;
  };
  f.add(input);
  assert.equal(input.field38, 75); assert.equal(f.gm.field14[0].field38, 99);
  const missing = fixture();
  assert.throws(() => missing.add(missing.make(95, 75)), /getNativeCursorSprite4ba5a0/);
  assert.equal(missing.gm.field14[0].field4, -1);
});

test("adjusted zero is NOT the early-zero rejection: duplicates are removed before capacity rejection", () => {
  const f = fixture(); fill(f, Array(10).fill(20));
  f.gm.field14[2].field4 = 95;
  f.world.adjustPetGoalWillingness = (_owner, _id, pointer) => { pointer.value = 0; };
  f.add(f.make(95, 75));
  assert.equal(f.gm.field14[2].field4, 103);
  assert.equal(f.gm.field14[9].field4, -1);
  assert.ok(!f.gm.field14.some(g => g.field4 === 95));
});

test('canonical75 insertion composes native priority adjustment without an adjustment callback',()=>{
 const f=fixture();f.world.global66a338=resource();f.world.global66a088=reference();f.world.global66acf8=null;
 const input=f.make(95,75);f.add(input);assert.equal(input.field38,75);assert.equal(f.gm.field14[0].field4,95);assert.equal(f.gm.field14[0].field38,75);
});

test("priority ordering is signed, strict below98 and inclusive from98 upward", () => {
  for (const priority of [-20, 1, 25, 50, 60, 97, 98, 99, 100, 101]) {
    const f = fixture(); fill(f, [priority, priority - 1]);
    f.add(f.make(95, priority));
    assert.equal(f.gm.field14[priority >= 98 ? 0 : 1].field4, 95, `priority ${priority}`);
  }
});

test("full capacity is a silent void return without growth, shifts, or success boolean", () => {
  const f = fixture(); fill(f, Array(10).fill(97));
  const slots = [...f.gm.field14], ids = slots.map(g => g.field4);
  f.gm.field18 = 500; f.gm.field1c = 500;
  assert.equal(f.add(f.make(95, 97)), undefined);
  assert.deepEqual(f.gm.field14.map(g => g.field4), ids);
  assert.deepEqual(f.events, []);
  f.add(f.make(95, 98));
  assert.deepEqual(f.gm.field14.map(g => g.field4), [95, ...ids.slice(0, 9)]);
  slots.forEach((slot, i) => assert.equal(f.gm.field14[i], slot));
});

test("duplicates compare ID and first target only, exclude ID10, and skip the shifted successor", () => {
  for (const id of [7, 10]) {
    const f = fixture(), first = resource(), other = resource();
    fill(f, Array(10).fill(20));
    for (const index of [1, 2, 3]) {
      f.gm.field14[index].field4 = id;
      f.interaction.links.assign(f.gm.field14[index].field8, first);
    }
    f.interaction.links.assign(f.gm.field14[1].field18, other);
    f.gm.field14[5].field4 = id;
    const input = f.make(id, 1, first, null);
    f.add(input);
    const matching = f.gm.field14.filter(g => g.field4 === id && g.field8.fieldc === first);
    assert.equal(matching.length, id === 7 ? 2 : 3);
    assert.equal(f.gm.field14[1].field4, id);
    assert.equal(f.gm.field14[1].field18.fieldc, id === 7 ? null : other);
    assert.equal(f.gm.field14.filter(g => g.field4 === id && g.field8.fieldc === null).length, 1);
    assert.equal(f.gm.field14[8].field4, id === 7 ? id : 108);
  }
});

test("resumable displaced status1 is changed to2, copied into last goal with own links, then timestamped", () => {
  const f = fixture(), first = resource(), retained = resource();
  fill(f, [90, 20]); const displaced = f.gm.field14[1], last = f.gm.field24, input = f.make(95, 50);
  displaced.field34 = 1; displaced.field40.field4 = 600;
  displaced.field134 = 7; displaced.flag138 = 1; displaced.field13c = 8;
  f.interaction.links.assign(displaced.field8, first);
  f.interaction.links.assign(last.field40.fieldc0, retained);
  const registry = { field0: [], field4: 200 }; registry.field0[101] = { flag16: 1 };
  f.world.getNativeGoalRegistry = function () {
    assert.equal(this, f.world); assert.equal(displaced.field34, 2); return registry;
  };
  const time = f.world.nextUnixTime;
  f.world.nextUnixTime = function (value) {
    assert.equal(last.field4, 101); assert.equal(last.field34, 2); return time.call(f.world, value);
  };
  f.add(input);
  assert.equal(last.field4, 101); assert.equal(last.field34, 2); assert.equal(last.field40.field4, 600);
  assert.deepEqual([last.field134, last.flag138, last.field13c, f.gm.field164], [7, 1, 8, 123]);
  assert.equal(last.field40.fieldc0.fieldc, retained);
  assert.deepEqual(ring(first.head), [f.gm.field14[2].field8, last.field8]);
  assert.equal(f.gm.field14[2].field34, 2); assert.deepEqual(f.events, ["time"]);
});

// The owner's Back Yard crash (RF-0A525600): a running Enchanted Box goal displaced.
// Its registered clone reads back from the registry as the raw owner allocation.
test("displaced running Enchanted Box goal reads its registered definition's byte +16", () => {
  const heap = createNativeRuntimeMemory({ allocateBytes: n => new Uint8Array(n) });
  const host = { ...heap.hostServices, nextRandom: () => 0, getNativeEnchantedBoxBehaviorStackBytes: n => new Uint8Array(n) };
  initializeNativeBehaviorRegistries(host);
  const box = createNativeEnchantedBoxBehaviorRegistration(host), module = NATIVE_ENCHANTED_BOX_RESOURCE_INVENTORY[0];
  const raw = heap.registerStackStorage(new Uint8Array(68)), goal = box.project(heap.bytes(raw, 24, 44), "goal");
  box.construct(goal, "goal", 0x4e93, box.globals(module, heap).field8144, 1, 0x44454620);
  goal.field0 = nativeEnchantedBoxBehaviorTables(module).goal;
  const id = box.register("goal", goal, null);
  const f = fixture(); fill(f, [20]); f.gm.field14[0].field4 = id; f.gm.field14[0].field34 = 1;
  f.world.getNativeGoalRegistry = () => getNativeGoalRegistry(host);
  f.add(f.make());
  assert.equal(f.gm.field14[1].field34, 2); assert.equal(f.gm.field24.field4, id);
});

test("nonresumable displaced goal still suspends but does not need last-goal storage/time", () => {
  const f = fixture(); fill(f, [20]); f.gm.field14[0].field34 = 1;
  f.world.getNativeGoalRegistry = () => ({ field0: Array.from({ length: 101 }, () => ({ flag16: 0 })), field4: 101 });
  delete f.gm.field24; delete f.world.nextUnixTime;
  f.add(f.make());
  assert.equal(f.gm.field14[1].field34, 2);
});

test("invalid registry IDs and null definitions preserve the original status-store-before-null-dereference failure", () => {
  for (const id of [-1, 300, 4]) {
    const f = fixture(); fill(f, [20]); f.gm.field14[0].field4 = id; f.gm.field14[0].field34 = 1;
    f.world.getNativeGoalRegistry = () => ({ field0: Array(10).fill(null), field4: 10 });
    assert.throws(() => f.add(f.make()), /original null dereference/);
    assert.equal(f.gm.field14[0].field34, 2);
    assert.equal(f.gm.field14[0].field4, id); assert.equal(f.gm.field14[1].field4, -1);
  }
});

test("temporary active replacement does not shift, and pause receives NEW ID after owner interruption", () => {
  for (const [result, updates] of [[0x101, 0], [0x100, 1], [true, 0], [false, 1]]) {
    const f = fixture(); fill(f, [20, 19, 18]); f.gm.field14[0].flag138 = 1;
    const target = resource();
    f.interaction.links.assign(f.actor.execution.field3b7c, target);
    f.interaction.links.assign(f.actor.execution.field3ef8, target);
    let updateReads = 0;
    Object.defineProperty(f.gm, "flag20", { get() { updateReads++; return 0; } });
    f.world.maybeAddPettingPauseGoal = function (owner, id) {
      assert.equal(this, f.world); assert.equal(owner, f.actor); assert.equal(id, 95);
      assert.equal(owner.execution.field3b8c, -1);
      assert.equal(owner.execution.field3ef8.fieldc, null); assert.deepEqual(ring(target.head), []);
      return result;
    };
    f.add(f.make());
    assert.deepEqual(f.gm.field14.slice(0, 3).map(g => g.field4), [95, 101, 102]);
    assert.equal(updateReads, updates);
  }
});

test("priority limits scan slots1..9 but delete increasing indices, preserving native noncontiguous/shift oddities", () => {
  const f = fixture(); fill(f, [100, 50, 50, 44, 50, 43, 50, 42, 50, 41]);
  f.actor.execution.field3ce4 = 1;
  f.add(f.make());
  assert.deepEqual(f.gm.field14.map(g => g.field4), [100, 95, 102, 104, 106, 107, 108, -1, -1, -1]);
  assert.equal(f.events.length, 4);
  for (const event of f.events) assert.deepEqual(event, ["print", f.actor, f.gm]);
  const g = fixture(); fill(g, [100, 25, 25, 25, 25]);
  g.add(g.make());
  assert.deepEqual(g.gm.field14.slice(0, 4).map(x => x.field4), [100, 95, 102, 104]);
});

test("input aliasing live storage is not hidden by cloning: duplicate clear mutates the later inserted source", () => {
  const f = fixture(); fill(f, Array(10).fill(100));
  const input = f.gm.field14[9]; input.field38 = 20;
  f.add(input);
  assert.equal(input.field4, -1); assert.equal(input.field38, 20);
  assert.equal(input.field28, -1); assert.equal(input.field2c, -1); assert.equal(input.field30, -1);
});

test("owner need not be factory actor; blocking lookup follows owner's manager and diagnostics use owner", () => {
  const f = fixture(), other = fixture();
  f.gm.field10 = other.actor; other.actor.execution.field3ce4 = 1;
  other.gm.field14[0].field4 = 88;
  f.add(f.make());
  assert.equal(f.gm.field14[0].field4, -1);
  f.add(f.make(95, 100));
  assert.equal(f.gm.field14[0].field4, 95);
  assert.deepEqual(f.events, [["print", other.actor, f.gm]]);
  assert.equal(other.actor.execution.field3b8c, -1);
  assert.equal(f.actor.execution.field3b8c, 77);
});

test("owner interruption animation has exact pointer, WORD and signed threshold guards", () => {
  for (const [pointer, child, count, called] of [[null, undefined, undefined, false],
    [{}, 0xffff, 199, true], [{}, -1, -5, true], [{}, -1, 200, false], [{}, 7, undefined, false]]) {
    const f = fixture(); Object.assign(f.actor.execution, { field3ef4: pointer, field4900: child, field3e1c: count });
    f.world.callNativePetGoalOwnerVirtual = function (owner, offset, ...args) {
      assert.equal(this, f.world); assert.equal(owner, f.actor);
      assert.equal(offset, 0x3a0); assert.deepEqual(args, [-1, 0x29a]); f.events.push("animation");
    };
    f.add(f.make());
    assert.deepEqual(f.events, called ? ["animation"] : []);
  }
});

test("unknown manager and owner vtables need explicit synchronous virtual dispatch, not guessed successful bodies", () => {
  const f = fixture(), input = f.make(); f.gm.field0 = { address: 123 };
  assert.throws(() => f.add(input), /callNativePetManagerVirtual/);
  f.world.callNativePetManagerVirtual = function (manager, offset, token) {
    assert.equal(this, f.world); assert.equal(manager, f.gm); assert.equal(offset, 0x10); assert.equal(token, input);
    return Promise.resolve();
  };
  assert.throws(() => f.add(input), /synchronous callNativePetManagerVirtual/);
  const g = fixture(); g.actor.execution.field0 = { address: 456 };
  assert.throws(() => g.add(g.make()), /callNativePetGoalOwnerVirtual/);
  g.world.callNativePetGoalOwnerVirtual = function (owner, offset, ...args) {
    assert.equal(this, g.world); assert.equal(owner, g.actor); g.events.push(offset);
    if (offset === 0x310) return 0x100;
    if (offset === 0x2e4) { assert.equal(args[0], 95); args[1].value = 98; return; }
    assert.equal(offset, 0x2e0);
  };
  g.add(g.make());
  assert.deepEqual(g.events, [0x310, 0x2e4, 0x2e0]); assert.equal(g.gm.field14[0].field38, 98);
});

test("manager virtuals are reloaded after willingness changes the live vtable", () => {
  const f = fixture(); fill(f, [20, 19, 18]); f.gm.field14[0].field4 = 95;
  f.actor.execution.field0 = { address: 123 };
  f.world.callNativePetGoalOwnerVirtual = (_owner, offset) => {
    if (offset === 0x310) return false;
    if (offset === 0x2e4) { f.gm.field0 = { address: 456 }; return; }
  };
  f.world.callNativePetManagerVirtual = (_manager, offset, ...args) => {
    f.events.push([offset, ...args]);
    if (offset === 0x1c) f.tokens.initializeGoal(f.gm.field14[args[0]]);
  };
  f.add(f.make());
  assert.deepEqual(f.events[0], [0x24, 0, false]);
  assert.ok(f.events.some(x => x[0] === 0x20));
  assert.ok(f.events.some(x => x[0] === 0x38 && x[1] === 50 && x[2] === 2));
  assert.ok(f.events.some(x => x[0] === 0x14));
});

test("known DeleteGoal reloads nested copy, clear and print virtuals after a link callback changes the table", () => {
  const f = fixture(), target = resource(); fill(f, [100, 50, 50, 50]);
  f.interaction.links.assign(f.gm.field14[2].field8, target);
  let copies = 0;
  const resolve = f.world.resolveReferenceLinkHead;
  f.world.resolveReferenceLinkHead = (value, offset) => {
    copies++;
    // Insertion shifts source slot2 into slot3 first; the second link is the
    // priority limiter deleting slot2 by copying slot3 back into it.
    if (copies === 2) f.gm.field0 = { address: 123 };
    return resolve.call(f.world, value, offset);
  };
  f.world.callNativePetManagerVirtual = (_manager, offset, ...args) => {
    f.events.push([offset, ...args]);
  };
  f.add(f.make());
  assert.equal(copies, 2);
  assert.deepEqual(f.events.slice(0, 2), [[0x20, 4, 3], [0x20, 5, 4]]);
  assert.ok(f.events.some(x => x[0] === 0x1c && x[1] === 9));
  assert.ok(f.events.filter(x => x[0] === 0x28).length >= 2);
});

test("enabled manager immediately executes existing UpdateGoals/Plan with actual history and target links", () => {
  const f = fixture(), target = resource();
  f.gm.flag20 = 1; f.gm.field170 = 1;
  Object.assign(f.actor.execution, { field338c: 0 });
  f.world.getPettingGoalTime = function (actor) {
    assert.equal(this, f.world); assert.equal(actor, f.actor);
    assert.equal(actor.execution.field3b8c, -1); f.events.push("history-time"); return 456;
  };
  f.world.dispatchPettingGoal = function (owner, id, token) {
    assert.equal(this, f.world); assert.equal(owner, f.actor); assert.equal(id, 95);
    assert.equal(token, f.gm.field14[0]); assert.equal(token.field40.field8.fieldc, target);
    assert.equal(f.gm.field168[0].field8, 456); f.events.push("goal");
  };
  f.world.dispatchPettingPlan = function (owner, plan) {
    assert.equal(this, f.world); assert.equal(owner, f.actor);
    assert.equal(plan, f.gm.field14[0].field40); f.events.push("plan");
  };
  const input = f.make(95, 99, target);
  f.add(input);
  assert.deepEqual(f.events, ["history-time", "goal", "plan"]);
  assert.equal(f.gm.field14[0].field34, 1); assert.equal(f.gm.field14[0].field40.field38, 1);
  assert.deepEqual(ring(target.head), [f.gm.field14[0].field40.field8, f.gm.field14[0].field8, input.field8]);
  assert.deepEqual([f.gm.field16c, f.gm.field168[0].field4], [1, 95]);
});

test("reached failures retain earlier stores/links; missing services and promises never silently succeed", () => {
  const f = fixture(), input = f.make(); input.field8.fieldc = {};
  assert.throws(() => f.add(input), /resource.field130/);
  assert.equal(f.gm.field14[0].field4, 95); assert.equal(f.gm.field14[0].field38, 99);
  assert.equal(f.gm.field14[0].field8.fieldc, input.field8.fieldc);
  const g = fixture(); g.actor.execution.field3ef4 = {}; g.actor.execution.field4900 = -1; g.actor.execution.field3e1c = 0;
  assert.throws(() => g.add(g.make()), /callNativePetGoalOwnerVirtual/);
  assert.equal(g.gm.field14[0].field4, 95); assert.equal(g.actor.execution.field3b8c, -1);
  const h = fixture();
  h.world.adjustPetGoalWillingness = (_owner, _id, pointer) => { pointer.value = 99; return Promise.resolve(); };
  assert.throws(() => h.add(h.make(95, 75)), /synchronous adjustPetGoalWillingness/);
  assert.equal(h.gm.field14[0].field4, -1);
});

for(const result of [true,false])for(const fail of [false,true])test(`temporary replacement awaits pause insertion (${result}, ${fail?'failure':'success'})`,()=>{
 const f=fixture();fill(f,[20,19,18]);f.gm.field14[0].flag138=1;let reads=0,calls=0;Object.defineProperty(f.gm,'flag20',{get(){reads++;return 0;}});
 const intent={kind:'durable-save'},error={nativeCode:19};f.world.maybeAddPettingPauseGoalTask=function*(owner,id){assert.equal(this,f.world);assert.equal(owner,f.actor);assert.equal(id,95);calls++;yield intent;return result;};
 const op=createNativeGoalInsertion(f.actor,f.world).addGoalTask(f.gm,f.make());assert.equal(op.next().value,intent);assert.equal(calls,1);assert.equal(reads,0);assert.deepEqual(f.gm.field14.slice(0,3).map(g=>g.field4),[95,101,102]);
 if(fail)assert.throws(()=>op.throw(error),e=>e===error);else assert.equal(op.next().done,true);
 assert.equal(calls,1);assert.equal(reads,fail||result?0:1);assert.deepEqual(f.gm.field14.slice(0,3).map(g=>g.field4),[95,101,102]);
});
