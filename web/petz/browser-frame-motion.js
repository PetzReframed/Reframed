import {createNativeFilmstripFrames} from './native-filmstrip-frames.js';
import {isBrowserBitmapDescription} from './browser-bitmap-description.js';
import {browserFramePhaseRate} from '../shared/browser-game-speed.js';
import {BROWSER_FRAME_RATES} from './browser-frame-rate-setting.js';
import {nativeWasmKernels,nativeMotionInput,nativeMotionScratch} from './native-wasm-kernels.js';
import {evaluateBallzScenePoseCpu} from './browser-scene-display-list.js';
import {shadeWeatherRgba} from './native-rare-weather-drawing.js';

// In-between frames. Presentation only: the capture reads back-surface pixels
// and actor bounds after the native code wrote them; it never writes native
// memory, and the simulation still updates once per 50 ms timer message.
//
// Capture (where the Application runs): around each actor's paint sequence the
// pixels of its clip rectangle are compared before and after. Changed pixels are
// the actor's layer; their previous values are its underlay; a per-pixel owner
// map records the topmost painting actor (draw order). The bottom-centre of the
// actor bounds (+140) gives its motion unless direct unscaled sprite painting
// supplies the drawing origin, so animation crop changes do not become motion.
//
// Compositor (page): a frame is shown one update late. Between its arrival and
// the next expected update, each moving actor's frame-N pixels slide from its
// previous anchor to its current one; static foreground pixels stay in front.
// At the end of the interval the display is exactly the published frame N.
// New actors, scene changes and jumps larger than MAX_STEP pixels snap.
const MAX_STEP=48,MAX_DIRTY_RECTS=32;
function createSurfaceState(ownerSize){
 return {
  owner:null,ownerSize,layers:[],deferredPoses:[],depth:0,
  dirtyStart:Infinity,dirtyEnd:0,dirtyStride:0,dirtyLeft:0,dirtyRight:0,
  dirtyRects:new Int32Array(MAX_DIRTY_RECTS*4),dirtyRectCount:0,
  moveX0:Infinity,moveY0:Infinity,moveX1:-Infinity,moveY1:-Infinity,hasMoving:false,
  privateDepth:false,background:null,weather:null,
 };
}
const OwnerWords=Uint16Array,ownerSlice=Uint16Array.prototype.slice;
const nativeBgrSubarray=Uint8Array.prototype.subarray,nativeBgrSet=Uint8Array.prototype.set;
const typedArrayClass=Object.getPrototypeOf(Uint8Array);
const typedArrayPrototype=Object.getPrototypeOf(Uint8Array.prototype);
const nativeSpecies=Object.getOwnPropertyDescriptor(typedArrayClass,Symbol.species)?.get;
const intrinsicSource=Function.prototype.toString;
const nativeRowMethods=nativeSpecies&&/^function get \[Symbol\.species\]\(\)\s*\{\s*\[native code\]\s*\}$/.test(intrinsicSource.call(nativeSpecies))&&
 /^function subarray\(\)\s*\{\s*\[native code\]\s*\}$/.test(intrinsicSource.call(nativeBgrSubarray))&&
 /^function set\(\)\s*\{\s*\[native code\]\s*\}$/.test(intrinsicSource.call(nativeBgrSet));
const maskIndexOf=Uint8Array.prototype.indexOf,maskLastIndexOf=Uint8Array.prototype.lastIndexOf;
const invoke=Function.prototype.call.bind(Function.prototype.call);

// PETZ_FPS: presented frames per second while the simulation stays at 20 Hz.
// 20 shows each published frame as is; 40 adds one in-between frame (1/2) and 60
// two (1/3, 2/3). Phases are chosen by elapsed time, not by display refresh.
export {BROWSER_FRAME_RATES};
export function browserFramePhases(fps=60,speed=1){
 if(!BROWSER_FRAME_RATES.includes(fps))throw RangeError('Frame rate must be 20, 40 or 60.');
 const steps=browserFramePhaseRate(fps,speed)/20;return Array.from({length:steps-1},(_,i)=>(i+1)/steps);
}
// The phase shown at a fraction t of the update interval: the next phase not
// yet reached, and 1 (the published frame) in the last slice and afterwards.
export function browserFramePhase(t,fps=60){
 const steps=fps/20;if(!(t<1)||steps===1)return 1;
 return Math.min(1,(Math.floor(Math.max(0,t)*steps)+1)/steps);
}

// The phases a frame is shown in: usual, the game's own for its update interval; interval, the milliseconds the
// frame is expected to stay; rate, the selected frame rate. A selection without in-between phases has none.
export const browserFrameSteps=(usual,interval,rate)=>usual===1?1:Math.max(usual,Math.round(interval*rate/1000));

