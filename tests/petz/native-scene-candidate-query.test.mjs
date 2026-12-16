import {createNativeBannerGlobals} from '../../web/petz/native-banner-globals.js';
import {createNativeBannerSpriteConstruction} from '../../web/petz/native-banner-sprite-construction.js';
import {createNativeMouseSpriteConstruction} from '../../web/petz/native-mouse-sprite-construction.js';
import test from 'node:test';import assert from 'node:assert/strict';
import {createNativeRuntimeMemory,nativeRuntimePointerSlots,tryCopyNativeActorTail} from '../../web/shared/native-runtime-memory.js';
import {createNativeActorStorage,createNativeHeapRecordViews,isNativeBaseActor} from '../../web/petz/native-actor-storage.js';
import {createNativeSceneCandidateQuery,NATIVE_PET_SCENE_PREDICATE} from '../../web/petz/native-scene-candidate-query.js';
import {NATIVE_CURSOR_TABLES} from '../../web/petz/native-cursor-construction.js';
import {NATIVE_CASE_TABLES} from '../../web/petz/native-case-construction.js';
import {NATIVE_BREED_STARTUP_EVIDENCE} from '../../web/petz/native-breed-startup-values.js';
import {NATIVE_FOOTPRINT_TABLES} from '../../web/petz/native-footprint.js';
import {authoredChildBinding} from './admitted-breed-fixture.mjs';
import {NATIVE_WEATHER_PARTICLE_TABLES} from '../../web/petz/native-weather-particles.js';
import {NATIVE_MOUSE_SPRITE_TABLES} from '../../web/petz/native-mouse-sprite-construction.js';
import {createNativeFamilyRoomLair,NATIVE_LAIR_TABLES} from '../../web/petz/native-family-room-lair.js';
import {nativePictureFrameTables,NATIVE_PICTURE_FRAME_MODULES} from '../../web/petz/native-family-room-picture-frame.js';
import {familyToyRoots} from './native-family-toy-get-speed.js';
import {nativeFamilyRoomBackgroundTables} from '../../web/petz/native-family-room-background.js';
import {NATIVE_FAMILY_ROOM_MODULE_SHA256} from '../../web/petz/native-family-room-construction.js';
import {NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY} from '../../web/petz/native-family-room-toy-resource-inventory.js';
function fixture(){const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(0xa5)}),world={...heap.hostServices},ops=createNativeSceneCandidateQuery(world),output={field0:world.allocateNativePetConstruction(4),field4:0,field8:1},filter={field0:NATIVE_PET_SCENE_PREDICATE,fieldc:0};return{heap,world,ops,output,filter};}
const actor=(pet=true,flag=0)=>({execution:{field0:{address:pet?0x5b7e28:0x5b5510},flag1c8:flag,field3430:{flag8:0}}});

test('when a scene and its output share a slot, only the compact walk reloads it after clearing',()=>{
 for(const flags of [0,1]){
  const {ops,heap,output,filter}=fixture(),pet=actor();
  heap.writePointer(output.field0,0,pet);
  const scene={field110:output.field0,field114:1,flag109:1};
  assert.equal(ops.enumerate(scene,output,filter,flags),1);
  assert.equal(heap.readPointer(output.field0,0),flags?pet:null);
 }
});

