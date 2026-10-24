import {createNativeFamilyRoomToyConstruction} from '../web/native-family-room-toy-construction.js';
import {NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY as familyInventory} from '../web/native-family-room-toy-resource-inventory.js';
import test from 'node:test';import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../web/native-runtime-memory.js';
import {createNativeAdoptionBallConstruction} from '../web/native-adoption-ball-construction.js';
import {createNativeToyResourceInitialization} from '../web/native-toy-resource-initialization.js';
import {NATIVE_TOY_RESOURCE_INVENTORY} from '../web/native-toy-resource-inventory.js';
function fixture(kind){const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),world={...heap.hostServices,nextUnixTime:()=>123,nextRandom:()=>0,getNativeNullSprite:()=>null},module=NATIVE_TOY_RESOURCE_INVENTORY.find(x=>x.container===`Toyz/${kind==='yarn'?'Yarn Ball':'Rubber Star Ball'}.toy`),actor=createNativeAdoptionBallConstruction(world).construct(world.allocateNativePetConstruction(kind==='yarn'?0x3cdc:0x3c7c),kind,module);return{heap,world,actor,api:createNativeToyResourceInitialization(world)};}
test('Ball assets publish and load both actual Filmstrip slots before sounds and Banner',()=>{const f=fixture('yarn'),events=[],name=Buffer.from('Ball_Y1\0');f.world.global663324=[{}];Object.assign(f.world,{getNativeStarterToyAssetsScratch:(_a,n)=>f.heap.registerStackStorage(new Uint8Array(n).fill(0xa5)),loadNativeStarterToyString:(_m,_id,out)=>out.set(name),constructNativePetz5Filmstrip:raw=>{raw.field112=7;return raw;},loadNativePetz5Filmstrip:(strip,path)=>{assert.ok(f.actor.execution.field3c24===strip||f.actor.execution.field3c60===strip);events.push(Buffer.from(path.subarray(0,path.indexOf(0))).toString());},loadNativeStarterToySounds:(_a,path)=>events.push(Buffer.from(path.subarray(0,path.indexOf(0))).toString()),loadNativeStarterToyBanner:(_a,_m,_t,path)=>events.push(Buffer.from(path.subarray(0,path.indexOf(0))).toString())});f.api.assets(f.actor);assert.deepEqual(events,['\\Art\\Sprites\\Toyz\\Ball_Y1\\Ball_Y1.spr','\\Art\\Sprites\\Toyz\\Ball_Y1\\Ball_Y1_Away.spr','\\Art\\Sprites\\Toyz\\Ball_Y1\\Sounds_Ball_Y1.txt','\\Art\\Sprites\\Toyz\\Ball_Y1\\BEvent_Ball_Y1.txt']);assert.equal(f.actor.execution.field3c24.field112,0);assert.equal(f.actor.execution.field3c60.field112,0);});

test('resource initializer reloads published strip after loader and frees only incomplete constructor on native exception',()=>{
 const f=fixture('yarn'),s=f.actor.execution,allocated=[],replacement={field112:9};f.world.global663324=[{}];
 f.world.getNativeStarterToyAssetsScratch=(_a,n)=>f.heap.registerStackStorage(new Uint8Array(n));f.world.loadNativeStarterToyString=(_m,_id,out)=>out.set(Buffer.from('Ball_Y1\0'));
 const allocate=f.world.allocateNativePetConstruction;f.world.allocateNativePetConstruction=n=>{const raw=allocate(n);allocated.push(raw);return raw;};
 let made=0;f.world.constructNativePetz5Filmstrip=raw=>{if(++made===2)throw Object.assign(Error('native constructor'),{nativeCode:4});return raw;};
 f.world.loadNativePetz5Filmstrip=()=>{s.field3c24=replacement;};
 assert.throws(()=>f.api.initialize(f.actor),/native constructor/);assert.equal(replacement.field112,0);assert.equal(s.field3c24,replacement);assert.doesNotThrow(()=>f.heap.bytes(allocated[0]));assert.throws(()=>f.heap.bytes(allocated[1]));
});

test('Pillow override captures allocator, publishes opaque Filmstrip tables and uses static Banner without sound',()=>{
 const f=fixture('yarn'),module=familyInventory[2],actor=createNativeFamilyRoomToyConstruction(f.world).construct(f.world.allocateNativePetConstruction(0x3c74),module),paths=[];f.world.global663324=[module];f.world.getNativeStarterToyAssetsScratch=(_a,n)=>f.heap.registerStackStorage(new Uint8Array(n));f.world.loadNativeStarterToyString=(_m,_id,out)=>out.set(Buffer.from('DifferentName\0'));
 const allocator=f.world.allocateNativePetConstruction;let count=0;f.world.allocateNativePetConstruction=n=>{count++;f.world.allocateNativePetConstruction=()=>{throw Error('reloaded allocator');};return allocator(n);};f.world.constructNativePetz5Filmstrip=raw=>({discardedConstructorReturn:true});
 f.world.loadNativePetz5Filmstrip=(strip,path)=>{assert.equal(strip.field0.module,module);assert.equal(strip.field0.rva,0x2490);assert.equal(strip.field8.rva,0x246c);paths.push(Buffer.from(path.subarray(0,path.indexOf(0))).toString());};f.world.loadNativeStarterToySounds=()=>assert.fail('Pillow has no Sound call');f.world.loadNativeStarterToyBanner=(_a,_m,_t,path)=>paths.push(path);
 f.api.pillow(actor,actor.execution.field0);assert.equal(count,2);assert.deepEqual(paths,['\\Art\\Sprites\\Toyz\\DifferentName\\DifferentName.spr','\\Art\\Sprites\\Toyz\\DifferentName\\DifferentName_Away.spr','\\Art\\Sprites\\Toyz\\Pill_W1\\BEvent_Pill_W1.txt']);assert.throws(()=>f.api.pillow(actor,{...actor.execution.field0}),/canonical Pillow/);
});
