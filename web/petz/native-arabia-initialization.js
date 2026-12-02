import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeArabiaConstruction,nativeArabiaTables,isNativeArabiaAreaTable} from './native-arabia-construction.js';
import {createNativeDownloadAreaLoading} from './native-download-area-loading.js';
import {createNativeDownloadAreaInitialization} from './native-download-area-initialization.js';
import {createNativeAdoptionAreaInitialization} from './native-adoption-area-initialization.js';
import {createNativeRegionAdd} from './native-region-add.js';
import {createNativeReferenceLink} from './native-reference-link.js';
// Original Arabia.env GetSprite 10002240, RealInitArea 10001870..10001a33,
// SetAdjRegion 100017d0..10001848 and the pfvector helpers 100026b0/100026f0.
export function createNativeArabiaInitialization(world){
 const call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native Arabia requires ${n}.`);const r=world[n](...a);if(r?.then)throw Error(`Native Arabia requires synchronous ${n}.`);return r;},use=(n,f,...a)=>world[n]===undefined?f(...a):call(n,...a),nil=x=>x===null||x===0;
 function allocate(n){const p=call('allocateNativePetConstruction',Math.max(n>>>0,1));if(!nil(p)){nativeRuntimeMemoryFor(p).bytes(p).fill(0);return p;}const e=call('getRawMemoryErrorState');e.parameter=String(n|0);e.code=1;call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);throw Object.assign(Error('Native Arabia allocation failed.'),{nativeCode:e.code});}
 function getSprite(module,info,library){const selector=info.field308>>>0;if(selector>4)return null;const t=nativeArabiaTables(module);
  if(selector===0){const raw=allocate(0xcb4),area=createNativeArabiaConstruction(world).construct(raw,module,1);use('initializeNativeArabiaDownload',(a,i,l)=>createNativeDownloadAreaLoading(world).initialize(a,i,l),area,info,library);return area.fieldae8;}
  const raw=allocate(8),h=nativeRuntimeMemoryFor(raw),v=createNativeHeapRecordViews(h,raw);v.pointers.add(0);v.pointers.add(4);const target=v.record(0,8);target.field0={address:0x5aa31c};target.field4=null;target.field0=t.secondary;target.field4=library;return target;
 }
 function frame(area,n,body){const h=nativeRuntimeMemoryFor(area),b=call('getNativeArabiaInitializationStackBytes',area,n);if(!(b instanceof Uint8Array)||b.length!==n)throw Error('Native Arabia requires exact automatic bytes.');const raw=h.registerStackStorage(b);try{const r=body(h,raw);h.releaseStackStorage(raw);return r;}catch(e){if(Number.isInteger(e?.nativeCode))h.releaseStackStorage(raw);throw e;}}
 function record(h,p,o,n,pointers=[]){const owner=h.owner(p),start=h.bytes(p).byteOffset-h.bytes(owner).byteOffset,v=createNativeHeapRecordViews(h,owner);for(const x of pointers)v.pointers.add(start+o+x);return v.record(start+o,n);}
 // 100026b0 then 100026f0: grow to max(count+1, max(capacity*2,1)), clear and
 // copy the old count, free the old storage; 10002690 clears the new slot.
 function append(area,offset,value){const h=nativeRuntimeMemoryFor(area),k=n=>'field'+(offset+n).toString(16),required=(area[k(4)]+1)|0,capacity=area[k(8)];
  if(required>capacity){const grown=Math.max(required,Math.max(capacity<<1,1)),old=area[k(0)];area[k(8)]=grown;const fresh=allocate(Math.imul(grown,4)),count=area[k(4)];area[k(0)]=fresh;for(let i=0;i<count;i++)h.writePointer(fresh,i*4,null);for(let i=0;i<area[k(4)];i++)h.writePointer(area[k(0)],i*4,h.readPointer(old,i*4));if(!nil(old))call('freeNativePetConstruction',old);}
  const count=(area[k(4)]+1)|0;area[k(4)]=count;h.writePointer(area[k(0)],(count-1)*4,null);h.writePointer(area[k(0)],(count-1)*4,value);}
 // SetAdjRegion 100017d0: two rectangles appended to region +d0.
 function configureRegions(area){return frame(area,16,(h,raw)=>{const rect=record(h,raw,0,16),add=createNativeRegionAdd(world).add,set=r=>{rect.field0=r[0];rect.field4=r[1];rect.field8=r[2];rect.fieldc=r[3];};
  if(world.restoredRoomSet?.Arabia){for(const row of [[493,53,547,163],[547,13,591,163],[591,0,735,65],[735,0,778,289],[778,0,803,218],[803,0,901,321],[901,0,966,322],[966,0,982,294],[982,0,1008,224],[1008,0,1023,315]]){set(row);add(record(h,area.field668,3*52,52,[0,12]),rect);}return;}
  set([0,0x1ea,0x400,0x300]);add(record(h,area.field668,0xd0,52,[0,12]),rect);
  set([0x99,0x1b4,0x274,0x1ea]);add(record(h,area.field668,0xd0,52,[0,12]),rect);});}
 const LEDGES=[[[0xb1,0x160,0xf2,0x166],0],[[0x14a,0xaa,0x1bd,0xaf],1]];
 // RealInitArea 10001870: DownloadArea 4b0060, two ledges, then the host link and visit flag are cleared.
 function initialize(area){if(!isNativeArabiaAreaTable(area.field0))throw Error('Native Arabia requires canonical captured Area.');const t=nativeArabiaTables(area.field0.module);
  return frame(area,0x30,(h,raw)=>{const rect=record(h,raw,0x14,16);
   use('initializeNativeArabiaDownloadArea',a=>createNativeDownloadAreaInitialization(world).initialize(a),area);
   for(const [row,flag] of (world.restoredRoomSet?.Arabia?[[[337,205,452,210],1],[[807,375,936,380],1],[[174,385,212,389],0],[[210,324,238,328],0],[[508,354,536,358],0]]:LEDGES)){const p=allocate(48);let ledge;rect.field0=row[0];rect.field4=row[1];rect.field8=row[2];rect.fieldc=row[3];
    try{ledge=createNativeAdoptionAreaInitialization(world).constructLedge(p,rect,flag,flag);}catch(e){if(Number.isInteger(e?.nativeCode))call('freeNativePetConstruction',p);throw e;}
    ledge.field0=t.ledge;append(area,0x658,ledge);}
   const host=area.fieldc6c;if(!nil(host.fieldc)){createNativeReferenceLink(world).detach(host);host.fieldc=null;}
   area.flagc84=0;
  });}
 function invoke(area,table,slot,...args){if(isNativeArabiaAreaTable(table)){if(slot===0x30)return initialize(area);if(slot===0xf4)return configureRegions(area);}return call('invokeUnknownNativeArabiaVirtual',area,table,slot,...args);}
 return{getSprite,initialize,configureRegions,invoke};
}
