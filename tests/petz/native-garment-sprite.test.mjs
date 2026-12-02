import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeActorStorage,nativeInteriorActorOffset} from '../../web/petz/native-actor-storage.js';
import {nativeLoadInfoStorage} from '../../web/petz/native-breed-load-info.js';
import {createNativeSharedWorldRouting} from '../../web/petz/native-shared-world-routing.js';
import {createNativeGarmentFactory} from '../../web/petz/native-garment-factory.js';
import {NATIVE_GARMENT_RESOURCE_INVENTORY} from '../../web/petz/native-garment-resource-inventory.js';
import {nativeFamilyRoomToyKind} from '../../web/petz/native-family-room-toy-construction.js';
import {nativeStarterToyKind,nativeStarterToyHostKind} from '../../web/petz/native-adoption-starter-toy-construction.js';
import {nativeOberonSceneReferences} from '../../web/petz/native-oberon-construction.js';
import {isNativeGarmentTable,isNativeGarmentSlot,nativeGarmentClot,createNativeGarmentSprite,NATIVE_GARMENT_EXE_TABLES} from '../../web/petz/native-garment-sprite.js';
// Sprite_Clot_Flat (496bb0) through a Flat module's GetSprite (100012a0): the ToySprite at +0x20
// of the 0x3c94 allocation, behind the Clot base.
const module=container=>NATIVE_GARMENT_RESOURCE_INVENTORY.find(m=>m.container===container);
test('dropping a garment checks the pet species and available clothing slots only in the restored Clothes Closet',()=>{
 const f=fixture(),w=f.world,m=module('Clothes/Red Sweater.clo');
 const garment=f.api.invokeExport(m,f.api.getProcAddress(m,'GetSprite'),f.info,{});
 let attempts=0;
 const info={get field1414(){attempts++;return {field18:2};},field462c:{field4:0,field10:0}};
 const host=()=>({flag8:1,flag109:0,field10c:3,field110:[],field114:0});
 const pet={execution:{field0:{address:0x5b7e28},field140:1,field144:1,field148:50,field14c:50,flag1c8:0,field3430:host(),field4b64:info}};
 const room=name=>({...host(),field32a:name,field110:[pet],field114:1});
 const clothes=room('Clothes Closet'),toys=room('Toy Closet');
 const entries=w.allocateNativePetConstruction(32),rows=nativeOberonSceneReferences(entries);
 rows[0].fieldc=clothes;rows[1].fieldc=toys;
 Object.assign(w,{global66a810:{field34:entries,field38:2},getShlGlobals:()=>({field378:0}),
  global66ab54:{execution:{field140:60,field144:60,field148:80,field14c:80}}});
 const api=createNativeGarmentSprite(w);
 for(const [restored,current,count] of [[false,clothes,0],[true,toys,0],[true,clothes,1]]){
  w.restoredRoomSet=restored;w.global66a820=current;
  assert.equal(api.dropOnPet(garment,10,10),false); // The test garment has no loaded slots for this dog.
  assert.equal(attempts,count);
 }
});
function fixture(){const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(0xa5)}),world={...heap.hostServices,nextUnixTime:()=>123,nextRandom:()=>0,getNativeNullSprite:()=>null},info=nativeLoadInfoStorage(world.allocateNativePetConstruction(0x430));info.field308=0;info.field0=15001;return{heap,world,info,api:createNativeGarmentFactory(world,heap)};}

