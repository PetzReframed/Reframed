import {isNativeEditorSurfaceTable} from './native-editor-area-construction.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeLedgeDestruction} from './native-ledge-destruction.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {NATIVE_DOWNLOAD_AREA_TABLES} from './native-download-area-construction.js';
import {createNativeAreaConstruction} from './native-area-construction.js';
import {createNativeAlpoEventSound} from './native-alpo-event-sound.js';
import {createNativeAreaSurfaceMap,NATIVE_AREA_SURFACE_MAP_TABLE} from './native-area-surface-map.js';
import {createNativeOptionWriting} from './native-option-writing.js';

// DownloadArea::~DownloadArea4afee0..4b004a. The native receiver is the
// secondary+ae8; this API retains its owning Area and virtual-base displacement.
export function createNativeDownloadAreaDestruction(world){
 const call=(name,...args)=>{if(typeof world[name]!=='function')throw Error(`Native DownloadArea destruction requires ${name}.`);const result=world[name](...args);if(result?.then)throw Error(`Native DownloadArea destruction requires synchronous ${name}.`);return result;};
 const use=(name,fallback,...args)=>world[name]===undefined?fallback(...args):call(name,...args),nil=value=>value===null||value===0;
 function banner(area){area.fieldc18.field0=NATIVE_DOWNLOAD_AREA_BANNER_BASE_TABLE;const allocation=area.fieldc1c;if(!nil(allocation)){call('freeNativePetConstruction',allocation);area.fieldc1c=null;}}
 // A ledge may have been published as raw storage before its constructor view.
 // Decorate that canonical pointer, preserving self-link identity and interior offset.
 function ledgeView(heap,target){if(!(target instanceof Uint8Array))return target;const owner=heap.owner(target),offset=heap.bytes(target).byteOffset-heap.bytes(owner).byteOffset,views=createNativeHeapRecordViews(heap,owner);for(const n of[0,4,8,0x1c])views.pointers.add(offset+n);const view=views.record(offset,48);for(let n=0;n<48;n+=4){const key='field'+n.toString(16);if(!Object.getOwnPropertyDescriptor(target,key))Object.defineProperty(target,key,{get:()=>view[key],set:value=>{view[key]=value;}});}return target;}
 const sound=area=>use('destroyNativeDownloadAreaSound',s=>createNativeAlpoEventSound(world).destroy(s),area.fieldae8);
 const base=area=>use('destroyNativeDownloadAreaBase',a=>createNativeAreaConstruction(world).destroyConstructed(a),area);
 function destroy(area){
  const heap=nativeRuntimeMemoryFor(area);if(!heap)throw Error('Native DownloadArea destruction requires shared Area storage.');
  area.field0=NATIVE_DOWNLOAD_AREA_TABLES.root;area.fieldae8.field0=NATIVE_DOWNLOAD_AREA_TABLES.download;area.fieldc18.field0=NATIVE_DOWNLOAD_AREA_TABLES.banner;
  area[`field${(area.field4.field4+4).toString(16)}`].field0=NATIVE_DOWNLOAD_AREA_TABLES.head;
  let state=2;
  try{
   const count=area.field65c,storage=area.field658;
   for(let i=0;i<count;i++){const pointer=heap.readPointer(storage,i*4);if(!nil(pointer)){const target=ledgeView(heap,pointer);use('invokeNativeDownloadAreaOwnedDestructor',(...args)=>createNativeLedgeDestruction(world).invoke(...args),target,target.field0,8,1);heap.writePointer(storage,i*4,null);}}
   const map=area.fieldc28;
   if(!nil(map)){
    const captured=map.field0;
    if(world.destroyNativeDownloadAreaSurfaceMap!==undefined)call('destroyNativeDownloadAreaSurfaceMap',map,captured,1);
    // Editor surface +0 (1000c010) calls SurfaceMap::~SurfaceMap4eb1f0, then PetzDelete when flags&1.
    else if(captured===NATIVE_AREA_SURFACE_MAP_TABLE||isNativeEditorSurfaceTable(captured))createNativeAreaSurfaceMap(world).destroy(map,1);
    else call('invokeNativeDownloadAreaOwnedDestructor',map,captured,0,1);
    area.fieldc28=null;
   }
   const rect=world.global66a0c8;if(!rect)throw Error('Native DownloadArea destruction requires global66a0c8.');
   if(rect.field0<rect.field8&&rect.field4<rect.fieldc){
    const flag=rect.flag10;rect.flag10=0;
    use('writeNativeShellOption477ab0',(...args)=>createNativeOptionWriting(world).write(...args),world.global6658d0,"DownloadArea's AreaRect",rect,0x14,3);
    rect.flag10=flag;rect.field0=0;rect.field4=0;rect.field8=0;rect.fieldc=0;
   }
   state=1;banner(area);state=0;sound(area);state=-1;base(area);
  }catch(error){if(Number.isInteger(error?.nativeCode)){if(state>=2)banner(area);if(state>=1)sound(area);if(state>=0)base(area);}throw error;}
 }
 return {destroy};
}
export const NATIVE_DOWNLOAD_AREA_BANNER_BASE_TABLE=Object.freeze({address:0x5b5814});
