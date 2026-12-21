import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {canShortenHolderQuery,createNativePetAreaExit} from './native-pet-area-exit.js';
import {createNativePettingCleanup,createNativeGoalTokens} from './native-petting-cleanup.js';
import {createNativePetEmotions} from './native-pet-emotions.js';
import {createNativeReferenceLink} from './native-reference-link.js';
// Pet+50851f000..51f0cb takes two DWORD arguments, but never reads the
// second (callers preserve their combined pointer-high/id-low word).
// GoalManager+3051bf60..51bfdf restarts after deletion and bounds deletions
// by the original >10 guard; all count/backing/table reloads remain live.
export function createNativePetTargetRemoval(world){
 const known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address),nil=x=>x===null||x===0;
 const call=(n,...args)=>{if(typeof world[n]!=='function')throw Error(`Native pet target removal requires ${n}.`);const r=world[n](...args);if(r?.then)throw Error(`Native pet target removal requires synchronous ${n}.`);return r;};
 function actorVirtual(a,t,s,...args){if(world.invokeNativePetTargetRemovalVirtual!==undefined)return call('invokeNativePetTargetRemovalVirtual',a,t,s,...args);return createNativePetAreaExit(world).invoke(a,a,t,s,...args);}
 function managerVirtual(actor,m,t,s,...args){if(world.invokeNativeTargetRemovalManagerVirtual!==undefined)return call('invokeNativeTargetRemovalManagerVirtual',actor,m,t,s,...args);if(t?.address===0x5bf1ec){if(s===0x30)return removeGoals(m,...args);if(s===0x24)return createNativePettingCleanup(actor,world).deleteGoal(m,...args,(receiver,slot,...a)=>managerVirtual(actor,receiver,receiver.field0,slot,...a));if(s===0x20)return createNativePettingCleanup(actor,world).copyGoal(m,...args);if(s===0x1c)return createNativeGoalTokens(actor,world).initializeGoal(m.field14[args[0]]);}
  if(t?.address===0x5be078&&s===0x24)return createNativePetEmotions(actor,world).removeEmotionsFor(m,...args);
  return call('invokeUnknownNativeTargetRemovalManagerVirtual',actor,m,t,s,...args);
 }
 function removeGoals(manager,target,force){if(nil(target))return;const empty='global66acf8'in world?world.global66acf8:call('getNativeNullSprite');if(target===empty)return;const owner=manager.field10,table=owner.execution.field0;
  if(force===1&&known(table)&&canShortenHolderQuery(world,owner)){
   // An empty result and a nonempty one issue different pointer tokens.
   // Keep the original frame and first match even when the answer is unused.
   createNativePetAreaExit(world).holder(owner,owner,true);
  }else if((Number(actorVirtual(owner,table,0x358,owner))&255)&&!(Number(force)&255))return;
  let deleted=0,index=0;
  if(manager.field18<=0)return;
  do{const row=manager.field14[index];if(row.field4===-1||deleted>10)return;if(row.field8.fieldc===target||row.field18.fieldc===target||row.field40.field8.fieldc===target||row.field40.field18.fieldc===target){managerVirtual(owner,manager,manager.field0,0x24,index,0);index=-1;deleted++;}index++;}while(index<manager.field18);
 }
 function clear(ref){if(!nil(ref.fieldc)){createNativeReferenceLink(world).detach(ref);ref.fieldc=null;}}
 function remove(actor,target,ignoredCombinedId){const s=actor.execution;let manager=s.field3d50;managerVirtual(actor,manager,manager.field0,0x30,target,1);manager=s.field3d54;managerVirtual(actor,manager,manager.field0,0x24,target);
  if(s.field48dc===target){clear(s.field48d0);actorVirtual(actor,s.field0,0x600);}
  if(s.field48cc===target)actorVirtual(actor,s.field0,0x600);
  if(s.field3384===target)actorVirtual(actor,s.field0,0x3ac);
  if(s.field3f34===target)clear(s.field3f28);
 }
 function invoke(a,t,s,...args){if(known(t)&&s===0x508)return remove(a,...args);return call('invokeUnknownNativePetTargetRemovalVirtual',a,t,s,...args);}
 return{invoke,remove,removeGoals,managerVirtual};
}
