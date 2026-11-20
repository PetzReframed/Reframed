import test from "node:test";
import assert from "node:assert/strict";
import { createNativePetStartup } from "../../web/petz/native-pet-startup.js";
import { createNativePetInitialization } from "../../web/petz/native-pet-initialization.js";
import { constructNativeStateMachine, NATIVE_GLOBAL_PET_STATE_MACHINE_VTABLE } from "../../web/petz/native-pet-state.js";
import {
  createNativeReferenceLink, NATIVE_SPRITE_REFERENCE_LINK_VTABLE, NATIVE_GLOBAL_PET_OWNER_LINK_VTABLE,
} from "../../web/petz/native-reference-link.js";
import { createNativePettingContact } from "../../web/petz/native-petting-contact.js";
import { createNativePetConstruction } from "../../web/petz/native-pet-construction.js";
import { createNativePetEmotions, createNativeEmotionManager } from "../../web/petz/native-pet-emotions.js";
import { createPetWillingness } from "../../web/petz/pet-willingness.js";
import { constructNativePetzInfo } from "../../web/petz/native-petz-info-construction.js";

function reference(target = null, table = NATIVE_SPRITE_REFERENCE_LINK_VTABLE) {
  const result = { field0: table, fieldc: target };
  result.field4 = result; result.field8 = result;
  return result;
}
function fixture() {
  const events = [], shell = { field2ac: { left: 10, top: 20, right: 510, bottom: 420 } };
  const actor = { kind: "pet", id: 1, guidHex: "ab".repeat(16), field130: { field4: 0x4aa8 },
    execution: { field3e04: 130, flag4918: 255, field4bd8: reference(),
      field4b64: { field1414: {}, field49c4: -30, field49c8: 40, field49cc: -50, field49d0: 60 } },
    stateMachine: constructNativeStateMachine({}),
    fudgers: { "0x20c8": {}, "0x408": {}, "0x4c0": {} } };
  const state = actor.execution;
  for (const offset of [0x4b10, 0x4b20, 0x3dc8, 0x3dd8, 0x4a80, 0x4a90, 0x4930]) {
    state[`field${offset.toString(16)}`] = reference();
  }
  const world = {
    getScriptCallbackGlobals(owner) { assert.equal(owner, actor); events.push("shell"); return shell; },
    nextRandom() { assert.equal(this, world); events.push("random"); return 40; },
    getAdjValue: () => 0,
    getSmartReferenceTarget(owner, offset) { assert.equal(owner, actor); return state[`field${offset.toString(16)}`].fieldc; },
    isSmartReferenceLinked(owner, offset) { assert.equal(owner, actor); const r = state[`field${offset.toString(16)}`]; return r.field4 !== r; },
    unlinkSmartReference(owner, offset) { assert.equal(owner, actor); createNativeReferenceLink(world).detach(state[`field${offset.toString(16)}`]); },
    setSmartReferenceTarget(owner, offset, target) { assert.equal(owner, actor); state[`field${offset.toString(16)}`].fieldc = target; },
    readActionValue(owner, selector) { assert.equal(owner, actor); return createNativePettingContact(actor, world).getModelBall(selector); },
    loadPetLinezFileStuff(owner, path) { assert.equal(this, world); assert.equal(owner, actor); events.push(["linez", path]); },
    allocatePetGlobalStateMachine(owner, size) {
      assert.equal(owner, actor); assert.equal(size, 0x54); events.push("allocate"); return {};
    },
    resolveReferenceLinkHead(resource, offset) {
      assert.equal(this, world); assert.equal(resource, actor); assert.equal(offset, 0x4bd8);
      events.push("link"); return state.field4bd8;
    },
    loadPetStateNames(owner, machine, id, count) {
      assert.equal(owner, actor); events.push(["names", machine, id, count]);
    },
    initPetLnzInfo(owner, info) { assert.equal(owner, actor); events.push(["lnz", info]); },
    initPetScriptSprite(owner, ...args) { assert.equal(owner, actor); events.push(["script", ...args]); },
  };
  return { actor, state, shell, world, events, api: createNativePetStartup(actor, world) };
}

