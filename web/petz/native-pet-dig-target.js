import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeSceneCandidateQuery} from './native-scene-candidate-query.js';
import {createNativeAdjectivePredicate,NATIVE_ADJECTIVE_PREDICATE_TABLE} from './native-adjective-predicate.js';
import {createNativePetSocialObjects} from './native-pet-social-objects.js';
import {randomSample} from './goal-selection.js';

// Pet+3f0 4b7f00..4b8102: scene sprites matching adjective2 op0 16 (41b990).
// The first candidate whose +18c(8) is positive wins; otherwise two or more
// candidates choose a shared-RNG index; a single non-matching one yields null.
export function createNativePetDigTarget(world){
 const call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native dig target requires ${n}.`);const r=world[n](...a);if(r?.then)throw Error(`Native dig target requires synchronous ${n}.`);return r;},nil=x=>x===null||x===0;
 function sprite(a,slot,...args){if(world.invokeNativeDigTargetSpriteVirtual!==undefined)return call('invokeNativeDigTargetSpriteVirtual',a,a.execution.field0,slot,...args);return createNativePetSocialObjects(world).actorVirtual(a,a.execution.field0,slot,...args);}
 function select(actor){
  const heap=nativeRuntimeMemoryFor(actor);if(!heap)throw Error('Native dig target requires shared actor.');
  const raw=heap.registerStackStorage(new Uint8Array(0x40)),views=createNativeHeapRecordViews(heap,raw);views.pointers.add(0);
  const local=new Proxy(world,{get(w,key){if(key==='invokeNativeSceneCandidatePredicate')return (p,t,slot,...args)=>t===NATIVE_ADJECTIVE_PREDICATE_TABLE?predicates.invoke(p,t,slot,...args):call(key,p,t,slot,...args);if(key==='invokeNativeAdjectivePredicateActorVirtual'&&w[key]===undefined)return (a,t,slot,...args)=>slot===0x68?scene.invokeActor(a,slot):sprite(a,slot,...args);return Reflect.get(w,key);}}),predicates=createNativeAdjectivePredicate(local),scene=createNativeSceneCandidateQuery(local);
  const vector=views.record(0,12);vector.field4=0;vector.field8=0;vector.field0=call('allocateNativePetConstruction',0);
  let predicate=null,found=null;
  const cleanup=()=>{if(predicate){const p=predicate;predicate=null;predicates.destroy(p);}if(!nil(vector.field0))call('freeNativePetConstruction',vector.field0);heap.releaseStackStorage(raw);};
  try{
   predicate=predicates.construct(heap.bytes(raw,12,0x34),0);predicates.append(predicate,2,0,16);
   const count=scene.query(world.global66a820,vector,predicate,0);
   for(let i=0;i<count;i++){const candidate=heap.readPointer(vector.field0,i*4);if(!nil(candidate)&&sprite(candidate,0x18c,8)>0){found=candidate;break;}}
   if(nil(found)&&count>=2){const index=(randomSample(()=>call('nextRandom'))>>2)%count;found=heap.readPointer(vector.field0,index*4);}
  }catch(error){if(Number.isInteger(error?.nativeCode))cleanup();throw error;}
  cleanup();
  return nil(found)?null:found;
 }
 return{select};
}
