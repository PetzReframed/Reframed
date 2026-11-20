import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeModuleLoading} from './native-module-loading.js';
//479b90..479ece; vector growth4efa00, capacity42e0b0, shrink helpers
//481f90/49f220/48ad00. Modules are acquired by the actual479470 data loader.
export const NATIVE_SHELL_GENERAL_MODULE_PATHS=Object.freeze(['\\Resource\\Petz 5 Rez.dll','\\Resource\\Dogz 5 Rez.dll','\\Resource\\Catz 5 Rez.dll']);
export const NATIVE_SHELL_SOUND_MODULE_PATHS=Object.freeze(['\\Resource\\Petz 5 Snd.dll','\\Resource\\Dogz 5 Snd.dll','\\Resource\\Catz 5 Snd.dll']);
export function createNativeShellResourceInitialization(world){
 const fail=what=>{throw Error(`Native shell resources require ${what}.`);},nil=x=>x===null||x===0,key=n=>`field${n.toString(16)}`;
 const call=(name,...args)=>{if(typeof world[name]!=='function')fail(name);const value=world[name](...args);if(value?.then)fail(`synchronous ${name}`);return value;};
 function nativeError(code,parameter,line,file=0x6414cc){const state=call('getRawMemoryErrorState');state.parameter=parameter;state.code=code;call('reportRawMemoryDiagnostic',0x63ac58,file,line,code);const live=call('getRawMemoryErrorState'),error=Error(`Native shell resource initialization failed (${live.code}): ${live.parameter}`);error.nativeCode=error.code=live.code;error.parameter=live.parameter;throw error;}
 function initialize(shell){
  const heap=nativeRuntimeMemoryFor(shell);if(!heap)fail('actual shared shell storage');
  const scratch=heap.registerStackStorage(new Uint8Array(0x34)),loader=createNativeModuleLoading(world);
  const bytes=value=>heap.bytes(value),view=value=>{const b=bytes(value);return new DataView(b.buffer,b.byteOffset,b.length);};
  function allocate(size){size>>>=0;const raw=call('allocateNativePetConstruction',Math.max(size,1));if(nil(raw))nativeError(1,String(size|0),0x16f,0x640a98);bytes(raw).fill(0);return raw;}
  function resize(offset,capacity){
   const old=shell[key(offset)];shell[key(offset+8)]=capacity|0;
   const raw=allocate((capacity*4)>>>0),count=shell[key(offset+4)]|0;shell[key(offset)]=raw;
   const target=view(raw);for(let i=0;i<(count>>>0);i++)target.setUint32(i*4,0,true);
   const copies=shell[key(offset+4)]|0;if(copies>0){const source=view(old),destination=view(shell[key(offset)]);for(let i=0;i<copies;i++)destination.setUint32(i*4,source.getUint32(i*4,true),true);}
   if(!nil(old))call('freeNativePetConstruction',old);
  }
  function append(offset,module){
   const requested=((shell[key(offset+4)]|0)+1)|0,capacity=shell[key(offset+8)]|0;
   if(requested>capacity)resize(offset,Math.max(requested,Math.max((capacity*2)|0,1)));
   const count=((shell[key(offset+4)]|0)+1)|0,raw=shell[key(offset)];shell[key(offset+4)]=count;
   const destination=view(raw);destination.setUint32((count-1)*4,0,true);heap.writePointer(raw,(count-1)*4,module);
  }
  try{
   const general=[];
   for(let i=0;i<3;i++){
    let module=loader.load(shell,NATIVE_SHELL_GENERAL_MODULE_PATHS[i],1,-1,-1);
    if(!nil(module)){
     let accepted=true;
     if(i!==0){const resource=call('findResource',module,'logo','bmp');if(resource===undefined||typeof resource==='boolean')fail('FindResource resource handle or NULL');accepted=!nil(resource);}
     if(!accepted){call('freeLibrary',module);module=null;}else append(0x51c,module);
    }
    general.push(module);
   }
   if(nil(general[0]))nativeError(6,NATIVE_SHELL_GENERAL_MODULE_PATHS[0],0x3ed);
   if(nil(general[1])&&nil(general[2])){const index=(call('nextRandom')&4)?1:2;nativeError(6,NATIVE_SHELL_GENERAL_MODULE_PATHS[index],0x3f1);}
   shell.field278=nil(general[1])?0:nil(general[2])?1:2;
   for(const name of NATIVE_SHELL_SOUND_MODULE_PATHS){const module=loader.load(shell,name,1,-1,-1);if(!nil(module))append(0x528,module);}
   for(const offset of [0x51c,0x528]){const count=shell[key(offset+4)]|0;if(count<(shell[key(offset+8)]|0))resize(offset,count);}
   heap.releaseStackStorage(scratch);
  }catch(error){if(Number.isInteger(error?.nativeCode))heap.releaseStackStorage(scratch);throw error;}
 }
 return {initialize,hostServices:{initializeNativeShellResources479b90:initialize}};
}
