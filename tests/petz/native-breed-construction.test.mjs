import {createNativeAdoptionBackgroundConstruction} from '../../web/petz/native-adoption-background-construction.js';
import {createNativeAdoptionDoor,NATIVE_DOOR_TABLES} from '../../web/petz/native-adoption-door.js';
import {constructNativeAdoptionSprite,constructNativeAdoptionEnvironmentSprite,NATIVE_ADOPTION_SPRITE_TABLES} from '../../web/petz/native-adoption-sprite-construction.js';
import { createNativeFrameUpdateVirtuals } from "../../web/petz/native-frame-update-virtuals.js";
import { createNativePetManagers } from "../../web/petz/native-pet-managers.js";
import { createNativePettingCleanup } from "../../web/petz/native-petting-cleanup.js";
import { createNativeActionResets } from "../../web/petz/native-action-resets.js";
import { createNativeReferenceLink } from "../../web/petz/native-reference-link.js";
import { createNativePetState, constructNativeGlobalPetStateMachine } from "../../web/petz/native-pet-state.js";
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createNativeBreedConstruction } from '../../web/petz/native-breed-construction.js';
import { createNativePetUtilitySprites } from '../../web/petz/native-pet-utility-sprites.js';
import { createNativeSceneMembership } from '../../web/petz/native-scene-membership.js';
import { createNativeUpdateInterfaceConstruction } from '../../web/petz/native-update-interface-construction.js';
import { nativeStackStorage } from '../../web/petz/native-stack-storage.js';
import { createNativeRuntimeMemory } from '../../web/shared/native-runtime-memory.js';
import { NATIVE_BREED_CONSTRUCTION_EVIDENCE } from '../../web/petz/native-breed-construction-evidence.js';
const original = { skip: !process.env.PETZ_GAME_DIR };
async function fixture(name = 'Alley Cat.cat', allocateBytes = size => new Uint8Array(size).fill(0xa5), owner = {}, build=createNativeBreedConstruction) {
  const memory = createNativeRuntimeMemory({ allocateBytes });
  const world = { ...memory.hostServices, nextUnixTime: () => 123, nextRandom: () => 0,
    getNativeNullSprite: () => null,
    resolveReferenceLinkHead: (actor, offset) => actor.execution[`field${offset.toString(16)}`] };
  const bytes = readFileSync(join(process.env.PETZ_GAME_DIR, 'Resource', name.endsWith('.cat') ? 'Catz' : 'Dogz', name));
  const factory = await build(owner, bytes, memory, world);
  Object.assign(world, factory.hostServices);
  return { memory, world, factory, bytes, owner };
}
async function countedBreedConstruction(){
  const file=new URL('../../web/petz/native-breed-construction.js',import.meta.url);
  const source=readFileSync(file,'utf8').replace(/from (['"])(\.\.?\/[^'"]+)\1/g,(_,quote,path)=>`from '${new URL(path,file).href}'`);
  const observed=source.replace('import { createNativeWorldUpdate }','import { createNativeWorldUpdate as realWorldUpdate }');
  assert.notEqual(observed,source);
  const wrapper='\nexport let constructed=0;function createNativeWorldUpdate(...args){constructed++;return realWorldUpdate(...args);}';
  return import('data:text/javascript;base64,'+Buffer.from(observed+wrapper).toString('base64'));
}
test('breed input and history keep live callbacks and separate actors on nested updates',original,async()=>{
  const {world,factory}=await fixture('Pig.dog',n=>new Uint8Array(n));
  const first=factory.construct(),second=factory.construct();
  const dispatch=(actor,slot)=>world.dispatchWorldSpriteUpdate(actor,actor.execution.field3430,slot);
  world.allocatePetUpdateRectHistory=(_,size)=>world.allocateNativePetConstruction(size);
  world.freePetUpdateRectHistory=(_,raw)=>world.freeNativePetConstruction(raw);
  world.getScriptCallbackGlobals=()=>({field2f8:-1,field2fc:-1});
  world.getPetUpdateHolder=()=>second;
  for(const actor of [first,second]){
    const state=actor.execution;
    state.field3430.flag8=0;
    state.field3ed8.fieldc=null;
    state.field3ba0=null;
    state.field3ba4=state.field3ba8=0;
    dispatch(actor,0);
  }
  const hits=[];
  world.getPetUpdateHolder=actor=>{
    hits.push(actor);
    if(actor===first)dispatch(second,0);
    return second;
  };
  dispatch(first,0);
  assert.equal(hits.length,2);
  assert.equal(hits[0],first);
  assert.equal(hits[1],second);
  const left=actor=>new DataView(actor.execution.field3ba0.buffer,actor.execution.field3ba0.byteOffset).getInt32(0,true);
  first.execution.field140=7;
  second.execution.field140=11;
  dispatch(first,4);
  dispatch(second,4);
  first.execution.field140=21;
  dispatch(first,4);
  assert.deepEqual([left(first),left(second)],[21,11]);
  assert.deepEqual([first.execution.field3ba4,second.execution.field3ba4],[2,1]);
});
test('Pig Host phase eight constructs one world traversal controller and keeps its frame across suspension',original,async()=>{
  const counted=await countedBreedConstruction();
  const f=await fixture('Pig.dog',undefined,{},counted.createNativeBreedConstruction);
  const actor=f.factory.construct(),host=actor.execution.field3430,intent={kind:'pause'},fault=Object.assign(Error('native unwind'),{nativeCode:42});
  f.world.getNativePetUpdateStackBytes=(owner,n)=>{assert.equal(owner,actor);return new Uint8Array(n);};
  f.world.runAlpoUpdateTask=function*(owner){assert.equal(owner,actor);yield intent;throw fault;};
  const before=counted.constructed,task=f.world.dispatchWorldSpriteUpdateTask(actor,host,8,host.field0);
  assert.deepEqual(task.next(),{done:false,value:intent});assert.equal(f.memory.stackDiagnostics().frames,1);
  assert.throws(()=>task.next(),error=>error===fault);assert.equal(f.memory.stackDiagnostics().frames,0);
  assert.equal(counted.constructed-before,1);
});
test('two suspended Pig Hosts reuse their breed traversal while a second world owns its own',original,async()=>{
  const counted=await countedBreedConstruction();
  const nursery=await fixture('Pig.dog',undefined,{},counted.createNativeBreedConstruction);
  const other=await fixture('Pig.dog',undefined,{},counted.createNativeBreedConstruction);
  const fault=Object.assign(Error('native unwind'),{nativeCode:42}),events=[];
  function begin(f,label){
    const actor=f.factory.construct(),host=actor.execution.field3430;
    f.world.getNativePetUpdateStackBytes=(owner,n)=>{assert.equal(owner,actor);return new Uint8Array(n);};
    f.world.runAlpoUpdateTask=function*(owner){
      assert.equal(owner,actor);assert.equal(this,f.world);yield label;
      events.push(label);throw fault;
    };
    const task=f.world.dispatchWorldSpriteUpdateTask(actor,host,8,host.field0);
    assert.deepEqual(task.next(),{value:label,done:false});
    return task;
  }
  const before=counted.constructed;
  const parent=begin(nursery,'parent'),child=begin(nursery,'child'),visitor=begin(other,'visitor');
  assert.deepEqual([nursery.memory.stackDiagnostics().frames,other.memory.stackDiagnostics().frames],[2,1]);
  for(const task of [child,visitor,parent])assert.throws(()=>task.next(),error=>error===fault);
  assert.deepEqual(events,['child','visitor','parent']);
  assert.deepEqual([nursery.memory.stackDiagnostics().frames,other.memory.stackDiagnostics().frames],[0,0]);
  assert.equal(counted.constructed-before,2);
});
function load(mode = 0) {
  const bytes = new Uint8Array(0x430).fill(0x6b), data = new DataView(bytes.buffer);
  data.setInt16(0, 1234, true); data.setUint32(0x308, mode, true); return bytes;
}
test('stock Pig and Bunny keep one pet draw service through two clips and native retirement',original,async()=>{
  const file=new URL('../../web/petz/native-world-frame-actor-drawing.js',import.meta.url);
  const source=readFileSync(file,'utf8').replace(/from (['"])(\.\.?\/[^'"]+)\1/g,(_,q,path)=>`from '${new URL(path,file).href}'`);
  const observed=source.replace('import { createNativePetDrawing }','import { createNativePetDrawing as realPetDrawing }');
  assert.notEqual(observed,source);
  const wrapper='\nexport let constructed=0;function createNativePetDrawing(world){constructed++;return realPetDrawing(world);}';
  const counted=await import('data:text/javascript;base64,'+Buffer.from(observed+wrapper).toString('base64'));
  const before=counted.constructed;
  for(const breed of ['Pig.dog','Bunny.cat']){
    const f=await fixture(breed),actor=f.factory.construct(),s=actor.execution,destination={},seen=[];
    const rows=f.world.allocateNativePetConstruction(32),rect=new DataView(rows.buffer,rows.byteOffset,32);
    [2,2,5,8,5,2,8,8].forEach((v,i)=>rect.setInt32(i*4,v,true));
    const region={field0:rows,field4:2,field2c:null};
    Object.assign(s,{field140:2,field144:2,field148:8,field14c:8,field138:0,flag13c:0,flag4918:1,field31b8:91,field31bc:20});
    f.world.getNativeFrameActorDrawingStackBytes=n=>new Uint8Array(n);
    f.world.drawNativeBallz459140=(owner,ballz,out,bounds,state)=>{
      assert.equal(owner,actor);assert.equal(out,destination);assert.equal(ballz,s.field3080);
      seen.push([bounds.field0,bounds.field4,bounds.field8,bounds.fieldc,state.field4]);
    };
    const api=counted.createNativeWorldFrameActorDrawing(f.world);
    api.draw(null,actor,destination,region);
    assert.deepEqual(seen,[[2,2,8,8,20],[2,2,8,8,20]],breed);
    assert.deepEqual([s.field3084,s.field3088,s.field31bc,s.flag2d49],[91,20,21,1],breed);
    const override=[];f.world.invokeNativeFramePublicationVirtual=(owner,table,slot)=>{assert.equal(owner,actor);override.push(slot);};
    api.draw(null,actor,destination,region);assert.deepEqual(override,[0x74,0x74,0x50]);
    assert.equal(f.memory.stackDiagnostics().frames,0);
  }
  assert.equal(counted.constructed-before,2);
});
test('all32 real factory actors have module-owned secondary tables and displaced virtual heads', original, async () => {
  for (const row of NATIVE_BREED_CONSTRUCTION_EVIDENCE) {
    const f = await fixture(row.name), info = load(), libraries = {};
    const actor = f.factory.getSprite(info, libraries), s = actor.execution, tables = f.factory.tables;
    assert.equal(f.memory.bytes(actor).length, row.bytes, row.name);
    assert.equal(s.field0, tables.root); assert.equal(s.field3430.field0, tables.update);
    assert.equal(s.field364c.field0, tables.member364c); assert.equal(actor.stateMachine.field0, tables.state);
    const head = s[`field${row.head.toString(16)}`];
    assert.equal(head.field0, tables.head); assert.equal(head.field4, head); assert.equal(head.field8, head);
    assert.equal(s.field130, tables.vb); assert.equal(s.field3434, tables.updateVb);
    assert.equal(s.field4, libraries); assert.equal(s.field3692, 1234); assert.equal(s.field3694, -1);
    assert.deepEqual(f.memory.bytes(actor).subarray(0x3696, 0x3ac4), info.subarray(2));
    assert.equal(f.world.castNativeHost(actor, s.field3430, 'AlpoSprite'), actor);
    assert.equal(f.world.castNativeHost(actor, s.field3430, 'Area'), null);
    assert.ok(s.field4b64); assert.equal(s.flag3e14, 0); // calloc, not malloc poison
    assert.equal(s.field3d44, null); assert.equal(s.field0.address, undefined);
  }
});
test('GetSprite modes1..4 build the real eight-byte module descriptor without Pet initialization', original, async () => {
  const f = await fixture(), libraries = {};
  for (let mode = 1; mode <= 4; mode++) {
    const descriptor = f.factory.getSprite(load(mode), libraries);
    assert.equal(descriptor.backing.length, 8); assert.equal(descriptor.field0, f.factory.tables.descriptor);
    assert.equal(descriptor.field4, libraries);
  }
  const before = f.memory.diagnostics();
  assert.equal(f.factory.getSprite(load(5), libraries), null);
  assert.equal(f.factory.getSprite(load(0xffffffff), libraries), null);
  assert.deepEqual(f.memory.diagnostics(), before);
});
test('PetzNew failures reach native diagnostic boundary and never construct actors', original, async () => {
  const f = await fixture('Alley Cat.cat', () => null), failures = [];
  assert.throws(() => f.factory.getSprite(load(), null), /reportNativeBreedAllocationFailure/);
  f.world.reportNativeBreedAllocationFailure = size => failures.push(size);
  assert.equal(f.factory.getSprite(load(), null), null);
  assert.equal(f.factory.getSprite(load(1), null), null);
  assert.deepEqual(failures, [0x4be4, 8]);
});
test('factory table identity is canonical per module and rejects foreign Host receivers', original, async () => {
  const f = await fixture(), again = await createNativeBreedConstruction(f.owner, f.bytes, f.memory, f.world);
  assert.equal(again.tables, f.factory.tables);
  const actor = f.factory.construct(), other = (await fixture()).factory.construct();
  assert.throws(() => f.world.castNativeHost(other, other.execution.field3430, 'AlpoSprite'), /owning module/);
  assert.throws(() => f.world.castNativeHost(actor, other.execution.field3430, 'AlpoSprite'), /owning module/);
  f.world.setNativeHostOnceOnly(actor, actor.execution.field3430, 1, 1, f.factory.tables.update);
  assert.throws(() => f.world.setNativeHostOnceOnly(actor, actor.execution.field3430, 1, 1, {}), /captured/);
});

test('module Host RTTI and real option body execute on the constructed embedded interface', original, async () => {
  const f = await fixture(), actor = f.factory.construct(), calls = [];
  f.world.getScriptCallbackGlobals = () => ({ field278: 2 });
  f.world.readNativeHostOption = (_actor, name, cell, size, mode, fallback) => {
    calls.push(['read', name, size, mode, fallback]); cell.field0 = -1;
  };
  f.world.writeNativeHostOption = (_actor, name, cell, size, mode) => {
    calls.push(['write', name, cell.field0, size, mode]);
  };
  const before = f.memory.bytes(actor).slice();
  f.world.initNativeHostOptions(actor, actor.execution.field3430);
  assert.deepEqual(calls, [['read', "Host 's OnceOnly", 4, 3, 0], ['write', "Host 's OnceOnly", 2, 4, 3]]);
  assert.deepEqual(f.memory.bytes(actor), before); // actual Host519180 RET8
  assert.equal(f.world.getPetStartupGenomeBreed(actor), -1);
  assert.equal(f.world.isPetStartupGenomeCat(actor), true);
  const captured = f.factory.tables.update, host = actor.execution.field3430;
  actor.execution.field0 = {}; host.field0 = {};
  f.world.setNativeHostOnceOnly(actor, host, 1, 1, captured);
  assert.throws(() => f.world.setNativeHostOnceOnly(actor, host, 1, 1, {}), /captured/);
});


test('concrete SetAction resets the real Fudger and queues native words from live Ballz/LnZ pointers', original, async () => {
  const f = await fixture(), actor = f.factory.construct(), s = actor.execution;
  const stack = nativeStackStorage(f.world.allocateNativePetConstruction(0xa4));
  stack.words = f.world.allocateNativePetConstruction(32);
  stack.field90 = 6; stack.field98 = 3;
  actor.stackReset.stackSlots[0] = stack;
  const lnz = { field322c: 7 }, ballz = { fieldc: { field184: lnz }, field150: 10 };
  s.field3080 = ballz;
  actor.stackReset.resources = { field322c: 99, field150: 100 }; // obsolete snapshot must be ignored
  const fudger = actor.fudgers['0x1828'];
  fudger.field30 = 0x7fffffff; fudger.field50 = 123; fudger.field54 = 456;
  f.world.setAction(actor, 2, 5);
  assert.deepEqual(stack.words.slice(0, stack.field90), [0x4000000b, 0, 0x40000014, 7]);
  assert.equal(stack.field98, 0); assert.equal(fudger.field8, 0);
  assert.equal(fudger.field48, 123); assert.equal(fudger.field4c, 456);
  lnz.field322c = 2;
  f.world.setAction(actor, 2, 5);
  assert.deepEqual(stack.words.slice(0, stack.field90), [0x4000000b, 0, 0x40000014, 2]);
  s.field3080 = null;
  assert.throws(() => f.world.setAction(actor, 2, 5), /Ballz field3080/);
});


test('verified module actor registers and enters the current scene through real native ownership', original, async () => {
  const f = await fixture(), actor = f.factory.construct();
  const scene = createNativeUpdateInterfaceConstruction(f.world).construct(f.world.allocateNativePetConstruction(0x228), 1);
  scene.flag109 = 0; scene.flag8 = 1;
  const manager = { field4: { fieldc: scene }, field34: [], field38: 0,
    field4c: f.world.allocateNativePetConstruction(0), field50: 0, field54: 0 };
  f.world.global66a810 = manager;
  f.world.getScriptCallbackGlobals = () => ({ field378: 0 });
  createNativePetUtilitySprites(actor, f.world).register(actor);
  assert.equal(actor.execution.flag3b68, 1);
  assert.equal(manager.field50, 1); assert.equal(f.memory.pointerWords(manager.field4c)[0], actor);
  const membership = createNativeSceneMembership(f.world);
  membership.addToCurrent(manager, actor, -1);
  assert.equal(actor.execution.field3b58.fieldc, scene);
  assert.equal(f.memory.pointerWords(scene.field110)[0], actor);
  assert.equal(actor.execution.field3b94, 0);
  assert.equal(scene.field21c.field4, actor.execution.field3b58);
  actor.execution.field3c2c.fieldc = {};
  // The recovered held-reference branch now reaches the real Case lookup.
  // This minimal construction fixture deliberately has no Case singleton.
  assert.throws(() => membership.addToCurrent(manager, actor, -1), /global66ab54/);
});


test('canonical native resets detach nonempty reference rings and map live model selectors', original, async () => {
  const f = await fixture(), actor = f.factory.construct(), target = f.factory.construct(), s = actor.execution;
  const links = createNativeReferenceLink(f.world), head = target.execution.field4bd8;
  links.assign(s.field3dd8, target); links.assign(s.field4b20, target);
  s.field3e04 = 144;
  f.world.setAdjValue(actor, 1, 0);
  const resets = createNativeActionResets(actor, f.world);
  resets.resetLocomoteVariables();
  assert.equal(s.field3d5c, 144); assert.equal(s.field3db0, -1); assert.equal(s.field3cb0, 7);
  assert.equal(s.field3dd8.fieldc, null); assert.equal(s.field3dd8.field4, s.field3dd8);
  assert.equal(head.field4, s.field4b20); assert.equal(head.field8, s.field4b20);
  resets.resetDockingVariables(); resets.resetPickUpVariables();
  assert.equal(s.field3c78, 67); assert.equal(s.field3c7c, 3); assert.equal(s.field3cc0, 7);
  assert.equal(head.field4, head); assert.equal(head.field8, head);
  assert.equal(s.field4b20.fieldc, null);
});

test('native global state accepts canonical module actor without synthetic target metadata', original, async () => {
  const f = await fixture(), actor = f.factory.construct();
  const machine = constructNativeGlobalPetStateMachine(f.memory.hostServices.allocateNativePetConstruction(0x54));
  actor.execution.field3d48 = machine;
  f.world.nextMilliseconds = () => 17000;
  createNativePetState(actor, f.world).newGlobalState(1);
  assert.equal(machine.field4, 1); assert.equal(machine.field8, 1);
  assert.equal(machine.field34, 1000); assert.equal(machine.flag40, 0);
  assert.equal(new DataView(machine.buffer).getInt32(4, true), 1);
});


test('raw goal slot copies retain independent nonempty intrusive reference records', original, async () => {
  const f = await fixture(), actor = f.factory.construct(), target = f.factory.construct();
  createNativePetManagers(actor, f.world).setPetManagers();
  const gm = actor.execution.field3d50, first = gm.field14[0], second = gm.field14[1];
  createNativeReferenceLink(f.world).assign(first.field8, target);
  first.field4 = 95; first.field38 = 99;
  createNativePettingCleanup(actor, f.world).copyGoal(gm, 0, 1);
  assert.notEqual(first.field8, second.field8);
  assert.equal(first.field8.fieldc, target); assert.equal(second.field8.fieldc, target);
  const head = target.execution.field4bd8;
  assert.equal(head.field4, second.field8); assert.equal(second.field8.field4, first.field8);
  assert.equal(first.field8.field4, head); assert.equal(head.field8, first.field8);
  assert.equal(new DataView(gm.field14.backing.buffer).getInt32(0x140 + 4, true), 95);
});


test('concrete frame124 runs the full recovered Fudger pass and mutates shared actor bytes', original, async () => {
  const f = await fixture(), actor = f.factory.construct(), s = actor.execution;
  const scale = { field11900: 100, field118fc: 100 }, ballz = { fieldc: { field184: scale } };
  for (let group=1;group<=15;group++) ballz[`field${(0x988+group*4).toString(16)}`]=-1;
  s.field3080=ballz; s.field2d5c=0; s.field31f8=10;
  actor.fudgers['0x1e0'].field8=3; actor.fudgers['0x1e0'].field74=5;
  const api=createNativeFrameUpdateVirtuals(f.world);
  f.world.internalUpdateFudger=(...args)=>api.internalUpdate(...args);
  const captured=s.field0; s.field0={};
  api.invoke(actor,captured,0x124);
  assert.equal(s.field31f8,15);
  assert.equal(new DataView(f.memory.bytes(actor).buffer).getInt32(0x31f8,true),15);
  assert.equal(actor.fudgers['0x1e0'].field1c,10);
  assert.equal(actor.fudgers['0x1e0'].field20,15);
  assert.throws(()=>api.invoke(actor,s.field0,0x124),/invokeUnknownNativeFrameUpdateVirtual/);
});


test('one breed factory preserves canonical Adoption/Door/background/post Alpo startup and rejects foreign module table identities',original,async()=>{
 const f=await fixture(),allocate=n=>f.memory.hostServices.allocateNativePetConstruction(n);
 const rows=[[constructNativeAdoptionSprite(f.memory,allocate(0x3d2c),f.world),200],[constructNativeAdoptionEnvironmentSprite(f.memory,allocate(0x3d2c),f.world,{sha256:'45470f0ea8ee6fce089dea9f974d9d0c94667debed0165b18df5728168b7d1e6',container:'Area/Adoption Center.env'}),200],[createNativeAdoptionDoor(f.world).construct(allocate(0x3ca4)),204]];
 for(const kind of ['background','post'])rows.push([createNativeAdoptionBackgroundConstruction(f.world).construct(allocate(0x3c84),{sha256:'45470f0ea8ee6fce089dea9f974d9d0c94667debed0165b18df5728168b7d1e6',container:'Area/Adoption Center.env'},kind),209]);
 for(const [actor,id] of rows){assert.equal(f.world.isAlpoInitializationPet(actor),false);assert.equal(f.world.getAlpoInitializationId(actor),id);f.world.setAdjValue(actor,0,4);assert.equal(actor.execution.field3ac4,4);const table=actor.execution.field0;actor.execution.field0={module:{},rva:table.address};assert.throws(()=>f.world.isAlpoInitializationPet(actor),/module-owned root/);assert.throws(()=>f.world.getAlpoInitializationId(actor),/module-owned root/);assert.throws(()=>f.world.setAdjValue(actor,0,99),/module-owned root/);assert.equal(actor.execution.field3ac4,4);actor.execution.field0=table;}
 const pet=f.factory.getSprite(load(),{});assert.equal(f.world.isAlpoInitializationPet(pet),true);f.world.setAdjValue(pet,0,7);assert.equal(pet.execution.field3ac4,7);
});

test('factory Adoption/Door/background/post Host RTTI uses live ownership while OnceOnly retains the captured table',original,async()=>{
 const {memory,world}=await fixture();
 const allocate=n=>memory.hostServices.allocateNativePetConstruction(n),adpt=constructNativeAdoptionEnvironmentSprite(memory,allocate(0x3d2c),world,{sha256:'45470f0ea8ee6fce089dea9f974d9d0c94667debed0165b18df5728168b7d1e6',container:'Area/Adoption Center.env'}),door=createNativeAdoptionDoor(world).construct(allocate(0x3ca4));
 const backgrounds=['background','post'].map(kind=>createNativeAdoptionBackgroundConstruction(world).construct(allocate(0x3c84),{sha256:'45470f0ea8ee6fce089dea9f974d9d0c94667debed0165b18df5728168b7d1e6',container:'Area/Adoption Center.env'},kind));
 for(const actor of [adpt,door,...backgrounds]){
  const host=actor.execution.field3430,root=actor.execution.field0,table=host.field0,writes=[];
  assert.equal(world.castNativeHost(actor,host,'Area'),null);assert.equal(world.castNativeHost(actor,host,'AlpoSprite'),actor);
  const other=actor===adpt?door:adpt;assert.throws(()=>world.castNativeHost(other,host,'AlpoSprite'),/owner|Host/);
  world.readNativeHostOption=(a,key,cell)=>{assert.equal(a,actor);cell.field0=-1;};
  world.getScriptCallbackGlobals=()=>{actor.execution.field0={module:{},rva:123};host.field0={module:{},rva:456};return {field278:2};};
  world.writeNativeHostOption=(a,key,cell)=>writes.push(cell.field0);
  world.initNativeHostOptions(actor,host);assert.deepEqual(writes,[2]);
  assert.throws(()=>world.castNativeHost(actor,host,'AlpoSprite'),/owner|Host/);
  assert.throws(()=>world.setNativeHostOnceOnly(actor,host,2,0,{...table}),/captured|Host/);
  actor.execution.field0=root;host.field0=table;
 }
});

import {createNativeDownloadAreaConstruction} from '../../web/petz/native-download-area-construction.js';
import {constructNativeAdoptionReference} from '../../web/petz/native-adoption-sprite-construction.js';
test('canonical ENV Area Host casts and captured OnceOnly execute actual toy selection',original,async()=>{
 const f=await fixture(),module={container:'Area/Adoption Center.env',sha256:'45470f0ea8ee6fce089dea9f974d9d0c94667debed0165b18df5728168b7d1e6'},frames=[];
 Object.assign(f.world,{getScriptCallbackGlobals:()=>({field4fc:3}),getNativeAreaConstructionScratch:()=>new Uint8Array(52).fill(0xa5),getNativeAdoptionAreaScratch:(_area,n)=>{const raw=f.memory.registerStackStorage(new Uint8Array(n));frames.push(raw);return raw;}});
 constructNativeAdoptionReference(f.memory,f.memory.registerStaticStorage(new Uint8Array(16)),f.world);
 const area=createNativeDownloadAreaConstruction(f.world).constructAdoption(f.world.allocateNativePetConstruction(0xc84),module),table=area.field0,calls=[];
 assert.equal(f.world.castNativeHost(area,area,'Area'),area);assert.equal(f.world.castNativeHost(area,area,'AlpoSprite'),null);
 f.world.invokeUnknownNativeAdoptionAreaVirtual=(owner,captured,slot,name,zero,point)=>{assert.equal(owner,area);assert.equal(slot,0x20);calls.push([Buffer.from(name.subarray(0,name.indexOf(0))).toString(),point.field0,point.field4,captured]);};
 area.field0={changed:true};f.world.setNativeHostOnceOnly(area,area,0,0,table);
 assert.deepEqual(calls.map(x=>x.slice(0,3)),[['Milk Bottle',112,315],['Yarn Ball',495,435]]);assert.equal(calls[0][3],area.field0);
 assert.throws(()=>f.world.setNativeHostOnceOnly(area,area,0,0,{...table}),/captured module Host vtable/);
 for(const raw of frames)f.memory.releaseStackStorage(raw);
});

import {createNativeHartConstruction,NATIVE_HART_TABLES} from '../../web/petz/native-hart-construction.js';

test('factory background Host phases preserve captured method and reject mismatched physical owner',original,async()=>{
 const {memory,world}=await fixture(),module={container:'Area/Adoption Center.env',sha256:'45470f0ea8ee6fce089dea9f974d9d0c94667debed0165b18df5728168b7d1e6'},constructor=createNativeAdoptionBackgroundConstruction(world);
 const actor=constructor.construct(world.allocateNativePetConstruction(0x3c84),module,'post'),other=constructor.construct(world.allocateNativePetConstruction(0x3c84),module,'post'),host=actor.execution.field3430,captured=host.field0;
 let reads=0;world.getShlGlobals=()=>{reads++;return {flag2da:0};};
 actor.execution.field0={module:{},rva:0x5638};host.field0={module:{},rva:0x5604};
 world.dispatchWorldSpriteUpdate(actor,host,0,captured);assert.equal(reads,1);assert.equal(memory.stackDiagnostics().frames,0);
 assert.throws(()=>world.dispatchWorldSpriteUpdate(actor,host,0,{...captured}),/captured module update vtable/);
 assert.throws(()=>world.dispatchWorldSpriteUpdate(other,host,0,captured),/owner\+3430/);
 assert.throws(()=>world.dispatchWorldSpriteUpdate(actor,host,12,captured),/phase0\/4\/8/);
});
test('canonical Hart joins shared Alpo services while its Host RTTI remains independent of root mutation',original,async()=>{const f=await fixture(),hart=createNativeHartConstruction(f.world).construct(f.world.allocateNativePetConstruction(0x3f8c)),s=hart.execution,host=s.field3430;assert.equal(f.world.isAlpoInitializationPet(hart),false);assert.equal(f.world.getAlpoInitializationId(hart),206);f.world.setAdjValue(hart,0,6);assert.equal(s.field3ac4,6);assert.equal(f.world.castNativeHost(hart,host,'AlpoSprite'),hart);assert.equal(f.world.castNativeHost(hart,host,'Area'),null);s.field0={module:{},rva:0x1bb3d8};assert.throws(()=>f.world.getAlpoInitializationId(hart),/module-owned/);assert.equal(f.world.castNativeHost(hart,host,'AlpoSprite'),hart);host.field0={module:{},rva:0x1bb3a4};assert.throws(()=>f.world.castNativeHost(hart,host,'AlpoSprite'),/owning|Host/);f.world.setNativeHostOnceOnly(hart,host,1,0,NATIVE_HART_TABLES.host);assert.throws(()=>f.world.setNativeHostOnceOnly(hart,host,1,0,{...NATIVE_HART_TABLES.host}),/captured/);});
