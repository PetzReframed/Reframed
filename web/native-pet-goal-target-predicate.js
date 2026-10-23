import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {createNativePetSocialObjects} from './native-pet-social-objects.js';
// Pet+798500980..5009d1: target adjective predicate, not a memory lookup.
// This ignores the owner and reloads the target's table before every query.
export function createNativePetGoalTargetPredicate(world){
 const known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address);
 const call=(name,...args)=>{if(typeof world[name]!=='function')throw Error(`Native goal target predicate requires ${name}.`);const result=world[name](...args);if(result?.then)throw Error(`Native goal target predicate requires synchronous ${name}.`);return result;};
 function adjective(target,index){const table=target.execution.field0;if(world.invokeNativeGoalCandidateOwnerVirtual!==undefined)return call('invokeNativeGoalCandidateOwnerVirtual',target,table,0x18c,index);return createNativePetSocialObjects(world).actorVirtual(target,table,0x18c,index);}
 function test(_actor,target){if(target===null||target===0)return 0;if(adjective(target,11)<90)return 0;if(adjective(target,2)===5)return 0;return adjective(target,12)===100?1:0;}
 function invoke(actor,table,slot,...args){if(known(table)&&slot===0x798)return test(actor,...args);return call('invokeUnknownNativePetGoalTargetPredicate',actor,table,slot,...args);}
 return{test,invoke};
}
