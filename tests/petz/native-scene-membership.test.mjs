import test from "node:test";
import assert from "node:assert/strict";
import { createNativeSceneMembership } from "../../web/petz/native-scene-membership.js";
import { createNativeUpdateInterfaceConstruction, NATIVE_UPDATE_INTERFACE_VTABLE,
  NATIVE_UPDATE_INTERFACE_VBTABLE } from "../../web/petz/native-update-interface-construction.js";
import { createNativeHostInitialization } from "../../web/petz/native-host-initialization.js";
import { createNativePetUtilitySprites } from "../../web/petz/native-pet-utility-sprites.js";
import { NATIVE_PET_CONSTRUCTION_VTABLES } from "../../web/petz/native-pet-construction.js";
import { allocateNativeAutomaticBytes, createNativeRuntimeMemory } from "../../web/shared/native-runtime-memory.js";
import { createNativeOberonStorage, createNativeOberonConstruction, bindNativeOberonGlobals,
  nativeOberonSceneReferences, NATIVE_OBERON_REFERENCE_VTABLE } from "../../web/petz/native-oberon-construction.js";
import { createNativeReferenceLink } from "../../web/petz/native-reference-link.js";
import { createNativeClothesCloset } from "../../web/petz/native-clothes-closet.js";
import { createNativeHeapRecordViews } from "../../web/petz/native-actor-storage.js";
import { nativeLoadInfoRows } from "../../web/petz/native-breed-load-info.js";

test('Toy Closet shelf click acquires the catalog toy and moves it from the shelf into the current room', async () => {
  const {createNativeFamilyRoomToyConstruction} = await import('../../web/petz/native-family-room-toy-construction.js');
  const {NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY} = await import('../../web/petz/native-family-room-toy-resource-inventory.js');
  const f = fixture(true), w = f.world, room = f.scene(), cursor = {}, transitions = [], slots = [];
  f.manager.field4.fieldc = room;
  const module = NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY.find(m => m.container === 'Toyz/Carrot Seeds.toy');
  w.nextRandom = () => 0;
  const toy = createNativeFamilyRoomToyConstruction(w).construct(w.allocateNativePetConstruction(0x3ca4), module, true);
  Object.assign(w, {
    global66a094: null, global66a0a4: null, global66a338: cursor, global647d28: w.allocateNativePetConstruction(0x240),
    getShlGlobals: () => f.shell, getNativeClothesClosetStackBytes: (_, n) => new Uint8Array(n),
    invokeNativeClothesClosetVirtual: (_a, _t, slot) => assert.equal(slot, 0x4c),
    resetNativeAlpoInputCursor() {}, setNativeAlpoInputCursor() {},
    readNativeShellOption477e40() {}, writeNativeShellOption477ab0() {},
    loadNativeClothesClosetDownload(type, path) {
      assert.equal(String.fromCharCode(...path.subarray(0, path.indexOf(0))), 'Carrot Seeds.toy');
      if (type === 3) return null;
      assert.equal(type, 2); return toy;
    },
    invokeNativeCasePhaseVirtual(actor, _table, slot, ...args) {
      assert.equal(actor, toy); slots.push(slot);
      if (slot === 0x220) assert.equal(args[0], cursor);
      if (slot === 0x180) return 1;
      assert.ok([0x2d8, 0x220, 0x2a8].includes(slot));
    },
    notifyNativeSceneMembership(scene, slot, actor) { assert.equal(actor, toy); transitions.push([scene, slot]); },
    notifyNativeActorSceneMembership() {},
  });
  toy.execution.field3650 = w.allocateNativePetConstruction(0x240);
  w.global66a34c = 1;
  w.global66a348 = w.allocateNativePetConstruction(0x430);
  const info = nativeLoadInfoRows(w.global66a348)[0];
  info.field0 = 10001; info.field314 = 2; info.field202.fill(0); info.field202.set(new TextEncoder().encode('Carrot Seeds.toy'));
  const closet = createNativeClothesCloset(w), actor = closet.construct(w.allocateNativePetConstruction(0x3d34), 1, 'Toy Closet'), s = actor.execution;
  closet.loadClotData(actor);
  const firstStockedCell = -s.field3ccc * s.field3cf4;
  const bounds = { field0: 5, field4: 5, field8: 15, fieldc: 15 };
  Object.assign(createNativeHeapRecordViews(f.heap, s.field3d00.field0).record(16 * firstStockedCell, 16), bounds);
  Object.assign(s.field3cd0, bounds);
  Object.assign(f.shell, { flag2da: 1, flag2db: 0, field2f8: 10, field2fc: 10 });
  closet.runClicks(actor, () => {});
  assert.deepEqual(slots, [0x2d8, 0x220, 0x2a8, 0x180]);
  assert.deepEqual(transitions, [[s.field3430, 0x28], [s.field3430, 0x2c], [room, 0x28]]);
  assert.equal(toy.execution.field3b58.fieldc, room);
  assert.equal(f.slots(room)[0], toy);
  assert.equal(f.shell.field514, 10);
  assert.equal(f.heap.bytes(s.field3cb0.field0)[0], 0);
});

