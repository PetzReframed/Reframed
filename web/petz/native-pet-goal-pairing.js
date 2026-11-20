import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {createNativePetLocomotionVirtuals} from './native-pet-locomotion-virtuals.js';
// Pet+92057f9b0 and+818551e60. The latter reads only configDWORD8 and
// the low byte of argument9; the other eight configuration DWORDs are unused.
export function createNativePetGoalPairing(world){
 const known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address);
 const call=(name,...args)=>{if(typeof world[name]!=='function')throw Error(`Native goal pairing requires ${name}.`);const value=world[name](...args);if(value?.then)throw Error(`Native goal pairing requires synchronous ${name}.`);return value;};
 function age(actor,target){const table=actor.execution.field0;if(world.invokeNativeGoalCandidateOwnerVirtual!==undefined)return call('invokeNativeGoalCandidateOwnerVirtual',actor,table,0x72c,target,8);return createNativePetLocomotionVirtuals(world).invoke(actor,table,0x72c,target,8);}
 function paired(actor,target){if(age(actor,actor)<50)return 0;return age(actor,target)<=30?1:0;}
 function config(...args){const rule=args[8];if(rule===1)return true;return (Number(args[9])&255)!==0?rule!==0:rule!==2;}
 function invoke(actor,table,slot,...args){if(known(table)){if(slot===0x920)return paired(actor,...args);if(slot===0x818)return config(...args);}return call('invokeUnknownNativePetGoalPairing',actor,table,slot,...args);}
 return{invoke,paired,config};
}
