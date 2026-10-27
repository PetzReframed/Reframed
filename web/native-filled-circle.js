import {nativeRuntimeMemoryFor} from './native-runtime-memory.js';
import {createNativeHeapRecordViews,nativePlainHeapRecord} from './native-actor-storage.js';
import {createNativeCircleTexture} from './native-circle-texture.js';
import {createNativeTextureSurfaceVirtuals} from './native-texture-surface-virtuals.js';

//4657c0..465a68: actual24-bit fill, including indexed texture sampling.
//Rows use the already-built screen word deltas and global width lookup;
//drawing does not regenerate fuzz or consume any random samples.
export function createNativeFilledCircle(world){
 const fail=n=>{throw new Error(`Native filled circle requires ${n}.`);};
 const call=(name,...args)=>{if(typeof world[name]!=='function')fail(name);const result=world[name].call(world,...args);if(result?.then)fail(`synchronous ${name}`);return result;};
 const bytes=raw=>{const memory=nativeRuntimeMemoryFor(raw);if(memory)return memory.bytes(raw);if(raw instanceof Uint8Array)return raw;fail('explicit byte storage');};
 const data=raw=>{const b=bytes(raw);return new DataView(b.buffer,b.byteOffset,b.length);};
 const nil=x=>x===null||x===0;
 function record(raw,length,pointers=[]){const memory=nativeRuntimeMemoryFor(raw);if(!memory)fail('actual shared receiver');const owner=memory.owner(raw),offset=memory.bytes(raw).byteOffset-owner.byteOffset;return nativePlainHeapRecord(memory,owner,offset,length,pointers);}
 function global(name,service){const value=world[name];return value===undefined?call(service):value;}
 function surfaceVirtual(surface,slot){
  const s=record(surface,0xa0,[0,0x94]),table=s.field0;
  if(table?.address===0x5aa34c){if(slot===0x10)return s.field1c;if(slot===4)return s.field94;}
  return call('invokeNativeFilledCircleVirtual',surface,table,slot);
 }
 function draw(surface,pen){
  const memory=nativeRuntimeMemoryFor(surface);if(!memory)fail('actual shared surface');
  const raw=call('getNativeFilledCircleStackBytes',0x24);if(!(raw instanceof Uint8Array)||raw.length!==0x24)fail('actual36-byte automatic storage');
  const scratch=memory.registerStackStorage(raw),scratchViews=createNativeHeapRecordViews(memory,scratch),outStride=scratchViews.record(0x20,4);
  const s=record(surface,0xac),p=record(pen,0x40,[0x10]);
  try{
   const size=((p.field28-p.field20)|0)-1|0;
   const initial=p.field4,mapped=initial===255?244:initial===0?245:initial===8?7:initial===9?248:initial;
   const color=data(global('global663388','getNativeBitmapColorMap')).getUint8(mapped);
   raw[0x20]=color; //The later texture-stride output reuses this color byte.
   const stride=surfaceVirtual(surface,0x10),height=s.field18,top=p.field24,originY=s.field10;
   let destination=(Math.imul((height-top-originY-size)|0,Math.trunc(stride/3)) + s.fieldc + p.field20)|0;
   const pixels=data(surfaceVirtual(surface,4));destination=Math.imul(destination,3);
   const product=Math.imul((size-1)|0,size),tableIndex=((product-(product>>31))|0)>>1;
   if(world.global663530===undefined)fail('initialized global663530 widths');
   const widths=data(world.global663530),offset=0x2c+Math.imul(p.fieldc,12);
   const deltas=data(record(memory.bytes(surface,offset,12),12,[0]).field0);let deltaOffset=Math.imul(tableIndex,2);
   // Paint loops make no calls; an unchanged published palette keeps its view.
   let paletteOwner,paletteView;const palette=()=>{const owner=world.global662cd8;if(owner===undefined||owner!==paletteOwner){paletteView=data(global('global662cd8','getNativeBitmapDibPalette'));paletteOwner=owner;}return paletteView;};
   function paint(start,count,index){
    const colors=palette();
    for(let i=0;i<count;i++)for(let channel=0;channel<3;channel++)pixels.setUint8(start+i*3+channel,colors.getUint8((index&255)*4+channel));
   }
   if(!nil(p.field10)){
    const texturePointer=world.prepareNativeFilledCircleTexture4643d0===undefined?createNativeCircleTexture(world).prepare(surface,pen,size,outStride):call('prepareNativeFilledCircleTexture4643d0',surface,pen,size,outStride);
    const texture=data(texturePointer);let source=0,delta=deltas.getInt16(deltaOffset,true);deltaOffset+=2;
    source=(source+delta)|0;destination=(destination+Math.imul(delta,3))|0;
    for(let row=0;row<size;row++){
     const count=widths.getUint8(tableIndex+row),selective=p.flag18!==0,shift=p.field14;
     for(let col=0;col<count;col++){
      let index=texture.getUint8(source+col);
      if(selective?index<10:shift!==0)index=(index+shift)&255;
      paint(destination+col*3,1,index);
     }
     //Native consumes the next delta even after its final texture row.
     delta=deltas.getInt16(deltaOffset,true);deltaOffset+=2;destination=(destination+Math.imul(delta,3))|0;
     source=(source+delta+outStride.field0)|0;
    }
    const textureOwner=p.field10,table=record(textureOwner,4,[0]).field0;
    if(world.invokeNativeFilledCircleTextureVirtual!==undefined)call('invokeNativeFilledCircleTextureVirtual',textureOwner,table,8);
    else if(world.invokeNativeTextureSurfaceVirtual!==undefined)call('invokeNativeTextureSurfaceVirtual',textureOwner,table,8);
    else createNativeTextureSurfaceVirtuals(world).invoke(textureOwner,table,8);
   }else{
    for(let row=0;row<size;row++){
     const delta=deltas.getInt16(deltaOffset,true);deltaOffset+=2;destination=(destination+Math.imul(delta,3))|0;
     paint(destination,widths.getUint8(tableIndex+row),color);
    }
   }
   memory.releaseStackStorage(scratch);
  }catch(error){if(Number.isInteger(error?.nativeCode))memory.releaseStackStorage(scratch);throw error;}
 }
 return {draw,hostServices:{drawNativeFilledCircle4657c0:draw}};
}
