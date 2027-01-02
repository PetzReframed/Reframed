import {surfaceMapIndex} from './native-area-surface-map.js';
import {wideRoomSurfaceHorizonAt} from './native-wide-room-surface-map.js';
import {isNativeSceneAreaTable} from './native-scene-area-tables.js';
import {isNativeNurseryAreaTable} from './native-nursery-construction.js';
import {createNativeScriptSpriteScreensaver} from './native-script-sprite-screensaver.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {nativeRuntimeInt32,nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativePetAreaExit} from './native-pet-area-exit.js';
import {createNativeAlpoDrawPoint} from './native-alpo-draw-point.js';
import {NATIVE_AREA_TABLES} from './native-area-construction.js';
import {NATIVE_SPECIAL_AREA_TABLES} from './native-special-area-construction.js';
import {isNativePlaypenAreaTable} from './native-playpen-area-tables.js';
import {NATIVE_DOWNLOAD_AREA_TABLES,isNativeAdoptionAreaTable} from './native-download-area-construction.js';
import {isNativeFamilyRoomAreaTable} from './native-family-room-construction.js';
import {isNativeEditorAreaTable} from './native-editor-area-construction.js';
// Pet91c57e710..57e7ce; haul948580430..5804b7; DownloadArea+bc4afd20.
// The reused8-byte automatic point is initialized by948 before reusing it as
// shell-left/top input. Native division traps retain completed owner stores.
export function createNativePetRestoredAdmission(world){
 const fail=n=>{throw Error(`Native pet restored admission requires ${n}.`);},call=(n,...a)=>{if(typeof world[n]!=='function')fail(n);const r=world[n](...a);if(r?.then)fail(`synchronous ${n}`);return r;};
 const known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address??t),shell=()=>call('getShell');
 function scalar(value,offset){const word=nativeRuntimeInt32(value,offset);if(word!==undefined)return word;const direct=value['field'+offset.toString(16)];if(typeof direct==='number')return direct|0;const r=value.field2ac,name={684:'left',688:'top',692:'right',696:'bottom'}[offset];if(name&&r)return r[name]|0;fail('live DWORD');}
 const divide=(a,b)=>{a|=0;b|=0;if(b===0||(a===-2147483648&&b===-1))throw Object.assign(Error('Native IDIV failure'),{nativeCode:0xc0000094});return Math.trunc(a/b)|0;};
 const remainder=(a,b)=>(a-Math.imul(divide(a,b),b))|0;
 function sample(fn){if(typeof fn!=='function')fail('nextRandom');const n=fn.call(world);if(!Number.isInteger(n)||n<0||n>32767)fail('CRT random sample');return n>>2;}
 function range(lo,hi){const span=(hi-lo)|0;if(span<=0)return lo|0;return(lo+remainder(sample(world.nextRandom),(span+1)|0))|0;}
 function haul(output){
  const first=shell(),width=(scalar(first,0x2b4)-scalar(first,0x2ac))|0,second=shell(),random=world.nextRandom;
  const x=(remainder(sample(random),(width-100)|0)+scalar(second,0x2ac)+50)|0;
  const third=shell(),height=(scalar(third,0x2b8)-scalar(third,0x2b0))|0,fourth=shell(),n=sample(random),top=scalar(fourth,0x2b0),y=(remainder(n,(height-100)|0)+top+50)|0;
  output.field0=x;output.field4=y;return output;
 }
 function floor(area,table,point){
  if(isNativePlaypenAreaTable(table)&&area?.babyzSurfaceMap){
   const map=area.babyzSurfaceMap,first=shell(),left=scalar(first,0x2ac),right=scalar(first,0x2b4);
   let x=point.field0;if(x<=left)x=left;if(x>=right)x=right>left?(right-1)|0:right;
   const h=nativeRuntimeMemoryFor(map);if(!h)fail('shared SurfaceMap');const values=h.readPointer(map,0x18),column=divide(x,scalar(map,0x14));
   return scalar(values,Math.imul(surfaceMapIndex(column,h.bytes(values).byteLength/4),4));
  }
  if(table===NATIVE_AREA_TABLES.root||table===NATIVE_AREA_TABLES.crib||(table===NATIVE_SPECIAL_AREA_TABLES.screenSaver||table===NATIVE_SPECIAL_AREA_TABLES.transitory)||isNativePlaypenAreaTable(table))return 0;
  if(table!==NATIVE_DOWNLOAD_AREA_TABLES.root&&!isNativeAdoptionAreaTable(table)&&!(isNativeFamilyRoomAreaTable(table)||(isNativeNurseryAreaTable(table)||isNativeSceneAreaTable(table))||isNativeEditorAreaTable(table)))return call('invokeUnknownNativeRestoredAreaVirtual',area,table,0xbc,point);
  const map=area.fieldc28;let x=point.field0;const y=point.field4;void y;
  const first=shell(),left=scalar(first,0x2ac);if(x<=left)x=scalar(first,0x2ac);const right=scalar(first,0x2b4);if(x>=right)x=scalar(first,0x2b4);
  if(x===scalar(shell(),0x2b4))x=(x-1)|0;shell();
  const h=nativeRuntimeMemoryFor(map);if(!h)fail('shared SurfaceMap');const values=h.readPointer(map,0x18),column=divide(x,scalar(map,0x14));
  // Fullscreen coordinates can extend beyond the authored horizon columns.
  const columns=h.bytes(values).byteLength/4;
  return wideRoomSurfaceHorizonAt(map,x)??scalar(values,Math.imul(surfaceMapIndex(column,columns),4));
 }
 function child(actor,table,slot,...args){
  if(world.invokeNativePetRestoredAdmissionVirtual!==undefined)return call('invokeNativePetRestoredAdmissionVirtual',actor,table,slot,...args);
  if(known(table)){
   if(slot===0x3a4)return createNativeScriptSpriteScreensaver(world).invoke(actor,table,slot,...args);
   if(slot===0x918)return createNativePetAreaExit(world).exit(actor);
   if(slot===0x948)return haul(args[0]);
   if(slot===0x38)return createNativeAlpoDrawPoint(actor,world).setDrawPoint(...args);
  }
  return call('invokeUnknownNativePetRestoredAdmissionVirtual',actor,table,slot,...args);
 }
 function restore(actor){
  const s=actor.execution;if(Number(s.flag3e0c)&255)return child(actor,s.field0,0x3a4);
  const h=nativeRuntimeMemoryFor(actor);if(!h)fail('shared actor');const raw=h.registerStackStorage(new Uint8Array(8)),point=createNativeHeapRecordViews(h,raw).record(0,8);
  try{
   child(actor,s.field0,0x918);const returned=child(actor,s.field0,0x948,point);s.field4904=returned.field0;s.field4908=returned.field4;
   const x=(scalar(shell(),0x2ac)-500)|0,current=shell(),left=scalar(current,0x2ac),area=world.global66a820,top=scalar(current,0x2b0);point.field0=left;point.field4=top;
   const bottom=scalar(shell(),0x2b8),table=area.field0;
   const lower=world.invokeNativeRestoredAreaVirtual===undefined?floor(area,table,point):call('invokeNativeRestoredAreaVirtual',area,table,0xbc,point),y=range(lower,bottom);
   child(actor,s.field0,0x38,point,x,y);s.field4928=20;
  }catch(error){if(Number.isInteger(error?.nativeCode))h.releaseStackStorage(raw);throw error;}h.releaseStackStorage(raw);
 }
 function invoke(actor,table,slot,...args){if(known(table)&&slot===0x91c)return restore(actor);return child(actor,table,slot,...args);}
 return{invoke,restore,haul,floor,range};
}
