import {runNativeSynchronousTask,resolveNativeTaskResultTask} from './native-runtime-continuation.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {createNativePetTargetRemoval} from './native-pet-target-removal.js';
import {createNativeGoalManagerQueries} from './native-goal-manager-queries.js';
import {createNativeGoalManagerRequest} from './native-goal-manager-request.js';

// Emotion5/Pet+784,535860..5358fd. Started publication precedes goal
// removal; both query gates and the final countdown read the live token.
export function createNativePetEmotionBehavior(world){
 const known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address),nil=x=>x===null||x===0;
 const call=(n,...args)=>{if(typeof world[n]!=='function')throw Error(`Native emotion behavior requires ${n}.`);const r=world[n](...args);if(r?.then)throw Error(`Native emotion behavior requires synchronous ${n}.`);return r;};
 function manager(owner,slot,...args){
  const m=owner.execution.field3d50,t=m.field0;
  if(world.invokeNativeEmotionBehaviorManagerVirtual!==undefined)return call('invokeNativeEmotionBehaviorManagerVirtual',owner,m,t,slot,...args);
  if(t?.address===0x5bf1ec){
   if(slot===0x30)return createNativePetTargetRemoval(world).managerVirtual(owner,m,t,slot,...args);
   if(slot===8)return createNativeGoalManagerQueries(world).invoke(m,t,slot,...args);
   if(slot===0x3c)return createNativeGoalManagerRequest(world).invoke(owner,m,t,slot,...args);
  }
  return call('invokeUnknownNativeEmotionBehaviorManagerVirtual',owner,m,t,slot,...args);
 }
 function* managerTask(owner,slot,...args){const m=owner.execution.field3d50,t=m.field0;if(world.invokeNativeEmotionBehaviorManagerVirtual!==undefined)return yield* resolveNativeTaskResultTask(call('invokeNativeEmotionBehaviorManagerVirtual',owner,m,t,slot,...args));if(t?.address===0x5bf1ec&&slot===0x3c)return yield* createNativeGoalManagerRequest(world).invokeTask(owner,m,t,slot,...args);return yield* resolveNativeTaskResultTask(call('invokeUnknownNativeEmotionBehaviorManagerVirtual',owner,m,t,slot,...args));}
 function* execute5Task(owner,token){
  if(!known(owner?.execution?.field0))throw Error('Native emotion5 requires verified Pet receiver.');
  if(token.field28===0){const lifetime=token.field2c;token.field28=1;if(lifetime>90){manager(owner,0x30,token.field8.fieldc,0);manager(owner,0x30,token.field18.fieldc,0);}}
  if(token.field2c>85&&nil(manager(owner,8,-1,token.field8.fieldc,null,0))&&nil(manager(owner,8,-1,null,token.field18.fieldc,0)))yield* managerTask(owner,0x3c,0,20,token.field8.fieldc,token.field18.fieldc,0);
  token.field2c=(token.field2c-1)|0;
 }
 return{execute5:(...args)=>runNativeSynchronousTask(execute5Task(...args)),execute5Task};
}
