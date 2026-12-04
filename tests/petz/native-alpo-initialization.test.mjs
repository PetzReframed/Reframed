import test from "node:test";
import assert from "node:assert/strict";
import {
  createNativeAlpoInitialization, NATIVE_CHARACTER_INITIALIZATION_VTABLE,
} from "../../web/petz/native-alpo-initialization.js";
import {
  createNativeAlpoConstruction, NATIVE_ALPO_CONSTRUCTION_VTABLES,
} from "../../web/petz/native-alpo-construction.js";
import { NATIVE_PET_CONSTRUCTION_VTABLES } from "../../web/petz/native-pet-construction.js";
import { createNativePetStartup } from "../../web/petz/native-pet-startup.js";
import { createNativeScriptQueue } from "../../web/petz/native-script-queue.js";
import { createNativeLayeredActions } from "../../web/petz/native-layered-actions.js";
import { NATIVE_SCRIPT_SPRITE_CONSTRUCTION_VTABLES } from "../../web/petz/native-script-sprite-construction.js";
import { createNativeRuntimeMemory } from "../../web/shared/native-runtime-memory.js";

const string = text => Uint8Array.from([...Buffer.from(text, "ascii"), 0]);

test("identity collision checking and real unique-ID snapshot share raw registry pointers", () => {
  const memory = createNativeRuntimeMemory({ allocateBytes: size => new Uint8Array(size).fill(0xa5) });
  const actor = { execution: { field3694: 100 } }, other = { execution: {
    field3694: 100, field0: { address: 0x5bbe20 }, flag1c8: 0,
  } };
  const actors = memory.hostServices.allocateNativePetConstruction(4);
  memory.writePointer(actors, 0, other);
  const world = { ...memory.hostServices,
    getAlpoInitializationRegistry: () => ({ actors, count: 1, minimumId: 100 }),
    getReservedAlpoInitializationIds: () => ({ entries: [], count: 0 }),
  };
  assert.equal(createNativeAlpoInitialization(actor, world).ensureUniqueId(), 101);
  assert.equal(actor.execution.field3694, 101);
  world.nativeInactiveRoomIds=new Set([101,102]);
  assert.equal(createNativeAlpoInitialization(actor,world).ensureUniqueId(),103);
  assert.equal(memory.diagnostics().heapAllocations, 1);
  memory.hostServices.freeNativePetConstruction(actors);
});
function fixture() {
  const actor = { execution: {}, fudgers: {}, stackReset: {} };
  const events = [], allocations = [];
  // Explicit resource/host boundary doubles, not runtime resource loaders.
  const world = {
    constructNativeSprite(receiver, flag) {
      assert.equal(receiver, actor); assert.equal(flag, 0);
      receiver.execution.field4 = { owner: true };
    },
    allocateNativePetConstruction(size) {
      assert.equal(this, world);
      events.push(["allocate", size]);
      const result = [0x1c, 0xa4, 0xb220, 0x20].includes(size) ? { poison: 71 } : new Array(size / 4);
      allocations.push([size, result]);
      return result;
    },
    freeNativePetConstruction() {},
    getScriptCallbackGlobals(receiver) { assert.equal(receiver, actor); return null; },
    getAlpoInitializationRegistry() { return { actors: [actor], count: 1, minimumId: 100 }; },
    getUniqueAlpoInitializationId(_actor, start) { events.push(["unique", start]); return start + 1; },
    nextRandom() { events.push(["rand"]); return events.filter(e => e[0] === "rand").length * 4 + 3; },
    nextUnixTime() { assert.fail("initialization does not read time"); },
    constructScriptInitializationBallz(receiver, allocation, owner) {
      assert.equal(this, world); assert.equal(receiver, actor); assert.equal(owner, actor.execution.field4);
      events.push(["ballz-construct"]);
      const head = {};
      head.field4 = head; head.field8 = head;
      allocation.field168 = head;
      allocation.field174 = 0;
      Object.defineProperty(head, "fieldc", {
        get: () => allocation.field174, set: value => { allocation.field174 = value; },
      });
      return allocation;
    },
    initScriptInitializationBallz(receiver, resource, path, lnz, name) {
      assert.equal(this, world); assert.equal(receiver, actor);
      events.push(["ballz-init", path, lnz, name]);
      assert.equal(resource, receiver.execution.field3080);
      resource.testLoadedLnz = lnz;
    },
    constructScriptSelectorBuffer(_actor, allocation, owner) {
      events.push(["selector-construct", owner]);
      allocation.field4 = null;
      return allocation;
    },
    initScriptSelectorBuffer(_actor, buffer, size, flags) {
      events.push(["selector-init", size, flags]);
      buffer.field8 = size;
      buffer.field18 = new Array(size / 4).fill(0x1234);
    },
    lockScriptSelectorBuffer(_actor, buffer, offset, flags) {
      events.push(["selector-lock", offset, flags]);
      buffer.fieldc = 1;
      buffer.field4 = buffer.field18;
      return buffer.field4;
    },
    destroyNativeScriptBallz(resource, flag) {
      assert.equal(this, world);
      events.push(["destroy", resource, flag]);
      resource.destroyed = flag;
    },
  };
  createNativeAlpoConstruction(actor, world).construct(1);
  // Real Alpo prefix, selected Pet dispatch for these focused initializer tests;
  // this is not a substitute for a full Pet construction composition test.
  actor.execution.field0 = NATIVE_PET_CONSTRUCTION_VTABLES.root;
  events.length = 0; allocations.length = 0;
  const api = createNativeAlpoInitialization(actor, world);
  const load = {
    field0: 120, field2: string("Jelly"), field102: string("Calico"), field330: string("owner"),
    field320: Uint8Array.from({ length: 16 }, (_, i) => i + 128), field310: 7, field314: 8,
  };
  return { actor, state: actor.execution, world, events, allocations, api, load,
    run: (mode = 0) => api.initScriptSprite("\\PtzFiles\\Cat\\", { lnz: 1 }, "Cat", 0x4be4, mode) };
}