test('crowded pet scans preserve order, empty slots and appended results across vector growth',()=>{
 const {heap,world,ops,filter}=fixture(),alloc=world.allocateNativePetConstruction;
 const table={address:0x5b7e28};
 const pets=Array.from({length:35},()=>{
  const pet=createNativeActorStorage(heap,alloc(0x4be4),'pet');
  pet.execution.field0=table;pet.execution.flag1c8=0;return pet;
 });
 const scene={field110:pets,field114:pets.length,flag109:1};
 const views=createNativeHeapRecordViews(heap,alloc(12));views.pointers.add(0);
 const out=views.record(0,12);out.field0=null;out.field4=0;out.field8=0;
 function check(expected){
  assert.equal(out.field4,expected.length);
  expected.forEach((pet,i)=>assert.equal(heap.readPointer(out.field0,4*i)===pet,true,'slot '+i));
 }
 for(const count of [8,9,10,11,12,15,16]){
  assert.equal(ops.query({...scene,field114:count},out,filter,16),count);check(pets.slice(0,count));
 }
 assert.equal(ops.query(scene,out,filter,16),35);check(pets);
 pets[17].execution.flag1c8=1;
 assert.equal(ops.query(scene,out,filter,17),35);
 check(pets.map((p,i)=>i===17?null:p));
 pets[17].execution.flag1c8=0;
 assert.equal(ops.query(scene,out,filter),35);
 check([...pets.map((p,i)=>i===17?null:p),...pets]);
});

function compactScene(){
 const {world,heap,output,ops}=fixture(),alloc=world.allocateNativePetConstruction;
 function record(size,pointer){
  const views=createNativeHeapRecordViews(heap,alloc(size));
  views.pointers.add(pointer);
  return views.record(0,size);
 }
 const scene=record(0x118,0x110),filter=record(16,0);
 filter.field0=NATIVE_PET_SCENE_PREDICATE;filter.fieldc=0;
 const table={address:0x5b7e28};
 const actors=Array.from({length:12},()=>{
  const actor=createNativeActorStorage(heap,alloc(0x4be4),'pet');
  actor.execution.field0=table;actor.execution.flag1c8=0;
  return actor;
 });
 scene.field114=actors.length;scene.field110=alloc(4*actors.length);
 actors.forEach((a,i)=>heap.writePointer(scene.field110,4*i,a));
 function query(expected){
  assert.equal(ops.query(scene,output,filter),expected.length);
  expected.forEach((a,i)=>assert.ok(heap.readPointer(output.field0,4*i)===a));
 }
 return {world,heap,scene,filter,actors,query,alloc};
}
test('compact searches reload the scene, filter and destination writer after a class callback',()=>{
 const {world,heap,scene,filter,actors,query,alloc}=compactScene();
 const next=alloc(48),writes=[];
 for(let i=3;i<6;i++)heap.writePointer(next,i*4,actors[i+3]);
 actors[3].execution.field0={address:123};
 for(const index of [7,8])actors[index].execution.field0={address:0x5b5510};
 let temporary;
 world.allocateNativePetConstruction=n=>{
  const bytes=alloc(n);
  if(n===48)temporary=bytes;
  return bytes;
 };
 world.invokeNativeSceneCandidateActorVirtual=(a,table,slot)=>{
  if(slot===0x68)return 0;
  assert.equal(slot,0x10);
  const slots=nativeRuntimePointerSlots(temporary),write=slots.write;
  slots.write=(offset,value)=>{writes.push(offset);write(offset,value);};
  scene.field110=next;scene.field114=6;filter.fieldc=2;
  return 1;
 };
 query([actors[0],actors[1],actors[2],actors[6],actors[7],actors[8]]);
 assert.deepEqual(writes,[12,12,16,16,20,20]);
});
test('a replaced availability getter can end a compact search on the current actor',()=>{
 const {actors,scene,query}=compactScene();
 Object.defineProperty(actors[4].execution,'flag1c8',{get(){scene.field114=5;return 0;}});
 query(actors.slice(0,5));
});

