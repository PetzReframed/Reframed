import test from 'node:test';import assert from 'node:assert/strict';
import {createNativePetUpdateEnvironment} from '../../web/petz/native-pet-update-environment.js';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeActorStorage} from '../../web/petz/native-actor-storage.js';
import {createNativePetIdentityInfo} from '../../web/petz/native-pet-identity-info.js';
import {createNativePetManagers} from '../../web/petz/native-pet-managers.js';
function fixture(){const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),raw=heap.hostServices.allocateNativePetConstruction(0x4be4),actor=createNativeActorStorage(heap,raw,'pet');actor.execution.field0={address:123};const world={},ops=createNativePetUpdateEnvironment(world);return{heap,raw,actor,s:actor.execution,world,ops};}

test('name pointer getter preserves TextInfo empty sentinel and exact live string allocation identity',()=>{
 const f=fixture(),identity=createNativePetIdentityInfo(f.heap.hostServices);
 const info=identity.constructText(f.heap.hostServices.allocateNativePetConstruction(12));
 assert.equal(f.ops.getPetUpdateNamePointer(f.actor,info),0x5b6428);
 identity.adoptText(info,'');
 assert.notEqual(f.ops.getPetUpdateNamePointer(f.actor,info),0x5b6428);
 assert.equal(f.ops.getPetUpdateNamePointer(f.actor,info),f.heap.token(info.field4));
 identity.adoptText(info,'Petz');const pointer=info.field4;
 assert.equal(f.ops.getPetUpdateNamePointer(f.actor,info),f.heap.token(pointer));
 f.heap.hostServices.freeNativePetConstruction(pointer);
 assert.throws(()=>f.ops.getPetUpdateNamePointer(f.actor,info),/released|live|freed/);
});
test('environment gate does not fabricate scene work; pending event captures table and reloads singleton twice',()=>{
 const f=fixture();f.s.field3b6c=0;f.s.flag4914=1;const first={},second={},table=f.s.field0;let reads=0;
 Object.defineProperty(f.world,'global66acf8',{get(){f.s.field0={address:456};return ++reads===1?second:first;}});
 f.world.invokeNativePetUpdateEnvironmentVirtual=(a,t,slot,...args)=>{assert.equal(a,f.actor);assert.equal(t,table);assert.equal(slot,0x790);assert.deepEqual(args,[23,first,second]);assert.equal(f.s.flag4914,1);};
 f.ops.handleMiscEnvironment(f.actor);assert.equal(reads,2);assert.equal(f.s.flag4914,0);
});
test('outside shelf resets sentinel depth after real case reference retires',()=>{
 const f=fixture(),target={field130:{field4:0}},head={};head.field4=head;head.field8=head;
 f.s.field3b6c=-30000;f.s.field3f04=0;f.world.global66ab54=target;f.world.resolveReferenceLinkHead=()=>head;
 f.world.invokeUnknownNativePetStateVirtual=()=>true;
 f.world.invokeNativePetUpdateEnvironmentVirtual=(a,t,slot,caseActor)=>{assert.equal(slot,0x370);assert.equal(caseActor,target);assert.notEqual(head.field4,head);return 0;};
 f.ops.handleMiscEnvironment(f.actor);assert.equal(f.s.field3b6c,50);assert.equal(head.field4,head);
});
test('empty event pass clears raw count and dirty byte after manager callback, including newly introduced rows',()=>{
 const f=fixture();f.s.flag4b54=1;const manager={field0:{address:99}};f.s.field3d50=manager;const events=[];
 f.world.invokeNativePetUpdateGoalManagerVirtual=(a,m,t,slot)=>{assert.equal(m,manager);assert.equal(t,manager.field0);assert.equal(slot,0x28);f.s.field4b4c=2;f.s.field4b48.field0={rows:true};};
 f.world.destroyNativePetEvent=(a,storage,index,flags)=>events.push([storage,index,flags]);
 f.ops.handleEvents(f.actor);assert.equal(events.length,2);assert.equal(f.s.field4b4c,0);assert.equal(f.s.flag4b54,0);
});

