import {isNativeMiniGameTable} from './native-mini-game-tables.js';
import {isNativePlaypenAreaTable} from './native-playpen-area-tables.js';
import {NATIVE_AREA_TABLES} from './native-area-construction.js';
import {NATIVE_DOWNLOAD_AREA_TABLES,isNativeAdoptionAreaTable} from './native-download-area-construction.js';
import {isNativeFamilyRoomAreaTable} from './native-family-room-construction.js';
import {isNativeNurseryAreaTable} from './native-nursery-construction.js';
import {isNativeEditorAreaTable} from './native-editor-area-construction.js';
import {isNativeSceneAreaTable} from './native-scene-area-tables.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {nativeMiniGameView} from './native-mini-game-base.js';
import {createNativeMiniGameSmoke} from './native-mini-game-smoke.js';
import {createNativeMiniGameSound} from './native-mini-game-sound.js';
import {createNativeAlpoInitialization} from './native-alpo-initialization.js';
import {createNativeBreedLoadInfo} from './native-breed-load-info.js';
import {createNativeResourceLibrary} from './native-resource-library.js';
import {createNativePetUtilitySprites} from './native-pet-utility-sprites.js';
import {createNativeSceneMembership} from './native-scene-membership.js';
import {NATIVE_MINI_GAME_PRIZE_DATA} from './native-mini-game-prize-data.js';