test('borrowed actor copies check the entire tail before writing and respect slot overrides',()=>{
 const {heap,world}=fixture(),alloc=world.allocateNativePetConstruction;
 const from=alloc(64),to=alloc(64),slots=nativeRuntimePointerSlots(from);
 nativeRuntimePointerSlots(to);
 const pet=createNativeActorStorage(heap,alloc(0x4be4),'pet');
 for(let i=0;i<16;i++){heap.writePointer(from,4*i,pet);heap.writePointer(to,4*i,null);}
 const copy=()=>tryCopyNativeActorTail(to,from,16,{},isNativeBaseActor);
 assert.equal(copy(),true);assert.equal(heap.readPointer(to,0),null);
 assert.equal(heap.readPointer(to,60)===pet,true);
 heap.writePointer(to,4,null);
 // Both vectors still need their own valid storage even with shared heap checks.
 const other=fixture(),foreign=other.world.allocateNativePetConstruction(64);
 nativeRuntimePointerSlots(foreign);other.heap.writePointer(foreign,0,null);
 assert.equal(tryCopyNativeActorTail(foreign,from,16,{},isNativeBaseActor),false);
 const target=nativeRuntimePointerSlots(to),descriptor=Object.getOwnPropertyDescriptor(target,'memory');
 Object.defineProperty(target,'memory',{get(){throw Error('must not read slot accessor');}});
 assert.equal(copy(),false);Object.defineProperty(target,'memory',descriptor);
 assert.equal(heap.readPointer(to,4),null);
 const read=slots.read;slots.read=()=>null;
 assert.equal(copy(),false);slots.read=read;
 heap.writePointer(from,60,0x1234567);
 assert.equal(copy(),false);assert.equal(heap.readPointer(to,4),null);
 heap.writePointer(from,60,pet);
 world.freeNativePetConstruction(heap.owner(pet));
 assert.equal(copy(),false);assert.equal(heap.readPointer(to,4),null);
});

test('canonical classification cache retains live actor table, unavailable byte and unknown callback',()=>{
 const f=fixture(),a=actor(false);a.execution.field0=NATIVE_WEATHER_PARTICLE_TABLES.rain.root;
 assert.equal(f.ops.invokeActor(a,0x68),0);assert.equal(f.ops.invokeActor(a,0xc),0);
 a.execution.flag1c8=9;assert.equal(f.ops.invokeActor(a,0x68),9);
 a.execution.field0=NATIVE_MOUSE_SPRITE_TABLES.root;assert.equal(f.ops.invokeActor(a,0x1c),1);assert.equal(f.ops.invokeActor(a,0xc),1);
 const unknown=Object.freeze({address:123});a.execution.field0=unknown;
 f.world.invokeNativeSceneCandidateActorVirtual=(got,table,slot)=>{assert.equal(got,a);assert.equal(table,unknown);assert.equal(slot,0x10);return 77;};
 assert.equal(f.ops.invokeActor(a,0x10),77);
});

test('pet and footprint scans reload the actor table after the unavailable byte',async()=>{
 const f=fixture(),a=actor(),breed=await authoredChildBinding(NATIVE_BREED_STARTUP_EVIDENCE[0]);
 for(const [table,expected] of [[breed.vtable,a],[NATIVE_FOOTPRINT_TABLES.root,null]]){
  a.execution.field0=table;
  assert.equal(f.ops.predicate(f.filter,a),expected);
  assert.equal(f.ops.invokeActor(a,0xc),Number(expected!==null));
 }
 a.execution.field0=breed.vtable;
 Object.defineProperty(a.execution,'flag1c8',{get(){a.execution.field0=NATIVE_FOOTPRINT_TABLES.root;return 0;}});
 assert.equal(f.ops.predicate(f.filter,a),null);
 a.execution.field0={...breed.vtable};
 assert.throws(()=>f.ops.predicate(f.filter,a),/invokeNativeSceneCandidateActorVirtual/);
});

