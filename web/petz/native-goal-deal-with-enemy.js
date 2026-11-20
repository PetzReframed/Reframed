import {runNativeSynchronousTask,resolveNativeTaskResultTask} from './native-runtime-continuation.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {createNativeGoalTugExecution} from './native-goal-tug-execution.js';
import {randomSample} from './goal-selection.js';
// Goal20/table5be2b8,53b6b0..53b730.
// 490bc0(1,3) samples the current RNG even when the coordinator will finish.
export function createNativeGoalDealWithEnemy(world){
 const call=(name,...args)=>{if(typeof world[name]!=='function')throw Error(`Native deal-with-enemy goal requires ${name}.`);const r=world[name](...args);if(r?.then)throw Error(`Native deal-with-enemy goal requires synchronous ${name}.`);return r;};
 const known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address);
 function* executeTask(input,token){
  const actor=known(input.execution.field0)?input:call('castNativeGoalCandidateOwnerToPet',input,0,0x649510,0x6477a0,1);
  token.flag139=1;
  const index=(randomSample(()=>call('nextRandom'))>>2)%3,first=[319,315,317][index],table=actor.execution.field0;
  if(world.invokeNativeDealWithEnemyVirtual!==undefined)yield* resolveNativeTaskResultTask(call('invokeNativeDealWithEnemyVirtual',actor,table,0x804,token,first,first+1,50));
  else yield* createNativeGoalTugExecution(world).childTask(actor,table,0x804,token,first,first+1,50);
 }
 return{execute:(...args)=>runNativeSynchronousTask(executeTask(...args)),executeTask};
}
