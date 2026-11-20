import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {nativeLoadInfoRows} from './native-breed-load-info.js';
import {createNativeWorldAdmission} from './native-world-admission.js';
import {createNativeReferenceLink,NATIVE_PETZ_INFO_REFERENCE_LINK_VTABLE} from './native-reference-link.js';
import {createNativeApplicationStartupOptions} from './native-application-startup-options.js';
import {createNativeErrorMessage} from './native-error-message.js';
import {createNativeCasePetPopup} from './native-case-pet-popup.js';
import {createNativeIntroDialog} from './native-intro-dialog.js';
import {runNativeSynchronousTask,resolveNativeTaskResultTask} from './native-runtime-continuation.js';

export const NATIVE_RUNAWAY_PET_DIALOG=Object.freeze({address:0x4157b0});
// ThisPetIsStillHere415900..415d9f and dialog4157b0..4158f9. File moves
// preserve the native retry/collision loop; the roster changes only on success.
export function createNativeRunawayPetCommand(world){
 const nil=x=>x===null||x===0,ansi=s=>Uint8Array.from(s+'\0',c=>c.charCodeAt(0));
 const fail=n=>{throw Error(`Native runaway pet command requires ${n}.`);};
 const capture=n=>{const fn=world[n];if(typeof fn!=='function')fail(n);return(...args)=>{const value=fn.call(world,...args);if(value?.then)fail(`synchronous ${n}`);return value;};};
 const call=(n,...args)=>capture(n)(...args),shell=()=>call('getShlGlobals');
 const global=n=>world[n]===undefined?fail(n):world[n];
 const heap=()=>world.getNativeRuntimeMemory===undefined?nativeRuntimeMemoryFor(global('global66aa00')):call('getNativeRuntimeMemory');
 const descriptor=i=>nativeLoadInfoRows(global('global66aa00'))[i];
 const text=b=>{const end=b.indexOf(0);if(end<0)fail('terminated ANSI text');return String.fromCharCode(...b.subarray(0,end));};
 function automatic(name,size){const h=heap(),bytes=call(name,size);if(!(bytes instanceof Uint8Array)||bytes.length!==size)fail(`${size} automatic bytes`);return[h,h.registerStackStorage(bytes)];}
 function allocate(size){
  const allocation=call('allocateNativePetConstruction',Math.max(size>>>0,1));
  if(!nil(allocation)){heap().bytes(allocation).fill(0);return allocation;}
  const state=call('getRawMemoryErrorState');state.parameter=String(size|0);state.code=1;
  call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);
  throw Object.assign(Error(`Native runaway reference allocation failed (${state.code}).`),{nativeCode:state.code,code:state.code,parameter:state.parameter});
 }
 function destroyReference(reference){const table=reference.field0;if(table===NATIVE_PETZ_INFO_REFERENCE_LINK_VTABLE||table?.address===0x5a79ec)createNativeReferenceLink(world).destroy(reference,0);else call('invokeNativePetRegistryReferenceVirtual',reference,table,8,0);}
 //415b40..415d86: raw descriptor memmove and independent intrusive-reference
 // erasure. Middle removal allocates at the existing capacity, preserving it.
 function erase(index,raw){
  const h=heap(),registry=call('getNativePetRegistry'),offset=Math.imul(index,0x430),count=(global('global66aa04')-1)|0,base=global('global66aa00');
  world.global66aa04=count;
  if(index<count){const n=(Math.imul(count,0x430)-offset)|0,to=h.bytes(base,offset,n),from=h.bytes(base,Math.imul(index+1,0x430),n);if(world.memmove===undefined)to.set(from);else call('memmove',to,from,n);}
  const remaining=(global('global66aa14')-1)|0;
  if(index>=remaining){const base=global('global66aa10');world.global66aa14=remaining;destroyReference(registry.referenceRows(base)[remaining]);return;}
  const bytes=global('global66aa18')<<4,old=global('global66aa10');h.writePointer(raw,0,old);
  const next=allocate(bytes),live=(global('global66aa14')-1)|0;
  world.global66aa10=next;world.global66aa14=live;registry.initializeInfoRows(next,live);
  const before=registry.referenceRows(old),prefix=registry.referenceRows(global('global66aa10'));
  for(let i=0;i<index;i++)registry.assignInfo(prefix[i],before[i].fieldc);
  const tailCount=(global('global66aa14')-index)|0,tail=registry.referenceRows(global('global66aa10'));
  for(let i=0;i<tailCount;i++)registry.assignInfo(tail[index+i],before[index+1+i].fieldc);
  const retireCount=(global('global66aa14')+1)|0;for(let i=0;i<retireCount;i++)destroyReference(before[i]);
  call('freeNativePetConstruction',old);h.writePointer(raw,0,null);
 }
 function* checkTask(command){
  const [h,raw]=automatic('getNativeRunawayPetCommandStackBytes',0x218),source=h.bytes(raw,0x114,260),target=h.bytes(raw,0x10,260),done=result=>{h.releaseStackStorage(raw);return result;};
  try{
   const count=global('global66aa04'),rows=count>0?nativeLoadInfoRows(global('global66aa00')):[];let index=0;
   for(;index<count;index++)if((rows[index].field0&65535)===(command&65535))break;
   if(index>=count)return done(true);
   const storage=global('global66aa10'),info=nativeRuntimeMemoryFor(storage).readPointer(storage,index*16+12);
   if(!createNativeWorldAdmission(world).threshold(info))return done(true);
   if(world.continueNativeRunawayPetCommand415975!==undefined)return done(yield* resolveNativeTaskResultTask(call('continueNativeRunawayPetCommand415975',command,index)));
   if(nil(shell().field550)){
    const s=shell();s.field550=(s.field550+1)|0;world.global6587ec=0;world.global6587ed=0;
    const options=call('getNativeApplicationGlobals');options.field34=(options.field34+1)|0;
    const parent=shell().field540,module=shell().field518;
    if(world.dialogBoxParamATask!==undefined)yield* resolveNativeTaskResultTask(call('dialogBoxParamATask',module,0xb4,parent,NATIVE_RUNAWAY_PET_DIALOG,index));
    else yield Object.freeze({kind:'dialog',module,id:0xb4,parent,procedure:NATIVE_RUNAWAY_PET_DIALOG,param:index});
    const after=shell();after.field550=(after.field550-1)|0;
   }
   const root=shell().field38,format=capture('sprintf');format(source,ansi('%s\\RunAway Petz\\'),root);call('createDirectoryA',source,null);
   let name=descriptor(index).field2;baseName(source,ansi('%s\\Adopted Petz\\%s.pet'),name);
   name=descriptor(index).field2;baseName(target,ansi('%s\\RunAway Petz\\%s.pet'),name);
   function baseName(out,template,name,suffix){const root=shell().field38;return suffix===undefined?format(out,template,root,name):format(out,template,root,name,suffix);}
   function* move(){return yield* resolveNativeTaskResultTask(call(world.moveNativePetFileTask===undefined?'moveFileA':'moveNativePetFileTask',source,target));}
   if(!(yield* move())){
    const open=capture('fopen');
    for(;;){
     const lastError=capture('getLastError');
     if(lastError()!==183){
      format(target,ansi('%d = '),lastError());const length=text(target).length,tail=target.subarray(length),code=lastError();tail[0]=0;
      if(code!==0)call('formatMessageA',0x1000,null,code,0x400,tail,260-length,null);
      const name=descriptor(index).field2;
      if(world.reportNativeRunawayMoveError401430!==undefined)yield* resolveNativeTaskResultTask(call('reportNativeRunawayMoveError401430',0x28,target,name,0x1594,0x1595,0x84a50000,1));
      else yield* createNativeErrorMessage(world).showTwo(0x28,target,name,0x1594,0x1595,0x84a50000,1);
      return done(false);
     }
     let suffix=2;name=descriptor(index).field2;baseName(target,ansi('%s\\RunAway Petz\\%s%d.pet'),name,suffix);
     let file=open(target,ansi('rb'));
     while(!nil(file)){call('fclose',file);suffix=(suffix+1)|0;name=descriptor(index).field2;baseName(target,ansi('%s\\RunAway Petz\\%s%d.pet'),name,suffix);file=open(target,ansi('rb'));}
     if(yield* move())break;
    }
   }
   erase(index,raw);
   const receiver=call('getNativeShellGlobalStorage').global668a84;
   if(world.countNativeAdoptedPets47a460!==undefined)call('countNativeAdoptedPets47a460',receiver);else createNativeApplicationStartupOptions(world).countAdopted(receiver);
   return done(false);
  }catch(error){if(Number.isInteger(error?.nativeCode))h.releaseStackStorage(raw);throw error;}
 }
 function procedure(hwnd,message,wParam,lParam){
  const [h,raw]=automatic('getNativeRunawayPetDialogStackBytes',0x440),done=result=>{h.releaseStackStorage(raw);return result;};
  try{
   if(message===0x10||(message===0x111&&(wParam&65535)===1)){
    if(world.closeNativeIntroDialog401ef0===undefined)createNativeIntroDialog(world,h).close(hwnd,0);else call('closeNativeIntroDialog401ef0',hwnd,0);return done(0);
   }
   if(message===0xf){const views=createNativeHeapRecordViews(h,raw);views.pointers.add(0);const paint=views.record(0,64);call('beginPaint',hwnd,paint);const palette=global('global6626a8');if(!nil(palette)){const select=capture('selectPalette'),old=select(paint.field0,palette,0);call('realizePalette',paint.field0);select(paint.field0,old,0);}call('endPaint',hwnd,paint);return done(0);}
   if(message===0x110){const template=h.bytes(raw,0x40,512),formatted=h.bytes(raw,0x240,512);call('getDlgItemTextA',hwnd,0x492,template,512);const name=descriptor(lParam).field2,display=world.getNativeCasePetDisplayName4db140===undefined?createNativeCasePetPopup(world).displayName(lParam):call('getNativeCasePetDisplayName4db140',lParam);call('sprintf',formatted,template,name,display,name,name);call('setDlgItemTextA',hwnd,0x492,formatted);return done(1);}
   return done(0);
  }catch(error){if(Number.isInteger(error?.nativeCode))h.releaseStackStorage(raw);throw error;}
 }
 return{checkTask,check:command=>runNativeSynchronousTask(checkTask(command)),procedure};
}