// wasm: the pixel kernels, used once ready (null or not ready runs the JS
// loops; both give the same bytes).
export function createBrowserFrameMotionCapture({surface,wasm=nativeWasmKernels,viewportFor=null,packMotionLayers=null}){
 // Inactive (20 presented frames per second) the capture does nothing.
 const frames=createNativeFilmstripFrames({}),anchors=new WeakMap(),blits=new Map(),surfaces=new Map(),layerOf=new WeakMap(),underlays=new WeakMap();let pending=null,active=true,taken=0;
 const spriteFrame={field0:0,field4:0,field8:0,fieldc:0};
 function releasePending(){
  const rows=pending?.rows;
  if(rows)pending.rows=null; // A caller may still hold the deferred snapshot callback.
  pending=null;return rows;
 }
 function rowClass(Type){
  const proto=Type.prototype;
  return Object.getPrototypeOf(proto)===typedArrayPrototype&&!Object.hasOwn(proto,'subarray')&&!Object.hasOwn(proto,'set')&&
   Object.getOwnPropertyDescriptor(proto,'constructor')?.value===Type&&
   Object.getPrototypeOf(Type)===typedArrayClass&&!Object.hasOwn(Type,Symbol.species);
 }
 function canReuseRows(pixels){
  return nativeRowMethods&&rowClass(Uint8Array)&&
   Object.getOwnPropertyDescriptor(typedArrayPrototype,'set')?.value===nativeBgrSet&&
   Object.getOwnPropertyDescriptor(typedArrayPrototype,'subarray')?.value===nativeBgrSubarray&&
   isPlainBgr(pixels)&&!Object.hasOwn(pixels,'byteOffset')&&
   Object.getOwnPropertyDescriptor(typedArrayClass,Symbol.species)?.get===nativeSpecies;
 }
 // A second small clip size covers alternating actors. Never keep a second room-sized plane.
 const alternateLimit=256*1024;
 let spare=null,alternate=null,storageEpoch=0;
 const row=(info,y)=>(info.topDown?y:info.height-1-y)*info.stride;
 function isPlainBgr(pixels){
  return ArrayBuffer.isView(pixels)&&Object.getPrototypeOf(pixels)===Uint8Array.prototype&&
   !Object.hasOwn(pixels,'subarray')&&pixels.subarray===nativeBgrSubarray&&!Object.hasOwn(pixels,'constructor')&&
   !Object.hasOwn(pixels,'buffer')&&!Object.hasOwn(pixels,'length')&&!Object.hasOwn(Uint8Array,Symbol.species)&&
   pixels.buffer instanceof ArrayBuffer&&!pixels.buffer.resizable;
 }
 // A full-width top-down clip without row padding is already in capture order.
 // Delegated row readers and short bitmaps keep their original per-row semantics.
 function packedBgr(info,pixels,left,top,width,height,destination){
  if(left!==0||width!==info.width||height<=1||!info.topDown||info.stride!==width*3)return null;
  if(!isPlainBgr(pixels))return null;
  const buffer=pixels.buffer;
  if(destination&&(!ArrayBuffer.isView(destination)||Object.getPrototypeOf(destination)!==Uint8Array.prototype||
     Object.hasOwn(destination,'set')||Object.hasOwn(destination,'buffer')||destination.buffer===buffer))return null;
  const start=top*info.stride,end=start+height*info.stride;
  if(end>pixels.length)return null;
  return start===0&&end===pixels.length?pixels:pixels.subarray(start,end);
 }
 function snapshot(info,pixels,left,top,right,bottom,keep){
  const width=right-left,rowBytes=width*3,size=rowBytes*(bottom-top);
  // Take a finished stationary/unchanged clip out of its slot before copying, including for nested draws.
  let loan=null;
  if(spare||alternate){
   if(!ArrayBuffer.isView(pixels)||Object.hasOwn(pixels,'subarray'))spare=alternate=null;
   else if(spare?.length===size){loan=spare;spare=null;}
   else{
    if(spare&&spare.length>alternateLimit)spare=null;
    if(alternate?.length===size){loan=alternate;alternate=null;}
   }
  }
  const copy=loan??new Uint8Array(size);
  const packed=packedBgr(info,pixels,left,top,width,bottom-top);
  if(packed){copy.set(packed);return copy;}
  // Rain streaks, snowflakes and other narrow clips otherwise allocate a typed-array view for every row.
  if(rowBytes<=24&&size<=384&&bottom-top>=2&&Number.isSafeInteger(info.stride)&&info.stride>=right*3&&
     Number.isSafeInteger(info.height)&&isPlainBgr(pixels)&&isPlainBgr(copy)&&
     !Object.hasOwn(copy,'set')&&copy.set===nativeBgrSet&&copy.length===size&&copy.buffer!==pixels.buffer){
   const lastRow=info.topDown?bottom-1:info.height-top-1;
   if(lastRow*info.stride+right*3<=pixels.length){
    const step=info.topDown?info.stride:-info.stride;
    let source=row(info,top)+left*3,out=0;
    for(let y=top;y<bottom;y++,source+=step){
     for(let x=0;x<rowBytes;x++)copy[out++]=pixels[source+x];
    }
    return copy;
   }
  }
  // These live row views are needed twice during one draw: once to save the
  // old pixels here, then to upload the newly painted pixels. The preimage
  // itself remains a separate allocation, owned by this capture.
  const h=bottom-top;
  let views;
  if(keep&&rowBytes>24&&h>=8&&h<=512&&Number.isSafeInteger(info.stride)&&Number.isSafeInteger(info.height)&&typeof info.topDown==='boolean'&&
     info.stride>=right*3&&bottom<=info.height&&canReuseRows(pixels)&&isPlainBgr(copy)&&!Object.hasOwn(copy,'set')&&
     copy.set===nativeBgrSet&&copy.buffer!==pixels.buffer&&nativeMotionInput(wasm,pixels)&&
     (info.topDown?bottom-1:info.height-top-1)*info.stride+right*3<=pixels.length){
   views=new Array(h);
   keep.rows={info,buffer:pixels.buffer,offset:pixels.byteOffset,length:pixels.length,views};
  }
  for(let y=top;y<bottom;y++){
   const at=row(info,y)+left*3,out=(y-top)*rowBytes,source=pixels.subarray(at,at+rowBytes);
   if(views)views[y-top]=source;
   copy.set(source,out);
   if(loan&&source.length<rowBytes)copy.fill(0,out+source.length,out+rowBytes);
  }
  return copy;
 }
 function before(actor,destination,rect,scratch,staticHint=null){
  releasePending();if(!active)return;
  const epoch=storageEpoch,handle=surface.bitmapForSurface(destination),info=surface.describeBitmap(handle);
  if(info.bitsPerPixel!==24)return;
  const origin=surface.bitmapOriginForSurface(destination);
  let left=Math.max(0,(rect.field0+origin.x)|0),top=Math.max(0,(rect.field4+origin.y)|0),right=Math.min(info.width,(rect.field8+origin.x)|0),bottom=Math.min(info.height,(rect.fieldc+origin.y)|0);
  if(left>=right||top>=bottom)return;
  const state=surfaces.get(handle),background=state?.background;
  if(staticHint!==null&&!background){
   const previous=anchors.get(actor);
   let provablyStatic=previous===undefined;
   if(!provablyStatic){
    const b=staticHint.bounds;
    if(previous.kind==='bounds'){
     provablyStatic=((b.field0+b.field8)>>1)===previous.x&&b.fieldc===previous.y;
    }else if(previous.kind==='sprite'&&staticHint.originalPaint&&staticHint.film&&staticHint.film.fieldc===1){
     try{
      frames.rectangle(staticHint.film,spriteFrame,staticHint.film.field112);
      const sl=spriteFrame.field0,st=spriteFrame.field4,sw=spriteFrame.field8-sl,sh=spriteFrame.fieldc-st;
      provablyStatic=sw>0&&sh>0&&b.field8-b.field0===sw&&b.fieldc-b.field4===sh&&((b.field0-sl)|0)===previous.x&&((b.field4-st)|0)===previous.y;
     }catch{provablyStatic=false;}
    }
   }
   if(provablyStatic){
    if(!state||!state.hasMoving){
     pending={actor,destination,handle,left,top,right,bottom,copy:null,epoch,elided:true};
     return;
    }
    const ix0=left>state.moveX0?left:state.moveX0,iy0=top>state.moveY0?top:state.moveY0;
    const ix1=right<state.moveX1?right:state.moveX1,iy1=bottom<state.moveY1?bottom:state.moveY1;
    if(ix0>=ix1||iy0>=iy1){
     pending={actor,destination,handle,left,top,right,bottom,copy:null,epoch,elided:true};
     return;
    }
    left=ix0;top=iy0;right=ix1;bottom=iy1;
   }
  }
  const pixels=surface.bitmapPixels(handle);
  const p={actor,destination,handle,left,top,right,bottom,copy:null,epoch,elided:false};
  if(background&&left<background.left+background.width&&right>background.left&&top<background.top+background.height&&bottom>background.top){
   const width=right-left,height=bottom-top,mask=new Uint8Array(width*height);
   for(let y=0;y<height;y++)for(let x=0;x<width;x++){
    const px=left+x,py=top+y,bx=px-background.left,by=py-background.top;
    if(bx<0||by<0||bx>=background.width||by>=background.height||state.owner?.[py*info.width+px])continue;
    const a=row(info,py)+px*3,b=(by*background.width+bx)*3;
    if(pixels[a]===background.current[b]&&pixels[a+1]===background.current[b+1]&&pixels[a+2]===background.current[b+2])mask[y*width+x]=1;
   }
   p.underBackground=mask;
   underlays.set(actor,{handle,token:background.token,left,top,width,height,mask});
  }
  const keep=wasm===nativeWasmKernels&&isBrowserBitmapDescription(info)?p:null;
  // The native clip loop only writes its RECT scratch before the first paint
  // or delegated region call. A private, separate bitmap needs no pixel
  // snapshot if the entire loop rejects this actor.
  if(scratch && (!wasm||wasm===nativeWasmKernels) && Object.getPrototypeOf(pixels)===Uint8Array.prototype &&
     !Object.hasOwn(pixels,'subarray') && pixels.buffer instanceof ArrayBuffer && pixels.buffer!==scratch.buffer){
   pending=p;
   return ()=>{if(pending===p&&!p.copy)p.copy=snapshot(info,pixels,left,top,right,bottom,keep);};
  }
  p.copy=snapshot(info,pixels,left,top,right,bottom,keep);pending=p;
 }
 function sprite(actor,destination,film,bounds,originalPaint=true){
  const p=pending;if(!active||!p||p.actor!==actor||p.destination!==destination||p.spriteInvalid)return;
  if(!originalPaint||film.fieldc!==1){p.spriteInvalid=true;return;}
  frames.rectangle(film,spriteFrame,film.field112);
  // Bounds access can trigger another paint. Keep this crop in local values.
  const left=spriteFrame.field0,top=spriteFrame.field4,width=spriteFrame.field8-left,height=spriteFrame.fieldc-top;
  if(width<=0||height<=0||bounds.field8-bounds.field0!==width||bounds.fieldc-bounds.field4!==height){p.spriteInvalid=true;return;}
  const x=(bounds.field0-left)|0,y=(bounds.field4-top)|0;
  if(p.spriteX!==undefined&&(p.spriteX!==x||p.spriteY!==y)){p.spriteInvalid=true;return;}
  p.spriteX=x;p.spriteY=y;
 }
 function after(actor,destination,_rect,bounds){
  const p=pending,saved=releasePending();if(!p||p.actor!==actor)return;
  if(p.elided){
   const spriteOrigin=!p.spriteInvalid&&p.spriteX!==undefined,kind=spriteOrigin?'sprite':'bounds';
   const x=spriteOrigin?p.spriteX:(bounds.field0+bounds.field8)>>1,y=spriteOrigin?p.spriteY:bounds.fieldc;
   const previous=anchors.get(actor),compatible=previous?.kind===kind;
   const anchor=compatible&&Object.is(previous.x,x)&&Object.is(previous.y,y)?previous:{kind,x,y};
   anchors.set(actor,anchor);layerOf.delete(actor);return;
  }
  const handle=surface.bitmapForSurface(destination),info=surface.describeBitmap(handle);
  if(info.bitsPerPixel!==24)return;
  const pixels=surface.bitmapPixels(handle);
  if(handle!==p.handle)return;
  const width=p.right-p.left,height=p.bottom-p.top;
  let state=surfaces.get(p.handle);
  const ownerSize=info.width*info.height;
  if(!state||state.ownerSize!==ownerSize){
   const previous=state;
   state=createSurfaceState(ownerSize);
   surfaces.set(p.handle,state);
   if(previous)releasePixels(previous.layers);
  }
  // Motion is determined from logical anchors, independently of changed pixels.
  const spriteOrigin=!p.spriteInvalid&&p.spriteX!==undefined,kind=spriteOrigin?'sprite':'bounds';
  const x=spriteOrigin?p.spriteX:(bounds.field0+bounds.field8)>>1,y=spriteOrigin?p.spriteY:bounds.fieldc;
  const previous=anchors.get(actor),compatible=previous?.kind===kind;
  const dx=compatible?previous.x-x:0,dy=compatible?previous.y-y:0;
  const anchor=compatible&&Object.is(previous.x,x)&&Object.is(previous.y,y)?previous:{kind,x,y};
  const moving=(dx!==0||dy!==0)&&Math.abs(dx)<=MAX_STEP&&Math.abs(dy)<=MAX_STEP;
  let owner=state.owner;
  const z=++state.depth;let mask,any=false,color=null,dirtyTop=p.top,dirtyBottom=p.bottom,dirtyLeft=p.left,dirtyRight=p.right;
  // WASM: the rectangle's current rows, its previous copy and owner rows go to
  // scratch (16 slack bytes after each pixel block for the SIMD reads).
  // A rain streak often has five pixels spread over five separate scanlines.
  // Comparing it in place avoids a separate scratch upload for each scanline.
  const ready=p.copy&&wasm?.ready;
  const tiny=ready&&width<=8&&height>=2&&width*height<=128&&wasm===nativeWasmKernels&&p.right<=info.width&&p.bottom<=info.height&&
   Number.isSafeInteger(info.stride)&&info.stride>=p.right*3&&isPlainBgr(pixels)&&
   (info.topDown?p.bottom-1:info.height-1-p.top)*info.stride+p.right*3<=pixels.length&&nativeMotionInput(wasm,pixels);
  if(ready&&!tiny){
   const n=width*height,previous=n*3+16,maskAt=previous+n*3+16,ownerAt=(maskAt+n+1)>>1,reserve=wasm.reserve;
   const {u8,u16}=invoke(reserve,wasm,ownerAt*2+n*2);
   const first=p.top*info.width+p.left,end=first+(height-1)*info.width+width;
   // Side-by-side actors can span the same rows without sharing any depth.
   // A resized bitmap may reinterpret these words with another row stride.
   const separateColumns=state.dirtyStride===info.width&&p.right<=info.width&&p.bottom<=info.height&&
    (p.right<=state.dirtyLeft||p.left>=state.dirtyRight);
   let clean=end<=state.dirtyStart||first>=state.dirtyEnd||separateColumns;
   if(!clean&&state.dirtyStride===info.width&&p.right<=info.width&&p.bottom<=info.height&&
      state.dirtyRectCount>0&&state.dirtyRectCount<=MAX_DIRTY_RECTS){
    const rects=state.dirtyRects,rc=state.dirtyRectCount;
    let disjoint=true;
    for(let i=0;i<rc;i++){
     const o=i*4;
     if(p.left<rects[o+2]&&p.right>rects[o]&&p.top<rects[o+3]&&p.bottom>rects[o+1]){disjoint=false;break;}
    }
    if(disjoint)clean=true;
   }
   const packed=height===1||width===info.width;
   let ownerTop=0,ownerBottom=height;
   // Only clips overlapping earlier paints can have nonzero depth. The WASM
   // scratch is shared, so initialize clean clips even when two sizes match.
   if(clean)u16.fill(0,ownerAt,ownerAt+n);
   else if(packed){
    // A full-width clip is contiguous even when only one prior actor painted it.
    const from=Math.max(first,state.dirtyStart),to=Math.min(end,state.dirtyEnd);
    if(n>=256&&to-from<=n/2&&first>=0&&end<=owner.length&&Number.isInteger(from)&&Number.isInteger(to)&&
       nativeMotionScratch(wasm,reserve,u8,u16)){
     if(first<from)u16.fill(0,ownerAt,ownerAt+from-first);
     u16.set(owner.subarray(from,to),ownerAt+from-first);
     if(to<end)u16.fill(0,ownerAt+to-first,ownerAt+n);
    }else u16.set(owner.subarray(first,end),ownerAt);
   }
   else if(height>2&&state.dirtyStride===info.width&&p.right<=info.width&&p.bottom<=info.height&&
      (state.dirtyStart>=first+info.width||state.dirtyEnd<=end-info.width)&&nativeMotionScratch(wasm,reserve,u8,u16)){
    // An overlapping actor can share just a few rows. Earlier and later
    // screen rows are zero, but the corresponding shared scratch is stale.
    ownerTop=Math.max(0,Math.floor(state.dirtyStart/info.width)-p.top);
    ownerBottom=Math.min(height,Math.ceil(state.dirtyEnd/info.width)-p.top);
    if(ownerTop>0)u16.fill(0,ownerAt,ownerAt+ownerTop*width);
    if(ownerBottom<height)u16.fill(0,ownerAt+ownerBottom*width,ownerAt+n);
   }
   const packedPixels=packed&&packedBgr(info,pixels,p.left,p.top,width,height,u8);
   const views=saved&&saved.info===info&&canReuseRows(pixels)&&
    saved.buffer===pixels.buffer&&saved.offset===pixels.byteOffset&&saved.length===pixels.length&&
    nativeMotionScratch(wasm,reserve,u8,u16)&&Object.getPrototypeOf(u8)===Uint8Array.prototype&&!Object.hasOwn(u8,'set')&&
    (clean||packed||(rowClass(Uint16Array)&&Object.getPrototypeOf(owner)===Uint16Array.prototype&&
     !Object.hasOwn(owner,'subarray')&&!Object.hasOwn(owner,'constructor')&&!Object.hasOwn(u16,'set')&&
     Object.getPrototypeOf(u16)===Uint16Array.prototype))?saved.views:null;
   if(packedPixels)u8.set(packedPixels,0);
   else for(let y=0;y<height;y++){
    if(views)u8.set(views[y],y*width*3);
    else{
     const at=row(info,p.top+y)+p.left*3;
     u8.set(pixels.subarray(at,at+width*3),y*width*3);
    }
    if(!clean&&!packed&&y>=ownerTop&&y<ownerBottom){const o=first+y*info.width;u16.set(owner.subarray(o,o+width),ownerAt+y*width);}
   }
   u8.set(p.copy,previous);
   const kernel=wasm.motionMask;
   any=invoke(kernel,wasm,0,previous,maskAt,ownerAt*2,n,z)!==0;
   if(any){
    if(!owner)owner=state.owner??=new Uint16Array(ownerSize);
    let top=0,bottom=height,onlyPixel=-1;
    if(height>=4&&n>=256&&nativeMotionScratch(wasm,reserve,u8,u16,kernel)&&p.right<=info.width&&p.bottom<=info.height&&
       (u8[maskAt]===0||u8[maskAt+n-1]===0)){
     // Both stock kernels write exactly one mask byte per pixel and report
     // any only when a 1 exists. Unchanged outer rows keep their live depth.
     const firstPixel=u8[maskAt]===0?maskIndexOf.call(u8,1,maskAt)-maskAt:0;
     const lastPixel=u8[maskAt+n-1]===0?maskLastIndexOf.call(u8,1,maskAt+n-1)-maskAt:n-1;
     top=Math.floor(firstPixel/width);bottom=Math.floor(lastPixel/width)+1;
     if(firstPixel===lastPixel){
      onlyPixel=firstPixel;
      dirtyLeft=p.left+firstPixel%width;dirtyRight=dirtyLeft+1;
     }
     dirtyTop=p.top+top;dirtyBottom=p.top+bottom;
    }
    // A one-pixel mask changes one depth word. The stock kernel already
    // identified it while trimming rows, including for bottom-up images.
    if(onlyPixel>=0)owner[first+top*info.width+onlyPixel%width]=u16[ownerAt+onlyPixel];
    else if(packed)owner.set(u16.subarray(ownerAt+top*width,ownerAt+bottom*width),first+top*width);
    else for(let y=top;y<bottom;y++)owner.set(u16.subarray(ownerAt+y*width,ownerAt+(y+1)*width),first+y*info.width);
    if(moving){mask=u8.slice(maskAt,maskAt+n);color=u8.slice(0,n*3);}
   }
  }else if(p.copy){
  dirtyLeft=p.right;dirtyRight=p.left;
  for(let y=0;y<height;y++){
   const at=row(info,p.top+y)+p.left*3,from=y*width*3;let first=-1,last=-1;
   for(let x=0;x<width;x++){
    const s=at+x*3,c=from+x*3;
    if(pixels[s]!==p.copy[c]||pixels[s+1]!==p.copy[c+1]||pixels[s+2]!==p.copy[c+2]){
     if(moving){
      if(!mask)mask=new Uint8Array(width*height);
      mask[y*width+x]=1;
     }
     if(!owner){
      owner=state.owner??=new Uint16Array(ownerSize);
      state.privateDepth=wasm===null&&Uint16Array===OwnerWords;
     }
     owner[(p.top+y)*info.width+p.left+x]=z;
     if(first<0)first=x;
     last=x;
    }
   }
   if(first>=0){
    dirtyLeft=Math.min(dirtyLeft,p.left+first);dirtyRight=Math.max(dirtyRight,p.left+last+1);
    if(!any)dirtyTop=p.top+y;
    dirtyBottom=p.top+y+1;any=true;
   }
  }}
  // Anchors stay logical: the display blit cancels a changed bitmap origin.
  anchors.set(actor,anchor);
  if(any){
   if(!state.dirtyEnd){
    state.dirtyStride=info.width;state.dirtyLeft=dirtyLeft;state.dirtyRight=dirtyRight;
   }else if(state.dirtyStride===info.width){
    state.dirtyLeft=Math.min(state.dirtyLeft,dirtyLeft);state.dirtyRight=Math.max(state.dirtyRight,dirtyRight);
   }else state.dirtyStride=0; // The same allocation can be reinterpreted with a different width.
   if(p.right>info.width||p.bottom>info.height)state.dirtyStride=0;
   if(state.dirtyStride===info.width&&dirtyLeft>=0&&dirtyTop>=0&&dirtyRight<=info.width&&dirtyBottom<=info.height&&dirtyLeft<dirtyRight&&dirtyTop<dirtyBottom){
    if(state.dirtyRectCount<MAX_DIRTY_RECTS){
     const o=state.dirtyRectCount*4;
     state.dirtyRects[o]=dirtyLeft;state.dirtyRects[o+1]=dirtyTop;state.dirtyRects[o+2]=dirtyRight;state.dirtyRects[o+3]=dirtyBottom;
     state.dirtyRectCount++;
    }else state.dirtyRectCount=MAX_DIRTY_RECTS+1;
   }else state.dirtyRectCount=MAX_DIRTY_RECTS+1;
   state.dirtyStart=Math.min(state.dirtyStart,dirtyTop*info.width+dirtyLeft);
   state.dirtyEnd=Math.max(state.dirtyEnd,(dirtyBottom-1)*info.width+dirtyRight);
  }
  // Static paint remains in the owner map and still occludes moving actors.
  if(!any||!moving){
   layerOf.delete(actor);
   // Custom kernels may retain buffers passed to their scratch adapter.
   if(p.copy&&active&&p.epoch===storageEpoch&&!pending&&(!wasm||wasm===nativeWasmKernels)){
    if(spare&&spare.length!==p.copy.length&&spare.length<=alternateLimit)alternate=spare;
    spare=p.copy;
   }
   return;
  }
  if(!color){
   color=new Uint8Array(width*height*3);
   const packed=packedBgr(info,pixels,p.left,p.top,width,height);
   if(packed)color.set(packed);
   else if(tiny){
    const step=info.topDown?info.stride:-info.stride,rowBytes=width*3;
    let s=row(info,p.top)+p.left*3,d=0;
    for(let y=0;y<height;y++,s+=step){
     for(let k=0;k<rowBytes;k++)color[d++]=pixels[s+k];
    }
   }else for(let y=0;y<height;y++){
    const at=row(info,p.top+y)+p.left*3;
    color.set(pixels.subarray(at,at+width*3),y*width*3);
   }
  }
  const layer={z,left:p.left,top:p.top,width,height,mask,color,under:p.copy,dx,dy,moving,taken:0};
  if(p.underBackground)layer.underBackground=p.underBackground;
  const mx0=p.left+(dx<0?dx:0),my0=p.top+(dy<0?dy:0),mx1=p.right+(dx>0?dx:0),my1=p.bottom+(dy>0?dy:0);
  if(mx0<state.moveX0)state.moveX0=mx0;
  if(my0<state.moveY0)state.moveY0=my0;
  if(mx1>state.moveX1)state.moveX1=mx1;
  if(my1>state.moveY1)state.moveY1=my1;
  state.hasMoving=true;
  state.layers.push(layer);layerOf.set(actor,layer);
 }
 // Records the back surface and offset each display shows (from its blits).
 let privateBlit=null;
 function hasBackground(destination){
  if(!active)return false;
  const handle=surface.bitmapForSurface(destination);
  return Boolean(surfaces.get(handle)?.background);
 }
 function deferPose(actor,destination,bounds,readPose){
  releasePending();if(!active)return;
  const handle=surface.bitmapForSurface(destination),info=surface.describeBitmap(handle);
  if(info.bitsPerPixel!==24)return;
  const origin=surface.bitmapOriginForSurface(destination);
  const b0=bounds.field0,b4=bounds.field4,b8=bounds.field8,bc=bounds.fieldc;
  const left=Math.max(0,(Math.min(b0,b8)+origin.x)|0),top=Math.max(0,(Math.min(b4,bc)+origin.y)|0);
  const right=Math.min(info.width,(Math.max(b0,b8)+origin.x)|0),bottom=Math.min(info.height,(Math.max(b4,bc)+origin.y)|0);
  if(left>=right||top>=bottom)return;
  let state=surfaces.get(handle);
  const ownerSize=info.width*info.height;
  if(!state||state.ownerSize!==ownerSize){
   const previous=state;
   state=createSurfaceState(ownerSize);
   surfaces.set(handle,state);
   if(previous)releasePixels(previous.layers);
  }
  const x=(b0+b8)>>1,y=bc;
  const previous=anchors.get(actor),compatible=previous?.kind==='bounds';
  const dx=compatible?previous.x-x:0,dy=compatible?previous.y-y:0;
  const anchor=compatible&&Object.is(previous.x,x)&&Object.is(previous.y,y)?previous:{kind:'bounds',x,y};
  const moving=(dx!==0||dy!==0)&&Math.abs(dx)<=MAX_STEP&&Math.abs(dy)<=MAX_STEP;
  anchors.set(actor,anchor);
  const z=++state.depth;
  if(moving){
   const mx0=left+(dx<0?dx:0),my0=top+(dy<0?dy:0),mx1=right+(dx>0?dx:0),my1=bottom+(dy>0?dy:0);
   if(mx0<state.moveX0)state.moveX0=mx0;
   if(my0<state.moveY0)state.moveY0=my0;
   if(mx1>state.moveX1)state.moveX1=mx1;
   if(my1>state.moveY1)state.moveY1=my1;
   state.hasMoving=true;
  }else layerOf.delete(actor);
  state.deferredPoses.push({actor,z,left,top,width:right-left,height:bottom-top,ox:origin.x,oy:origin.y,dx,dy,moving,readPose});
 }
 function background(destination,rect,previous,current){
  if(!active)return;
  const handle=surface.bitmapForSurface(destination),info=surface.describeBitmap(handle),origin=surface.bitmapOriginForSurface(destination);
  let state=surfaces.get(handle);
  if(!state||state.ownerSize!==info.width*info.height){
   if(state)releasePixels(state.layers);
   state=createSurfaceState(info.width*info.height);
   surfaces.set(handle,state);
  }
  state.background={token:{},left:rect.field0+origin.x,top:rect.field4+origin.y,width:rect.field8-rect.field0,height:rect.fieldc-rect.field4,previous,current};
 }
 function backgroundUnder(actor,handle){
  const record=underlays.get(actor);
  return record?.handle===handle&&record.token===surfaces.get(handle)?.background?.token?record:null;
 }
 function weather(destination,record){
  const handle=surface.bitmapForSurface(destination);
  if(!record){
   const s=surfaces.get(handle);if(s)s.weather=null;
   return;
  }
  if(!active)return;
  const info=record.info??surface.describeBitmap(handle);
  let state=surfaces.get(handle);
  if(!state||state.ownerSize!==info.width*info.height){
   if(state)releasePixels(state.layers);
   state=createSurfaceState(info.width*info.height);
   surfaces.set(handle,state);
  }
  state.weather=record;
 }
 function unshadedPixelsFor(handle){
  return active?surfaces.get(handle)?.weather?.pixels??null:null;
 }
 function weatherFor(canvas){
  if(!active)return null;
  const blit=blits.get(canvas),w=blit&&surfaces.get(blit.source)?.weather;
  if(!w)return null;
  const {info,origin,pixels,spec}=w;
  const fullSpec={...spec,dx:blit.dx+origin.x,dy:blit.dy+origin.y};
  return {
   spec:fullSpec,
   readRgba(x,y,width,height,fallbackRead){
    if(width<=0||height<=0)return new Uint8ClampedArray(0);
    const bx0=x-blit.dx,by0=y-blit.dy,bx1=bx0+width,by1=by0+height;
    const ix0=Math.max(0,bx0),iy0=Math.max(0,by0),ix1=Math.min(info.width,bx1),iy1=Math.min(info.height,by1);
    let out;
    if(bx0>=0&&by0>=0&&bx1<=info.width&&by1<=info.height){
     out=new Uint8ClampedArray(width*height*4);
    }else{
     const fb=fallbackRead?.(x,y,width,height);
     out=fb instanceof Uint8ClampedArray?new Uint8ClampedArray(fb):new Uint8ClampedArray(width*height*4);
     if(ix0>=ix1||iy0>=iy1)return out;
    }
    const span=ix1-ix0,step=info.topDown?info.stride:-info.stride;
    let srcRow=(info.topDown?iy0:info.height-1-iy0)*info.stride+ix0*3;
    let dstRow=((iy0-by0)*width+(ix0-bx0))*4;
    for(let ry=iy0;ry<iy1;ry++,srcRow+=step,dstRow+=width*4){
     for(let c=0,s=srcRow,d=dstRow;c<span;c++,s+=3,d+=4){
      out[d]=pixels[s+2];
      out[d+1]=pixels[s+1];
      out[d+2]=pixels[s];
      out[d+3]=255;
     }
    }
    return out;
   },
  };
 }
 function display(canvas,blit){
  if(!blit)return;
  const source=blit.source,dx=blit.x-blit.sourceX,dy=blit.y-blit.sourceY;
  // Repeated paints can reuse this record until a caller borrows its offset.
  if(privateBlit&&privateBlit===blits.get(canvas)&&Object.is(privateBlit.source,source)&&Object.is(privateBlit.dx,dx)&&Object.is(privateBlit.dy,dy))return;
  const record={source,dx,dy};blits.set(canvas,record);privateBlit=record;
 }
 // Actors retain only the scalar metadata needed by slide after these layers
 // are consumed. Published layer records already own their pixel references.
 function releasePixels(layers){for(const layer of layers){layer.mask=layer.color=layer.under=null;if(layer.underBackground)layer.underBackground=null;}}
 // A clip may change static or moving depth. Words outside all painted
 // clips are already zero. For narrow paints avoid clearing the untouched
 // screen-width gap between rows. Dense or mixed layouts keep one bulk fill.
 function clearDepth(state){
  if(!state.dirtyEnd)return;
  state.privateDepth=false;
  const stride=state.dirtyStride,rc=state.dirtyRectCount;
  const width=state.dirtyRight-state.dirtyLeft;
  const narrowBbox=Boolean(stride&&width*4<=stride&&stride-width>=64&&state.dirtyEnd-state.dirtyStart>stride);
  const bboxWords=narrowBbox?width*(Math.floor((state.dirtyEnd-1)/stride)-Math.floor(state.dirtyStart/stride)+1):Infinity;
  if(stride&&rc>0&&rc<=MAX_DIRTY_RECTS){
   const rects=state.dirtyRects;
   let rectWords=0;
   for(let i=0;i<rc;i++){
    const o=i*4;
    rectWords+=(rects[o+2]-rects[o])*(rects[o+3]-rects[o+1]);
   }
   if(rectWords<bboxWords&&rectWords*2<=state.dirtyEnd-state.dirtyStart){
    const owner=state.owner;
    for(let i=0;i<rc;i++){
     const o=i*4,left=rects[o],top=rects[o+1],right=rects[o+2],bottom=rects[o+3];
     if(left===0&&right===stride){
      owner.fill(0,top*stride,bottom*stride);
     }else{
      for(let y=top;y<bottom;y++){
       const rowStart=y*stride;
       owner.fill(0,rowStart+left,rowStart+right);
      }
     }
    }
    state.dirtyStart=Infinity;state.dirtyEnd=0;state.dirtyRectCount=0;
    return;
   }
  }
  if(narrowBbox){
   const end=state.dirtyEnd;
   for(let at=Math.floor(state.dirtyStart/stride)*stride+state.dirtyLeft;at<end;at+=stride)
    state.owner.fill(0,at,at+width);
  }else state.owner.fill(0,state.dirtyStart,state.dirtyEnd);
  state.dirtyStart=Infinity;state.dirtyEnd=0;state.dirtyRectCount=0;
 }
 // Successful native bitmap deletion retires only capture-owned references.
 // Published patches already own their arrays and remain valid for presentation.
 function retireBitmap(handle){
  spare=alternate=null;privateBlit=null;storageEpoch++;
  const state=surfaces.get(handle);if(state)releasePixels(state.layers);
  surfaces.delete(handle);for(const [canvas,blit] of blits)if(blit.source===handle)blits.delete(canvas);
  if(pending?.handle===handle)releasePending();
 }
 // Motion for one display since the previous take, in display coordinates, and
 // the patch of the display it can affect. Returns null when nothing moves.
 // exclude: display rectangles of pets shown at in-between poses; layers that
 // overlap them do not slide.
 function take(canvas,exclude=[],areaOf){
  const blit=blits.get(canvas),state=blit&&surfaces.get(blit.source);if(!state)return null;
  const frame=state.layers,deferred=state.deferredPoses,map=state.owner,handle=blit.source,background=state.background;
  state.background=null;state.depth=0;state.moveX0=Infinity;state.moveY0=Infinity;state.moveX1=-Infinity;state.moveY1=-Infinity;state.hasMoving=false;taken++;
  const hasDeferred=deferred.length>0;
  // Static paint can have depth owners even when it queued no sliding layers.
  if(!frame.length&&!background&&!hasDeferred){clearDepth(state);return null;}
  const {dx,dy}=blit;
  const excludeCount=exclude.length;
  const isExcluded=(lLeft,lTop,lW,lH)=>{
   if(!excludeCount)return false;
   const left=lLeft+dx,right=lLeft+lW+dx,top=lTop+dy,bottom=lTop+lH+dy;
   for(let i=0;i<excludeCount;i++){
    if(!(i in exclude))continue;
    const entry=exclude[i],r=areaOf?areaOf(entry):entry;
    if(left<r.x+r.width&&right>r.x&&top<r.y+r.height&&bottom>r.y)return true;
   }
   return false;
  };
  let deferredExcludeChecked=false;
  if(!frame.length&&!background&&hasDeferred){
   deferredExcludeChecked=true;
   let anyMovingDeferred=false;
   for(let i=0;i<deferred.length;i++){
    const d=deferred[i];
    if(!d.moving)continue;
    if(isExcluded(d.left,d.top,d.width,d.height)){d.moving=false;layerOf.delete(d.actor);continue;}
    anyMovingDeferred=true;
   }
   if(!anyMovingDeferred){
    deferred.length=0;clearDepth(state);return null;
   }
  }
  state.layers=[];
  if(hasDeferred)state.deferredPoses=[];
  let x0=background?.left??Infinity,y0=background?.top??Infinity,x1=background?background.left+background.width:-Infinity,y1=background?background.top+background.height:-Infinity;
  for(const l of frame){
   if(!l.moving)continue;
   if(isExcluded(l.left,l.top,l.width,l.height)){l.moving=false;continue;}
   x0=Math.min(x0,l.left,l.left+l.dx);y0=Math.min(y0,l.top,l.top+l.dy);
   x1=Math.max(x1,l.left+l.width,l.left+l.width+l.dx);y1=Math.max(y1,l.top+l.height,l.top+l.height+l.dy);
  }
  let deferredAdded=0,info=null;
  if(hasDeferred){
   for(let i=0;i<deferred.length;i++){
    const d=deferred[i];
    if(!d.moving)continue;
    if(!deferredExcludeChecked&&isExcluded(d.left,d.top,d.width,d.height)){d.moving=false;layerOf.delete(d.actor);continue;}
    const pose=typeof d.readPose==='function'?d.readPose():d.readPose;
    d.pose=pose??null;d.readDone=true;
    if(!pose||!pose.under||!pose.native){d.moving=false;layerOf.delete(d.actor);continue;}
    const area=pose.area??pose,ox=pose.ox??d.ox,oy=pose.oy??d.oy;
    const pLeft=(area.left+ox)|0,pTop=(area.top+oy)|0,pW=area.width|0,pH=area.height|0;
    info??=surface.describeBitmap(handle);
    if(pW<=0||pH<=0||pLeft<0||pTop<0||pLeft+pW>info.width||pTop+pH>info.height||pose.under.length<pW*pH*3||pose.native.length<pW*pH*3){
     d.moving=false;layerOf.delete(d.actor);continue;
    }
    const n=pW*pH,under=pose.under,native=pose.native,mask=new Uint8Array(n);
    let any=false;
    for(let k=0,c=0;k<n;k++,c+=3){
     if(native[c]!==under[c]||native[c+1]!==under[c+1]||native[c+2]!==under[c+2]){mask[k]=1;any=true;}
    }
    if(!any){d.moving=false;layerOf.delete(d.actor);continue;}
    const layer={z:d.z,left:pLeft,top:pTop,width:pW,height:pH,mask,color:native.slice(0,n*3),under:under.slice(0,n*3),dx:d.dx,dy:d.dy,moving:true,taken:0};
    frame.push(layer);layerOf.set(d.actor,layer);deferredAdded++;
    d.mask=mask;d.pLeft=pLeft;d.pTop=pTop;d.pW=pW;d.pH=pH;d.materialized=true;
    x0=Math.min(x0,pLeft,pLeft+d.dx);y0=Math.min(y0,pTop,pTop+d.dy);
    x1=Math.max(x1,pLeft+pW,pLeft+pW+d.dx);y1=Math.max(y1,pTop+pH,pTop+pH+d.dy);
   }
   if(deferredAdded>0&&frame.length>1)frame.sort((a,b)=>a.z-b.z);
  }
  if(x0===Infinity){clearDepth(state);releasePixels(frame);return null;}
  info??=surface.describeBitmap(handle);
  x0=Math.max(0,x0);y0=Math.max(0,y0);x1=Math.min(info.width,x1);y1=Math.min(info.height,y1);
  if(x0>=x1||y0>=y1){clearDepth(state);releasePixels(frame);return null;}
  const sourceLeft=x0,sourceTop=y0,sourceRight=x1,sourceBottom=y1;
  if(viewportFor&&Number.isInteger(dx)&&Number.isInteger(dy)){
   const viewport=viewportFor(canvas),w=viewport.width,h=viewport.height;
   if(Number.isInteger(w)&&Number.isInteger(h)&&w>0&&h>0&&
      x0+dx<w&&x1+dx>0&&y0+dy<h&&y1+dy>0){
    x0=Math.max(x0,-dx);y0=Math.max(y0,-dy);x1=Math.min(x1,w-dx);y1=Math.min(y1,h-dy);
   }
  }
  const width=x1-x0,height=y1-y0,start=y0*info.width+x0;
  let patchOwner;
  const packed=height===1||width===info.width;
  // A wide sprite clip can contain just a few painted columns. In that
  // case even the interval between its first and last ink spans clean rows
  // of depth words. Use the column-bounded copy below for fixed layouts.
  const sparsePacked=map&&packed&&height>1&&width>=64&&state.dirtyStride===width&&
   (state.dirtyRight-state.dirtyLeft)*4<=width&&state.dirtyEnd-state.dirtyStart>width&&
   Object.getOwnPropertyDescriptor(info,'width')?.value===width&&Number.isInteger(width)&&
   Number.isInteger(start)&&Number.isInteger(height)&&start+width*height<=map.length;
  // A fresh JS depth map has seen only indexed writes. A room-sized
  // publication can own it directly; subsequent paints allocate fresh words.
  const wholePrivate=state.privateDepth&&state.owner===map&&state.depth===0&&packed&&start===0&&width===info.width&&height===info.height&&
   map.length>=4096&&map.length===width*height&&map.slice===ownerSlice&&!Object.hasOwn(OwnerWords,Symbol.species);
  if(!map)patchOwner=new Uint16Array(width*height);
  else if(wholePrivate){
   patchOwner=map;state.owner=null;state.privateDepth=false;state.dirtyStart=Infinity;state.dirtyEnd=0;state.dirtyRectCount=0;
  }else if(packed&&!sparsePacked){
   const end=start+width*height,first=Math.max(start,state.dirtyStart),last=Math.min(end,state.dirtyEnd);
   // A room-wide sweep can include whole clean rows above or below the paints.
   // Use one slice for tiny or mostly dense patches and preserve short-map bounds.
   const cleanWords=(first-start)+(end-last);
   if(height>1&&cleanWords>=64&&cleanWords*4>=end-start&&Number.isInteger(start)&&Number.isInteger(end)&&end<=map.length&&
      first<last&&Number.isInteger(first)&&Number.isInteger(last)&&(first-start>=width||end-last>=width)){
    patchOwner=new Uint16Array(end-start);
    patchOwner.set(map.subarray(first,last),first-start);
   }else patchOwner=map.slice(start,end);
  }
  else{
   patchOwner=new Uint16Array(width*height);
   // Motion sweeps beyond the current paints. Those cells already have the
   // correct zero depth. Column bounds apply only in the recorded row layout.
   const top=Math.max(y0,Math.floor(state.dirtyStart/info.width));
   const bottom=Math.min(y1,Math.ceil(state.dirtyEnd/info.width));
   const sameStride=state.dirtyStride===Object.getOwnPropertyDescriptor(info,'width')?.value;
   const left=sameStride?Math.max(x0,state.dirtyLeft):x0;
   const right=sameStride?Math.min(x1,state.dirtyRight):x1;
   if(sameStride&&right-left===1&&Number.isInteger(state.dirtyStride)&&Number.isInteger(width)&&
      Number.isInteger(left)&&Number.isInteger(x0)&&Number.isInteger(y0)){
    // One painted column needs one depth word per row, including zero for holes.
    for(let y=top;y<bottom;y++)patchOwner[(y-y0)*width+(left-x0)]=map[y*state.dirtyStride+left];
   }else if(left<right)for(let y=top;y<bottom;y++){
    const at=y*info.width+left;
    patchOwner.set(map.subarray(at,at+right-left),(y-y0)*width+(left-x0));
   }
  }
  clearDepth(state);
  if(hasDeferred){
   for(let i=0;i<deferred.length;i++){
    const d=deferred[i];
    if(d.materialized){
     const ix0=Math.max(x0,d.pLeft),iy0=Math.max(y0,d.pTop),ix1=Math.min(x1,d.pLeft+d.pW),iy1=Math.min(y1,d.pTop+d.pH);
     if(ix0>=ix1||iy0>=iy1)continue;
     const m=d.mask,z=d.z,pW=d.pW,pLeft=d.pLeft,pTop=d.pTop;
     for(let y=iy0;y<iy1;y++){
      let src=(y-pTop)*pW+(ix0-pLeft),dst=(y-y0)*width+(ix0-x0);
      for(let x=ix0;x<ix1;x++,src++,dst++){
       if(m[src]&&patchOwner[dst]<z)patchOwner[dst]=z;
      }
     }
     continue;
    }
    if(d.left>=x1||d.left+d.width<=x0||d.top>=y1||d.top+d.height<=y0)continue;
    const pose=d.readDone?d.pose:(typeof d.readPose==='function'?d.readPose():d.readPose);
    if(!pose||!pose.under||!pose.native)continue;
    const area=pose.area??pose,ox=pose.ox??d.ox,oy=pose.oy??d.oy;
    const pLeft=(area.left+ox)|0,pTop=(area.top+oy)|0,pW=area.width|0,pH=area.height|0;
    if(pW<=0||pH<=0||pose.under.length<pW*pH*3||pose.native.length<pW*pH*3)continue;
    const ix0=Math.max(x0,pLeft),iy0=Math.max(y0,pTop),ix1=Math.min(x1,pLeft+pW),iy1=Math.min(y1,pTop+pH);
    if(ix0>=ix1||iy0>=iy1)continue;
    const under=pose.under,native=pose.native,z=d.z;
    for(let y=iy0;y<iy1;y++){
     let src=((y-pTop)*pW+(ix0-pLeft))*3,dst=(y-y0)*width+(ix0-x0);
     for(let x=ix0;x<ix1;x++,src+=3,dst++){
      if((native[src]!==under[src]||native[src+1]!==under[src+1]||native[src+2]!==under[src+2])&&patchOwner[dst]<z)patchOwner[dst]=z;
     }
    }
   }
  }
  // The frame was detached from capture above. Reuse its list for transport.
  // Actor slide records keep their anchors; the published records own the pixels.
  let count=0;
  for(let i=0;i<frame.length;i++){
   const l=frame[i];
   if(l.moving){
    l.taken=taken;
    // A layer outside the viewport can slide in from its original bitmap slot.
    if(l.left<sourceRight&&l.left+l.width>sourceLeft&&l.top<sourceBottom&&l.top+l.height>sourceTop)
     frame[count++]={...l,left:l.left-x0,top:l.top-y0};
   }
   l.mask=l.color=l.under=null;if(l.underBackground)l.underBackground=null;
  }
  frame.length=count;
  if(packMotionLayers&&(wasm===null||wasm===nativeWasmKernels))packMotionLayers(frame,patchOwner);
  return{x:x0+dx,y:y0+dy,width,height,owner:patchOwner,layers:frame,
   ...(background?{background:{left:background.left-x0,top:background.top-y0,width:background.width,height:background.height,previous:background.previous,current:background.current}}:{})};
 }
 // Display offset (display - bitmap) and source bitmap of a display's blits.
 const offset=canvas=>{const record=blits.get(canvas)??null;if(record===privateBlit)privateBlit=null;return record;};
 function unbind(canvas){if(privateBlit===blits.get(canvas))privateBlit=null;blits.delete(canvas);}
 // The slide of an actor's layer in the motion the last take returned, or null (it snaps or stays).
 const slide=actor=>{const l=layerOf.get(actor);return l&&l.taken===taken&&l.moving?{dx:l.dx,dy:l.dy}:null;};
 function setActive(on){
  active=Boolean(on);
  if(active)return;
  spare=alternate=null;storageEpoch++;releasePending();
  for(const state of surfaces.values()){
   // No display needs the depth map while interpolation is off. The next
   // changed paint starts with zero depth and keeps the actor's logical anchor.
   state.owner=null;state.background=null;state.weather=null;state.dirtyStart=Infinity;state.dirtyEnd=0;state.dirtyRectCount=0;
   state.moveX0=Infinity;state.moveY0=Infinity;state.moveX1=-Infinity;state.moveY1=-Infinity;state.hasMoving=false;
   releasePixels(state.layers);state.layers=[];state.deferredPoses.length=0;state.depth=0;
  }
 }
 return {before,get beforeClip(){return active?before:null;},get background(){return active?background:null;},hasBackground,deferPose,backgroundUnder,weather,weatherFor,unshadedPixelsFor,sprite,after,display,unbind,retireBitmap,take,offset,slide,setActive};
}

