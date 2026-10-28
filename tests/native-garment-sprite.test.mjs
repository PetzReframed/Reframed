import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../web/native-runtime-memory.js';
import {createNativeActorStorage,nativeInteriorActorOffset} from '../web/native-actor-storage.js';
import {nativeLoadInfoStorage} from '../web/native-breed-load-info.js';
import {createNativeSharedWorldRouting} from '../web/native-shared-world-routing.js';
import {createNativeGarmentFactory} from '../web/native-garment-factory.js';
import {NATIVE_GARMENT_RESOURCE_INVENTORY} from '../web/native-garment-resource-inventory.js';
import {nativeFamilyRoomToyKind} from '../web/native-family-room-toy-construction.js';
import {nativeStarterToyKind,nativeStarterToyHostKind} from '../web/native-adoption-starter-toy-construction.js';
import {isNativeGarmentTable,isNativeGarmentSlot,nativeGarmentClot,createNativeGarmentSprite,NATIVE_GARMENT_EXE_TABLES} from '../web/native-garment-sprite.js';
// Sprite_Clot_Flat (496bb0) through a Flat module's GetSprite (100012a0): the ToySprite at +0x20
// of the 0x3c94 allocation, behind the Clot base.
const module=container=>NATIVE_GARMENT_RESOURCE_INVENTORY.find(m=>m.container===container);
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
