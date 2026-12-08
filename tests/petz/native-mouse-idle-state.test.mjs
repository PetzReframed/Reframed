import {nativeEditorAreaTables} from '../../web/petz/native-editor-area-construction.js';
import {createNativeDownloadAreaConstruction} from '../../web/petz/native-download-area-construction.js';
import {constructNativeAdoptionReference} from '../../web/petz/native-adoption-sprite-construction.js';
import {createNativeAreaStorage} from '../../web/petz/native-area-construction.js';
import {createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';
import {createNativeFamilyRoomLair,NATIVE_LAIR_TABLES} from '../../web/petz/native-family-room-lair.js';
import {nativeFamilyRoomTables,NATIVE_FAMILY_ROOM_MODULE_SHA256} from '../../web/petz/native-family-room-construction.js';
import test from 'node:test';import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeMouseSpriteConstruction} from '../../web/petz/native-mouse-sprite-construction.js';
import {createNativeMouseIdleState} from '../../web/petz/native-mouse-idle-state.js';
import {NATIVE_AREA_TABLES} from '../../web/petz/native-area-construction.js';
import {createNativeMouseStateMachine} from '../../web/petz/native-mouse-state-machine.js';
test('idle Mouse builds its candidate-query adapter only on the due update',()=>{
 const f=fixture(),NativeProxy=Proxy;let worldAdapters=0;
 f.s.field3d68=0;f.s.flag3d64=1;
 globalThis.Proxy=new NativeProxy(NativeProxy,{construct(type,args){
  if(args[0]===f.world)worldAdapters++;return Reflect.construct(type,args);
 }});
 try{
  for(let i=0;i<101;i++)f.api.execute(f.actor,0,0);
  assert.equal(f.s.field3d68,101);assert.equal(worldAdapters,0);
  f.api.execute(f.actor,0,0);
  assert.equal(f.s.field3d68,0);assert.equal(worldAdapters,1);assert.equal(f.heap.stackDiagnostics().frames,0);
 }finally{globalThis.Proxy=NativeProxy;}
});
function fixture(){const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(0xa5)}),events=[],world={...heap.hostServices,getShlGlobals:()=>({flag2d:1,flag2b:0}),global66a810:{field50:0},global66a820:{field0:{},field110:[],field114:0,flag109:0},getNativeMouseIdleStackBytes:()=>new Uint8Array(0x78).fill(0xa5),popNativeMouseIdleScript:()=>1};const actor=createNativeMouseSpriteConstruction(world).construct(world.allocateNativePetConstruction(0x3dd4));world.invokeNativeMouseActivationVirtual=(o,t,slot,...args)=>{events.push([slot,...args]);if(slot===0xe4||slot===0xe8)return 1;if(slot===0xd0)return{field4:0};if(slot===0x4a4)return actor;if(slot===0x34){args[0].field0=12;args[0].field4=16;return args[0];}return 0;};return{heap,world,events,actor,s:actor.execution,api:createNativeMouseIdleState(world)};}
test('idle entry resets live fields and clears attachment, then advances original counter and playback',()=>{const f=fixture();f.s.field3d68=99;f.s.flag3d64=1;f.api.execute(f.actor,1,0);assert.equal(f.s.field31f8,0);assert.equal(f.s.field3d68,1);assert.equal(f.s.flag3da0,1);assert.equal(f.s.flag3d64,1);assert.deepEqual(f.events.map(x=>x[0]),[0xe8,0xdc,0xac,0x380,0xd0]);assert.equal(f.heap.stackDiagnostics().frames,0);});
test('scene gate reloads actor species flag between independent enable queries',()=>{const f=fixture();f.s.flag3d5c=1;f.world.invokeNativeMouseActivationVirtual=(o,t,slot)=>{f.events.push(slot);if(slot===0xe4){f.s.flag3d5c=0;return 1;}return 0;};f.api.execute(f.actor,1,0);assert.deepEqual(f.events,[0xe4,0xe8]);assert.equal(f.s.field3d68,0);assert.equal(f.heap.stackDiagnostics().frames,0);});
test('leaving clears activation flag without playback',()=>{const f=fixture();f.s.flag3da0=1;f.api.execute(f.actor,0,1);assert.equal(f.s.flag3da0,0);assert.deepEqual(f.events.map(x=>x[0]),[0xe8]);});
test('threshold query uses real owned predicate vectors and frees all temporary allocations',()=>{const f=fixture();f.s.field3d68=101;f.s.flag3d64=1;const count=f.heap.diagnostics().heapAllocations;f.api.execute(f.actor,0,0);assert.equal(f.s.field3d68,0);assert.equal(f.heap.diagnostics().heapAllocations,count);assert.equal(f.heap.stackDiagnostics().frames,0);assert.ok(f.events.some(x=>x[0]===0x4b0));});
test('threshold predicate reads real Mouse unavailable and adjective slots without a predicate substitute',()=>{
 for(const unavailable of[0,1]){const f=fixture();f.s.field3d68=101;f.s.flag3d64=1;f.s.flag3da3=1;f.s.flag1c8=unavailable;f.s.field3ae0=7;f.world.global66a820.field110=[f.actor];f.world.global66a820.field114=1;let draws=0;f.world.nextRandom=()=>{draws++;return 0;};const before=f.heap.diagnostics().heapAllocations;f.api.execute(f.actor,0,0);assert.equal(draws,unavailable?0:1);assert.equal(f.heap.diagnostics().heapAllocations,before);assert.equal(f.heap.stackDiagnostics().frames,0);assert.equal(f.s.field3d68,0);}
});
test('Mouse inherited horizon query uses actual relative target point and current Area floor',()=>{
 const f=fixture();delete f.world.invokeNativeMouseActivationVirtual;f.world.global66ab54=null;f.world.global66aacc=null;f.world.global66a820={field0:NATIVE_AREA_TABLES.root};f.world.resolveReferenceLinkHead=(a,o)=>a.execution['field'+o.toString(16)];const target=createNativeMouseSpriteConstruction(f.world).construct(f.world.allocateNativePetConstruction(0x3dd4));target.stateMachine.field4=0;const table=f.s.field0,before=f.heap.diagnostics().heapAllocations;
 assert.equal(f.api.invoke(f.actor,table,0x364,null),0);
 Object.assign(target.execution,{field140:10,field144:20,field148:30,field14c:40});assert.equal(f.api.invoke(f.actor,table,0x364,target),false);
 Object.assign(target.execution,{field144:-40,field14c:-20});assert.equal(f.api.invoke(f.actor,table,0x364,target),true);
 target.stateMachine.field4=1;assert.equal(f.api.invoke(f.actor,table,0x364,target),true);assert.equal(f.heap.stackDiagnostics().frames,0);assert.equal(f.heap.diagnostics().heapAllocations,before);
 assert.throws(()=>f.api.invoke(f.actor,{...table},0x364,target),/virtual/);
});
test('native threshold failure unwinds completed query owners; host failure retains native prefix',()=>{for(const native of [true,false]){const f=fixture();f.s.field3d68=101;const count=f.heap.diagnostics().heapAllocations,original=f.world.invokeNativeMouseActivationVirtual,error=Object.assign(Error('predicate child'),native?{nativeCode:7}:{});f.world.invokeNativeMouseActivationVirtual=(...args)=>{if(args[2]===0x380)throw error;return original(...args);};assert.throws(()=>f.api.execute(f.actor,0,0),e=>e===error);assert.equal(f.s.field3d68,0);if(native){assert.equal(f.heap.diagnostics().heapAllocations,count);assert.equal(f.heap.stackDiagnostics().frames,0);}else{assert.ok(f.heap.diagnostics().heapAllocations>count);assert.equal(f.heap.stackDiagnostics().frames,1);}}});
test('partial predicate constructor failure unwinds its completed arrays and caller vector',()=>{const f=fixture();f.s.field3d68=101;const count=f.heap.diagnostics().heapAllocations,allocate=f.world.allocateNativePetConstruction,error=Object.assign(Error('allocation'),{nativeCode:1});let allocations=0;f.world.allocateNativePetConstruction=n=>{if(++allocations===4)throw error;return allocate(n);};assert.throws(()=>f.api.execute(f.actor,0,0),e=>e===error);assert.equal(f.heap.diagnostics().heapAllocations,count);assert.equal(f.heap.stackDiagnostics().frames,0);});
test('canonical Area and Crib gate actual Mouse activation through both state machines without child substitutes',()=>{for(const table of [NATIVE_AREA_TABLES.root,NATIVE_AREA_TABLES.crib])for(const kind of [0,1]){const f=fixture();delete f.world.invokeNativeMouseActivationVirtual;delete f.world.popNativeMouseIdleScript;f.world.global66a820={field0:table};f.world.nextMilliseconds=()=>1700;f.s.flag3d5c=kind;const api=createNativeMouseStateMachine(f.world),machine=api.construct(f.world.allocateNativePetConstruction(0x48));machine.field44=f.actor;api.transition(machine,1);assert.equal(machine.field4,1);assert.equal(machine.flag40,0);assert.equal(f.s.field3d00.field4,1);assert.equal(f.s.field3d00.flag40,0);assert.equal(f.s.field3d68,0);assert.equal(f.heap.stackDiagnostics().frames,0);}});

