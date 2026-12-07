import {getNativeBreedVtableEvidence} from './native-breed-startup-values.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativePetSocialObjects} from './native-pet-social-objects.js';
import {createNativePetLocomotionVirtuals} from './native-pet-locomotion-virtuals.js';
import {createNativePersonalityTraitDescriptor} from './native-personality-trait-descriptor.js';
import {createNativeTraitMapping} from './native-trait-mapping.js';
import {createNativeAdjectivePredicate,NATIVE_ADJECTIVE_PREDICATE_TABLE} from './native-adjective-predicate.js';
import {createNativeSceneCandidateQuery} from './native-scene-candidate-query.js';
import {createNativeCatMouseFood} from './native-cat-mouse-food.js';
import {createNativeCatFishFood} from './native-cat-fish-food.js';
// Pet+4dc4fea20..4fef78, including spatial acquisition41b990.
export function createNativePetFoodPreference(world){
 const known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address),low=x=>(Number(x)&255)!==0;
 const call=(name,...args)=>{if(typeof world[name]!=='function')throw Error(`Native food preference requires ${name}.`);const result=world[name](...args);if(result?.then)throw Error(`Native food preference requires synchronous ${name}.`);return result;};
 function v(actor,slot,...args){const table=actor.execution.field0;if(world.invokeNativeGoalCandidateOwnerVirtual!==undefined)return call('invokeNativeGoalCandidateOwnerVirtual',actor,table,slot,...args);if(slot===0x18c)return createNativePetSocialObjects(world).actorVirtual(actor,table,slot,...args);if(known(table)){if(slot===0x2ec)return actor.execution.field3d44;if([0x414,0x72c,0x318,0x328].includes(slot))return createNativePetLocomotionVirtuals(world).invoke(actor,table,slot,...args);}return call('invokeUnknownNativeFoodPreferenceVirtual',actor,table,slot,...args);}
 function spatial(actor,target,raw){
  const heap=nativeRuntimeMemoryFor(raw),views=createNativeHeapRecordViews(heap,raw);views.pointers.add(56);
  const output=views.record(56,12),point=views.record(120,8),rect=views.record(72,16);
  const local=new Proxy(world,{get(w,key){if(key==='invokeNativeSceneCandidatePredicate')return (r,t,s,...args)=>t===NATIVE_ADJECTIVE_PREDICATE_TABLE?predicates.invoke(r,t,s,...args):call(key,r,t,s,...args);if(key==='invokeNativeAdjectivePredicateActorVirtual')return (a,t,s,...args)=>world[key]===undefined?createNativePetSocialObjects(world).actorVirtual(a,t,s,...args):call(key,a,t,s,...args);return Reflect.get(w,key);}}),predicates=createNativeAdjectivePredicate(local);
  output.field4=0;output.field8=0;views.record(68,4).field0=0;
  output.field0=call('allocateNativePetConstruction',1);
  if(output.field0===null||output.field0===0){const e=call('getRawMemoryErrorState');e.parameter='0';e.code=1;call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);throw Object.assign(Error('Native food preference allocation failure.'),{nativeCode:e.code});}
  heap.bytes(output.field0).fill(0);let predicate=null;
  const freeOutput=()=>{if(output.field0!==null&&output.field0!==0){call('freeNativePetConstruction',output.field0);output.field0=null;}};
  const cleanup=()=>{try{if(predicate!==null){const p=predicate;predicate=null;predicates.destroy(p);}}catch(e){if(Number.isInteger(e?.nativeCode))freeOutput();throw e;}freeOutput();};
  try{
   predicate=predicates.construct(heap.bytes(raw,4,52),0);predicates.append(predicate,8,1,75);views.record(68,4).field0=75;predicates.append(predicate,23,1,75);
   //41b990 has the same complete instruction body as41b6b0 (relocated EH/branches).
   const count=createNativeSceneCandidateQuery(local).query(world.global66a820,output,predicate,0);
   let found=false;v(actor,0x318,point,target);
   for(let i=0;i<count;i++){const candidate=heap.pointerWords(output.field0)[i];v(actor,0x328,rect,candidate);const right=(rect.field8-20)|0,left=(rect.field0+20)|0;rect.field8=right;rect.field0=left;
    if(point.field0>=left&&point.field0<right&&point.field4>=rect.field4&&point.field4<rect.fieldc)found=true;
   }
   cleanup();return found;
  }catch(e){if(Number.isInteger(e?.nativeCode))cleanup();throw e;}
 }
 function accepts(actor,target){
  const heap=nativeRuntimeMemoryFor(actor),bytes=call('getNativePetFoodPreferenceStackBytes',160);if(!heap||!(bytes instanceof Uint8Array)||bytes.length!==160)throw Error('Native food preference requires shared actor and160-byte scratch.');const raw=heap.registerStackStorage(bytes),views=createNativeHeapRecordViews(heap,raw);let owned=[];
  const finish=value=>{for(const row of owned.reverse())row.field0=0x5b6888;owned=[];heap.releaseStackStorage(raw);return value;};
  function row(offset){const r=views.record(offset,32);r.fieldc=100;r.flag10=1;r.flag11=0;r.flag12=0;r.field4=-1;r.field8=0;r.field14=0;r.field18=60;r.field1c=0;r.field0=0x5b68a0;owned.push(r);return r;}
  const read=(r,index)=>{const personality=v(actor,0x2ec);if(world.readNativeFoodPreferenceAttitude===undefined)return createNativePersonalityTraitDescriptor(world).read(personality,index,r);return call('readNativeFoodPreferenceAttitude',personality,index,r);};
  try{
   if(target===null||target===0)return finish(false);
   const kind=v(target,0x18c,7),allowed=row(128);read(allowed,7);const mask=allowed.field4,match=mask===-1||(mask&(1<<kind))!==0;
   const preference=row(88);read(preference,40);
   let forbidden=false,other=false;
   if(kind===1&&v(target,0x18c,2)===5&&v(actor,0x414,actor,16)===0&&(v(actor,0x414,actor,2)<50||v(actor,0x414,actor,9)>0))forbidden=true;
   else if(kind===7&&(v(actor,0x414,actor,10)>90||v(actor,0x414,actor,0)>80))other=true;
   if(!match&&(forbidden||other))return finish(false);
   if(kind===14||kind===6||match)return finish(true);
   createNativeTraitMapping(null,world).decay(preference);const threshold=(preference.field4+preference.field14)|0;
   if(v(actor,0x72c,actor,1)<=threshold)return finish(true);
   read(preference,39);const bits=preference.field4;let state=-1;
   if(bits!==-1){if(bits===0)throw Error('Native food preference4bdc90 zero bitset does not terminate.');for(state=0;state<32;state++)if(bits&(1<<state))break;}
   if(state===1)return finish(false);
   if(state===2)return finish(v(target,0x18c,14)>0);
   if(state===4)return finish(v(actor,0x72c,actor,4)>0);
   if(state===3)return finish(world.evaluateNativeFoodPreferenceSpatial4fec19===undefined?spatial(actor,target,raw):low(call('evaluateNativeFoodPreferenceSpatial4fec19',actor,target,raw)));
   return finish(true);
  }catch(e){if(Number.isInteger(e?.nativeCode)){for(const r of owned.reverse())r.field0=0x5b6888;heap.releaseStackStorage(raw);}throw e;}
 }
 // Pig.dog's own +4dc (10002be0): any food satisfies a pig (test eax,eax; setne al; ret 4).
 // Cats eat mice (port addition, off by default): a lively cat accepts a Mouse (native-cat-mouse-food.js).
 const mouseFood=(actor,target)=>world.isNativeCatMouseFood===undefined?createNativeCatMouseFood(world).isMouseFoodFor(actor,target):low(call('isNativeCatMouseFood',actor,target));
 function invoke(actor,table,slot,...args){if(known(table)&&slot===0x4dc)return mouseFood(actor,args[0])||createNativeCatFishFood(world).isFishFoodFor(actor,args[0])?true:getNativeBreedVtableEvidence(table)?.name==='Pig.dog'?Number(args[0]!==null&&args[0]!==0&&args[0]!==undefined):accepts(actor,...args);return call('invokeUnknownNativeFoodPreferenceVirtual',actor,table,slot,...args);}
 return{invoke,accepts};
}
