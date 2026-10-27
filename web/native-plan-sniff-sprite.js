import {runNativeSynchronousTask,resolveNativeTaskResultTask} from './native-runtime-continuation.js';
import {createNativePlanFollowSprite} from './native-plan-follow-sprite.js';
import {createNativePlanPickUpSprite} from './native-plan-pick-up-sprite.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {randomSample} from './goal-selection.js';
// Plan85 sniffSprite/table5bef98. Complete569240..5694a9; byte map5694c8 routes
// phases0..12 into the seven-entry table5694ac. No automatic frame: the
// incoming owner argument slot holds the saved plan ID.
export function createNativePlanSniffSprite(world){
 const call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native sniffSprite plan requires ${n}.`);const r=world[n](...a);if(r?.then)throw Error(`Native sniffSprite plan requires synchronous ${n}.`);return r;},known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address),low=x=>(Number(x)&255)!==0,nil=x=>x===null||x===0,base=createNativePlanFollowSprite(world),managers=createNativePlanPickUpSprite(world);
 const empty=()=>'global66acf8'in world?world.global66acf8:call('getNativeNullSprite');
 const draw=()=>randomSample(()=>call('nextRandom'))>>2;
 function owner(a,t,slot,...args){if(world.invokeNativeSniffSpritePlanVirtual!==undefined)return call('invokeNativeSniffSpritePlanVirtual',a,t,slot,...args);return base.ownerVirtual(a,t,slot,...args);}
 function* ownerTask(a,t,slot,...args){if(world.invokeNativeSniffSpritePlanVirtual!==undefined)return yield* resolveNativeTaskResultTask(call('invokeNativeSniffSpritePlanVirtual',a,t,slot,...args));return yield* resolveNativeTaskResultTask(base.ownerVirtualTask(a,t,slot,...args));}
 function* executeTask(input,plan){
  const actor=known(input.execution.field0)?input:call('castNativeGoalCandidateOwnerToPet',input,0,0x649510,0x6477a0,1),s=actor.execution,saved=plan.field4;
  const v=(slot,...args)=>owner(actor,s.field0,slot,...args),m=(slot,...args)=>{const receiver=s.field3d50,t=receiver.field0;return resolveNativeTaskResultTask(world.invokeNativeSniffSpritePlanManagerVirtual===undefined?managers.managerVirtualTask(actor,receiver,t,slot,...args):call('invokeNativeSniffSpritePlanManagerVirtual',receiver,t,slot,...args));};
  if(plan.field34===0)plan.field34=1;
  const phase=plan.field38;
  switch(phase>>>0<=12?phase:-1){
   case 0:{if(plan.field14===empty()){yield* m(0x58);return;}
    v(0x740);s.field3d5c=50;s.field3d68=32;s.field3d84=5;s.flag3d71=0;s.field3d6c=2;const target=plan.field14,table=s.field0;yield* ownerTask(actor,table,0x6b8,target);break;}
   case 4:{const second=plan.field24,first=plan.field14,table=s.field0;yield* ownerTask(actor,table,0x6e0,418,0,first,second,1);break;}
   case 6:if(draw()%100<80){yield* m(0x68,plan,12);return;}break;
   case 8:{plan.field4c=0;v(0x740);s.field3d84=4;s.flag3d71=0;s.field3d78=-1;s.flag3d74=1;v(0x3ac);const target=plan.field14,table=s.field0;
    yield* ownerTask(actor,table,0x6b8,target===empty()?s.field4aec:target);break;}
   case 10:if(plan.field3c<15||draw()%100<20){yield* m(0x68,plan,8);return;}break;
   case 12:{const goal=yield* m(0xc),target=goal.field14;v(0x8a8,target,empty(),1,0);yield* m(0x54);return;}
  }
  if(saved!==plan.field4)return;
  if(plan.field38%4===1){const target=plan.field14;if(target!==empty()){const holder=v(0x33c,target);if(low(v(0x358,plan.field14))||!nil(holder)&&holder!==actor){yield* m(0x58);return;}}return;}
  const remainder=plan.field38%4;if(remainder===2){plan.field34=5;yield* m(0x50,plan);}else if(remainder===3)yield* m(0x58);
 }
 const execute=(...args)=>runNativeSynchronousTask(executeTask(...args));
 return{execute,executeTask,ownerVirtual:owner,ownerVirtualTask:ownerTask};
}
