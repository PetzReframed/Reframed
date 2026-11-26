import test from 'node:test';import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativePetRegistryRefresh} from '../../web/petz/native-pet-registry-refresh.js';
import {nativeLoadInfoRows} from '../../web/petz/native-breed-load-info.js';
import {LEGACY_NAMES} from './test-pets.js';
// The pet a refresh saves is a converted Petz II cat, named by the role petzII (tests/petz/test-pets.js).
const PETZ2_FILE=`\\Adopted Petz\\${LEGACY_NAMES.petzII}.pet`;
function fixture(flags=0){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),world={...heap.hostServices},events=[];
 world.global66aa04=1;world.global66aa00=heap.registerStaticStorage(new Uint8Array(0x430));world.global66aa10=heap.registerStaticStorage(new Uint8Array(16));
 const row=nativeLoadInfoRows(world.global66aa00)[0];row.field314=flags;
 const head={};head.field4=head;head.field8=head;const info={field5bc84:{},field5bbb4:{field18:0,flag31:0},flag5bbb0:0,field1408:head};heap.writePointer(world.global66aa10,12,info);
 const reference={fieldc:null};reference.field4=reference;reference.field8=reference;const actor={execution:{field0:{address:0x5b7e28},field4b58:reference,field39a8:0}};Object.defineProperty(actor.execution,'field4b64',{get:()=>reference.fieldc});
 Object.assign(world,{getNativePetRegistryRefreshStackBytes:n=>new Uint8Array(n).fill(165),loadNativeRegistryRefreshPet:()=>actor,nextUnixTime:()=>77,invokeNativeRegistryRefreshPetVirtual:(a,t,slot,...args)=>events.push([slot,...args])});
 return{heap,world,row,info,actor,events,api:createNativePetRegistryRefresh(world)};
}
test('empty registry does not request scratch or touch vector globals',()=>{createNativePetRegistryRefresh({global66aa04:0}).run(0);});
test('pending descriptor is initialized, pictured and deleted before saved flags are restored',()=>{const f=fixture();f.api.run(1);assert.deepEqual(f.events.map(e=>e[0]),[0x468,0x474,0]);assert.equal(f.events[1][1],0xf3);assert.equal(f.info.field5bbb4.field18,77);assert.equal(f.actor.execution.field4b64,f.info);assert.equal(f.actor.execution.field39a8,0x200);assert.equal(f.row.field314,0xc00);assert.equal(f.row.field318,0xacb0003);assert.equal(f.heap.stackDiagnostics().frames,0);assert.equal(f.info.field1408.field4,f.actor.execution.field4b58);});
test('existing status flags transfer their high bit before virtual initialization',()=>{const f=fixture(0x800);f.api.run(0);assert.equal(f.info.flag5bbb0,1);assert.equal(f.info.field5bbb4.flag31,1);assert.equal(f.row.field314,0);assert.equal(f.actor.execution.field39a8,0);});
test('unloaded and unchanged records retain their descriptor bytes',()=>{const f=fixture(42);f.info.field5bc84=null;f.world.loadNativeRegistryRefreshPet=()=>assert.fail('not pending');f.api.run(1);assert.equal(f.row.field314,42);f.info.field5bc84={};f.world.loadNativeRegistryRefreshPet=()=>null;f.api.run(1);assert.equal(f.info.field5bbb4.field18,0);assert.equal(f.heap.stackDiagnostics().frames,0);});
test('destructor reentrancy reloads current descriptor vector and count',()=>{const f=fixture();const next=f.heap.registerStaticStorage(new Uint8Array(0x430));f.world.invokeNativeRegistryRefreshPetVirtual=(_a,_t,slot)=>{if(slot===0){f.world.global66aa00=next;f.world.global66aa04=0;}};f.api.run(0);assert.equal(f.row.field318,0);assert.equal(nativeLoadInfoRows(next)[0].field318,0xacb0003);});
test('native child failure releases owned automatic storage without deleting unfinished actor',()=>{const f=fixture();f.world.invokeNativeRegistryRefreshPetVirtual=(_a,_t,slot)=>{f.events.push(slot);throw Object.assign(Error('native failure'),{nativeCode:7});};assert.throws(()=>f.api.run(0),e=>e.nativeCode===7);assert.deepEqual(f.events,[0x468]);assert.equal(f.heap.stackDiagnostics().frames,0);assert.equal(f.row.field318,0);});