const nativeLayerFilter=Array.prototype.filter;
const littleEndian=new Uint8Array(new Uint32Array([1]).buffer)[0]===1;
function privateMotionPlane(plane,type){
 return ArrayBuffer.isView(plane)&&Object.getPrototypeOf(plane)===type.prototype&&
  !Object.hasOwn(plane,'buffer')&&plane.buffer instanceof ArrayBuffer&&!plane.buffer.resizable;
}
function roundsToOrigin(layer,axis,progress){
 const delta=Object.getOwnPropertyDescriptor(layer,axis)?.value;
 return typeof delta==='number'&&Math.round(delta*(1-progress))===0;
}

// Native motion and pose planes remain 24-bit BGR. The Desktop backdrop is
// transparent in the displayed RGBA base, including beneath an interpolated pet.
function putBgr(out,i,bgr,j,desktop){
 if(desktop&&bgr[j]===3&&bgr[j+1]===254&&bgr[j+2]===1){out[i]=out[i+1]=out[i+2]=out[i+3]=0;return;}
 out[i]=bgr[j+2];out[i+1]=bgr[j+1];out[i+2]=bgr[j];out[i+3]=255;
}
function matchesBgr(rgba,i,bgr,j,desktop){
 if(desktop&&rgba[i+3]===0)return bgr[j]===3&&bgr[j+1]===254&&bgr[j+2]===1;
 return rgba[i]===bgr[j+2]&&rgba[i+1]===bgr[j+1]&&rgba[i+2]===bgr[j];
}

