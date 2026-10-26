import {runNativeSynchronousTask,resolveNativeTaskResultTask} from './native-runtime-continuation.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {createNativeGoalTugExecution} from './native-goal-tug-execution.js';

// Complete fixed Pet+804 wrappers: BondWithBuddy537a60..537aa0,
// LickNoses542230..542270, LoveEyes542530..542570,
// Showoff54a5b0..54a5e9, SniffPet54bf90..54bfd0. No RNG or scratch.
export const NATIVE_PAIRED_GOAL_ACTIONS=Object.freeze({
 6:Object.freeze({table:0x5be3d0,first:362,second:363,chance:20,continuing:true}),
 49:Object.freeze({table:0x5be5b0,first:309,second:310,chance:0,continuing:true}),
 53:Object.freeze({table:0x5be600,first:329,second:330,chance:20,continuing:true}),
 84:Object.freeze({table:0x5be86c,first:333,second:334,chance:20,continuing:false}),
 89:Object.freeze({table:0x5be8d0,first:331,second:332,chance:0,continuing:true}),
});
export function createNativeGoalPairedActions(world){
 const call=(name,...args)=>{if(typeof world[name]!=='function')throw Error(`Native paired goal requires ${name}.`);const value=world[name](...args);if(value?.then)throw Error(`Native paired goal requires synchronous ${name}.`);return value;};
 const known=table=>isNativeBreedVtable(table)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(table?.address);
 function* executeTask(input,token,id){
  const action=NATIVE_PAIRED_GOAL_ACTIONS[id];if(!action)throw Error(`Unknown native fixed paired goal ${id}.`);
  const actor=known(input.execution.field0)?input:call('castNativeGoalCandidateOwnerToPet',input,0,0x649510,0x6477a0,1);
  // Showoff captures its table without storing flag139. The other four
  // wrappers publish that flag before loading the owner's current table.
  if(action.continuing)token.flag139=1;
  const table=actor.execution.field0;
  if(world.invokeNativePairedGoalVirtual!==undefined)yield* resolveNativeTaskResultTask(call('invokeNativePairedGoalVirtual',actor,table,0x804,token,action.first,action.second,action.chance));
  else yield* createNativeGoalTugExecution(world).childTask(actor,table,0x804,token,action.first,action.second,action.chance);
 }
 return{execute:(...args)=>runNativeSynchronousTask(executeTask(...args)),executeTask};
}
