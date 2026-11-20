import {resolveNativeTaskResultTask} from './native-runtime-continuation.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeReferenceLink,constructNativeSpriteReference} from './native-reference-link.js';
import {createNativeGoalTokens} from './native-petting-cleanup.js';
import {createNativePetGoalNotification} from './native-pet-goal-notification.js';
import {createNativeGoalInsertion} from './native-goal-insertion.js';
import {createNativePetAreaExit} from './native-pet-area-exit.js';
// PetSprite::CanGoToSleepAfterPetting 4d6330..4d6533 (Pet virtual, 0x148 automatic
// bytes): the petting states ask it after long strokes (4d4xxx). It sets +4a74,
// calls GoalManager +34(-1, 0), constructs GoalToken 51a460(86, 98, Empty, Empty,
// 1, 1, 0) (the second reference is built first, as the arguments are pushed),
// adds it through GoalManager +10, destroys the token, runs Pet +5e4
// (CleanUpAfterPetting 4d6040) and returns true.
export function createNativePetSleepAfterPetting(world){
 const fail=name=>{throw Error(`Native sleep after petting requires ${name}.`);};
 const call=(name,...args)=>{if(typeof world[name]!=='function')fail(name);const value=world[name](...args);if(value?.then)fail(`synchronous ${name}`);return value;};
 const empty=()=>('global66acf8' in world)?world.global66acf8:call('getNativeNullSprite');
 const links=createNativeReferenceLink(world),notifications=createNativePetGoalNotification(world);
 function* managerTask(actor,slot,...args){
  const m=actor.execution.field3d50,t=m.field0;
  if(world.invokeNativeSleepAfterPettingManagerVirtual!==undefined)return yield* resolveNativeTaskResultTask(call('invokeNativeSleepAfterPettingManagerVirtual',actor,m,t,slot,...args));
  if(t?.address===0x5bf1ec&&slot===0x10)return yield* createNativeGoalInsertion(actor,world).addGoalTask(m,...args); //AddGoal 51b7c0
  if(t?.address===0x5bf1ec&&slot===0x34)return createNativePetAreaExit(world).invoke(actor,m,t,slot,...args); //DeleteAllGoalsBeyondIndex 51bfe0
  return call('invokeUnknownNativeSleepAfterPettingManagerVirtual',actor,m,t,slot,...args);
 }
 // cleanUp is the caller's Pet +5e4 (CleanUpAfterPetting 4d6040).
 function* executeTask(actor,cleanUpTask){
  actor.execution.flag4a74=1;
  yield* managerTask(actor,0x34,-1,0);
  const heap=nativeRuntimeMemoryFor(actor),raw=heap.registerStackStorage(new Uint8Array(0x180)),views=createNativeHeapRecordViews(heap,raw);
  for(let n=0x140;n<0x160;n+=4)views.pointers.add(n);
  const token=notifications.projectGoal(views,0),second=constructNativeSpriteReference(views.record(0x150,16)),first=constructNativeSpriteReference(views.record(0x140,16));
  let argumentsLive=true,goal=null;
  try{
   links.assign(second,empty());links.assign(first,empty());
   argumentsLive=false;createNativeGoalTokens(actor,world).constructParameterizedGoal(token,86,98,first,second,1,1,0);goal=token; //GoalToken51a460 RET0x34 owns both arguments once entered
   yield* managerTask(actor,0x10,token);
   notifications.destroyGoal(token);goal=null;
   heap.releaseStackStorage(raw);
  }catch(error){if(Number.isInteger(error?.nativeCode)){if(goal)notifications.destroyGoal(goal);if(argumentsLive){links.destroy(first,0);links.destroy(second,0);}heap.releaseStackStorage(raw);}throw error;}
  yield* resolveNativeTaskResultTask(cleanUpTask());
  return true;
 }
 return{executeTask};
}