function nativeSelectorMemory(f) {
  for (const name of ["constructScriptSelectorBuffer", "initScriptSelectorBuffer", "lockScriptSelectorBuffer"]) {
    delete f.world[name];
  }
  const library = {}, handle = { words: new Array(150) };
  f.world.getShlGlobals = () => null;
  f.world.getRawMemoryLibrary = owner => { assert.equal(owner, f.state.field4); return library; };
  f.world.globalAlloc = function(flags, bytes) {
    assert.equal(this, f.world); assert.equal(flags, 0x2002); assert.equal(bytes, 600); return handle;
  };
  f.world.globalLock = value => { assert.equal(value, handle); return handle.words; };
  return { library, handle };
}
test("selector defaults use actual XMemory ownership/allocation/lock before filling shared RNG storage", () => {
  const f = fixture(), { library, handle } = nativeSelectorMemory(f);
  f.run();
  const memory = f.state.field33f8;
  assert.equal(memory.field0, 0x5a8bac); assert.equal(memory.field1c, library);
  assert.equal(memory.field18, handle); assert.equal(memory.field4, handle.words);
  assert.equal(memory.field8, 600); assert.equal(memory.fieldc, 1);
  assert.equal(f.actor.stackReset.selectorValues, handle.words);
  assert.deepEqual(handle.words, Array.from({ length: 150 }, (_, i) => i + 1));
});
test("default selector lock failure reports native diagnostics then fails after the first RNG draw", () => {
  const f = fixture(); nativeSelectorMemory(f);
  f.world.globalLock = () => null;
  f.world.reportRawMemoryDiagnostic = (...args) => f.events.push(["diagnostic", ...args]);
  assert.throws(() => f.run(), /selector DWORD allocation/);
  assert.equal(f.state.field33f8.fieldc, 0); assert.equal(f.state.field33f8.field4, null);
  assert.equal(f.events.filter(([name]) => name === "rand").length, 1);
  assert.ok(f.events.some(([name, address, bytes]) => name === "diagnostic" && address === 0x63e6a0 && bytes === 600));
  assert.equal(f.allocations.some(([size]) => size === 0xa4), false);
});
test("default selector allocation preserves native failure state and never consumes RNG", () => {
  const f = fixture(); nativeSelectorMemory(f);
  const errorState = { parameter: "", code: 0 };
  f.world.globalAlloc = () => null; f.world.getLastError = () => 8;
  f.world.getRawMemoryErrorState = () => errorState;
  f.world.reportRawMemoryDiagnostic = (...args) => f.events.push(["diagnostic", ...args]);
  assert.throws(() => f.run(), error => error.nativeCode === 1);
  assert.deepEqual(errorState, { parameter: "600", code: 1 });
  assert.equal(f.state.field33f8.field18, null);
  assert.equal(f.events.some(([name]) => name === "rand"), false);
});
test("unknown selector allocation virtual cannot silently use XMemory defaults", () => {
  const f = fixture();
  f.world.constructScriptSelectorBuffer = (owner, allocation) => {
    allocation.field0 = 9; return allocation;
  };
  delete f.world.initScriptSelectorBuffer;
  assert.throws(() => f.run(), /initScriptSelectorBuffer for unknown vtable/);
  assert.equal(f.state.field33f8.field0, 9);
  assert.equal(f.events.some(([name]) => name === "rand"), false);
});

