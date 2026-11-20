import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativePetSocialObjects} from './native-pet-social-objects.js';
import {createNativeSocialCandidateQuery} from './native-social-candidate-query.js';
import {createNativePersonalityPreferredTarget} from './native-personality-preferred-target.js';
//Pet+7685755c0..5756ce. The preferred pointer precedes allocation/query;
//only membership in the query's returned-count prefix permits that result.
export function createNativePetPreferredPlayTarget(world){
 const call=(name,...args)=>{if(typeof world[name]!=='function')throw Error(`Native preferred play target requires ${name}.`);const r=world[name](...args);if(r?.then)throw Error(`Native preferred play target requires synchronous ${name}.`);return r;},nil=x=>x===null||x===0;
 const known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address);
 function select(actor){
  const heap=nativeRuntimeMemoryFor(actor);if(!heap)throw Error('Native preferred play target requires shared actor.');const raw=heap.registerStackStorage(new Uint8Array(12)),views=createNativeHeapRecordViews(heap,raw);views.pointers.add(0);const vector=views.record(0,12),vectors=createNativeSocialCandidateQuery(world);let ready=false;
  function cleanup(storage){ready=false;const count=vector.field4;vectors.destroyRows(storage,count);const pointer=count!==0?vector.field0:storage;if(!nil(pointer))call('freeNativePetConstruction',pointer);}
  try{
   const personality=actor.execution.field3d44,favorite=world.findNativePersonalityPreferredTarget52fe20===undefined?createNativePersonalityPreferredTarget(world).find(personality,6):call('findNativePersonalityPreferredTarget52fe20',personality,6);
   vector.field0=null;vector.field4=0;vector.field8=0;const storage=call('allocateNativePetConstruction',1);
   if(nil(storage)){const state=call('getRawMemoryErrorState');state.parameter='0';state.code=1;call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);throw Object.assign(Error('Native preferred-play allocation failed.'),{nativeCode:state.code});}
   vector.field0=storage;heap.bytes(storage).fill(0);ready=true;
   const table=actor.execution.field0,count=world.invokeNativeGoalCandidateOwnerVirtual===undefined?createNativePetSocialObjects(world).query(actor,1,0,vector,1,0):call('invokeNativeGoalCandidateOwnerVirtual',actor,table,0x384,1,0,vector,1,0),rows=vector.field0;
   let found=false;for(let i=0;i<count;i++)if(vectors.refAt(rows,i).fieldc===favorite){found=true;break;}
   cleanup(rows);heap.releaseStackStorage(raw);return found?favorite:null;
  }catch(error){if(Number.isInteger(error?.nativeCode)){if(ready)cleanup(vector.field0);heap.releaseStackStorage(raw);}throw error;}
 }
 function invoke(actor,table,slot,...args){if(known(table)&&slot===0x768)return select(actor);return call('invokeUnknownNativePreferredPlayTargetVirtual',actor,table,slot,...args);}
 return{select,invoke};
}
