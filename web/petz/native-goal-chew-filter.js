import {createNativePetChewSelection} from './native-pet-chew-selection.js';
import {createNativePetTargetGate} from './native-pet-target-gate.js';
import {createNativePetSocialObjects} from './native-pet-social-objects.js';
import {createNativePersonalityTraitScoring} from './native-personality-trait-scoring.js';
import {createNativePersonalityGoalScoring} from './native-personality-goal-scoring.js';
import {nativePetzInfoTraits} from './native-petz-info-storage.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeReferenceLink,constructNativeSpriteReference,NATIVE_REFERENCE_LINK_BASE_VTABLE} from './native-reference-link.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {createNativePetGoalPause} from './native-pet-goal-pause.js';
import {createNativePetLocomotionVirtuals} from './native-pet-locomotion-virtuals.js';
import {createNativePetGoalReadiness} from './native-pet-goal-readiness.js';
import {createNativePetGoalTargetReadiness} from './native-pet-goal-target-readiness.js';
// ChewOnSprite descriptor+c53a5d0..53ab87. Full outer and native reference
// ownership; material target selection/personality comparisons stay explicit.
export function createNativeGoalChewFilter(world){
 const call=(name,...args)=>{if(world[name]===undefined){if(name==='evaluateNativeSocialGoalTrait530a80')return createNativePersonalityTraitScoring(world).trait(...args);if(name==='evaluateNativeSocialGoalRelationship530b00')return createNativePersonalityGoalScoring(world).relationship(...args);}if(typeof world[name]!=='function')throw Error(`Native chew filter requires ${name}.`);const result=world[name](...args);if(result?.then)throw Error(`Native chew filter requires synchronous ${name}.`);return result;};
 const known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address),nil=x=>x===null||x===0,low=x=>(Number(x)&255)!==0;
 const nullSprite=()=>('global66acf8'in world?world.global66acf8:call('getNativeNullSprite'));
 const cursor=()=>('global66a338'in world?world.global66a338:call('getNativeCursorSprite4ba5a0'));
 function virtual(actor,slot,...args){const table=actor.execution.field0;if(world.invokeNativeGoalCandidateOwnerVirtual!==undefined)return call('invokeNativeGoalCandidateOwnerVirtual',actor,table,slot,...args);if(slot===0x18c)return createNativePetSocialObjects(world).actorVirtual(actor,table,slot,...args);if(known(table)){if(slot===0x848)return createNativePetChewSelection(world).invoke(actor,table,slot,...args);if(slot===0x35c)return createNativePetTargetGate(world).invoke(actor,table,slot,...args);if(slot===0x7e8)return createNativePetGoalReadiness(world).invoke(actor,table,slot,...args);if(slot===0x7f0||slot===0x7f4)return createNativePetGoalTargetReadiness(world).invoke(actor,table,slot,...args);if(slot===0x47c)return createNativePetGoalPause(world).child(actor,table,slot,...args);if(slot===0x414)return createNativePetLocomotionVirtuals(world).invoke(actor,table,slot,...args);if(slot===0x480)return createNativePetLocomotionVirtuals(world).invoke(actor,table,slot,...args);if(slot===0x2ec)return actor.execution.field3d44;}return call('invokeUnknownNativeGoalCandidateOwnerVirtual',actor,table,slot,...args);}
 function filter(descriptor,owner,mode,priority,priorityOut,first,second,value28,value2c,value30){
  const heap=nativeRuntimeMemoryFor(descriptor)||nativeRuntimeMemoryFor(owner);if(!heap)throw Error('Native chew filter requires shared storage.');
  const bytes=call('getNativeGoalChewFilterStackBytes',108);if(!(bytes instanceof Uint8Array)||bytes.length!==108)throw Error('Native chew filter requires exact108-byte scratch.');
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
   if(!low(virtual(pet,0x7e8)))return finish(0);
   if(!nil(first.fieldc)){if(virtual(first.fieldc,0x18c,0)===4)return finish(0);if(virtual(first.fieldc,0x18c,0)===5)return finish(0);}
   let multiplier=1,selected=first.fieldc;
   if(!nil(selected)&&selected!==nullSprite()){
    if(low(virtual(pet,0x35c,selected)))return finish(0);
    if(virtual(first.fieldc,0x18c,8)===100)return finish(0);
    selected=first.fieldc;if(selected===cursor())return finish(0);
    if(virtual(selected,0x18c,19)>=50)multiplier=2;
   }else{selected=virtual(pet,0x848);links.assign(first,selected);if(nil(first.fieldc))return finish(0);}
   selected=first.fieldc;if(nil(selected))return finish(0);
   if(!low(virtual(pet,0x7f0,selected)))return finish(0);
   if(low(virtual(pet,0x7f4,first.fieldc)))return finish(0);
   let temp=ref(28,nullSprite()),relationship=0;selected=first.fieldc;
   if(selected!==temp.fieldc){const peer=ref(12,selected);data=value(44,100,100);const personality=virtual(pet,0x2ec);relationship=call('evaluateNativeSocialGoalRelationship530b00',personality,data,peer);data.field0=0x5b6888;data=null;retire(peer,true);}
   retire(temp,true);
   if(!nil(second.fieldc)&&second.fieldc!==nullSprite()){
    if(second.fieldc!==cursor())return finish(0);
    temp=ref(12,nullSprite());links.assign(second,temp.fieldc);retire(temp);multiplier*=0.5;
   }else{temp=ref(28,nullSprite());links.assign(second,temp.fieldc);retire(temp,true);}
   priorityOut.field0=mode!==0||[20,5,6,21,4].includes(priority)?(second.fieldc===cursor()?98:75):25;
   const base=trait(0,30,50,76);
   if(virtual(pet,0x18c,1)===1){
    const age=nativePetzInfoTraits(pet.execution.field4b64.field9b0.field0)[8],table=age.field0;
    const result=table?.address===0x5a95bc?age.field4:call('invokeNativeGoalChewAgeVirtual',age,table,0xc);
    if(result===100&&virtual(pet,0x414,pet,0)<20)multiplier*=3;
   }
   const sum=(Math.trunc(relationship/3)+base)|0;
   return finish(Math.trunc(sum*multiplier)|0);
  }catch(error){if(Number.isInteger(error?.nativeCode)){if(data)data.field0=0x5b6888;for(const r of active.reverse()){r.field0=NATIVE_REFERENCE_LINK_BASE_VTABLE;links.detach(r);}heap.releaseStackStorage(raw);}throw error;}
 }
 return{filter};
}
