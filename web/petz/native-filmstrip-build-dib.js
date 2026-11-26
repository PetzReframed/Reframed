import {createNativeTextureDib} from './native-texture-dib.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
function rowDataView(bytes,previous){
 const buffer=bytes.buffer,offset=bytes.byteOffset,length=bytes.byteLength;
 if(previous&&previous.buffer===buffer){
  try{
   if(previous.byteOffset===offset&&previous.byteLength===length)return previous;
  }catch{
   // A resized buffer can invalidate the previous view while the new span fits.
   // Let construction below perform the original check for the current row.
  }
 }
 return new DataView(buffer,offset,length);
}
//438460 and43a330: consume a locked DIB header, copy packed rows, optionally
// reverse them. The original43a330 retains its GlobalLock without unlocking.
export function createNativeFilmstripBuildDib(world){
 const nil=x=>x===null||x===0,call=(n,...args)=>{if(typeof world[n]!=='function')throw Error(`Native Filmstrip BuildFromDib requires ${n}.`);const r=world[n](...args);if(r?.then)throw Error(`Native Filmstrip BuildFromDib requires synchronous ${n}.`);return r;};
 const bytes=p=>p instanceof Uint8Array?p:nativeRuntimeMemoryFor(p).bytes(p);
 function clear(dib){const old=dib.fieldc;for(const k of [0x24,0x14,0x10,0x1c,0x18,0x20,0x21])dib[`field${k.toString(16)}`]=0;if(!nil(old))call('freeNativePetConstruction',old);dib.fieldc=null;}
 function allocate(n){const raw=call('allocateNativePetConstruction',Math.max(n>>>0,1));if(nil(raw)){const e=call('getRawMemoryErrorState');e.parameter=String(n|0);e.code=1;call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);throw Object.assign(Error('Native DIB allocation failed'),{nativeCode:e.code});}bytes(raw).fill(0);return raw;}
 function load(dib,handle){if(nil(handle))return false;const source=bytes(call('globalLock',handle)),view=new DataView(source.buffer,source.byteOffset,source.byteLength),start=view.getUint32(0,true);clear(dib);dib.field4=view.getInt32(4,true);dib.field0=Math.abs(view.getInt32(8,true))|0;dib.field8=view.getUint16(14,true);const product=Math.imul(dib.field4,dib.field8),stride=((product>>>3)+3)&~3;dib.fieldc=allocate(Math.imul(product,dib.field0)>>>3);const packed=Math.imul(dib.field4,dib.field8)>>>3,target=bytes(dib.fieldc);
  let src=view,dst;
  const copy=(to,from,count)=>{if(from<0||from+count>source.length||to+count>target.length)throw Error('Native Filmstrip DIB copy requires original byte span.');src=rowDataView(source,src);dst=rowDataView(target,dst);let j=0;for(;j+4<=count;j+=4)dst.setUint32(to+j,src.getUint32(from+j,true),true);for(;j<count;j++)target[to+j]=source[from+j];};
  if(stride===packed)copy(0,start,Math.imul(Math.imul(dib.field4,dib.field8),dib.field0)>>>3);else for(let y=0;y<(dib.field0>>>0);y++)copy(Math.imul(y,packed)>>>0,(start+Math.imul(y,stride))>>>0,packed);
  dib.field20=1;return true;
 }
 function build(strip,handle,flip){const shared=strip.field148;if(!nil(shared)){shared.field0=(shared.field0-1)|0;if(shared.field0===0){for(let i=0;i<(shared.field88>>>0);i++){const backing=shared.field84,p=Array.isArray(backing)?backing[i]:nativeRuntimeMemoryFor(backing).readPointer(backing,i*4);if(!nil(p)){call('destroyNativeBitmapSpriteData',p);call('freeNativePetConstruction',p);}}shared.field88=0;}strip.field148=null;}
  const dib=strip.field11c;clear(dib);const auxiliary=strip.field114;if(!nil(auxiliary)){call('destroyNativeBitmapAuxiliary',auxiliary,1);strip.field114=null;}strip.field114=null;strip.fieldc=0;strip.field10[0]=0;strip.field110=0;strip.field112=0;strip.field118=0;
  if(!load(dib,handle))return false;if(Number(flip)&255)createNativeTextureDib(world).flip(dib);strip.fieldc=2;return true;
 }
 return{build,load,hostServices:{buildNativeFilmstripFromDib438460:build}};
}
