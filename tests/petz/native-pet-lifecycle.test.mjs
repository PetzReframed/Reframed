import test from "node:test";
import assert from "node:assert/strict";
import { createNativePetLifecycle } from "../../web/petz/native-pet-lifecycle.js";
import { createNativePetUpdate } from "../../web/petz/native-pet-update.js";
import { createNativeRuntimeMemory } from '../../web/shared/native-runtime-memory.js';
import { prepareNativePetzInfoStorage } from '../../web/petz/native-petz-info-storage.js';
import {createNativeActorStorage,createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';
import {createNativeAreaStorage} from '../../web/petz/native-area-construction.js';
import {nativeOberonSceneReferences,createNativeOberonStorage,NATIVE_OBERON_REFERENCE_VTABLE} from '../../web/petz/native-oberon-construction.js';
import {createNativeGenomeStartup} from '../../web/petz/native-genome-startup.js';
import {createNativePetIdentityInfo} from '../../web/petz/native-pet-identity-info.js';
import {createNativeLnzObjectConstruction} from '../../web/petz/native-lnz-object-construction.js';
import {createNativeReferenceLink,NATIVE_PETZ_INFO_REFERENCE_LINK_VTABLE} from '../../web/petz/native-reference-link.js';
import {nativeLoadInfoRows} from '../../web/petz/native-breed-load-info.js';
import {nativePetzInfoTraits} from '../../web/petz/native-petz-info-storage.js';
import {createBrowserUuidPlatform} from '../../web/petz/browser-uuid-platform.js';

function sharedNurseryFixture(){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),world={...heap.hostServices},a=world.allocateNativePetConstruction,actor=createNativeActorStorage(heap,a(0x4be4),'pet'),info=prepareNativePetzInfoStorage(heap,a(0x5bc88));
 actor.execution.field4b64=info;info.flag5bbb0=1;info.field5bb90=a(4);info.field5bb98=0;actor.execution.field4bd0=0;
 const manager=createNativeOberonStorage(heap,a(0x64)),areaRaw=a(0xaf4),area=createNativeAreaStorage(heap,areaRaw),head=area.fieldae8;
 area.field32a.set(new TextEncoder().encode('Nursery\0'));area.field4={field4:0xae4};head.field4=head.field8=head;
 for(const r of[manager.field4,manager.field14]){r.field0=NATIVE_OBERON_REFERENCE_VTABLE;r.field4=r.field8=r;r.fieldc=null;}
 manager.field34=a(16);manager.field38=manager.field3c=1;const row=nativeOberonSceneReferences(manager.field34)[0];row.field0=NATIVE_OBERON_REFERENCE_VTABLE;row.field4=row.field8=row;row.fieldc=area;
 const shell={field378:0,flag19:1};Object.assign(world,{global66a810:manager,getScriptCallbackGlobals:()=>shell,getPettingGoalTime:()=>172800});
 return{heap,world,a,actor,info,manager,area,head,shell,api:createNativePetLifecycle(actor,world)};
}
test('raw-first base and interior Nursery addresses enter actual pending-reference assignment',()=>{for(const offset of[0,32]){const f=sharedNurseryFixture(),owner=f.a(0xaf4+offset),raw=f.heap.bytes(owner,offset,0xaf4);raw.set(f.heap.bytes(f.area));f.heap.token(raw);f.heap.writePointer(owner,offset+4,{field4:0xae4});const v=createNativeHeapRecordViews(f.heap,owner);for(const n of[0,4,8])v.pointers.add(offset+0xae8+n);const head=v.record(offset+0xae8,12);head.field4=head.field8=head;nativeOberonSceneReferences(f.manager.field34)[0].fieldc=raw;f.api.updatePetLifecycle();assert.equal(f.actor.execution.field4bd0,1);assert.equal(f.manager.field14.fieldc,raw);assert.equal(head.field4,f.manager.field14);assert.equal(head.field8,f.manager.field14);assert.equal(f.manager.field14.field4,head);assert.equal(f.manager.field14.field8,head);}});
test('shared lifecycle resolves actual Oberon reference storage and ANSI Area name with real scene assignment',()=>{const f=sharedNurseryFixture(),active=f.manager.field4;f.api.updatePetLifecycle();assert.equal(f.actor.execution.field4bd0,1);assert.equal(f.shell.flag19,0);assert.equal(f.manager.field4,active);assert.equal(active.fieldc,null);assert.equal(f.manager.field14.fieldc,f.area);assert.equal(f.head.field4,f.manager.field14);assert.equal(f.head.field8,f.manager.field14);});
test('shared translated Nursery uses pointer-backed strings and case-sensitive scene equality',()=>{const f=sharedNurseryFixture(),string=value=>{const b=f.a(value.length+1);b.set(new TextEncoder().encode(value));return b;};f.shell.field378=1;f.shell.field380=f.a(4);f.shell.field374=f.a(4);f.heap.writePointer(f.shell.field380,0,string('NURSERY'));f.heap.writePointer(f.shell.field374,0,string('Nurserie'));f.area.field32a.fill(0);f.area.field32a.set(new TextEncoder().encode('Nurserie'));let calls=0;f.world.comparePetLifecycleSceneNames=(actor,left,right)=>{assert.equal(actor,f.actor);assert.equal(left,'Nursery');assert.equal(right,'NURSERY');calls++;return left.toLowerCase()===right.toLowerCase()?0:1;};f.api.updatePetLifecycle();assert.equal(calls,2);assert.equal(f.manager.field14.fieldc,f.area);f.actor.execution.field4bd0=0;f.shell.flag19=1;f.area.field32a[0]=110;f.api.updatePetLifecycle();assert.equal(f.actor.execution.field4bd0,0);assert.equal(f.shell.flag19,1);});
test('canonical raw and typed views of current Nursery compare as one native scene address',()=>{const f=sharedNurseryFixture(),raw=f.heap.bytes(f.area);f.world.global66a810={field4:{fieldc:raw},field14:f.manager.field14,field34:[{fieldc:f.area}],field38:1};f.api.updatePetLifecycle();assert.equal(f.actor.execution.field4bd0,0);assert.equal(f.shell.flag19,1);assert.equal(f.manager.field14.fieldc,null);});
test('shared scene assignment callback overrides native default without extra reference mutation',()=>{const f=sharedNurseryFixture(),error={nativeCode:55};f.world.assignPetLifecycleSceneReference=function(owner,reference,scene){assert.equal(this,f.world);assert.equal(owner,f.actor);assert.equal(reference,f.manager.field14);assert.equal(scene,f.area);throw error;};assert.throws(()=>f.api.updatePetLifecycle(),e=>e===error);assert.equal(f.manager.field14.fieldc,null);assert.equal(f.head.field4,f.head);assert.equal(f.actor.execution.field4bd0,0);});

