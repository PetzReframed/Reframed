import {createNativeBreedLoadInfo} from './native-breed-load-info.js';
import {createNativeLoadInfoReading} from './native-load-info-reading.js';
import {createNativeModuleLoading} from './native-module-loading.js';
import {createNativePetSaveWriting} from './native-pet-save-writing.js';
import {createNativePetSaveOutput} from './native-pet-save-output.js';
import {createNativeDownloadRegistry} from './native-download-registry.js';
import {createNativeLegacyBreedName} from './native-legacy-breed-name.js';

// CheckForValidV2Pet4da2e0..4da5f2. Validate the legacy0x4d3 header and
// exact0x81c4-byte payload, then map its breed name and query the live catalog.
// This does not convert the pet, register it, or implement the directory rescan.
export function createNativePetV2Validation(world,heap){
 const fail=n=>{throw Error(`Native Petz II validation requires ${n}.`);};
 const call=(n,...args)=>{if(typeof world[n]!=='function')fail(n);const value=world[n](...args);if(value?.then)fail(`synchronous ${n}`);return value;};
 const good=input=>(input.rdstate??(input.failed?2:0))===0;
 function check(path){
  const bytes=call('getNativePetSaveStackBytes',0x8904);if(!(bytes instanceof Uint8Array)||bytes.length!==0x8904)fail('actual0x8904 automatic bytes');
  const raw=heap.registerStackStorage(bytes),data=new DataView(bytes.buffer,bytes.byteOffset,bytes.length),header=createNativeBreedLoadInfo(world).construct(heap.bytes(raw,0x310,0x430));let input,retiring=false;
  const close=()=>{retiring=true;call('destroyNativePetSaveFileInput',input);heap.releaseStackStorage(raw);};
  try{
   // Original captures the time import once, calls it seven times, then once
   // for each of200 old history rows, even when opening the file will fail.
   const clock=world.nextUnixTime;if(typeof clock!=='function')fail('nextUnixTime');
   for(let i=0;i<7;i++)data.setInt32(0x76c+i*4,clock.call(world,null),true);
   for(let i=0;i<200;i++)data.setInt32(0x7a4+i*28,clock.call(world,null),true);
   const protection=call('getNativePetSaveFileOpenProtection'),resolved=createNativeModuleLoading(world).resolve(path,null);
   input=call('constructNativePetSaveFileInput',resolved,0xa1,protection,1);
   if(input.fileDescriptor===-1){close();return -1;}
   createNativeLoadInfoReading(world).read(header,input);
   const stored=header.field31c;header.field31c=0;
   let valid=false;
   if(good(input)){
    const output=createNativePetSaveOutput();createNativePetSaveWriting(world).writeLoadInfo(header,output);
    if((stored&65535)===output.checksum&&header.field318===0x4d3){
     const payload=heap.bytes(raw,0x740,0x81c4);call('readNativePetSaveStream',input,payload,0x81c4);
     if(good(input)){
      if(!Number.isInteger(input.lastCount))fail('actual istream gcount');
      if(input.lastCount===0x81c4){let sum=0;for(const byte of payload)sum=(sum+byte)&65535;valid=sum===(header.field31e&65535);}
     }
    }
   }
   let result=-1;
   if(valid){
    result=header.field310;createNativeLegacyBreedName(world).map(result,header.field102);
    const found=createNativeDownloadRegistry(world,heap).find(header.field310,row=>{const a=header.field102,b=row.field102;for(let i=0;;i++){if(i>=a.length||i>=b.length)fail('terminated breed names');if(a[i]!==b[i])return false;if(a[i]===0)return true;}});
    if(found===null)result=5;
   }
   close();return result;
  }catch(error){if(Number.isInteger(error?.nativeCode)){if(input!==undefined&&!retiring)call('destroyNativePetSaveFileInput',input);heap.releaseStackStorage(raw);}throw error;}
 }
 return{check};
}
