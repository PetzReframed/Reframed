import {createNativePetSocialObjects} from './native-pet-social-objects.js';
import {createNativePersonalityTraitScoring} from './native-personality-trait-scoring.js';
import {createNativePersonalityGoalScoring} from './native-personality-goal-scoring.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeReferenceLink,constructNativeSpriteReference} from './native-reference-link.js';
import {createNativePetGoalPause} from './native-pet-goal-pause.js';
import {createNativePetLocomotionVirtuals} from './native-pet-locomotion-virtuals.js';
import {randomSample} from './goal-selection.js';
import {createNativePetGoalReadiness} from './native-pet-goal-readiness.js';
// beOnLedge descriptor+c537230..5377f7. Material readiness/trait consumers
// remain explicit; automatic references share their native32-byte union storage.
export function createNativeGoalLedgeFilter(world){
 const call=(name,...args)=>{if(world[name]===undefined){if(name==='evaluateNativeSocialGoalTrait530a80')return createNativePersonalityTraitScoring(world).trait(...args);if(name==='evaluateNativeSocialGoalRelationship530b00')return createNativePersonalityGoalScoring(world).relationship(...args);}if(typeof world[name]!=='function')throw Error(`Native ledge filter requires ${name}.`);const result=world[name](...args);if(result?.then)throw Error(`Native ledge filter requires synchronous ${name}.`);return result;};
 const known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address),low=n=>(Number(n)&255)!==0,nil=n=>n===null||n===0;
 const nullSprite=()=>('global66acf8'in world?world.global66acf8:call('getNativeNullSprite'));
 function child(a,t,s,...args){
  if(world.invokeNativeGoalCandidateOwnerVirtual!==undefined)return call('invokeNativeGoalCandidateOwnerVirtual',a,t,s,...args);
  if(s===0x18c)return createNativePetSocialObjects(world).actorVirtual(a,t,s,...args);
  if(known(t)){
   if(s===0x7e8)return createNativePetGoalReadiness(world).invoke(a,t,s,...args);
   if(s===0x47c)return createNativePetGoalPause(world).child(a,t,s,...args);
   if(s===0x414||s===0x480)return createNativePetLocomotionVirtuals(world).invoke(a,t,s,...args);
   if(s===0x2ec)return a.execution.field3d44;
  }
  return call('invokeUnknownNativeGoalCandidateOwnerVirtual',a,t,s,...args);
 }
 const v=(a,s,...args)=>child(a,a.execution.field0,s,...args);
 function filter(descriptor,owner,mode,priority,priorityOut,first,second,value28,_value2c,_value30){
  const actor=known(owner?.execution?.field0)?owner:call('castNativeGoalCandidateOwnerToPet',owner,0,0x649510,0x6477a0,1);
  const allowChild=descriptor.flag1b,allowAttached=descriptor.flag19,attached=(actor.execution.field4900&65535)!==65535,allowInfant=descriptor.flag1a;
  if(attached&&!low(allowAttached))return 0;
  if(low(v(actor,0x47c))&&!low(allowInfant))return 0;
  if(low(v(actor,0x480))&&!low(allowChild))return 0;
  if(mode!==0&&mode!==2&&mode!==3)return 0;
  if(!call('getShell').field30||!low(v(actor,0x7e8))||(actor.execution.field4900&65535)!==65535)return 0;
  if(!nil(first.fieldc)){if(v(first.fieldc,0x18c,0)===4)return 0;if(v(first.fieldc,0x18c,0)===5)return 0;}
  if(mode===0&&priority!==55)return 0;
  let emptyFirst=nil(first.fieldc);if(!emptyFirst){const empty=nullSprite();emptyFirst=first.fieldc===empty;}
  if(!emptyFirst){if(v(actor,0x18c,1)===1)return 0;const target=first.fieldc;if(v(target,0x18c,2)!==23)return 0;}
  const heap=nativeRuntimeMemoryFor(actor);if(!heap)throw Error('Native ledge filter requires shared actor.');
  const bytes=call('getNativeGoalLedgeFilterStackBytes',80);if(!(bytes instanceof Uint8Array)||bytes.length!==80)throw Error('Native ledge filter requires exact80-byte scratch.');
  const raw=heap.registerStackStorage(bytes),views=createNativeHeapRecordViews(heap,raw),links=createNativeReferenceLink(world);let active=null,data=null,multiplier=1;views.record(16,32);
  function replace(destination,destructor){const target=nullSprite();for(const n of[16,20,24,28])views.pointers.add(n);const r=constructNativeSpriteReference(views.record(16,16));active=r;links.assign(r,target);links.assign(destination,r.fieldc);active=null;if(destructor)links.destroy(r,0);else {const next=r.field4;if(next!==r){next.field8=r.field8;r.field8.field4=r.field4;}}}
  function trait(variation,index,offset=16){for(const n of[16,20,24,28])views.pointers.delete(n);const r=views.record(offset,32);r.field4=100;r.fieldc=100;r.flag10=1;r.flag11=0;r.flag12=0;r.field8=variation;r.field14=0;r.field18=60;r.field1c=0;r.field0=0x5b68a0;data=r;const personality=v(actor,0x2ec),result=call('evaluateNativeSocialGoalTrait530a80',personality,r,index);data=null;r.field0=0x5b6888;return result;}
  const finish=result=>{heap.releaseStackStorage(raw);return result;};
  try{
   if(emptyFirst)replace(first,true);
   let emptySecond=nil(second.fieldc);if(!emptySecond){const empty=nullSprite();emptySecond=second.fieldc===empty;}
   if(!emptySecond){const cursor=call('getPettingCursor');if(second.fieldc!==cursor)return finish(0);replace(second,false);multiplier=0.5;}else replace(second,false);
   if(priority===55){const sample=(randomSample(()=>call('nextRandom'))>>2)%100;multiplier*=1.5;priorityOut.field0=sample>=50?100:99;}else priorityOut.field0=75;
   value28.field0=0;
   let score;
   if(v(actor,0x18c,1)===0){const a=trait(70,0),b=trait(100,5),c=trait(50,2);score=(Math.trunc(((a+b)|0)/2)+Math.trunc(c/3))|0;}
   else {if(v(actor,0x414,actor,3)<=75)return finish(0);if(v(actor,0x414,actor,5)<=75)return finish(0);const a=trait(70,0),b=trait(25,3),c=trait(25,5,48);score=Math.trunc((((a+b)|0)+c|0)/3);}
   return finish(Math.trunc(score*multiplier)|0);
  }catch(error){if(Number.isInteger(error?.nativeCode)){if(data)data.field0=0x5b6888;if(active)links.destroy(active,0);heap.releaseStackStorage(raw);}throw error;}
 }
 return{filter,child};
}
