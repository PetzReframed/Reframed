import {runNativeSynchronousTask} from './native-runtime-continuation.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {createNativePetActionMapping} from './native-pet-action-mapping.js';
import {createNativePetStateVirtuals} from './native-pet-state-virtuals.js';
import {createNativePettingContact} from './native-petting-contact.js';
import {createNativeFrameConstraints} from './native-frame-constraints.js';
import {createNativePetCaseZSort} from './native-pet-case-z-sort.js';
import {createNativeScriptQueue} from './native-script-queue.js';
import {createNativePetState21} from './native-pet-state21.js';
import {createNativePetSocialAwareness} from './native-pet-social-awareness.js';
import {createNativeAlpoDrawPoint} from './native-alpo-draw-point.js';
import {createNativePetEndFloorPlay} from './native-pet-end-floor-play.js';

// State22 descriptor5bdf6c (constructor4fc431): complete4fc4d0..4fc719.
// Entered through Pet+660 (Plan10 carryPet). Entry anchors on the +4b1c
// target's ball2; across a Case shelf boundary it only requests action1,
// otherwise it queues primary 04 to that point less20 and requests action69.
// Updates end with4 once the target drifts 15 away, then (live bit0 of +3068)
// shift the own draw rectangle so ball3 stays on the anchor.
export function createNativePetState22(world){
 const fail=name=>{throw Error(`Native state22 requires ${name}.`);};
 const call=(name,...args)=>{if(typeof world[name]!=='function')fail(name);const value=world[name](...args);if(value?.then)fail(`synchronous ${name}`);return value;};
 const known=table=>isNativeBreedVtable(table)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(table?.address),low=value=>(Number(value)&255)!==0;
 function invoke(actor,table,slot,...args){
  if(world.invokeNativeState22Virtual!==undefined)return call('invokeNativeState22Virtual',actor,table,slot,...args);
  if(known(table)){
   if(slot===0xe8)return createNativePettingContact(actor,world).getModelBall(...args);
   if(slot===0xf8){const point=createNativeFrameConstraints(world).invoke(actor,table,slot,args[1]);args[0].field0=point.x;args[0].field4=point.y;return args[0];}
   if(slot===0x350||slot===0x354)return createNativePetCaseZSort(world).invoke(actor,table,slot,...args);
   if(slot===0x90)return createNativeScriptQueue(actor,world).queueStackWords(args[0]);
   if(slot===0x8b8)return createNativePetActionMapping(world).invoke(actor,table,slot,...args);
   if(slot===0x3d8)return createNativePetState21(world).invoke(actor,table,slot,...args);
   if(slot===0x4a0)return createNativePetStateVirtuals(world).invoke(actor,table,slot,...args);
   if(slot===0x328)return createNativePetSocialAwareness(world).invoke(actor,table,slot,...args);
   if(slot===0x2c)return createNativeAlpoDrawPoint(actor,world).setDrawRect(...args); //4a8040
  }
  return call('invokeUnknownNativeState22Virtual',actor,table,slot,...args);
 }
 const child=(actor,slot,...args)=>invoke(actor,actor.execution.field0,slot,...args);
 const anchor=target=>child(target,0xf8,{},child(target,0xe8,2));
 function* executeTask(actor,enter,exit){
  if(!known(actor?.execution?.field0))fail('verified Pet receiver');
  const s=actor.execution,end=phase=>{const manager=s.field3d50;return createNativePetEndFloorPlay(world).managerVirtualTask(actor,manager,manager.field0,0x5c,phase);};
  if(low(enter)){
   const point=anchor(s.field4b1c);s.field3ca8=point.field0;s.field3cac=point.field4;
   let shelfCrossing=false;
   if(low(child(actor,0x350))){const theirs=child(actor,0x354,s.field4b1c,1)&255,mine=child(actor,0x354,actor,1)&255;shelfCrossing=theirs!==mine;}
   if(shelfCrossing)s.field4b30=1;
   else{
    const x=s.field3ca8,y=s.field3cac;s.field4b70=x;s.field4b74=y;s.field4b74=(y-20)|0;
    const ball=child(actor,0xe8,3);child(actor,0x90,[0x40000004,ball,s.field4b70,s.field4b74,0x40000063]);
    s.field4b30=0x45;
   }
   child(actor,0x8b8,s.field4b30);
  }
  if(low(exit))return;
  const point=anchor(s.field4b1c);
  if(low(child(actor,0x3d8,point.field0,point.field4,s.field3ca8,s.field3cac,15)))return yield* end(4);
  // PopPetScript's output reuses the caller's owner argument slot.
  const status={field0:0};if(low(child(actor,0x4a0,status)))return;
  if((s.field3068&1)!==0){ //47e620(0): live bit test
   const ball=child(actor,0xf8,{},child(actor,0xe8,3)),rect=child(actor,0x328,{},actor);
   const dx=(s.field4b70-ball.field0)|0,dy=(s.field4b74-ball.field4)|0;
   child(actor,0x2c,{field0:(rect.field0+dx)|0,field4:(rect.field4+dy)|0,field8:(rect.field8+dx)|0,fieldc:(rect.fieldc+dy)|0});
  }
  if(status.field0&1)return yield* end(s.field4b30===1?4:3);
 }
 const execute=(...args)=>runNativeSynchronousTask(executeTask(...args));
 return{execute,executeTask,invoke};
}
