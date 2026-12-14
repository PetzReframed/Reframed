import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeBreedLoadInfo,nativeLoadInfoStorage,copyNativeLoadInfoBytes} from './native-breed-load-info.js';
import {constructNativePetzInfo,NATIVE_PETZ_INFO_VTABLES} from './native-petz-info-construction.js';
import {createNativePetSaveFileList} from './native-pet-save-file-list.js';
import {createNativePetSaveFileLoading} from './native-pet-save-file-loading.js';
import {createNativePetRegistryIdentity} from './native-pet-registry-identity.js';
import {createNativePetRegistryOffspring} from './native-pet-registry-offspring.js';
import {createNativePetRegistryNormalization} from './native-pet-registry-normalization.js';
import {createNativePetIdentityInfo} from './native-pet-identity-info.js';
import {createNativeReferenceLink} from './native-reference-link.js';
import {runNativeSynchronousTask} from './native-runtime-continuation.js';
//4d93d0 scanner/registration coordinator. Caller provides the already-created
// adopted registry and an actual synchronous filesystem namespace. Offspring
// registration shares the original automatic descriptor and timestamp vector.
// Normalization's re-ID save (4d9d20) suspends this frame across its durable write.
export function createNativePetRegistryLoading(world,registry){
 const fail=n=>{throw Error(`Native pet registry loading requires ${n}.`);},call=(n,...a)=>{if(typeof world[n]!=='function')fail(n);const r=world[n](...a);if(r?.then)fail(`synchronous ${n}`);return r;},nil=x=>x===null||x===0;
 const h=nativeRuntimeMemoryFor(registry.descriptors);if(!h)fail('actual shared registry');
 const bytes=(x,o,n)=>h.bytes(x,o,n),get=(x,o)=>{const b=bytes(x,o,4);return new DataView(b.buffer,b.byteOffset,4).getInt32(0,true);},put=(x,o,v)=>{const b=bytes(x,o,4);new DataView(b.buffer,b.byteOffset,4).setInt32(0,v,true);},pointer=(x,o)=>h.readPointer(x,o);
 const text=x=>String.fromCharCode(...x.subarray(0,x.indexOf(0))),copy=(out,value)=>{const source=typeof value==='string'?Uint8Array.from(value+'\0',c=>c.charCodeAt(0)):value,count=source.indexOf(0)+1;if(count<1||count>out.length)fail('bounded ANSI name');copyNativeLoadInfoBytes(out,source,count);};
 function allocate(n){const raw=call('allocateNativePetConstruction',Math.max(n>>>0,1));if(!nil(raw))return raw;const error=call('getRawMemoryErrorState');error.parameter=String(n|0);error.code=1;call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);throw Object.assign(Error('Native registry loading allocation failed'),{nativeCode:error.code});}
 function* loadTask(){
  const initial=call('getNativePetSaveStackBytes',0xcb0);if(!(initial instanceof Uint8Array)||initial.length!==0xcb0)fail('exact automatic bytes');const stack=h.registerStackStorage(initial),views=createNativeHeapRecordViews(h,stack);views.pointers.add(12);for(const o of [24,28,32,36])views.pointers.add(o);const times=views.record(12,12),reference=views.record(24,16),files=createNativePetSaveFileList(world),fileList=bytes(stack,0x134,0x218),header=nativeLoadInfoStorage(bytes(stack,0x880,0x430)),filename=bytes(stack,0x30,260),path=bytes(stack,0x77c,260),modified=bytes(stack,8,4);let listConstructed=false,timesConstructed=false,referenceLive=false;
  try{
   files.construct(fileList);listConstructed=true;createNativeBreedLoadInfo(world).construct(header);times.field4=0;times.field8=0;times.field0=allocate(0);timesConstructed=true;
   files.enumerate(fileList,'\\Adopted Petz\\','*.pet',0);
   const capacity=needed=>Math.max(needed,1,registry.descriptors.field8<<1);if(files.count(fileList)>registry.descriptors.field8)registry.reserveDescriptors(capacity(files.count(fileList)));if(files.count(fileList)>registry.infos.field8)registry.reserveInfos(Math.max(files.count(fileList),1,registry.infos.field8<<1));
   for(let index=0;index<files.count(fileList);index++){
    files.filename(fileList,index,filename);
    if(world.nativeContentSwitch?.petOff?.(text(filename)))continue;
    copy(path,'\\Adopted Petz\\'+text(filename));const raw=allocate(0x5bc88);let info;try{info=constructNativePetzInfo(raw,world);}catch(error){if(Number.isInteger(error?.nativeCode))call('freeNativePetConstruction',raw);throw error;}
    if(!createNativePetSaveFileLoading(world).load(path,header,info,modified,false))continue;
    for(let i=0;i<world.global66aa04;i++)if(registry.descriptorRows()[i].field0===header.field0){call('queryPerformanceCounter',bytes(stack,0x28,8));if(get(stack,8)<get(times.field0,i*4)){registry.descriptorRows()[i].field0=-1;put(pointer(world.global66aa10,i*16+12),0x9bc,get(stack,0x28));}else{header.field0=-1;put(info,0x9bc,get(stack,0x28));}break;}
    createNativePetRegistryIdentity(world).reconcile(header,info,modified,times,0);
    //4902a0 strips the final extension in place, preserving the same filename owner.
    const last=text(filename).lastIndexOf('.');if(last>=0)filename[last]=0;copy(header.field2,filename);createNativePetIdentityInfo(world).setAncestryName(info.field5bbb4,filename);
    copyNativeLoadInfoBytes(registry.appendDescriptor(),header,0x430);
    reference.field8=reference;reference.field4=reference;reference.fieldc=null;reference.field0=NATIVE_PETZ_INFO_VTABLES.reference;referenceLive=true;
    registry.assignInfo(reference,info);registry.assignInfo(registry.appendInfo(),reference.fieldc);createNativeReferenceLink(world).destroy(reference,0);referenceLive=false;createNativePetRegistryOffspring(world).appendTime(times,modified);
    for(let child=0;child<4;child++)if(!nil(pointer(info,0x5bc10+child*16)))(world.registerNativePetRegistryOffspring4d96ac===undefined?createNativePetRegistryOffspring(world).register:(...args)=>call('registerNativePetRegistryOffspring4d96ac',...args))(registry,info,child,header,times,modified,bytes(stack,0x34c,0x430));
   }
   yield* createNativePetRegistryNormalization(world).runTask();
   if(registry.descriptors.field4<registry.descriptors.field8)registry.reserveDescriptors(registry.descriptors.field4);if(registry.infos.field4<registry.infos.field8)registry.reserveInfos(registry.infos.field4);
   const old=times.field0;if(!nil(old)){call('freeNativePetConstruction',old);times.field0=null;}timesConstructed=false;files.destroy(fileList);listConstructed=false;
  }catch(error){if(Number.isInteger(error?.nativeCode)){if(referenceLive)createNativeReferenceLink(world).destroy(reference,0);if(timesConstructed&&!nil(times.field0))call('freeNativePetConstruction',times.field0);if(listConstructed)files.destroy(fileList);}throw error;}finally{h.releaseStackStorage(stack);}
 }
 const load=()=>runNativeSynchronousTask(loadTask());
 return{load,loadTask};
}