// Common MiniGame::Init593850..593b45. Owns only pending child allocation
// during construction. Published child/vector survive subsequent native errors.
const initialized=new WeakSet();
// Port addition, not in the original: the eleven standalone Petz 4/Petz 3
// legacy toys are extra rows in all three borrowed prize tables (dogs-only,
// cats-only and both), after the original names and before the original
// 0x658824 "" terminator, so each has the same 1/n chance as an original prize.
// Easter Egg is left out: it is the Easter Basket's dispensed part, not a toy
// of its own. Each name is the module's Resource\Toyz file name without .toy.
export const NATIVE_MINI_GAME_LEGACY_PRIZE_NAMES=Object.freeze(['Dogbed','Easter Basket','Exotic Seeds I','Exotic Seeds II','Feeder','Menorah','Roach Motel','Skateboard','Snow Globe','Sunflower Seeds','Vacuum']);
const legacyPrizeRows=NATIVE_MINI_GAME_LEGACY_PRIZE_NAMES.map(name=>['legacy:'+name,name]);
export function initializeNativeMiniGamePrizeNames(world,heap){if(initialized.has(world))throw Error('Native MiniGame prize names require one initialization.');const strings=new Map();if(world.global658824!==undefined)strings.set(0x658824,world.global658824);for(const [address,original]of Object.entries(NATIVE_MINI_GAME_PRIZE_DATA)){const rows=[...original.slice(0,-1),...legacyPrizeRows,original.at(-1)],raw=heap.registerStaticStorage(new Uint8Array(rows.length*4));for(let i=0;i<rows.length;i++){const [pointer,text]=rows[i];if(!strings.has(pointer))strings.set(pointer,heap.registerStaticStorage(Uint8Array.from(text+'\0',c=>c.charCodeAt(0))));heap.writePointer(raw,i*4,strings.get(pointer));}world['global'+Number(address).toString(16)]=raw;}if(world.global658824===undefined)world.global658824=strings.get(0x658824);initialized.add(world);}
export function createNativeMiniGameInitialization(world){
 const fail=x=>{throw Error('Native MiniGame initialization requires '+x+'.');},nil=x=>x===0||x===null,call=(n,...a)=>{if(typeof world[n]!=='function')fail(n);const r=world[n](...a);if(r?.then)fail('synchronous '+n);return r;},use=(n,f,...a)=>world[n]===undefined?f(...a):call(n,...a);
 function frame(actor,n){const h=nativeRuntimeMemoryFor(actor),b=call('getNativeMiniGameInitializationStackBytes',actor,n);if(!(b instanceof Uint8Array)||b.length!==n)fail(n+' automatic bytes');const raw=h.registerStackStorage(b);return{h,raw,v:createNativeHeapRecordViews(h,raw),release:()=>h.releaseStackStorage(raw)};}
 function allocate(n){const raw=call('allocateNativePetConstruction',Math.max(n>>>0,1));if(!nil(raw)){nativeRuntimeMemoryFor(raw).bytes(raw).fill(0);return raw;}const state=call('getRawMemoryErrorState');state.parameter=String(n|0);state.code=1;call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);throw Object.assign(Error('Native MiniGame initialization allocation failed.'),{nativeCode:state.code});}
 function virtual(actor,table,slot,...args){if(world.invokeNativeMiniGameInitializationVirtual!==undefined)return call('invokeNativeMiniGameInitializationVirtual',actor,table,slot,...args);if(isNativeMiniGameTable(table)){if(slot===0x1f4)return createNativeAlpoInitialization(actor,world).initAlpoSprite(...args);if(slot===0x304)return createNativeMiniGameSound(world).load();}return call('invokeUnknownNativeMiniGameInitializationVirtual',actor,table,slot,...args);}
 function areaLibrary(area){const table=area.field0;if(world.invokeNativeMiniGameAreaVirtual!==undefined)return call('invokeNativeMiniGameAreaVirtual',area,table,0xa8);if(table===NATIVE_AREA_TABLES.root||table===NATIVE_AREA_TABLES.crib||isNativePlaypenAreaTable(table))return null;if(table===NATIVE_DOWNLOAD_AREA_TABLES.root||isNativeAdoptionAreaTable(table)||isNativeFamilyRoomAreaTable(table)||isNativeNurseryAreaTable(table)||isNativeEditorAreaTable(table)||isNativeSceneAreaTable(table))return area.fieldaec;return call('invokeUnknownNativeMiniGameAreaVirtual',area,table,0xa8);}
 function grow(actor,required){const s=actor.execution,f=frame(actor,8),v=f.v.record(0,8);let capacity;try{v.field0=1;v.field4=s.field4274<<1;capacity=Math.max(v.field4,1,required);f.release();}catch(e){if(Number.isInteger(e?.nativeCode))f.release();throw e;}const old=s.field426c;s.field4274=capacity;const raw=allocate(Math.imul(capacity,4)>>>0),h=nativeRuntimeMemoryFor(raw),count=s.field4270;s.field426c=raw;for(let i=0;i<count;i++)h.writePointer(raw,i*4,null);const copies=s.field4270,destination=s.field426c;for(let i=0;i<copies;i++)h.writePointer(destination,i*4,h.readPointer(old,i*4));if(!nil(old))call('freeNativePetConstruction',old);}
 const length=value=>{const h=nativeRuntimeMemoryFor(value),b=h?h.bytes(value):value;if(!(b instanceof Uint8Array))fail('native prize ANSI bytes');const n=b.indexOf(0);if(n<0)fail('terminated prize name');return n;};
 function initialize(raw,_ignored=0){const actor=nativeMiniGameView(raw),s=actor.execution,f=frame(actor,0x434);let pending=null;
  try{const library=s.field4,cloned=nil(library)?null:use('cloneNativeMiniGameLibrary',x=>createNativeResourceLibrary(world).clone(x),library),table=s.field0;s.field4=cloned;const id=call('mapNativeLoadInfoId',1000),info=createNativeBreedLoadInfo(world).construct(f.h.bytes(f.raw,4,0x430),id,'MiniGame');virtual(actor,table,0x1f4,info,4);use('registerNativeMiniGame',a=>createNativePetUtilitySprites(a,world).register(a),actor);use('moveNativeMiniGameHere',a=>createNativeSceneMembership(world).addToCurrent(world.global66a810,a,-1),actor);
   pending=allocate(0x3c74);f.h.writePointer(f.raw,0,pending);const child=use('constructNativeMiniGameSmoke',(r)=>createNativeMiniGameSmoke(world).construct(r,1),pending);const area=s.field3c64;s.field4278=child;const childTable=(child.execution??child).field0;pending=null;const areaLibraryValue=areaLibrary(area),childId=call('mapNativeLoadInfoId',4000);use('initializeNativeMiniGameSmoke',(a,t,i,l)=>createNativeMiniGameSmoke(world).invoke(a,t,0x2d8,i,l),s.field4278,childTable,childId,areaLibraryValue);
   virtual(actor,s.field0,0x304);let address;if(call('getShlGlobals').field278===1)address=0x657d30;else if(call('getShlGlobals').field278===0)address=0x657e08;else{call('getShlGlobals').field278;address=0x657ee4;}
   const list=world['global'+address.toString(16)],h=nativeRuntimeMemoryFor(list);if(!h)fail('initialized static prize pointers');let index=0;
   while(length(h.readPointer(list,index*4))>1){const required=(s.field4270+1)|0;if(required>s.field4274)grow(actor,required);const count=(s.field4270+1)|0,destination=s.field426c;s.field4270=count;h.writePointer(destination,(count-1)*4,null);h.writePointer(destination,(count-1)*4,h.readPointer(list,index*4));index++;}
   f.release();return 1;
  }catch(e){if(Number.isInteger(e?.nativeCode)){if(pending!==null)call('freeNativePetConstruction',pending);f.release();}throw e;}
 }
 return{initialize,areaLibrary};
}