function fixture() {
  const events = [];
  const data = { flag5bbb0: 1, field5bb90: 0, field5bb94: {}, field5bb98: 0,
    flag5bb9c: 1, field5bb8c: 1, field5bc10: null, field9b0: {} };
  const actor = { execution: { field4b64: data, field4bd0: 0, flag4bcd: 1, field3694: 65535 } };
  const nursery = { field32a: "Nursery" }, previous = { field32a: "Back Yard" };
  const manager = { field4: { fieldc: previous }, field14: { fieldc: previous },
    field34: [{ fieldc: null }, { fieldc: nursery }], field38: 2 };
  const shell = { flag19: 1, field30: 1, field274: 1, field540: {}, field378: 0 };
  const globals = {};
  const children = Array.from({ length: 3 }, (_, index) => ({ execution: {
    field3694: index + 100, field4b64: {}, flag4918: 7, flag4917: 0, flag3ea1: 1, flag3e0c: 1,
  } }));
  const world = { global66a810: manager };
  function service(name, implementation) {
    world[name] = function (owner, ...args) {
      assert.equal(this, world);
      assert.equal(owner, actor);
      events.push([name, ...args]);
      return implementation?.(...args);
    };
  }
  service("getScriptCallbackGlobals", () => shell);
  service("getPetLifecycleGlobals", () => globals);
  service("getPettingGoalTime", () => 172800);
  service("assignPetLifecycleSceneReference", (reference, scene) => { reference.fieldc = scene; });
  service("getMyAdoptedPetIndex", active => { assert.equal(active, 1); return 7; });
  service("createPetLifecycleChild", index => children[index]);
  service("setPetLifecycleBrainValue", (brain, offset, value) => {
    assert.equal(brain, data.field9b0); brain[`field${offset.toString(16)}`] = value;
  });
  service("nextRandom", () => 32767);
  service("positionPetLifecycleChild", (child, output, x, y) => { output.x = x; output.y = y; });
  service("getPetLifecycleChildIndex", (child, active) => {
    assert.equal(active, 1); return child.execution.field3694;
  });
  service("isPetUpdateNoticeQueued", () => false);
  service("postPetUpdateMessage");
  service("queuePetUpdateNotice");
  service("restorePetLifecycleChildren");
  service("comparePetLifecycleSceneNames", (a, b) => a.toLowerCase() === b.toLowerCase() ? 0 : 1);
  return { actor, data, state: actor.execution, shell, globals, children, world, manager, nursery,
    events, service, api: createNativePetLifecycle(actor, world) };
}
const names = f => f.events.map(event => event[0]);

