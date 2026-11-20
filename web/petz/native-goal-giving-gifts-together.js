import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {createNativeGoalTugExecution} from './native-goal-tug-execution.js';
import {createNativeGoalPlaySpriteExecution} from './native-goal-play-sprite-execution.js';
// Goal30/table5be1f0,53e590..53e64a; no automatic locals/EH.
export function createNativeGoalGivingGiftsTogether(world){
 const call=(name,...args)=>{if(typeof world[name]!=='function')throw Error(`Native giving-gifts-together goal requires ${name}.`);const r=world[name](...args);if(r?.then)throw Error(`Native giving-gifts-together goal requires synchronous ${name}.`);return r;};
 const known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address);
 function execute(input,token){
  const actor=known(input.execution.field0)?input:call('castNativeGoalCandidateOwnerToPet',input,0,0x649510,0x6477a0,1),status=token.field34;
  token.flag139=1;
  if(status===4||status===3&&token.field3c!==0){token.field34=5;return;}
  if(status===3){const manager=createNativeGoalPlaySpriteExecution(world);manager.manager(actor,0xc).field34=0;token.field3c=1;manager.manager(actor,0x14);return;}
  if(status!==0)return;
  const phase=token.field3c;
  if(phase===1){const initiator=token.field28;token.field44=31;token.field68=initiator;return;}
  if(phase===0){const v=(slot,...args)=>{const table=actor.execution.field0;return world.invokeNativeGivingGiftsTogetherVirtual===undefined?createNativeGoalTugExecution(world).child(actor,table,slot,...args):call('invokeNativeGivingGiftsTogetherVirtual',actor,table,slot,...args);};v(0x3a0,-1,666);v(0x808,token,20,28,31);}
 }
 return{execute};
}
