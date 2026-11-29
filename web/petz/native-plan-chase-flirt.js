import {runNativeSynchronousTask,resolveNativeTaskResultTask} from './native-runtime-continuation.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativePlanNudged} from './native-plan-nudged.js';
import {createNativePlanPickUpSprite} from './native-plan-pick-up-sprite.js';
import {createNativePetActionMapping} from './native-pet-action-mapping.js';
import {createNativePetState} from './native-pet-state.js';
import {createNativeReferenceLink} from './native-reference-link.js';
import {randomSample} from './goal-selection.js';
import {isNativeAffinityChaseRunner} from './native-affinity-goals.js';
// Plan14/table5beb48, complete5561d0..5564c2. Incoming argument holds saved ID.
// Port addition (Behavior Options > Affinity Goals, native-affinity-goals.js): where the original asks whether the pet
// it chases runs Run Away Flirt (goal 80), a dog running Play Chase With Buddy counts too, so a buddy's chase plays as a
// flirt's does. The extra test only reads the goal registry, and is reached only when the goal is not 80.
export function createNativePlanChaseFlirt(world){
 const known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address),call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native chase flirt plan requires ${n}.`);const r=world[n](...a);if(r?.then)throw Error(`Native chase flirt plan requires synchronous ${n}.`);return r;},base=createNativePlanNudged(world),managers=createNativePlanPickUpSprite(world);
 function* ownerTask(a,t,slot,...args){if(world.invokeNativeChaseFlirtPlanVirtual!==undefined)return yield* resolveNativeTaskResultTask(call('invokeNativeChaseFlirtPlanVirtual',a,t,slot,...args));if(known(t)){if(slot===0x690){owner(a,a.execution.field0,0x84,0,5);return yield* createNativePetState(a,world).newStateTask(11);}if(slot===0x8b8)return createNativePetActionMapping(world).invoke(a,t,slot,...args);}return yield* base.ownerVirtualTask(a,t,slot,...args);}
 const owner=(...args)=>runNativeSynchronousTask(ownerTask(...args));
 function* executeTask(input,plan){
  const vTask=(slot,...args)=>ownerTask(actor,s.field0,slot,...args);
  const actor=known(input.execution.field0)?input:call('castNativeGoalCandidateOwnerToPet',input,0,0x649510,0x6477a0,1),heap=nativeRuntimeMemoryFor(actor),bytes=call('getNativeChaseFlirtPlanStackBytes',4);if(!heap||!(bytes instanceof Uint8Array)||bytes.length!==4)throw Error('Native chase flirt plan requires shared actor and4 automatic bytes.');
  const raw=heap.registerStackStorage(bytes),saved=createNativeHeapRecordViews(heap,raw).record(0,4),s=actor.execution,status=plan.field34,runner=goal=>goal===80||isNativeAffinityChaseRunner(world,goal);let id=plan.field4;saved.field0=id;
  const v=(slot,...a)=>owner(actor,s.field0,slot,...a),manager=(a,slot,...args)=>{const m=a.execution.field3d50,t=m.field0;return world.invokeNativeChaseFlirtPlanManagerVirtual===undefined?managers.managerVirtual(a,m,t,slot,...args):call('invokeNativeChaseFlirtPlanManagerVirtual',a,m,t,slot,...args);},m=(slot,...a)=>manager(actor,slot,...a),managerTask=function*(a,slot,...args){const m=a.execution.field3d50,t=m.field0;return yield* resolveNativeTaskResultTask(world.invokeNativeChaseFlirtPlanManagerVirtual===undefined?managers.managerVirtualTask(a,m,t,slot,...args):call('invokeNativeChaseFlirtPlanManagerVirtual',a,m,t,slot,...args));},mTask=(slot,...args)=>managerTask(actor,slot,...args),jump=function*(n){return yield* mTask(0x68,plan,n);},peerGoal=()=>manager(plan.field24,0xc),actionTask=function*(n){const second=plan.field24,first=plan.field14,t=s.field0;(yield* ownerTask(actor,t,0x6e0,n,0,first,second,1));};
  function* body(){
   if(status===0)plan.field34=1;
   const phase=plan.field38;switch(phase){
    case 0:(yield* vTask(0x690));break;
    case 4:{const target=plan.field24,t=s.field0;(yield* ownerTask(actor,t,0x6c0,target));(yield* actionTask(470));break;}
    case 8:(yield* actionTask(471));break;
    case 9:case 17:{const threshold=phase===9?16:32,other=peerGoal();if(runner(other.field4)&&other.field78>=threshold){v(0x84,1,5);(yield* jump(12));return;}break;}
    case 10:(yield* jump(8));return;
    case 12:{v(0x740);const target=plan.field24;createNativeReferenceLink(world).assign(s.field3dd8,target===0?null:target);s.field3d68=32;s.flag3d74=1;const sample=(randomSample(()=>call('nextRandom'))>>2)%3,choice=sample===1?8:sample===2?31:27,t=s.field0;s.field3d80=choice;(yield* ownerTask(actor,t,0x6b8,plan.field24));v(0x8b8,94);id=saved.field0;break;}
    case 16:{const target=plan.field24,t=s.field0;(yield* ownerTask(actor,t,0x6c0,target));(yield* actionTask(506));if(id!==plan.field4)return;break;}
    case 18:{const other=peerGoal(),peerID=other.field4;const receiver=s.field3d50,t=receiver.field0;yield* resolveNativeTaskResultTask(world.invokeNativeChaseFlirtPlanManagerVirtual===undefined?managers.managerVirtualTask(actor,receiver,t,0x68,plan,runner(peerID)?16:20):call('invokeNativeChaseFlirtPlanManagerVirtual',actor,receiver,t,0x68,plan,runner(peerID)?16:20));return;}
    case 20:{const goal=(yield* mTask(0xc)),target=goal.field14,t=s.field0,empty='global66acf8'in world?world.global66acf8:call('getNativeNullSprite');owner(actor,t,0x8a8,target,empty,1,0);(yield* mTask(0x54));return;}
   }
   if(id!==plan.field4)return;
   if(plan.field38%4===1&&peerGoal().field44!==75){(yield* mTask(0x58));return;}
   const remainder=plan.field38%4;if(remainder===2){plan.field34=5;(yield* mTask(0x50,plan));}else if(remainder===3)(yield* mTask(0x58));
  }
  try{yield* body();}catch(error){if(Number.isInteger(error?.nativeCode))heap.releaseStackStorage(raw);throw error;}heap.releaseStackStorage(raw);
 }
 return{execute:(...args)=>runNativeSynchronousTask(executeTask(...args)),executeTask,ownerVirtual:owner,ownerVirtualTask:ownerTask};
}
