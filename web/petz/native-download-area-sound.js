import {isNativeSceneAreaTable} from './native-scene-area-tables.js';
import {isNativeNurseryAreaTable} from './native-nursery-construction.js';
import {createNativeAlpoEventSound} from './native-alpo-event-sound.js';
import {isNativeFamilyRoomAreaTable} from './native-family-room-construction.js';
import {nativeByteDataView,nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {isNativeAdoptionAreaTable,NATIVE_DOWNLOAD_AREA_TABLES} from './native-download-area-construction.js';
import {createNativeSoundPlayback} from './native-sound-playback.js';
import {isNativeEditorAreaTable} from './native-editor-area-construction.js';
// DownloadArea1304b0dc0 gates on live shell3ed;12c4b0d70 builds16-byte FX.
const downloadAreaSoundCache=new WeakMap();
export function createNativeDownloadAreaSound(world){
 const cacheable=world&&(typeof world==='object'||typeof world==='function');
 if(cacheable){const cached=downloadAreaSoundCache.get(world);if(cached!==undefined)return cached;}
 let alpoEventSound;
 const call=(name,...args)=>{if(typeof world[name]!=='function')throw Error(`Native DownloadArea sound requires ${name}.`);const r=world[name](...args);if(r?.then)throw Error(`Native DownloadArea sound requires synchronous ${name}.`);return r;};
 function invoke(area,table,slot,out,id,loop,volume,pan,frequency){
  if(!(table===NATIVE_DOWNLOAD_AREA_TABLES.root||isNativeAdoptionAreaTable(table)||(isNativeFamilyRoomAreaTable(table)||(isNativeNurseryAreaTable(table)||isNativeSceneAreaTable(table)))||isNativeEditorAreaTable(table)))return call('invokeUnknownNativeDownloadAreaSoundVirtual',area,table,slot,out,id,loop,volume,pan,frequency);
  const heap=nativeRuntimeMemoryFor(area);
  if(slot===0x130){const shell=call('getShlGlobals');if(heap.bytes(shell,0x3ed,1)[0]){invoke(area,area.field0,0x12c,out,id,loop,volume,pan,frequency);return out;}out.field0=0;out.field4=0;out.flag8=0;out.fieldc=0;out.field10=0;return out;}
  if(slot!==0x12c)return call('invokeUnknownNativeDownloadAreaSoundVirtual',area,table,slot,out,id,loop,volume,pan,frequency);
  const input=call('getNativeDownloadAreaSoundStackBytes',16);if(!(input instanceof Uint8Array)||input.length!==16)throw Error('Native DownloadArea sound requires16 actual automatic bytes.');const raw=heap.registerStackStorage(input),fx=createNativeHeapRecordViews(heap,raw).record(0,16);fx.flagc=Number(loop)&255;fx.field0=volume;fx.field4=pan;fx.field8=frequency;
  const sound=area.fieldae8,actor={execution:sound,backing:sound.backing};heap.bindView(actor,heap.owner(sound));const bytes=heap.bytes(out,0,20),words=nativeByteDataView(bytes);
  // Existing XSound playback names FX fields relative to its embedded+8;
  // these live aliases retain the actual standalone16-byte record.
  try{
   if(world.playNativeDownloadAreaSound48c040!==undefined){
    const result=new Array(5);for(let i=0;i<5;i++)Object.defineProperty(result,i,{get:()=>words.getInt32(i*4,true),set:value=>words.setInt32(i*4,value,true)});
    call('playNativeDownloadAreaSound48c040',actor,result,id,fx,0);
   }else{
    const result=[0,0,0,0,0];
    createNativeSoundPlayback(actor,world).play(result,id,{get field8(){return fx.field0;},get fieldc(){return fx.field4;},get field10(){return fx.field8;},get flag14(){return fx.flagc;}},0);
    for(let i=0;i<5;i++)words.setInt32(i*4,result[i],true);
   }
   heap.releaseStackStorage(raw);return out;
  }catch(error){if(Number.isInteger(error.nativeCode))heap.releaseStackStorage(raw);throw error;}
 }
 //48c920 forwards to global buffer stop431690 only when XSound owns a mixer.
 function stop(sound){if(sound?.field28===undefined)throw Error('Native DownloadArea sound requires explicit mixer pointer.');if(sound.field28!==null&&sound.field28!==0)return (alpoEventSound??=createNativeAlpoEventSound(world)).stopAll();}
 const api={invoke,stop};
 if(cacheable)downloadAreaSoundCache.set(world,api);
 return api;
}
