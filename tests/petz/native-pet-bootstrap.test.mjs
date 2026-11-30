import test from "node:test";
import assert from "node:assert/strict";
import { createNativePetBootstrap } from "../../web/petz/native-pet-bootstrap.js";
import { createNativePetConstruction } from "../../web/petz/native-pet-construction.js";
import { createNativePetStartup } from "../../web/petz/native-pet-startup.js";
import { createNativeGoalTokens } from "../../web/petz/native-petting-cleanup.js";
import { createNativePetState, constructNativeGlobalPetStateMachine } from "../../web/petz/native-pet-state.js";
import { createNativeReferenceLink, NATIVE_SPRITE_REFERENCE_LINK_VTABLE } from "../../web/petz/native-reference-link.js";
import { createNativeAlpoInitialization } from "../../web/petz/native-alpo-initialization.js";
import { createNativeBallFrameStorage } from "../../web/petz/native-ball-frame-construction.js";
import { createNativeCartesianRecordStorage } from "../../web/petz/native-cartesian-buffers.js";
import { createNativeGoalInsertion } from "../../web/petz/native-goal-insertion.js";
import { createNativeRuntimeMemory } from "../../web/shared/native-runtime-memory.js";
import { nativePetzInfoTraits } from "../../web/petz/native-petz-info-storage.js";

test("bootstrap utility default constructs and registers three real actors before Fudger startup", () => {
  const f = fixture(), allocate = f.world.allocateNativePetConstruction;
  const resolve = f.world.resolveReferenceLinkHead, utilities = [];
  delete f.world.setPetUtilitySprites;
  delete f.world.constructNativeScriptSprite;
  let constructingUtilities = false;
  f.world.allocateNativePetConstruction = bytes => {
    if (bytes === 0x3c6c) {
      constructingUtilities = true;
      const utility = { execution: {}, fudgers: {}, stackReset: {} };
      utilities.push(utility); f.events.push(["utilityAllocate", bytes]);
      return utility;
    }
    if (constructingUtilities) return bytes === 28 ? {} : new Array(bytes / 4).fill(0x1234);
    return allocate(bytes);
  };
  f.world.resolveReferenceLinkHead = (target, offset) => utilities.includes(target)
    ? target.execution[`field${offset.toString(16)}`] : resolve(target, offset);
  const manager = f.world.global66a810;
  Object.assign(manager, { field4: { fieldc: null }, field34: [], field38: 0,
    field4c: null, field50: 0, field54: 0 });
  f.shell.field378 = 0;
  const registry = { get actors() { return manager.field4c; }, get count() { return manager.field50; }, minimumId: 100 };
  f.world.getAlpoInitializationRegistry = () => registry;
  f.world.getReservedAlpoInitializationIds = () => ({ entries: [], count: 0 });
  f.world.setFudgerValues = () => {
    constructingUtilities = false;
    assert.equal(manager.field50, 3);
    assert.deepEqual(manager.field4c.slice(0, 3), utilities);
    assert.deepEqual(utilities.map(a => a.execution.field3694), [4000, 4001, 4002]);
    f.events.push(["fudgers"]);
  };
  f.run();
  for (const [index, utility] of utilities.entries()) {
    const reference = f.actor.execution[`field${(0x4ad0 + index * 16).toString(16)}`];
    assert.equal(reference.fieldc, utility);
    assert.equal(utility.execution.field3c60.field4, reference);
    assert.equal(utility.execution.field0.address, 0x5bbe20);
    assert.equal(Object.keys(utility.fudgers).length, 59);
    assert.equal(utility.execution.field3692, 211);
  }
  assert.equal(f.events.filter(([name]) => name === "utilityAllocate").length, 3);
  assert.ok(f.events.findIndex(([name]) => name === "scriptInit") <
    f.events.findIndex(([name]) => name === "utilityAllocate"));
  assert.deepEqual(f.events.at(-1), ["state", 14]);
});

