import {createNativeFilmstripFrames} from './native-filmstrip-frames.js';
import {nativeWasmKernels} from './native-wasm-kernels.js';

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
const MAX_STEP=48;

// PETZ_FPS: presented frames per second while the simulation stays at 20 Hz.
// 20 shows each published frame as is; 40 adds one in-between frame (1/2) and 60
// two (1/3, 2/3). Phases are chosen by elapsed time, not by display refresh.
export const BROWSER_FRAME_RATES=Object.freeze([20,40,60]);
export function browserFramePhases(fps=60){
 if(!BROWSER_FRAME_RATES.includes(fps))throw RangeError('Frame rate must be 20, 40 or 60.');
 const steps=fps/20;return Array.from({length:steps-1},(_,i)=>(i+1)/steps);
}
// The phase shown at a fraction t of the update interval: the next phase not
// yet reached, and 1 (the published frame) in the last slice and afterwards.
export function browserFramePhase(t,fps=60){
 const steps=fps/20;if(!(t<1)||steps===1)return 1;
 return Math.min(1,(Math.floor(Math.max(0,t)*steps)+1)/steps);
}

// wasm: the pixel kernels, used once ready (null or not ready runs the JS
// loops; both give the same bytes).
export function createBrowserFrameMotionCapture({surface,wasm=nativeWasmKernels}){
 // Inactive (20 presented frames per second) the capture does nothing.
 const frames=createNativeFilmstripFrames({}),anchors=new WeakMap(),blits=new Map(),surfaces=new Map(),layerOf=new WeakMap();let pending=null,active=true,taken=0;
 function bitmap(destination){
  const handle=surface.bitmapForSurface(destination),info=surface.describeBitmap(handle);
  return info.bitsPerPixel===24?{handle,info,pixels:surface.bitmapPixels(handle)}:null;
 }
 const row=(info,y)=>(info.topDown?y:info.height-1-y)*info.stride;
 function before(actor,destination,rect){
  pending=null;if(!active)return;const target=bitmap(destination);if(!target)return;
  const {info,pixels}=target,origin=surface.bitmapOriginForSurface(destination),left=Math.max(0,(rect.field0+origin.x)|0),top=Math.max(0,(rect.field4+origin.y)|0),right=Math.min(info.width,(rect.field8+origin.x)|0),bottom=Math.min(info.height,(rect.fieldc+origin.y)|0);
  if(left>=right||top>=bottom)return;
  const width=right-left,copy=new Uint8Array(width*(bottom-top)*3);
  for(let y=top;y<bottom;y++){const at=row(info,y)+left*3;copy.set(pixels.subarray(at,at+width*3),(y-top)*width*3);}
  pending={actor,destination,handle:target.handle,left,top,right,bottom,copy};
 }
 function sprite(actor,destination,film,bounds,originalPaint=true){
  const p=pending;if(!active||!p||p.actor!==actor||p.destination!==destination||p.spriteInvalid)return;
  const invalidate=()=>{p.anchor=null;p.spriteInvalid=true;};
  if(!originalPaint||film.fieldc!==1){invalidate();return;}
  const frame=frames.rectangle(film,{},film.field112),width=frame.field8-frame.field0,height=frame.fieldc-frame.field4;
  if(width<=0||height<=0||bounds.field8-bounds.field0!==width||bounds.fieldc-bounds.field4!==height){invalidate();return;}
  const anchor={kind:'sprite',x:(bounds.field0-frame.field0)|0,y:(bounds.field4-frame.field4)|0};
  if(p.anchor&&(p.anchor.x!==anchor.x||p.anchor.y!==anchor.y)){invalidate();return;}
  p.anchor=anchor;
 }
 function after(actor,destination,_rect,bounds){
  const p=pending;pending=null;if(!p||p.actor!==actor)return;
  const target=bitmap(destination);if(!target||target.handle!==p.handle)return;
  const {info,pixels}=target,width=p.right-p.left,height=p.bottom-p.top;
  let state=surfaces.get(p.handle);
  if(!state||state.owner.length!==info.width*info.height){state={owner:new Uint16Array(info.width*info.height),layers:[],depth:0};surfaces.set(p.handle,state);}
  // Motion is determined from logical anchors, independently of changed pixels.
  const anchor=p.anchor??{kind:'bounds',x:(bounds.field0+bounds.field8)>>1,y:bounds.fieldc},previous=anchors.get(actor);
  const compatible=previous?.kind===anchor.kind,dx=compatible?previous.x-anchor.x:0,dy=compatible?previous.y-anchor.y:0;
  const moving=(dx!==0||dy!==0)&&Math.abs(dx)<=MAX_STEP&&Math.abs(dy)<=MAX_STEP;
  const {owner}=state,z=++state.depth;let mask,any=false,color=null;
  // WASM: the rectangle's current rows, its previous copy and owner rows go to
  // scratch (16 slack bytes after each pixel block for the SIMD reads).
  if(wasm?.ready){
   const n=width*height,previous=n*3+16,maskAt=previous+n*3+16,ownerAt=(maskAt+n+1)>>1,{u8,u16}=wasm.reserve(ownerAt*2+n*2);
   for(let y=0;y<height;y++){const at=row(info,p.top+y)+p.left*3,o=(p.top+y)*info.width+p.left;u8.set(pixels.subarray(at,at+width*3),y*width*3);u16.set(owner.subarray(o,o+width),ownerAt+y*width);}
   u8.set(p.copy,previous);any=wasm.motionMask(0,previous,maskAt,ownerAt*2,n,z)!==0;
   if(any){for(let y=0;y<height;y++)owner.set(u16.subarray(ownerAt+y*width,ownerAt+(y+1)*width),(p.top+y)*info.width+p.left);if(moving){mask=u8.slice(maskAt,maskAt+n);color=u8.slice(0,n*3);}}
  }else{if(moving)mask=new Uint8Array(width*height);
  for(let y=0;y<height;y++){
   const at=row(info,p.top+y)+p.left*3,from=y*width*3;
   for(let x=0;x<width;x++){
    const s=at+x*3,c=from+x*3;
    if(pixels[s]!==p.copy[c]||pixels[s+1]!==p.copy[c+1]||pixels[s+2]!==p.copy[c+2]){if(moving)mask[y*width+x]=1;owner[(p.top+y)*info.width+p.left+x]=z;any=true;}
   }
  }}
  // Anchors stay logical: the display blit cancels a changed bitmap origin.
  anchors.set(actor,anchor);
  // Static paint remains in the owner map and still occludes moving actors.
  if(!any||!moving){layerOf.delete(actor);return;}
  if(!color){color=new Uint8Array(width*height*3);
  for(let y=0;y<height;y++){const at=row(info,p.top+y)+p.left*3;color.set(pixels.subarray(at,at+width*3),y*width*3);}}
  const layer={z,left:p.left,top:p.top,width,height,mask,color,under:p.copy,dx,dy,moving,taken:0};
  state.layers.push(layer);layerOf.set(actor,layer);
 }
 // Records the back surface and offset each display shows (from its blits).
 function display(canvas,blit){if(blit)blits.set(canvas,{source:blit.source,dx:blit.x-blit.sourceX,dy:blit.y-blit.sourceY});}
 // Motion for one display since the previous take, in display coordinates, and
 // the patch of the display it can affect. Returns null when nothing moves.
 // exclude: display rectangles of pets shown at in-between poses; layers that
 // overlap them do not slide.
 function take(canvas,exclude=[]){
  const blit=blits.get(canvas),state=blit&&surfaces.get(blit.source);if(!state)return null;
  const frame=state.layers,map=state.owner,handle=blit.source;state.layers=[];state.depth=0;taken++;
  const near=l=>exclude.some(r=>l.left+blit.dx<r.x+r.width&&l.left+l.width+blit.dx>r.x&&l.top+blit.dy<r.y+r.height&&l.top+l.height+blit.dy>r.y);
  for(const l of frame)if(l.moving&&near(l))l.moving=false;
  const moving=frame.filter(l=>l.moving);if(!moving.length){map.fill(0);return null;}
  const info=surface.describeBitmap(handle);
  let x0=Infinity,y0=Infinity,x1=-Infinity,y1=-Infinity;
  for(const l of moving){x0=Math.min(x0,l.left,l.left+l.dx);y0=Math.min(y0,l.top,l.top+l.dy);x1=Math.max(x1,l.left+l.width,l.left+l.width+l.dx);y1=Math.max(y1,l.top+l.height,l.top+l.height+l.dy);}
  x0=Math.max(0,x0);y0=Math.max(0,y0);x1=Math.min(info.width,x1);y1=Math.min(info.height,y1);
  if(x0>=x1||y0>=y1){map.fill(0);return null;}
  for(const l of moving)l.taken=taken;
  const width=x1-x0,height=y1-y0,patchOwner=new Uint16Array(width*height);
  for(let y=0;y<height;y++)patchOwner.set(map.subarray((y0+y)*info.width+x0,(y0+y)*info.width+x1),y*width);
  map.fill(0);
  // Only sliding layers need transport; the owner map retains static occluders.
  const inside=frame.filter(l=>l.moving&&l.left<x1&&l.left+l.width>x0&&l.top<y1&&l.top+l.height>y0);
  return {x:x0+blit.dx,y:y0+blit.dy,width,height,owner:patchOwner,layers:inside.map(l=>({...l,left:l.left-x0,top:l.top-y0}))};
 }
 // Display offset (display - bitmap) and source bitmap of a display's blits.
 const offset=canvas=>blits.get(canvas)??null;
 // The slide of an actor's layer in the motion the last take returned, or null (it snaps or stays).
 const slide=actor=>{const l=layerOf.get(actor);return l&&l.taken===taken&&l.moving?{dx:l.dx,dy:l.dy}:null;};
 return {before,sprite,after,display,take,offset,slide,setActive(on){active=Boolean(on);if(!active){pending=null;for(const state of surfaces.values()){state.layers=[];state.depth=0;}}}};
}

