import test from 'node:test';import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {nativeLoadInfoStorage} from '../../web/petz/native-breed-load-info.js';
import {createNativeFamilyRoomToyFactory} from '../../web/petz/native-family-room-toy-factory.js';
import {nativeFamilyRoomToyKind,nativeFamilyRoomToyTables} from '../../web/petz/native-family-room-toy-construction.js';
import {NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY as inventory} from '../../web/petz/native-family-room-toy-resource-inventory.js';
import {createNativeFamilyRoomToyPhases} from '../../web/petz/native-family-room-toy-phases.js';
import {createNativeLegacyVacuum} from '../../web/petz/native-legacy-vacuum.js';
import {createNativeToyUpdateVirtuals} from '../../web/petz/native-toy-update-virtuals.js';
import {createNativeAlpoGrabbed} from '../../web/petz/native-alpo-grabbed.js';
import {createNativeLightFrameHost} from '../../web/petz/native-light-frame-host.js';
import {createNativeActorStorage} from '../../web/petz/native-actor-storage.js';
import {createNativeAdoptionBallConstruction} from '../../web/petz/native-adoption-ball-construction.js';
import {createNativeAdoptionStarterToyConstruction} from '../../web/petz/native-adoption-starter-toy-construction.js';
import {NATIVE_TOY_RESOURCE_INVENTORY} from '../../web/petz/native-toy-resource-inventory.js';
// Owner-reported game stops (reported-bugs.md, 2026-10-31, worker runtime, Family Room).
const row=container=>{const m=inventory.find(x=>x.container===container);assert.ok(m,container);return m;};
function fixture(){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(0xa5)}),world={...heap.hostServices,global66a094:null,global66a338:{cursor:true},nextRandom:()=>4,getShlGlobals:()=>({flag2d:1,field2f8:300,field2fc:200}),
  getNativeLegacyVacuumStackBytes:(_a,n)=>new Uint8Array(n).fill(0xa5)};
 world.global66a810={field4c:null,field50:0,field4:{fieldc:null}};
 const factory=createNativeFamilyRoomToyFactory(world,heap),info=nativeLoadInfoStorage(world.allocateNativePetConstruction(0x430));heap.bytes(info).fill(0);
 const make=(container,id,selector=0)=>{info.field0=id;info.field308=selector;return factory.getSprite(row(container),info,null);};
 return{heap,world,make};
}
// RF-10B37C28: the held Vacuum's RunAlways (14e0) calls +6c SetShouldIBeDeleted(1) on a seed in its
// nozzle. Every seed table holds AlpoSprite::SetShouldIBeDeleted there (P5 4a85e0 ordinal 6251; the P4
// Exotic and P3 Sunflower modules import the same ordinal, Petz 4 4a3f40 and Petz 3 41e6f0).
test('the held Vacuum deletes a Sunflower seed under its nozzle through the seed +6c',()=>{
 const f=fixture(),vacuum=f.make('Toyz/Vacuum.toy',14004),seed=f.make('Toyz/Sunflower Seeds.toy',11012,1),v=vacuum.execution,s=seed.execution;
 assert.equal(nativeFamilyRoomToyKind(s.field0),'seed');assert.equal(s.field0.rva,0x34e4);
 v.field3c38=f.world.global66a338;Object.assign(v,{field140:0,field144:0,field148:100,field14c:100});
 s.field3acc=31;Object.assign(s,{field140:80,field144:80,field148:90,field14c:90});s.flag1c8=0;s.flag3b68=0;
 const list=f.world.allocateNativePetConstruction(8);f.heap.writePointer(list,0,vacuum);f.heap.writePointer(list,4,seed);
 f.world.global66a810.field4.fieldc={field10c:0,flag109:0,field110:list,field114:2};
 v.field3c24={field10:new TextEncoder().encode('GrabbedA\0'),field114:{field90:1,field98:1}};
 const phases=createNativeFamilyRoomToyPhases(f.world),vac=createNativeLegacyVacuum(f.world,phases.virtual);vac.fixRects(vacuum);
 f.world.resetNativeLegacyVacuumFilm=()=>{};f.world.selectNativeLegacyVacuumGroup=(_film,name)=>{v.pushed=name;};
 vac.runAlways(vacuum,()=>{});
 assert.equal(s.flag1c8,1,'the seed is marked for deletion');assert.equal(v.pushed,'Cleaning');
});
test('every seed, seed box and other Vacuum target routes +6c to AlpoSprite::SetShouldIBeDeleted',()=>{
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),world={...heap.hostServices,nextUnixTime:()=>123,nextRandom:()=>0,getNativeNullSprite:()=>null};
 const remove=(a,name)=>{a.execution.flag3b68=0;a.execution.flag1c8=0;assert.equal(createNativeToyUpdateVirtuals(world)(a,a.execution.field0,0x6c,1),1,name);assert.equal(a.execution.flag1c8,1,name);};
 // Seeds (type 31, Carrot decoration 47), their boxes, and Cheese crumbs (15).
 for(const container of['Toyz/Daisy Seeds.toy','Toyz/Tulip Seeds.toy','Toyz/Carnation Seeds.toy','Toyz/Rose Seeds.toy','Toyz/Violet Seeds.toy','Toyz/Exotic Seeds I.toy','Toyz/Exotic Seeds II.toy','Toyz/Sunflower Seeds.toy','Toyz/Carrot Seeds.toy','Toyz/Cheese.toy'])for(const treat of[false,true]){
  if(container==='Toyz/Cheese.toy'&&!treat)continue; //the cheese itself (14) is not a Vacuum target
  const m=row(container),table=nativeFamilyRoomToyTables({container,sha256:m.sha256},treat).root,a=createNativeActorStorage(heap,world.allocateNativePetConstruction(0x3ca4),'alpo');a.execution.field0=table;remove(a,container);
 }
 // Feathers (75, EXE Sprite_Fthr 5afcc8), Snowballz (51, module 4520) and dug dirt (13, EXE Sprite_Dirt 5aeec0).
 const balls=createNativeAdoptionBallConstruction(world);
 for(const [kind,container,size]of[['fthr','Toyz/Purple Feather.toy',0x3c74],['fthr','Toyz/Red Feather.toy',0x3c74],['fthr','Toyz/Blue Feather.toy',0x3c74],['snwb','Toyz/Snowballz.toy',0x3cac]])
  remove(balls.construct(world.allocateNativePetConstruction(size),kind,NATIVE_TOY_RESOURCE_INVENTORY.find(x=>x.container===container)),container);
 remove(createNativeAdoptionStarterToyConstruction(world).construct(world.allocateNativePetConstruction(0x3cb4),'dirt'),'dirt');
});
// RF-860D01E3: carrying the Cuckoo Clock runs AlpoSprite::RunUpdateGrabbed (+1a0 4a7780), which
// calls +40; the Cuckoo Clock module imports SetHoldPoint 4a82b0 (ordinal 6165) and GetHoldPoint
// 4a8180 (ordinal 4452) like the Art Deco and School clocks.
test('carrying the Cuckoo Clock moves it through the inherited SetHoldPoint',()=>{
 const f=fixture(),clock=f.make('Toyz/Cuckoo Clock.toy',0),s=clock.execution;
 assert.equal(nativeFamilyRoomToyKind(s.field0),'clock');assert.equal(s.field0.rva,0x24a0);
 s.field3c24={fieldc:2,field11c:{field0:60,field4:40},field112:0};s.field3320=null;Object.assign(s,{field140:10,field144:10,field148:50,field14c:70});
 f.world.global663238={field120:-1};s.flag3bac=1;
 createNativeAlpoGrabbed(f.world).invoke(clock,s.field0,0x1a0);
 // GetHoldMagic (128,90) minus the frame centre (20,30) is the hold offset (108,60) from the draw point.
 const cx=(s.field140+s.field148)>>1,cy=(s.field144+s.field14c)>>1;assert.deepEqual([cx+108,cy+60],[300,200]);
});
// Releasing it then reaches the module's own +19c 10001550: Sprite_Cloc::RunClicksDropped 495f40
// (ordinal 5930), then word +3c7c = 0. 495f40 reads +170/+174 GetPhysical/SetPhysical 420660/420670.
test('releasing the carried Cuckoo Clock runs Sprite_Cloc::RunClicksDropped and clears the Cuckoo count',()=>{
 for(const fast of[true,false]){
  const f=fixture(),clock=f.make('Toyz/Cuckoo Clock.toy',0),s=clock.execution,released=[],b=f.heap.bytes(clock),d=new DataView(b.buffer,b.byteOffset,b.length);
  Object.assign(s,{field140:100,field144:100,field148:140,field14c:120});d.setFloat64(0x3bd0,fast?2:0,true);d.setInt16(0x3c7c,7,true);d.setUint8(0x3669,fast?0:1);s.field3b64={};
  const region={field0:f.world.allocateNativePetConstruction(16),field4:1,field1c:90,field20:90,field24:150,field28:130,field2c:null};
  [90,90,150,130].forEach((n,i)=>new DataView(f.heap.bytes(region.field0).buffer,f.heap.bytes(region.field0).byteOffset,16).setInt32(i*4,n,true));
  Object.assign(f.world,{getNativeSimpleClockStackBytes:(_a,n)=>new Uint8Array(n),enumerateNativeSimpleClockDrop(){},castNativeSimpleClockArea:()=>({field0:{}}),getNativeSimpleClockRegion:(_a,_t,n)=>{assert.equal(n,3);return region;},
   releaseNativeSimpleClock:(_a,x,y)=>released.push([x,y]),getNativeFamilyRoomToySoundStackBytes:(_a,n)=>new Uint8Array(n),getNativeFamilyRoomPhaseStackBytes:(_a,n)=>new Uint8Array(n)});
  createNativeToyUpdateVirtuals(f.world)(clock,s.field0,0x19c,'DroppedA','RestingA');
  assert.equal(d.getUint8(0x3669),fast?1:0,'SetPhysical through +174');assert.equal(d.getInt16(0x3c7c,true),0);
  // Too fast: falls with the caller's groups. Slow inside region 3: mounts on the wall with its foley 5.
  assert.deepEqual(released,[fast?['DroppedA','RestingA']:['MountedA','HangingA']]);assert.equal(s.field3b6c,fast?0:-50000);
  if(fast)assert.throws(()=>createNativeToyUpdateVirtuals(f.world)(clock,{...s.field0},0x19c,'DroppedA','RestingA'),/invokeUnknownNativeToyUpdateVirtual/);
 }
});
test('every Sprite_Cloc table routes +3c and +40 to its own or inherited hold body',()=>{
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),world={...heap.hostServices};
 const own=['Toyz/Cat Night Light.toy','Toyz/Paw Night Light.toy','Toyz/Bird Feeder.toy']; //module +40 100011f0 (both lights) and 10001890 centre the draw rectangle
 for(const container of['Toyz/Cuckoo Clock.toy','Toyz/Art Deco Clock.toy','Toyz/School Clock.toy',...own]){
  const m=row(container),table=nativeFamilyRoomToyTables({container,sha256:m.sha256}).root,a=createNativeActorStorage(heap,world.allocateNativePetConstruction(0x3cb4),'alpo'),s=a.execution,virtual=createNativeToyUpdateVirtuals(world);s.field0=table;
  s.field3c24={fieldc:2,field11c:{field0:60,field4:40},field112:0};s.field3320=null;s.field3310=-1;Object.assign(s,{field140:10,field144:10,field148:50,field14c:70});
  const hold=()=>{const p=virtual(a,table,0x3c,{});return[p.x,p.y];};
  assert.deepEqual(hold(),[138,100],container); //4a8180: draw point plus GetHoldMagic (128,90) less the frame centre
  virtual(a,table,0x40,{},300,200);
  if(own.includes(container)){Object.assign(s,{field140:10,field144:10,field148:50,field14c:70});createNativeLightFrameHost(world).invoke(a,table,0x40,{},300,200);} //a carried light or feeder (+10c) reaches the module +40 too, never the inherited body
  if(own.includes(container))assert.deepEqual([(s.field140+s.field148)>>1,(s.field144+s.field14c)>>1],[300,200],container);else assert.deepEqual(hold(),[300,200],container);
 }
});
