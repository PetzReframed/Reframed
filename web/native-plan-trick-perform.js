import {runNativeSynchronousTask,resolveNativeTaskResultTask} from './native-runtime-continuation.js';
import {createNativePlanTrickPreWait} from './native-plan-trick-pre-wait.js';
import {createNativePlanPickUpSprite} from './native-plan-pick-up-sprite.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {createNativeReferenceLink} from './native-reference-link.js';
import {normalizePetzAngle} from './motion.js';
import {randomSample} from './goal-selection.js';

// Trick plans chosen by Pet+894 into the TrainTricks goal's +30:
// Plan102 trickPerformMetascript (table5bf0e0, 56f190..56f2e5) and Plan101
// trickPerformLeftOrRight (table5bf0d0, 56ef80..56f143). Entry with +30 clear
// sets +30=3, retargets +4b10 to the plan target and completes at once. Plan101
// first turns: a heading within16 of +2c jumps to phase4, otherwise +50 =
// normalize(rand2(-16,16)+ +2c) and phase0 turns there (+65c). The perform phase
// looks at the target (+6c0) and runs +6e0(+28, 0, target, +24, 1). The tail
// keeps the saved-plan-ID guard and signed remainders.
export function createNativePlanTrickPerform(world,turn){
 const call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native trick perform plan requires ${n}.`);const r=world[n](...a);if(r?.then)throw Error(`Native trick perform plan requires synchronous ${n}.`);return r;};
 const known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address),nil=x=>x===null||x===0,low=x=>(Number(x)&255)!==0;
 const empty=()=>'global66acf8'in world?world.global66acf8:call('getNativeNullSprite');
 const draw=()=>randomSample(()=>call('nextRandom'))>>2,rand2=(lo,hi)=>{const span=(hi-lo)|0;return span<=0?lo:((draw()%((span+1)|0))+lo)|0;};
 const base=createNativePlanTrickPreWait(world),managers=createNativePlanPickUpSprite(world),hook=turn?'invokeNativeTrickLeftOrRightPlanVirtual':'invokeNativeTrickMetascriptPlanVirtual';
 function* ownerTask(a,t,slot,...args){
  if(world[hook]!==undefined)return yield* resolveNativeTaskResultTask(call(hook,a,t,slot,...args));
  return yield* base.ownerVirtualTask(a,t,slot,...args);
 }
 const owner=(...args)=>runNativeSynchronousTask(ownerTask(...args));
 function* executeTask(input,plan){
  const actor=known(input.execution.field0)?input:call('castNativeGoalCandidateOwnerToPet',input,0,0x649510,0x6477a0,1),s=actor.execution,saved=plan.field4;
  const v=(slot,...args)=>owner(actor,s.field0,slot,...args),vTask=(slot,...args)=>ownerTask(actor,s.field0,slot,...args);
  const m=(slot,...args)=>{const receiver=s.field3d50,t=receiver.field0;return resolveNativeTaskResultTask(world.invokeNativeTrickPerformPlanManagerVirtual===undefined?managers.managerVirtualTask(actor,receiver,t,slot,...args):call('invokeNativeTrickPerformPlanManagerVirtual',receiver,t,slot,...args));};
  function* finish(){const goal=yield* m(0xc),target=goal.field14;v(0x8a8,target,empty(),1,0);yield* m(0x54);}
  if(plan.field34===0){
   plan.field34=1;
   if(plan.field30===0){plan.field30=3;createNativeReferenceLink(world).assign(s.field4b10,nil(plan.field14)?null:plan.field14);return yield* finish();}
   if(turn){
    let difference=(Number(v(0x374,actor))-plan.field2c)|0;if(difference<0)difference=-difference|0;
    if(difference<=16){yield* m(0x68,plan,4);return;}
    plan.field50=normalizePetzAngle((rand2(-16,16)+plan.field2c)|0);
   }
  }
  const phase=plan.field38;
  if(turn&&phase===0){v(0x6c0,plan.field14);yield* vTask(0x65c,plan.field50);}
  else if(phase===(turn?4:0)){v(0x6c0,plan.field14);yield* vTask(0x6e0,plan.field28,0,plan.field14,plan.field24,1);}
  else if(phase===(turn?8:4))return yield* finish();
  if(saved!==plan.field4)return;
  const remainder=plan.field38%4;
  if(remainder===1&&low(v(0x358,plan.field14))){yield* m(0x58);return;}
  if(remainder===2){plan.field34=5;yield* m(0x50,plan);}else if(remainder===3)yield* m(0x58);
 }
 const execute=(...args)=>runNativeSynchronousTask(executeTask(...args));
 return{execute,executeTask,ownerVirtual:owner,ownerVirtualTask:ownerTask};
}
