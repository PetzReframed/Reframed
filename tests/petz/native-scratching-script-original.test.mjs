import test from 'node:test';
import assert from 'node:assert/strict';
import {runSavedPetWorldOriginal} from './native-saved-pet-world-runner.js';
import {createNativePetActionMapping} from '../../web/petz/native-pet-action-mapping.js';
import {createNativeStackReset} from '../../web/petz/native-stack-reset.js';
import {resolveNativeStack} from '../../web/petz/native-stack-storage.js';
import {createNativeFrameUpdate} from '../../web/petz/native-frame-update.js';

// Isolated script mechanics with an original saved cat and production resource,
// frame, gaze, fudger and sound handlers. No world updates during playback:
// this does not test Goal83, Wool interaction, autonomy or persistence.
test('isolated original CAT scratching script completes production playback',async context=>{
 await runSavedPetWorldOriginal(false,context,{tickCount:1,afterLiveTicks:({actor,world,heap})=>{
  const s=actor.execution,mapping=createNativePetActionMapping(world);
  assert.equal(mapping.invoke(actor,s.field0,0x8bc,419),316);
  const oldName=world.getSoundName,oldBuffer=world.invokeNativeSoundBuffer,oldAlignment=world.queueFrameUpdateAlignment;
  const soundNames=[],soundCalls=[],seen=new Set(),terminals=[];
  const own=Object.getOwnPropertyDescriptor(s,'field3030');let owner=s,descriptor;
  while(owner&&!(descriptor=Object.getOwnPropertyDescriptor(owner,'field3030')))owner=Object.getPrototypeOf(owner);
  assert.ok(descriptor?.get&&descriptor?.set,'native current-action accessor');
  world.getSoundName=function(a,id){const result=oldName.call(this,a,id);if(a===actor)soundNames.push({id,name:result.value});return result;};
  world.invokeNativeSoundBuffer=function(receiver,table,slot,...args){const result=oldBuffer.call(this,receiver,table,slot,...args);soundCalls.push(slot);return result;};
  try{
   world.queueFrameUpdateAlignment=function(a,target,...words){
    if(a===actor){const stack=resolveNativeStack(actor.stackReset,actor.stackReset.activeStack);terminals.push({depth:s.field2d64,cursor:stack.field98,end:stack.field90,words,rootDone:s.flag3014});}
    return oldAlignment.call(this,a,target,...words);
   };
   Object.defineProperty(s,'field3030',{configurable:true,get(){return descriptor.get.call(this);},set(value){descriptor.set.call(this,value);seen.add(value);}});
   // Native reset/request, not direct stack/script/pose writes.
   createNativeStackReset(actor,world).resetStack(2,5);
   mapping.invoke(actor,s.field0,0x8b8,419);
   const playback=createNativeFrameUpdate(actor,world),cues=[];
   const baseline=heap.stackDiagnostics().frames;let complete=false,ticks=0,maxFrameCount=0;
   for(;ticks<2400&&!complete;ticks++){
    seen.add(s.field3030);
    // Production ScriptSprite body beneath PetSprite's duplicate-tick guard.
    // Advance one isolated frame without changing Shell time or native RNG.
    const result=playback.popScript();
    seen.add(s.field3030);
    if(s.field3068)cues.push({tick:ticks,action:s.field3030,mask:s.field3068});
    complete=!!(result&1);maxFrameCount=Math.max(maxFrameCount,s.field2f94);
    assert.equal(heap.stackDiagnostics().frames,baseline);
   }
   context.diagnostic(JSON.stringify({ticks,complete,actions:[...seen],cues,soundNames,soundCalls,terminals,rootDone:s.flag3014,depth:s.field2d64,maxFrameCount}));
   assert.equal(complete,true,'original scratch root completes within2400 script frames');
   assert.equal(s.flag3014,1,'original root actionDone signal');
   assert.equal(s.field2d64,0,'all original child stacks returned to root');
   assert.equal(terminals.length,1,'one original root completion boundary');
   const terminal=terminals[0];
   assert.ok(terminal.cursor>=terminal.end,'original root exhausted before native alignment tail');
   assert.equal(terminal.depth,0);assert.equal(terminal.rootDone,1);
   assert.deepEqual(terminal.words,[0x40000003,0x40000063]);
   assert.ok(maxFrameCount>0,'production frame counter advanced');
   assert.ok(seen.has(316),'actual root316 executes');
   assert.ok(seen.has(253),'actual scratch leaf253 executes');
   assert.ok(cues.some(row=>row.mask&(1<<9)),'original scratch cue9 executes');
  }finally{world.getSoundName=oldName;world.invokeNativeSoundBuffer=oldBuffer;world.queueFrameUpdateAlignment=oldAlignment;if(own)Object.defineProperty(s,'field3030',own);else delete s.field3030;}
 }});
});
