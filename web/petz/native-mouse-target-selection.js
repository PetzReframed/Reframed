import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {NATIVE_MOUSE_SPRITE_TABLES} from './native-mouse-sprite-construction.js';
import {constructNativeSpriteReference,createNativeReferenceLink} from './native-reference-link.js';
import {createNativeAdjectivePredicate,NATIVE_ADJECTIVE_PREDICATE_TABLE} from './native-adjective-predicate.js';
import {createNativeSceneCandidateQuery} from './native-scene-candidate-query.js';
import {createNativePetSocialObjects} from './native-pet-social-objects.js';
import {createNativePetLocomotionVirtuals} from './native-pet-locomotion-virtuals.js';
import {createNativePetStartupWorldReferences} from './native-pet-startup-world-references.js';
// Entire Mouse+49c52d350..52dda9. Query41b990 and wrapper52e480 use
// borrowed candidate vectors; selected random candidates hold a real reference.
export function createNativeMouseTargetSelection(world){
 const nil=x=>x===null||x===0,call=(name,...args)=>{if(typeof world[name]!=='function')throw Error(`Native Mouse selection requires ${name}.`);const r=world[name](...args);if(r?.then)throw Error(`Native Mouse selection requires synchronous ${name}.`);return r;};
 const links=createNativeReferenceLink(world),references=createNativePetStartupWorldReferences(world);
 function allocate(){const pointer=call('allocateNativePetConstruction',1);if(!nil(pointer)){nativeRuntimeMemoryFor(pointer).bytes(pointer).fill(0);return pointer;}const error=call('getRawMemoryErrorState');error.parameter='0';error.code=1;call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);throw Object.assign(Error('Native Mouse selection allocation failure.'),{nativeCode:error.code});}
 let predicates;const local=new Proxy(world,{get(w,k){if(k==='invokeNativeAdjectivePredicateActorVirtual')return createNativePetSocialObjects(world).actorVirtual;if(k==='invokeNativeSceneCandidatePredicate')return(p,t,slot,...args)=>t===NATIVE_ADJECTIVE_PREDICATE_TABLE?predicates.invoke(p,t,slot,...args):call(k,p,t,slot,...args);return Reflect.get(w,k);}});
 predicates=createNativeAdjectivePredicate(local);
 function select(actor){
  const s=actor.execution,heap=nativeRuntimeMemoryFor(actor);if(!heap||s.field0!==NATIVE_MOUSE_SPRITE_TABLES.root)throw Error('Native Mouse selection requires canonical shared Mouse.');
  const bytes=call('getNativeMouseTargetSelectionStackBytes',actor,216);if(!(bytes instanceof Uint8Array)||bytes.length!==216)throw Error('Native Mouse selection requires216-byte stack.');
  const raw=heap.registerStackStorage(bytes),views=createNativeHeapRecordViews(heap,raw);for(const o of[0,12,16,20,24,148,152,156,160])views.pointers.add(o);
  const vector=views.record(0,12),cleanups=[];
  const retire=()=>cleanups.pop()();
  function dispose(){while(cleanups.length){try{retire();}catch(e){if(Number.isInteger(e?.nativeCode))dispose();throw e;}}}
  function filter(offset,a,b,c,clear=false){const p=predicates.construct(heap.bytes(raw,offset,52),0);cleanups.push(()=>predicates.destroy(p));if(clear)vector.field4=0;predicates.append(p,a,b,c);return p;}
  const blocked=(target,table=s.field0)=>{return(Number(world.invokeNativeMouseSelectionVirtual===undefined?createNativePetLocomotionVirtuals(world).invoke(actor,table,0x364,target):call('invokeNativeMouseSelectionVirtual',actor,table,0x364,target))&255)!==0;};
  try{
   vector.field0=null;vector.field4=0;vector.field8=0;vector.field0=allocate();cleanups.push(()=>{const pointer=vector.field0;if(!nil(pointer))call('freeNativePetConstruction',pointer);vector.field0=null;});
   const reference=constructNativeSpriteReference(views.record(12,16));cleanups.push(()=>links.destroy(reference,0));
   function search(p){
    const count=createNativeSceneCandidateQuery(local).query(world.global66a820,vector,p,0);if(count<=0)return{found:false};
    const sample=call('nextRandom');if(!Number.isInteger(sample)||sample<0||sample>32767)throw Error('Native Mouse selection requires MSVCRT rand result.');
    links.assign(reference,heap.readPointer(vector.field0,((sample>>2)%count)*4));
    if(!blocked(reference.fieldc))return{found:true,target:reference.fieldc};
    for(let i=0;i<count;i++){const backing=vector.field0,table=s.field0,target=heap.readPointer(backing,i*4);if(!blocked(target,table))return{found:true,target:heap.readPointer(vector.field0,i*4)};}
    return{found:false};
   }
   let result;
   if(!s.flag3d5c){result=search(filter(40,7,0,7));if(result.found){dispose();heap.releaseStackStorage(raw);return result.target;}retire();}
   result=search(filter(92,12,1,2,true));
   if(!result.found&&!s.flag3d5c){result=search(filter(40,2,0,16,true));if(!result.found)retire();}
   if(!result.found){result=search(filter(164,0,0,6,true));}
   if(!result.found){
    const shelf=s.flag3d5c&&(Number(world.invokeNativeMouseSelectionVirtual===undefined?references.shelfHere():call('invokeNativeMouseSelectionVirtual',actor,s.field0,0x350))&255);
    if(shelf){const ref=references.caseReference(views.record(148,16));cleanups.push(()=>links.destroy(ref,0));result={target:ref.fieldc};}
    else result={target:references.cursor()};
   }
   const target=result.target;dispose();heap.releaseStackStorage(raw);return target;
  }catch(e){if(Number.isInteger(e?.nativeCode)){dispose();heap.releaseStackStorage(raw);}throw e;}
 }
 return{select};
}
