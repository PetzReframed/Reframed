import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeAdjectivePredicate} from './native-adjective-predicate.js';
import {createNativePetPlaySelection} from './native-pet-play-selection.js';
import {createNativePetGoalPause} from './native-pet-goal-pause.js';
// Pet+8485723a0..57256f: two conjunctive adjective tests, then actual83c.
// Three owned DWORD vectors are destroyed after capturing the borrowed target.
export function createNativePetChewSelection(world){
 const nil=x=>x===null||x===0,known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address);
 const call=(n,...args)=>{if(typeof world[n]!=='function')throw Error(`Native chew selection requires ${n}.`);const r=world[n](...args);if(r?.then)throw Error(`Native chew selection requires synchronous ${n}.`);return r;};
 function child(actor,slot,...args){const t=actor.execution.field0;if(world.invokeNativeGoalCandidateOwnerVirtual!==undefined)return call('invokeNativeGoalCandidateOwnerVirtual',actor,t,slot,...args);if(known(t)){if(slot===0x2b8)return createNativePetGoalPause(world).child(actor,t,slot,...args);if(slot===0x83c)return createNativePetPlaySelection(world).invoke(actor,t,slot,...args);}return call('invokeUnknownNativePetChewSelectionVirtual',actor,t,slot,...args);}
 function append(predicate,offset,value){const key=n=>'field'+(offset+n).toString(16),heap=nativeRuntimeMemoryFor(predicate),word=(p,i)=>{const b=heap.bytes(p,i*4,4);return new DataView(b.buffer,b.byteOffset,4);},wanted=(predicate[key(4)]+1)|0;
  if(wanted>predicate[key(8)]){const capacity=Math.max(1,(predicate[key(8)]*2)|0,wanted),old=predicate[key(0)];predicate[key(8)]=capacity;const size=Math.imul(capacity,4)>>>0,p=call('allocateNativePetConstruction',Math.max(size,1));if(nil(p)){const e=call('getRawMemoryErrorState');e.parameter=String(size|0);e.code=1;call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);throw Object.assign(Error('Native chew allocation failed'),{nativeCode:e.code});}heap.bytes(p).fill(0);const zero=predicate[key(4)];predicate[key(0)]=p;for(let i=0;i<zero;i++)word(p,i).setInt32(0,0,true);const count=predicate[key(4)],destination=predicate[key(0)];for(let i=0;i<count;i++)word(destination,i).setInt32(0,word(old,i).getInt32(0,true),true);if(!nil(old))call('freeNativePetConstruction',old);}
  const index=predicate[key(4)];predicate[key(4)]=(index+1)|0;const data=predicate[key(0)];word(data,index).setInt32(0,0,true);word(data,index).setInt32(0,typeof value==='function'?value():value,true);
 }
 function select(actor){const heap=nativeRuntimeMemoryFor(actor),bytes=call('getNativePetChewSelectionStackBytes',56);if(!heap||!(bytes instanceof Uint8Array)||bytes.length!==56)throw Error('Native chew selection requires shared actor and56-byte automatic storage.');const raw=heap.registerStackStorage(bytes),views=createNativeHeapRecordViews(heap,raw),local=views.record(0,4),predicates=createNativeAdjectivePredicate(world);let predicate=null;
  try{predicate=predicates.construct(heap.bytes(raw,4,52),0);if(Number(child(actor,0x2b8,50))&255){append(predicate,16,0);append(predicate,28,0);append(predicate,40,6);}else{local.field0=1;append(predicate,16,19);append(predicate,28,1);append(predicate,40,()=>local.field0);}local.field0=99;append(predicate,16,8);append(predicate,28,2);append(predicate,40,()=>local.field0);const result=child(actor,0x83c,predicate,1),retired=predicate;predicate=null;predicates.destroy(retired);heap.releaseStackStorage(raw);return result;}
  catch(error){if(Number.isInteger(error?.nativeCode)){if(predicate)predicates.destroy(predicate);heap.releaseStackStorage(raw);}throw error;}
 }
 function invoke(actor,table,slot,...args){if(known(table)&&slot===0x848)return select(actor);return call('invokeUnknownNativePetChewSelectionVirtual',actor,table,slot,...args);}
 return{invoke,select};
}
