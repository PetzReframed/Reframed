import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeSocialCandidateQuery} from './native-social-candidate-query.js';
import {createNativeAdjectivePredicate,NATIVE_ADJECTIVE_PREDICATE_TABLE} from './native-adjective-predicate.js';
import {createNativePetSocialObjects} from './native-pet-social-objects.js';
import {createNativeReferenceLink,constructNativeSpriteReference,NATIVE_SPRITE_REFERENCE_LINK_VTABLE,NATIVE_GLOBAL_PET_OWNER_LINK_VTABLE} from './native-reference-link.js';
//4c9520..4c9713: optional in-place transformation, otherwise owned temporary
//selection then4ca810..4ca923 resize and copy-back. Predicate result is only
//a truth test in the latter branch; its replacement pointer is not retained.
export function createNativeReferenceCandidateFilter(world){
 const call=(name,...args)=>{if(typeof world[name]!=='function')throw Error(`Native reference candidate filter requires ${name}.`);const r=world[name](...args);if(r?.then)throw Error(`Native reference candidate filter requires synchronous ${name}.`);return r;},nil=x=>x===null||x===0;
 const rows=createNativeSocialCandidateQuery(world),links=createNativeReferenceLink(world),social=createNativePetSocialObjects(world),predicates=createNativeAdjectivePredicate(new Proxy(world,{get(target,key){if(key==='invokeNativeAdjectivePredicateActorVirtual')return social.actorVirtual;return Reflect.get(target,key);}}));
 function invoke(predicate,actor){const table=predicate.field0;return table===NATIVE_ADJECTIVE_PREDICATE_TABLE?predicates.invoke(predicate,table,0xc,actor):call('invokeNativeReferenceCandidatePredicate',predicate,table,0xc,actor);}
 function destroy(row){const table=row.field0;if(table===NATIVE_SPRITE_REFERENCE_LINK_VTABLE||table===NATIVE_GLOBAL_PET_OWNER_LINK_VTABLE)links.destroy(row,0);else call('invokeNativeSocialCandidateReferenceVirtual',row,table,8,0);}
 const free=raw=>{if(!nil(raw))call('freeNativePetConstruction',raw);};
 function allocate(size){const raw=call('allocateNativePetConstruction',Math.max(size>>>0,1));if(!nil(raw)){nativeRuntimeMemoryFor(raw).bytes(raw).fill(0);return raw;}const state=call('getRawMemoryErrorState');state.parameter=String(size|0);state.code=1;call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);throw Object.assign(Error('Native reference candidate allocation failed.'),{nativeCode:state.code});}
 function resize(vector,count){if(count>vector.field8)rows.reserve(vector,Math.max(1,(vector.field8*2)|0,count));const before=vector.field4,storage=vector.field0;if(count>before)for(let i=before;i<count;i++)constructNativeSpriteReference(rows.refAt(storage,i));else if(count<before)for(let i=count;i<before;i++)destroy(rows.refAt(storage,i));vector.field4=count;return vector;}
 function filter(predicate,vector,transform){const original=vector.field4;if(original===0)return 0;
  if((Number(transform)&255)!==0){for(let i=0;i<vector.field4;i++){const row=rows.refAt(vector.field0,i),target=invoke(predicate,row.fieldc);links.assign(row,target);}return vector.field4;}
  const heap=nativeRuntimeMemoryFor(vector)??nativeRuntimeMemoryFor(vector.field0);if(!heap)throw Error('Native reference candidate filter requires shared vector.');const raw=heap.registerStackStorage(new Uint8Array(16)),views=createNativeHeapRecordViews(heap,raw);views.pointers.add(4);const temporary=views.record(4,12);let ready=false;
  const cleanup=()=>{ready=false;const count=temporary.field4,storage=temporary.field0;rows.destroyRows(storage,count);free(count!==0?temporary.field0:storage);};
  try{temporary.field8=original;temporary.field4=0;temporary.field0=allocate(Math.imul(original,16));ready=true;
   for(let i=0;i<vector.field4;i++){const before=rows.refAt(vector.field0,i);if(!nil(invoke(predicate,before.fieldc))){const source=rows.refAt(vector.field0,i),destination=rows.appendNull(temporary);links.assign(destination,source.fieldc);}}
   resize(vector,temporary.field4);const count=vector.field4,source=temporary.field0,destination=vector.field0;for(let i=0;i<count;i++)links.assign(rows.refAt(destination,i),rows.refAt(source,i).fieldc);
   cleanup();heap.releaseStackStorage(raw);return vector.field4;
  }catch(error){if(Number.isInteger(error?.nativeCode)){if(ready)cleanup();heap.releaseStackStorage(raw);}throw error;}
 }
 return{filter,resize};
}