function backgroundIndex(background,x,y){
 const left=x-background.left,top=y-background.top;
 return left<0||top<0||left>=background.width||top>=background.height?-1:(top*background.width+left)*3;
}
function putBackground(out,i,background,j,t){
 for(let channel=0;channel<3;channel++)out[i+2-channel]=Math.round(background.previous[j+channel]*(1-t)+background.current[j+channel]*t);
 out[i+3]=255;
}
function composeBackground(patch,out,t,x=patch.x,y=patch.y,width=patch.width,height=patch.height,desktop=false){
 const background=patch.background;if(!background)return;
 const left=Math.max(x,patch.x+background.left),top=Math.max(y,patch.y+background.top);
 const right=Math.min(x+width,patch.x+background.left+background.width),bottom=Math.min(y+height,patch.y+background.top+background.height);
 for(let py=top;py<bottom;py++)for(let px=left;px<right;px++){
  const bx=px-patch.x,by=py-patch.y,owner=by*patch.width+bx;
  if(bx<0||by<0||bx>=patch.width||by>=patch.height||patch.owner[owner])continue;
  const i=((py-y)*width+px-x)*4,j=backgroundIndex(background,bx,by);
  // Cached room props can precede the observed actor draws. Preserve every
  // pixel that no longer matches the current unobstructed background.
  if(matchesBgr(out,i,background.current,j,desktop))putBackground(out,i,background,j,t);
 }
}

