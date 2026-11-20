import {createNativePetEventInsertion} from './native-pet-event-insertion.js';
import {createNativePetSocialObjects} from './native-pet-social-objects.js';
import {createNativeGoalTargetTypes} from './native-goal-target-types.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeReferenceLink,constructNativeSpriteReference} from './native-reference-link.js';
import {createNativePersonalityStartup} from './native-personality-startup.js';
import {createNativePersonalityAffinity} from './native-personality-affinity.js';
import {createNativeTraitMapping} from './native-trait-mapping.js';
import {randomSample} from './goal-selection.js';
import {createNativePetGoalTargetPredicate} from './native-pet-goal-target-predicate.js';
//Pet+7605751e0..5753fe; pair533170, Personality530870, lookup531440.
//The output known flag is BYTE+4, preserving bytes5..7. Unknown event delivery
//and target predicates remain explicit; automatic references own real ring links.
export function createNativePetGoalTargetInfo(world){
 const call=(name,...args)=>{if(typeof world[name]!=='function')throw Error(`Native target info requires ${name}.`);const result=world[name](...args);if(result?.then)throw Error(`Native target info requires synchronous ${name}.`);return result;};
 const known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address),nil=x=>x===null||x===0,low=x=>(Number(x)&255)!==0;
 const pointer=(o,n)=>{const h=nativeRuntimeMemoryFor(o);return h?h.readPointer(o,n):o[`field${n.toString(16)}`];},scalar=(o,n)=>{const h=nativeRuntimeMemoryFor(o);if(!h)return o[`field${n.toString(16)}`];const b=h.bytes(o);return new DataView(b.buffer,b.byteOffset,b.byteLength).getInt32(n,true);};
 function child(a,t,s,...args){
  if(world.invokeNativePetGoalTargetInfoVirtual!==undefined)return call('invokeNativePetGoalTargetInfoVirtual',a,t,s,...args);
  if([0x26c,0x10,0x20,0x1c].includes(s))return createNativeGoalTargetTypes(world).invoke(a,t,s,...args);
  if(s===0x18c)return createNativePetSocialObjects(world).actorVirtual(a,t,s,...args);
  if(known(t)&&s===0x790)return createNativePetEventInsertion(world).invoke(a,t,s,...args);
  if(known(t)&&s===0x798)return createNativePetGoalTargetPredicate(world).invoke(a,t,s,...args);
  if(known(t)){if(s===0x2ec)return a.execution.field3d44;if(s===0x410)return createNativeTraitMapping(a,world).map(...args);if(s===0x2b8)return Number((randomSample(()=>call('nextRandom'))>>2)%100<args[0]);}
  return call('invokeUnknownNativePetGoalTargetInfoVirtual',a,t,s,...args);
 }
 const v=(a,s,...args)=>child(a,a.execution.field0,s,...args),empty=()=>('global66acf8'in world?world.global66acf8:call('getNativeNullSprite'));
 function pair(personality,guid,out){
  const manager=pointer(personality,20).execution.field4b64.field5bb7c;let index=0;
  for(;index<scalar(manager,64);index++){const rows=pointer(manager,60),h=nativeRuntimeMemoryFor(rows),r=h?h.bytes(rows).subarray(index*36,index*36+36):rows[index];const identity=h?r.subarray(0,16):r.field0;if(call('uuidEqual',guid,identity,{})!==0){const live=pointer(manager,60),heap=nativeRuntimeMemoryFor(live);if(heap){const bytes=heap.bytes(live),d=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength),offset=index*36+(d.getUint8(index*36+32)!==0?24:16);out.field0=d.getInt32(offset,true);out.field4=d.getInt32(offset+4,true);}else{const row=live[index],offset=row.flag20?24:16;out.field0=row[`field${offset.toString(16)}`];out.field4=row[`field${(offset+4).toString(16)}`];}return true;}}
  out.field0=1;out.field4=0;return false;
 }
 function query(actor,target,out,suppress){
  const heap=nativeRuntimeMemoryFor(actor);if(!heap)throw Error('Native target info requires shared actor.');const bytes=call('getNativePetGoalTargetInfoStackBytes',24);if(!(bytes instanceof Uint8Array)||bytes.length!==24)throw Error('Native target info requires exact24-byte scratch.');const raw=heap.registerStackStorage(bytes),views=createNativeHeapRecordViews(heap,raw),links=createNativeReferenceLink(world);for(const n of[8,12,16,20])views.pointers.add(n);let active=null;
  const ref=()=>{const r=constructNativeSpriteReference(views.record(8,16));active=r;links.assign(r,target);return r;},retire=r=>{active=null;links.destroy(r,0);},finish=()=>heap.releaseStackStorage(raw);
  const shellFlag=()=>{const shell=call('getShell');return !nil(shell)&&low(call('getShell').flag2b);};
  try{
   const temporary=ref(),personality=actor.execution.field3d44;out.flag4=Number(createNativePersonalityStartup(world).knows(personality,temporary))&255;retire(temporary);
   if(low(out.flag4)&&!shellFlag()){
    const temporary=ref(),personality=actor.execution.field3d44;out.field0=createNativePersonalityAffinity(world).affinity(personality,temporary);retire(temporary);
    if(low(v(actor,0x26c,target))){const result=views.record(0,8);result.field0=1;result.field4=0;const captured=actor.execution.field0,targetHeap=nativeRuntimeMemoryFor(target.execution),guid=targetHeap?targetHeap.bytes(target.execution).subarray(0x39b4,0x39c4):target.execution.field39b4;pair(child(actor,captured,0x2ec),guid,result);const first=result.field0,second=result.field4;out.field8=first;out.fieldc=second;}
    else {out.field8=1;out.fieldc=0;}
   }else{
    out.field0=50;out.field8=1;out.fieldc=0;
    if(!low(suppress)&&!low(v(actor,0x26c,target))&&!low(v(actor,0x798,target))&&!shellFlag()&&v(target,0x18c,2)!==12){const captured=actor.execution.field0,chance=child(actor,captured,0x410,3,50,10);if(low(child(actor,captured,0x2b8,chance))){const eventTable=actor.execution.field0,nullTarget=empty();child(actor,eventTable,0x790,22,target,nullTarget);}}
   }
   finish();
  }catch(error){if(Number.isInteger(error?.nativeCode)){if(active)links.destroy(active,0);finish();}throw error;}
 }
 function invoke(actor,table,slot,...args){if(known(table)&&slot===0x760)return query(actor,...args);return call('invokeUnknownNativePetGoalTargetInfoVirtual',actor,table,slot,...args);}
 return{query,invoke,pair,child};
}
