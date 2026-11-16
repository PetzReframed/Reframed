// Pose-level in-between frames for Ballz pets. Presentation only.
//
// observe() and drawn() bracket each native Ballz draw (read-only). observe
// copies the projected frame (bounds, radii at +144, the ten-byte points at
// frame+544), the BallState, the Ballz and destination-surface bytes before
// drawing, the current action and the pixels under the pet's bounds; drawn
// records the pixels the draw produced. The shared random values the draw
// consumed are recorded (the shared generator still produces them).
//
// render() runs between updates. It draws a pose interpolated between the
// previous and current published poses with the same native drawing code,
// into the back surface over the pet-free underlay, reads the pixels and
// restores every byte drawing writes: the destination pixels in the drawn area
// plus MARGIN pixels (whiskers and the clip effect reach beyond the bounds; the
// gate checks the whole bitmap) and the Ballz,
// surface-struct and Ballz texture bytes, and the small allocations the breed
// model points to (drawing advances model-level state; pets of one breed share it)
// and the arrays the Ballz object exposes as separate storage, plus the line
// rasterizer's scanline table (rewritten before each use, restored anyway).
// It starts from the bytes the native draw started from and replays its recorded
// random values, then a private generator; the shared random stream is never
// consulted. Presentation storage is static (no pointer tokens, no heap
// diagnostics, nothing a save can reach).
import {createNativeBallzDrawing} from './native-ballz-drawing.js';
import {createNativeBallFrameStorage} from './native-ball-frame-construction.js';
import {NativeRandom} from './goal-selection.js';

