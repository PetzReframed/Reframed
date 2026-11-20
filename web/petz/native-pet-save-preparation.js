import {createNativePetHistorySnapshot} from './native-pet-history-snapshot.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeWorldFrameOutput} from './native-world-frame-output.js';
import {createNativeSceneCandidateQuery,NATIVE_PET_SCENE_PREDICATE} from './native-scene-candidate-query.js';
import {createNativePetSaveSynchronization} from './native-pet-save-synchronization.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {NATIVE_PET_CONSTRUCTION_VTABLES} from './native-pet-construction.js';

// Complete4d9f00..4da0ec: synchronize live pets before writing the registry.
// The existing history snapshot and Pet save synchronizer own their children.
export function createNativePetSavePreparation(world){
 const fail=n=>{throw Error(`Native pet save preparation requires ${n}.`);},nil=x=>x===null||x===0;
 const call=(n,...a)=>{if(typeof world[n]!=='function')fail(n);const r=world[n](...a);if(r?.then)fail(`synchronous ${n}`);return r;};
 const shell=()=>call('getShlGlobals');
 // Original-bug correction: difftime uses the wrapped DWORD difference past 2038.
 const days=(a,b)=>{const value=((a-b)|0)*1.1574074074074073e-5;return Number.isFinite(value)&&value>=-9223372036854775808&&value<9223372036854775808?Math.trunc(value)|0:0;};
 function prepare(){
  const heap=nativeRuntimeMemoryFor(world.global66aa10);if(!heap)fail('shared registry storage');
  const bytes=call('getNativePetSavePreparationStackBytes',28);if(!(bytes instanceof Uint8Array)||bytes.length!==28)fail('28 automatic bytes');
  const raw=heap.registerStackStorage(bytes),views=createNativeHeapRecordViews(heap,raw);for(const o of[0,12,16,20])views.pointers.add(o);
  const vector=views.record(0,12),predicate=views.record(12,16),frames=createNativeWorldFrameOutput(world);let allocated=false,active=false;
  vector.field0=null;vector.field4=0;vector.field8=0;
  const retire=()=>{if(!nil(vector.field0))call('freeNativePetConstruction',vector.field0);heap.releaseStackStorage(raw);};
  const info=i=>heap.readPointer(world.global66aa10,i*16+12);
  try{
   const allocation=call('allocateNativePetConstruction',1);if(nil(allocation)){const state=call('getRawMemoryErrorState');state.parameter='0';state.code=1;call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);throw Object.assign(Error('Native save preparation allocation failed'),{nativeCode:state.code});}
   heap.bytes(allocation).fill(0);vector.field0=allocation;allocated=true;
   if((!nil(shell())&&shell().field30===0)||nil(shell())||!shell().flag2c){retire();return false;}
   frames.constructPredicate(predicate,0);active=true;predicate.field0=NATIVE_PET_SCENE_PREDICATE;predicate.fieldc=0;
   if(world.enumerateNativePetSavePreparation===undefined){const registry={get field110(){return world.global66a85c;},get field114(){return world.global66a860;},flag109:0};createNativeSceneCandidateQuery(world).enumerate(registry,vector,predicate,0);}
   else call('enumerateNativePetSavePreparation',vector,predicate,0);
   active=false;frames.destroyPredicate(predicate);
   for(let i=vector.field4-1;i>=0;i--){
    const actor=heap.readPointer(vector.field0,i*4),petInfo=actor.execution.field4b64;
    if(!nil(petInfo)){const history=petInfo.field5bb78;if(!nil(history)){if(world.aggregateNativePetHistory4ee750===undefined)createNativePetHistorySnapshot(world).snapshot(history,petInfo);else call('aggregateNativePetHistory4ee750',history,petInfo);}}
    const table=actor.execution.field0;
    if(world.invokeNativePetSavePreparationVirtual!==undefined)call('invokeNativePetSavePreparationVirtual',actor,table,0x910,0);
    else if(isNativeBreedVtable(table)||table===NATIVE_PET_CONSTRUCTION_VTABLES.root)createNativePetSaveSynchronization(world).synchronize(actor,0);
    else fail('canonical Pet save virtual');
   }
   if(world.global66aa14>0){
    const clock=world.nextUnixTime;if(typeof clock!=='function')fail('nextUnixTime');
    const now=()=>{const n=clock.call(world,null);if(n?.then)fail('synchronous nextUnixTime');return n;};
    for(let i=0;;i++){
     if(!nil(info(i))){
      const first=now(),old=info(i).field30;if(days(first,old)>0){const stamp=now();info(i).field34=stamp;}
      const second=now(),other=info(i).field38;if(days(second,other)>0){const stamp=now();info(i).field3c=stamp;}
     }
     const count=world.global66aa14;if(i+1>=count)break;
    }
   }
   retire();return true;
  }catch(error){if(Number.isInteger(error?.nativeCode)){if(active)frames.destroyPredicate(predicate);if(allocated)retire();else heap.releaseStackStorage(raw);}throw error;}
 }
 return{prepare};
}
