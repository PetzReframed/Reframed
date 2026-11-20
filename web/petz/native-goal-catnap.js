import {runNativeSynchronousTask,resolveNativeTaskResultTask} from './native-runtime-continuation.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeGoalTargetTypes} from './native-goal-target-types.js';
import {createNativeGoalChaseFilter} from './native-goal-chase-filter.js';
import {createNativePlanCatMoment} from './native-plan-cat-moment.js';
import {createNativePetGoalPause} from './native-pet-goal-pause.js';
import {createNativePetNestingTarget} from './native-pet-nesting-target.js';
import {createNativePetBasketHelpers} from './native-pet-basket-helpers.js';
import {createNativePetStartupWorldReferences} from './native-pet-startup-world-references.js';
import {createNativeSceneCandidateQuery} from './native-scene-candidate-query.js';
import {createNativeAdjectivePredicate,NATIVE_ADJECTIVE_PREDICATE_TABLE} from './native-adjective-predicate.js';
import {createNativeReferenceLink} from './native-reference-link.js';
import {getNativePetUpdateBrainValue} from './native-pet-update.js';
import {randomSample} from './goal-selection.js';
// Goal12 CatNap/table5be358, complete538cf0..539d93; status-3 table539d94,
// final phase table539db4. 456 automatic bytes (sub esp,1c8): the borrowed
// candidate vector at +0 accumulates across every scene and Case search.
// Predicates and Case temporaries keep their original frame offsets.
export function createNativeGoalCatnap(world){
 const known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address),nil=x=>x===null||x===0,low=x=>(Number(x)&255)!==0;
 const call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native catnap goal requires ${n}.`);const r=world[n](...a);if(r?.then)throw Error(`Native catnap goal requires synchronous ${n}.`);return r;},children=createNativeGoalChaseFilter(world),managers=createNativePlanCatMoment(world);
 function child(a,t,slot,...args){if(world.invokeNativeCatnapGoalVirtual!==undefined)return call('invokeNativeCatnapGoalVirtual',a,t,slot,...args);if(known(t)){if(slot===0x270)return createNativeGoalTargetTypes(world).invoke(a,t,slot,...args);if(slot===0x3a0)return createNativePetGoalPause(world).child(a,t,slot,...args);if(slot===0x8e0)return createNativePetNestingTarget(world).invoke(a,t,slot,...args);if(slot===0x4b0)return createNativePetBasketHelpers(world).invoke(a,t,slot,...args);if(slot===0x350)return createNativePetStartupWorldReferences(world).shelfHere();}return children.child(a,t,slot,...args);}
 function* managerTask(a,m,t,slot,...args){if(world.invokeNativeCatnapGoalManagerVirtual!==undefined)return yield* resolveNativeTaskResultTask(call('invokeNativeCatnapGoalManagerVirtual',a,m,t,slot,...args));return yield* resolveNativeTaskResultTask(managers.managerVirtualTask(a,m,t,slot,...args));}
 function* executeTask(input,goal){
  const actor=known(input.execution.field0)?input:call('castNativeGoalCandidateOwnerToPet',input,0,0x649510,0x6477a0,1),heap=nativeRuntimeMemoryFor(actor),bytes=call('getNativeCatNapGoalStackBytes',456);if(!heap||!(bytes instanceof Uint8Array)||bytes.length!==456)throw Error('Native catnap goal requires shared actor and456 automatic bytes.');
  const raw=heap.registerStackStorage(bytes),views=createNativeHeapRecordViews(heap,raw),s=actor.execution,links=createNativeReferenceLink(world);views.pointers.add(0);
  const inherited=children.child,local=new Proxy(world,{get(w,key){if(key==='invokeNativeAdjectivePredicateActorVirtual')return (a,t,slot,...args)=>slot===0x68?scene.invokeActor(a,slot):inherited(a,t,slot,...args);if(key==='invokeNativeSceneCandidatePredicate')return (p,t,slot,...args)=>t===NATIVE_ADJECTIVE_PREDICATE_TABLE?predicates.invoke(p,t,slot,...args):call(key,p,t,slot,...args);return Reflect.get(w,key);}}),predicates=createNativeAdjectivePredicate(local),scene=createNativeSceneCandidateQuery(local),references=createNativePetStartupWorldReferences(world);
  const v=(slot,...args)=>child(actor,s.field0,slot,...args),mTask=function*(slot,...args){const r=s.field3d50;return yield* managerTask(actor,r,r.field0,slot,...args);},roll=()=>(randomSample(()=>call('nextRandom'))>>2)%100;
  let vector=null,predicate=null,temporary=null;
  // 4032e0 sites unlink out of line; 481e80 unlinks inline. Both relink through +130.
  function assign(r,target,indirect){if(target===r.fieldc)return target;const next=r.field4;if(next!==r){if(indirect)links.detach(r);else{next.field8=r.field8;r.field8.field4=r.field4;r.field8=r;r.field4=r;}}r.fieldc=target;if(!nil(target)){const offset=(target.field130.field4+0x130)|0;if(r.field0?.address===0x5b57ec)links.link(r,call('resolveReferenceLinkHead',target,offset));else call('linkBallStateResource',r,r.field0,target,offset);}return target;}
  function both(target,indirect){assign(goal.field40.field8,target,indirect);assign(goal.field8,target,indirect);}
  function build(offset,rows){predicate=predicates.construct(heap.bytes(raw,offset,52),0);for(const [adjective,operator,threshold] of rows)predicates.append(predicate,adjective,operator,threshold);return predicate;}
  function release(){const p=predicate;predicate=null;predicates.destroy(p);}
  function searchScene(offset,rows,selectFirst=false){build(offset,rows);scene.query(world.global66a820,vector,predicate,0);if(selectFirst){const found=v(0x8e0,vector);release();return found;}release();return v(0x8e0,vector);}
  // 4e0950 Case temporary; 4c0c90 appends the Case host's matching children.
  function searchCase(tempOffset,detach,derived=!detach){for(const n of[0,4,8,12])views.pointers.add(tempOffset+n);temporary=references.caseReference(views.record(tempOffset,16));const host=temporary.fieldc.execution.field3430;scene.enumerate(host,vector,predicate,0);const r=temporary;temporary=null;if(derived)r.field0={address:0x5b1524};retireTemporary(r,detach);}
  function retireTemporary(r,detach){const next=r.field4;r.field0={address:0x5a76ac};if(next===r)return;if(detach)links.detach(r);else{next.field8=r.field8;r.field8.field4=r.field4;r.field8=r;r.field4=r;}}
  const nest=[[0,0,6],[23,1,75],[8,1,75]];
  function* body(){
   const status=goal.field34;goal.flag139=0;
   if(status===4){(yield* mTask(0xc)).field34=5;return;}
   if(status===3){const phase=goal.field3c,next=[3,1,6,3,6,null,6,1][phase-1];if(next===null){(yield* mTask(0xc)).field34=5;return;}goal.field3c=next===undefined?(phase+1)|0:next;(yield* mTask(0xc)).field34=0;(yield* mTask(0x14));return;}
   if(status!==0)return;
   vector=views.record(0,12);vector.field4=0;vector.field8=0;vector.field0=null;
   const allocated=call('allocateNativePetConstruction',1);if(nil(allocated)){vector=null;const e=call('getRawMemoryErrorState');e.parameter='0';e.code=1;call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);throw Object.assign(Error('Native catnap goal allocation failed.'),{nativeCode:e.code});}vector.field0=allocated;heap.bytes(allocated).fill(0);
   goal.flag138=1;goal.field44=-1;let selected=null;
   const table=s.field0,holder=child(actor,table,0x340,actor);if(low(child(actor,table,0x270,holder)))v(0x3a0,-1,666);
   if(goal.field3c===1){
    // Biorhythm row8 (+160) against 4db2b0's constant30.
    const value=world.getPetUpdateBrainValue===undefined?getNativePetUpdateBrainValue(actor,s.field4b64.field9b0,0x160,world):call('getPetUpdateBrainValue',actor,s.field4b64.field9b0,0x160);
    if(!(value>30)){
     selected=searchScene(0x4c,[[2,0,2]]);
     if(!nil(selected)&&roll()<90&&(s.field4900&65535)===65535){if(v(0x4b0,selected)===0)goal.field3c=7;}
     else if(low(v(0x350))){build(0x84,[[2,0,2]]);searchCase(0x188,true);release();selected=v(0x8e0,vector);if(!nil(selected)&&roll()<45&&v(0x4b0,selected)===0)goal.field3c=8;}
    }
    if(goal.field3c===1){
     selected=searchScene(0xb8,[[2,0,7]]);
     if(nil(selected)||roll()<10)selected=searchScene(0x154,[[2,0,18]]);
     if(nil(selected))goal.field3c=2;
     else if(v(0x33c,selected)===0){both(selected,true);goal.field44=64;goal.field6c=0;}
    }
   }
   if(goal.field3c===2){
    vector.field4=0;
    if(low(v(0x350))){build(0x120,[[2,0,7]]);searchCase(0x1a8,false);release();}
    selected=v(0x8e0,vector);
    if(nil(selected)||roll()<10){build(0xec,[[2,0,18]]);searchCase(0x198,false);release();selected=v(0x8e0,vector);}
    if(!nil(selected)){both(selected,true);goal.field44=96;}else goal.field3c=3;
   }
   if(goal.field3c===3){
    if(nil(selected))selected=searchScene(0x1c,nest,true);
    if(!nil(selected)){both(selected,true);goal.field44=13;}else{selected=null;goal.field3c=4;}
   }
   if(goal.field3c===4){
    build(0x1c,nest);if(low(v(0x350)))searchCase(0x1b8,false,false);
    selected=v(0x8e0,vector);if(!nil(selected)){both(selected,false);goal.field44=96;}else goal.field3c=5;release();
   }
   if(goal.field3c===7){both(selected,false);goal.field44=40;goal.field68=0;goal.flagac=0;}
   if(goal.field3c===8){both(selected,false);goal.field44=96;}
   goal.field6c=0;goal.field70=0;
   switch(goal.field3c){
    case 0:v(0x3a0,-1,666);assign(goal.field8,null,false);goal.field44=13;goal.field68=36;goal.field6c=443;break;
    case 1:case 2:goal.field68=0;goal.field6c=0;break;
    case 3:goal.field68=0;break;
    case 5:goal.field68=8;goal.field70=1;goal.field44=13;assign(goal.field40.field8,goal.field14,false);break;
    case 6:goal.field44=53;goal.field68=455;goal.field6c=0;goal.field70=0;break;
   }
   const data=vector.field0;vector=null;call('freeNativePetConstruction',data);
  }
  try{yield* body();}catch(error){if(Number.isInteger(error?.nativeCode)){if(temporary)retireTemporary(temporary,true);if(predicate)predicates.destroy(predicate);if(vector)call('freeNativePetConstruction',vector.field0);heap.releaseStackStorage(raw);}throw error;}heap.releaseStackStorage(raw);
 }
 return{execute:(...args)=>runNativeSynchronousTask(executeTask(...args)),executeTask,child};
}
