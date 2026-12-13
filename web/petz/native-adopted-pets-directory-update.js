import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeBreedLoadInfo,nativeLoadInfoStorage,copyNativeLoadInfoBytes} from './native-breed-load-info.js';
import {createNativePetRegistry} from './native-pet-registry.js';
import {constructNativePetzInfo,NATIVE_PETZ_INFO_VTABLES} from './native-petz-info-construction.js';
import {createNativePetzInfoDestruction} from './native-petz-info-destruction.js';
import {createNativePetSaveFileList} from './native-pet-save-file-list.js';
import {createNativePetSaveFileLoading} from './native-pet-save-file-loading.js';
import {createNativePetV2Validation} from './native-pet-v2-validation.js';
import {createNativeAdoptedFileMove} from './native-adopted-file-move.js';
import {createNativeSavedGuid} from './native-saved-guid.js';
import {createNativeAlpoIdAllocation} from './native-alpo-id-allocation.js';
import {createNativePetIdentityInfo} from './native-pet-identity-info.js';
import {createNativeLoadInfoReading} from './native-load-info-reading.js';
import {createNativePetRegistryOffspring} from './native-pet-registry-offspring.js';
import {createNativeReferenceLink} from './native-reference-link.js';
import {createNativePetRegistryRefresh} from './native-pet-registry-refresh.js';
import {createNativePetSaveAll} from './native-pet-save-all.js';
import {runNativeSynchronousTask,resolveNativeTaskResultTask} from './native-runtime-continuation.js';