test('actual scene removal preserves Carrot module decoration group instead of inherited Seed RestingB',async()=>{
 const {createNativeFamilyRoomToyConstruction}=await import('../../web/petz/native-family-room-toy-construction.js');
 const {NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY}=await import('../../web/petz/native-family-room-toy-resource-inventory.js');
 const {createNativeCarrotSeed}=await import('../../web/petz/native-carrot-seed.js');
 const {createNativeTextureBitmap}=await import('../../web/petz/native-texture-bitmap.js');
 const f=fixture(true),host=f.scene(),module=NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY.find(m=>m.container==='Toyz/Carrot Seeds.toy');
 f.world.nextRandom=()=>0;
 const actor=createNativeFamilyRoomToyConstruction(f.world).construct(f.world.allocateNativePetConstruction(0x3ca4),module,true),s=actor.execution;
 f.api.add(host,actor,-1);createNativeCarrotSeed(f.world).restored(actor);s.field3c90=3;s.flag3666=1;s.field3ad4=-1;s.field3ad8=-1;
 s.field3c24=createNativeTextureBitmap(f.world).construct(f.world.allocateNativePetConstruction(0x150),null);
 const groups=[];f.world.resetNativeToyFilmstrip435b00=()=>{};f.world.selectNativeToyFilmstrip4351a0=(_film,name)=>groups.push(name);
 f.api.remove(host,actor);assert.deepEqual(groups,['UsedBD']);assert.equal(s.field3b64,null);assert.equal(f.heap.stackDiagnostics().frames,0);
});

function fixture(raw = false) {
  const pet = { execution: {} }, live = new Set(), events = [], heap = raw
    ? createNativeRuntimeMemory({ allocateBytes: bytes => new Uint8Array(bytes).fill(0xa5) }) : null;
  const shell = { field278: 0, flag2b: 0, field378: 0 }, options = new Map();
  const manager = { field4: { fieldc: null }, field34: [], field38: 0, field4c: null, field50: 0, field54: 0 };
  const world = {
    global66a810: manager,
    allocateNativePetConstruction(bytes) {
      const value = heap ? heap.hostServices.allocateNativePetConstruction(bytes)
        : bytes === 0x3c6c ? { execution: {}, fudgers: {}, stackReset: {} }
          : bytes === 28 ? {} : new Array(bytes / 4).fill(0xa5);
      live.add(value); events.push(["allocate", bytes, value]); return value;
    },
    freeNativePetConstruction(value) {
      assert.ok(live.delete(value), "free original live allocation exactly once");
      if (heap) heap.hostServices.freeNativePetConstruction(value);
      events.push(["free", value]);
    },
    resolveReferenceLinkHead(actor, offset) { return actor.execution[`field${offset.toString(16)}`]; },
    getScriptCallbackGlobals: () => shell,
    readNativeHostOption(owner, key, cell) { if (options.has(key)) cell.field0 = options.get(key); },
    writeNativeHostOption(owner, key, cell) { options.set(key, cell.field0); },
    getAlpoInitializationRegistry: () => ({ get actors() { return heap && manager.field4c ? heap.pointerWords(manager.field4c) : manager.field4c; },
      get count() { return manager.field50; }, minimumId: 100 }),
    getReservedAlpoInitializationIds: () => ({ entries: [], count: 0 }),
  };
  for (const offset of [0x4ad0, 0x4ae0, 0x4af0]) {
    const ref = { field0: NATIVE_PET_CONSTRUCTION_VTABLES.reference4ad0, fieldc: null };
    ref.field4 = ref; ref.field8 = ref; pet.execution[`field${offset.toString(16)}`] = ref;
  }
  const utilities = createNativePetUtilitySprites(pet, world), api = createNativeSceneMembership(world);
  function actor() { return utilities.construct(world.allocateNativePetConstruction(0x3c6c), 1); }
  function scene(fixed = false, count = 0, rawRoot = false) {
    const allocation = rawRoot ? world.allocateNativePetConstruction(0x228)
      : { field9: new Uint8Array(256).fill(13), field11c: new Uint8Array(256).fill(14) };
    const host = createNativeUpdateInterfaceConstruction(world).construct(allocation, 1);
    createNativeHostInitialization(pet, world).init(host, 3, Number(fixed), count);
    return host;
  }
  const slots = host => heap ? heap.pointerWords(host.field110) : host.field110;
  return { pet, world, live, events, heap, shell, options, manager, utilities, api, actor, scene, slots };
}

test("actual standalone Host constructor and initializer preserve padding and share virtual head", () => {
  const f = fixture(), host = f.scene();
  assert.equal(host.field0, NATIVE_UPDATE_INTERFACE_VTABLE);
  assert.equal(host.field4, NATIVE_UPDATE_INTERFACE_VBTABLE);
  assert.equal(host.field21c.field4, host.field21c); assert.equal(host.field21c.field8, host.field21c);
  assert.equal(host.field9[0], 0); assert.equal(host.field9[1], 13);
  assert.equal(host.field11c[0], 0); assert.equal(host.field11c[1], 14);
  assert.equal(host.flag8, 1); assert.equal(host.flag109, 0); assert.equal(host.field10c, 3);
  assert.equal(f.options.get("Host 's OnceOnly"), 0);
});

test("Desktop scene accepts actors and removes graphics only while it is current", async () => {
  const {NATIVE_SPECIAL_AREA_TABLES} = await import("../../web/petz/native-special-area-construction.js");
  const f = fixture(), desktop = f.scene(), actor = f.actor(), removed = [];
  desktop.field0 = NATIVE_SPECIAL_AREA_TABLES.transitory;
  f.world.removeNativeSceneActorGraphics = sprite => removed.push(sprite);
  for (const current of [desktop, null]) {
    f.manager.field4.fieldc = current;
    f.api.add(desktop, actor, -1);
    assert.equal(actor.execution.field3b58.fieldc, desktop);
    f.api.remove(desktop, actor);
    assert.equal(actor.execution.field3b58.fieldc, null);
    assert.deepEqual(removed, [actor]);
  }
});