// Native captures and their worker clones have fixed integer geometry and BGR byte
// planes. Write each opaque RGBA pixel as one word, stepping both rows linearly.
// Caller-provided accessors, aliased scratch and non-native layouts use the byte path.
const geometryFields=['left','top','width','height','dx','dy','z'];
const motionPlanes=['mask','under','color'];
function packedMotion(out,width,height,owner,layers,progress,desktop){
 if(!littleEndian||!Number.isInteger(width)||!Number.isInteger(height)||width*height<1024||
    !privateMotionPlane(out,Uint8ClampedArray)||Object.hasOwn(out,'byteOffset')||Object.hasOwn(out,'length')||
    out.byteOffset%4||out.length!==width*height*4||
    !privateMotionPlane(owner,Uint16Array)||Object.hasOwn(owner,'length')||owner.length!==width*height||owner.buffer===out.buffer||
    Object.getPrototypeOf(layers)!==Array.prototype)return false;
 let depths;
 for(let i=0;i<layers.length;i++){
  const layer=Object.getOwnPropertyDescriptor(layers,i)?.value;
  if(!layer||typeof Object.getOwnPropertyDescriptor(layer,'moving')?.value!=='boolean')return false;
  if(!layer.moving)continue;
  for(const key of geometryFields)if(!Number.isSafeInteger(Object.getOwnPropertyDescriptor(layer,key)?.value))return false;
  const size=layer.width*layer.height;
  for(const key of motionPlanes){
   const plane=Object.getOwnPropertyDescriptor(layer,key)?.value;
   if(!privateMotionPlane(plane,Uint8Array)||plane.buffer===out.buffer||Object.hasOwn(plane,'length')||
      plane.length!==(key==='mask'?size:3*size))return false;
  }
  if(layers.length>1)(depths??=new Set()).add(layer.z);
 }
 const words=new Uint32Array(out.buffer,out.byteOffset,width*height);
 for(let pass=0;pass<2;pass++)for(let n=0;n<layers.length;n++){
  const erase=pass===0,l=layers[erase?layers.length-1-n:n];
  if(!l.moving)continue;
  const dx=Math.round(l.dx*(1-progress)),dy=Math.round(l.dy*(1-progress));
  if(erase&&dx===0&&dy===0)continue;
  const left=l.left+(erase?0:dx),top=l.top+(erase?0:dy);
  const x0=Math.max(0,-left),x1=Math.min(l.width,width-left);
  const y0=Math.max(0,-top),y1=Math.min(l.height,height-top);
  const plane=erase?l.under:l.color,mask=l.mask,z=l.z;
  for(let y=y0;y<y1;y++){
   let src=y*l.width+x0,dest=(top+y)*width+left+x0;
   const end=src+x1-x0;
   for(;src<end;src++,dest++){
    if(!mask[src])continue;
    const front=owner[dest];
    if(erase?front!==z:front>z&&!depths?.has(front))continue;
    const j=src*3,rgb=plane[j]<<16|plane[j+1]<<8|plane[j+2];
    words[dest]=desktop&&rgb===0x03fe01?0:0xff000000|rgb;
   }
  }
 }
 return true;
}