test('mutable and accessor-backed foreign tables retain all classification reads and reclassification',()=>{
 const f=fixture(),a=actor(),table=a.execution.field0;
 assert.equal(f.ops.invokeActor(a,0x10),1);table.address=0x5b5510;assert.equal(f.ops.invokeActor(a,0x10),0);
 let reads=0,address=0x5b7e28;const foreign=Object.freeze({get address(){reads++;return address;}});a.execution.field0=foreign;
 assert.equal(f.ops.invokeActor(a,0x10),1);const first=reads;assert.equal(f.ops.invokeActor(a,0x10),1);assert.equal(reads,first*2);
 address=0x5b5510;assert.equal(f.ops.invokeActor(a,0x10),0);
 let traps=0;a.execution.field0=new Proxy(Object.freeze({address:0x5b7e28}),{get(target,key,receiver){if(key==='address')traps++;return Reflect.get(target,key,receiver);}});
 assert.equal(f.ops.invokeActor(a,0x10),1);const firstTraps=traps;assert.equal(f.ops.invokeActor(a,0x10),1);assert.equal(traps,firstTraps*2);
});
test('the cursor class stays separate from live availability and mutable tables at its address',()=>{
 const {ops}=fixture(),a=actor(),table=NATIVE_CURSOR_TABLES.root;
 a.execution.field0=table;
 assert.equal(ops.invokeActor(a,0x10),0);
 a.execution.flag1c8=1;
 assert.equal(ops.invokeActor(a,0x68),1);
 a.execution.flag1c8=0;
 assert.equal(ops.invokeActor(a,0x68),0);
 a.execution.field0={...table};
 assert.equal(ops.invokeActor(a,0x10),0);
 a.execution.field0.address=0x5b7e28;
 assert.equal(ops.invokeActor(a,0x10),1);
});

test('registered external toy tables retain live classification while module toys are cached',async()=>{
 const {registerNativeExeFamilyRoomToy}=await import('../../web/petz/native-family-room-toy-construction.js');
 const f=fixture(),a=actor(false);
 let address=0,reads=0;
 const root=Object.freeze({get address(){reads++;return address;}});
 registerNativeExeFamilyRoomToy({root,host:{},member:{}},'clot');
 a.execution.field0=root;
 assert.equal(f.ops.invokeActor(a,0x10),0);
 const firstReads=reads;
 assert.equal(f.ops.invokeActor(a,0x10),0);
 assert.equal(reads,firstReads*2);
 address=0x5b7e28;
 assert.equal(f.ops.invokeActor(a,0x10),1);
});

