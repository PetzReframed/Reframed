import {createNativeAreaHeadDeletion} from './native-area-head-deletion.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {nativeOberonSceneReferences,NATIVE_OBERON_REFERENCE_VTABLE} from './native-oberon-construction.js';
import {createNativeReferenceLink,NATIVE_REFERENCE_LINK_BASE_VTABLE} from './native-reference-link.js';
import {createNativeAreaRegistration} from './native-area-registration.js';
// Complete4cf1f0..4cf353. Borrowed vector backing is not freed here.
// Canonical Area deleting heads compose their recovered bodies; foreign heads stay explicit.
export function createNativeAreaVectorRetirement(world){
 const fail=n=>{throw Error(`Native Area vector retirement requires ${n}.`);},nil=x=>x===null||x===0;
 const call=(n,...a)=>{if(typeof world[n]!=='function')fail(n);const r=world[n](...a);if(r?.then)fail(`synchronous ${n}`);return r;};
 function destroy(storage,count){
  if(!Number.isInteger(count)||count<0||count>0x7fffffff)fail('nonnegative native vector count');
  const heap=nativeRuntimeMemoryFor(storage)??call('getNativeRuntimeMemory'),bytes=call('getNativeAreaVectorRetirementStackBytes',32);if(!(bytes instanceof Uint8Array)||bytes.length!==32)fail('32 automatic bytes');const raw=heap.registerStackStorage(bytes),views=createNativeHeapRecordViews(heap,raw);for(let i=0;i<32;i+=4)views.pointers.add(i);
  const first=views.record(0,16),second=views.record(16,16),links=createNativeReferenceLink(world),assign=createNativeAreaRegistration(world);let active=null;
  const retire=ref=>{ref.field0=NATIVE_REFERENCE_LINK_BASE_VTABLE;links.detach(ref);};
  try{
   if(count){const rows=nativeOberonSceneReferences(storage);
    for(let i=0;i<count;i++){
     const row=rows[i];if(!row)fail('allocated Area reference row');first.field8=first;first.field4=first;first.fieldc=null;first.field0=NATIVE_OBERON_REFERENCE_VTABLE;active=first;assign.assign(first,null);
     const changed=row.fieldc!==first.fieldc;active=null;retire(first);
     if(changed){
      const area=row.fieldc;if(!nil(area)){const displacement=area.field4.field4;if(!Number.isInteger(displacement))fail('signed Area virtual-base displacement');const offset=(displacement+4)|0,head=world.resolveWorldSceneReferenceHead===undefined?area['field'+offset.toString(16)]:call('resolveWorldSceneReferenceHead',area,offset);if(!head)fail('actual Area reference head');if(world.invokeNativeAreaVectorHeadVirtual===undefined)createNativeAreaHeadDeletion(world).invoke(area,head,head.field0,8,1);else call('invokeNativeAreaVectorHeadVirtual',area,head,head.field0,8,1);}
      // Second null temporary has no constructor vtable write before retirement.
      second.field8=second;second.field4=second;second.fieldc=null;
      if(!nil(row.fieldc)){links.detach(row);row.fieldc=null;}
      retire(second);
     }
    }
   }
   heap.releaseStackStorage(raw);
  }catch(error){if(Number.isInteger(error?.nativeCode)){if(active)retire(active);heap.releaseStackStorage(raw);}throw error;}
 }
 return{destroy};
}
