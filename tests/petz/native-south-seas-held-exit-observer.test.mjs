import test from 'node:test';import assert from 'node:assert/strict';
import {observeExit,canonicalThemeKind,observeThemeEntry} from './native-south-seas-held-exit-fixture.mjs';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeAdoptionBallConstruction} from '../../web/petz/native-adoption-ball-construction.js';
import {createNativeFamilyRoomToyConstruction} from '../../web/petz/native-family-room-toy-construction.js';
import {NATIVE_TOY_RESOURCE_INVENTORY} from '../../web/petz/native-toy-resource-inventory.js';
import {NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY} from '../../web/petz/native-family-room-toy-resource-inventory.js';
test('all18 actual original theme classes are canonical; lookalike tables are rejected',()=>{
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),world={...heap.hostServices,nextUnixTime:()=>123,nextRandom:()=>0,getNativeNullSprite:()=>null};
 const groups=[['shel',0x3c74,['DoubloonA','DoubloonB','DoubloonC','Coconut','Pirate Skull']],['chest',0x3c8c,['Treasure Chest']],['fthr',0x3c74,['Purple Feather','Red Feather','Blue Feather']],['fbug',0x3c94,['Mosquito','Beetle','Blue Butterfly','Red Butterfly']],['bttl',0x3c7c,['Green Message Bottle','Clear Message Bottle','Brown Message Bottle']],['flag',0x3c84,['Pirate Flag']],['plush',0x3cac,['Parrot Plush']]];
 let count=0;
 for(const[kind,size,names]of groups)for(const name of names){
  const module=[...NATIVE_TOY_RESOURCE_INVENTORY,...NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY].find(m=>m.container===`Toyz/${name}.toy`);assert.ok(module,name);
  const raw=world.allocateNativePetConstruction(size),actor=['shel','chest'].includes(kind)?createNativeFamilyRoomToyConstruction(world).construct(raw,module):createNativeAdoptionBallConstruction(world).construct(raw,kind,module);
  assert.equal(canonicalThemeKind(actor.execution.field0),kind,name);
  assert.equal(canonicalThemeKind({...actor.execution.field0}),null,name+' copied table');count++;
 }
 assert.equal(count,18);assert.equal(canonicalThemeKind({module:{container:'Toyz/Coconut.toy'},rva:0x249c}),null);
});
for(const kind of ['kill','drop'])test(`${kind} observer delegates original exactly once and preserves return/throw`,()=>{
 const world={},receiver={},expected={};let snapshots=0,calls=0;
 const p={world,pet:receiver,southSeas:receiver,events:[],snapshot:()=>({n:++snapshots})},G={__southSeasHeldProbe:p};
 assert.equal(observeExit(kind,world,receiver,(...args)=>{calls++;assert.deepEqual(args,[receiver,7]);return expected;},[receiver,7],G),expected);
 assert.equal(calls,1);assert.equal(p.events.length,1);assert.equal(p.events[0].completed,true);assert.deepEqual([p.events[0].before.n,p.events[0].after.n],[1,2]);
 const error=Error('original');assert.throws(()=>observeExit(kind,world,receiver,()=>{calls++;throw error;},[],G),e=>e===error);assert.equal(calls,2);assert.equal(p.events[1].completed,false);
});
test('metadata failure and cap never suppress or repeat original',()=>{
 const world={},pet={},p={world,pet,events:[],snapshot(){throw Error('probe');}},G={__southSeasHeldProbe:p};let calls=0;
 assert.equal(observeExit('drop',world,pet,()=>{calls++;return 4;},[],G),4);assert.match(p.error,/probe/);assert.equal(calls,1);
 p.events=Array(32).fill({});assert.equal(observeExit('drop',world,pet,()=>{calls++;return 5;},[],G),5);assert.equal(p.overflow,true);assert.equal(calls,2);
});
test('unselected receiver is untouched and unobserved',()=>{
 const world={},p={world,pet:{},southSeas:{},events:[],snapshot(){throw Error('must not read');}};let calls=0;
 assert.equal(observeExit('kill',world,{},()=>{calls++;return 3;},[],{__southSeasHeldProbe:p}),3);assert.equal(calls,1);assert.equal(p.events.length,0);
});

test('first entry uses existing override once, removes it on return or throw, return entry stays unforced',()=>{
 const world={forceNativeSouthSeasThemedToy:'Coconut'},area={fieldc90:{fieldc:{execution:{field0:{module:{container:'Toyz/Coconut.toy'}}}}}},control={world,first:null,unforcedEntries:0};let calls=0;const result={};
 assert.equal(observeThemeEntry(world,area,(arg)=>{calls++;assert.equal(arg,area);assert.equal(world.forceNativeSouthSeasThemedToy,'Coconut');return result;},[area],control),result);
 assert.equal(calls,1);assert.equal(control.first.actual,'Toyz/Coconut.toy');assert.equal(control.first.completed,true);assert.equal(Object.hasOwn(world,'forceNativeSouthSeasThemedToy'),false);
 assert.equal(observeThemeEntry(world,area,()=>{calls++;assert.equal(world.forceNativeSouthSeasThemedToy,undefined);return 7;},[],control),7);assert.equal(calls,2);assert.equal(control.unforcedEntries,1);
 const failed={world,first:null,unforcedEntries:0},error=Error('original');world.forceNativeSouthSeasThemedToy='Coconut';
 assert.throws(()=>observeThemeEntry(world,area,()=>{throw error;},[],failed),e=>e===error);assert.equal(failed.first.completed,false);assert.equal(Object.hasOwn(world,'forceNativeSouthSeasThemedToy'),false);
});
