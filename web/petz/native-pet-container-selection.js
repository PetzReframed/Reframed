import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {createNativeAdjectivePredicate,NATIVE_ADJECTIVE_PREDICATE_TABLE} from './native-adjective-predicate.js';
import {createNativeSceneCandidateQuery,NATIVE_ADJECTIVE_PREDICATE_DIRECT} from './native-scene-candidate-query.js';
import {createNativePetSocialObjects} from './native-pet-social-objects.js';
import {createNativeWorldFrameOutput,NATIVE_WORLD_OUTPUT_PREDICATE} from './native-world-frame-output.js';
//4b8110..4b8306: subtype16 scene objects with at least one available child.
export function createNativePetContainerSelection(world){
 const nil=x=>x===null||x===0,call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native pet container selection requires ${n}.`);const r=world[n](...a);if(r?.then)throw Error(`Native pet container selection requires synchronous ${n}.`);return r;};
 const allocation={allocateNativePetConstruction:(...a)=>call('allocateNativePetConstruction',...a),freeNativePetConstruction:(...a)=>call('freeNativePetConstruction',...a),getRawMemoryErrorState:()=>call('getRawMemoryErrorState'),reportRawMemoryDiagnostic:(...a)=>call('reportRawMemoryDiagnostic',...a)};
 // Only the child predicate's +68 dispatch changes. Inherit the other
 // services so each chase candidate avoids copying the full world.
 const social=createNativePetSocialObjects(world),output=createNativeWorldFrameOutput({__proto__:world,isNativeSceneActorUnavailable:a=>scene.invokeActor(a,0x68)});
 const predicates=createNativeAdjectivePredicate({...allocation,invokeNativeAdjectivePredicateActorVirtual:(a,t,s,...args)=>world.invokeNativeGoalCandidateOwnerVirtual!==undefined?call('invokeNativeGoalCandidateOwnerVirtual',a,t,s,...args):social.actorVirtual(a,t,s,...args)});
 const sceneWorld=Object.assign(Object.create(world),allocation,{
  invokeNativeSceneCandidatePredicate:(p,t,s,...args)=>t===NATIVE_ADJECTIVE_PREDICATE_TABLE?predicates.invoke(p,t,s,...args):t===NATIVE_WORLD_OUTPUT_PREDICATE?output.invokePredicate(p,t,s,...args):call('invokeNativeSceneCandidatePredicate',p,t,s,...args),
  [NATIVE_ADJECTIVE_PREDICATE_DIRECT]:()=>world.invokeNativeGoalCandidateOwnerVirtual===undefined&&world.invokeNativePetCandidateActorVirtual===undefined&&world.invokeNativeSceneCandidateActorVirtual===undefined&&world.invokeNativeSceneCandidatePredicate===undefined,
 });
 const scene=createNativeSceneCandidateQuery(sceneWorld);
 function select(actor){const heap=nativeRuntimeMemoryFor(actor);if(!heap)throw Error('Native pet container selection requires shared actor.');const raw=heap.registerStackStorage(new Uint8Array(92)),views=createNativeHeapRecordViews(heap,raw);for(const o of[0,12,24,28,32])views.pointers.add(o);const result=views.record(0,4),vector=views.record(12,12),all=views.record(24,16);result.field0=null;vector.field0=null;vector.field4=0;vector.field8=0;let predicate=null,allLive=false,vectorLive=false;
 const free=()=>{const p=vector.field0;vectorLive=false;if(!nil(p))call('freeNativePetConstruction',p);};
 try{const p=call('allocateNativePetConstruction',1);if(nil(p)){const e=call('getRawMemoryErrorState');e.parameter='0';e.code=1;call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);throw Object.assign(Error('Native container allocation failure.'),{nativeCode:e.code});}heap.bytes(p).fill(0);vector.field0=p;vectorLive=true;predicate=predicates.construct(views.record(40,52),0);predicates.append(predicate,2,0,16);
 const count=world.queryNativePetContainers===undefined?scene.query(world.global66a820,vector,predicate,0,null):call('queryNativePetContainers',world.global66a820,vector,predicate,0,0);
 for(let i=0;i<count;i++){const candidate=heap.pointerWords(vector.field0)[i];if(nil(candidate))continue;const host=(candidate.execution??candidate).field3430;output.constructPredicate(all,0);allLive=true;const n=world.countNativePetContainerChildren===undefined?scene.count(host,all,0):call('countNativePetContainerChildren',host,all,0);allLive=false;output.destroyPredicate(all);if(n!==0){result.field0=heap.pointerWords(vector.field0)[i];break;}}
 const retiring=predicate;predicate=null;predicates.destroy(retiring);free();const answer=result.field0;heap.releaseStackStorage(raw);return answer;
 }catch(e){if(Number.isInteger(e?.nativeCode)){if(allLive)output.destroyPredicate(all);if(predicate)predicates.destroy(predicate);if(vectorLive)free();heap.releaseStackStorage(raw);}throw e;}}
 function invoke(actor,table,slot,...args){if(slot===0x3f4&&(isNativeBreedVtable(table)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(table?.address)))return select(actor,...args);return call('invokeUnknownNativePetContainerVirtual',actor,table,slot,...args);}
 return{select,invoke};
}
