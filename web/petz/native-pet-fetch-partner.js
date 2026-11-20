import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeReferenceLink,NATIVE_CHARACTER_REFERENCE_LINK_VTABLE} from './native-reference-link.js';
import {createNativeGoalGiftFilter} from './native-goal-gift-filter.js';
import {createNativeScriptSpriteSelection} from './native-script-sprite-selection.js';
import {createNativePetActionMapping} from './native-pet-action-mapping.js';
//Pet+880574ea0..57500d: a retained character candidate competes with the
//captured cursor only after both readiness checks;760+8 is read as a DWORD.
export function createNativePetFetchPartner(world){
 const call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native fetch partner requires ${n}.`);const r=world[n](...a);if(r?.then)throw Error(`Native fetch partner requires synchronous ${n}.`);return r;};
 const nil=x=>x===null||x===0,low=x=>(Number(x)&255)!==0,known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address),child=createNativeGoalGiftFilter(world).child;
 const v=(a,s,...args)=>world.invokeNativeGoalCandidateOwnerVirtual===undefined&&s===0x2b8?createNativePetActionMapping(world).invoke(a,a.execution.field0,s,...args):s===0x424&&world.invokeNativeGoalCandidateOwnerVirtual===undefined?createNativeScriptSpriteSelection(world).invoke(a,a.execution.field0,s,...args):child(a,a.execution.field0,s,...args);
 function select(actor){
  const heap=nativeRuntimeMemoryFor(actor),bytes=call('getNativePetFetchPartnerStackBytes',32);if(!heap||!(bytes instanceof Uint8Array)||bytes.length!==32)throw Error('Native fetch partner requires32-byte shared scratch.');
  const raw=heap.registerStackStorage(bytes),views=createNativeHeapRecordViews(heap,raw);for(const n of[0,4,8,12])views.pointers.add(n);const ref=views.record(0,16),info=views.record(16,16),links=createNativeReferenceLink(world);ref.field4=ref;ref.field8=ref;ref.fieldc=null;ref.field0=NATIVE_CHARACTER_REFERENCE_LINK_VTABLE;
  const clear=()=>{if(ref.field4!==ref)links.detach(ref);ref.fieldc=null;};
  try{
   if(low(v(actor,0x424,ref,-1))){
    if(v(actor,0x414,ref.fieldc,16)<100){if(!nil(ref.fieldc))clear();}
    else{v(actor,0x760,ref.fieldc,info,0);if(info.field8===0||!low(v(actor,0x7f0,ref.fieldc))){if(!nil(ref.fieldc))clear();}}
   }
   const cursor='global66a338'in world?world.global66a338:call('getNativeCursorSprite4ba5a0');let result;
   if(low(v(actor,0x7f0,cursor))&&!nil(cursor)){if(!nil(ref.fieldc))result=low(v(actor,0x2b8,75))?cursor:ref.fieldc;else result=cursor;}
   else result=ref.fieldc;
   const next=ref.field4;if(next!==ref){next.field8=ref.field8;ref.field8.field4=ref.field4;}heap.releaseStackStorage(raw);return result;
  }catch(error){if(Number.isInteger(error?.nativeCode)){links.destroy(ref,0);heap.releaseStackStorage(raw);}throw error;}
 }
 function invoke(actor,table,slot,...args){if(known(table)&&slot===0x880)return select(actor);return call('invokeUnknownNativeFetchPartnerVirtual',actor,table,slot,...args);}
 return{select,invoke};
}