test('live PetzInfo pregnancy Genome pointer tests null and allocated ownership without integer coercion', () => {
  const f = fixture(), memory = createNativeRuntimeMemory({ allocateBytes: n => new Uint8Array(n) });
  const info = prepareNativePetzInfoStorage(memory, memory.hostServices.allocateNativePetConstruction(0x5bc88));
  f.state.field4b64 = info; info.flag5bbb0 = 1;
  assert.equal(info.field5bb90, null);
  f.api.updatePetLifecycle(); assert.deepEqual(f.events, []);
  const genome = memory.hostServices.allocateNativePetConstruction(16); info.field5bb90 = genome;
  f.service('getPettingGoalTime', () => 1);
  f.api.updatePetLifecycle();
  assert.deepEqual(names(f), ['getPettingGoalTime']); assert.equal(info.field5bb90, genome);
});

test("inactive and terminal phase gates do not invent backing or access any services", () => {
  const actor = { execution: { field4b64: { flag5bbb0: 0 } } };
  createNativePetLifecycle(actor, {}).updatePetLifecycle();
  actor.execution.field4b64.flag5bbb0 = 1;
  actor.execution.field4bd0 = -1;
  createNativePetLifecycle(actor, {}).updatePetLifecycle();
  delete actor.execution.field4bd0;
  assert.throws(() => createNativePetLifecycle(actor, {}).updatePetLifecycle(), /lifecycle phase/);
});

test("due birth queues a Nursery request without replacing active/reference identity", () => {
  const f = fixture(), active = f.manager.field4, pending = f.manager.field14;
  f.data.field5bb90 = 1;
  f.service("assignPetLifecycleSceneReference", (reference, scene) => {
    assert.equal(f.shell.flag19, 0); assert.equal(f.state.field4bd0, 0);
    assert.equal(reference, pending); assert.equal(scene, f.nursery);
    reference.fieldc = scene;
  });
  f.api.updatePetLifecycle();
  assert.equal(f.state.field4bd0, 1);
  assert.equal(f.manager.field4, active); assert.equal(f.manager.field14, pending);
  assert.notEqual(active.fieldc, f.nursery); assert.equal(pending.fieldc, f.nursery);
  assert.deepEqual(names(f), ["getPettingGoalTime", "getScriptCallbackGlobals",
    "getScriptCallbackGlobals", "getScriptCallbackGlobals", "assignPetLifecycleSceneReference"]);
});

test("time helper uses live signed time_t, two days inclusive, truncation and wrapped DWORD difference", () => {
  for (const [now, then, due] of [[172799, 0, false], [172800, 0, true],
    [172801, 0, true], [0, 172800, false], [2147483647, -2147483648, false],
    [(2147400000 + 172800) | 0, 2147400000, true]]) {
    const f = fixture();
    f.data.field5bb90 = 1;
    f.service("getPettingGoalTime", () => { f.data.field5bb98 = then; return now; });
    f.api.updatePetLifecycle();
    assert.equal(f.state.field4bd0, due ? 1 : 0);
  }
});

test("birth already in Nursery falls through to restore rather than forcing delivery", () => {
  const f = fixture();
  f.data.field5bb90 = 1;
  f.manager.field4.fieldc = f.nursery;
  f.api.updatePetLifecycle(); assert.equal(f.state.field4bd0, 0);
  f.data.field5bc10 = {};
  f.api.updatePetLifecycle();
  assert.equal(names(f).includes("restorePetLifecycleChildren"), true);
  assert.equal(names(f).includes("assignPetLifecycleSceneReference"), false);
  assert.equal(f.state.field4bd0, -1); assert.equal(f.shell.flag19, 1);
});