// Compositor state for one visible canvas. base: RGBA of the patch in frame N.
export function composeBrowserFrameMotion(patch,base,t,scratch=null,desktop=false){
 const out=scratch??new Uint8ClampedArray(base);
 if(scratch)scratch.set(base);
 const {width,height,owner,layers,weather}=patch,progress=Math.min(1,Math.max(0,t));
 const finish=()=>{if(weather)shadeWeatherRgba(out,patch.x,patch.y,width,height,weather,desktop);return out;};
 if(progress>=1)return finish();
 const background=patch.background;
 if(background)composeBackground(patch,out,progress,patch.x,patch.y,width,height,desktop);
 let firstDepth,secondDepth,movingDepths,lastFront,lastFrontMoves;
 // Delegated collections may alter the filtered result during a depth read.
 // Keep the original filter and reduce callbacks before any raster work.
 const filter=layers.filter;
 if(typeof filter==='function'&&filter!==nativeLayerFilter){
  movingDepths=Reflect.apply(filter,layers,[l=>l.moving]).reduce((depths,l)=>depths.add(l.z),new Set());
 }
 // Capture publishes unique depths in increasing paint order. External patches
 // can arrive unordered or with equal depths, where each sort must stay stable.
 let inPaintOrder=true;
 for(let i=1;i<layers.length;i++){
  if(!(layers[i-1].z<layers[i].z)){inPaintOrder=false;break;}
 }
 if(!background&&inPaintOrder&&filter===nativeLayerFilter&&packedMotion(out,width,height,owner,layers,progress,desktop))return finish();
 // Remove moving actors where they are still topmost, back to front.
 const eraseOrder=inPaintOrder?layers:[...layers].sort((a,b)=>b.z-a.z);
 for(let i=0;i<eraseOrder.length;i++){
  const l=eraseOrder[inPaintOrder?eraseOrder.length-1-i:i];
  if(!l.moving)continue;
  // At this phase the ink can land on exactly its native pixels. Every
  // erased pixel has owner === l.z, so its ink will pass the depth test.
  // Shared or delegated planes keep both passes and their separate reads.
  // A delegated displacement is read by the ink pass. Consulting it here
  // too can move the actor twice or consume its only live position.
  if(roundsToOrigin(l,'dx',progress)&&roundsToOrigin(l,'dy',progress)&&
     privateMotionPlane(owner,Uint16Array)&&privateMotionPlane(l.mask,Uint8Array)&&privateMotionPlane(l.under,Uint8Array))continue;
  const x0=Math.max(0,Math.ceil(-l.left)),x1=Math.min(l.width,width-l.left);
  const y0=Math.max(0,Math.ceil(-l.top)),y1=Math.min(l.height,height-l.top);
  for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++){
   const src=y*l.width+x;if(!l.mask[src])continue;
   const dest=(l.top+y)*width+(l.left+x);
   if(owner[dest]===l.z){
    const j=background&&l.underBackground?.[src]?backgroundIndex(background,l.left+x,l.top+y):-1;
    if(j>=0)putBackground(out,dest*4,background,j,progress);
    else putBgr(out,dest*4,l.under,src*3,desktop);
   }
  }
 }
 // Draw them at their interpolated positions, front to back order preserved.
 const paintOrder=inPaintOrder?layers:[...layers].sort((a,b)=>a.z-b.z);
 for(let i=0;i<paintOrder.length;i++){
  const l=paintOrder[i];
  if(!l.moving)continue;
  const left=l.left+Math.round(l.dx*(1-progress)),top=l.top+Math.round(l.dy*(1-progress));
  const x0=Math.max(0,Math.ceil(-left)),x1=Math.min(l.width,width-left);
  const y0=Math.max(0,Math.ceil(-top)),y1=Math.min(l.height,height-top);
  for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++){
   const src=y*l.width+x;if(!l.mask[src])continue;
   const dest=(top+y)*width+(left+x),front=owner[dest];
   if(front>l.z){
    if(layers.length===1&&!movingDepths)continue;
    // An actor can slide over a higher depth only when that actor moved away.
    if(front!==lastFront){
     // The first occlusion snapshots the moving depths. The common pair
     // needs two scalars; a larger group keeps constant-time Set lookup.
     if(lastFront===undefined&&!movingDepths){
      let count=0;
      for(const other of layers)if(other.moving){
       const z=other.z;
       if(count===0)firstDepth=z;
       else if(count===1)secondDepth=z;
       else{
        if(!movingDepths){movingDepths=new Set();movingDepths.add(firstDepth);movingDepths.add(secondDepth);}
        movingDepths.add(z);
       }
       count++;
      }
     }
     lastFront=front;lastFrontMoves=movingDepths?movingDepths.has(front):front===firstDepth||front===secondDepth;
    }
    if(!lastFrontMoves)continue;
   }
   putBgr(out,dest*4,l.color,src*3,desktop);
  }
 }
 return finish();
}

