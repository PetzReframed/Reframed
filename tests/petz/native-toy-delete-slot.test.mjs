import test from 'node:test';import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {nativeLoadInfoStorage} from '../../web/petz/native-breed-load-info.js';
import {createNativeFamilyRoomToyFactory} from '../../web/petz/native-family-room-toy-factory.js';
import {nativeFamilyRoomToyKind,nativeFamilyRoomToyTables} from '../../web/petz/native-family-room-toy-construction.js';
import {NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY as inventory} from '../../web/petz/native-family-room-toy-resource-inventory.js';
import {createNativeFamilyRoomToyPhases} from '../../web/petz/native-family-room-toy-phases.js';
import {createNativeLegacyVacuum} from '../../web/petz/native-legacy-vacuum.js';
import {createNativeToyUpdateVirtuals} from '../../web/petz/native-toy-update-virtuals.js';
import {createNativeActorStorage} from '../../web/petz/native-actor-storage.js';
import {nativePictureFrameTables,NATIVE_PICTURE_FRAME_MODULES} from '../../web/petz/native-family-room-picture-frame.js';
import {createNativeAdoptionBallConstruction} from '../../web/petz/native-adoption-ball-construction.js';
import {createNativeAdoptionStarterToyConstruction} from '../../web/petz/native-adoption-starter-toy-construction.js';
import {NATIVE_TOY_RESOURCE_INVENTORY} from '../../web/petz/native-toy-resource-inventory.js';
import {createNativePetStateAction} from '../../web/petz/native-pet-state-action.js';
import {constructNativeSpriteReference,createNativeReferenceLink} from '../../web/petz/native-reference-link.js';
// +6c is SetShouldIBeDeleted. Every toy, ball, starter and picture-frame table holds AlpoSprite's
// 4a85e0 there (ordinal 6251; the Petz 3 modules at their +68), except Sprite_Spra and Sprite_Danc
// (both 499cc0). test_native_toy_delete_slot.py pins each table.
const row=container=>{const m=inventory.find(x=>x.container===container);assert.ok(m,container);return m;};
function fixture(){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(0xa5)}),world={...heap.hostServices,global66a094:null,global66a338:{cursor:true},nextRandom:()=>4,getShlGlobals:()=>({flag2d:1,field2f8:300,field2fc:200}),
  getNativeLegacyVacuumStackBytes:(_a,n)=>new Uint8Array(n).fill(0xa5)};
 world.global66a810={field4c:null,field50:0,field4:{fieldc:null}};
 const factory=createNativeFamilyRoomToyFactory(world,heap),info=nativeLoadInfoStorage(world.allocateNativePetConstruction(0x430));heap.bytes(info).fill(0);
 const make=(container,id,selector=0)=>{info.field0=id;info.field308=selector;return factory.getSprite(row(container),info,null);};
 return{heap,world,make};
}
// The held Vacuum's RunAlways (P4 module 14e0) marks every toy under its nozzle whose adjective 2
// is 31, 3, 13, 15, 46, 47, 51, 53, 64, 74, 33 or 75. A Flowers butterfly (3, its +2e4 10001530)
// and the Ruby, Emerald and Sapphire (74, Sprite_Shel InitToy 10001110) are among them.
test('the held Vacuum deletes a Flowers butterfly and the 74 gems under its nozzle through their +6c',()=>{
 for(const [container,selector,adjective,kind]of[['Toyz/Flowers.toy',1,3,'bfly'],['Toyz/Ruby.toy',0,74,'shel'],['Toyz/Emerald.toy',0,74,'shel'],['Toyz/Sapphire.toy',0,74,'shel']]){
  const f=fixture(),vacuum=f.make('Toyz/Vacuum.toy',14004),toy=f.make(container,11012,selector),v=vacuum.execution,s=toy.execution;
  assert.equal(nativeFamilyRoomToyKind(s.field0),kind,container);
  v.field3c38=f.world.global66a338;Object.assign(v,{field140:0,field144:0,field148:100,field14c:100});
  s.field3acc=adjective;Object.assign(s,{field140:80,field144:80,field148:90,field14c:90});s.flag1c8=0;s.flag3b68=0;
  const list=f.world.allocateNativePetConstruction(8);f.heap.writePointer(list,0,vacuum);f.heap.writePointer(list,4,toy);
  f.world.global66a810.field4.fieldc={field10c:0,flag109:0,field110:list,field114:2};
  v.field3c24={field10:new TextEncoder().encode('GrabbedA\0'),field114:{field90:1,field98:1}};
  const phases=createNativeFamilyRoomToyPhases(f.world),vac=createNativeLegacyVacuum(f.world,phases.virtual);vac.fixRects(vacuum);
  f.world.resetNativeLegacyVacuumFilm=()=>{};f.world.selectNativeLegacyVacuumGroup=(_film,name)=>{v.pushed=name;};
  vac.runAlways(vacuum,()=>{});
  assert.equal(s.flag1c8,1,container);assert.equal(v.pushed,'Cleaning',container);
 }
});
test('every toy, ball, starter and picture-frame table routes +6c to its original SetShouldIBeDeleted',()=>{
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),world={...heap.hostServices,nextUnixTime:()=>123,nextRandom:()=>0,getNativeNullSprite:()=>null};
 const remove=(a,name)=>{a.execution.flag3b68=0;a.execution.flag1c8=0;assert.equal(createNativeToyUpdateVirtuals(world)(a,a.execution.field0,0x6c,1),1,name);assert.equal(a.execution.flag1c8,1,name);};
 const actor=table=>{const a=createNativeActorStorage(heap,world.allocateNativePetConstruction(0x3e00),'alpo');a.execution.field0=table;return a;};
 let count=0;
 for(const m of inventory)for(const treat of[false,true]){let tables;try{tables=nativeFamilyRoomToyTables({container:m.container,sha256:m.sha256},treat);}catch{continue;}
  const kind=nativeFamilyRoomToyKind(tables?.root);if(!kind||['spra','danc'].includes(kind))continue; //Sprite_Spra/Sprite_Danc 499cc0 also delete their mist or pom pom
  remove(actor(tables.root),`${m.container} ${treat}`);count++;}
 assert.ok(count>=140,count);
 for(const [container,module]of Object.entries(NATIVE_PICTURE_FRAME_MODULES))remove(actor(nativePictureFrameTables({container,...module}).root),container);
 const balls=createNativeAdoptionBallConstruction(world);
 for(const [kind,container,size]of[['star','Toyz/Rubber Star Ball.toy',0x3c7c],['yarn','Toyz/Yarn Ball.toy',0x3cdc],['chew','Toyz/Chewy Sneaker.toy',0x3c74],['toss','Toyz/Green Flying Disk.toy',0x3ccc],['beach','Toyz/Beach Ball.toy',0x3c84],['crab','Toyz/Hermit Crab.toy',0x3c8c],['bttl','Toyz/Green Message Bottle.toy',0x3c7c],['hoop','Toyz/Gold Hoop.toy',0x3c74],['flag','Toyz/Pirate Flag.toy',0x3c84],['boom','Toyz/Red Boomerang.toy',0x3cd4],['ragdoll','Toyz/Unicorn.toy',0x3c74],['plush','Toyz/Catz Plush.toy',0x3cb4]])
  remove(balls.construct(world.allocateNativePetConstruction(size),kind,NATIVE_TOY_RESOURCE_INVENTORY.find(x=>x.container===container)),container);
 const starters=createNativeAdoptionStarterToyConstruction(world);
 for(const [kind,size]of[['bone',0x3cb4],['milk',0x3cb4],['stick',0x3cb4],['tug',0x3cb4]])remove(starters.construct(world.allocateNativePetConstruction(size),kind),kind);
});
// Picking up a gem runs its module PlayFoleySound (jewels 10001250, scarabs 100011c0, doubloons
// 10001240), which plays through +2a4 PlaySoundIndex 4a8c90 (ordinal 5675); so does the White Shell's conch.
test('a gem lifted by the cursor plays its pick-up sound through the inherited PlaySoundIndex',()=>{
 for(const container of['Toyz/Ruby.toy','Toyz/Diamond.toy','Toyz/ScarabA.toy','Toyz/DoubloonB.toy']){
  const f=fixture(),gem=f.make(container,0),s=gem.execution;
  f.world.nextRandom=()=>8;s.flag18=0; //no sound bank: 4a8c90's playback gate returns a cleared handle
  const heard=[];f.world.getNativeFamilyRoomPhaseStackBytes=(_a,n)=>{heard.push(n);return new Uint8Array(n).fill(0xa5);};
  createNativeToyUpdateVirtuals(f.world)(gem,s.field0,0x2a8,0,0);
  assert.deepEqual(heard,[16],container);assert.equal(f.heap.stackDiagnostics().frames,0,container); //4a8c90's 16-byte DxSFX frame
 }
});
// StateMetascript::Execute 504250 exit (5042df) and StateSleepWalk 527cd0: the dog's dug Sprite_Dirt
// (+4acc, from Area +104 GetDirtHere) gets +6c(1); the EXE Sprite_Dirt table 5aeec0 holds 4a85e0.
test('leaving the dig state deletes the dug dirt through Sprite_Dirt +6c',()=>{
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),world={...heap.hostServices},actor=createNativeActorStorage(heap,world.allocateNativePetConstruction(0x4be4),'pet'),s=actor.execution,calls=[];
 s.field0={address:0x5b88c0};world.invokeUnknownNativePetActionStateVirtual=(a,t,slot)=>{calls.push(slot);return slot===0x600?0:assert.fail(`unrouted pet action slot 0x${slot.toString(16)}`);};
 const dirt=createNativeAdoptionStarterToyConstruction(world).construct(world.allocateNativePetConstruction(0x3cb4),'dirt');dirt.execution.flag1c8=0;dirt.execution.flag3b68=0;
 constructNativeSpriteReference(s.field4ac0);const heads=new Map();world.resolveReferenceLinkHead=t=>{if(!heads.has(t)){const h={};h.field4=h;h.field8=h;heads.set(t,h);}return heads.get(t);};
 createNativeReferenceLink(world).assign(s.field4ac0,dirt);assert.equal(s.field4acc,dirt);
 world.invokeNativePetAreaExitVirtual=()=>0;
 try{createNativePetStateAction(world).execute(actor,0,1);}catch(e){assert.doesNotMatch(e.message,/0x6c/);}
 assert.equal(dirt.execution.flag1c8,1);assert.equal(s.field4acc,null);
});
