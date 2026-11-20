import {runNativeSynchronousTask,resolveNativeTaskResultTask} from './native-runtime-continuation.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {createNativePlanLonely} from './native-plan-lonely.js';
import {createNativePetLocomotionVirtuals} from './native-pet-locomotion-virtuals.js';
import {createNativeFudgerControls} from './native-fudger-controls.js';
import {normalizePetzAngle} from './motion.js';
import {randomSample} from './goal-selection.js';
// Plan25, 559410..559724. No automatic owners or exception frame.
export function createNativePlanEmotional(world){
 const known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address),low=x=>(Number(x)&255)!==0,nil=x=>x===null||x===0,fallback=createNativePlanLonely(world);
 const call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native emotional plan requires ${n}.`);const r=world[n](...a);if(r?.then)throw Error(`Native emotional plan requires synchronous ${n}.`);return r;};
 const empty=()=>('global66acf8'in world?world.global66acf8:call('getNativeNullSprite')),cursor=()=>('global66a338'in world?world.global66a338:call('getNativeCursorSprite'));
 function* ownerTask(a,t,slot,...args){if(world.invokeNativeEmotionalPlanOwnerVirtual!==undefined)return yield* resolveNativeTaskResultTask(call('invokeNativeEmotionalPlanOwnerVirtual',a,t,slot,...args));if(known(t)){if([0x31c,0x26c].includes(slot))return createNativePetLocomotionVirtuals(world).invoke(a,t,slot,...args);if(slot===0x3c8){const c=createNativeFudgerControls(a,world);for(const [offset,rate] of [[0x6e8,30],[0x630,30],[0x858,-40],[0x7a0,-40]])c.setAimTarget(offset,rate);return;}}return yield* fallback.ownerVirtualTask(a,t,slot,...args);}
 const owner=(...args)=>runNativeSynchronousTask(ownerTask(...args));
 const manager=(a,m,t,slot,...args)=>world.invokeNativeEmotionalPlanManagerVirtual===undefined?fallback.managerVirtual(a,m,t,slot,...args):call('invokeNativeEmotionalPlanManagerVirtual',a,m,t,slot,...args);
 function* managerTask(a,m,t,slot,...args){return yield* resolveNativeTaskResultTask(world.invokeNativeEmotionalPlanManagerVirtual===undefined?fallback.managerVirtualTask(a,m,t,slot,...args):call('invokeNativeEmotionalPlanManagerVirtual',a,m,t,slot,...args));}
 function* executeTask(input,plan){
  const vTask=(slot,...args)=>ownerTask(actor,s.field0,slot,...args);
  const actor=known(input?.execution?.field0)?input:call('castNativeGoalCandidateOwnerToPet',input,0,0x649510,0x6477a0,1),s=actor.execution,status=plan.field34,id=plan.field4;
  const v=(slot,...args)=>owner(actor,s.field0,slot,...args),m=(slot,...args)=>{const object=s.field3d50;return manager(actor,object,object.field0,slot,...args);},mTask=function*(slot,...args){const object=s.field3d50;return yield* managerTask(actor,object,object.field0,slot,...args);},sample=()=>randomSample(()=>call('nextRandom'))>>2;
  if(status===0){const mode=plan.field30;plan.field34=1;if(mode===1)v(0x3c8);else if(mode===0)v(0x3c4);}
  switch(plan.field38){
   case 0:{const target=plan.field14,angle=target===empty()?-10+sample()%21:normalizePetzAngle((v(0x31c,actor,target)+128)|0),current=v(0x374,actor),delta=(angle-current)|0,distance=delta<0?(-delta)|0:delta;if(distance<25||plan.field2c===0){(yield* mTask(0x68,plan,4));return;}(yield* vTask(0x65c,angle));const selected=plan.field14;if(selected!==empty()){if(id!==plan.field4)return;(yield* vTask(0x6c0,selected));}break;}
   case 3:{const count=plan.field40,object=s.field3d50;(yield* managerTask(actor,object,object.field0,count>10?0x58:0x68,...(count>10?[]:[plan,0])));return;}
   case 4:{const action=plan.field28;
    if(action===500){if(!low(v(0x26c,plan.field14))&&sample()%100<75)(yield* mTask(0xc)).field28=8;}
    else if(action===497){if(low(v(0x26c,plan.field14))){const goal=(yield* mTask(0xc));let selected=106;if(v(0x18c,1)===0){const target=plan.field14;if(!nil(target)&&owner(target,target.execution.field0,0x18c,1)===0&&sample()%100<80&&(yield* vTask(0x72c,plan.field14,8))>20)selected=11;}goal.field28=selected;goal.field2c=1;}
     else{const threshold=v(0x410,1,80,10);if(sample()%100<threshold&&v(0x18c,1)===1){const current=cursor();if(plan.field14!==current)(yield* mTask(0xc)).field28=9;}}}
    const second=plan.field24,first=plan.field14,table=s.field0;(yield* ownerTask(actor,table,0x6e0,action,0,first,second,1));break;}
   case 8:{const goal=(yield* mTask(0xc)),target=goal.field14,table=s.field0;owner(actor,table,0x8a8,target,empty(),1,0);(yield* mTask(0x54));return;}
  }
  if(id!==plan.field4)return;const phase=plan.field38%4;if(phase===2){plan.field34=5;(yield* mTask(0x50,plan));}else if(phase===3)(yield* mTask(0x58));
 }
 return{execute:(...args)=>runNativeSynchronousTask(executeTask(...args)),executeTask,ownerVirtual:owner,ownerVirtualTask:ownerTask,managerVirtual:manager,managerVirtualTask:managerTask};
}
