import {nativeAdoptionBackgroundKind,getNativeAdoptionBackgroundTables} from './native-adoption-background-construction.js';
import {nativeAdoptionLostPetReferenceTable} from './native-adoption-lost-pets.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeAlpoDestruction} from './native-alpo-destruction.js';
import {createNativeActorDeletion} from './native-actor-deletion.js';
import {createNativeReferenceLink,NATIVE_REFERENCE_LINK_BASE_VTABLE} from './native-reference-link.js';
import {createNativeReferenceHeadDestruction} from './native-reference-head-destruction.js';
// Adoption ENV background10001d40 and post10001250, including their two-state
// native unwind maps. Background owns reference rows; post owns actor pointers.
export function createNativeAdoptionBackgroundDestruction(world){
 const nil=x=>x===null||x===0,call=(name,...args)=>{if(typeof world[name]!=='function')throw Error(`Native Adoption background destruction requires ${name}.`);const r=world[name](...args);if(r?.then)throw Error(`Native Adoption background destruction requires synchronous ${name}.`);return r;};
 function owned(actor){const table=(actor.execution??actor).field0;if(world.invokeNativeAdoptionBackgroundDestructionVirtual!==undefined)return call('invokeNativeAdoptionBackgroundDestructionVirtual',actor,table,0,1);if(nativeAdoptionBackgroundKind(table))return deleteActor(actor,1,table);return createNativeActorDeletion(world).invoke(actor,table,0,1);}
 function destroy(actor,capturedTable=actor.execution.field0){
  const s=actor.execution,t=getNativeAdoptionBackgroundTables(capturedTable),kind=nativeAdoptionBackgroundKind(capturedTable);if(!t||!kind)throw Error('Native Adoption background destruction requires canonical captured table.');
  const vb=s.field130;s.field0=t.root;s.field3430.field0=t.host;s.field364c.field0=t.member;s[`field${(vb.field4+0x130).toString(16)}`].field0=t.head;
  const base=()=>world.destroyNativeAdoptionBackgroundAlpo===undefined?createNativeAlpoDestruction(world).destroy(actor):call('destroyNativeAdoptionBackgroundAlpo',actor);
  const freeVector=()=>{const raw=s.field3c60;if(!nil(raw)){call('freeNativePetConstruction',raw);s.field3c60=null;}};
  function references(){const count=s.field3c64>>>0,raw=s.field3c60;if(count){const heap=nativeRuntimeMemoryFor(raw),owner=heap.owner(raw),offset=heap.bytes(raw).byteOffset-owner.byteOffset,views=createNativeHeapRecordViews(heap,owner);for(let i=0;i<count;i++){
   const at=offset+i*16;for(const d of [0,4,8,12])views.pointers.add(at+d);const projected=views.record(at,16),ref=heap.resolvePointer(heap.token(projected));if(ref!==projected)for(const d of [0,4,8,12])Object.defineProperty(ref,`field${d.toString(16)}`,{configurable:true,get:()=>heap.readPointer(owner,at+d),set:v=>heap.writePointer(owner,at+d,v)});
   const table=ref.field0;if(world.invokeNativeAdoptionBackgroundDestructionVirtual!==undefined)call('invokeNativeAdoptionBackgroundDestructionVirtual',ref,table,8,0);else if(table===nativeAdoptionLostPetReferenceTable(capturedTable.module)){ref.field0=table;ref.field0=NATIVE_REFERENCE_LINK_BASE_VTABLE;createNativeReferenceLink(world).detach(ref);}else call('invokeUnknownNativeAdoptionBackgroundReferenceDeletion',ref,table,8,0);
  }}freeVector();}
  let state=1;
  try{
   if(kind==='background'){const child=s.field3c6c;if(!nil(child)){owned(child);s.field3c6c=null;}state=0;references();}
   else{let count=s.field3c64>>>0;for(let i=0;i<count;i++){const raw=s.field3c60,heap=nativeRuntimeMemoryFor(raw),child=heap.readPointer(raw,i*4);if(!nil(child)){owned(child);heap.writePointer(raw,i*4,null);}count=s.field3c64>>>0;}state=0;freeVector();}
   state=-1;base();
  }catch(error){if(Number.isInteger(error?.nativeCode)){if(state===1){state=0;if(kind==='background')references();else freeVector();}if(state===0){state=-1;base();}}throw error;}
 }
 function deleteActor(actor,flags,capturedTable=actor.execution.field0){destroy(actor,capturedTable);createNativeReferenceHeadDestruction(world).destroy(actor.execution.field3c78);if(flags&1)call('freeNativePetConstruction',actor);return actor;}
 return{destroy,deleteActor};
}
