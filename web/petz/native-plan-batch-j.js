import {runNativeSynchronousTask,resolveNativeTaskResultTask} from './native-runtime-continuation.js';
import {createNativePlanFollowSprite} from './native-plan-follow-sprite.js';
import {createNativePlanPickUpSprite} from './native-plan-pick-up-sprite.js';
import {createNativeReferenceLink} from './native-reference-link.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {randomSample} from './goal-selection.js';
import {createNativePetState} from './native-pet-state.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeFudgerControls} from './native-fudger-controls.js';
import {createNativePetInteractionHistory} from './native-pet-interaction-history.js';
import {createNativePetStartupWorldReferences} from './native-pet-startup-world-references.js';
import {translateNativePoint490880} from './native-pet-locomotion-case.js';
import {createNativePetAlertActions} from './native-pet-alert-actions.js';
import {createNativePetActionMapping} from './native-pet-action-mapping.js';
import {createNativePetStateVirtuals} from './native-pet-state-virtuals.js';
import {createNativePlanDig} from './native-plan-dig.js';
import {normalizePetzAngle} from './motion.js';
import {createNativeGoalTargetTypes} from './native-goal-target-types.js';
// Small plans selected by goal batch 3 (no automatic frame unless noted). Each
// keeps the saved plan ID across the body and the signed phase%4 tail.
//  23 eatCapturedSprite 558c10..558d55 (no table)   35 groomCapturedSprite 55c240..55c36b (map55c384)
//  32 goToOpenArea      55b8b0..55baa4 (no table)   36 guardSprites        55c3e0..55c52d (map55c544)
//  38 hideBehindSprite  55c850..55cb96 (table55cb9c, EH frame for the Case temporary)
//  39 hoardSprites      55cc00..55cd42 (table55cd48, phases4..12)
//  44 jumpToCeiling     55e470..55e53b (no table)   68 potatoBug           5649a0..564b7f (map564b9c)
//  71 reactToSound      565640..565812 (map56582c)  93 stealToy            56b430..56b687 (map56b6b8, phases8..28)
export const NATIVE_PLAN_BATCH_J_TABLES=Object.freeze({23:0x5beab8,32:0x5bec48,35:0x5bec78,36:0x5bec88,38:0x5beca8,39:0x5becb8,44:0x5bed08,68:0x5bee88,71:0x5beeb8,93:0x5bf018});
export function createNativePlanBatchJ(world,id){
 const call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native plan${id} requires ${n}.`);const r=world[n](...a);if(r?.then)throw Error(`Native plan${id} requires synchronous ${n}.`);return r;};
 const known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address),low=x=>(Number(x)&255)!==0,signed=x=>Number(x)|0;
 const base=createNativePlanFollowSprite(world),managers=createNativePlanPickUpSprite(world),links=createNativeReferenceLink(world);
 const empty=()=>'global66acf8'in world?world.global66acf8:call('getNativeNullSprite');
 const draw=()=>randomSample(()=>call('nextRandom'))>>2,rand2=(lo,hi)=>{const span=(hi-lo)|0;return span<=0?lo:((draw()%((span+1)|0))+lo)|0;};
 const pick3=(a,b,c)=>[a,b,c][draw()%3]; //490a30
 const pointer=(o,n)=>{const h=nativeRuntimeMemoryFor(o);return h?h.readPointer(o,n):o[`field${n.toString(16)}`];};
 function shellField(shell,offset){
  const heap=nativeRuntimeMemoryFor(shell);
  if(heap){const raw=heap.bytes(shell,offset,4);return new DataView(raw.buffer,raw.byteOffset,4).getInt32(0,true);}
  if(typeof shell.field2ac==='object')return signed(shell.field2ac[['left','top','right','bottom'][(offset-0x2ac)/4]]);
  return signed(shell['field'+offset.toString(16)]);
 }
 const shellRect=()=>{const shell=world.getShlGlobals===undefined?call('getShell'):call('getShlGlobals');return{left:shellField(shell,0x2ac),top:shellField(shell,0x2b0),right:shellField(shell,0x2b4),bottom:shellField(shell,0x2b8)};};
 const child=(a,slot,...args)=>owner(a,a.execution.field0,slot,...args),retarget=(ref,target)=>links.assign(ref,target===0?null:target);
 const enter=function*(a,state){yield* resolveNativeTaskResultTask(createNativePetState(a,world).newStateTask(state));};
 // Pet entries that end in 4d32f0(state): +69c 4f4370 (state50), +67c 4f41a0 (state36), +658 4f3d70
 // (+4b10/+4b20, state19), +704 4f5500 (+84 first, state57), +750 4f61a0 (state65).
 function* stateRouteTask(a,slot,args){const s=a.execution;
  if(slot===0x69c){retarget(s.field4b10,args[0]);child(a,0x84,0,5);yield* enter(a,50);return true;}
  if(slot===0x67c){child(a,0x84,0,5);yield* enter(a,36);return true;}
  if(slot===0x658){retarget(s.field4b10,args[0]);retarget(s.field4b20,args[1]);child(a,0x84,0,5);yield* enter(a,19);return true;}
  if(slot===0x704){child(a,0x84,0,5);retarget(s.field4b10,args[0]);yield* enter(a,57);return true;}
  if(slot===0x750){
   //|sin(angle*pi/128+pi/2)| (statics 66ae28=pi, 66ae18=pi/2), +40c(8,90,100) scaled by param/(f+0.75)/100.
   const angle=signed(child(a,0x374,a)),f=Math.abs(Math.sin(angle*Math.PI*0.0078125+Math.PI/2)),mapped=biorhythmRange(a,8,0x5a,0x64);
   s.field4b8c=Math.trunc(mapped*(args[1]/(f+0.75))*0.01)|0;s.field4b30=args[0];yield* enter(a,65);return true;}
  return false;
 }
 // Pet+40c 4b8ad0: non-pets give0; otherwise lo+trunc(+72c(trait)*0.01*span), inverted when hi<=lo.
 function biorhythmRange(a,trait,lo,hi){if(!low(child(a,0x10)))return 0;const value=signed(child(a,0x72c,a,trait));let base=lo,upper=hi,invert=false;if(!(hi>lo)){upper=lo;base=hi;invert=true;}const span=(upper-base)|0;let f=value*0.01;if(invert)f=1-f;return (Math.trunc(f*span)+base)|0;}
 // Pet+6c4 4f4a50: neutral gaze, then signed random aims on +408 (normalized, minus +31f8), +4c0 and +578.
 function lookAround(a){const s=a.execution;s.field303c=4;child(a,0xdc,0,0,0,2500,0);const sign=()=>low(child(a,0x2b8,50))?1:-1;
  let yaw=Math.imul(sign(),rand2(10,20));const pitch=rand2(0,15),roll=Math.imul(sign(),rand2(5,22));yaw=normalizePetzAngle((yaw-s.field31f8)|0);
  const f=createNativeFudgerControls(a,world);f.setAimTarget(0x408,yaw);f.setAimTarget(0x4c0,pitch);f.setAimTarget(0x578,roll);s.field3240=2;s.field3230=0;}
 function syncRoute(a,t,slot,args){
  if(slot===0x6c0)return{value:createNativePetAlertActions(world).invoke(a,t,slot,...args)};
  if(slot===0x8b8)return{value:createNativePetActionMapping(world).invoke(a,t,slot,...args)};
  if(slot===0x3b0)return{value:createNativePetStateVirtuals(world).invoke(a,t,slot,...args)};
  if(slot===0x370)return{value:createNativePlanDig(world).ownerVirtual(a,t,slot,...args)};
  if(slot===0x3c0){const f=createNativeFudgerControls(a,world);f.setAimTarget(0x6e8,0);f.setAimTarget(0x630,0);return{value:undefined};} //4b7530
  if(slot===0x6c4){lookAround(a);return{value:undefined};}
  if(slot===0x40c)return{value:biorhythmRange(a,...args)};
  if(slot===0x10)return{value:createNativeGoalTargetTypes(world).invoke(a,t,slot,...args)};
  if(slot===0x2b8)return{value:Number(draw()%100<args[0])}; //percentChance
  return null;
 }
 function* routeTask(a,t,slot,args){if(!known(t))return null;if(yield* stateRouteTask(a,slot,args))return{value:undefined};return syncRoute(a,t,slot,args);}
 function owner(a,t,slot,...args){if(world.invokeNativePlanBatchJVirtual!==undefined)return call('invokeNativePlanBatchJVirtual',a,t,slot,...args);if(known(t)){if([0x69c,0x67c,0x658,0x704,0x750].includes(slot))return runNativeSynchronousTask(stateRouteTask(a,slot,args));const r=syncRoute(a,t,slot,args);if(r)return r.value;}return base.ownerVirtual(a,t,slot,...args);}
 function* ownerTask(a,t,slot,...args){if(world.invokeNativePlanBatchJVirtual!==undefined)return yield* resolveNativeTaskResultTask(call('invokeNativePlanBatchJVirtual',a,t,slot,...args));const r=yield* routeTask(a,t,slot,args);if(r)return r.value;return yield* resolveNativeTaskResultTask(base.ownerVirtualTask(a,t,slot,...args));}
 function* executeTask(input,plan){
  const actor=known(input.execution.field0)?input:call('castNativeGoalCandidateOwnerToPet',input,0,0x649510,0x6477a0,1),s=actor.execution,saved=plan.field4;
  const v=(slot,...args)=>owner(actor,s.field0,slot,...args),vt=(slot,...args)=>ownerTask(actor,s.field0,slot,...args);
  const m=(slot,...args)=>{const receiver=s.field3d50,t=receiver.field0;return resolveNativeTaskResultTask(world.invokeNativePlanBatchJManagerVirtual===undefined?managers.managerVirtualTask(actor,receiver,t,slot,...args):call('invokeNativePlanBatchJManagerVirtual',receiver,t,slot,...args));};
  function* release(){const goal=yield* m(0xc),target=goal.field14;v(0x8a8,target,empty(),1,0);yield* m(0x54);}
  function* finish(){if(saved!==plan.field4)return;const remainder=plan.field38%4;if(remainder===2){plan.field34=5;yield* m(0x50,plan);}else if(remainder===3)yield* m(0x58);}
  const phase=plan.field38;
  switch(id){
   case 44:{if(plan.field34===0)plan.field34=1;
    if(phase===0)yield* vt(0x69c,plan.field14);else if(phase===4){yield* release();return;}
    return yield* finish();}
   case 35:{if(plan.field34===0)plan.field34=1;
    switch(phase){
     case 0:yield* vt(0x6e0,0x5c,0,plan.field14,plan.field24,1);break;
     case 4:v(0x6c0,plan.field24);yield* vt(0x6e0,0x195,0,plan.field14,plan.field24,1);break;
     case 8:v(0x748);yield* vt(0x6d0,plan.field24,0x5a,0,0);break;
     case 12:yield* release();return;
    }
    return yield* finish();}
   case 36:{if(plan.field34===0)plan.field34=1;
    switch(phase){
     case 0:{v(0x740);const x=s.field4904,y=s.field4908;s.flag3d71=0;yield* vt(0x6b4,x,y);break;}
     case 4:case 8:plan.field4c=0;yield* vt(0x6e0,0x1a4,0,plan.field14,s.field4aec,1);break;
     case 6:if(draw()%100<50){yield* m(0x68,plan,12);return;}break;
     case 12:yield* release();return;
    }
    return yield* finish();}
   case 39:{if(plan.field34===0){plan.field34=1;yield* m(0x68,plan,4);return;}
    switch(phase){
     case 4:{v(0x740);const y=s.field4908,x=s.field4904;s.flag3d71=0;yield* vt(0x6b4,x,y);break;}
     case 5:if(v(0x33c,plan.field14)!==actor){yield* m(0x58);return;}break;
     case 8:plan.field4c=4;yield* vt(0x678,0x4e,0);break;
     case 12:yield* release();return;
    }
    return yield* finish();}
   case 23:{if(plan.field34===0){plan.field34=1;const held=s.field3310;if(held===v(0xe8,3)){yield* m(0x68,plan,4);return;}}
    if(phase===0){v(0x748);yield* vt(0x6d0,plan.field14,0x5a,0,1);}
    else if(phase===4){
     //+72c(actor,2) cleans8; the60 pushed before it is 4ee5a0's interval argument.
     const info=s.field4b64,value=v(0x72c,actor,2),history=pointer(info,0x5bb78);
     if(world.recordNativePetInteractionHistory4ee5a0===undefined)createNativePetInteractionHistory(world).record(history,0x54524541,value,60);else call('recordNativePetInteractionHistory4ee5a0',history,0x54524541,value,60);
     v(0x67c);
    }else if(phase===8){yield* release();return;}
    return yield* finish();}
   case 71:{if(plan.field34===0){plan.field34=1;plan.field50=rand2(5,12);v(0x3c0);const angle=signed(v(0x374,actor));if(Math.abs(angle)>95&&draw()%100<70){yield* m(0x68,plan,8);return;}}
    plan.field58=(plan.field58-1)|0;
    switch(phase){
     case 0:v(0x6c4);yield* vt(0x6e0,plan.field28,1,plan.field14,plan.field24,1);break;
     case 4:yield* release();return;
     case 8:v(0x3b0);if(draw()%100<50){const angle=signed(v(0x374,actor)),turn=angle<0?rand2(-64,0):rand2(0,64);yield* vt(0x65c,turn);}else yield* vt(0x6e0,0x23,1,plan.field14,plan.field24,1);break;
     case 10:yield* m(0x68,plan,0);return;
    }
    return yield* finish();}
   case 68:{if(plan.field34===0)plan.field34=1;
    switch(phase){
     case 0:yield* vt(0x6e0,0x1e2,0,plan.field14,plan.field24,1);break;
     case 4:{
      //Project the +318 point 2.2*+3e04 along +374 (490880); inside the view and a20+ roll continues.
      const own=v(0x318,{},actor),point={field0:own.field0,field4:own.field4},distance=Math.trunc(s.field3e04*2.2)|0,angle=signed(v(0x374,actor));
      translateNativePoint490880(point,angle,distance,(address,index)=>call('readNativeLocomotionTrigOutsideTable',address,index));
      const view=shellRect(),x=signed(point.field0),y=signed(point.field4);
      if(x>=view.left&&x<view.right&&y>=view.top&&y<view.bottom&&draw()%100>=20){v(0x750,0x1e7,0x32);break;}
      yield* m(0x68,plan,8);return;}
     case 6:yield* m(0x68,plan,12);return;
     case 8:v(0x750,0x1e8,0);break;
     case 12:yield* release();return;
    }
    return yield* finish();}
   case 32:{if(plan.field34===0)plan.field34=1;
    if(phase===4){yield* release();return;}
    if(phase===0){
     v(0x740);s.flag3d72=1;const view=shellRect(),height=Math.trunc(((view.bottom-view.top)|0)/2)|0,width=Math.trunc(((view.right-view.left)|0)/2)|0;
     const y=rand2((height+view.top-100)|0,(height+view.top+100)|0),x=rand2((width+view.left-100)|0,(width+view.left+100)|0);
     yield* vt(0x6b4,x,y);
    }
    return yield* finish();}
   case 93:{if(plan.field34===0){plan.field34=1;yield* m(0x68,plan,8);return;}
    const ball=()=>{s.field3cb0=v(0xe8,0x17);};
    switch(phase){
     case 8:v(0x740);createNativeFudgerControls(actor,world).setFudgerNow(0x20c8,100);ball();s.field3d68=0x40;yield* vt(0x6b8,plan.field14);break;
     case 9:if(s.flag3d88===1){yield* m(0x68,plan,12);return;}break;
     case 10:yield* m(0x68,plan,20);return;
     case 12:plan.field4c=8;v(0x744);ball();yield* vt(0x64c,s.field4adc);break;
     case 14:yield* m(0x68,plan,24);return;
     case 15:yield* m(0x68,plan,20);return;
     case 20:plan.field4c=8;v(0x744);ball();s.field3c70=0x19;s.field3c80=0x80;s.field3c7c=-1;yield* vt(0x658,plan.field14,plan.field24);break;
     case 23:yield* m(0x68,plan,8);return;
     case 24:plan.field4c=0x1c;yield* vt(0x704,plan.field24);break;
     case 28:yield* release();return;
    }
    if(saved!==plan.field4)return;
    if(plan.field38%4===1&&low(v(0x358,plan.field14))){yield* m(0x58);return;}
    return yield* finish();}
   case 38:{if(plan.field34===0){plan.field34=1;plan.field60=rand2(15,30);}
    switch(phase){
     case 0:{
      v(0x740);plan.fieldb8=v(0x18c,1)===0?pick3(0x1d,0x1b,1):1;
      links.assign(s.field3dd8,plan.field14===0?null:plan.field14);s.field3d84=8;
      s.field3d80=plan.field28===1?(v(0x18c,1)===1?0x21:0x16):0x16;s.flag3d75=1;
      //4e0950 Case temporary: copy its target into +3ef8, then retire it as a base link.
      const temporary=createNativePetStartupWorldReferences(world).caseReference();links.assign(s.field3ef8,temporary.fieldc);links.destroy(temporary,0);
      s.field3b6c=-30000;s.field3d6c=2;
      yield* vt(0x6b8,s.field3f04);v(0x84,1,5);v(0x8b8,0x60);break;}
     case 1:if(plan.field40>1&&s.field3d80===0x21){s.field3d80=0x16;plan.field28=0;}break;
     case 4:plan.field4c=0;yield* vt(0x720,plan.field14,plan.fieldb8,0);break;
     case 5:if(!low(v(0x370,s.field3f04))){yield* m(0x68,plan,0);return;}break;
     case 8:if(plan.field3c>=plan.field60){yield* release();return;}yield* m(0x68,plan,4);return;
    }
    if(saved!==plan.field4)return;
    if(plan.field38%4===1){
     if(low(v(0x358,plan.field14))){yield* release();return;}
     //A target already marked by this plan (+3b6c == -30000) fails the hide.
     if(plan.field14.execution.field3b6c===-30000){yield* m(0x58);return;}
    }
    return yield* finish();}
  }
  throw Error(`Native plan batch J has no plan${id}.`);
 }
 const execute=(...args)=>runNativeSynchronousTask(executeTask(...args));
 return{execute,executeTask,ownerVirtual:owner,ownerVirtualTask:ownerTask};
}
