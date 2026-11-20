import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeWorldFrameOutput} from './native-world-frame-output.js';
import {createNativeSceneCandidateQuery,NATIVE_PET_SCENE_PREDICATE} from './native-scene-candidate-query.js';
// Complete4056e0..4057e0. Mark scene pets after saved owners are synchronized;
// this stage writes flags, not files, and borrows every queried actor.
export function createNativeApplicationSceneRetirement(world){
 const fail=n=>{throw Error(`Native scene retirement requires ${n}.`);},nil=x=>x===null||x===0;
 const call=(n,...a)=>{if(typeof world[n]!=='function')fail(n);const r=world[n](...a);if(r?.then)fail(`synchronous ${n}`);return r;};
 function mark(app){
  const heap=nativeRuntimeMemoryFor(app);if(!heap)fail('shared Application');
  const bytes=call('getNativeApplicationSceneRetirementStackBytes',28);if(!(bytes instanceof Uint8Array)||bytes.length!==28)fail('28 automatic bytes');const raw=heap.registerStackStorage(bytes),views=createNativeHeapRecordViews(heap,raw);for(const o of[0,12,16,20])views.pointers.add(o);
  const vector=views.record(0,12),predicate=views.record(12,16),frames=createNativeWorldFrameOutput(world);let owned=false,active=false;
  const release=()=>{owned=false;if(!nil(vector.field0))call('freeNativePetConstruction',vector.field0);};
  try{
   vector.field0=null;vector.field4=0;vector.field8=0;vector.field0=call('allocateNativePetConstruction',1);
   if(nil(vector.field0)){const e=call('getRawMemoryErrorState');e.parameter='0';e.code=1;call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);throw Object.assign(Error('Native scene retirement allocation failed.'),{nativeCode:e.code});}heap.bytes(vector.field0).fill(0);owned=true;
   frames.constructPredicate(predicate,0);predicate.field0=NATIVE_PET_SCENE_PREDICATE;active=true;
   const registry=world.global66a85c;if(registry===undefined)fail('global66a85c');
   if(world.enumerateNativeApplicationSceneRetirement!==undefined)call('enumerateNativeApplicationSceneRetirement',registry,vector,predicate,0);
   else createNativeSceneCandidateQuery(world).enumerate({get field110(){return registry?.field0===undefined?world.global66a85c:registry.field0;},get field114(){return registry?.field4===undefined?world.global66a860:registry.field4;},flag109:0},vector,predicate,0);
   active=false;frames.destroyPredicate(predicate);
   for(let i=0;i<vector.field4;i++){const actor=heap.readPointer(vector.field0,i*4),s=actor.execution;s.field39a8=(s.field39a8|0x200);}
   release();heap.releaseStackStorage(raw);
  }catch(error){if(Number.isInteger(error?.nativeCode)){if(active)frames.destroyPredicate(predicate);if(owned)release();heap.releaseStackStorage(raw);}throw error;}
 }
 return{mark,hostServices:{nativeApplicationCleanup4056e0:mark}};
}
