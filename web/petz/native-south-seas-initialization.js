import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeSouthSeasConstruction,nativeSouthSeasTables,isNativeSouthSeasAreaTable} from './native-south-seas-construction.js';
import {createNativeDownloadAreaLoading} from './native-download-area-loading.js';
import {createNativeRegionAdd} from './native-region-add.js';
import {createNativeDownloadAreaInitialization} from './native-download-area-initialization.js';
// Original South Seas.env GetSprite 10002710, SetAdjRegion 100019c0..10001a60 and RealInitArea
// 10001a90 (DownloadArea::RealInitArea 4b0060, then the host link +c6c cleared and the
// made-this-visit flag +c84 cleared; no ledges, no lairs).
// SetAdjRegion appends, in this order: region 6 (+138) [0,0,658,119], then region 4 (+d0)
// [0,290,1024,768] and [770,170,1024,290]. Region 0 is never appended.
const RESTORED_REGIONS=[[0,[50,334,131,605]],
 [0,[131,277,302,617]],
 [0,[302,312,555,628]],
 [0,[555,275,835,667]],
 [0,[835,264,1023,435]],
 [0,[835,540,1023,703]],
 [208,[50,275,464,627]],
 [208,[464,275,711,682]],
 [208,[711,230,1023,724]],
 [312,[0,0,658,119]],
 [416,[50,275,464,627]],
 [416,[464,275,711,682]],
 [416,[711,230,1023,724]]];
export const NATIVE_SOUTH_SEAS_REGIONS=Object.freeze([[0x138,[0,0,0x292,0x77]],[0xd0,[0,0x122,0x400,0x300]],[0xd0,[0x302,0xaa,0x400,0x122]]]);
export function createNativeSouthSeasInitialization(world){
 const call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native South Seas requires ${n}.`);const r=world[n](...a);if(r?.then)throw Error(`Native South Seas requires synchronous ${n}.`);return r;},use=(n,f,...a)=>world[n]===undefined?f(...a):call(n,...a),nil=x=>x===null||x===0;
 function allocate(n){const p=call('allocateNativePetConstruction',Math.max(n>>>0,1));if(!nil(p)){nativeRuntimeMemoryFor(p).bytes(p).fill(0);return p;}const e=call('getRawMemoryErrorState');e.parameter=String(n|0);e.code=1;call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);throw Object.assign(Error('Native South Seas allocation failed.'),{nativeCode:e.code});}
 // Selector 0 builds the Area (0xcac bytes); selectors 1 to 4 an 8-byte XDownload with the module's table 4b1c.
 function getSprite(module,info,library){const selector=info.field308>>>0;if(selector>4)return null;const t=nativeSouthSeasTables(module);
  if(selector===0){const raw=allocate(0xcac),area=createNativeSouthSeasConstruction(world).construct(raw,module,1);use('initializeNativeSouthSeasDownload',(a,i,l)=>createNativeDownloadAreaLoading(world).initialize(a,i,l),area,info,library);return area.fieldae8;}
  const raw=allocate(8),h=nativeRuntimeMemoryFor(raw),v=createNativeHeapRecordViews(h,raw);v.pointers.add(0);v.pointers.add(4);const target=v.record(0,8);target.field0={address:0x5aa31c};target.field4=null;target.field0=t.secondary;target.field4=library;return target;
 }
 function frame(area,n,body){const h=nativeRuntimeMemoryFor(area),b=call('getNativeSouthSeasInitializationStackBytes',area,n);if(!(b instanceof Uint8Array)||b.length!==n)throw Error('Native South Seas requires exact automatic bytes.');const raw=h.registerStackStorage(b);try{const r=body(h,raw);h.releaseStackStorage(raw);return r;}catch(e){if(Number.isInteger(e?.nativeCode))h.releaseStackStorage(raw);throw e;}}
 function record(h,p,o,n,pointers=[]){const owner=h.owner(p),start=h.bytes(p).byteOffset-h.bytes(owner).byteOffset,v=createNativeHeapRecordViews(h,owner);for(const x of pointers)v.pointers.add(start+o+x);return v.record(start+o,n);}
 // SetAdjRegion 100019c0: three rectangles through XRegion::RealAppend 47b240 (the region
 // vector is reloaded for each append).
 function configureRegions(area){if(!isNativeSouthSeasAreaTable(area.field0))throw Error('Native South Seas requires canonical captured Area.');return frame(area,16,(h,raw)=>{const rect=record(h,raw,0,16),add=createNativeRegionAdd(world);
  const regions=world.restoredRoomSet?.['South Seas Island']?RESTORED_REGIONS:NATIVE_SOUTH_SEAS_REGIONS;
  for(const [offset,r] of regions){[rect.field0,rect.field4,rect.field8,rect.fieldc]=r;add.add(record(h,area.field668,offset,52,[0,12]),rect);}});}
 // RealInitArea +30 10001a90: DownloadArea::RealInitArea 4b0060, then the host link released
 // (unlink, clear) and +c84 cleared.
 function initialize(area){if(!isNativeSouthSeasAreaTable(area.field0))throw Error('Native South Seas requires canonical captured Area.');use('initializeNativeSouthSeasDownloadArea',a=>createNativeDownloadAreaInitialization(world).initialize(a),area);
  const link=area.fieldc6c;if(!nil(link.fieldc)){if(link.field4!==link){link.field4.field8=link.field8;link.field8.field4=link.field4;link.field8=link;link.field4=link;}link.fieldc=null;}area.flagc84=0;}
 function invoke(area,table,slot,...args){if(isNativeSouthSeasAreaTable(table)&&slot===0xf4)return configureRegions(area);if(isNativeSouthSeasAreaTable(table)&&slot===0x30)return initialize(area);return call('invokeUnknownNativeSouthSeasVirtual',area,table,slot,...args);}
 return{getSprite,initialize,configureRegions,invoke};
}
