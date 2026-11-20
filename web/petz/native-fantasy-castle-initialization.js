import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeFantasyCastleConstruction,nativeFantasyCastleTables,isNativeFantasyCastleAreaTable} from './native-fantasy-castle-construction.js';
import {createNativeDownloadAreaLoading} from './native-download-area-loading.js';
import {createNativeRegionAdd} from './native-region-add.js';
import {createNativeDownloadAreaInitialization} from './native-download-area-initialization.js';
// Original Fantasy Castle.env GetSprite 10002f00 and SetAdjRegion 10002a00..10002a3d. Its
// RealInitArea (+30, 100027a0) is a jump to DownloadArea::RealInitArea 4b0060: no ledges, no lairs.
export const NATIVE_FANTASY_CASTLE_REGION=Object.freeze([0x4b,0x226,0x3b6,0x28a]);
export function createNativeFantasyCastleInitialization(world){
 const call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native Fantasy Castle requires ${n}.`);const r=world[n](...a);if(r?.then)throw Error(`Native Fantasy Castle requires synchronous ${n}.`);return r;},use=(n,f,...a)=>world[n]===undefined?f(...a):call(n,...a),nil=x=>x===null||x===0;
 function allocate(n){const p=call('allocateNativePetConstruction',Math.max(n>>>0,1));if(!nil(p)){nativeRuntimeMemoryFor(p).bytes(p).fill(0);return p;}const e=call('getRawMemoryErrorState');e.parameter=String(n|0);e.code=1;call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);throw Object.assign(Error('Native Fantasy Castle allocation failed.'),{nativeCode:e.code});}
 // Selector 0 builds the Area (0xca8 bytes); selectors 1 to 4 an 8-byte XDownload with the module's table 5494.
 function getSprite(module,info,library){const selector=info.field308>>>0;if(selector>4)return null;const t=nativeFantasyCastleTables(module);
  if(selector===0){const raw=allocate(0xca8),area=createNativeFantasyCastleConstruction(world).construct(raw,module,1);use('initializeNativeFantasyCastleDownload',(a,i,l)=>createNativeDownloadAreaLoading(world).initialize(a,i,l),area,info,library);return area.fieldae8;}
  const raw=allocate(8),h=nativeRuntimeMemoryFor(raw),v=createNativeHeapRecordViews(h,raw);v.pointers.add(0);v.pointers.add(4);const target=v.record(0,8);target.field0={address:0x5aa31c};target.field4=null;target.field0=t.secondary;target.field4=library;return target;
 }
 function frame(area,n,body){const h=nativeRuntimeMemoryFor(area),b=call('getNativeFantasyCastleInitializationStackBytes',area,n);if(!(b instanceof Uint8Array)||b.length!==n)throw Error('Native Fantasy Castle requires exact automatic bytes.');const raw=h.registerStackStorage(b);try{const r=body(h,raw);h.releaseStackStorage(raw);return r;}catch(e){if(Number.isInteger(e?.nativeCode))h.releaseStackStorage(raw);throw e;}}
 function record(h,p,o,n,pointers=[]){const owner=h.owner(p),start=h.bytes(p).byteOffset-h.bytes(owner).byteOffset,v=createNativeHeapRecordViews(h,owner);for(const x of pointers)v.pointers.add(start+o+x);return v.record(start+o,n);}
 // SetAdjRegion 10002a00: one rectangle appended to region +d0 (XRegion::RealAppend 47b240).
 function configureRegions(area){if(!isNativeFantasyCastleAreaTable(area.field0))throw Error('Native Fantasy Castle requires canonical captured Area.');return frame(area,16,(h,raw)=>{const rect=record(h,raw,0,16);
  [rect.field0,rect.field4,rect.field8,rect.fieldc]=NATIVE_FANTASY_CASTLE_REGION;createNativeRegionAdd(world).add(record(h,area.field668,0xd0,52,[0,12]),rect);});}
 // RealInitArea +30 (100027a0): jmp DownloadArea::RealInitArea 4b0060.
 function initialize(area){if(!isNativeFantasyCastleAreaTable(area.field0))throw Error('Native Fantasy Castle requires canonical captured Area.');return use('initializeNativeFantasyCastleDownloadArea',a=>createNativeDownloadAreaInitialization(world).initialize(a),area);}
 function invoke(area,table,slot,...args){if(isNativeFantasyCastleAreaTable(table)){if(slot===0x30)return initialize(area);if(slot===0xf4)return configureRegions(area);}return call('invokeUnknownNativeFantasyCastleVirtual',area,table,slot,...args);}
 return{getSprite,initialize,configureRegions,invoke};
}
