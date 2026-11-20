import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativePetStartupWorldReferences} from './native-pet-startup-world-references.js';
import {createNativeReferenceLink,NATIVE_REFERENCE_LINK_BASE_VTABLE} from './native-reference-link.js';
import {createNativeWorldFrameOutput} from './native-world-frame-output.js';
import {createNativeSceneCandidateQuery} from './native-scene-candidate-query.js';
import {createNativeWorldAdmissionPrelude,NATIVE_ADMISSION_PRELUDE_PREDICATE} from './native-world-admission-prelude.js';
import {randomSample} from './goal-selection.js';
//4b79f0..4b7bf7: select one available Door through the live Area snapshot.
export function createNativeDoorSelection(world){
 const nil=x=>x===null||x===0,call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native Door selection requires ${n}.`);const r=world[n](...a);if(r?.then)throw Error(`Native Door selection requires synchronous ${n}.`);return r;};
 const frames=createNativeWorldFrameOutput(world),refs=createNativePetStartupWorldReferences(world),links=createNativeReferenceLink(world),prelude=createNativeWorldAdmissionPrelude(world);
 const query=createNativeSceneCandidateQuery(new Proxy(world,{get(o,k){if(k==='invokeNativeSceneCandidatePredicate')return prelude.predicate;const v=Reflect.get(o,k,o);return typeof v==='function'?v.bind(o):v;}}));
 function select(){
  const heap=world.nativeRuntimeMemory??nativeRuntimeMemoryFor(world.global66a820),bytes=call('getNativeDoorSelectionStackBytes',32);
  if(!heap||!(bytes instanceof Uint8Array)||bytes.length!==32)throw Error('Native Door selection requires shared heap and32 automatic bytes.');
  const raw=heap.registerStackStorage(bytes),views=createNativeHeapRecordViews(heap,raw);for(const n of[4,16,20,24,28])views.pointers.add(n);
  const vector=views.record(4,12),temporary=views.record(16,16);let vectorReady=false,predicateReady=false;
  const release=(clear=false)=>{vectorReady=false;const p=vector.field0;if(!nil(p)){call('freeNativePetConstruction',p);if(clear)vector.field0=null;}};
  function retireCase(ref){const next=ref.field4;ref.field0=NATIVE_REFERENCE_LINK_BASE_VTABLE;if(next!==ref)links.detach(ref);}
  function body(){
   vector.field0=null;vector.field4=0;vector.field8=0;const p=call('allocateNativePetConstruction',1);
   if(nil(p)){const state=call('getRawMemoryErrorState');state.parameter='0';state.code=1;call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);throw Object.assign(Error('Native Door selection allocation failed.'),{nativeCode:state.code});}
   heap.bytes(p).fill(0);vector.field0=p;vectorReady=true;
   const first=refs.caseReference(temporary),missing=nil(first.fieldc);retireCase(first);if(missing){release(true);return null;}
   const second=refs.caseReference(temporary),blocked=second.fieldc.execution.field3c60===2&&call('stricmp',world.global66a820.field32a,'Adoption Center')!==0;retireCase(second);if(blocked){release(true);return null;}
   frames.constructPredicate(temporary,0);temporary.field0=NATIVE_ADMISSION_PRELUDE_PREDICATE;predicateReady=true;
   const found=query.query(world.global66a820,vector,temporary,2)>0;predicateReady=false;frames.destroyPredicate(temporary);
   if(!found){release();return null;}
   const count=vector.field4,index=(randomSample(()=>call('nextRandom'))>>2)%count,selected=heap.readPointer(vector.field0,index*4);release();return selected;
  }
  try{const result=body();heap.releaseStackStorage(raw);return result;}catch(error){if(Number.isInteger(error?.nativeCode)){if(predicateReady)frames.destroyPredicate(temporary);if(vectorReady)release(true);heap.releaseStackStorage(raw);}throw error;}
 }
 return{select};
}
