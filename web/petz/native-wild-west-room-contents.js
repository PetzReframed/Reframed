import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeWildWestProps} from './native-wild-west-props.js';
import {createNativeWildWestPump} from './native-wild-west-pump.js';
import {createNativeWildWestPoster} from './native-wild-west-poster.js';
import {createNativeHostToyInitialization} from './native-host-toy-initialization.js';
import {createNativePetRestoredAdmission} from './native-pet-restored-admission.js';
import {createNativeDownloadLoading} from './native-download-loading.js';
import {createNativeSceneMembership} from './native-scene-membership.js';
import {createNativeToyUpdateVirtuals} from './native-toy-update-virtuals.js';
import {createNativeAlpoDrawPoint} from './native-alpo-draw-point.js';
import {createNativeActorDeletion} from './native-actor-deletion.js';
import {createNativeActorRemoval} from './native-actor-removal.js';
import {nativeFamilyRoomToyKind} from './native-family-room-toy-construction.js';
import {nativeAdoptionBallKind} from './native-adoption-ball-construction.js';
import {nativeStarterToyKind} from './native-adoption-starter-toy-construction.js';
import {nativeKitchenPropKind,nativeScenePropModule} from './native-kitchen-prop-tables.js';
import {castNativeStartupArea} from './native-pet-startup-world-references.js';