test('durable deletion keeps frame and captured flags until resume, then reloads live registry',()=>{
 for(const committed of[true,false]){
  const f=fixture(),next=f.heap.registerStaticStorage(new Uint8Array(0x430)),intent={kind:'write',relativePath:PETZ2_FILE,bytes:Uint8Array.of(1,2,3)};
  f.world.invokeNativeRegistryRefreshPetVirtual=(_a,_table,slot)=>{
   f.events.push(slot);if(slot===0x474)f.row.field314=0x40;
   if(slot===0)return(function*(){assert.equal(yield intent,committed);f.world.global66aa00=next;f.world.global66aa04=0;})();
  };
  const task=f.api.runTask(0);assert.deepEqual(task.next(),{done:false,value:intent});
  assert.equal(f.heap.stackDiagnostics().frames,1);assert.equal(f.row.field318,0);assert.equal(f.row.field314,0x40);
  assert.deepEqual(f.events,[0x468,0x474,0]);assert.equal(task.next(committed).done,true);
  assert.equal(f.row.field318,0);assert.equal(nativeLoadInfoRows(next)[0].field314,0xc40);assert.equal(nativeLoadInfoRows(next)[0].field318,0xacb0003);
  assert.equal(f.heap.stackDiagnostics().frames,0);assert.deepEqual(f.events,[0x468,0x474,0]);
 }
});

test('synchronous wrapper exposes the owned continuation without replaying initialization',async()=>{
 const {claimNativeTaskContinuation}=await import('../../web/petz/native-runtime-continuation.js'),f=fixture();
 f.world.invokeNativeRegistryRefreshPetVirtual=(_a,_t,slot)=>{f.events.push(slot);if(slot===0)return(function*(){yield{kind:'write'};})();};
 let continuation;assert.throws(()=>f.api.run(0),e=>{continuation=e.continuation;return Boolean(continuation);});
 assert.equal(f.row.field318,0);assert.equal(f.heap.stackDiagnostics().frames,1);
 const task=claimNativeTaskContinuation(continuation);assert.equal(task.next().value.kind,'write');assert.equal(task.next(true).done,true);
 assert.deepEqual(f.events,[0x468,0x474,0]);assert.equal(f.row.field318,0xacb0003);assert.equal(f.heap.stackDiagnostics().frames,0);
});

test('failure during suspended deletion preserves source unwind and never publishes converted version',()=>{
 for(const native of[true,false]){
  const f=fixture(),error=Object.assign(Error('durable failure'),native?{nativeCode:7}:{});
  f.world.invokeNativeRegistryRefreshPetVirtual=(_a,_t,slot)=>slot===0?(function*(){yield{kind:'write'};})():undefined;
  const task=f.api.runTask(0);assert.equal(task.next().done,false);assert.throws(()=>task.throw(error),e=>e===error);
  assert.equal(f.row.field318,0);assert.equal(f.row.field314,0);assert.equal(f.heap.stackDiagnostics().frames,native?0:1);
 }
});