test("phase two blocks restore but does not block overdue birth requests", () => {
  const f = fixture();
  f.state.field4bd0 = 2; f.data.field5bc10 = {};
  f.api.updatePetLifecycle(); assert.deepEqual(f.events, []);
  f.data.field5bb90 = 1;
  f.api.updatePetLifecycle(); assert.equal(f.state.field4bd0, 1);
});

test("restoration runs before requesting the Nursery when dependent young remain, then terminates", () => {
  const f = fixture();
  f.data.field5bc10 = {};
  f.service("restorePetLifecycleChildren", () => {
    assert.notEqual(f.manager.field14.fieldc, f.nursery);
    assert.notEqual(f.manager.field4.fieldc, f.nursery);
    assert.equal(f.state.field4bd0, 0);
  });
  f.api.updatePetLifecycle();
  assert.equal(f.manager.field14.fieldc, f.nursery);
  assert.equal(f.shell.flag19, 0);
  assert.equal(f.state.field4bd0, -1);
  assert.equal(names(f)[0], "restorePetLifecycleChildren");
  assert.equal(names(f).at(-1), "assignPetLifecycleSceneReference");
  assert.equal(f.data.field5bb94 !== null, true);
});

// Port addition: the indoor home rooms hold a parent and its young, so the game stays there and the young come out.
// The other rooms send the game to the Nursery as the original does everywhere.
test("a parent in a room for young pets brings its young out there, anywhere else the game goes to the Nursery", () => {
  for (const [room, stays] of [["Family Room", true], ["Kitchen", true], ["Salon", true], ["Clothes Closet", true], ["Toy Closet", true],
    ["Back Yard", false], ["Playpen", false], ["Fantasy Castle", false], ["Haunted Mansion", false], ["Beach", false], ["", false]]) {
    const f = fixture();
    f.manager.field4.fieldc.field32a = room;
    f.data.field5bc10 = {};
    f.service("restorePetLifecycleChildren", () => {});
    f.api.updatePetLifecycle();
    assert.equal(f.state.field4bd0, -1, room);
    assert.equal(names(f)[0], "restorePetLifecycleChildren", room);
    assert.equal(names(f).includes("assignPetLifecycleSceneReference"), !stays, room);
    assert.equal(f.shell.flag19, stays ? 1 : 0, room);
  }
});

test("a parent called in another room does not request the Nursery when its children grow up and leave the parent file", () => {
  for (const room of ["Back Yard", "Playpen", "Fantasy Castle", "Haunted Mansion", "Beach", "Family Room", "Kitchen", ""]) {
    const f = fixture();
    f.manager.field4.fieldc.field32a = room;
    f.data.field5bc10 = {};
    f.service("restorePetLifecycleChildren", () => {
      f.data.field5bc10 = null;
      f.state.flag1c8 = 1;
    });
    f.api.updatePetLifecycle();
    assert.equal(f.state.field4bd0, -1, room);
    assert.equal(names(f).includes("assignPetLifecycleSceneReference"), false, room);
    assert.equal(f.manager.field14.fieldc, f.manager.field4.fieldc, room);
    assert.equal(f.shell.flag19, 1, room);
  }
  const split = fixture();
  split.manager.field4.fieldc.field32a = "Back Yard";
  split.data.field5bc10 = {};
  split.service("restorePetLifecycleChildren", () => { split.state.flag1c8 = 1; });
  split.api.updatePetLifecycle();
  assert.equal(names(split).includes("assignPetLifecycleSceneReference"), false);
  assert.equal(split.shell.flag19, 1);
});