test('dirty empty queue uses actual GoalManager print gate and preserves state on a missing debug-window child',()=>{
 const f=fixture();Object.assign(f.world,f.heap.hostServices,{nextUnixTime:()=>123});const manager=createNativePetManagers(f.actor,f.world).constructGoalManager(f.world.allocateNativePetConstruction(0x174));f.s.field3d50=manager;f.s.flag4b54=1;f.s.field3ce4=null;createNativePetManagers(f.actor,f.world).initGoalManager(manager);f.ops.handleEvents(f.actor);assert.equal(f.s.flag4b54,0);assert.equal(f.s.field4b4c,0);
 f.s.flag4b54=1;f.s.field3ce4={debug:true};assert.throws(()=>f.ops.handleEvents(f.actor),/printPettingGoals/);assert.equal(f.s.flag4b54,1);f.s.field3ce4=null;manager.field0={address:0x12345678};assert.throws(()=>f.ops.handleEvents(f.actor),/invokeNativePetUpdateGoalManagerVirtual/);assert.equal(f.s.flag4b54,1);
});
test('debug-window event print calls the current world service with the manager owner before clearing',()=>{
 const f=fixture();
 Object.assign(f.world,f.heap.hostServices,{nextUnixTime:()=>123});
 const managers=createNativePetManagers(f.actor,f.world);
 const manager=managers.constructGoalManager(f.world.allocateNativePetConstruction(0x174));
 managers.initGoalManager(manager);
 f.s.field3d50=manager;f.s.field3ce4={debug:true};
 const seen=[];
 for(const label of ['first','second']){
  f.s.flag4b54=1;
  f.world.printPettingGoals=function(owner,actual){
   assert.equal(this,f.world);assert.equal(owner,f.actor);assert.equal(actual,manager);
   seen.push([label,f.s.flag4b54]);
  };
  f.ops.handleEvents(f.actor);
  assert.equal(f.s.flag4b54,0);
 }
 assert.deepEqual(seen,[['first',1],['second',1]]);
});
test('missing event scratch and failed pending event preserve input',()=>{
 const f=fixture();f.s.field4b4c=1;assert.throws(()=>f.ops.handleEvents(f.actor),/getNativePetEventDispatchStackBytes/);assert.equal(f.s.field4b4c,1);
 f.s.flag4914=1;f.world.global66acf8=null;assert.throws(()=>f.ops.handleMiscEnvironment(f.actor),/invokeNativePetUpdateEnvironmentVirtual/);assert.equal(f.s.flag4914,1);
});
test('layering preserves countdown and captured table across random callbacks',()=>{
 const f=fixture(),calls=[];f.s.field3e98=3;f.s.flag4910=1;
 f.world.nextRandom=()=>{calls.push('random');f.s.field0={address:456};return 12;};
 f.world.invokeNativePetUpdateEnvironmentVirtual=(a,t,slot,...args)=>{calls.push([t.address,slot,...args]);};
 f.ops.handleMiscLayering(f.actor);
 assert.deepEqual(calls,[[123,0x4f0],'random',[123,0x8c8,0x263,2,0],[456,0x8c8,0x264,1,0]]);
 assert.equal(f.s.field3e98,2);assert.equal(f.s.flag4910,0);
});
test('expired layering countdown consumes exact RNG even when layer-zero activity blocks optional actions',()=>{
 const f=fixture(),calls=[];f.s.field3e98=0;f.world.nextRandom=()=>{calls.push('random');return 804;};
 f.world.invokeNativePetUpdateEnvironmentVirtual=(a,t,slot,...args)=>{calls.push([slot,...args]);if(slot===0x94)return 1;};
 f.ops.handleMiscLayering(f.actor);assert.equal(f.s.field3e98,61);assert.deepEqual(calls,[[0x4f0],[0x94,0],'random']);
});
test('canonical layering calls real blink body with raw width and countdown effects',()=>{
 const f=fixture();f.s.field0={address:0x5b7e28};f.s.field3e98=10;f.s.field322c=37;f.s.field3228=41;
 let draws=0;f.world.nextRandom=()=>{draws++;return 4;};
 f.ops.handleMiscLayering(f.actor);
 assert.deepEqual([f.s.field3e38,f.s.field322c,f.s.field3228,f.s.flag3e34,f.s.field3e30,f.s.field3e98],[37,100,100,1,3,9]);assert.equal(draws,1);
 f.ops.handleMiscLayering(f.actor);assert.equal(f.s.field3e30,2);assert.equal(draws,1);
 f.s.field3e30=0;f.s.field4b64={field9b0:{}};const offsets=[];
 f.world.getPetUpdateBrainValue=(a,b,offset)=>{offsets.push(offset);return 0;};
 f.ops.handleMiscLayering(f.actor);
 assert.deepEqual([f.s.field322c,f.s.field3228,f.s.flag3e34,f.s.field3e30],[37,37,0,31]);assert.deepEqual(offsets,[0x2c,0x58]);assert.equal(draws,2);
});

test('reopening blink defaults to actual shared Biorhythm getters without an environment override',async()=>{const {nativePetzInfoTraits}=await import('../../web/petz/native-petz-info-storage.js');const f=fixture();f.s.field0={address:0x5b7e28};f.s.field3e98=10;f.s.flag3e34=1;f.s.field3e38=37;const raw=f.heap.hostServices.allocateNativePetConstruction(9*0x2c),traits=nativePetzInfoTraits(raw);for(const t of traits){t.field0={address:0x5a95bc};t.field4=20;}f.s.field4b64={field9b0:{field0:raw}};f.world.nextRandom=()=>4;f.ops.handleMiscLayering(f.actor);assert.equal(f.s.flag3e34,0);assert.equal(f.s.field322c,37);assert.equal(f.s.field3e30,31);});