test("InitAlpo copies identity only, preserves buffers/tails and virtual ordering, never allocates stacks", () => {
  const f = fixture(), name = f.state.field3696;
  name.fill(99);
  f.world.isAlpoInitializationPet = () => { f.events.push(["pet"]); return true; };
  f.world.getAlpoInitializationId = () => { f.events.push(["id"]); return 22; };
  f.world.setAdjValue = (_actor, index, value) => {
    f.events.push(["adj", index, value]); f.state.field3ac4 = value;
  };
  f.api.initAlpoSprite(f.load, 9);
  assert.equal(f.state.field3696, name);
  assert.deepEqual([...name.slice(0, 7)], [...string("Jelly"), 99]);
  assert.equal(f.state.field3694, 120);
  assert.equal(f.state.field3692, 22);
  assert.equal(f.state.field39a4, 7); assert.equal(f.state.field39a8, 8);
  assert.equal(f.state.field39b4, -2088599168);
  assert.equal(f.state.field39c0, -1886483060);
  assert.deepEqual(f.events, [["pet"], ["id"], ["adj", 0, 9]]);
  assert.deepEqual(f.actor.stackReset.secondaryStacks, [null, null, null, null, null]);
});

test("initialized nonpet identity skips names, pet override copies name after its callback", () => {
  const f = fixture();
  f.state.field3692 = 77;
  f.world.isAlpoInitializationPet = () => false;
  f.api.initAlpoSprite(f.load, 0);
  assert.equal(f.state.field3696[0], 0);
  assert.equal(f.state.field39a4, -1);
  f.world.isAlpoInitializationPet = () => { f.load.field2[0] = 65; return true; };
  f.api.initAlpoSprite(f.load, 0);
  assert.equal(f.state.field3696[0], 65);
  assert.equal(f.state.field3796[0], 0);
});

test("self identity shortcut does not read incoming buffers or dispatch pet predicate", () => {
  const f = fixture();
  f.state.field3694 = 200;
  f.world.isAlpoInitializationPet = () => assert.fail("self-copy must skip predicate");
  f.api.initAlpoSprite(f.state, 3);
  assert.equal(f.state.field3694, 200);
  assert.equal(f.state.field3692, -1);
  assert.equal(f.state.field3ac4, 3);
});

