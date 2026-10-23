import {nativeRuntimeMemoryFor} from './native-runtime-memory.js';
import {createNativeLoadInfoReading} from './native-load-info-reading.js';
import {createNativePetSaveWriting} from './native-pet-save-writing.js';
import {createNativePetzInfoReading} from './native-petz-info-reading.js';
import {createNativePetzInfoWriting} from './native-petz-info-writing.js';
import {createNativePetSaveOutput} from './native-pet-save-output.js';
import {createNativePetSaveBitmap} from './native-pet-save-bitmap.js';
// Current-format branch of4d8150. Checksums are calculated by serializing live
// native owners. The 0x4d3 legacy conversion and pregnancy readers are explicit.
export function createNativePetSaveDeserialization(world){
 const fail=n=>{throw Error(`Native pet save deserialization requires ${n}.`);},call=(n,...args)=>{if(typeof world[n]!=='function')fail(n);return world[n](...args);},nil=x=>x===null||x===0,bitmap=createNativePetSaveBitmap(world);
 const heap=x=>nativeRuntimeMemoryFor(x)??fail('shared saved-pet owners'),dv=(h,x,o,n=4)=>{const b=h.bytes(x,o,n);return new DataView(b.buffer,b.byteOffset,n);},get=(h,x,o)=>dv(h,x,o).getInt32(0,true);
 function destroyBitmap(info){const h=heap(info),old=h.readPointer(info,0x1404);if(!nil(old)){bitmap.destroy(old);call('freeNativePetConstruction',old);h.writePointer(info,0x1404,null);}}
 function shiftHistory(history,seconds){const h=heap(history);for(let i=0;i<get(h,history,4);i++){const row=h.readPointer(h.readPointer(history,0),i*4);for(let j=0;j<get(h,row,12);j++){const data=h.readPointer(row,8);dv(h,data,j*4).setInt32(0,(get(h,data,j*4)+seconds)|0,true);}}}
 function readInfo(info,input){const api=createNativePetzInfoReading(world);if(!api.readPrefix(info,input))return;const unborn=api.readHistory(info,input);api.readGenome(info,input);if(!api.readAttitudes(info,input,unborn))return;api.readRelationships(info,input);if(!api.readIdentity(info,input))return;api.readTail(info,input);}
 function readBitmap(info,input){const h=heap(info),raw=call('allocateNativePetConstruction',8),owner=nil(raw)?null:bitmap.construct(raw);h.writePointer(info,0x1404,owner);const valid=bitmap.read(owner,input);if(!valid){destroyBitmap(info);h.writePointer(info,0x1404,null);}return valid;}
 function read(input,loadInfo,info,headerOnly,speciesMismatch,missingBreed){const h=heap(info);if(!(speciesMismatch instanceof Uint8Array)||speciesMismatch.length<1||!(missingBreed instanceof Uint8Array)||missingBreed.length<1)fail('explicit output byte owners');missingBreed[0]=0;const initial=call('getNativePetSaveStackBytes',0x2c4);if(!(initial instanceof Uint8Array)||initial.length!==0x2c4)fail('exact stack bytes');const stack=h.registerStackStorage(initial);
  try{destroyBitmap(info);createNativeLoadInfoReading(world).read(loadInfo,input);world.global66aa28=get(h,loadInfo,0x318);let valid=(input.rdstate??(input.failed?2:0))===0;const stored=dv(h,loadInfo,0x31c,2).getUint16(0,true);dv(h,loadInfo,0x31c,2).setUint16(0,0,true);if(valid){const output=createNativePetSaveOutput();createNativePetSaveWriting(world).writeLoadInfo(loadInfo,output);valid=stored===output.checksum;}
   const first=call('getShell');let mismatch=first.field278===1&&get(h,loadInfo,0x310)===0;if(!mismatch){const second=call('getShell');mismatch=second.field278===0&&get(h,loadInfo,0x310)===1;}speciesMismatch[0]=mismatch?1:0;if(mismatch)return false;if(headerOnly)return valid;if(!valid)return false;
   const expected=dv(h,loadInfo,0x31e,2).getUint16(0,true);if(world.global66aa28===0x4d3)fail('legacy4d3 breed conversion');if(world.global66aa28!==0xacb0002&&world.global66aa28!==0xacb0003)fail('verified saved-pet format version');readInfo(info,input);valid=(input.rdstate??(input.failed?2:0))===0;if(valid){if(world.global66aa28===0xacb0002)fail('version2 PetzInfo writer layout');const output=createNativePetSaveOutput();createNativePetzInfoWriting(world).write(info,output);valid=expected===output.checksum;}
   const now=call('nextUnixTime',null),days=Math.trunc((now-get(h,info,0x48))*1.1574074074074073e-5)|0;if(!valid)return false;if(days>1){const seconds=(Math.imul(days,86400)-86400)|0;shiftHistory(h.readPointer(info,0x5bb78),seconds);const stamp=get(h,info,0x5bb98);if(stamp!==0)dv(h,info,0x5bb98).setInt32(0,(stamp+seconds)|0,true);}
   if(nil(h.readPointer(info,0x5bc84)))call('readNativePetSaveStream',input,h.bytes(stack,12,15),15);valid=readBitmap(info,input);for(let i=0;i<4;i++){const child=h.readPointer(info,0x5bc10+i*16);if(valid&&!nil(child))valid=readBitmap(child,input);}return valid;
  }finally{h.releaseStackStorage(stack);}
 }
 return{read,readInfo,shiftHistory};
}