test("composed restoration in Back Yard detaches and retires grown children without requesting the Nursery", () => {
  const f = sharedNurseryFixture(), { heap, world, a: alloc, actor: mother, info: motherInfo, manager, area: nursery, shell } = f;
  Object.assign(world, createBrowserUuidPlatform().hostServices);
  const backYard = createNativeAreaStorage(heap, alloc(0xaf4));
  backYard.field32a.set(new TextEncoder().encode("Back Yard\0"));
  backYard.field4 = { field4: 0xae4 };
  backYard.fieldae8.field4 = backYard.fieldae8.field8 = backYard.fieldae8;
  manager.field34 = alloc(32); manager.field38 = manager.field3c = 2;
  const scenes = nativeOberonSceneReferences(manager.field34);
  for (const [i, room] of [[0, backYard], [1, nursery]]) {
    scenes[i].field0 = NATIVE_OBERON_REFERENCE_VTABLE;
    scenes[i].field4 = scenes[i].field8 = scenes[i];
    scenes[i].fieldc = room;
  }
  world.assignWorldSceneReference = undefined;
  createNativePetLifecycle(mother, world);
  manager.field4.fieldc = backYard;
  manager.field14.fieldc = backYard;
  motherInfo.field5bb90 = null;
  motherInfo.field5bb8c = 2;
  mother.execution.field0 = { address: 0x5b7e28 };
  mother.execution.field3694 = 3001;
  const bystander = createNativeActorStorage(heap, alloc(0x4be4), "pet");
  bystander.execution.field0 = { address: 0x5b7e28 };
  bystander.execution.field3694 = 3099;
  const links = createNativeReferenceLink(world), globals = {}, notices = [], removals = [];
  const childInfos = [0, 1].map(i => {
    const ci = prepareNativePetzInfoStorage(heap, alloc(0x5bc88)), traitsRaw = alloc(396), traits = nativePetzInfoTraits(traitsRaw), ancestry = createNativePetIdentityInfo(world).constructAncestry(alloc(0x34));
    ci.field9b0.field0 = traitsRaw;
    for (const t of traits) { t.field0 = { address: 0x5a95bc }; t.field4 = 50; t.field1c = 1; }
    traits[8].field4 = 12;
    ci.flag5bbb0 = 1; ci.flag5bbb2 = 1; ci.field5bbb4 = ancestry;
    ci.field1408.field0 = NATIVE_PETZ_INFO_REFERENCE_LINK_VTABLE; ci.field1408.field4 = ci.field1408.field8 = ci.field1408;
    ancestry.field1c.fill(i + 1);
    const slot = motherInfo[`field${(0x5bc04 + i * 16).toString(16)}`];
    slot.field0 = NATIVE_PETZ_INFO_REFERENCE_LINK_VTABLE; slot.field4 = slot.field8 = slot;
    slot.fieldc = ci; links.link(slot, ci.field1408);
    return ci;
  });
  const childActors = [0, 1].map(i => {
    const child = createNativeActorStorage(heap, alloc(0x4be4), "pet");
    child.execution.field0 = { address: 0x5b7e28 };
    child.execution.field3694 = 3010 + i;
    child.execution.field4902 = -1;
    child.execution.field4b58.field0 = NATIVE_PETZ_INFO_REFERENCE_LINK_VTABLE;
    child.execution.field4b58.field4 = child.execution.field4b58.field8 = child.execution.field4b58;
    return child;
  });
  world.global66aa04 = 3;
  world.global66aa00 = alloc(3 * 0x430);
  world.global66aa10 = alloc(3 * 16);
  const rows = nativeLoadInfoRows(world.global66aa00);
  heap.writePointer(world.global66aa10, 12, motherInfo);
  for (let i = 0; i < 2; i++) {
    rows[i + 1].field308 = i;
    rows[i + 1].field320.set(heap.bytes(childInfos[i].field5bbb4, 0x1c, 16));
    heap.writePointer(world.global66aa10, (i + 1) * 16 + 12, childInfos[i]);
  }
  Object.assign(world, {
    getNativePetChildRestorationStackBytes: (_a, n) => new Uint8Array(n),
    getPetLifecycleGlobals: () => globals,
    loadNativeChildDownload463600: (_k, _p, selector) => childActors[selector],
    prepareNativePetsForSave4d9f00: () => {},
    isPetUpdateNoticeQueued: () => true,
    queuePetUpdateNotice: (_a, r) => notices.push([r.field0, r.field8]),
    invokeNativeChildRestorationVirtual: (a, _t, slot, ...args) => {
      if (slot === 0x8fc) return a === mother ? 0 : 1 + childActors.indexOf(a);
      if (slot === 0x6c) { a.execution.flag1c8 = args[0]; removals.push(a); }
    },
  });
  f.api.updatePetLifecycle();
  assert.equal(motherInfo.field5bc10, null);
  assert.equal(motherInfo.field5bc20, null);
  assert.deepEqual(childInfos.map(c => c.flag5bbb2), [0, 0]);
  assert.equal(mother.execution.flag1c8, 1);
  assert.deepEqual(childActors.map(c => c.execution.flag1c8), [1, 1]);
  assert.equal(bystander.execution.flag1c8, 0);
  assert.deepEqual(removals, [mother, childActors[0], mother, childActors[1]]);
  assert.deepEqual(notices, [[11, 0]]);
  assert.equal(manager.field4.fieldc, backYard);
  assert.equal(manager.field14.fieldc, backYard);
  assert.equal(shell.flag19, 1);
  assert.equal(mother.execution.field4bd0, -1);
});

