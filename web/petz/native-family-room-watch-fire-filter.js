import {nativeFamilyRoomBackgroundKind} from './native-family-room-background.js';
import {isNativeFamilyRoomBehaviorTable,createNativeFamilyRoomBehaviorRegistration} from './native-family-room-behavior-registration.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeReferenceLink,constructNativeSpriteReference,NATIVE_REFERENCE_LINK_BASE_VTABLE} from './native-reference-link.js';
import {createNativeGoalGiftFilter} from './native-goal-gift-filter.js';
import {createNativeAdjectivePredicate} from './native-adjective-predicate.js';
import {createNativeSceneCandidateQuery} from './native-scene-candidate-query.js';
import {createNativePersonalityTraitScoring} from './native-personality-trait-scoring.js';
import {createNativePersonalityGoalScoring} from './native-personality-goal-scoring.js';
import {createNativeGoalManagerQueries} from './native-goal-manager-queries.js';
// Original Family Room.env 1f80..27c7. The initial Fire-name check precedes
// automatic selection. The borrowed candidate vector is retired before scoring.
//551f70 sprintf uses the shared .data span66b3e8..66b408; the next
//global is initialized at551ebc. Decimal DWORD output needs at most12 bytes.
export function createNativeFamilyRoomWatchFireFilter(world){
 const call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native watchFire requires ${n}.`);const r=world[n](...a);if(r?.then)throw Error(`Native watchFire requires synchronous ${n}.`);return r;},nil=x=>x===null||x===0,low=x=>(Number(x)&255)!==0;
 const known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address),fallback=createNativeGoalGiftFilter(world).child,v=(a,s,...args)=>child(a,a.execution.field0,s,...args),empty=()=>('global66acf8'in world?world.global66acf8:call('getNativeNullSprite'));
 function child(a,t,slot,...args){if(world.invokeNativeGoalCandidateOwnerVirtual===undefined&&known(t)&&slot===0x300){const heap=nativeRuntimeMemoryFor(a);if(!heap)throw Error('Native goal name requires shared actor.');if(world.global66b3e8===undefined)world.global66b3e8=heap.registerStaticStorage(new Uint8Array(32));const output=world.global66b3e8,bytes=heap.bytes(output),text=String(args[0]|0);if(bytes.length<text.length+1)throw Error('Native goal name requires writable static buffer.');for(let i=0;i<text.length;i++)bytes[i]=text.charCodeAt(i);bytes[text.length]=0;return output;}if(world.invokeNativeGoalCandidateOwnerVirtual===undefined&&slot===0x1e4&&nativeFamilyRoomBackgroundKind(t)==='background')return nativeRuntimeMemoryFor(a).bytes(a,0x3c70,1)[0];return fallback(a,t,slot,...args);}
 function string(value){if(typeof value==='string')return value.split('\0')[0];const h=nativeRuntimeMemoryFor(value),b=h?.bytes(value)??value;if(!(b instanceof Uint8Array))throw Error('Native watchFire requires ANSI string storage.');let result='';for(const c of b){if(!c)break;result+=String.fromCharCode(c);}return result;}
 function name(actor){const h=nativeRuntimeMemoryFor(actor);return h?string(h.bytes(actor,0x3696)):string(actor.execution.field3696);}
 function filter(descriptor,owner,mode,priority,priorityOut,first,second,value28,_value2c,_value30){
  const actor=known(owner?.execution?.field0)?owner:call('castNativeGoalCandidateOwnerToPet',owner,0,0x649510,0x6477a0,1),allowChild=descriptor.flag1b,allowInfant=descriptor.flag1a,allowAttached=descriptor.flag19;
  if((actor.execution.field4900&65535)!==65535&&!low(allowAttached))return 0;
  if(low(v(actor,0x47c))&&!low(allowInfant)||low(v(actor,0x480))&&!low(allowChild))return 0;
  if(mode!==0&&mode!==3)return 0;const shellGetter=world.getShlGlobals;if(typeof shellGetter!=='function')throw Error('Native watchFire requires getShlGlobals.');const shell=()=>shellGetter.call(world);if(!nil(shell())&&low(shell().flag2b))return 0;if(nil(shell().field30))return 0;
  if(!low(v(actor,0x7e8))||priority!==17&&priority!==18)return 0;
  if(name(first.fieldc)!=='Fire')return 0;
  if(priority===18){const manager=actor.execution.field3d50,table=manager.field0,token=world.invokeNativeGoalWatchFireManagerVirtual===undefined?createNativeGoalManagerQueries(world).invoke(manager,table,0xc):call('invokeNativeGoalWatchFireManagerVirtual',manager,table,0xc),id=token.field4,ownerTable=actor.execution.field0,expected=createNativeFamilyRoomBehaviorRegistration(world).globals(descriptor.field0.module,nativeRuntimeMemoryFor(actor)).field0;if(string(child(actor,ownerTable,0x300,id))!==string(expected))return 0;}
  const heap=nativeRuntimeMemoryFor(actor),bytes=call('getNativeFamilyRoomWatchFireStackBytes',136);if(!heap||!(bytes instanceof Uint8Array)||bytes.length!==136)throw Error('Native watchFire requires shared actor and136-byte scratch.');const raw=heap.registerStackStorage(bytes),views=createNativeHeapRecordViews(heap,raw),data=new DataView(raw.buffer,raw.byteOffset,136),links=createNativeReferenceLink(world),refs=[];let value=null,predicate=null,vector=null;
  const finish=r=>{heap.releaseStackStorage(raw);return r;};
  function ref(offset,target){for(let i=0;i<16;i+=4)views.pointers.add(offset+i);const r=constructNativeSpriteReference(views.record(offset,16));refs.push(r);links.assign(r,target);return r;}
  function retire(base=true){const r=refs.pop();if(base)r.field0=NATIVE_REFERENCE_LINK_BASE_VTABLE;const next=r.field4;if(next!==r){next.field8=r.field8;r.field8.field4=r.field4;}}
  function makeValue(offset,base,variation){for(let i=0;i<32;i+=4)views.pointers.delete(offset+i);value=views.record(offset,32);value.fieldc=100;value.flag10=1;value.flag11=0;value.flag12=0;value.field4=base;value.field8=variation;value.field14=0;value.field18=60;value.field1c=0;value.field0=0x5b68a0;return value;}
  function endValue(){value.field0=0x5b6888;value=null;}
  function trait(offset,base,variation,index){const r=makeValue(offset,base,variation),p=v(actor,0x2ec),result=world.evaluateNativeSocialGoalTrait530a80===undefined?createNativePersonalityTraitScoring(world).trait(p,r,index):call('evaluateNativeSocialGoalTrait530a80',p,r,index);endValue();return result;}
  function freeVector(){const p=vector.field0;vector=null;if(!nil(p))call('freeNativePetConstruction',p);}
  try{
   let target=first.fieldc;if(!nil(target)&&target!==empty()){if(name(target)!=='Fire'||mode===3&&!low(v(target,0x1e4)))return finish(0);}
   else{
    views.pointers.add(0);views.pointers.delete(4);views.pointers.delete(8);vector=views.record(0,16);vector.field0=null;vector.field4=0;vector.field8=0;const initial=call('allocateNativePetConstruction',1);if(nil(initial)){const error=call('getRawMemoryErrorState');error.parameter='0';error.code=1;call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);throw Object.assign(Error('Native watchFire allocation failed'),{nativeCode:error.code});}heap.bytes(initial).fill(0);vector.field0=initial;
    const predicates=createNativeAdjectivePredicate(world);predicate=predicates.construct(heap.bytes(raw,52,52),0);data.setInt32(40,0,true);data.setInt32(44,5,true);data.setInt32(48,0,true);predicates.append(predicate,0,0,5);
    if(world.enumerateNativeWatchFireCandidates===undefined){const proxy=Object.create(world);proxy.invokeNativeSceneCandidatePredicate=(p,t,s,...a)=>createNativeAdjectivePredicate(proxy).invoke(p,t,s,...a);proxy.invokeNativeAdjectivePredicateActorVirtual=(a,t,s,...args)=>child(a,t,s,...args);createNativeSceneCandidateQuery(proxy).query(world.global66a820,vector,predicate,0);}else call('enumerateNativeWatchFireCandidates',world.global66a820,vector,predicate,0,0);
    const retired=predicate;predicate=null;predicates.destroy(retired);const count=vector.field4,backing=vector.field0;target=null;for(let i=0;i<count&&nil(target);i++)target=heap.readPointer(backing,i*4);if(nil(target)){freeVector();return finish(0);}if(!low(v(target,0x1e4))){freeVector();return finish(0);}const retained=ref(16,target);links.assign(first,retained.fieldc);retire();freeVector();
   }
   if(!low(v(actor,0x7f0,first.fieldc))||low(v(actor,0x7f4,first.fieldc)))return finish(0);
   const vacant=ref(0,empty());if(first.fieldc===vacant.fieldc)data.setInt32(40,0,true);else{const retained=ref(16,first.fieldc),r=makeValue(104,100,100),p=v(actor,0x2ec),score=world.evaluateNativeSocialGoalRelationship530b00===undefined?createNativePersonalityGoalScoring(world).relationship(p,r,retained):call('evaluateNativeSocialGoalRelationship530b00',p,r,retained);data.setInt32(40,score,true);endValue();retire();}retire();
   if(nil(second.fieldc)){const vacant=ref(16,empty());links.assign(second,vacant.fieldc);retire();}else{const vacant=ref(0,empty()),different=second.fieldc!==vacant.fieldc;retire(false);if(different)return finish(0);}
   if(priority===18){priorityOut.field0=100;value28.field0=1;return finish((500+Math.trunc(data.getInt32(40,true)/3))|0);}
   value28.field0=0;priorityOut.field0=99;const firstScore=trait(104,100,75,6),secondScore=trait(52,0,50,0);return finish(((firstScore+Math.trunc(secondScore/3))|0)+Math.trunc(data.getInt32(40,true)/3)|0);
  }catch(error){if(Number.isInteger(error?.nativeCode)){if(value)endValue();while(refs.length)links.destroy(refs.pop(),0);if(predicate)createNativeAdjectivePredicate(world).destroy(predicate);if(vector)freeVector();heap.releaseStackStorage(raw);}throw error;}
 }
 function invoke(descriptor,table,slot,...args){if(isNativeFamilyRoomBehaviorTable(table)&&slot===0xc)return filter(descriptor,...args);return call('invokeUnknownNativeFamilyRoomGoalFilter',descriptor,table,slot,...args);}
 return{filter,invoke,child};
}
