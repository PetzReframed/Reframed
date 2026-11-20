import {nativeAdoptionBackgroundKind} from './native-adoption-background-construction.js';
import {nativeAdoptionBackgroundFilmTables} from './native-adoption-background-initialization.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeActorStorage,createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeFilmstripFrames} from './native-filmstrip-frames.js';
import {createNativeTextureDrawing} from './native-texture-drawing.js';
import {createNativePetDrawing} from './native-pet-drawing.js';
import {createNativeFrameReference} from './native-frame-reference.js';
// ENV LargePost100020e0 (102 bytes), SmallPost10001690 (472 bytes).
// Both ignore incoming clip/bounds and use the same local rectangle for clip
// and destination. Static offset100055b8 is the original POINT(20,25).
export function createNativeAdoptionBackgroundDrawing(world){
 const call=(name,...args)=>{if(typeof world[name]!=='function')throw Error(`Native Adoption background drawing requires ${name}.`);const r=world[name](...args);if(r?.then)throw Error(`Native Adoption background drawing requires synchronous ${name}.`);return r;};
 const frames=createNativeFilmstripFrames(world),drawing=createNativeTextureDrawing(world),shift=(r,x,y)=>{r.field0=(r.field0+x)|0;r.field4=(r.field4+y)|0;r.field8=(r.field8+x)|0;r.fieldc=(r.fieldc+y)|0;};
 function paint(actor,table,destination){const kind=nativeAdoptionBackgroundKind(table);if(!kind)throw Error('Native Adoption background drawing requires canonical table.');const s=actor.execution,heap=nativeRuntimeMemoryFor(actor);
  if(kind==='background'&&s.flag3c70)return;if(kind==='post'&&!s.field3c74.execution.flag3c70)return;
  const size=kind==='background'?16:64,raw=heap.registerStackStorage(call('getNativeAdoptionBackgroundDrawingStackBytes',actor,size)),views=createNativeHeapRecordViews(heap,raw),r=views.record(0,16);
  const draw=(film,index,rect)=>drawing.draw(film,index,destination,rect,rect,-1);
  let retire=true;try{
   if(kind==='background'){for(let i=0;i<(s.field3c64>>>0);i++){frames.rectangle(s.field3c24,r,i);draw(s.field3c24,i,r);}return;}
   const first=views.record(16,16);frames.rectangle(s.field3c24,first,0);shift(first,s.field3c6c,s.field3c70);draw(s.field3c24,s.field3c74.execution.flag3c71?1:0,first);
   for(let i=0;i<(s.field3c74.execution.field3c64>>>0);i++){
    frames.rectangle(s.field3c24,r,i+2);shift(r,s.field3c6c,s.field3c70);draw(s.field3c24,i+2,r);
    let film=heap.readPointer(s.field3c60,i*4);let bounds=views.record(32,16);const captured=film.field8;
    if(captured===nativeAdoptionBackgroundFilmTables(table.module).member&&film.fieldc===2){bounds.field0=0;bounds.field4=0;bounds.field8=film.field11c.field4;bounds.fieldc=film.field11c.field0;}
    else bounds=call('getNativeAdoptionPostBitmapBounds',film,captured,bounds);
    for(const key of ['field0','field8','field4','fieldc'])r[key]=bounds[key];shift(r,s.field3c6c,s.field3c70);
    const frame=frames.rectangle(s.field3c24,views.record(48,16),i+2);shift(r,frame.field0,frame.field4);shift(r,20,25);
    film=heap.readPointer(s.field3c60,i*4);draw(film,0,r);
   }
  }catch(error){if(!Number.isInteger(error?.nativeCode))retire=false;throw error;}finally{if(retire)heap.releaseStackStorage(raw);}
 }
 function invoke(value,table,slot,...args){if(!nativeAdoptionBackgroundKind(table))return call('invokeUnknownNativeAdoptionBackgroundDrawingVirtual',value,table,slot,...args);const heap=nativeRuntimeMemoryFor(value),actor=value.execution?value:createNativeActorStorage(heap,heap.owner(value),'alpo');if(slot===0x74)return paint(actor,table,args[2]);if(slot===0x50){createNativePetDrawing(world).afterDrawRegions(actor);if(!nativeAdoptionBackgroundKind(actor.execution.field0))return call('invokeUnknownNativeAdoptionBackgroundDrawingVirtual',actor,actor.execution.field0,0x120,1);return createNativeFrameReference(actor,world).advanceToNextBallState(true);}return call('invokeUnknownNativeAdoptionBackgroundDrawingVirtual',actor,table,slot,...args);}
 return{invoke,paint};
}