// Affinity Goals' maleLitter (port addition, petz/pets/affinity.md): 4d1270 returns at once for a male. The port goes on
// for a male that carries a litter or keeps one, whatever the rule's box says now, so his litter is born and his young
// are restored as a female's are; any other male is passed over as in the original.
test("a male that carries a litter or keeps one goes through the birth and the restoring as a female does; any other male is passed over", () => {
  const due = fixture(); due.data.flag5bbb0 = 0; due.data.field5bb90 = 1;
  due.api.updatePetLifecycle(); assert.equal(due.state.field4bd0, 1, "his birth is due: a Nursery request");
  const kept = fixture(); kept.data.flag5bbb0 = 0; kept.data.field5bc10 = {};
  kept.api.updatePetLifecycle(); assert.equal(names(kept)[0], "restorePetLifecycleChildren"); assert.equal(names(kept).at(-1), "assignPetLifecycleSceneReference"); assert.equal(kept.state.field4bd0, -1);
  const other = fixture(); other.data.flag5bbb0 = 0;
  other.api.updatePetLifecycle(); assert.deepEqual(other.events, []); assert.equal(other.state.field4bd0, 0);
});

test("scene translation is case-insensitive but registry lookup is case-sensitive and NULL is real", () => {
  const f = fixture();
  f.data.field5bb90 = 1;
  Object.assign(f.shell, { field378: 2, field380: ["Elsewhere", "NURSERY"], field374: ["ignored", "Kinderzimmer"] });
  f.nursery.field32a = "Kinderzimmer\0\u2603";
  f.api.updatePetLifecycle();
  assert.equal(f.manager.field14.fieldc, f.nursery);
  assert.equal(names(f).filter(n => n === "comparePetLifecycleSceneNames").length, 4);
  f.state.field4bd0 = 0; f.nursery.field32a = "kinderzimmer";
  f.api.updatePetLifecycle();
  assert.equal(f.manager.field14.fieldc, null);
  f.state.field4bd0 = 0; f.manager.field4.fieldc = null;
  f.events.length = 0;
  f.api.updatePetLifecycle();
  assert.equal(f.state.field4bd0, 0);
  assert.equal(names(f).includes("assignPetLifecycleSceneReference"), false);
});

test("request performs a fresh scene search after shell flag mutation and skips equal references", () => {
  const f = fixture();
  f.data.field5bb90 = 1;
  let reads = 0;
  f.service("getScriptCallbackGlobals", () => {
    if (++reads === 3) f.manager.field34[1].fieldc = null;
    return f.shell;
  });
  f.manager.field14.fieldc = null;
  f.api.updatePetLifecycle();
  assert.equal(reads, 3);
  assert.equal(names(f).includes("assignPetLifecycleSceneReference"), false);
  assert.equal(f.state.field4bd0, 1);
});

for (const queued of [false, true]) {
  test(`delivery preserves child effects, singleton slots and ${queued ? "queue" : "PostMessage"} order`, () => {
    const f = fixture();
    f.state.field4bd0 = 1;
    f.service("isPetUpdateNoticeQueued", () => queued);
    f.service("getPetLifecycleChildIndex", child => {
      assert.equal(child.execution.flag4918, 1);
      assert.equal(child.execution.flag4917, 1);
      assert.equal(child.execution.field4b64.flag5bbb2, 1);
      return 100;
    });
    const data = f.data, brain = data.field9b0, child = f.children[0];
    f.api.updatePetLifecycle();
    assert.equal(f.state.field4b64, data); assert.equal(data.field9b0, brain);
    assert.deepEqual(f.globals, { field178: 7, field17c: 100, field180: -1, field184: -1, field188: -1 });
    assert.deepEqual([f.state.field4900, child.execution.field4902], [100, 65535]);
    assert.deepEqual([brain.field0, brain.field58], [20, 50]);
    assert.deepEqual([child.execution.flag3ea1, child.execution.flag3e0c], [0, 0]);
    assert.deepEqual([data.field5bb90, data.field5bb94, data.field5bb98, data.flag5bb9c,
      f.state.flag4bcd, f.state.field4bd0], [0, null, 0, 0, 0, -1]);
    assert.equal(names(f).includes("nextRandom"), false);
    const start = names(f).indexOf("createPetLifecycleChild");
    assert.deepEqual(names(f).slice(start, start + 7), ["createPetLifecycleChild",
      "setPetLifecycleBrainValue", "setPetLifecycleBrainValue", "getScriptCallbackGlobals",
      "getScriptCallbackGlobals", "getPetLifecycleChildIndex", "getPetLifecycleGlobals"]);
    if (queued) assert.deepEqual(f.events.at(-1), ["queuePetUpdateNotice", { field0: 10, field8: 100 }]);
    else assert.deepEqual(f.events.at(-1), ["postPetUpdateMessage", f.shell.field540, 0x863, 0x84a50000, 100]);
  });
}

