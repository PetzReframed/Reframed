import {runNativeSynchronousTask,resolveNativeTaskResultTask} from './native-runtime-continuation.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {createNativePetTargetRemoval} from './native-pet-target-removal.js';
import {createNativeGoalManagerQueries} from './native-goal-manager-queries.js';
import {createNativeGoalManagerRequest} from './native-goal-manager-request.js';
import {nativeRuntimeMemoryFor} from './native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeReferenceLink,constructNativeSpriteReference} from './native-reference-link.js';
import {createNativeGoalTokens} from './native-petting-cleanup.js';
import {createNativePetGoalNotification} from './native-pet-goal-notification.js';
import {createNativeGoalInsertion} from './native-goal-insertion.js';

// Emotion4 (EmotionAnger)/Pet+77c, 535640..53583f: the same shape with goal 24.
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
 // EmotionAnger 535640: once, above 75, both targets lose their goals (+30); from 90 on,
 // without a goal 24 aimed at the first target (+8), goal 24 at 98 with the token's
 // targets, +28 = 0x1f1, +2c = 1 and +30 = 1 (GoalToken 51a460, manager +10).
 function* execute4Task(owner,token){
  if(!known(owner?.execution?.field0))throw Error('Native emotion4 requires verified Pet receiver.');
  if(token.field28===0){token.field28=1;if(token.field2c>75){manager(owner,0x30,token.field8.fieldc,0);manager(owner,0x30,token.field18.fieldc,0);}}
  if(token.field2c>=90&&nil(manager(owner,8,24,token.field8.fieldc,null,0))){
   const heap=nativeRuntimeMemoryFor(owner),raw=heap.registerStackStorage(new Uint8Array(0x180)),views=createNativeHeapRecordViews(heap,raw),links=createNativeReferenceLink(world),notifications=createNativePetGoalNotification(world);
   for(let n=0x140;n<0x160;n+=4)views.pointers.add(n);
   const goal=notifications.projectGoal(views,0),second=constructNativeSpriteReference(views.record(0x150,16)),first=constructNativeSpriteReference(views.record(0x140,16));let live=true,made=null;
   try{
    links.assign(second,token.field18.fieldc);links.assign(first,token.field8.fieldc); //4ff830 copies, second first
    createNativeGoalTokens(owner,world).constructParameterizedGoal(goal,24,98,first,second,0x1f1,1,1);live=false;made=goal;
    const m=owner.execution.field3d50;
    if(world.invokeNativeEmotionBehaviorManagerVirtual!==undefined)yield* resolveNativeTaskResultTask(call('invokeNativeEmotionBehaviorManagerVirtual',owner,m,m.field0,0x10,goal));
    else if(m.field0?.address===0x5bf1ec)yield* createNativeGoalInsertion(owner,world).addGoalTask(m,goal);
    else call('invokeUnknownNativeEmotionBehaviorManagerVirtual',owner,m,m.field0,0x10,goal);
    notifications.destroyGoal(goal);made=null;heap.releaseStackStorage(raw);
   }catch(error){if(Number.isInteger(error?.nativeCode)){if(made)notifications.destroyGoal(made);if(live){links.destroy(first,0);links.destroy(second,0);}heap.releaseStackStorage(raw);}throw error;}
  }
  token.field2c=(token.field2c-1)|0;
 }
 return{execute4:(...args)=>runNativeSynchronousTask(execute4Task(...args)),execute4Task,execute5:(...args)=>runNativeSynchronousTask(execute5Task(...args)),execute5Task};
}
