import {createNativePetNestingTarget} from './native-pet-nesting-target.js';
import {createNativeSceneCandidateQuery} from './native-scene-candidate-query.js';
import {createNativeAdjectivePredicate,NATIVE_ADJECTIVE_PREDICATE_TABLE} from './native-adjective-predicate.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {constructNativeSpriteReference,createNativeReferenceLink} from './native-reference-link.js';
import {createNativeGoalChaseFilter} from './native-goal-chase-filter.js';

//putToBed547450..547963. Repair the original omitted acquisition: enumerate
//recursive scene candidates using its predicate before passing the vector to8e0.
export function createNativeGoalPutToBedFilter(world){
 const call=(name,...args)=>{if(typeof world[name]!=='function')throw Error(`Native putToBed requires ${name}.`);const value=world[name](...args);if(value?.then)throw Error(`Native putToBed requires synchronous ${name}.`);return value;};
 const known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address),nil=x=>x===null||x===0,low=x=>(Number(x)&255)!==0;
 const inherited=createNativeGoalChaseFilter(world).child,v=(a,s,...args)=>s===0x8e0&&world.invokeNativeGoalCandidateOwnerVirtual===undefined?createNativePetNestingTarget(world).invoke(a,a.execution.field0,s,...args):inherited(a,a.execution.field0,s,...args),empty=()=>('global66acf8'in world?world.global66acf8:call('getNativeNullSprite'));
 function filter(descriptor,owner,mode,_priority,priorityOut,first,second,_value28,_value2c,_value30){
  const actor=known(owner?.execution?.field0)?owner:call('castNativeGoalCandidateOwnerToPet',owner,0,0x649510,0x6477a0,1),allowChild=descriptor.flag1b,allowInfant=descriptor.flag1a,allowAttached=descriptor.flag19;
  if((actor.execution.field4900&65535)!==65535&&!low(allowAttached))return 0;
  if(low(v(actor,0x47c))&&!low(allowInfant))return 0;
  if(low(v(actor,0x480))&&!low(allowChild))return 0;
  if(mode!==3||nil(call('getShell').field30)||(actor.execution.field4900&65535)===65535)return 0;
  const heap=nativeRuntimeMemoryFor(actor);if(!heap)throw Error('Native putToBed requires shared actor.');const bytes=call('getNativeGoalPutToBedFilterStackBytes',100);if(!(bytes instanceof Uint8Array)||bytes.length!==100)throw Error('Native putToBed requires exact100-byte scratch.');
  const raw=heap.registerStackStorage(bytes),views=createNativeHeapRecordViews(heap,raw),links=createNativeReferenceLink(world);for(const offset of[4,16,20,24,28,32,36,40,44])views.pointers.add(offset);let active=null,predicate=null,vector=null;const local=new Proxy(world,{get(w,key){if(key==='invokeNativeAdjectivePredicateActorVirtual')return (a,t,s,...args)=>s===0x68?scene.invokeActor(a,s):inherited(a,t,s,...args);if(key==='invokeNativeSceneCandidatePredicate')return (p,t,s,...args)=>t===NATIVE_ADJECTIVE_PREDICATE_TABLE?predicates.invoke(p,t,s,...args):call(key,p,t,s,...args);return Reflect.get(w,key);}}),predicates=createNativeAdjectivePredicate(local),scene=createNativeSceneCandidateQuery(local);
  const ref=(offset,target)=>{active=constructNativeSpriteReference(views.record(offset,16));links.assign(active,target);return active;},finish=value=>{heap.releaseStackStorage(raw);return value;};
  const retire=(inline=false)=>{const r=active;active=null;if(inline){const next=r.field4;if(next!==r){next.field8=r.field8;r.field8.field4=r.field4;}}else links.destroy(r,0);};
  try{
   if(!nil(first.fieldc)){if(v(first.fieldc,0x18c,0)===4)return finish(0);if(v(first.fieldc,0x18c,0)===5)return finish(0);}
   const captured=first.fieldc;let missing=nil(captured);if(!missing)missing=captured===empty();
   if(!missing){if(v(captured,0x18c,8)<75)return finish(0);if(v(first.fieldc,0x18c,23)<75)return finish(0);}
   else{
    predicate=predicates.construct(heap.bytes(raw,48,52),0);vector=views.record(4,12);vector.field0=null;vector.field4=0;vector.field8=0;
    const allocated=call('allocateNativePetConstruction',1);if(nil(allocated)){vector=null;const e=call('getRawMemoryErrorState');e.parameter='0';e.code=1;call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);throw Object.assign(Error('Native nesting allocation failed.'),{nativeCode:e.code});}vector.field0=allocated;heap.bytes(allocated).fill(0);
    predicates.append(predicate,0,0,6);predicates.append(predicate,23,1,75);predicates.append(predicate,8,1,75);
    scene.query(world.global66a820,vector,predicate,2);
    const selected=v(actor,0x8e0,vector),temporary=ref(32,selected);links.assign(first,temporary.fieldc);retire();const absent=nil(first.fieldc);
    const old=vector.field0;vector=null;call('freeNativePetConstruction',old);const p=predicate;predicate=null;predicates.destroy(p);if(absent)return finish(0);
   }
   let count=world.global66a860,registry,embedded=false;
   if(count===undefined){registry=world.global66a85c;if(registry!==null&&typeof registry==='object'){const captured=registry.field4;embedded=Number.isInteger(captured);if(embedded)count=captured;}}
   const id=actor.execution.field4900&65535;
   if(!Number.isInteger(count))throw Error('Native putToBed requires global66a860.');let target=null;
   if(count>0){const storage=embedded?registry.field0:world.global66a85c,rows=nativeRuntimeMemoryFor(storage)?.pointerWords(storage)??storage;for(let i=0;i<count;i++)if((rows[i].execution.field3694&65535)===id){target=rows[i];break;}}
   const selected=ref(16,target);
   if(!low(v(selected.fieldc,0x47c))){retire();return finish(0);}
   const peer=second.fieldc;
   if(nil(peer)||peer===empty())links.assign(second,selected.fieldc);
   else if(peer!==selected.fieldc){retire(true);return finish(0);}
   priorityOut.field0=98;retire();return finish(100);
  }catch(error){if(Number.isInteger(error?.nativeCode)){if(active)links.destroy(active,0);if(vector)call('freeNativePetConstruction',vector.field0);if(predicate)predicates.destroy(predicate);heap.releaseStackStorage(raw);}throw error;}
 }
 return{filter};
}
