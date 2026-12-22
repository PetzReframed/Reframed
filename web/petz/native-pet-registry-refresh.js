import {NATIVE_PETZ_INFO_REFERENCE_LINK_VTABLE} from './native-reference-link.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {nativeLoadInfoRows} from './native-breed-load-info.js';
import {createNativeDownloadLoading} from './native-download-loading.js';
import {createNativePetzInfoDestruction} from './native-petz-info-destruction.js';
import {createNativeReferenceLink,NATIVE_REFERENCE_LINK_BASE_VTABLE} from './native-reference-link.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {createNativePetPicture} from './native-pet-picture.js';
import {createNativeActorDeletion} from './native-actor-deletion.js';
import {runNativeSynchronousTask,resolveNativeTaskResultTask} from './native-runtime-continuation.js';
// Entire4daf00..4db136: refresh saved descriptors whose PetzInfo has pending
// data5bc84. The loop reloads vector/count globals after native callbacks.
const referenceTable=NATIVE_PETZ_INFO_REFERENCE_LINK_VTABLE,nil=x=>x===null||x===0;
export function createNativePetRegistryRefresh(world){
 const fail=n=>{throw Error(`Native pet registry refresh requires ${n}.`);};
 const call=(n,...a)=>{if(typeof world[n]!=='function')fail(n);const r=world[n](...a);if(r?.then)fail(`synchronous ${n}`);return r;};
 const global=n=>world[n]===undefined?fail(n):world[n];
 const info=i=>{const raw=global('global66aa10');return nativeRuntimeMemoryFor(raw).readPointer(raw,i*16+12);};
 const row=i=>nativeLoadInfoRows(global('global66aa00'))[i];
 function invoke(actor,slot,...a){
  const table=actor.execution.field0;
  if(world.invokeNativeRegistryRefreshPetVirtual!==undefined)return call('invokeNativeRegistryRefreshPetVirtual',actor,table,slot,...a);
  if(slot===0)return createNativeActorDeletion(world).invokeTask(actor,table,slot,...a);
  if(isNativeBreedVtable(table)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(table?.address)){
   if(slot===0x468){if(!isNativeBreedVtable(table))fail('concrete breed virtual468 (abstract purecall)');return call('initializeNativeBreedNormal',actor,...a);}
   if(slot===0x474)return createNativePetPicture(world).capture(actor);
  }
  return call('invokeUnknownNativeRegistryRefreshPetVirtual',actor,table,slot,...a);
 }
 // Retain the automatic reference frame and temporary actor across deletion's
 // durable save. Native descriptor stores occur only after deletion returns.
 function* runTask(mark){
  if(global('global66aa04')<=0)return;
  world.applyPetAppearances?.();
  const heap=nativeRuntimeMemoryFor(global('global66aa00'));if(!heap)fail('shared descriptor vector');
  const bytes=call('getNativePetRegistryRefreshStackBytes',0x18);if(!(bytes instanceof Uint8Array)||bytes.length!==0x18)fail('actual24-byte automatic storage');
  const raw=heap.registerStackStorage(bytes),views=createNativeHeapRecordViews(heap,raw);for(const n of[0,4,8,12])views.pointers.add(4+n);const reference=views.record(4,16),links=createNativeReferenceLink(world);let live=false;
  const assign=(r,target)=>{if(r.fieldc!==target){links.detach(r);r.fieldc=target;if(!nil(target))links.link(r,target.field1408);}};
  const retire=()=>{reference.field0=NATIVE_REFERENCE_LINK_BASE_VTABLE;links.detach(reference);live=false;};
  try{
   for(let i=0;i<global('global66aa04');i++){
    if(nil(info(i).field5bc84))continue;
    const descriptor=row(i),loaded=world.loadNativeRegistryRefreshPet===undefined?createNativeDownloadLoading(world,heap).load(0,descriptor.field202,descriptor.field308):call('loadNativeRegistryRefreshPet',0,descriptor.field202,descriptor.field308);
    const actor=nil(loaded)?null:isNativeBreedVtable(loaded.execution?.field0)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(loaded.execution?.field0?.address)?loaded:call('castNativeRegistryRefreshPet',loaded);
    if(nil(actor))continue;
    const now=call('nextUnixTime',null);info(i).field5bbb4.field18=now;
    const flags=row(i).field314,restore=(flags&0xc00)===0;
    if(!restore){info(i).flag5bbb0=(flags>>>11)&1;info(i).field5bbb4.flag31=info(i).flag5bbb0;row(i).field314&=~0xc00;}
    const old=actor.execution.field4b64;if(!nil(old)){if(world.invokeNativeRegistryRefreshInfoVirtual===undefined)createNativePetzInfoDestruction(world).invoke(old,old.field0,0,1);else call('invokeNativeRegistryRefreshInfoVirtual',old,old.field0,0,1);}
    reference.field0=referenceTable;reference.field4=reference;reference.field8=reference;reference.fieldc=null;live=true;
    assign(reference,info(i));assign(actor.execution.field4b58,reference.fieldc);retire();
    invoke(actor,0x468,row(i),1);invoke(actor,0x474,0xf3);
    let saved=row(i).field314;if(Number(mark)&255)actor.execution.field39a8|=0x200;
    yield* resolveNativeTaskResultTask(invoke(actor,0,1));if(restore)saved|=0xc00;row(i).field314=saved;row(i).field318=0xacb0003;
   }
   heap.releaseStackStorage(raw);
  }catch(error){if(Number.isInteger(error?.nativeCode)){if(live)retire();heap.releaseStackStorage(raw);}throw error;}
 }
 const run=mark=>runNativeSynchronousTask(runTask(mark));
 return{run,runTask,hostServices:{nativeApplicationInitialize4daf00:run,nativeApplicationInitialize4daf00Task:runTask}};
}
