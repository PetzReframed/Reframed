import {runNativeSynchronousTask,resolveNativeTaskResultTask} from './native-runtime-continuation.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {createNativeGoalTugExecution} from './native-goal-tug-execution.js';
import {randomSample} from './goal-selection.js';
// Goal44/table5be54c,540f20..540fbc; five-entry table540fbc..540fd0.
// 490bc0(1,5) samples the current RNG even when the coordinator will finish.
export function createNativeGoalIdleWithPet(world){
 const call=(name,...args)=>{if(typeof world[name]!=='function')throw Error(`Native idle-with-pet goal requires ${name}.`);const r=world[name](...args);if(r?.then)throw Error(`Native idle-with-pet goal requires synchronous ${name}.`);return r;};
 const known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address);
 function* executeTask(input,token){
  const actor=known(input.execution.field0)?input:call('castNativeGoalCandidateOwnerToPet',input,0,0x649510,0x6477a0,1);
  token.flag139=1;
  const index=(randomSample(()=>call('nextRandom'))>>2)%5,first=[311,313,321,323,339][index],table=actor.execution.field0;
  if(world.invokeNativeIdleWithPetVirtual!==undefined)yield* resolveNativeTaskResultTask(call('invokeNativeIdleWithPetVirtual',actor,table,0x804,token,first,first+1,20));
  else yield* createNativeGoalTugExecution(world).childTask(actor,table,0x804,token,first,first+1,20);
 }
 return{execute:(...args)=>runNativeSynchronousTask(executeTask(...args)),executeTask};
}