test("shell is reloaded, assigns ID4000 first, then checks collisions against live registry", () => {
  const f = fixture();
  let shells = 0;
  f.world.getScriptCallbackGlobals = () => (++shells === 1 ? {} : { flag2b: 7 });
  f.world.getAlpoInitializationRegistry = () => ({
    actors: [f.actor, { execution: { field3694: 4001 } }], count: 2, minimumId: 100,
  });
  f.api.initAlpoSprite(f.load, 0);
  assert.equal(shells, 2);
  assert.deepEqual(f.events, [["unique", 4000], ["unique", 4001]]);
  assert.equal(f.state.field3694, 4002);
});

test("negative/low IDs reject an invalid explicit unique-ID override while retaining stores", () => {
  const f = fixture();
  f.load.field0 = 65535;
  f.world.getUniqueAlpoInitializationId = null;
  assert.throws(() => f.api.initAlpoSprite(f.load, 19), /getUniqueAlpoInitializationId/);
  assert.equal(f.state.field3694, -1);
  assert.equal(f.state.field39a8, 8);
  assert.equal(f.state.field3ac4, -1);
});

test("constructor null stacks become eleven real allocator-backed stacks and selectors precede allocations", () => {
  const f = fixture(), { stackReset, fudgers } = f.actor;
  assert.equal(stackReset.secondaryStacks[0], null);
  const names = stackReset.stackSlots, secondary = stackReset.secondaryStacks;
  f.run();
  assert.equal(f.actor.stackReset, stackReset);
  assert.equal(f.actor.fudgers, fudgers);
  assert.equal(stackReset.stackSlots, names);
  assert.equal(stackReset.secondaryStacks, secondary);
  assert.equal(f.state.field3354, 0x4be4);
  assert.deepEqual(f.allocations.map(a => a[0]), [0xb220, 0x20, ...Array.from({ length: 11 }, () => [0xa4, 20000]).flat()]);
  assert.equal(f.events.filter(e => e[0] === "rand").length, 150);
  const firstStack = f.events.findIndex(e => e[0] === "allocate" && e[1] === 0xa4);
  assert.equal(f.events.slice(0, firstStack).filter(e => e[0] === "rand").length, 150);
  assert.deepEqual(stackReset.selectorValues, Array.from({ length: 150 }, (_, i) => i + 1));
  assert.equal(stackReset.selectorValues, f.state.field33f8.field4);
  assert.equal(stackReset.activeStack, names[0]);
  for (const id of [...names, ...secondary]) {
    const stack = stackReset.stacks[id];
    assert.ok(f.allocations.some(([size, allocation]) => size === 0xa4 && allocation === stack));
    assert.ok(f.allocations.some(([size, allocation]) => size === 20000 && allocation === stack.words));
    assert.equal(stack.words.length, 5000);
    assert.equal(0 in stack.words, false);
    assert.equal(stack.field84, 0);
    assert.equal(stack.field94, 5000);
    assert.equal(stack.field88, -1); assert.equal(stack.field8c, -1);
    assert.equal(stack.field58, undefined); assert.equal(stack.fielda0, undefined);
    assert.deepEqual(stack.savedStates, new Array(10).fill(null));
    assert.deepEqual(stack.savedWords, new Array(10).fill(null));
    assert.equal(stack.poison, 71);
  }
  assert.equal(f.state.field341c, secondary[0]);
  assert.equal(f.state.field3418, names[0]);
});

test("existing layered/queue helpers and SetFudgerValues consume initialized stacks without adapters", () => {
  const f = fixture();
  f.run();
  const queue = createNativeScriptQueue(f.actor, f.world);
  queue.queueStackWords([17, 0x40000063]);
  const stack = f.actor.stackReset.stacks[f.actor.stackReset.activeStack];
  assert.equal(stack.words[0], 17); assert.equal(stack.field90, 1);
  createNativeLayeredActions(f.actor, f.world).resetLayeredAction(0);
  createNativePetStartup(f.actor, f.world).setFudgerValues();
  assert.equal(f.state.field3038, 8);
  for (let i = 0; i < 3; i++) {
    const secondary = f.actor.stackReset.stacks[f.actor.stackReset.secondaryStacks[i]];
    assert.equal(secondary.field90, 0);
  }
});