test("base startup runs actual resets and Fudger controls with original shared randomness", () => {
  const f = fixture();
  f.api.setBaseVariables("breed.lnz");
  assert.deepEqual([f.state.field3cc4, f.state.field3cc8], [260, 220]);
  assert.equal(f.state.field4bd0, 0);
  assert.equal(f.state.field3d5c, 130);
  assert.equal(f.state.field3db0, -1);
  assert.equal(f.state.field3c80, -999);
  assert.equal(f.state.field3cbc, 0);
  assert.equal(f.state.flag4918, 1);
  assert.deepEqual([f.state.flag4916, f.state.flag4917, f.state.field4928], [0, 0, 0]);
  assert.deepEqual([f.state.field4904, f.state.field4908, f.state.field491c], [70, 80, 0]);
  assert.deepEqual(f.actor.fudgers["0x20c8"], { field8: 0, field4: 1, field10: 100, field20: 100 });
  assert.deepEqual(f.actor.fudgers["0x408"], { field14: -30, field18: 40 });
  assert.deepEqual(f.actor.fudgers["0x4c0"], { field14: -50, field18: 60 });
  assert.equal(f.events.filter(event => event === "shell").length, 8);
  assert.equal(f.events.filter(event => event === "random").length, 2);
  assert.deepEqual(f.events.at(-1), ["linez", "breed.lnz"]);
});
test("midpoint preserves independent live singleton reads and signed wrapped truncation", () => {
  const f = fixture(), calls = [];
  const rectangles = [
    { left: 10, right: 5 }, { left: 100 },
    { top: -2147483648, bottom: 2147483647 }, { top: 25 },
  ];
  f.world.getScriptCallbackGlobals = () => {
    calls.push("get");
    const rect = rectangles.shift();
    if (!rect) throw new Error("after initial centers");
    return { field2ac: new Proxy(rect, { get(target, name) { calls.push(name); return target[name]; } }) };
  };
  assert.throws(() => f.api.setBaseVariables("breed"), /after initial centers/);
  assert.deepEqual([f.state.field3cc4, f.state.field3cc8], [98, 25]);
  assert.deepEqual(calls.slice(0, 10), ["get", "get", "left", "right", "left", "get", "get", "top", "bottom", "top"]);
});
test("haul point preserves asymmetric read/divide ordering and two raw samples", () => {
  const f = fixture(), reads = [], rect = f.shell.field2ac;
  f.shell.field2ac = new Proxy(rect, { get(target, name) { reads.push(name); return target[name]; } });
  f.world.nextRandom = () => { reads.push("random"); return 20; };
  const out = {};
  assert.equal(f.api.getHaulToPoint(out), out);
  assert.deepEqual(out, { x: 65, y: 75 });
  assert.deepEqual(reads, ["right", "left", "random", "left", "bottom", "top", "random", "top"]);
});
test("native zero haul divisors fail after the reached draw and preserve output", () => {
  for (const side of ["right", "bottom"]) {
    const f = fixture(), out = { x: 9, y: 10 };
    f.shell.field2ac[side] = side === "right" ? 110 : 120;
    assert.throws(() => f.api.getHaulToPoint(out), /nonzero haul-point divisor/);
    assert.deepEqual(out, { x: 9, y: 10 });
    assert.equal(f.events.filter(event => event === "random").length, side === "right" ? 1 : 2);
  }
});
test("negative haul divisors retain signed IDIV remainder, not clamped scene bounds", () => {
  const f = fixture();
  f.shell.field2ac = { left: 100, top: 200, right: 90, bottom: 190 };
  assert.deepEqual(f.api.getHaulToPoint({}), { x: 160, y: 260 });
});
test("base startup clears real rings without replacing embedded references", () => {
  const f = fixture(), all = [];
  for (const offset of [0x4b10, 0x4b20, 0x3dc8, 0x3dd8, 0x4a80, 0x4a90, 0x4930]) {
    const r = f.state[`field${offset.toString(16)}`], head = reference();
    r.fieldc = f.actor; r.field4 = head; r.field8 = head; head.field4 = r; head.field8 = r;
    all.push([offset, r, head]);
  }
  f.api.setBaseVariables("breed");
  for (const [offset, r, head] of all) {
    assert.equal(f.state[`field${offset.toString(16)}`], r);
    assert.equal(r.fieldc, null); assert.equal(r.field4, r); assert.equal(head.field4, head);
  }
});
test("base startup uses real override order and reads bounds after Linez loading", () => {
  const f = fixture(), calls = [];
  for (const name of ["resetLocomoteVariables", "resetDockingVariables", "resetPickUpVariables"]) {
    f.world[name] = owner => { assert.equal(owner, f.actor); calls.push(name); };
  }
  f.world.getPetStartupHaulToPoint = (owner, output) => {
    assert.equal(owner, f.actor); assert.deepEqual(output, {}); calls.push("haul");
    return { x: 77, y: 88 };
  };
  f.world.loadPetLinezFileStuff = () => {
    calls.push("linez"); f.state.field4b64 = { field49c4: 1, field49c8: 2, field49cc: 3, field49d0: 4 };
  };
  f.api.setBaseVariables("name");
  assert.deepEqual(calls, ["resetLocomoteVariables", "resetDockingVariables", "resetPickUpVariables", "haul", "linez"]);
  assert.deepEqual([f.state.field4904, f.state.field4908], [77, 88]);
  assert.equal(f.actor.fudgers["0x4c0"].field18, 4);
  assert.equal(f.events.includes("random"), false);
});
test("missing reached startup effects and asynchronous overrides preserve earlier writes", () => {
  const f = fixture(), info = f.state.field4b64.field1414;
  info.field4 = 0;
  f.world.initPetLnzInfo = () => assert.fail("4c7680 cleanup is not a loading fallback");
  f.world.collectNativeLnzLoadingSections = () => assert.fail("470570 cannot replace the entire57d920 service");
  delete f.world.loadPetLinezFileStuff;
  f.shell.field274 = null;
  f.state.field3e10 = 7;
  f.state.field4 = 0;
  info.field5a760 = { fielddc8: null, fielddcc: { field4: 0 } };
  assert.throws(() => f.api.setBaseVariables("name"), /allocateNativePetConstruction/);
  assert.equal(f.state.field4b64.field1414, info);
  assert.equal(info.field4, 0);
  assert.equal(f.state.field3ce0, -1);
  assert.equal(f.state.field491c, 0);
  assert.equal(f.actor.fudgers["0x408"].field14, undefined);
  f.world.resetLocomoteVariables = () => Promise.resolve();
  assert.throws(() => f.api.setBaseVariables("name"), /synchronous resetLocomoteVariables/);
});
test("base startup uses native breed-load sequencing before reading live geometry limits", () => {
  const f = fixture(), events = [], bytes = value => new TextEncoder().encode(value + "\0");
  const member = () => ({ field8b8: null, field8b0: { field0: bytes(""), field104: 0 },
    field33a8: bytes("young.lnz") });
  const root = Object.assign(member(), { field5a760: {}, field1e274: member(), field3c4e8: member(),
    field3240: bytes("sounds"), field5a75c: -1 });
  f.state.field4b64.field1414 = root;
  f.state.field4b64.field5bb90 = null;
  Object.assign(f.state, { field4: 0, field3080: null, field3e10: 19 });
  f.shell.field274 = null;
  delete f.world.loadPetLinezFileStuff;
  f.world.preparePetLnzLibraries = () => { events.push("libraries"); return null; };
  f.world.loadPetLnzMember = (owner, lnz, name, reference, seed) => {
    assert.equal(owner, f.actor); assert.equal(reference, null);
    events.push(lnz === root.field1e274 ? "adult" : "juvenile");
    lnz.field8b0.field0 = name; lnz.field8b0.field104 = seed;
  };
  f.world.reloadPetLnzGeometry = () => {
    events.push("geometry");
    Object.assign(f.state.field4b64, { field49c4: 11, field49c8: 22, field49cc: 33, field49d0: 44 });
  };
  f.world.loadPetLnzSounds = (owner, name) => { assert.equal(name, root.field3240); events.push("sounds"); };
  f.api.setBaseVariables("adult.lnz");
  assert.deepEqual(events, ["libraries", "adult", "juvenile", "geometry", "sounds"]);
  assert.equal(root.field5a75c, 19);
  assert.deepEqual([f.actor.fudgers["0x408"].field14, f.actor.fudgers["0x408"].field18,
    f.actor.fudgers["0x4c0"].field14, f.actor.fudgers["0x4c0"].field18], [11, 22, 33, 44]);
});
for (const species of [0, 1, 2, -1]) {
  test(`state startup preserves original species ${species} dispatch and shared owner link`, () => {
    const f = fixture();
    f.api.setStateMachine(species);
    const machine = f.state.field3d48, head = f.state.field4bd8;
    assert.equal(machine.field0, NATIVE_GLOBAL_PET_STATE_MACHINE_VTABLE);
    assert.equal(machine.field44.field0, NATIVE_GLOBAL_PET_OWNER_LINK_VTABLE);
    assert.equal(machine.field44.fieldc, f.actor);
    assert.equal(head.field4, machine.field44); assert.equal(machine.field44.field8, head);
    assert.deepEqual(f.events.slice(0, 5), ["allocate", "link",
      ["names", machine, 3000, 2], ["names", f.actor.stateMachine, 1000, 86],
      ["lnz", f.state.field4b64.field1414]]);
    assert.equal("field8" in machine, false);
    if (species === 0 || species === 1) {
      const kind = species === 0 ? "Cat" : "Dog";
      assert.deepEqual(f.events.at(-1), ["script", `\\PtzFiles\\${kind}\\`,
        f.state.field4b64.field1414, kind, 0x4be4, 0]);
    } else assert.equal(f.events.length, 5);
  });
}
test("state startup reloads LnZ receiver after its initializer mutates the pet data", () => {
  const f = fixture(), replacement = {};
  f.world.initPetLnzInfo = () => { f.state.field4b64 = { field1414: replacement }; };
  f.api.setStateMachine(0);
  assert.equal(f.events.at(-1)[2], replacement);
});
test("state startup defaults to aggregate cleanup after both state-name loads", () => {
  const f = fixture();
  delete f.world.initPetLnzInfo;
  function member(id) {
    return { id, field8b8: null, field8bc: reference(), field8b0: {
      field170: { field0: [], field4: 0 },
      field17c: { field0: [], field4: 0, fieldc: 1, field10: {}, field14: 5 },
    } };
  }
  const root = Object.assign(member("root"), { field1e274: member("adult"), field3c4e8: member("juvenile"),
    field5a760: { fielddc8: { old: true } } });
  f.state.field4b64.field1414 = root;
  f.state.field4b64.field5bb90 = null;
  f.world.deleteRawMemoryLibrary = (library, flags) => {
    assert.equal(library, root.field5a760.fielddc8); assert.equal(flags, 1); f.events.push("delete-descriptors");
  };
  f.world.resetNativePetzInfoLnz = lnz => f.events.push(["reset", lnz.id]);
  f.api.setStateMachine(2);
  assert.deepEqual(f.events.slice(4), ["delete-descriptors", ["reset", "root"], ["reset", "adult"], ["reset", "juvenile"]]);
  assert.equal(root.field5a760.fielddc8, null);
  for (const lnz of [root, root.field1e274, root.field3c4e8]) {
    assert.deepEqual([lnz.field8b0.field17c.fieldc, lnz.field8b0.field17c.field10, lnz.field8b0.field17c.field14], [0, null, -1]);
  }
});
test("allocation failure stores null before failing; no fake successful global state", () => {
  const f = fixture();
  f.world.allocatePetGlobalStateMachine = () => null;
  assert.throws(() => f.api.setStateMachine(0), /global state machine/);
  assert.equal(f.state.field3d48, null);
  assert.deepEqual(f.events, []);
});
test("state-name failure retains the constructed/linked object and prevents later startup", () => {
  const f = fixture();
  delete f.world.loadPetStateNames;
  assert.throws(() => f.api.setStateMachine(0), /allocateNativePetConstruction/);
  assert.equal(f.state.field3d48.field44.fieldc, f.actor);
  assert.equal(f.state.field4bd8.field4, f.state.field3d48.field44);
  assert.deepEqual(f.events, ["allocate", "link"]);
});
test("state startup loads both native state-name tables through actual XMemory defaults", () => {
  const f = fixture(), objects = new Map(), requests = [], releases = [];
  const globals = { field518: {} };
  delete f.world.loadPetStateNames;
  Object.assign(f.world, {
    allocateNativePetConstruction(size) {
      assert.equal(size, 32);
      const memory = { pointerToken: (objects.size + 1) * 32 };
      objects.set(memory.pointerToken, memory); return memory;
    },
    resolveRawMemoryPointer(token) { assert.ok(objects.has(token)); return objects.get(token); },
    getShlGlobals() { return globals; },
    updateInitGasGuage(value) { assert.equal(value, globals); },
    findResource(module, id, type) {
      assert.equal(module, globals.field518); assert.equal(type, "STBL"); requests.push(id);
      return new TextEncoder().encode(Array.from({ length: id === 1000 ? 86 : 2 }, (_, i) => `state${i}\0`).join(""));
    },
    sizeofResource(module, resource) { return resource.length; },
    loadResource(module, resource) { return resource; },
    lockResource(resource) { return resource; },
    freeResource(resource) { releases.push(resource); },
    globalAlloc(flags, size) { return { bytes: new Uint8Array(size) }; },
    globalLock(handle) { return handle.bytes; },
    globalUnlock() {},
    getLastError() { return 0; },
  });
  f.api.setStateMachine(2);
  assert.deepEqual(requests, [3000, 1000]);
  assert.equal(releases.length, 2);
  for (const [machine, count] of [[f.state.field3d48, 2], [f.actor.stateMachine, 86]]) {
    const memory = objects.get(machine.field38), index = objects.get(machine.field3c);
    const names = memory.field18.bytes, indices = new DataView(index.field18.bytes.buffer);
    const last = indices.getUint32((count - 1) * 4, true);
    assert.equal(new TextDecoder().decode(names.subarray(last, names.indexOf(0, last))), `state${count - 1}`);
    assert.equal(indices.byteLength, count * 4);
    assert.deepEqual([memory.fieldc, index.fieldc], [0, 0]);
  }
  assert.equal(objects.size, 4, "the machines retain both names and index allocations");
});
test("reinitializing the same global owner keeps the ring but still reloads names", () => {
  const f = fixture();
  f.api.setStateMachine(0);
  f.events.length = 0;
  f.api.initGlobalState(f.state.field3d48);
  assert.deepEqual(f.events, [["names", f.state.field3d48, 3000, 2]]);
});
test("internal reset feeds native startup without replacing canonical pending references", () => {
  const f = fixture();
  f.state.flag3e14 = 1;
  for (const offset of [0x3ed8, 0x3ee8, 0x3ef8, 0x3f08, 0x3f18, 0x3f28, 0x48b0, 0x48c0, 0x48d0]) {
    f.state[`field${offset.toString(16)}`] = reference();
  }
  f.state.field48e0 = { field0: null, field4: 0, field8: 0 };
  f.state.field48ec = { field0: null, field4: 0, field8: 0 };
  const pending = f.state.field3ed8;
  createNativePetInitialization(f.actor, f.world).initInternals();
  f.api.setStateMachine(0);
  f.api.setBaseVariables("pet.lnz");
  assert.equal(f.state.field3ed8, pending);
  assert.equal(f.state.field3d5c, f.state.field3e04);
  assert.equal(f.events.filter(event => event === "random").length, 3);
});

