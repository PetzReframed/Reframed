import {nativeRuntimeMemoryFor,nativeByteDataView} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews,nativePlainHeapRecord} from './native-actor-storage.js';
import {createNativeCircleTexture} from './native-circle-texture.js';
import {createNativeTextureSurfaceVirtuals} from './native-texture-surface-virtuals.js';
import {fillNativePaletteSpan,copyNativeTextureSpan,nativeColorTableByte} from './native-palette-spans.js';
import {nativeDrawRecordSpan,spanInt,spanByte,spanPointer} from './native-draw-spans.js';

//465a70..465ff1: one edge pixel, on the left for mode0 and right for-2.
//Texture sampling begins at the original row source even with a left edge.
export function createNativeThinCircle(world){
 const fail=n=>{throw new Error(`Native thin circle requires ${n}.`);};
 const call=(name,...args)=>{if(typeof world[name]!=='function')fail(name);const value=world[name].call(world,...args);if(value?.then)fail(`synchronous ${name}`);return value;};
 const bytes=raw=>nativeRuntimeMemoryFor(raw)?.bytes(raw)??(raw instanceof Uint8Array?raw:fail('byte storage'));
 const data=raw=>nativeByteDataView(bytes(raw));
 const record=(raw,length,pointers=[])=>{const h=nativeRuntimeMemoryFor(raw);if(!h)fail('shared storage');const owner=h.owner(raw),offset=h.bytes(raw).byteOffset-owner.byteOffset;return nativePlainHeapRecord(h,owner,offset,length,pointers);};
 const global=(name,service)=>world[name]===undefined?call(service):world[name];
 const map=index=>nativeColorTableByte(data(global('global663388','getNativeBitmapColorMap')),index===255?244:index===0?245:index===8?7:index===9?248:index);
 const virtual=(surface,slot)=>{const s=record(surface,0xa0,[0,0x94]),table=s.field0;if(table?.address===0x5aa34c)return slot===0x10?s.field1c:s.field94;return call('invokeNativeThinCircleVirtual',surface,table,slot);};
 // draw's body over validated spans of the surface (0xac), pen (64, pointer
 // +10) and scratch: the same reads, calls and writes in the same order.
 function drawSpans(surface,pen,heap,raw,scratch,out,S,P,O){
  const virtual=slot=>{const table=spanPointer(S,0);if(table?.address===0x5aa34c)return slot===0x10?spanInt(S,0x1c):spanPointer(S,0x94);return call('invokeNativeThinCircleVirtual',surface,table,slot);};
  try{
   const size=(((spanInt(P,0x28)-spanInt(P,0x20))|0)-1)|0,color=map(spanInt(P,4));raw[0x1c]=color;
   const stride=virtual(0x10);let destination=(Math.imul((spanInt(S,0x18)-spanInt(P,0x24)-spanInt(S,0x10)-size)|0,Math.trunc(stride/3))+spanInt(S,0xc)+spanInt(P,0x20))|0;
   const pixels=bytes(virtual(4));destination=Math.imul(destination,3);
   const product=Math.imul(size-1,size),index=((product-(product>>31))|0)>>1;
   if(world.global663530===undefined)fail('initialized global663530');const widths=data(world.global663530);
   const offset=0x2c+Math.imul(spanInt(P,0xc),12);
   const deltas=data(offset>=0&&offset+12<=S.length?spanPointer(S,offset):record(heap.bytes(surface,offset,12),12,[0]).field0);let deltaOffset=index*2;
   const edge=map(spanInt(P,8));raw[0x10]=edge;const left=spanInt(P,0x1c)===0;
   let paletteOwner,paletteBytes;const palette=()=>{const owner=world.global662cd8;if(owner===undefined||owner!==paletteOwner){paletteBytes=bytes(global('global662cd8','getNativeBitmapDibPalette'));paletteOwner=owner;}return paletteBytes;};
   const paint=(at,value)=>fillNativePaletteSpan(pixels,palette(),at,1,value);
   if(spanPointer(P,0x10)!==null&&spanPointer(P,0x10)!==0){
    const pointer=world.prepareNativeFilledCircleTexture4643d0===undefined?createNativeCircleTexture(world).prepare(surface,pen,size,out):call('prepareNativeFilledCircleTexture4643d0',surface,pen,size,out);
    const texture=bytes(pointer);let delta=deltas.getInt16(deltaOffset,true),source=delta;deltaOffset+=2;destination=(destination+Math.imul(delta,3))|0;
    for(let row=0;row<size;row++){
     if(left)paint(destination,edge);
     const count=widths.getUint8(index+row)-1,shift=spanInt(P,0x14),selective=spanByte(P,0x18)!==0;
     copyNativeTextureSpan(pixels,palette(),destination+(left?3:0),texture,source,count,selective,shift);
     if(!left)paint(destination+Math.max(count,0)*3,edge);
     delta=deltas.getInt16(deltaOffset,true);deltaOffset+=2;destination=(destination+Math.imul(delta,3))|0;source=(source+delta+spanInt(O,0x1c))|0;
    }
    const owner=spanPointer(P,0x10),T=nativeDrawRecordSpan(owner,4),table=T?spanPointer(T,0):record(owner,4,[0]).field0;
    if(world.invokeNativeThinCircleTextureVirtual!==undefined)call('invokeNativeThinCircleTextureVirtual',owner,table,8);
    else if(world.invokeNativeTextureSurfaceVirtual!==undefined)call('invokeNativeTextureSurfaceVirtual',owner,table,8);
    else createNativeTextureSurfaceVirtuals(world).invoke(owner,table,8);
   }else{
    for(let row=0;row<size;row++){
     const delta=deltas.getInt16(deltaOffset,true);deltaOffset+=2;destination=(destination+Math.imul(delta,3))|0;
     if(left)paint(destination,edge);
     const count=widths.getUint8(index+row)-1;
     fillNativePaletteSpan(pixels,palette(),destination+(left?3:0),count,color);
     if(!left)paint(destination+widths.getUint8(index+row)*3-3,edge);
    }
   }
   heap.releaseStackStorage(scratch);
  }catch(error){if(Number.isInteger(error?.nativeCode))heap.releaseStackStorage(scratch);throw error;}
 }
 function draw(surface,pen){
  const heap=nativeRuntimeMemoryFor(surface);if(!heap)fail('shared surface');
  const raw=call('getNativeThinCircleStackBytes',0x30);if(!(raw instanceof Uint8Array)||raw.length!==0x30)fail('actual48-byte automatic storage');
  return registered(surface,pen,heap,raw,heap.registerStackStorage(raw));
 }
 // draw after its automatic bytes are registered; also the checked
 // continuation of the Ballz drawing kernel (native-ballz-draw-kernel.js).
 function registered(surface,pen,heap,raw,scratch){
  const out=createNativeHeapRecordViews(heap,scratch).record(0x1c,4);
  const S=nativeDrawRecordSpan(surface,0xac),P=nativeDrawRecordSpan(pen,64),O=nativeDrawRecordSpan(scratch,0x30);
  if(S&&P&&O)return drawSpans(surface,pen,heap,raw,scratch,out,S,P,O);
  const s=record(surface,0xac),p=record(pen,64,[0x10]);
  try{
   const size=(((p.field28-p.field20)|0)-1)|0,color=map(p.field4);raw[0x1c]=color;
   const stride=virtual(surface,0x10);let destination=(Math.imul((s.field18-p.field24-s.field10-size)|0,Math.trunc(stride/3))+s.fieldc+p.field20)|0;
   const pixels=bytes(virtual(surface,4));destination=Math.imul(destination,3);
   const product=Math.imul(size-1,size),index=((product-(product>>31))|0)>>1;
   if(world.global663530===undefined)fail('initialized global663530');const widths=data(world.global663530);
   const deltas=data(record(heap.bytes(surface,0x2c+Math.imul(p.fieldc,12),12),12,[0]).field0);let deltaOffset=index*2;
   const edge=map(p.field8);raw[0x10]=edge;const left=p.field1c===0;
   // Paint loops make no calls; an unchanged published palette keeps its view.
   let paletteOwner,paletteBytes;const palette=()=>{const owner=world.global662cd8;if(owner===undefined||owner!==paletteOwner){paletteBytes=bytes(global('global662cd8','getNativeBitmapDibPalette'));paletteOwner=owner;}return paletteBytes;};
   const paint=(at,value)=>fillNativePaletteSpan(pixels,palette(),at,1,value);
   if(p.field10!==null&&p.field10!==0){
    const pointer=world.prepareNativeFilledCircleTexture4643d0===undefined?createNativeCircleTexture(world).prepare(surface,pen,size,out):call('prepareNativeFilledCircleTexture4643d0',surface,pen,size,out);
    const texture=bytes(pointer);let delta=deltas.getInt16(deltaOffset,true),source=delta;deltaOffset+=2;destination=(destination+Math.imul(delta,3))|0;
    for(let row=0;row<size;row++){
     if(left)paint(destination,edge);
     const count=widths.getUint8(index+row)-1,shift=p.field14,selective=p.flag18!==0;
     copyNativeTextureSpan(pixels,palette(),destination+(left?3:0),texture,source,count,selective,shift);
     if(!left)paint(destination+Math.max(count,0)*3,edge);
     delta=deltas.getInt16(deltaOffset,true);deltaOffset+=2;destination=(destination+Math.imul(delta,3))|0;source=(source+delta+out.field0)|0;
    }
    const owner=p.field10,table=record(owner,4,[0]).field0;
    if(world.invokeNativeThinCircleTextureVirtual!==undefined)call('invokeNativeThinCircleTextureVirtual',owner,table,8);
    else if(world.invokeNativeTextureSurfaceVirtual!==undefined)call('invokeNativeTextureSurfaceVirtual',owner,table,8);
    else createNativeTextureSurfaceVirtuals(world).invoke(owner,table,8);
   }else{
    for(let row=0;row<size;row++){
     const delta=deltas.getInt16(deltaOffset,true);deltaOffset+=2;destination=(destination+Math.imul(delta,3))|0;
     if(left)paint(destination,edge);
     const count=widths.getUint8(index+row)-1;
     fillNativePaletteSpan(pixels,palette(),destination+(left?3:0),count,color);
     if(!left)paint(destination+widths.getUint8(index+row)*3-3,edge);
    }
   }
   heap.releaseStackStorage(scratch);
  }catch(error){if(Number.isInteger(error?.nativeCode))heap.releaseStackStorage(scratch);throw error;}
 }
 return {draw,registered,hostServices:{drawNativeThinCircle465a70:draw}};
}