test('GetSprite builds the garment: an interior ToySprite at +0x20, the Clot base, the module tables',()=>{
 const f=fixture(),m=module('Clothes/Red Sweater.clo'),library={},actor=f.api.invokeExport(m,f.api.getProcAddress(m,'GetSprite'),f.info,library);
 const raw=f.heap.owner(actor),s=actor.execution,c=nativeGarmentClot(actor);
 assert.equal(f.heap.bytes(raw).length,0x3c94);assert.equal(nativeInteriorActorOffset(actor),0x20);
 assert.equal(f.heap.bytes(actor).byteOffset-raw.byteOffset,0x20);assert.equal(f.heap.bytes(s.field3430).byteOffset-raw.byteOffset,0x3450);
 assert.equal(createNativeActorStorage(f.heap,raw),actor,'rebuilding the actor from its allocation finds the interior actor');
 assert.deepEqual([s.field0.rva,s.field3430.field0.rva,s.field364c.field0.rva,s.field3c68.field0.rva,c.base.field0.rva],[0x2478,0x2768,0x2468,0x2458,0x279c]);
 assert.ok(isNativeGarmentTable(s.field0)&&nativeFamilyRoomToyKind(s.field0)==='clot'&&isNativeGarmentSlot(s.field0,0x19c)&&!isNativeGarmentSlot(s.field0,0x274));
 assert.equal(s.field130.field4+0x130,0x3c68);assert.equal(s.field3c68.field4,s.field3c68);
 assert.deepEqual([s.flag365d,s.flag3668,s.flag366a],[0,0,0]);assert.equal(s.field3c60,null);
 assert.equal(c.cat.field4,0);assert.equal(c.dog.field4,0);assert.equal(s.field4,library);assert.equal(s.field3692,15001);
 const slot=f.world.allocateNativePetConstruction(8);f.heap.writePointer(slot,0,actor);f.heap.writePointer(slot,4,raw);
 assert.equal(f.heap.readPointer(slot,0),actor);assert.equal(f.heap.readPointer(slot,4),raw);
 assert.equal(f.api.castDownload(actor),actor);
});

test('the garment answers its own slots and the Host cast through shared routing',()=>{
 const f=fixture();createNativeSharedWorldRouting(f.world,f.heap).install();
 const m=module('Clothes/Jones Shirt ArabHost.clo'),actor=f.api.getProcAddress(m,'GetSprite')&&f.api.invokeExport(m,f.api.getProcAddress(m,'GetSprite'),f.info,null),g=createNativeGarmentSprite(f.world),t=actor.execution.field0;
 assert.equal(g.invoke(actor,t,0x24),1);assert.deepEqual(g.invoke(actor,t,0x204,{}),{x:50,y:50});
 const red=f.api.invokeExport(module('Clothes/Red Sweater.clo'),f.api.getProcAddress(module('Clothes/Red Sweater.clo'),'GetSprite'),f.info,null);
 assert.deepEqual(g.invoke(red,red.execution.field0,0x204,{}),{x:0x80,y:0x70});
 assert.equal(f.world.castNativeHost(actor,actor.execution.field3430,'AlpoSprite'),actor);
});

test('InitToyExtraCode draws the module rows with the table read before each rand',()=>{
 const f=fixture(),m=module('Clothes/Jones Pants ArabHost.clo'),actor=f.api.invokeExport(m,f.api.getProcAddress(m,'GetSprite'),f.info,null),g=createNativeGarmentSprite(f.world),s=actor.execution;
 let n=0;f.world.nextRandom=()=>(n++)*4;g.invoke(actor,s.field0,0x2e4,1,null);
 const adj=i=>s['field'+(0x3ac4+i*4).toString(16)];
 assert.deepEqual([2,6,7,8,9,10,11,19,23,25,26,27,35].map(adj),[9,5,10,35,36,40,47,58,94,65,26,22,23]);
 const before=adj(8);g.invoke(actor,s.field0,0x2e4,0,null);assert.equal(adj(8),before,'nothing is drawn when the first argument is clear');
});

