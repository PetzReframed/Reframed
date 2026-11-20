import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeRawMemory} from './native-raw-memory.js';
import {createNativeMemoryLoading} from './native-memory-loading.js';
import {createNativeMemoryDestruction} from './native-memory-destruction.js';
import {createNativeAreaSurfaceMap} from './native-area-surface-map.js';
//45f8d0 BMP/DIB reader, reached45fce0 BMP branch,4601e0 and460110.
//JPEG path remains an explicit decoder boundary. Header and pixel owners use
//two original XMemory allocations, including their distinct lock/free order.
export function createNativeAdoptionThumbnailBitmap(world){
 const call=(n,...a)=>{if(typeof world[n]!=='function')throw new Error(`Native thumbnail bitmap requires ${n}.`);const r=world[n](...a);if(r?.then)throw new Error(`Native thumbnail bitmap requires synchronous ${n}.`);return r;};
 const raw=createNativeRawMemory(world),destruction=createNativeMemoryDestruction(world),read=createNativeAreaSurfaceMap(world).read;
 const bytes=p=>{if(p instanceof Uint8Array)return p;const h=nativeRuntimeMemoryFor(p);if(!h)throw new Error('Native thumbnail requires actual bytes.');return h.bytes(p);};
 const view=p=>{const b=bytes(p);return new DataView(b.buffer,b.byteOffset,b.byteLength);};
 const nil=p=>p===null||p===0;
 function alloc(n){const p=call('allocateNativePetConstruction',Math.max(n>>>0,1));if(nil(p)){const e=call('getRawMemoryErrorState');e.parameter=String(n|0);e.code=1;call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);throw Object.assign(new Error('Native thumbnail allocation failed.'),{nativeCode:e.code,parameter:e.parameter});}bytes(p).fill(0);return p;}
 function memory(){const p=alloc(32);try{return raw.construct(p,null);}catch(e){if(Number.isInteger(e?.nativeCode))call('freeNativePetConstruction',p);throw e;}}
 const colors=header=>{const d=view(header);if(d.getUint32(0,true)!==12&&d.getUint32(32,true)!==0)return d.getUint32(32,true)&65535;const depth=d.getUint16(d.getUint32(0,true)===12?10:14,true);return depth===1?2:depth===4?16:depth===8?256:0;};
 const pixelOffset=header=>{const n=view(header).getUint32(0,true);return (n+((colors(header)*(n===12?3:4))&65535))>>>0;};
 function parse(source){
  const heap=nativeRuntimeMemoryFor(source),scratchBytes=call('getNativeThumbnailBitmapStackBytes',0x60);if(!(scratchBytes instanceof Uint8Array)||scratchBytes.length!==0x60)throw new Error('Native thumbnail requires actual automatic bytes.');
  const scratch=heap.registerStackStorage(scratchBytes),file=bytes(scratch).subarray(0,14),header=bytes(scratch).subarray(16,56),initial=source.field14;
  try{
   if(read(source,file,1,14)!==14)return -1;
   if(view(file).getUint16(0,true)!==0x4d42){source.field14=initial;view(file).setUint32(10,0,true);}
   if(read(source,header,1,40)!==40)return -1;
   const d=view(header),count=colors(header),originalSize=d.getUint32(0,true);
   if(originalSize!==12&&originalSize!==40)return -1;
   if(originalSize===12){const width=d.getUint16(4,true),height=d.getUint16(6,true),planes=d.getUint16(8,true),depth=d.getUint16(10,true);d.setUint32(0,40,true);d.setInt32(4,width,true);d.setInt32(8,height,true);d.setUint16(12,planes,true);d.setUint16(14,depth,true);for(const o of [16,20,24,28])d.setUint32(o,0,true);d.setUint32(32,count,true);d.setUint32(36,count,true);source.field14=Math.min((source.field14-28)|0,source.field8);}
   if(d.getUint32(20,true)===0)d.setUint32(20,Math.imul((((Math.imul(d.getUint16(14,true),d.getInt32(4,true))+31)>>>0)>>>5),d.getInt32(8,true))<<2,true);
   if(d.getUint32(32,true)===0)d.setUint32(32,colors(header),true);
   const temporary=memory();raw.allocate(temporary,(d.getUint32(0,true)+count*4)|0,1);
   let data=bytes(raw.lock(temporary,0,0));data.set(header,0);const palette=data.subarray(d.getUint32(0,true));
   if(count){read(source,palette,1,count*(originalSize===12?3:4));if(originalSize===12)for(let i=count-1;i>=0;i--){const b=palette[i*3],g=palette[i*3+1],r=palette[i*3+2];palette.set([b,g,r,0],i*4);}}
   const fileOffset=view(file).getUint32(10,true);if(fileOffset!==0)source.field14=(initial+fileOffset)|0;
   raw.unlock(temporary);
   data=bytes(raw.lock(temporary,0,0));const normalized=bytes(scratch).subarray(56,96);normalized.set(data.subarray(0,40));
   const nd=view(normalized);if(nd.getUint32(0,true)!==12){if(nd.getUint32(20,true)===0){const row=Math.trunc(((Math.imul(nd.getUint16(14,true),nd.getInt32(4,true))+31)|0)/32);nd.setUint32(20,Math.imul(row,nd.getInt32(8,true))<<2,true);}if(nd.getUint32(32,true)===0)nd.setUint32(32,colors(normalized),true);}
   raw.unlock(temporary);
   const imageSize=view(normalized).getInt32(20,true),total=(pixelOffset(normalized)+imageSize)|0,result=memory();raw.allocate(result,total,1);
   const size=temporary.field8,from=bytes(raw.lock(temporary,0,0)),to=bytes(raw.lock(result,0,0));for(let i=0;i<size;i++)to[i]=from[i];raw.unlock(result);raw.unlock(temporary);destruction.deleteMemory(temporary,1);
   data=bytes(raw.lock(result,0,0));read(source,data.subarray(pixelOffset(data)),imageSize,1);raw.unlock(result);return result;
  }finally{heap.releaseStackStorage(scratch);}
 }
 function load(path,library,throwing=1){
  const scratchBytes=call('getNativeThumbnailBitmapStackBytes',32),heap=nativeRuntimeMemoryFor(library)??world.nativeRuntimeMemory;if(!heap)throw new Error('Native thumbnail requires shared library or explicit nativeRuntimeMemory.');
  const stack=heap.registerStackStorage(scratchBytes),source=raw.construct(stack,library);
  let active=true;const pathText=typeof path==='string'?path:String.fromCharCode(...path.subarray(0,path.indexOf(0)));
  try{createNativeMemoryLoading(world).load(source,path,'rb',0,throwing);const extension=pathText.slice(pathText.lastIndexOf('.')).toLowerCase(),result=(extension.startsWith('.jpg')||extension.startsWith('.jpeg'))?call('decodeNativeThumbnailJpeg45fd4b',source,path):parse(source);if(result===-1){const e=call('getRawMemoryErrorState');e.parameter=pathText.slice(0,1023);e.code=8;call('reportRawMemoryDiagnostic',0x63ac58,0x6409f0,0x137,8);throw Object.assign(new Error('Native thumbnail BMP load failed.'),{nativeCode:e.code,parameter:e.parameter});}active=false;destruction.destroy(source);return result;}catch(e){if(active&&Number.isInteger(e?.nativeCode))destruction.destroy(source);throw e;}finally{heap.releaseStackStorage(stack);}
 }
 function replace(memory,oldIndex,newIndex){const data=bytes(raw.lock(memory,0,0)),d=view(data),index=newIndex&255,palette=bytes(world.global662cd8);d.setUint32(d.getUint32(0,true)+index*4,view(palette).getUint32(index*4,true),true);const size=d.getInt32(20,true),start=pixelOffset(data);for(let i=0;i<size;i++)if(data[start+i]===(oldIndex&255))data[start+i]=index;raw.unlock(memory);}
 function bitmap(memory,palette){const data=bytes(raw.lock(memory,0,0)),dc=call('getDC',null),select=world.selectPalette;const selectCaptured=(...args)=>{if(typeof select!=='function')throw new Error('Native thumbnail bitmap requires selectPalette.');const result=select.call(world,...args);if(result?.then)throw new Error('Native thumbnail bitmap requires synchronous selectPalette.');return result;};let previous=null;if(!nil(palette)){previous=selectCaptured(dc,palette,0);call('realizePalette',dc);}const result=call('createDIBitmap',dc,data,4,data.subarray(pixelOffset(data)),data,0);if(!nil(previous))selectCaptured(dc,previous,0);call('releaseDC',null,dc);raw.unlock(memory);return result;}
 return {parse,load,replace,bitmap};
}