function fixture(active = false) {
  const actor = { kind: "pet", id: 7, guidHex: "ab".repeat(16), execution: { flag3e14: 0 } };
  const events = [], draws = [], known = new Set();
  const shell = { flag2b: Number(active), flagc: 0, flagd: 0, flage: 0,
    field2ac: { left: 10, top: 20, right: 410, bottom: 320 } };
  const loadInfo = { field0: 65535, field2: "Name", field102: "Breed", field320: Uint8Array.from({ length: 16 }, (_, i) => i) };
  let clock = 0;
  const world = {
    global66a810: {},
    allocateNativePetConstruction(bytes) {
      events.push(["allocate", bytes]);
      if ([128, 80].includes(bytes)) return new Array(bytes / 4);
      return [0, 0x18c, 0xc80, 0x5a0].includes(bytes) ? [] : {};
    },
    freeNativePetConstruction() {},
    nextUnixTime() { events.push(["time"]); return ++clock; },
    nextRandom() { events.push(["random"]); return draws.length ? draws.shift() : 0; },
    nextMilliseconds() { events.push(["milliseconds"]); return 170; },
    getNativeNullSprite: () => null,
    // Deeper construction/resource/world bodies below are explicit TEST boundaries.
    constructNativeScriptSprite() {},
    constructNativePetzInfoLnz() {},
    resetNativePetzInfoLnz() {},
    resolveReferenceLinkHead(resource, offset) {
      assert.equal(offset, 0x130 + resource.field130.field4);
      return resource === actor ? actor.execution.field4bd8 : resource.head;
    },
    initPetStartupAlpo(owner, info, type) {
      assert.equal(owner, actor); assert.equal(info, loadInfo); assert.equal(type, 0);
      events.push(["alpo"]); owner.execution.field3694 = -1;
    },
    initPetStartupHost(owner, host, ...args) {
      assert.equal(host, owner.execution.field3430); events.push(["host", ...args]);
    },
    allocatePetGlobalStateMachine: () => ({}),
    loadPetStateNames(owner, machine, id, count) { events.push(["names", id, count]); },
    initPetLnzInfo() { events.push(["lnz"]); },
    initPetScriptSprite(owner, ...args) { events.push(["scriptInit", args[0]]); },
    setPetUtilitySprites() { events.push(["utility"]); },
    setFudgerValues() { events.push(["fudgers"]); },
    setBaseVariables(owner, path) { events.push(["base", path]); },
    loadPetStartupScripts(owner, ...args) { events.push(["scripts", ...args]); },
    loadPetStartupPetzInfo(owner, mode) { events.push(["loadInfo", mode]); },
    constructPetStartupGenome(owner, allocation) { events.push(["genome"]); return allocation; },
    createPetStartupGenome(owner, genome) { assert.ok(genome); events.push(["createGenome"]); },
    createPetStartupSpriteAttitudes: () => ({}),
    createPetStartupBehaviorAttitudes: () => ({}),
    constructPetStartupText(owner, allocation) { return allocation; },
    constructPetStartupComment(owner, allocation) { return allocation; },
    constructPetStartupAncestry(owner, allocation, sex, own) {
      events.push(["ancestry", sex, own]); allocation.field1c = new Uint8Array(16); return allocation;
    },
    setPetStartupAncestryName(owner, info, name) { info.name = name; },
    setPetStartupAncestryBreed(owner, info, name) { info.breed = name; },
    getPetStartupText: () => "Adopter",
    setPetStartupAncestryAdopter(owner, info, value) { info.adopter = value; },
    constructPetStartupPersonality(owner, allocation, ref) {
      assert.equal(ref.fieldc, actor); assert.notEqual(ref.field4, ref);
      events.push(["personality"]); return allocation;
    },
    loadPetStartupBiorhythms() { events.push(["biorhythms"]); },
    getScriptCallbackGlobals: () => shell,
    updatePetStartupLinez() { events.push(["updateLinez"]); },
    petStartupKnowsSprite(owner, personality, ref) { events.push(["knows", ref.fieldc]); return known.has(ref.fieldc); },
    learnPetStartupSprite(owner, personality, ref) { events.push(["learn", ref.fieldc]); known.add(ref.fieldc); },
    getPetStartupCursorSprite: () => null,
    isPetStartupShelfHere: () => false,
    initPetStartupDramaManager() { events.push(["drama"]); },
    computePetStartupMatchmakerID: () => 31,
    addPetStartupAlpo(owner, manager) { assert.equal(manager, world.global66a810); events.push(["addAlpo"]); },
    addPetUpdateAccessory(manager, owner, where) {
      assert.equal(manager, world.global66a810); assert.equal(owner, actor); assert.equal(where, -1);
      events.push(["moveAlpo"]);
    },
    newState(owner, state) { events.push(["state", state]); },
    setPetStartupDrawPoint(owner, output, x, y) { events.push(["draw", x, y]); Object.assign(output, { x, y }); },
    pushPetStartupUAction(owner, id) { events.push(["action", id]); },
    constructPetStartupEntranceGoal(owner, token, id, priority, first, second, ...args) {
      events.push(["goal", id, priority, ...args]);
      createNativeGoalTokens(owner, world).constructGoal(token);
      token.field4 = id;
      const links = createNativeReferenceLink(world);
      links.assign(token.field8, first.fieldc); links.assign(token.field18, second.fieldc);
      links.destroy(first, 0); links.destroy(second, 0);
      return token;
    },
    addPetStartupGoal(owner, manager, token) { events.push(["addGoal", token.field4]); },
  };
  createNativePetConstruction(actor, world).construct(1);
  clock = 0; events.length = 0;
  const api = createNativePetBootstrap(actor, world);
  const run = (species = 0) => api.initPetSprite(loadInfo, species, "pet.lnz", "scripts", "cat.scp", 255, 3);
  return { actor, world, shell, events, draws, loadInfo, run, known };
}
test("full startup follows native stages, creates managers/identity and selects paused state14", () => {
  const f = fixture(); f.run();
  const s = f.actor.execution, data = s.field4b64;
  const stages = f.events.filter(([name]) => ["alpo", "host", "names", "lnz", "scriptInit", "utility", "fudgers", "base", "scripts", "loadInfo"].includes(name));
  assert.deepEqual(stages, [["alpo"], ["host", 3, 1, 1], ["names", 3000, 2], ["names", 1000, 86],
    ["lnz"], ["scriptInit", "\\PtzFiles\\Cat\\"], ["utility"], ["fudgers"], ["base", "pet.lnz"],
    ["scripts", "scripts", "cat.scp", null, 0], ["loadInfo", 3]]);
  assert.equal(s.field3e16, -1); assert.equal(s.flag490e, 255);
  assert.equal(s.field3ac8, 0); assert.equal(s.field3ae0, 16);
  assert.equal(s.field3d50.field10, f.actor); assert.equal(s.field3d54.field14, f.actor);
  assert.equal(s.field3d50.flag20, 0); assert.equal(s.field3d48.field4, 1);
  assert.equal(s.field3d48.field34, 10); assert.equal(s.flag3e0c, 1);
  assert.deepEqual([...data.field5bbb4.field1c], [...f.loadInfo.field320]);
  assert.equal(data.field5bbb4.name, "Name"); assert.equal(data.field5bbb4.breed, "Breed");
  assert.equal(data.field5bbb4.adopter, "Adopter");
  assert.equal(data.field5bbd4, 2); assert.equal(data.field5bbd0, 3);
  assert.equal(data.field5bc00, 31);
  assert.deepEqual(f.events.slice(-3), [["addAlpo"], ["moveAlpo"], ["state", 14]]);
  const head = s.field4bd8;
  assert.equal(head.field4, s.field3d48.field44);
  assert.equal(head.field8, s.field3d48.field44, "temporary personality references are retired");
});