test("Fudger startup reuses exact controllers and clears three existing layered queues", () => {
  const f = fixture();
  Object.assign(f.state, { field31cc: -77, field31f4: 88, field2db8: -1, flag3048: 1 });
  for (const key of ["0xed0", "0xe18", "0x298", "0x350"]) f.actor.fudgers[key] = {};
  const stacks = Array.from({ length: 3 }, () => ({ field90: 5, field98: 4, words: [1, 2, 3, 4, 5] }));
  f.actor.stackReset = { stacks, secondaryStacks: [0, 1, 2] };
  f.api.setFudgerValues();
  assert.equal(f.actor.fudgers["0xed0"].field20, -77);
  assert.equal(f.actor.fudgers["0xe18"].field20, 88);
  for (const key of ["0x298", "0x350", "0x408", "0x4c0"]) {
    const control = f.actor.fudgers[key];
    assert.equal(control.field68, 2);
    assert.equal(control.field6c, ["0x298", "0x350"].includes(key) ? 4 : 0);
    const buffer = new ArrayBuffer(8), bits = new DataView(buffer);
    bits.setUint32(0, control.field50, true); bits.setUint32(4, control.field54, true);
    assert.equal(bits.getFloat64(0, true), 20);
  }
  for (const stack of stacks) {
    assert.deepEqual([stack.field90, stack.field98], [0, 0]);
    assert.deepEqual(stack.words, [1, 2, 3, 4, 5]);
  }
  assert.equal(f.state.field2db8, -16777216);
  assert.equal(f.state.field3038, 8);
  assert.equal(f.state.flag3048, 0);
  assert.deepEqual(f.events, []);
});
test("Fudger startup never fabricates missing secondary stacks and preserves prior writes", () => {
  const f = fixture();
  Object.assign(f.state, { field31cc: 11, field31f4: 22, flag3048: 1 });
  for (const key of ["0xed0", "0xe18", "0x298", "0x350"]) f.actor.fudgers[key] = {};
  assert.throws(() => f.api.setFudgerValues(), /actor.stackReset/);
  assert.equal(f.state.field3038, 8);
  assert.equal(f.actor.fudgers["0xe18"].field20, 22);
  assert.equal(f.state.flag3048, 1);
});