test("Fudger initialization retains repeated 858 resets, special rates/kinds/limits and shared flat fields", () => {
  const f = fixture();
  const repeated = f.actor.fudgers["0x858"], writes = [];
  let value = repeated.field0;
  Object.defineProperty(repeated, "field0", { get: () => value, set: next => { writes.push(next); value = next; } });
  f.run();
  assert.deepEqual(writes, [0, 0, 0]);
  assert.equal(f.actor.fudgers["0x408"].field0, 2);
  assert.equal(f.actor.fudgers["0x1e0"].field34, 1);
  assert.equal(f.actor.fudgers["0x630"].field30, 30);
  assert.equal(f.actor.fudgers["0x6e8"].field30, 30);
  assert.equal(f.actor.fudgers["0x910"].field68, 1);
  assert.equal(f.actor.fudgers["0x350"].field14, -70);
  assert.equal(f.actor.fudgers["0x4c0"].field18, 75);
  assert.equal(f.state.field41c, -80);
  assert.equal(f.actor.fudgers["0x2010"].field20, 0);
  assert.equal(f.state.flag3014, 1);
  assert.equal(f.state.field304c, -2);
});

test("mode1 and mode2 allocate native counts/capacities, leaving unused constructor slots null", () => {
  for (const [mode, normal, layered, capacity] of [[1, 2, 2, 5000], [2, 1, 0, 1000]]) {
    const f = fixture();
    f.run(mode);
    assert.equal(f.state.field2d50, normal); assert.equal(f.state.field2d54, layered);
    assert.equal(f.state.field2d4c, capacity);
    assert.equal(f.state.field2d5c, mode); assert.equal(f.state.flag2d58, 1);
    assert.equal(f.actor.stackReset.stackSlots.filter(id => id !== null).length, normal);
    assert.equal(f.actor.stackReset.secondaryStacks.filter(id => id !== null).length, layered);
    assert.equal(f.allocations.filter(([size]) => size === capacity * 4).length, normal + layered);
  }
});

test("unknown mode preserves existing layout values and flag, rather than guessing a mode", () => {
  const f = fixture();
  Object.assign(f.state, { field2d4c: 9, field2d50: 1, field2d54: 1, flag2d58: 8 });
  f.run(9);
  assert.equal(f.state.field2d4c, 9);
  assert.equal(f.state.flag2d58, 8);
  assert.equal(f.actor.stackReset.stacks[f.state.field3400].words.length, 9);
});

test("invalid explicit resource override stops before selector/stack/RNG side effects", () => {
  const f = fixture();
  f.world.initScriptInitializationBallz = null;
  assert.throws(() => f.run(), /initScriptInitializationBallz/);
  assert.deepEqual(f.allocations.map(a => a[0]), [0xb220]);
  assert.equal(f.state.field3080.field174, 1);
  assert.equal(f.events.some(e => e[0] === "rand"), false);
  assert.deepEqual(f.actor.stackReset.secondaryStacks, [null, null, null, null, null]);
});

test("Ballz rebinding releases old intrusive owner before resource init and preserves head links/counts", () => {
  const f = fixture();
  f.run();
  const old = f.state.field3080, reference = f.state.field3074, oldHead = old.field168;
  f.events.length = 0;
  f.run();
  const next = f.state.field3080;
  assert.equal(old.field174, 0); assert.equal(old.destroyed, 1);
  assert.equal(oldHead.field4, oldHead); assert.equal(oldHead.field8, oldHead);
  assert.equal(next.field174, 1);
  assert.equal(next.field168.field4, reference); assert.equal(reference.field8, next.field168);
  assert.equal(reference.field4, next.field168);
  assert.ok(f.events.findIndex(e => e[0] === "destroy") < f.events.findIndex(e => e[0] === "ballz-init"));
});

