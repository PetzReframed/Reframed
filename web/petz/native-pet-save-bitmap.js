import {createNativeSavedDibBitmap} from './native-saved-dib-bitmap.js';
import {nativePetPortraitCoverage,bindNativePetPortraitCoverage} from './native-pet-portrait-coverage.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
// XBitmap45f5b0/45f5c0 and saved-DIB reader45f720. Its DIB handle and GDI
// bitmap are distinct owned objects;43d290 converts only a temporary DIB copy.
export function createNativePetSaveBitmap(world){
 const fail=n=>{throw Error(`Native pet save bitmap requires ${n}.`);},call=(n,...args)=>{if(typeof world[n]!=='function')fail(n);const r=world[n](...args);if(r?.then)fail(`synchronous ${n}`);return r;},nil=x=>x===null||x===0,heap=x=>nativeRuntimeMemoryFor(x)??fail('shared bitmap owner');
 function construct(raw){const h=heap(raw);h.writePointer(raw,0,null);h.writePointer(raw,4,null);return raw;}
 function destroy(raw){const h=heap(raw);let value=h.readPointer(raw,0);if(!nil(value)){call('deleteObject',value);h.writePointer(raw,0,null);}value=h.readPointer(raw,4);if(!nil(value)){call('globalFree',value);h.writePointer(raw,4,null);}}
 function read(raw,input){const h=heap(raw),bytes=call('getNativePetSaveStackBytes',8);if(!(bytes instanceof Uint8Array)||bytes.length!==8)fail('exact stack bytes');const stack=h.registerStackStorage(bytes);h.bytes(stack)[3]=0;const state=()=>input.rdstate===undefined?(input.failed?2:0):input.rdstate;const success=()=>h.bytes(stack)[3]!==0;
  try{destroy(raw);const reader=world.readNativePetSaveStream;if(typeof reader!=='function')fail('readNativePetSaveStream');const read=(destination,count)=>{const r=reader.call(world,input,destination,count);if(r?.then)fail('synchronous readNativePetSaveStream');};read(h.bytes(stack,4,4),4);const size=()=>{const b=h.bytes(stack,4,4);return new DataView(b.buffer,b.byteOffset,4).getInt32(0,true);};if(state()===0){const handle=call('globalAlloc',2,size()>>>0);h.writePointer(raw,4,handle);if(!nil(handle)){const data=call('globalLock',handle);read(data,size());if((state()&6)===0&&input.lastCount===size()){if(world.global6626a8===undefined)fail('global6626a8 palette');const args=[h.readPointer(raw,4),world.global6626a8,253,243],bitmap=world.createNativeSavedBitmapFromDib43d290===undefined?createNativeSavedDibBitmap(world).convert(...args):call('createNativeSavedBitmapFromDib43d290',...args);h.writePointer(raw,0,bitmap);if(!nil(bitmap)){h.bytes(stack)[3]=1;world.loadPetPortraitCoverage?.(data,bitmap);}}call('globalUnlock',h.readPointer(raw,4));}}
   if(!success())destroy(raw);const result=success();h.releaseStackStorage(stack);return result;
  }catch(error){if(Number.isInteger(error?.nativeCode))h.releaseStackStorage(stack);throw error;}
 }
 //45f830. No unwind handler: a failed write retains the reached lock/mode.
 function write(raw,output){const h=heap(raw),previous=call('setNativePetSaveOutputMode',output,0x80);let success=false;const handle=h.readPointer(raw,4);if(!nil(handle)){const size=call('globalSize',handle),data=call('globalLock',h.readPointer(raw,4)),length=new Uint8Array(4);new DataView(length.buffer).setUint32(0,size,true);call('writeNativePetSaveStream',output,length,4);call('writeNativePetSaveStream',output,data,size);call('flushNativePetSaveOutput',output);success=((output.rdstate??0)&6)===0;call('globalUnlock',h.readPointer(raw,4));}call('setNativePetSaveOutputMode',output,previous);return success;}
 //45f6c0..45f716: transfer DIB ownership before conversion; failure retains it.
 function install(raw,handle,background){destroy(raw);if(!nil(handle)){const h=heap(raw);h.writePointer(raw,4,handle);if(world.global6626a8===undefined)fail('global6626a8 palette');const args=[handle,world.global6626a8,253,background],bitmap=world.createNativeSavedBitmapFromDib43d290===undefined?createNativeSavedDibBitmap(world).convert(...args):call('createNativeSavedBitmapFromDib43d290',...args);h.writePointer(raw,0,bitmap);
   const coverage=nativePetPortraitCoverage(handle);
   if(coverage){bindNativePetPortraitCoverage(bitmap,coverage);if(world.savePetPortraitCoverage){const bytes=call('globalLock',handle);try{world.savePetPortraitCoverage(bytes,coverage);}finally{call('globalUnlock',handle);}}}
  }}
 return{construct,destroy,read,write,install};
}
