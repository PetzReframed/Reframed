import {createNativeGoalManagerQueries} from './native-goal-manager-queries.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeReferenceLink,constructNativeSpriteReference} from './native-reference-link.js';
import {createNativeGoalGiftFilter} from './native-goal-gift-filter.js';
import {createNativePersonalityTraitScoring} from './native-personality-trait-scoring.js';
import {createNativeAdjectivePredicate,NATIVE_ADJECTIVE_PREDICATE_TABLE} from './native-adjective-predicate.js';
import {createNativeSceneCandidateQuery} from './native-scene-candidate-query.js';
import {createNativePersonalityTraitDescriptor} from './native-personality-trait-descriptor.js';
import {createNativeTraitMapping} from './native-trait-mapping.js';
import {createNativeGoalHistoryQuery} from './native-goal-history-query.js';
import {randomSample} from './goal-selection.js';
import {createNativePersonalityGoalScoring} from './native-personality-goal-scoring.js';
//watchObject550b90..55128b. Predicate destruction precedes random choice.
//Borrowed vector0 overlays owned reference0; descriptor36 becomes affinity36.
export function createNativeGoalWatchFilter(world){
 const call=(name,...args)=>{if(typeof world[name]!=='function')throw Error(`Native watch filter requires ${name}.`);const r=world[name](...args);if(r?.then)throw Error(`Native watch filter requires synchronous ${name}.`);return r;},nil=x=>x===null||x===0,low=x=>(Number(x)&255)!==0;
 const known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address),child=createNativeGoalGiftFilter(world).child,v=(a,s,...args)=>child(a,a.execution.field0,s,...args),empty=()=>('global66acf8'in world?world.global66acf8:call('getNativeNullSprite')),cursor=()=>('global66a338'in world?world.global66a338:call('getNativeCursorSprite4ba5a0'));
 const managerCall=(manager,table,slot,...args)=>world.invokeNativeGoalWatchManagerVirtual===undefined?createNativeGoalManagerQueries(world).invoke(manager,table,slot,...args):call('invokeNativeGoalWatchManagerVirtual',manager,table,slot,...args);
 function filter(descriptor,owner,mode,priority,priorityOut,first,second,_value28,_value2c,_value30){
  const actor=known(owner?.execution?.field0)?owner:call('castNativeGoalCandidateOwnerToPet',owner,0,0x649510,0x6477a0,1);
  if(mode!==0&&mode!==3||!low(v(actor,0x7e8)))return 0;
  if(!nil(first.fieldc)){if(v(first.fieldc,0x18c,0)===4)return 0;if(v(first.fieldc,0x18c,0)===5)return 0;}
  const manager=actor.execution.field3d50,table=manager.field0,token=managerCall(manager,table,0xc),id=token.field4,liveManager=actor.execution.field3d50;if(!nil(managerCall(liveManager,table,8,id,0,0,0)))return 0;
  if(priority!==19&&priority!==21)return 0;
  const heap=nativeRuntimeMemoryFor(actor),bytes=call('getNativeGoalWatchFilterStackBytes',156);if(!heap||!(bytes instanceof Uint8Array)||bytes.length!==156)throw Error('Native watch filter requires shared actor and156-byte scratch.');
  const raw=heap.registerStackStorage(bytes),views=createNativeHeapRecordViews(heap,raw),data=new DataView(raw.buffer,raw.byteOffset,156),links=createNativeReferenceLink(world),refs=[];heap.writePointer(raw,36,descriptor);let activeValue=null,persistent=null,vector=null,predicate=null;
  const finish=result=>{if(persistent){persistent.field0=0x5b6888;persistent=null;}heap.releaseStackStorage(raw);return result;};
  function ref(offset,target){for(let n=0;n<16;n+=4)views.pointers.add(offset+n);const r=constructNativeSpriteReference(views.record(offset,16));refs.push(r);links.assign(r,target);return r;}
  function retire(inline=false){const r=refs.pop();if(!inline)links.destroy(r,0);else{const next=r.field4;if(next!==r){next.field8=r.field8;r.field8.field4=r.field4;}}}
  function value(offset,base,variation){const r=views.record(offset,32);activeValue=r;r.fieldc=100;r.flag10=1;r.flag11=0;r.flag12=0;r.field4=base;r.field8=variation;r.field14=0;r.field18=60;r.field1c=0;r.field0=0x5b68a0;return r;}
  function endValue(){activeValue.field0=0x5b6888;activeValue=null;}
  function trait(offset,base,index){const r=value(offset,base,75),p=v(actor,0x2ec),score=world.evaluateNativeSocialGoalTrait530a80===undefined?createNativePersonalityTraitScoring(world).trait(p,r,index):call('evaluateNativeSocialGoalTrait530a80',p,r,index);endValue();return score;}
  const local=new Proxy(world,{get(w,k){if(k==='invokeNativeAdjectivePredicateActorVirtual')return(a,t,s,...args)=>s===0x68?scene.invokeActor(a,s):child(a,t,s,...args);if(k==='invokeNativeSceneCandidatePredicate')return(p,t,s,...args)=>t===NATIVE_ADJECTIVE_PREDICATE_TABLE?predicates.invoke(p,t,s,...args):call(k,p,t,s,...args);return Reflect.get(w,k);}}),predicates=createNativeAdjectivePredicate(local),scene=createNativeSceneCandidateQuery(local);
  function cleanupVector(){if(vector){const p=vector.field0;vector=null;if(!nil(p))call('freeNativePetConstruction',p);}}
  function cleanupPredicate(){if(predicate){const p=predicate;predicate=null;predicates.destroy(p);}}
  try{
   const supplied=first.fieldc;let missing=nil(supplied);if(!missing)missing=supplied===empty();
   if(!missing){if(low(v(actor,0x35c,supplied))&&!low(v(first.fieldc,0x260)))return finish(0);if(v(first.fieldc,0x18c,28)<50||v(first.fieldc,0x18c,8)===100)return finish(0);}
   else{views.pointers.add(0);vector=views.record(0,16);vector.field0=null;vector.field4=0;vector.field8=0;const p=call('allocateNativePetConstruction',1);if(nil(p)){vector=null;const e=call('getRawMemoryErrorState');e.parameter='0';e.code=1;call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);throw Object.assign(Error('Native watch allocation failed.'),{nativeCode:e.code});}vector.field0=p;heap.bytes(p).fill(0);predicate=predicates.construct(heap.bytes(raw,40,52),0);predicates.append(predicate,2,0,21);const count=scene.query(world.global66a820,vector,predicate,0);cleanupPredicate();if(count===0){cleanupVector();return finish(0);}
    const index=(randomSample(()=>call('nextRandom'))>>2)%count,target=heap.readPointer(vector.field0,index*4),selected=ref(20,target);links.assign(first,selected.fieldc);retire();if(nil(first.fieldc)){cleanupVector();return finish(0);}const allowed=v(actor,0x364,first.fieldc);cleanupVector();if(!low(allowed))return finish(0);
   }
   if(low(v(first.fieldc,0x260))){const saved=heap.readPointer(raw,36),goalId=saved.field20,manager=actor.execution.field3d50;if(low(createNativeGoalHistoryQuery(world).recent(manager,goalId,180))&&((randomSample(()=>call('nextRandom'))>>2)%100)<95)return finish(0);}
   if(!low(v(actor,0x7f0,first.fieldc))||low(v(actor,0x7f4,first.fieldc)))return finish(0);
   const blank=ref(20,empty()),target=first.fieldc;if(target===blank.fieldc)data.setInt32(36,0,true);else{const retained=ref(0,target),r=value(124,100,100),p=v(actor,0x2ec),affinity=world.evaluateNativeSocialGoalRelationship530b00===undefined?createNativePersonalityGoalScoring(world).relationship(p,r,retained):call('evaluateNativeSocialGoalRelationship530b00',p,r,retained);data.setInt32(36,affinity,true);endValue();retire();}retire();
   let secondEmpty=nil(second.fieldc);if(!secondEmpty){const target=empty();secondEmpty=second.fieldc===target;}if(!secondEmpty){const target=cursor();if(second.fieldc!==target)return finish(0);}const cleared=ref(0,empty());links.assign(second,cleared.fieldc);retire(true);
   priorityOut.field0=75;persistent=value(92,-1,0);activeValue=null;const p=v(actor,0x2ec);if(world.readNativeWatchAttitude5303e0===undefined)createNativePersonalityTraitDescriptor(world).read(p,28,persistent);else call('readNativeWatchAttitude5303e0',p,28,persistent);createNativeTraitMapping(null,world).decay(persistent);
   const targetActor=first.fieldc,learnedBase=persistent.field4,targetValue=v(targetActor,0x18c,28),subtotal=((targetValue+persistent.field14)|0)+learnedBase|0,score=trait(40,100,7);return finish((subtotal+Math.trunc(score/3)+Math.trunc(data.getInt32(36,true)/3))|0);
  }catch(error){if(Number.isInteger(error?.nativeCode)){if(activeValue)endValue();while(refs.length)retire();cleanupPredicate();cleanupVector();if(persistent)persistent.field0=0x5b6888;heap.releaseStackStorage(raw);}throw error;}
 }
 return{filter};
}