test('default dispatcher captures a real portrait and deletes actual constructed owners through a live save intent',{skip:!process.env.PETZ_GAME_DIR},async()=>{
 const {createNativeHeapRecordViews}=await import('../../web/petz/native-actor-storage.js');
 const {createNativeBreedConstruction}=await import('../../web/petz/native-breed-construction.js'),{prepareNativeBallzStorage}=await import('../../web/petz/native-ballz-storage.js');
 const {readFileSync}=await import('node:fs'),{join}=await import('node:path');
 const {constructNativePetzInfo}=await import('../../web/petz/native-petz-info-construction.js');
 const {createNativePetzInfoDestruction}=await import('../../web/petz/native-petz-info-destruction.js');
 const {createNativePetIdentityInfo}=await import('../../web/petz/native-pet-identity-info.js');
 const {createNativeReferenceLink,NATIVE_PETZ_INFO_REFERENCE_LINK_VTABLE}=await import('../../web/petz/native-reference-link.js');
 for(const mark of[0,1]){
  const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),shell={flag2c:1,flag2d:1,field30:1,field2c8:null},events=[];
  const world={...heap.hostServices,nextUnixTime:()=>77,nextRandom:()=>20,getNativeNullSprite:()=>null,getShlGlobals:()=>shell,
   global66a860:0,global66a85c:[],global66aacc:null,global66ab54:null,global66a820:null,global66a810:{field50:0,field4c:[]},
   getNativeShellGlobalStorage:()=>({global668a84:{flag10:0}}),resolveReferenceLinkHead:(a,o)=>a.execution['field'+o.toString(16)],
   getNativePetRegistryRefreshStackBytes:n=>new Uint8Array(n),getNativePetPictureStackBytes:n=>new Uint8Array(n),
   global6626a8:{},global662cd8:new Uint8Array(1024),global6597e4:null};
  const provider=await createNativeBreedConstruction({},readFileSync(join(process.env.PETZ_GAME_DIR,'Resource','Catz','Calico.cat')),heap,world),actor=provider.construct();
  const old=actor.execution.field4b64,info=constructNativePetzInfo(world.allocateNativePetConstruction(0x5bc88),world);
  info.field5bc84=world.allocateNativePetConstruction(56);info.field5bbb4=createNativePetIdentityInfo(world).constructAncestry(world.allocateNativePetConstruction(0x34));
  world.global66aa04=1;world.global66aa00=heap.registerStaticStorage(new Uint8Array(0x430));world.global66aa10=heap.registerStaticStorage(new Uint8Array(16));
  const row=nativeLoadInfoRows(world.global66aa00)[0],views=createNativeHeapRecordViews(heap,world.global66aa10);for(const o of[0,4,8,12])views.pointers.add(o);
  const reference=views.record(0,16),links=createNativeReferenceLink(world);reference.field0=NATIVE_PETZ_INFO_REFERENCE_LINK_VTABLE;reference.field4=reference;reference.field8=reference;reference.fieldc=info;links.link(reference,info.field1408);
  world.loadNativeRegistryRefreshPet=()=>actor;
  world.initializeNativeBreedNormal=(p,descriptor,load)=>{events.push('initialize');assert.equal(p,actor);assert.equal(descriptor,row);assert.equal(load,1);assert.equal(actor.execution.field4b64,info);assert.throws(()=>heap.bytes(old),/freed/);actor.execution.flag3b68=1;actor.execution.flag366a=1;actor.execution.field4902=-1;actor.execution.field4900=-1;actor.execution.field3080=prepareNativeBallzStorage(heap,world.allocateNativePetConstruction(0xb220));};
  world.computeNativePetPicturePose4564b0=(_p,state)=>{state.field104=-20;state.field108=-10;state.field10c=20;state.field110=10;};
  world.renderNativePetPicture45a960=()=>{events.push('portrait');const h=world.globalAlloc(2,40+108*80*3);world.globalLock(h).fill(0);world.globalUnlock(h);return h;};
  world.createNativeSavedBitmapFromDib43d290=()=>{const model=actor.execution.field3080;assert.equal(heap.bytes(model,0x78e8,1)[0],1,'the portrait asks the Ballz for its full depth sort (+78e8)');actor.execution.field3080=null;world.freeNativePetConstruction(model);return{bitmap:true};};world.deleteObject=()=>{};
  world.performNativePetDestructionAction4d3620=()=>events.push('destructor portrait');world.saveNativePet57f840=()=>events.push('synchronize');
  world.invokeNativeLivePetSaveVirtual=(p,table,slot,flag)=>{assert.equal(p,actor);assert.equal(slot,0x8fc);assert.equal(flag,1);return 0;};
  const intent=Object.freeze({kind:'write',relativePath:PETZ2_FILE,bytes:Uint8Array.of(1,2,3)});
  world.saveNativeLivePetCoordinator=function*(descriptor,owner,flag){assert.equal(descriptor,row);assert.equal(owner,info);assert.equal(flag,1);events.push('write');assert.equal(yield intent,true);events.push('committed');return true;};
  const task=createNativePetRegistryRefresh(world).runTask(mark),first=task.next();
  if(!mark){assert.deepEqual(first,{done:false,value:intent});assert.equal(row.field318,0);assert.equal(heap.stackDiagnostics().frames,1);assert.doesNotThrow(()=>heap.bytes(actor));assert.equal(reference.fieldc,info);assert.equal(task.next(true).done,true);assert.deepEqual(events,['initialize','portrait','destructor portrait','synchronize','write','committed']);}
  else{assert.equal(first.done,true);assert.deepEqual(events,['initialize','portrait']);}
  assert.throws(()=>heap.bytes(actor),/freed/);assert.equal(reference.fieldc,info);assert.equal(info.field1408.field4,reference);assert.equal(info.field1408.field8,reference);
  assert.equal(row.field314,0xc00);assert.equal(row.field318,0xacb0003);assert.equal(heap.stackDiagnostics().frames,0);
  links.detach(reference);reference.fieldc=null;createNativePetzInfoDestruction(world).invoke(info,info.field0,0,1);
  assert.equal(heap.diagnostics().heapAllocations,0);assert.equal(heap.diagnostics().globalAllocations,0);
 }
});


test('each virtual dispatch captures the current actor root after earlier callbacks return',()=>{
 const f=fixture(),first=f.actor.execution.field0,second={address:0x5b88c0},third={address:0x5b92d8},seen=[];
 f.world.invokeNativeRegistryRefreshPetVirtual=(actor,table,slot)=>{seen.push([table,slot]);if(slot===0x468)actor.execution.field0=second;if(slot===0x474)actor.execution.field0=third;};
 f.api.run(0);assert.deepEqual(seen,[[first,0x468],[second,0x474],[third,0]]);
});


test('abstract Pet/Cat/Dog virtual468 remains purecall even when an initialization service exists',()=>{
 for(const address of[0x5b7e28,0x5b88c0,0x5b92d8]){
  const f=fixture();f.actor.execution.field0={address};delete f.world.invokeNativeRegistryRefreshPetVirtual;
  f.world.initializeNativeBreedNormal=()=>assert.fail('abstract virtual must not call a concrete breed service');
  assert.throws(()=>f.api.run(0),/abstract purecall/);assert.equal(f.row.field318,0);
 }
});
