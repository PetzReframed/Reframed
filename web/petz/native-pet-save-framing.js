import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativePetSaveOutput} from './native-pet-save-output.js';
import {createNativePetSaveWriting} from './native-pet-save-writing.js';
import {createNativePetzInfoWriting} from './native-petz-info-writing.js';
import {createNativePetSaveBitmap} from './native-pet-save-bitmap.js';
import {NATIVE_PETZ_INFO_VTABLES} from './native-petz-info-construction.js';
// The byte framing of4d8aa0, using an owned memory ostream instead of opening
// a file. The caller supplies a synchronized live owner. Disk retries and the
// filename coordinator4d9d20 are not part of this operation.
export function createNativePetSaveFraming(world){
 const nil=x=>x===null||x===0,call=(name,...args)=>{if(typeof world[name]!=='function')throw Error(`Native pet save framing requires ${name}.`);return world[name](...args);};
 function frame(descriptor,info){
  const heap=nativeRuntimeMemoryFor(info);if(!heap||nativeRuntimeMemoryFor(descriptor)!==heap)throw Error('Native pet save framing requires shared owners.');
  const bytes=call('getNativePetSaveStackBytes',0x430);if(!(bytes instanceof Uint8Array)||bytes.length!==0x430)throw Error('Native pet save framing requires exact header storage.');
  const header=heap.registerStackStorage(bytes);bytes.set(heap.bytes(descriptor,0,0x430));const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);view.setUint32(0x318,0xacb0003,true);
  const picture=heap.readPointer(info,0x1404),pictures=Array(4).fill(picture),child=i=>heap.readPointer(info,0x5bc10+i*16);
  heap.writePointer(info,0x1404,null);for(let i=0;i<4;i++){const owner=child(i);if(!nil(owner)){pictures[i]=heap.readPointer(owner,0x1404);heap.writePointer(owner,0x1404,null);}}
  const restore=()=>{heap.writePointer(info,0x1404,picture);for(let i=0;i<4;i++){const owner=child(i);if(!nil(owner))heap.writePointer(owner,0x1404,pictures[i]);}};
  const writeInfo=out=>{const table=info.field0;if(table===NATIVE_PETZ_INFO_VTABLES.root)createNativePetzInfoWriting(world).write(info,out);else call('invokeNativeSavedPetzInfoVirtual',info,table,4,out);};
  try{
   const payloadChecksum=createNativePetSaveOutput();writeInfo(payloadChecksum);view.setUint16(0x31e,payloadChecksum.checksum,true);view.setUint16(0x31c,0,true);
   const headerChecksum=createNativePetSaveOutput(),writer=createNativePetSaveWriting(world);writer.writeLoadInfo(header,headerChecksum);view.setUint16(0x31c,headerChecksum.checksum,true);
   const output=createNativePetSaveOutput();writer.writeLoadInfo(header,output);writeInfo(output);const marker=Uint8Array.from('PFMAGICPETZIII\0',c=>c.charCodeAt(0));call('writeNativePetSaveStream',output,marker,15);
   let success=false;if(!(output.rdstate&6)&&createNativePetSaveBitmap(world).write(picture,output)){for(let i=0;i<4;i++)if(!nil(child(i))&&!(output.rdstate&6))createNativePetSaveBitmap(world).write(pictures[i],output);success=(output.rdstate&6)===0;}
   restore();heap.releaseStackStorage(header);return{success,bytes:output.copyBytes()};
  }catch(error){if(Number.isInteger(error?.nativeCode)){restore();heap.releaseStackStorage(header);}throw error;}
 }
 return{frame};
}
