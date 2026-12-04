import {createNativeSharedWorldRouting} from '../../web/petz/native-shared-world-routing.js';
import {NATIVE_SPRITE_TREAT_BOX_MODULES,NATIVE_SPRITE_SEED_BOX_MODULES} from '../../web/petz/native-sprite-treat-box.js';
import {NATIVE_SPRITE_FOOD_MODULES} from '../../web/petz/native-sprite-food.js';
import {NATIVE_SPRITE_SPRAY_MODULES} from '../../web/petz/native-sprite-spray.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {nativeLoadInfoStorage} from '../../web/petz/native-breed-load-info.js';
import {createNativeFamilyRoomToyFactory} from '../../web/petz/native-family-room-toy-factory.js';
import {NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY} from '../../web/petz/native-family-room-toy-resource-inventory.js';
function fixture(){const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(0xa5)}),world={...heap.hostServices,nextUnixTime:()=>123,nextRandom:()=>0,getNativeNullSprite:()=>null,getNativeXmasTreeStackBytes:(_a,n)=>new Uint8Array(n),getNativeXmasDecorationStackBytes:(_a,n)=>new Uint8Array(n),getNativeXmasBoxStackBytes:(_a,n)=>new Uint8Array(n),getNativeStoolStackBytes:(_a,n)=>new Uint8Array(n),getNativeLegacyFeederStackBytes:(_a,n)=>new Uint8Array(n),getNativeBugBarnStackBytes:(_a,n)=>new Uint8Array(n),getNativeCatnipPlantStackBytes:(_a,n)=>new Uint8Array(n),getNativeMarbleVaseStackBytes:(_a,n)=>new Uint8Array(n),getNativeJackOLanternStackBytes:(_a,n)=>new Uint8Array(n),getNativePropellerPlaneStackBytes:(_a,n)=>new Uint8Array(n),getNativeLegacySnowGlobeStackBytes:(_a,n)=>new Uint8Array(n),getNativePaintBrushStackBytes:(_a,n)=>new Uint8Array(n),getNativePaintCanStackBytes:(_a,n)=>new Uint8Array(n),getNativePaintLifecycleStackBytes:(_a,n)=>new Uint8Array(n),getNativePaintModuleStackBytes:(_a,n)=>new Uint8Array(n),getShlGlobals:()=>({field2ac:{field0:0,field8:1024}}),getNativeSurpriseStackBytes:(_a,n)=>new Uint8Array(n),getNativeLegacyVacuumStackBytes:(_a,n)=>new Uint8Array(n),getNativeRedToyCarStackBytes:(_a,n)=>new Uint8Array(n),getNativeLegacySkateboardBehaviorStackBytes:(_a,n)=>new Uint8Array(n),getNativeSkateboardStackBytes:(_a,n)=>new Uint8Array(n),getNativeFluteStackBytes:(_a,n)=>new Uint8Array(n),reportNativeDownloadNotFound:()=>{},global66a598:null,global66a59c:0,global66a5a0:0,global66a348:null,global66a34c:0,global66a350:0,global66a578:null,global66a57c:0,global66a580:0,getNativeLegacySnowflakeStackBytes:(_a,n)=>new Uint8Array(n),getNativeFleaCircusStackBytes:(_a,n)=>new Uint8Array(n),getNativeFishFoodStackBytes:(_a,n)=>new Uint8Array(n),getNativeGoldfishBowlStackBytes:(_a,n)=>new Uint8Array(n),getNativeGoldfishStackBytes:(_a,n)=>new Uint8Array(n),getNativeMedicineBottleStackBytes:(_a,n)=>new Uint8Array(n),getNativeDogbedStackBytes:(_a,n)=>new Uint8Array(n),getNativeCarpetStackBytes:(_a,n)=>new Uint8Array(n),getNativeSimpleClockStackBytes:(_a,n)=>new Uint8Array(n),getNativeEasterBasketStackBytes:(_a,n)=>new Uint8Array(n),getNativeEasterEggStackBytes:(_a,n)=>new Uint8Array(n)},info=nativeLoadInfoStorage(world.allocateNativePetConstruction(0x430));info.field308=0;info.field0=123;return{heap,world,info,api:createNativeFamilyRoomToyFactory(world,heap)};}
import {createNativePetState10} from '../../web/petz/native-pet-state10.js';
import {createNativePetState20} from '../../web/petz/native-pet-state20.js';
import {createNativePetStateToss} from '../../web/petz/native-pet-state-toss.js';
import {createNativeToyUpdateVirtuals} from '../../web/petz/native-toy-update-virtuals.js';
import {createNativeActorStorage} from '../../web/petz/native-actor-storage.js';
import {createNativeAdoptionBallConstruction} from '../../web/petz/native-adoption-ball-construction.js';
import {NATIVE_TOY_RESOURCE_INVENTORY} from '../../web/petz/native-toy-resource-inventory.js';
import {isNativeAlpoSharedSetUsedTable} from '../../web/petz/native-alpo-sprite-tables.js';
import {NATIVE_CASE_TABLES} from '../../web/petz/native-case-construction.js';
import {constructNativeSpriteReference} from '../../web/petz/native-reference-link.js';