test("outer construction composes with real startup and emotion ownership, with explicit large-constructor fixtures", () => {
  const f = fixture(), suppliedInfo = f.state.field4b64;
  f.state.flag3e14 = 0;
  Object.assign(f.world, {
    // Only these large unported constructors are test boundaries, not game implementations.
    constructNativeAlpoSprite(owner, virtualBaseFlag) {
      assert.equal(owner, f.actor); assert.equal(virtualBaseFlag, 0);
      Object.assign(owner.execution, { field31cc: 33, field31f4: 44, field2db8: 0 });
      for (const key of ["0xed0", "0xe18", "0x298", "0x350"]) owner.fudgers[key] = {};
      owner.stackReset = { secondaryStacks: [0, 1, 2],
        stacks: Array.from({ length: 3 }, () => ({ field90: 0, field98: 0, words: [] })) };
    },
    constructNativePetzInfo(info) {
      Object.assign(info, suppliedInfo);
      const head = {}; head.field4 = head; head.field8 = head;
      info.field1408 = head;
      return info;
    },
    allocateNativePetConstruction: bytes => bytes === 0 ? [] : {},
    nextUnixTime: () => 1234,
    getNativeNullSprite: () => null,
  });
  assert.equal(createNativePetConstruction(f.actor, f.world).construct(1), f.actor);
  const data = f.state.field4b64, pending = f.state.field3ed8, petMachine = f.actor.stateMachine;
  assert.equal(f.state.field4b58.fieldc, data);
  f.api.setStateMachine(0);
  f.api.setFudgerValues();
  f.api.setBaseVariables("constructed.lnz");
  const manager = createNativeEmotionManager();
  const emotions = createNativePetEmotions(f.actor, f.world);
  emotions.initEmotions(manager);
  f.state.field3d54 = manager;
  emotions.updateEmotions(manager);
  assert.equal(manager.field14, f.actor);
  assert.equal(manager.field10, 39);
  assert.equal(f.state.field3ed8, pending);
  assert.equal(f.actor.stateMachine, petMachine);
  assert.equal(f.state.field4b64, data);
  assert.equal(f.state.field3d48.field44.fieldc, f.actor);
  assert.equal(f.actor.field130, f.state.field130);
  assert.equal(f.state.field3430.field4, f.state.field3434);
  assert.equal(f.actor.fudgers["0xed0"].field20, 33);
});

