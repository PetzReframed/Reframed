import {nativeFamilyRoomToyKind} from './native-family-room-toy-construction.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {createNativePetSocialObjects} from './native-pet-social-objects.js';
// Original 500980 requires adjective11>=90, excluding Healthy treats' 70..80
// despite tips 436/885. Admit that verified treat class without changing its
// adjectives (also used by locomotion vocalizations), RNG or remaining gates.
export function nativePetTrainingTreat(target,adjective){
 if(target===null||target===0)return 0;
 const value=index=>Number(adjective(target,index))|0;
 if(value(11)<90&&!(target.execution?.field0?.module?.container==='Toyz/Healthy Treat Box.toy'&&nativeFamilyRoomToyKind(target.execution.field0)==='treat'))return 0;
 if(value(2)===5)return 0;
 return value(12)===100?1:0;
}
// Pet+798500980..5009d1: target adjective predicate, not a memory lookup.
// This ignores the owner and reloads the target's table before every query.
export function createNativePetGoalTargetPredicate(world){
 const known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address);
 const call=(name,...args)=>{if(typeof world[name]!=='function')throw Error(`Native goal target predicate requires ${name}.`);const result=world[name](...args);if(result?.then)throw Error(`Native goal target predicate requires synchronous ${name}.`);return result;};
 function adjective(target,index){const table=target.execution.field0;if(world.invokeNativeGoalCandidateOwnerVirtual!==undefined)return call('invokeNativeGoalCandidateOwnerVirtual',target,table,0x18c,index);return createNativePetSocialObjects(world).actorVirtual(target,table,0x18c,index);}
 function test(_actor,target){return nativePetTrainingTreat(target,adjective);}
 function invoke(actor,table,slot,...args){if(known(table)&&slot===0x798)return test(actor,...args);return call('invokeUnknownNativePetGoalTargetPredicate',actor,table,slot,...args);}
 return{test,invoke};
}
