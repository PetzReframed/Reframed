import test from 'node:test';import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeSnowSceneProps,nativeSnowScenePropTables,nativeSnowSceneSmokeGlobals} from '../../web/petz/native-snow-scene-props.js';
import {createNativeFilmstripLoading} from '../../web/petz/native-filmstrip-loading.js';
import {createNativeReferenceLink,NATIVE_SPRITE_REFERENCE_LINK_VTABLE} from '../../web/petz/native-reference-link.js';
import {createNativeKitchenPropPhases} from '../../web/petz/native-kitchen-prop-phases.js';
const module={container:'Area/Snow Scene.env',sha256:'3648acbad9c0cf02f4ebc93ca745dd267264668358a227c9cf9988a8210d0d63'};
function fixture(kind='lights'){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(0xa5)}),error={},world={...heap.hostServices,getNativeSnowScenePropsStackBytes:(_a,n)=>new Uint8Array(n).fill(0xa5),getRawMemoryErrorState:()=>error,reportRawMemoryDiagnostic(){},global66a094:null,global66a810:{field4c:null,field50:0},getShlGlobals:()=>({flag2d:1,field368:0})},api=createNativeSnowSceneProps(world),raw=world.allocateNativePetConstruction(kind==='tree'?0x3c6c:0x3c74),actor=api.construct(kind,raw,module);return{heap,world,api,actor,s:actor.execution,raw};
}
for(const kind of ['tree','geeseNS','geeseEW'])test('restored Snow Scene constructs and destroys '+kind+' with the original tables',()=>{
 const f=fixture(kind),tables=nativeSnowScenePropTables(module)[kind],head=kind==='tree'?f.s.field3c60:f.s.field3c68;
 assert.equal(f.s.field0,tables.root);assert.equal(f.s.field3430.field0,tables.host);assert.equal(head.field0,tables.head);
 f.api.deleteActor(f.actor);assert.equal(f.heap.stackDiagnostics().frames,0);
});
function film(){const names=['snowscenelites','SmokeDay','SmokeNight'],rows=names.map((name,i)=>{const bytes=new Uint8Array(24),d=new DataView(bytes.buffer);d.setInt16(0,10+i,true);d.setInt16(2,20+i,true);d.setUint16(8,30,true);d.setUint16(10,40,true);return{field10:new TextEncoder().encode(name+'\0'),field14:i,field1c:1,field18:bytes};});return{fieldc:1,field112:-1,field118:0,field114:{field90:0,field98:0,words:Array(64).fill(0)},field148:{field84:rows,field88:3}};}
test('restored smoke anchors its film to the cabin chimney',()=>{
 const f=fixture('smoke'),strip=film(),bounds=[];
 strip.field148.field84[1].field10=new TextEncoder().encode('Smoke\0');
 Object.assign(f.world,{
  restoredRoomSet:{'Snow Scene':{}},mapNativeLoadInfoId:id=>id,
  constructNativeSnowSceneFilmstrip:()=>strip,loadNativeSnowSceneFilmstrip(){},
  registerNativeSnowSceneProp(){},moveNativeSnowScenePropHere(){},
  invokeNativeSnowScenePropVirtual(_a,_t,slot,r){
   if(slot===0x2c)bounds.push([r.field0,r.field4,r.field8,r.fieldc]);
  },
 });
 f.api.initialize(f.actor,4000,null);
 assert.deepEqual(bounds,[[583,0,623,30]]);
});
for(const kind of['lights','smoke'])test(`${kind} actual constructor preserves padding and deleting destructor releases film, base owners and external links`,()=>{
 const f=fixture(kind),t=nativeSnowScenePropTables(module)[kind];assert.equal(f.s.field0,t.root);assert.equal(f.s.field3430.field0,t.host);assert.equal(f.s.field3c68.field0,t.head);assert.equal(f.s.flag3c60,0);assert.ok(f.raw.subarray(0x3c61,0x3c68).every(x=>x===0xa5));assert.equal(f.s.flag366a,kind==='lights'?1:0);
 const strip=createNativeFilmstripLoading(f.world).construct(f.world.allocateNativePetConstruction(0x150),null);f.s.field3c24=strip;const ref={field0:NATIVE_SPRITE_REFERENCE_LINK_VTABLE,fieldc:null};ref.field4=ref;ref.field8=ref;f.world.resolveReferenceLinkHead=(a,o)=>a.execution['field'+o.toString(16)];createNativeReferenceLink(f.world).assign(ref,f.actor);
 f.api.deleteActor(f.actor,1);assert.equal(ref.fieldc,null);assert.equal(f.heap.diagnostics().heapAllocations,0);assert.equal(f.heap.stackDiagnostics().frames,0);
});
for(const kind of['lights','smoke'])test(`${kind} initializer preserves clone/LoadInfo order, frame bytes, original-vs-cloned library and publication`,()=>{
 const f=fixture(kind),events=[],library={},copied={},strip=film(),root=f.s.field0;
 Object.assign(f.world,{cloneNativeSnowScenePropLibrary(l){assert.equal(l,library);events.push('clone');return copied;},mapNativeLoadInfoId:x=>(events.push('load-info'),x),constructNativeSnowSceneFilmstrip(raw,l){events.push('film');assert.equal(l,kind==='lights'?library:copied);assert.ok(f.heap.bytes(raw).every(x=>x===0));return strip;},loadNativeSnowSceneFilmstrip(x,path){assert.equal(x,f.s.field3c24);events.push(path);},registerNativeSnowSceneProp(){events.push('register');},moveNativeSnowScenePropHere(){events.push('here');},getShlGlobals(){events.push('shell');return{};},invokeNativeSnowScenePropVirtual(a,t,slot,...args){assert.equal(a,f.actor);assert.equal(t,root);if(slot===0x1f4){events.push('init');assert.equal(args[0].field0,4000);assert.equal(args[0].backing[0x306],0xa5);assert.equal(args[1],4);}else if(slot===0x2c){events.push('bounds');assert.deepEqual([args[0].field0,args[0].field4,args[0].field8,args[0].fieldc],kind==='lights'?[10,20,50,50]:[11,21,51,51]);}else{assert.equal(slot,0x1f8);events.push('refresh');}}});
 f.api.initialize(f.actor,4000,library);assert.deepEqual(events.slice(0,3),kind==='lights'?['clone','load-info','init']:['load-info','init','clone']);assert.equal(f.s.field4,copied);assert.equal(f.s.field3c24,strip);assert.deepEqual(strip.field114.words.slice(0,1),[kind==='lights'?0:1]);assert.equal(f.s.field3b6c,kind==='lights'?-40000:-50000);assert.equal(f.s.flag3b78,1);assert.equal(events.at(-1),'refresh');assert.equal(f.heap.stackDiagnostics().frames,0);
 assert.deepEqual(events.slice(5),kind==='lights'?['register','here','shell','bounds','refresh']:['register','bounds','here','refresh']);
});
test('lights loop reset precedes actual inherited update and keeps its automatic rectangle alive across continuation',()=>{
 const f=fixture(),first=film(),second=film(),events=[];f.s.field3c24=first;
 f.world.getShlGlobals=()=>{events.push('shell');f.s.field3c24=second;return{};};
 f.world.invokeNativeSnowScenePropVirtual=(a,t,slot,...args)=>{events.push(slot);if(slot===0x2c)assert.deepEqual([args[0].field0,args[0].field4,args[0].field8,args[0].fieldc],[10,20,50,50]);else assert.equal(slot,0x1f8);};
 const task=f.api.hostUpdateTask(f.actor,function*(a){events.push('base');assert.equal(a,f.actor);yield 'pending';events.push('done');});assert.equal(task.next().value,'pending');assert.equal(f.heap.stackDiagnostics().frames,1);assert.deepEqual(events,['shell',0x2c,'base']);assert.equal(task.next().done,true);assert.deepEqual(events,['shell',0x2c,'base','done',0x1f8]);assert.equal(f.heap.stackDiagnostics().frames,0);assert.equal(first.field114.field90,1);assert.equal(second.field114.field90,0);
});
test('Smoke shares native previous-state bytes between instances, never calls Alpo update and only refreshes on third ticks',()=>{
 const f=fixture('smoke'),second=f.api.construct('smoke',f.world.allocateNativePetConstruction(0x3c74),module),one=film(),two=film(),events=[];f.s.field3c24=one;second.execution.field3c24=two;let tick=1;f.world.getShlGlobals=()=>({field368:tick});f.world.invokeNativeSnowScenePropVirtual=(a,t,slot)=>{assert.equal(slot,0x1f8);events.push(a);};const base=function*(){assert.fail('Smoke has no inherited update call');};
 f.api.hostUpdate(f.actor,base);const state=nativeSnowSceneSmokeGlobals(f.actor,module);assert.equal(state[0x28]&1,1);assert.equal(state[0],0);assert.equal(events.length,0);
 f.s.flag3c60=1;tick=3;f.api.hostUpdate(f.actor,base);assert.equal(state[0],1);assert.equal(one.field114.words[0],2);
 two.field114.field90=4;two.field114.field98=2;tick=6;f.api.hostUpdate(second,base);assert.equal(state[0],0);assert.equal(two.field114.field90,1);assert.equal(two.field114.field98,0);assert.equal(two.field114.words[0],1);assert.deepEqual(events,[f.actor,second]);
});
test('initializer Filmstrip-constructor failure frees only unpublished allocation, retaining earlier cloned library',()=>{
 const f=fixture(),before=f.heap.diagnostics().heapAllocations,copied={};Object.assign(f.world,{cloneNativeSnowScenePropLibrary:()=>copied,mapNativeLoadInfoId:x=>x,invokeNativeSnowScenePropVirtual(){},constructNativeSnowSceneFilmstrip(){throw{nativeCode:17};}});
 assert.throws(()=>f.api.initialize(f.actor,4000,{}),e=>e.nativeCode===17);assert.equal(f.s.field4,copied);assert.equal(f.s.field3c24,0);assert.equal(f.heap.diagnostics().heapAllocations,before);assert.equal(f.heap.stackDiagnostics().frames,0);
});
test('lights native update failure releases its automatic frame; foreign tables stay explicit',()=>{
 const f=fixture(),strip=film();strip.field114.field90=1;f.s.field3c24=strip;
 assert.throws(()=>f.api.hostUpdate(f.actor,function*(){throw{nativeCode:19};}),e=>e.nativeCode===19);assert.equal(f.heap.stackDiagnostics().frames,0);
 assert.throws(()=>f.api.invoke(f.actor,{...f.s.field0},0x188),/invokeUnknownNativeSnowScenePropVirtual/);assert.throws(()=>nativeSnowScenePropTables({...module,sha256:'bad'}),/verified/);
});
test('shared Host router preserves lights inherited continuation and Smoke cadence without an inherited call',()=>{
 for(const kind of['lights','smoke']){
  const f=fixture(kind),events=[],strip=film();f.s.field3c24=strip;let tick=1;
  Object.assign(f.world,{getShlGlobals:()=>({field368:tick}),runNativeKitchenPropBaseUpdate:function*(actor){assert.equal(f.heap.owner(actor),f.heap.owner(f.actor));events.push('base');yield 'pending';},invokeNativeSnowScenePropVirtual(a,t,slot){events.push(slot);}});
  const phases=createNativeKitchenPropPhases(f.world),task=phases.invokeHostTask(f.raw,f.s.field3430.field0,8);
  if(kind==='lights'){assert.equal(task.next().value,'pending');assert.equal(f.heap.stackDiagnostics().frames,1);assert.equal(task.next().done,true);assert.deepEqual(events,[0x2c,'base',0x1f8]);}
  else{assert.equal(task.next().done,true);assert.deepEqual(events,[]);tick=3;phases.invokeHost(f.raw,f.s.field3430.field0,8);assert.deepEqual(events,[0x1f8]);assert.equal(strip.field114.words[0],1);}
  assert.equal(f.heap.stackDiagnostics().frames,0);
 }
});
test('shared draw router skips hidden lights and forwards the actual current film, bounds and native color when visible',()=>{
 for(const kind of['lights','smoke']){
  const f=fixture(kind),strip={fieldc:1,field112:17},clip={},bounds={},surface={},calls=[];f.s.field3c24=strip;
  f.world.drawNativeBitmap=(...args)=>{calls.push(args);return 31;};const phases=createNativeKitchenPropPhases(f.world);
  phases.invoke(f.raw,f.s.field0,0x74,clip,bounds,surface,9);assert.equal(calls.length,kind==='lights'?0:1);
  f.s.flag3c60=1;assert.equal(phases.invoke(f.raw,f.s.field0,0x74,clip,bounds,surface,123),31);assert.deepEqual(calls.at(-1),[strip,17,surface,bounds,clip,253]);
 }
});
