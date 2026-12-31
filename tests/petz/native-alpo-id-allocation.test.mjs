import {NATIVE_CURSOR_TABLES} from '../../web/petz/native-cursor-construction.js';
import {NATIVE_HART_TABLES} from '../../web/petz/native-hart-construction.js';
import test from "node:test";
import assert from "node:assert/strict";
import {authoredChildBinding, breedFilesAvailable, originalBreedBytes} from './admitted-breed-fixture.mjs';
import {createNativeBreedStartupValues, NATIVE_BREED_STARTUP_EVIDENCE} from '../../web/petz/native-breed-startup-values.js';
import { createNativeAlpoIdAllocation } from "../../web/petz/native-alpo-id-allocation.js";
import { createNativeActorStorage } from "../../web/petz/native-actor-storage.js";
import { allocateNativeAutomaticBytes, createNativeRuntimeMemory, nativeRuntimePointerSlots } from "../../web/shared/native-runtime-memory.js";

const actor = (id, unavailable = 0) => ({
  execution: { field0: { address: 0x5b7e28 }, field3694: id, flag1c8: unavailable },
});

test("shared byte heap snapshots preserve actor pointers and free exact raw owners", () => {
  const memory = createNativeRuntimeMemory({ allocateBytes: size => new Uint8Array(size).fill(0xa5) });
  const registryRaw = memory.hostServices.allocateNativePetConstruction(12), targets = [actor(103), actor(100), actor(102)];
  targets.forEach((value, index) => memory.writePointer(registryRaw, index * 4, value));
  const registry = { actors: registryRaw, count: 3, minimumId: 100 }, frees = [];
  const world = { ...memory.hostServices,
    getAlpoInitializationRegistry: () => registry,
    getReservedAlpoInitializationIds: () => ({ entries: [{ field0: 101 }], count: 1 }),
    freeNativePetConstruction(raw) {
      assert.ok(raw instanceof Uint8Array); frees.push(raw); memory.hostServices.freeNativePetConstruction(raw);
    },
  };
  assert.equal(createNativeAlpoIdAllocation(actor(500), world).getUniqueId(100), 104);
  assert.deepEqual(frees.map(raw => raw.byteLength), [0, 12]);
  assert.equal(memory.diagnostics().heapAllocations, 1);
  assert.equal(memory.readPointer(registryRaw, 4), targets[1]);
  memory.hostServices.freeNativePetConstruction(registryRaw);
});
function fixture(actors = [], ids = []) {
  const registry = { actors, count: actors.length, minimumId: 100 };
  const reserved = { entries: ids.map(field0 => ({ field0 })), count: ids.length };
  const events = [], allocations = [], owner = actor(500);
  const world = {
    allocateNativePetConstruction(bytes) {
      const backing = new Array(bytes / 4); allocations.push(backing); events.push(["allocate", bytes]); return backing;
    },
    freeNativePetConstruction(backing) { events.push(["free", backing]); },
    getAlpoInitializationRegistry(received) { assert.equal(received, owner); return registry; },
    getReservedAlpoInitializationIds(received) { assert.equal(received, owner); return reserved; },
  };
  return { registry, reserved, events, allocations, world, api: createNativeAlpoIdAllocation(owner, world) };
}
test("empty registries retain the zero allocation and return the original WORD", () => {
  const f = fixture();
  assert.equal(f.api.getUniqueId(65535), -1);
  assert.deepEqual(f.events, [["allocate", 0], ["free", f.allocations[0]]]);
});
test("initial zero registry count returns before a second count or backing read", () => {
  const f = fixture();
  let reads = 0;
  Object.defineProperty(f.registry, "count", { get() {
    if (++reads > 1) assert.fail("native empty snapshot does not reload count");
    return 0;
  } });
  Object.defineProperty(f.registry, "actors", { get() { assert.fail("empty registry backing is not read"); } });
  assert.equal(f.api.getUniqueId(100), 100); assert.equal(reads, 1);
});
test("unsorted actor/reserved collisions require repeated scans rather than one pass", () => {
  const f = fixture([actor(103), actor(100), actor(102)], [104, 101, 105]);
  assert.equal(f.api.getUniqueId(100), 106);
  assert.deepEqual(f.events.filter(([kind]) => kind === "allocate"), [["allocate", 0], ["allocate", 12]]);
  assert.equal(f.allocations[1][0], f.registry.actors[0], "snapshot stores actual actors, not ID copies");
  assert.deepEqual(f.events.filter(([kind]) => kind === "free").map(([,value]) => value), f.allocations);
});
test("null and unavailable actors are screened out but reserved IDs are always scanned", () => {
  const f = fixture([null, 0, actor(100, 255), actor(101)], [100]);
  assert.equal(f.api.getUniqueId(100), 102);
  assert.equal(f.allocations[1][0], f.registry.actors[3]);
  assert.equal(f.allocations[1][1], undefined);
});
test("WORD rollover preserves low-sixteen-bit comparisons and signed return", () => {
  const f = fixture([actor(-2), actor(-1)], [0]);
  assert.equal(f.api.getUniqueId(65534), 1);
  const g = fixture([actor(32767)]);
  assert.equal(g.api.getUniqueId(32767), -32768);
});
test("footstep ID search bounds its occupancy storage and reads wrapped actor IDs in order", () => {
  const start = 65520;
  for (const [count, offset, expectedWords] of [[32, 0, []], [351, 0, [11]], [351, 500, []]]) {
    const reads = [], sizes = [];
    const actors = Array.from({ length: count }, (_, i) => {
      const target = actor(0);
      Object.defineProperty(target.execution, "field3694", { get() {
        reads.push(i);
        return (start + offset + count - 1 - i) & 65535;
      } });
      return target;
    });
    const f = fixture(actors), original = globalThis.Uint32Array;
    let id;
    try {
      globalThis.Uint32Array = new Proxy(original, { construct(type, args) {
        sizes.push(args[0]);
        return Reflect.construct(type, args);
      } });
      id = f.api.getUniqueId(start);
    } finally {
      globalThis.Uint32Array = original;
    }
    assert.equal(id, ((start + (offset ? 0 : count)) << 16) >> 16);
    assert.deepEqual(reads, actors.map((_, i) => i));
    assert.deepEqual(sizes, expectedWords);
  }
});
test("unknown actor virtuals require synchronous explicit screening", () => {
  const target = actor(100); target.execution.field0 = { address: 7 };
  const f = fixture([target]);
  assert.throws(() => f.api.getUniqueId(100), /isAlpoRegistryActorUnavailable/);
  f.world.isAlpoRegistryActorUnavailable = () => Promise.resolve(false);
  assert.throws(() => f.api.getUniqueId(100), /synchronous isAlpoRegistryActorUnavailable/);
  f.world.isAlpoRegistryActorUnavailable = (owner, value) => { assert.equal(value, target); return false; };
  assert.equal(f.api.getUniqueId(100), 101);
});
test("screening reloads the source array and count; reserve retains its captured source slot", () => {
  const f = fixture([actor(100)]);
  const first = actor(101), second = actor(102), replacement = actor(103);
  f.world.isAlpoRegistryActorUnavailable = (owner, target) => {
    if (target.execution.field3694 === 100) {
      f.registry.actors = [first, second]; f.registry.count = 2;
    }
    return false;
  };
  const allocate = f.world.allocateNativePetConstruction;
  f.world.allocateNativePetConstruction = bytes => {
    if (bytes === 8) {
      f.registry.actors[1] = replacement;
      f.registry.actors = [actor(200), actor(201)];
    }
    return allocate(bytes);
  };
  assert.equal(f.api.getUniqueId(101), 102);
  assert.deepEqual(f.allocations.at(-1), [first, replacement]);
  assert.deepEqual(f.events.filter(([kind]) => kind === "allocate"), [["allocate", 0], ["allocate", 4], ["allocate", 8]]);
});
test("actor pointer snapshot is stable while actor IDs remain live", () => {
  const target = actor(100), f = fixture([target]);
  f.world.getReservedAlpoInitializationIds = () => {
    target.execution.field3694 = 101; f.registry.actors = [actor(100)]; return f.reserved;
  };
  assert.equal(f.api.getUniqueId(100), 100);
});
test("browser footstep snapshots keep the screened pointers but observe later ID changes and releases", () => {
  const heap = createNativeRuntimeMemory({ allocateBytes: allocateNativeAutomaticBytes });
  const world = { ...heap.hostServices };
  const registry = { actors: heap.pointerWords(world.allocateNativePetConstruction(16)), count: 4 };
  world.getAlpoInitializationRegistry = () => registry;
  const actors = [100, 103, 300, 104].map((id, i) => {
    const target = createNativeActorStorage(heap, world.allocateNativePetConstruction(0x3c6c));
    target.execution.field0 = NATIVE_CURSOR_TABLES.root;
    target.execution.field3694 = id;
    target.execution.flag1c8 = Number(i === 1);
    registry.actors[i] = target;
    return target;
  });
  const before = heap.diagnostics().heapAllocations;
  const ids = createNativeAlpoIdAllocation(null, world);
  world.getReservedAlpoInitializationIds = () => {
    registry.actors[2] = actors[0];
    actors[2].execution.field3694 = 101;
    return { count: 1, entries: [{ field0: 102 }] };
  };
  assert.equal(ids.getUniqueId(100), 103);
  assert.equal(heap.diagnostics().heapAllocations, before);

  registry.actors[2] = actors[2];
  world.getReservedAlpoInitializationIds = () => {
    world.freeNativePetConstruction(heap.owner(actors[2]));
    return { count: 0, entries: [] };
  };
  assert.throws(() => ids.getUniqueId(100), /pointer to an allocation that has not been freed/);
});
test("a screening callback can replace the registry reader before the next actor is copied", () => {
  for (const skip of [0, 1]) for (const restore of [false, true]) {
    const heap = createNativeRuntimeMemory({ allocateBytes: allocateNativeAutomaticBytes });
    const world = { ...heap.hostServices };
    const raw = world.allocateNativePetConstruction(16);
    const registry = { actors: heap.pointerWords(raw), count: 4 };
    world.getAlpoInitializationRegistry = () => registry;
    world.getReservedAlpoInitializationIds = () => ({ count: 0, entries: [] });
    const actors = [100, 101, 103, 102].map((id, i) => {
      const actor = createNativeActorStorage(heap, world.allocateNativePetConstruction(0x3c6c));
      actor.execution.field0 = NATIVE_CURSOR_TABLES.root;
      actor.execution.field3694 = id;
      registry.actors[i] = actor;
      return actor;
    });
    const slots = nativeRuntimePointerSlots(raw), read = slots.read;
    let reads = 0;
    Object.defineProperty(actors[2].execution, 'flag1c8', { configurable: true, get() {
      if (restore) delete actors[2].execution.flag1c8;
      slots.read = offset => offset === 12 && ++reads === 2 ? actors[0] : read(offset);
      return skip;
    } });
    assert.equal(createNativeAlpoIdAllocation(null, world).getUniqueId(100), 102);
    assert.equal(reads, 2);
  }
});