// BumpNearbyToys (Pet +954) ends with each bumped sprite's own +274 SetUsed(pet). 541 of the 612
// AlpoSprite classes keep AlpoSprite::SetUsed 4a88f0, routed table-driven (isNativeAlpoSharedSetUsedTable);
// tests/petz/test_native_pet_bump_nearby_toys.py pins the 71 others. This walks every constructed toy the
// Family Room toy factory publishes (all selectors) and every adoption-ball layout, runs StateDropped's
// +274 and the toy's +2a8 (4a88f0 asks it when the toy has a UsedA film), and fails on any explicit
// unknown-virtual stop. A body that needs resources the factory fixture does not load (a film, a sound
// loader) has been reached, which is all this checks.
const ALL_BALLS=[['star',['Rubber Star Ball','Hair Ball','Tennis Ball','Jingle Ball','Soccer Ball','Rubber Duo Ball','Red And Yellow Circus Ball']],['yarn',['Yarn Ball']],['chew',['Chewy Sneaker','Leprechaun','Wool Chew Doll']],['toss',['Green Flying Disk','Yellow Flying Disk']],['beach',['Beach Ball']],['ragdoll',['Scarecrow Ragdoll','Unicorn']],['boom',['Red Boomerang']],['crab',['Hermit Crab']],['bttl',['Green Message Bottle','Clear Message Bottle','Brown Message Bottle']],['plush',['Catz Plush','Dogz Plush','Parrot Plush']],['snwb',['Snowballz']],['flag',['Pirate Flag']],['fthr',['Blue Feather','Purple Feather','Red Feather']],['fbug',['Beetle','Blue Butterfly','Mosquito','Red Butterfly']]];
const SIZES=[0x3c74,0x3c7c,0x3c84,0x3c8c,0x3c94,0x3c9c,0x3ca4,0x3cac,0x3cb4,0x3cbc,0x3cc4,0x3ccc,0x3cd4,0x3cdc];
// EXE classes whose own +274 is not 4a88f0, other than the Case: construction bases only, never a final table.
const EXE_OWN=[0x5ac7a8,0x5acb30,0x5acea8,0x5ad220,0x5ae078,0x5ae7b0,0x5af280,0x5afcc8,0x5b073c,0x5b1218,0x5b15e8,0x5b2768,0x5b2ae8];
function probe(){
 const f=fixture();createNativeSharedWorldRouting(f.world,f.heap).install();
 const head={};head.field4=head;head.field8=head;const pet={head,field130:{field4:0},execution:{field0:{address:0x5b88c0}}},prior=f.world.resolveReferenceLinkHead;f.world.resolveReferenceLinkHead=(x,...r)=>x===pet?head:prior.call(f.world,x,...r);
 const reference={};reference.field4=reference;reference.field8=reference;reference.fieldc=null;Object.assign(f.world,{global66a338:{},global66a088:reference});
 const UNROUTED=Symbol('unrouted'),stop=where=>(a,t,slot)=>{throw Object.assign(Error(`${where} +${slot.toString(16)}`),{unrouted:UNROUTED});};
 f.world.invokeUnknownNativeBounceDockVirtual=stop('BounceDock');f.world.invokeUnknownNativeToyUpdateVirtual=stop('toy update');f.world.invokeUnknownNativeState20Virtual=stop('State20');f.world.invokeUnknownNativeTossStateVirtual=stop('State81');
 const rows=[],run=(label,actor)=>{const row={label,actor,table:actor.execution.field0,shared:isNativeAlpoSharedSetUsedTable(actor.execution.field0)};
  for(const [slot,call] of [[0x274,()=>createNativePetState10(f.world).invoke(actor,actor.execution.field0,0x274,pet)],[0x2a8,()=>createNativeToyUpdateVirtuals(f.world)(actor,actor.execution.field0,0x2a8,1,-1)]])
   try{call();row[slot]='done';}catch(e){row[slot]=e.unrouted===UNROUTED?'UNROUTED '+e.message:'reached';}
  rows.push(row);};
 for(const module of NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY)for(const selector of [0,1,2,3,4]){
  f.info.field308=selector;let actor=null;try{actor=f.api.getSprite(module,f.info,null);}catch{continue;}
  if(actor?.execution)run(`${module.container}#${selector}`,actor);
 }
 const balls=createNativeAdoptionBallConstruction(f.world);
 for(const [kind,names] of ALL_BALLS)for(const name of names){
  const module=NATIVE_TOY_RESOURCE_INVENTORY.find(x=>x.container===`Toyz/${name}.toy`);assert.ok(module,name);
  let actor=null;for(const size of SIZES){try{actor=balls.construct(f.world.allocateNativePetConstruction(size),kind,module);break;}catch{}}
  assert.ok(actor,`${name} constructs`);run(`${module.container} (${kind})`,actor);
 }
 return {f,pet,rows};
}

