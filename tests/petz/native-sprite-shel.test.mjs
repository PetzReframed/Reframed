import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {nativeLoadInfoStorage} from '../../web/petz/native-breed-load-info.js';
import {createNativeFamilyRoomToyFactory} from '../../web/petz/native-family-room-toy-factory.js';
import {nativeFamilyRoomToyKind} from '../../web/petz/native-family-room-toy-construction.js';
import {NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY} from '../../web/petz/native-family-room-toy-resource-inventory.js';
import {createNativeSpriteShel,nativeSpriteShelSparkles,nativeSpriteShelDrops,NATIVE_SPRITE_SHEL_MODULES} from '../../web/petz/native-sprite-shel.js';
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
 assert.deepEqual(NATIVE_SPRITE_SHEL_MODULES,['Toyz/Ruby.toy','Toyz/Diamond.toy','Toyz/Emerald.toy','Toyz/Sapphire.toy','Toyz/ScarabA.toy','Toyz/ScarabB.toy','Toyz/Green Shell.toy','Toyz/Purple Shell.toy','Toyz/Red Shell.toy','Toyz/White Shell.toy','Toyz/DoubloonA.toy','Toyz/DoubloonB.toy','Toyz/DoubloonC.toy','Toyz/Coconut.toy','Toyz/Pirate Skull.toy']);
 for(const name of['Ruby','Diamond','Emerald','Sapphire','ScarabA','ScarabB','Green Shell','Purple Shell','Red Shell','White Shell','DoubloonA','DoubloonB','DoubloonC','Coconut','Pirate Skull']){const {s}=fixture(name);
  assert.equal(nativeFamilyRoomToyKind(s.field0),'shel');assert.deepEqual([s.field0.rva,s.field3430.field0.rva,s.field364c.field0.rva],[0x249c,0x2468,0x2458]);
  for(const o of[0x365c,0x365d,0x365e,0x3660])assert.equal(s['flag'+o.toString(16)],1);assert.equal(s.field366c,5);
  assert.equal(nativeSpriteShelSparkles(s.field0),['Ruby','Diamond','Emerald','Sapphire'].includes(name));}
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

test('jewels advance their strip after base update and sparkle checks, including an unfinished strip',()=>{
 for(const name of ['Ruby','Diamond','Emerald','Sapphire']){
  const f=fixture(name);f.s.field3c24={field114:{field90:0,field98:0}};
  const base=()=>f.calls.push(['base']);
  f.world.nextRandom=draws([50]);f.api.runUpdate(f.gem,base);
  assert.deepEqual(f.calls.map(c=>c[0]),['base',0x2b8,0x1f8],name);
  f.calls.length=0;f.world.nextRandom=draws([0,50]);f.api.runUpdate(f.gem,base);
  assert.deepEqual(f.calls.map(c=>c[0]),['base',0x2b8,0x2b8,0x1f8],name);
  f.calls.length=0;f.s.field3c24.field114.field90=5;f.world.nextRandom=()=>assert.fail('unfinished strip needs no sparkle draw');
  f.api.runUpdate(f.gem,base);assert.deepEqual(f.calls.map(c=>c[0]),['base',0x1f8],name);
 }
});

// The Beach's shells: InitToy 10001110 (2 = 0x1a, 6 = 0, 7 = 15, then 8, 9, 10 and 26 drawn, no
// adjective 28) and PlayFoleySound 100011d0 (AlpoSprite::PlayFoleySound; the White Shell lifted by
// the cursor first plays one of its conch sounds behind a 25% draw).
test('the shells set their adjectives and only the White Shell plays a conch sound',()=>{
 for(const name of['Green Shell','Purple Shell','Red Shell','White Shell']){const f=fixture(name),set=[];f.world.nextRandom=draws([1,2,3,4]);
  f.api.properties(f.gem,1,(i,v)=>set.push([i,v]));assert.deepEqual(set,[[2,0x1a],[6,0],[7,15],[8,16],[9,17],[10,31],[0x1a,19]]);
  assert.equal(nativeSpriteShelSparkles(f.s.field0),false);}
 const cursor={};let f=fixture('White Shell');f.world.global66a338=cursor;f.world.nextRandom=draws([10,2]);f.world.handled=[];
 const v=(a,t,slot,...args)=>{f.calls.push([slot,...args]);if(slot===0x2b8)return createNativeSpriteShel(f.world).chance(args[0]);if(slot===0x21c)return cursor;if(slot===0x2a4)return args[0];};
 const api=createNativeSpriteShel(f.world,v);assert.throws(()=>api.foley(f.gem,0,-1));
 assert.deepEqual(f.calls.filter(c=>c[0]===0x2a4).map(c=>c.slice(2)),[[2,0,100,0,0]]);
 f=fixture('Green Shell');f.world.nextRandom=()=>{throw Error('no draw');};const g=createNativeSpriteShel(f.world,(a,t,slot)=>{f.calls.push([slot]);});assert.throws(()=>g.foley(f.gem,0,-1));assert.equal(f.calls.length,0);
});

// South Seas: DoubloonA..C (InitToy 10001110 as the Diamond, PlayFoleySound 10001240 always sound
// 0, RunClicksDropped 100011e0), the Coconut and the Pirate Skull (InitToy 10001110, AlpoSprite's
// PlayFoleySound).
test('the doubloons set the jewel adjectives, play sound 0 and pick their dropped group',()=>{
 for(const name of['DoubloonA','DoubloonB','DoubloonC']){const f=fixture(name),set=[];f.world.nextRandom=draws([1,2,3,4]);
  f.api.properties(f.gem,1,(i,v)=>set.push([i,v]));assert.deepEqual(set,[[2,0x1a],[6,0],[7,13],[8,16],[0x1c,100],[9,17],[10,31],[0x1a,19]]);
  assert.ok(nativeSpriteShelDrops(f.s.field0));}
 let f=fixture('DoubloonB');f.world.nextRandom=()=>assert.fail('no draw');f.api.foley(f.gem,1,0);assert.deepEqual(f.calls.map(c=>c[0]),[0x2ac,0x2a4]);assert.equal(f.calls.at(-1)[2],0);
 for(const [list,group] of[[[9],'DroppedA'],[[10,49],'DroppedB'],[[10,50],'DroppedC']]){f=fixture('DoubloonA');f.world.nextRandom=draws(list);assert.equal(f.api.dropGroup(f.gem),group);assert.throws(()=>f.world.nextRandom(),/unexpected rand/);}
 assert.equal(nativeSpriteShelDrops(fixture('Ruby').s.field0),false);
});
test('the Coconut and the Pirate Skull set their shell-like adjectives',()=>{
 let f=fixture('Coconut'),set=[];f.world.nextRandom=draws([1,2,3,4]);f.api.properties(f.gem,1,(i,v)=>set.push([i,v]));
 assert.deepEqual(set,[[2,1],[6,9],[7,15],[8,16],[9,17],[10,31],[0x1a,19]]);
 f=fixture('Pirate Skull');set=[];f.world.nextRandom=draws([1,2,3,4]);f.api.properties(f.gem,1,(i,v)=>set.push([i,v]));
 assert.deepEqual(set,[[2,1],[6,0],[7,0x17],[8,16],[9,17],[11,0],[12,0],[10,31],[0x1a,19]]);
 assert.equal(nativeSpriteShelDrops(f.s.field0),false);
});
