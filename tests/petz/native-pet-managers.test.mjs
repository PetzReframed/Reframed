import { setNativeGoalHistory } from "../../web/petz/native-goal-history.js";
import { createNativeRuntimeMemory } from "../../web/shared/native-runtime-memory.js";
import test from "node:test";
import assert from "node:assert/strict";
import {
  createNativePetManagers, NATIVE_GOAL_MANAGER_VTABLE, NATIVE_STOCHASTICS_MANAGER_VTABLE,
  NATIVE_CHARACTER_DEBUG_MANAGER_VTABLE,
} from "../../web/petz/native-pet-managers.js";
import { createNativePetStartup } from "../../web/petz/native-pet-startup.js";
import { createNativePetEmotions, NATIVE_EMOTION_MANAGER_VTABLE } from "../../web/petz/native-pet-emotions.js";
import { createNativeGoalTokens, createNativePettingCleanup } from "../../web/petz/native-petting-cleanup.js";
import { createNativePetConstruction, NATIVE_PET_UPDATE_VBTABLE } from "../../web/petz/native-pet-construction.js";

function fixture() {
  const events = [], allocations = [];
  const actor = { execution: { field3ce4: 0, field3ce8: 0 } };
  const world = {
    allocateNativePetConstruction(bytes) {
      assert.equal(this, world);
      const allocation = [0, 0xc80, 0x5a0].includes(bytes) ? [] : {};
      allocations.push({ bytes, allocation }); events.push(["allocate", bytes]);
      return allocation;
    },
    freeNativePetConstruction(allocation) { assert.equal(this, world); events.push(["free", allocation]); },
    nextUnixTime(value) { assert.equal(this, world); assert.equal(value, null); events.push(["time"]); return 1234; },
  };
  return { actor, world, events, allocations, api: createNativePetManagers(actor, world) };
}
function ring(ref) {
  assert.equal(ref.field4, ref); assert.equal(ref.field8, ref); assert.equal(ref.fieldc, null);
}
test("SetPetManagers constructs all four real managers with exact allocation order and owners", () => {
  const f = fixture(), state = f.actor.execution;
  createNativePetStartup(f.actor, f.world).setPetManagers();
  assert.deepEqual(f.allocations.map(x => x.bytes), [0x174, 0, 0xc80, 0, 0x18, 0x5a0, 0x10, 0, 0, 8]);
  const [goal, emotion, stochastic, debug] = [state.field3d50, state.field3d54, state.field3c28, state.field3d58];
  assert.equal(goal, f.allocations[0].allocation);
  assert.equal(goal.field0, NATIVE_GOAL_MANAGER_VTABLE);
  assert.equal(goal.field14, f.allocations[2].allocation);
  assert.equal(goal.field168, f.allocations[3].allocation);
  assert.equal(goal.field10, f.actor);
  assert.deepEqual([goal.field18, goal.field1c, goal.flag20, goal.field164, goal.field16c], [10, 10, 0, 1234, 0]);
  assert.equal(emotion, f.allocations[4].allocation);
  assert.equal(emotion.field0, NATIVE_EMOTION_MANAGER_VTABLE);
  assert.equal(emotion.field4, f.allocations[5].allocation);
  assert.deepEqual([emotion.field8, emotion.fieldc, emotion.field10], [30, 30, 40]);
  assert.equal(emotion.field14, f.actor);
  assert.equal(stochastic.field0, NATIVE_STOCHASTICS_MANAGER_VTABLE);
  assert.equal(stochastic.field4, f.allocations[7].allocation);
  assert.deepEqual([stochastic.field8, stochastic.fieldc], [0, 0]);
  assert.equal(debug.field0, NATIVE_CHARACTER_DEBUG_MANAGER_VTABLE);
  assert.equal(debug.field4, f.actor);
  assert.deepEqual(f.events.filter(x => x[0] === "free"), [["free", f.allocations[8].allocation]]);
  for (const token of [...goal.field14, goal.field24]) {
    assert.equal(token.field0.address, 0x5b8830);
    assert.equal(token.field4, -1); assert.equal(token.field34, 0);
    assert.equal(token.field40.field4, -1); assert.equal(token.field40.fielde0, -1);
    for (const ref of [token.field8, token.field18, token.field40.field8, token.field40.field18,
      token.field40.fieldc0, token.field40.fieldd0, token.field40.fielde4]) ring(ref);
  }
  createNativePettingCleanup(f.actor, f.world).updateGoals(goal);
  createNativePetEmotions(f.actor, f.world).updateEmotions(emotion);
  assert.equal(emotion.field10, 39);
  assert.equal(goal.flag20, 0, "startup does not invent goal activation");
});
test("goal constructor preserves embedded identities and untouched owner/padding while array storage is zeroed", () => {
  const f = fixture(), plan = { flag6f: 77 }, last = { field40: plan, flag139: 88 };
  const manager = { field10: "untouched", field24: last, untouched: 12 };
  const storage = Array.from({ length: 10 }, () => ({ field8: {}, field18: {}, field40: { flag6f: 99 }, flag139: 99 }));
  const first = storage[0], firstRef = first.field8;
  const allocate = f.world.allocateNativePetConstruction;
  f.world.allocateNativePetConstruction = bytes => bytes === 0xc80 ? storage : allocate.call(f.world, bytes);
  assert.equal(f.api.constructGoalManager(manager), manager);
  assert.equal(manager.field24, last); assert.equal(last.field40, plan);
  assert.equal(last.flag139, 88); assert.equal(plan.flag6f, 77);
  assert.equal(manager.field10, "untouched"); assert.equal(manager.untouched, 12);
  assert.equal(manager.field14, storage); assert.equal(storage[0], first); assert.equal(first.field8, firstRef);
  assert.equal(first.flag139, 0); assert.equal(first.field40.flag6f, 0);
});
test("entire goal allocation is zeroed before first element construction", () => {
  const f = fixture(), storage = Array.from({ length: 10 }, () => ({ field4: 99 }));
  let checks = 0;
  storage[0] = new Proxy(storage[0], {
    set(target, name, value) {
      if (name === "field4" && value === -1) {
        assert.equal(storage[9].field4, 0); checks++;
      }
      target[name] = value; return true;
    },
  });
  f.world.allocateNativePetConstruction = bytes => bytes === 0xc80 ? storage : [];
  f.api.constructGoalManager({});
  assert.equal(checks, 1);
});
test("emotion construction retains incoming slots/rings and leaves owner/countdown untouched", () => {
  const f = fixture(), token = { field8: {}, field18: {} }, storage = [token], first = token.field8;
  const manager = { field10: 71, field14: "old" };
  f.world.allocateNativePetConstruction = bytes => { assert.equal(bytes, 0x5a0); return storage; };
  f.api.constructEmotionManager(manager);
  assert.equal(manager.field4, storage); assert.equal(storage[0], token); assert.equal(token.field8, first);
  assert.equal(manager.field10, 71); assert.equal(manager.field14, "old"); ring(first);
  createNativePetEmotions(f.actor, f.world).initEmotions(manager);
  assert.equal(manager.field4[0], token); assert.equal(token.field8, first);
  assert.equal(manager.field10, 40); assert.equal(manager.field14, f.actor);
});
for (const [bytes, field] of [[0x174, "field3d50"], [0x18, "field3d54"], [8, "field3d58"]]) {
  test(`null manager allocation ${bytes} is stored before its reached initialization fails`, () => {
    const f = fixture(), allocate = f.world.allocateNativePetConstruction;
    f.world.allocateNativePetConstruction = n => n === bytes ? null : allocate.call(f.world, n);
    assert.throws(f.api.setPetManagers, /requires manager/);
    assert.equal(f.actor.execution[field], null);
    if (bytes === 0x174) assert.equal(f.actor.execution.field3d54, undefined);
    if (bytes === 0x18) assert.equal(f.actor.execution.field3c28, undefined);
    if (bytes === 8) assert.equal(f.actor.execution.field3d54.field10, 40);
  });
}
test("null StochasticsManager allocation does not prevent following debug construction", () => {
  const f = fixture(), allocate = f.world.allocateNativePetConstruction;
  f.world.allocateNativePetConstruction = n => n === 0x10 ? null : allocate.call(f.world, n);
  f.api.setPetManagers();
  assert.equal(f.actor.execution.field3c28, null);
  assert.equal(f.actor.execution.field3d58.field4, f.actor);
});
test("goal token allocation failure occurs after embedded goal, time and history allocation", () => {
  const f = fixture(), manager = { flag20: 9 }, allocate = f.world.allocateNativePetConstruction;
  f.world.allocateNativePetConstruction = n => n === 0xc80 ? null : allocate.call(f.world, n);
  assert.throws(() => f.api.constructGoalManager(manager), /live token allocation/);
  assert.equal(manager.field14, null); assert.equal(manager.field18, 0);
  assert.equal(manager.field24.field4, -1); assert.equal(manager.field164, 1234);
  assert.ok(Array.isArray(manager.field168)); assert.equal(manager.flag20, 9);
});
test("stochastics preserves its first zero-size allocation and frees only its second non-null allocation", () => {
  const f = fixture(), first = [], second = [], queue = [first, second];
  f.world.allocateNativePetConstruction = n => { assert.equal(n, 0); return queue.shift(); };
  const manager = f.api.constructStochasticsManager({});
  assert.equal(manager.field4, first); assert.deepEqual(f.events, [["free", second]]);
  f.events.length = 0;
  f.world.allocateNativePetConstruction = () => null;
  assert.equal(f.api.constructStochasticsManager({}).field4, null);
  assert.deepEqual(f.events, []);
});
test("missing free and asynchronous allocations fail without advancing manager startup", () => {
  const f = fixture();
  delete f.world.freeNativePetConstruction;
  assert.throws(f.api.setPetManagers, /freeNativePetConstruction/);
  assert.equal(f.actor.execution.field3d54.field10, 40);
  assert.equal(f.actor.execution.field3c28, undefined);
  f.world.allocateNativePetConstruction = () => Promise.resolve({});
  assert.throws(f.api.setPetManagers, /synchronous allocateNativePetConstruction/);
});
test("goal diagnostics require a real reached consumer after owner binding and manager publication", () => {
  const f = fixture();
  f.actor.execution.field3ce4 = {};
  assert.throws(f.api.setPetManagers, /printPettingGoals/);
  assert.equal(f.actor.execution.field3d50.field10, f.actor);
  assert.equal(f.actor.execution.field3d54, undefined);
  f.world.printPettingGoals = (actor, manager) => {
    assert.equal(actor, f.actor); assert.equal(manager, actor.execution.field3d50);
  };
  f.api.setPetManagers();
  assert.equal(f.actor.execution.field3d58.field4, f.actor);
});
test("unknown GoalManager virtuals require explicit dispatch rather than assuming diagnostics", () => {
  const f = fixture(), manager = { field0: { address: 123 } };
  assert.throws(() => f.api.initGoalManager(manager), /callNativePetManagerVirtual/);
  assert.equal(manager.field10, f.actor);
  f.world.callNativePetManagerVirtual = (receiver, offset) => {
    assert.equal(receiver, manager); assert.equal(offset, 0x28);
  };
  f.api.initGoalManager(manager);
});
test("goal diagnostics use the manager's bound owner rather than the factory actor", () => {
  const f = fixture(), owner = { execution: { field3ce4: {} } };
  const manager = f.api.constructGoalManager({});
  let calls = 0;
  f.world.printPettingGoals = (receiver, value) => {
    assert.equal(receiver, owner); assert.equal(value, manager); calls++;
  };
  f.api.initGoalManager(manager, owner);
  assert.equal(manager.field10, owner); assert.equal(calls, 1);
});
test("changed vector capacities require the reached real resize and retain resulting allocation", () => {
  for (const kind of ["Goal", "Emotion"]) {
    const f = fixture(), manager = {}, field = kind === "Goal" ? "field1c" : "fieldc";
    const targetBytes = kind === "Goal" ? 0xc80 : 0x5a0;
    f.world.allocateNativePetConstruction = bytes => { if (bytes === targetBytes) manager[field] = 1; return []; };
    assert.throws(() => f.api[`construct${kind}Manager`](manager), new RegExp(`resizeNative${kind}Tokens`));
    const replacement = [];
    f.world[`resizeNative${kind}Tokens`] = (receiver, capacity) => {
      assert.equal(receiver, manager); assert.equal(capacity, kind === "Goal" ? 10 : 30);
      manager[kind === "Goal" ? "field14" : "field4"] = replacement;
      manager[field] = capacity;
    };
    f.api[`construct${kind}Manager`](manager);
    assert.equal(manager[kind === "Goal" ? "field14" : "field4"], replacement);
  }
});
test("shared goal initialization retains all embedded references and unknown virtual handling", () => {
  const f = fixture(), api = createNativeGoalTokens(f.actor, f.world), token = api.constructGoal({});
  const plan = token.field40, reference = plan.fielde4;
  token.field4 = 5; plan.field4 = 9; plan.field34 = 7;
  api.initializeGoal(token);
  assert.equal(token.field4, -1); assert.equal(plan.field4, -1); assert.equal(plan.field34, 0);
  assert.equal(token.field40, plan); assert.equal(plan.fielde4, reference); ring(reference);
  plan.field0 = { address: 123 };
  assert.throws(() => api.initializeGoal(token), /initializePettingPlanToken/);
});

