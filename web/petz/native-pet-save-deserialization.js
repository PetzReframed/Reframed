import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {resolveSavedPigBunnyPath} from './native-pigs-bunnies.js';
import {createNativeLoadInfoReading} from './native-load-info-reading.js';
import {createNativePetSaveWriting} from './native-pet-save-writing.js';
import {createNativePetzInfoReading} from './native-petz-info-reading.js';
import {createNativePetzInfoWriting} from './native-petz-info-writing.js';
import {createNativePetzInfoTailReading} from './native-petz-info-tail-reading.js';
import {createNativePetSaveOutput} from './native-pet-save-output.js';
import {createNativePetSaveBitmap} from './native-pet-save-bitmap.js';
import {createNativeLegacyBreedName} from './native-legacy-breed-name.js';
import {createNativeDownloadRegistry} from './native-download-registry.js';
import {createNativePetV2Conversion} from './native-pet-v2-conversion.js';
import {createNativePetIdentityInfo} from './native-pet-identity-info.js';
import {copyNativeLoadInfoBytes} from './native-breed-load-info.js';
// All three format branches of4d8150. Legacy0x4d3 conversion retains pending
// appearance5bc84 for later breed fixup. Version0xacb0002 reads its old layout
// but checksums the same normalized PetzInfo StreamOut as0xacb0003.
export function createNativePetSaveDeserialization(world){
 const fail=n=>{throw Error(`Native pet save deserialization requires ${n}.`);},call=(n,...args)=>{if(typeof world[n]!=='function')fail(n);return world[n](...args);},nil=x=>x===null||x===0,bitmap=createNativePetSaveBitmap(world);
 const heap=x=>nativeRuntimeMemoryFor(x)??fail('shared saved-pet owners'),dv=(h,x,o,n=4)=>{const b=h.bytes(x,o,n);return new DataView(b.buffer,b.byteOffset,n);},get=(h,x,o)=>dv(h,x,o).getInt32(0,true);
 function destroyBitmap(info){const h=heap(info),old=h.readPointer(info,0x1404);if(!nil(old)){bitmap.destroy(old);call('freeNativePetConstruction',old);h.writePointer(info,0x1404,null);}}
 function shiftHistory(history,seconds){const h=heap(history);for(let i=0;i<get(h,history,4);i++){const row=h.readPointer(h.readPointer(history,0),i*4);for(let j=0;j<get(h,row,12);j++){const data=h.readPointer(row,8);dv(h,data,j*4).setInt32(0,(get(h,data,j*4)+seconds)|0,true);}}}
 const readInfo=(info,input)=>createNativePetzInfoReading(world).read(info,input);
 function readLegacy(info,loadInfo,input,expected,missingBreed){
  const h=heap(info),name=h.bytes(loadInfo,0x102,256);createNativeLegacyBreedName(world).map(get(h,loadInfo,0x310),name);
  const found=createNativeDownloadRegistry(world,h).find(get(h,loadInfo,0x310),row=>{const a=name,b=row.field102;for(let i=0;;i++){if(i>=a.length||i>=b.length)fail('terminated breed names');if(a[i]!==b[i])return false;if(a[i]===0)return true;}});
  if(nil(found)){missingBreed[0]=1;return false;}
  const path=found.field202,end=path.indexOf(0);if(end<0)fail('terminated breed resource path');copyNativeLoadInfoBytes(h.bytes(loadInfo,0x202,260),path,end+1);
  for(const o of[0x308,0x30c])dv(h,loadInfo,o).setInt32(0,get(h,found,o),true);
  const saved=get(h,loadInfo,0x314)&0xc00;dv(h,loadInfo,0x314).setInt32(0,saved,true);dv(h,loadInfo,0x314).setInt32(0,get(h,found,0x314)|saved,true);
  if(!createNativePetV2Conversion(world).read(info,input,expected))return false;
  const raw=call('allocateNativePetConstruction',52),identity=createNativePetIdentityInfo(world);let ancestry=null;
  if(!nil(raw)){try{ancestry=identity.constructAncestry(raw,info.flag5bbb0,1);}catch(error){if(Number.isInteger(error?.nativeCode))call('freeNativePetConstruction',raw);throw error;}}
  // State4 is retired after construction, before GUID/string setters. Later
  // failures retain this unpublished owner exactly as the original loader does.
  h.bytes(ancestry,28,16).set(h.bytes(loadInfo,0x320,16));identity.setAncestryName(ancestry,h.bytes(loadInfo,2,256));identity.setAncestryBreed(ancestry,name);identity.setAncestryAdopter(ancestry,call('getShlGlobals').field240);info.field5bbb4=ancestry;return true;
 }
 function readBitmap(info,input){const h=heap(info),raw=call('allocateNativePetConstruction',8),owner=nil(raw)?null:bitmap.construct(raw);h.writePointer(info,0x1404,owner);const valid=bitmap.read(owner,input);if(!valid){destroyBitmap(info);h.writePointer(info,0x1404,null);}return valid;}
 function read(input,loadInfo,info,headerOnly,speciesMismatch,missingBreed){const h=heap(info);if(!(speciesMismatch instanceof Uint8Array)||speciesMismatch.length<1||!(missingBreed instanceof Uint8Array)||missingBreed.length<1)fail('explicit output byte owners');missingBreed[0]=0;const initial=call('getNativePetSaveStackBytes',0x2c4);if(!(initial instanceof Uint8Array)||initial.length!==0x2c4)fail('exact stack bytes');const stack=h.registerStackStorage(initial);
  try{destroyBitmap(info);createNativeLoadInfoReading(world).read(loadInfo,input);world.global66aa28=get(h,loadInfo,0x318);let valid=(input.rdstate??(input.failed?2:0))===0;const stored=dv(h,loadInfo,0x31c,2).getUint16(0,true);dv(h,loadInfo,0x31c,2).setUint16(0,0,true);if(valid){const output=createNativePetSaveOutput();createNativePetSaveWriting(world).writeLoadInfo(loadInfo,output);valid=stored===output.checksum;}
   const first=call('getShell');let mismatch=first.field278===1&&get(h,loadInfo,0x310)===0;if(!mismatch){const second=call('getShell');mismatch=second.field278===0&&get(h,loadInfo,0x310)===1;}speciesMismatch[0]=mismatch?1:0;if(mismatch||!valid)return false;
   // Verify the original header before adapting the in-memory breed path.
   // Petz II resolves its breed by name in readLegacy.
   if(world.global66aa28!==0x4d3)resolveSavedPigBunnyPath(world,h.bytes(loadInfo,0x202,260));
   if(headerOnly)return true;
   const expected=dv(h,loadInfo,0x31e,2).getUint16(0,true);
   if(get(h,loadInfo,0x318)===0x4d3)valid=readLegacy(info,loadInfo,input,expected,missingBreed);
   else{if(world.global66aa28!==0xacb0002&&world.global66aa28!==0xacb0003)fail('verified saved-pet format version');readInfo(info,input);valid=(input.rdstate??(input.failed?2:0))===0;if(valid){const output=createNativePetSaveOutput();createNativePetzInfoWriting(world).write(info,output);valid=expected===output.checksum;}
    // Port recovery: a litter read with an empty child slot moves up once its bytes are verified (native-petz-info-tail-reading.js compact).
    if(valid)createNativePetzInfoTailReading(world).compact(info);}
   const now=call('nextUnixTime',null),days=Math.trunc(((now-get(h,info,0x48))|0)*1.1574074074074073e-5)|0;if(!valid)return false;if(days>1){const seconds=(Math.imul(days,86400)-86400)|0;shiftHistory(h.readPointer(info,0x5bb78),seconds);const stamp=get(h,info,0x5bb98);if(stamp!==0)dv(h,info,0x5bb98).setInt32(0,(stamp+seconds)|0,true);}
   if(nil(h.readPointer(info,0x5bc84)))call('readNativePetSaveStream',input,h.bytes(stack,12,15),15);valid=readBitmap(info,input);if(!valid&&get(h,loadInfo,0x318)===0x4d3)valid=true;for(let i=0;i<4;i++){const child=h.readPointer(info,0x5bc10+i*16);if(valid&&!nil(child))valid=readBitmap(child,input);}return valid;
  }finally{h.releaseStackStorage(stack);}
 }
 return{read,readInfo,shiftHistory};
}