test("moving into the Case dismisses a name tag while reattaching in the room preserves it", async () => {
  const {NATIVE_CASE_TABLES} = await import("../../web/petz/native-case-construction.js");
  const f = fixture(), room = f.scene(), suitcase = f.scene(), actor = f.actor(), removed = [];
  suitcase.field0 = NATIVE_CASE_TABLES.host;
  f.world.notifyNativeSceneMembership = () => {};
  f.world.nativePetNameTags = {removed(pet) {
    assert.equal(pet.execution.field3b58.fieldc, suitcase);
    removed.push(pet);
  }};
  f.api.add(room, actor, -1);
  f.api.remove(room, actor);
  f.api.add(room, actor, -1);
  assert.deepEqual(removed, []);
  f.api.remove(room, actor);
  f.api.add(suitcase, actor, -1);
  assert.deepEqual(removed, [actor]);
});

test("dynamic add, duplicate add, removal holes and reinsertion retain native reference ownership", () => {
  const f = fixture(), host = f.scene(), a = f.actor(), b = f.actor();
  f.api.add(host, a, -1); f.api.add(host, b, -1);
  assert.deepEqual(f.slots(host).slice(0, 2), [a, b]);
  assert.equal(a.execution.field3b74, 0); assert.equal(b.execution.field3b74, 1);
  assert.equal(a.execution.field3b58.fieldc, host);
  assert.equal(host.field21c.field4, b.execution.field3b58);
  assert.equal(a.execution.field3c60.field4, a.execution.field3c60, "temporary actor refs retired");
  const allocations = f.events.length; f.api.add(host, a, -1);
  assert.equal(f.events.length, allocations); assert.equal(host.field114, 2);
  f.api.remove(host, a);
  assert.equal(host.field114, 2); assert.equal(f.slots(host)[0], 0);
  assert.equal(a.execution.field3b58.fieldc, null);
  assert.equal(a.execution.field3b58.field4, a.execution.field3b58);
  f.api.add(host, a, -1);
  assert.deepEqual(f.slots(host).slice(0, 3), [0, b, a]); assert.equal(a.execution.field3b74, 2);
});

test("fixed Host slots replace their pointer without changing count or detaching prior actor", () => {
  const f = fixture(), host = f.scene(true, 2), a = f.actor(), b = f.actor();
  f.api.add(host, a, 1); f.api.add(host, b, 1);
  assert.equal(host.field114, 2); assert.equal(f.slots(host)[1], b);
  assert.equal(a.execution.field3b58.fieldc, host, "native overwrite does not repair old actor attachment");
  assert.equal(b.execution.field3b74, 1);
  f.api.remove(host, a);
  assert.equal(f.slots(host)[1], b); assert.equal(a.execution.field3b58.fieldc, null);
});

test("dynamic append reloads pointer after count publication; fixed slot write has already ended temporary EH", () => {
  const f = fixture(), host = f.scene(), a = f.actor(), old = [11], next = [22];
  host.field110 = old; host.field118 = 1;
  let count = 0;
  Object.defineProperty(host, "field114", { configurable: true, get: () => count,
    set(value) { count = value; host.field110 = next; } });
  f.api.add(host, a, -1);
  assert.equal(old[0], 11); assert.equal(next[0], a);
  const fixed = f.scene(true, 1), b = f.actor();
  const error = Object.assign(new Error("fixed store"), { nativeCode: 9 });
  fixed.field110 = new Proxy([null], { set() { throw error; } });
  assert.throws(() => f.api.add(fixed, b, 0), e => e === error);
  assert.notEqual(b.execution.field3c60.field4, b.execution.field3c60,
    "4c204b ends temporary EH before the fixed pointer store");
  assert.equal(b.execution.field3b58.fieldc, null);
});

for (const raw of [false, true]) test(`utility setup admits and orders three real actors in a constructed Crib Host (${raw ? "raw heap" : "legacy"})`, () => {
  const f = fixture(raw), host = f.scene();
  // Existing manager's scene-name metadata, not an Area/playset loader.
  host.field32a = "Crib";
  f.manager.field34 = [{ fieldc: host }]; f.manager.field38 = 1; f.manager.field4.fieldc = host;
  f.utilities.setup();
  const registry = raw ? f.heap.pointerWords(f.manager.field4c) : f.manager.field4c;
  const actors = registry.slice(0, f.manager.field50);
  assert.equal(actors.length, 3); assert.deepEqual(f.slots(host).slice(0, 3), actors);
  assert.deepEqual(actors.map(a => a.execution.field3694), [4000, 4001, 4002]);
  assert.deepEqual(actors.map(a => a.execution.field3b94), [0, 1, 2]);
  for (const [index, a] of actors.entries()) {
    assert.equal(a.execution.field3b58.fieldc, host);
    const ref = f.pet.execution[`field${(0x4ad0 + index * 16).toString(16)}`];
    assert.equal(a.execution.field3c60.field4, ref);
    assert.equal(a.execution.field3c60.field8, ref);
  }
  f.api.remove(host, actors[1]); f.api.add(host, actors[1], -1); f.api.collectOrdinals(f.manager);
  assert.deepEqual(actors.map(a => a.execution.field3b94), [0, 2, 1]);
  assert.equal(f.manager.field50, 3);
});

