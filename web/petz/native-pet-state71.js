import {runNativeSynchronousTask,resolveNativeTaskResultTask} from './native-runtime-continuation.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {createNativePetStateGaze} from './native-pet-state-gaze.js';
import {createNativePetActionMapping} from './native-pet-action-mapping.js';
import {createNativePetAreaExit} from './native-pet-area-exit.js';
import {createNativePetSocialAwareness} from './native-pet-social-awareness.js';
import {createNativePetStateVirtuals} from './native-pet-state-virtuals.js';
import {createNativePettingContact} from './native-petting-contact.js';
import {createNativeFrameConstraints} from './native-frame-constraints.js';
import {createNativeStackScheduling} from './native-stack-scheduling.js';
import {createNativePettingCleanup} from './native-petting-cleanup.js';
import {nativeRoundedPointDistance} from './native-sprite-kinematics.js';

// State71 descriptor5bdedc (constructor4fad50): complete4fadf0..4fb1a9.
// Entered through Pet+63c (4f3900) with the +4b10 target, expected id +3c8c,
// action +4b30 and mode byte +3c90. Each update keeps the pet facing its
// target while the target remains onscreen in the entry scene and matches the
// expected state (mode0) or goal+44 (mode1); otherwise the goal ends with4.
export function createNativePetState71(world){
 const fail=name=>{throw Error(`Native state71 requires ${name}.`);};
 const call=(name,...args)=>{if(typeof world[name]!=='function')fail(name);const value=world[name](...args);if(value?.then)fail(`synchronous ${name}`);return value;};
 const known=table=>isNativeBreedVtable(table)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(table?.address),low=value=>(Number(value)&255)!==0,signed=value=>Number(value)|0;
 function invoke(actor,table,slot,...args){
  if(world.invokeNativeState71Virtual!==undefined)return call('invokeNativeState71Virtual',actor,table,slot,...args);
  if(known(table)){
   if(slot===0xdc)return createNativePetStateGaze(actor,world).setGaze(...args);
   if(slot===0x8b8||slot===0x8c8)return createNativePetActionMapping(world).invoke(actor,table,slot,...args);
   if(slot===0x600)return createNativePetAreaExit(world).invoke(actor,actor,table,slot,...args);
   if(slot===0x328)return createNativePetSocialAwareness(world).invoke(actor,table,slot,...args);
   if(slot===0x4a0)return createNativePetStateVirtuals(world).invoke(actor,table,slot,...args);
   if(slot===0xe8)return createNativePettingContact(actor,world).getModelBall(...args);
   if(slot===0xf8){const point=createNativeFrameConstraints(world).invoke(actor,table,slot,args[1]);args[0].field0=point.x;args[0].field4=point.y;return args[0];}
   if(slot===0x94)return createNativeStackScheduling(actor,world).getLayeredFramesRemaining(...args);
  }
  if(slot===0x38)return createNativePetStateVirtuals(world).target(actor,slot,...args);
  return call('invokeUnknownNativeState71Virtual',actor,table,slot,...args);
 }
 const child=(actor,slot,...args)=>invoke(actor,actor.execution.field0,slot,...args);
 function shellField(shell,offset){
  const heap=nativeRuntimeMemoryFor(shell);
  if(heap){const raw=heap.bytes(shell,offset,4);return new DataView(raw.buffer,raw.byteOffset,4).getInt32(0,true);}
  if(typeof shell.field2ac==='object')return signed(shell.field2ac[['left','top','right','bottom'][(offset-0x2ac)/4]]);
  return signed(shell['field'+offset.toString(16)]);
 }
 function currentGoal(manager){
  if(world.invokeNativeState71ManagerVirtual!==undefined)return call('invokeNativeState71ManagerVirtual',manager,manager.field0,0xc);
  return manager.field0?.address===0x5bf1ec?manager.field14[0]:call('invokeUnknownNativeState71ManagerVirtual',manager,manager.field0,0xc);
 }
 function* completeTask(actor,phase){
  const manager=actor.execution.field3d50,table=manager.field0;
  if(world.callNativePetManagerVirtual!==undefined||table?.address!==0x5bf1ec)return (yield* resolveNativeTaskResultTask(call('callNativePetManagerVirtual',manager,0x5c,phase)));
  manager.field14[0].field74=phase;
  (yield* resolveNativeTaskResultTask(createNativePettingCleanup(actor,world).updateGoalsTask(manager)));
 }
 function* executeTask(actor,enter,exit){
  if(!known(actor?.execution?.field0))fail('verified Pet receiver');
  const s=actor.execution;
  if(low(enter)){
   s.flag3ea0=0;s.flag4b6c=0;s.field4b68=0;s.field3c94=s.field31f8;
   child(actor,0xdc,1,s.field4b1c,1,2500,0);
   child(actor,0x8b8,s.field4b30);
  }
  if(low(exit)){child(actor,0x600);return;}
  const rect={};child(actor,0x328,rect,actor);
  const shell=world.getShlGlobals===undefined?call('getShell'):call('getShlGlobals');
  const visible=signed(rect.field0)<shellField(shell,0x2b4)&&signed(rect.field4)<shellField(shell,0x2b8)&&signed(rect.field8)>shellField(shell,0x2ac)&&signed(rect.fieldc)>shellField(shell,0x2b0);
  if(!visible||s.field3c94!==s.field31f8)return yield* completeTask(actor,4);
  const target=s.field4b1c,state=target.execution.field3d04;
  if(low(s.flag3c90)){
   const plan=currentGoal(target.execution.field3d50).field44;
   if(!low(s.flag4b6c)&&plan===s.field3c8c)s.flag4b6c=1;
   if(low(s.flag4b6c)&&plan!==s.field3c8c)return yield* completeTask(actor,4);
   if(state===71)return yield* completeTask(actor,4);
   if(low(s.flag4b6c)&&plan!==55)return yield* completeTask(actor,3);
  }else{
   if(!low(s.flag4b6c)&&state===s.field3c8c)s.flag4b6c=1;
   if(low(s.flag4b6c)&&state!==s.field3c8c)return yield* completeTask(actor,4);
   if(state===71)return yield* completeTask(actor,4);
  }
  // PopPetScript's output reuses the caller's owner argument slot.
  const status={field0:0};if(low(child(actor,0x4a0,status)))return;
  if(!low(s.flag3c90)&&s.field3c8c===70){
   const theirs=child(target,0xf8,{},child(target,0xe8,18)),mine=child(actor,0xf8,{},child(actor,0xe8,10));
   const distance=nativeRoundedPointDistance({x:mine.field0,y:mine.field4},{x:theirs.field0,y:theirs.field4});
   if(distance<30){
    const helper=s.field4adc;invoke(helper,helper.execution.field0,0x38,{},theirs.field0,theirs.field4);
    child(actor,0xdc,1,s.field4adc,1,2500,0);s.field303c=4;
    if(child(actor,0x94,2)===0)child(actor,0x8c8,522,2,2);
   }else{child(actor,0xdc,1,s.field4b1c,1,2500,0);s.field303c=4;}
  }
  if(!low(s.flag3c90)&&s.field3c8c===76)s.field303c=4;
  if(!(status.field0&1))return;
  s.field4b68=(s.field4b68+1)|0;
  if(s.field4b68>10)return yield* completeTask(actor,4);
  child(actor,0x8b8,s.field4b30);child(actor,0x4a0,status);
 }
 const execute=(...args)=>runNativeSynchronousTask(executeTask(...args));
 return{execute,executeTask,invoke};
}
