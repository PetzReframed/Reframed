import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeReferenceLink,constructNativeSpriteReference} from './native-reference-link.js';
import {createNativeGoalChaseFilter} from './native-goal-chase-filter.js';
import {createNativePersonalityTraitScoring} from './native-personality-trait-scoring.js';
// digUpSprite53bad0..53bfaa. One64-byte frame is reused for owning references
// and scoring records; target lookup+3f4 stays explicit until actually recovered.
export function createNativeGoalDigUpFilter(world){
 const call=(name,...args)=>{if(typeof world[name]!=='function')throw Error(`Native dig-up filter requires ${name}.`);const result=world[name](...args);if(result?.then)throw Error(`Native dig-up filter requires synchronous ${name}.`);return result;};
 const known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address),low=x=>(Number(x)&255)!==0,nil=x=>x===null||x===0;
 const child=createNativeGoalChaseFilter(world).child,v=(a,s,...args)=>child(a,a.execution.field0,s,...args);
 const nullSprite=()=>('global66acf8'in world?world.global66acf8:call('getNativeNullSprite'));
 function filter(descriptor,owner,mode,priority,priorityOut,first,second,_value28,_value2c,_value30){
  const actor=known(owner?.execution?.field0)?owner:call('castNativeGoalCandidateOwnerToPet',owner,0,0x649510,0x6477a0,1),allowChild=descriptor.flag1b,allowInfant=descriptor.flag1a,allowAttached=descriptor.flag19;
  if((actor.execution.field4900&65535)!==65535&&!low(allowAttached))return 0;
  if(low(v(actor,0x47c))&&!low(allowInfant))return 0;
  if(low(v(actor,0x480))&&!low(allowChild))return 0;
  if(mode!==0&&mode!==2&&mode!==3)return 0;
  if(v(actor,0x18c,1)!==1||!low(v(actor,0x7e8)))return 0;
  if(!call('getShell').field30)return 0;
  if(!nil(first.fieldc)){if(v(first.fieldc,0x18c,0)===4)return 0;if(v(first.fieldc,0x18c,0)===5)return 0;}
  const firstTarget=first.fieldc;let supplied=!nil(firstTarget);if(supplied)supplied=firstTarget!==nullSprite();
  if(supplied&&(nil(firstTarget)||v(firstTarget,0x18c,2)!==16))return 0;
  const heap=nativeRuntimeMemoryFor(actor);if(!heap)throw Error('Native dig-up filter requires shared actor.');
  const bytes=call('getNativeGoalDigUpFilterStackBytes',64);if(!(bytes instanceof Uint8Array)||bytes.length!==64)throw Error('Native dig-up filter requires exact64-byte scratch.');
  const raw=heap.registerStackStorage(bytes),views=createNativeHeapRecordViews(heap,raw),links=createNativeReferenceLink(world);views.record(0,32);let active=null,data=null;
  const finish=result=>{heap.releaseStackStorage(raw);return result;};
  function replace(destination,target,destructor){for(const n of[0,4,8,12])views.pointers.add(n);const r=constructNativeSpriteReference(views.record(0,16));active=r;links.assign(r,target);links.assign(destination,r.fieldc);active=null;if(destructor)links.destroy(r,0);else {const next=r.field4;if(next!==r){next.field8=r.field8;r.field8.field4=r.field4;}}}
  function trait(offset,base,index){for(const n of[0,4,8,12])views.pointers.delete(n);const r=views.record(offset,32);r.field4=base;r.fieldc=100;r.flag10=1;r.flag11=0;r.flag12=0;r.field8=50;r.field14=0;r.field18=60;r.field1c=0;r.field0=0x5b68a0;data=r;const personality=v(actor,0x2ec),result=world.evaluateNativeSocialGoalTrait530a80===undefined?createNativePersonalityTraitScoring(world).trait(personality,r,index):call('evaluateNativeSocialGoalTrait530a80',personality,r,index);data=null;r.field0=0x5b6888;return result;}
  try{
   if(supplied)links.assign(second,first.fieldc);
   replace(first,nullSprite(),true);
   const secondTarget=second.fieldc;let existing=!nil(secondTarget);if(existing)existing=secondTarget!==nullSprite();
   if(existing){if(v(secondTarget,0x18c,2)!==16)return finish(0);}
   else {const target=v(actor,0x3f4);if(nil(target))return finish(0);replace(second,target,false);}
   priorityOut.field0=mode!==0||[20,5,6,21,4].includes(priority)?75:25;
   const a=trait(0,100,1),b=trait(0,75,0),c=trait(0,100,4),d=trait(32,100,10);
   return finish((Math.trunc(((a+b)|0)/2)+Math.trunc(((c+d)|0)/6))|0);
  }catch(error){if(Number.isInteger(error?.nativeCode)){if(data)data.field0=0x5b6888;if(active)links.destroy(active,0);heap.releaseStackStorage(raw);}throw error;}
 }
 return{filter};
}
