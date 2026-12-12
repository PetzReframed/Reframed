import {NATIVE_BANNER_SPRITE_TABLES} from './native-banner-sprite-construction.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativePetDrawing} from './native-pet-drawing.js';
import {createNativeFrameReference} from './native-frame-reference.js';
import {createNativeSurfaceText} from './native-surface-text.js';
import {createNativeTextureBitmap,createNativeTextureBitmapStorage} from './native-texture-bitmap.js';
// Banner Draw4b4c50..4b4eb2; text and bitmap are centered independently.
// Both native system-color lookups precede even the unselected-banner branch.
export function createNativeBannerDrawing(world){
 const call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native Banner drawing requires ${n}.`);const r=world[n](...a);if(r?.then)throw Error(`Native Banner drawing requires synchronous ${n}.`);return r;};
 const half=n=>{n|=0;return((n-(n>>31))|0)>>1;};
 const copy=(to,from)=>{for(const k of ['field0','field4','field8','fieldc'])to[k]=from[k];return to;};
 const center=(r,b)=>{const x=(half(b.field0+b.field8)-half(r.field0+r.field8))|0,y=(half(b.field4+b.fieldc)-half(r.field4+r.fieldc))|0;for(const k of ['field0','field8'])r[k]=(r[k]+x)|0;for(const k of ['field4','fieldc'])r[k]=(r[k]+y)|0;};
 function color(r,g,b){const key=((r>>>4)&15)|(g&240)|((b&240)<<4),table=call('getNativeBitmapPaletteLookup');if(!(table instanceof Uint8Array)||table.length!==4096)throw Error('Native Banner drawing requires original4096-byte palette lookup.');return table[key];}
 // The text is laid out and centered as in the original and stored only inside clip, the changed rectangle this
 // paint is for (see setTextClip in browser-font-platform.js). The bitmap banner ignores clip as the original does.
 // A clip that holds all of bounds is a whole paint: the text is drawn as before, also where it reaches past bounds.
 const whole=r=>[r?.field0,r?.field4,r?.field8,r?.fieldc].every(Number.isInteger);
 const partial=(clip,bounds)=>whole(clip)&&whole(bounds)&&!(clip.field0<=bounds.field0&&clip.field4<=bounds.field4&&clip.field8>=bounds.field8&&clip.fieldc>=bounds.fieldc)?clip:undefined;
 function draw(actor,clip,bounds,destination,_flags){
  const heap=nativeRuntimeMemoryFor(actor),s=actor.execution,input=call('getNativeBannerDrawingStackBytes',actor,0x4c);if(!(input instanceof Uint8Array)||input.length!==0x4c)throw Error('Native Banner drawing requires exact scratch.');
  const raw=heap.registerStackStorage(input),v=createNativeHeapRecordViews(heap,raw),adjusted=v.record(12,16),placed=v.record(28,16);
  try{
   for(const index of [10,2]){const c=call('getSysColor',index);color(c&255,(c>>>8)&255,(c>>>16)&255);}
   const rgb=call('getShlGlobals').flag1?0:255,foreground=color(rgb,rgb,rgb);
   copy(adjusted,bounds);adjusted.field4=(adjusted.field4+3)|0;copy(placed,bounds);
   const kind=s.field3e68;
   if(kind===0||kind===1){
    const age=s.field3eac;if(kind===0||age>=4||Math.trunc(((age+1)|0)/2)%2!==0){
     if(kind===1){let film=s.field3c24;if(film instanceof Uint8Array)film=createNativeTextureBitmapStorage(film);const bitmap=createNativeTextureBitmap(world);copy(placed,bitmap.rectangle(film,v.record(44,16)));center(placed,adjusted);bitmap.draw(film,(film.field112<<16)>>16,destination,placed,placed,253);}
     else{const text=heap.bytes(actor,0x3c60,256),api=createNativeSurfaceText(world);copy(placed,api.measure(destination,v.record(60,16),text,0,(-s.field3eb0)|0));center(placed,adjusted);api.draw(destination,text,placed,foreground,-1,0,(-s.field3eb0)|0,0,partial(clip,bounds),true);}
    }
   }
   heap.releaseStackStorage(raw);
  }catch(error){if(Number.isInteger(error?.nativeCode))heap.releaseStackStorage(raw);throw error;}
 }
 function invoke(actor,table,slot,...args){
  if(table!==NATIVE_BANNER_SPRITE_TABLES.root)return call('invokeUnknownNativeBannerDrawingVirtual',actor,table,slot,...args);
  if(slot===0x74)return draw(actor,...args);
  if(slot===0x50){createNativePetDrawing(world).afterDrawRegions(actor);return invoke(actor,actor.execution.field0,0x120,1);}
  if(slot===0x120)return createNativeFrameReference(actor,world).advanceToNextBallState((Number(args[0])&255)!==0);
  return call('invokeUnknownNativeBannerDrawingVirtual',actor,table,slot,...args);
 }
 return{draw,invoke};
}