test("footstep registry growth zeroes and copies saved pointers before live ID reads", () => {
  const first = actor(0), second = actor(200), f = fixture([first]), writes = [];
  f.world.isAlpoRegistryActorUnavailable = (_owner, target) => {
    if (target === first) {
      f.registry.actors.push(second);
      f.registry.count = 2;
    }
    return false;
  };
  const allocate = f.world.allocateNativePetConstruction;
  f.world.allocateNativePetConstruction = bytes => {
    const array = allocate(bytes);
    if (bytes !== 8) return array;
    return new Proxy(array, { set(target, key, value) {
      writes.push([key, value]);
      return Reflect.set(target, key, value);
    } });
  };
  Object.defineProperty(first.execution, "field3694", { get() {
    second.execution.field3694 = 100;
    return 101;
  } });
  assert.equal(f.api.getUniqueId(100), 102);
  assert.deepEqual(writes, [["0", 0], ["0", first], ["1", 0], ["1", second]]);
});
test("reserved count is captured once but backing is reloaded for every pass", () => {
  const f = fixture([], [100]);
  let reads = 0;
  Object.defineProperty(f.reserved, "entries", { get() {
    reads++; f.reserved.count = 0;
    return [{ field0: reads === 1 ? 100 : reads === 2 ? 101 : 200 }];
  } });
  assert.equal(f.api.getUniqueId(100), 102); assert.equal(reads, 3);
});
test("null snapshot allocation fails on reached append after freeing old allocation", () => {
  const f = fixture([actor(100)]), initial = {};
  f.world.allocateNativePetConstruction = bytes => bytes ? null : initial;
  assert.throws(() => f.api.getUniqueId(100), /allocated pointer/);
  assert.deepEqual(f.events, [["free", initial]]);
});
test("empty null allocation needs no free, and nonpositive counts do not dereference backing", () => {
  const f = fixture(); f.registry.actors = null; f.registry.count = -1;
  f.reserved.entries = null; f.reserved.count = -1;
  f.world.allocateNativePetConstruction = () => null;
  delete f.world.freeNativePetConstruction;
  assert.equal(f.api.getUniqueId(-32768), -32768);
});
test("missing reserved registry fails without fabricated empty storage or success cleanup", () => {
  const f = fixture([actor(100)]); delete f.world.getReservedAlpoInitializationIds;
  assert.throws(() => f.api.getUniqueId(100), /getReservedAlpoInitializationIds/);
  assert.equal(f.events.filter(([kind]) => kind === "free").length, 1);
});
test("exhausted WORD namespace reports the native nonterminating case explicitly", () => {
  const f = fixture([], Array.from({ length: 65536 }, (_, id) => id));
  assert.throws(() => f.api.getUniqueId(0), /namespace exhausted/);
  assert.equal(f.events.some(([kind]) => kind === "free"), false);
});

