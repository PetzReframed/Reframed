import {runNativeSynchronousTask,resolveNativeTaskResultTask} from './native-runtime-continuation.js';
import {createNativeGoalTargetTypes} from './native-goal-target-types.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativePetStateBounceDock} from './native-pet-state-bounce-dock.js';
import {createNativePetTargetMotion} from './native-pet-target-motion.js';
import {createNativePetPickupApproach} from './native-pet-pickup-approach.js';
import {createNativePetPickupAttachment} from './native-pet-pickup-attachment.js';
import {createNativePetLocomotionVirtuals} from './native-pet-locomotion-virtuals.js';
import {createNativePetLocomotionCase} from './native-pet-locomotion-case.js';
import {createNativePetActionMapping} from './native-pet-action-mapping.js';
import {createNativePettingCleanup} from './native-petting-cleanup.js';
import {nativeRoundedPointDistance} from './native-sprite-kinematics.js';
import {randomSample} from './goal-selection.js';
// State32 Pouncing4f6e30..4f72fa; preparation4f7a10..4f7a6a.
export function createNativePetStatePouncing(world){
 const call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native pouncing requires ${n}.`);const r=world[n](...a);if(r?.then)throw Error(`Native pouncing requires synchronous ${n}.`);return r;};
 const known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address),low=x=>(Number(x)&255)!==0;
 const v=(actor,slot,...args)=>invoke(actor,actor.execution.field0,slot,...args);
 function invoke(actor,table,slot,...args){
  if(world.invokeNativePouncingVirtual!==undefined)return call('invokeNativePouncingVirtual',actor,table,slot,...args);
  if(known(table)){
   if(slot===0x330)return createNativePetTargetMotion(world).invoke(actor,table,slot,...args);
   if(slot===0x270)return createNativeGoalTargetTypes(world).invoke(actor,table,slot,...args);
   if(slot===0x37c)return createNativePetLocomotionVirtuals(world).invoke(actor,table,slot,...args);
   if([0x97c,0x3dc].includes(slot))return createNativePetPickupApproach(world).invoke(actor,table,slot,...args);
   if([0x38c,0x394].includes(slot))return createNativePetPickupAttachment(world).invoke(actor,table,slot,...args);
   if(slot===0x8dc)return createNativePetActionMapping(world).invoke(actor,table,slot,...args);
   if(slot===0x8c0){if(v(actor,0x18c,1)!==0)return;const id=args[0],s=actor.execution,valid=(id>=0&&id<s.field339c)||(id>=100000&&id<((s.field33b0+100000)|0));return v(actor,0xac,valid?id:210,-1,0);}
   if(slot===0x4a8)return prepare(actor);
  }
  return createNativePetStateBounceDock(world).invoke(actor,table,slot,...args);
 }
 function prepare(actor){
  if(v(actor,0x18c,1)!==0)return;
  const current=actor.execution.field302c;
  if(current===v(actor,0x8b4,12))return;
  if(current===v(actor,0x8b4,13))return v(actor,0x8c0,851);
  //4098f0 is the original RET-only diagnostic.
 }
 function* executeTask(actor,enter,exit){
  if(!known(actor?.execution?.field0))throw Error('Native pouncing requires verified Pet receiver.');
  const heap=nativeRuntimeMemoryFor(actor),bytes=call('getNativePouncingStackBytes',actor,48);if(!heap||!(bytes instanceof Uint8Array)||bytes.length!==48)throw Error('Native pouncing requires shared actor and48 automatic bytes.');
  const raw=heap.registerStackStorage(bytes),views=createNativeHeapRecordViews(heap,raw),s=actor.execution,self=views.record(16,8),target=views.record(8,8),status=views.record(4,4),tmp=views.record(24,8),tmp2=views.record(32,8),projected=views.record(40,8);
  const abs=n=>n<0?(-n)|0:n;
  try{
   if(low(enter)){
    let invalid=false;v(actor,0x318,self,actor);v(actor,0x318,target,s.field4b1c);let ball=v(actor,0xe8,6);
    if(!low(v(actor,0x330,s.field4b1c))){
     if(low(v(actor,0x270,s.field4b1c))){const p=v(actor,0x318,tmp,s.field4b1c);target.field0=p.field0;target.field4=p.field4;createNativePetLocomotionCase(world).translate(target,s.field4b1c.execution.field31f8,50);}
     else{
      let distance;
      if(v(actor,0x18c,1)===1){ball=v(actor,0xe8,20);let current=s.field302c;distance=current===v(actor,0x8b4,5)?17:14;current=s.field302c;if(current===v(actor,0x8b4,9))distance+=12;current=s.field302c;if(current===v(actor,0x8b4,10))distance+=15;}else distance=11;
      const peer=s.field4b1c,captured=s.field0,p=invoke(actor,captured,0x97c,tmp,peer,1),firstX=p.field0,firstY=p.field4,q=v(actor,0x97c,tmp2,peer,0),r=invoke(actor,captured,0x3dc,projected,distance,q.field0,q.field4,firstX,firstY);target.field0=r.field0;target.field4=r.field4;
     }
    }else{const r=call('getShlGlobals').field2ac,left=r.left,top=r.top,right=r.right,bottom=r.bottom;invalid=target.field0<left||target.field0>=right||target.field4<top||target.field4>=bottom;}
    const distance=nativeRoundedPointDistance({x:self.field0,y:self.field4},{x:target.field0,y:target.field4});if(distance>Math.imul(s.field3e04,3))invalid=true;
    if(low(v(actor,0x368,target.field0,target.field4))||invalid)v(actor,0x8b8,1);
    else{
     let angle=v(actor,0x37c,self,target);if(angle===32767)angle=0;
     const side=abs(v(actor,0x374,actor))>32&&abs(v(actor,0x374,actor))<96&&abs(angle)>32&&abs(angle)<96;
     v(actor,0x4a8);v(actor,0x90,0x40000039,0,2000,0x4000003a,0,angle,0x40000004,ball,target.field0,target.field4,0x40000063);
     if(!call('getShlGlobals').field30||v(actor,0x18c,1)===1)v(actor,0x8b8,141);
     else if(v(actor,0x18c,1)===0)v(actor,0x8b8,distance<=200?142+Number((randomSample(()=>call('nextRandom'))>>2)%100>=50):141+(side?3:0));
     v(actor,0x8dc,5,1);
    }
   }
   if(!low(exit)&&!low(v(actor,0x4a0,status))){
    if(s.field3068&4){const captured=s.field0,peer=s.field4b1c,ball=invoke(actor,captured,0xe8,20);if(low(invoke(actor,captured,0x38c,peer,ball,30))){const table=s.field0,target=s.field4b1c,node=invoke(actor,table,0xe8,20);invoke(actor,table,0x394,target,node,0,-1,0,1,0);v(s.field4b1c,0x274,actor);}}
    if(status.field0&1){const manager=s.field3d50,result=s.field330c===s.field4b1c?3:4;if(manager.field0?.address===0x5bf1ec){manager.field14[0].field74=result;(yield* resolveNativeTaskResultTask(createNativePettingCleanup(actor,world).updateGoalsTask(manager)));}else (yield* resolveNativeTaskResultTask(call('callNativePetManagerVirtual',manager,0x5c,result)));}
   }
   heap.releaseStackStorage(raw);
  }catch(e){if(Number.isInteger(e?.nativeCode))heap.releaseStackStorage(raw);throw e;}
 }
 const execute=(...args)=>runNativeSynchronousTask(executeTask(...args));
 return{execute,executeTask,prepare,invoke};
}