test('constructed Adoption Area disables both Mouse species through actual idle state-machine entry',()=>{for(const species of[0,1]){const f=fixture();delete f.world.invokeNativeMouseActivationVirtual;delete f.world.popNativeMouseIdleScript;f.world.getNativeAreaConstructionScratch=()=>new Uint8Array(0x34);f.world.getScriptCallbackGlobals=()=>({field4fc:3});constructNativeAdoptionReference(f.heap,f.heap.registerStaticStorage(new Uint8Array(16)),f.world);const area=createNativeDownloadAreaConstruction(f.world).constructAdoption(f.world.allocateNativePetConstruction(0xc84),{container:'Area/Adoption Center.env',sha256:'45470f0ea8ee6fce089dea9f974d9d0c94667debed0165b18df5728168b7d1e6'});f.world.global66a820=area;f.world.nextMilliseconds=()=>1700;f.s.flag3d5c=species;f.s.field3d68=17;const api=createNativeMouseStateMachine(f.world),machine=api.construct(f.world.allocateNativePetConstruction(0x48));machine.field44=f.actor;const baseline=f.heap.diagnostics();api.transition(machine,1);assert.equal(machine.field4,1);assert.equal(f.s.field3d00.field4,1);assert.equal(f.s.field3d68,17);assert.equal(f.heap.stackDiagnostics().frames,0);assert.deepEqual(f.heap.diagnostics(),baseline);assert.equal(f.api.invoke(area,area.field0,0xe4),0);assert.equal(f.api.invoke(area,area.field0,0xe8),0);assert.throws(()=>f.api.invoke(area,{...area.field0},0xe8),/virtual/);}});

