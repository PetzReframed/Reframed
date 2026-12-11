// Pre-optimization rasterizers, kept verbatim (only imports merged) as the
// differential reference for tests/petz/native-ballz-raster-differential.test.mjs.
// They write every pixel channel through checked DataView accessors. Their
// colour table reads are the current ones (nativeColorTableByte), which read
// the original's bytes for an index outside 0..255.
import {nativeSignedRound,nativeSignedRound as round} from '../../web/petz/color-state.js';
import {nativeColorTableByte} from '../../web/petz/native-palette-spans.js';
import {createNativeHeapRecordViews,nativePlainHeapRecord} from '../../web/petz/native-actor-storage.js';
import {createNativeLineScanlines} from '../../web/petz/native-line-scanlines.js';
import {nativeByteDataView,nativeRuntimeMemoryFor} from '../../web/shared/native-runtime-memory.js';
import {createNativeTextureSurfaceVirtuals} from '../../web/petz/native-texture-surface-virtuals.js';

// ---- web/petz/native-circle-texture.js
//4643d0..4645c5: locks the captured texture, centers the sampling window,
//wraps against its live repeat periods and rewrites both accumulated angles
//when either axis wraps. The caller owns the later texture+8 release.
// Private layout adapters only; native values and pointer targets stay live.
// Exact owner identity separates replacement allocations and automatic frames.
const recordAdapters=new WeakMap();
export function createReferenceNativeCircleTexture(world){
 const fail=n=>{throw new Error(`Native circle texture requires ${n}.`);};
 const call=(name,...args)=>{if(typeof world[name]!=='function')fail(name);const r=world[name](...args);if(r?.then)fail(`synchronous ${name}`);return r;};
 const record=(raw,length,pointers=[])=>{const memory=nativeRuntimeMemoryFor(raw);if(!memory)fail('actual shared storage');const owner=memory.owner(raw),offset=memory.bytes(raw).byteOffset-owner.byteOffset;let cache=recordAdapters.get(owner);if(!cache){cache=new Map();recordAdapters.set(owner,cache);}const layout=`${offset}:${length}:${pointers.join(',')}`;let adapter=cache.get(layout);if(!adapter){const views=createNativeHeapRecordViews(memory,owner);for(const p of pointers)views.pointers.add(offset+p);adapter=views.record(offset,length);cache.set(layout,adapter);}return adapter;};
 const half=n=>((n-(n>>31))|0)>>1;
 const textures=createNativeTextureSurfaceVirtuals(world);
 const textureVirtual=(texture,slot,...args)=>world.invokeNativeTextureSurfaceVirtual===undefined?textures.invoke(texture,record(texture,4,[0]).field0,slot,...args):call('invokeNativeTextureSurfaceVirtual',texture,record(texture,4,[0]).field0,slot,...args);
 function prepare(surface,pen,size,outStride){
  const memory=nativeRuntimeMemoryFor(surface);if(!memory)fail('shared surface');
  const raw=call('getNativeCircleTextureStackBytes',0x24);if(!(raw instanceof Uint8Array)||raw.length!==0x24)fail('actual36-byte automatic storage');
  const stack=memory.registerStackStorage(raw),views=createNativeHeapRecordViews(memory,stack),output=views.record(0x14,16);
  try{
   const p=record(pen,64,[0x10,0x30]),texture=p.field10,buffer=textureVirtual(texture,4),s=record(surface,0x20,[0]);
   const stride=s.field0?.address===0x5aa34c?s.field1c:call('invokeNativeCircleTextureSurfaceVirtual',surface,s.field0,0x10);
   outStride.field0=(textureVirtual(texture,0x10)-Math.trunc(stride/3))|0;
   const extent=(p.fieldc+size)|0;
   const bounds=()=>record(textureVirtual(texture,0xc,output),16);
   let r=bounds(),x=half(((r.field8-r.field0)|0)-extent|0);r=bounds();
   let y=half(((r.fieldc-r.field4)|0)-extent|0);
   const anglePointer=p.field30;
   if(anglePointer!==null&&anglePointer!==0){
    const angles=record(anglePointer,8);
    if(angles.field0!==0||angles.field4!==0){
     const centerX=x,centerY=y,dx=Math.trunc(Math.imul(angles.field0,extent)/128),dy=Math.trunc(Math.imul(angles.field4,extent)/128);
     x=(x+dx)|0;y=(y+dy)|0;
     const period=offset=>{const owner=record(texture,0x138,[0x134]).field134;return record(owner,0x184)[`field${offset.toString(16)}`];};
     if(x<0){const step=period(0x17c);if(step<=0)fail('positive horizontal repeat period');do{x=(x+step)|0;}while(x<0);}
     r=bounds();while(((x+extent)|0)>((r.field8-r.field0)|0)){const step=period(0x17c);if(step<=0)fail('positive horizontal repeat period');x=(x-step)|0;r=bounds();}
     if(y<0){const step=period(0x180);if(step<=0)fail('positive vertical repeat period');do{y=(y+step)|0;}while(y<0);}
     r=bounds();while(((y+extent)|0)>((r.fieldc-r.field4)|0)){const step=period(0x180);if(step<=0)fail('positive vertical repeat period');y=(y-step)|0;r=bounds();}
     if(x!==((centerX+dx)|0)||y!==((centerY+dy)|0)){
      const liveAngles=record(p.field30,8);liveAngles.field0=Math.trunc((((x-centerX)|0)<<7)/extent)|0;liveAngles.field4=Math.trunc((((y-centerY)|0)<<7)/extent)|0;
     }
    }
   }
   const offset=(Math.imul(textureVirtual(texture,0x10),y)+x)|0;
   const owner=nativeRuntimeMemoryFor(buffer);if(!owner)fail('actual texture pixels');
   const result=owner.bytes(buffer,offset);memory.releaseStackStorage(stack);return result;
  }catch(error){if(Number.isInteger(error?.nativeCode))memory.releaseStackStorage(stack);throw error;}
 }
 return {prepare,hostServices:{prepareNativeFilledCircleTexture4643d0:prepare}};
}

