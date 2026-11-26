import test from 'node:test';import assert from 'node:assert/strict';
import {observePlayerInteraction as observe} from './native-player-interaction-fixture.js';
import {BUILT_PETS} from './native-built-pet-fixture.js';
import {createNativeShellMessageWindow} from './native-saved-pet-world-runner.js';
import {verifyNativeLivePetSave} from './native-live-pet-save-fixture.js';
import {sprayRig} from './native-spray-fixture.js';
import {inspectPetState} from '../../web/petz/pet-save.js';
import {createNativePetPeerRelationshipUpdate} from '../../web/petz/native-pet-peer-relationship-update.js';

// The Flea Spray, Perfume Spray and Love Potion bottles, observed through real
// mouse input on the built test pets. Each bottle module's LoadInfo is
// registered as a downloaded toy; the bottle is placed in the Family Room by
// name (Host toy initialization), picked up with a press and released over the
// open Case, whose Host +14 (4e2560) remembers it as a new row. Pressing that
// row takes a fresh bottle out; it is carried to the pet's right, held still
// and released, so its mist (Sprite_Mist 4a31f0, or the Love Potion's own
// update 100012f0) pushes Event 14 (bottle, cursor) on the pet. Biorhythms
// follow petz/formats/save-formats.md: 3 sickness, 5 fleas, 6 breeding drive, 8 age.
const tag=t=>[...t].reduce((v,c)=>(v<<8)|c.charCodeAt(0),0);
// The session launches one day after the saved one, so native launch-day aging
// matured the saved male cat the test read before (age 27 -> 33); Pet+48c requires 30.
const LAUNCH_DAY={currentMilliseconds:new Date(2026,9,26,12).getTime(),previousMilliseconds:new Date(2026,9,25,12).getTime()};

// VeterinaryHistory (PetzInfo +5bb78): the values recorded under a tag.
function history(heap,info,name){
 const word=(p,o)=>{const b=heap.bytes(p,o,4);return new DataView(b.buffer,b.byteOffset,4).getInt32(0,true);},h=heap.readPointer(info,0x5bb78),storage=heap.readPointer(h,0);
 for(let i=0;i<word(h,4);i++){const row=heap.readPointer(storage,i*4);if(word(row,0)===tag(name)){const values=heap.readPointer(row,20);return Array.from({length:word(row,24)},(_,j)=>word(values,j*4));}}
 return [];
}
// The live pet's biorhythms survive native save sync, framing and reload; the saved
// state prefix carries the same values.
function saved({world,heap,actor,descriptor,original},rig){
 let state=null;const live=rig.brains(actor);
 assert.equal(verifyNativeLivePetSave({world,heap,actor,descriptor,original,assert,inspectSavedBytes:bytes=>{state=inspectPetState(bytes).biorhythms.map(b=>b.value);}}).reloaded,true);
 assert.deepEqual(state,live,'the saved state prefix carries the live biorhythms');return state;
}
const report=(rig,actor,extra)=>JSON.stringify({...extra,events:rig.events.map(e=>({id:e.id,pet:e.pet===actor?'test':'other',before:e.before,after:e.after,goals:e.goals}))});

// Flea Spray: adjective 16 = 100 sends Event 14 to Pet+7c4 (502430); adjective 7 = 26
// records MFLE with the fleas value, clears fleas, raises sickness by 20 and adds goal
// 24 (Emotional) at priority 99. The cat is first given fleas through Pet+730, as a
// saved pet with fleas would have them.
test('original writable male cat is sprayed with the Flea Spray Bottle from the Case and keeps its cleared fleas',context=>observe(context,async owners=>{
 const {world,heap,actor,info}=owners,rig=await sprayRig(owners,'Flea Spray Bottle');
 try{
  assert.equal(rig.adjective(rig.bottle,16),100,'the bottle publishes adjective 16 = 100');assert.equal(rig.adjective(rig.bottle,7),26);assert.equal(rig.adjective(rig.bottle,18),40);
  assert.deepEqual([rig.mist.execution.field3c70,rig.mist.execution.field3c74],[-25,-25],'mist offsets from the module +2e4');
  createNativePetPeerRelationshipUpdate(world).child(actor,actor.execution.field0,0x730,actor,5,60);assert.equal(rig.brain(actor,5),60);
  const fleas=history(heap,info,'MFLE').length;
  // With the saved male cat the test read before, the first mist missed (Event 13); later rounds re-aim.
  rig.spray('flea',()=>rig.hits().length>0,6);
  const hit=rig.hits()[0];context.diagnostic(report(rig,actor,{mfle:history(heap,info,'MFLE')}));
  assert.ok(hit,'the mist pushes Event 14 (bottle, cursor) on the cat');
  assert.equal(hit.before[5],60);assert.equal(hit.after[5],0,'Pet+7c4 clears the fleas');
  assert.equal(hit.after[3],Math.min(100,hit.before[3]+20),'and raises sickness by 20');
  assert.deepEqual(history(heap,info,'MFLE').slice(fleas),[60],'VeterinaryHistory records MFLE with the fleas value');
  assert.ok(hit.goals.some(([id,priority])=>id===24&&priority===99),'goal 24 is added at priority 99');
  assert.ok(!hit.goals.some(([id])=>id===92),'no sprayed goal below sickness 80');
  const state=saved(owners,rig);assert.ok(state[5]<60,'the saved fleas stay below the sprayed value');
 }finally{rig.restore();}
}));