test('expired canonical layering scans the actual empty stack then consumes chance and timer RNG',()=>{
 const f=fixture();f.s.field0={address:0x5b7e28};f.s.flag3e34=1;f.s.field3e30=10;
 const raw=f.heap.hostServices.allocateNativePetConstruction(0xa4);
 f.actor.stackReset.secondaryStacks[0]=raw;
 const draws=[396,804];f.world.nextRandom=()=>draws.shift();
 f.ops.handleMiscLayering(f.actor);
 assert.equal(f.s.field3e98,61);assert.equal(f.s.field3e30,9);assert.deepEqual(draws,[]);
});

test('reopening blink with a high biorhythm reaches Pet+820 alert(4) through the recovered alert actions',()=>{
 const f=fixture(),alerts=[];f.s.field0={address:0x5b7e28};f.s.field3e98=10;f.s.flag3e34=1;f.s.field3e38=37;f.s.flag3e35=0;f.s.field4b64={field9b0:{}};
 f.world.nextRandom=()=>0;f.world.getPetUpdateBrainValue=(a,b,offset)=>offset===0x2c?98:0;
 f.world.invokeNativeGoalCandidateOwnerVirtual=(a,t,slot,...args)=>{alerts.push([slot,...args]);return slot===0x824?777:0;};
 f.ops.handleMiscLayering(f.actor);
 assert.deepEqual(alerts,[[0x94,0],[0x824,4],[0x8c8,777,1,0]]);assert.equal(f.s.flag3e34,0);
});

import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {createNativeBreedConstruction} from '../../web/petz/native-breed-construction.js';
import {nativePetzInfoTraits} from '../../web/petz/native-petz-info-storage.js';
// Saved-world fixture clocks use the production monotonic DWORD pairing.
const source=readFileSync(new URL('./native-saved-pet-world-fixture.js',import.meta.url),'utf8');
function installSavedFixtureClock(world){const line='world.nextMilliseconds=()=>123;world.timeGetTime=()=>world.nextMilliseconds()>>>0;';assert.equal(source.split(line).length-1,1);assert.ok(source.indexOf(line)<source.indexOf('  admit();'));Function('world',line)(world);}
test('fixture paired monotonic APIs preserve default and late override DWORD wrap',()=>{
 const world={};installSavedFixtureClock(world);assert.equal(world.nextMilliseconds(),123);assert.equal(world.timeGetTime(),123);
 for(const value of [0,0xffffffff,0x100000001,-1]){world.nextMilliseconds=()=>value;assert.equal(world.timeGetTime(),value>>>0);}
});
test('actual Pig environment consumes paired clock only after original deadline and retains original random schedule', {skip:!process.env.PETZ_GAME_DIR}, async()=>{
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),world={...heap.hostServices,nextRandom:()=>0,nextUnixTime:()=>123,getNativeNullSprite:()=>null,resolveReferenceLinkHead:(actor,offset)=>actor.execution['field'+offset.toString(16)]},module={},bytes=readFileSync(join(process.env.PETZ_GAME_DIR,'Resource','Dogz','Pig.dog'));
 const factory=await createNativeBreedConstruction(module,bytes,heap,world);Object.assign(world,factory.hostServices);const actor=factory.getSprite(new Uint8Array(0x430),null),s=actor.execution;s.field3b6c=0;s.flag4914=0;s.field3d04=0;s.field4c04=7;
 const raw=world.allocateNativePetConstruction(9*0x2c),traits=nativePetzInfoTraits(raw);for(const trait of traits){trait.field0={address:0x5a95bc};trait.field4=65;}s.field4b64={field9b0:{field0:raw}};
 let draws=0;world.nextRandom=()=>{draws++;return 0;};installSavedFixtureClock(world);const environment=createNativePetUpdateEnvironment(world);
 environment.handleMiscEnvironment(actor);assert.equal(draws,0);assert.equal(s.field4c04,7);assert.equal(traits[1].field4,65);
 world.nextMilliseconds=()=>136;environment.handleMiscEnvironment(actor);assert.equal(draws,1);assert.equal(s.field4c04,308);assert.equal(traits[1].field4,64);
 environment.handleMiscEnvironment(actor);assert.equal(draws,1);world.nextMilliseconds=()=>0x100000000;environment.handleMiscEnvironment(actor);assert.equal(draws,1);assert.equal(s.field4c04,308);
});