// Compositor state for one visible canvas. base: RGBA of the patch in frame N.
export function composeBrowserFrameMotion(patch,base,t){
 const out=new Uint8ClampedArray(base),{width,height,owner,layers}=patch,progress=Math.min(1,Math.max(0,t));
 if(progress>=1)return out;
 const zMoving=new Set(layers.filter(l=>l.moving).map(l=>l.z));
 const put=(i,bgr,at)=>{out[i]=bgr[at+2];out[i+1]=bgr[at+1];out[i+2]=bgr[at];out[i+3]=255;};
 // Remove moving actors where they are still topmost, back to front.
 for(const l of [...layers].sort((a,b)=>b.z-a.z)){
  if(!l.moving)continue;
  for(let y=0;y<l.height;y++)for(let x=0;x<l.width;x++){
   if(!l.mask[y*l.width+x])continue;const px=l.left+x,py=l.top+y;
   if(px<0||py<0||px>=width||py>=height||owner[py*width+px]!==l.z)continue;
   put((py*width+px)*4,l.under,(y*l.width+x)*3);
  }
 }
 // Draw them at their interpolated positions, front to back order preserved.
 for(const l of [...layers].sort((a,b)=>a.z-b.z)){
  if(!l.moving)continue;
  const ox=Math.round(l.dx*(1-progress)),oy=Math.round(l.dy*(1-progress));
  for(let y=0;y<l.height;y++)for(let x=0;x<l.width;x++){
   if(!l.mask[y*l.width+x])continue;const px=l.left+x+ox,py=l.top+y+oy;
   if(px<0||py<0||px>=width||py>=height)continue;
   const front=owner[py*width+px];if(front>l.z&&!zMoving.has(front))continue;
   put((py*width+px)*4,l.color,(y*l.width+x)*3);
  }
 }
 return out;
}

