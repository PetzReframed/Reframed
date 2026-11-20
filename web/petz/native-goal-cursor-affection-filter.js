import {createNativePetSocialObjects} from './native-pet-social-objects.js';
import {createNativePersonalityTraitScoring} from './native-personality-trait-scoring.js';
import {createNativePersonalityGoalScoring} from './native-personality-goal-scoring.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeReferenceLink,constructNativeSpriteReference,NATIVE_REFERENCE_LINK_BASE_VTABLE} from './native-reference-link.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {createNativePetGoalPause} from './native-pet-goal-pause.js';
import {createNativePetLocomotionVirtuals} from './native-pet-locomotion-virtuals.js';
import {createNativePetGoalReadiness} from './native-pet-goal-readiness.js';
import {createNativePetGoalTargetReadiness} from './native-pet-goal-target-readiness.js';
// AffectionToCursor descriptor+c5368d0..536e3a. Material personality scoring
// remains a synchronous native child boundary; all mode and reference paths run.
export function createNativeGoalCursorAffectionFilter(world){
 const call=(name,...args)=>{if(world[name]===undefined){if(name==='evaluateNativeSocialGoalTrait530a80')return createNativePersonalityTraitScoring(world).trait(...args);if(name==='evaluateNativeSocialGoalRelationship530b00')return createNativePersonalityGoalScoring(world).relationship(...args);}if(typeof world[name]!=='function')throw Error(`Native cursor affection requires ${name}.`);const result=world[name](...args);if(result?.then)throw Error(`Native cursor affection requires synchronous ${name}.`);return result;};
 const known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address),nil=x=>x===null||x===0,low=x=>(Number(x)&255)!==0;
 const nullSprite=()=>('global66acf8'in world?world.global66acf8:call('getNativeNullSprite'));
 const cursor=()=>('global66a338'in world?world.global66a338:call('getNativeCursorSprite4ba5a0'));
 function virtual(actor,slot,...args){const table=actor.execution.field0;if(world.invokeNativeGoalCandidateOwnerVirtual!==undefined)return call('invokeNativeGoalCandidateOwnerVirtual',actor,table,slot,...args);if(slot===0x18c)return createNativePetSocialObjects(world).actorVirtual(actor,table,slot,...args);if(known(table)){if(slot===0x7e8)return createNativePetGoalReadiness(world).invoke(actor,table,slot,...args);if(slot===0x7f0||slot===0x7f4)return createNativePetGoalTargetReadiness(world).invoke(actor,table,slot,...args);if(slot===0x47c)return createNativePetGoalPause(world).child(actor,table,slot,...args);if(slot===0x480)return createNativePetLocomotionVirtuals(world).invoke(actor,table,slot,...args);if(slot===0x2ec)return actor.execution.field3d44;}return call('invokeUnknownNativeGoalCandidateOwnerVirtual',actor,table,slot,...args);}
 function filter(descriptor,owner,mode,priority,priorityOut,first,second,value28,value2c,value30){
  const heap=nativeRuntimeMemoryFor(descriptor)||nativeRuntimeMemoryFor(owner);if(!heap)throw Error('Native cursor affection requires shared storage.');
  const bytes=call('getNativeGoalCursorAffectionStackBytes',100);if(!(bytes instanceof Uint8Array)||bytes.length!==100)throw Error('Native cursor affection requires exact100-byte scratch.');
  const raw=heap.registerStackStorage(bytes),views=createNativeHeapRecordViews(heap,raw),links=createNativeReferenceLink(world);let active=[],data=null;
  const ref=(offset,target)=>{for(const n of[0,4,8,12])views.pointers.add(offset+n);const r=constructNativeSpriteReference(views.record(offset,16));active.push(r);links.assign(r,target);return r;};
  const retire=(r,base=false)=>{active=active.filter(x=>x!==r);if(base)r.field0=NATIVE_REFERENCE_LINK_BASE_VTABLE;const next=r.field4;if(next!==r){next.field8=r.field8;r.field8.field4=r.field4;}};
  const value=(offset,base,maximum)=>{const r=views.record(offset,32);r.field4=base;r.fieldc=100;r.flag10=1;r.flag11=0;r.flag12=0;r.field8=maximum;r.field14=0;r.field18=60;r.field1c=0;r.field0=0x5b68a0;return r;};
  const finish=result=>{heap.releaseStackStorage(raw);return result;};
  const trait=(index,base,maximum,offset=36)=>{data=value(offset,base,maximum);const personality=virtual(pet,0x2ec),result=call('evaluateNativeSocialGoalTrait530a80',personality,data,index);data.field0=0x5b6888;data=null;return result;};
  let pet;
  try{
   pet=known(owner?.execution?.field0)?owner:call('castNativeGoalCandidateOwnerToPet',owner,0,0x649510,0x6477a0,1);
   const child=descriptor.flag1b,infant=descriptor.flag1a,allow=descriptor.flag19;
   if((pet.execution.field4900&65535)!==65535&&!low(allow))return finish(0);
   if(low(virtual(pet,0x47c))&&!low(infant))return finish(0);
   if(low(virtual(pet,0x480))&&!low(child))return finish(0);
   if(mode!==0&&mode!==2&&mode!==3)return finish(0);
   if(!nil(call('getShlGlobals'))&&low(call('getShlGlobals').flag2b))return finish(0);
   if(nil(call('getShlGlobals').field30)||!low(virtual(pet,0x7e8)))return finish(0);
   if(!nil(first.fieldc)){if(virtual(first.fieldc,0x18c,0)===4)return finish(0);if(virtual(first.fieldc,0x18c,0)===5)return finish(0);}
   if(!nil(first.fieldc)&&first.fieldc!==nullSprite())return finish(0);
   let temp=ref(20,nullSprite());links.assign(first,temp.fieldc);retire(temp,true);
   if(nil(second.fieldc)||second.fieldc===nullSprite()){temp=ref(20,cursor());links.assign(second,temp.fieldc);retire(temp,true);}
   else{temp=ref(20,cursor());const different=second.fieldc!==temp.fieldc;retire(temp,true);if(different)return finish(0);}
   if(!low(virtual(pet,0x7f0,second.fieldc)))return finish(0);
   const target=second.fieldc;if(low(virtual(pet,0x7f4,target)))return finish(0);
   temp=ref(20,nullSprite());let relationship=0;
   if(first.fieldc!==temp.fieldc){const peer=ref(4,first.fieldc);data=value(36,100,100);const personality=virtual(pet,0x2ec);relationship=call('evaluateNativeSocialGoalRelationship530b00',personality,data,peer);data.field0=0x5b6888;data=null;retire(peer);}
   retire(temp);
   priorityOut.field0=75;
   let a=trait(2,0,150);a=(a+trait(7,100,75))|0;
   let b=trait(3,100,50);b=(b+trait(9,100,50,68))|0;
   return finish((Math.trunc(a/2)+Math.trunc(b/6)+Math.trunc(relationship/3))|0);
  }catch(error){if(Number.isInteger(error?.nativeCode)){if(data)data.field0=0x5b6888;for(const r of active.reverse()){r.field0=NATIVE_REFERENCE_LINK_BASE_VTABLE;links.detach(r);}heap.releaseStackStorage(raw);}throw error;}
 }
 return{filter};
}