test('every factory-published toy and adoption ball reaches its own +274 SetUsed and +2a8 from BumpNearbyToys',()=>{
 const {rows}=probe();
 assert.ok(rows.length>=180,`walked ${rows.length} constructed sprites`);
 const unrouted=rows.filter(r=>String(r[0x274]).startsWith('UNROUTED')||String(r[0x2a8]).startsWith('UNROUTED')).map(r=>`${r.label}: ${r[0x274]} / ${r[0x2a8]}`);
 assert.deepEqual(unrouted,[]);
 assert.ok(rows.some(r=>!r.shared)&&rows.some(r=>r.shared));
 assert.deepEqual(rows.filter(r=>EXE_OWN.includes(r.table?.address)).map(r=>r.label),[]);
});

// A pet that catches a toy hands it the toy's own +274 SetUsed(pet): State20, the chase of Plan 65 playFetch, at
// 4fc9c5 when the toy is in reach, and State81, the toss catch. The case it reproduces: a puppy that catches a thrown
// Flying Disk in State20, whose router had no route for the ball and starter modules. Every toy the Family Room toy
// factory publishes and every adoption ball must be routed; a body that needs resources the fixture does not load has
// been reached.
test('a fetch catch (State20) and a toss catch (State81) reach the own +274 SetUsed of every toy and adoption ball',()=>{
 const {f,pet,rows}=probe(),unrouted=[];
 for(const {label,actor} of rows)for(const [state,api] of [['State20',createNativePetState20(f.world)],['State81',createNativePetStateToss(f.world)]]){
  try{api.invoke(actor,actor.execution.field0,0x274,pet);}catch(e){if(e.unrouted)unrouted.push(`${state} ${label}: ${e.message}`);}
 }
 assert.ok(rows.some(r=>r.label.startsWith('Toyz/Green Flying Disk.toy')),'a Flying Disk is among the caught toys');
 assert.deepEqual(unrouted,[]);
});

test('the table-driven SetUsed route covers scene props, garments and EXE sprites outside the toy kinds; the Case keeps Case::Used',()=>{
 const {f,pet}=probe();
 const make=table=>{const actor=createNativeActorStorage(f.heap,f.world.allocateNativePetConstruction(0x3c6c),'alpo');const s=actor.execution;s.field0=table;s.field3c24=null;constructNativeSpriteReference(s.field3c2c);constructNativeSpriteReference(s.field3c4c);return actor;};
 const snow={module:{container:'Area/Snow Scene.env',sha256:'3648acbad9c0cf02f4ebc93ca745dd267264668358a227c9cf9988a8210d0d63'},rva:0x76f0};
 const hat={module:{container:'Clothes/Admiral Hat SouthHost.clo',sha256:'66209b63f5c0da3365278661528d35934572c0b6d67117e1de33d709ad6cfe58'},rva:0x24a8};
 for(const table of [snow,hat,{address:0x5bbe20}]){
  assert.equal(isNativeAlpoSharedSetUsedTable(table),true);
  const actor=make(table);createNativePetState10(f.world).invoke(actor,table,0x274,pet); //4a88f0 without a UsedA film: SetGrabbing(0, pet) only
  assert.equal(actor.execution.field3c4c.fieldc,pet,'+220 records the pet');
 }
 assert.equal(isNativeAlpoSharedSetUsedTable(NATIVE_CASE_TABLES.root),false);
 for(const address of EXE_OWN)assert.equal(isNativeAlpoSharedSetUsedTable({address}),false);
 // Case::Used 4e2de0 asks for its first CRT draw; reaching it proves the route.
 const kase=make(NATIVE_CASE_TABLES.root);f.world.nextRandom=()=>{throw Object.assign(Error('Case::Used'),{caseUsed:true});};
 assert.throws(()=>createNativePetState10(f.world).invoke(kase,NATIVE_CASE_TABLES.root,0x274,pet),e=>e.caseUsed===true);
});