test('a More module builds Sprite_Clot_More: a ToySprite3D at +0x20 routed as a starter toy, with its own slots',()=>{
 const f=fixture(),m=module('Clothes/Pink Bow.clo'),actor=f.api.invokeExport(m,f.api.getProcAddress(m,'GetSprite'),f.info,null),raw=f.heap.owner(actor),s=actor.execution,c=nativeGarmentClot(actor),g=createNativeGarmentSprite(f.world),t=s.field0;
 assert.equal(f.heap.bytes(raw).length,0x3cd4);assert.equal(nativeInteriorActorOffset(actor),0x20);assert.equal(createNativeActorStorage(f.heap,raw),actor);
 assert.deepEqual([t.rva,s.field3430.field0.rva,s.field364c.field0.rva,s.field3ca8.field0.rva,c.base.field0.rva],[0x24a8,0x27e0,0x2498,0x2488,0x2814]);
 assert.equal(s.field130.field4+0x130,0x3ca8);assert.equal(s.field3434.field4+0x3434,0x3ca8);assert.equal(s.field3ca8.field4,s.field3ca8);
 assert.ok(isNativeGarmentTable(t)&&nativeStarterToyKind(t)==='clotmore'&&nativeFamilyRoomToyKind(t)===null&&nativeStarterToyHostKind(s.field3430.field0)==='clotmore');
 assert.deepEqual([s.field3c68,s.field3c6c,s.field3c74,s.field3c78,s.field3c90,s.field3c8c,s.field3ca4,s.field3c9c,s.field3c60],[-1,-1,1000,12,64,-64,1,null,null]);
 assert.deepEqual([s.flag365d,s.flag3668,s.flag366a],[0,0,0]);
 for(const slot of[0,0x24,0x19c,0x2a8,0x2b0,0x2d8,0x2e4,0x31c,0x328])assert.ok(isNativeGarmentSlot(t,slot),slot.toString(16));
 assert.ok(!isNativeGarmentSlot(t,0x204),'GetHoldMagic is the ToySprite3D body');
 assert.equal(g.invoke(actor,t,0x31c),24);assert.equal(g.invoke(actor,t,0x328,1),24);
 const a={field0:7},b={field0:8};g.invoke(actor,t,0x2b0,1,0,a,b);assert.deepEqual([a.field0,b.field0],[0,0]);
 const knife=f.api.invokeExport(module('Clothes/Jones Knife ArabHost.clo'),f.api.getProcAddress(module('Clothes/Jones Knife ArabHost.clo'),'GetSprite'),f.info,null);
 assert.ok(!isNativeGarmentSlot(knife.execution.field0,0x31c),'only the Pink Bow answers +31c');
 assert.equal(f.api.castDownload(actor),actor);
 f.info.field308=2;const aux=f.api.invokeExport(m,f.api.getProcAddress(m,'GetSprite'),f.info,null);assert.equal(aux.field0.rva,0x247c);assert.equal(f.api.castDownload(aux),null);
 assert.equal(NATIVE_GARMENT_EXE_TABLES.more.root.address,0x5adcac);
});

