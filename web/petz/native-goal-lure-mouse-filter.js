import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeGoalGiftFilter} from './native-goal-gift-filter.js';
import {createNativeReferenceLink,constructNativeSpriteReference} from './native-reference-link.js';
import {createNativeAdjectivePredicate,NATIVE_ADJECTIVE_PREDICATE_TABLE} from './native-adjective-predicate.js';
import {createNativeSceneCandidateQuery,NATIVE_ADJECTIVE_PREDICATE_DIRECT} from './native-scene-candidate-query.js';
import {createNativePersonalityTraitScoring} from './native-personality-trait-scoring.js';
import {randomSample} from './goal-selection.js';
// LureMouse5425c0..542b0f. Automatic selection borrows the recursive scene
// snapshot, then retains its selected target before destroying the predicate.
export function createNativeGoalLureMouseFilter(world){
 const call=(name,...args)=>{if(typeof world[name]!=='function')throw Error(`Native lure-mouse filter requires ${name}.`);const r=world[name](...args);if(r?.then)throw Error(`Native lure-mouse filter requires synchronous ${name}.`);return r;},nil=x=>x===null||x===0,low=x=>(Number(x)&255)!==0;
 const known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address),child=createNativeGoalGiftFilter(world).child,v=(a,s,...args)=>child(a,a.execution.field0,s,...args),empty=()=>('global66acf8'in world?world.global66acf8:call('getNativeNullSprite'));
 const shell=()=>world.getShlGlobals===undefined?call('getShell'):call('getShlGlobals');
 const allocation={allocateNativePetConstruction:(...a)=>call('allocateNativePetConstruction',...a),freeNativePetConstruction:(...a)=>call('freeNativePetConstruction',...a),getRawMemoryErrorState:()=>call('getRawMemoryErrorState'),reportRawMemoryDiagnostic:(...a)=>call('reportRawMemoryDiagnostic',...a)};
 const predicates=createNativeAdjectivePredicate({...allocation,invokeNativeAdjectivePredicateActorVirtual:(a,t,s,...args)=>s===0x68?scene.invokeActor(a,s):child(a,t,s,...args)});
 const sceneWorld=Object.assign(Object.create(world),allocation,{
  invokeNativeSceneCandidatePredicate:(p,t,s,...args)=>t===NATIVE_ADJECTIVE_PREDICATE_TABLE?predicates.invoke(p,t,s,...args):call('invokeNativeSceneCandidatePredicate',p,t,s,...args),
  invokeNativeSceneCandidateActorVirtual:(...a)=>call('invokeNativeSceneCandidateActorVirtual',...a),
  [NATIVE_ADJECTIVE_PREDICATE_DIRECT]:()=>world.invokeNativeGoalCandidateOwnerVirtual===undefined&&world.invokeNativePetCandidateActorVirtual===undefined&&world.invokeNativeSceneCandidateActorVirtual===undefined&&world.invokeNativeSceneCandidatePredicate===undefined,
 });
 const scene=createNativeSceneCandidateQuery(sceneWorld);
 function filter(descriptor,owner,mode,priority,priorityOut,first,second,_value28,_value2c,_value30){
  const actor=known(owner?.execution?.field0)?owner:call('castNativeGoalCandidateOwnerToPet',owner,0,0x649510,0x6477a0,1),allowChild=descriptor.flag1b,allowInfant=descriptor.flag1a,allowAttached=descriptor.flag19;
  if((actor.execution.field4900&65535)!==65535&&!low(allowAttached))return 0;
  if(low(v(actor,0x47c))&&!low(allowInfant)||low(v(actor,0x480))&&!low(allowChild))return 0;
  if(mode!==0&&mode!==2)return 0;if(v(actor,0x18c,1)!==0)return 0;
  if(!nil(shell())&&low(shell().flag2b))return 0;if(nil(shell().field30)||!low(v(actor,0x7e8)))return 0;
  if(!nil(first.fieldc)){if(v(first.fieldc,0x18c,0)===4)return 0;if(v(first.fieldc,0x18c,0)===5)return 0;}
  if(!low(v(actor,0x14))&&!low(v(actor,0x18)))return 0;if(v(actor,0x414,actor,10)<=98)return 0;if(mode===0&&priority!==19)return 0;
  const heap=nativeRuntimeMemoryFor(actor),bytes=call('getNativeGoalLureMouseFilterStackBytes',104);if(!heap||!(bytes instanceof Uint8Array)||bytes.length!==104)throw Error('Native lure-mouse filter requires shared actor and104-byte scratch.');
  const raw=heap.registerStackStorage(bytes),views=createNativeHeapRecordViews(heap,raw),links=createNativeReferenceLink(world);views.pointers.add(4);let vector=null,predicate=null,reference=null,data=null;
  const finish=result=>{heap.releaseStackStorage(raw);return result;},free=p=>{if(!nil(p))call('freeNativePetConstruction',p);};
  function retireQuery(){const p=predicate;predicate=null;predicates.destroy(p);const storage=vector.field0;vector=null;free(storage);}
  try{
   let missing=nil(first.fieldc);if(!missing){const nullTarget=empty();missing=first.fieldc===nullTarget;}
   if(missing){
    vector=views.record(4,16);vector.field0=null;vector.field4=0;vector.field8=0;const storage=call('allocateNativePetConstruction',1);
    if(nil(storage)){vector=null;const state=call('getRawMemoryErrorState');state.parameter='0';state.code=1;call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);throw Object.assign(Error('Native lure-mouse candidate allocation failed.'),{nativeCode:state.code});}
    vector.field0=storage;heap.bytes(storage).fill(0);predicate=predicates.construct(heap.bytes(raw,52,52),0);predicates.append(predicate,7,0,7);
    const count=scene.query(world.global66a820,vector,predicate,2);if(count===0){retireQuery();return finish(0);}
    const index=(randomSample(()=>call('nextRandom'))>>2)%count;links.assign(first,heap.readPointer(vector.field0,Math.imul(index,4)));retireQuery();
   }
   if(low(v(actor,0x35c,first.fieldc))||v(first.fieldc,0x18c,7)!==7||v(first.fieldc,0x18c,8)===100)return finish(0);
   if(!nil(second.fieldc)){const nullTarget=empty();if(second.fieldc!==nullTarget)return finish(0);}
   const target=empty();for(const n of[4,8,12,16])views.pointers.add(n);reference=constructNativeSpriteReference(views.record(4,16));links.assign(reference,target);links.assign(second,reference.fieldc);
   const retired=reference;reference=null;const next=retired.field4;if(next!==retired){next.field8=retired.field8;retired.field8.field4=retired.field4;}
   priorityOut.field0=98;data=views.record(20,32);data.fieldc=100;data.flag10=1;data.flag11=0;data.flag12=0;data.field4=100;data.field8=100;data.field14=0;data.field18=60;data.field1c=0;data.field0=0x5b68a0;
   const personality=v(actor,0x2ec),result=world.evaluateNativeSocialGoalTrait530a80===undefined?createNativePersonalityTraitScoring(world).trait(personality,data,10):call('evaluateNativeSocialGoalTrait530a80',personality,data,10);data.field0=0x5b6888;data=null;return finish(result);
  }catch(error){if(Number.isInteger(error?.nativeCode)){if(data)data.field0=0x5b6888;if(reference)links.destroy(reference,0);if(predicate)predicates.destroy(predicate);if(vector)free(vector.field0);heap.releaseStackStorage(raw);}throw error;}
 }
 return{filter};
}
