import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {createNativePlanPickUpSprite} from './native-plan-pick-up-sprite.js';
// Goal80 runawayFlirt, descriptor5be81c, complete549120..5491a5.
// self: the registry index the partner's current goal is compared with, 80 here. Behavior Options' Play Chase With Buddy
// (port addition, native-affinity-goals.js) runs this Execute with its own index.
export function createNativeGoalRunawayFlirt(world,{self=80}={}){
 const known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address),call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native runaway flirt requires ${n}.`);const r=world[n](...a);if(r?.then)throw Error(`Native runaway flirt requires synchronous ${n}.`);return r;};
 function execute(input,goal){
  const actor=known(input.execution.field0)?input:call('castNativeGoalCandidateOwnerToPet',input,0,0x649510,0x6477a0,1),status=goal.field34;goal.flag139=1;
  if(status===3||status===4){goal.field34=5;return;}if(status!==0)return;
  goal.flag138=1;goal.field44=75;const peer=goal.field24,manager=peer.execution.field3d50,table=manager.field0;
  const other=world.invokeNativeRunawayFlirtManagerVirtual===undefined?createNativePlanPickUpSprite(world).managerVirtual(actor,manager,table,0xc):call('invokeNativeRunawayFlirtManagerVirtual',actor,manager,table,0xc);
  if(other.field4===self){const otherRole=other.field28,role=goal.field28;if(otherRole===role)goal.field28=Number(otherRole===0);}
  goal.field68=goal.field28;
 }
 return{execute};
}
