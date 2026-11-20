import {createNativePetPreferredPlayTarget} from './native-pet-preferred-play-target.js';
import {createNativePetPlayTargets} from './native-pet-play-targets.js';
import {createNativeReferenceCandidateFilter} from './native-reference-candidate-filter.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeAdjectivePredicate} from './native-adjective-predicate.js';
import {createNativePetSocialObjects} from './native-pet-social-objects.js';
import {createNativeSocialCandidateQuery} from './native-social-candidate-query.js';
import {createNativePetStartupWorldReferences} from './native-pet-startup-world-references.js';
import {createNativeReferenceLink} from './native-reference-link.js';
import {createNativePetAreaExit} from './native-pet-area-exit.js';
import {createNativePetSocialAwareness} from './native-pet-social-awareness.js';
import {randomSample} from './goal-selection.js';
//84c572570..572765;844571e50..57239c;83c571a50..571c6f. Actual predicate/vector ownership.
//Preferred-target768 composes the actual personality favorite lookup.
export function createNativePetPlaySelection(world){
 const call=(name,...args)=>{if(typeof world[name]!=='function')throw Error(`Native play selection requires ${name}.`);const r=world[name](...args);if(r?.then)throw Error(`Native play selection requires synchronous ${name}.`);return r;},nil=x=>x===null||x===0,low=x=>(Number(x)&255)!==0;
 const known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address),social=createNativePetSocialObjects(world),vectors=createNativeSocialCandidateQuery(world),links=createNativeReferenceLink(world),references=createNativePetStartupWorldReferences(world);
 const local=new Proxy(world,{get(target,key){if(key==='invokeNativeAdjectivePredicateActorVirtual')return social.actorVirtual;return Reflect.get(target,key);}}),predicates=createNativeAdjectivePredicate(local);
 function invoke(actor,table,slot,...args){if(!known(table))return call('invokeUnknownNativePetPlaySelectionVirtual',actor,table,slot,...args);if(slot===0x84c)return select(actor);if(slot===0x844)return bury(actor);if(slot===0x83c)return selectFrom(actor,...args);return call('invokeUnknownNativePetPlaySelectionVirtual',actor,table,slot,...args);}
 function v(actor,slot,...args){const table=actor.execution.field0;if(world.invokeNativeGoalCandidateOwnerVirtual!==undefined)return call('invokeNativeGoalCandidateOwnerVirtual',actor,table,slot,...args);if(known(table)){if(slot===0x2b8)return((randomSample(()=>call('nextRandom'))>>2)%100)<args[0];if(slot===0x83c)return selectFrom(actor,...args);if(slot===0x768)return createNativePetPreferredPlayTarget(world).invoke(actor,table,slot,...args);if(slot===0x964||slot===0x968)return createNativePetPlayTargets(world).invoke(actor,table,slot,...args);if(slot===0x384)return social.query(actor,...args);if(slot===0x350)return references.shelfHere();if(slot===0x358)return createNativePetAreaExit(world).restricted(actor,...args);if(slot===0x34c)return createNativePetSocialAwareness(world).invoke(actor,table,slot,...args);}return call('invokeUnknownNativePetPlaySelectionVirtual',actor,table,slot,...args);}
 const free=p=>{if(!nil(p))call('freeNativePetConstruction',p);};
 function allocate(){const p=call('allocateNativePetConstruction',1);if(!nil(p)){nativeRuntimeMemoryFor(p).bytes(p).fill(0);return p;}const state=call('getRawMemoryErrorState');state.parameter='0';state.code=1;call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);throw Object.assign(Error('Native play selection allocation failed.'),{nativeCode:state.code});}
 function select(actor){const heap=nativeRuntimeMemoryFor(actor),bytes=call('getNativePetPlaySelectionStackBytes',60);if(!heap||!(bytes instanceof Uint8Array)||bytes.length!==60)throw Error('Native play selection requires shared actor and60-byte scratch.');const raw=heap.registerStackStorage(bytes);let predicate=null;
  try{predicate=predicates.construct(heap.bytes(raw,8,52),0);if(low(v(actor,0x2b8,50)))predicates.append(predicate,0,0,6);else for(const adjective of[15,16,18,30])predicates.append(predicate,adjective,2,0);const result=v(actor,0x83c,predicate,1),retiring=predicate;predicate=null;predicates.destroy(retiring);heap.releaseStackStorage(raw);return result;}
  catch(error){if(Number.isInteger(error?.nativeCode)){if(predicate)predicates.destroy(predicate);heap.releaseStackStorage(raw);}throw error;}
 }
 // FindBuryToy 844 571e50..57239c (0xe8-byte frame). On a 50% roll: GenericFindToyMatch
 // (+83c, flag 0) of adjective 8 <= 99. Otherwise adjective 2 == 29 (A) and 2 == 4 (B);
 // with either found and a 75% roll it answers A, or B, or (both found) A on a 50% roll;
 // else adjective 8 <= 99 and 15, 16, 18 and 30 <= 0.
 function bury(actor){const heap=nativeRuntimeMemoryFor(actor),bytes=call('getNativePetPlaySelectionStackBytes',0xe8);if(!heap||!(bytes instanceof Uint8Array)||bytes.length!==0xe8)throw Error('Native bury-toy selection requires shared actor and 0xe8-byte frame.');const raw=heap.registerStackStorage(bytes),live=[];
  const make=(offset,terms)=>{const p=predicates.construct(heap.bytes(raw,offset,52),0);live.push(p);for(const [a,op,value] of terms)predicates.append(p,a,op,value);return p;};
  const finish=result=>{while(live.length)predicates.destroy(live.pop());heap.releaseStackStorage(raw);return result;};
  try{
   if(low(v(actor,0x2b8,50)))return finish(v(actor,0x83c,make(0x80,[[8,2,99]]),0));
   const first=v(actor,0x83c,make(0x4c,[[2,0,29]]),0),second=v(actor,0x83c,make(0x0c,[[2,0,4]]),0);
   if((!nil(first)||!nil(second))&&low(v(actor,0x2b8,75))){if(nil(first))return finish(second);if(nil(second))return finish(first);return finish(low(v(actor,0x2b8,50))?first:second);}
   return finish(v(actor,0x83c,make(0xb4,[[8,2,99],[15,2,0],[16,2,0],[18,2,0],[30,2,0]]),0));
  }catch(error){if(Number.isInteger(error?.nativeCode)){while(live.length)predicates.destroy(live.pop());heap.releaseStackStorage(raw);}throw error;}
 }
 function selectFrom(actor,predicate,flag){const heap=nativeRuntimeMemoryFor(actor);if(!heap)throw Error('Native play selection requires shared actor.');const raw=heap.registerStackStorage(new Uint8Array(28)),views=createNativeHeapRecordViews(heap,raw);for(const offset of[0,12,16,20,24])views.pointers.add(offset);const vector=views.record(0,12);let ready=false,reference=null;
  const cleanup=(storageFirst=true)=>{ready=false;let storage,count;if(storageFirst){storage=vector.field0;count=vector.field4;}else{count=vector.field4;storage=vector.field0;}vectors.destroyRows(storage,count);free(count!==0?vector.field0:storage);};
  const finish=(result,storageFirst=true)=>{cleanup(storageFirst);heap.releaseStackStorage(raw);return result;};
  try{vector.field0=null;vector.field4=0;vector.field8=0;vector.field0=allocate();ready=true;
   if(low(flag)){const prior=v(actor,0x768);if(!nil(prior)&&!low(v(actor,0x358,prior))&&!low(v(actor,0x2b8,25)))return finish(prior);}
   const count=v(actor,0x384,0,0,vector,0,0);
   if((count===0||low(v(actor,0x2b8,50)))&&low(v(actor,0x350))&&!low(v(actor,0x34c))){reference=references.caseReference(views.record(12,16));v(actor,0x384,0,reference.fieldc,vector,0,1);const retiring=reference;reference=null;links.destroy(retiring,0);}
   v(actor,0x964,vector);if(v(actor,0x968,vector)===0)return finish(null,false);
   const filtered=world.filterNativePetPlayCandidates4c9520===undefined?createNativeReferenceCandidateFilter(world).filter(predicate,vector,0):call('filterNativePetPlayCandidates4c9520',predicate,vector,0);if(filtered===0)return finish(null,false);
   const index=(randomSample(()=>call('nextRandom'))>>2)%filtered,storage=vector.field0,result=vectors.refAt(storage,index).fieldc;return finish(result);
  }catch(error){if(Number.isInteger(error?.nativeCode)){if(reference)links.destroy(reference,0);if(ready)cleanup();heap.releaseStackStorage(raw);}throw error;}
 }
 return{invoke,select,bury,selectFrom};
}