test("generic raw allocator supports actual utility storage, fixed Host resize, growth and original-owner frees", () => {
  const f = fixture(true), host = f.scene(true, 1, true), a = f.actor(), dynamic = f.scene(false, 0, true);
  assert.equal(f.heap.owner(host).byteLength, 0x228);
  assert.ok(host.field110 instanceof Uint8Array);
  f.api.add(host, a, 0);
  assert.equal(f.heap.readPointer(host.field110, 0), a);
  assert.equal(f.heap.readPointer(f.heap.owner(a), 0x3b64), host);
  f.api.remove(host, a); f.api.add(dynamic, a, -1);
  const b = f.actor(), old = dynamic.field110;
  f.api.add(dynamic, b, -1);
  assert.notEqual(dynamic.field110, old);
  assert.ok(f.events.some(event => event[0] === "free" && event[1] === old));
  assert.deepEqual(f.heap.pointerWords(dynamic.field110).slice(0, 2), [a, b]);
  f.manager.field4.fieldc = dynamic;
  const before = f.heap.diagnostics().heapAllocations;
  f.api.collectOrdinals(f.manager);
  assert.deepEqual([a.execution.field3b94, b.execution.field3b94], [0, 1]);
  assert.equal(f.heap.diagnostics().heapAllocations, before);
});

test("actual raw Oberon owns utility registry and scene references through admission and reinsertion", () => {
  const f = fixture(true), manager = createNativeOberonStorage(f.heap,
    f.heap.registerStaticStorage(new Uint8Array(0x64).fill(0xa5)));
  bindNativeOberonGlobals(f.world, manager);
  f.world.getPettingScene = () => null;
  createNativeOberonConstruction(f.world).construct(manager);
  f.world.getAlpoInitializationRegistry = () => ({ get actors() { return manager.actors; },
    get count() { return manager.actorCount; }, minimumId: 100 });
  const host = f.scene(), links = createNativeReferenceLink(f.world);
  // The existing Area-name provider supplies +32a. A standalone raw Host is
  // only0x228 bytes: this fixture does not invent its absent Area/playset body.
  host.field32a = "Crib";
  const emptyReferences = manager.field34;
  manager.field34 = f.world.allocateNativePetConstruction(16);
  const reference = nativeOberonSceneReferences(manager.field34)[0];
  reference.field0 = NATIVE_OBERON_REFERENCE_VTABLE;
  reference.field4 = reference; reference.field8 = reference; reference.fieldc = host;
  links.link(reference, host.field21c);
  manager.field38 = 1; manager.field3c = 1;
  f.world.freeNativePetConstruction(emptyReferences);
  manager.field4.fieldc = host; links.link(manager.field4, host.field21c);
  assert.equal(f.world.global66a820, host);
  f.utilities.setup();
  const actors = manager.actors.slice(0, manager.actorCount);
  assert.deepEqual(actors.map(a => a.execution.field3694), [4000, 4001, 4002]);
  assert.deepEqual(f.slots(host).slice(0, 3), actors);
  assert.equal(f.heap.readPointer(manager.backing, 0x34), reference);
  assert.equal(f.heap.readPointer(manager.backing, 0x10), host);
  assert.equal(f.heap.readPointer(manager.field4c, 8), actors[2]);
  assert.equal(nativeOberonSceneReferences(manager.field34)[0], reference);
  assert.deepEqual(actors.map(a => a.execution.field3b94), [0, 1, 2]);
  f.api.remove(host, actors[1]); f.api.add(host, actors[1], -1);
  const before = f.heap.diagnostics().heapAllocations;
  f.api.collectOrdinals(manager);
  assert.equal(f.heap.diagnostics().heapAllocations, before, "ordinal snapshots release their actual owners");
  assert.deepEqual(actors.map(a => a.execution.field3b94), [0, 2, 1]);
  assert.equal(manager.actorCount, 3);
  for (const a of actors) assert.equal(a.execution.field3b58.fieldc, host);
  const registryOwner = manager.field4c, sceneOwner = manager.field34;
  createNativeOberonConstruction(f.world).destroy(manager);
  assert.ok(!f.live.has(registryOwner)); assert.ok(!f.live.has(sceneOwner));
  assert.equal(manager.field4.field4, manager.field4);
  for (const a of actors) assert.ok(f.live.has(f.heap.owner(a)), "manager does not delete registered actor owners");
});

test("browser ordinal snapshots borrow actors until the whole tree has been visited", () => {
  const heap = createNativeRuntimeMemory({allocateBytes: allocateNativeAutomaticBytes});
  const world = {...heap.hostServices}, membership = createNativeSceneMembership(world);
  const actor = () => ({execution: {field0: {address: 0x5bad18}, flag1c8: 0, field3430: {flag8: 0}, field3b94: -1}});
  const host = (...children) => {
    const field110 = world.allocateNativePetConstruction(4 * children.length);
    children.forEach((child, i) => heap.writePointer(field110, 4 * i, child));
    return {flag8: 1, field110, field114: children.length};
  };
  const first = actor(), parent = actor(), child = actor(), last = actor();
  parent.execution.flag1c8 = 1;
  parent.execution.field3430 = host(child);
  const scene = host(first, null, parent, last);
  world.global66a810 = {field4: {fieldc: scene}};
  const live = heap.diagnostics().heapAllocations;
  const counts = [];
  Object.defineProperty(last.execution, "flag1c8", {get() {
    counts.push(heap.diagnostics().heapAllocations - live);
    assert.equal(first.execution.field3b94, -1);
    return 0;
  }});
  function check() {
    for (const a of [first, child, last]) a.execution.field3b94 = -1;
    membership.collectOrdinals(world.global66a810);
    assert.deepEqual([first, parent, child, last].map(a => a.execution.field3b94), [0, -1, 1, 2]);
    assert.equal(heap.diagnostics().heapAllocations, live);
  }
  check();
  // A custom pointer reader or allocator must still see both snapshot vectors.
  const original = heap.pointerWords;
  heap.pointerWords = (...args) => original(...args);
  check();
  heap.pointerWords = original;
  world.allocateNativePetConstruction = n => heap.hostServices.allocateNativePetConstruction(n);
  check();
  assert.deepEqual(counts, [1, 2, 2]);

  // Fast weather already uses a list even with an instrumented allocator.
  // An idle particle counts in the order and receives its own ordinal store.
  const parked = [];
  world.nativeWeatherDormancy = {
    count: 1,
    parked: actor => actor === child,
    ordinal(actor, index) { parked.push([actor, index]); actor.execution.field3b94 = index; },
  };
  check();
  assert.deepEqual(parked, [[child, 1]]);
  assert.deepEqual(counts, [1, 2, 2, 1]);
});

