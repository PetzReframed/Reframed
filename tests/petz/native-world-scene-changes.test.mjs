import {createNativeFootprint} from '../../web/petz/native-footprint.js';
import {createNativePetUtilitySprites} from '../../web/petz/native-pet-utility-sprites.js';
import {createNativeMouseSpriteConstruction} from '../../web/petz/native-mouse-sprite-construction.js';
import {NATIVE_BANNER_SPRITE_TABLES} from '../../web/petz/native-banner-sprite-construction.js';
import {NATIVE_HART_TABLES} from '../../web/petz/native-hart-construction.js';
import {NATIVE_WEATHER_PARTICLE_TABLES} from '../../web/petz/native-weather-particles.js';
import {NATIVE_WEATHER_SPRITE_TABLES} from '../../web/petz/native-weather-sprite-construction.js';
import {NATIVE_CASE_TABLES} from '../../web/petz/native-case-construction.js';
import {NATIVE_LAIR_TABLES} from '../../web/petz/native-family-room-lair.js';
import {nativePictureFrameTables,NATIVE_PICTURE_FRAME_MODULES} from '../../web/petz/native-family-room-picture-frame.js';
import {familyToyRoots} from './native-family-toy-get-speed.js';
import {nativeFamilyRoomBackgroundTables} from '../../web/petz/native-family-room-background.js';
import {NATIVE_FAMILY_ROOM_MODULE_SHA256} from '../../web/petz/native-family-room-construction.js';
import {NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY} from '../../web/petz/native-family-room-toy-resource-inventory.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeWorldSceneChanges} from '../../web/petz/native-world-scene-changes.js';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeReferenceLink} from '../../web/petz/native-reference-link.js';
function fixture(){
 const events=[],heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(0xa5)}),queue={field4:0};
 const world={...heap.hostServices,getNativeResourceLibraryModuleQueue:()=>queue,resolveReferenceLinkHead:a=>a.head};
 const alloc=world.allocateNativePetConstruction,free=world.freeNativePetConstruction;
 world.allocateNativePetConstruction=n=>{events.push(['alloc',n]);return alloc(n);};
 world.freeNativePetConstruction=p=>{events.push(['free',heap.bytes(p).length]);free(p);};
 const manager={field4c:[],field50:0};return{world,heap,queue,manager,events,run:()=>createNativeWorldSceneChanges(world).resolveWorldSceneChanges(manager)};
}
function actor(id,marked=1,pet=false){const a={execution:{field0:{address:pet?0x5b7e28:0x5b5510},flag1c8:marked,field4900:-1,field3694:id},field130:{field4:0},id};a.head={};a.head.field4=a.head;a.head.field8=a.head;return a;}
test('empty and unmarked passes still allocate/free native empty vector',()=>{
 const f=fixture();f.run();assert.deepEqual(f.events,[['alloc',0],['free',0]]);
 f.events.length=0;f.manager.field4c=[actor(1,0)];f.manager.field50=1;f.run();assert.deepEqual(f.events,[['alloc',0],['free',0]]);
});
test('pending pet partner precedes pet; destructor clearing retained links suppresses duplicate deletion',()=>{
 const f=fixture(),pet=actor(1,1,true),partner=actor(2,0);pet.execution.field4900=2;
 f.manager.field4c=[pet,pet];f.manager.field50=2;f.world.global66a85c=[partner];f.world.global66a860=1;
 const deleted=[],links=createNativeReferenceLink(f.world);
 f.world.invokeNativeWorldSceneChangeVirtual=(a,table,slot,flag)=>{
  assert.equal(table,a.execution.field0);assert.equal(slot,0);assert.equal(flag,1);deleted.push(a.id);
  while(a.head.field4!==a.head)links.unlink(a.head.field4);
 };
 f.run();assert.deepEqual(deleted,[2,1]);assert.equal(pet.head.field4,pet.head);assert.equal(partner.head.field4,partner.head);
 assert.deepEqual(f.events.filter(e=>e[0]==='alloc').map(e=>e[1]),[0,16,32,64]);
});
test('native destructor error releases real reference rings; unsupported host failure preserves reached ownership',()=>{
 for(const native of [true,false]){
  const f=fixture(),a=actor(1);f.manager.field4c=[a];f.manager.field50=1;
  const error=new Error('deleting destructor');if(native)error.nativeCode=7;
  f.world.invokeNativeWorldSceneChangeVirtual=()=>{throw error;};
  assert.throws(f.run,e=>e===error);assert.equal(a.head.field4===a.head,native);
  assert.equal(f.events.some(e=>e[0]==='free'&&e[1]===16),native);
 }
});
test('positive deferred module queue flushes after deletion and before reference-vector release',()=>{
 const f=fixture();f.queue.field0=[17];f.queue.field4=1;
 f.world.freeLibrary=m=>f.events.push(['library',m]);f.run();
 assert.deepEqual(f.events,[['alloc',0],['library',17],['free',0]]);assert.equal(f.queue.field4,0);
});
test('unresolved partner is a fault and retains original completed allocation',()=>{
 const f=fixture(),a=actor(1,1,true);a.execution.field4900=22;f.manager.field4c=[a];f.manager.field50=1;
 f.world.global66a860=0;assert.throws(f.run,/nonnull actor/);assert.deepEqual(f.events,[['alloc',0]]);
});

