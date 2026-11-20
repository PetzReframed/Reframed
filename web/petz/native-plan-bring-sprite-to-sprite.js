import {runNativeSynchronousTask,resolveNativeTaskResultTask} from './native-runtime-continuation.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {createNativePlanPickUpSprite} from './native-plan-pick-up-sprite.js';
import {randomSample} from './goal-selection.js';
// Plan6/table5bebc8, complete553f50..55416c; table55416c/map554188.
// This executor has no automatic output buffers or retained references.
export function createNativePlanBringSpriteToSprite(world){
 const call=(name,...args)=>{if(typeof world[name]!=='function')throw Error(`Native bring-sprite plan requires ${name}.`);const r=world[name](...args);if(r?.then)throw Error(`Native bring-sprite plan requires synchronous ${name}.`);return r;},base=createNativePlanPickUpSprite(world),known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address);
 function* ownerTask(a,t,slot,...args){return yield* resolveNativeTaskResultTask(world.invokeNativeBringSpritePlanVirtual===undefined?base.ownerVirtualTask(a,t,slot,...args):call('invokeNativeBringSpritePlanVirtual',a,t,slot,...args));}
 const owner=(...args)=>runNativeSynchronousTask(ownerTask(...args));
 function* manager(a,m,t,slot,...args){return world.invokeNativeBringSpritePlanManagerVirtual===undefined?yield* base.managerVirtualTask(a,m,t,slot,...args):yield* resolveNativeTaskResultTask(call('invokeNativeBringSpritePlanManagerVirtual',a,m,t,slot,...args));}
 function* executeTask(input,plan){
  const actor=known(input.execution.field0)?input:call('castNativeGoalCandidateOwnerToPet',input,0,0x649510,0x6477a0,1),s=actor.execution,status=plan.field34,id=plan.field4,vTask=(slot,...args)=>ownerTask(actor,s.field0,slot,...args),v=(slot,...args)=>owner(actor,s.field0,slot,...args),m=function*(slot,...args){const receiver=s.field3d50;return yield* manager(actor,receiver,receiver.field0,slot,...args);};
  if(status===0){plan.field34=1;const table=s.field0,frame=s.field3310;if(frame===owner(actor,table,0xe8,3)){yield* m(0x68,plan,4);return;}}
  switch(plan.field38){
   case 0:{v(0x748);const target=plan.field14,table=s.field0;(yield* ownerTask(actor,table,0x6d0,target,90,0,0));break;}
   case 4:{v(0x740);const width=s.field3e04;s.field3d68=32;s.field3d5c=Math.trunc(width/2)|0;const target=plan.field24,table=s.field0;(yield* ownerTask(actor,table,0x6b8,target));break;}
   case 8:{plan.field4c=4;const target=plan.field14,table=s.field0;if(!(Number(owner(actor,table,0x36c,target))&255)){yield* m(0x68,plan,12);return;}(yield* vTask(0x678,78,0));break;}
   case 12:{const target=plan.field24,table=s.field0;(yield* ownerTask(actor,table,0x720,target,1,0));break;}
   case 14:if((randomSample(()=>call('nextRandom'))>>2)%100<75&&plan.field28===0){yield* m(0x68,plan,12);return;}break;
   case 16:{const goal=yield* m(0xc),target=goal.field14,table=s.field0,empty='global66acf8'in world?world.global66acf8:call('getNativeNullSprite');owner(actor,table,0x8a8,target,empty,1,0);yield* m(0x54);return;}
  }
  if(id!==plan.field4)return;
  const phase=plan.field38;if(phase%4===1&&phase<8){const target=plan.field14,table=s.field0;if(!(Number(owner(actor,table,0x36c,target))&255)){yield* m(0x58);return;}}
  const remainder=plan.field38%4;if(remainder===2){plan.field34=5;yield* m(0x50,plan);}else if(remainder===3)yield* m(0x58);
 }
 return{execute:(...args)=>runNativeSynchronousTask(executeTask(...args)),executeTask,ownerVirtual:owner,ownerVirtualTask:ownerTask};
}
