import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeWorldRendererSurfaces} from './native-world-renderer-surfaces.js';
import {createNativeSurfaceDestruction} from './native-surface-destruction.js';
import {createNativeFilmstripFrames} from './native-filmstrip-frames.js';
import {createNativeTextureBitmapStorage} from './native-texture-bitmap.js';
import {createNativeTextureDibDrawing} from './native-texture-dib-drawing.js';

//48df40/48e020 and XBitmap436ec0. A backdrop is an owned24-bit DIB surface;
// loading it preserves the bitmap's original indexed transparency and row
// stepping through439e90. It does not reposition actors or present a frame.
export function createNativeWorldBackdrop(world){
 const fail=n=>{throw new Error(`Native world backdrop requires ${n}.`);},nil=v=>v===null||v===0;
 const call=(name,...args)=>{if(typeof world[name]!=='function')fail(name);const v=world[name](...args);if(v?.then)fail(`synchronous ${name}`);return v;};
 function projection(value,length,pointers=[]){
  const heap=nativeRuntimeMemoryFor(value);if(!heap)fail('shared receiver');
  const owner=heap.owner(value),offset=heap.bytes(value).byteOffset-owner.byteOffset,views=createNativeHeapRecordViews(heap,owner);
  for(const at of pointers)views.pointers.add(offset+at);return views.record(offset,length);
 }
 const renderer=value=>projection(value,0xbc,[4]);
 function virtual(surface,slot,...args){
  const s=projection(surface,0xac,[0,0x94]),table=s.field0;
  if(table?.address!==0x5aa34c)return call('invokeNativeBackdropSurfaceVirtual',surface,table,slot,...args);
  if(slot===4)return s.field94;
  if(slot===0x10)return s.field1c;
  if(slot===0x1c)return s.field8;
  if(slot===0x14){const out=args[0];out.field0=s.fieldc;out.field4=s.field10;return out;}
  if(slot===0xc){const width=s.field14,height=s.field18,out=args[0];out.field0=0;out.field4=0;out.field8=width;out.fieldc=height;return out;}
  fail(`surface slot ${slot.toString(16)}`);
 }
 const dib=createNativeTextureDibDrawing(world,{
  lock:s=>virtual(s,4),stride:s=>virtual(s,0x10),origin:(s,out)=>virtual(s,0x14,out),rectangle:(s,out)=>virtual(s,0xc,out),
  bitDepth:s=>virtual(s,0x1c),
 });
 function copy(bitmap,destination){
  const source=bitmap instanceof Uint8Array?createNativeTextureBitmapStorage(bitmap):bitmap;
  if(source.fieldc!==2||nil(destination))return false;
  dib.blitDib(source.field11c,destination,null,null);return true;
 }
 function clear(value){
  const r=renderer(value),old=r.field4;
  if(!nil(old)){
   const table=projection(old,4,[0]).field0;
   if(world.invokeNativeRendererSurfaceVirtual!==undefined)call('invokeNativeRendererSurfaceVirtual',old,table,0,1);
   else createNativeSurfaceDestruction(world).invoke(old,table,0,1);
   r.field4=null;
  }
 }
 function set(value,bitmap){
  const r=renderer(value),heap=nativeRuntimeMemoryFor(value);clear(value);
  const frame=heap.registerStackStorage(new Uint8Array(32)),views=createNativeHeapRecordViews(heap,frame),bounds=views.record(16,16),rect=views.record(0,16);
  let allocation=null,constructing=false;
  try{
   const source=createNativeFilmstripFrames(world).rectangle(bitmap,bounds,0);
   rect.field0=source.field0;rect.field8=source.field8;rect.field4=source.field4;rect.fieldc=source.fieldc;
   rect.field8=(rect.field8-rect.field0)|0;rect.fieldc=(rect.fieldc-rect.field4)|0;rect.field0=0;rect.field4=0;
   allocation=call('allocateNativePetConstruction',0xac);
   if(nil(allocation)){const e=call('getRawMemoryErrorState');e.parameter='172';e.code=1;call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);throw Object.assign(Error('Native backdrop allocation failed.'),{nativeCode:e.code});}
   heap.bytes(allocation).fill(0);constructing=true;const surfaces=createNativeWorldRendererSurfaces(world),surface=surfaces.constructSurface(allocation);constructing=false;
   r.field4=surface;surfaces.initializeSurface(surface,rect,24,0,1,0);
   copy(bitmap,r.field4);world.selectRoomBitmap?.(bitmap,r.field4);r.flag10=1;heap.releaseStackStorage(frame);
  }catch(error){if(Number.isInteger(error?.nativeCode)){if(constructing)call('freeNativePetConstruction',allocation);heap.releaseStackStorage(frame);}throw error;}
 }
 return{set,clear(value){world.selectRoomBitmap?.(null,null);clear(value);},copy,hostServices:{setNativeAreaMediaBackdrop48df40:set}};
}