test("unknown changed reference vtable uses existing link ABI and never pretends it is known", () => {
  const f = fixture(), table = {};
  f.state.field3074.field0 = table;
  assert.throws(() => f.run(), /linkBallStateResource/);
  assert.equal(f.state.field3080.field174, 0);
  f.state.field3074.field0 = NATIVE_SCRIPT_SPRITE_CONSTRUCTION_VTABLES.ballzReference;
});

test("selector allocation failure publishes null after BallState clear and before RNG/stacks", () => {
  const f = fixture(), allocate = f.world.allocateNativePetConstruction;
  f.world.allocateNativePetConstruction = function (size) { return size === 0x20 ? null : allocate.call(this, size); };
  f.state.field2f94 = 99; f.state.field3084 = 99;
  assert.throws(() => f.run(), /nonnull selector buffer/);
  assert.equal(f.state.field33f8, null);
  assert.equal(f.state.field2f94, 0); assert.equal(f.state.field3084, 0);
  assert.equal(f.state.flag2d49, 1);
  assert.equal(f.events.some(e => e[0] === "rand"), false);
});

test("null selector lock consumes first RAND before failing the first store", () => {
  const f = fixture();
  f.world.lockScriptSelectorBuffer = () => null;
  assert.throws(() => f.run(), /selector DWORD allocation/);
  assert.equal(f.state.field33f4, null);
  assert.equal(f.events.filter(e => e[0] === "rand").length, 1);
});

test("RNG can replace selector allocation: every destination pointer is reloaded after rand", () => {
  const f = fixture(), replacement = new Array(150).fill(-7);
  let draws = 0;
  f.world.nextRandom = () => {
    if (++draws === 2) f.state.field33f4 = replacement;
    return 12;
  };
  f.run();
  assert.equal(f.actor.stackReset.selectorValues, replacement);
  assert.equal(replacement[0], -7);
  assert.equal(replacement[149], 3);
  assert.equal(f.state.field33f8.field4[0], 3);
  assert.equal(f.state.field33f8.field4[1], 0x1234);
});

test("NULL stack allocation is published, then its words allocation still happens before null-this fault", () => {
  const f = fixture(), allocate = f.world.allocateNativePetConstruction;
  f.world.allocateNativePetConstruction = function (size) {
    if (size === 0xa4) { f.events.push(["null-stack"]); return null; }
    return allocate.call(this, size);
  };
  assert.throws(() => f.run(), /nonnull stack receiver/);
  assert.equal(f.state.field3400, null);
  assert.deepEqual(f.events.slice(-2), [["null-stack"], ["allocate", 20000]]);
  assert.equal(f.state.field3418, undefined);
});

test("NULL word allocation remains a native pointer, not an invented successful empty queue", () => {
  const f = fixture(), allocate = f.world.allocateNativePetConstruction;
  f.world.allocateNativePetConstruction = function (size) { return size === 20000 ? null : allocate.call(this, size); };
  f.run();
  const stack = f.actor.stackReset.stacks[f.state.field3400];
  assert.equal(stack.words, null); assert.equal(stack.field94, 5000);
  assert.throws(() => createNativeScriptQueue(f.actor, f.world).queueStackWords([4, 0x40000063]), /words/);
});

test("live count/capacity changes by allocator affect later native loop iterations", () => {
  const f = fixture(), allocate = f.world.allocateNativePetConstruction;
  let stacks = 0;
  f.world.allocateNativePetConstruction = function (size) {
    if (size === 0xa4 && ++stacks === 1) {
      f.state.field2d50 = 1; f.state.field2d54 = 1; f.state.field2d4c = 23;
    }
    return allocate.call(this, size);
  };
  f.run();
  assert.equal(stacks, 2);
  assert.equal(f.allocations.filter(([size]) => size === 92).length, 2);
});

