import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeAdoptionStarterToyConstruction} from '../../web/petz/native-adoption-starter-toy-construction.js';
import {createNativeAdoptionBallConstruction} from '../../web/petz/native-adoption-ball-construction.js';
import {NATIVE_TOY_RESOURCE_INVENTORY} from '../../web/petz/native-toy-resource-inventory.js';
import {createNativeCasePhases} from '../../web/petz/native-case-phases.js';
import {createNativeToySpawn} from '../../web/petz/native-toy-spawn.js';
import {createNativeClothesCloset} from '../../web/petz/native-clothes-closet.js';
import {createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';
import {createNativeUpdateInterfaceConstruction} from '../../web/petz/native-update-interface-construction.js';
import {bindNativeSpriteReferenceGlobals,constructNativeSpriteReference} from '../../web/petz/native-reference-link.js';
import {nativeLoadInfoRows} from '../../web/petz/native-breed-load-info.js';
import {createNativeAlpoEventSound} from '../../web/petz/native-alpo-event-sound.js';

const definitions=[
 ['Milk Bottle','milk',0x3cb4,5,true],['Bone','bone',0x3cb4,4,true],
 ['Auto-Rolling Ball','autoroll',0x3d1c,5,true],
 ['Rubber Star Ball','star',0x3c7c,5,false],['Yarn Ball','yarn',0x3cdc,5,false],
 ['Green Flying Disk','toss',0x3ccc,4,false],
 ['Stick','stick',0x3cb4,4,true],['Tug Toy','tug',0x3cb4,4,true],
 ...[
  ['Snowballz','snwb',0x3cac],['Pirate Flag','flag',0x3c84],
  ['Gold Hoop','hoop',0x3c74],['Mosquito','fbug',0x3c94],
  ['Purple Feather','fthr',0x3c74],['Chewy Sneaker','chew',0x3c74],
  ['Beach Ball','beach',0x3c84],['Scarecrow Ragdoll','ragdoll',0x3c74],
  ['Red Boomerang','boom',0x3cd4],['Hermit Crab','crab',0x3c8c],
  ['Green Message Bottle','bttl',0x3c7c],['Catz Plush','plush',0x3cb4]
 ].map(([name,kind,size])=>[name,kind,size,undefined,false])
];
function fixture(){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)});
 const world={...heap.hostServices,nextUnixTime:()=>123,nextRandom:()=>0,getNativeNullSprite:()=>null,
  resolveReferenceLinkHead:(actor,offset)=>actor.execution[`field${offset.toString(16)}`]};
 const toy=([name,kind,size,,starter])=>{
  const module=NATIVE_TOY_RESOURCE_INVENTORY.find(row=>row.container===`Toyz/${name}.toy`);
  assert.ok(module);
  return (starter?createNativeAdoptionStarterToyConstruction(world):createNativeAdoptionBallConstruction(world)).construct(world.allocateNativePetConstruction(size),kind,module);
 };
 return{heap,world,toy};
}

test('Toy Closet inventory returns each constructed starter and ball cursor through its real dispatch',()=>{
 const f=fixture(),inventory=createNativeCasePhases(f.world),spawn=createNativeToySpawn(f.world,f.heap);
 for(const definition of definitions){
  const toy=f.toy(definition),table=toy.execution.field0;
  assert.equal(inventory.inventoryVirtual(toy,table,0x180),definition[3]??toy.execution.field366c,definition[0]);
  toy.execution.field366c=9;
  assert.equal(spawn.toyVirtual(toy,table,0x180),9,'cursor reads the live field');
 }
 assert.deepEqual(f.heap.stackDiagnostics(),{frames:0,bytes:0});
});

test('spawn cursor dispatch retains explicit overrides and rejects unrecognized table identities',()=>{
 const f=fixture(),toy=f.toy(definitions[0]),table=toy.execution.field0,spawn=createNativeToySpawn(f.world,f.heap);
 assert.throws(()=>spawn.toyVirtual(toy,{...table},0x180),/invokeUnknownNativeSpawnedToyVirtual/);
 assert.throws(()=>spawn.toyVirtual(toy,table,0x7fc),/invokeUnknownNativeSpawnedToyVirtual/);
 f.world.invokeNativeSpawnedToyVirtual=(actor,received,slot)=>{
  assert.equal(actor,toy);assert.equal(received,table);assert.equal(slot,0x180);return 12;
 };
 assert.equal(spawn.toyVirtual(toy,table,0x180),12);
});