test("ordinal snapshots keep nested order across vector growth and honor custom pointer arrays", () => {
  const f = fixture(true), host = f.scene(false, 0, true);
  f.world.notifyNativeSceneMembership = () => {};
  const top = Array.from({length: 24}, () => f.actor());
  const children = Array.from({length: 20}, () => f.actor());
  for (const actor of top) f.api.add(host, actor, -1);
  const parent = top[18], nested = parent.execution.field3430;
  nested.flag8 = 1;
  for (const actor of children) f.api.add(nested, actor, -1);
  parent.execution.flag1c8 = 1;
  f.manager.field4.fieldc = host;
  const expected = [...top.slice(0,18), ...children, ...top.slice(19)];
  const before = f.heap.diagnostics().heapAllocations;
  function check() {
    for (const actor of [...top, ...children]) actor.execution.field3b94 = -1;
    f.api.collectOrdinals(f.manager);
    assert.equal(parent.execution.field3b94, -1);
    expected.forEach((actor, i) => assert.equal(actor.execution.field3b94, i));
    assert.equal(f.heap.diagnostics().heapAllocations, before);
  }
  check();
  const words = f.heap.pointerWords, seen = [];
  f.heap.pointerWords = raw => new Proxy(words(raw), {
    set(target, key, value) {
      if (value === expected.at(-1)) seen.push(Number(key));
      return Reflect.set(target, key, value);
    },
  });
  try { check(); } finally { f.heap.pointerWords = words; }
  const last = expected.length - 1;
  assert.deepEqual(seen, [last, last]);
});

test("ordering descends through active child Hosts even when the parent is screened out", () => {
  const f = fixture(), host = f.scene(), a = f.actor(), b = f.actor(), c = f.actor();
  f.api.add(host, a, -1); f.api.add(host, c, -1);
  const nested = a.execution.field3430;
  nested.flag8 = 1; // fixture configures the already-constructed child Host
  f.world.notifyNativeSceneMembership = () => {}; // explicit derived Host virtual boundary
  f.world.resolveWorldSceneReferenceHead = (receiver, offset) => receiver === nested
    ? a.execution[`field${(0x3430 + offset).toString(16)}`] : receiver[`field${offset.toString(16)}`];
  f.api.add(nested, b, -1);
  a.execution.flag1c8 = 1;
  f.manager.field4.fieldc = host;
  f.api.collectOrdinals(f.manager);
  assert.equal(a.execution.field3b94, -1);
  assert.equal(b.execution.field3b94, 0); assert.equal(c.execution.field3b94, 1);
});

test("ordering reloads global current scene after allocation instead of the manager argument", () => {
  const f = fixture(), old = f.scene(), next = f.scene(), a = f.actor(), b = f.actor();
  f.api.add(old, a, -1); f.api.add(next, b, -1);
  f.manager.field4.fieldc = old;
  const allocate = f.world.allocateNativePetConstruction;
  let once = false;
  f.world.allocateNativePetConstruction = size => {
    if (!once) { once = true; f.manager.field4.fieldc = next; }
    return allocate(size);
  };
  f.api.collectOrdinals({ field4: { fieldc: old } });
  assert.equal(a.execution.field3b94, -1); assert.equal(b.execution.field3b94, 0);
});

test("predicate reloads source slot and count; callback replacement determines appended identity", () => {
  const f = fixture(), host = f.scene(), a = f.actor(), b = f.actor();
  f.api.add(host, a, -1); f.manager.field4.fieldc = host;
  f.world.isNativeSceneActorUnavailable = target => {
    assert.equal(target, a); host.field110[0] = b; return 0;
  };
  f.api.collectOrdinals(f.manager);
  assert.equal(a.execution.field3b94, -1); assert.equal(b.execution.field3b94, 0);
});

test("native snapshot failures release both temporary vectors; ordinary failures retain reached allocations", () => {
  for (const native of [true, false]) {
    const f = fixture(), host = f.scene(), a = f.actor();
    f.api.add(host, a, -1); f.manager.field4.fieldc = host;
    const before = f.live.size, error = new Error("screen failed");
    if (native) error.nativeCode = 2;
    f.world.isNativeSceneActorUnavailable = () => { throw error; };
    assert.throws(() => f.api.collectOrdinals(f.manager), e => e === error);
    assert.equal(f.live.size, native ? before : before + 2);
    assert.equal(a.execution.field3b94, -1);
  }
});