function checkBreedAndDoorScreening(binding){
  const targets=[actor(100),actor(101),actor(102)];
  targets[0].execution.field0=binding.vtable;targets[1].execution.field0={address:0x5b9e98};targets[2].execution.field0={address:0x5bad18};
  const f=fixture(targets);
  assert.equal(f.api.getUniqueId(100),103);
  targets[0].execution.flag1c8=1;
  assert.equal(f.api.getUniqueId(100),100);
  targets[0].execution.field0={...binding.vtable};
  assert.throws(()=>f.api.getUniqueId(100),/isAlpoRegistryActorUnavailable/);
}

test('an admitted breed and Adoption/Door screening use live native unavailable bytes', async()=>{
  const parent=NATIVE_BREED_STARTUP_EVIDENCE.find(row=>row.name==='Alley Cat.cat');
  checkBreedAndDoorScreening(await authoredChildBinding(parent));
});

test('canonical breed and Adoption/Door screening use live native unavailable bytes', {skip:!breedFilesAvailable}, async()=>{
  const bytes=originalBreedBytes('Alley Cat.cat');
  checkBreedAndDoorScreening(await createNativeBreedStartupValues({},bytes,{}));
});


test('canonical Hart participates in ID screening through live unavailable byte',()=>{
 const hart=actor(100);hart.execution.field0=NATIVE_HART_TABLES.root;
 const f=fixture([hart]);assert.equal(f.api.getUniqueId(100),101);
 hart.execution.flag1c8=1;assert.equal(f.api.getUniqueId(100),100);
 hart.execution.field0={module:{},rva:0x1bb3d8};
 assert.throws(()=>f.api.getUniqueId(100),/isAlpoRegistryActorUnavailable/);
});