for(const definition of definitions)test(`Toy Closet shelf click attaches ${definition[0]} and selects its native cursor`,()=>{
 const f=fixture(),w=f.world,toy=f.toy(definition),cursor=f.toy(definitions[1]),events=[];
 const expectedCursor=definition[3]??toy.execution.field366c,shell={field2f8:10,field2fc:10,flag2da:1,flag2db:0};
 const room=createNativeUpdateInterfaceConstruction(w).construct(w.allocateNativePetConstruction(0x228),1);
 w.global66a810={field4:{fieldc:room},field34:[],field38:0,field4c:null,field50:0,field54:0};
 w.global66a338=cursor;
 bindNativeSpriteReferenceGlobals(w,constructNativeSpriteReference({}),constructNativeSpriteReference({}));
 Object.assign(w,{
  getShlGlobals:()=>shell,
  global66a85c:null,global66a860:0,registerNativeExitHandler:()=>{},
  // Sound selection and dispatch stay real; no audio device is needed.
  playNativeAlpoGlobalSound:()=>{},
  getNativeAlpoEventSoundStackBytes:(_actor,size)=>new Uint8Array(size),
  getNativeSnowballStackBytes:(_actor,size)=>new Uint8Array(size),
  getNativeFamilyRoomPhaseStackBytes:(_actor,size)=>new Uint8Array(size),
  // Asset loading is outside this regression. Keep inventory, holder, sound and cursor dispatch real.
  invokeNativeStarterToyVirtual(actor,_table,slot,...args){
   assert.equal(actor,toy);assert.equal(slot,0x2d8);assert.deepEqual(args,[1,0]);events.push('initialize');
  },
  loadNativeClothesClosetDownload(type,path){
   assert.equal(type,2);assert.equal(String.fromCharCode(...path.subarray(0,path.indexOf(0))),toy.execution.field0.module.container);
   events.push('load');return toy;
  },
  resetNativeAlpoInputCursor(_cursor,from,keep){assert.equal(from,0);assert.equal(keep,0);events.push('reset');},
  setNativeAlpoInputCursor(_cursor,kind){events.push(['cursor',kind]);},
  invokeNativeClothesClosetVirtual(_actor,_table,slot){assert.equal(slot,0x4c);events.push('dirty');},
  notifyNativeSceneMembership(scene,slot,actor){assert.equal(actor,toy);events.push([scene,slot]);},
  notifyNativeActorSceneMembership(){}
 });
 createNativeAlpoEventSound(w).initialize(f.heap.registerStaticStorage(new Uint8Array(0x194)));w.global66a0c0=1;
 toy.execution.flag18=0;
 toy.execution.field3650=w.allocateNativePetConstruction(0x240);
 f.heap.bytes(toy.execution.field3650).fill(0x37);
 w.global647d28=w.allocateNativePetConstruction(0x240);
 const api=createNativeClothesCloset(w),closet=api.construct(w.allocateNativePetConstruction(0x3d34),1,'Toy Closet'),s=closet.execution;
 s.field3ca4.field0=w.allocateNativePetConstruction(0x430);s.field3ca4.field4=1;
 nativeLoadInfoRows(s.field3ca4.field0)[0].field202.set(new TextEncoder().encode(toy.execution.field0.module.container));
 s.field3cb0.field0=w.allocateNativePetConstruction(1);s.field3cb0.field4=1;f.heap.bytes(s.field3cb0.field0)[0]=1;
 const bounds={field0:5,field4:5,field8:15,fieldc:15};
 Object.assign(createNativeHeapRecordViews(f.heap,s.field3d00.field0).record(0,16),bounds);Object.assign(s.field3cd0,bounds);
 api.runClicks(closet,()=>{});
 assert.equal(w.global66a094,toy);assert.equal(toy.execution.field3c38,cursor);
 assert.equal(toy.execution.field3b58.fieldc,room);assert.equal(f.heap.readPointer(room.field110,0),toy);
 assert.deepEqual(events,['load','initialize','reset',['cursor',expectedCursor],[s.field3430,0x28],[s.field3430,0x2c],[room,0x28],'dirty']);
 assert.equal(shell.field514,10);assert.equal(f.heap.bytes(s.field3cb0.field0)[0],0);
 assert.equal(createNativeHeapRecordViews(f.heap,s.field3d0c.field0).record(0,4).field0,14);
 assert.deepEqual(f.heap.bytes(w.global647d28),f.heap.bytes(toy.execution.field3650));
 api.runClicks(closet,()=>{});
 assert.equal(events.filter(event=>event==='load').length,1,'holding the toy blocks another shelf take');
 createNativeCasePhases(w).inventoryVirtual(toy,toy.execution.field0,0x220,null,0);
 assert.equal(w.global66a094,null);assert.equal(toy.execution.field3c38,null);
 api.runClicks(closet,()=>{});
 assert.equal(events.filter(event=>event==='load').length,1,'shelf cooldown survives placement');
 assert.deepEqual(f.heap.stackDiagnostics(),{frames:0,bytes:0});
});