test("COMPOSITION: real outer, Alpo, PetzInfo and manager constructors share actor/resource ownership", () => {
  const f = fixture(), constructedLnz = new WeakSet(), boundaries = [];
  f.actor.execution.flag3e14 = 0;
  const allocate = f.world.allocateNativePetConstruction;
  Object.assign(f.world, {
    allocateNativePetConstruction(bytes) {
      if (bytes === 128 || bytes === 80) return new Array(bytes / 4);
      return bytes === 0x18c ? [] : allocate.call(f.world, bytes);
    },
    // These deeper ScriptSprite/LnZ bodies are explicitly unported TEST boundaries.
    constructNativeScriptSprite(actor, flag) {
      assert.equal(actor, f.actor); assert.equal(flag, 0); boundaries.push("ScriptSprite");
    },
    constructNativePetzInfoLnz(record, source) {
      assert.equal(source, null); constructedLnz.add(record); boundaries.push("LnZ");
    },
    resetNativePetzInfoLnz(record) {
      assert.ok(constructedLnz.has(record)); boundaries.push("LnZReset");
    },
    getNativeNullSprite: () => null,
    nextRandom: () => 20,
  });
  assert.equal(createNativePetConstruction(f.actor, f.world).construct(1), f.actor);
  const state = f.actor.execution, info = state.field4b64, link = state.field4b58;
  assert.equal(link.fieldc, info);
  assert.equal(info.field1408.field4, link); assert.equal(info.field1408.field8, link);
  assert.equal(state.field3430.field4, NATIVE_PET_UPDATE_VBTABLE);
  assert.equal(state.field3434, NATIVE_PET_UPDATE_VBTABLE);
  assert.equal(f.actor.field130, state.field130);
  assert.equal(boundaries.filter(x => x === "ScriptSprite").length, 1);
  assert.equal(boundaries.filter(x => x === "LnZ").length, 3);
  assert.ok(boundaries.includes("LnZReset"));
  createNativePetStartup(f.actor, f.world).setPetManagers();
  assert.equal(state.field3d50.field10, f.actor);
  assert.equal(state.field3d54.field14, f.actor);
  assert.equal(state.field3d58.field4, f.actor);
  assert.equal(state.field4b64, info);
  assert.equal(info.field1408.field4, link);
  createNativePetEmotions(f.actor, f.world).updateEmotions(state.field3d54);
  assert.equal(state.field3d54.field10, 39);
  createNativePettingCleanup(f.actor, f.world).updateGoals(state.field3d50);
});


