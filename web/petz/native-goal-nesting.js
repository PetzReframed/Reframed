import {runNativeSynchronousTask,resolveNativeTaskResultTask} from './native-runtime-continuation.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {createNativeGoalChaseFilter} from './native-goal-chase-filter.js';
import {createNativePlanCatMoment} from './native-plan-cat-moment.js';
import {createNativeReferenceLink} from './native-reference-link.js';
import {randomSample} from './goal-selection.js';
// Goal62 nesting/table5be6b4, complete544400..5445b9. No automatic scratch.
export function createNativeGoalNesting(world){
 const call=(n,...args)=>{if(typeof world[n]!=='function')throw Error(`Native nesting goal requires ${n}.`);const r=world[n](...args);if(r?.then)throw Error(`Native nesting goal requires synchronous ${n}.`);return r;},known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address),low=n=>(Number(n)&255)!==0,children=createNativeGoalChaseFilter(world),managers=createNativePlanCatMoment(world);
 function child(actor,table,slot,...args){return world.invokeNativeNestingGoalVirtual===undefined?children.child(actor,table,slot,...args):call('invokeNativeNestingGoalVirtual',actor,table,slot,...args);}
 function manager(actor,receiver,table,slot,...args){return world.invokeNativeNestingGoalManagerVirtual===undefined?managers.managerVirtual(actor,receiver,table,slot,...args):call('invokeNativeNestingGoalManagerVirtual',actor,receiver,table,slot,...args);}
 function* managerTask(actor,receiver,table,slot,...args){return yield* resolveNativeTaskResultTask(world.invokeNativeNestingGoalManagerVirtual===undefined?managers.managerVirtualTask(actor,receiver,table,slot,...args):call('invokeNativeNestingGoalManagerVirtual',actor,receiver,table,slot,...args));}
 function* executeTask(input,goal){
  const actor=known(input.execution.field0)?input:call('castNativeGoalCandidateOwnerToPet',input,0,0x649510,0x6477a0,1),s=actor.execution,status=goal.field34;goal.flag139=1;
  if(status===4){goal.field34=5;return;}
  if(status===3){const phase=goal.field3c;if(phase>=2){goal.field34=5;return;}goal.field3c=(phase+1)|0;const first=s.field3d50,current=(yield* managerTask(actor,first,first.field0,0xc));current.field34=0;const second=s.field3d50;(yield* managerTask(actor,second,second.field0,0x14));return;}
  if(status!==0)return;
  goal.flag138=1;const target=goal.field14,table=s.field0;if(low(child(actor,table,0x35c,target))){goal.field34=5;return;}
  const next=goal.field14,root=s.field0;if(low(child(actor,root,0x358,next)))goal.field3c=0;else if(goal.field3c<2)goal.field3c=1;
  switch(goal.field3c){
   case 0:{const ref=goal.field40.field8;goal.field44=96;const target=goal.field14;createNativeReferenceLink(world).assign(ref,target);break;}
   case 1:{const ref=goal.field40.field8;goal.field44=80;const target=goal.field14;createNativeReferenceLink(world).assign(ref,target);goal.field68=0;goal.field6c=1;goal.field70=0;break;}
   case 2:goal.field44=81;goal.field68=1;{const sample=randomSample(()=>call('nextRandom'))>>2;goal.field70=1;goal.field6c=Number(sample%100<70);}break;
  }
 }
 return{execute:(...args)=>runNativeSynchronousTask(executeTask(...args)),executeTask,child};
}