// Pose-level phases for one published frame (browser-ballz-pose-frames.js): t
// is the phase (browserFramePhase); each pose carries its phase, and phase 1 is
// the published frame itself. A pet's frame-N pixels are replaced by its
// underlay only where they are still visible, and its pose is drawn only over
// its own or background pixels there (later actors stay in front). Pixel data
// from the worker is BGR; base is RGBA of the poses' region.
// Later native draws must be peeled away before comparing a covered pet's
// snapshot. Disjoint pets need no list. Incomplete phases stay in the base.
export function higherBrowserPoseErases(pets,index,t,draws,phasePoses){
 const e=pets[index].erase;let higher=null;
 // The GPU already selected its active pets in drawing order for this phase.
 const limit=draws?draws.length:phasePoses?Math.min(phasePoses.length,pets.length):pets.length;
 for(let j=limit-1;j>=0;j--){
  const i=draws?draws[j][0]:j;
  if(i<=index)break;
  if(phasePoses&&!phasePoses[i])continue;
  const other=pets[i],r=other.erase;
  if(r.x>=e.x+e.width||r.y>=e.y+e.height||e.x>=r.x+r.width||e.y>=r.y+r.height)continue;
  if(draws||phasePoses||Boolean(other.scenePose)||other.poses.some(p=>Math.abs(p.t-t)<1e-9))(higher??=[]).push(i);
 }
 return higher;
}