test("bootstrap identity defaults own raw text, comment and ancestry before personality construction", () => {
  const f=fixture(), memory=createNativeRuntimeMemory({allocateBytes:size=>new Uint8Array(size).fill(0xa5)});
  for(const name of ['constructPetStartupText','constructPetStartupComment','constructPetStartupAncestry',
    'getPetStartupText','setPetStartupAncestryName','setPetStartupAncestryBreed','setPetStartupAncestryAdopter']) delete f.world[name];
  f.actor.execution.field4b64.field5bb88={};
  const original=f.world.allocateNativePetConstruction;
  f.world.allocateNativePetConstruction=size=>[12,16,52,5,6,1].includes(size)
    ? memory.hostServices.allocateNativePetConstruction(size):original(size);
  f.world.constructPetStartupPersonality=()=>{throw new Error('identity complete');};
  assert.throws(f.run,/identity complete/);
  const info=f.actor.execution.field4b64,ancestry=info.field5bbb4;
  assert.ok(info.field5bbb8 instanceof Uint8Array);assert.ok(info.field5bbbc instanceof Uint8Array);
  assert.equal(info.field5bbbc.fieldc,1);
  assert.equal(ancestry.byteLength,52);assert.equal(ancestry.flag30,1);
  assert.deepEqual([...ancestry.field1c],[...f.loadInfo.field320]);
  assert.deepEqual([...ancestry.field8],[78,97,109,101,0]);
  assert.deepEqual([...ancestry.fieldc],[66,114,101,101,100,0]);
  assert.deepEqual([...ancestry.field10],[0]);assert.equal(ancestry[50],0xa5);
});