test('canonical Cursor participates in ID screening without accepting forged root addresses',()=>{
 const cursor=actor(100);cursor.execution.field0=NATIVE_CURSOR_TABLES.root;const f=fixture([cursor]);assert.equal(f.api.getUniqueId(100),101);cursor.execution.flag1c8=1;assert.equal(f.api.getUniqueId(100),100);cursor.execution.field0={address:0x5b64c8};assert.throws(()=>f.api.getUniqueId(100),/isAlpoRegistryActorUnavailable/);
});

test('canonical Banner ID screening reads live unavailable flag',async()=>{const {NATIVE_BANNER_SPRITE_TABLES:T}=await import('../../web/petz/native-banner-sprite-construction.js');const banner=actor(100);banner.execution.field0=T.root;const f=fixture([banner]);assert.equal(f.api.getUniqueId(100),101);banner.execution.flag1c8=1;assert.equal(f.api.getUniqueId(100),100);banner.execution.field0={address:T.root.address};assert.throws(()=>f.api.getUniqueId(100),/isAlpoRegistryActorUnavailable/);});


test('availability classification captures the original single virtual table load',()=>{
 const target=actor(100),f=fixture([target]);let reads=0;
 Object.defineProperty(target.execution,'field0',{get(){reads++;return reads===1?{address:0x5b7e28}:{address:0x123456};}});
 assert.equal(f.api.getUniqueId(100),101);assert.equal(reads,1);
});


