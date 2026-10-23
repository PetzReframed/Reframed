import {nativeRuntimeMemoryFor} from './native-runtime-memory.js';
import {createNativeModuleLoading} from './native-module-loading.js';
import {createNativePetSaveDeserialization} from './native-pet-save-deserialization.js';
//4d8eb0..4d9188. The synchronous file platform owns the real input handle.
// Missing-breed quarantine is explicit: this loader never moves input files by
// itself. Ordinary byte deserialization remains the actual4d8150 coordinator.
export function createNativePetSaveFileLoading(world){
 const fail=n=>{throw Error(`Native saved-pet file loading requires ${n}.`);},call=(n,...a)=>{if(typeof world[n]!=='function')fail(n);const result=world[n](...a);if(result?.then)fail(`synchronous ${n}`);return result;};
 function load(path,header,info,modified,headerOnly){
  const h=nativeRuntimeMemoryFor(info);if(!h)fail('shared PetzInfo');const bytes=call('getNativePetSaveStackBytes',0x390);if(!(bytes instanceof Uint8Array)||bytes.length!==0x390)fail('exact automatic bytes');const scratch=h.registerStackStorage(bytes);let input,retiring=false;
  const close=()=>{retiring=true;call('destroyNativePetSaveFileInput',input);h.releaseStackStorage(scratch);};
  try{
   const protection=call('getNativePetSaveFileOpenProtection'),resolved=createNativeModuleLoading(world).resolve(path,null);
   input=call('constructNativePetSaveFileInput',resolved,0xa1,protection,1);
   let valid=false;
   if(input.fileDescriptor===-1){if(!call('getNativeApplicationGlobals').flag10)call('reportNativePetSaveFileError',6,path,0x1597,0x1598,0x84a50000,1);}
   else{
    const missing=h.bytes(scratch,2,1),species=h.bytes(scratch,3,1);valid=createNativePetSaveDeserialization(world).read(input,header,info,headerOnly,species,missing);
    if(!valid){
     if(missing[0]){call('closeNativePetSaveFileInput',input);call('quarantineNativeMissingBreedSave4d8f85',path);}
     else if(!call('getNativeApplicationGlobals').flag10&&!species[0])call('reportNativePetSaveFileError',9,path,0x1597,0x1598,0x84a50000,1);
    }else if(!headerOnly){
     h.bytes(info,4,1)[0]=0;
     if(modified!==null&&modified!==0){if(!(modified instanceof Uint8Array)||modified.length<4)fail('timestamp DWORD output');const stat=h.bytes(scratch,0x60,0x24),status=call('nativePetSaveFstat',input.fileDescriptor,stat),output=new DataView(modified.buffer,modified.byteOffset,4);if(status!==0)output.setInt32(0,0x7fffffff,true);else{const data=new DataView(stat.buffer,stat.byteOffset,stat.byteLength);output.setInt32(0,Math.max(data.getInt32(28,true),data.getInt32(32,true)),true);}}
    }
   }
   close();return valid;
  }catch(error){if(Number.isInteger(error?.nativeCode)){if(input!==undefined&&!retiring)call('destroyNativePetSaveFileInput',input);h.releaseStackStorage(scratch);}throw error;}
 }
 return{load};
}