// Entire DirSpyTask::UpdateAdoptedPets41c510..41d482, including its10-state
// EH table5d8220. A foreign rescan imports new files; it does NOT remove absent
// registry entries. The original count mismatch instead saves the roster again.
// The actual0x5cda4 automatic frame and intrusive references survive platform
// intents. Only native ErrorType exceptions run the original unwind actions.
export function createNativeAdoptedPetsDirectoryUpdate(world){
 const fail=n=>{throw Error(`Native adopted-pet directory update requires ${n}.`);},nil=x=>x===null||x===0;
 const call=(n,...a)=>{if(typeof world[n]!=='function')fail(n);const r=world[n](...a);if(r?.then)fail(`synchronous ${n}`);return r;};
 const captured=(f,...a)=>{const r=f.call(world,...a);if(r?.then)fail('synchronous captured native import');return r;};
 const use=(n,f,...a)=>world[n]===undefined?f(...a):call(n,...a);
 function* updateTask(owner,path){
  const h=world.nativeRuntimeMemory??nativeRuntimeMemoryFor(world.global66aa00);if(!h)fail('shared native heap');
  const initial=call('getNativePetSaveStackBytes',0x5cda4);if(!(initial instanceof Uint8Array)||initial.length!==0x5cda4)fail('actual0x5cda4 automatic frame');
  const raw=h.registerStackStorage(initial),at=(o,n)=>h.bytes(raw,o,n),ptr=(p,o)=>h.readPointer(p,o),bytes=(p,o,n)=>h.bytes(p,o,n);
  const views=createNativeHeapRecordViews(h,raw),files=createNativePetSaveFileList(world),list=at(0xf04,0x218),header=nativeLoadInfoStorage(at(0x274,0x430));
  const local=createNativePetRegistry(world,at(0x18,0x1c)),filename=at(0x170,260),fullpath=at(0x6c,260),automaticStorage=at(0x111c,0x5bc88),links=createNativeReferenceLink(world),destruction=createNativePetzInfoDestruction(world);
  let state=-1,automaticInfo=null,constructing=null,reference=null;
  const text=value=>{if(typeof value==='string')return value.split('\0')[0];const b=value instanceof Uint8Array?value:h.bytes(value),end=b.indexOf(0);if(end<0)fail('terminated ANSI bytes');return String.fromCharCode(...b.subarray(0,end));};
  const copy=(out,value)=>{const b=typeof value==='string'?Uint8Array.from(value+'\0',c=>c.charCodeAt(0)):value instanceof Uint8Array?value:h.bytes(value),n=b.indexOf(0)+1;if(!n||n>out.length)fail('bounded ANSI destination');copyNativeLoadInfoBytes(out,b,n);};
  const allocate=size=>{const p=call('allocateNativePetConstruction',Math.max(size>>>0,1));if(!nil(p))return p;const e=call('getRawMemoryErrorState');e.parameter=String(size|0);e.code=1;call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);throw Object.assign(Error('Native rescan allocation failed'),{nativeCode:e.code});};
  const makeInfo=()=>{constructing=allocate(0x5bc88);state=3;const info=constructNativePetzInfo(constructing,world);state=1;constructing=null;return info;};
  const load=(p,row,info,only)=>use('loadNativeAdoptedPet4d8eb0',(...a)=>createNativePetSaveFileLoading(world).loadTask(...a),p,row,info,null,only);
  const newId=()=>use('getUniqueNativeRegistryPetId',n=>createNativeAlpoIdAllocation(null,world).getUniqueId(n),3000);
  const guid=value=>use('initializeNativeSavedGuid46cfa0',x=>createNativeSavedGuid(world).initialize(x),value);
  const ancestorGuid=(p,source)=>copyNativeLoadInfoBytes(bytes(p,0x1c,16),source,16);
  const name=(info,value)=>createNativePetIdentityInfo(world).setAncestryName(ptr(info,0x5bbb4),value);
  const options=()=>call('getNativeApplicationGlobals');
  const refAt=o=>{for(const n of[0,4,8,12])views.pointers.add(o+n);return views.record(o,16);};
  function publish(registry,info,offset){
   copyNativeLoadInfoBytes(registry.appendDescriptor(),header,0x430);
   reference=refAt(offset);reference.field8=reference;reference.field4=reference;reference.fieldc=null;reference.field0=NATIVE_PETZ_INFO_VTABLES.reference;state=4;
   registry.assignInfo(reference,info);state=5;const published=registry.appendInfo();registry.assignInfo(published,reference.fieldc);
   state=1;links.destroy(reference,0);reference=null;return published;
  }
  function children(registry,parent,published,clone){
   const childHeader=nativeLoadInfoStorage(at(clone?0x6a4:0xad4,0x430));
   for(let offset=0x5bc10;offset<0x5bc50;offset+=16){
    let child=ptr(parent,offset);if(nil(child))continue;
    copyNativeLoadInfoBytes(childHeader,header,0x430);copyNativeLoadInfoBytes(childHeader.field320,bytes(ptr(child,0x5bbb4),0x1c,16),16);
    childHeader.field0=newId();child=ptr(parent,offset);copy(childHeader.field2,ptr(ptr(child,0x5bbb4),8));
    // The copied-identity branch refreshes breed/display/path; the distinct
    // identity branch deliberately retains those three parent descriptor fields.
    if(clone){copy(childHeader.field102,ptr(ptr(child,0x5bbb4),12));copy(childHeader.field330,use('resolveNativeSavedBreedDisplay4bb9b0',(...a)=>createNativeLoadInfoReading(world).resolveBreedDisplay(...a),childHeader.field102,childHeader.field310));createNativePetRegistryOffspring(world).rebuildPath(childHeader);}
    bytes(clone?ptr(parent,offset):child,0x5bbb2,1)[0]=1;ancestorGuid(ptr(ptr(ptr(parent,offset),0x5bbb4),0),header.field320);
    for(let i=0;i<world.global66aa04;i++){
     if(!call('uuidEqual',registry.descriptorRows()[i].field320,childHeader.field320,at(clone?0x58:0x5c,4)))continue;
     guid(childHeader.field320);ancestorGuid(ptr(ptr(parent,offset),0x5bbb4),childHeader.field320);
     // Native retains the appended parent reference address, even if later
     // reference-vector growth invalidates it. Do not silently reload a row.
     ancestorGuid(ptr(ptr(ptr(published,12),offset),0x5bbb4),childHeader.field320);break;
    }
    copyNativeLoadInfoBytes(registry.appendDescriptor(),childHeader,0x430);registry.assignInfo(registry.appendInfo(),ptr(parent,offset));
   }
  }
  try{
   files.construct(list);state=0;createNativeBreedLoadInfo(world).construct(header);local.constructDescriptors();state=1;
   if(Number(owner?.flag15)&255){owner.flag15=0;state=0;local.destroyDescriptors();state=-1;files.destroy(list);h.releaseStackStorage(raw);return 0;}
   files.enumerate(list,path,'*.pet',0);
   for(let i=0;i<files.count(list);i++){
    files.filename(list,i,filename);
    if(world.nativeContentSwitch?.petOff?.(text(filename)))continue;
    copy(fullpath,text(path)+'\\'+text(filename));automaticInfo=constructNativePetzInfo(automaticStorage,world);state=2;
    let valid=yield* resolveNativeTaskResultTask(load(fullpath,header,automaticInfo,true));
    if(valid&&header.field318===0x4d3){const type=use('checkNativeV2Pet4da2e0',p=>createNativePetV2Validation(world,h).check(p),fullpath);if(type===-1||type===5){options()[type===-1?'flag169':'flag16a']=1;yield* createNativeAdoptedFileMove(world,h).moveTask(fullpath,type===-1?'\\Invalid Petz II Petz':'\\Petz Missing Breedz');valid=false;}}
    if(valid){const dot=text(filename).lastIndexOf('.');if(dot>=0)filename[dot]=0;copy(header.field2,filename);copyNativeLoadInfoBytes(local.appendDescriptor(),header,0x430);}
    state=1;destruction.destroy(automaticInfo);automaticInfo=null;
   }
   const registry=call('getNativePetRegistry'),originalCount=world.global66aa04;let dependent=0,failed=0,changed=false;
   // Count is captured, but each pointee is loaded from the live info vector.
   for(let i=0;i<originalCount;i++)if(bytes(ptr(world.global66aa10,i*16+12),0x5bbb2,1)[0])dependent++;
   for(let index=0;index<local.descriptors.field4;index++){
    copy(filename,local.descriptorRows()[index].field2);let sameName=-1,found=0;
    if(world.global66aa04>0){const equal=world.uuidEqual;if(typeof equal!=='function')fail('uuidEqual');
     for(;found<world.global66aa04;found++){
      if(call('stricmp',filename,registry.descriptorRows()[found].field2)===0)sameName=found;
      const scanned=local.descriptorRows()[index],existing=registry.descriptorRows()[found];
      if((scanned.field0&65535)===(existing.field0&65535)||captured(equal,existing.field320,scanned.field320,at(0x68,4)))break;
     }
    }
    if(found<world.global66aa04&&sameName!==found){
     const info=makeInfo();copy(fullpath,text(path)+'\\'+text(filename)+'.pet');
     if(yield* resolveNativeTaskResultTask(load(fullpath,header,info,false))){
      guid(header.field320);header.field0=newId();copy(header.field2,filename);name(info,filename);ancestorGuid(ptr(info,0x5bbb4),header.field320);
      call('queryPerformanceCounter',at(0x60,8));const b=at(0x60,4);info.field9bc=new DataView(b.buffer,b.byteOffset,4).getInt32(0,true);
      const published=publish(registry,info,0x34);children(registry,info,published,true);options().flag168=1;changed=true;
     }else{if(!nil(info))destruction.invoke(info,info.field0,0,1);failed++;}
    }
    // The native comparison reloads count after a copied-identity insertion.
    if(found===world.global66aa04){
     copy(fullpath,text(path)+'\\'+text(filename)+'.pet');const info=makeInfo();
     if(yield* resolveNativeTaskResultTask(load(fullpath,header,info,false))){
      copy(header.field2,filename);name(info,filename);
      if(sameName>=0){for(let suffix=2;;suffix++){
       copy(fullpath,text(path)+'\\'+text(filename)+suffix+'.pet');const file=call('fopen',fullpath,'rb');if(!nil(file)){call('fclose',file);continue;}
       copy(fullpath,text(filename)+suffix);let row=0;for(;row<world.global66aa04;row++)if(call('stricmp',fullpath,registry.descriptorRows()[row].field2)===0)break;
       if(row!==world.global66aa04)continue;copy(header.field2,fullpath);name(info,fullpath);break;
      }}
      const published=publish(registry,info,0x44);children(registry,info,published,false);options().flag168=1;changed=true;
     }else{if(!nil(info))destruction.invoke(info,info.field0,0,1);failed++;}
    }
   }
   yield* resolveNativeTaskResultTask(use('refreshNativeAdoptedPets4daf00',mark=>createNativePetRegistryRefresh(world).runTask(mark),1));
   const foreground=world.getForegroundWindow,post=world.postMessageA;if(typeof foreground!=='function'||typeof post!=='function')fail('foreground and post-message platform');
   const count=world.global66aa04,mismatch=originalCount!==count||local.descriptors.field4-failed!==count-dependent;
   function notify(flag,reason){if(Number(options()[flag])&255){const shell=call('getShell');if(captured(foreground)===shell.field540)captured(post,call('getShell').field540,0x862,0x84a50000,reason);}}
   if(mismatch||changed){if(mismatch)options().flag168=1;yield* resolveNativeTaskResultTask(use('saveNativeAdoptedPets4da0f0',()=>createNativePetSaveAll(world).saveAll()));notify('flag168',1);}
   notify('flag169',2);notify('flag16a',3);
   state=0;local.destroyDescriptors();state=-1;files.destroy(list);h.releaseStackStorage(raw);return 0;
  }catch(error){if(Number.isInteger(error?.nativeCode)){
   if(state===2)destruction.destroy(automaticInfo);
   else if(state===3&&!nil(constructing))call('freeNativePetConstruction',constructing);
   else if(state===4||state===5)links.destroy(reference,0);
   if(state>=1)local.destroyDescriptors();if(state>=0)files.destroy(list);h.releaseStackStorage(raw);
  }throw error;}
 }
 const update=(owner,path)=>runNativeSynchronousTask(updateTask(owner,path));
 return{update,updateTask};
}