test("delivery resets five slots with five live singleton reads and rereads brain after setter", () => {
  const f = fixture(), singletonRecords = Array.from({ length: 6 }, () => ({})), nextBrain = {};
  f.state.field4bd0 = 1;
  let count = 0;
  f.service("getPetLifecycleGlobals", () => singletonRecords[Math.min(count++, 5)]);
  f.service("setPetLifecycleBrainValue", (brain, offset, value) => {
    assert.equal(f.children[0].execution.flag4918, 0);
    if (offset === 0) { assert.equal(value, 20); f.data.field9b0 = nextBrain; }
    else { assert.equal(brain, nextBrain); assert.equal(value, 50); }
  });
  f.api.updatePetLifecycle();
  for (let index = 0; index < 5; index++) {
    assert.deepEqual(singletonRecords[index], { [`field${(0x178 + index * 4).toString(16)}`]: -1 });
  }
  assert.deepEqual(singletonRecords[5], { field178: 7, field17c: 100 });
});

test("later children consume one shared raw rand and use shifted/modulo coordinates", () => {
  const f = fixture();
  Object.assign(f.data, { field5bb8c: 3, field5bc20: {}, field5bc30: null });
  f.state.field4bd0 = 1;
  f.service("positionPetLifecycleChild", (child, output, x, y) => {
    assert.equal(child, f.children[2]); assert.deepEqual(output, {});
    assert.deepEqual([x, y], [741, 500]);
    assert.equal(child.execution.flag4918, 0);
    assert.equal(child.execution.flag4917, 0);
  });
  f.api.updatePetLifecycle();
  assert.deepEqual(f.events.filter(e => e[0] === "createPetLifecycleChild").map(e => e[1]), [0, 2]);
  assert.equal(f.globals.field180, -1); assert.equal(f.globals.field184, 102);
  assert.equal(f.events.at(-1)[4], 102);
  assert.equal(names(f).filter(n => n === "nextRandom").length, 1);
});

test("child count is live; an occupied last slot retains previous ESI for notice", () => {
  const f = fixture();
  f.state.field4bd0 = 1;
  f.service("createPetLifecycleChild", () => {
    f.data.field5bb8c = 2; f.data.field5bc20 = {};
    return f.children[0];
  });
  f.api.updatePetLifecycle();
  assert.equal(f.globals.field180, -1);
  assert.equal(f.events.at(-1)[4], 100);
});

test("zero children and last NULL creation preserve native invalid-ESI failure after phase three", () => {
  for (const count of [0, 2]) {
    const f = fixture();
    f.state.field4bd0 = 1;
    Object.assign(f.data, { field5bb8c: count, field5bc20: null });
    f.service("createPetLifecycleChild", index => index === 0 ? f.children[0] : null);
    assert.throws(() => f.api.updatePetLifecycle(), /final created child/);
    assert.equal(f.state.field4bd0, 3);
    assert.equal(f.state.flag4bcd, 1);
    assert.notEqual(f.data.field5bb94, null);
    assert.equal(names(f).at(-1), "isPetUpdateNoticeQueued");
  }
});

test("delivery failure does not clear pregnancy, reset phase or undo partial native effects", () => {
  const f = fixture();
  f.state.field4bd0 = 1;
  f.service("setPetLifecycleBrainValue", () => { throw new Error("brain unavailable"); });
  assert.throws(() => f.api.updatePetLifecycle(), /brain unavailable/);
  assert.equal(f.children[0].execution.flag4918, 0);
  assert.equal(f.state.field4bd0, 1);
  assert.equal(f.globals.field178, 7);
  assert.notEqual(f.data.field5bb94, null);
});

