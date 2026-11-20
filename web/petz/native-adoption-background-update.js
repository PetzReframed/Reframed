import {createNativeAdoptionPostRebuild} from './native-adoption-post-rebuild.js';
import {createNativeAdoptionLostPets} from './native-adoption-lost-pets.js';
import {nativeAdoptionBackgroundHostKind,nativeAdoptionBackgroundKind} from './native-adoption-background-construction.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeFilmstripFrames} from './native-filmstrip-frames.js';
import {createNativeAlpoDrawPoint} from './native-alpo-draw-point.js';
import {createNativeToySceneMembership} from './native-toy-scene-membership.js';
import {createNativePetUpdate} from './native-pet-update.js';
import {createNativePetUpdatePhases} from './native-pet-update-phases.js';
import {createNativeLostPetReadoption} from './native-lost-pet-readoption.js';
const counters=new WeakMap();
// Original ENV SmallPost1f30/2090 and LargePost1390/1630 Host methods.
// Root virtuals reload live tables; the Host method identity stays captured.
// Opening the LargePost reads its Filmstrip's bounds through the XAbstractDraw
// interface (+8 slot +c, 10001ff6): Petz5Filmstrip::GetBounds 439490, frame
// zero of the loaded strip. Its pet press (10001456) is 409f40, Shell request
// 17 (native-lost-pet-readoption.js).
export function createNativeAdoptionBackgroundUpdate(world,updateScenePhase){
 const fail=n=>{throw Error(`Native adoption background update requires ${n}.`);};
 const call=(n,...args)=>{if(n==='rebuildNativeBackgroundPost1870'&&world[n]===undefined)return createNativeAdoptionPostRebuild(world).rebuild(...args);if(n==='refreshNativeBackgroundPets2150'&&world[n]===undefined)return createNativeAdoptionLostPets(world).refresh(...args);if(n==='getNativeBackgroundBitmapBounds'&&world[n]===undefined)return frames.rectangle(args[0],args[1],0);if(n==='requestNativePetReadoption409f40'&&world[n]===undefined)return createNativeLostPetReadoption(world).request(...args);if(typeof world[n]!=='function')fail(n);const r=world[n](...args);if(r?.then)fail(`synchronous ${n}`);return r;};
 const frames=createNativeFilmstripFrames(world),nil=x=>x===null||x===0;
 function virtual(actor,slot,...args){const table=actor.execution.field0;if(nativeAdoptionBackgroundKind(table)){
  if(slot===0x2c)return createNativeAlpoDrawPoint(actor,world).setDrawRect(...args);
  if(slot===0x4c)return createNativeAlpoDrawPoint(actor,world).dirty(...args);
  if(slot===0x1f8)return createNativeToySceneMembership(world).refresh(actor);
 }return call('invokeUnknownNativeAdoptionBackgroundUpdateVirtual',actor,table,slot,...args);}
 const point=shell=>({x:shell.field2f8|0,y:shell.field2fc|0});
 const contains=(r,p)=>p.x>=r.field0&&p.x<r.field8&&p.y>=r.field4&&p.y<r.fieldc;
 function translated(r,x,y){r.field0=(r.field0+x)|0;r.field4=(r.field4+y)|0;r.field8=(r.field8+x)|0;r.fieldc=(r.fieldc+y)|0;return r;}
 const getBounds=(strip,out,index)=>world.getNativeBackgroundFrameBounds===undefined?frames.rectangle(strip,out,index):call('getNativeBackgroundFrameBounds',strip,out,index);
 const shellGetter=()=>{const f=world.getShlGlobals;if(typeof f!=='function')fail('getShlGlobals');return()=>{const value=f.call(world);if(value?.then)fail('synchronous getShlGlobals');return value;};};
 function automatic(actor,size,body){const heap=nativeRuntimeMemoryFor(actor);if(!heap)fail('shared actor');const raw=heap.registerStackStorage(new Uint8Array(size)),views=createNativeHeapRecordViews(heap,raw);try{const r=body(views);heap.releaseStackStorage(raw);return r;}catch(e){if(Number.isInteger(e?.nativeCode))heap.releaseStackStorage(raw);throw e;}}
 function postInput(actor){return automatic(actor,0x38,views=>{
  const shell=shellGetter(),s=actor.execution;if(!shell().flag2da||shell().flag2db||!s.field3c74.execution.flag3c70)return;
  const rect=views.record(40,16);let index=0;
  while(index<(s.field3c74.execution.field3c64>>>0)){
   getBounds(s.field3c24,rect,index+2);translated(rect,s.field3c6c,s.field3c70);
   if(contains(rect,point(shell())))break;index++;
  }
  let parent=s.field3c74;
  if(index<(parent.execution.field3c64>>>0)){const raw=parent.execution.field3c60,heap=nativeRuntimeMemoryFor(raw);return call('requestNativePetReadoption409f40',heap.readPointer(raw,index*16+12));}
  const full=views.record(24,16);getBounds(s.field3c24,full,0);translated(full,s.field3c6c,s.field3c70);if(!contains(full,point(shell())))return;
  s.field3c74.execution.flag3c70=0;parent=s.field3c74;const bounds=views.record(8,16);bounds.field0=0;bounds.field4=0;bounds.field8=0;bounds.fieldc=0;
  for(let i=0;i<(parent.execution.field3c64>>>0);i++){
   getBounds(parent.execution.field3c24,rect,i);
   if(rect.field0===0&&rect.field8===0&&rect.field4===0&&rect.fieldc===0)continue;
   if(bounds.field0===0&&bounds.field8===0&&bounds.field4===0&&bounds.fieldc===0){bounds.field0=rect.field0;bounds.field8=rect.field8;bounds.field4=rect.field4;bounds.fieldc=rect.fieldc;}
   else{bounds.field0=Math.min(bounds.field0,rect.field0);bounds.field4=Math.min(bounds.field4,rect.field4);bounds.field8=Math.max(bounds.field8,rect.field8);bounds.fieldc=Math.max(bounds.fieldc,rect.fieldc);}
  }
  virtual(parent,0x2c,bounds);virtual(s.field3c74,0x4c,1);virtual(actor,0x4c,1);
 });}
 function backgroundInput(actor){return automatic(actor,0x34,views=>{
  let shell=shellGetter();const s=actor.execution;if(!shell().flag2da||shell().flag2db||s.flag3c70)return;
  for(let i=0;i<(s.field3c64>>>0);i++){
   const cursor=shell(),rect=views.record(20,16),returned=getBounds(s.field3c24,rect,i);if(!contains(returned,point(cursor)))continue;
   s.flag3c70=1;if(!nil(s.field3c6c)){
    call('rebuildNativeBackgroundPost1870',s.field3c6c);
    const post=s.field3c6c,ps=post.execution,out=views.record(36,16),source=call('getNativeBackgroundBitmapBounds',ps.field3c24,out),moved=views.record(4,16);
    moved.field0=source.field0;moved.field8=source.field8;moved.field4=source.field4;moved.fieldc=source.fieldc;
    const x=ps.field3c6c,y=ps.field3c70,left=(moved.field0+x)|0,right=(moved.field8+x)|0,bottom=(moved.fieldc+y)|0,top=(moved.field4+y)|0;
    moved.field0=left;moved.fieldc=bottom;
    // 10002035/39 store after the argument push at 10002034, so their
    // [esp+1c]/[esp+20] are +4/+8: the rectangle is fully translated.
    moved.field4=top;moved.field8=right;
    virtual(post,0x2c,moved);virtual(s.field3c6c,0x4c,1);shell=shellGetter();
   }
   virtual(actor,0x4c,1);
  }
 });}
 function run(actor,kind,module){const s=actor.execution;
  if(kind==='post'){
   const shell=shellGetter();if(shell().flag2){call('refreshNativeBackgroundPets2150',s.field3c74);call('rebuildNativeBackgroundPost1870',actor);virtual(actor,0x4c,1);shell().flag2=0;}
   createNativePetUpdate(actor,world,updateScenePhase).runAlpoUpdate();virtual(actor,0x1f8);return;
  }
  createNativePetUpdate(actor,world,updateScenePhase).runAlpoUpdate();virtual(actor,0x1f8);
  const heap=nativeRuntimeMemoryFor(actor);if(!counters.has(module))counters.set(module,heap.registerStaticStorage(new Uint8Array(4)));
  const bytes=heap.bytes(counters.get(module)),counter=new DataView(bytes.buffer,bytes.byteOffset,4);
  if(!s.flag3c70&&counter.getInt32(0,true)%20===0)call('refreshNativeBackgroundPets2150',actor);
  counter.setInt32(0,(counter.getInt32(0,true)+1)|0,true);
 }
 function invoke(actor,capturedHost,slot){const kind=nativeAdoptionBackgroundHostKind(capturedHost);if(!kind)fail('canonical captured background Host');
  if(slot===0)return kind==='post'?postInput(actor):backgroundInput(actor);
  if(slot===4)return createNativePetUpdatePhases(actor,world,updateScenePhase).runHistoryPhase();
  if(slot===8)return run(actor,kind,capturedHost.module);
  fail('Host phase0/4/8');
 }
 return{invoke,postInput,backgroundInput};
}
