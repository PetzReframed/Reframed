import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeAdjectivePredicate,NATIVE_ADJECTIVE_PREDICATE_TABLE} from './native-adjective-predicate.js';
import {createNativeSceneCandidateQuery,NATIVE_PET_SCENE_PREDICATE} from './native-scene-candidate-query.js';
import {createNativeSocialCandidateQuery} from './native-social-candidate-query.js';
import {createNativePetSocialObjects} from './native-pet-social-objects.js';
import {createNativeWorldFrameOutput} from './native-world-frame-output.js';
import {constructNativeSpriteReference,createNativeReferenceLink} from './native-reference-link.js';
import {randomSample} from './goal-selection.js';
//3804b61e0..4b6503; caller-cleaned actor,recursive,parent,triplets,-1.
//Borrowed output candidates precede pet Host children. Pet snapshots own refs;
//candidate selection reloads storage after RNG and captures the prior count.
export function createNativePetCandidateSelection(world){
 const call=(name,...args)=>{if(typeof world[name]!=='function')throw Error(`Native candidate selection requires ${name}.`);const r=world[name](...args);if(r?.then)throw Error(`Native candidate selection requires synchronous ${name}.`);return r;},nil=x=>x===null||x===0;
 let predicates;const actorVirtual=createNativePetSocialObjects(world).actorVirtual;
 const local=new Proxy(world,{get(target,key){if(key==='invokeNativeSceneCandidatePredicate')return(filter,table,slot,...args)=>table===NATIVE_ADJECTIVE_PREDICATE_TABLE?predicates.invoke(filter,table,slot,...args):call(key,filter,table,slot,...args);if(key==='invokeNativeAdjectivePredicateActorVirtual')return actorVirtual;return Reflect.get(target,key);}});
 predicates=createNativeAdjectivePredicate(local);const scene=createNativeSceneCandidateQuery(local),vectors=createNativeSocialCandidateQuery(local),frames=createNativeWorldFrameOutput(local),links=createNativeReferenceLink(world);
 function allocate(){const raw=call('allocateNativePetConstruction',1);if(!nil(raw)){nativeRuntimeMemoryFor(raw).bytes(raw).fill(0);return raw;}const state=call('getRawMemoryErrorState');state.parameter='0';state.code=1;call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);throw Object.assign(Error('Native candidate allocation failed.'),{nativeCode:state.code});}
 const free=p=>{if(!nil(p))call('freeNativePetConstruction',p);};
 function select(actor,recursive,parent,...terms){
  const heap=nativeRuntimeMemoryFor(actor);if(!heap)throw Error('Native candidate selection requires shared actor.');
  const bytes=call('getNativePetCandidateSelectionStackBytes',120);if(!(bytes instanceof Uint8Array)||bytes.length!==120)throw Error('Native candidate selection requires exact120-byte scratch.');const raw=heap.registerStackStorage(bytes),views=createNativeHeapRecordViews(heap,raw);
  for(const n of[12,24,36,40,44,48,52,56,60,64])views.pointers.add(n);
  const candidates=views.record(24,12),pets=views.record(12,12);let outputReady=false,petReady=false,filter=null,petFilter=null,reference=null;
  const retirePets=()=>{petReady=false;vectors.destroyRows(pets.field0,pets.field4);free(pets.field0);};
  try{
   candidates.field0=null;candidates.field4=0;candidates.field8=0;candidates.field0=allocate();outputReady=true;
   filter=predicates.construct(heap.bytes(raw,68,52),0);
   let i=0;for(;terms[i]!==-1;i+=3){if(i+2>=terms.length)throw Error('Native candidate selection requires terminated adjective triplets.');const adjective=terms[i],op=terms[i+1],value=terms[i+2];predicates.append(filter,adjective,op,value);}
   const flags=(Number(recursive)&255)?2:0;
   if(nil(parent)){
    scene.query(world.global66a820,candidates,filter,flags);
    pets.field0=null;pets.field4=0;pets.field8=0;pets.field0=allocate();petReady=true;
    petFilter=frames.constructPredicate(views.record(36,16),0);petFilter.field0=NATIVE_PET_SCENE_PREDICATE;reference=constructNativeSpriteReference(views.record(52,16));
    vectors.petCandidates(world.global66a820,pets,petFilter,0,reference);const retiringRef=reference;reference=null;links.destroy(retiringRef,0);const retiringFilter=petFilter;petFilter=null;frames.destroyPredicate(retiringFilter);
    for(let index=0;index<pets.field4;index++){const target=vectors.refAt(pets.field0,index).fieldc;scene.enumerate((target.execution??target).field3430,candidates,filter,0);}
    retirePets();
   }else scene.query((parent.execution??parent).field3430,candidates,filter,flags);
   const count=candidates.field4;let result=null;if(count!==0){const index=(randomSample(()=>call('nextRandom'))>>2)%count;result=heap.readPointer(candidates.field0,index*4);}
   const retiring=filter;filter=null;predicates.destroy(retiring);outputReady=false;free(candidates.field0);heap.releaseStackStorage(raw);return result;
  }catch(error){if(Number.isInteger(error?.nativeCode)){if(reference)links.destroy(reference,0);if(petFilter)frames.destroyPredicate(petFilter);if(petReady)retirePets();if(filter)predicates.destroy(filter);if(outputReady)free(candidates.field0);heap.releaseStackStorage(raw);}throw error;}
 }
 return{select};
}
