import {createNativeReferenceCandidateFilter} from './native-reference-candidate-filter.js';
import {createNativeGoalTargetTypes} from './native-goal-target-types.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeSocialCandidateQuery} from './native-social-candidate-query.js';
import {createNativeReferenceLink} from './native-reference-link.js';
import {createNativePersonalityStartup} from './native-personality-startup.js';
//964581040..5811f6 and968581200..5813aa construct an owning temporary.
//They resize/assign the caller only after at least one predicate rejects.
export function createNativePetPlayTargets(world){
 const call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native play targets requires ${n}.`);const r=world[n](...a);if(r?.then)throw Error(`Native play targets requires synchronous ${n}.`);return r;};
 const nil=x=>x===null||x===0,known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address),rows=createNativeSocialCandidateQuery(world),links=createNativeReferenceLink(world);
 function filter(actor,input,slot){
  const heap=nativeRuntimeMemoryFor(actor),size=slot===0x964?24:20,bytes=call('getNativePetPlayTargetsStackBytes',size);if(!heap||!(bytes instanceof Uint8Array)||bytes.length!==size)throw Error('Native play targets requires shared automatic storage.');
  const raw=heap.registerStackStorage(bytes),views=createNativeHeapRecordViews(heap,raw),offset=slot===0x964?12:8;views.pointers.add(offset);const temporary=views.record(offset,12);let ready=false;
  const cleanup=()=>{ready=false;rows.destroyRows(temporary.field0,temporary.field4);if(!nil(temporary.field0))call('freeNativePetConstruction',temporary.field0);};
  try{
   temporary.field0=null;temporary.field4=0;temporary.field8=0;const storage=call('allocateNativePetConstruction',1);if(nil(storage)){const e=call('getRawMemoryErrorState');e.parameter='0';e.code=1;call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);throw Object.assign(Error('Native play targets allocation failure.'),{nativeCode:e.code});}temporary.field0=storage;heap.bytes(storage).fill(0);ready=true;let rejected=false;
   for(let i=0;i<input.field4;i++){
    let keep;if(slot===0x964){const personality=actor.execution.field3d44,reference=rows.refAt(input.field0,i);keep=world.knowsNativePlayTarget5300d0===undefined?createNativePersonalityStartup(world).knows(personality,reference):call('knowsNativePlayTarget5300d0',personality,reference);keep=(Number(keep)&255)!==0;}
    else{const target=rows.refAt(input.field0,i).fieldc;keep=!(Number(world.invokeNativeGoalCandidateOwnerVirtual===undefined?createNativeGoalTargetTypes(world).invoke(target,target.execution.field0,0x260):call('invokeNativeGoalCandidateOwnerVirtual',target,target.execution.field0,0x260))&255);}
    if(keep){const source=rows.refAt(input.field0,i),destination=rows.appendNull(temporary);links.assign(destination,source.fieldc);}else rejected=true;
   }
   if(rejected){if(world.resizeNativeReferenceCandidates4ca810===undefined)createNativeReferenceCandidateFilter(world).resize(input,temporary.field4);else call('resizeNativeReferenceCandidates4ca810',input,temporary.field4);const source=temporary.field0,destination=input.field0,count=input.field4;for(let i=0;i<count;i++)links.assign(rows.refAt(destination,i),rows.refAt(source,i).fieldc);}
   const result=input.field4;cleanup();heap.releaseStackStorage(raw);return result;
  }catch(error){if(Number.isInteger(error?.nativeCode)){if(ready)cleanup();heap.releaseStackStorage(raw);}throw error;}
 }
 function invoke(actor,table,slot,...args){if(known(table)&&(slot===0x964||slot===0x968))return filter(actor,args[0],slot);return call('invokeUnknownNativePlayTargetVirtual',actor,table,slot,...args);}
 return{invoke,filter};
}
