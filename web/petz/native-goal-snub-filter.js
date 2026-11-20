import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeReferenceLink,constructNativeSpriteReference} from './native-reference-link.js';
import {createNativeGoalGiftFilter} from './native-goal-gift-filter.js';
import {createNativePersonalityTraitScoring} from './native-personality-trait-scoring.js';
//snubSprite54c600..54ca46. Candidate fallbacks bypass the supplied-target35c
//gate. Reference0 and later DataValue0 share the same automatic bytes.
export function createNativeGoalSnubFilter(world){
 const call=(name,...args)=>{if(typeof world[name]!=='function')throw Error(`Native snub filter requires ${name}.`);const r=world[name](...args);if(r?.then)throw Error(`Native snub filter requires synchronous ${name}.`);return r;},nil=x=>x===null||x===0,low=x=>(Number(x)&255)!==0;
 const known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address),child=createNativeGoalGiftFilter(world).child,v=(a,s,...args)=>child(a,a.execution.field0,s,...args),empty=()=>('global66acf8'in world?world.global66acf8:call('getNativeNullSprite')),cursor=()=>('global66a338'in world?world.global66a338:call('getNativeCursorSprite4ba5a0'));
 function filter(descriptor,owner,mode,priority,priorityOut,first,second,_value28,_value2c,_value30){
  const actor=known(owner?.execution?.field0)?owner:call('castNativeGoalCandidateOwnerToPet',owner,0,0x649510,0x6477a0,1),allowChild=descriptor.flag1b,allowInfant=descriptor.flag1a,allowAttached=descriptor.flag19;
  if((actor.execution.field4900&65535)!==65535&&!low(allowAttached))return 0;
  if(low(v(actor,0x47c))&&!low(allowInfant)||low(v(actor,0x480))&&!low(allowChild))return 0;
  if(mode!==0&&mode!==2)return 0;if(nil(call('getShell').field30)||!low(v(actor,0x7e8)))return 0;
  if(!nil(first.fieldc)){if(v(first.fieldc,0x18c,0)===4)return 0;if(v(first.fieldc,0x18c,0)===5)return 0;}
  const heap=nativeRuntimeMemoryFor(actor),bytes=call('getNativeGoalSnubFilterStackBytes',64);if(!heap||!(bytes instanceof Uint8Array)||bytes.length!==64)throw Error('Native snub filter requires shared actor and64-byte scratch.');
  const raw=heap.registerStackStorage(bytes),views=createNativeHeapRecordViews(heap,raw),links=createNativeReferenceLink(world);let reference=null,value=null;
  const finish=result=>{heap.releaseStackStorage(raw);return result;};
  function ref(target){for(const n of[0,4,8,12])views.pointers.add(n);reference=constructNativeSpriteReference(views.record(0,32));links.assign(reference,target);return reference;}
  function retire(inline=false){const r=reference;reference=null;if(!inline)links.destroy(r,0);else{const next=r.field4;if(next!==r){next.field8=r.field8;r.field8.field4=r.field4;}}}
  function trait(offset,base,index){for(const n of[0,4,8,12])views.pointers.delete(offset+n);value=views.record(offset,32);value.fieldc=100;value.flag10=1;value.flag11=0;value.flag12=0;value.field4=base;value.field8=50;value.field14=0;value.field18=60;value.field1c=0;value.field0=0x5b68a0;const p=v(actor,0x2ec),score=world.evaluateNativeSocialGoalTrait530a80===undefined?createNativePersonalityTraitScoring(world).trait(p,value,index):call('evaluateNativeSocialGoalTrait530a80',p,value,index);value.field0=0x5b6888;value=null;return score;}
  try{
   const supplied=first.fieldc;let missing=nil(supplied);if(!missing)missing=supplied===empty();
   if(!missing){if(low(v(actor,0x35c,supplied))&&!low(v(first.fieldc,0x260)))return finish(0);}
   else{const target=second.fieldc;let secondMissing=nil(target);if(!secondMissing)secondMissing=target===empty();if(!secondMissing)links.assign(first,target);else{if(mode!==2)return finish(0);const selected=ref(cursor());links.assign(first,selected.fieldc);retire();}}
   if(!low(v(actor,0x7f0,first.fieldc))||!low(v(actor,0x7f4,first.fieldc)))return finish(0);
   const cleared=ref(empty());links.assign(second,cleared.fieldc);retire(true);
   priorityOut.field0=mode===0&&![20,5,6,21,4].includes(priority)?25:98;
   const a=trait(0,100,9),b=trait(0,100,2),c=trait(0,0,7),firstSum=(b+c)|0,d=trait(32,0,6),sum=(firstSum+d)|0;return finish((a+Math.trunc(sum/9))|0);
  }catch(error){if(Number.isInteger(error?.nativeCode)){if(value)value.field0=0x5b6888;if(reference)links.destroy(reference,0);heap.releaseStackStorage(raw);}throw error;}
 }
 return{filter};
}
