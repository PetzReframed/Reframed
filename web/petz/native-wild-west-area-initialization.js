import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeWildWestAreaConstruction,nativeWildWestAreaTables,isNativeWildWestAreaTable} from './native-wild-west-area-construction.js';
import {createNativeDownloadAreaLoading} from './native-download-area-loading.js';
import {createNativeDownloadAreaInitialization} from './native-download-area-initialization.js';
import {createNativeAdoptionAreaInitialization} from './native-adoption-area-initialization.js';
import {createNativeRegionAdd} from './native-region-add.js';

// Wild West.env GetSprite6dd0, SetAdjRegion5520 and RealInit5640.
const RESTORED_REGIONS=[[0,[50,382,479,713]],
 [0,[479,327,651,568]],
 [0,[651,394,735,507]],
 [156,[280,38,376,246]],
 [156,[376,0,427,249]],
 [156,[427,126,494,249]],
 [156,[494,0,540,249]],
 [156,[638,0,690,252]],
 [156,[690,133,779,241]],
 [156,[779,0,929,187]],
 [156,[929,0,1023,152]],
 [260,[0,333,188,349]],
 [260,[188,352,303,369]],
 [312,[0,0,279,109]],
 [416,[50,384,754,713]],
 [416,[754,556,971,713]]];
