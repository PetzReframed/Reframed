import {NATIVE_MOUSE_SPRITE_TABLES} from './native-mouse-sprite-construction.js';
import {createNativePetCaseOpen} from './native-pet-case-open.js';
import {createNativeSpriteHolderQuery} from './native-sprite-holder-query.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeReferenceLink,NATIVE_REFERENCE_LINK_BASE_VTABLE} from './native-reference-link.js';
import {createNativePetStartupWorldReferences} from './native-pet-startup-world-references.js';
import {createNativeGoalTargetTypes} from './native-goal-target-types.js';
import {createNativePetSocialObjects} from './native-pet-social-objects.js';
import {createNativePetStateVirtuals} from './native-pet-state-virtuals.js';
//Alpo+35c4b5c00..4b5e35. Captured holder, repeated live attachment RTTI,
//and scoped case reference preserve the original query order.
export function createNativePetTargetGate(world){
 const call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native target gate requires ${n}.`);const r=world[n](...a);if(r?.then)throw Error(`Native target gate requires synchronous ${n}.`);return r;};
 const nil=x=>x===null||x===0,low=x=>(Number(x)&255)!==0,known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address);
 function v(a,slot,...args){const t=a.execution.field0;if(world.invokeNativeGoalCandidateOwnerVirtual!==undefined)return call('invokeNativeGoalCandidateOwnerVirtual',a,t,slot,...args);if([0x10,0x1c,0x214,0x260,0x264].includes(slot))return createNativeGoalTargetTypes(world).invoke(a,t,slot,...args);if(slot===0x18c)return createNativePetSocialObjects(world).actorVirtual(a,t,slot,...args);if(slot===0x34c&&known(t))return createNativePetCaseOpen(world).invoke(a,t,slot,...args);if(slot===0x350&&known(t))return createNativePetStateVirtuals(world).invoke(a,t,slot,...args);return call('invokeUnknownNativeTargetGateVirtual',a,t,slot,...args);}
 const cast=(actor,host)=>nil(host)?null:world.castNativeTargetGateAlpo===undefined?call('castNativeHost',actor,host,'AlpoSprite'):call('castNativeTargetGateAlpo',host,0,0x63bf30,0x63bfb0,0);
 function test(actor,target){
  if(nil(target))return false;
  const holder=world.getNativeTargetHolder4aca60===undefined?createNativeSpriteHolderQuery(world).find(target):call('getNativeTargetHolder4aca60',target);if(!nil(holder)&&low(v(holder,0x10)))return false;
  if(low(v(target,0x1c))){const heap=nativeRuntimeMemoryFor(target),views=heap?createNativeHeapRecordViews(heap,heap.owner(target)):null;if(views)views.pointers.add(0x3d00);const state=views?views.record(0x3d00,16):target.execution.field3d00,table=state.field0;const result=world.invokeNativeTargetGateStateVirtual!==undefined?call('invokeNativeTargetGateStateVirtual',state,table,8):table===NATIVE_MOUSE_SPRITE_TABLES.state?state.field4:call('invokeNativeTargetGateStateVirtual',state,table,8);return result===1;}
  const special=v(target,0x18c,2)===10&&!low(nativeRuntimeMemoryFor(target)?.bytes(target,0x3c6c,1)[0]??target.execution.flag3c6c);
  if(!low(v(target,0x214))&&!low(v(target,0x264)))return true;
  const attachment=cast(actor,target.execution.field3b64),heap=nativeRuntimeMemoryFor(actor),bytes=call('getNativePetTargetGateStackBytes',16);
  if(!heap||!(bytes instanceof Uint8Array)||bytes.length!==16)throw Error('Native target gate requires16-byte shared scratch.');
  const raw=heap.registerStackStorage(bytes),views=createNativeHeapRecordViews(heap,raw),links=createNativeReferenceLink(world);for(const n of[0,4,8,12])views.pointers.add(n);let reference=null,blocked;
  try{reference=createNativePetStartupWorldReferences(world).caseReference(views.record(0,16));blocked=attachment===reference.fieldc&&low(v(actor,0x350))&&low(v(actor,0x34c));reference.field0=NATIVE_REFERENCE_LINK_BASE_VTABLE;links.detach(reference);reference=null;heap.releaseStackStorage(raw);}
  catch(error){if(Number.isInteger(error?.nativeCode)){if(reference)links.destroy(reference,0);heap.releaseStackStorage(raw);}throw error;}
  if(blocked||low(v(target,0x260))||special)return true;
  if(!nil(target.execution.field3b64)&&!nil(cast(actor,target.execution.field3b64))){const live=cast(actor,target.execution.field3b64);if(nil(live.execution.field353c)||v(actor,0x18c,2)===16)return true;}
  return false;
 }
 function invoke(actor,table,slot,...args){if(known(table)&&slot===0x35c)return test(actor,...args);return call('invokeUnknownNativeTargetGateVirtual',actor,table,slot,...args);}
 return{test,invoke};
}