test('social flags0 filters direct children only into real borrowed pointer vector',()=>{
 const f=fixture(),pet=actor(),hidden=actor(true,1),nonpet=actor(false),nested=actor();pet.execution.field3430={flag8:1,field110:[nested],field114:1,flag109:0};
 const scene={field110:[pet,null,hidden,nonpet],field114:4,flag109:0};assert.equal(f.ops.query(scene,f.output,f.filter,0),1);assert.equal(f.heap.pointerWords(f.output.field0)[0],pet);
 assert.equal(f.ops.query(scene,f.output,f.filter,16),1);assert.equal(f.output.field4,1);
 f.filter.fieldc=2;assert.equal(f.ops.query(scene,f.output,f.filter,16),1);assert.equal(f.heap.pointerWords(f.output.field0)[0],nonpet);
});
test('flags2 recurses depth-first and flags1 retains rejected null slots',()=>{
 const f=fixture(),first=actor(),nested=actor(),last=actor();first.execution.field3430={flag8:1,field110:[nested],field114:1,flag109:0};
 const scene={field110:[first,last],field114:2,flag109:0};assert.equal(f.ops.query(scene,f.output,f.filter,2),3);assert.deepEqual(f.heap.pointerWords(f.output.field0).slice(0,3),[first,nested,last]);
 scene.field110=[null,actor(false),first];scene.field114=3;scene.flag109=1;f.ops.query(scene,f.output,f.filter,17);assert.deepEqual(f.heap.pointerWords(f.output.field0).slice(0,3),[null,null,first]);
});
test('predicate captures inversion before virtual IsPet and source reload follows predicate mutation',()=>{
 const f=fixture(),foreign=actor(),replacement=actor();foreign.execution.field0={address:123};const scene={field110:[foreign],field114:1,flag109:0};
 f.world.invokeNativeSceneCandidateActorVirtual=(a,t,slot)=>{if(slot===0x68)return 0;f.filter.fieldc=2;scene.field110=[replacement];return 1;};
 assert.equal(f.ops.query(scene,f.output,f.filter),1);assert.equal(f.heap.pointerWords(f.output.field0)[0],replacement);
});
test('native predicate error frees owned query temporary without destroying borrowed output',()=>{
 const f=fixture(),foreign=actor();foreign.execution.field0={address:123};const error=Object.assign(new Error('native predicate'),{nativeCode:2}),freed=[];
 const free=f.world.freeNativePetConstruction;f.world.freeNativePetConstruction=p=>{freed.push(f.heap.bytes(p).length);free(p);};f.world.invokeNativeSceneCandidateActorVirtual=()=>{throw error;};
 assert.throws(()=>f.ops.query({field110:[foreign],field114:1,flag109:0},f.output,f.filter),e=>e===error);assert.deepEqual(freed,[1,4]);assert.equal(f.heap.bytes(f.output.field0).length,4);assert.equal(f.output.field4,0);
});
test('stack predicate mode is raw DWORD even when its reused reference view marks c as pointer',async()=>{
 const {createNativeHeapRecordViews}=await import('../../web/petz/native-actor-storage.js');const f=fixture(),raw=f.world.allocateNativePetConstruction(16),views=createNativeHeapRecordViews(f.heap,raw);views.pointers.add(0);views.pointers.add(12);const filter=views.record(0,16);filter.field0=NATIVE_PET_SCENE_PREDICATE;filter.fieldc=0;
 assert.equal(filter.fieldc,null);const pet=actor();assert.equal(f.ops.predicate(filter,pet),pet);
 new DataView(f.heap.bytes(raw).buffer).setInt32(12,2,true);assert.equal(f.ops.predicate(filter,pet),null);
});
test('scene policies4 and8 preserve last-child and all-child selection',()=>{
 const f=fixture(),first=actor(),last=actor(),scene={field110:[first,last],field114:2,field10c:1};
 f.ops.query(scene,f.output,f.filter,4);assert.deepEqual(f.heap.pointerWords(f.output.field0).slice(0,f.output.field4),[last]);
 scene.field10c=3;f.ops.query(scene,f.output,f.filter,24);assert.deepEqual(f.heap.pointerWords(f.output.field0).slice(0,f.output.field4),[first,last]);
});


test('kind predicate dispatch reloads predicate and actor tables after unavailable, capturing inversion before result',()=>{
 const f=fixture(),a=actor(),calls=[];a.execution.field0={address:123};
 f.filter.field0={address:0x5a799c};
 f.world.invokeNativeSceneCandidateActorVirtual=(value,table,slot)=>{
  calls.push([table.address,slot]);
  if(slot===0x68){f.filter.field0=NATIVE_PET_SCENE_PREDICATE;f.filter.fieldc=2;a.execution.field0={address:456};return 0;}
  f.filter.fieldc=0;return 0;
 };
 assert.equal(f.ops.predicate(f.filter,a),a);assert.deepEqual(calls,[[123,0x68],[456,0x10]]);
 f.filter.field0={address:0x5a799c};f.filter.fieldc=0;
 f.world.invokeNativeSceneCandidateActorVirtual=(value,table,slot)=>{calls.push([table.address,slot]);return slot===0x1c?1:0;};
 assert.equal(f.ops.predicate(f.filter,a),a);assert.equal(calls.at(-1)[1],0x1c);
});

