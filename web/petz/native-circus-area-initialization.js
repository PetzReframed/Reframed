import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeCircusAreaConstruction,nativeCircusAreaTables,isNativeCircusAreaTable} from './native-circus-area-construction.js';
import {createNativeDownloadAreaLoading} from './native-download-area-loading.js';
import {createNativeDownloadAreaInitialization} from './native-download-area-initialization.js';
import {createNativeRegionAdd} from './native-region-add.js';

// Actual GetSprite4540, SetAdjRegion3210 and RealInit3350. The cached names
// for this module are displaced; the PE root736c identifies these overrides.
const RESTORED_REGIONS=[[0,[50,362,975,720]],
 [416,[50,362,975,720]],
 [520,[50,362,975,767]]];
export const NATIVE_CIRCUS_REGIONS=Object.freeze([
 [0x208,Object.freeze([50,362,975,767])],
 [0xd0,Object.freeze([0,400,1024,768])],
 [0xd0,Object.freeze([0,308,542,400])],
 [0xd0,Object.freeze([134,102,1024,400])],
 [0x1d4,Object.freeze([547,331,583,394])],
].map(Object.freeze));
const nil=p=>p===null||p===0;
export function createNativeCircusAreaInitialization(world){
 const call=(name,...args)=>{if(typeof world[name]!=='function')throw Error(`Native Circus initialization requires ${name}.`);const result=world[name](...args);if(result?.then)throw Error(`Native Circus initialization requires synchronous ${name}.`);return result;};
 function allocate(size){
  const raw=call('allocateNativePetConstruction',Math.max(size>>>0,1));
  if(!nil(raw)){nativeRuntimeMemoryFor(raw).bytes(raw).fill(0);return raw;}
  const state=call('getRawMemoryErrorState');state.parameter=String(size|0);state.code=1;
  call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);
  throw Object.assign(Error('Native Circus allocation failed.'),{nativeCode:state.code});
 }
 function getSprite(module,info,library){
  const selector=info.field308>>>0;if(selector>4)return null;
  const t=nativeCircusAreaTables(module);
  if(selector===0){
   const area=createNativeCircusAreaConstruction(world).construct(allocate(0xcc8),module,1);
   if(world.initializeNativeCircusDownload!==undefined)call('initializeNativeCircusDownload',area,info,library);
   else createNativeDownloadAreaLoading(world).initialize(area,info,library);
   return area.fieldae8;
  }
  // Selectors1..3 and4 take two identical 8-byte XDownload constructor arms.
  const raw=allocate(8),heap=nativeRuntimeMemoryFor(raw),view=createNativeHeapRecordViews(heap,raw);
  view.pointers.add(0);view.pointers.add(4);const target=view.record(0,8);
  target.field0=Object.freeze({address:0x5aa31c});target.field4=null;target.field0=t.secondary;target.field4=library;
  return target;
 }
 function configureRegions(area){
  const heap=nativeRuntimeMemoryFor(area),bytes=call('getNativeCircusInitializationStackBytes',area,16);
  if(!(bytes instanceof Uint8Array)||bytes.length!==16)throw Error('Native Circus requires exact16 automatic bytes.');
  const raw=heap.registerStackStorage(bytes),rect=createNativeHeapRecordViews(heap,raw).record(0,16);
  try{
   // Native321b captures the first destination before importing RealAppend;
   // subsequent calls reload the live region-vector pointer.
   const first=area.field668,append=world.appendNativeCircusRegion??createNativeRegionAdd(world).add;
   const regions=world.restoredRoomSet?.['Gypsy Circus']?RESTORED_REGIONS:NATIVE_CIRCUS_REGIONS;
  for(let i=0;i<regions.length;i++){
    const [offset,r]=regions[i],base=i===0?first:area.field668;
    const owner=heap.owner(base),start=heap.bytes(base).byteOffset-heap.bytes(owner).byteOffset,view=createNativeHeapRecordViews(heap,owner);
    view.pointers.add(start+offset);view.pointers.add(start+offset+12);
    const region=view.record(start+offset,52);
    [rect.field0,rect.field4,rect.field8,rect.fieldc]=r;
    const result=append.call(world,region,rect);if(result?.then)throw Error('Native Circus requires synchronous RealAppend.');
   }
   heap.releaseStackStorage(raw);
  }catch(error){if(Number.isInteger(error?.nativeCode))heap.releaseStackStorage(raw);throw error;}
 }
 function initialize(area){
  if(!isNativeCircusAreaTable(area.field0))throw Error('Native Circus initialization requires canonical Area.');
  if(world.initializeNativeCircusDownloadArea!==undefined)call('initializeNativeCircusDownloadArea',area);
  else createNativeDownloadAreaInitialization(world).initialize(area);
  const link=area.fieldc6c;
  if(!nil(link.fieldc)){
   if(link.field4!==link){link.field4.field8=link.field8;link.field8.field4=link.field4;link.field8=link;link.field4=link;}
   link.fieldc=null;
  }
  area.flagc84=0;
 }
 function invoke(area,table,slot,...args){
  if(isNativeCircusAreaTable(table)){if(slot===0x30)return initialize(area);if(slot===0xf4)return configureRegions(area);}
  return call('invokeUnknownNativeCircusVirtual',area,table,slot,...args);
 }
 return{getSprite,configureRegions,initialize,invoke};
}
