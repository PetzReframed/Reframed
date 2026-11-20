import test from 'node:test';
import assert from 'node:assert/strict';
import {observeScratchingPostEffects,createScratchingCompletionObserver,observeScratchingExecution} from './native-scratching-post-acceptance.mjs';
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


test('execution observer forwards same-ID writes and completion fields without touching unrelated state',()=>{
 const post={},other={},values={flag3014:0,field4:83,field74:0},writes=[],goal={field14:post},s={field4b30:419,field4b1c:post,field3d50:{field14:[goal]}},pet={execution:s};
 for(const [object,key] of [[s,'flag3014'],[goal,'field4'],[goal,'field74']])Object.defineProperty(object,key,{configurable:true,enumerable:true,get(){return values[key];},set(value){writes.push([this,key,value]);values[key]=value;}});
 const originals=[Object.getOwnPropertyDescriptor(s,'flag3014'),Object.getOwnPropertyDescriptor(goal,'field4'),Object.getOwnPropertyDescriptor(goal,'field74')];
 const snapshot=()=>({...values}),observer=observeScratchingExecution({pet,post,tick:()=>9,snapshot});
 const error=Error('ordinary frame failure');assert.throws(()=>{try{
  goal.field4=83; // Native copying may preserve the ID while replacing its state.
  s.flag3014=1;goal.field74=3;
  s.field4b1c=other;s.flag3014=1;goal.field14=other;goal.field4=47;
  throw error;
 }finally{observer.restore();}},e=>e===error);
 assert.deepEqual(observer.events.map(e=>[e.kind,e.value]),[['field4',83],['flag3014',1],['field74',3]]);
 assert.equal(observer.events[1].before.flag3014,0);assert.equal(observer.events[1].after.flag3014,1);
 assert.equal(writes.length,5);assert.ok(writes.every(([receiver,key])=>receiver===(key==='flag3014'?s:goal)));
 assert.deepEqual([Object.getOwnPropertyDescriptor(s,'flag3014'),Object.getOwnPropertyDescriptor(goal,'field4'),Object.getOwnPropertyDescriptor(goal,'field74')],originals);
});

test('execution observer restores earlier hooks if a later native accessor is missing',()=>{
 const post={},goal={field14:post,field4:83,field74:0},s={field4b30:419,field4b1c:post,field3d50:{field14:[goal]}};let flag=0;
 Object.defineProperty(s,'flag3014',{configurable:true,get:()=>flag,set:value=>{flag=value;}});const original=Object.getOwnPropertyDescriptor(s,'flag3014');
 assert.throws(()=>observeScratchingExecution({pet:{execution:s},post,tick:()=>0,snapshot:()=>({})}),/native accessor field74/);
 assert.deepEqual(Object.getOwnPropertyDescriptor(s,'flag3014'),original);
});
