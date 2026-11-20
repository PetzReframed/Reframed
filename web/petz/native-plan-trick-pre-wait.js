import {runNativeSynchronousTask,resolveNativeTaskResultTask} from './native-runtime-continuation.js';
import {createNativePlanFollowSprite} from './native-plan-follow-sprite.js';
import {createNativePlanPickUpSprite} from './native-plan-pick-up-sprite.js';
import {createNativePetState} from './native-pet-state.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {createNativeReferenceLink} from './native-reference-link.js';
import {randomSample} from './goal-selection.js';
import {createNativePetCaseZSort} from './native-pet-case-z-sort.js';
import {createNativeSpriteHolderQuery} from './native-sprite-holder-query.js';
import {createNativePetAlertActions} from './native-pet-alert-actions.js';
import {createNativePetActionMapping} from './native-pet-action-mapping.js';
import {nativeRoundedPointDistance} from './native-sprite-kinematics.js';
import {createNativePetTricks} from './native-pet-tricks.js';
// Plan103 trickPreWait/table5bf0f0 (trainTricks phase0). Complete56f330..56f855;
// byte map56f88c routes phases0..44 into the 13-entry table56f858. Entry copies
// banner 490ab0(1..5) from the 4b3c80 (66a240) +3650 records to 647d28. Phase9
// captures the cursor's selected trick (+3cc0, +3cc4) into plan +e0/+e4; phase16
// asks Pet+894 for the trick plan and writes it to the goal's +28/+2c/+30.
// Pet+684 (4f4230) calls +84(0,5) and enters state38.
export function createNativePlanTrickPreWait(world){
 const call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native trickPreWait plan requires ${n}.`);const r=world[n](...a);if(r?.then)throw Error(`Native trickPreWait plan requires synchronous ${n}.`);return r;},known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address),low=x=>(Number(x)&255)!==0,nil=x=>x===null||x===0,base=createNativePlanFollowSprite(world),managers=createNativePlanPickUpSprite(world);
 const empty=()=>'global66acf8'in world?world.global66acf8:call('getNativeNullSprite'),cursor=()=>'global66a338'in world?world.global66a338:call('getNativeCursorSprite4ba5a0');
 const draw=()=>randomSample(()=>call('nextRandom'))>>2,rand2=(lo,hi)=>{const span=(hi-lo)|0;return span<=0?lo:((draw()%((span+1)|0))+lo)|0;};
 const assign=(ref,target)=>createNativeReferenceLink(world).assign(ref,nil(target)?null:target);
 function copyBanner(index){
  const banner=world.global66a240,storage=banner.execution.field3650,heap=nativeRuntimeMemoryFor(storage);
  if(world.global647d28===undefined)throw Error('Native trickPreWait plan requires global647d28 banner storage.');
  const source=heap.bytes(storage,Math.imul(index,576),576),destination=heap.bytes(world.global647d28,0,576);
  for(let i=0;i<144;i++)destination.set(source.subarray(i*4,i*4+4),i*4);
 }
 function* ownerTask(a,t,slot,...args){
  if(world.invokeNativeTrickPreWaitPlanVirtual!==undefined)return yield* resolveNativeTaskResultTask(call('invokeNativeTrickPreWaitPlanVirtual',a,t,slot,...args));
  if(known(t)&&slot===0x684){owner(a,a.execution.field0,0x84,0,5);return yield* createNativePetState(a,world).newStateTask(38);}
  if(known(t)&&[0x894,0x898,0x89c,0x8a0,0x798,0x838,0x8a4].includes(slot))return createNativePetTricks(world,(r,next,...rest)=>owner(r,r.execution.field0,next,...rest)).invoke(a,slot,...args);
  if(known(t)){
   if(slot===0xf8)return createNativePetCaseZSort(world).invoke(a,t,slot,...args);
   //4b52c0 Pet+320: rounded distance from (x,y) to the sprite's +318 point.
   if(slot===0x320){const point=owner(a,t,0x318,{},args[2]);return nativeRoundedPointDistance({x:point.field0,y:point.field4},{x:args[0],y:args[1]});}
   if(slot===0x340)return createNativeSpriteHolderQuery(world).invoke(a,t,slot,...args);
   if(slot===0x6c0)return createNativePetAlertActions(world).invoke(a,t,slot,...args);
   if(slot===0x8b8)return createNativePetActionMapping(world).invoke(a,t,slot,...args);
  }
  return yield* resolveNativeTaskResultTask(base.ownerVirtualTask(a,t,slot,...args));
 }
 const owner=(...args)=>runNativeSynchronousTask(ownerTask(...args));
 function* executeTask(input,plan){
  const actor=known(input.execution.field0)?input:call('castNativeGoalCandidateOwnerToPet',input,0,0x649510,0x6477a0,1),s=actor.execution,saved=plan.field4;
  const v=(slot,...args)=>owner(actor,s.field0,slot,...args),vTask=(slot,...args)=>ownerTask(actor,s.field0,slot,...args);
  const m=(slot,...args)=>{const receiver=s.field3d50,t=receiver.field0;return resolveNativeTaskResultTask(world.invokeNativeTrickPreWaitPlanManagerVirtual===undefined?managers.managerVirtualTask(actor,receiver,t,slot,...args):call('invokeNativeTrickPreWaitPlanManagerVirtual',receiver,t,slot,...args));};
  function* finish(){const goal=yield* m(0xc),target=goal.field14;v(0x8a8,target,empty(),1,0);yield* m(0x54);}
  if(plan.field34===0){plan.field34=1;plan.field58=0;copyBanner(draw()%5+1);}
  const phase=plan.field38,handler=phase>>>0<=0x2c?({0:0,2:1,4:2,7:3,8:4,9:5,10:6,12:7,16:8,40:9,43:10,44:11})[phase]??12:12;
  switch(handler){
   case 0:plan.fielde0=-1;if(!nil(plan.fielde4.fieldc))assign(plan.fielde4,null);v(0x3a0,-1,0x29a);v(0x740);s.field3d5c=s.field3e04;yield* vTask(0x6b8,plan.field24);v(0x8b8,0x5e);break;
   case 1:{plan.field50=rand2(-20,20);let angle=v(0x374,actor);if(angle<0)angle=-angle|0;if(angle>=40)break;yield* m(0x68,plan,8);return;}
   case 2:yield* vTask(0x65c,plan.field50);if(saved!==plan.field4)return;v(0x6c0,plan.field14);break;
   case 3:yield* m(0x68,plan,8);return;
   case 4:v(0x6c0,plan.field14);yield* vTask(0x6e0,plan.field28!==0?0x212:0x210,0,plan.field14,plan.field24,1);break;
   case 5:{
    const point=v(0xf8,{},v(0xe8,10)),x=point.field0,y=point.field4,holder=v(0x340,cursor());
    if(nil(holder)){yield* m(0x58);return;}
    if(v(0x320,x,y,holder)<10){yield* m(0x68,plan,40);return;}
    if(v(0x314,plan.field14)>Math.imul(s.field3e04,3)){yield* m(0x68,plan,0);return;}
    if(cursor().execution.field3cc0===-1)break;
    if(plan.field28>0)v(0x89c,0);
    plan.fielde0=cursor().execution.field3cc0;assign(plan.fielde4,cursor().execution.field3cc4);v(0x84,1,5);yield* m(0x68,plan,12);return;
   }
   case 6:
    plan.field58=(plan.field58+1)|0;if(plan.field58<=3){yield* m(0x68,plan,8);return;}
    if(plan.field28>0)v(0x89c,0);
    plan.fielde0=0;if(!nil(plan.fielde4.fieldc))assign(plan.fielde4,null);yield* m(0x68,plan,16);return;
   case 7:v(0x720,plan.field14,0x211,0);break;
   case 8:{
    const id={field0:0},first={field0:0},second={field0:0};
    v(0x894,plan.field14,plan.fielde0,plan.fielde4.fieldc,id,first,second);
    const goal=yield* m(0xc);goal.field28=first.field0;goal.field2c=second.field0;goal.field30=id.field0;
    yield* finish();return;
   }
   case 9:yield* vTask(0x684);break;
   case 10:yield* m(0x68,plan,0);return;
   case 11:if(s.field3e2c!==-1)v(0x89c,1);yield* finish();return;
  }
  if(saved!==plan.field4)return;
  if(plan.field38%4===1&&low(v(0x358,plan.field14))){yield* m(0x58);return;}
  const remainder=plan.field38%4;if(remainder===2){plan.field34=5;yield* m(0x50,plan);}else if(remainder===3)yield* m(0x58);
 }
 const execute=(...args)=>runNativeSynchronousTask(executeTask(...args));
 return{execute,executeTask,ownerVirtual:owner,ownerVirtualTask:ownerTask};
}
