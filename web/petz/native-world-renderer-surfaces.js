import {WIDE_ROOM_WING} from './wide-room-geometry.js';
import {createNativeSurfaceDestruction} from './native-surface-destruction.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeSurfacePlatform,nativeSurfaceBitmapWidth} from './native-surface-platform.js';
import {createNativeScreenSurface} from './native-screen-surface.js';

//48dd40 renderer surface setup,4641c0/43d840 surface constructor,464330
//geometry. Surface platform43d970 and screen companion464790 are explicit:
//constructing bytes never claims a successfully acquired bitmap/window/DC.
export function resizeFullscreenStage(world, active, viewportMode) {
 if (!world.setDesktopSceneViewport) return;
 const shell = world.getShlGlobals();
 const width = shell.field290 - shell.field288, height = shell.field294 - shell.field28c;
 world.setDesktopSceneViewport(active, viewportMode);
 if (width === shell.field290 - shell.field288 && height === shell.field294 - shell.field28c) return;
 createNativeWorldRendererSurfaces(world).initialize(world.global668e30, !shell.flag2a, true);
}

export function createNativeWorldRendererSurfaces(world){
 const platform={...createNativeSurfacePlatform(world).hostServices,...createNativeScreenSurface(world).hostServices,...createNativeSurfaceDestruction(world).hostServices};
 const call=(name,...args)=>{const service=world[name]===undefined?platform[name]:world[name];if(typeof service!=='function')throw new Error(`Native renderer surfaces requires ${name}.`);const v=service.call(world,...args);if(v?.then)throw new Error(`Native renderer surfaces requires synchronous ${name}.`);return v;};
 const nil=v=>v===null||v===0;
 const allocate=size=>{
  const raw=call('allocateNativePetConstruction',Math.max(size>>>0,1));
  if(!nil(raw)){nativeRuntimeMemoryFor(raw).bytes(raw).fill(0);return raw;}
  const s=call('getRawMemoryErrorState');s.parameter=String(size|0);s.code=1;call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);
  throw Object.assign(new Error(`Native renderer surface allocation failed (${s.code}).`),{nativeCode:s.code,code:s.code,parameter:s.parameter});
 };
 function constructSurface(raw){
  const heap=nativeRuntimeMemoryFor(raw),views=createNativeHeapRecordViews(heap,raw);
  for(const offset of [0,0x28,0x94,0x98,0x9c,0xa0,0xa4,0xa8])views.pointers.add(offset);
  const s=views.record(0,0xac),vectors=[];
  s.field0={address:0x5a8a84};s.flag4=0;
  for(const o of [0x14,0x18,0x1c,0x20])s[`field${o.toString(16)}`]=0;s.field28=null;
  try{
   for(let i=0;i<8;i++){
    const offset=0x2c+i*12;views.pointers.add(offset);
    const v=views.record(offset,12);v.field0=null;v.field4=0;v.field8=0;v.field0=allocate(0);vectors.push(v);
   }
  }catch(error){if(Number.isInteger(error?.nativeCode))for(const v of vectors.reverse()){call('freeNativePetConstruction',v.field0);v.field0=null;}throw error;}
  s.field8c=0;s.field90=0;s.fielda8=null;s.field0={address:0x5aa34c};s.fieldc=0;s.field10=0;
  for(const o of [0x9c,0xa0,0x94,0x98,0xa4])s[`field${o.toString(16)}`]=null;s.flag24=0;
  return s;
 }
 function newSurface(){const raw=allocate(0xac);try{return constructSurface(raw);}catch(error){if(Number.isInteger(error?.nativeCode))call('freeNativePetConstruction',raw);throw error;}}
 function initializeSurface(s,rect,depth,circleTables,dib,secondary){
  s.field8=depth;
  const width=(rect.field8-rect.field0)|0,height=(rect.fieldc-rect.field4)|0;
  s.field14=width;s.field18=height;
  const bitmapWidth=nativeSurfaceBitmapWidth(width,depth,circleTables);
  const bytesPerPixel=Math.trunc(depth/8),stride=((Math.imul(bytesPerPixel,bitmapWidth)+3)|0)&-4;
  s.field1c=stride;s.field20=Math.imul(height,stride);
  call('initializeNativeSurfacePlatform43d970',s,circleTables,dib,secondary);
  if(Number(circleTables)&255)call('initializeNativeScreenSurface464790',s);
 }
 function initialize(renderer,bufferEnabled,screenEnabled){
  const shell=call('getShell'),bytes=nativeRuntimeMemoryFor(shell).bytes(shell),data=new DataView(bytes.buffer,bytes.byteOffset,bytes.length);
  const rect={field0:data.getInt32(0x288,true),field8:data.getInt32(0x290,true),field4:data.getInt32(0x28c,true),fieldc:data.getInt32(0x294,true)};
  // The Ballz rasterizer indexes rows in whole BGR triples. Pad the offscreen
  // room surfaces to four pixels so their DWORD-aligned stride has no partial triple.
  if(world.wideRoomActive?.())rect.field8=rect.field0+Math.ceil((rect.field8-rect.field0)/4)*4;
  function release(field){const prior=renderer[field];if(!nil(prior)){call('invokeNativeRendererSurfaceVirtual',prior,prior.field0,0,1);renderer[field]=null;}}
  release('field8');
  if(Number(bufferEnabled)&255){
   let depth=24,b=1,c=1;
   if(call('getShell').field274===3||call('getShell').field274===5){depth=call('getShell').field298;c=0;b=Number(call('getShell').field274!==5);}
   const surface=newSurface();renderer.field8=surface;initializeSurface(surface,rect,depth,0,b,c);if(world.wideRoomActive?.())surface.fieldc=WIDE_ROOM_WING;
  }
  release('fieldc');
  if(Number(screenEnabled)&255){
   const amount=world.global668e20;if(!Number.isInteger(amount))throw new Error('Native renderer surfaces requires global668e20.');
   rect.field0=(rect.field0-amount)|0;rect.field4=(rect.field4-amount)|0;rect.field8=(rect.field8+amount)|0;rect.fieldc=(rect.fieldc+amount)|0;
   const surface=newSurface();renderer.fieldc=surface;initializeSurface(surface,rect,24,1,1,1);
  }
  renderer.flag10=1;
 }
 return {initialize,constructSurface,initializeSurface};
}
