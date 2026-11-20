import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeAdjectivePredicate} from './native-adjective-predicate.js';
import {createNativePetPlaySelection} from './native-pet-play-selection.js';
//8785748d0..574bb3 and87c574bc0..574e9b: preferred predicate then fallback.
export function createNativePetTossTugTargets(world){
 const nil=x=>x===null||x===0,known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address),call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native pet toss/tug targets requires ${n}.`);const r=world[n](...a);if(r?.then)throw Error(`Native pet toss/tug targets requires synchronous ${n}.`);return r;},predicates=createNativeAdjectivePredicate(world);
 function query(actor,predicate){const t=actor.execution.field0;if(world.invokeNativeGoalCandidateOwnerVirtual!==undefined)return call('invokeNativeGoalCandidateOwnerVirtual',actor,t,0x83c,predicate,0);return createNativePetPlaySelection(world).invoke(actor,t,0x83c,predicate,0);}
 function select(actor,slot){if(slot!==0x878&&slot!==0x87c)throw Error('Native pet toss/tug targets requires878 or87c.');const heap=nativeRuntimeMemoryFor(actor);if(!heap)throw Error('Native pet toss/tug targets requires shared actor.');const raw=heap.registerStackStorage(new Uint8Array(112)),active=[];
 const make=(offset,triple)=>{const p=predicates.construct(heap.bytes(raw,offset,52),0);active.push(p);predicates.append(p,...triple);return p;},retire=()=>{while(active.length)predicates.destroy(active.pop());};
 try{const toss=slot===0x878;let result=query(actor,make(8,toss?[8,2,40]:[2,0,35]));if(nil(result))result=query(actor,make(60,toss?[8,2,80]:[2,0,29]));retire();heap.releaseStackStorage(raw);return result;}catch(e){if(Number.isInteger(e?.nativeCode)){retire();heap.releaseStackStorage(raw);}throw e;}}
 function invoke(actor,table,slot,...args){if(known(table)&&(slot===0x878||slot===0x87c))return select(actor,slot,...args);return call('invokeUnknownNativePetTossTugTargetVirtual',actor,table,slot,...args);}
 return{select,invoke};
}
