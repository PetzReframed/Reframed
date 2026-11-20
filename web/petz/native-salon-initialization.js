import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeSalonConstruction,nativeSalonTables,isNativeSalonAreaTable} from './native-salon-construction.js';
import {createNativeDownloadAreaLoading} from './native-download-area-loading.js';
import {createNativeDownloadAreaInitialization} from './native-download-area-initialization.js';
import {createNativeAdoptionAreaInitialization} from './native-adoption-area-initialization.js';
import {createNativeRegionAdd} from './native-region-add.js';
import {createNativeSceneMembership} from './native-scene-membership.js';
import {createNativeClothesCloset,registerNativeSalonClosetTables} from './native-clothes-closet.js';
// Original Salon.env GetSprite 100051e0, RealInitArea 10004580..100046ed (with the pfvector
// helpers 10005420 (grow), 10005460 (copy) and 10005400 (clear the slot)) and SetAdjRegion 10004c40.
export const NATIVE_SALON_LEDGE=Object.freeze([0x6e,0x181,0x190,0x195]);
export const NATIVE_SALON_REGION=Object.freeze([0x4b,0x15e,0x3b6,0x28a]);
export function createNativeSalonInitialization(world){
 const call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native Salon requires ${n}.`);const r=world[n](...a);if(r?.then)throw Error(`Native Salon requires synchronous ${n}.`);return r;},use=(n,f,...a)=>world[n]===undefined?f(...a):call(n,...a),nil=x=>x===null||x===0;
 function allocate(n){const p=call('allocateNativePetConstruction',Math.max(n>>>0,1));if(!nil(p)){nativeRuntimeMemoryFor(p).bytes(p).fill(0);return p;}const e=call('getRawMemoryErrorState');e.parameter=String(n|0);e.code=1;call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);throw Object.assign(Error('Native Salon allocation failed.'),{nativeCode:e.code});}
 // Selector 0 builds the Area (0xca0 bytes); selectors 1 to 4 an 8-byte XDownload with the module's table 9504.
 function getSprite(module,info,library){const selector=info.field308>>>0;if(selector>4)return null;const t=nativeSalonTables(module);
  if(selector===0){const raw=allocate(0xca0),area=createNativeSalonConstruction(world).construct(raw,module,1);use('initializeNativeSalonDownload',(a,i,l)=>createNativeDownloadAreaLoading(world).initialize(a,i,l),area,info,library);return area.fieldae8;}
  const raw=allocate(8),h=nativeRuntimeMemoryFor(raw),v=createNativeHeapRecordViews(h,raw);v.pointers.add(0);v.pointers.add(4);const target=v.record(0,8);target.field0={address:0x5aa31c};target.field4=null;target.field0=t.secondary;target.field4=library;return target;
 }
 function frame(area,n,body){const h=nativeRuntimeMemoryFor(area),b=call('getNativeSalonInitializationStackBytes',area,n);if(!(b instanceof Uint8Array)||b.length!==n)throw Error('Native Salon requires exact automatic bytes.');const raw=h.registerStackStorage(b);try{const r=body(h,raw);h.releaseStackStorage(raw);return r;}catch(e){if(Number.isInteger(e?.nativeCode))h.releaseStackStorage(raw);throw e;}}
 function record(h,p,o,n,pointers=[]){const owner=h.owner(p),start=h.bytes(p).byteOffset-h.bytes(owner).byteOffset,v=createNativeHeapRecordViews(h,owner);for(const x of pointers)v.pointers.add(start+o+x);return v.record(start+o,n);}
 // 10005420/10005460: grow to max(need, 2*capacity, 1) and copy; 10005400 clears the new slot.
 function append(area,offset,value){const h=nativeRuntimeMemoryFor(area),k=n=>'field'+(offset+n).toString(16),need=(area[k(4)]+1)|0,capacity=area[k(8)];
  if(need>capacity){const grown=Math.max(need,Math.max(capacity<<1,1)),old=area[k(0)];area[k(8)]=grown;const fresh=allocate(Math.imul(grown,4));area[k(0)]=fresh;for(let i=0;i<area[k(4)];i++)h.writePointer(fresh,i*4,h.readPointer(old,i*4));if(!nil(old))call('freeNativePetConstruction',old);}
  area[k(4)]=need;h.writePointer(area[k(0)],(need-1)*4,null);h.writePointer(area[k(0)],(need-1)*4,value);}
 // SetAdjRegion 10004c40: one rectangle appended to region +d0 (XRegion::RealAppend 47b240).
 function configureRegions(area){if(!isNativeSalonAreaTable(area.field0))throw Error('Native Salon requires canonical captured Area.');return frame(area,16,(h,raw)=>{const rect=record(h,raw,0,16);
  [rect.field0,rect.field4,rect.field8,rect.fieldc]=NATIVE_SALON_REGION;createNativeRegionAdd(world).add(record(h,area.field668,0xd0,52,[0,12]),rect);});}
 // RealInitArea 10004580: DownloadArea 4b0060; the tub Ledge (module table 94f4) appended to +658
 // with its index in +664; the closet (PetzNew(0x3d34), Sprite_CClo 4e54a0, the module tables)
 // published in g_CClo, InitCClo(GetNewSessionID(1000), library) and moved inside the Area (+14).
 function initialize(area){if(!isNativeSalonAreaTable(area.field0))throw Error('Native Salon requires canonical captured Area.');const module=area.field0.module,t=registerNativeSalonClosetTables(module);
  return frame(area,0x20,(h,raw)=>{const rect=record(h,raw,0x10,16);
   use('initializeNativeSalonDownloadArea',a=>createNativeDownloadAreaInitialization(world).initialize(a),area);
   const p=allocate(48);let ledge=null;[rect.field0,rect.field4,rect.field8,rect.fieldc]=NATIVE_SALON_LEDGE;
   try{ledge=createNativeAdoptionAreaInitialization(world).constructLedge(p,rect,1,1);}catch(e){if(Number.isInteger(e?.nativeCode))call('freeNativePetConstruction',p);throw e;}
   ledge.field0=t.ledge;append(area,0x658,ledge);area.field664=(area.field65c-1)|0;
   const closets=createNativeClothesCloset(world),raw2=allocate(0x3d34),closet=closets.construct(raw2,1),s=closet.execution;
   s.field0=t.closet;s.field364c.field0=t.closetMember;s.field3d28.field0=t.closetHead;world.global66ab98=closet;
   closets.init(closet,call('mapNativeLoadInfoId',1000),area.fieldaec); //GetNewSessionID 4ac930
   createNativeSceneMembership(world).moveToArea(world.global66a810,world.global66ab98,area,-1);}); //Host::MoveAlpoInside 4c1c60
 }
 function invoke(area,table,slot,...args){if(isNativeSalonAreaTable(table)){if(slot===0x30)return initialize(area);if(slot===0xf4)return configureRegions(area);}return call('invokeUnknownNativeSalonVirtual',area,table,slot,...args);}
 return{getSprite,initialize,configureRegions,invoke};
}