test('canonical ENV Adoption and original Door expose unavailable screening; cloned ENV identities remain unsupported',async()=>{
 const {constructNativeAdoptionEnvironmentSprite}=await import('../../web/petz/native-adoption-sprite-construction.js');const f=fixture();Object.assign(f.world,{nextUnixTime:()=>123,nextRandom:()=>0,getNativeNullSprite:()=>null});
 const module={container:'Area/Adoption Center.env',sha256:'45470f0ea8ee6fce089dea9f974d9d0c94667debed0165b18df5728168b7d1e6'},adpt=constructNativeAdoptionEnvironmentSprite(f.heap,f.world.allocateNativePetConstruction(0x3d2c),f.world,module);f.manager.field4c=[adpt,{execution:{field0:{address:0x5bad18},flag1c8:0}}];f.manager.field50=2;f.run();adpt.execution.field0={...adpt.execution.field0};assert.throws(f.run,/invokeNativeWorldSceneChangeVirtual/);
});


test('canonical Hart and weather owners screen live unavailable flags without guessing deletion',()=>{
 for(const table of [NATIVE_HART_TABLES.root,NATIVE_WEATHER_PARTICLE_TABLES.rain.root,NATIVE_WEATHER_PARTICLE_TABLES.snow.root,NATIVE_WEATHER_SPRITE_TABLES.rain.root,NATIVE_WEATHER_SPRITE_TABLES.snow.root]){
  const f=fixture(),a=actor(1,0);a.execution.field0=table;f.manager.field4c=[a];f.manager.field50=1;
  f.run();a.execution.flag1c8=1;let deleted=0;f.world.invokeNativeWorldSceneChangeVirtual=(target,captured,slot,flags)=>{assert.equal(target,a);assert.equal(captured,table);assert.equal(slot,0);assert.equal(flags,1);deleted++;};f.run();assert.equal(deleted,1);
  a.execution.field0={address:table.address};a.execution.flag1c8=0;delete f.world.invokeNativeWorldSceneChangeVirtual;assert.throws(f.run,/invokeNativeWorldSceneChangeVirtual/);
 }
});

test('a weather deletion mark can replace the table before pet and destructor dispatch',()=>{
 for(const kind of ['rain','snow']){
  const f=fixture(),a=actor(21),s=a.execution,captured={address:0xa1b2c3},calls=[];
  s.field0=NATIVE_WEATHER_PARTICLE_TABLES[kind].root;
  Object.defineProperty(s,'flag1c8',{get(){calls.push('mark');s.field0=captured;return 0x101;}});
  f.world.invokeNativeWorldSceneChangeVirtual=(target,table,slot,...args)=>{
   assert.equal(target,a);assert.equal(table,captured);
   calls.push([slot,...args]);return 0;
  };
  f.manager.field4c=[a];f.manager.field50=1;f.run();
  assert.deepEqual(calls,['mark',[0x10],[0,1]]);
 }
});

test('a toy can change tables while the registry reads its deletion mark',()=>{
 const f=fixture(),a=actor(1,0),replacement={};
 const module=NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY.find(row=>!NATIVE_PICTURE_FRAME_MODULES[row.container]&&row.container!=='Toyz/Surprise.toy');
 a.execution.field0=familyToyRoots(module)[0];
 Object.defineProperty(a.execution,'flag1c8',{get(){a.execution.field0=replacement;return 1;}});
 const calls=[];
 f.world.invokeNativeWorldSceneChangeVirtual=(target,table,slot)=>{
  assert.equal(target,a);assert.equal(table,replacement);calls.push(slot);return 0;
 };
 f.manager.field4c=[a];f.manager.field50=1;f.run();
 assert.deepEqual(calls,[0x10,0]);
});