// Perfume Spray: adjective 17 = 50 sends Event 14 to Pet+7a0 (500a50). For a mature pet
// whose +4900 is -1, breeding drive becomes at least 50, then +84(2,5) and goal 24 at 99.
test('original writable male cat, matured by launch-day aging, is sprayed with the Perfume Spray Bottle and keeps the raised breeding drive',context=>observe(context,async owners=>{
 const {actor}=owners,rig=await sprayRig(owners,'Perfume Spray Bottle');
 try{
  assert.equal(rig.adjective(rig.bottle,17),50,'the bottle publishes adjective 17 = 50');assert.equal(rig.adjective(rig.bottle,16),-1);assert.equal(rig.adjective(rig.bottle,18),-1);
  assert.deepEqual([rig.mist.execution.field3c70,rig.mist.execution.field3c74],[-40,-20]);
  assert.ok(rig.brain(actor,8)>=30,'launch-day aging matures the cat');
  // As with the Flea Spray, the first mists can miss the cat (Event 13) where he stands after the corrected GetAllToys (4b6530); later rounds re-aim.
  rig.spray('perfume',()=>rig.hits().length>0,6);
  const hit=rig.hits()[0];context.diagnostic(report(rig,actor,{}));
  assert.ok(hit,'the mist pushes Event 14 (bottle, cursor) on the cat');
  assert.equal(hit.after[6],Math.max(hit.before[6],50),'Pet+7a0 raises breeding drive to at least 50');
  assert.ok(hit.goals.some(([id,priority])=>id===24&&priority===99),'goal 24 is added at priority 99');
  const state=saved(owners,rig);assert.ok(state[6]>=50,'the saved breeding drive keeps the raise');
 }finally{rig.restore();}
},{launchDay:LAUNCH_DAY}));

// Love Potion: the bottle's adjective 17 (65..99) runs Pet+7a0 as the perfume does, on
// the cat and on the mature companion beside it. The mist's own update (100012f0) adds the
// romance step after each hit: a 40% roll on the mist, then learning the first other pet
// (+764) and a 35% roll for Pet+59c(peer, 1). Two sprays are observed. The launch ages the
// female cat to 51: her first update earns the Happy Pet Certificate, whose notice goes to
// the game's window.
test('original writable male cat is sprayed with the Love Potion beside the female cat and keeps the raised breeding drive',context=>observe(context,async owners=>{
 const {actor,companionActor}=owners,rig=await sprayRig(owners,'Love Potion Bottle');
 try{
  const bias=rig.adjective(rig.bottle,17);assert.ok(bias>=65&&bias<100,'the bottle publishes adjective 17 in 65..99');assert.equal(rig.adjective(rig.bottle,18),-1);
  assert.deepEqual([rig.mist.execution.field3c70,rig.mist.execution.field3c74],[-40,-20]);
  assert.ok(rig.brain(actor,8)>=30&&rig.brain(companionActor,8)>=30,'both cats are mature');
  rig.spray('love',()=>false,2);
  const name=p=>p===actor?'test':p===companionActor?'companion':'other';
  context.diagnostic(JSON.stringify({bias,draws:rig.draws,romance:rig.romance.map(r=>({updates:r.updates.map(name),before:[...r.before].map(([p,v])=>[name(p),v]),after:[...r.after].map(([p,v])=>[name(p),v])})),events:rig.events.map(e=>({id:e.id,pet:name(e.pet),before:e.before,after:e.after,goals:e.goals}))}));
  const hit=rig.hits()[0],mate=rig.events.find(e=>e.id===14&&e.pet===companionActor);
  assert.ok(hit,'the mist pushes Event 14 (bottle, cursor) on the cat');
  assert.equal(hit.after[6],Math.max(hit.before[6],bias),'Pet+7a0 raises breeding drive to at least the bottle adjective 17');
  assert.ok(hit.goals.some(([id,priority])=>id===24&&priority===99),'goal 24 is added at priority 99');
  if(mate)assert.equal(mate.after[6],Math.max(mate.before[6],bias),'the companion it also covers gets the same raise');
  // Each hit with another pet in the room rolls the mist's 40% chance inside the mist update.
  const pushed=rig.events.filter(e=>e.id===14).length;
  assert.ok(rig.draws.length>=pushed,'each hit rolls the romance chance');
  const state=saved(owners,rig);assert.ok(state[6]>=bias,'the saved breeding drive keeps the raise');
 }finally{rig.restore();}
},{launchDay:LAUNCH_DAY,familyMode:2,companionPet:BUILT_PETS.femaleCat,createWindowHandle:createNativeShellMessageWindow}));