test("native add allocation failure retires temporary link but preserves field3b74/capacity", () => {
  for (const native of [true, false]) {
    const f = fixture(), host = f.scene(), a = f.actor(), error = new Error("allocate failed");
    if (native) error.nativeCode = 8;
    f.world.allocateNativePetConstruction = () => { throw error; };
    assert.throws(() => f.api.add(host, a, -1), e => e === error);
    assert.equal(host.field118, 1); assert.equal(host.field114, 0);
    assert.equal(a.execution.field3b74, 0); assert.equal(a.execution.field3b58.fieldc, null);
    assert.equal(a.execution.field3c60.field4 === a.execution.field3c60, native);
  }
});

test("scene callback failure follows vector publication and temporary retirement but precedes attachment", () => {
  const f = fixture(), host = f.scene(), a = f.actor(), error = Object.assign(new Error("scene callback"), { nativeCode: 7 });
  f.world.notifyNativeSceneMembership = () => { throw error; };
  assert.throws(() => f.api.add(host, a, -1), e => e === error);
  assert.equal(host.field114, 1); assert.equal(host.field110[0], a);
  assert.equal(a.execution.field3b58.fieldc, null);
  assert.equal(a.execution.field3c60.field4, a.execution.field3c60);
});

test("remove callback failure leaves hole and previous attachment; native EH retires its temporary", () => {
  const f = fixture(), host = f.scene(), a = f.actor(); f.api.add(host, a, -1);
  const error = Object.assign(new Error("remove callback"), { nativeCode: 7 });
  f.world.notifyNativeSceneMembership = () => { throw error; };
  assert.throws(() => f.api.remove(host, a), e => e === error);
  assert.equal(host.field110[0], 0); assert.equal(host.field114, 1);
  assert.equal(a.execution.field3b58.fieldc, host);
  assert.equal(a.execution.field3c60.field4, a.execution.field3c60);
});

test("non-null carried reference completes Added 4a7e70 after attachment (no Case: no event)", () => {
  const f = fixture(), host = f.scene(), a = f.actor(), ref = { fieldc: null }, notices = [];
  ref.field4 = ref; ref.field8 = ref; f.world.getPetStartupCaseReference = () => ref; f.world.notifyNativeToySceneEvent = (...args) => notices.push(args);
  a.execution.field3c3c.fieldc = {}; a.execution.field3c48 = a.execution.field3c3c.fieldc;
  f.api.add(host, a, -1);
  assert.equal(a.execution.field3b58.fieldc, host); assert.equal(host.field110[0], a); assert.deepEqual(notices, []);
});

test("null current scene performs no allocations and null scene add only succeeds for already-null attachment", () => {
  const f = fixture(), a = f.actor(), before = f.events.length;
  f.api.collectOrdinals(f.manager);
  assert.equal(f.api.add(null, a, -1), a); assert.equal(f.events.length, before);
});

test('Oberon current-area transfer removes even same-scene membership before readding and collecting ordinals', () => {
  const f = fixture(true), old = f.scene(false, 0, true), current = f.scene(false, 0, true), actor = f.actor();
  f.api.add(old, actor, -1); f.manager.field4.fieldc = current;
  assert.equal(f.api.addToCurrent(f.manager, actor, -1), actor);
  assert.equal(f.slots(old)[0], null); assert.equal(f.slots(current)[0], actor);
  assert.equal(actor.execution.field3b58.fieldc, current); assert.equal(actor.execution.field3b94, 0);
  f.api.addToCurrent(f.manager, actor, -1);
  assert.equal(f.slots(current)[0], null); assert.equal(f.slots(current)[1], actor);
  assert.equal(actor.execution.field3b74, 1); assert.equal(actor.execution.field3b94, 0);
  // The pointer list registers globally through AddAlpo, not this scene transfer.
  assert.equal(f.manager.field50, 0);
});

test('current-area transfer observes current scene changes from removal callbacks', () => {
  const f = fixture(), old = f.scene(), first = f.scene(), changed = f.scene(), actor = f.actor();
  f.api.add(old, actor, -1); f.manager.field4.fieldc = first;
  f.world.notifyNativeSceneMembership = (scene, slot) => {
    if (scene === old && slot === 0x2c) f.manager.field4.fieldc = changed;
  };
  f.api.addToCurrent(f.manager, actor, -1);
  assert.equal(actor.execution.field3b58.fieldc, changed);
  assert.equal(first.field114, 0); assert.equal(changed.field114, 1);
});

test('explicit scene move retains target across removal and maintains native ownership and ordinals',()=>{
  const f=fixture(true), previous=f.scene(), target=f.scene(true,1), redirected=f.scene(), actor=f.actor();
  f.api.add(previous,actor,-1);f.manager.field4.fieldc=previous;
  f.world.notifyNativeSceneMembership=(scene,slot)=>{if(slot===0x2c)f.manager.field4.fieldc=redirected;};
  assert.equal(f.api.moveToArea(f.manager,actor,target,0),actor);
  assert.equal(actor.execution.field3b64,target);assert.equal(actor.execution.field3b58.fieldc,target);
  assert.equal(f.slots(previous)[0],null);assert.equal(f.slots(target)[0],actor);
  assert.equal(actor.execution.field3b74,0);assert.equal(f.manager.field4.fieldc,redirected);
});

