import {nativeFamilyRoomToyKind} from './native-family-room-toy-construction.js';
import {createNativePetNearbyTarget} from './native-pet-nearby-target.js';
import {createNativePetContainerSelection} from './native-pet-container-selection.js';
import {createNativePetAlertActions} from './native-pet-alert-actions.js';
import {createNativePetTargetMotion} from './native-pet-target-motion.js';
import {createNativePetAreaExit} from './native-pet-area-exit.js';
import {createNativePetTrickSelection} from './native-pet-trick-selection.js';
import {createNativePetSocialObjects} from './native-pet-social-objects.js';
import {createNativeGoalTargetTypes} from './native-goal-target-types.js';
import {createNativePersonalityTraitScoring} from './native-personality-trait-scoring.js';
import {createNativePersonalityGoalScoring} from './native-personality-goal-scoring.js';
import {isNativeBreedVtable,getNativeBreedVtableEvidence} from './native-breed-startup-values.js';
import {nativeRuntimeMemoryFor,nativeByteDataView} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeReferenceLink,constructNativeSpriteReference} from './native-reference-link.js';
import {createNativePetGoalPause} from './native-pet-goal-pause.js';
import {createNativePetLocomotionVirtuals} from './native-pet-locomotion-virtuals.js';
import {randomSample} from './goal-selection.js';
import {createNativePetGoalReadiness} from './native-pet-goal-readiness.js';
import {createNativePetGoalTargetReadiness} from './native-pet-goal-target-readiness.js';
import {createNativePetGoalPairing} from './native-pet-goal-pairing.js';
import {createNativePetGoalTargetConfig} from './native-pet-goal-target-config.js';
import {createNativePetGoalSocialGate} from './native-pet-goal-social-gate.js';
import {createNativeSpriteHolderQuery} from './native-sprite-holder-query.js';
import {createNativePetTargetGate} from './native-pet-target-gate.js';
import {nativeStarterToyKind} from './native-adoption-starter-toy-construction.js';
import {nativeAdoptionBallKind} from './native-adoption-ball-construction.js';
import {isNativePictureFrameTable} from './native-family-room-picture-frame.js';
import {isNativeEnchantedBoxTable} from './native-enchanted-box-construction.js';
import {createNativePetState65} from './native-pet-state65.js';
// chaseSprite descriptor+c539f10..53a41c. The104-byte automatic frame retains
// uninitialized config DWORDs and aliases the later relationship DataValue.
const isBasePetAddress=address=>address===0x5b7e28||address===0x5b88c0||address===0x5b92d8;
const isTargetTypeSlot=s=>s===0x26c||s===0x10||s===0x20||s===0x1c||s===0x214||s===0x260||s===0x264;
const isHolderQuerySlot=s=>s===0x21c||s===0x100||s===0x33c||s===0x340;
const chaseFilterByWorld=new WeakMap();
export function createNativeGoalChaseFilter(world){
 if(world&&(typeof world==='object'||typeof world==='function')){
  const existing=chaseFilterByWorld.get(world);
  if(existing)return existing;
 }
 let traitScoring,goalScoring,targetTypes,holderQuery,socialObjects,nearbyTarget,containerSelection,alertActions,targetMotion,areaExit,locomotionVirtuals,targetGate,socialGate,goalPairing,targetConfig,goalReadiness,targetReadiness,goalPause,state65,linksService;
 const trickSelections=new WeakMap();
 const call=(name,...args)=>{if(world[name]===undefined){if(name==='evaluateNativeSocialGoalTrait530a80')return (traitScoring??=createNativePersonalityTraitScoring(world)).trait(...args);if(name==='evaluateNativeSocialGoalRelationship530b00')return (goalScoring??=createNativePersonalityGoalScoring(world)).relationship(...args);}if(typeof world[name]!=='function')throw Error(`Native chase filter requires ${name}.`);const result=world[name](...args);if(result?.then)throw Error(`Native chase filter requires synchronous ${name}.`);return result;};
 const known=t=>isNativeBreedVtable(t)||isBasePetAddress(t?.address),low=n=>(Number(n)&255)!==0,nil=n=>n===null||n===0;
 const nullSprite=()=>('global66acf8'in world?world.global66acf8:call('getNativeNullSprite'));
 const nextRandom=()=>call('nextRandom');
 function child(a,t,s,...args){
  if(world.invokeNativeGoalCandidateOwnerVirtual!==undefined)return call('invokeNativeGoalCandidateOwnerVirtual',a,t,s,...args);
  if(s===0x240&&(known(t)||nativeFamilyRoomToyKind(t)!==null||nativeStarterToyKind(t)!==null||nativeAdoptionBallKind(t)!==null||isNativePictureFrameTable(t)||isNativeEnchantedBoxTable(t)))return 0; //original4b2670, also imported by every starter, ball, chew, disc, doll, Plush, picture-frame, Enchanted Box and Haunted Box module (ordinal5279)
  if(isTargetTypeSlot(s))return (targetTypes??=createNativeGoalTargetTypes(world)).invoke(a,t,s,...args);
  if(isHolderQuerySlot(s))return (holderQuery??=createNativeSpriteHolderQuery(world)).invoke(a,t,s,...args);
  if(s===0x18c)return (socialObjects??=createNativePetSocialObjects(world)).actorVirtual(a,t,s,...args);
  if(s===0x2ec&&nativeFamilyRoomToyKind(t)==='danc')return a.execution.field3c68; //Sprite_Danc::GetPPom 499240, for playWithSprite's adjective2=11 target
  if(known(t)){
   if(s===0x14||s===0x18){const e=getNativeBreedVtableEvidence(t);if(e)return e.kind==='bunny'||e.kind==='pig'?0:Number(e.name.endsWith('.cat')===(s===0x14));if(t.address===0x5b88c0||t.address===0x5b92d8)return Number((t.address===0x5b88c0)===(s===0x14));}
   if(s===0x958)return (nearbyTarget??=createNativePetNearbyTarget(world)).invoke(a,t,s,...args);
   if(s===0x3f4)return (containerSelection??=createNativePetContainerSelection(world)).invoke(a,t,s,...args);
   if(s===0x820||s===0x824||s===0x6c0)return (alertActions??=createNativePetAlertActions(world)).invoke(a,t,s,...args);
   if(s===0x324||s===0x330)return (targetMotion??=createNativePetTargetMotion(world)).invoke(a,t,s,...args);
   if(s===0x358)return (areaExit??=createNativePetAreaExit(world)).invoke(a,a,t,s,...args);
   if(s===0x72c||s===0x364)return (locomotionVirtuals??=createNativePetLocomotionVirtuals(world)).invoke(a,t,s,...args); //+364 IsSpriteAboveHorizon1 4b5e80 (watchObject550b90)
   if(s===0x488){let ts=trickSelections.get(a);if(!ts){ts=createNativePetTrickSelection(a,world);trickSelections.set(a,ts);}return ts.youngAge();}
   if(s===0x35c)return (targetGate??=createNativePetTargetGate(world)).invoke(a,t,s,...args);
   if(s===0x7e0)return (socialGate??=createNativePetGoalSocialGate(world)).invoke(a,t,s,...args);
   if(s===0x920||s===0x818)return (goalPairing??=createNativePetGoalPairing(world)).invoke(a,t,s,...args);
   if(s===0x814)return (targetConfig??=createNativePetGoalTargetConfig(world)).invoke(a,t,s,...args);
   if(s===0x7e8||s===0x7f8)return (goalReadiness??=createNativePetGoalReadiness(world)).invoke(a,t,s,...args);
   if(s===0x7f0||s===0x7f4)return (targetReadiness??=createNativePetGoalTargetReadiness(world)).invoke(a,t,s,...args);
   if(s===0x47c)return (goalPause??=createNativePetGoalPause(world)).child(a,t,s,...args);
   if(s===0x480)return (locomotionVirtuals??=createNativePetLocomotionVirtuals(world)).invoke(a,t,s,...args);
   if(s===0x2ec)return a.execution.field3d44;
   if(s===0x8cc)return (state65??=createNativePetState65(world)).invoke(a,t,s,...args); //57d620, reached from runawayFromSprite's alert (549804)
  }
  if(typeof world.invokeUnknownNativeGoalCandidateOwnerVirtual!=='function')throw Error(`Native chase filter requires invokeUnknownNativeGoalCandidateOwnerVirtual (slot0x${s.toString(16)}, table ${t?.module?.container??'EXE'}:${t?.rva!==undefined?'rva0x'+t.rva.toString(16):'0x'+Number(t?.address).toString(16)}).`);
  return call('invokeUnknownNativeGoalCandidateOwnerVirtual',a,t,s,...args);
 }
 const v=(a,s,...args)=>child(a,a.execution.field0,s,...args);
 function filter(descriptor,owner,mode,priority,priorityOut,first,second,value28,_value2c,_value30){
  const actor=known(owner?.execution?.field0)?owner:call('castNativeGoalCandidateOwnerToPet',owner,0,0x649510,0x6477a0,1);
  const allowChild=descriptor.flag1b,allowInfant=descriptor.flag1a,allowAttached=descriptor.flag19;
  if((actor.execution.field4900&65535)!==65535&&!low(allowAttached))return 0;
  if(low(v(actor,0x47c))&&!low(allowInfant))return 0;
  if(low(v(actor,0x480))&&!low(allowChild))return 0;
  if(mode!==0)return 0;
  if(!call('getShell').field30||!low(v(actor,0x7e8)))return 0;
  if(!nil(first.fieldc)){if(v(first.fieldc,0x18c,0)===4)return 0;if(v(first.fieldc,0x18c,0)===5)return 0;}
  const table=actor.execution.field0;if(!low(child(actor,table,0x26c,second.fieldc)))return 0;
  const gateTarget=second.fieldc,gateTable=actor.execution.field0;if(low(child(actor,gateTable,0x7e0,gateTarget,priority,0)))return 0;
  const heap=nativeRuntimeMemoryFor(actor);if(!heap)throw Error('Native chase filter requires shared actor.');
  const bytes=call('getNativeGoalChaseFilterStackBytes',104);if(!(bytes instanceof Uint8Array)||bytes.length!==104)throw Error('Native chase filter requires exact104-byte scratch.');
  const raw=heap.registerStackStorage(bytes),views=createNativeHeapRecordViews(heap,raw),d=nativeByteDataView(raw),links=(linksService??=createNativeReferenceLink(world)),active=[];let data=null;
  const ref=(offset,target)=>{views.pointers.add(offset);views.pointers.add(offset+4);views.pointers.add(offset+8);views.pointers.add(offset+12);const r=constructNativeSpriteReference(views.record(offset,16));active.push(r);links.assign(r,target);return r;};
  const retire=r=>{if(active.length&&active[active.length-1]===r)active.pop();else{const idx=active.indexOf(r);if(idx>=0)active.splice(idx,1);}const next=r.field4;if(next!==r){next.field8=r.field8;r.field8.field4=r.field4;}};
  const value=(offset,base)=>{const r=views.record(offset,32);r.field4=base;r.field8=100;r.fieldc=100;r.flag10=1;r.flag11=0;r.flag12=0;r.field14=0;r.field18=60;r.field1c=0;r.field0=0x5b68a0;data=r;return r;};
  const retireValue=()=>{const r=data;data=null;r.field0=0x5b6888;};
  try{
   const peer=second.fieldc,pairedTable=actor.execution.field0;
   d.setInt32(44,0,true);d.setInt32(48,0,true);d.setInt32(60,0,true);d.setInt32(64,0,true);d.setInt32(68,0,true);
   let paired=low(child(actor,pairedTable,0x920,peer));if(!paired)paired=low(v(peer,0x920,actor));
   const pairFlag=(heap.token(owner)&0xffffff00)|(paired?1:0),decisionTable=actor.execution.field0;
   if(!low(child(actor,decisionTable,0x818,d.getInt32(36,true),d.getInt32(40,true),d.getInt32(44,true),d.getInt32(48,true),d.getInt32(52,true),d.getInt32(56,true),d.getInt32(60,true),d.getInt32(64,true),d.getInt32(68,true),pairFlag))){heap.releaseStackStorage(raw);return 0;}
   if(priority!==35&&priority!==19){heap.releaseStackStorage(raw);return 0;}
   if(!nil(first.fieldc)){const empty=nullSprite();if(first.fieldc!==empty){heap.releaseStackStorage(raw);return 0;}}
   const empty=ref(4,nullSprite());links.assign(first,empty.fieldc);retire(empty);
   if(!paired){const pairTable=actor.execution.field0,different=(priority&0xffffff00)|(priority!==35?1:0);if(!low(child(actor,pairTable,0x814,second,d.getInt32(36,true),d.getInt32(40,true),d.getInt32(44,true),d.getInt32(48,true),d.getInt32(52,true),d.getInt32(56,true),d.getInt32(60,true),d.getInt32(64,true),d.getInt32(68,true),different))){heap.releaseStackStorage(raw);return 0;}}
   const empty2=ref(20,nullSprite());let relationship=0;const target=second.fieldc;
   if(target!==empty2.fieldc){const peerRef=ref(4,target),r=value(36,0),personality=v(actor,0x2ec);relationship=call('evaluateNativeSocialGoalRelationship530b00',personality,r,peerRef);retireValue();retire(peerRef);}
   retire(empty2);
   if(v(actor,0x18c,1)===1&&priority===35)value28.field0=0;
   else {if(priority!==19){heap.releaseStackStorage(raw);return 0;}const chance=v(actor,0x7f8);if(((randomSample(nextRandom)>>2)%100)>=chance){heap.releaseStackStorage(raw);return 0;}value28.field0=1;}
   priorityOut.field0=98;const r=value(72,100),personality=v(actor,0x2ec),score=call('evaluateNativeSocialGoalTrait530a80',personality,r,2);retireValue();
   heap.releaseStackStorage(raw);
   return Math.trunc(((Math.trunc(relationship/3)+score)|0)*10)|0;
  }catch(error){if(Number.isInteger(error?.nativeCode)){if(data)retireValue();for(let i=active.length-1;i>=0;i--)links.destroy(active[i],0);heap.releaseStackStorage(raw);}throw error;}
 }
 const api={filter,child};
 if(world&&(typeof world==='object'||typeof world==='function'))chaseFilterByWorld.set(world,api);
 return api;
}
