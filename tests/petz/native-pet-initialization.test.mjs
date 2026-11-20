import test from "node:test";
import assert from "node:assert/strict";
import { createNativePetInitialization } from "../../web/petz/native-pet-initialization.js";
import { createNativePetUpdatePhases } from "../../web/petz/native-pet-update-phases.js";
import { createNativeWorldUpdate } from "../../web/petz/native-world-update.js";
import {
  constructNativeStateMachine, constructNativeGlobalPetStateMachine, createNativePetState,
  NATIVE_STATE_MACHINE_VTABLE, NATIVE_GLOBAL_PET_STATE_MACHINE_VTABLE,
} from "../../web/petz/native-pet-state.js";
import {
  destroyNativeReferenceArray, NATIVE_REFERENCE_LINK_VTABLE, NATIVE_REFERENCE_LINK_BASE_VTABLE,
} from "../../web/petz/native-reference-link.js";

function reference(target = null, table = NATIVE_REFERENCE_LINK_VTABLE) {
  const link = { field0: table, fieldc: target };
  link.field4 = link; link.field8 = link;
  return link;
}
function attach(link) {
  const head = { field4: link, field8: link };
  link.field4 = head; link.field8 = head;
  return head;
}
function fixture(sample = 0) {
  const execution = { flag3e14: 1, untouched: 99, field3ecc: 1234,
    field48e0: { field0: null, field4: 0, field8: 4 },
    field48ec: { field0: null, field4: 0, field8: 7 } };
  for (const offset of [0x3ed8, 0x3ee8, 0x3ef8, 0x3f08, 0x3f18, 0x3f28, 0x48b0, 0x48c0, 0x48d0]) {
    execution[`field${offset.toString(16)}`] = reference();
  }
  const actor = { kind: "pet", id: 1, guidHex: "ab".repeat(16), execution };
  let draws = 0;
  const world = { nextRandom() { assert.equal(this, world); draws++; return sample; } };
  return { actor, state: execution, world, draws: () => draws,
    api: createNativePetInitialization(actor, world) };
}

test("internals reset exact native ranges, preserve untouched storage and retain vector allocations", () => {
  const f = fixture(), before = { ...f.state };
  const writes = [];
  f.actor.execution = new Proxy(f.state, {
    set(target, name, value) { writes.push([name, value]); target[name] = value; return true; },
  });
  assert.equal(f.api.initInternals(), f.actor.execution);
  assert.deepEqual(writes.slice(0, 8), [
    ["field3e04", 130], ["field3e08", 70], ["flag3e0c", 0], ["field3e10", 0],
    ["flag3e14", 1], ["field3e16", -1], ["field3e18", -1], ["field3e1c", 0],
  ]);
  assert.equal(f.state.field3e40, 100);
  assert.equal(f.state.field3e98, 60);
  assert.equal(f.state.field3ecc, 1234);
  assert.equal(f.state.untouched, 99);
  assert.equal(f.state.field48e0, before.field48e0);
  assert.deepEqual(f.state.field48e0, { field0: null, field4: 0, field8: 4 });
  assert.equal(f.state.field48ec.field8, 7);
  assert.equal(f.draws(), 1);
  for (let offset = 0x3e4c; offset <= 0x3e94; offset += 4) {
    assert.equal(f.state[`field${offset.toString(16)}`], 0, offset.toString(16));
  }
  const social = writes.findIndex(([name]) => name === "field3f40");
  assert.deepEqual(writes.slice(social, social + 5), [
    ["field3f40", 100], ["field3f44", 100], ["field3f38", 300], ["field3f3c", 150], ["field3f48", 0],
  ]);
  assert.equal(writes.slice(social + 5, social + 605).length, 600);
  for (let offset = 0x3f4c; offset <= 0x48ac; offset += 4) {
    assert.equal(f.state[`field${offset.toString(16)}`], 0);
  }
  assert.deepEqual(writes.slice(-6), [
    ["field48f8", 0x44454620], ["field48fc", 0x44454620], ["field4900", -1],
    ["field4902", -1], ["field4904", 0], ["field4908", 0],
  ]);
  assert.equal("field3ea4" in f.state, false);
  assert.equal("field48bc" in f.state, false);
});