// Pose-level phases for one published frame (browser-ballz-pose-frames.js): t
// is the phase (browserFramePhase); each pose carries its phase, and phase 1 is
// the published frame itself. A pet's frame-N pixels are replaced by its
// underlay only where they are still visible, and its pose is drawn only over
// its own or background pixels there (later actors stay in front). Pixel data
// from the worker is BGR; base is RGBA of the poses' region.
export function composeBrowserFramePoses(data,t){
 const out=new Uint8ClampedArray(data.base);if(t>=1)return out;
 const index=(x,y)=>((y-data.y)*data.width+(x-data.x))*4;
 const same=(i,bgr,j)=>data.base[i]===bgr[j+2]&&data.base[i+1]===bgr[j+1]&&data.base[i+2]===bgr[j];
 const put=(i,bgr,j)=>{out[i]=bgr[j+2];out[i+1]=bgr[j+1];out[i+2]=bgr[j];out[i+3]=255;};
 const inside=(x,y)=>x>=data.x&&y>=data.y&&x<data.x+data.width&&y<data.y+data.height;
 for(const pet of data.pets){
  const e=pet.erase,pose=pet.poses.find(p=>Math.abs(p.t-t)<1e-9);if(!pose)continue;
  const visible=(x,y)=>{if(x<e.x||y<e.y||x>=e.x+e.width||y>=e.y+e.height)return true;const i=index(x,y),j=((y-e.y)*e.width+(x-e.x))*3;return same(i,e.native,j)||same(i,e.under,j);};
  for(let y=e.y;y<e.y+e.height;y++)for(let x=e.x;x<e.x+e.width;x++){if(!inside(x,y))continue;const i=index(x,y),j=((y-e.y)*e.width+(x-e.x))*3;if(same(i,e.native,j))put(i,e.under,j);}
  for(let y=pose.y;y<pose.y+pose.height;y++)for(let x=pose.x;x<pose.x+pose.width;x++){const k=(y-pose.y)*pose.width+(x-pose.x);if(!pose.mask[k]||!inside(x,y)||!visible(x,y))continue;put(index(x,y),pose.pixels,k*3);}
 }
 return out;
}
