import {runNativeSynchronousTask} from './native-runtime-continuation.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {nativePetzInfoTraits} from './native-petz-info-storage.js';
import {createNativePetBiorhythmUpdate} from './native-pet-biorhythm-update.js';
import {createNativePetState45} from './native-pet-state45.js';
import {createNativePettingContact} from './native-petting-contact.js';
import {createNativeScriptQueue} from './native-script-queue.js';
import {createNativeActionTransitions} from './native-action-transitions.js';
import {createNativePetEndFloorPlay} from './native-pet-end-floor-play.js';
import {randomSample} from './goal-selection.js';

// State46, descriptor5bf2f4: complete5220c0..5223ee, entered from State45 when a
// cat drops from a wall. Entry walks back toward the nearer view side (1.5x
// +3e04 inside it, rounded half away from zero) at the view top through a
// primary04 queue; completed scripts repeat ceiling actions or leave.
export function createNativePetState46(world){
 const fail=name=>{throw Error(`Native state46 requires ${name}.`);};
 const call=(name,...args)=>{if(typeof world[name]!=='function')fail(name);const value=world[name](...args);if(value?.then)fail(`synchronous ${name}`);return value;};
 const known=table=>isNativeBreedVtable(table)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(table?.address),low=value=>(Number(value)&255)!==0;
 const draw=()=>randomSample(()=>call('nextRandom'))>>2;
 const shell=()=>world.getShlGlobals===undefined?call('getShell'):call('getShlGlobals');
 function shellField(value,offset){
  const heap=nativeRuntimeMemoryFor(value);
  if(heap){const raw=heap.bytes(value,offset,4);return new DataView(raw.buffer,raw.byteOffset,4).getInt32(0,true);}
  if(typeof value.field2ac==='object')return Number(value.field2ac[['left','top','right','bottom'][(offset-0x2ac)/4]])|0;
  return Number(value['field'+offset.toString(16)])|0;
 }
 // x87 _ftol truncation with the 0.5 (5a9570) / 0 (5a9578) comparisons.
 function roundHalfAway(value){
  if(value>0){const whole=Math.trunc(value);return (value-whole<0.5?whole:whole+1)|0;}
  if(value<0){const whole=Math.trunc(value);return (whole-value<0.5?whole:whole-1)|0;}
  return 0;
 }
 const wall=createNativePetState45(world);
 function invoke(actor,table,slot,...args){
  if(world.invokeNativeState46Virtual!==undefined)return call('invokeNativeState46Virtual',actor,table,slot,...args);
  if(known(table)){
   if(slot===0xe8)return createNativePettingContact(actor,world).getModelBall(...args);
   if(slot===0x90)return createNativeScriptQueue(actor,world).queueStackWords(args[0]);
  }
  return wall.invoke(actor,table,slot,...args);
 }
 const child=(actor,slot,...args)=>invoke(actor,actor.execution.field0,slot,...args);
 function traitZero(actor){const trait=nativePetzInfoTraits(actor.execution.field4b64.field9b0.field0)[0];return createNativePetBiorhythmUpdate(world).traitVirtual(trait,trait.field0,0xc)|0;}
 function* executeTask(actor,enter,exit){
  if(!known(actor?.execution?.field0))fail('verified Pet receiver');
  const s=actor.execution,end=phase=>{const manager=s.field3d50;return createNativePetEndFloorPlay(world).managerVirtualTask(actor,manager,manager.field0,0x5c,phase);};
  if(low(enter)){
   s.field4b68=0;s.flag3ea0=1;s.flag4b6c=0;
   const first=shell(),width=(shellField(first,0x2b4)-shellField(first,0x2ac))|0,view=shell();
   const point=child(actor,0x318,{},actor),middle=(shellField(view,0x2ac)+Math.trunc(width/2))|0,size=(s.field3e04|0)*1.5;
   const x=roundHalfAway(point.field0>middle?shellField(shell(),0x2b4)-size:shellField(shell(),0x2ac)+size);
   const top=shellField(shell(),0x2b0),ball=child(actor,0xe8,6);
   child(actor,0x90,[0x40000004,ball,x,top,0x40000063]);
   child(actor,0x8dc,2,1);
  }
  if(low(exit)){child(actor,0x600);return;}
  // PopPetScript's output reuses the caller's owner argument slot.
  const status={field0:0};if(low(child(actor,0x4a0,status)))return;
  if(!(status.field0&1))return;
  if(low(s.flag4b6c))return yield* end(3);
  if(draw()%100<25)child(actor,0x8c0,0x18a);else child(actor,0x3ac);
  let leave=draw()%100>=80&&s.field4b68!==0;
  if(!leave){const view=shell();leave=child(actor,0x318,{},actor).field0<=shellField(view,0x2ac);}
  if(!leave){const view=shell();leave=child(actor,0x318,{},actor).field0>=shellField(view,0x2b4);}
  if(leave){
   s.flag4b6c=1;createNativeActionTransitions(actor,world).pushTransitionToAction(child(actor,0x8b4,1)); //480330
   if(draw()%100<50)child(actor,0x8c0,0xd2);
  }else{
   const count=s.field4b68|0;s.field4b68=(count+1)|0;
   let trait=null;if(count>3)trait=traitZero(actor); //trait0 is read before its roll
   if(trait!==null&&draw()%100<trait)child(actor,0x8c0,0x1bd);
   else if(draw()%100<20&&s.field4958===1)child(actor,0x8c0,0x28d);
   else child(actor,0x8c0,0x1d3);
  }
  child(actor,0x4a0,status);
 }
 const execute=(...args)=>runNativeSynchronousTask(executeTask(...args));
 return{execute,executeTask,invoke};
}