test("willingness uses the owning live EmotionManager with native target identity and >50 threshold", () => {
  const f = fixture(), manager = createNativeEmotionManager();
  f.state.field3ce8 = null;
  createNativePetEmotions(f.actor, f.world).initEmotions(manager);
  f.state.field3d54 = manager;
  const target = { kind: "pet", id: 2, guidHex: "cd".repeat(16), field130: { field4: 0 } };
  const head = reference(), token = manager.field4[0], ownedReference = token.field8;
  f.world.resolveReferenceLinkHead = (resource, offset) => {
    assert.equal(resource, target); assert.equal(offset, 0x130); return head;
  };
  createNativeReferenceLink(f.world).assign(token.field8, target);
  token.field4 = 2;
  token.field2c = 50;
  f.world.relationshipField00 = () => 50;
  const willingness = createPetWillingness(f.actor, f.world, () => assert.fail("unexpected RNG"));
  assert.equal(willingness.feelOkay(target), true);
  assert.deepEqual(willingness.calls.filter(c => c.name === "getEmotion").map(c => c.value), [50, 0, 0, 0, 0]);
  token.field2c = 51;
  assert.equal(willingness.feelOkay(target), false);
  assert.equal(token.field8, ownedReference);
  assert.equal(head.field4, ownedReference);
  assert.equal(token.field18.fieldc, null);
  f.world.getEmotion = () => 0;
  assert.equal(willingness.feelOkay(target), true, "explicit world readers remain supported");
  delete f.world.getEmotion;
  f.state.field3d54 = null;
  assert.throws(() => willingness.feelOkay(target), /Native EmotionManager|emotion manager|manager/i);
});