test('canonical Family Room disables one species and admits the other into actual Mouse entry',()=>{
 const f=fixture();delete f.world.invokeNativeMouseActivationVirtual;delete f.world.popNativeMouseIdleScript;
 f.world.global66a820={field0:nativeFamilyRoomTables({container:'Area/Family Room.env',sha256:NATIVE_FAMILY_ROOM_MODULE_SHA256}).root};
 f.s.flag3d5c=1;f.api.execute(f.actor,1,0);assert.equal(f.heap.stackDiagnostics().frames,0);
 f.s.flag3d5c=0;assert.throws(()=>f.api.execute(f.actor,1,0),/Native candidate selection requires getNativePetCandidateSelectionStackBytes/);
 assert.equal(f.s.field31f8,0);assert.equal(f.s.flag3d64,0);assert.equal(f.s.field3378.fieldc,null);assert.equal(f.s.field3240,1);
});


test('canonical Lair Host admission positions actual Mouse before transferring ownership',()=>{
 const f=fixture();delete f.world.invokeNativeMouseActivationVirtual;const lair=createNativeFamilyRoomLair(f.world).construct(f.world.allocateNativePetConstruction(0x3c6c)),s=lair.execution,m=f.actor.execution;Object.assign(s,{field140:100,field144:50,field148:200,field14c:150});Object.assign(m,{field140:0,field144:0,field148:20,field14c:30});const events=[];
 f.world.moveNativeLairChildInside=(owner,child,flag)=>{assert.equal(owner,lair);assert.equal(child,f.actor);assert.equal(flag,0);events.push([m.field140,m.field144,m.field148,m.field14c]);};
 assert.equal(f.api.invoke(s.field3430,NATIVE_LAIR_TABLES.host,0x14,f.actor,0),1);assert.deepEqual(events,[[140,85,160,115]]);assert.equal(f.heap.stackDiagnostics().frames,0);assert.throws(()=>f.api.invoke(s.field3430,{...NATIVE_LAIR_TABLES.host},0x14,f.actor,0),/virtual/);
 assert.throws(()=>f.api.invoke(f.actor.execution.field3430,NATIVE_LAIR_TABLES.host,0x14,f.actor,0),/canonical embedded Host owner/);
});


