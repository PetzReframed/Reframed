import {nativeRuntimeMemoryFor} from './native-runtime-memory.js';
import {createNativeHeapRecordViews,nativePlainHeapRecord} from './native-actor-storage.js';
import {createNativeCircleTexture} from './native-circle-texture.js';
import {createNativeTextureSurfaceVirtuals} from './native-texture-surface-virtuals.js';

//466000..4668f0, with465770 and4668f0 helpers. The outline1 textured
//branch writes two edge pixels even on a one-pixel row; flat rows overlap.
export function createNativeThickCircle(world){
 const fail=n=>{throw new Error(`Native thick circle requires ${n}.`);};
 const call=(name,...args)=>{if(typeof world[name]!=='function')fail(name);const value=world[name].call(world,...args);if(value?.then)fail(`synchronous ${name}`);return value;};
 const bytes=raw=>nativeRuntimeMemoryFor(raw)?.bytes(raw)??(raw instanceof Uint8Array?raw:fail('byte storage'));
 const data=raw=>{const b=bytes(raw);return new DataView(b.buffer,b.byteOffset,b.length);};
 const record=(raw,length,pointers=[])=>{const h=nativeRuntimeMemoryFor(raw);if(!h)fail('shared storage');const owner=h.owner(raw),offset=h.bytes(raw).byteOffset-owner.byteOffset;return nativePlainHeapRecord(h,owner,offset,length,pointers);};
 const global=(name,service)=>world[name]===undefined?call(service):world[name];
 const map=index=>data(global('global663388','getNativeBitmapColorMap')).getUint8(index===255?244:index===0?245:index===8?7:index===9?248:index);
 const virtual=(surface,slot)=>{const s=record(surface,0xa0,[0,0x94]),table=s.field0;if(table?.address===0x5aa34c)return slot===0x10?s.field1c:s.field94;return call('invokeNativeThickCircleVirtual',surface,table,slot);};
 function draw(surface,pen){
  const heap=nativeRuntimeMemoryFor(surface);if(!heap)fail('shared surface');
  const raw=call('getNativeThickCircleStackBytes',0x4c);if(!(raw instanceof Uint8Array)||raw.length!==0x4c)fail('actual76-byte automatic storage');
  const scratch=heap.registerStackStorage(raw),out=createNativeHeapRecordViews(heap,scratch).record(0x28,4),s=record(surface,0xac),p=record(pen,64,[0x10]);
  const triangle=n=>{const v=Math.imul(n-1,n);return ((v-(v>>31))|0)>>1;};
  try{
   const size=(((p.field28-p.field20)|0)-1)|0,color=map(p.field4);raw[0x28]=color;
   const stride=virtual(surface,0x10);let destination=(Math.imul((s.field18-p.field24-s.field10-size)|0,Math.trunc(stride/3))+p.field20+s.fieldc)|0;
   const pixels=data(virtual(surface,4));destination=Math.imul(destination,3);
   const index=triangle(size);if(world.global663530===undefined)fail('initialized global663530');const widths=data(world.global663530);
   const deltas=data(record(heap.bytes(surface,0x2c+Math.imul(p.fieldc,12),12),12,[0]).field0);let deltaOffset=index*2;
   const edge=map(p.field8);raw[8]=edge;const thickness=(p.field1c-1)|0,double=(thickness*2)|0;
   // Paint loops make no calls; an unchanged published palette keeps its view.
   let paletteOwner,paletteView;const palette=()=>{const owner=world.global662cd8;if(owner===undefined||owner!==paletteOwner){paletteView=data(global('global662cd8','getNativeBitmapDibPalette'));paletteOwner=owner;}return paletteView;};
   function paint(at,value){const colors=palette();for(let channel=0;channel<3;channel++)pixels.setUint8(at+channel,colors.getUint8((value&255)*4+channel));}
   function fill(at,count,value){for(let col=0;col<count;col++)paint(at+col*3,value);}
   const solid=size<=double;
   const textured=!solid&&p.field10!==null&&p.field10!==0;
   let texture=null,source=0;
   if(textured){
    const pointer=world.prepareNativeFilledCircleTexture4643d0===undefined?createNativeCircleTexture(world).prepare(surface,pen,size,out):call('prepareNativeFilledCircleTexture4643d0',surface,pen,size,out);
    texture=data(pointer);const delta=deltas.getInt16(deltaOffset,true);deltaOffset+=2;source=delta;destination=(destination+Math.imul(delta,3))|0;
   }
   let innerIndex=0,innerOffset=0,outerOffset=index,offsets=null;
   if(!solid&&thickness>0){
    innerIndex=triangle((size-double)|0);innerOffset=innerIndex;
    if(world.global663328===undefined)fail('initialized global663328');
    offsets=data(record(heap.bytes(world.global663328,Math.imul(p.fieldc,12),12),12,[0]).field0);
   }
   function textureFill(at,start,count){const selective=p.flag18!==0,shift=p.field14;for(let col=0;col<count;col++){let value=texture.getUint8(start+col);if(selective?value<10:shift!==0)value=(value+shift)&255;paint(at+col*3,value);}}
   for(let row=0;row<size;row++){
    if(!textured){const delta=deltas.getInt16(deltaOffset,true);deltaOffset+=2;destination=(destination+Math.imul(delta,3))|0;}
    if(solid)fill(destination,widths.getUint8(index+row),edge);
    else if(thickness<=0){
     paint(destination,edge);const count=widths.getUint8(index+row)-2;
     if(textured){textureFill(destination+3,source+1,count);paint(destination+3+Math.max(count,0)*3,edge);}
     else{
      fill(destination+3,Math.max(count,0),color);
      const colors=palette();for(let channel=0;channel<3;channel++){const value=colors.getUint8(edge*4+channel),width=widths.getUint8(index+row);pixels.setUint8(destination+width*3-3+channel,value);}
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
 return {draw,hostServices:{drawNativeThickCircle466000:draw}};
}
