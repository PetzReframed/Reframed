import {runNativeSynchronousTask,resolveNativeTaskResultTask} from './native-runtime-continuation.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {createNativePetLocomotionVirtuals} from './native-pet-locomotion-virtuals.js';
import {createNativePetState13} from './native-pet-state13.js';
import {createNativePetStateLedgeJump} from './native-pet-state-ledge-jump.js';
import {createNativePlanCatMoment} from './native-plan-cat-moment.js';
import {createNativeActionTransitions} from './native-action-transitions.js';
import {createNativeFudgerControls} from './native-fudger-controls.js';
import {createNativeFudgerSetup} from './native-fudger-setup.js';
import {createNativePetRestoredAdmission} from './native-pet-restored-admission.js';
import {nativeRoundedPointDistance} from './native-sprite-kinematics.js';
import {normalizePetzAngle} from './motion.js';
import {randomSample} from './goal-selection.js';
// State31/table5bdd60: StateCatStalking4f6890..4f6d8c.
export function createNativePetStateCatStalking(world){
 const call=(name,...args)=>{if(typeof world[name]!=='function')throw Error(`Native cat-stalking state requires ${name}.`);const r=world[name](...args);if(r?.then)throw Error(`Native cat-stalking state requires synchronous ${name}.`);return r;};
 const known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address),low=x=>(Number(x)&255)!==0;
 function child(a,t,slot,...args){if(world.invokeNativeCatStalkingStateVirtual!==undefined)return call('invokeNativeCatStalkingStateVirtual',a,t,slot,...args);if(slot===0x364||slot===0x8c8)return createNativePetLocomotionVirtuals(world).invoke(a,t,slot,...args);if(slot===0x8c0||slot===0x8dc)return createNativePetStateLedgeJump(world).invoke(a,t,slot,...args);return createNativePetState13(world).invoke(a,t,slot,...args);}
 function* executeTask(input,enter,exit){
  const actor=known(input.execution.field0)?input:call('castNativeGoalCandidateOwnerToPet',input,0,0x649510,0x6477a0,1),heap=nativeRuntimeMemoryFor(actor),bytes=call('getNativeCatStalkingStateStackBytes',actor,40);if(!heap||!(bytes instanceof Uint8Array)||bytes.length!==40)throw Error('Native cat-stalking state requires shared actor and40 automatic bytes.');
  const raw=heap.registerStackStorage(bytes),views=createNativeHeapRecordViews(heap,raw),s=actor.execution,result=views.record(32,4),delta=views.record(36,4),point=(offset)=>views.record(offset,8),v=(slot,...args)=>child(actor,s.field0,slot,...args),controls=createNativeFudgerControls(actor,world);heap.writePointer(raw,32,input);delta.field0=Number(exit)|0;
  const sample=fn=>randomSample(()=>{if(typeof fn!=='function')throw Error('Native cat-stalking state requires nextRandom.');return fn.call(world);})>>2,percent=fn=>sample(fn)%100,shell=()=>call(world.getShlGlobals===undefined?'getShell':'getShlGlobals'),manager=function*(status){const m=s.field3d50;return yield* createNativePlanCatMoment(world).managerVirtualTask(actor,m,m.field0,0x5c,status);},angleBetween=(first,second)=>{const angle=v(0x37c,first,second);return angle===0x7fff?0:angle;};
  const edge=(box,offset)=>box['field'+offset.toString(16)]??box[['left','top','right','bottom'][offset/4]];
  function queueAction(action){v(0x8c0,action);v(0x8dc,1,1);}
  function moveTowardTarget(){
   if(s.field4950===-1)s.field4950=[105,331,331,331][sample(world.nextRandom)%4];
   controls.setAimRate(0x1e0,100);
   let selected,table;
   if(low(v(0x364,s.field4b1c))){const targetPoint=point(16);v(0x318,targetPoint,s.field4b1c);const area=world.global66a820,floor=world.invokeNativeCatStalkingAreaVirtual===undefined?createNativePetRestoredAdmission(world).floor(area,area.field0,targetPoint):call('invokeNativeCatStalkingAreaVirtual',area,area.field0,0xbc,targetPoint);targetPoint.field4=floor;const helper=s.field4adc,x=targetPoint.field0;child(helper,helper.execution.field0,0x38,point(24),x,floor);table=s.field0;selected=s.field4adc;}
   else{table=s.field0;selected=s.field4b1c;}
   const id=(selected.execution.field3694<<16)>>16;child(actor,table,0x90,0x40000061,id,5,5,3,0x40000063);queueAction(s.field4950);
  }
  function* body(){
   if(low(enter)){v(0xdc,1,s.field4b1c,0,2500,0);const action=v(0x8b4,12);if(world.pushNativeCatStalkingTransition===undefined)createNativeActionTransitions(actor,world).pushTransitionToNeutralPos(action);else call('pushNativeCatStalkingTransition',actor,action);s.field4950=-1;controls.setLowerLim(0x4c0,0);}
   if(low(exit)){v(0xd8,0);createNativeFudgerSetup(actor,world).resetStackFudger(0x1e0);const info=s.field4b64,b=heap.bytes(info,0x49cc,4),limit=new DataView(b.buffer,b.byteOffset,4).getInt32(0,true);controls.setLowerLim(0x4c0,limit);return;}
   if(low(v(0x4a0,result))||!(result.field0&1))return;
   const self=point(0),target=point(8);v(0x318,self,actor);v(0x318,target,s.field4b1c);const heading=angleBetween(self,target),current=v(0x374,actor);delta.field0=(heading-current)|0;const angle=normalizePetzAngle(delta.field0),distance=nativeRoundedPointDistance({x:self.field0,y:self.field4},{x:target.field0,y:target.field4});
   if(angle>100||angle< -100){v(0x8c0,259);v(0x8c0,848);v(0x4a0,result);return;}
   let held=false,random;
   if(v(0x53c,s.field4b1c)!==3&&angle> -40&&angle<40&&distance<=Math.imul(s.field3e04,3)){
    const trait=v(0x414,actor,3);random=world.nextRandom;
    if(trait<=20&&percent(random)<50)v(0x8c0,258);
    else if(low(v(0x364,s.field4b1c)))held=true;
    else{yield* manager(3);return;}
   }else random=world.nextRandom;
   const viewport=shell().field2ac,rect=v(0x28);
   if(edge(rect,0)>=edge(viewport,8)||edge(rect,4)>=edge(viewport,12)||edge(rect,8)<=edge(viewport,0)||edge(rect,12)<=edge(viewport,4)){const targetPoint=point(16),selfPoint=point(24);v(0x318,targetPoint,s.field4b1c);v(0x318,selfPoint,actor);s.field31f8=angleBetween(selfPoint,targetPoint);}
   if(percent(random)<25){const target=s.field4b1c;if(child(target,target.execution.field0,0x18c,12)===100&&shell().field30)v(0x8c8,523,1,0);}
   const moving=percent(random)<90;
   if(moving&&!held){s.field4b68=0;if(percent(random)>=80&&shell().field30){s.field4950=-1;queueAction(delta.field0<0?175:174);}else moveTowardTarget();}
   else{
    if(held){const old=s.field4b68;s.field4b68=(old+1)|0;if(old>2&&percent(random)<50){yield* manager(4);return;}}
    v(0x8c0,22);s.field4950=-1;
   }
   v(0x4a0,result);
  }
  try{yield* body();heap.releaseStackStorage(raw);}catch(error){if(Number.isInteger(error?.nativeCode))heap.releaseStackStorage(raw);throw error;}
 }
 const execute=(...args)=>runNativeSynchronousTask(executeTask(...args));
 return{execute,executeTask,child};
}