test("shared heap managers retain allocation identity and byte-backed nested token ownership", () => {
  const heap = createNativeRuntimeMemory({ allocateBytes: size => new Uint8Array(size).fill(0xa5) });
  const actor = { execution: { field3ce4: null, field3ce8: null } }, allocations = [];
  const world = { ...heap.hostServices, nextUnixTime: () => 1234,
    allocateNativePetConstruction(size) {
      const allocation = heap.hostServices.allocateNativePetConstruction(size);
      allocations.push(allocation); return allocation;
    } };
  createNativePetManagers(actor, world).setPetManagers();
  const gm = actor.execution.field3d50, em = actor.execution.field3d54;
  assert.equal(gm, allocations[0]); assert.equal(em, allocations[4]);
  const data = new DataView(gm.buffer, gm.byteOffset, gm.byteLength);
  assert.equal(data.getInt32(0x164, true), 1234);
  assert.equal(data.getUint8(0x21), 0xa5);
  assert.equal(data.getInt32(0x24 + 0x4, true), -1);
  assert.equal(heap.readPointer(gm, 0x10), actor);
  assert.equal(heap.readPointer(gm, 0x14), gm.field14);
  assert.equal(gm.field14.length, 10); assert.equal(em.field4.length, 30);
  for (const token of [gm.field24, ...gm.field14]) {
    ring(token.field8); ring(token.field18);
    for (const key of ['field8', 'field18', 'fieldc0', 'fieldd0', 'fielde4']) ring(token.field40[key]);
  }
  gm.field14[3].field38 = 97;
  assert.equal(new DataView(allocations[2].buffer).getInt32(3 * 0x140 + 0x38, true), 97);
  new DataView(allocations[5].buffer).setInt32(7 * 0x30 + 0x28, 56, true);
  assert.equal(em.field4[7].field28, 56);
  assert.equal(em.field10, 40); assert.equal(heap.readPointer(em, 0x14), actor);
  heap.hostServices.freeNativePetConstruction(gm.field14);
  assert.throws(() => gm.field14[0].field4, /freed/);
});


