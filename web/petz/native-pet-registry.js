import {NATIVE_PETZ_INFO_REFERENCE_LINK_VTABLE} from './native-reference-link.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {nativeLoadInfoRows,createNativeBreedLoadInfo,copyNativeLoadInfoBytes} from './native-breed-load-info.js';
import {createNativeReferenceLink} from './native-reference-link.js';

// Adopted-pet globals66aa00/04/08 and66aa10/14/18, distinct from the installed
// breed catalog66a598. Recovered vector constructors4dc510 and48d270; the CRT
// callers4d74e0/4d7520 both pass capacity0. Even those empty vectors own the
// one-byte calloc returned by PetzNew463ff0. Construction does not load saves,
// or retire an existing vector. initializeDescriptors/initializeInfos additionally
// register the actual CRT exit callbacks4d7500/4d7540. Their guard bytes66a991
// and66a990 must be supplied as explicit global state when exit runs.
// Caller supplies the actual 0x1c-byte global span in the shared pointer heap.
// bind() publishes live projections and established LnZ/ID registry adapters.
const fail=detail=>{throw new Error(`Native pet registry requires ${detail}.`);};
const nil=value=>value===null||value===0;

export function createNativePetRegistry(world,storage){
 const heap=nativeRuntimeMemoryFor(storage);if(!heap)fail('shared global backing');
 const raw=heap.bytes(storage);if(raw.length!==0x1c)fail('0x1c-byte global span');
 const owner=heap.owner(storage),base=raw.byteOffset-owner.byteOffset;
 const views=createNativeHeapRecordViews(heap,owner);views.pointers.add(base);views.pointers.add(base+0x10);
 const descriptors=views.record(base,12),infos=views.record(base+0x10,12),references=new WeakMap();
 const call=(name,...args)=>{
  if(typeof world?.[name]!=='function')fail(name);const result=world[name](...args);
  if(result?.then)fail(`synchronous ${name}`);return result;
 };
 function allocate(size){
  const allocation=call('allocateNativePetConstruction',Math.max(size>>>0,1));
  if(!nil(allocation)){heap.bytes(allocation).fill(0);return allocation;}
  const state=call('getRawMemoryErrorState');state.parameter=String(size|0);state.code=1;
  call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);
  throw Object.assign(new Error(`Native registry allocation failed (${state.code}).`),{nativeCode:state.code,code:state.code,parameter:state.parameter});
 }
 function capacity(value){if(!Number.isInteger(value)||value< -0x80000000||value>0x7fffffff)fail('signed vector capacity');return value;}
 function constructDescriptors(count=0){
  capacity(count);descriptors.field0=null;descriptors.field4=0;descriptors.field8=count;
  descriptors.field0=allocate(Math.imul(count,0x430));return descriptors;
 }
 function constructInfos(count=0){
  capacity(count);infos.field8=count;infos.field0=null;infos.field4=0;
  infos.field0=allocate(count<<4);return infos;
 }
 function descriptorRows(){return descriptors.field4===0?[]:nativeLoadInfoRows(descriptors.field0);}
 function referenceRows(allocation){
  const bytes=heap.bytes(allocation);
  if(bytes.length%16)fail('16-byte PetzInfo reference rows');
  if(!references.has(allocation)){
   const baseOwner=heap.owner(allocation),offset=bytes.byteOffset-baseOwner.byteOffset;
   const projection=createNativeHeapRecordViews(heap,baseOwner),rows=[];
   for(let at=0;at<bytes.length;at+=16){
    for(const field of [0,4,8,12])projection.pointers.add(offset+at+field);
    const projected=projection.record(offset+at,16);
    // An allocation pointer may already be the canonical token at row0.
    // Intrusive rings must use that same pointer and byte-backed fields.
    const reference=heap.resolvePointer(heap.token(projected));
    if(reference!==projected)for(const field of [0,4,8,12])Object.defineProperty(reference,`field${field.toString(16)}`,{
     configurable:true,enumerable:true,get:()=>heap.readPointer(baseOwner,offset+at+field),set:value=>heap.writePointer(baseOwner,offset+at+field,value),
    });
    rows.push(reference);
   }
   references.set(allocation,rows);
  }
  return references.get(allocation);
 }
 function infoRows(){return infos.field4===0?[]:referenceRows(infos.field0);}
 //41de00/41de80 and41e2d0/41df60: real registry storage growth.
 const infoReferenceTable=NATIVE_PETZ_INFO_REFERENCE_LINK_VTABLE;
 function initializeDescriptorRows(allocation,count){heap.bytes(allocation,0,Math.imul(count,0x430)).fill(0);if(count===0)return;const rows=nativeLoadInfoRows(allocation),ctor=createNativeBreedLoadInfo(world);for(let i=0;i<count;i++)ctor.construct(rows[i]);}
 function initializeInfoRows(allocation,count){heap.bytes(allocation,0,count*16).fill(0);if(count===0)return;const rows=referenceRows(allocation);for(let i=0;i<count;i++){const row=rows[i];row.field8=row;row.field4=row;row.fieldc=null;row.field0=infoReferenceTable;}}
 function assignInfo(reference,target){
  if(reference.fieldc!==target){const links=createNativeReferenceLink(world);links.detach(reference);reference.fieldc=target;if(!nil(target)){const table=reference.field0;if(table===infoReferenceTable||table?.address===0x5a79ec)links.link(reference,target.field1408);else call('invokeNativePetRegistryReferenceVirtual',reference,table,4,target.field1408);}}
  return target;
 }
 function reserveDescriptors(count){const old=descriptors.field0;descriptors.field8=count;descriptors.field0=allocate(Math.imul(count,0x430));initializeDescriptorRows(descriptors.field0,descriptors.field4);const captured=descriptors.field4,destination=captured?nativeLoadInfoRows(descriptors.field0):[],source=captured?nativeLoadInfoRows(old):[];for(let i=0;i<captured;i++)copyNativeLoadInfoBytes(destination[i],source[i],0x430);if(!nil(old))call('freeNativePetConstruction',old);return descriptors;}
 function reserveInfos(count){
  const old=infos.field0;infos.field8=count;infos.field0=allocate(count<<4);initializeInfoRows(infos.field0,infos.field4);
  const captured=infos.field4,destination=captured?referenceRows(infos.field0):[],source=captured?referenceRows(old):[];for(let i=0;i<captured;i++)assignInfo(destination[i],source[i].fieldc);
  const retired=infos.field4,links=createNativeReferenceLink(world);for(let i=0;i<retired;i++){const row=referenceRows(old)[i],table=row.field0;if(table===infoReferenceTable||table?.address===0x5a79ec)links.destroy(row,0);else call('invokeNativePetRegistryReferenceVirtual',row,table,8,0);}
  if(!nil(old))call('freeNativePetConstruction',old);return infos;
 }
 function appendDescriptor(){const needed=(descriptors.field4+1)|0;if(needed>descriptors.field8)reserveDescriptors(Math.max(needed,1,descriptors.field8<<1));const index=descriptors.field4;descriptors.field4=(index+1)|0;const row=nativeLoadInfoRows(descriptors.field0)[index];row.backing.fill(0);return createNativeBreedLoadInfo(world).construct(row);}
 function appendInfo(){const needed=(infos.field4+1)|0;if(needed>infos.field8)reserveInfos(Math.max(needed,1,infos.field8<<1));const index=infos.field4;infos.field4=(index+1)|0;const row=referenceRows(infos.field0)[index];heap.bytes(row,0,16).fill(0);row.field8=row;row.field4=row;row.fieldc=null;row.field0=infoReferenceTable;return row;}
 //482160 and4e99e0. Reference destruction unlinks the registry entries; it
 // does not delete the PetzInfo pointees or clear the count/capacity fields.
 function destroyDescriptors(){
  const allocation=descriptors.field0;
  if(!nil(allocation)){call('freeNativePetConstruction',allocation);descriptors.field0=null;}
 }
 function destroyInfos(){
  const count=infos.field4>>>0,allocation=infos.field0;
  if(count){
   const rows=referenceRows(allocation),links=createNativeReferenceLink(world);
   for(let index=0;index<count;index++){
    const reference=rows[index];if(!reference)fail('captured reference rows');
    const table=reference.field0;
    if(table?.address===0x5a79ec)links.destroy(reference,0);
    else call('invokeNativePetRegistryReferenceVirtual',reference,table,8,0);
   }
  }
  const live=infos.field0;
  if(!nil(live)){call('freeNativePetConstruction',live);infos.field0=null;}
 }
 function exit(name,destroy){
  const flag=world[name];if(!Number.isInteger(flag)||flag<0||flag>255)fail(`live ${name} byte`);
  if(flag&1)return;world[name]=flag|1;destroy();
 }
 const exitDescriptors=()=>exit('global66a991',destroyDescriptors),exitInfos=()=>exit('global66a990',destroyInfos);
 function initializeDescriptors(){constructDescriptors(0);call('registerNativeExitHandler',exitDescriptors);return descriptors;}
 function initializeInfos(){constructInfos(0);call('registerNativeExitHandler',exitInfos);return infos;}
 const reserved=Object.defineProperties({},{entries:{get:descriptorRows},count:{get:()=>descriptors.field4}});
 const hostServices={getReservedAlpoInitializationIds:()=>reserved,getPetLnzBreedRecords:infoRows};
 function bind(){
  for(const [vector,address]of [[descriptors,0x66aa00],[infos,0x66aa10]])for(const at of [0,4,8])Object.defineProperty(world,`global${(address+at).toString(16)}`,{
   configurable:true,enumerable:true,get:()=>vector[`field${at.toString(16)}`],set:value=>{vector[`field${at.toString(16)}`]=value;},
  });
  Object.assign(world,hostServices);world.getNativePetRegistry=()=>api;
 }
 const api={descriptors,infos,reserveDescriptors,reserveInfos,appendDescriptor,appendInfo,assignInfo,constructDescriptors,constructInfos,initializeDescriptors,initializeInfos,initializeInfoRows,referenceRows,destroyDescriptors,destroyInfos,exitDescriptors,exitInfos,descriptorRows,infoRows,hostServices,bind};return api;
}
