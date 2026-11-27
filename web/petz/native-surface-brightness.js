import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeTextureDrawing} from './native-texture-drawing.js';
// XSurface43e770..43e943. Quantized byte brightness, including row padding;
// this is not geometry scaling. Strict x87 comparison chooses the first tie.
const levels=[0,.12,.25,.37,.5,.62,.75,.87,1].map(Math.fround);
// Pure byte transforms have only256 inputs; retain no surface/content state.
const transforms=[()=>0,v=>v>>>3,v=>v>>>2,v=>(v>>>3)+(v>>>2),v=>v>>>1,v=>(v>>>3)+(v>>>1),v=>(v>>>2)+(v>>>1),v=>(v>>>3)+(v>>>2)+(v>>>1),v=>v].map(transform=>Uint8Array.from({length:256},(_,value)=>transform(value)));
// The level adjust chooses for raw float bits (the nearest, the first on a tie) and the
// tables, for the port's Case search shade (browser-case-search.js); -1 leaves the surface.
export function nativeSurfaceBrightnessIndex(bits){const d=new DataView(new ArrayBuffer(4));d.setInt32(0,bits,true);const level=d.getFloat32(0,true);let minimum=1,selected=-1;for(let i=0;i<levels.length;i++){const distance=Math.abs(level-levels[i]);if(Number.isNaN(distance)||Number.isNaN(minimum)||distance<minimum){minimum=Math.fround(distance);selected=i;}}return selected;}
export const NATIVE_SURFACE_BRIGHTNESS_TRANSFORMS=transforms;
export function createNativeSurfaceBrightness(world){
 const fail=n=>{throw Error(`Native surface brightness requires ${n}.`);},call=(n,...a)=>{if(typeof world[n]!=='function')fail(n);const r=world[n](...a);if(r?.then)fail(`synchronous ${n}`);return r;},drawing=createNativeTextureDrawing(world);
 function adjust(surface,bits,preserveDesktopKey=false){
  const heap=nativeRuntimeMemoryFor(surface);if(!heap)fail('shared surface');const bytes=call('getNativeSurfaceBrightnessStackBytes',8);if(!(bytes instanceof Uint8Array)||bytes.length!==8)fail('8-byte automatic storage');
  const raw=heap.registerStackStorage(bytes),scratch=new DataView(bytes.buffer,bytes.byteOffset,8),views=createNativeHeapRecordViews(heap,heap.owner(surface)),offset=heap.bytes(surface).byteOffset-heap.owner(surface).byteOffset;views.pointers.add(offset);const s=views.record(offset,0x20);
  const input=new DataView(new ArrayBuffer(4));input.setInt32(0,bits,true);const level=input.getFloat32(0,true);scratch.setFloat32(0,1,true);let selected=-1;
  const virtual=slot=>{if(world.invokeNativeSurfaceBrightnessVirtual!==undefined)return call('invokeNativeSurfaceBrightnessVirtual',surface,s.field0,slot);return slot===4?drawing.lock(surface):slot===8?drawing.unlock(surface):drawing.stride(surface);};
  try{
   for(let i=0;i<levels.length;i++){const distance=Math.abs(level-levels[i]),minimum=scratch.getFloat32(0,true);if(Number.isNaN(distance)||Number.isNaN(minimum)||distance<minimum){scratch.setFloat32(0,distance,true);selected=i;}}
   if(selected<0){heap.releaseStackStorage(raw);return 0;}
   const pointer=virtual(4);scratch.setInt32(0,s.field14,true);scratch.setInt32(4,s.field18,true);const width=scratch.getInt32(0,true),height=scratch.getInt32(4,true),stride=virtual(0x10),count=Math.imul(stride,height)>>>0;
   if(selected!==8&&count!==0){const memory=nativeRuntimeMemoryFor(pointer),pixels=memory?memory.bytes(pointer):pointer;if(!(pixels instanceof Uint8Array)||pixels.length<count)fail('complete height times stride pixel storage');const transform=transforms[selected];
    if(preserveDesktopKey && s.field8===24){
     // The native compositor removes exact BGR(3,254,1). Shading that color would cover the real desktop.
     for(let row=0;row<count;row+=stride){
      let i=row;
      for(const end=row+width*3;i<end;i+=3){
       if(pixels[i]===3&&pixels[i+1]===254&&pixels[i+2]===1)continue;
       pixels[i]=transform[pixels[i]];
       pixels[i+1]=transform[pixels[i+1]];
       pixels[i+2]=transform[pixels[i+2]];
      }
      for(;i<row+stride;i++)pixels[i]=transform[pixels[i]];
     }
    }else for(let i=0;i<count;i++)pixels[i]=transform[pixels[i]];
   }
   virtual(8);heap.releaseStackStorage(raw);return 1;
  }catch(error){if(Number.isInteger(error?.nativeCode))heap.releaseStackStorage(raw);throw error;}
 }
 return{adjust,hostServices:{scaleNativeFramePublicationSurface:adjust}};
}