test("native goal history growth preserves bytes, doubles capacity and retires original storage", () => {
  const heap = createNativeRuntimeMemory({ allocateBytes: size => new Uint8Array(size).fill(0xa5) });
  const actor = { execution: { field3ce4: null, field3ce8: null } };
  let times = 0;
  const world = { ...heap.hostServices, nextUnixTime: () => ++times };
  createNativePetManagers(actor, world).setPetManagers();
  const gm = actor.execution.field3d50, initial = gm.field168;
  setNativeGoalHistory(gm, 95, 123, world);
  assert.equal(gm.field170, 1); assert.equal(gm.field16c, 1);
  assert.throws(() => heap.bytes(initial), /freed/);
  const first = gm.field168, priorTimes = times;
  setNativeGoalHistory(gm, 96, 124, world);
  assert.equal(times - priorTimes, 2);
  assert.equal(gm.field170, 2); assert.equal(gm.field16c, 2);
  assert.throws(() => heap.bytes(first), /freed/);
  assert.deepEqual(gm.field168.map(x => [x.field0.address, x.field4, x.field8]),
    [[0x5bf1e4, 95, 123], [0x5bf1e4, 96, 124]]);
  const second = gm.field168;
  setNativeGoalHistory(gm, 95, 222, world);
  assert.equal(gm.field168, second); assert.equal(gm.field16c, 2);
  assert.equal(new DataView(heap.bytes(second).buffer).getInt32(8, true), 222);
  setNativeGoalHistory(gm, 97, 125, world);
  assert.equal(gm.field170, 4); assert.equal(gm.field16c, 3);
  assert.ok(heap.bytes(gm.field168).subarray(36).every(x => x === 0xa5));
});


test("native history allocation failure retains published capacity and null output before append fault", () => {
  let failAllocation = false;
  const heap = createNativeRuntimeMemory({ allocateBytes: size => failAllocation ? null : new Uint8Array(size).fill(0xa5) });
  const actor = { execution: { field3ce4: null, field3ce8: null } };
  const world = { ...heap.hostServices, nextUnixTime: () => 123 };
  createNativePetManagers(actor, world).setPetManagers();
  const gm = actor.execution.field3d50, prior = gm.field168;
  failAllocation = true;
  assert.throws(() => setNativeGoalHistory(gm, 95, 123, world));
  assert.equal(gm.field170, 1); assert.equal(gm.field168, null);
  assert.equal(gm.field16c, 1);
  assert.throws(() => heap.bytes(prior), /freed/);
});
