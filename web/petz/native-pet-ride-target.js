import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeAdjectivePredicate} from './native-adjective-predicate.js';
import {createNativePetPlaySelection} from './native-pet-play-selection.js';
import {randomSample} from './goal-selection.js';
// Pet+868573e30..573ff2.490a00 chooses50 OR90 from shifted CRT parity.
export function createNativePetRideTarget(world){
 const call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native ride target requires ${n}.`);const r=world[n](...a);if(r?.then)throw Error(`Native ride target requires synchronous ${n}.`);return r;},known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address),predicates=createNativeAdjectivePredicate(world);
 function select(actor){const heap=nativeRuntimeMemoryFor(actor);if(!heap)throw Error('Native ride target requires shared actor.');const raw=heap.registerStackStorage(new Uint8Array(52));let predicate=null;
  try{predicate=predicates.construct(heap.bytes(raw),0);const threshold=((randomSample(()=>call('nextRandom'))>>2)%2)===0?50:90;predicates.append(predicate,35,1,threshold);const table=actor.execution.field0,result=world.invokeNativeGoalCandidateOwnerVirtual===undefined?createNativePetPlaySelection(world).invoke(actor,table,0x83c,predicate,0):call('invokeNativeGoalCandidateOwnerVirtual',actor,table,0x83c,predicate,0);const retiring=predicate;predicate=null;predicates.destroy(retiring);heap.releaseStackStorage(raw);return result;}
  catch(error){if(Number.isInteger(error?.nativeCode)){if(predicate)predicates.destroy(predicate);heap.releaseStackStorage(raw);}throw error;}
 }
 function invoke(actor,table,slot,...args){if(known(table)&&slot===0x868)return select(actor);return call('invokeUnknownNativePetRideTargetVirtual',actor,table,slot,...args);}
 return{select,invoke};
}