test('kind predicate filters real canonical ENV and toy actors through unavailable byte and inherited false kind',async()=>{
 const {createNativeAdoptionBackgroundConstruction}=await import('../../web/petz/native-adoption-background-construction.js');
 const {constructNativeAdoptionEnvironmentSprite}=await import('../../web/petz/native-adoption-sprite-construction.js');
 const {createNativeAdoptionDoor}=await import('../../web/petz/native-adoption-door.js');
 const {createNativeAdoptionStarterToyConstruction}=await import('../../web/petz/native-adoption-starter-toy-construction.js');
 const {createNativeAdoptionBallConstruction}=await import('../../web/petz/native-adoption-ball-construction.js');
 const {NATIVE_TOY_RESOURCE_INVENTORY}=await import('../../web/petz/native-toy-resource-inventory.js');
 const f=fixture(),alloc=n=>f.world.allocateNativePetConstruction(n),module={container:'Area/Adoption Center.env',sha256:'45470f0ea8ee6fce089dea9f974d9d0c94667debed0165b18df5728168b7d1e6'};
 const actors=[constructNativeAdoptionEnvironmentSprite(f.heap,alloc(0x3d2c),f.world,module),createNativeAdoptionDoor(f.world).construct(alloc(0x3ca4))];
 for(const kind of ['background','post'])actors.push(createNativeAdoptionBackgroundConstruction(f.world).construct(alloc(0x3c84),module,kind));
 for(const [kind,name,size]of [['milk','Milk Bottle',0x3cb4],['bone','Bone',0x3cb4],['star','Rubber Star Ball',0x3c7c],['yarn','Yarn Ball',0x3cdc]]){
  const source=NATIVE_TOY_RESOURCE_INVENTORY.find(row=>row.container===`Toyz/${name}.toy`),owner={container:source.container,sha256:source.sha256};
  actors.push(['milk','bone'].includes(kind)?createNativeAdoptionStarterToyConstruction(f.world).construct(alloc(size),kind,owner):createNativeAdoptionBallConstruction(f.world).construct(alloc(size),kind,owner));
 }
 f.filter.field0={address:0x5a799c};
 for(const a of actors){
  a.execution.flag1c8=0;f.filter.fieldc=0;assert.equal(f.ops.predicate(f.filter,a),null);
  f.filter.fieldc=2;assert.equal(f.ops.predicate(f.filter,a),a);
  a.execution.flag1c8=1;assert.equal(f.ops.predicate(f.filter,a),null);
  a.execution.flag1c8=0;const forged={execution:{field0:{...a.execution.field0},flag1c8:0}};assert.throws(()=>f.ops.predicate(f.filter,forged),/invokeNativeSceneCandidateActorVirtual/);
 }
});


test('native count scans all direct predicates before recursive children without allocation',()=>{
 const f=fixture(),a=actor(),b=actor(),c=actor();a.execution.field3430={flag8:1,field110:[c],field114:1,field10c:3};
 const scene={field110:[a,b],field114:2,field10c:3};
 assert.equal(f.ops.count(scene,f.filter,0),2);assert.equal(f.ops.count(scene,f.filter,2),3);assert.equal(f.ops.count(scene,f.filter,8),3);
 scene.field10c=1;assert.equal(f.ops.count(scene,f.filter,4),1);
 f.world.allocateNativePetConstruction=()=>{throw Error('count cannot allocate');};assert.equal(f.ops.count(scene,f.filter,2),3);
});

test('candidate and frame queries read live weather flags and respect the scene override',async()=>{
 const {createNativeWeatherDormancy}=await import('../../web/petz/native-weather-dormancy.js');
 const {createNativeWorldFrameOutput}=await import('../../web/petz/native-world-frame-output.js');
 const {createNativeWeatherParticles}=await import('../../web/petz/native-weather-particles.js');
 const {world,ops,filter}=fixture(),weather=world.nativeWeatherDormancy=createNativeWeatherDormancy(world);
 const frames=createNativeWorldFrameOutput(world),visible=frames.constructPredicate({});
 filter.fieldc=2;
 for(const kind of ['rain','snow']){
  const actor=createNativeWeatherParticles(world).construct(world.allocateNativePetConstruction(0x3c84),kind);
  weather.active(actor);
  const draw=()=>frames.invokePredicate(visible,visible.field0,0xc,actor);
  for(const flag of [0,1,0,255]){
   actor.execution.flag1c8=flag;
   assert.equal(ops.predicate(filter,actor),flag?null:actor);
   assert.equal(draw(),flag?null:actor);
  }
  world.isNativeSceneActorUnavailable=()=>0;
  assert.equal(draw(),actor);
  delete world.isNativeSceneActorUnavailable;
  weather.setEnabled(false);
  assert.equal(weather.particle(actor),false);
  weather.setEnabled(true);
  assert.equal(weather.unavailableByte(actor),true);
  weather.forget(actor);
  assert.equal(weather.particle(actor),false);
 }
 frames.destroyPredicate(visible);
});