test('every original module builds its class with its own tables, slots, rotations, hold point and adjectives',async()=>{
 const {NATIVE_GARMENT_MODULES}=await import('../../web/petz/native-garment-factory.js');
 assert.equal(NATIVE_GARMENT_MODULES.length,187);
 assert.deepEqual(['flat','more'].map(k=>NATIVE_GARMENT_MODULES.filter(r=>r.kind===k).length),[102,85]);
 assert.equal(NATIVE_GARMENT_MODULES.filter(r=>r.hold).length,16);assert.equal(NATIVE_GARMENT_MODULES.filter(r=>r.rest).length,5);
 for(const row of NATIVE_GARMENT_MODULES){
  const f=fixture(),m={container:row.container,sha256:row.sha256},g=createNativeGarmentSprite(f.world);
  assert.equal(f.api.getProcAddress({...m,sha256:'0'.repeat(64)},'GetSprite'),null,'only the exact original file');
  const actor=f.api.invokeExport(m,f.api.getProcAddress(m,'GetSprite'),f.info,null),s=actor.execution,t=s.field0,c=nativeGarmentClot(actor),more=row.kind==='more';
  assert.equal(f.heap.bytes(f.heap.owner(actor)).length,more?0x3cd4:0x3c94,row.container);
  const tables=row.tables??(more?{root:0x24a8,host:0x27e0,member:0x2498,head:0x2488,clot:0x2814}:{root:0x2478,host:0x2768,member:0x2468,head:0x2458,clot:0x279c});
  assert.deepEqual([t.rva,s.field3430.field0.rva,s.field364c.field0.rva,s[more?'field3ca8':'field3c68'].field0.rva,c.base.field0.rva],[tables.root,tables.host,tables.member,tables.head,tables.clot],row.container);
  assert.equal(more?nativeStarterToyKind(t):nativeFamilyRoomToyKind(t),more?'clotmore':'clot',row.container);
  const rest=row.rest??{};
  for(const [slot,owned] of [[0x31c,rest.x!==undefined],[0x328,rest.x!==undefined],[0x320,rest.y!==undefined],[0x32c,rest.y!==undefined],[0x204,!more]])assert.equal(isNativeGarmentSlot(t,slot),owned,`${row.container} +${slot.toString(16)}`);
  if(rest.x!==undefined)assert.deepEqual([g.invoke(actor,t,0x31c),g.invoke(actor,t,0x328,1)],[rest.x,rest.x]);
  if(rest.y!==undefined)assert.deepEqual([g.invoke(actor,t,0x320),g.invoke(actor,t,0x32c,1)],[rest.y,rest.y]);
  if(!more)assert.deepEqual(g.invoke(actor,t,0x204,{}),row.hold?{x:50,y:50}:{x:0x80,y:0x70});
  g.invoke(actor,t,0x2e4,1,null);assert.deepEqual([6,7].map(i=>s['field'+(0x3ac4+i*4).toString(16)]),[row.six,row.seven],row.container);
  f.info.field308=1;assert.equal(f.api.invokeExport(m,f.api.getProcAddress(m,'GetSprite'),f.info,null).field0.rva,row.tables?.download??(more?0x247c:0x244c));
 }
});

test('the nine earlier-game garments run as Petz 5 owners of their class with their own tables, hold point and adjectives',async()=>{
 const {NATIVE_LEGACY_GARMENT_MODULES}=await import('../../web/petz/native-garment-factory.js');
 assert.equal(NATIVE_LEGACY_GARMENT_MODULES.length,9);
 for(const row of NATIVE_LEGACY_GARMENT_MODULES){
  const f=fixture(),m={container:row.container,sha256:row.sha256},g=createNativeGarmentSprite(f.world),more=row.kind==='more';
  const actor=f.api.invokeExport(m,f.api.getProcAddress(m,'GetSprite'),f.info,null),s=actor.execution,t=s.field0,c=nativeGarmentClot(actor);
  assert.equal(f.heap.bytes(f.heap.owner(actor)).length,more?0x3cd4:0x3c94,row.container);
  assert.deepEqual([t.rva,s.field3430.field0.rva,s.field364c.field0.rva,s[more?'field3ca8':'field3c68'].field0.rva,c.base.field0.rva],[row.tables.root,row.tables.host,row.tables.member,row.tables.head,row.tables.clot],row.container);
  assert.equal(isNativeGarmentSlot(t,0x204),!more||!!row.hold,row.container);
  assert.deepEqual(g.invoke(actor,t,0x204,{}),row.hold?{x:300,y:300}:{x:0x80,y:0x70});
  g.invoke(actor,t,0x2e4,1,null);assert.deepEqual([6,7].map(i=>s['field'+(0x3ac4+i*4).toString(16)]),[row.six,row.seven],row.container);
  f.info.field308=3;assert.equal(f.api.invokeExport(m,f.api.getProcAddress(m,'GetSprite'),f.info,null).field0.rva,row.tables.download);
 }
});