test('canonical ENV Adoption actor uses real empty held-reference notifications and scene ownership',async()=>{
  const {constructNativeAdoptionEnvironmentSprite}=await import('../../web/petz/native-adoption-sprite-construction.js');
  const f=fixture(true), scene=f.scene(), module={container:'Area/Adoption Center.env',sha256:'45470f0ea8ee6fce089dea9f974d9d0c94667debed0165b18df5728168b7d1e6'};
  const actor=constructNativeAdoptionEnvironmentSprite(f.heap,f.world.allocateNativePetConstruction(0x3d2c),f.world,module);
  f.api.add(scene,actor,-1);assert.equal(actor.execution.field3b64,scene);
  assert.equal(f.api.isActorUnavailable(actor),false);actor.execution.flag1c8=1;assert.equal(f.api.isActorUnavailable(actor),true);
  actor.execution.flag1c8=0;
  createNativeHostInitialization(actor,f.world).init(actor.execution.field3430,2,1,1);
  const child=f.actor(), host=actor.execution.field3430;
  f.world.castNativeHost=(owner,value,type)=>{assert.equal(type,'AlpoSprite');assert.equal(value,scene);return null;};
  actor.execution.flag137=0;actor.execution.flag13c=0;
  f.api.moveToArea(f.manager,child,host,0);
  assert.equal(actor.execution.flag137,1);assert.equal(actor.execution.flag13c,1);
  assert.equal(child.execution.field3b64,host);assert.equal(f.slots(host)[0],child);
  assert.equal(actor.execution.field3d20.field4,child.execution.field3b58);
  assert.equal(child.execution.field3b58.field8,actor.execution.field3d20);
  f.api.remove(host,child);assert.equal(actor.execution.field3d20.field4,actor.execution.field3d20);
  f.api.remove(scene,actor);assert.equal(actor.execution.field3b64,null);assert.equal(f.slots(scene)[0],null);
});

test('real Hart registration uses its canonical root and original displaced smart-reference head',async()=>{const {createNativeHartConstruction,NATIVE_HART_TABLES}=await import('../../web/petz/native-hart-construction.js');const f=fixture(true),scene=f.scene(),hart=createNativeHartConstruction(f.world).construct(f.world.allocateNativePetConstruction(0x3f8c));f.api.add(scene,hart,-1);assert.equal(hart.execution.field3b64,scene);assert.equal(f.slots(scene)[0],hart);assert.equal(hart.execution.field3f80.field0,NATIVE_HART_TABLES.head);createNativeHostInitialization(hart,f.world).init(hart.execution.field3430,2,1,1);assert.equal(hart.execution.field3430.field114,1);assert.equal(f.api.isActorUnavailable(hart),false);hart.execution.flag1c8=1;assert.equal(f.api.isActorUnavailable(hart),true);f.api.remove(scene,hart);assert.equal(hart.execution.field3b64,null);assert.equal(f.slots(scene)[0],null);hart.execution.field0={module:{},rva:0x1bb3d8};assert.throws(()=>f.api.isActorUnavailable(hart),/Unavailable/);});
test('Case Host child admission under canonical Area uses native negative Alpo RTTI and dirties the actual Case',async()=>{const {createNativeCaseConstruction}=await import('../../web/petz/native-case-construction.js'),{createNativeAreaConstruction}=await import('../../web/petz/native-area-construction.js');const f=fixture(true);f.world.nextRandom=()=>20;f.world.getNativeAreaConstructionScratch=()=>new Uint8Array(0x34);f.shell.field4fc=0;const area=createNativeAreaConstruction(f.world).construct(f.world.allocateNativePetConstruction(0xaf4),1),caseActor=createNativeCaseConstruction(f.world).construct(f.world.allocateNativePetConstruction(0x43bc));createNativeHostInitialization(caseActor,f.world).init(caseActor.execution.field3430,2,1,1);f.api.add(area,caseActor,-1);const child=f.actor();f.world.invokeNativeSceneChildVirtual=(_a,_t,slot)=>{if(slot===0x1c4||slot===0x18c)return 0;assert.fail('unexpected child slot '+slot);};caseActor.execution.flag137=0;caseActor.execution.flag13c=0;f.api.add(caseActor.execution.field3430,child,0);assert.equal(child.execution.field3b64,caseActor.execution.field3430);assert.equal(caseActor.execution.flag137,1);assert.equal(caseActor.execution.flag13c,1);});

test('constructed Banner uses native scene notifications and unavailable flag',async()=>{const {createNativeBannerSpriteConstruction,NATIVE_BANNER_SPRITE_TABLES:T}=await import('../../web/petz/native-banner-sprite-construction.js');const f=fixture(true),scene=f.scene();f.world.global647d28=new Uint8Array(576);const actor=createNativeBannerSpriteConstruction(f.world).construct(f.world.allocateNativePetConstruction(0x3ec4));f.api.add(scene,actor,-1);assert.equal(actor.execution.field3b64,scene);assert.equal(f.slots(scene)[0],actor);assert.equal(f.api.isActorUnavailable(actor),false);actor.execution.flag1c8=1;assert.equal(f.api.isActorUnavailable(actor),true);f.api.remove(scene,actor);assert.equal(actor.execution.field3b64,null);actor.execution.field0={address:0x12345678};assert.throws(()=>f.api.isActorUnavailable(actor),/Unavailable/);});


test('unavailable virtual dispatch retains a single captured receiver table',()=>{
 const f=fixture(),actor={execution:{flag1c8:1}};let reads=0;
 Object.defineProperty(actor.execution,'field0',{get(){reads++;return reads===1?{address:0x5b7e28}:{address:0x123456};}});
 assert.equal(f.api.isActorUnavailable(actor),true);assert.equal(reads,1);
});