const FRAME_BYTES=0x550,STATE_BYTES=0x134,POINT_BYTES=10,MAX_BALLS=512,MAX_STEP=24,MARGIN=48;
// Shared with the pose drawing replica (browser-ballz-pose-replica.js), which draws the same poses on another thread.
export const BALLZ_POSE_SIZES=Object.freeze({FRAME_BYTES,STATE_BYTES,POINT_BYTES,MAX_BALLS,MARGIN});
export const ballzPoseRect=r=>({left:Math.min(r.field0,r.field8),top:Math.min(r.field4,r.fieldc),right:Math.max(r.field0,r.field8),bottom:Math.max(r.field4,r.fieldc)});
export const ballzPoseLerp=(a,b,t)=>Math.round(a+(b-a)*t);
// The frame, points and BallState of the pose at t between snapshots a and b, written into target's storage.
export function interpolateBallzPose(a,b,t,target){
 const lerp=ballzPoseLerp,{frame,frameBytes,points,state}=target;
 frameBytes.set(b.frame);state.set(b.state);points.fill(0);points.set(b.points);
 const fa=new DataView(a.frame.buffer,a.frame.byteOffset,a.frame.byteLength),fb=new DataView(b.frame.buffer,b.frame.byteOffset,b.frame.byteLength),out=new DataView(frameBytes.buffer,frameBytes.byteOffset,FRAME_BYTES);
 for(let o=0;o<12;o+=2)out.setInt16(o,lerp(fa.getInt16(o,true),fb.getInt16(o,true),t),true);
 for(let i=0;i<b.count;i++)out.setInt16(0x144+i*2,lerp(fa.getInt16(0x144+i*2,true),fb.getInt16(0x144+i*2,true),t),true);
 const pa=new DataView(a.points.buffer,a.points.byteOffset,a.points.byteLength),pb=new DataView(b.points.buffer,b.points.byteOffset,b.points.byteLength),po=new DataView(points.buffer,points.byteOffset,points.byteLength);
 for(let i=0;i<b.count;i++)for(const o of [0,2,4])po.setInt16(i*10+o,lerp(pa.getInt16(i*10+o,true),pb.getInt16(i*10+o,true),t),true);
 return frame;
}
export function createBrowserBallzPoseFrames({world,heap,surface}){
 const poses=new WeakMap(),skipped={};
 // Capturing costs a copy of each pet's drawing state per update; a scheduler
 // turns it on only when updates leave time for in-between renders. Poses from
 // different capture runs (epochs) are never interpolated.
 let storage=null,rendering=false,recording=null,capturing=true,epoch=0,observed=[];
 // A render is one native Ballz draw, so the cost of the pets' own draws (timed
 // whether or not capturing) is the scheduler's render-cost estimate.
 let timing=null,drawCost=null;
 // The pose drawing worker's side of the capture (browser-frame-producer.js sets it, or null): wants(actor, ballz)
 // is whether the worker draws this pet (a pet it does not draw is captured for render() as without a worker);
 // capture(actor, ballz, destination) copies the pet's replica bytes for a continuous step and returns that part
 // of its job, or null; recordLocks() notes the blocks the native draw locks; drawn(actor, previous, current)
 // receives the two snapshots of the step.
 let remote=null,spent=0;
 const skip=reason=>{skipped[reason]=(skipped[reason]??0)+1;return null;};
 function presentation(){
  if(storage)return storage;
  const frameBytes=heap.registerStaticStorage(new Uint8Array(FRAME_BYTES)),points=heap.registerStaticStorage(new Uint8Array(MAX_BALLS*POINT_BYTES)),state=heap.registerStaticStorage(new Uint8Array(STATE_BYTES));
  const frame=createNativeBallFrameStorage(frameBytes);heap.bindView(frame,frameBytes);frame.field544=points;
  return storage={frame,frameBytes,points,state};
 }
 // Native rasterizers address bitmap (x+surface+c, y+surface+10) for world (x,y).
 function mapping(destination,surfaceBytes){
  const handle=surface.bitmapForSurface(destination),info=surface.describeBitmap(handle);if(info.bitsPerPixel!==24)return null;
  const d=new DataView(surfaceBytes.buffer,surfaceBytes.byteOffset,surfaceBytes.byteLength),ox=d.getInt32(0xc,true),oy=d.getInt32(0x10,true);
  return {handle,info,pixels:surface.bitmapPixels(handle),ox,oy,row:(x,y)=>(info.topDown?y+oy:info.height-1-y-oy)*info.stride+(x+ox)*3};
 }
 function clip(m,left,top,right,bottom){
  left=Math.max(-m.ox,left);top=Math.max(-m.oy,top);right=Math.min(m.info.width-m.ox,right);bottom=Math.min(m.info.height-m.oy,bottom);
  return left<right&&top<bottom?{left,top,width:right-left,height:bottom-top}:null;
 }
 function read(m,a){const out=new Uint8Array(a.width*a.height*3);for(let y=0;y<a.height;y++){const at=m.row(a.left,a.top+y);out.set(m.pixels.subarray(at,at+a.width*3),y*a.width*3);}return out;}
 function write(m,a,bytes,inner=a){for(let y=0;y<inner.height;y++){const from=((inner.top-a.top+y)*a.width+(inner.left-a.left))*3;m.pixels.set(bytes.subarray(from,from+inner.width*3),m.row(inner.left,inner.top+y));}}
 // Small allocations the shared breed model points to (drawing state lives there).
 // The model's pointer slots are fixed after loading: they are found once per model
 // and their current targets are resolved at every observation.
 const modelSlots=new WeakMap(),arrayKeys=new WeakMap();
 function small(model,word){if(word<0x80000000)return null;let target=null,bytes=null;try{target=heap.resolvePointer(word);if(!target||typeof target!=='object')return null;bytes=heap.owner(target);}catch{return null;}return bytes!==model&&bytes.length<=4096?bytes:null;}
 const word=(bytes,o)=>(bytes[o]|bytes[o+1]<<8|bytes[o+2]<<16|bytes[o+3]<<24)>>>0;
 function modelBytes(ballz){
  const model=heap.owner(ballz.field184);let slots=modelSlots.get(model);
  if(!slots){slots=[];for(let o=0;o+4<=model.length;o+=4)if(small(model,word(model,o)))slots.push(o);modelSlots.set(model,slots);}
  const out=new Set();for(const o of slots){const bytes=small(model,word(model,o));if(bytes)out.add(bytes);}return [...out];
 }
 function ballzArrays(ballz){const own=heap.owner(ballz),out=new Set();let keys=arrayKeys.get(ballz);if(!keys){keys=Object.keys(ballz).filter(key=>{try{const value=ballz[key];return value&&typeof value==='object'&&heap.owner(value)!==own;}catch{return false;}});arrayKeys.set(ballz,keys);}for(const key of keys){let value=null;try{value=ballz[key];}catch{continue;}if(!value||typeof value!=='object')continue;let bytes=null;try{bytes=heap.owner(value);}catch{continue;}if(bytes!==own&&bytes.length<=65536)out.add(bytes);}return [...out];}
 function scratch(){const table=world.global663488;if(!table||typeof table!=='object')return [];try{return [heap.owner(table)];}catch{return [];}}
 function textureBytes(ballz,count){const out=new Set();for(let i=0;i<count;i++){const texture=heap.readPointer(ballz.field10dc,i*4);if(texture&&typeof texture==='object')out.add(heap.bytes(texture));}return [...out];}
 const rect=ballzPoseRect;

 function observe(actor,ballz,frame,bounds,state,destination){
  if(rendering)return;
  // A Ballz drawn inside another's draw (a pet its carrier holds, drawn by the carrier's DrawStacked) belongs to
  // that draw, whose drawn() has not come yet. Neither is captured for this update: the carrier's recording ends
  // here with the shared random function and the lock recorder as they were, and neither pose is joined to a
  // later one, so the two stay one picture.
  if(timing){
   if(recording){world.nextRandom=recording.shared;recording.unlock?.();recording=null;}
   poses.delete(timing.actor);poses.delete(actor);return;
  }
  timing={actor,at:performance.now()};
  if(!capturing)return;
  const count=(ballz.field150+ballz.field10c0)|0,points=frame.field544;
  if(count<=0||count>MAX_BALLS||!points)return;
  const surfaceBefore=heap.bytes(destination).slice(),m=mapping(destination,surfaceBefore);if(!m)return;
  const away=remote?.wants(actor,ballz)===true;
  const snapshot={epoch,ballz,destination,count,surfaceBefore,replica:null,
   frame:frame.bytes.slice(0,FRAME_BYTES),points:points.slice(0,count*POINT_BYTES),
   state:heap.bytes(state).slice(0,STATE_BYTES),bounds:{field0:bounds.field0,field4:bounds.field4,field8:bounds.field8,fieldc:bounds.fieldc},
   action:actor.execution?.field302c,ballzBefore:away?null:heap.bytes(ballz).slice(),texturesBefore:away?null:[...new Set([...textureBytes(ballz,count),...modelBytes(ballz),...ballzArrays(ballz),...scratch()])].map(bytes=>[bytes,bytes.slice()]),draws:[],area:null,under:null,native:null};
  const r=rect(snapshot.bounds);snapshot.area=clip(m,r.left,r.top,r.right,r.bottom);if(snapshot.area)snapshot.under=read(m,snapshot.area);
  const entry=poses.get(actor);poses.set(actor,{previous:entry?.current??null,current:snapshot});observed.push(actor);
  if(away&&continuous(entry?.current,snapshot))snapshot.replica=remote.capture(actor,ballz,destination);
  const shared=world.nextRandom;recording={actor,shared,snapshot,m,unlock:away?remote.recordLocks():null};
  spent+=performance.now()-timing.at;
  world.nextRandom=()=>{const value=shared();snapshot.draws.push(value);return value;};
 }
 function drawn(actor){
  if(timing?.actor===actor){const spent=performance.now()-timing.at;drawCost=drawCost===null?spent:drawCost*0.8+spent*0.2;timing=null;}
  if(recording?.actor!==actor)return;
  const {shared,snapshot,m,unlock}=recording,after=performance.now();world.nextRandom=shared;recording=null;unlock?.();
  if(snapshot.area)snapshot.native=read(m,snapshot.area);
  if(snapshot.replica){if(snapshot.native)remote.drawn(actor,poses.get(actor).previous,snapshot);snapshot.replica=null;}
  spent+=performance.now()-after;
 }
 // Interpolation is valid only within one continuous animation step.
 function continuous(a,b){
  if(!a||!b||a.epoch!==b.epoch||a.ballz!==b.ballz||a.count!==b.count||a.action!==b.action||a.destination!==b.destination)return false;
  const frameA=new DataView(a.state.buffer).getInt32(0xa0,true),frameB=new DataView(b.state.buffer).getInt32(0xa0,true);
  if(Math.abs(frameB-frameA)>1)return false;
  const ra=new Int16Array(a.frame.buffer,0x144,a.count),rb=new Int16Array(b.frame.buffer,0x144,b.count),pa=new DataView(a.points.buffer),pb=new DataView(b.points.buffer);
  for(let i=0;i<a.count;i++){
   if((ra[i]>0)!==(rb[i]>0))return false;
   if(Math.abs(pa.getInt16(i*10,true)-pb.getInt16(i*10,true))>MAX_STEP||Math.abs(pa.getInt16(i*10+2,true)-pb.getInt16(i*10+2,true))>MAX_STEP)return false;
  }
  return true;
 }
 const lerp=ballzPoseLerp,interpolate=interpolateBallzPose;
 // Draws the pose at t between the previous and current published poses (t=1
 // is the current pose) over the pet-free underlay. Returns
 // {left,top,width,height,pixels,mask} in world coordinates (BGR, top-down),
 // or null when the poses are not continuous.
 function render(actor,t){
  const entry=poses.get(actor),a=entry?.previous,b=entry?.current;
  if(!b?.area)return skip('unobserved');if(!b.ballzBefore)return skip('remote');if(t<1&&!continuous(a,b))return skip('discontinuous');
  const m=mapping(b.destination,b.surfaceBefore);if(!m)return skip('format');
  const r=rect(b.bounds),pa=t<1?rect(a.bounds):r,area=clip(m,Math.min(r.left,pa.left),Math.min(r.top,pa.top),Math.max(r.right,pa.right),Math.max(r.bottom,pa.bottom));
  if(!area)return skip('offscreen');
  const target=presentation(),frame=t<1?interpolate(a,b,t,target):interpolate(b,b,1,target);
  const ballz=b.ballz,ballzBytes=heap.bytes(ballz),ballzSaved=ballzBytes.slice(),surfaceBytes=heap.bytes(b.destination),surfaceSaved=surfaceBytes.slice();
  const textures=b.texturesBefore.map(([bytes])=>[bytes,bytes.slice()]);
  const random=new NativeRandom(0x5eed1234),sharedRandom=world.nextRandom,sharedCartesian=Object.getOwnPropertyDescriptor(world,'getNativeBallzDrawingCartesian');
  const outer=clip(m,area.left-MARGIN,area.top-MARGIN,area.left+area.width+MARGIN,area.top+area.height+MARGIN),pixelsSaved=read(m,outer);
  try{
   write(m,area,b.under,b.area);
   const before=read(m,area);
   rendering=true;ballzBytes.set(b.ballzBefore);surfaceBytes.set(b.surfaceBefore);for(const [bytes,before] of b.texturesBefore)bytes.set(before);
   let replay=0;world.nextRandom=()=>replay<b.draws.length?b.draws[replay++]:random.next();world.getNativeBallzDrawingCartesian=()=>frame;
   // Screen position is bounds - frame origin + point; all three interpolate.
   const bounds={};for(const k of ['field0','field4','field8','fieldc'])bounds[k]=lerp((t<1?a:b).bounds[k],b.bounds[k],t);
   createNativeBallzDrawing(world).draw(actor,ballz,b.destination,bounds,target.state);
   const pixels=read(m,area),mask=new Uint8Array(area.width*area.height);
   for(let i=0;i<mask.length;i++)if(pixels[i*3]!==before[i*3]||pixels[i*3+1]!==before[i*3+1]||pixels[i*3+2]!==before[i*3+2])mask[i]=1;
   return {...area,pixels,mask,destination:b.destination,handle:m.handle,ox:m.ox,oy:m.oy};
  }finally{
   write(m,outer,pixelsSaved);ballzBytes.set(ballzSaved);surfaceBytes.set(surfaceSaved);for(const [bytes,live] of textures)bytes.set(live);
   rendering=false;world.nextRandom=sharedRandom;
   if(sharedCartesian)Object.defineProperty(world,'getNativeBallzDrawingCartesian',sharedCartesian);else delete world.getNativeBallzDrawingCartesian;
  }
 }
 function setCapturing(on){on=Boolean(on);if(on&&!capturing)epoch++;capturing=on;}
 // Pets drawn since the previous call (one entry per native draw).
 function drawnActors(){const list=[...new Set(observed)];observed=[];return list;}
 // Whether a destination surface draws into the given bitmap handle.
 const sameBitmap=(destination,handle)=>{try{return surface.bitmapForSurface(destination)===handle;}catch{return false;}};
 return {observe,drawn,render,setCapturing,drawnActors,sameBitmap,get capturing(){return capturing;},
  setRemote(value){remote=value;},
  // The two snapshots of an actor's last step (the pose drawing worker's job is made from them).
  snapshots:actor=>poses.get(actor)??null,
  continuous:actor=>{const e=poses.get(actor);return continuous(e?.previous,e?.current);},
  // The current pose's area, underlay and native pixels (regression checks).
  current:actor=>{const c=poses.get(actor)?.current;if(!c?.area)return null;const d=new DataView(c.surfaceBefore.buffer);return {...c.area,under:c.under,native:c.native,destination:c.destination,ox:d.getInt32(0xc,true),oy:d.getInt32(0x10,true),local:c.ballzBefore!==null};},
  // Milliseconds the capture took since the previous call (the pose drawing worker's budget rule).
  captureSpent(){const value=spent;spent=0;return value;},
  // Recent native Ballz draw cost in milliseconds, or null before the first draw.
  drawCost:()=>drawCost,
  stats:()=>({...skipped,...(remote?{worker:{live:remote.live(),...remote.stats()}}:{})})};
}