for (const [sample, expected] of [[0, 1], [19, 1], [20, 0], [399, 0], [400, 1], [32767, 0]]) {
  test(`original one-draw shift/modulo predicate at raw sample ${sample}`, () => {
    const f = fixture(sample);
    f.api.initInternals();
    assert.equal(f.state.flag3ed5, expected);
    assert.equal(f.draws(), 1);
  });
}
test("initialization normalizes the old byte by equality to one, not truthiness", () => {
  for (const [before, after] of [[0, 0], [1, 1], [2, 0], [255, 0]]) {
    const f = fixture();
    f.state.flag3e14 = before;
    f.api.initInternals();
    assert.equal(f.state.flag3e14, after);
  }
});
test("missing/invalid RNG preserves completed writes and does not clear references or later state", () => {
  for (const rng of [undefined, () => 32768, () => Promise.resolve(0)]) {
    const f = fixture(), target = {};
    f.world.nextRandom = rng;
    f.state.field3ed8.fieldc = target;
    f.state.field4900 = 88;
    assert.throws(() => f.api.initInternals(), /nextRandom|rand sample/);
    assert.equal(f.state.field3ed0, 0);
    assert.equal(f.state.flag3ed4, 0);
    assert.equal(f.state.field3ed8.fieldc, target);
    assert.equal(f.state.field4900, 88);
    assert.equal("field3f38" in f.state, false);
  }
});
test("all nine reference clears detach without virtual release or destroying the reference", () => {
  const f = fixture(), rows = [];
  for (const offset of [0x3ed8, 0x3ee8, 0x3ef8, 0x3f08, 0x3f18, 0x3f28, 0x48b0, 0x48c0, 0x48d0]) {
    const link = f.state[`field${offset.toString(16)}`];
    link.fieldc = {};
    rows.push([link, attach(link)]);
  }
  f.api.initInternals();
  for (const [link, head] of rows) {
    assert.equal(link.fieldc, null);
    assert.equal(link.field4, link);
    assert.equal(head.field4, head);
    assert.equal(head.field8, head);
    assert.equal(link.field0, NATIVE_REFERENCE_LINK_VTABLE);
  }
});
test("null targets skip even malformed links; self-linked nonnull targets clear directly", () => {
  const f = fixture();
  f.state.field3ed8 = { fieldc: null };
  f.state.field48b0 = { fieldc: null };
  f.state.field3ee8.fieldc = {};
  f.api.initInternals();
  assert.equal(f.state.field3ee8.fieldc, null);
});
test("RNG-side mutations are visible to subsequent native reference clearing", () => {
  const f = fixture();
  const link = reference({}), head = attach(link);
  f.world.nextRandom = () => { f.state.field3ed8 = link; return 20; };
  f.api.initInternals();
  assert.equal(head.field4, head);
  assert.equal(link.fieldc, null);
});
test("initialization and input phase share the actual pending reference, never a scalar alias", () => {
  const f = fixture(), pending = f.state.field3ed8;
  pending.fieldc = {};
  const head = attach(pending);
  f.api.initInternals();
  const shell = { field2f8: 120, field2fc: 50, flag2da: 0, flag2db: 0, flag2d0: 0, flag2d1: 0 };
  Object.assign(f.state, { field3430: { flag8: 1, field10c: 3, field114: 0, field110: [] },
    field140: 0, field144: 0, field148: 100, field14c: 100, field3c38: null });
  Object.defineProperty(f.state, "field3ee4", { get() { assert.fail("duplicate pending pointer read"); } });
  Object.assign(f.world, { global66a678: 0, global66a088: reference(), global66a098: reference(),
    getScriptCallbackGlobals: () => shell });
  const scheduler = createNativeWorldUpdate(shell, f.world);
  createNativePetUpdatePhases(f.actor, f.world, scheduler.updateScenePhase).runInputPhase();
  assert.equal(f.state.field3ed8, pending);
  assert.equal(pending.fieldc, null);
  assert.equal(head.field4, head);
});
test("vector destruction uses captured allocation/count, forward order and retains capacity", () => {
  const f = fixture(), first = reference({}, {}), second = reference({}, {});
  const storage = [first, second], events = [];
  f.state.field48e0 = { field0: storage, field4: 2, field8: 9 };
  f.world.destroyRetainedReference = function (record, flags) {
    assert.equal(this, f.world);
    assert.equal(flags, 0);
    events.push(record);
    f.state.field48e0.field0 = [];
    f.state.field48e0.field4 = 50;
  };
  f.api.initInternals();
  assert.deepEqual(events, [first, second]);
  assert.equal(f.state.field48e0.field4, 0);
  assert.equal(f.state.field48e0.field8, 9);
});
test("vector failures retain native prefix effects and do not claim completion", () => {
  const f = fixture(), link = reference({}, {});
  f.state.field48ec = { field0: [link], field4: 1, field8: 1 };
  assert.throws(() => f.api.initInternals(), /destroyRetainedReference/);
  assert.equal(f.state.field3f38, 300);
  assert.equal(f.state.field48e0.field4, 0);
  assert.equal(f.state.field48ec.field4, 1);
  assert.equal("field48f8" in f.state, false);
});
test("known array destructor performs actual detach, retains target and never deletes storage", () => {
  const target = {}, link = reference(target), head = attach(link);
  destroyNativeReferenceArray([link], 0, 1, {});
  assert.equal(link.field0, NATIVE_REFERENCE_LINK_BASE_VTABLE);
  assert.equal(link.fieldc, target);
  assert.equal(head.field4, head);
  assert.equal(link.field4, link);
  destroyNativeReferenceArray(null, 0, 0, {});
  assert.throws(() => destroyNativeReferenceArray(null, 0, -1, {}), /reference array entry/);
});
test("base state construction writes only original members in original order", () => {
  const changes = [], backing = { field8: 99, field34: 88, extra: 77 };
  const machine = new Proxy(backing, {
    set(target, name, value) { changes.push(name); target[name] = value; return true; },
  });
  assert.equal(constructNativeStateMachine(machine), machine);
  assert.deepEqual(changes, ["field0", "field38", "field3c", "flag40", "flag41", "field4",
    "fieldc", "field10", "field14", "field18", "field1c", "field20", "field24", "field28", "field2c", "field30"]);
  assert.equal(machine.field0, NATIVE_STATE_MACHINE_VTABLE);
  assert.equal(machine.field8, 99); assert.equal(machine.field34, 88); assert.equal(machine.extra, 77);
});
test("global machine construction retains embedded identity and dispatches original empty method", () => {
  const f = fixture(), link = reference({}), machine = { field44: link };
  assert.equal(constructNativeGlobalPetStateMachine(machine), machine);
  assert.equal(machine.field44, link);
  assert.equal(link.fieldc, null);
  assert.equal(machine.field0, NATIVE_GLOBAL_PET_STATE_MACHINE_VTABLE);
  f.state.field3d48 = machine;
  createNativePetState(f.actor, {}).updateGlobalState();
  assert.equal(machine.flag40, 0);
  assert.equal(machine.field4, 0);
});
test("global update reads exit, captures table, then entry; unknown dispatch cannot be skipped", () => {
  const f = fixture(), reads = [], oldTable = {}, newTable = {};
  const machine = {
    field0: oldTable,
    get flag41() { reads.push("exit"); return 1; },
    get flag40() { reads.push("entry"); this.field0 = newTable; return 2; },
  };
  f.world.dispatchPetGlobalState = function (actor, receiver, enter, exit, table) {
    assert.equal(this, f.world);
    assert.equal(actor, f.actor); assert.equal(receiver, machine);
    assert.deepEqual([enter, exit, table], [2, 1, oldTable]);
  };
  createNativePetState(f.actor, f.world).updateGlobalState(machine);
  assert.deepEqual(reads, ["exit", "entry"]);
  delete f.world.dispatchPetGlobalState;
  assert.throws(() => createNativePetState(f.actor, f.world).updateGlobalState(machine), /dispatchPetGlobalState/);
});
