import {runNativeSynchronousTask,resolveNativeTaskResultTask} from './native-runtime-continuation.js';
import {createNativePettingCleanup} from './native-petting-cleanup.js';

// GoalManager+68,51cd50..51cd9f. A jump within the same signed phase group
// preserves elapsed counters; UpdatePlan performs the normal resume transition.
export function createNativeGoalManagerPlanControl(world){
 function* jumpTask(manager,plan,phase){
  if(Math.trunc(phase/4)!==Math.trunc(plan.field38/4)){
   plan.field48=0;plan.field40=0;
  }
  plan.field38=phase;plan.field34=2;plan.field4c=-1;
  const table=manager.field0;
  if(table?.address===0x5bf1ec&&world.callNativePetManagerVirtual===undefined)
   return yield* createNativePettingCleanup(manager.field10,world).updatePlanTask(manager,plan);
  if(typeof world.callNativePetManagerVirtual!=='function')throw Error('Native plan jump requires callNativePetManagerVirtual.');
  const result=world.callNativePetManagerVirtual(manager,0x50,plan);
  if(result?.then)throw Error('Native plan jump requires synchronous callNativePetManagerVirtual.');
  return yield* resolveNativeTaskResultTask(result);
 }
 return{jump:(...args)=>runNativeSynchronousTask(jumpTask(...args)),jumpTask};
}
