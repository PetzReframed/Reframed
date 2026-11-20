import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeAdjectivePredicate} from './native-adjective-predicate.js';
import {createNativePetPlaySelection} from './native-pet-play-selection.js';
import {createNativePetStartupWorldReferences} from './native-pet-startup-world-references.js';
import {NATIVE_REFERENCE_LINK_BASE_VTABLE} from './native-reference-link.js';
import {randomSample} from './goal-selection.js';
//Pet+86c574000..5741f4. Capture the case pointer before unlinking its temporary.
export function createNativePetSharpenTarget(world){
 const call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native sharpen target requires ${n}.`);const r=world[n](...a);if(r?.then)throw Error(`Native sharpen target requires synchronous ${n}.`);return r;},nil=x=>x===null||x===0,known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address),predicates=createNativeAdjectivePredicate(world),references=createNativePetStartupWorldReferences(world);
 function v(actor,slot,...args){const t=actor.execution.field0;if(world.invokeNativeGoalCandidateOwnerVirtual!==undefined)return call('invokeNativeGoalCandidateOwnerVirtual',actor,t,slot,...args);if(known(t)){if(slot===0x83c)return createNativePetPlaySelection(world).invoke(actor,t,slot,...args);if(slot===0x350)return references.shelfHere();}return call('invokeUnknownNativePetSharpenTargetVirtual',actor,t,slot,...args);}
 function select(actor){const heap=nativeRuntimeMemoryFor(actor);if(!heap)throw Error('Native sharpen target requires shared actor.');const raw=heap.registerStackStorage(new Uint8Array(72)),views=createNativeHeapRecordViews(heap,raw);for(const n of[4,8,12,16])views.pointers.add(n);let predicate=null;
  try{predicate=predicates.construct(heap.bytes(raw,20,52),0);const threshold=((randomSample(()=>call('nextRandom'))>>2)%2)===0?50:90;predicates.append(predicate,35,1,threshold);let result=v(actor,0x83c,predicate,0);
   if(nil(result)){result=null;if(Number(v(actor,0x350))&255){const reference=references.caseReference(views.record(4,16));result=reference.fieldc;const next=reference.field4;reference.field0=NATIVE_REFERENCE_LINK_BASE_VTABLE;if(next!==reference){next.field8=reference.field8;reference.field8.field4=reference.field4;reference.field8=reference;reference.field4=reference;}}}
   const retiring=predicate;predicate=null;predicates.destroy(retiring);heap.releaseStackStorage(raw);return result;
  }catch(error){if(Number.isInteger(error?.nativeCode)){if(predicate)predicates.destroy(predicate);heap.releaseStackStorage(raw);}throw error;}
 }
 function invoke(actor,table,slot,...args){if(known(table)&&slot===0x86c)return select(actor);return call('invokeUnknownNativePetSharpenTargetVirtual',actor,table,slot,...args);}
 return{select,invoke};
}
