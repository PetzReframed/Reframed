import {nativeRuntimeMemoryFor,nativeByteDataView,nativeRuntimeByteDataView} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews,nativePlainHeapRecord} from './native-actor-storage.js';
import {createNativeCircleTexture} from './native-circle-texture.js';
import {createNativeTextureSurfaceVirtuals} from './native-texture-surface-virtuals.js';
import {fillNativePaletteSpan,copyNativeTextureSpan,nativeColorTableByte} from './native-palette-spans.js';
import {nativeDrawRecordSpan,spanInt,spanByte,spanPointer} from './native-draw-spans.js';

//466000..4668f0, with465770 and4668f0 helpers. The outline1 textured
//branch writes two edge pixels even on a one-pixel row; flat rows overlap.
export function createNativeThickCircle(world){
 const fail=n=>{throw new Error(`Native thick circle requires ${n}.`);};
 const call=(name,...args)=>{if(typeof world[name]!=='function')fail(name);const value=world[name].call(world,...args);if(value?.then)fail(`synchronous ${name}`);return value;};
 const bytes=raw=>nativeRuntimeMemoryFor(raw)?.bytes(raw)??(raw instanceof Uint8Array?raw:fail('byte storage'));
 const data=raw=>nativeRuntimeByteDataView(raw)??nativeByteDataView(bytes(raw));
 const record=(raw,length,pointers=[])=>{const h=nativeRuntimeMemoryFor(raw);if(!h)fail('shared storage');const owner=h.owner(raw),offset=h.bytes(raw).byteOffset-owner.byteOffset;return nativePlainHeapRecord(h,owner,offset,length,pointers);};
 const global=(name,service)=>world[name]===undefined?call(service):world[name];
 const map=index=>nativeColorTableByte(data(global('global663388','getNativeBitmapColorMap')),index===255?244:index===0?245:index===8?7:index===9?248:index);
 const virtual=(surface,slot)=>{const s=record(surface,0xa0,[0,0x94]),table=s.field0;if(table?.address===0x5aa34c)return slot===0x10?s.field1c:s.field94;return call('invokeNativeThickCircleVirtual',surface,table,slot);};
 const triangle=n=>{const v=Math.imul(n-1,n);return ((v-(v>>31))|0)>>1;};
 // draw's body over validated spans of the surface (0xac), pen (64, pointer
 // +10) and scratch: the same reads, calls and writes in the same order.
 function drawSpans(surface,pen,heap,raw,scratch,out,S,P,O){
  const virtual=slot=>{const table=spanPointer(S,0);if(table?.address===0x5aa34c)return slot===0x10?spanInt(S,0x1c):spanPointer(S,0x94);return call('invokeNativeThickCircleVirtual',surface,table,slot);};
  const vector=(owner,offset)=>{const G=nativeDrawRecordSpan(owner,0);return G&&G.memory===heap&&offset>=0&&offset+12<=G.length?spanPointer(G,offset):record(heap.bytes(owner,offset,12),12,[0]).field0;};
  try{
   const size=(((spanInt(P,0x28)-spanInt(P,0x20))|0)-1)|0,color=map(spanInt(P,4));raw[0x28]=color;
   const stride=virtual(0x10);let destination=(Math.imul((spanInt(S,0x18)-spanInt(P,0x24)-spanInt(S,0x10)-size)|0,Math.trunc(stride/3))+spanInt(P,0x20)+spanInt(S,0xc))|0;
   const pixels=bytes(virtual(4));destination=Math.imul(destination,3);
   const index=triangle(size);if(world.global663530===undefined)fail('initialized global663530');const widths=data(world.global663530);
   const deltas=data(vector(surface,0x2c+Math.imul(spanInt(P,0xc),12)));let deltaOffset=index*2;
   const edge=map(spanInt(P,8));raw[8]=edge;const thickness=(spanInt(P,0x1c)-1)|0,double=(thickness*2)|0;
   let paletteOwner,paletteBytes;const palette=()=>{const owner=world.global662cd8;if(owner===undefined||owner!==paletteOwner){paletteBytes=bytes(global('global662cd8','getNativeBitmapDibPalette'));paletteOwner=owner;}return paletteBytes;};
   const fill=(at,count,value)=>fillNativePaletteSpan(pixels,palette(),at,count,value),paint=(at,value)=>fill(at,1,value);
   const solid=size<=double;
   const textured=!solid&&spanPointer(P,0x10)!==null&&spanPointer(P,0x10)!==0;
   let texture=null,source=0;
   if(textured){
    const pointer=world.prepareNativeFilledCircleTexture4643d0===undefined?createNativeCircleTexture(world).prepare(surface,pen,size,out):call('prepareNativeFilledCircleTexture4643d0',surface,pen,size,out);
    texture=bytes(pointer);const delta=deltas.getInt16(deltaOffset,true);deltaOffset+=2;source=delta;destination=(destination+Math.imul(delta,3))|0;
   }
   let innerIndex=0,innerOffset=0,outerOffset=index,offsets=null;
   if(!solid&&thickness>0){
    innerIndex=triangle((size-double)|0);innerOffset=innerIndex;
    if(world.global663328===undefined)fail('initialized global663328');
    offsets=data(vector(world.global663328,Math.imul(spanInt(P,0xc),12)));
   }
   function textureFill(at,start,count){const selective=spanByte(P,0x18)!==0,shift=spanInt(P,0x14);copyNativeTextureSpan(pixels,palette(),at,texture,start,count,selective,shift);}
   for(let row=0;row<size;row++){
    if(!textured){const delta=deltas.getInt16(deltaOffset,true);deltaOffset+=2;destination=(destination+Math.imul(delta,3))|0;}
    if(solid)fill(destination,widths.getUint8(index+row),edge);
    else if(thickness<=0){
     paint(destination,edge);const count=widths.getUint8(index+row)-2;
     if(textured){textureFill(destination+3,source+1,count);paint(destination+3+Math.max(count,0)*3,edge);}
     else{
      fill(destination+3,Math.max(count,0),color);
      paint(destination+widths.getUint8(index+row)*3-3,edge);
     }
    }else{
     const width=widths.getUint8(index+row);
     if(row<thickness||row>=size-thickness)fill(destination,width,edge);
     else{
      const difference=(width-widths.getUint8(innerIndex))|0,candidate=(offsets.getInt8(innerOffset)-offsets.getInt8(outerOffset)+thickness)|0;
      const left=candidate<1?1:candidate>difference?difference:candidate,right=(difference-left)|0;
      fill(destination,left,edge);
      const count=widths.getUint8(innerIndex);
      if(textured)textureFill(destination+left*3,source+left,count);else fill(destination+left*3,count,color);
      fill(destination+(width-right)*3,right,edge);innerIndex++;innerOffset++;
     }
     outerOffset++;
    }
    if(textured){const delta=deltas.getInt16(deltaOffset,true);deltaOffset+=2;destination=(destination+Math.imul(delta,3))|0;source=(source+delta+spanInt(O,0x28))|0;}
   }
   if(textured){const owner=spanPointer(P,0x10),T=nativeDrawRecordSpan(owner,4),table=T?spanPointer(T,0):record(owner,4,[0]).field0;
    if(world.invokeNativeThickCircleTextureVirtual!==undefined)call('invokeNativeThickCircleTextureVirtual',owner,table,8);
    else if(world.invokeNativeTextureSurfaceVirtual!==undefined)call('invokeNativeTextureSurfaceVirtual',owner,table,8);
    else createNativeTextureSurfaceVirtuals(world).invoke(owner,table,8);
   }
   heap.releaseStackStorage(scratch);
  }catch(error){if(Number.isInteger(error?.nativeCode))heap.releaseStackStorage(scratch);throw error;}
 }
 function draw(surface,pen){
  const heap=nativeRuntimeMemoryFor(surface);if(!heap)fail('shared surface');
  const raw=call('getNativeThickCircleStackBytes',0x4c);if(!(raw instanceof Uint8Array)||raw.length!==0x4c)fail('actual76-byte automatic storage');
  return registered(surface,pen,heap,raw,heap.registerStackStorage(raw));
 }
 // draw after its automatic bytes are registered; also the checked
 // continuation of the Ballz drawing kernel (native-ballz-draw-kernel.js).
 function registered(surface,pen,heap,raw,scratch){
  const out=createNativeHeapRecordViews(heap,scratch).record(0x28,4);
  const S=nativeDrawRecordSpan(surface,0xac),P=nativeDrawRecordSpan(pen,64),O=nativeDrawRecordSpan(scratch,0x4c);
  if(S&&P&&O)return drawSpans(surface,pen,heap,raw,scratch,out,S,P,O);
  const s=record(surface,0xac),p=record(pen,64,[0x10]);
  try{
   const size=(((p.field28-p.field20)|0)-1)|0,color=map(p.field4);raw[0x28]=color;
   const stride=virtual(surface,0x10);let destination=(Math.imul((s.field18-p.field24-s.field10-size)|0,Math.trunc(stride/3))+p.field20+s.fieldc)|0;
   const pixels=bytes(virtual(surface,4));destination=Math.imul(destination,3);
   const index=triangle(size);if(world.global663530===undefined)fail('initialized global663530');const widths=data(world.global663530);
   const deltas=data(record(heap.bytes(surface,0x2c+Math.imul(p.fieldc,12),12),12,[0]).field0);let deltaOffset=index*2;
   const edge=map(p.field8);raw[8]=edge;const thickness=(p.field1c-1)|0,double=(thickness*2)|0;
   // Paint loops make no calls; an unchanged published palette keeps its view.
   let paletteOwner,paletteBytes;const palette=()=>{const owner=world.global662cd8;if(owner===undefined||owner!==paletteOwner){paletteBytes=bytes(global('global662cd8','getNativeBitmapDibPalette'));paletteOwner=owner;}return paletteBytes;};
   const fill=(at,count,value)=>fillNativePaletteSpan(pixels,palette(),at,count,value),paint=(at,value)=>fill(at,1,value);
   const solid=size<=double;
   const textured=!solid&&p.field10!==null&&p.field10!==0;
   let texture=null,source=0;
   if(textured){
    const pointer=world.prepareNativeFilledCircleTexture4643d0===undefined?createNativeCircleTexture(world).prepare(surface,pen,size,out):call('prepareNativeFilledCircleTexture4643d0',surface,pen,size,out);
    texture=bytes(pointer);const delta=deltas.getInt16(deltaOffset,true);deltaOffset+=2;source=delta;destination=(destination+Math.imul(delta,3))|0;
   }
   let innerIndex=0,innerOffset=0,outerOffset=index,offsets=null;
   if(!solid&&thickness>0){
    innerIndex=triangle((size-double)|0);innerOffset=innerIndex;
    if(world.global663328===undefined)fail('initialized global663328');
    offsets=data(record(heap.bytes(world.global663328,Math.imul(p.fieldc,12),12),12,[0]).field0);
   }
   function textureFill(at,start,count){const selective=p.flag18!==0,shift=p.field14;copyNativeTextureSpan(pixels,palette(),at,texture,start,count,selective,shift);}
   for(let row=0;row<size;row++){
    if(!textured){const delta=deltas.getInt16(deltaOffset,true);deltaOffset+=2;destination=(destination+Math.imul(delta,3))|0;}
    if(solid)fill(destination,widths.getUint8(index+row),edge);
    else if(thickness<=0){
     paint(destination,edge);const count=widths.getUint8(index+row)-2;
     if(textured){textureFill(destination+3,source+1,count);paint(destination+3+Math.max(count,0)*3,edge);}
     else{
      fill(destination+3,Math.max(count,0),color);
      paint(destination+widths.getUint8(index+row)*3-3,edge);
     }
    }else{
     const width=widths.getUint8(index+row);
     if(row<thickness||row>=size-thickness)fill(destination,width,edge);
     else{
      const difference=(width-widths.getUint8(innerIndex))|0,candidate=(offsets.getInt8(innerOffset)-offsets.getInt8(outerOffset)+thickness)|0;
      const left=candidate<1?1:candidate>difference?difference:candidate,right=(difference-left)|0;
      fill(destination,left,edge);
      const count=widths.getUint8(innerIndex);
      if(textured)textureFill(destination+left*3,source+left,count);else fill(destination+left*3,count,color);
      fill(destination+(width-right)*3,right,edge);innerIndex++;innerOffset++;
     }
     outerOffset++;
    }
    if(textured){const delta=deltas.getInt16(deltaOffset,true);deltaOffset+=2;destination=(destination+Math.imul(delta,3))|0;source=(source+delta+out.field0)|0;}
   }
   if(textured){const owner=p.field10,table=record(owner,4,[0]).field0;
    if(world.invokeNativeThickCircleTextureVirtual!==undefined)call('invokeNativeThickCircleTextureVirtual',owner,table,8);
    else if(world.invokeNativeTextureSurfaceVirtual!==undefined)call('invokeNativeTextureSurfaceVirtual',owner,table,8);
    else createNativeTextureSurfaceVirtuals(world).invoke(owner,table,8);
   }
   heap.releaseStackStorage(scratch);
  }catch(error){if(Number.isInteger(error?.nativeCode))heap.releaseStackStorage(scratch);throw error;}
 }
 return {draw,registered,hostServices:{drawNativeThickCircle466000:draw}};
}
