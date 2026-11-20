import {NATIVE_PETZ_INFO_REFERENCE_LINK_VTABLE} from './native-reference-link.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {isNativeCaseTable} from './native-case-construction.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {nativeLoadInfoRows} from './native-breed-load-info.js';
import {createNativeDownloadLoading} from './native-download-loading.js';
import {createNativeAlpoDrawPoint} from './native-alpo-draw-point.js';
import {createNativeReferenceLink,NATIVE_REFERENCE_LINK_BASE_VTABLE} from './native-reference-link.js';
import {createNativePetzInfoDestruction} from './native-petz-info-destruction.js';
import {createNativeActorDeletion} from './native-actor-deletion.js';
import {createNativePetActionMapping} from './native-pet-action-mapping.js';
import {NATIVE_IMPORT_CONFIRM_DIALOG} from './native-petz-profile.js';
import {runNativeSynchronousTask,resolveNativeTaskResultTask} from './native-runtime-continuation.js';
import {createNativeErrorMessage} from './native-error-message.js';

const infoTable=NATIVE_PETZ_INFO_REFERENCE_LINK_VTABLE;
// Case+2dc4e37b0..4e3d15. Admission retains the selected Case slot while
// SHA256 2f38ab1bbf44912b859a7d1d7c2aa9580e75b9b353d88ce88c2f017214d7f90d.
// publishing field3dc0=-1; initialization binds the actual roster PetzInfo.
// Unlike the preview coordinator, this path never adds actor flag0x200.
// Species notices401430 and error formatting4e3bd5/4e3c94 are explicit UI
// services. Native codes6/70 are handled after deleting the failed actor.
// A pet still marked for its Petz II sex (LoadInfo +314 & 0xc00) gets dialog
// 167 (DialogBoxParamA at 4e397d, ImportConfirmDlgProc 4c5980) owned by the
// main window: a modal step, so admitTask suspends there with its frame and
// resumes with the result; the synchronous admit fails at that intent.
export function createNativeCasePetAdmission(world){
 const nil=x=>x===null||x===0,native=e=>Number.isInteger(e?.nativeCode),low=x=>(Number(x)&255)!==0;
 const known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address);
 const fail=n=>{throw Error(`Native Case pet admission requires ${n}.`);};
 const call=(n,...args)=>{if(typeof world[n]!=='function')fail(n);const r=world[n](...args);if(r?.then)fail(`synchronous ${n}`);return r;};
 const use=(n,fn,...args)=>world[n]===undefined?fn(...args):call(n,...args),shell=()=>call('getShlGlobals');
 const heap=p=>nativeRuntimeMemoryFor(p)??fail('shared storage'),global=n=>world[n]===undefined?fail(n):world[n];
 const row=i=>nativeLoadInfoRows(global('global66aa00'))[i];
 const info=i=>heap(global('global66aa10')).readPointer(global('global66aa10'),i*16+12);
 const links=createNativeReferenceLink(world);
 function virtual(actor,slot,...args){const t=actor.execution.field0;
  if(world.invokeNativeCasePetAdmissionVirtual!==undefined)return call('invokeNativeCasePetAdmissionVirtual',actor,t,slot,...args);
  if(isNativeCaseTable(t)&&slot===0x4c)return createNativeAlpoDrawPoint(actor,world).dirty(...args);
  if(known(t)){
   if(slot===0x468)return call('initializeNativeBreedNormal',actor,...args);
   if(slot===0x8c8)return createNativePetActionMapping(world).invoke(actor,t,slot,...args);
   if(slot===0&&isNativeBreedVtable(t))return createNativeActorDeletion(world).invokeTask(actor,t,slot,...args);
  }
  return call('invokeUnknownNativeCasePetAdmissionVirtual',actor,t,slot,...args);
 }
 function assignInfo(ref,target){if(ref.fieldc!==target){if(ref.field4!==ref)links.detach(ref);ref.fieldc=target;if(!nil(target))links.link(ref,target.field1408);}}
 function* admitTask(actor,id,startup,showErrors,_unused){
  const s=actor.execution,h=heap(actor);if(!isNativeCaseTable(s.field0))fail('canonical Case');
  const bytes=call('getNativeCasePetAdmissionStackBytes',0x530);if(!(bytes instanceof Uint8Array)||bytes.length!==0x530)fail('0x530 automatic bytes');
  const raw=h.registerStackStorage(bytes),views=createNativeHeapRecordViews(h,raw),slot=s.field3dc0;
  const span=(negativeOffset,n)=>h.bytes(raw,0x53c-negativeOffset,n),at=(negativeOffset,n)=>views.record(0x53c-negativeOffset,n);
  // Port addition (PETZ_MAX_PETS, native-case-slots.js): +3dc0 is a logical slot; one a moved pet
  // filled while the pet list was open takes the first empty slot instead.
  const slots=world.nativeCaseSlots,logical=slots&&slot>=0&&slot<slots.max&&slots.target(s,slot)!==null?slots.firstEmpty(s):slot;
  const reference=slots?(logical>=0?slots.ref(s,logical):undefined):s['field'+(0x3d98+slot*16).toString(16)];
  const finish=result=>{h.releaseStackStorage(raw);return result;};
  try{
   const count=global('global66a860');if(!Number.isInteger(count))fail('actor registry count');
   if(count>0){const registry=global('global66a85c'),registryHeap=heap(registry);for(let i=0;i<count;i++){const candidate=registryHeap.readPointer(registry,i*4);if((candidate.execution.field3694&65535)===(id&65535)){const live=global('global66a85c');if(!nil(heap(live).readPointer(live,i*4))){s.field3dc0=-1;return finish(false);}break;}}}
   const sample=call('nextRandom');if(!Number.isInteger(sample)||sample<0||sample>32767)fail('MSVCRT random sample');shell().field370=(((sample>>2)%30)+15)*20;
   const priorShell=shell(),liveShell=shell();liveShell.field36c=priorShell.field368;
   s.field3dc0=-1;virtual(actor,0x4c,1);
   let index=0;
   for(;index<global('global66aa04');index++){
    let descriptor=row(index);if(descriptor.field0!==id)continue;
    const mismatch=descriptor.field310===1&&shell().field278===0||row(index).field310===0&&shell().field278===1;
    if(mismatch){if(low(showErrors))call('showNativeCasePetAdmissionSpeciesNotice401430',row(index).field310);return finish(false);}
    descriptor=row(index);
    if(descriptor.field314&0xc00){
     const sex=at(0x34,8);views.pointers.add(0x508);sex.field0=descriptor.field2;sex.flag4=Number(descriptor.field310===1);
     const app=call('getNativeShellGlobalStorage').global668a88;if(!app)fail('global668a88');app.field34=(app.field34+1)|0;
     const window=shell().field540,module=shell().field518,result=yield Object.freeze({kind:'dialog',module,id:0xa7,parent:window,procedure:NATIVE_IMPORT_CONFIRM_DIALOG,param:span(0x34,8)});if(!Number.isInteger(result))fail('DialogBoxParamA integer result');
     info(index).flag5bbb0=Number(result===7);row(index).field314&=~0xc00;const liveInfo=info(index),name=liveInfo.field5bbb4;heap(name).bytes(name,0x31,1)[0]=liveInfo.flag5bbb0;
    }
    descriptor=row(index);
    const loaded=use('loadNativeCasePetDownload',(path,selector)=>createNativeDownloadLoading(world,h).load(0,path,selector),descriptor.field202,descriptor.field308);
    const pet=nil(loaded)?null:known(loaded.execution?.field0)?loaded:call('castNativeCaseAdmissionPet',loaded,0,0x63bf48,0x6477a0,0);
    if(!reference)fail('selected Case reference slot');links.assign(reference,pet);if(slots)slots.setIndex(s,logical,index);else s['field'+(0x3db8+slot*4).toString(16)]=index;
    if(nil(reference.fieldc))break;
    let temporary=null;
    try{
     const old=reference.fieldc.execution.field4b64;if(!nil(old))use('destroyNativeCaseAdmissionInfo',(p)=>createNativePetzInfoDestruction(world).invoke(p,p.field0,0,1),old);
     for(const n of [0x510,0x514,0x518,0x51c])views.pointers.add(n);temporary=at(0x2c,16);temporary.field0=infoTable;temporary.field4=temporary;temporary.field8=temporary;temporary.fieldc=null;
     assignInfo(temporary,info(index));assignInfo(reference.fieldc.execution.field4b58,temporary.fieldc);
     temporary.field0=NATIVE_REFERENCE_LINK_BASE_VTABLE;if(temporary.field4!==temporary)links.detach(temporary);temporary=null;
     virtual(reference.fieldc,0x468,row(index),Number(!low(startup)));
    }catch(e){
     if(!native(e))throw e;if(temporary!==null)links.destroy(temporary,0);
     if(!nil(reference.fieldc))yield* resolveNativeTaskResultTask(virtual(reference.fieldc,0,1));
     if(e.nativeCode!==6&&e.nativeCode!==70)throw e;
     if(low(showErrors))call('reportNativeCasePetAdmissionFailure4e3bd5',actor,e.nativeCode,index,span(0x53c,0x504));
     return finish(false);
    }
    if(low(startup))virtual(reference.fieldc,0x8c8,613,1,2);
    return finish(true);
   }
   if(low(showErrors)){
    //4e3c8d..4e3ce4: the pet's breed file is not installed. sprintf(frame-540,"%s%s",Shl+38,row+202), then error
    //0x2d (a listed breed, +314 bit 0) or 0x2e with that path and the pet's name through ErrorMessage 401430.
    const missing=index<global('global66aa04')?row(index):null;
    if(world.reportNativeCasePetAdmissionMissing4e3c94!==undefined||missing===null)call('reportNativeCasePetAdmissionMissing4e3c94',actor,index,span(0x53c,0x504));
    else{const output=span(0x53c,0x504),text=b=>String.fromCharCode(...b.subarray(0,b.indexOf(0))),path=text(shell().field38)+text(missing.field202);if(path.length>=output.length)fail('bounded breed path');for(let i=0;i<path.length;i++)output[i]=path.charCodeAt(i);output[path.length]=0;
     yield* createNativeErrorMessage(world).showTwo(0x2e-(missing.field314&1),output,missing.field2,0x159a,0x159b,0x84a50000,1);}
   }
   return finish(false);
  }catch(e){if(native(e))h.releaseStackStorage(raw);throw e;}
 }
 const admit=(...args)=>runNativeSynchronousTask(admitTask(...args));
 return{admit,admitTask};
}
