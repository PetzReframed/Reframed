import {createNativeGoalManagerQueries} from './native-goal-manager-queries.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeReferenceLink} from './native-reference-link.js';
import {createNativeGoalGiftFilter} from './native-goal-gift-filter.js';
import {createNativeAdjectivePredicate,NATIVE_ADJECTIVE_PREDICATE_TABLE} from './native-adjective-predicate.js';
import {createNativeSceneCandidateQuery} from './native-scene-candidate-query.js';
import {getNativeGoalRegistry} from './native-behavior-registry.js';
import {createNativePersonalityTraitScoring} from './native-personality-trait-scoring.js';
//spraySprite54cc20..54d1bd. Aligned automatic storage retains untouched
//configuration DWORDs and the native partial-DL write in the814 flag argument.
export function createNativeGoalSprayFilter(world){
 const call=(name,...args)=>{if(typeof world[name]!=='function')throw Error(`Native spray filter requires ${name}.`);const r=world[name](...args);if(r?.then)throw Error(`Native spray filter requires synchronous ${name}.`);return r;},nil=x=>x===null||x===0,low=x=>(Number(x)&255)!==0;
 const known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address),child=createNativeGoalGiftFilter(world).child,v=(a,s,...args)=>child(a,a.execution.field0,s,...args),empty=()=>('global66acf8'in world?world.global66acf8:call('getNativeNullSprite'));
 function filter(descriptor,owner,mode,priority,priorityOut,first,second,value28,_value2c,_value30){
  const actor=known(owner?.execution?.field0)?owner:call('castNativeGoalCandidateOwnerToPet',owner,0,0x649510,0x6477a0,1),allowChild=descriptor.flag1b,allowInfant=descriptor.flag1a,allowAttached=descriptor.flag19;
  if((actor.execution.field4900&65535)!==65535&&!low(allowAttached))return 0;
  if(low(v(actor,0x47c))&&!low(allowInfant)||low(v(actor,0x480))&&!low(allowChild))return 0;
  if(mode!==0||nil(call('getShell').field30)||!low(v(actor,0x7e8)))return 0;
  if(!nil(first.fieldc)){if(v(first.fieldc,0x18c,0)===4)return 0;if(v(first.fieldc,0x18c,0)===5)return 0;}
  if(!low(v(actor,0x26c,second.fieldc))||low(v(actor,0x7e0,second.fieldc,priority,0)))return 0;
  let matched=-1;
  if(priority>=24&&priority<=37){const manager=second.fieldc.execution.field3d50,token=world.invokeNativeGoalSprayManagerVirtual===undefined?createNativeGoalManagerQueries(world).invoke(manager,manager.field0,0xc):call('invokeNativeGoalSprayManagerVirtual',manager,manager.field0,0xc),index=token.field4;if(index<0)return 0;const registry=world.getNativeGoalRegistry===undefined?getNativeGoalRegistry(world):call('getNativeGoalRegistry');if(index>=registry.field4)return 0;const storage=registry.field0,entry=nativeRuntimeMemoryFor(storage)?.readPointer(storage,index*4)??storage[index];if(nil(entry)||descriptor.field20!==entry.field20)return 0;matched=priority;}
  else if(priority!==-1&&priority!==19)return 0;
  const heap=nativeRuntimeMemoryFor(actor),bytes=call('getNativeGoalSprayFilterStackBytes',124);if(!heap||!(bytes instanceof Uint8Array)||bytes.length!==124)throw Error('Native spray filter requires shared actor and124-byte scratch.');
  const raw=heap.registerStackStorage(bytes),views=createNativeHeapRecordViews(heap,raw),data=new DataView(raw.buffer,raw.byteOffset,124),links=createNativeReferenceLink(world);views.pointers.add(28);data.setInt32(8,matched,true);heap.writePointer(raw,12,descriptor);data.setFloat64(16,1,true);let vector=null,predicate=null,value=null;
  const local=new Proxy(world,{get(w,k){if(k==='invokeNativeAdjectivePredicateActorVirtual')return(a,t,s,...args)=>s===0x68?scene.invokeActor(a,s):child(a,t,s,...args);if(k==='invokeNativeSceneCandidatePredicate')return(p,t,s,...args)=>t===NATIVE_ADJECTIVE_PREDICATE_TABLE?predicates.invoke(p,t,s,...args):call(k,p,t,s,...args);return Reflect.get(w,k);}}),predicates=createNativeAdjectivePredicate(local),scene=createNativeSceneCandidateQuery(local);
  const cleanup=()=>{if(predicate){const p=predicate;predicate=null;predicates.destroy(p);}if(vector){const p=vector.field0;vector=null;if(!nil(p))call('freeNativePetConstruction',p);}},finish=r=>{heap.releaseStackStorage(raw);return r;};
  try{
   let absent=nil(first.fieldc);if(!absent){const target=empty();absent=first.fieldc===target;}
   if(absent){vector=views.record(28,12);vector.field0=null;vector.field4=0;vector.field8=0;const p=call('allocateNativePetConstruction',1);if(nil(p)){vector=null;const e=call('getRawMemoryErrorState');e.parameter='0';e.code=1;call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);throw Object.assign(Error('Native spray allocation failed.'),{nativeCode:e.code});}vector.field0=p;heap.bytes(p).fill(0);
    predicate=predicates.construct(heap.bytes(raw,72,52),0);data.setInt32(12,27,true);predicates.append(predicate,2,0,27);
    const count=scene.query(world.global66a820,vector,predicate,2);if(count===0){cleanup();return finish(0);}
    const index=(call('nextRandom')>>2)%count,storage=vector.field0,target=heap.readPointer(storage,index*4);links.assign(first,target);cleanup();
   }
   if(low(v(actor,0x35c,first.fieldc))||v(first.fieldc,0x18c,2)!==27)return finish(0);
   const target=first.fieldc;if(v(target,0x18c,8)===100)return finish(0);
   const table=actor.execution.field0,flag=((priority&0xffffff00)|Number(priority!==data.getInt32(8,true)))|0;
   for(const i of[2,3,6,7,8])data.setInt32(72+i*4,0,true);const config=Array.from({length:9},(_,i)=>data.getInt32(72+i*4,true));
   if(!low(child(actor,table,0x814,second,...config,flag)))return finish(0);
   if(priority===19){const threshold=v(actor,0x7f8);if(((call('nextRandom')>>2)%100)>=threshold)return finish(0);data.setFloat64(16,10,true);value28.field0=1;}
   else if(priority===data.getInt32(8,true)){data.setFloat64(16,10,true);value28.field0=0;}
   priorityOut.field0=98;value=views.record(40,32);value.field4=100;value.field8=100;value.fieldc=100;value.flag10=1;value.flag11=0;value.flag12=0;value.field14=0;value.field18=60;value.field1c=0;value.field0=0x5b68a0;
   const personality=v(actor,0x2ec),score=world.evaluateNativeSocialGoalTrait530a80===undefined?createNativePersonalityTraitScoring(world).trait(personality,value,10):call('evaluateNativeSocialGoalTrait530a80',personality,value,10);data.setInt32(12,score,true);value.field0=0x5b6888;value=null;
   const result=Math.trunc(data.getInt32(12,true)*data.getFloat64(16,true));return finish(result>=-9223372036854775808&&result<9223372036854775808?result|0:0);
  }catch(error){if(Number.isInteger(error?.nativeCode)){if(value)value.field0=0x5b6888;cleanup();heap.releaseStackStorage(raw);}throw error;}
 }
 return{filter};
}
