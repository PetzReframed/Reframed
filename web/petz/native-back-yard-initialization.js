import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeBackYardConstruction,nativeBackYardTables,isNativeBackYardAreaTable} from './native-back-yard-construction.js';
import {createNativeDownloadAreaLoading} from './native-download-area-loading.js';
import {createNativeDownloadAreaInitialization} from './native-download-area-initialization.js';
import {createNativeAdoptionAreaInitialization} from './native-adoption-area-initialization.js';
import {createNativeFamilyRoomLair} from './native-family-room-lair.js';
import {createNativeSceneMembership} from './native-scene-membership.js';
import {createNativeRegionAdd} from './native-region-add.js';
import {createNativePetUtilitySprites} from './native-pet-utility-sprites.js';
import {createNativeBackYardBehavior} from './native-back-yard-behavior.js';
// Original Back Yard.env GetSprite 10003bb0, RealInitArea 100029e0..10002f0b,
// SetAdjRegion 10002730..100029b8 and the pfvector helpers 10003f20 (append
// slot), 10003fd0 (reserve) and 10004060 (clear the new tail).
export const NATIVE_BACK_YARD_LEDGES=Object.freeze([[[0x28,0x93,0x1e0,0x98],1,1],[[0x371,0x4f,0x390,0x5f],0,1]]);
export const NATIVE_BACK_YARD_LAIRS=Object.freeze([[-0x32,0x2bc,-0x31,0x2bd],[0x44c,0x113,0x44d,0x114]]);
// SetAdjRegion: region offset in the Area's adjective regions (+668) and rectangle, in append order.
const RESTORED_REGIONS=[[0,[50,325,260,455]],
 [104,[0,287,725,768]],
 [104,[725,331,1024,768]],
 [104,[918,261,1024,331]],
 [104,[725,287,757,312]],
 [104,[773,321,866,331]],
 [104,[875,312,918,331]],
 [104,[875,261,918,283]],
 [156,[0,163,221,280]],
 [156,[240,163,470,280]],
 [156,[486,163,541,280]],
 [156,[541,173,582,280]],
 [156,[582,200,620,280]],
 [156,[620,163,720,277]],
 [156,[881,147,964,255]],
 [208,[75,350,950,700]],
 [260,[700,300,950,350]],
 [416,[50,325,260,455]],
 [416,[500,400,900,700]],
 [468,[795,350,796,351]],
 [468,[75,325,76,326]],
 [468,[425,325,426,326]]];
export const NATIVE_BACK_YARD_REGIONS=Object.freeze([[0xd0,[0,0x154,0x400,0x300]],[0xd0,[0,0x13b,0x37a,0x154]],[0xd0,[0,0x118,0x2e4,0x13b]],
 [0x68,[0,0x118,0x15e,0x1a9]],[0x68,[0,0x11f,0x2d5,0x300]],[0x68,[0x2d5,0x14b,0x400,0x300]],[0x68,[0x396,0x105,0x400,0x14b]],[0x68,[0x2d5,0x11f,0x2f5,0x138]],
 [0x68,[0x305,0x141,0x362,0x14b]],[0x68,[0x36b,0x138,0x396,0x14b]],[0x68,[0x36b,0x105,0x396,0x11b]],[0,[0,0x118,0x15e,0x1a9]],[0x1a0,[0,0x118,0x15e,0x1a9]],[0x9c,[0x320,0x1e,0x398,0xfa]]]);
