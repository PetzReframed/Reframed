import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {isNativePlaypenAreaTable} from './native-playpen-area-tables.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {nativeMiniGameView} from './native-mini-game-base.js';
import {isNativeMiniGameTable} from './native-mini-game-tables.js';
import {createNativeMiniGameSound} from './native-mini-game-sound.js';
import {createNativeHostToyInitialization} from './native-host-toy-initialization.js';
import {createNativeMiniGameSmoke,NATIVE_MINI_GAME_SMOKE_TABLES} from './native-mini-game-smoke.js';
import {createNativeAlpoDrawPoint} from './native-alpo-draw-point.js';
import {NATIVE_AREA_TABLES} from './native-area-construction.js';
import {isNativeSceneAreaTable} from './native-scene-area-tables.js';
import {isNativeAdoptionAreaTable} from './native-download-area-construction.js';
import {isNativeFamilyRoomAreaTable} from './native-family-room-construction.js';
import {isNativeNurseryAreaTable} from './native-nursery-construction.js';
import {isNativeEditorAreaTable} from './native-editor-area-construction.js';
const MISSPELLED_DISK=Uint8Array.from('Yellow Flying Disc\0',c=>c.charCodeAt(0));

// MiniGame::GivePrize593b70. A borrowed filename is selected from the native
// species prize vector. Host::InitFillToyz owns real loading/admission; an
// unavailable concrete factory remains its explicit failure boundary.
export function createNativeMiniGamePrize(world){
 const fail=x=>{throw Error('Native MiniGame prize requires '+x+'.');};
 const call=(name,...args)=>{if(typeof world[name]!=='function')fail(name);const r=world[name].call(world,...args);if(r?.then||r?.next)fail('synchronous '+name);return r;};
 const table=a=>(a.execution??a).field0;
 function invoke(a,t,slot,...args){
  if(world.invokeNativeMiniGamePrizeVirtual!==undefined)return call('invokeNativeMiniGamePrizeVirtual',a,t,slot,...args);
  if(slot===0x2a4&&isNativeMiniGameTable(t))return createNativeMiniGameSound(world).play(...args);
  if(slot===0x20&&(t===NATIVE_AREA_TABLES.root||t===NATIVE_AREA_TABLES.crib||isNativePlaypenAreaTable(t)||isNativeSceneAreaTable(t)||isNativeAdoptionAreaTable(t)||isNativeFamilyRoomAreaTable(t)||isNativeNurseryAreaTable(t)||isNativeEditorAreaTable(t)))return createNativeHostToyInitialization(world).initialize(a,...args);
  if(slot===0x38&&t===NATIVE_MINI_GAME_SMOKE_TABLES.root)return createNativeAlpoDrawPoint(a,world).setDrawPoint(...args);
  return call('invokeUnknownNativeMiniGamePrizeVirtual',a,t,slot,...args);
 }
 function give(raw){
  const actor=nativeMiniGameView(raw),s=actor.execution,heap=nativeRuntimeMemoryFor(actor),bytes=call('getNativeMiniGamePrizeStackBytes',actor,36);
  if(!(bytes instanceof Uint8Array)||bytes.length!==36)fail('36 automatic bytes');
  const frame=heap.registerStackStorage(bytes),v=createNativeHeapRecordViews(heap,frame);
  try{
   const count=s.field4270,random=call('nextRandom');if(!Number.isInteger(random)||random<0||random>32767)fail('raw CRT rand');
   if(count===0)throw Object.assign(Error('Native MiniGame prize integer divide by zero.'),{nativeCode:0xc0000094});
   const index=(random>>2)%count,selected=heap.readPointer(s.field426c,index*4);
   // Original Dogz/Petz prize lists name a nonexistent "Disc". Correct only
   // this delivery name; preserve the borrowed table and original random draw.
   const name=selected instanceof Uint8Array&&MISSPELLED_DISK.every((byte,i)=>selected[i]===byte)?Uint8Array.from('Yellow Flying Disk\0',c=>c.charCodeAt(0)):selected;
   invoke(actor,s.field0,0x2a4,v.record(16,20),42,0,100,0,0);
   const area=s.field3c64,point=v.record(0,8);point.field0=500;point.field4=550;
   invoke(area,table(area),0x20,name,0,point);
   const smoke=s.field4278;point.field4=550;point.field0=500;
   invoke(smoke,table(smoke),0x38,v.record(8,8),500,550);
   const live=s.field4278;
   if(world.setNativeMiniGamePrizeSmokeVisible===undefined)createNativeMiniGameSmoke(world).setVisible(live,1);
   else call('setNativeMiniGamePrizeSmokeVisible',live,1);
   heap.releaseStackStorage(frame);
  }catch(error){if(Number.isInteger(error?.nativeCode))heap.releaseStackStorage(frame);throw error;}
 }
 return{give};
}
