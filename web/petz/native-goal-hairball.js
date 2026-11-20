import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {createNativeScriptSpriteAttachment} from './native-script-sprite-attachment.js';
// Goal40/table5be4fc: GoalHairball5401e0..54023f. No automatic locals/EH.
export function createNativeGoalHairball(world){
 const call=(name,...args)=>{if(typeof world[name]!=='function')throw Error(`Native hairball goal requires ${name}.`);const r=world[name](...args);if(r?.then)throw Error(`Native hairball goal requires synchronous ${name}.`);return r;};
 const known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address);
 function execute(input,token){
  const actor=known(input.execution.field0)?input:call('castNativeGoalCandidateOwnerToPet',input,0,0x649510,0x6477a0,1),status=token.field34;
  token.flag139=0;
  if(status===0){const table=actor.execution.field0;if(world.invokeNativeHairballGoalVirtual!==undefined)call('invokeNativeHairballGoalVirtual',actor,table,0x3a0,-1,666);else createNativeScriptSpriteAttachment(world).invoke(actor,table,0x3a0,-1,666);token.field44=37;}
  else if(status>2&&status<=4)token.field34=5;
 }
 return{execute};
}
