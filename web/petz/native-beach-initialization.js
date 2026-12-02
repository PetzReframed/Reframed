import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeBeachConstruction,nativeBeachTables,isNativeBeachAreaTable} from './native-beach-construction.js';
import {createNativeDownloadAreaLoading} from './native-download-area-loading.js';
import {createNativeRegionAdd} from './native-region-add.js';
import {createNativeDownloadAreaInitialization} from './native-download-area-initialization.js';
// Original Beach.env GetSprite 100037c0 and SetAdjRegion 10002ba0..10002cab. RealInitArea (+30)
// is the imported DownloadArea::RealInitArea 4b0060: no ledges, no lairs.
// SetAdjRegion appends, in this order: region 0 (+0) [100,450,900,650], region 4 (+d0)
// [75,350,950,650], region 6 (+138) [0,35,1024,41] (where the clouds and the plane start),
// region 7 (+16c) [175,300,625,425] and region 8 (+1a0) [100,450,900,650].
export const NATIVE_BEACH_REGIONS=Object.freeze([[0,[100,450,900,650]],[0xd0,[75,350,950,650]],[0x138,[0,35,1024,41]],[0x16c,[175,300,625,425]],[0x1a0,[100,450,900,650]]]);
export function createNativeBeachInitialization(world){
 const call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native Beach requires ${n}.`);const r=world[n](...a);if(r?.then)throw Error(`Native Beach requires synchronous ${n}.`);return r;},use=(n,f,...a)=>world[n]===undefined?f(...a):call(n,...a),nil=x=>x===null||x===0;
 function allocate(n){const p=call('allocateNativePetConstruction',Math.max(n>>>0,1));if(!nil(p)){nativeRuntimeMemoryFor(p).bytes(p).fill(0);return p;}const e=call('getRawMemoryErrorState');e.parameter=String(n|0);e.code=1;call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);throw Object.assign(Error('Native Beach allocation failed.'),{nativeCode:e.code});}
 // Selector 0 builds the Area (0xcb4 bytes); selectors 1 to 4 an 8-byte XDownload with the module's table 71e8.
 function getSprite(module,info,library){const selector=info.field308>>>0;if(selector>4)return null;const t=nativeBeachTables(module);
  if(selector===0){const raw=allocate(0xcb4),area=createNativeBeachConstruction(world).construct(raw,module,1);use('initializeNativeBeachDownload',(a,i,l)=>createNativeDownloadAreaLoading(world).initialize(a,i,l),area,info,library);return area.fieldae8;}
  const raw=allocate(8),h=nativeRuntimeMemoryFor(raw),v=createNativeHeapRecordViews(h,raw);v.pointers.add(0);v.pointers.add(4);const target=v.record(0,8);target.field0={address:0x5aa31c};target.field4=null;target.field0=t.secondary;target.field4=library;return target;
 }
 function frame(area,n,body){const h=nativeRuntimeMemoryFor(area),b=call('getNativeBeachInitializationStackBytes',area,n);if(!(b instanceof Uint8Array)||b.length!==n)throw Error('Native Beach requires exact automatic bytes.');const raw=h.registerStackStorage(b);try{const r=body(h,raw);h.releaseStackStorage(raw);return r;}catch(e){if(Number.isInteger(e?.nativeCode))h.releaseStackStorage(raw);throw e;}}
 function record(h,p,o,n,pointers=[]){const owner=h.owner(p),start=h.bytes(p).byteOffset-h.bytes(owner).byteOffset,v=createNativeHeapRecordViews(h,owner);for(const x of pointers)v.pointers.add(start+o+x);return v.record(start+o,n);}
 // SetAdjRegion 10002ba0: five rectangles through XRegion::RealAppend 47b240.
 function configureRegions(area){if(!isNativeBeachAreaTable(area.field0))throw Error('Native Beach requires canonical captured Area.');return frame(area,16,(h,raw)=>{const rect=record(h,raw,0,16),add=createNativeRegionAdd(world);
  for(const [offset,r] of NATIVE_BEACH_REGIONS){[rect.field0,rect.field4,rect.field8,rect.fieldc]=world.restoredRoomSet?.Beach&&offset===0x138?[0,0,1024,75]:r;add.add(record(h,area.field668,offset,52,[0,12]),rect);}});}
 // RealInitArea +30: the imported DownloadArea::RealInitArea 4b0060.
 function initialize(area){if(!isNativeBeachAreaTable(area.field0))throw Error('Native Beach requires canonical captured Area.');return use('initializeNativeBeachDownloadArea',a=>createNativeDownloadAreaInitialization(world).initialize(a),area);}
 function invoke(area,table,slot,...args){if(isNativeBeachAreaTable(table)&&slot===0xf4)return configureRegions(area);if(isNativeBeachAreaTable(table)&&slot===0x30)return initialize(area);return call('invokeUnknownNativeBeachVirtual',area,table,slot,...args);}
 return{getSprite,initialize,configureRegions,invoke};
}