const ansi=s=>Uint8Array.from(s+'\0',c=>c.charCodeAt(0)),nil=x=>x===null||x===0;
export const NATIVE_WILD_WEST_FOUND_TOYS=Object.freeze(['Longhorn Skull','Arrowhead','Fossil','Rattlesnake Tail'].map(n=>'\\Resource\\Toyz\\'+n+'.toy'));
export const NATIVE_WILD_WEST_ENTRY_TOYS=Object.freeze(['Desert Tortoise','Tumbleweedz']); //InitFillToyz names: +c98 at (600, 500), +c9c at a fill point
// Wild West.env InitTemp58e0, KillTemp5e40 and RealFillOnce5fe0.
// Conditional slots are not cleared when their random branch is skipped. KillTemp
// deliberately leaves an exported found toy, the poster pointer and Tumbleweedz.
export function createNativeWildWestRoomContents(world){
 const props=createNativeWildWestProps(world);
 function call(n,...a){if(typeof world[n]!=='function')throw Error(`Native Wild West contents require ${n}.`);const r=world[n](...a);if(r?.then)throw Error(`Native Wild West contents require synchronous ${n}.`);return r;}
 const use=(n,f,...a)=>world[n]===undefined?f(...a):call(n,...a),rand=()=>call('nextRandom')>>2;
 function frame(area,size,body){const h=nativeRuntimeMemoryFor(area),bytes=call('getNativeWildWestContentsStackBytes',area,size);if(!(bytes instanceof Uint8Array)||bytes.length!==size)throw Error('Native Wild West contents require exact automatic bytes.');const raw=h.registerStackStorage(bytes),v=createNativeHeapRecordViews(h,raw);try{const r=body({h,raw,v});h.releaseStackStorage(raw);return r;}catch(e){if(Number.isInteger(e?.nativeCode))h.releaseStackStorage(raw);throw e;}}
 function allocate(size){const p=call('allocateNativePetConstruction',size);if(!nil(p)){nativeRuntimeMemoryFor(p).bytes(p).fill(0);return p;}const e=call('getRawMemoryErrorState');e.parameter=String(size);e.code=1;call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);throw Object.assign(Error('Native Wild West content allocation failed.'),{nativeCode:e.code});}
 function areaVirtual(area,slot,...args){if(world.invokeNativeWildWestContentsAreaVirtual!==undefined)return call('invokeNativeWildWestContentsAreaVirtual',area,area.field0,slot,...args);if(slot===0xbc)return createNativePetRestoredAdmission(world).floor(area,area.field0,...args);if(slot===0x20)return createNativeHostToyInitialization(world).initialize(area,...args);throw Error('Native Wild West contents require recovered Area virtual.');}
 function actorVirtual(actor,table,slot,...args){if(world.invokeNativeWildWestContentsActorVirtual!==undefined)return call('invokeNativeWildWestContentsActorVirtual',actor,table,slot,...args);const kind=nativeKitchenPropKind(table);if(kind?.startsWith('west'))return nativeScenePropModule(kind).factory(world).invoke(actor,table,slot,...args);if(slot===0)return createNativeActorDeletion(world).invoke(actor,table,slot,...args);if(slot===0x6c)return createNativeActorRemoval(world).invoke(actor,table,slot,...args);if(slot===0x38)return createNativeAlpoDrawPoint(actor,world).setDrawPoint(...args);return createNativeToyUpdateVirtuals(world)(actor,table,slot,...args);}
 function bounds(area,rect,point){const sh=call('getShlGlobals'),r=sh.field2ac;
  // Original copies left, right, top, bottom before calling the live floor slot.
  rect.field0=typeof r==='object'?r.field0:r;rect.field8=sh.field2b4??r.field8;rect.field4=sh.field2b0??r.field4;rect.fieldc=sh.field2b8??r.fieldc;
  point.field4=Math.trunc(((rect.fieldc+rect.field4)|0)/2);point.field0=Math.trunc(((rect.field8+rect.field0)|0)/2);
  const floor=areaVirtual(area,0xbc,point);rect.field4=Math.max((rect.fieldc-250)|0,floor);
  rect.field0=(rect.field0+50)|0;rect.field4=(rect.field4+50)|0;rect.field8=(rect.field8-50)|0;rect.fieldc=(rect.fieldc-50)|0;return rect;
 }
 function placement(rect,point){const height=(rect.fieldc-rect.field4)|0,x=rand(),width=(rect.field8-rect.field0)|0,y=rand();if(height===0||width===0)throw Object.assign(Error('Native Wild West placement IDIV by zero.'),{nativeCode:0xc0000094});point.field4=(rect.field4+y%height)|0;point.field0=(rect.field0+x%width)|0;return point;}
 function make(f,kind,size,pending,module){const raw=allocate(size);f.h.writePointer(f.raw,pending,raw);try{return use('constructNativeWildWestRoomProp',(k,p,m)=>k==='poster'?createNativeWildWestPoster(world).construct(p,m,1):k==='pump'?createNativeWildWestPump(world).construct(k,p,m,1):props.construct(k,p,m,1),kind,raw,module);}catch(e){if(Number.isInteger(e?.nativeCode))call('freeNativePetConstruction',f.h.readPointer(f.raw,pending));throw e;}}
 function initialize(area,kind,key,point){const library=area.fieldaec,id=call('mapNativeLoadInfoId',1000);return use('initializeNativeWildWestRoomProp',(k,a,...args)=>k==='poster'?createNativeWildWestPoster(world).initialize(a,...args):k==='pump'?createNativeWildWestPump(world).initialize(k,a,...args):props.initialize(k,a,...args),kind,area[key],id,library,point);}
 function loadToy(heap,path){const loaded=use('loadNativeWildWestFoundToy',(type,name,selector)=>createNativeDownloadLoading(world,heap).load(type,name,selector),2,ansi(path),0);
  const table=loaded?.execution?.field0??loaded?.field0,known=nativeFamilyRoomToyKind(table)||nativeAdoptionBallKind(table)||nativeStarterToyKind(table);
  return world.castNativeHostToyDownload===undefined&&(nil(loaded)||known)?loaded:call('castNativeHostToyDownload',loaded,'XDownload','ToySprite');
 }
 function initTemp(area){return frame(area,200,f=>{const module=area.field0.module,rect=bounds(area,f.v.record(184,16),f.v.record(152,8));
  area.fieldc88=make(f,'pump',0x3c84,140,module);initialize(area,'pump','fieldc88');
  area.fieldc8c=make(f,'door',0x3c74,132,module);const point=f.v.record(176,8);point.field0=588;point.field4=144;initialize(area,'door','fieldc8c',point);
  if(rand()%100<5){const path=NATIVE_WILD_WEST_FOUND_TOYS[(rand()>>>0)%4];found(area,f,rect,path);}
  area.fieldc94=make(f,'poster',0x402c,116,module);point.field0=878;point.field4=80;initialize(area,'poster','fieldc94',point);
  if(rand()%100<10)tortoise(area,f);
  if(rand()%100<10)area.fieldc9c=tumbleweedz(area,f,rect);
 });}
 // InitTemp's three conditional toys, each in InitTemp's frame: for its own draws, or for Cheat Options > Rooms > Room
 // items (browser-cheat-room-items.js), which asks for one of them now (makeToy; null when it cannot be loaded).
 function found(area,f,rect,path){area.fieldc90=loadToy(f.h,path);if(!nil(area.fieldc90)){
   const toy=area.fieldc90;actorVirtual(toy,area.fieldc90.execution.field0,0x2d8,1,0);
   const p=placement(rect,f.v.record(164,8)),y=p.field4,x=p.field0,receiver=area.fieldc90,table=area.fieldc90.execution.field0;
   actorVirtual(receiver,table,0x38,f.v.record(124,8),x,y);
   use('moveNativeWildWestFoundToyHere',a=>createNativeSceneMembership(world).addToCurrent(world.global66a810,a,-1),area.fieldc90);
  }return area.fieldc90;}
 function tortoise(area,f){const p=f.v.record(108,8);p.field0=600;p.field4=500;area.fieldc98=areaVirtual(area,0x20,ansi(NATIVE_WILD_WEST_ENTRY_TOYS[0]),0,p);return area.fieldc98;}
 const tumbleweedz=(area,f,rect)=>areaVirtual(area,0x20,ansi(NATIVE_WILD_WEST_ENTRY_TOYS[1]),0,placement(rect,f.v.record(100,8)));
 function makeToy(area,name){return frame(area,200,f=>{const rect=bounds(area,f.v.record(184,16),f.v.record(152,8)),path=NATIVE_WILD_WEST_FOUND_TOYS.find(p=>p.endsWith('\\'+name+'.toy'));
  return path?found(area,f,rect,path):name===NATIVE_WILD_WEST_ENTRY_TOYS[0]?tortoise(area,f):name===NATIVE_WILD_WEST_ENTRY_TOYS[1]?(area.fieldc9c=tumbleweedz(area,f,rect)):null;});}
 function killTemp(area){return frame(area,68,()=>{
  const dispose=key=>{const actor=area[key];if(!nil(actor)){actorVirtual(actor,actor.execution.field0,0,1);area[key]=null;}};
  dispose('fieldc88');dispose('fieldc8c');
  killFound(area);
  if(!nil(area.fieldc94)){const receiver=area.fieldc94,table=area.fieldc94.execution.field0;actorVirtual(receiver,table,0x6c,1);}
  dispose('fieldc98');
 });}
 // KillTemp's found-toy step (in its frame on leaving). Cheat Options > Rooms > Room items (browser-cheat-room-items.js)
 // asks for it too, before it makes another found toy: the earlier one goes as it goes on leaving.
 function killFound(area){
  const found=area.fieldc90;if(!nil(found)){const first=found.execution.field3b64,host=nil(first)?null:found.execution.field3b64,parent=nil(host)?null:castNativeStartupArea(host,world),heap=nativeRuntimeMemoryFor(area);
   if(!nil(parent)&&nativeRuntimeMemoryFor(parent)===heap&&heap.token(parent)===heap.token(area)){const receiver=area.fieldc90,table=area.fieldc90.execution.field0;actorVirtual(receiver,table,0x6c,1);area.fieldc90=null;}}}
 function fillOnce(area,_mode,explicit){return frame(area,92,f=>{const rect=bounds(area,f.v.record(76,16),f.v.record(56,8));if(!(Number(explicit)&255))areaVirtual(area,0x20,ansi('Bird Feeder'),0,placement(rect,f.v.record(68,8)));});}
 return{initTemp,makeToy,killFound,killTemp,fillOnce};
}