test("standalone Stack constructor preserves embedded uninitialized cells and Init uses wrapped byte counts", () => {
  const f = fixture(), positions = new Array(10).fill(55);
  const stack = { field58: 66, fielda0: 77, savedPositions: positions };
  assert.equal(f.api.constructStack(stack), stack);
  assert.equal(stack.savedPositions, positions); assert.equal(stack.field58, 66);
  assert.equal(stack.fielda0, 77);
  f.api.initStack(stack, 0x40000000);
  assert.equal(f.allocations.at(-1)[0], 0);
  assert.equal(stack.field94, 0x40000000);
  assert.equal(stack.words, f.allocations.at(-1)[1]);
});

test("synchronous boundaries reject promises after retaining callback writes", () => {
  const f = fixture();
  f.world.initScriptInitializationBallz = () => { f.state.marker = 22; return Promise.resolve(); };
  assert.throws(() => f.run(), /synchronous initScriptInitializationBallz/);
  assert.equal(f.state.marker, 22);
  assert.equal(f.state.field3080.field174, 1);
  assert.equal(f.state.field33f8, 0);
});

test("BallState retained entries are destroyed in order and allocations retained before selectors exist", () => {
  const f = fixture(), retained = f.state.field3168;
  const storage = [{ fieldc: null }, { fieldc: null }];
  retained.field0 = storage; retained.field4 = 2;
  const destroyed = [];
  f.world.destroyRetainedReference = (entry, flags) => {
    assert.equal(flags, 0);
    assert.equal(f.state.field33f8, 0);
    destroyed.push(entry);
  };
  f.run();
  assert.deepEqual(destroyed, storage);
  assert.equal(f.state.field3168, retained);
  assert.equal(retained.field0, storage);
  assert.equal(retained.field4, 0);
});

test("forced later Fudgers run shared InternalUpdate before final reset, not a blind zero shortcut", () => {
  const f = fixture(), fudger = f.actor.fudgers["0x2010"];
  fudger.field4 = 1; fudger.field10 = 19; fudger.field20 = 55;
  f.run();
  assert.equal(fudger.field4, 0);
  assert.equal(fudger.field1c, 0);
  assert.equal(fudger.field20, 19);
  assert.equal(fudger.field10, 0);
  assert.equal(fudger.field8, 2);
});

test("virtual reset observes fully initialized stacks and Fudgers and suppresses only its default body", () => {
  const f = fixture();
  f.world.resetScriptInitialization = receiver => {
    assert.equal(receiver, f.actor);
    assert.equal(Object.keys(receiver.stackReset.stacks).length, 11);
    assert.equal(receiver.fudgers["0x4c0"].field18, 75);
    receiver.execution.resetMarker = 123;
  };
  f.run();
  assert.equal(f.state.resetMarker, 123);
  assert.equal(f.state.flag3014, undefined);
});

test("final reset detaches live references, then respects eyes callback mutations before final stores", () => {
  const f = fixture(), reference = f.state.field3368, head = {};
  head.field4 = reference; head.field8 = reference;
  reference.field4 = head; reference.field8 = head; reference.fieldc = {};
  f.world.setEyesTarget = (_actor, point) => {
    assert.equal(point, null);
    assert.equal(reference.fieldc, null);
    assert.equal(head.field4, head);
    assert.equal(f.state.field3240, 1);
    f.actor.fudgers["0x298"].field30 = 27;
    f.state.field304c = 123;
  };
  f.run();
  assert.equal(reference.field4, reference);
  assert.equal(f.actor.fudgers["0x298"].field10, 27);
  assert.equal(f.state.field304c, -2);
});

