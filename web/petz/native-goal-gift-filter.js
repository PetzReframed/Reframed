import {createNativePetTossTugTargets} from './native-pet-toss-tug-targets.js';
import {createNativePetSocialTargetSelection} from './native-pet-social-target-selection.js';
import {createNativePetSharpenTarget} from './native-pet-sharpen-target.js';
import {createNativePetFetchTarget} from './native-pet-fetch-target.js';
import {createNativePetGiftTargets} from './native-pet-gift-targets.js';
import {createNativePetRideTarget} from './native-pet-ride-target.js';
import {createNativePetNoseTarget} from './native-pet-nose-target.js';
import {createNativePetObjectSelection} from './native-pet-object-selection.js';
import {createNativePetFetchPartner} from './native-pet-fetch-partner.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {nativeRuntimeMemoryFor,nativeByteDataView} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeReferenceLink,constructNativeSpriteReference} from './native-reference-link.js';
import {createNativeGoalChaseFilter} from './native-goal-chase-filter.js';
import {createNativePetGoalTargetReadiness} from './native-pet-goal-target-readiness.js';
import {createNativePetGoalTargetInfo} from './native-pet-goal-target-info.js';
import {createNativePetLocomotionVirtuals} from './native-pet-locomotion-virtuals.js';
import {createNativePersonalityTraitScoring} from './native-personality-trait-scoring.js';
import {createNativePersonalityGoalScoring} from './native-personality-goal-scoring.js';
import {randomSample} from './goal-selection.js';
import {createNativePetPlaySelection} from './native-pet-play-selection.js';
// giveGiftSolo53daa0..53e1d6. Aligned124-byte automatic storage aliases
// social config, relationship output, owning refs and DataValue records.
// Gift selectors compose owned adjective predicates and native play selection.
const isBasePetAddress=address=>address===0x5b7e28||address===0x5b88c0||address===0x5b92d8;
const giftFilterByWorld=new WeakMap();
export function createNativeGoalGiftFilter(world){
 if(world&&(typeof world==='object'||typeof world==='function')){
  const existing=giftFilterByWorld.get(world);
  if(existing)return existing;
 }
 let tossTugTargets,socialTargetSelection,sharpenTarget,fetchTarget,giftTargets,rideTarget,noseTarget,objectSelection,fetchPartner,playSelection,targetReadiness,targetInfo,locomotionVirtuals,traitScoring,goalScoring,linksService;
 const call=(name,...args)=>{if(typeof world[name]!=='function')throw Error(`Native gift filter requires ${name}.`);const result=world[name](...args);if(result?.then)throw Error(`Native gift filter requires synchronous ${name}.`);return result;},nil=x=>x===null||x===0,low=x=>(Number(x)&255)!==0;
 const known=t=>isNativeBreedVtable(t)||isBasePetAddress(t?.address),fallback=createNativeGoalChaseFilter(world).child;
 const nextRandom=()=>call('nextRandom');
 function child(a,t,s,...args){
  if(world.invokeNativeGoalCandidateOwnerVirtual!==undefined)return call('invokeNativeGoalCandidateOwnerVirtual',a,t,s,...args);
  if(known(t)){
   if(s===0x878||s===0x87c)return (tossTugTargets??=createNativePetTossTugTargets(world)).invoke(a,t,s,...args);
   if(s===0x870||s===0x874)return (socialTargetSelection??=createNativePetSocialTargetSelection(world)).invoke(a,t,s,...args);
   if(s===0x86c)return (sharpenTarget??=createNativePetSharpenTarget(world)).invoke(a,t,s,...args);
   if(s===0x864)return (fetchTarget??=createNativePetFetchTarget(world)).invoke(a,t,s,...args);
   if(s===0x850||s===0x854||s===0x858||s===0x860)return (giftTargets??=createNativePetGiftTargets(world)).invoke(a,t,s,...args);
   if(s===0x868)return (rideTarget??=createNativePetRideTarget(world)).invoke(a,t,s,...args);
   if(s===0x85c)return (noseTarget??=createNativePetNoseTarget(world)).invoke(a,t,s,...args);
   if(s===0x840)return (objectSelection??=createNativePetObjectSelection(world)).invoke(a,t,s,...args);
   if(s===0x880)return (fetchPartner??=createNativePetFetchPartner(world)).invoke(a,t,s,...args);
   if(s===0x84c||s===0x83c)return (playSelection??=createNativePetPlaySelection(world)).invoke(a,t,s,...args);
   if(s===0x7f0||s===0x7f4)return (targetReadiness??=createNativePetGoalTargetReadiness(world)).invoke(a,t,s,...args);
   if(s===0x760)return (targetInfo??=createNativePetGoalTargetInfo(world)).invoke(a,t,s,...args);
   if(s===0x414)return (locomotionVirtuals??=createNativePetLocomotionVirtuals(world)).invoke(a,t,s,...args);
  }
  return fallback(a,t,s,...args);
 }
 const v=(a,s,...args)=>child(a,a.execution.field0,s,...args),nullSprite=()=>('global66acf8'in world?world.global66acf8:call('getNativeNullSprite'));
 function filter(descriptor,owner,mode,_priority,priorityOut,first,second,_value28,_value2c,_value30){
  const actor=known(owner?.execution?.field0)?owner:call('castNativeGoalCandidateOwnerToPet',owner,0,0x649510,0x6477a0,1),allowChild=descriptor.flag1b,allowInfant=descriptor.flag1a,allowAttached=descriptor.flag19;
  if((actor.execution.field4900&65535)!==65535&&!low(allowAttached))return 0;
  if(low(v(actor,0x47c))&&!low(allowInfant)||low(v(actor,0x480))&&!low(allowChild))return 0;
  if(mode!==0&&mode!==3||!low(v(actor,0x7e8)))return 0;
  if(!nil(first.fieldc)){if(v(first.fieldc,0x18c,0)===4)return 0;if(v(first.fieldc,0x18c,0)===5)return 0;}
  const heap=nativeRuntimeMemoryFor(actor);if(!heap)throw Error('Native gift filter requires shared actor.');const bytes=call('getNativeGoalGiftFilterStackBytes',124);if(!(bytes instanceof Uint8Array)||bytes.length!==124)throw Error('Native gift filter requires exact124-byte scratch.');
  const raw=heap.registerStackStorage(bytes),views=createNativeHeapRecordViews(heap,raw),data=nativeByteDataView(raw),links=(linksService??=createNativeReferenceLink(world)),refs=[];let activeValue=null;data.setFloat64(16,1,true);
  function ref(offset,target){for(let n=0;n<16;n+=4)views.pointers.add(offset+n);const r=constructNativeSpriteReference(views.record(offset,16));refs.push(r);links.assign(r,target);return r;}
  function retire(){const r=refs.pop();links.destroy(r,0);}
  function value(offset,base,variation){for(let n=0;n<32;n+=4)views.pointers.delete(offset+n);const r=views.record(offset,32);r.field4=base;r.fieldc=100;r.flag10=1;r.flag11=0;r.flag12=0;r.field8=variation;r.field14=0;r.field18=60;r.field1c=0;r.field0=0x5b68a0;activeValue=r;return r;}
  function endValue(){activeValue.field0=0x5b6888;activeValue=null;}
  function trait(offset,base,variation,index){const r=value(offset,base,variation),personality=v(actor,0x2ec),score=world.evaluateNativeSocialGoalTrait530a80===undefined?(traitScoring??=createNativePersonalityTraitScoring(world)).trait(personality,r,index):call('evaluateNativeSocialGoalTrait530a80',personality,r,index);endValue();return score;}
  try{
   data.setInt32(96,2,true);data.setInt32(100,0,true);data.setInt32(112,2,true);data.setInt32(116,2,true);data.setInt32(120,1,true);
   const target=second.fieldc;let supplied=!nil(target);if(supplied)supplied=target!==nullSprite();
   if(supplied){if(!low(v(actor,0x7f0,target))||low(v(actor,0x7f4,second.fieldc))){heap.releaseStackStorage(raw);return 0;}if(low(v(actor,0x26c,second.fieldc))){const table=actor.execution.field0;if(!low(child(actor,table,0x814,second,data.getInt32(88,true),data.getInt32(92,true),data.getInt32(96,true),data.getInt32(100,true),data.getInt32(104,true),data.getInt32(108,true),data.getInt32(112,true),data.getInt32(116,true),data.getInt32(120,true),1))){heap.releaseStackStorage(raw);return 0;}}}
   else{links.assign(second,v(actor,0x880));if(nil(second.fieldc)){heap.releaseStackStorage(raw);return 0;}}
   const empty=ref(40,nullSprite());let affinity=0;
   if(second.fieldc!==empty.fieldc){const retained=ref(24,second.fieldc),r=value(56,100,100),personality=v(actor,0x2ec);affinity=world.evaluateNativeSocialGoalRelationship530b00===undefined?(goalScoring??=createNativePersonalityGoalScoring(world)).relationship(personality,r,retained):call('evaluateNativeSocialGoalRelationship530b00',personality,r,retained);data.setInt32(12,affinity,true);endValue();retire();}else data.setInt32(12,0,true);retire();
   priorityOut.field0=75;if(!nil(first.fieldc)){const emptyTarget=nullSprite();if(first.fieldc!==emptyTarget){heap.releaseStackStorage(raw);return 0;}}
   const pet=low(v(actor,0x26c,second.fieldc));views.pointers.delete(40);views.pointers.delete(44);views.pointers.delete(48);views.pointers.delete(52);const relation=views.record(40,16);child(actor,actor.execution.field0,0x760,second.fieldc,relation,0);
   let selected=false;if(pet){const peer=second.fieldc;if(low(v(actor,0x920,peer))){links.assign(first,v(actor,0x858));data.setFloat64(16,10,true);priorityOut.field0=98;selected=true;}else if(relation.field8===2&&relation.fieldc>=1){links.assign(first,v(actor,0x860));data.setFloat64(16,5,true);selected=true;}}
   if(!selected){if(v(actor,0x414,actor,1)===100&&v(actor,0x414,actor,2)<30){links.assign(first,v(actor,0x84c));data.setFloat64(16,3,true);}else if(v(actor,0x414,actor,9)>75){links.assign(first,v(actor,0x854));data.setFloat64(16,3,true);}else if(v(actor,0x414,actor,7)>75&&((randomSample(nextRandom)>>2)%100)<75){links.assign(first,v(actor,0x850));data.setFloat64(16,1.5,true);}else links.assign(first,v(actor,0x84c));}
   const gift=first.fieldc;if(nil(gift)||low(v(actor,0x35c,gift))){heap.releaseStackStorage(raw);return 0;}
   const a=trait(56,0,75,2),b=trait(56,100,75,7),c=trait(88,100,50,3),score=((Math.trunc(data.getInt32(12,true)/3)+Math.trunc(c/3))|0)+Math.trunc(((a+b)|0)/2)|0,result=Math.trunc(score*data.getFloat64(16,true));
   heap.releaseStackStorage(raw);
   return result>=-9223372036854775808&&result<9223372036854775808?result|0:0;
  }catch(error){if(Number.isInteger(error?.nativeCode)){if(activeValue)endValue();while(refs.length)retire();heap.releaseStackStorage(raw);}throw error;}
 }
 const api={filter,child};
 if(world&&(typeof world==='object'||typeof world==='function'))giftFilterByWorld.set(world,api);
 return api;
}
