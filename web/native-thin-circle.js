import {nativeRuntimeMemoryFor} from './native-runtime-memory.js';
import {createNativeHeapRecordViews,nativePlainHeapRecord} from './native-actor-storage.js';
import {createNativeCircleTexture} from './native-circle-texture.js';
import {createNativeTextureSurfaceVirtuals} from './native-texture-surface-virtuals.js';

//465a70..465ff1: one edge pixel, on the left for mode0 and right for-2.
//Texture sampling begins at the original row source even with a left edge.
export function createNativeThinCircle(world){
 const fail=n=>{throw new Error(`Native thin circle requires ${n}.`);};
 const call=(name,...args)=>{if(typeof world[name]!=='function')fail(name);const value=world[name].call(world,...args);if(value?.then)fail(`synchronous ${name}`);return value;};
 const bytes=raw=>nativeRuntimeMemoryFor(raw)?.bytes(raw)??(raw instanceof Uint8Array?raw:fail('byte storage'));
 const data=raw=>{const b=bytes(raw);return new DataView(b.buffer,b.byteOffset,b.length);};
 const record=(raw,length,pointers=[])=>{const h=nativeRuntimeMemoryFor(raw);if(!h)fail('shared storage');const owner=h.owner(raw),offset=h.bytes(raw).byteOffset-owner.byteOffset;return nativePlainHeapRecord(h,owner,offset,length,pointers);};
 const global=(name,service)=>world[name]===undefined?call(service):world[name];
 const map=index=>data(global('global663388','getNativeBitmapColorMap')).getUint8(index===255?244:index===0?245:index===8?7:index===9?248:index);
 const virtual=(surface,slot)=>{const s=record(surface,0xa0,[0,0x94]),table=s.field0;if(table?.address===0x5aa34c)return slot===0x10?s.field1c:s.field94;return call('invokeNativeThinCircleVirtual',surface,table,slot);};
 function draw(surface,pen){
  const heap=nativeRuntimeMemoryFor(surface);if(!heap)fail('shared surface');
  const raw=call('getNativeThinCircleStackBytes',0x30);if(!(raw instanceof Uint8Array)||raw.length!==0x30)fail('actual48-byte automatic storage');
  const scratch=heap.registerStackStorage(raw),out=createNativeHeapRecordViews(heap,scratch).record(0x1c,4),s=record(surface,0xac),p=record(pen,64,[0x10]);
  try{
   const size=(((p.field28-p.field20)|0)-1)|0,color=map(p.field4);raw[0x1c]=color;
   const stride=virtual(surface,0x10);let destination=(Math.imul((s.field18-p.field24-s.field10-size)|0,Math.trunc(stride/3))+s.fieldc+p.field20)|0;
   const pixels=data(virtual(surface,4));destination=Math.imul(destination,3);
   const product=Math.imul(size-1,size),index=((product-(product>>31))|0)>>1;
   if(world.global663530===undefined)fail('initialized global663530');const widths=data(world.global663530);
   const deltas=data(record(heap.bytes(surface,0x2c+Math.imul(p.fieldc,12),12),12,[0]).field0);let deltaOffset=index*2;
   const edge=map(p.field8);raw[0x10]=edge;const left=p.field1c===0;
   // Paint loops make no calls; an unchanged published palette keeps its view.
   let paletteOwner,paletteView;const palette=()=>{const owner=world.global662cd8;if(owner===undefined||owner!==paletteOwner){paletteView=data(global('global662cd8','getNativeBitmapDibPalette'));paletteOwner=owner;}return paletteView;};
   function paint(at,value){const colors=palette();for(let channel=0;channel<3;channel++)pixels.setUint8(at+channel,colors.getUint8((value&255)*4+channel));}
   if(p.field10!==null&&p.field10!==0){
    const pointer=world.prepareNativeFilledCircleTexture4643d0===undefined?createNativeCircleTexture(world).prepare(surface,pen,size,out):call('prepareNativeFilledCircleTexture4643d0',surface,pen,size,out);
    const texture=data(pointer);let delta=deltas.getInt16(deltaOffset,true),source=delta;deltaOffset+=2;destination=(destination+Math.imul(delta,3))|0;
    for(let row=0;row<size;row++){
     if(left)paint(destination,edge);
     const count=widths.getUint8(index+row)-1,shift=p.field14,selective=p.flag18!==0;
     for(let col=0;col<count;col++){
      let value=texture.getUint8(source+col);if(selective?value<10:shift!==0)value=(value+shift)&255;
      paint(destination+(col+(left?1:0))*3,value);
     }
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
     for(let col=0;col<count;col++)paint(destination+(col+(left?1:0))*3,color);
     if(!left){const colors=palette();for(let channel=0;channel<3;channel++){const value=colors.getUint8(edge*4+channel),width=widths.getUint8(index+row);pixels.setUint8(destination+width*3-3+channel,value);}}
    }
   }
   heap.releaseStackStorage(scratch);
  }catch(error){if(Number.isInteger(error?.nativeCode))heap.releaseStackStorage(scratch);throw error;}
 }
 return {draw,hostServices:{drawNativeThinCircle465a70:draw}};
}
