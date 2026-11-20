import {runNativeSynchronousTask,resolveNativeTaskResultTask} from './native-runtime-continuation.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {createNativePlanPickUpSprite} from './native-plan-pick-up-sprite.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {randomSample} from './goal-selection.js';
// Plan37/table5bec98,55c5a0..55c7d5; phase tables55c7d8/55c7f4.
// Saved ID and two incoming-argument rectangle-address captures never escape.
export function createNativePlanHairball(world){
 const call=(name,...args)=>{if(typeof world[name]!=='function')throw Error(`Native hairball plan requires ${name}.`);const r=world[name](...args);if(r?.then)throw Error(`Native hairball plan requires synchronous ${name}.`);return r;};
 const known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address),base=createNativePlanPickUpSprite(world),sample=()=>randomSample(()=>call('nextRandom'))>>2,shell=()=>call(world.getShlGlobals===undefined?'getShell':'getShlGlobals');
 function owner(a,t,slot,...args){return world.invokeNativeHairballPlanVirtual===undefined?base.ownerVirtual(a,t,slot,...args):call('invokeNativeHairballPlanVirtual',a,t,slot,...args);}
 function* ownerTask(a,t,slot,...args){return yield* resolveNativeTaskResultTask(world.invokeNativeHairballPlanVirtual===undefined?base.ownerVirtualTask(a,t,slot,...args):call('invokeNativeHairballPlanVirtual',a,t,slot,...args));}
 const manager=(...args)=>runNativeSynchronousTask(managerTask(...args));
 function* managerTask(a,m,t,slot,...args){return yield* resolveNativeTaskResultTask(world.invokeNativeHairballPlanManagerVirtual===undefined?base.managerVirtualTask(a,m,t,slot,...args):call('invokeNativeHairballPlanManagerVirtual',a,m,t,slot,...args));}
 function rectangle(sh){const heap=nativeRuntimeMemoryFor(sh);if(heap)return offset=>{const b=heap.bytes(sh,0x2ac+offset,4);return new DataView(b.buffer,b.byteOffset,4).getInt32(0,true);};const rect=sh.field2ac;return offset=>rect['field'+offset.toString(16)]??rect[['left','top','right','bottom'][offset/4]];}
 function range(min,max){const span=(max-min)|0;return span<=0?min:((sample()%((span+1)|0))+min)|0;}
 function* executeTask(input,plan){
  function* vTask(slot,...args){return yield* ownerTask(actor,s.field0,slot,...args);}

  const actor=known(input.execution.field0)?input:call('castNativeGoalCandidateOwnerToPet',input,0,0x649510,0x6477a0,1),s=actor.execution,status=plan.field34,id=plan.field4,v=(slot,...args)=>owner(actor,s.field0,slot,...args),m=(slot,...args)=>{const manager=s.field3d50;return managerCall(manager,slot,...args);},managerCall=(receiver,slot,...args)=>managerTask(actor,receiver,receiver.field0,slot,...args);
  if(status===0)plan.field34=1;
  function* requestTask(action,phase){plan.field4c=phase;const second=plan.field24,first=plan.field14,table=s.field0;(yield* ownerTask(actor,table,0x6e0,action,0,first,second,1));}
  switch(plan.field38){
   case 0:{v(0x740);const draw=sample();s.field3d60=-64;s.field3d64=64;s.flag3d70=Number(draw%100<25);const vertical=rectangle(shell()),right=rectangle(shell()),third=shell(),table=s.field0,left=rectangle(third),last=shell(),bottom=rectangle(last)(12),top=vertical(4),y=range((top+100)|0,(bottom-100)|0),max=(right(8)-100)|0,min=(left(0)+100)|0,x=range(min,max);(yield* ownerTask(actor,table,0x6b4,x,y));break;}
   case 4:(yield* requestTask(410,0));break;
   case 8:if(sample()%100<10){(yield* resolveNativeTaskResultTask(m(0x68,plan,16)));return;}(yield* requestTask(411,0));break;
   case 12:(yield* vTask(0x720,plan.field14,1,0));break;
   case 16:(yield* requestTask(404,20));break;
   case 20:{const goal=(yield* resolveNativeTaskResultTask(m(0xc))),target=goal.field14,table=s.field0,empty='global66acf8'in world?world.global66acf8:call('getNativeNullSprite');owner(actor,table,0x8a8,target,empty,1,0);(yield* resolveNativeTaskResultTask(m(0x54)));return;}
  }
  if(id!==plan.field4)return;
  const remainder=plan.field38%4;if(remainder===2){plan.field34=5;(yield* resolveNativeTaskResultTask(m(0x50,plan)));}else if(remainder===3)(yield* resolveNativeTaskResultTask(m(0x58)));
 }
 const execute=(...args)=>runNativeSynchronousTask(executeTask(...args));
 return{execute,executeTask,ownerVirtual:owner,ownerVirtualTask:ownerTask};
}
