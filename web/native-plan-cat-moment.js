import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {createNativeGoalManagerQueries} from './native-goal-manager-queries.js';
import {createNativePetGoalNotification} from './native-pet-goal-notification.js';
import {createNativeStackReset} from './native-stack-reset.js';
import {createNativePetState} from './native-pet-state.js';
import {createNativeGoalInsertion} from './native-goal-insertion.js';
import {createNativePettingCleanup} from './native-petting-cleanup.js';
//Plan12catMoment555b30..555bfa; owner6684f3f50..4f3f6a.
//The plan captures its ID before the phase0 callback and its completion
//target/table before the null accessor. Native signed phase%4 is retained.
export function createNativePlanCatMoment(world){
 const call=(n,...args)=>{if(typeof world[n]!=='function')throw Error(`Native cat-moment plan requires ${n}.`);const value=world[n](...args);if(value?.then)throw Error(`Native cat-moment plan requires synchronous ${n}.`);return value;};
 const known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address),empty=()=>('global66acf8'in world?world.global66acf8:world.getNativeCurrentPet!==undefined?call('getNativeCurrentPet'):call('getNativeNullSprite'));
 function ownerVirtual(actor,table,slot,...args){
  if(world.invokeNativeCatMomentPlanOwnerVirtual!==undefined)return call('invokeNativeCatMomentPlanOwnerVirtual',actor,table,slot,...args);
  if(world.callNativePetGoalOwnerVirtual!==undefined)return call('callNativePetGoalOwnerVirtual',actor,slot,...args);
  if(known(table)){
   if(slot===0x668){const captured=actor.execution.field0;ownerVirtual(actor,captured,0x84,0,5);return createNativePetState(actor,world).newState(51);}
   if(slot===0x84)return world.resetStack===undefined?createNativeStackReset(actor,world).resetStack(...args):call('resetStack',actor,...args);
   if(slot===0x8a8)return createNativePetGoalNotification(world).invoke(actor,table,slot,...args);
   if(slot===0x2e0)return createNativeGoalInsertion(actor,world).interruptGoal(actor);
  }
  return call('invokeUnknownNativeCatMomentPlanOwnerVirtual',actor,table,slot,...args);
 }
 function managerVirtual(actor,manager,table,slot,...args){
  if(world.invokeNativeCatMomentPlanManagerVirtual!==undefined)return call('invokeNativeCatMomentPlanManagerVirtual',manager,table,slot,...args);
  if(world.callNativePetManagerVirtual!==undefined)return call('callNativePetManagerVirtual',manager,slot,...args);
  if(table?.address===0x5bf1ec){
   if(slot===0xc)return createNativeGoalManagerQueries(world).invoke(manager,table,slot,...args);
   //51bb30: publish the embedded plan status, then dispatch the live manager table.
   if(slot===0x5c){manager.field14[0].field74=args[0];return managerVirtual(actor,manager,manager.field0,0x14);}
   if(slot===0x50)return createNativePettingCleanup(actor,world).updatePlan(manager,...args);
   if(slot===0x54||slot===0x58){const owner=manager.field10;ownerVirtual(owner,owner.execution.field0,0x2e0);manager.field14[0].field34=slot===0x54?3:4;return managerVirtual(actor,manager,manager.field0,0x14);}
   if(slot===0x14)return createNativePettingCleanup(actor,world).updateGoals(manager);
  }
  return call('invokeUnknownNativeCatMomentPlanManagerVirtual',manager,table,slot,...args);
 }
 function execute(owner,plan){
  const actor=known(owner?.execution?.field0)?owner:call('castNativeGoalCandidateOwnerToPet',owner,0,0x649510,0x6477a0,1),state=plan.field34,id=plan.field4;if(state===0)plan.field34=1;
  const phase=plan.field38;if(phase===4){const manager=actor.execution.field3d50,goal=managerVirtual(actor,manager,manager.field0,0xc),target=goal.field14,table=actor.execution.field0,other=empty();ownerVirtual(actor,table,0x8a8,target,other,1,0);const live=actor.execution.field3d50;managerVirtual(actor,live,live.field0,0x54);return;}
  if(phase===0)ownerVirtual(actor,actor.execution.field0,0x668);
  if(id!==plan.field4)return;const remainder=plan.field38%4;if(remainder===2){plan.field34=5;const manager=actor.execution.field3d50;managerVirtual(actor,manager,manager.field0,0x50,plan);}else if(remainder===3){const manager=actor.execution.field3d50;managerVirtual(actor,manager,manager.field0,0x58);}
 }
 return{execute,ownerVirtual,managerVirtual};
}
