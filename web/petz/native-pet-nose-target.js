import {createNativePetObjectSelection} from './native-pet-object-selection.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeAdjectivePredicate} from './native-adjective-predicate.js';
// Pet+85c573100..5733e3 retains the restrictive predicate during its fallback.
export function createNativePetNoseTarget(world){
 const call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native nose target requires ${n}.`);const r=world[n](...a);if(r?.then)throw Error(`Native nose target requires synchronous ${n}.`);return r;},nil=x=>x===null||x===0;
 const known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address),predicates=createNativeAdjectivePredicate(world);
 function select(actor){const heap=nativeRuntimeMemoryFor(actor),bytes=call('getNativePetNoseTargetStackBytes',112);if(!heap||!(bytes instanceof Uint8Array)||bytes.length!==112)throw Error('Native nose target requires112-byte shared scratch.');const raw=heap.registerStackStorage(bytes),words=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength),active=[];
  const retire=()=>{while(active.length)predicates.destroy(active.pop());};
  const query=p=>world.invokeNativeGoalCandidateOwnerVirtual!==undefined?call('invokeNativeGoalCandidateOwnerVirtual',actor,actor.execution.field0,0x840,p,0):createNativePetObjectSelection(world).invoke(actor,actor.execution.field0,0x840,p,0);
  try{const first=predicates.construct(heap.bytes(raw,8,52),0);active.push(first);words.setInt32(0,40,true);predicates.append(first,8,2,words.getInt32(0,true));let result=query(first);
   if(nil(result)){const second=predicates.construct(heap.bytes(raw,60,52),0);active.push(second);words.setInt32(4,80,true);words.setInt32(0,2,true);predicates.append(second,8,words.getInt32(0,true),words.getInt32(4,true));result=query(second);}
   retire();heap.releaseStackStorage(raw);return result;
  }catch(error){if(Number.isInteger(error?.nativeCode)){retire();heap.releaseStackStorage(raw);}throw error;}
 }
 function invoke(actor,table,slot,...args){if(known(table)&&slot===0x85c)return select(actor);return call('invokeUnknownNativePetNoseTargetVirtual',actor,table,slot,...args);}
 return{select,invoke};
}
