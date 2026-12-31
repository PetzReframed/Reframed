import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeSceneCandidateQuery} from './native-scene-candidate-query.js';
import {createNativePetSocialObjects} from './native-pet-social-objects.js';
import {createNativeWorldFrameOutput} from './native-world-frame-output.js';
import {createNativePetStartupWorldReferences} from './native-pet-startup-world-references.js';
import {createNativeReferenceLink} from './native-reference-link.js';
import {randomSample} from './goal-selection.js';
// Admission prelude4f2d29..4f2e3b. Predicate4f3520/4b7cc0 selects
// adjective0==2 through recursive snapshot query4f3800->4b9610.
export const NATIVE_ADMISSION_PRELUDE_PREDICATE=Object.freeze({address:0x5b63c8});
export function createNativeWorldAdmissionPrelude(world){
 const fail=n=>{throw Error(`Native admission prelude requires ${n}.`);},nil=v=>v===null||v===0;
 const call=(n,...a)=>{if(typeof world[n]!=='function')fail(n);const r=world[n](...a);if(r?.then)fail(`synchronous ${n}`);return r;};
 const global=n=>world[n]===undefined?fail(n):world[n];
 const social=createNativePetSocialObjects(world),frames=createNativeWorldFrameOutput(world),refs=createNativePetStartupWorldReferences(world),links=createNativeReferenceLink(world);
 function caseDoorInAdoptionCenter(actor){
  const door=world.global66ab54?.execution?.field3dc4;
  return !nil(door)&&actor===door&&!nil(world.global66a820)&&nameEquals('Adoption Center');
 }
 function predicate(filter,table,slot,actor){
  if(table!==NATIVE_ADMISSION_PRELUDE_PREDICATE)return call('invokeNativeWorldAdmissionPreludePredicate',filter,table,slot,actor,0);
  // Port addition: with the Toy Case in the Adoption Center, shelter and visiting pets use only the Adoption Center's own Door.
  if(slot===0x14)return caseDoorInAdoptionCenter(actor)?0:Number(social.actorVirtual(actor,actor.execution.field0,0x18c,0)===2);
  if(slot!==0xc)return call('invokeNativeWorldAdmissionPreludePredicate',filter,table,slot,actor);
  if(nil(actor)||(Number(social.actorVirtual(actor,actor.execution.field0,0x68))&255))return null;
  const inverse=filter.fieldc===2,result=predicate(filter,filter.field0,0x14,actor);return ((Number(result)&255)!==0)===!inverse?actor:null;
 }
 const adapter=new Proxy(world,{get(target,key){if(key==='invokeNativeSceneCandidatePredicate')return predicate;const value=Reflect.get(target,key,target);return typeof value==='function'?value.bind(world):value;}}),query=createNativeSceneCandidateQuery(adapter);
 function nameEquals(text){const name=global('global66a820').field32a;if(world.compareNativeAdmissionAreaNames!==undefined)return call('compareNativeAdmissionAreaNames',name,text)===0;let bytes=name;if(typeof bytes==='string')return bytes.split('\0')[0]===text;const h=nativeRuntimeMemoryFor(bytes);if(h)bytes=h.bytes(bytes);if(!(bytes instanceof Uint8Array))fail('Area ANSI name');const end=bytes.indexOf(0);if(end<0)fail('Area ANSI terminator');return end===text.length&&bytes.subarray(0,end).every((v,i)=>v===text.charCodeAt(i));}
 function run(shell){
  const heap=nativeRuntimeMemoryFor(shell)??nativeRuntimeMemoryFor(global('global66a820'));if(!heap)fail('shared Shell/Area heap');
  const bytes=call('getNativeWorldAdmissionPreludeStackBytes',100);if(!(bytes instanceof Uint8Array)||bytes.length!==100)fail('100-byte local frame');const raw=heap.registerStackStorage(bytes),views=createNativeHeapRecordViews(heap,raw);for(const o of[0,4,8,16,20,24,28,32,36,40,44,88])views.pointers.add(o);
  const vector=views.record(88,12),filter=views.record(0,16);let vectorReady=false,predicateReady=false,reference=null;
  const release=()=>{vectorReady=false;if(!nil(vector.field0)){call('freeNativePetConstruction',vector.field0);vector.field0=null;}};
  const retireRef=()=>{const value=reference;reference=null;links.destroy(value,0);};
  function body(){
   vector.field8=0;vector.field0=null;vector.field4=0;vector.field0=call('allocateNativePetConstruction',1);if(nil(vector.field0)){const e=call('getRawMemoryErrorState');e.parameter='0';e.code=1;call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);throw Object.assign(Error('Native admission prelude allocation failed.'),{nativeCode:e.code});}heap.bytes(vector.field0).fill(0);vectorReady=true;
   reference=refs.caseReference(views.record(32,16));const missing=nil(reference.fieldc);retireRef();if(missing){release();return false;}
   reference=refs.caseReference(views.record(16,16));const blocked=reference.fieldc.execution.field3c60===2&&!nameEquals('Adoption Center');retireRef();if(blocked){release();return false;}
   frames.constructPredicate(filter,0);filter.field0=NATIVE_ADMISSION_PRELUDE_PREDICATE;predicateReady=true;
   const found=query.query(global('global66a820'),vector,filter,2)>0;predicateReady=false;frames.destroyPredicate(filter);if(!found){release();return false;}
   const count=vector.field4,index=(randomSample(()=>call('nextRandom'))>>2)%count,selected=heap.pointerWords(vector.field0)[index];if(selected===undefined)fail('selected borrowed actor');release();return !nil(selected)&&!nameEquals('Nursery');
  }
  try{const result=body();heap.releaseStackStorage(raw);return result;}catch(error){if(Number.isInteger(error?.nativeCode)){if(reference)links.destroy(reference,0);if(predicateReady)frames.destroyPredicate(filter);if(vectorReady)release();heap.releaseStackStorage(raw);}throw error;}
 }
 return{run,predicate};
}
