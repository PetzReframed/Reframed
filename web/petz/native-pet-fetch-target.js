import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeAdjectivePredicate} from './native-adjective-predicate.js';
import {createNativePetPlaySelection} from './native-pet-play-selection.js';
import {randomSample} from './goal-selection.js';
//Pet+8645736c0..573e28. The third stored candidate is reloaded after cleanup.
export function createNativePetFetchTarget(world){
 const call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native fetch target requires ${n}.`);const r=world[n](...a);if(r?.then)throw Error(`Native fetch target requires synchronous ${n}.`);return r;},nil=x=>x===null||x===0,low=x=>(Number(x)&255)!==0,known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address),predicates=createNativeAdjectivePredicate(world);
 function v(actor,slot,...args){const t=actor.execution.field0;if(world.invokeNativeGoalCandidateOwnerVirtual!==undefined)return call('invokeNativeGoalCandidateOwnerVirtual',actor,t,slot,...args);if(known(t)){if(slot===0x83c)return createNativePetPlaySelection(world).invoke(actor,t,slot,...args);if(slot===0x2b8)return((randomSample(()=>call('nextRandom'))>>2)%100)<args[0];}return call('invokeUnknownNativePetFetchTargetVirtual',actor,t,slot,...args);}
 function select(actor){const heap=nativeRuntimeMemoryFor(actor);if(!heap)throw Error('Native fetch target requires shared actor.');const raw=heap.registerStackStorage(new Uint8Array(284)),views=createNativeHeapRecordViews(heap,raw);views.pointers.add(0);views.pointers.add(4);const stored=views.record(0,8),active=[];
  const make=(offset,triples)=>{const p=predicates.construct(heap.bytes(raw,offset,52),0);active.push(p);for(const triple of triples)predicates.append(p,...triple);return p;},query=p=>v(actor,0x83c,p,0),retire=()=>{while(active.length)predicates.destroy(active.pop());};
  try{let result,readThirdAfterCleanup=false;
   if(low(v(actor,0x2b8,25)))result=query(make(180,[[8,2,99]]));
   else{const first=query(make(72,[[2,0,29]]));stored.field4=query(make(20,[[2,0,1]]));stored.field0=query(make(124,[[2,0,34]]));
    if((!nil(first)||!nil(stored.field4)||!nil(stored.field0))&&low(v(actor,0x2b8,75))){
     if(!nil(first)&&low(v(actor,0x2b8,30)))result=first;
     else{const second=stored.field4;if(!nil(second)&&low(v(actor,0x2b8,30)))result=second;else if(!nil(stored.field0)&&low(v(actor,0x2b8,30)))readThirdAfterCleanup=true;else if(!nil(first))result=first;else if(!nil(second))result=second;else readThirdAfterCleanup=true;}
    }else result=query(make(232,[[8,2,99],[15,2,0],[16,2,0],[18,2,0],[30,2,0]]));
   }
   retire();if(readThirdAfterCleanup)result=stored.field0;heap.releaseStackStorage(raw);return result;
  }catch(error){if(Number.isInteger(error?.nativeCode)){retire();heap.releaseStackStorage(raw);}throw error;}
 }
 function invoke(actor,table,slot,...args){if(known(table)&&slot===0x864)return select(actor);return call('invokeUnknownNativePetFetchTargetVirtual',actor,table,slot,...args);}
 return{select,invoke};
}
