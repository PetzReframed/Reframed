import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeAdjectivePredicate} from './native-adjective-predicate.js';
import {createNativePetPlaySelection} from './native-pet-play-selection.js';
import {createNativePetStartupWorldReferences} from './native-pet-startup-world-references.js';
import {NATIVE_REFERENCE_LINK_BASE_VTABLE} from './native-reference-link.js';
import {randomSample} from './goal-selection.js';
//870574200..57443a and874574440..5748c3. Original snapshot/query and chance order.
export function createNativePetSocialTargetSelection(world){
 const call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native social target selection requires ${n}.`);const r=world[n](...a);if(r?.then)throw Error(`Native social target selection requires synchronous ${n}.`);return r;},nil=x=>x===null||x===0,low=x=>(Number(x)&255)!==0,known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address),predicates=createNativeAdjectivePredicate(world),references=createNativePetStartupWorldReferences(world);
 function v(actor,slot,...args){const t=actor.execution.field0;if(world.invokeNativeGoalCandidateOwnerVirtual!==undefined)return call('invokeNativeGoalCandidateOwnerVirtual',actor,t,slot,...args);if(known(t)){if(slot===0x83c||slot===0x84c)return createNativePetPlaySelection(world).invoke(actor,t,slot,...args);if(slot===0x350)return references.shelfHere();if(slot===0x2b8)return((randomSample(()=>call('nextRandom'))>>2)%100)<args[0];}return call('invokeUnknownNativePetSocialTargetVirtual',actor,t,slot,...args);}
 function select(actor,slot){if(slot!==0x870&&slot!==0x874)throw Error('Native social target selection requires870 or874.');const heap=nativeRuntimeMemoryFor(actor);if(!heap)throw Error('Native social target selection requires shared actor.');const raw=heap.registerStackStorage(new Uint8Array(slot===0x870?68:176)),views=createNativeHeapRecordViews(heap,raw),active=[];
  const make=(offset,triples)=>{const p=predicates.construct(heap.bytes(raw,offset,52),0);active.push(p);for(const triple of triples)predicates.append(p,...triple);return p;},query=p=>v(actor,0x83c,p,0),retire=()=>{while(active.length)predicates.destroy(active.pop());};
  try{let result;
   if(slot===0x870){const target=query(make(16,[[8,0,100]]));let shelf=null;if(low(v(actor,0x350))){for(const n of[0,4,8,12])views.pointers.add(n);const ref=references.caseReference(views.record(0,16));shelf=ref.fieldc;const next=ref.field4;ref.field0=NATIVE_REFERENCE_LINK_BASE_VTABLE;if(next!==ref){next.field8=ref.field8;ref.field8.field4=ref.field4;ref.field8=ref;ref.field4=ref;}}result=nil(target)?shelf:nil(shelf)||low(v(actor,0x2b8,75))?target:shelf;}
   else{views.pointers.add(4);views.pointers.add(16);const stored=views.record(0,20);stored.field10=query(make(124,[[36,1,1],[8,2,99]]));stored.field4=query(make(72,[[2,0,11]]));let third=query(make(20,[[24,1,50],[8,2,99]]));let fallback=true;
    if(nil(third)||low(v(actor,0x2b8,50))){const first=stored.field10;if(!nil(first)){const second=stored.field4;result=nil(second)||low(v(actor,0x2b8,50))?first:second;fallback=false;}else{const second=stored.field4;if(!nil(second)){result=second;fallback=false;}}}
    if(fallback){if(nil(third)||!low(v(actor,0x2b8,75)))third=v(actor,0x84c);result=third;}
   }
   retire();heap.releaseStackStorage(raw);return result;
  }catch(error){if(Number.isInteger(error?.nativeCode)){retire();heap.releaseStackStorage(raw);}throw error;}
 }
 function invoke(actor,table,slot,...args){if(known(table)&&(slot===0x870||slot===0x874))return select(actor,slot);return call('invokeUnknownNativePetSocialTargetVirtual',actor,table,slot,...args);}
 return{select,invoke};
}
