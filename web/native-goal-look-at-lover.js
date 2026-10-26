import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {createNativePlanPickUpSprite} from './native-plan-pick-up-sprite.js';
// Goal52 lookAtLover, descriptor5be5ec, complete542450..5424d6.
export function createNativeGoalLookAtLover(world){
 const known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address),call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native look-at-lover goal requires ${n}.`);const r=world[n](...a);if(r?.then)throw Error(`Native look-at-lover goal requires synchronous ${n}.`);return r;};
 function execute(input,goal){
  const actor=known(input.execution.field0)?input:call('castNativeGoalCandidateOwnerToPet',input,0,0x649510,0x6477a0,1);goal.flag139=1;
  const peer=goal.field24,manager=peer.execution.field3d50,table=manager.field0,other=world.invokeNativeLookAtLoverGoalManagerVirtual===undefined?createNativePlanPickUpSprite(world).managerVirtual(actor,manager,table,0xc):call('invokeNativeLookAtLoverGoalManagerVirtual',actor,manager,table,0xc);
  if(other.field4===52){const otherRole=other.field28,role=goal.field28;if(otherRole===role)goal.field28=Number(otherRole===0);}
  const status=goal.field34,role=goal.field28;goal.field68=role;
  if(status===0){goal.flag138=1;goal.field44=48;}else if(status>2&&status<=4)goal.field34=5;
 }
 return{execute};
}
