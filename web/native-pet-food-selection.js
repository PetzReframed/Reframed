import {createNativePetCandidateSelection} from './native-pet-candidate-selection.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {createNativePetLocomotionVirtuals} from './native-pet-locomotion-virtuals.js';
//Pet+4e04fef80..4ff03f: two ordered candidate searches with a live hunger
//recheck only after an empty first result. +380 is a caller-cleaned varargs ABI.
export function createNativePetFoodSelection(world){
 const call=(name,...args)=>{if(typeof world[name]!=='function')throw Error(`Native food selection requires ${name}.`);const r=world[name](...args);if(r?.then)throw Error(`Native food selection requires synchronous ${name}.`);return r;};
 const known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address);
 function child(actor,table,slot,...args){if(world.invokeNativePetFoodSelectionVirtual!==undefined)return call('invokeNativePetFoodSelectionVirtual',actor,table,slot,...args);if(known(table)&&slot===0x380)return createNativePetCandidateSelection(world).select(...args);if(known(table)&&slot===0x72c)return createNativePetLocomotionVirtuals(world).invoke(actor,table,slot,...args);return call('invokeUnknownNativePetFoodSelectionVirtual',actor,table,slot,...args);}
 function select(actor){const hungry=child(actor,actor.execution.field0,0x72c,actor,1)<50,table=actor.execution.field0;let found=child(actor,table,0x380,actor,0,0,12,1,50,7,3,14,...(hungry?[7,3,6]:[]),-1);if(found!==null&&found!==0)return found;const hungryAgain=child(actor,actor.execution.field0,0x72c,actor,1)<50;return child(actor,actor.execution.field0,0x380,actor,1,0,12,1,50,7,3,14,...(hungryAgain?[7,3,6]:[]),2,3,33,-1);}
 function invoke(actor,table,slot,...args){if(known(table)&&slot===0x4e0)return select(actor);return call('invokeUnknownNativePetFoodSelectionVirtual',actor,table,slot,...args);}
 return{select,invoke};
}
