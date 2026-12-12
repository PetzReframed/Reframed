import {createNativeModuleLoading} from './native-module-loading.js';
import {createNativeResourceLibrary} from './native-resource-library.js';
import {NATIVE_BANNER_SPRITE_TABLES as T} from './native-banner-sprite-construction.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeAlpoUpdatePhases} from './native-alpo-update-phases.js';
import {createNativePetUpdatePhases} from './native-pet-update-phases.js';
import {createNativeAlpoDrawPoint} from './native-alpo-draw-point.js';
import {createNativeTextureBitmap,createNativeTextureBitmapStorage} from './native-texture-bitmap.js';
import {createNativeBannerUpdate} from './native-banner-update.js';
import {randomSample} from './goal-selection.js';
// Banner Host history4b4310..4b4656, eligibility4b47f0..4b48da.
// Cycle shuffling mutates the actual loaded vector and uses the shared CRT RNG.
const MIN_TEXT_TIP_TICKS=160; // Eight seconds at the normal 20 updates per second.
export function createNativeBannerPhases(world,updateScenePhase){
 const call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native Banner phases require ${n}.`);const r=world[n](...a);if(r?.then)throw Error(`Native Banner phases require synchronous ${n}.`);return r;};
 const nil=x=>x===null||x===0;
 const view=(heap,raw,offset,size)=>{const owner=heap.owner(raw),at=heap.bytes(raw).byteOffset-heap.bytes(owner).byteOffset+offset;return createNativeHeapRecordViews(heap,owner).record(at,size);};
 function eligible(actor,descriptor){
  const heap=nativeRuntimeMemoryFor(actor),d=view(heap,descriptor,0,576);call('nextUnixTime');call('nextUnixTime');
  if(d.field208===-1||d.field20c===-1)return false;
  if(d.field20c===2&&call('getShlGlobals').field30!==0)return false;
  if(d.field20c===1&&call('getShlGlobals').field30===0)return false;
  if(d.field210===-1)return false;
  if(d.field210===2&&call('getShlGlobals').field278===1)return false;
  if(d.field210===1&&call('getShlGlobals').field278===0)return false;
  const kind=d.field214;
  if(kind===-1)return false;
  if(kind===1&&call('getShlGlobals').field274!==2)return false;
  if(kind===2&&call('getShlGlobals').field274!==0)return false;
  if(kind===3&&call('getShlGlobals').field274!==1)return false;
  call('nextUnixTime');return true;
 }
 function loadBitmap(actor,descriptor){
  if(world.loadNativeBannerBitmap4b4ae0!==undefined)return call('loadNativeBannerBitmap4b4ae0',actor,descriptor);
  const heap=nativeRuntimeMemoryFor(actor),s=actor.execution,bitmap=createNativeTextureBitmap(world),libraries=createNativeResourceLibrary(world);
  const discard=()=>{if(!nil(s.field3c24)){const raw=s.field3c24;bitmap.destroy(raw instanceof Uint8Array?createNativeTextureBitmapStorage(raw):raw,1);s.field3c24=null;}};
  discard();let library=null,unfinished=null;
  try{
   view(heap,descriptor,0,576).field208=-1;
   const path=heap.bytes(descriptor,0x104),shell=call('getShlGlobals');
   const module=world.loadNativeBannerModule===undefined?createNativeModuleLoading(world).load(shell,path,1,-1,-1):call('loadNativeBannerModule',shell,path,1,-1,-1);
   if(!nil(module)){
    const raw=call('allocateNativePetConstruction',28);if(!nil(raw))library=libraries.constructSmall(raw,module,null);
    unfinished=call('allocateNativePetConstruction',0x150);
    const value=nil(unfinished)?null:bitmap.construct(unfinished,library);unfinished=null;s.field3c24=value;
    bitmap.load(value,descriptor,0,1,1);value.field112=0;view(heap,descriptor,0,576).field208=1;
   }
  }catch(error){
   if(!Number.isInteger(error?.nativeCode))throw error;
   if(!nil(unfinished))call('freeNativePetConstruction',unfinished);
   discard();const state=call('getRawMemoryErrorState'),code=state.code;state.code=0;state.previousCode=code;
  }
  if(!nil(library))libraries.deleteLibrary(library,1);return s.field3c24;
 }
 function history(actor){
  const heap=nativeRuntimeMemoryFor(actor),s=actor.execution;
  createNativePetUpdatePhases(actor,world,updateScenePhase).runHistoryPhase();
  const cycle=()=>{const v=createNativeHeapRecordViews(heap,world.global66a1f8);v.pointers.add(0);return v.record(0,12);};
  const item=i=>heap.bytes(cycle().field0,Math.imul(i,576),576);
  const copy=(to,from)=>{const a=heap.bytes(to),b=heap.bytes(from),av=new DataView(a.buffer,a.byteOffset,a.length),bv=new DataView(b.buffer,b.byteOffset,b.length);for(let i=0;i<576;i+=4)av.setUint32(i,bv.getUint32(i,true),true);};
  const current=heap.bytes(actor,0x3c60,576);
  const dirty=()=>{if(s.field0!==T.root)return call('invokeUnknownNativeBannerPhaseVirtual',actor,s.field0,0x4c,1);return createNativeAlpoDrawPoint(actor,world).dirty(1);};
  const replace=descriptor=>{copy(current,descriptor);
   s.field3ea8=s.field3e68===0&&current[0]!==0?Math.max(MIN_TEXT_TIP_TICKS,s.field3e98):s.field3e98;
   s.field3eac=0;if(!nil(s.field3c24)){const b=s.field3c24;createNativeTextureBitmap(world).destroy(b instanceof Uint8Array?createNativeTextureBitmapStorage(b):b,1);s.field3c24=null;}if(s.field3e68===0)createNativeBannerUpdate(world,updateScenePhase).fitText(actor,current);if(s.field3e68===1)loadBitmap(actor,current);dirty();};
  if(s.field3ea8<Math.max(1,(s.field3e98-28)|0)&&eligible(actor,world.global647d28)){replace(world.global647d28);view(heap,world.global647d28,0,576).field208=-1;}
  if(s.field3ea8!==0){s.field3ea8=Math.max(0,(s.field3ea8-1)|0);if(s.field3e68===1&&s.field3eac<4){s.field3eac=(s.field3eac+1)|0;dirty();}return;}
  let attempts=0;
  for(;;){
   if(s.field3ea4===0){for(let i=0;i<cycle().field4;i++){const n=cycle().field4,a=(randomSample(()=>call('nextRandom'))>>2)%n,b=(randomSample(()=>call('nextRandom'))>>2)%cycle().field4;copy(current,item(a));copy(item(a),item(b));copy(item(b),current);}}
   const n=cycle().field4;if(n===0)throw Object.assign(Error('Native Banner cycle divide by zero'),{nativeCode:0xc0000094});
   s.field3ea4=((s.field3ea4+1)|0)%n;
   let retry=true;
   if(eligible(actor,item(s.field3ea4))){const chance=view(heap,item(s.field3ea4),0,576).field234;if(chance===0)throw Object.assign(Error('Native Banner chance divide by zero'),{nativeCode:0xc0000094});if((randomSample(()=>call('nextRandom'))>>2)%chance===0){replace(item(s.field3ea4));retry=false;}}
   if(attempts>Math.imul(cycle().field4,4)){replace(item(0));retry=false;}
   attempts=(attempts+1)|0;if(!retry)return;
  }
 }
 function invoke(actor,table,slot){if(table!==T.host)throw Error('Native Banner phases require canonical Host table.');if(slot===0)return createNativeAlpoUpdatePhases(actor,world,updateScenePhase).runInputPhase();if(slot===4)return history(actor);if(slot===8)return createNativeBannerUpdate(world,updateScenePhase).run(actor);throw Error('Native Banner phases require Host phase0/4/8.');}
 return{invoke,history,eligible,loadBitmap};
}
