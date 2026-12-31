import {nativeRuntimeMemoryFor,nativeByteDataView,nativeRuntimeByteDataView} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews,nativePlainHeapRecord} from './native-actor-storage.js';
import {createNativeCircleTexture} from './native-circle-texture.js';
import {createNativeTextureSurfaceVirtuals} from './native-texture-surface-virtuals.js';
import {fillNativePaletteSpan,copyNativeTextureSpan,nativeColorTableByte} from './native-palette-spans.js';
import {nativeDrawRecordSpan,spanInt,spanByte,spanPointer} from './native-draw-spans.js';

//4657c0..465a68: actual24-bit fill, including indexed texture sampling.
//Rows use the already-built screen word deltas and global width lookup;
//drawing does not regenerate fuzz or consume any random samples.
const PTR_NONE=Object.freeze([]),PTR_0=Object.freeze([0]),PTR_10=Object.freeze([0x10]),PTR_SURFACE=Object.freeze([0,0x94]);
export function createNativeFilledCircle(world){
 const fail=n=>{throw new Error(`Native filled circle requires ${n}.`);};
 const call=(name,...args)=>{if(typeof world[name]!=='function')fail(name);const result=world[name].call(world,...args);if(result?.then)fail(`synchronous ${name}`);return result;};
 const bytes=raw=>{const memory=nativeRuntimeMemoryFor(raw);if(memory)return memory.bytes(raw);if(raw instanceof Uint8Array)return raw;fail('explicit byte storage');};
 const data=raw=>nativeRuntimeByteDataView(raw)??nativeByteDataView(bytes(raw));
 const nil=x=>x===null||x===0;
 function record(raw,length,pointers=PTR_NONE){const memory=nativeRuntimeMemoryFor(raw);if(!memory)fail('actual shared receiver');const owner=memory.owner(raw),offset=memory.bytes(raw).byteOffset-owner.byteOffset;return nativePlainHeapRecord(memory,owner,offset,length,pointers);}
 function global(name,service){const value=world[name];return value===undefined?call(service):value;}
 function surfaceVirtual(surface,slot){
  const s=record(surface,0xa0,PTR_SURFACE),table=s.field0;
  if(table?.address===0x5aa34c){if(slot===0x10)return s.field1c;if(slot===4)return s.field94;}
  return call('invokeNativeFilledCircleVirtual',surface,table,slot);
 }
 // draw's body over validated spans of the surface (0xac), pen (0x40, pointer
 // +10) and scratch: the same reads, calls and writes in the same order.
 function drawSpans(surface,pen,memory,raw,scratch,outStride,S,P,O){
  const virtual=slot=>{const table=spanPointer(S,0);if(table?.address===0x5aa34c){if(slot===0x10)return spanInt(S,0x1c);if(slot===4)return spanPointer(S,0x94);}return call('invokeNativeFilledCircleVirtual',surface,table,slot);};
  try{
   const size=((spanInt(P,0x28)-spanInt(P,0x20))|0)-1|0;
   const initial=spanInt(P,4),mapped=initial===255?244:initial===0?245:initial===8?7:initial===9?248:initial;
   const color=nativeColorTableByte(data(global('global663388','getNativeBitmapColorMap')),mapped);
   raw[0x20]=color;
   const stride=virtual(0x10),height=spanInt(S,0x18),top=spanInt(P,0x24),originY=spanInt(S,0x10);
   let destination=(Math.imul((height-top-originY-size)|0,Math.trunc(stride/3)) + spanInt(S,0xc) + spanInt(P,0x20))|0;
   const pixels=bytes(virtual(4));destination=Math.imul(destination,3);
   const product=Math.imul((size-1)|0,size),tableIndex=((product-(product>>31))|0)>>1;
   if(world.global663530===undefined)fail('initialized global663530 widths');
   const widths=data(world.global663530),offset=0x2c+Math.imul(spanInt(P,0xc),12);
   const deltas=data(offset>=0&&offset+12<=S.length?spanPointer(S,offset):record(memory.bytes(surface,offset,12),12,PTR_0).field0);let deltaOffset=Math.imul(tableIndex,2);
   let paletteOwner,paletteBytes;const palette=()=>{const owner=world.global662cd8;if(owner===undefined||owner!==paletteOwner){paletteBytes=bytes(global('global662cd8','getNativeBitmapDibPalette'));paletteOwner=owner;}return paletteBytes;};
   if(!nil(spanPointer(P,0x10))){
    const texturePointer=world.prepareNativeFilledCircleTexture4643d0===undefined?createNativeCircleTexture(world).prepare(surface,pen,size,outStride):call('prepareNativeFilledCircleTexture4643d0',surface,pen,size,outStride);
    const textureBytes=bytes(texturePointer);let source=0,delta=deltas.getInt16(deltaOffset,true);deltaOffset+=2;
    source=(source+delta)|0;destination=(destination+Math.imul(delta,3))|0;
    for(let row=0;row<size;row++){
     const count=widths.getUint8(tableIndex+row),selective=spanByte(P,0x18)!==0,shift=spanInt(P,0x14);
     copyNativeTextureSpan(pixels,palette(),destination,textureBytes,source,count,selective,shift);
     delta=deltas.getInt16(deltaOffset,true);deltaOffset+=2;destination=(destination+Math.imul(delta,3))|0;
     source=(source+delta+spanInt(O,0x20))|0;
    }
    const textureOwner=spanPointer(P,0x10),T=nativeDrawRecordSpan(textureOwner,4),table=T?spanPointer(T,0):record(textureOwner,4,PTR_0).field0;
    if(world.invokeNativeFilledCircleTextureVirtual!==undefined)call('invokeNativeFilledCircleTextureVirtual',textureOwner,table,8);
    else if(world.invokeNativeTextureSurfaceVirtual!==undefined)call('invokeNativeTextureSurfaceVirtual',textureOwner,table,8);
    else createNativeTextureSurfaceVirtuals(world).invoke(textureOwner,table,8);
   }else{
    for(let row=0;row<size;row++){
     const delta=deltas.getInt16(deltaOffset,true);deltaOffset+=2;destination=(destination+Math.imul(delta,3))|0;
     fillNativePaletteSpan(pixels,palette(),destination,widths.getUint8(tableIndex+row),color);
    }
   }
   memory.releaseStackStorage(scratch);
  }catch(error){if(Number.isInteger(error?.nativeCode))memory.releaseStackStorage(scratch);throw error;}
 }
 function draw(surface,pen){
  const memory=nativeRuntimeMemoryFor(surface);if(!memory)fail('actual shared surface');
  const raw=call('getNativeFilledCircleStackBytes',0x24);if(!(raw instanceof Uint8Array)||raw.length!==0x24)fail('actual36-byte automatic storage');
  return registered(surface,pen,memory,raw,memory.registerStackStorage(raw));
 }
 // draw after its automatic bytes are registered; also the checked
 // continuation of the Ballz drawing kernel (native-ballz-draw-kernel.js).
 function registered(surface,pen,memory,raw,scratch){
  const scratchViews=createNativeHeapRecordViews(memory,scratch),outStride=scratchViews.record(0x20,4);
  const S=nativeDrawRecordSpan(surface,0xac),P=nativeDrawRecordSpan(pen,0x40),O=nativeDrawRecordSpan(scratch,0x24);
  if(S&&P&&O)return drawSpans(surface,pen,memory,raw,scratch,outStride,S,P,O);
  const s=record(surface,0xac),p=record(pen,0x40,PTR_10);
  try{
   const size=((p.field28-p.field20)|0)-1|0;
   const initial=p.field4,mapped=initial===255?244:initial===0?245:initial===8?7:initial===9?248:initial;
   const color=nativeColorTableByte(data(global('global663388','getNativeBitmapColorMap')),mapped);
   raw[0x20]=color; //The later texture-stride output reuses this color byte.
   const stride=surfaceVirtual(surface,0x10),height=s.field18,top=p.field24,originY=s.field10;
   let destination=(Math.imul((height-top-originY-size)|0,Math.trunc(stride/3)) + s.fieldc + p.field20)|0;
   const pixels=bytes(surfaceVirtual(surface,4));destination=Math.imul(destination,3);
   const product=Math.imul((size-1)|0,size),tableIndex=((product-(product>>31))|0)>>1;
   if(world.global663530===undefined)fail('initialized global663530 widths');
   const widths=data(world.global663530),offset=0x2c+Math.imul(p.fieldc,12);
   const deltas=data(record(memory.bytes(surface,offset,12),12,PTR_0).field0);let deltaOffset=Math.imul(tableIndex,2);
   // Paint loops make no calls; an unchanged published palette keeps its view.
   let paletteOwner,paletteBytes;const palette=()=>{const owner=world.global662cd8;if(owner===undefined||owner!==paletteOwner){paletteBytes=bytes(global('global662cd8','getNativeBitmapDibPalette'));paletteOwner=owner;}return paletteBytes;};
   if(!nil(p.field10)){
    const texturePointer=world.prepareNativeFilledCircleTexture4643d0===undefined?createNativeCircleTexture(world).prepare(surface,pen,size,outStride):call('prepareNativeFilledCircleTexture4643d0',surface,pen,size,outStride);
    const textureBytes=bytes(texturePointer);let source=0,delta=deltas.getInt16(deltaOffset,true);deltaOffset+=2;
    source=(source+delta)|0;destination=(destination+Math.imul(delta,3))|0;
    for(let row=0;row<size;row++){
     const count=widths.getUint8(tableIndex+row),selective=p.flag18!==0,shift=p.field14;
     copyNativeTextureSpan(pixels,palette(),destination,textureBytes,source,count,selective,shift);
     //Native consumes the next delta even after its final texture row.
     delta=deltas.getInt16(deltaOffset,true);deltaOffset+=2;destination=(destination+Math.imul(delta,3))|0;
     source=(source+delta+outStride.field0)|0;
    }
    const textureOwner=p.field10,table=record(textureOwner,4,PTR_0).field0;
    if(world.invokeNativeFilledCircleTextureVirtual!==undefined)call('invokeNativeFilledCircleTextureVirtual',textureOwner,table,8);
    else if(world.invokeNativeTextureSurfaceVirtual!==undefined)call('invokeNativeTextureSurfaceVirtual',textureOwner,table,8);
    else createNativeTextureSurfaceVirtuals(world).invoke(textureOwner,table,8);
   }else{
    for(let row=0;row<size;row++){
     const delta=deltas.getInt16(deltaOffset,true);deltaOffset+=2;destination=(destination+Math.imul(delta,3))|0;
     fillNativePaletteSpan(pixels,palette(),destination,widths.getUint8(tableIndex+row),color);
    }
   }
   memory.releaseStackStorage(scratch);
  }catch(error){if(Number.isInteger(error?.nativeCode))memory.releaseStackStorage(scratch);throw error;}
 }
 return {draw,registered,hostServices:{drawNativeFilledCircle4657c0:draw}};
}