test("null Ballz allocation releases old resource and reaches the genuine initialization boundary", () => {
  const f = fixture();
  f.run();
  const previous = f.state.field3080, allocate = f.world.allocateNativePetConstruction;
  f.events.length = 0;
  f.world.allocateNativePetConstruction = function (size) {
    return size === 0xb220 ? null : allocate.call(this, size);
  };
  f.world.initScriptInitializationBallz = (_actor, resource) => {
    assert.equal(resource, null);
    assert.equal(previous.destroyed, 1);
    throw new Error("native Ballz null-this boundary");
  };
  assert.throws(() => f.run(), /native Ballz null-this boundary/);
  assert.equal(f.state.field3080, null);
  assert.equal(f.state.field3074.field4, f.state.field3074);
  assert.equal(f.events.some(e => e[0] === "rand"), false);
});

test("inner initializer leaves unread path/Lnz/name alone and uses prior native layout", () => {
  const f = fixture();
  Object.assign(f.state, { field2d4c: 12, field2d50: 1, field2d54: 0 });
  f.api.initScriptInternals(undefined, undefined, undefined, 83);
  assert.equal(f.state.field3354, 83);
  assert.equal(f.state.field3080, null);
  assert.equal(f.actor.stackReset.stacks[f.state.field3400].words.length, 12);
  assert.equal(f.events.some(e => e[0] === "ballz-init"), false);
});

test("known Alpo and Character predicates are false, while the most-derived Pet predicate is true", () => {
  for (const table of [NATIVE_ALPO_CONSTRUCTION_VTABLES.root, NATIVE_CHARACTER_INITIALIZATION_VTABLE]) {
    const f = fixture();
    f.state.field0 = table;
    f.state.field3692 = 77;
    f.world.getAlpoInitializationId = () => 77; // explicit override of the base purecall slot
    f.world.getScriptCallbackGlobals = () => ({ flag2b: 1 });
    f.api.initAlpoSprite(f.load, 0);
    assert.equal(f.state.field3696[0], 0, "nonpet must not take the Pet-only name copy");
    assert.equal(f.state.field3694, 120, "nonpet must not request the shell's Pet ID4000");
    assert.equal(f.events.some(event => event[0] === "unique"), false);
  }
  const pet = fixture();
  pet.state.field3692 = 77;
  pet.world.getScriptCallbackGlobals = () => ({ flag2b: 1 });
  pet.api.initAlpoSprite(pet.load, 0);
  assert.equal(pet.state.field3696[0], 74);
  assert.equal(pet.state.field3694, 4001);
});

test("unknown receiver predicate requires an explicit service after preserving earlier identity stores", () => {
  for (const table of [{}, { address: 0x5b7e28 }, undefined]) {
    const f = fixture();
    f.state.field0 = table;
    assert.throws(() => f.api.initAlpoSprite(f.load, 9), /requires isAlpoInitializationPet/);
    assert.equal(f.state.field3694, 120);
    assert.equal(f.state.field39a8, 8);
    assert.equal(f.state.field3ac4, -1);
  }
});

test("unknown receiver can provide explicit predicate and identity virtual services", () => {
  const f = fixture(), table = {};
  f.state.field0 = table; f.state.field3692 = 77;
  f.world.isAlpoInitializationPet = function (receiver) {
    assert.equal(this, f.world); assert.equal(receiver, f.actor);
    return 256; // AL is zero
  };
  f.world.getAlpoInitializationId = () => 88;
  f.api.initAlpoSprite(f.load, 9);
  assert.equal(f.state.field3696[0], 0);
  assert.equal(f.state.field3692, 88);
  assert.equal(f.state.field3ac4, 9);
});

test("Alpo and Character purecall identity slots do not silently use the Pet getter", () => {
  for (const table of [NATIVE_ALPO_CONSTRUCTION_VTABLES.root, NATIVE_CHARACTER_INITIALIZATION_VTABLE]) {
    const f = fixture();
    f.state.field0 = table;
    assert.throws(() => f.api.initAlpoSprite(f.load, 9), /requires getAlpoInitializationId/);
    assert.equal(f.state.field3694, 120);
    assert.equal(f.state.field3692, -1);
    assert.equal(f.state.field3ac4, -1);
  }
});
