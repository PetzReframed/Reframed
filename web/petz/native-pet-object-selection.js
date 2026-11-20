import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeSocialCandidateQuery} from './native-social-candidate-query.js';
import {createNativePetSocialObjects} from './native-pet-social-objects.js';
import {createNativePetPlayTargets} from './native-pet-play-targets.js';
import {createNativePetPreferredPlayTarget} from './native-pet-preferred-play-target.js';
import {createNativePetAreaExit} from './native-pet-area-exit.js';
import {createNativeReferenceCandidateFilter} from './native-reference-candidate-filter.js';
import {randomSample} from './goal-selection.js';
// Pet+840571c70..571e4a: owned scene query and at most two restricted-target draws.
export function createNativePetObjectSelection(world){
 const call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native object selection requires ${n}.`);const r=world[n](...a);if(r?.then)throw Error(`Native object selection requires synchronous ${n}.`);return r;},nil=x=>x===null||x===0,low=x=>(Number(x)&255)!==0;
 const known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address),rows=createNativeSocialCandidateQuery(world);
 function v(a,s,...args){const t=a.execution.field0;if(world.invokeNativeGoalCandidateOwnerVirtual!==undefined)return call('invokeNativeGoalCandidateOwnerVirtual',a,t,s,...args);if(known(t)){if(s===0x768)return createNativePetPreferredPlayTarget(world).invoke(a,t,s,...args);if(s===0x358)return createNativePetAreaExit(world).restricted(a,...args);if(s===0x384)return createNativePetSocialObjects(world).query(a,...args);if(s===0x968)return createNativePetPlayTargets(world).invoke(a,t,s,...args);if(s===0x2b8)return((randomSample(()=>call('nextRandom'))>>2)%100)<args[0];}return call('invokeUnknownNativePetObjectSelectionVirtual',a,t,s,...args);}
 function select(actor,predicate,flag){const heap=nativeRuntimeMemoryFor(actor);if(!heap)throw Error('Native object selection requires shared actor.');const raw=heap.registerStackStorage(new Uint8Array(12)),views=createNativeHeapRecordViews(heap,raw);views.pointers.add(0);const vector=views.record(0,12);let ready=false;
  const cleanup=()=>{ready=false;const count=vector.field4,storage=vector.field0;rows.destroyRows(storage,count);const pointer=count!==0?vector.field0:storage;if(!nil(pointer))call('freeNativePetConstruction',pointer);};
  const finish=result=>{cleanup();heap.releaseStackStorage(raw);return result;};
  try{vector.field0=null;vector.field4=0;vector.field8=0;const allocation=call('allocateNativePetConstruction',1);if(nil(allocation)){const e=call('getRawMemoryErrorState');e.parameter='0';e.code=1;call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);throw Object.assign(Error('Native object selection allocation failure.'),{nativeCode:e.code});}heap.bytes(allocation).fill(0);vector.field0=allocation;ready=true;
   if(low(flag)){const previous=v(actor,0x768);if(!low(v(actor,0x358,previous))&&!nil(previous)&&!low(v(actor,0x358,previous))&&!low(v(actor,0x2b8,40)))return finish(previous);}
   v(actor,0x384,0,0,vector,0,0);if(v(actor,0x968,vector)===0)return finish(null);
   const count=world.filterNativePetPlayCandidates4c9520===undefined?createNativeReferenceCandidateFilter(world).filter(predicate,vector,0):call('filterNativePetPlayCandidates4c9520',predicate,vector,0);if(count===0)return finish(null);
   const random=world.nextRandom;if(typeof random!=='function')throw Error('Native object selection requires nextRandom.');const sample=()=>{const value=random.call(world);if(value?.then)throw Error('Native object selection requires synchronous nextRandom.');return value;};const draw=()=>rows.refAt(vector.field0,(randomSample(sample)>>2)%count).fieldc;let result=draw();if(low(v(actor,0x358,result))){result=draw();if(low(v(actor,0x358,result)))result=null;}return finish(result);
  }catch(error){if(Number.isInteger(error?.nativeCode)){if(ready)cleanup();heap.releaseStackStorage(raw);}throw error;}
 }
 function invoke(actor,table,slot,...args){if(known(table)&&slot===0x840)return select(actor,...args);return call('invokeUnknownNativePetObjectSelectionVirtual',actor,table,slot,...args);}
 return{select,invoke};
}
