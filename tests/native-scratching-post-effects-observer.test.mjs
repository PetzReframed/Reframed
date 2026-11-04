import test from 'node:test';
import assert from 'node:assert/strict';
import {observeScratchingPostEffects,createScratchingCompletionObserver} from './native-scratching-post-acceptance.mjs';
test('isolated post effect observer preserves unrelated Clock defaults and restores on failure',()=>{
 const post={},clock={},bytes=new Uint8Array(40),calls=[],world={getNativeFamilyRoomToySoundStackBytes(a,n){calls.push([a,n,this]);return bytes;}};
 const original=world.getNativeFamilyRoomToySoundStackBytes,pet={execution:{field4b30:419,field4b1c:post,field3030:253,field302c:114,field3068:512}};
 assert.throws(()=>observeScratchingPostEffects({world,pets:[pet,pet],post,tick:()=>0}),/isolated/);assert.equal(world.getNativeFamilyRoomToySoundStackBytes,original);
 const observer=observeScratchingPostEffects({world,pets:[pet],post,tick:()=>7}),error=Error('frame failure');
 assert.throws(()=>{try{
  assert.equal(world.invokeNativeFamilyRoomToyUpdateVirtual,undefined,'Clock drawing keeps its default virtual path');
  assert.equal(world.getNativeFamilyRoomToySoundStackBytes(clock,40),bytes);assert.equal(observer.effects.postSound8Entries,0);
  assert.equal(world.getNativeFamilyRoomToySoundStackBytes(post,20),bytes);observer.sample();
  pet.execution.field4b30=0;world.getNativeFamilyRoomToySoundStackBytes(post,20);observer.sample();throw error;
 }finally{observer.restore();}},e=>e===error);
 assert.equal(world.getNativeFamilyRoomToySoundStackBytes,original);assert.equal(calls.length,3);assert.ok(calls.every(c=>c[2]===world));
 assert.deepEqual(observer.effects,{leaf253FrameSamples:1,cue9FrameSamples:1,postSound8Entries:1,postSound8WithCue9:1,soundSamples:[{tick:7,leafAction:253,scriptState:114,cue9:true}]});
});

test('phase12 terminal distinguishes finished action from exhausted docking and intermediate advances',()=>{
 const post={},other={},events=[],goal={field14:post,field44:78,field40:{field38:10,field34:5,field58:0}},observe=createScratchingCompletionObserver(post,kind=>events.push(kind));
 const terminal=()=>{goal.field40.field38=12;observe(0xc,goal,()=>goal);observe(0x54,goal,()=>42);};
 observe(0x50,goal,terminal);assert.deepEqual(events,['action-complete']);
 goal.field40={field38:7,field34:1,field58:3};terminal();assert.equal(events.at(-1),'dock-exhausted');
 goal.field40={field38:6,field34:5,field58:0};observe(0x50,goal,terminal);assert.equal(events.at(-1),'unclassified-terminal');
 goal.field14=other;terminal();assert.equal(events.length,3,'other post cannot complete selected post');
 goal.field14=post;goal.field40={field38:10,field34:5,field58:0};const error=Error('advance failure');
 assert.throws(()=>observe(0x50,goal,()=>{throw error;}),e=>e===error);terminal();assert.equal(events.at(-1),'unclassified-terminal','failed advance cannot leak a success marker');
});
