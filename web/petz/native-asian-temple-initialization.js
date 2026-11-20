import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeAsianTempleConstruction,nativeAsianTempleTables,isNativeAsianTempleAreaTable} from './native-asian-temple-construction.js';
import {createNativeDownloadAreaLoading} from './native-download-area-loading.js';
import {createNativeDownloadAreaInitialization} from './native-download-area-initialization.js';
import {createNativeRegionAdd} from './native-region-add.js';
import {createNativeReferenceLink} from './native-reference-link.js';
// Original AsianTemple.env GetSprite 10002bb0, RealInitArea 10002690..100026d3 and
// SetAdjRegion 10002490..1000253b. The temple has no ledges and no lairs.
export const NATIVE_ASIAN_TEMPLE_REGIONS=Object.freeze([[0,0x1e0,0x400,0x300],[0xbe,0x1a9,0x19f,0x1e0],[0x258,0x1a9,0x316,0x1e0]]);
export function createNativeAsianTempleInitialization(world){
 const call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native AsianTemple requires ${n}.`);const r=world[n](...a);if(r?.then)throw Error(`Native AsianTemple requires synchronous ${n}.`);return r;},use=(n,f,...a)=>world[n]===undefined?f(...a):call(n,...a),nil=x=>x===null||x===0;
 function allocate(n){const p=call('allocateNativePetConstruction',Math.max(n>>>0,1));if(!nil(p)){nativeRuntimeMemoryFor(p).bytes(p).fill(0);return p;}const e=call('getRawMemoryErrorState');e.parameter=String(n|0);e.code=1;call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);throw Object.assign(Error('Native AsianTemple allocation failed.'),{nativeCode:e.code});}
 // Selector 0 builds the Area (0xca0 bytes); selectors 1 to 4 an 8-byte XDownload with the module's table 512c.
 function getSprite(module,info,library){const selector=info.field308>>>0;if(selector>4)return null;const t=nativeAsianTempleTables(module);
  if(selector===0){const raw=allocate(0xca0),area=createNativeAsianTempleConstruction(world).construct(raw,module,1);use('initializeNativeAsianTempleDownload',(a,i,l)=>createNativeDownloadAreaLoading(world).initialize(a,i,l),area,info,library);return area.fieldae8;}
  const raw=allocate(8),h=nativeRuntimeMemoryFor(raw),v=createNativeHeapRecordViews(h,raw);v.pointers.add(0);v.pointers.add(4);const target=v.record(0,8);target.field0={address:0x5aa31c};target.field4=null;target.field0=t.secondary;target.field4=library;return target;
 }
 function frame(area,n,body){const h=nativeRuntimeMemoryFor(area),b=call('getNativeAsianTempleInitializationStackBytes',area,n);if(!(b instanceof Uint8Array)||b.length!==n)throw Error('Native AsianTemple requires exact automatic bytes.');const raw=h.registerStackStorage(b);try{const r=body(h,raw);h.releaseStackStorage(raw);return r;}catch(e){if(Number.isInteger(e?.nativeCode))h.releaseStackStorage(raw);throw e;}}
 function record(h,p,o,n,pointers=[]){const owner=h.owner(p),start=h.bytes(p).byteOffset-h.bytes(owner).byteOffset,v=createNativeHeapRecordViews(h,owner);for(const x of pointers)v.pointers.add(start+o+x);return v.record(start+o,n);}
 // SetAdjRegion 10002490: three rectangles appended to region +d0 (XRegion::RealAppend 47b240).
 function configureRegions(area){return frame(area,16,(h,raw)=>{const rect=record(h,raw,0,16),add=createNativeRegionAdd(world).add;
  for(const r of NATIVE_ASIAN_TEMPLE_REGIONS){[rect.field0,rect.field4,rect.field8,rect.fieldc]=r;add(record(h,area.field668,0xd0,52,[0,12]),rect);}});}
 // RealInitArea 10002690: DownloadArea 4b0060, then the host link and the made-this-visit flag +c84 are cleared.
 function initialize(area){if(!isNativeAsianTempleAreaTable(area.field0))throw Error('Native AsianTemple requires canonical captured Area.');
  use('initializeNativeAsianTempleDownloadArea',a=>createNativeDownloadAreaInitialization(world).initialize(a),area);
  const host=area.fieldc6c;if(!nil(host.fieldc)){createNativeReferenceLink(world).detach(host);host.fieldc=null;}
  area.flagc84=0;}
 function invoke(area,table,slot,...args){if(isNativeAsianTempleAreaTable(table)){if(slot===0x30)return initialize(area);if(slot===0xf4)return configureRegions(area);}return call('invokeUnknownNativeAsianTempleVirtual',area,table,slot,...args);}
 return{getSprite,initialize,configureRegions,invoke};
}
