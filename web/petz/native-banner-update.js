import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {NATIVE_BANNER_SPRITE_TABLES} from './native-banner-sprite-construction.js';
import {createNativePetUpdate,getNativePetUpdateSceneName} from './native-pet-update.js';
import {createNativeAlpoDrawPoint} from './native-alpo-draw-point.js';
import {createNativeSurfaceText} from './native-surface-text.js';

// Banner Host::RunUpdate4b4660..4b4769 and text fitting4b48f0..4b4ad2.
// Run accepts the enclosing actor; original host offsets are relative to+3430.
export function createNativeBannerUpdate(world,updateScenePhase){
 const fail=n=>{throw Error(`Native Banner update requires ${n}.`);};
 const call=(n,...a)=>{if(typeof world[n]!=='function')fail(n);const r=world[n](...a);if(r?.then)fail(`synchronous ${n}`);return r;};
 const keys=['field0','field8','field4','fieldc'];
 const copy=(out,r)=>{for(const k of keys)out[k]=r[k];return out;};
 function automatic(actor,size,work){
  const heap=nativeRuntimeMemoryFor(actor);if(!heap)fail('shared actor');
  const input=call('getNativeBannerUpdateStackBytes',actor,size);if(!(input instanceof Uint8Array)||input.length!==size)fail('exact automatic storage');
  const raw=heap.registerStackStorage(input),v=createNativeHeapRecordViews(heap,raw);
  try{const r=work(v,heap);heap.releaseStackStorage(raw);return r;}catch(e){if(Number.isInteger(e?.nativeCode))heap.releaseStackStorage(raw);throw e;}
 }
 function invoke(actor,slot,...args){
  const table=actor.execution.field0;
  if(world.invokeNativeBannerUpdateVirtual!==undefined||table!==NATIVE_BANNER_SPRITE_TABLES.root)return call('invokeNativeBannerUpdateVirtual',actor,table,slot,...args);
  if(slot===0x28)return createNativeHeapRecordViews(nativeRuntimeMemoryFor(actor),actor).record(0x140,16);
  if(slot===0x2c)return createNativeAlpoDrawPoint(actor,world).setDrawRect(...args);
  if(slot===0x4c)return createNativeAlpoDrawPoint(actor,world).dirty(...args);
  fail(`virtual0x${slot.toString(16)}`);
 }
 function fitText(actor,descriptor){return automatic(actor,48,(v,heap)=>{
  const s=actor.execution,owner=nativeRuntimeMemoryFor(descriptor),kind=owner?new DataView(owner.bytes(descriptor,0x208,4).buffer,owner.bytes(descriptor,0x208,4).byteOffset,4).getInt32(0,true):descriptor.field208;
  if(kind!==0)return s.field3eb0;
  const bounds=v.record(0,16),measured=v.record(32,16),text=heap.bytes(actor,0x3c60,256);
  const measure=()=>{
   const r=createNativeSurfaceText(world).measure(world.global663500,measured,text,0,(-s.field3eb0)|0);
   return {width:(r.field8-r.field0)|0,height:(r.fieldc-r.field4)|0};
  };
  let extent=measure();copy(bounds,invoke(actor,0x28));bounds.field4=(bounds.field4+3)|0;
  bounds.field0=(bounds.field0+4)|0;bounds.field4=(bounds.field4+4)|0;bounds.field8=(bounds.field8-4)|0;bounds.fieldc=(bounds.fieldc-4)|0;
  if(world.getShlGlobals===undefined)fail('getShlGlobals');
  if(call('getShlGlobals').field274===0||call('getShlGlobals').field274===1)bounds.field8=(bounds.field8-36)|0;
  const width=()=>((bounds.field8-bounds.field0)|0),height=()=>((bounds.fieldc-bounds.field4)|0);
  let shrunk=false;
  if(extent.width>width()||extent.height>height()){
   do{
    s.field3eb0=(s.field3eb0-1)|0;
    if(s.field3eb0<12){s.field3eb0=(s.field3eb0+1)|0;break;}
    extent=measure();
   }while(extent.width>=width()||extent.height>=height());
   shrunk=true;
  }
  if(extent.width<width()&&extent.height<height()&&!shrunk){
   do{
    s.field3eb0=(s.field3eb0+1)|0;
    if(s.field3eb0>24)break;
    extent=measure();
   }while(extent.width<=width()&&extent.height<=height());
   s.field3eb0=(s.field3eb0-1)|0;
  }
  return s.field3eb0;
 });}
 function run(actor){return automatic(actor,16,(v,heap)=>{
  if(world.runNativeBannerBaseUpdate!==undefined)call('runNativeBannerBaseUpdate',actor);
  else createNativePetUpdate(actor,world,updateScenePhase).runAlpoUpdate();
  const s=actor.execution;s.field3b6c=30000;s.flag3b78=1;
  const screen=call('getShlGlobals').field2ac,r=v.record(0,16);
  r.field0=screen.left;r.field8=screen.right;r.field4=screen.top;r.fieldc=screen.bottom;r.field4=(r.fieldc-35)|0;
  if(getNativePetUpdateSceneName(world)==='Fullscreen'){r.field4=(r.field4-32)|0;r.fieldc=(r.fieldc-32)|0;}
  const old=invoke(actor,0x28);
  if(old.field0!==r.field0||old.field4!==r.field4||old.field8!==r.field8||old.fieldc!==r.fieldc){
   invoke(actor,0x2c,r);fitText(actor,heap.bytes(actor,0x3c60,576));invoke(actor,0x4c,1);
  }
 });}
 return{run,fitText};
}
