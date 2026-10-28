import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../web/native-runtime-memory.js';
import {nativeLoadInfoStorage} from '../web/native-breed-load-info.js';
import {createNativeFamilyRoomToyFactory} from '../web/native-family-room-toy-factory.js';
import {nativeFamilyRoomToyKind} from '../web/native-family-room-toy-construction.js';
import {NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY} from '../web/native-family-room-toy-resource-inventory.js';
import {createNativeSpriteShel,nativeSpriteShelSparkles,NATIVE_SPRITE_SHEL_MODULES} from '../web/native-sprite-shel.js';
// EXE Sprite_Shel 4a2dc0 through the six gem modules: InitToy 10001110,
// PlayFoleySound (jewels 10001250, scarabs 100011c0), jewel Host RunUpdate 100011e0.
const draws=list=>{const queue=[...list];return()=>{if(!queue.length)throw Error('unexpected rand');return queue.shift()*4;};};
function fixture(name){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(0xa5)}),calls=[];
 const world={...heap.hostServices,nextRandom:()=>0};
 const module=NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY.find(m=>m.container===`Toyz/${name}.toy`);
 const info=nativeLoadInfoStorage(world.allocateNativePetConstruction(0x430));info.field308=0;info.field0=9;
 const gem=createNativeFamilyRoomToyFactory(world,heap).getSprite(module,info,null);
 const v=(a,t,slot,...args)=>{calls.push([slot,...args]);if(slot===0x2b8)return createNativeSpriteShel(world).chance(args[0]);};
 return{world,gem,s:gem.execution,calls,api:createNativeSpriteShel(world,v)};
}

test('every gem is a Sprite_Shel with its module tables and the class flags',()=>{
 assert.deepEqual(NATIVE_SPRITE_SHEL_MODULES,['Toyz/Ruby.toy','Toyz/Diamond.toy','Toyz/Emerald.toy','Toyz/Sapphire.toy','Toyz/ScarabA.toy','Toyz/ScarabB.toy']);
 for(const name of['Ruby','Diamond','Emerald','Sapphire','ScarabA','ScarabB']){const {s}=fixture(name);
  assert.equal(nativeFamilyRoomToyKind(s.field0),'shel');assert.deepEqual([s.field0.rva,s.field3430.field0.rva,s.field364c.field0.rva],[0x249c,0x2468,0x2458]);
  for(const o of[0x365c,0x365d,0x365e,0x3660])assert.equal(s['flag'+o.toString(16)],1);assert.equal(s.field366c,5);
  assert.equal(nativeSpriteShelSparkles(s.field0),!name.startsWith('Scarab'));}
});

test('InitToy: per-gem adjectives 2 and 6, the shared draws, and 26 only for the jewels',()=>{
 const expect={Ruby:[0x4a,2],Diamond:[0x1a,0],Emerald:[0x4a,3],Sapphire:[0x4a,5],ScarabA:[0x4c,4],ScarabB:[0x4c,4]};
 for(const [name,[a2,a6]] of Object.entries(expect)){const f=fixture(name),set=[];f.world.nextRandom=draws(name.startsWith('Scarab')?[1,2,3]:[1,2,3,4]);
  f.api.properties(f.gem,1,(i,v)=>set.push([i,v]));
  const base=[[2,a2],[6,a6],[7,13],[8,16],[0x1c,100],[9,17],[10,31]];assert.deepEqual(set,name.startsWith('Scarab')?base:[...base,[0x1a,19]],name);}
});

test('PlayFoleySound: jewels draw 1..3 (the Diamond 0..2), scarabs play 0; slides play the surface sound first',()=>{
 let f=fixture('Ruby');f.world.nextRandom=draws([2]);f.api.foley(f.gem,0,0);assert.equal(f.calls.at(-1)[0],0x2a4);assert.equal(f.calls.at(-1)[2],3);
 f=fixture('Diamond');f.world.nextRandom=draws([2]);f.api.foley(f.gem,1,0);assert.deepEqual(f.calls.map(c=>c[0]),[0x2ac,0x2a4]);assert.equal(f.calls.at(-1)[2],2);
 f=fixture('ScarabB');f.world.nextRandom=()=>assert.fail('no draw');f.api.foley(f.gem,4,0);assert.deepEqual(f.calls.map(c=>c[0]),[0x2ac,0x2a4]);assert.equal(f.calls.at(-1)[2],0);
});

test('jewel RunUpdate pushes HiLiteA after two percent draws once the strip has played out, without the Host +1f8',()=>{
 const f=fixture('Emerald'),selected=[];f.s.field3c24={field114:{field90:0,field98:0}};let bases=0;
 f.world.nextRandom=draws([50]);f.api.runUpdate(f.gem,()=>bases++);assert.deepEqual(f.calls.map(c=>c[0]),[0x2b8]);
 f.calls.length=0;f.s.field3c24.field114.field90=5;f.api.runUpdate(f.gem,()=>bases++);assert.deepEqual(f.calls,[]);assert.equal(bases,2);
});