test('Family Room and Case owners use native screening and preserve captured deleting dispatch',()=>{
 const family={container:'Area/Family Room.env',sha256:NATIVE_FAMILY_ROOM_MODULE_SHA256},tables=[NATIVE_CASE_TABLES.root,NATIVE_LAIR_TABLES.root,...['background','foreground','weather','fire'].map(kind=>nativeFamilyRoomBackgroundTables(family,kind).root),...NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY.flatMap(module=>NATIVE_PICTURE_FRAME_MODULES[module.container]?[nativePictureFrameTables(module).root]:familyToyRoots(module))];
 for(const table of tables){
  const f=fixture(),a=actor(1,0);a.execution.field0=table;f.manager.field4c=[a];f.manager.field50=1;f.run();
  a.execution.flag1c8=1;const deleted=[];f.world.invokeNativeWorldSceneChangeVirtual=(target,captured,slot,flag)=>deleted.push([target,captured,slot,flag]);f.run();assert.deepEqual(deleted,[[a,table,0,1]]);
  a.execution.field0={...table};a.execution.flag1c8=0;delete f.world.invokeNativeWorldSceneChangeVirtual;assert.throws(f.run,/invokeNativeWorldSceneChangeVirtual/);
 }
});

test('canonical Banner screens unavailable flag without accepting a forged table',()=>{
 const f=fixture(),banner=actor(101,0);banner.execution.field0=NATIVE_BANNER_SPRITE_TABLES.root;f.manager.field4c=[banner];f.manager.field50=1;f.run();
 banner.execution.field0={...NATIVE_BANNER_SPRITE_TABLES.root};assert.throws(f.run,/invokeNativeWorldSceneChangeVirtual/);
});

test('constructed live Mouse is screened without a deleting callback or leaked temporary vector',()=>{const f=fixture(),mouse=createNativeMouseSpriteConstruction(f.world).construct(f.world.allocateNativePetConstruction(0x3dd4)),before=f.heap.diagnostics().heapAllocations;f.manager.field4c=[mouse];f.manager.field50=1;f.run();assert.equal(f.heap.diagnostics().heapAllocations,before);assert.equal(mouse.execution.flag1c8,0);assert.equal(f.heap.stackDiagnostics().frames,0);});

test('scene retirement deletes a real canonical Utility owner and its retained duplicate references exactly once',()=>{const f=fixture();Object.assign(f.world,{getShlGlobals:()=>({flag2d:1}),global66a094:null,global66a810:f.manager,resolveReferenceLinkHead:(a,n)=>a.execution['field'+n.toString(16)]});const a=createNativePetUtilitySprites(null,f.world).construct(f.world.allocateNativePetConstruction(0x3c6c),1);a.execution.flag1c8=1;f.manager.field4c=[a,a];f.manager.field50=2;f.run();assert.equal(f.heap.diagnostics().heapAllocations,0);assert.equal(f.heap.stackDiagnostics().frames,0);assert.equal(f.events.filter(row=>row[0]==='free'&&row[1]===0x3c6c).length,1);});
test('scene deleting default rejects copied canonical roots without freeing actor ownership',()=>{const f=fixture();Object.assign(f.world,{getShlGlobals:()=>({flag2d:1}),global66a094:null,global66a810:f.manager,resolveReferenceLinkHead:(a,n)=>a.execution['field'+n.toString(16)]});const a=createNativePetUtilitySprites(null,f.world).construct(f.world.allocateNativePetConstruction(0x3c6c),1);const forged={field130:a.field130,execution:{field0:{...a.execution.field0},flag1c8:1,field3c60:a.execution.field3c60}};f.manager.field4c=[forged];f.manager.field50=1;assert.throws(f.run,/recovered captured table/);assert.equal(f.heap.bytes(a).length,0x3c6c);});

test('scene task keeps FootSprite scalar destruction on its existing canonical route',()=>{const f=fixture();Object.assign(f.world,{getShlGlobals:()=>({flag2d:1}),global66a094:null,global66a810:f.manager,resolveReferenceLinkHead:(a,n)=>a.execution['field'+n.toString(16)]});const a=createNativeFootprint(f.world).construct(f.world.allocateNativePetConstruction(0x3c6c),1);a.execution.flag1c8=1;f.manager.field4c=[a,a];f.manager.field50=2;const task=createNativeWorldSceneChanges(f.world).resolveWorldSceneChangesTask(f.manager);assert.equal(task.next().done,true);assert.equal(f.heap.diagnostics().heapAllocations,0);assert.equal(f.heap.stackDiagnostics().frames,0);assert.equal(f.events.filter(row=>row[0]==='free'&&row[1]===0x3c6c).length,1);});