// ---- web/petz/native-filled-circle.js
//4657c0..465a68: actual24-bit fill, including indexed texture sampling.
//Rows use the already-built screen word deltas and global width lookup;
//drawing does not regenerate fuzz or consume any random samples.
export function createReferenceNativeFilledCircle(world){
 const fail=n=>{throw new Error(`Native filled circle requires ${n}.`);};
 const call=(name,...args)=>{if(typeof world[name]!=='function')fail(name);const result=world[name].call(world,...args);if(result?.then)fail(`synchronous ${name}`);return result;};
 const bytes=raw=>{const memory=nativeRuntimeMemoryFor(raw);if(memory)return memory.bytes(raw);if(raw instanceof Uint8Array)return raw;fail('explicit byte storage');};
 const data=raw=>nativeByteDataView(bytes(raw));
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
   const color=nativeColorTableByte(data(global('global663388','getNativeBitmapColorMap')),mapped);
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
    const texturePointer=world.prepareNativeFilledCircleTexture4643d0===undefined?createReferenceNativeCircleTexture(world).prepare(surface,pen,size,outStride):call('prepareNativeFilledCircleTexture4643d0',surface,pen,size,outStride);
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

// ---- web/petz/native-thin-circle.js
//465a70..465ff1: one edge pixel, on the left for mode0 and right for-2.
//Texture sampling begins at the original row source even with a left edge.
export function createReferenceNativeThinCircle(world){
 const fail=n=>{throw new Error(`Native thin circle requires ${n}.`);};
 const call=(name,...args)=>{if(typeof world[name]!=='function')fail(name);const value=world[name].call(world,...args);if(value?.then)fail(`synchronous ${name}`);return value;};
 const bytes=raw=>nativeRuntimeMemoryFor(raw)?.bytes(raw)??(raw instanceof Uint8Array?raw:fail('byte storage'));
 const data=raw=>nativeByteDataView(bytes(raw));
 const record=(raw,length,pointers=[])=>{const h=nativeRuntimeMemoryFor(raw);if(!h)fail('shared storage');const owner=h.owner(raw),offset=h.bytes(raw).byteOffset-owner.byteOffset;return nativePlainHeapRecord(h,owner,offset,length,pointers);};
 const global=(name,service)=>world[name]===undefined?call(service):world[name];
 const map=index=>nativeColorTableByte(data(global('global663388','getNativeBitmapColorMap')),index===255?244:index===0?245:index===8?7:index===9?248:index);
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
    const pointer=world.prepareNativeFilledCircleTexture4643d0===undefined?createReferenceNativeCircleTexture(world).prepare(surface,pen,size,out):call('prepareNativeFilledCircleTexture4643d0',surface,pen,size,out);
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

// ---- web/petz/native-thick-circle.js
//466000..4668f0, with465770 and4668f0 helpers. The outline1 textured
//branch writes two edge pixels even on a one-pixel row; flat rows overlap.
export function createReferenceNativeThickCircle(world){
 const fail=n=>{throw new Error(`Native thick circle requires ${n}.`);};
 const call=(name,...args)=>{if(typeof world[name]!=='function')fail(name);const value=world[name].call(world,...args);if(value?.then)fail(`synchronous ${name}`);return value;};
 const bytes=raw=>nativeRuntimeMemoryFor(raw)?.bytes(raw)??(raw instanceof Uint8Array?raw:fail('byte storage'));
 const data=raw=>nativeByteDataView(bytes(raw));
 const record=(raw,length,pointers=[])=>{const h=nativeRuntimeMemoryFor(raw);if(!h)fail('shared storage');const owner=h.owner(raw),offset=h.bytes(raw).byteOffset-owner.byteOffset;return nativePlainHeapRecord(h,owner,offset,length,pointers);};
 const global=(name,service)=>world[name]===undefined?call(service):world[name];
 const map=index=>nativeColorTableByte(data(global('global663388','getNativeBitmapColorMap')),index===255?244:index===0?245:index===8?7:index===9?248:index);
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
    const pointer=world.prepareNativeFilledCircleTexture4643d0===undefined?createReferenceNativeCircleTexture(world).prepare(surface,pen,size,out):call('prepareNativeFilledCircleTexture4643d0',surface,pen,size,out);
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

// ---- web/petz/native-clipped-circle.js
//466920..467274. Clips actual child scanlines against a parent pen's inward
//outline, using the shared BYTE widths/offsets and surface WORD row deltas.
//Textured children ignore their own outline and consume a final extra delta.
export function createReferenceNativeClippedCircle(world){
 const fail=n=>{throw new Error(`Native clipped circle requires ${n}.`);};
 const call=(name,...args)=>{if(typeof world[name]!=='function')fail(name);const r=world[name](...args);if(r?.then)fail(`synchronous ${name}`);return r;};
 const bytes=raw=>nativeRuntimeMemoryFor(raw)?.bytes(raw)??(raw instanceof Uint8Array?raw:fail('explicit bytes'));
 const data=raw=>{const b=bytes(raw);return new DataView(b.buffer,b.byteOffset,b.length);};
 const record=(raw,length,pointers=[])=>{const heap=nativeRuntimeMemoryFor(raw);if(!heap)fail('shared receiver');const owner=heap.owner(raw),offset=heap.bytes(raw).byteOffset-owner.byteOffset;return nativePlainHeapRecord(heap,owner,offset,length,pointers);};
 const global=(name,service)=>world[name]===undefined?call(service):world[name];
 const mapped=n=>nativeColorTableByte(data(global('global663388','getNativeBitmapColorMap')),n===255?244:n===0?245:n===8?7:n===9?248:n);
 const triangle=n=>{const product=Math.imul(n-1,n);return ((product-(product>>31))|0)>>1;};
 const nil=x=>x===null||x===0;
 function virtual(surface,slot){const s=record(surface,0xa0,[0,0x94]),table=s.field0;if(table?.address===0x5aa34c)return slot===0x10?s.field1c:s.field94;return call('invokeNativeClippedCircleVirtual',surface,table,slot);}
 function draw(surface,pen){
  const heap=nativeRuntimeMemoryFor(surface);if(!heap)fail('shared surface');
  const raw=call('getNativeClippedCircleStackBytes',0x60);if(!(raw instanceof Uint8Array)||raw.length!==0x60)fail('actual96-byte automatic storage');
  const stack=heap.registerStackStorage(raw),out=createNativeHeapRecordViews(heap,stack).record(0x2c,4),s=record(surface,0xac),p=record(pen,64,[0x10,0x3c]);
  try{
   const size=(((p.field28-p.field20)|0)-1)|0,color=mapped(p.field4);raw[0x48]=color;
   function pixelStart(pen,size){const stride=virtual(surface,0x10);return Math.imul((Math.imul((s.field18-pen.field24-s.field10-size)|0,Math.trunc(stride/3))+s.fieldc+pen.field20)|0,3);}
   function wordOffsets(fuzz,size){const vector=record(heap.bytes(surface,0x2c+Math.imul(fuzz,12),12),12,[0]);return {data:data(vector.field0),at:Math.imul(triangle(size),2)};}
   let destination=pixelStart(p,size);const pixelBytes=bytes(virtual(surface,4)),pixels=data(pixelBytes),childIndex=triangle(size),widths=data(world.global663530),child=wordOffsets(p.fieldc,size);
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
   let paletteOwner,paletteView;const palette=()=>{const owner=world.global662cd8;if(owner===undefined||owner!==paletteOwner){paletteView=data(global('global662cd8','getNativeBitmapDibPalette'));paletteOwner=owner;}return paletteView;};
   const paint=(at,index)=>{const colors=palette();for(let c=0;c<3;c++)pixels.setUint8(at+c,colors.getUint8((index&255)*4+c));};
   const fill=(at,count,index)=>{for(let x=0;x<count;x++)paint(at+x*3,index);};
   function clippedSpan(width){
    parentDestination=(parentDestination+Math.imul(parent.data.getInt16(parent.at,true),3))|0;
    const offset=(Math.trunc(((parentDestination-destination)|0)/3)+inset)|0,parentWidth=(widths.getUint8(parentIndex)-Math.imul(inset,2))|0;
    return offset>0?{start:offset,count:Math.min((width-offset)|0,parentWidth)}:{start:0,count:Math.min(width,(parentWidth+offset)|0)};
   }
   if(!nil(p.field10)){
    const pointer=world.prepareNativeFilledCircleTexture4643d0===undefined?createReferenceNativeCircleTexture(world).prepare(surface,pen,size,out):call('prepareNativeFilledCircleTexture4643d0',surface,pen,size,out);
    const texture=data(pointer);let delta=child.data.getInt16(child.at,true);child.at+=2;let source=delta;destination=(destination+Math.imul(delta,3))|0;
    for(let remaining=size,row=0;remaining>skip;remaining--,row++){
     if(remaining<=end){
      const {start,count}=clippedSpan(widths.getUint8(childIndex+row));
      if(count>0){const selective=p.flag18!==0,shift=p.field14;for(let x=0;x<count;x++){let value=texture.getUint8(source+start+x);if(selective?value<10:shift!==0)value=(value+shift)&255;paint(destination+(start+x)*3,value);}}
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
 return {draw,hostServices:{drawNativeClippedCircle466920:draw}};
}

// ---- web/petz/native-rotated-circle.js
//4651e0..465762, 1410 bytes. Flat BGR pixels only: this material never
//locks pen.texture. Circle widths/deltas are borrowed from screen initialization.
//4672c0 initializes6655f8 from the double6.283185307179586 at5aa340.
export function createReferenceNativeRotatedCircle(world){
 const fail=n=>{throw new Error(`Native rotated circle requires ${n}.`);};
 const call=(n,...args)=>{if(typeof world[n]!=='function')fail(n);const r=world[n].call(world,...args);if(r?.then)fail(`synchronous ${n}`);return r;};
 const data=p=>{const b=nativeRuntimeMemoryFor(p)?.bytes(p)??p;if(!(b instanceof Uint8Array))fail('byte storage');return new DataView(b.buffer,b.byteOffset,b.length);};
 const record=(p,n,pointers=[])=>{const h=nativeRuntimeMemoryFor(p);if(!h)fail('shared storage');const owner=h.owner(p),offset=h.bytes(p).byteOffset-owner.byteOffset,v=createNativeHeapRecordViews(h,owner);for(const x of pointers)v.pointers.add(offset+x);return v.record(offset,n);};
 const global=(n,service)=>world[n]===undefined?call(service):world[n];
 const virtual=(p,slot)=>{const s=record(p,0xa0,[0,0x94]),table=s.field0;if(table?.address===0x5aa34c)return slot===0x10?s.field1c:s.field94;return call('invokeNativeRotatedCircleVirtual',p,table,slot);};
 const angle=n=>{n|=0;if(n< -128)n=(n+((((127-n)|0)>>>8)<<8))|0;if(n>128)n=(n+(-(((n+127)|0)>>>8)<<8))|0;return n;};
 const round=n=>{if(!Number.isFinite(n)||n< -2147483648||n>2147483647)fail('finite native signed rounding');return n<0?-Math.floor(-n+.5):Math.floor(n+.5);};
 function draw(surface,pen){
  const heap=nativeRuntimeMemoryFor(surface),s=record(surface,0xac),p=record(pen,64);
  const size=(((p.field28-p.field20)|0)-1)|0,initial=p.field4,mapped=initial===255?244:initial===0?245:initial===8?7:initial===9?248:initial;
  const color=nativeColorTableByte(data(global('global663388','getNativeBitmapColorMap')),mapped);
  const firstStride=virtual(surface,0x10);
  let rowBase=Math.imul((Math.imul((s.field18-p.field24-s.field10-size)|0,Math.trunc(firstStride/3))+s.fieldc+p.field20)|0,3);
  const pixels=data(virtual(surface,4));let destination=rowBase;
  const product=Math.imul(size-1,size),index=((product-(product>>31))|0)>>1;
  const widths=data(global('global663530','getNativeCircleWidths'));
  const deltas=data(record(heap.bytes(surface,0x2c+Math.imul(p.fieldc,12),12),12,[0]).field0);
  const stride=virtual(surface,0x10),height=(p.field38-1)|0;
  if(height<1)return false;
  const rotation=p.field34,magnitude=Math.abs(rotation);let row=0;
  function advance(){destination=(destination+Math.imul(deltas.getInt16((index+row)*2,true),3))|0;}
  function fill(at,count){if(count<=0)return;const palette=data(global('global662cd8','getNativeBitmapDibPalette'));for(let x=0;x<count;x++)for(let c=0;c<3;c++)pixels.setUint8(at+x*3+c,palette.getUint8(color*4+c));}
  if(magnitude<3||height>=size){for(;row<height;row++){advance();fill(destination,widths.getUint8(index+row));}return true;}
  if(magnitude>125){for(;row<size-height;row++)advance();for(;row<size;row++){advance();fill(destination,widths.getUint8(index+row));}return true;}
  const radians=angle((rotation+64)|0)*(world.global6655f8??6.283185307179586)*.00390625,slope=-Math.tan(radians),center=size*.5,distance=center-height;
  let intersection=center-Math.cos(radians)*distance+(Math.sin(radians)*distance-center)*slope;
  for(;row<size;row++){
   advance();const cut=round(intersection),width=widths.getUint8(index+row);
   if(rotation>0&&rotation<=128){
    if(cut<=size){if(cut<0)fill(destination,width);else{const cutPointer=(rowBase+Math.imul(cut,3))|0;if((cutPointer>>>0)>(destination>>>0))fill(cutPointer,(width-Math.trunc(((cutPointer-destination)|0)/3))|0);else fill(destination,width);}}
   }else if(cut>=0){
    if(cut>size)fill(destination,width);else fill(destination,Math.min(width,(cut-Math.trunc(((destination-rowBase)|0)/3))|0));
   }
   rowBase=(rowBase+stride)|0;intersection+=slope;
  }
  return true;
 }
 return {draw,hostServices:{drawNativeRotatedCircle4651e0:draw}};
}

// ---- web/petz/native-surface-line.js
//4684a0..469261: four-corner clipped24-bit line fill, texture rows and outlines.
//Known surface storage is live; texture calls retain the captured native table.
export function createReferenceNativeSurfaceLine(world){
 const fail=n=>{throw new Error(`Native surface line requires ${n}.`);};
 const call=(n,...a)=>{if(typeof world[n]!=='function')fail(n);const r=world[n].call(world,...a);if(r?.then)fail(`synchronous ${n}`);return r;};
 const bytes=p=>{const m=nativeRuntimeMemoryFor(p);if(m)return m.bytes(p);if(p instanceof Uint8Array)return p;fail('explicit byte storage');};
 const data=p=>nativeByteDataView(bytes(p));
 const record=(p,n,pointers=[])=>{const m=nativeRuntimeMemoryFor(p);if(!m)fail('shared receiver');const owner=m.owner(p),offset=m.bytes(p).byteOffset-m.bytes(owner).byteOffset;return nativePlainHeapRecord(m,owner,offset,n,pointers);};
 const nil=p=>p===null||p===0;
 function virtual(receiver,slot,...args){const s=record(receiver,0xa0,[0,0x94]),table=s.field0;
  if(table?.address===0x5aa34c){if(slot===0x10)return s.field1c;if(slot===4)return s.field94;if(slot===8)return;if(slot===0xc){const out=args[0];out.field0=0;out.field4=0;out.field8=s.field14;out.fieldc=s.field18;return out;}}
  if(table?.address===0x5ab550)return world.invokeNativeTextureSurfaceVirtual===undefined?createNativeTextureSurfaceVirtuals(world).invoke(receiver,table,slot,...args):call('invokeNativeTextureSurfaceVirtual',receiver,table,slot,...args);
  return call('invokeNativeSurfaceLineVirtual',receiver,table,slot,...args);
 }
 const scan=createNativeLineScanlines(world),global=(name,service)=>world[name]===undefined?call(service):world[name];
 const mapColor=color=>{const index=color===255?244:color===0?245:color===8?7:color===9?248:color;return nativeColorTableByte(data(global('global663388','getNativeBitmapColorMap')),index);};
 function draw(surface,pen){
  const memory=nativeRuntimeMemoryFor(surface);if(!memory)fail('shared surface');const raw=call('getNativeSurfaceLineStackBytes',0x94);if(!(raw instanceof Uint8Array)||raw.length!==0x94)fail('explicit148-byte stack');
  const stack=memory.registerStackStorage(raw),views=createNativeHeapRecordViews(memory,stack),polygon=views.record(0x34,0x34),out=views.record(0x74,16),out2=views.record(0x84,16),s=record(surface,0x1c),p=record(pen,0x3c,[0x10]);
  const finish=()=>memory.releaseStackStorage(stack);
  p.fieldc=Math.max(0,Math.min(7,p.fieldc));
  polygon.field0=p.field1c;polygon.field8=p.field1c;polygon.field4=p.field20;polygon.fieldc=p.field20;polygon.field10=p.field24;polygon.field18=p.field24;polygon.field14=p.field28;polygon.field1c=p.field28;
  polygon.field20=0;polygon.field24=0;polygon.field28=0;polygon.field2c=0;polygon.field30=p.fieldc;
  const dx=(p.field1c-p.field24)|0,dy=(p.field28-p.field20)|0,length=2*Math.sqrt((Math.imul(dx,dx)+Math.imul(dy,dy))|0);
  const ax=nativeSignedRound(Math.imul((p.field2c-1)|0,dx)/length),ay=nativeSignedRound(Math.imul((p.field2c-1)|0,dy)/length);
  polygon.field0=(polygon.field0-ay)|0;polygon.field4=(polygon.field4-ax)|0;polygon.field8=(polygon.field8+ay)|0;polygon.fieldc=(polygon.fieldc+ax)|0;
  const bx=nativeSignedRound(Math.imul((p.field30-1)|0,dx)/length),by=nativeSignedRound(Math.imul((p.field30-1)|0,dy)/length);
  polygon.field10=(polygon.field10+by)|0;polygon.field14=(polygon.field14+bx)|0;polygon.field18=(polygon.field18-by)|0;polygon.field1c=(polygon.field1c-bx)|0;
  const width=(s.field14-s.fieldc)|0,left=(Math.trunc(p.fieldc/2)-s.fieldc)|0,bottom=(s.field18-s.field10-1)|0,top=(-s.field10)|0;
  for(let j=0;j<4;j++){const x='field'+(j*8).toString(16),y='field'+(j*8+4).toString(16),right=(Math.trunc(p.fieldc/2)-p.fieldc+width-1)|0;polygon[x]=Math.max(left,Math.min(right,polygon[x]));polygon[y]=Math.max(top,Math.min(bottom,polygon[y]));}
  if(!scan.bounds(polygon)){finish();return;}
  const type=p.field0;if(type!==0){if(type===1||type===2)call('drawNativeSurfacePolygon43f670',surface,polygon,type===2?-1:p.field4,type===2?244:p.field8);finish();return;}
  for(let j=0;j<4;j++){const x='field'+(j*8).toString(16),y='field'+(j*8+4).toString(16);polygon[x]=(polygon[x]-polygon.field20)|0;polygon[y]=(polygon[y]-polygon.field24)|0;}
  if(!nil(p.field10)){
   const width=polygon.field28,r=virtual(p.field10,0xc,out);
   if(width>((r.field8-r.field0)|0)){finish();return;} //4098f0 diagnostic is a bare RET.
   const height=polygon.field2c,r2=virtual(p.field10,0xc,out);
   if(height>((r2.fieldc-r2.field4)|0)){finish();return;}
  }
  scan.raster(polygon);
  let stride=virtual(surface,0x10),destination=(Math.imul((s.field18-s.field10-polygon.field2c-polygon.field24)|0,stride)+Math.imul((polygon.field20+s.fieldc)|0,3))|0;
  const pixels=data(virtual(surface,4)),fill=mapColor(p.field4),leftColor=p.field8<0?fill:mapColor(p.field8),rightColor=p.field34<0?fill:mapColor(p.field34);
  stride=virtual(surface,0x10);const rows=data(global('global663488','getNativeLineScanlines')),height=polygon.field2c;
  // The fill loop makes no calls; an unchanged published palette keeps its view.
  let paletteOwner,palette;const paint=(at,index)=>{const owner=world.global662cd8;if(owner===undefined||owner!==paletteOwner){palette=data(global('global662cd8','getNativeBitmapDibPalette'));paletteOwner=owner;}for(let c=0;c<3;c++)pixels.setUint8(at+c,palette.getUint8((index&255)*4+c));};
  let texture=null,textureStride=0,source=0;const owner=p.field10;
  if(!nil(owner)){
   const width=polygon.field28;texture=data(virtual(owner,4));textureStride=virtual(owner,0x10);
   let r=virtual(owner,0xc,out),x=Math.trunc((((r.field8-r.field0)|0)-width|0)/2);
   r=virtual(owner,0xc,out2);const y=Math.trunc((((r.fieldc-r.field4)|0)-height|0)/2);
   source=(Math.imul(virtual(owner,0x10),y)+x)|0;
  }
  const mode=p.field38;
  if(mode===-1||mode===0||mode===1){
   for(let row=height-1;row>=0;row--){const start=rows.getInt32(row*8,true),end=rows.getInt32(row*8+4,true),count=(end-start+1)|0;
    const selective=p.flag18!==0,shift=p.field14;
    for(let x=start;x<=end;x++){
     let color;if(mode===0&&(count<=2||x===start))color=leftColor;else if(mode===0&&x===end)color=rightColor;
     else if(texture){color=texture.getUint8(source+x);if(selective?color<10:shift!==0)color=(color+shift)&255;}else color=fill;
     paint(destination+x*3,color);
    }
    source=(source+textureStride)|0;destination=(destination+stride)|0;
   }
  }
  if(texture)virtual(p.field10,8);
  if(p.field38===1){
   for(let j=0;j<4;j++){const x='field'+(j*8).toString(16),y='field'+(j*8+4).toString(16);polygon[x]=(polygon[x]+s.fieldc+polygon.field20)|0;polygon[y]=(s.field18-((polygon[y]+s.field10+polygon.field24)|0)-1)|0;}
   function edge(a,b,color){const pixels=data(virtual(surface,4)),stride=virtual(surface,0x10);let x=polygon['field'+(a*8).toString(16)],y=polygon['field'+(a*8+4).toString(16)];const tx=polygon['field'+(b*8).toString(16)],ty=polygon['field'+(b*8+4).toString(16)],dx=Math.abs(tx-x)*2,dy=Math.abs(ty-y)*2,sx=tx>=x?1:-1,sy=ty>=y?1:-1;
    const put=()=>{const palette=data(global('global662cd8','getNativeBitmapDibPalette')),at=Math.imul(y,stride)+Math.imul(x,3);for(let c=0;c<3;c++)pixels.setUint8(at+c,palette.getUint8(color*4+c));};put();
    if(dx>dy){let e=dy-dx/2;while(x!==tx){if(e>=0){y+=sy;e-=dx;}x+=sx;e+=dy;put();}}else{let e=dx-dy/2;while(y!==ty){if(e>=0){x+=sx;e-=dy;}y+=sy;e+=dx;put();}}
   }
   edge(0,3,leftColor);edge(1,2,rightColor);
  }
  virtual(surface,8);finish();
 }
 return {draw,hostServices:{drawNativeSurfaceLine4684a0:draw}};
}

// ---- web/petz/native-ballz-whiskers.js
//458f00..458fc9,467e50..468006,467bf0..467e4e.
export function createReferenceNativeBallzWhiskers(world){
 const fail=n=>{throw new Error(`Native Ballz whiskers requires ${n}.`);};
 const call=(n,...args)=>{if(typeof world[n]!=='function')fail(n);const r=world[n](...args);if(r?.then)fail(`synchronous ${n}`);return r;};
 const data=p=>{const b=nativeRuntimeMemoryFor(p)?.bytes(p)??p;if(!(b instanceof Uint8Array))fail('byte storage');return new DataView(b.buffer,b.byteOffset,b.length);};
 const i=(p,o)=>data(p).getInt32(o,true),w=(p,o)=>data(p).getInt16(o,true);
 const record=(p,n,ptrs=[])=>{const h=nativeRuntimeMemoryFor(p);if(!h)fail('shared storage');const owner=h.owner(p),at=h.bytes(p).byteOffset-owner.byteOffset,v=createNativeHeapRecordViews(h,owner);for(const o of ptrs)v.pointers.add(at+o);return v.record(at,n);};
 const virtual=(surface,slot)=>{const s=record(surface,0xa0,[0,0x94]),table=s.field0;if(table?.address===0x5aa34c){if(slot===8)return;if(slot===4)return s.field94;if(slot===0x10)return s.field1c;}return call('invokeNativeWhiskerSurfaceVirtual',surface,table,slot);};
 function raster(surface,first,second,color){
  const s=record(surface,0x20);let x=first.field0,y=first.field4,endX=second.field0,endY=second.field4;
  const left=(-s.fieldc)|0,right=(s.field14-s.fieldc)|0,top=(-s.field10)|0,bottom=(s.field18-s.field10)|0;
  if(x<left||x>=right||y<top||y>=bottom||endX<left||endX>=right||endY<top||endY>=bottom)return;
  const height=s.field18;x=(x+s.fieldc)|0;y=(height-((y+s.field10)|0)-1)|0;endX=(endX+s.fieldc)|0;endY=(height-((endY+s.field10)|0)-1)|0;
  const pixels=data(virtual(surface,4)),stride=virtual(surface,0x10),dx=(endX-x)|0,dy=(endY-y)|0,ax=(Math.abs(dx)*2)|0,ay=(Math.abs(dy)*2)|0,sx=dx>=0?1:-1,sy=dy>=0?1:-1;
  const paint=()=>{const palette=data(world.global662cd8===undefined?call('getNativeBitmapDibPalette'):world.global662cd8),at=(Math.imul(y,stride)+Math.imul(x,3))|0;for(let c=0;c<3;c++)pixels.setUint8(at+c,palette.getUint8((color&255)*4+c));};
  if(ax>ay){let error=(ay-(ax>>1))|0;for(;;){paint();if(x===endX)break;if(error>=0){y=(y+sy)|0;error=(error-ax)|0;}x=(x+sx)|0;error=(error+ay)|0;}}
  else{let error=(ax-(ay>>1))|0;for(;;){paint();if(y===endY)break;if(error>=0){x=(x+sx)|0;error=(error-ay)|0;}y=(y+sy)|0;error=(error+ax)|0;}}
  virtual(surface,8);
 }
 function line(surface,line){
  const heap=nativeRuntimeMemoryFor(surface),raw=call('getNativeWhiskerLineStackBytes',0x14);if(!(raw instanceof Uint8Array)||raw.length!==0x14)fail('actual20-byte automatic storage');
  const stack=heap.registerStackStorage(raw),v=createNativeHeapRecordViews(heap,stack),second=v.record(4,8),first=v.record(12,8);
  second.field0=line.fieldc;second.field4=line.field10;first.field0=line.field4;first.field4=line.field8;
  if(first.field0===second.field0&&first.field4===second.field4){heap.releaseStackStorage(stack);return;}
  if(line.field0%6===0){const sample=call('nextRandom');if(!Number.isInteger(sample)||sample<0||sample>32767)fail('CRT rand sample');const jitter=((sample>>2)%6)-3,dx=(first.field0-second.field0)|0,dy=(second.field4-first.field4)|0,denominator=2*Math.sqrt((Math.imul(dx,dx)+Math.imul(dy,dy))|0),offsetY=round(Math.imul(dx,jitter)/denominator),offsetX=round(Math.imul(dy,jitter)/denominator);second.field0=(second.field0+offsetX)|0;second.field4=(second.field4+offsetY)|0;}
  if(world.drawNativeWhiskerRaster467bf0===undefined)raster(surface,first,second,line.field14);else call('drawNativeWhiskerRaster467bf0',surface,first,second,line.field14);
  heap.releaseStackStorage(stack);
 }
 function draw(actor,ballz,destination,state,frame,index,offset){
  const heap=nativeRuntimeMemoryFor(ballz),raw=call('getNativeBallzWhiskersStackBytes',0x18);if(!(raw instanceof Uint8Array)||raw.length!==0x18)fail('actual24-byte automatic storage');
  const stack=heap.registerStackStorage(raw),pen=createNativeHeapRecordViews(heap,stack).record(0,24);pen.field0=i(state,4);pen.field4=(w(frame.field544,index*10)+offset.field0)|0;pen.field8=(w(frame.field544,index*10+2)+offset.field4)|0;
  for(let cursor=i(ballz.field184,0x100d4+index*12)-1;cursor>=0;cursor--){const model=ballz.field184,id=data(model).getUint8(0x100d8+index*12+cursor),row=0x10014+id*12;const target=i(model,row+4);pen.fieldc=(w(frame.field544,target*10)+offset.field0)|0;pen.field10=(w(frame.field544,i(model,row+4)*10+2)+offset.field4)|0;pen.field14=i(model,row+8);if(world.drawNativeWhiskerLine467e50===undefined)line(destination,pen);else call('drawNativeWhiskerLine467e50',destination,pen);}
  heap.releaseStackStorage(stack);
 }
 return {draw,line,raster,hostServices:{drawNativeBallzWhiskers458f00:draw}};
}