test('remove matches canonical raw scene pointer against typed actor at the same native address',()=>{
 const f=fixture(true),raw=f.world.allocateNativePetConstruction(0x3c6c),publication=f.world.allocateNativePetConstruction(4);f.heap.writePointer(publication,0,raw);const actor=f.utilities.construct(raw,1),scene=f.scene();f.api.add(scene,actor);assert.equal(f.slots(scene)[0],raw);assert.notEqual(raw,actor);f.api.remove(scene,actor);assert.equal(f.slots(scene)[0],null);assert.equal(actor.execution.field3b64,null);f.world.freeNativePetConstruction(raw);assert.equal(f.slots(scene)[0],null,'retired allocation is absent from scene snapshots');
});

test("held Alpo removed from a non-Case host completes Removed 4a7ef0 without an event; from the Case host it posts event 0", () => {
  for (const caseHost of [false, true]) {
    const f = fixture(true), host = f.scene(), a = f.actor(), s = a.execution, holder = f.actor(), notices = [];
    f.api.add(host, a, -1);
    // KillTempAlpo deletes a toy a pet still holds: ~AlpoSprite has stored AlpoSprite's own root (5b5510).
    s.field0 = { address: 0x5b5510 }; s.field3c2c.fieldc = holder;
    const ref = { fieldc: caseHost ? { execution: { field3430: host } } : null }; ref.field4 = ref; ref.field8 = ref;
    f.world.getPetStartupCaseReference = () => ref; f.world.notifyNativeToySceneEvent = (...args) => notices.push(args);
    f.api.remove(host, a);
    assert.equal(s.field3b58.fieldc, null);
    assert.deepEqual(notices, caseHost ? [[0, a, holder, 0]] : []);
  }
});


test('registered Prairie Dog native deletion removes scene attachment after publishing common MiniGame root',async()=>{
 const {createNativePrairieDogConstruction}=await import('../../web/petz/native-mini-game-prairie-dog-construction.js');
 const f=fixture(true);Object.assign(f.world,{global66a094:null,getShlGlobals:()=>({flag2d:1}),getNativeMiniGameBaseStackBytes:(_a,n)=>new Uint8Array(n),getNativePrairieDogStackBytes:(_a,n)=>new Uint8Array(n)});
 const free=f.world.freeNativePetConstruction;f.world.freeNativePetConstruction=p=>free(f.heap.owner(p));
 const host=f.scene(false,0,true),api=createNativePrairieDogConstruction(f.world),actor=api.construct(f.world.allocateNativePetConstruction(0x4534),{},host);f.utilities.register(actor);f.api.add(host,actor,-1);assert.equal(f.manager.field50,1);assert.equal(actor.execution.field3b64,host);assert.equal(host.field21c.field4,actor.execution.field3b58);
 api.deleteActor(actor);assert.equal(f.manager.field50,0);assert.equal(f.heap.readPointer(host.field110,0),null);assert.equal(host.field21c.field4,host.field21c);assert.throws(()=>f.heap.bytes(actor),/freed/);assert.equal(f.heap.stackDiagnostics().frames,0);
 f.world.freeNativePetConstruction(f.manager.field4c);f.world.freeNativePetConstruction(host.field110);f.world.freeNativePetConstruction(host);assert.equal(f.heap.diagnostics().heapAllocations,0);
});

test("switching equivalent areas rebinds the same actor without pickup, release or gameplay callbacks", () => {
  const f=fixture(),source=f.scene(),target=f.scene(),toy=f.actor(),existing=f.actor();
  f.api.add(source,toy,-1);
  f.api.add(target,existing,-1);
  f.world.notifyNativeSceneMembership=()=>assert.fail('unexpected room change notification');
  f.world.notifyNativeActorSceneMembership=()=>assert.fail('unexpected actor change notification');
  toy.execution.field3ad4=19;
  f.api.rebindEquivalentArea(toy,target);
  assert.equal(f.slots(source)[0],0);
  assert.deepEqual(f.slots(target).slice(0,2),[existing,toy]);
  assert.equal(toy.execution.field3b58.fieldc,target);
  assert.equal(toy.execution.field3b74,1);
  assert.equal(toy.execution.field3ad4,19);
  f.api.rebindEquivalentArea(toy,source);
  assert.equal(f.slots(source)[0],toy);
  assert.equal(toy.execution.field3b58.fieldc,source);
  const capacities=[source.field118,target.field118];
  for(let i=0;i<64;i++){
    f.api.rebindEquivalentArea(toy,target);
    assert.deepEqual([source.field114,target.field114],[0,2]);
    assert.deepEqual(f.slots(target).slice(0,2),[existing,toy]);
    f.api.rebindEquivalentArea(toy,source);
    assert.deepEqual([source.field114,target.field114],[1,1]);
    assert.deepEqual([source.field118,target.field118],capacities);
  }
});

test('equivalent rooms retain interior holes and existing child indices',()=>{
  const f=fixture(),source=f.scene(),target=f.scene();
  const [moved,anchor,last]=[f.actor(),f.actor(),f.actor()];
  for(const actor of [moved,anchor,last])f.api.add(source,actor,-1);
  f.api.rebindEquivalentArea(moved,target);
  assert.deepEqual(f.slots(source).slice(0,3),[0,anchor,last]);
  f.api.rebindEquivalentArea(last,target);
  assert.equal(source.field114,2);
  assert.equal(anchor.execution.field3b74,1);
  assert.deepEqual(f.slots(target).slice(0,2),[moved,last]);
});
