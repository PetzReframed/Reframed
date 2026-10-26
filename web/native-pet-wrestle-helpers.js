import {runNativeSynchronousTask,resolveNativeTaskResultTask} from './native-runtime-continuation.js';
import {createNativePetGoalPause} from './native-pet-goal-pause.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {createNativePetStatePouncing} from './native-pet-state-pouncing.js';
import {createNativePetAreaExit} from './native-pet-area-exit.js';
import {createNativeGoalTargetTypes} from './native-goal-target-types.js';
import {createNativePlanCatMoment} from './native-plan-cat-moment.js';
import {createNativePetAlertActions} from './native-pet-alert-actions.js';
import {createNativePetGoalTargetInfo} from './native-pet-goal-target-info.js';
import {randomSample} from './goal-selection.js';
// Pet62c582a00..582a6d,638582a70..582b2f,630582b30..582bbe.
export function createNativePetWrestleHelpers(world){
 const call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native wrestling requires ${n}.`);const r=world[n](...a);if(r?.then)throw Error(`Native wrestling requires synchronous ${n}.`);return r;},low=x=>(Number(x)&255)!==0,known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address);
 const v=(a,s,...x)=>invoke(a,a.execution.field0,s,...x);
 function invoke(a,t,slot,...args){
  if(world.invokeNativeWrestleVirtual!==undefined)return call('invokeNativeWrestleVirtual',a,t,slot,...args);
  if(slot===0x10)return createNativeGoalTargetTypes(world).invoke(a,t,slot,...args);
  if(known(t)){
   if(slot===0x3a0)return createNativePetGoalPause(world).child(a,t,slot,...args);
   if(slot===0x62c)return finish(a,args[0]);if(slot===0x638)return attack(a);if(slot===0x630)return response(args[0]);
   if(slot===0x3ac||slot===0x100)return createNativePetAreaExit(world).invoke(a,a,t,slot,...args);
   if(slot===0x820)return createNativePetAlertActions(world).invoke(a,t,slot,...args);
   if(slot===0x760)return createNativePetGoalTargetInfo(world).invoke(a,t,slot,...args);
  }
  return createNativePetStatePouncing(world).invoke(a,t,slot,...args);
 }
 function* finishTask(actor,flag){const s=actor.execution;if(!low(s.flag4985))return;const table=s.field0;s.flag4985=0;const held=invoke(actor,table,0x100);if(held!==null&&held!==0){const target=v(actor,0x100);if(low(invoke(target,target.execution.field0,0x10)))v(actor,0x3a0,-1,666);}if(low(flag)){v(actor,0x84,0,5);const m=s.field3d50;yield* createNativePlanCatMoment(world).managerVirtualTask(actor,m,m.field0,0x5c,3);}}
 const finish=(...args)=>runNativeSynchronousTask(finishTask(...args));
 function* invokeTask(a,t,slot,...args){if(world.invokeNativeWrestleVirtual!==undefined)return yield* resolveNativeTaskResultTask(call('invokeNativeWrestleVirtual',a,t,slot,...args));if(known(t)&&slot===0x62c)return yield* finishTask(a,args[0]);return yield* resolveNativeTaskResultTask(invoke(a,t,slot,...args));}
 function attack(actor){const s=actor.execution;s.flag4b88=1;const sample=randomSample(()=>call('nextRandom'))>>2,current=s.field302c,draw=sample%101;if(current===v(actor,0x8b4,17))return draw<30?230:draw<60?232:236;const table=s.field0,live=s.field302c;if(live!==invoke(actor,table,0x8b4,19))return 0;return draw<15?243:draw<30?241:draw<55?242:draw<60?238:draw<65?240:253;}
 function response(peer){const s=peer.execution;if(!low(s.flag4b88))return 0;s.flag4b88=0;const action=s.field4b30;return({230:231,232:233,236:245,238:237,240:239,241:246,242:247,243:248,253:251})[action]??0;}
 return{invoke,invokeTask,endTask:finishTask,end:finish,attack,response};
}
