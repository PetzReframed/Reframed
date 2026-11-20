import {nativeLnzPointerView} from './native-lnz-pointer-view.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';

// MixWhiskers487fd0..48807d. local0 stores the difference of this runtime's
// actual pointer words. Tokens are opaque, not contiguous byte addresses:
// address addition is resolved through the captured source/receiver affine
// mapping, with every live change to that stored displacement retained.
export function createNativePhenotypeMixWhiskers(world,invoke){
 function mix(receiver,source){
  const h=nativeRuntimeMemoryFor(receiver),bytes=world.getNativePhenotypeMixWhiskersStackBytes?.(8);
  if(!h||!(bytes instanceof Uint8Array)||bytes.length!==8)throw Error('Native whisker mixing requires shared storage and eight automatic bytes.');
  const raw=h.registerStackStorage(bytes),frame=new DataView(bytes.buffer,bytes.byteOffset,8),get=()=>frame.getInt32(0,true);
  const read=(p,o)=>{const b=h.bytes(p,o,4);return new DataView(b.buffer,b.byteOffset,4).getInt32(0,true);},write=(p,o,v)=>{const b=h.bytes(p,o,4);new DataView(b.buffer,b.byteOffset,4).setInt32(0,v,true);};
  h.writePointer(raw,4,source);
  try{
   if(source.field54>0){const table=receiver.field0;invoke(receiver,table,0x68,source,5);
    const initialDelta=(h.token(receiver)-h.token(source))|0;frame.setInt32(0,initialDelta,true);let delta=initialDelta,row=0x10014;
    for(let index=0;index<16;index++){
     if(index!==0)delta=get();const first=read(source,row),second=read(source,row+4);if(first===second)break;
     const destination=(row+((delta-initialDelta)|0))|0;
     write(receiver,destination,read(source,row));write(receiver,destination+4,read(source,row+4));
     const firstSource=nativeLnzPointerView(h.readPointer(raw,4)),last=read(source,row+8);write(receiver,destination+8,last);
     const firstEndpoint=read(source,row),firstTable=receiver.field0,firstResult=invoke(receiver,firstTable,0x40,firstEndpoint,firstSource,5);
     const secondSource=nativeLnzPointerView(h.readPointer(raw,4));write(receiver,destination,firstResult);
     const secondEndpoint=read(source,row+4),secondTable=receiver.field0,secondResult=invoke(receiver,secondTable,0x40,secondEndpoint,secondSource,5);
     const liveDelta=get();row=(row+12)|0;write(receiver,(row-8+((liveDelta-initialDelta)|0))|0,secondResult);
     const endpoint=read(receiver,destination),adjacency=Math.imul((endpoint+0x1567)|0,12),count=read(receiver,adjacency);
     h.bytes(receiver,(adjacency+count+4)|0,1)[0]=index&255;
     const current=read(receiver,adjacency);write(receiver,adjacency,(current+1)|0);
    }
   }
   h.releaseStackStorage(raw);
  }catch(error){if(Number.isInteger(error?.nativeCode))h.releaseStackStorage(raw);throw error;}
 }
 return{mix};
}