test("all reached external consumers fail closed, and asynchronous effects are rejected", () => {
  const f = fixture();
  f.data.field5bc10 = {};
  delete f.world.restorePetLifecycleChildren;
  assert.throws(() => f.api.updatePetLifecycle(), /requires restorePetLifecycleChildren/);
  assert.equal(f.state.field4bd0, 0); assert.equal(f.shell.flag19, 1);
  f.service("restorePetLifecycleChildren", () => Promise.resolve());
  assert.throws(() => f.api.updatePetLifecycle(), /synchronous restorePetLifecycleChildren/);
  f.state.field4bd0 = 1;
  delete f.world.createPetLifecycleChild; f.data.field5bc10 = null;
  assert.throws(() => f.api.updatePetLifecycle(), /requires createPetLifecycleChild/);
  assert.equal(f.state.field4bd0, 1);
});

test("random gate short-circuits shell fields and rejects invented random defaults", () => {
  const f = fixture();
  f.state.field4bd0 = 1;
  Object.assign(f.data, { field5bb8c: 2, field5bc20: null });
  f.shell.field30 = 0;
  delete f.shell.field274; delete f.world.nextRandom;
  f.api.updatePetLifecycle();
  f.state.field4bd0 = 1; f.shell.field30 = 1; f.shell.field274 = 0;
  f.api.updatePetLifecycle();
  f.state.field4bd0 = 1; f.shell.field274 = 1;
  assert.throws(() => f.api.updatePetLifecycle(), /requires nextRandom/);
  f.service("nextRandom", () => 32768);
  assert.throws(() => f.api.updatePetLifecycle(), /rand sample/);
});

test("actual RunUpdate invokes actor-owned lifecycle before the normal scheduling continuation", () => {
  const f = fixture();
  Object.assign(f.state, { field3e1c: 0, field3ed0: 0, flag3ed4: 0, flag4916: 0,
    field4930: { fieldc: null }, field4928: 2 });
  f.data.flag5bbb0 = 0; f.data.flag5bc80 = 1;
  f.service("runAlpoUpdate");
  f.service("updatePetLifecycle", () => {
    assert.equal(f.state.field3e1c, 0);
    f.api.updatePetLifecycle();
  });
  f.service("getPetUpdateSceneName", () => "Family Room");
  f.service("handleEvents");
  createNativePetUpdate(f.actor, f.world).runUpdate();
  assert.deepEqual(names(f).slice(0, 2), ["runAlpoUpdate", "updatePetLifecycle"]);
  assert.equal(f.state.field3e1c, 1); assert.equal(f.state.field4928, 1);
});




test('shared delivery retires copied pregnancy Genome, ancestry and unborn LnZ owners (leak correction after 4d1270)', () => {
  const f = fixture(), memory = createNativeRuntimeMemory({ allocateBytes: n => new Uint8Array(n) }), alloc = memory.hostServices.allocateNativePetConstruction;
  Object.assign(f.world, memory.hostServices);
  const info = prepareNativePetzInfoStorage(memory, alloc(0x5bc88));
  info.flag5bbb0 = 1; info.field5bb8c = 1; info.field5bc10 = null; info.field9b0 = f.data.field9b0; info.field5bb98 = 0; info.flag5bb9c = 1;
  const baseline = memory.diagnostics();
  info.field5bb90 = createNativeGenomeStartup(null, f.world).construct(alloc(24));
  info.field5bb94 = createNativePetIdentityInfo(f.world).constructAncestry(alloc(52));
  info.field5bba0 = createNativeLnzObjectConstruction(f.world).construct(alloc(0x5a764));
  assert.ok(memory.diagnostics().heapAllocations > baseline.heapAllocations + 3);
  f.state.field4b64 = info; f.state.field4bd0 = 1;
  f.api.updatePetLifecycle();
  assert.deepEqual(memory.diagnostics(), baseline);
  for (const offset of [0x5bba0, 0x5bba4, 0x5bba8, 0x5bbac]) assert.equal(info[`field${offset.toString(16)}`], null);
  assert.deepEqual([info.field5bb90, info.field5bb94, info.field5bb98, info.flag5bb9c, f.state.field4bd0], [null, null, 0, 0, -1]);
  assert.equal(names(f).includes("createPetLifecycleChild"), true);
});