test("base startup reads constructed PetzInfo limit aliases after the real Linez service boundary", () => {
  const f = fixture();
  const info = constructNativePetzInfo({}, {
    allocateNativePetConstruction: bytes => [0, 0x18c].includes(bytes) ? [] : {},
    // The deeper LnZ constructor/reset remain explicit TEST boundaries.
    constructNativePetzInfoLnz() {},
    resetNativePetzInfoLnz() {},
  });
  f.state.field4b64 = info;
  f.world.loadPetLinezFileStuff = () => {
    Object.assign(info.field1414, { field35b0: -80, field35b4: 80, field35b8: -75, field35bc: 75 });
  };
  f.api.setBaseVariables("live.lnz");
  assert.deepEqual(f.actor.fudgers["0x408"], { field14: -80, field18: 80 });
  assert.deepEqual(f.actor.fudgers["0x4c0"], { field14: -75, field18: 75 });
  info.field1414.field35b0 = -90;
  assert.equal(info.field49c4, -90);
});

test("haul point captures RNG after the second shell read for both coordinates", () => {
  const f = fixture(), events = [];
  let shells = 0;
  f.world.nextRandom = () => { throw Error("captured too early"); };
  f.world.getScriptCallbackGlobals = () => {
    events.push(++shells);
    if (shells === 2) f.world.nextRandom = function () {
      assert.equal(this, f.world);
      events.push("captured");
      return 40;
    };
    if (shells === 3) f.world.nextRandom = () => { throw Error("reloaded RNG"); };
    return f.shell;
  };
  assert.deepEqual(f.api.getHaulToPoint({}), { x: 70, y: 80 });
  assert.deepEqual(events, [1, 2, "captured", 3, 4, "captured"]);
});