const cstring=s=>Uint8Array.from(s+'\0',c=>c.charCodeAt(0));
export function createNativeBackYardInitialization(world){
 const call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native Back Yard requires ${n}.`);const r=world[n](...a);if(r?.then)throw Error(`Native Back Yard requires synchronous ${n}.`);return r;},use=(n,f,...a)=>world[n]===undefined?f(...a):call(n,...a),nil=x=>x===null||x===0;
 const rand=()=>call('nextRandom')>>2,rand2=(lo,hi)=>{const span=(hi-lo)|0;return span<=0?lo:(lo+rand()%((span+1)|0))|0;}; //rand2 490bc0
 function allocate(n){const p=call('allocateNativePetConstruction',Math.max(n>>>0,1));if(!nil(p)){nativeRuntimeMemoryFor(p).bytes(p).fill(0);return p;}const e=call('getRawMemoryErrorState');e.parameter=String(n|0);e.code=1;call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);throw Object.assign(Error('Native Back Yard allocation failed.'),{nativeCode:e.code});}
 function getSprite(module,info,library){const selector=info.field308>>>0;if(selector>4)return null;const t=nativeBackYardTables(module);
  if(selector===0){const raw=allocate(0xd00),area=createNativeBackYardConstruction(world).construct(raw,module,1);use('initializeNativeBackYardDownload',(a,i,l)=>createNativeDownloadAreaLoading(world).initialize(a,i,l),area,info,library);return area.fieldae8;}
  const raw=allocate(8),h=nativeRuntimeMemoryFor(raw),v=createNativeHeapRecordViews(h,raw);v.pointers.add(0);v.pointers.add(4);const target=v.record(0,8);target.field0={address:0x5aa31c};target.field4=null;target.field0=t.secondary;target.field4=library;return target;
 }
 function frame(area,n,body){const h=nativeRuntimeMemoryFor(area),b=call('getNativeBackYardInitializationStackBytes',area,n);if(!(b instanceof Uint8Array)||b.length!==n)throw Error('Native Back Yard requires exact automatic bytes.');const raw=h.registerStackStorage(b);try{const r=body(h,raw);h.releaseStackStorage(raw);return r;}catch(e){if(Number.isInteger(e?.nativeCode))h.releaseStackStorage(raw);throw e;}}
 function record(h,p,o,n,pointers=[]){const owner=h.owner(p),start=h.bytes(p).byteOffset-h.bytes(owner).byteOffset,v=createNativeHeapRecordViews(h,owner);for(const x of pointers)v.pointers.add(start+o+x);return v.record(start+o,n);}
 const grow=(area,offset,required)=>{const h=nativeRuntimeMemoryFor(area),k=n=>'field'+(offset+n).toString(16),capacity=area[k(8)];
  if(required>capacity){const grown=Math.max(required,Math.max(capacity<<1,1)),old=area[k(0)];area[k(8)]=grown;const fresh=allocate(Math.imul(grown,4)),count=area[k(4)];area[k(0)]=fresh;for(let i=0;i<count;i++)h.writePointer(fresh,i*4,null);for(let i=0;i<area[k(4)];i++)h.writePointer(area[k(0)],i*4,h.readPointer(old,i*4));if(!nil(old))call('freeNativePetConstruction',old);}};
 // 10003f20: make room for one more slot and answer it (cleared); the caller stores the pointer.
 function append(area,offset,value){const h=nativeRuntimeMemoryFor(area),k=n=>'field'+(offset+n).toString(16);grow(area,offset,(area[k(4)]+1)|0);const count=(area[k(4)]+1)|0;area[k(4)]=count;h.writePointer(area[k(0)],(count-1)*4,null);h.writePointer(area[k(0)],(count-1)*4,value);}
 // 10003fd0 reserve, then 10004060 clears the new tail before the count is set.
 function resize(area,offset,required){const h=nativeRuntimeMemoryFor(area),k=n=>'field'+(offset+n).toString(16);grow(area,offset,required);const count=area[k(4)];if(count<required)for(let i=count;i<required;i++)h.writePointer(area[k(0)],i*4,null);area[k(4)]=required;}
 function configureRegions(area){return frame(area,16,(h,raw)=>{const rect=record(h,raw,0,16),add=createNativeRegionAdd(world).add;
  const regions=world.restoredRoomSet?.['Back Yard']?RESTORED_REGIONS:NATIVE_BACK_YARD_REGIONS;
  for(const [offset,r] of regions){rect.field0=r[0];rect.field4=r[1];rect.field8=r[2];rect.fieldc=r[3];add(record(h,area.field668,offset,52,[0,12]),rect);}});}
 // RealInitArea 100029e0.
 function initialize(area){if(!isNativeBackYardAreaTable(area.field0))throw Error('Native Back Yard requires canonical captured Area.');const module=area.field0.module,t=nativeBackYardTables(module);
  return frame(area,0x50,(h,raw)=>{const rect=record(h,raw,0x10,16);
   use('initializeNativeBackYardDownloadArea',a=>createNativeDownloadAreaInitialization(world).initialize(a),area);
   const ledges=world.restoredRoomSet?.['Back Yard']?[NATIVE_BACK_YARD_LEDGES[0],[[675,90,765,105],0,1]]:NATIVE_BACK_YARD_LEDGES;
   for(const [row,first,second] of ledges){const p=allocate(48);let ledge;rect.field0=row[0];rect.field4=row[1];rect.field8=row[2];rect.fieldc=row[3];
    try{ledge=createNativeAdoptionAreaInitialization(world).constructLedge(p,rect,first,second);}catch(e){if(Number.isInteger(e?.nativeCode))call('freeNativePetConstruction',p);throw e;}
    ledge.field0=t.ledge;append(area,0x658,ledge);}
   if(call('getShlGlobals').field278!==1){
    resize(area,0x680,2);const lairs=createNativeFamilyRoomLair(world);
    for(let i=0;i<2;i++){const p=allocate(0x3c6c);let actor;try{actor=lairs.construct(p,module);}catch(e){if(Number.isInteger(e?.nativeCode))call('freeNativePetConstruction',p);throw e;}
     h.writePointer(area.field680,i*4,actor);const captured=actor.execution.field0,library=area.fieldaec;[rect.field0,rect.field4,rect.field8,rect.fieldc]=NATIVE_BACK_YARD_LAIRS[i];
     const id=call('mapNativeLoadInfoId',1000);lairs.invoke(actor,captured,0x2d8,id,library,null,rect);}
    for(let i=0;i<2;i++)createNativeSceneMembership(world).moveToArea(world.global66a810,h.readPointer(area.field680,i*4),area,-1); //Area +14
   }
   // The ambient-sound state: five sound groups with a draw each, their pans and the next flower check.
   const pan=()=>rand()%100<50?rand2(-90,-50):rand2(50,90);
   area.flagc7c=Number(rand()%100<25);area.flagc7d=Number(rand()%100<5);area.fieldc80=0;area.fieldc84=pan();
   area.fieldc8c=0;area.flagc88=Number(rand()%100<5);area.fieldc90=pan();area.fieldc98=0;area.flagc94=Number(rand()%100<5);area.fieldc9c=pan();
   area.flagca0=Number(rand()%100<5);area.fieldca8=(call('getShlGlobals').field368+0x960)|0;area.flagca1=Number(rand()%100<5);area.fieldca4=pan();
   for(let o=0xcd4;o<=(world.restoredRoomSet?.['Back Yard']?0xce0:0xcf0);o+=4)area['field'+o.toString(16)]=0;area.fieldcac=null;area.fieldcb4=0;
   // The DistantDog stimulus: an EXE Sprite_Util with the module's tables, adjective 0 = 5.
   const utilities=createNativePetUtilitySprites(area,world),p=allocate(0x3c6c);let util;
   try{util=utilities.construct(p,1);}catch(e){if(Number.isInteger(e?.nativeCode))call('freeNativePetConstruction',p);throw e;}
   const s=util.execution;s.field0=t.util;s.field364c.field0=t.utilMember;s.field3c60.field0=t.utilHead;area.fieldcb0=util;
   utilities.initialize(area.fieldcb0,call('mapNativeLoadInfoId',4000),null); //Sprite_Util::InitUtil 4eadf0
   h.bytes(area.fieldcb0,0x3696,11).set(cstring('DistantDog'));
   area.fieldcb0.execution.field3ac4=5; //+190 SetAdjValue(0,5) 4206d0: +3ac4 + 0*4
   // GoalDistantDogBarking (0x4e91) registered with the Area's library.
   use('registerNativeBackYardGoal',(m,l,goal)=>createNativeBackYardBehavior(world).register(m,l,goal),module,area.fieldaec,record(h,raw,0x24,0x2c));
  });}
 function invoke(area,table,slot,...args){if(isNativeBackYardAreaTable(table)){if(slot===0x30)return initialize(area);if(slot===0xf4)return configureRegions(area);}return call('invokeUnknownNativeBackYardVirtual',area,table,slot,...args);}
 return{getSprite,initialize,configureRegions,invoke};
}
