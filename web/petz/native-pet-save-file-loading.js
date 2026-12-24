import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeModuleLoading} from './native-module-loading.js';
import {createNativePetSaveDeserialization} from './native-pet-save-deserialization.js';
import {createNativeAdoptedFileMove} from './native-adopted-file-move.js';
import {createNativeErrorMessage} from './native-error-message.js';
import {createNativeWarningMessage} from './native-warning-message.js';
import {runNativeSynchronousTask,resolveNativeTaskResultTask} from './native-runtime-continuation.js';
// Entire4d8eb0..4d9188. Input reads are synchronous; the loader retains its
// frame and stream owner across durable quarantine and warning/error dialogs.
// Ordinary byte deserialization remains the actual4d8150 coordinator.
export function createNativePetSaveFileLoading(world){
 const fail=n=>{throw Error(`Native saved-pet file loading requires ${n}.`);},call=(n,...a)=>{if(typeof world[n]!=='function')fail(n);const result=world[n](...a);if(result?.then)fail(`synchronous ${n}`);return result;};
 const screensaver=()=>call('getNativeShellGlobalStorage').global668a84;
 const ansi=x=>typeof x==='string'?Uint8Array.from(x+'\0',c=>c.charCodeAt(0)):x;
 function* report(code,path){const args=[code,path,0x1597,0x1598,0x84a50000,1];return yield* resolveNativeTaskResultTask(world.reportNativePetSaveFileError===undefined?createNativeErrorMessage(world).show(code,ansi(path),...args.slice(2)):call('reportNativePetSaveFileError',...args));}
 function* quarantine(path,h,scratch){
  const source=h.bytes(scratch,0x28c,260),destination=h.bytes(scratch,0x84,260),name=h.bytes(scratch,0x188,260),modules=createNativeModuleLoading(world),files=createNativeAdoptedFileMove(world,h);
  modules.resolve(path,source);modules.resolve('\\Petz Missing Breedz',destination);call('createDirectoryA',destination,null);files.basename(name,path);
  const end=destination.indexOf(0),length=name.indexOf(0);if(end<0||length<0||end+length+2>destination.length)fail('bounded quarantine filename');destination[end]=92;destination.set(name.subarray(0,length+1),end+1);
  if(files.exists(destination))yield* resolveNativeTaskResultTask(call(world.deleteNativePetFileTask===undefined?'deleteFileA':'deleteNativePetFileTask',destination));
  yield* resolveNativeTaskResultTask(call(world.moveNativePetFileTask===undefined?'moveFileA':'moveNativePetFileTask',source,destination));
  if(!(Number(screensaver().flag10)&255))yield* createNativeWarningMessage(world).warning(0x44,0x1588,0x15b2,h.bytes(call('getNativeApplicationGlobals'),0x173,1),0,0,0,0);
 }
 function* loadTask(path,header,info,modified,headerOnly){
  const h=nativeRuntimeMemoryFor(info);if(!h)fail('shared PetzInfo');const bytes=call('getNativePetSaveStackBytes',0x390);if(!(bytes instanceof Uint8Array)||bytes.length!==0x390)fail('exact automatic bytes');const scratch=h.registerStackStorage(bytes);let input,retiring=false;
  const close=()=>{retiring=true;call('destroyNativePetSaveFileInput',input);h.releaseStackStorage(scratch);};
  try{
   const protection=call('getNativePetSaveFileOpenProtection');
   const reopenBuffer=world.getBrowserPetReopenPathBuffer===undefined?null:call('getBrowserPetReopenPathBuffer');
   const resolved=createNativeModuleLoading(world).resolve(path,reopenBuffer);
   input=call('constructNativePetSaveFileInput',resolved,0xa1,protection,1);
   let valid=false;
   if(input.fileDescriptor===-1){if(!(Number(screensaver().flag10)&255))yield* report(6,path);}
   else{
    const missing=h.bytes(scratch,2,1),species=h.bytes(scratch,3,1);valid=createNativePetSaveDeserialization(world).read(input,header,info,headerOnly,species,missing);
    if(!valid){
     if(missing[0]){call('closeNativePetSaveFileInput',input);yield* resolveNativeTaskResultTask(world.quarantineNativeMissingBreedSave4d8f85===undefined?quarantine(path,h,scratch):call('quarantineNativeMissingBreedSave4d8f85',path));}
     else if(!(Number(screensaver().flag10)&255)&&!species[0])yield* report(9,path);
    }else if(!headerOnly){
     h.bytes(info,4,1)[0]=0;
     // Editor templates can join the roster without passing through Adopt Now.
     // Recover only a missing adoption time, never a birth date or an ancestor's date.
     const family=info.field5bbb4;
     if(family&&!family.field0&&!family.field4&&!family.field14&&!family.field18&&world.getBrowserAdoptedPetTime)
      family.field18=call('getBrowserAdoptedPetTime',resolved);
     if(modified!==null&&modified!==0){if(!(modified instanceof Uint8Array)||modified.length<4)fail('timestamp DWORD output');const stat=h.bytes(scratch,0x60,0x24),status=call('nativePetSaveFstat',input.fileDescriptor,stat),output=new DataView(modified.buffer,modified.byteOffset,4);if(status!==0)output.setInt32(0,0x7fffffff,true);else{const data=new DataView(stat.buffer,stat.byteOffset,stat.byteLength);output.setInt32(0,Math.max(data.getInt32(28,true),data.getInt32(32,true)),true);}}
    }
   }
   close();return valid;
  }catch(error){if(Number.isInteger(error?.nativeCode)){if(input!==undefined&&!retiring)call('destroyNativePetSaveFileInput',input);h.releaseStackStorage(scratch);}throw error;}
 }
 const load=(...args)=>runNativeSynchronousTask(loadTask(...args));
 return{load,loadTask};
}