test('native snapshot reserve and screening failures unwind the live vector while host diagnostics retain it',()=>{
 for(const where of['initial','reserve','screen','host']){const memory=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),failure=where==='host'?Error('missing screening'):Object.assign(Error('native failure'),{nativeCode:31}),frees=[],targets=Array.from({length:21},(_,i)=>actor(i));const world={...memory.hostServices,getAlpoInitializationRegistry:()=>({actors:targets,count:21}),getReservedAlpoInitializationIds:()=>({entries:[],count:0}),allocateNativePetConstruction(n){if((where==='initial'&&n===0)||(where==='reserve'&&n===84))throw failure;return memory.hostServices.allocateNativePetConstruction(n);},freeNativePetConstruction(p){frees.push(p.length);memory.hostServices.freeNativePetConstruction(p);},isAlpoRegistryActorUnavailable(){if(where==='screen'||where==='host')throw failure;return false;}};assert.throws(()=>createNativeAlpoIdAllocation(actor(500),world).getUniqueId(100),e=>e===failure);assert.deepEqual(frees,where==='initial'?[]:where==='reserve'?[0]:where==='screen'?[0,84]:[0]);assert.equal(memory.diagnostics().heapAllocations,where==='host'?1:0);}
});

test('Editor outlines participate in ID screening through the shared GetShouldIBeDeleted body (Editor.env import 4883)',async()=>{
 const {nativeEditorOutlineTables}=await import('../../web/petz/native-editor-outline.js'),tables=nativeEditorOutlineTables({container:'Area/Editor.env',sha256:'7b0584743d79996b72d035d32c6709caa25522cc533efd23267b2387a0c7c7ba'});
 for(const kind of['outline','horizon','above','mousehole']){const hole=actor(100);hole.execution.field0=tables[kind].root;const f=fixture([hole]);assert.equal(f.api.getUniqueId(100),101);hole.execution.flag1c8=1;assert.equal(f.api.getUniqueId(100),100);}
 const forged=actor(100);forged.execution.field0={module:{},rva:0x1ede4};assert.throws(()=>fixture([forged]).api.getUniqueId(100),/isAlpoRegistryActorUnavailable/);
});