test("bootstrap runs actual biorhythm and Drama defaults through final world registration",()=>{
  const f=fixture(),memory=createNativeRuntimeMemory({allocateBytes:size=>new Uint8Array(size).fill(0xa5)});
  delete f.world.loadPetStartupBiorhythms;delete f.world.initPetStartupDramaManager;
  f.shell.field274=null;
  let dramaPhase=false;const original=f.world.allocateNativePetConstruction;
  f.world.allocateNativePetConstruction=size=>dramaPhase?memory.hostServices.allocateNativePetConstruction(size):original(size);
  f.world.freeNativePetConstruction=pointer=>{if(pointer instanceof Uint8Array)memory.hostServices.freeNativePetConstruction(pointer);};
  f.world.updatePetStartupLinez=()=>{dramaPhase=true;};
  f.run();
  const rows=f.actor.execution.field4b64.field9b0.field0;
  assert.deepEqual(rows.map(row=>row.field1c),[2,2,1,2,2,1,2,1,1]);
  assert.equal(rows[8].field4,12);
  const vector=f.actor.execution.field4bc0;
  assert.equal(vector.field4,3);assert.equal(vector.field8,4);
  const data=new DataView(vector.field0.buffer,vector.field0.byteOffset,vector.field0.byteLength);
  assert.deepEqual([data.getInt32(0x14,true),data.getInt32(0x34,true),data.getInt32(0x54,true)],[30,240,60]);
  assert.deepEqual(f.events.slice(-3),[["addAlpo"],["moveAlpo"],["state",14]]);
});
test("bootstrap defaults to real Alpo identity initialization before later stages", () => {
  const f = fixture();
  delete f.world.initPetStartupAlpo;
  const bytes = text => Uint8Array.from([...text].map(c => c.charCodeAt(0)).concat(0));
  Object.assign(f.loadInfo, { field0: 4, field2: bytes("B"), field102: bytes("Breed"),
    field330: bytes("Owner"), field310: 10, field314: 20 });
  f.world.getAlpoInitializationRegistry = () => ({ actors: [], count: 0, minimumId: 120 });
  f.world.getReservedAlpoInitializationIds = () => ({ entries: [{ field0: 120 }, { field0: 121 }], count: 2 });
  const name = f.actor.execution.field3696;
  f.run();
  assert.equal(f.actor.execution.field3694, 122);
  assert.equal(f.actor.execution.field3696, name);
  assert.equal(name[0], 66); assert.equal(name[1], 0);
  assert.ok(f.events.some(([event]) => event === "host"));
});
test("bootstrap defaults to real Host initialization with live aliases and option persistence", () => {
  const f = fixture(), host = f.actor.execution.field3430;
  delete f.world.initPetStartupHost;
  const allocate = f.world.allocateNativePetConstruction;
  f.world.allocateNativePetConstruction = bytes => bytes === 4 ? new Array(1) : allocate(bytes);
  f.shell.field278 = 1;
  f.world.readNativeHostOption = (owner, key, cell) => {
    assert.equal(owner, f.actor); assert.equal(key, "Host  -1's OnceOnly");
    assert.equal(cell.field0, -1); f.events.push(["hostRead"]);
  };
  f.world.writeNativeHostOption = (owner, key, cell) => {
    assert.equal(cell.field0, 1); f.events.push(["hostWrite"]);
  };
  f.run();
  assert.equal(host.flag109, 1); assert.equal(host.flag8, 1); assert.equal(host.field10c, 3);
  assert.deepEqual(host.field110, [0]); assert.equal(host.field114, 1);
  assert.equal(f.actor.execution.field3540, host.field110);
  assert.equal(f.actor.execution.field3544, 1);
  assert.ok(f.events.findIndex(([name]) => name === "hostWrite") < f.events.findIndex(([name]) => name === "names"));
});
test("active bootstrap constructs the actual parameterized entrance goal by default", () => {
  const f = fixture(true);
  delete f.world.constructPetStartupEntranceGoal;
  f.world.addPetStartupGoal = (owner, manager, goal) => {
    assert.equal(owner, f.actor); assert.equal(manager, f.actor.execution.field3d50);
    assert.equal(goal.field4, 95); assert.equal(goal.field38, 99);
    assert.deepEqual([goal.field28, goal.field2c, goal.field30], [-1, -1, -1]);
    assert.equal(goal.field40.field0.address, 0x5b8824);
    f.events.push(["nativeGoal"]);
  };
  f.run();
  assert.deepEqual(f.events.at(-1), ["nativeGoal"]);
});
test("active bootstrap defaults to native goal insertion and reaches real behavior dispatch boundaries", () => {
  const f = fixture(true);
  delete f.world.constructPetStartupEntranceGoal; delete f.world.addPetStartupGoal;
  assert.equal(f.actor.execution.field3ef4, f.actor.execution.field3ee8.fieldc);
  // This fixture's explicit ScriptSprite constructor boundary leaves this field to its caller.
  f.actor.execution.field338c = 0;
  f.world.getPettingGoalTime = owner => { assert.equal(owner, f.actor); return 3456; };
  f.world.growPettingGoalHistory = (owner, manager, count) => {
    manager.field168 = new Array(count); manager.field170 = count;
  };
  f.world.dispatchPettingGoal = (owner, id, goal) => {
    assert.equal(owner, f.actor); assert.equal(goal, owner.execution.field3d50.field14[0]);
    f.events.push(["dispatchGoal", id]);
  };
  f.world.dispatchPettingPlan = (owner, plan) => {
    assert.equal(plan, owner.execution.field3d50.field14[0].field40); f.events.push(["dispatchPlan"]);
  };
  f.run();
  const manager = f.actor.execution.field3d50;
  assert.equal(manager.field14[0].field4, 95); assert.equal(manager.field14[0].field38, 99);
  assert.equal(manager.field16c, 1);
  assert.equal(manager.field168[0].field4, 95); assert.equal(manager.field168[0].field8, 3456);
  assert.deepEqual(f.events.slice(-2), [["dispatchGoal", 95], ["dispatchPlan"]]);
});
for (const [species, expected] of [[1, 18], [7, -1]]) {
  test(`species ${species} retains original adjective and resource branches`, () => {
    const f = fixture(); f.run(species);
    assert.equal(f.actor.execution.field3ac8, species);
    assert.equal(f.actor.execution.field3ae0, expected);
    assert.equal(f.events.some(x => x[0] === "scriptInit"), species === 1);
  });
}
test("active startup enters from top, enables goals and queues original action1/goal95", () => {
  const f = fixture(true);
  f.draws.push(0, 0, 1600, 0);
  f.run();
  assert.deepEqual(f.events.find(x => x[0] === "draw"), ["draw", 400, -10000]);
  assert.deepEqual(f.events.filter(x => ["action", "goal", "addGoal"].includes(x[0])),
    [["action", 1], ["goal", 95, 99, -1, -1, -1], ["addGoal", 95]]);
  assert.equal(f.actor.execution.field3d50.flag20, 1); assert.equal(f.actor.execution.flag3b78, 1);
  assert.equal(f.events.filter(x => x[0] === "random").length, 4);
});
test("side entrance repeats chance50 rather than substituting chance95", () => {
  const f = fixture(true), chances = [];
  f.world.percentChance = (actor, percent) => { chances.push(percent); return chances.length !== 1; };
  f.draws.push(0, 1200); f.run();
  assert.deepEqual(chances, [50, 50]);
  assert.deepEqual(f.events.find(x => x[0] === "draw"), ["draw", -10000, 300]);
});
test("zero-width range consumes no additional RNG and coordinates do not add rectangle origin", () => {
  const f = fixture(true); f.shell.field2ac.right = 10;
  f.draws.push(0, 0, 0); f.run();
  assert.deepEqual(f.events.find(x => x[0] === "draw"), ["draw", 0, -10000]);
  assert.equal(f.events.filter(x => x[0] === "random").length, 3);
});
test("unknown personality relationships use fresh cursor getter for the learning call", () => {
  const f = fixture(), cursor = { field130: { field4: 0x80 }, head: {} };
  cursor.head.field4 = cursor.head; cursor.head.field8 = cursor.head;
  let calls = 0;
  f.world.getPetStartupCursorSprite = () => ++calls === 1 ? null : cursor;
  f.run();
  assert.equal(calls, 2); assert.ok(f.known.has(cursor));
  assert.equal(cursor.head.field4, cursor.head);
});
test("case learning reacquires its singleton and retires both layers of temporary references", () => {
  const f = fixture(), cases = Array.from({ length: 2 }, () => {
    const head = {}; head.field4 = head; head.field8 = head;
    return { field130: { field4: 0x80 }, head };
  });
  const refs = [];
  f.world.isPetStartupShelfHere = () => true;
  f.world.getPetStartupCaseReference = () => {
    const ref = { field0: NATIVE_SPRITE_REFERENCE_LINK_VTABLE, fieldc: null };
    ref.field4 = ref; ref.field8 = ref;
    createNativeReferenceLink(f.world).assign(ref, cases[refs.length]);
    refs.push(ref); return ref;
  };
  f.run();
  assert.equal(refs.length, 2);
  assert.equal(f.known.has(cases[0]), false); assert.equal(f.known.has(cases[1]), true);
  for (const value of cases) assert.equal(value.head.field4, value.head);
  for (const ref of refs) assert.equal(ref.field4, ref);
});
test("scene insertion can change admission mode before final goal activation", () => {
  const f = fixture(true);
  f.world.addPetUpdateAccessory = () => { f.shell.flag2b = 0; };
  f.run();
  assert.equal(f.actor.execution.field3d50.flag20, 0);
  assert.deepEqual(f.events.at(-1), ["state", 14]);
  assert.equal(f.events.some(x => x[0] === "draw"), false);
});
test("existing genetics/ancestry are retained while personality is recreated", () => {
  const f = fixture(), info = f.actor.execution.field4b64, old = {};
  for (const field of ["field5bb88", "field5bbb8", "field5bbbc", "field5bbb4"]) info[field] = old;
  f.run();
  assert.equal(info.field5bbb4, old);
  assert.equal(f.events.some(x => x[0] === "genome"), false);
  assert.equal(f.events.some(x => x[0] === "ancestry"), false);
  assert.equal(f.events.filter(x => x[0] === "personality").length, 1);
});
test("debug windows initialize around manager allocation with native parent and title", () => {
  const f = fixture(), windows = [];
  Object.assign(f.shell, { flagd: 1, flage: 1, flagc: 1 });
  f.world.constructPetStartupDebugWindow = (owner, value) => { value.fieldc = 77; return value; };
  f.world.initPetStartupDebugWindow = (owner, window, id, parent) => windows.push([id, parent, !!owner.execution.field3d50]);
  f.world.printPettingGoals = () => f.events.push(["printGoals"]);
  f.world.constructPetStartupDebugDialog = (owner, value) => value;
  f.world.initPetStartupDebugDialog = (owner, dialog, id, pet, title) => {
    assert.equal(id, 0x6f); assert.equal(pet, f.actor); assert.equal(title, "Biorhythm Sliders");
  };
  f.run();
  assert.deepEqual(windows, [[-1, -1, false], [-1, 77, true]]);
  assert.ok(f.events.some(x => x[0] === "printGoals"));
});
test("pregnancy modifies traits2/0 with integer division in original order", () => {
  const f = fixture(), info = f.actor.execution.field4b64, operations = [];
  info.flag5bbb0 = 1; info.field5bb90 = {};
  f.world.mapPetStartupTraitToRange = (owner, channel, first, last) => {
    operations.push(["map", channel, first, last]); return channel === 15 ? 30 : -30;
  };
  f.world.addPetStartupTrait = (owner, trait, amount) => operations.push(["add", info.field9b0.field0.indexOf(trait), amount]);
  f.run();
  assert.deepEqual(operations, [["map", 15, 50, 25], ["add", 2, 13], ["map", 0, 50, 25], ["add", 0, -8]]);
});
// Affinity Goals' maleLitter (port addition, petz/pets/affinity.md): a male that carries a litter gets the same change.
test("a male that carries a litter gets the pregnancy's start-up change; a male without one does not", () => {
  for (const carrying of [true, false]) {
    const f = fixture(), info = f.actor.execution.field4b64, operations = [];
    info.flag5bbb0 = 0; if (carrying) info.field5bb90 = {};
    f.world.mapPetStartupTraitToRange = (owner, channel, first, last) => {
      operations.push(["map", channel, first, last]); return channel === 15 ? 30 : -30;
    };
    f.world.addPetStartupTrait = (owner, trait, amount) => operations.push(["add", info.field9b0.field0.indexOf(trait), amount]);
    f.run();
    assert.deepEqual(operations, carrying ? [["map", 15, 50, 25], ["add", 2, 13], ["map", 0, 50, 25], ["add", 0, -8]] : [], String(carrying));
  }
});