export const NATIVE_WILD_WEST_REGIONS=Object.freeze([
 [0x138,Object.freeze([0,0,279,109])],
 [0xd0,Object.freeze([0,380,1024,768])],
 [0xd0,Object.freeze([380,310,680,380])],
].map(Object.freeze));
const nil=p=>p===null||p===0;
// Original SRF/WILDWEST columns12..39 push feet down to624..688 beside
// the pump. Continue the344-pixel floor shared by both adjoining columns;
// leave the authored materials, artwork and separate ledge untouched.
export function correctNativeWildWestPumpHorizon(map){
 if(nil(map)||map===undefined)return;
 const heap=nativeRuntimeMemoryFor(map);if(!heap)return;
 const raw=heap.bytes(map),header=new DataView(raw.buffer,raw.byteOffset,raw.byteLength);
 if(header.getInt32(0x14,true)!==8||header.getInt32(0xc,true)!==96||header.getInt32(0x10,true)!==128)return;
 const pointer=heap.readPointer(map,0x18);if(nil(pointer))return;
 const bytes=heap.bytes(pointer);if(bytes.length<128*4)return;
 const columns=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
 for(let column=12;column<40;column++)columns.setInt32(column*4,344,true);
 header.setInt32(4,-1,true);
}
export function createNativeWildWestAreaInitialization(world){
 const call=(name,...args)=>{if(typeof world[name]!=='function')throw Error(`Native Wild West initialization requires ${name}.`);const result=world[name](...args);if(result?.then)throw Error(`Native Wild West initialization requires synchronous ${name}.`);return result;};
 function allocate(size){
  const raw=call('allocateNativePetConstruction',Math.max(size>>>0,1));
  if(!nil(raw)){nativeRuntimeMemoryFor(raw).bytes(raw).fill(0);return raw;}
  const state=call('getRawMemoryErrorState');state.parameter=String(size|0);state.code=1;
  call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);
  throw Object.assign(Error('Native Wild West allocation failed.'),{nativeCode:state.code});
 }
 function getSprite(module,info,library){
  const selector=info.field308>>>0;if(selector>4)return null;
  const t=nativeWildWestAreaTables(module);
  if(selector===0){
   const area=createNativeWildWestAreaConstruction(world).construct(allocate(0xcb0),module,1);
   if(world.initializeNativeWildWestDownload!==undefined)call('initializeNativeWildWestDownload',area,info,library);
   else createNativeDownloadAreaLoading(world).initialize(area,info,library);
   return area.fieldae8;
  }
  // Selectors1..3 and4 take two identical 8-byte XDownload constructor arms.
  const raw=allocate(8),heap=nativeRuntimeMemoryFor(raw),view=createNativeHeapRecordViews(heap,raw);
  view.pointers.add(0);view.pointers.add(4);const target=view.record(0,8);
  target.field0=Object.freeze({address:0x5aa31c});target.field4=null;target.field0=t.secondary;target.field4=library;
  return target;
 }
 function frame(area,size,body){const heap=nativeRuntimeMemoryFor(area),bytes=call('getNativeWildWestInitializationStackBytes',area,size);if(!(bytes instanceof Uint8Array)||bytes.length!==size)throw Error('Native Wild West requires exact automatic bytes.');const raw=heap.registerStackStorage(bytes);try{const result=body(heap,raw);heap.releaseStackStorage(raw);return result;}catch(error){if(Number.isInteger(error?.nativeCode))heap.releaseStackStorage(raw);throw error;}}
 function configureRegions(area){return frame(area,64,(heap,raw)=>{
  const view=createNativeHeapRecordViews(heap,raw);
  // Three distinct automatic rects; the import and destination reload on each call.
  const regions=world.restoredRoomSet?.['Wild West']?RESTORED_REGIONS:NATIVE_WILD_WEST_REGIONS;
  for(let i=0;i<regions.length;i++){
   const [offset,values]=regions[i],rect=view.record(world.restoredRoomSet?.['Wild West']?48:48-i*16,16);
   [rect.field0,rect.field4,rect.field8,rect.fieldc]=values;
   const base=area.field668,owner=heap.owner(base),start=heap.bytes(base).byteOffset-heap.bytes(owner).byteOffset,views=createNativeHeapRecordViews(heap,owner);views.pointers.add(start+offset);views.pointers.add(start+offset+12);
   const target=views.record(start+offset,52),append=world.appendNativeWildWestRegion??createNativeRegionAdd(world).add;const result=append.call(world,target,rect);if(result?.then)throw Error('Native Wild West requires synchronous RealAppend.');
  }
 });}
 function initialize(area){
  if(!isNativeWildWestAreaTable(area.field0))throw Error('Native Wild West initialization requires canonical Area.');
  const tables=nativeWildWestAreaTables(area.field0.module);
  return frame(area,108,(heap,raw)=>{
   const view=createNativeHeapRecordViews(heap,raw);view.pointers.add(96);const pending=view.record(96,4),rect=view.record(80,16);
   if(world.initializeNativeWildWestDownloadArea!==undefined)call('initializeNativeWildWestDownloadArea',area);else createNativeDownloadAreaInitialization(world).initialize(area);
   const restored=world.restoredRoomSet?.['Wild West'];
   if(!restored)correctNativeWildWestPumpHorizon(area.fieldc28);
   const ledges=restored?[[42,158,151,160],[175,158,265,162],[438,251,540,262],[541,251,818,270],[827,280,834,282],[198,237,256,245]]:[[75,380,300,690]];
   for(const bounds of ledges){
   // Project the receiver before publishing its native address into the EH
   // temporary. Otherwise the shared pointer token resolves to an unprojected
   // byte owner when later physics links references through the Ledge head.
   const ledgeRaw=allocate(48),ledgeViews=createNativeHeapRecordViews(heap,ledgeRaw);
   for(const offset of[0,4,8,0x1c])ledgeViews.pointers.add(offset);
   pending.field0=ledgeViews.record(0,48);let ledge;
   try{[rect.field0,rect.field4,rect.field8,rect.fieldc]=bounds;ledge=createNativeAdoptionAreaInitialization(world).constructLedge(pending.field0,rect,1,1);ledge=heap.resolvePointer(heap.token(ledge));ledge.field0=tables.ledge;}
   catch(error){if(Number.isInteger(error?.nativeCode))call('freeNativePetConstruction',pending.field0);throw error;}
   // Once constructed the pending owner is not covered by EH while the vector grows.
   const required=(area.field65c+1)|0;
   if(required>area.field660){
    const capacity=Math.max(required,1,area.field660<<1),old=area.field658;area.field660=capacity;
    const fresh=allocate(Math.imul(capacity,4)),count=area.field65c;area.field658=fresh;
    for(let i=0;i<count;i++)heap.writePointer(fresh,i*4,null);
    const liveCount=area.field65c,target=area.field658;for(let i=0;i<liveCount;i++)heap.writePointer(target,i*4,heap.readPointer(old,i*4));
    if(!nil(old))call('freeNativePetConstruction',old);
   }
   area.field65c=(area.field65c+1)|0;const storage=area.field658,slot=(area.field65c-1)*4;heap.writePointer(storage,slot,null);heap.writePointer(storage,slot,ledge);
   }
   const link=area.fieldc6c;if(!nil(link.fieldc)){if(link.field4!==link){link.field4.field8=link.field8;link.field8.field4=link.field4;link.field8=link;link.field4=link;}link.fieldc=null;}
   area.flagc84=0;
  });
 }
 function invoke(area,table,slot,...args){
  if(isNativeWildWestAreaTable(table)){if(slot===0x30)return initialize(area);if(slot===0xf4)return configureRegions(area);}
  return call('invokeUnknownNativeWildWestVirtual',area,table,slot,...args);
 }
 return{getSprite,configureRegions,initialize,invoke};
}
