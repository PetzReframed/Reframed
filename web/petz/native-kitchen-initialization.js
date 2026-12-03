import {kitchenOutlet} from './native-restored-room-outlets.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeKitchenConstruction,nativeKitchenTables,isNativeKitchenAreaTable} from './native-kitchen-construction.js';
import {createNativeDownloadAreaLoading} from './native-download-area-loading.js';
import {createNativeDownloadAreaInitialization} from './native-download-area-initialization.js';
import {createNativeAdoptionAreaInitialization} from './native-adoption-area-initialization.js';
import {createNativeFamilyRoomLair} from './native-family-room-lair.js';
import {createNativeSceneMembership} from './native-scene-membership.js';
import {createNativeRegionAdd} from './native-region-add.js';
// Original Kitchen.env GetSprite 10003260, RealInitArea 10002660..10002aab,
// SetAdjRegion 10002d20..10002dcc and the pfvector helpers 100033d0/10003480.
export function createNativeKitchenInitialization(world){
 const call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native Kitchen requires ${n}.`);const r=world[n](...a);if(r?.then)throw Error(`Native Kitchen requires synchronous ${n}.`);return r;},use=(n,f,...a)=>world[n]===undefined?f(...a):call(n,...a),nil=x=>x===null||x===0;
 function allocate(n){const p=call('allocateNativePetConstruction',Math.max(n>>>0,1));if(!nil(p)){nativeRuntimeMemoryFor(p).bytes(p).fill(0);return p;}const e=call('getRawMemoryErrorState');e.parameter=String(n|0);e.code=1;call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);throw Object.assign(Error('Native Kitchen allocation failed.'),{nativeCode:e.code});}
 function getSprite(module,info,library){const selector=info.field308>>>0;if(selector>4)return null;const t=nativeKitchenTables(module);
  if(selector===0){const raw=allocate(0xcc0),area=createNativeKitchenConstruction(world).construct(raw,module,1);use('initializeNativeKitchenDownload',(a,i,l)=>createNativeDownloadAreaLoading(world).initialize(a,i,l),area,info,library);return area.fieldae8;}
  const raw=allocate(8),h=nativeRuntimeMemoryFor(raw),v=createNativeHeapRecordViews(h,raw);v.pointers.add(0);v.pointers.add(4);const target=v.record(0,8);target.field0={address:0x5aa31c};target.field4=null;target.field0=t.secondary;target.field4=library;return target;
 }
 function frame(area,n,body){const h=nativeRuntimeMemoryFor(area),b=call('getNativeKitchenInitializationStackBytes',area,n);if(!(b instanceof Uint8Array)||b.length!==n)throw Error('Native Kitchen requires exact automatic bytes.');const raw=h.registerStackStorage(b);try{const r=body(h,raw);h.releaseStackStorage(raw);return r;}catch(e){if(Number.isInteger(e?.nativeCode))h.releaseStackStorage(raw);throw e;}}
 function record(h,p,o,n,pointers=[]){const owner=h.owner(p),start=h.bytes(p).byteOffset-h.bytes(owner).byteOffset,v=createNativeHeapRecordViews(h,owner);for(const x of pointers)v.pointers.add(start+o+x);return v.record(start+o,n);}
 // 100033d0: grow to max(count+1, max(capacity*2,1)), zero only the old
 // count, copy it, free the old storage; then append a cleared slot.
 function append(area,offset,value){const h=nativeRuntimeMemoryFor(area),k=n=>'field'+(offset+n).toString(16),required=(area[k(4)]+1)|0,capacity=area[k(8)];
  if(required>capacity){const grown=Math.max(required,Math.max(capacity<<1,1)),old=area[k(0)];area[k(8)]=grown;const fresh=allocate(Math.imul(grown,4)),count=area[k(4)];area[k(0)]=fresh;for(let i=0;i<count;i++)h.writePointer(fresh,i*4,null);for(let i=0;i<area[k(4)];i++)h.writePointer(area[k(0)],i*4,h.readPointer(old,i*4));if(!nil(old))call('freeNativePetConstruction',old);}
  const count=(area[k(4)]+1)|0;area[k(4)]=count;h.writePointer(area[k(0)],(count-1)*4,null);h.writePointer(area[k(0)],(count-1)*4,value);}
 // 10003480 reserve, then 10003510 clears the new tail before the count is set.
 function resize(area,offset,required){const h=nativeRuntimeMemoryFor(area),k=n=>'field'+(offset+n).toString(16),capacity=area[k(8)];
  if(required>capacity){const grown=Math.max(required,Math.max(capacity<<1,1)),old=area[k(0)];area[k(8)]=grown;const fresh=allocate(Math.imul(grown,4)),count=area[k(4)];area[k(0)]=fresh;for(let i=0;i<count;i++)h.writePointer(fresh,i*4,null);for(let i=0;i<area[k(4)];i++)h.writePointer(area[k(0)],i*4,h.readPointer(old,i*4));if(!nil(old))call('freeNativePetConstruction',old);}
  const count=area[k(4)];if(count<required)for(let i=count;i<required;i++)h.writePointer(area[k(0)],i*4,null);area[k(4)]=required;}
 function configureRegions(area){return frame(area,16,(h,raw)=>{const rect=record(h,raw,0,16),add=createNativeRegionAdd(world).add,set=r=>{rect.field0=r[0];rect.field4=r[1];rect.field8=r[2];rect.fieldc=r[3];};
  if(world.restoredRoomSet?.Kitchen){
   for(const wall of [[241,0,356,64],[242,64,349,78],[244,78,353,150],[679,0,925,86],[925,0,1024,75],[674,86,727,148],[893,86,922,147],[749,100,860,148]]){
    set(wall);add(record(h,area.field668,0x9c,52,[0,12]),rect);
   }
   return;
  }
  set([0xe0,0xad,0x3d8,0xbc]);add(record(h,area.field668,0x9c,52,[0,12]),rect);
  set([0,0x164,0x400,0x300]);add(record(h,area.field668,0xd0,52,[0,12]),rect);
  set(kitchenOutlet);add(record(h,area.field668,0x2a4,52,[0,12]),rect);});}
 const LEDGES=[[0x2f3,0x55,0x35a,0x59],[0x281,0xaf,0x39b,0xb2],[0x112,0xaf,0x1aa,0xb2],[0x3a9,0x47,0x400,0x4c]];
 const LAIRS=[[0xed,0x160,0xee,0x161],[0x3ef,0x160,0x3f0,0x161],[0x44c,0x1c2,0x44d,0x1c3]];
 function initialize(area){if(!isNativeKitchenAreaTable(area.field0))throw Error('Native Kitchen requires canonical captured Area.');const module=area.field0.module,t=nativeKitchenTables(module);
  return frame(area,0x30,(h,raw)=>{const rect=record(h,raw,0x14,16);
   use('initializeNativeKitchenDownloadArea',a=>createNativeDownloadAreaInitialization(world).initialize(a),area);
   const ledges=world.restoredRoomSet?.Kitchen?[[728,88,891,93,0],[275,150,425,165],[620,150,930,165]]:LEDGES;
   for(const row of ledges){const p=allocate(48);let ledge;rect.field0=row[0];rect.field4=row[1];rect.field8=row[2];rect.fieldc=row[3];
    try{ledge=createNativeAdoptionAreaInitialization(world).constructLedge(p,rect,1,row[4]??1);}catch(e){if(Number.isInteger(e?.nativeCode))call('freeNativePetConstruction',p);throw e;}
    ledge.field0=t.ledge;append(area,0x658,ledge);}
   if(call('getShlGlobals').field278!==1){
    resize(area,0x680,3);const lairs=createNativeFamilyRoomLair(world);
    for(let i=0;i<3;i++){const p=allocate(0x3c6c);let actor;try{actor=lairs.construct(p,module);}catch(e){if(Number.isInteger(e?.nativeCode))call('freeNativePetConstruction',p);throw e;}
     h.writePointer(area.field680,i*4,actor);const captured=actor.execution.field0,library=area.fieldaec;rect.field0=LAIRS[i][0];rect.field4=LAIRS[i][1];rect.field8=LAIRS[i][2];rect.fieldc=LAIRS[i][3];
     const id=call('mapNativeLoadInfoId',1000);lairs.invoke(actor,captured,0x2d8,id,library,null,rect);}
    for(let i=0;i<3;i++)createNativeSceneMembership(world).moveToArea(world.global66a810,h.readPointer(area.field680,i*4),area,-1);
   }
   const roll=call('nextRandom');area.fieldc98=0;area.fieldc9c=-9000;area.flagc94=Number(((roll>>2)%100)<5);
  });}
 function invoke(area,table,slot,...args){if(isNativeKitchenAreaTable(table)){if(slot===0x30)return initialize(area);if(slot===0xf4)return configureRegions(area);}return call('invokeUnknownNativeKitchenVirtual',area,table,slot,...args);}
 return{getSprite,initialize,configureRegions,invoke};
}
