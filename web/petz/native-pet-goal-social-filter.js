import {createNativePetSocialObjects} from './native-pet-social-objects.js';
import {createNativeGoalTargetTypes} from './native-goal-target-types.js';
import {createNativePersonalityTraitScoring} from './native-personality-trait-scoring.js';
import {createNativePersonalityGoalScoring} from './native-personality-goal-scoring.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeReferenceLink,constructNativeSpriteReference} from './native-reference-link.js';
import {getNativeGoalRegistry} from './native-behavior-registry.js';
import {randomSample} from './goal-selection.js';
import {createNativePetGoalReadiness} from './native-pet-goal-readiness.js';
import {createNativePetGoalPairing} from './native-pet-goal-pairing.js';
import {createNativePetGoalTargetConfig} from './native-pet-goal-target-config.js';
import {createNativePetGoalSocialGate} from './native-pet-goal-social-gate.js';
import {nativePetTokenArray} from './native-pet-manager-storage.js';
// Pet+810551850..551d63, twenty DWORD arguments. Config words preserve their
// original bits; material peer predicates/personality comparisons stay explicit.
export function createNativePetGoalSocialFilter(world){
 const call=(name,...args)=>{if(world[name]===undefined){if(name==='evaluateNativeSocialGoalTrait530a80')return createNativePersonalityTraitScoring(world).trait(...args);if(name==='evaluateNativeSocialGoalRelationship530b00')return createNativePersonalityGoalScoring(world).relationship(...args);}if(typeof world[name]!=='function')throw Error(`Native social goal filter requires ${name}.`);const result=world[name](...args);if(result?.then)throw Error(`Native social goal filter requires synchronous ${name}.`);return result;};
 const known=table=>isNativeBreedVtable(table)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(table?.address),nil=x=>x===null||x===0,low=x=>(Number(x)&255)!==0;
 const nullSprite=()=>('global66acf8'in world?world.global66acf8:call('getNativeNullSprite'));
 function virtual(actor,table,slot,...args){
  if(world.invokeNativeSocialGoalOwnerVirtual!==undefined)return call('invokeNativeSocialGoalOwnerVirtual',actor,table,slot,...args);
  if([0x26c,0x10,0x20,0x1c].includes(slot))return createNativeGoalTargetTypes(world).invoke(actor,table,slot,...args);
  if(slot===0x18c)return createNativePetSocialObjects(world).actorVirtual(actor,table,slot,...args);
  if(known(table)){
   if(slot===0x7e0)return createNativePetGoalSocialGate(world).invoke(actor,table,slot,...args);
   if(slot===0x920||slot===0x818)return createNativePetGoalPairing(world).invoke(actor,table,slot,...args);
   if(slot===0x814)return createNativePetGoalTargetConfig(world).invoke(actor,table,slot,...args);
   if(slot===0x7e8||slot===0x7f8)return createNativePetGoalReadiness(world).invoke(actor,table,slot,...args);
   if(slot===0x2ec)return actor.execution.field3d44;
   if(slot===0x2b8)return ((randomSample(()=>call('nextRandom'))>>2)%100)<args[0];
  }
  return call('invokeUnknownNativeSocialGoalOwnerVirtual',actor,table,slot,...args);
 }
 const v=(actor,slot,...args)=>virtual(actor,actor.execution.field0,slot,...args);
 function filter(self,id,originalOwner,mode,priority,priorityOut,first,second,value28,_value2c,_value30,...tail){
  const config=tail.slice(0,9);let desired=tail[9];
  const actor=known(originalOwner?.execution?.field0)?originalOwner:call('castNativeSocialGoalPet',originalOwner);
  if(mode!==0)return 0;
  if(!call('getShell').field30||!low(v(actor,0x7e8)))return 0;
  if(!nil(first.fieldc)){if(v(first.fieldc,0x18c,0)===4)return 0;if(v(first.fieldc,0x18c,0)===5)return 0;}
  const table=actor.execution.field0;if(!low(virtual(actor,table,0x26c,second.fieldc)))return 0;
  const gateTarget=second.fieldc,selfTable=self.execution.field0;if(low(virtual(self,selfTable,0x7e0,gateTarget,priority,0)))return 0;
  const peer=second.fieldc;let paired=low(v(actor,0x920,peer));if(!paired)paired=low(v(peer,0x920,actor));
  const rule=config[8];if(rule!==1&&((paired&&rule===0)||(!paired&&rule===2)))return 0;
  if(desired===-1&&priority>=24&&priority<=37){
   const manager=second.fieldc.execution.field3d50,goal=manager.field0?.address===0x5bf1ec?nativePetTokenArray(manager.field14,'goal')[0]:call('invokeNativeSocialGoalManagerVirtual',manager,manager.field0,0xc);
   const index=goal.field4,registry=world.getNativeGoalRegistry===undefined?getNativeGoalRegistry(world):call('getNativeGoalRegistry');
   if(index<0||index>=registry.field4)return 0;const descriptor=registry.field0[index];if(nil(descriptor)||descriptor.field20!==id)return 0;desired=priority;
  }else if(priority!==desired&&priority!==19)return 0;
  if(!nil(first.fieldc)){const current=nullSprite();if(first.fieldc!==current)return 0;}
  const heap=nativeRuntimeMemoryFor(self);if(!heap)throw Error('Native social goal filter requires shared actor.');
  const bytes=call('getNativePetGoalSocialFilterStackBytes',0x80);if(!(bytes instanceof Uint8Array)||bytes.length!==0x80)throw Error('Native social goal filter requires exact128-byte scratch.');
  const raw=heap.registerStackStorage(bytes),views=createNativeHeapRecordViews(heap,raw),links=createNativeReferenceLink(world);let active=[];
  const ref=(offset,target)=>{for(const n of[0,4,8,12])views.pointers.add(offset+n);const r=constructNativeSpriteReference(views.record(offset,16));active.push(r);links.assign(r,target);return r;};
  const retire=r=>{active=active.filter(x=>x!==r);const next=r.field4;if(next!==r){next.field8=r.field8;r.field8.field4=r.field4;}};
  const value=(offset,base)=>{const r=views.record(offset,32);r.field4=base;r.fieldc=100;r.flag10=1;r.flag11=0;r.flag12=0;r.field8=100;r.field14=0;r.field18=60;r.field1c=0;r.field0=0x5b68a0;return r;};
  let data=null;
  const finish=result=>{heap.releaseStackStorage(raw);return result;};
  try{
   const empty=ref(0,nullSprite());links.assign(first,empty.fieldc);retire(empty);
   if(!paired){const different=(priority&0xffffff00)|(priority!==desired?1:0);if(!low(v(actor,0x814,second,...config,different)))return finish(0);}
   const empty2=ref(16,nullSprite());let relationship=0;
   const peerTarget=second.fieldc;
   if(peerTarget!==empty2.fieldc){const peerRef=ref(0,peerTarget);data=value(32,config[2]>=1?100:0);const personality=v(actor,0x2ec);relationship=call('evaluateNativeSocialGoalRelationship530b00',personality,data,peerRef);data.field0=0x5b6888;data=null;retire(peerRef);}
   retire(empty2);
   let multiplier=1;
   if(priority===19){const captured=self.execution.field0,chance=v(actor,0x7f8);if(!low(virtual(self,captured,0x2b8,chance)))return finish(0);value28.field0=1;multiplier=10;}
   else if(priority===desired){value28.field0=0;multiplier=10;}
   priorityOut.field0=98;
   data=value(64,100);const personality=v(actor,0x2ec),base=call('evaluateNativeSocialGoalTrait530a80',personality,data,2);data.field0=0x5b6888;data=null;
   const combined=(Math.trunc(relationship/3)+base)|0;return finish(Math.trunc(combined*multiplier)|0);
  }catch(error){if(Number.isInteger(error?.nativeCode)){if(data)data.field0=0x5b6888;for(const r of active.reverse())links.destroy(r,0);heap.releaseStackStorage(raw);}throw error;}
 }
 function invoke(actor,table,slot,...args){if(known(table)&&slot===0x810)return filter(actor,...args);return call('invokeUnknownNativePetGoalSocialFilter',actor,table,slot,...args);}
 return{filter,invoke};
}
