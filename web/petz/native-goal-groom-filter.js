import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeReferenceLink,constructNativeSpriteReference} from './native-reference-link.js';
import {createNativeGoalGiftFilter} from './native-goal-gift-filter.js';
import {createNativePetLocomotionVirtuals} from './native-pet-locomotion-virtuals.js';
import {createNativePersonalityTraitScoring} from './native-personality-trait-scoring.js';
import {randomSample} from './goal-selection.js';
//groom53f5a0..53f85f: target clearing precedes cleanliness, shell suppression,
//priority publication and mode1's strict90 random gate. One48-byte frame.
export function createNativeGoalGroomFilter(world){
 const call=(name,...args)=>{if(typeof world[name]!=='function')throw Error(`Native groom filter requires ${name}.`);const r=world[name](...args);if(r?.then)throw Error(`Native groom filter requires synchronous ${name}.`);return r;},nil=x=>x===null||x===0,low=x=>(Number(x)&255)!==0;
 const known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address),fallback=createNativeGoalGiftFilter(world).child;
 function child(a,t,s,...args){if(world.invokeNativeGoalCandidateOwnerVirtual!==undefined)return call('invokeNativeGoalCandidateOwnerVirtual',a,t,s,...args);if(known(t)&&s===0x72c)return createNativePetLocomotionVirtuals(world).invoke(a,t,s,...args);return fallback(a,t,s,...args);}
 const v=(a,s,...args)=>child(a,a.execution.field0,s,...args),nullSprite=()=>('global66acf8'in world?world.global66acf8:call('getNativeNullSprite'));
 const empty=r=>{if(nil(r.fieldc))return true;const target=nullSprite();return r.fieldc===target;};
 function filter(descriptor,owner,mode,_priority,priorityOut,first,second,_value28,_value2c,_value30){
  const actor=known(owner?.execution?.field0)?owner:call('castNativeGoalCandidateOwnerToPet',owner,0,0x649510,0x6477a0,1),allowChild=descriptor.flag1b,allowInfant=descriptor.flag1a,allowAttached=descriptor.flag19;
  if((actor.execution.field4900&65535)!==65535&&!low(allowAttached))return 0;
  if(low(v(actor,0x47c))&&!low(allowInfant)||low(v(actor,0x480))&&!low(allowChild))return 0;
  if((mode!==1&&mode!==3)||!call('getShell').field30||!empty(first))return 0;
  const heap=nativeRuntimeMemoryFor(actor);if(!heap)throw Error('Native groom filter requires shared actor.');const bytes=call('getNativeGoalGroomFilterStackBytes',48);if(!(bytes instanceof Uint8Array)||bytes.length!==48)throw Error('Native groom filter requires exact48-byte scratch.');
  const raw=heap.registerStackStorage(bytes),views=createNativeHeapRecordViews(heap,raw),links=createNativeReferenceLink(world);for(const n of[0,4,8,12])views.pointers.add(n);let active=null,value=null;
  const finish=result=>{heap.releaseStackStorage(raw);return result;};
  function clear(destination){const target=nullSprite();active=constructNativeSpriteReference(views.record(0,16));links.assign(active,target);links.assign(destination,active.fieldc);const old=active;active=null;links.destroy(old,0);}
  try{
   clear(first);if(!empty(second))return finish(0);clear(second);
   let cleanliness=v(actor,0x72c,actor,5);if(!nil(call('getShell'))&&low(call('getShell').flag2b))cleanliness=0;
   priorityOut.field0=cleanliness>90?98:75;let bonus=100;
   if(cleanliness<=70){if(mode===1&&((randomSample(()=>call('nextRandom'))>>2)%100)<90)return finish(0);bonus=v(actor,0x18c,1)===0?50:25;}
   const r=views.record(16,32);r.field4=100;r.fieldc=100;r.flag10=1;r.flag11=0;r.flag12=0;r.field8=75;r.field14=0;r.field18=60;r.field1c=0;r.field0=0x5b68a0;value=r;
   const personality=v(actor,0x2ec),score=world.evaluateNativeSocialGoalTrait530a80===undefined?createNativePersonalityTraitScoring(world).trait(personality,r,9):call('evaluateNativeSocialGoalTrait530a80',personality,r,9);value=null;r.field0=0x5b6888;return finish((score+bonus)|0);
  }catch(error){if(Number.isInteger(error?.nativeCode)){if(value)value.field0=0x5b6888;if(active)links.destroy(active,0);heap.releaseStackStorage(raw);}throw error;}
 }
 return{filter,child};
}
