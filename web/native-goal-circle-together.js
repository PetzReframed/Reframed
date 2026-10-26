import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {createNativePetStateVirtuals} from './native-pet-state-virtuals.js';
import {randomSample} from './goal-selection.js';
// Goal16/table5be308, complete53ad80..53ae0c. No automatic storage.
export function createNativeGoalCircleTogether(world){
 const call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native circle-together goal requires ${n}.`);const r=world[n](...a);if(r?.then)throw Error(`Native circle-together goal requires synchronous ${n}.`);return r;};
 function execute(input,goal){
  const table=input.execution.field0,actor=isNativeBreedVtable(table)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(table?.address)?input:call('castNativeGoalCandidateOwnerToPet',input,0,0x649510,0x6477a0,1),status=goal.field34;goal.flag139=1;
  if(status>2&&status<=4){goal.field34=5;return;}if(status!==0)return;
  const root=actor.execution.field0;if(world.invokeNativeCircleTogetherGoalVirtual===undefined)createNativePetStateVirtuals(world).invoke(actor,root,0x3cc);else call('invokeNativeCircleTogetherGoalVirtual',actor,root,0x3cc);
  const role=goal.field28;goal.flag138=0;goal.field68=role;let count=goal.field2c;goal.field44=17;
  if(count===-1)count=((randomSample(()=>call('nextRandom'))>>2)%5)+8;
  const mode=goal.field30;goal.field6c=count;goal.field70=mode;goal.field98=0;
 }
 return{execute};
}