export function composeBrowserFramePoses(data,t,scratch=null,desktop=false,backgroundPatch=null){
 const out=scratch??new Uint8ClampedArray(data.base);
 if(scratch)scratch.set(data.base);
 const weather=data.weather??backgroundPatch?.weather??null;
 const finish=()=>{if(weather)shadeWeatherRgba(out,data.x,data.y,data.width,data.height,weather,desktop);return out;};
 if(t>=1)return finish();
 const background=backgroundPatch?.background;
 if(background)composeBackground(backgroundPatch,out,t,data.x,data.y,data.width,data.height,desktop);
 const index=(x,y)=>((y-data.y)*data.width+(x-data.x))*4;
 const right=data.x+data.width,bottom=data.y+data.height;
 // Both passes and the occlusion check use the same phase from this publication.
 let phasePoses=null,singlePose,frontmostPose=-1,backmostPose=-1;
 const matchesPhase=pose=>Math.abs(pose.t-t)<1e-9;
 // Restore the native rectangles before any intermediate ink is laid down.
 for(let n=data.pets.length-1;n>=0;n--){
  const pet=data.pets[n];
  let pose=pet.poses.find(matchesPhase);
  if(!pose&&pet.scenePose)pose=evaluateBallzScenePoseCpu(pet.scenePose,t,pet.displayDx??0,pet.displayDy??0);
  if(!pose)continue;
  if(frontmostPose===-1){frontmostPose=n;singlePose=pose;}
  else{
   if(!phasePoses){
    phasePoses=new Array(frontmostPose+1);
    phasePoses[frontmostPose]=singlePose;
   }
   // Only the range between received poses is read by ink or occlusion.
   for(let i=n+1;i<backmostPose;i++)phasePoses[i]=undefined;
   phasePoses[n]=pose;
  }
  backmostPose=n;
  const e=pet.erase;
  const eraseLeft=Math.max(data.x,e.x),eraseTop=Math.max(data.y,e.y);
  const eraseRight=Math.min(right,e.x+e.width),eraseBottom=Math.min(bottom,e.y+e.height);
  if(eraseLeft>=eraseRight)continue;
  // A native underlay contains byte values, so reading its RGB does not
  // trigger conversions between output stores as a delegated array can.
  let lastUnder,byteUnder=false;
  for(let y=eraseTop;y<eraseBottom;y++){
   let i=index(eraseLeft,y),j=((y-e.y)*e.width+eraseLeft-e.x)*3;
   for(let x=eraseLeft;x<eraseRight;x++,i+=4,j+=3){
    const ink=e.native;
    if(background&&e.underBackground){
     const u=e.underBackground,ux=x-u.x,uy=y-u.y;
     const b=ux>=0&&uy>=0&&ux<u.width&&uy<u.height&&u.mask[uy*u.width+ux]
      ?backgroundIndex(background,x-backgroundPatch.x,y-backgroundPatch.y):-1;
     if(b>=0){
      if(matchesBgr(out,i,ink,j,desktop))putBackground(out,i,background,b,t);
      continue;
     }
    }
    if(desktop){
     if(matchesBgr(out,i,ink,j,true))putBgr(out,i,e.under,j,true);
     continue;
    }
    const r=out[i];if(r!==ink[j+2])continue;
    const g=out[i+1];if(g!==ink[j+1])continue;
    const b=out[i+2];if(b!==ink[j])continue;
    const under=e.under;
    if(under!==lastUnder){lastUnder=under;byteUnder=privateMotionPlane(under,Uint8Array);}
    if(!byteUnder){putBgr(out,i,under,j);continue;}
    const red=under[j+2],green=under[j+1],blue=under[j];
    if(r===red&&g===green&&b===blue&&out[i+3]===255)continue;
    out[i]=red;out[i+1]=green;out[i+2]=blue;out[i+3]=255;
   }
  }
 }
 if(frontmostPose<0)return finish();
 // A partially delivered worker frame often has just one pose to paint.
 for(let n=backmostPose;n<=frontmostPose;n++){
  const pose=phasePoses?phasePoses[n]:singlePose;if(!pose)continue;
  const e=data.pets[n].erase;
  // Only ink inside the native silhouette can need the higher pets' erase records.
  let higher=n<frontmostPose?undefined:null;
  const poseLeft=Math.max(data.x,pose.x),poseTop=Math.max(data.y,pose.y);
  const poseRight=Math.min(right,pose.x+pose.width),poseBottom=Math.min(bottom,pose.y+pose.height);
  if(poseLeft>=poseRight)continue;
  for(let y=poseTop;y<poseBottom;y++){
   let i=index(poseLeft,y),k=(y-pose.y)*pose.width+poseLeft-pose.x;
   for(let x=poseLeft;x<poseRight;x++,i+=4,k++){
    if(!pose.mask[k])continue;
    const outside=x<e.x||y<e.y||x>=e.x+e.width||y>=e.y+e.height;
    if(!outside){
     if(higher===undefined)higher=higherBrowserPoseErases(data.pets,n,t,undefined,phasePoses);
     const j=((y-e.y)*e.width+(x-e.x))*3;
     if(!higher){
      if(!matchesBgr(data.base,i,e.native,j,desktop)&&!matchesBgr(data.base,i,e.under,j,desktop))continue;
     }else{
      // Compare the colour visible immediately before the higher pets drew.
      // The output already contains intermediate poses, so it cannot serve
      // as the occlusion reference for this pass.
      let r=data.base[i],g=data.base[i+1],b=data.base[i+2];
      if(desktop&&data.base[i+3]===0){r=1;g=254;b=3;}
      for(let nHigher=0;nHigher<higher.length;nHigher++){
       const layer=data.pets[higher[nHigher]].erase,lx=x-layer.x,ly=y-layer.y;
       if(lx<0||ly<0||lx>=layer.width||ly>=layer.height)continue;
       const at=(ly*layer.width+lx)*3,ink=layer.native;
       if(b===ink[at]&&g===ink[at+1]&&r===ink[at+2]){
        const under=layer.under;b=under[at];g=under[at+1];r=under[at+2];
       }
      }
      const ink=e.native,under=e.under;
      if(!(b===ink[j]&&g===ink[j+1]&&r===ink[j+2])&&!(b===under[j]&&g===under[j+1]&&r===under[j+2]))continue;
     }
    }
    putBgr(out,i,pose.pixels,k*3,desktop);
   }
  }
 }
 return finish();
}
