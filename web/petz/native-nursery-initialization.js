import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeNurseryConstruction,nativeNurseryTables,isNativeNurseryAreaTable} from './native-nursery-construction.js';
import {createNativeDownloadAreaLoading} from './native-download-area-loading.js';
import {createNativeDownloadAreaInitialization} from './native-download-area-initialization.js';
import {createNativeAdoptionAreaInitialization} from './native-adoption-area-initialization.js';
import {createNativeRegionAdd} from './native-region-add.js';
// Original Nursery.env GetSprite2f40, RealInitArea2d20 and regions2ad0.
export function createNativeNurseryInitialization(world){
 const call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native Nursery requires ${n}.`);const r=world[n](...a);if(r?.then)throw Error(`Native Nursery requires synchronous ${n}.`);return r;},use=(n,f,...a)=>world[n]===undefined?f(...a):call(n,...a),nil=x=>x===null||x===0;
 function allocate(n,allocator=world.allocateNativePetConstruction){if(typeof allocator!=='function')throw Error('Native Nursery requires allocator.');const p=allocator.call(world,Math.max(n>>>0,1));if(p?.then)throw Error('Native Nursery requires synchronous allocator.');if(!nil(p)){nativeRuntimeMemoryFor(p).bytes(p).fill(0);return p;}const e=call('getRawMemoryErrorState');e.parameter=String(n|0);e.code=1;call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);throw Object.assign(Error('Native Nursery allocation failed.'),{nativeCode:e.code});}
 function getSprite(module,info,library){const selector=info.field308>>>0;if(selector>4)return null;const t=nativeNurseryTables(module);
  if(selector===0){const raw=allocate(0xc84),area=createNativeNurseryConstruction(world).construct(raw,module,1,true);use('initializeNativeNurseryDownload',(a,i,l)=>createNativeDownloadAreaLoading(world).initialize(a,i,l),area,info,library);return area.fieldae8;}
  const raw=allocate(8),h=nativeRuntimeMemoryFor(raw),v=createNativeHeapRecordViews(h,raw);v.pointers.add(0);v.pointers.add(4);const target=v.record(0,8);target.field0={address:0x5aa31c};target.field4=null;target.field0=t.secondary;target.field4=library;return target;
 }
 function frame(area,n,body){const h=nativeRuntimeMemoryFor(area),b=call('getNativeNurseryInitializationStackBytes',area,n);if(!(b instanceof Uint8Array)||b.length!==n)throw Error('Native Nursery requires exact automatic bytes.');const raw=h.registerStackStorage(b);try{const r=body(h,raw);h.releaseStackStorage(raw);return r;}catch(e){if(Number.isInteger(e?.nativeCode))h.releaseStackStorage(raw);throw e;}}
 function record(h,p,o,n,pointers=[]){const owner=h.owner(p),start=h.bytes(p).byteOffset-h.bytes(owner).byteOffset,v=createNativeHeapRecordViews(h,owner);for(const x of pointers)v.pointers.add(start+o+x);return v.record(start+o,n);}
 function configureRegions(area){return frame(area,16,(h,raw)=>{const rect=record(h,raw,0,16),add=createNativeRegionAdd(world).add;let target=record(h,area.field668,0xd0,52,[0,12]);rect.field0=75;rect.field4=350;rect.field8=950;rect.fieldc=650;add(target,rect);rect.field0=507;target=record(h,area.field668,0x2a4,52,[0,12]);rect.field4=367;rect.field8=553;rect.fieldc=426;add(target,rect);});}
 function initialize(area){const module=area.field0.module;if(!isNativeNurseryAreaTable(area.field0))throw Error('Native Nursery requires canonical captured Area.');return frame(area,48,(h,raw)=>{
  const views=createNativeHeapRecordViews(h,raw),dv=new DataView(raw.buffer,raw.byteOffset,raw.length),put=(o,x)=>dv.setInt32(o,x,true),get=o=>dv.getInt32(o,true),p=(o,x)=>h.writePointer(raw,o,x),r=o=>h.readPointer(raw,o);let active=-1,pending=null;
  use('initializeNativeNurseryDownloadArea',a=>createNativeDownloadAreaInitialization(world).initialize(a),area);const allocator=world.allocateNativePetConstruction,t=nativeNurseryTables(module);
  function reserve(required,second){let capacity=area.field660;if(required<=capacity)return;const grown=Math.max(required,1,capacity<<1);if(second){put(8,capacity<<1);put(12,required);put(4,1);p(0,area.field658);}const old=second?r(0):area.field658;area.field660=grown;const fresh=allocate(Math.imul(grown,4),second?allocator:world.allocateNativePetConstruction),count=area.field65c;area.field658=fresh;for(let i=0;i<count;i++)h.writePointer(fresh,i*4,null);const copied=area.field65c,dst=area.field658,src=second?r(0):old;for(let i=0;i<copied;i++)h.writePointer(dst,i*4,h.readPointer(src,i*4));if(!nil(src)){call('freeNativePetConstruction',src);if(second)p(0,null);}}
  // The pending ledge allocation (the EH local at +c) stays a JS local: publishing its raw bytes in the
  // automatic slot before the Ledge ctor made them the heap's reference for the ledge, so the stored
  // pointers resolved to bytes without the ledge's fields (GetLedgeList 4ae420 then skipped or failed).
  try{for(let index=0;index<2;index++){const allocation=allocate(48,allocator);pending=allocation;active=index;let ledge=null;if(!nil(allocation)){const rect=views.record(index===0?16:32,16),values=index===0?[710,299,840,304]:[150,348,375,353];for(let j=0;j<4;j++)rect['field'+(j*4).toString(16)]=values[j];ledge=createNativeAdoptionAreaInitialization(world).constructLedge(allocation,rect,0,1);ledge.field0=t.ledge;}const required=(area.field65c+1)|0;active=-1;reserve(required,index===1);const count=(area.field65c+1)|0,storage=area.field658;area.field65c=count;h.writePointer(storage,(count-1)*4,null);h.writePointer(storage,(count-1)*4,ledge);}}
  catch(e){if(Number.isInteger(e?.nativeCode)&&active>=0)call('freeNativePetConstruction',pending);throw e;}
 });}
 function invoke(area,table,slot,...args){if(world.invokeNativeNurseryVirtual!==undefined)return call('invokeNativeNurseryVirtual',area,table,slot,...args);if(isNativeNurseryAreaTable(table)){if(slot===0x30)return initialize(area);if(slot===0xf4)return configureRegions(area);}return call('invokeUnknownNativeNurseryVirtual',area,table,slot,...args);}
 return{getSprite,initialize,configureRegions,invoke};
}