test("pregnancy bootstrap defaults to native Trait Add and its clamped Set", () => {
  const f = fixture(), info = f.actor.execution.field4b64, rows = info.field9b0.field0;
  info.flag5bbb0 = 1; info.field5bb90 = {};
  Object.assign(rows[2], { field4: 95, field8: 41, field1c: 0 });
  Object.assign(rows[0], { field4: 3, field8: 42, field1c: 0 });
  f.world.mapPetStartupTraitToRange = (_actor, channel) => channel === 15 ? 25 : -25;
  f.run();
  assert.equal(rows[2].field4, 100);
  assert.equal(rows[0].field4, 0);
  assert.deepEqual([rows[2].field8, rows[0].field8], [41, 42], "Add/Set do not run the periodic history update");
  assert.ok(f.events.some(([name]) => name === "addAlpo"));
});

test("bootstrap reads raw age trait and rereads pregnancy allocation after each mapping callback", () => {
  const f = fixture(), info = f.actor.execution.field4b64, original = info.field9b0.field0;
  const heap = createNativeRuntimeMemory({ allocateBytes: size => new Uint8Array(size).fill(0xa5) });
  const allocations = [heap.hostServices.allocateNativePetConstruction(0x18c), heap.hostServices.allocateNativePetConstruction(0x18c)];
  const rows = allocations.map(allocation => nativePetzInfoTraits(allocation));
  for (const list of rows) for (let i = 0; i < 9; i++) {
    list[i].field0 = original[i].field0; list[i].field4 = original[i].field4;
  }
  rows[0][8].field4 = 91; rows[1][2].field4 = 20; rows[0][0].field4 = 50;
  info.field9b0.field0 = allocations[0]; info.flag5bbb0 = 1; info.field5bb90 = {};
  const updates = [];
  f.world.mapPetStartupTraitToRange = (_actor, channel) => {
    info.field9b0.field0 = allocations[channel === 15 ? 1 : 0];
    return channel === 15 ? 30 : -30;
  };
  f.world.addPetStartupTrait = (_actor, row, amount) => { updates.push([row, amount]); row.field4 += amount; };
  f.run();
  assert.equal(f.actor.execution.field3e44, 91);
  assert.deepEqual(updates, [[rows[1][2], 13], [rows[0][0], -8]]);
  assert.equal(new DataView(allocations[1].buffer).getInt32(2 * 0x2c + 4, true), 33);
  assert.equal(new DataView(allocations[0].buffer).getInt32(4, true), 42);
  assert.equal(info.field9b0.field0, allocations[0], "published vector retains its raw allocation");
});
test("zero trait divisor fails before scene insertion without inventing a clamped result", () => {
  const f = fixture(), info = f.actor.execution.field4b64;
  info.flag5bbb0 = 1; info.field5bb90 = {};
  f.world.mapPetStartupTraitToRange = () => 0;
  assert.throws(f.run, /nonzero trait divisor/);
  assert.equal(f.events.some(x => x[0] === "addAlpo"), false);
  assert.equal(info.field5bc00, 31);
});
test("default script resource boundary and asynchronous override retain earlier stages", () => {
  const f = fixture(); delete f.world.loadPetStartupScripts;
  assert.throws(f.run, /getShlGlobals/);
  assert.equal(f.actor.execution.field138, 1);
  assert.equal(f.actor.execution.flag490e, 255);
  assert.ok(f.actor.execution.field3d48); assert.equal(f.actor.execution.field3d50, null);
  f.world.loadPetStartupScripts = () => Promise.resolve();
  assert.throws(f.run, /synchronous loadPetStartupScripts/);
});
test("global state transition uses shared native mechanics without redirecting the pet state machine", () => {
  const f = fixture(), machine = constructNativeGlobalPetStateMachine({});
  const pet = f.actor.stateMachine;
  f.world.dispatchPetState = () => assert.fail("wrong receiver");
  createNativePetState(f.actor, f.world).newGlobalState(1, machine);
  assert.equal(f.actor.stateMachine, pet); assert.equal(pet.field4, 0);
  assert.equal(machine.field4, 1); assert.equal(machine.field8, 1); assert.equal(machine.fieldc, 1);
  assert.equal(machine.field34, 10); assert.equal(machine.flag40, 0); assert.equal(machine.flag41, 0);
  machine.field0 = { address: 0x5ab4b4 };
  assert.throws(() => createNativePetState(f.actor, f.world).newGlobalState(1, machine), /newPetGlobalState/);
  f.world.newPetGlobalState = () => assert.fail("invalid receiver reached a virtual");
  assert.throws(() => createNativePetState(f.actor, f.world).newGlobalState(1, null), /global state machine/);
});