test('Mouse enters actual Lair child vector and reference head with canonical membership notifications',()=>{
 const f=fixture();delete f.world.invokeNativeMouseActivationVirtual;f.world.global66a810={field4:{fieldc:null}};f.world.resolveReferenceLinkHead=(owner,offset)=>(owner.execution??owner)[`field${offset.toString(16)}`];
 const lair=createNativeFamilyRoomLair(f.world).construct(f.world.allocateNativePetConstruction(0x3c6c)),s=lair.execution;Object.assign(s,{field140:100,field144:50,field148:200,field14c:150});Object.assign(f.actor.execution,{field140:0,field144:0,field148:20,field14c:30});s.flag137=0;s.flag13c=0;
 assert.equal(f.api.invoke(s.field3430,NATIVE_LAIR_TABLES.host,0x14,f.actor,0),1);assert.equal(f.actor.execution.field3b64,s.field3430);assert.equal(s.field3430.field114,1);assert.equal(f.heap.readPointer(s.field3430.field110,0),f.actor);assert.equal(s.flag137,1);assert.equal(s.flag13c,1);assert.equal(f.heap.stackDiagnostics().frames,0);
});

test('Mouse idle canonical Trait calls share real four-row storage and increase/decrease setter clamp',()=>{const f=fixture();delete f.world.invokeNativeMouseActivationVirtual;const raw=f.s.field3d4c.field0,views=createNativeHeapRecordViews(f.heap,raw);views.pointers.add(0);const trait=views.record(0,44);f.api.invoke(trait,trait.field0,0x14,60);assert.equal(trait.field4,100);f.api.invoke(trait,trait.field0,0x18,130);assert.equal(trait.field4,0);f.api.invoke(trait,trait.field0,0x10,45);assert.equal(f.api.invoke(trait,trait.field0,0xc),45);});

test('idle reset dispatch uses inherited ScriptSprite body and retains real type2 failure prefix',()=>{const f=fixture();delete f.world.invokeNativeMouseActivationVirtual;f.world.resetStackFudger=()=>{throw Error('Pet-only wrapper');};f.s.field2fc0=17;f.s.field1d8=23;f.api.invoke(f.actor,f.s.field0,0x84,99,5);assert.equal(f.s.field2fc0,0);assert.equal(f.s.field1d8,0);f.s.field3030=-1;f.s.field302c=71;assert.throws(()=>f.api.invoke(f.actor,f.s.field0,0x84,2,5),/Ballz field3080/);assert.equal(f.s.field3244,-1);assert.equal(f.s.field3248,0);assert.equal(f.s.field3028,71);assert.throws(()=>f.api.invoke(f.actor,{...f.s.field0},0x84,99,5),/virtual/);});


test('canonical Editor gates Mouse species using false imported slot and live signed region count',()=>{const f=fixture();delete f.world.invokeNativeMouseActivationVirtual;const area=createNativeAreaStorage(f.heap,f.world.allocateNativePetConstruction(0x102c),'editor'),table=nativeEditorAreaTables({container:'Area/Editor.env',sha256:'7b0584743d79996b72d035d32c6709caa25522cc533efd23267b2387a0c7c7ba'}).root;area.field0=table;f.world.global66a820=area;const bytes=f.heap.bytes(area,0xd04,4),count=new DataView(bytes.buffer,bytes.byteOffset,4);for(const n of[0,1,-1]){count.setInt32(0,n,true);assert.equal(f.api.invoke(area,table,0xe4),0);assert.equal(f.api.invoke(area,table,0xe8),Number(n!==0));}count.setInt32(0,0,true);for(const species of[0,1]){f.s.flag3d5c=species;f.s.field3d68=17;f.api.execute(f.actor,1,0);assert.equal(f.s.field3d68,17);assert.equal(f.heap.stackDiagnostics().frames,0);}assert.throws(()=>f.api.invoke(area,{...table},0xe4),/virtual/);});

test('per-scene enablement reaches idle logic in rooms whose native gate is disabled',()=>{
 for(const cockroach of [0,1]){
  const f=fixture();f.s.flag3d5c=cockroach;f.s.flag3d64=1;f.s.field3d68=0;
  let closed=false;f.world.nativeSceneOptions={mouseHolesClosed:()=>closed,cockroachesDisabled:()=>closed};
  const invoke=f.world.invokeNativeMouseActivationVirtual;
  f.world.invokeNativeMouseActivationVirtual=(a,t,slot,...args)=>{assert.ok(slot!==0xe4&&slot!==0xe8,'scoped settings replace native room gates');return invoke(a,t,slot,...args);};
  f.api.execute(f.actor,0,0);assert.equal(f.s.field3d68,1);
  closed=true;f.api.execute(f.actor,0,0);assert.equal(f.s.field3d68,1);
  assert.equal(f.heap.stackDiagnostics().frames,0);
 }
});
