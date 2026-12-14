import {nativeDrawSurfaceSlot} from './native-draw-spans.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews,nativePlainHeapRecord} from './native-actor-storage.js';
import {createNativeCircleTexture} from './native-circle-texture.js';
import {createNativeTextureSurfaceVirtuals} from './native-texture-surface-virtuals.js';
import {fillNativePaletteSpan,copyNativeTextureSpan,nativeColorTableByte} from './native-palette-spans.js';

//466920..467274. Clips actual child scanlines against a parent pen's inward
//outline, using the shared BYTE widths/offsets and surface WORD row deltas.
//Textured children ignore their own outline and consume a final extra delta.
export function createNativeClippedCircle(world){
 const fail=n=>{throw new Error(`Native clipped circle requires ${n}.`);};
 const call=(name,...args)=>{if(typeof world[name]!=='function')fail(name);const r=world[name](...args);if(r?.then)fail(`synchronous ${name}`);return r;};
 const bytes=raw=>nativeRuntimeMemoryFor(raw)?.bytes(raw)??(raw instanceof Uint8Array?raw:fail('explicit bytes'));
 const data=raw=>{const b=bytes(raw);return new DataView(b.buffer,b.byteOffset,b.length);};
 const record=(raw,length,pointers=[])=>{const heap=nativeRuntimeMemoryFor(raw);if(!heap)fail('shared receiver');const owner=heap.owner(raw),offset=heap.bytes(raw).byteOffset-owner.byteOffset;return nativePlainHeapRecord(heap,owner,offset,length,pointers);};
 const global=(name,service)=>world[name]===undefined?call(service):world[name];
 const mapped=n=>nativeColorTableByte(data(global('global663388','getNativeBitmapColorMap')),n===255?244:n===0?245:n===8?7:n===9?248:n);
 const triangle=n=>{const product=Math.imul(n-1,n);return ((product-(product>>31))|0)>>1;};
 const nil=x=>x===null||x===0;
 const fallback=(surface,table,slot)=>call('invokeNativeClippedCircleVirtual',surface,table,slot);
 const virtual=(surface,slot)=>nativeDrawSurfaceSlot(surface,slot,record,fallback);
 function draw(surface,pen){
  const heap=nativeRuntimeMemoryFor(surface);if(!heap)fail('shared surface');
  const raw=call('getNativeClippedCircleStackBytes',0x60);if(!(raw instanceof Uint8Array)||raw.length!==0x60)fail('actual96-byte automatic storage');
  return registered(surface,pen,heap,raw,heap.registerStackStorage(raw));
 }
 // draw after its automatic bytes are registered; also the checked
 // continuation of the Ballz drawing kernel (native-ballz-draw-kernel.js).
 function registered(surface,pen,heap,raw,stack){
  const out=createNativeHeapRecordViews(heap,stack).record(0x2c,4),s=record(surface,0xac),p=record(pen,64,[0x10,0x3c]);
  try{
   const size=(((p.field28-p.field20)|0)-1)|0,color=mapped(p.field4);raw[0x48]=color;
   function pixelStart(pen,size){const stride=virtual(surface,0x10);return Math.imul((Math.imul((s.field18-pen.field24-s.field10-size)|0,Math.trunc(stride/3))+s.fieldc+pen.field20)|0,3);}
   function wordOffsets(fuzz,size){const vector=record(heap.bytes(surface,0x2c+Math.imul(fuzz,12),12),12,[0]);return {data:data(vector.field0),at:Math.imul(triangle(size),2)};}
   let destination=pixelStart(p,size);const pixelBytes=bytes(virtual(surface,4)),childIndex=triangle(size),widths=data(world.global663530),child=wordOffsets(p.fieldc,size);
   const edge=p.field8<0?color:mapped(p.field8);raw[0x30]=edge;
   const capturedParent=record(p.field3c,64),thickness=(p.field1c-1)|0,parentSize=(((capturedParent.field28-capturedParent.field20)|0)-1)|0;
   out.field0=thickness;
   let parentDestination=pixelStart(capturedParent,parentSize);const parentPixels=bytes(virtual(surface,4));
   if(parentPixels.buffer!==pixelBytes.buffer)fail('comparable surface pixel addresses');parentDestination=(parentDestination+parentPixels.byteOffset-pixelBytes.byteOffset)|0;
   let parentIndex=triangle(parentSize);const parent=wordOffsets(capturedParent.fieldc,parentSize),liveParent=record(p.field3c,64),inset=Math.max(0,(liveParent.field1c-1)|0);
   const left=(liveParent.field20+inset)|0,top=(liveParent.field24+inset)|0,right=(liveParent.field28-inset)|0,bottom=(liveParent.field2c-inset)|0;
   const skip=Math.max(0,(top-p.field24)|0),end=(size-Math.max(0,(p.field2c-bottom)|0))|0;
   if(end<=skip||p.field20>=right||p.field24>=bottom||p.field28<=left||p.field2c<=top){heap.releaseStackStorage(stack);return false;}
   const advance=(liveParent.field2c-p.field2c-end+size)|0;
   for(let i=0;i<advance;i++){parentDestination=(parentDestination+Math.imul(parent.data.getInt16(parent.at,true),3))|0;parent.at+=2;parentIndex++;}
   // Paint loops make no calls; an unchanged published palette keeps its view.
   let paletteOwner,paletteBytes;const palette=()=>{const owner=world.global662cd8;if(owner===undefined||owner!==paletteOwner){paletteBytes=bytes(global('global662cd8','getNativeBitmapDibPalette'));paletteOwner=owner;}return paletteBytes;};
   const fill=(at,count,index)=>fillNativePaletteSpan(pixelBytes,palette(),at,count,index);
   function clippedSpan(width){
    parentDestination=(parentDestination+Math.imul(parent.data.getInt16(parent.at,true),3))|0;
    const offset=(Math.trunc(((parentDestination-destination)|0)/3)+inset)|0,parentWidth=(widths.getUint8(parentIndex)-Math.imul(inset,2))|0;
    return offset>0?{start:offset,count:Math.min((width-offset)|0,parentWidth)}:{start:0,count:Math.min(width,(parentWidth+offset)|0)};
   }
   if(!nil(p.field10)){
    const pointer=world.prepareNativeFilledCircleTexture4643d0===undefined?createNativeCircleTexture(world).prepare(surface,pen,size,out):call('prepareNativeFilledCircleTexture4643d0',surface,pen,size,out);
    const texture=bytes(pointer);let delta=child.data.getInt16(child.at,true);child.at+=2;let source=delta;destination=(destination+Math.imul(delta,3))|0;
    for(let remaining=size,row=0;remaining>skip;remaining--,row++){
     if(remaining<=end){
      const {start,count}=clippedSpan(widths.getUint8(childIndex+row));
      if(count>0){const selective=p.flag18!==0,shift=p.field14;copyNativeTextureSpan(pixelBytes,palette(),destination+start*3,texture,source+start,count,selective,shift);}
      parentIndex++;parent.at+=2;
     }
     delta=child.data.getInt16(child.at,true);child.at+=2;destination=(destination+Math.imul(delta,3))|0;source=(source+delta+out.field0)|0;
    }
    const owner=p.field10,table=record(owner,4,[0]).field0;
    if(world.invokeNativeClippedCircleTextureVirtual!==undefined)call('invokeNativeClippedCircleTextureVirtual',owner,table,8);
    else if(world.invokeNativeTextureSurfaceVirtual!==undefined)call('invokeNativeTextureSurfaceVirtual',owner,table,8);
    else createNativeTextureSurfaceVirtuals(world).invoke(owner,table,8);
   }else{
    const outlined=size>Math.imul(thickness,2)&&p.field1c!==-1;
    let innerIndex=0,innerOffset=0,outerOffset=childIndex,offsets=null;
    if(outlined){innerIndex=triangle((size-Math.imul(thickness,2))|0);innerOffset=innerIndex;offsets=data(record(heap.bytes(world.global663328,Math.imul(p.fieldc,12),12),12,[0]).field0);}
    for(let remaining=size,row=0;remaining>skip;remaining--,row++){
     destination=(destination+Math.imul(child.data.getInt16(child.at,true),3))|0;child.at+=2;
     const innerRow=remaining>thickness&&remaining<=((size-thickness)|0);
     if(remaining<=end){
      const width=widths.getUint8(childIndex+row),span=clippedSpan(width);
      if(span.count>0){
       if(!outlined)fill(destination+span.start*3,span.count,p.field1c===-1?color:edge);
       else if(!innerRow)fill(destination+span.start*3,span.count,edge);
       else{
        const difference=(width-widths.getUint8(innerIndex))|0,candidate=(offsets.getInt8(innerOffset)-offsets.getInt8(outerOffset)+thickness)|0;
        const leftEdge=candidate<1?1:candidate>difference?difference:candidate,rightEdge=(difference-leftEdge)|0;
        let at=destination+span.start*3,count=span.count,offset=span.start,leftRemaining=(leftEdge-offset)|0;
        if(leftRemaining>0){const n=Math.min(count,leftRemaining);fill(at,n,edge);at+=n*3;count-=n;offset=0;}else offset=(offset-leftEdge)|0;
        if(count>0){const middle=(width-rightEdge-leftEdge-offset)|0;if(middle>0){const n=Math.min(count,middle);fill(at,n,color);at+=n*3;count-=n;}if(count>0)fill(at,Math.min(count,rightEdge),edge);}
       }
      }
      parentIndex++;parent.at+=2;
     }
     if(outlined&&innerRow){innerIndex++;innerOffset++;}outerOffset++;
    }
   }
   heap.releaseStackStorage(stack);return true;
  }catch(error){if(Number.isInteger(error?.nativeCode))heap.releaseStackStorage(stack);throw error;}
 }
 return {draw,registered,hostServices:{drawNativeClippedCircle466920:draw}};
}