test("COMPOSITION: complete construction initializes real script stacks before Fudger startup", () => {
  const actor = { execution: { flag3e14: 0 } }, allocationSizes = [];
  let pointer = 0x1000, draws = 0, timeCalls = 0;
  const world = {
    allocateNativePetConstruction(bytes) {
      allocationSizes.push(bytes);
      if (bytes === 20000) return new Array(5000);
      if (bytes === 0x1c) return { pointerToken: pointer += 0x20 };
      if (bytes === 128 || bytes === 80) return new Array(bytes / 4);
      return [0, 0x18c, 0xc80, 0x5a0].includes(bytes) ? [] : {};
    },
    freeNativePetConstruction() {},
    getNativeNullSprite: () => null,
    nextUnixTime: () => { timeCalls++; return 1234; },
    nextRandom: () => { draws++; return 20; },
  };
  createNativePetConstruction(actor, world).construct(1);
  const info = actor.execution.field4b64;
  assert.deepEqual(allocationSizes.slice(0, 4), [800, 200, 800, 200]);
  assert.equal(info.field1408.field4, actor.execution.field4b58);
  assert.equal(info.field1408.field8, actor.execution.field4b58);
  assert.deepEqual([info.field49c4, info.field49c8, info.field49cc, info.field49d0], [-80, 80, -75, 75]);
  for (const lnz of [info.field1414, info.field1414.field1e274, info.field1414.field3c4e8]) {
    assert.deepEqual([lnz.field35b0, lnz.field35b4, lnz.field35b8, lnz.field35bc], [-80, 80, -75, 75]);
  }
  assert.equal(allocationSizes.filter(n => n === 0x1c).length, 5);
  const startup = createNativePetStartup(actor, world);
  actor.execution.flag3048 = 7;
  assert.throws(startup.setFudgerValues, /stack|Stack/);
  assert.equal(actor.fudgers["0xed0"].field20, 0);
  assert.equal(actor.execution.flag3048, 7, "constructor does not fabricate script-owned secondary stacks");
  startup.setPetManagers();
  assert.equal(actor.execution.field3d50.field10, actor);
  assert.equal(actor.execution.field3d54.field14, actor);
  assert.equal(actor.execution.field3d54.field10, 40);
  const selectors = new Array(150), names = [], retained = new Map(), platform = [];
  const header = new Uint8Array(0x2c), master = {};
  new DataView(header.buffer).setInt16(0x26, -23, true);
  new DataView(header.buffer).setInt16(0x28, 100, true);
  // Only unreconstructed resource/configuration/registry consumers are TEST boundaries.
  Object.assign(world, {
    getScriptCallbackGlobals: () => null,
    getAlpoInitializationRegistry: () => ({ actors: [], count: 0, minimumId: 100 }),
    getUniqueAlpoInitializationId: () => 120,
    loadNativeBallzHeader(owner, node) {
      assert.equal(node.fieldc.field184, info.field1414);
      node.field150 = 2; node.field164 = { header };
    },
    lockNativeBallzHeader(owner, memory, first, second) {
      assert.equal(first, 0); assert.equal(second, 0); return memory.header;
    },
    unlockNativeBallzHeader() {},
    loadNativeBallzTextures(owner, node, clothesOnly) { assert.equal(clothesOnly, false); },
    getGlobalBallGroupMaster: () => master,
    allocateBallFrame(bytes) {
      assert.equal(bytes, 0x550); return createNativeBallFrameStorage(new Uint8Array(bytes));
    },
    allocateBallFrameRetained(bytes) {
      assert.equal(bytes, 0x1c);
      const allocation = { pointerToken: pointer += 0x20, fieldc: {} };
      retained.set(allocation.pointerToken, allocation); return allocation;
    },
    allocateRetainedReferences(bytes) { assert.equal(bytes, 0); return []; },
    allocateCartesianRecords(bytes) {
      assert.equal(bytes, 4470); return createNativeCartesianRecordStorage(new Uint8Array(bytes));
    },
    getShlGlobals: () => null,
    globalAlloc(flags, bytes) {
      assert.equal(flags, 0x2002); platform.push(bytes);
      assert.ok(bytes === 954 || bytes === 600);
      return { backing: bytes === 600 ? selectors : { bytes: new Uint8Array(bytes) } };
    },
    globalLock(handle) { return handle.backing; },
    allocatePetGlobalStateMachine: () => ({}),
    loadPetStateNames(owner, machine, id, count) { names.push([id, count]); },
    initPetLnzInfo(owner, lnz) { assert.equal(lnz, info.field1414); },
    resolveReferenceLinkHead(resource, offset) {
      assert.equal(resource, actor); assert.equal(offset, 0x4bd8); return actor.execution.field4bd8;
    },
  });
  const cString = text => Uint8Array.from([...text].map(c => c.charCodeAt(0)).concat(0));
  const beforeDraws = draws, beforeTime = timeCalls;
  createNativeAlpoInitialization(actor, world).initAlpoSprite({
    field0: 120, field2: cString("B"), field102: cString("Breed"), field330: cString("Owner"),
    field320: new Uint8Array(16), field310: 10, field314: 20,
  }, 0);
  startup.setStateMachine(0);
  assert.equal(draws - beforeDraws, 150); assert.equal(timeCalls, beforeTime);
  assert.deepEqual(names, [[3000, 2], [1000, 86]]);
  assert.equal(actor.stackReset.selectorValues, selectors); assert.ok(selectors.every(value => value === 5));
  assert.equal(actor.execution.field33f8.field0, 0x5a8bac);
  assert.equal(actor.execution.field33f8.field8, 600); assert.equal(actor.execution.field33f8.fieldc, 1);
  assert.equal(actor.execution.field33f8.field4, selectors);
  assert.deepEqual(platform, [954, 600]);
  const resource = actor.execution.field3080;
  assert.equal(resource.fieldc.field184, info.field1414);
  assert.equal(info.field1414.field8c8, resource);
  assert.equal(resource.field174, 2);
  assert.equal(resource.field10cc.length, 4);
  for (const frame of resource.field10cc) {
    assert.equal(frame.field548, 447); assert.ok(retained.has(frame.fieldf4));
  }
  const ids = [...actor.stackReset.stackSlots, ...actor.stackReset.secondaryStacks];
  assert.equal(ids.length, 11);
  const stacks = ids.map(id => actor.stackReset.stacks[id]);
  assert.equal(new Set(stacks).size, 11);
  assert.ok(stacks.every(stack => stack.words.length === 5000));
  assert.equal(allocationSizes.filter(size => size === 0xa4).length, 11);
  assert.equal(allocationSizes.filter(size => size === 20000).length, 11);
  startup.setFudgerValues();
  assert.equal(actor.execution.flag3048, 0);
  for (const id of actor.stackReset.secondaryStacks.slice(0, 3)) {
    assert.deepEqual([actor.stackReset.stacks[id].field90, actor.stackReset.stacks[id].field98], [0, 0]);
  }
  const argument = () => { const ref = { fieldc: null }; ref.field4 = ref; ref.field8 = ref; return ref; };
  const goal = createNativeGoalTokens(actor, world).constructParameterizedGoal(
    {}, 95, 99, argument(), argument(), -1, -1, -1);
  const manager = actor.execution.field3d50, slots = [...manager.field14];
  createNativeGoalInsertion(actor, world).addGoal(manager, goal);
  assert.equal(manager.flag20, 0); assert.equal(manager.field16c, 0);
  assert.equal(manager.field14[0].field4, 95); assert.equal(manager.field14[0].field38, 99);
  manager.field14.forEach((slot, index) => assert.equal(slot, slots[index]));
});
