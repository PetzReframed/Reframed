import {runNativeSynchronousTask} from './native-runtime-continuation.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {createNativePetActionMapping} from './native-pet-action-mapping.js';
import {createNativePetStateVirtuals} from './native-pet-state-virtuals.js';
import {createNativePettingContact} from './native-petting-contact.js';
import {createNativePetStateGaze} from './native-pet-state-gaze.js';
import {createNativeStackReset} from './native-stack-reset.js';
import {createNativeStoredActions} from './native-stored-actions.js';
import {createNativePetRelativePoint} from './native-pet-relative-point.js';
import {createNativePetLocomotionVirtuals} from './native-pet-locomotion-virtuals.js';
import {createNativeScriptQueue} from './native-script-queue.js';
import {createNativeFrameConstraints} from './native-frame-constraints.js';
import {createNativeFramePointVirtuals} from './native-frame-point-virtuals.js';
import {createNativePetAlertActions} from './native-pet-alert-actions.js';
import {createNativePetEndFloorPlay} from './native-pet-end-floor-play.js';
import {nativeRoundedPointDistance} from './native-sprite-kinematics.js';
import {randomSample} from './goal-selection.js';

// State50 descriptor5bf5ec (jump to the ceiling): complete575890..575c0f.
// Entered through Pet+69c (Plan44 jumpToCeiling). Entry stands up, gazes at the
// +4b1c target (rate2000), sets the facing byte +3048, then queues a turn of
// +-0x40 (+374 sign, also stored in +3ccc) and primary04 for ball6 to the own
// +318 x at the Shell view top, and requests action0x96. Exit clears +3048 and
// calls +3ac. Once latched, a target nearer than +3e04 (rounded) ends with4.
// Each completed script first lifts the draw point by ball6's depth below the
// view top, then counts; after three, a20% roll ends with3; a30% roll alerts
// 0x16; action0x97 (facing +0x40, 20%) or0x98 follows and the script pops.
export function createNativePetState50(world){
 const fail=name=>{throw Error(`Native state50 requires ${name}.`);};
 const call=(name,...args)=>{if(typeof world[name]!=='function')fail(name);const value=world[name](...args);if(value?.then)fail(`synchronous ${name}`);return value;};
 const known=table=>isNativeBreedVtable(table)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(table?.address),low=value=>(Number(value)&255)!==0,nil=value=>value===null||value===0;
 const shell=()=>world.getShlGlobals===undefined?call('getShell'):call('getShlGlobals');
 const roll=()=>(randomSample(()=>call('nextRandom'))>>2)%100;
 function invoke(actor,table,slot,...args){
  if(world.invokeNativeState50Virtual!==undefined)return call('invokeNativeState50Virtual',actor,table,slot,...args);
  if(known(table)){
   if(slot===0x8b8)return createNativePetActionMapping(world).invoke(actor,table,slot,...args);
   if([0x4a0,0x3ac,0x3c4].includes(slot))return createNativePetStateVirtuals(world).invoke(actor,table,slot,...args);
   if(slot===0xe8)return createNativePettingContact(actor,world).getModelBall(...args);
   if(slot===0xdc)return createNativePetStateGaze(actor,world).setGaze(...args);
   if(slot===0x84)return createNativeStackReset(actor,world).resetScriptStack(...args);
   if(slot===0xbc)return createNativeStoredActions(actor,world).suppressNextAutoTransition();
   if(slot===0x318)return createNativePetRelativePoint(world).relativePoint(actor,...args);
   if(slot===0x374)return createNativePetLocomotionVirtuals(world).invoke(actor,table,slot,...args);
   if(slot===0x90)return createNativeScriptQueue(actor,world).queueStackWords(args[0]);
   if(slot===0xf8){const point=createNativeFrameConstraints(world).invoke(actor,table,slot,args[1]);args[0].field0=point.x;args[0].field4=point.y;return args[0];}
   if(slot===0x34){const point=createNativeFramePointVirtuals(world).invoke(actor,table,slot);args[0].field0=point.x;args[0].field4=point.y;return args[0];}
   if(slot===0x820)return createNativePetAlertActions(world).invoke(actor,table,slot,...args);
  }
  if(slot===0x38)return createNativePetStateVirtuals(world).target(actor,slot,...args);
  return call('invokeUnknownNativeState50Virtual',actor,table,slot,...args);
 }
 const child=(actor,slot,...args)=>invoke(actor,actor.execution.field0,slot,...args);
 function* executeTask(actor,enter,exit){
  if(!known(actor?.execution?.field0))fail('verified Pet receiver');
  const s=actor.execution,end=phase=>{const manager=s.field3d50;return createNativePetEndFloorPlay(world).managerVirtualTask(actor,manager,manager.field0,0x5c,phase);};
  if(low(enter)){
   s.flag4b6c=0;s.field4b68=0;child(actor,0x84,1,5);
   child(actor,0xdc,0,s.field4b1c,0,2000,0);s.flag3048=1;child(actor,0x3c4);child(actor,0x84,2,5);child(actor,0xbc);
   const x=child(actor,0x318,{},actor).field0,top=shell().field2b0;
   const turn=child(actor,0x374,actor)>0?0x40:-0x40;s.field3ccc=turn;
   child(actor,0x90,[0x40000007,0,turn,0x40000063]);
   child(actor,0x90,[0x40000004,child(actor,0xe8,6),x,top,0x40000063]);
   child(actor,0x8b8,0x96);
  }
  if(low(exit)){s.flag3048=0;child(actor,0x3ac);return;}
  if(low(s.flag4b6c)&&!nil(s.field4b1c)){
   const mine=child(actor,0x318,{},actor),theirs=child(actor,0x318,{},s.field4b1c);
   if(nativeRoundedPointDistance({x:mine.field0,y:mine.field4},{x:theirs.field0,y:theirs.field4})<s.field3e04)return yield* end(4);
  }
  // PopPetScript's output reuses the caller's owner argument slot.
  const status={field0:0};if(low(child(actor,0x4a0,status)))return;
  if(!(status.field0&1))return;
  if(!low(s.flag4b6c)){
   const ball=child(actor,0xf8,{},child(actor,0xe8,6)),depth=(ball.field4-shell().field2b0)|0;
   if(depth>0){const centre=child(actor,0x34,{});const y=(centre.field4-depth)|0;child(actor,0x38,{},centre.field0,y);}
  }
  s.field4b68=(s.field4b68+1)|0;s.flag4b6c=1;
  if(s.field4b68>3&&roll()<20)return yield* end(3);
  if(roll()<30)child(actor,0x820,0x16);
  if(child(actor,0x374,actor)===0x40&&roll()<20)child(actor,0x8b8,0x97);else child(actor,0x8b8,0x98);
  child(actor,0x4a0,status);
 }
 const execute=(...args)=>runNativeSynchronousTask(executeTask(...args));
 return{execute,executeTask,invoke};
}
