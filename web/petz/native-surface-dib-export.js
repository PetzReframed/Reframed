import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeWorldRendererSurfaces} from './native-world-renderer-surfaces.js';
import {createNativeSurfaceBlit} from './native-surface-blit.js';
import {invokeNativeFramePublicationVirtual} from './native-surface-virtuals.js';
import {createNativeSurfaceDestruction} from './native-surface-destruction.js';
//440a60..440c71: cropped24-bit DIB with original oversized GlobalAlloc.
//Native errors are swallowed by440c4b, then the same surface/unlock tail runs.
//The returned movable global handle belongs to the caller, including failure.
export function createNativeSurfaceDibExport(world){
 const nil=x=>x===null||x===0,call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native surface DIB export requires ${n}.`);const v=world[n](...a);if(v?.then)throw Error(`Native surface DIB export requires synchronous ${n}.`);return v;};
 function exportBitmap(source,rect){
  const heap=nativeRuntimeMemoryFor(source);if(!heap)throw Error('Native surface DIB export requires shared surface.');
  const bytes=call('getNativeSurfaceDibExportStackBytes',80);if(!(bytes instanceof Uint8Array)||bytes.length!==80)throw Error('Native surface DIB export requires80 automatic bytes.');
  const stack=heap.registerStackStorage(bytes),views=createNativeHeapRecordViews(heap,stack),bounds=views.record(40,16),header=heap.bytes(stack,0,40),data=new DataView(header.buffer,header.byteOffset,40);
  const stride=Math.imul(((rect.field8-rect.field0)|0)+1,3)&-4,surfaces=createNativeWorldRendererSurfaces(world);let temporary=null,unfinished=null,handle=null;
  try{
   try{
    const raw=call('allocateNativePetConstruction',0xac);unfinished=raw;
    const surface=nil(raw)?null:surfaces.constructSurface(raw);unfinished=null;
    const left=rect.field0,right=rect.field8,bottom=rect.fieldc,top=rect.field4;
    bounds.field8=(right-left)|0;temporary=surface;bounds.field0=0;bounds.fieldc=(bottom-top)|0;bounds.field4=0;
    surfaces.initializeSurface(surface,bounds,24,0,1,0);
    const y=rect.field4,x=rect.field0,table=surface.field0;
    invokeNativeFramePublicationVirtual(world,surface,table,0x20,(-x)|0,(-y)|0);
    createNativeSurfaceBlit(world).blit(source,surface,rect,rect,0);
    const size=(Math.imul((rect.fieldc-rect.field4)|0,stride)+0x428+0xfa0)>>>0;
    handle=call('globalAlloc',0x42,size);
    if(nil(handle)){const error=call('getRawMemoryErrorState');error.parameter=String(size|0);error.code=1;call('reportRawMemoryDiagnostic',0x63ac58,0x63e49c,0x7b9,1);throw Object.assign(Error('Native DIB allocation failure.'),{nativeCode:error.code});}
    const output=call('globalLock',handle);header.fill(0);
    const headerRight=rect.field8,headerLeft=rect.field0,headerBottom=rect.fieldc;
    data.setInt32(4,(headerRight-headerLeft)|0,true);const height=(headerBottom-rect.field4)|0;
    data.setUint32(16,0,true);data.setInt32(8,height,true);const imageBytes=Math.imul(height,stride)>>>0;
    for(const offset of[24,28,32,36])data.setUint32(offset,0,true);
    data.setUint32(0,40,true);data.setUint16(12,1,true);data.setUint16(14,24,true);data.setUint32(20,imageBytes,true);
    heap.bytes(output,0,40).set(header);
    const count=Math.imul((rect.fieldc-rect.field4)|0,stride)>>>0,pixels=surface.field94;
    heap.bytes(output,40,count).set(heap.bytes(pixels,0,count));
   }catch(error){
    if(!Number.isInteger(error?.nativeCode))throw error;
    if(!nil(unfinished))call('freeNativePetConstruction',unfinished);
    const state=call('getRawMemoryErrorState'),previous=state.code;state.previousCode=previous;state.code=0;call('reportRawMemoryDiagnostic',0x63e648);
   }
   if(!nil(temporary))createNativeSurfaceDestruction(world).invoke(temporary,temporary.field0,0,1);
   call('globalUnlock',handle);heap.releaseStackStorage(stack);return handle;
  }catch(error){if(Number.isInteger(error?.nativeCode))heap.releaseStackStorage(stack);throw error;}
 }
 return{exportBitmap};
}