test('admission screens canonical Hart and weather owners, rejecting forged tables',async()=>{
 const {createNativeHartConstruction}=await import('../../web/petz/native-hart-construction.js');
 const {createNativeWeatherParticles}=await import('../../web/petz/native-weather-particles.js');
 const {createNativeWeatherSpriteConstruction}=await import('../../web/petz/native-weather-sprite-construction.js');
 const f=fixture(),alloc=n=>f.world.allocateNativePetConstruction(n);
 const actors=[createNativeHartConstruction(f.world).construct(alloc(0x3f8c))];
 for(const kind of ['rain','snow']){
  actors.push(createNativeWeatherParticles(f.world).construct(alloc(0x3c84),kind));
  actors.push(createNativeWeatherSpriteConstruction(f.world).construct(alloc(kind==='rain'?0x3c9c:0x3c94),kind));
 }
 for(const a of actors){
  a.execution.flag1c8=0;f.filter.fieldc=0;assert.equal(f.ops.predicate(f.filter,a),null);
  f.filter.fieldc=2;assert.equal(f.ops.predicate(f.filter,a),a);
  a.execution.flag1c8=1;assert.equal(f.ops.predicate(f.filter,a),null);
  const foreign={execution:{field0:{address:a.execution.field0.address},flag1c8:0}};
  assert.throws(()=>f.ops.predicate(f.filter,foreign),/invokeNativeSceneCandidateActorVirtual/);
 }
});

test('Family Room and Case candidates preserve pet/kind classification and live unavailable screening',()=>{
 const f=fixture(),module={container:'Area/Family Room.env',sha256:NATIVE_FAMILY_ROOM_MODULE_SHA256},lair=createNativeFamilyRoomLair(f.world).construct(f.world.allocateNativePetConstruction(0x3c6c),module),tables=[NATIVE_CASE_TABLES.root,NATIVE_LAIR_TABLES.root,lair.execution.field0,...['background','foreground','weather','fire'].map(kind=>nativeFamilyRoomBackgroundTables(module,kind).root),...NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY.flatMap(module=>NATIVE_PICTURE_FRAME_MODULES[module.container]?[nativePictureFrameTables(module).root]:familyToyRoots(module))];
 for(const table of tables){const a=actor(false);a.execution.field0=table;for(const predicate of [NATIVE_PET_SCENE_PREDICATE,{address:0x5a799c}]){f.filter.field0=predicate;f.filter.fieldc=0;assert.equal(f.ops.predicate(f.filter,a),null);f.filter.fieldc=2;assert.equal(f.ops.predicate(f.filter,a),a);a.execution.flag1c8=1;assert.equal(f.ops.predicate(f.filter,a),null);a.execution.flag1c8=0;}a.execution.field0={...table};assert.throws(()=>f.ops.predicate(f.filter,a),/invokeNativeSceneCandidateActorVirtual/);}
});

test('actual MouseSprite matches original Character and Mouse predicates while staying outside Pet queries',()=>{const f=fixture(),mouse=createNativeMouseSpriteConstruction(f.world).construct(f.world.allocateNativePetConstruction(0x3dd4)),scene={field110:[mouse],field114:1,flag109:0};mouse.execution.flag1c8=0;for(const [address,expected] of [[0x5b1538,1],[0x5a799c,1],[0x5a76e0,0]]){f.filter.field0={address};assert.equal(f.ops.query(scene,f.output,f.filter,16),expected);}mouse.execution.flag1c8=1;f.filter.field0={address:0x5b1538};assert.equal(f.ops.query(scene,f.output,f.filter,16),0);});

