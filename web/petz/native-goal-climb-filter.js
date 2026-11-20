import {createNativePersonalityTraitScoring} from './native-personality-trait-scoring.js';
import {createNativePersonalityGoalScoring} from './native-personality-goal-scoring.js';
import {isNativeBreedVtable,getNativeBreedVtableEvidence} from './native-breed-startup-values.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeReferenceLink,constructNativeSpriteReference} from './native-reference-link.js';
import {createNativePetGoalPause} from './native-pet-goal-pause.js';
import {createNativePetLocomotionVirtuals} from './native-pet-locomotion-virtuals.js';
import {createNativePetGoalReadiness} from './native-pet-goal-readiness.js';
import {createNativeAreaPermissions} from './native-area-permissions.js';
// climbWall descriptor+c53ae60..53b192. A single64-byte automatic frame aliases
// successive references with the first DataValue. Canonical Area and trait
// calls compose the recovered bodies; foreign overrides remain explicit.
export function createNativeGoalClimbFilter(world){
 const call=(name,...args)=>{if(world[name]===undefined){if(name==='evaluateNativeSocialGoalTrait530a80')return createNativePersonalityTraitScoring(world).trait(...args);if(name==='evaluateNativeSocialGoalRelationship530b00')return createNativePersonalityGoalScoring(world).relationship(...args);}if(typeof world[name]!=='function')throw Error(`Native climb filter requires ${name}.`);const result=world[name](...args);if(result?.then)throw Error(`Native climb filter requires synchronous ${name}.`);return result;};
 const known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address),low=n=>(Number(n)&255)!==0,nil=n=>n===null||n===0;
 const nullSprite=()=>('global66acf8'in world?world.global66acf8:call('getNativeNullSprite'));
 function child(a,t,s,...args){
  if(world.invokeNativeGoalCandidateOwnerVirtual!==undefined)return call('invokeNativeGoalCandidateOwnerVirtual',a,t,s,...args);
  if(known(t)){
   if(s===0x7e8)return createNativePetGoalReadiness(world).invoke(a,t,s,...args);
   if(s===0x47c)return createNativePetGoalPause(world).child(a,t,s,...args);
   if(s===0x480||s===0x18c)return createNativePetLocomotionVirtuals(world).invoke(a,t,s,...args);
   if(s===0x2ec)return a.execution.field3d44;
   if(s===0x14||s===0x18){const e=getNativeBreedVtableEvidence(t);if(e)return e.kind==='bunny'||e.kind==='pig'?0:Number(e.name.endsWith('.cat')===(s===0x14));if(t.address===0x5b88c0||t.address===0x5b92d8)return Number((t.address===0x5b88c0)===(s===0x14));}
  }
  return call('invokeUnknownNativeGoalCandidateOwnerVirtual',a,t,s,...args);
 }
 const v=(a,s,...args)=>child(a,a.execution.field0,s,...args);
 function filter(descriptor,owner,mode,_priority,priorityOut,first,second,value28,_value2c,_value30){
  const actor=known(owner?.execution?.field0)?owner:call('castNativeGoalCandidateOwnerToPet',owner,0,0x649510,0x6477a0,1);
  const allowChild=descriptor.flag1b,allowInfant=descriptor.flag1a,allowAttached=descriptor.flag19;
  if((actor.execution.field4900&65535)!==65535&&!low(allowAttached))return 0;
  if(low(v(actor,0x47c))&&!low(allowInfant))return 0;
  if(low(v(actor,0x480))&&!low(allowChild))return 0;
  if(mode!==2&&mode!==3)return 0;
  if(v(actor,0x18c,1)!==0)return 0;
  const scene=world.global66a820,sceneTable=scene.execution?scene.execution.field0:scene.field0;
  const climbing=world.invokeNativeGoalClimbSceneVirtual===undefined?createNativeAreaPermissions(world).invoke(scene,sceneTable,0xec):call('invokeNativeGoalClimbSceneVirtual',scene,sceneTable,0xec);
  if(!low(climbing))return 0;
  if(!call('getShell').field30||!low(v(actor,0x7e8)))return 0;
  if(!low(v(actor,0x14))&&!low(v(actor,0x18)))return 0;
  if(!nil(first.fieldc)){const empty=nullSprite();if(first.fieldc!==empty)return 0;}
  const heap=nativeRuntimeMemoryFor(actor);if(!heap)throw Error('Native climb filter requires shared actor.');
  const bytes=call('getNativeGoalClimbFilterStackBytes',64);if(!(bytes instanceof Uint8Array)||bytes.length!==64)throw Error('Native climb filter requires exact64-byte scratch.');
  const raw=heap.registerStackStorage(bytes),views=createNativeHeapRecordViews(heap,raw),links=createNativeReferenceLink(world);views.record(0,32);let active=null,data=null;
  const finish=result=>{heap.releaseStackStorage(raw);return result;};
  function replace(destination,destructor){const target=nullSprite();for(const n of[0,4,8,12])views.pointers.add(n);const r=constructNativeSpriteReference(views.record(0,16));active=r;links.assign(r,target);links.assign(destination,r.fieldc);active=null;if(destructor)links.destroy(r,0);else {const next=r.field4;if(next!==r){next.field8=r.field8;r.field8.field4=r.field4;}}}
  function trait(offset,index){for(const n of[0,4,8,12])views.pointers.delete(n);const r=views.record(offset,32);r.field4=100;r.fieldc=100;r.flag10=1;r.flag11=0;r.flag12=0;r.field8=75;r.field14=0;r.field18=60;r.field1c=0;r.field0=0x5b68a0;data=r;const personality=v(actor,0x2ec),result=call('evaluateNativeSocialGoalTrait530a80',personality,r,index);data=null;r.field0=0x5b6888;return result;}
  try{
   replace(first,true);
   if(!nil(second.fieldc)){const empty=nullSprite();if(second.fieldc!==empty)return finish(0);}
   replace(second,false);priorityOut.field0=75;value28.field0=0;
   const a=trait(0,5),b=trait(32,0),sum=(a+b)|0;return finish(Math.trunc(sum/2));
  }catch(error){if(Number.isInteger(error?.nativeCode)){if(data)data.field0=0x5b6888;if(active)links.destroy(active,0);heap.releaseStackStorage(raw);}throw error;}
 }
 return{filter,child};
}