test('actual Application Banner is excluded by native kind, character and pet predicates while unavailable is live',()=>{
 const f=fixture(),exits=[];f.world.registerNativeExitHandler=fn=>exits.push(fn);createNativeBannerGlobals(f.world,f.heap).initialize();const banner=createNativeBannerSpriteConstruction(f.world).construct(f.world.allocateNativePetConstruction(0x3ec4));
 for(const address of [0x5a76e0,0x5a799c,0x5b1538]){
  const filter={field0:{address},fieldc:0};assert.equal(f.ops.predicate(filter,banner),null);
  filter.fieldc=2;assert.equal(f.ops.predicate(filter,banner),banner);
  banner.execution.flag1c8=1;assert.equal(f.ops.predicate(filter,banner),null);banner.execution.flag1c8=0;
 }
});

test('query reads live interior pointer views and preserves adjacent owner words',()=>{
 const f=fixture(),first=actor(),second=actor(),raw=f.world.allocateNativePetConstruction(16),left={},right={};f.heap.writePointer(raw,0,left);f.heap.writePointer(raw,4,first);f.heap.writePointer(raw,8,second);f.heap.writePointer(raw,12,right);const interior=f.heap.bytes(raw,4,8);
 assert.equal(f.ops.query({field110:interior,field114:2,flag109:0},f.output,f.filter),2);assert.deepEqual([f.heap.readPointer(f.output.field0,0),f.heap.readPointer(f.output.field0,4)],[first,second]);assert.equal(f.heap.readPointer(raw,0),left);assert.equal(f.heap.readPointer(raw,12),right);
 assert.throws(()=>f.ops.query({field110:interior,field114:3,flag109:0},f.output,f.filter),/in-bounds/);
});
test('predicate replacement reloads pointer backing while freed captured views still fail',()=>{
 const f=fixture(),first=actor(),next=actor(),raw=f.world.allocateNativePetConstruction(4),replacement=f.world.allocateNativePetConstruction(4);first.execution.field0={address:123};f.heap.writePointer(raw,0,first);f.heap.writePointer(replacement,0,next);const scene={field110:raw,field114:1,flag109:0};
 f.world.invokeNativeSceneCandidateActorVirtual=(_a,_t,slot)=>{if(slot===0x68)return 0;scene.field110=replacement;f.world.freeNativePetConstruction(raw);return 1;};
 assert.equal(f.ops.query(scene,f.output,f.filter),1);assert.equal(f.heap.readPointer(f.output.field0,0),next);scene.field110=raw;assert.throws(()=>f.ops.query(scene,f.output,f.filter),/not been freed/);
});

test('basket predicate 5b63e4 asks each candidate +240: only a Basket answers true',()=>{
 const f=fixture(),pet=actor(),utility=actor(false),kase=actor(false),basket=actor(false);kase.execution.field0=NATIVE_CASE_TABLES.root;basket.execution.field0={address:0x5abcd0};
 // 4b8550 calls the candidate's +240: Sprite_Bask 4cfdb0 returns 1; the other classes inherit Alpo 4b2670 (0).
 // The port builds no Basket; its availability byte (+68) comes from the explicit actor hook.
 f.world.invokeNativeSceneCandidateActorVirtual=(a,_t,slot)=>{assert.equal(a,basket);assert.equal(slot,0x68);return a.execution.flag1c8;};
 const filter={field0:{address:0x5b63e4},fieldc:0},scene={field110:[pet,utility,kase,basket],field114:4,flag109:0};
 assert.equal(f.ops.query(scene,f.output,filter,16),1);assert.equal(f.heap.pointerWords(f.output.field0)[0],basket);
});
