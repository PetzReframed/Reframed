import {wideRoomDrawingPlacement} from './wide-room-geometry.js';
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
export function ballzPoseStepArea(a,b){
 const left=Math.min(a.field0,a.field8,b.field0,b.field8),top=Math.min(a.field4,a.fieldc,b.field4,b.fieldc);
 return {left,top,width:Math.max(a.field0,a.field8,b.field0,b.field8)-left,height:Math.max(a.field4,a.fieldc,b.field4,b.fieldc)-top};
}
export const ballzPoseLerp=(a,b,t)=>Math.round(a+(b-a)*t);
// The frame, points and BallState of the pose at t between snapshots a and b, written into target's storage.
export function interpolateBallzPose(a,b,t,target,ownedSnapshot=false){
 const lerp=ballzPoseLerp,{frame,frameBytes,points,state}=target;
 const copiedEndpoint=ownedSnapshot===true&&a===b&&t===1&&independentBallzEndpoint(b,frameBytes,points,state);
 frameBytes.set(b.frame);state.set(b.state);
 // The local capture and worker message own their source bytes. Every copied
 // byte replaces a scratch byte before interpolation; the unused tail must
 // still be zero when a shorter pose follows a longer one.
 if(ownedSnapshot===true){
  const src=b.points,buffer=src?.buffer,destination=points.buffer;
  const privateCopy=src instanceof Uint8Array&&Object.getPrototypeOf(src)===Uint8Array.prototype&&
   Object.getPrototypeOf(points)===Uint8Array.prototype&&!Object.hasOwn(points,'fill')&&!Object.hasOwn(points,'set')&&
   destination instanceof ArrayBuffer&&buffer instanceof ArrayBuffer&&
   !destination.resizable&&!buffer.resizable&&destination!==buffer&&src.length<=points.length;
  if(privateCopy)points.fill(0,src.length);else points.fill(0);
  points.set(src);
 }else{
  points.fill(0);points.set(b.points);
 }
 if(copiedEndpoint)return frame;
 const fa=poseWordView(a.frame.buffer,a.frame.byteOffset,a.frame.byteLength,ownedSnapshot),fb=poseWordView(b.frame.buffer,b.frame.byteOffset,b.frame.byteLength,ownedSnapshot),out=poseWordView(frameBytes.buffer,frameBytes.byteOffset,FRAME_BYTES,ownedSnapshot);
 for(let o=0;o<12;o+=2)out.setInt16(o,lerp(fa.getInt16(o,true),fb.getInt16(o,true),t),true);
 for(let i=0;i<b.count;i++)out.setInt16(0x144+i*2,lerp(fa.getInt16(0x144+i*2,true),fb.getInt16(0x144+i*2,true),t),true);
 const pa=poseWordView(a.points.buffer,a.points.byteOffset,a.points.byteLength,ownedSnapshot),pb=poseWordView(b.points.buffer,b.points.byteOffset,b.points.byteLength,ownedSnapshot),po=poseWordView(points.buffer,points.byteOffset,points.byteLength,ownedSnapshot);
 const count=ownedSnapshot===true?Object.getOwnPropertyDescriptor(b,'count')?.value:0;
 if(Number.isInteger(count)&&count>=16&&count<=512&&Number.isFinite(t)&&
    pa.buffer instanceof ArrayBuffer&&pb.buffer instanceof ArrayBuffer&&po.buffer instanceof ArrayBuffer&&
    !pa.buffer.resizable&&!pb.buffer.resizable&&!po.buffer.resizable&&pa.buffer!==po.buffer&&pb.buffer!==po.buffer&&
    pa.byteLength>=count*10&&pb.byteLength>=count*10&&po.byteLength>=count*10&&
    pa.getInt16===poseReadWord&&pb.getInt16===poseReadWord&&po.setInt16===poseWriteWord){
  for(let at=0;at<count*10;at+=10){
   const from=pa.getUint32(at,true),to=pb.getUint32(at,true);
   let xy=to;
   if(from!==to){
    const x=lerp(from<<16>>16,to<<16>>16,t),y=lerp(from>>16,to>>16,t);
    xy=((y<<16)|(x&65535))>>>0;
   }
   if(po.getUint32(at,true)!==xy)po.setUint32(at,xy,true);
   const az=pa.getInt16(at+4,true),bz=pb.getInt16(at+4,true),z=az===bz?bz:lerp(az,bz,t);
   if(po.getInt16(at+4,true)!==z)po.setInt16(at+4,z,true);
  }
  return frame;
 }
 for(let i=0;i<b.count;i++)for(let o=0;o<6;o+=2)po.setInt16(i*10+o,lerp(pa.getInt16(i*10+o,true),pb.getInt16(i*10+o,true),t),true);
 return frame;
}
// Only the view is retained. Coordinates in a reused target or source are
// still read at the same point in each phase. An offset view can change range.
const poseWordViews=new WeakMap();
const poseReadWord=DataView.prototype.getInt16,poseWriteWord=DataView.prototype.setInt16;
function poseWordView(buffer,offset,length,owned){
 if(owned!==true||!(buffer instanceof ArrayBuffer)||buffer.resizable||!buffer.byteLength||
    !Number.isSafeInteger(offset)||!Number.isSafeInteger(length))return new DataView(buffer,offset,length);
 const previous=poseWordViews.get(buffer);
 if(previous&&previous.byteOffset===offset&&previous.byteLength===length)return previous;
 const view=new DataView(buffer,offset,length);
 poseWordViews.set(buffer,view);return view;
}
// Verification draws the published snapshot as both endpoints. Its native
// frame and point words have already been copied verbatim to the draw target.
function independentBallzEndpoint(pose,frameBytes,points,state){
 // Read only ordinary stored fields. Diagnostic getters retain the word loop.
 const stored=key=>Object.getOwnPropertyDescriptor(pose,key)?.value;
 const frame=stored('frame'),sourcePoints=stored('points'),sourceState=stored('state'),count=stored('count');
 if(!Number.isInteger(count)||count<0||count>512)return false;
 // Six views bound the alias check to fifteen comparisons. Reuse the
 // inspected slots to hold their buffers as each view passes validation.
 const storage=[frame,sourcePoints,sourceState,frameBytes,points,state];
 for(let i=0;i<storage.length;i++){
  const view=storage[i];
  if(!ArrayBuffer.isView(view)||Object.getPrototypeOf(view)!==Uint8Array.prototype||
     Object.hasOwn(view,'buffer')||Object.hasOwn(view,'byteOffset')||Object.hasOwn(view,'byteLength')||
     Object.hasOwn(view,'length')||Object.hasOwn(view,'set')||Object.hasOwn(view,'fill'))return false;
  const buffer=view.buffer;
  if(!(buffer instanceof ArrayBuffer)||buffer.resizable)return false;
  for(let j=0;j<i;j++)if(storage[j]===buffer)return false;
  storage[i]=buffer;
 }
 return frame.length>=FRAME_BYTES&&frameBytes.length>=frame.length&&points.length>=sourcePoints.length&&
  sourcePoints.length>=count*10&&state.length>=sourceState.length;
}
const coordinatePrototype=Object.getPrototypeOf(Uint8Array.prototype),coordinateSlice=coordinatePrototype.slice;
const pointByteLength=Object.getOwnPropertyDescriptor(coordinatePrototype,'byteLength').get;
const coordinateConstructor=Object.getPrototypeOf(Uint8Array),coordinateSpecies=Object.getOwnPropertyDescriptor(coordinateConstructor,Symbol.species)?.get;
// An overridden slice or species may keep its result even though the worker
// port copies it. Inspect data descriptors without invoking a custom getter.
function privateWorkerSlice(source){
 return typeof coordinateSpecies==='function'&&ArrayBuffer.isView(source)&&Object.getPrototypeOf(source)===Uint8Array.prototype&&
  !Object.hasOwn(source,'constructor')&&!Object.hasOwn(source,'slice')&&
  Object.getOwnPropertyDescriptor(Uint8Array.prototype,'constructor')?.value===Uint8Array&&
  !Object.hasOwn(Uint8Array.prototype,'slice')&&Object.getPrototypeOf(Uint8Array.prototype)===coordinatePrototype&&
  Object.getOwnPropertyDescriptor(coordinatePrototype,'slice')?.value===coordinateSlice&&
  !Object.hasOwn(Uint8Array,Symbol.species)&&Object.getPrototypeOf(Uint8Array)===coordinateConstructor&&
  Object.getOwnPropertyDescriptor(coordinateConstructor,Symbol.species)?.get===coordinateSpecies;
}
export function createBrowserBallzPoseFrames({world,heap,surface},idleSampling){
 const poses=new WeakMap(),skipped={};
 // A copied worker message or a locally verified pair of private snapshots
 // can supply continuity across the header and both intermediate phases.
 // Diagnostics can keep an entry (and its previous/current snapshots) and
 // change coordinates even after the next capture. These sets retain neither.
 const continuousPairs=new WeakSet(),privateLocalSnapshots=new WeakSet(),exposed=new WeakSet();
 let hasExposedSnapshots=false,inspectedActors;
 let privateWorkerCoordinates,reusableCoordinates;
 const nativeSlice=Uint8Array.prototype.slice,nativeSet=Uint8Array.prototype.set,nativeSubarray=Uint8Array.prototype.subarray;
 function ordinarySlice(source){
  return ArrayBuffer.isView(source)&&Object.getPrototypeOf(source)===Uint8Array.prototype&&
   !Object.hasOwn(source,'constructor')&&!Object.hasOwn(source,'slice')&&!Object.hasOwn(Uint8Array,Symbol.species)&&source.slice===nativeSlice;
 }
 function expose(entry){
  if(entry){hasExposedSnapshots=true;exposed.add(entry);if(entry.previous)exposed.add(entry.previous);exposed.add(entry.current);}
 }
 // A diagnostics caller may transfer its captured points, including during the
 // native draw after observe() approved the pair. Other fields/getters retain
 // their ordinary read order; only inspect the stored point view itself.
 function missingPoints(s){
  if(!exposed.has(s))return false;
  const points=Object.getOwnPropertyDescriptor(s,'points')?.value;
  return points instanceof Uint8Array&&ArrayBuffer.isView(points)&&pointByteLength.call(points)===0;
 }
 // Capturing costs a copy of each pet's drawing state per update; a scheduler
 // turns it on only when updates leave time for in-between renders. Poses from
 // different capture runs (epochs) are never interpolated.
 let storage=null,rendering=false,recording=null,capturing=true,epoch=0,observed=new Set();
 // A render is one native Ballz draw, so the cost of the pets' own draws (timed
 // whether or not capturing) is the scheduler's render-cost estimate.
 let timedActor=null,drawStarted=null,drawCost=null;
 let localDrawing,spareBallz,spareSurface,sparePixels,spareTextures;
 // The pose drawing worker's side of the capture (browser-frame-producer.js sets it, or null): wants(actor, ballz)
 // is whether the worker draws this pet (a pet it does not draw is captured for render() as without a worker);
 // capture(actor, ballz, destination) copies the pet's replica bytes for a continuous step and returns that part
 // of its job, or null; recordLocks() notes the blocks the native draw locks; drawn(actor, previous, current)
 // receives the two snapshots of the step.
 let remote=null,reportsWorkerCopies=false,spent=0;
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
 function read(m,a,out=new Uint8Array(a.width*a.height*3),saveRows){
  for(let y=0;y<a.height;y++){
   const at=m.row(a.left,a.top+y),row=m.pixels.subarray(at,at+a.width*3);
   out.set(row,y*a.width*3);
   if(saveRows)saveRows[y]=row;
  }
  return out;
 }
 function captureRows(m,a){
  return a.height>=4&&privateWorkerSlice(m.pixels)&&privateRollback(m,a)&&
   nativeSubarray===coordinatePrototype.subarray&&nativeSet===coordinatePrototype.set;
 }
 // Rollback rows stay private only while the row calculation is plain data
 // and both copies use ordinary typed arrays. A custom set can retain a row.
 const rollbackGeometry=new WeakSet();
 function privateRollback(m,a){
  if(!Number.isSafeInteger(a.width)||!Number.isSafeInteger(a.height))return false;
  const p=m.pixels,d=m.info;
  if(!ordinarySlice(p)||Object.hasOwn(p,'set')||Object.hasOwn(p,'subarray')||Object.hasOwn(p,'buffer')||Object.hasOwn(p,'length')||
    p.set!==nativeSet||p.subarray!==nativeSubarray||!(p.buffer instanceof ArrayBuffer)||p.buffer.resizable)return false;
  if(!rollbackGeometry.has(d)){
   // The browser reuses its immutable bitmap description across draws.
   // Other adapters can expose readable geometry while refusing reflection.
   try{
    if(!Object.isFrozen(d))return false;
    for(const key of ['topDown','height','stride'])if(!Object.hasOwn(Object.getOwnPropertyDescriptor(d,key)??{},'value'))return false;
    if(typeof d.topDown!=='boolean'||!Number.isSafeInteger(d.height)||!Number.isSafeInteger(d.stride)||d.stride<=0)return false;
    rollbackGeometry.add(d);
   }catch{return false;}
  }
  const first=m.row(a.left,a.top),last=m.row(a.left,a.top+a.height-1);
  return Number.isSafeInteger(first)&&Number.isSafeInteger(last)&&Math.min(first,last)>=0&&Math.max(first,last)+a.width*3<=p.length;
 }
 // The moving union's baseline is private to this render. Consume it in
 // draw order so the result survives restoration of the live bitmap.
 function replaceMovingBaseline(m,area,pixels,mask){
  const stride=area.width*3;
  const source=m.pixels;
  const privateRows=source.subarray===nativeSubarray&&!Object.hasOwn(source,'buffer')&&
   source.buffer instanceof ArrayBuffer&&!source.buffer.resizable&&
   Object.getPrototypeOf(pixels)===Uint8Array.prototype&&!Object.hasOwn(pixels,'buffer')&&
   pixels.buffer instanceof ArrayBuffer&&!pixels.buffer.resizable&&pixels.buffer!==source.buffer;
  // The private baseline already contains the unchanged ends of each row.
  // Keep one bulk copy between the first and last changed BGR triples.
  const direct=privateRows&&privateRollback(m,area)&&!Object.hasOwn(pixels,'set')&&pixels.set===nativeSet;
  for(let y=0;y<area.height;y++){
   const at=m.row(area.left,area.top+y);
   let row=direct?source:source.subarray(at,at+stride);
   const short=!direct&&row.length!==stride;
   if(short){const padded=new Uint8Array(stride);padded.set(row);row=padded;}
   const offset=y*stride,start=direct?at:0;
   let first=-1,end=0;
   for(let i=start,dest=offset,pixel=y*area.width;i<start+stride;i+=3,dest+=3,pixel++){
    if(row[i]!==pixels[dest]||row[i+1]!==pixels[dest+1]||row[i+2]!==pixels[dest+2]){
     mask[pixel]=1;if(first<0)first=i;end=i+3;
    }
   }
   if(direct){
    if(first<0)continue;
    const dest=offset+(first-at);
    if(end-first===3){
     pixels[dest]=source[first];pixels[dest+1]=source[first+1];pixels[dest+2]=source[first+2];
    }else pixels.set(source.subarray(first,end),dest);
   }
   else if(first>=0||short||!privateRows||Object.hasOwn(pixels,'set'))pixels.set(row,offset);
   else{
    // Preserve a replaced inherited method, including its single lookup.
    const write=pixels.set;if(write!==nativeSet)Reflect.apply(write,pixels,[row,offset]);
   }
  }
 }
 function write(m,a,bytes,inner=a){for(let y=0;y<inner.height;y++){const from=((inner.top-a.top+y)*a.width+(inner.left-a.left))*3;m.pixels.set(bytes.subarray(from,from+inner.width*3),m.row(inner.left,inner.top+y));}}
 // Small allocations the shared breed model points to (drawing state lives there).
 // The model's pointer slots are fixed after loading: they are found once per model
 // and their current targets are resolved at every observation.
 const modelSlots=new WeakMap(),arrayKeys=new WeakMap();
 function small(model,word){if(word<0x80000000)return null;let target=null,bytes=null;try{target=heap.resolvePointer(word);if(!target||typeof target!=='object')return null;bytes=heap.owner(target);}catch{return null;}return bytes!==model&&bytes.length<=4096?bytes:null;}
 const word=(bytes,o)=>(bytes[o]|bytes[o+1]<<8|bytes[o+2]<<16|bytes[o+3]<<24)>>>0;
 function collectModelBytes(ballz,owners){
  const model=heap.owner(ballz.field184);let slots=modelSlots.get(model);
  if(!slots){slots=[];for(let o=0;o+4<=model.length;o+=4)if(small(model,word(model,o)))slots.push(o);modelSlots.set(model,slots);}
  for(const o of slots){const bytes=small(model,word(model,o));if(bytes)owners.add(bytes);}
 }
 function collectBallzArrays(ballz,owners){
  const own=heap.owner(ballz);let keys=arrayKeys.get(ballz);
  if(!keys){
   keys=Object.keys(ballz).filter(key=>{try{const value=ballz[key];return value&&typeof value==='object'&&heap.owner(value)!==own;}catch{return false;}});
   arrayKeys.set(ballz,keys);
  }
  for(const key of keys){
   let value,bytes;
   try{value=ballz[key];if(!value||typeof value!=='object')continue;bytes=heap.owner(value);}catch{continue;}
   if(bytes!==own&&bytes.length<=65536)owners.add(bytes);
  }
 }
 function snapshotDrawingStorage(ballz,count){
  const owners=new Set();
  for(let i=0;i<count;i++){
   const texture=heap.readPointer(ballz.field10dc,i*4);
   if(texture&&typeof texture==='object')owners.add(heap.bytes(texture));
  }
  collectModelBytes(ballz,owners);collectBallzArrays(ballz,owners);
  const table=world.global663488;
  if(table&&typeof table==='object'){
   try{owners.add(heap.owner(table));}catch{/* The optional scanline table has no heap storage. */}
  }
  return Array.from(owners,bytes=>[bytes,bytes.slice()]);
 }
 const rect=ballzPoseRect;

 function observe(actor,ballz,frame,bounds,state,destination){
  if(rendering)return;
  // A Ballz drawn inside another's draw (a pet its carrier holds, drawn by the carrier's DrawStacked) belongs to
  // that draw, whose drawn() has not come yet. Neither is captured for this update: the carrier's recording ends
  // here with the shared random function and the lock recorder as they were, and neither pose is joined to a
  // later one, so the two stay one picture.
  if(drawStarted!==null){
   if(recording){world.nextRandom=recording.shared;recording.unlock?.();recording=null;}
   poses.delete(timedActor);poses.delete(actor);return;
  }
  drawStarted=performance.now();timedActor=actor;
  if(!capturing)return;
  const count=(ballz.field150+ballz.field10c0)|0,points=frame.field544;
  if(count<=0||count>MAX_BALLS||!points)return;
  const surfaceBefore=heap.bytes(destination).slice(),m=mapping(destination,surfaceBefore);if(!m)return;
  const away=remote?.wants(actor,ballz)===true;
  const frameSource=frame.bytes,privateFrame=away?reportsWorkerCopies&&privateWorkerSlice(frameSource):ordinarySlice(frameSource),frameCopy=frameSource.slice(0,FRAME_BYTES);
  const privatePoints=privateFrame&&(away?privateWorkerSlice(points):ordinarySlice(points)),pointCopy=points.slice(0,count*POINT_BYTES);
  const stateSource=heap.bytes(state),privateState=!away&&privatePoints&&ordinarySlice(stateSource),stateCopy=stateSource.slice(0,STATE_BYTES);
  const placement=wideRoomDrawingPlacement(destination);
  const snapshot={epoch,ballz,destination,count,surfaceBefore,ox:placement?.ox??m.ox,oy:placement?.oy??m.oy,projection:placement?.projection,replica:null,
   frame:frameCopy,points:pointCopy,state:stateCopy,bounds:{field0:bounds.field0,field4:bounds.field4,field8:bounds.field8,fieldc:bounds.fieldc},
   action:actor.execution?.field302c,ballzBefore:away?null:heap.bytes(ballz).slice(),texturesBefore:away?null:snapshotDrawingStorage(ballz,count),draws:[],area:null,under:null,native:null};
  if(privateState)privateLocalSnapshots.add(snapshot);
  if(away&&privatePoints){
   if(!privateWorkerCoordinates){
    privateWorkerCoordinates=new WeakSet();
    reusableCoordinates=s=>privateWorkerCoordinates.has(s)&&!exposed.has(s);
   }
   privateWorkerCoordinates.add(snapshot);
  }
  const r=rect(snapshot.bounds);snapshot.area=clip(m,r.left,r.top,r.right,r.bottom);
  let rowCapture;
  if(snapshot.area){
   if(captureRows(m,snapshot.area))rowCapture={...snapshot.area,rows:new Array(snapshot.area.height)};
   snapshot.under=read(m,snapshot.area,undefined,rowCapture?.rows);
  }
  const entry=poses.get(actor);
  if(entry&&exposed.has(entry)&&entry.current)exposed.add(entry.current);
  poses.set(actor,{previous:entry?.current??null,current:snapshot});observed.add(actor);
  if(away&&continuous(entry?.current,snapshot))snapshot.replica=remote.capture(actor,ballz,destination);
  const shared=world.nextRandom;recording={actor,shared,snapshot,m,rowCapture,unlock:away?remote.recordLocks():null};
  spent+=performance.now()-drawStarted;
  world.nextRandom=()=>{const value=shared();snapshot.draws.push(value);return value;};
 }
 function drawn(actor){
  if(drawStarted!==null&&timedActor===actor){
   const elapsed=performance.now()-drawStarted;
   drawCost=drawCost===null?elapsed:drawCost*0.8+elapsed*0.2;
   timedActor=null;drawStarted=null;
  }
  if(recording?.actor!==actor)return;
  const {shared,snapshot,m,rowCapture,unlock}=recording,after=performance.now();world.nextRandom=shared;recording=null;unlock?.();
  if(snapshot.area){
   const a=snapshot.area;
   // The native draw changes the live bytes in each retained bitmap row.
   // Diagnostics can replace the requested rectangle between these two reads.
   if(rowCapture&&!exposed.has(snapshot)&&captureRows(m,a)&&rowCapture.left===a.left&&rowCapture.top===a.top&&
      rowCapture.width===a.width&&rowCapture.height===a.height){
    const stride=a.width*3,native=new Uint8Array(stride*a.height);
    for(let y=0;y<a.height;y++)native.set(rowCapture.rows[y],y*stride);
    snapshot.native=native;
   }else snapshot.native=read(m,a);
  }
  if(snapshot.replica){
   if(snapshot.native){
    const entry=poses.get(actor);
    let copied=false;
    try{
     if(!hasExposedSnapshots||(!missingPoints(entry.previous)&&!missingPoints(snapshot))){
      copied=remote.drawn(actor,entry.previous,snapshot,reusableCoordinates,!inspectedActors?.has(actor))===true&&reportsWorkerCopies;
     }
    }
    finally{if(!copied)expose(entry);}
    if(copied&&!exposed.has(entry)&&!exposed.has(entry.previous)&&!exposed.has(snapshot))continuousPairs.add(entry);
   }
   snapshot.replica=null;
  }
  spent+=performance.now()-after;
 }
 // Interpolation is valid only within one continuous animation step.
 function continuityView(buffer,owned){
  return owned?poseWordView(buffer,0,buffer.byteLength,true):new DataView(buffer);
 }
 function continuous(a,b){
  if(!a||!b||a.epoch!==b.epoch||a.ballz!==b.ballz||a.count!==b.count||a.action!==b.action||a.destination!==b.destination||a.projection?.scale!==b.projection?.scale)return false;
  if(hasExposedSnapshots&&(missingPoints(a)||missingPoints(b)))return false;
  const ownA=privateLocalSnapshots.has(a)&&!exposed.has(a),ownB=privateLocalSnapshots.has(b)&&!exposed.has(b);
  const frameA=continuityView(a.state.buffer,ownA).getInt32(0xa0,true),frameB=continuityView(b.state.buffer,ownB).getInt32(0xa0,true);
  if(Math.abs(frameB-frameA)>1)return false;
  const ra=new Int16Array(a.frame.buffer,0x144,a.count),rb=new Int16Array(b.frame.buffer,0x144,b.count),pa=continuityView(a.points.buffer,ownA),pb=continuityView(b.points.buffer,ownB);
  for(let i=0;i<a.count;i++){
   if((ra[i]>0)!==(rb[i]>0))return false;
   if(Math.abs(pa.getInt16(i*10,true)-pb.getInt16(i*10,true))>MAX_STEP||Math.abs(pa.getInt16(i*10+2,true)-pb.getInt16(i*10+2,true))>MAX_STEP)return false;
  }
  return true;
 }
 const lerp=ballzPoseLerp,interpolate=interpolateBallzPose;
 function entryContinuous(entry,a,b){
  if(!a||!b)return false;
  const privatePair=!exposed.has(entry)&&!exposed.has(a)&&!exposed.has(b);
  if(privatePair&&continuousPairs.has(entry))return true;
  const result=continuous(a,b);
  if(result&&privatePair&&privateLocalSnapshots.has(a)&&privateLocalSnapshots.has(b))continuousPairs.add(entry);
  return result;
 }
 // Draws the pose at t between the previous and current published poses (t=1
 // is the current pose) over the pet-free underlay. Returns
 // {left,top,width,height,pixels,mask} in world coordinates (BGR, top-down),
 // or null when the poses are not continuous.
 function render(actor,t,ownedPlanes,expectedNative){
  const entry=poses.get(actor),a=entry?.previous,b=entry?.current;
  // Each draw captures a fresh native pixel plane, even when the rectangle is unchanged.
  if(expectedNative!==undefined&&b?.native!==expectedNative)return skip('superseded');
  if(!b?.area)return skip('unobserved');if(!b.ballzBefore)return skip('remote');if(t<1&&!entryContinuous(entry,a,b))return skip('discontinuous');
  const m=mapping(b.destination,b.surfaceBefore);if(!m)return skip('format');
  const r=rect(b.bounds),pa=t<1?rect(a.bounds):r,area=clip(m,Math.min(r.left,pa.left),Math.min(r.top,pa.top),Math.max(r.right,pa.right),Math.max(r.bottom,pa.bottom));
  if(!area)return skip('offscreen');
  const target=presentation(),frame=interpolate(t<1?a:b,b,t<1?t:1,target,!exposed.has(entry)&&!exposed.has(b));
  const ballz=b.ballz,ballzBytes=heap.bytes(ballz),saveEpoch=epoch;
  // One native Ballz allocation per game. Take the spare out of circulation
  // before any intervening callbacks, and always save this phase's live bytes.
  const spare=spareBallz;spareBallz=undefined;
  const canLend=capturing&&ordinarySlice(ballzBytes)&&!Object.hasOwn(ballzBytes,'length')&&
   !Object.hasOwn(ballzBytes,'buffer')&&ballzBytes.buffer instanceof ArrayBuffer&&
   !ballzBytes.buffer.resizable&&ballzBytes.length<=0xb220;
  const reuse=canLend&&spare?.length===ballzBytes.length;
  const ballzSaved=reuse?spare:ballzBytes.slice();
  if(reuse)nativeSet.call(ballzSaved,ballzBytes);
  const surfaceBytes=heap.bytes(b.destination),surfaceLoan=spareSurface;spareSurface=undefined;
  const lendSurface=capturing&&ordinarySlice(surfaceBytes)&&!Object.hasOwn(surfaceBytes,'length')&&
   !Object.hasOwn(surfaceBytes,'buffer')&&surfaceBytes.buffer instanceof ArrayBuffer&&
   !surfaceBytes.buffer.resizable&&surfaceBytes.length===0xac;
  const surfaceSaved=lendSurface&&surfaceLoan?surfaceLoan:surfaceBytes.slice();
  if(lendSurface&&surfaceLoan)nativeSet.call(surfaceSaved,surfaceBytes);
  // The two phases of a private snapshot roll back the same texture owners.
  // Remove the loan before any draw or callback can render another pose.
  const texturePool=spareTextures,oldTextures=texturePool?.get(b);spareTextures=undefined;
  let keepTextures=capturing&&privateLocalSnapshots.has(b)&&!exposed.has(b);
  let budget=1024*1024;
  const textures=b.texturesBefore.map(([bytes],i)=>{
   if(keepTextures){
    keepTextures=ordinarySlice(bytes)&&!Object.hasOwn(bytes,'length')&&!Object.hasOwn(bytes,'buffer')&&
     bytes.buffer instanceof ArrayBuffer&&!bytes.buffer.resizable&&(budget-=bytes.length)>=0;
    const previous=oldTextures?.[i];
    if(keepTextures&&previous?.[0]===bytes&&previous[1].length===bytes.length){
     nativeSet.call(previous[1],bytes);return previous;
    }
   }
   return [bytes,bytes.slice()];
  });
  const sharedRandom=world.nextRandom,sharedCartesian=Object.getOwnPropertyDescriptor(world,'getNativeBallzDrawingCartesian');
  const outer=clip(m,area.left-MARGIN,area.top-MARGIN,area.left+area.width+MARGIN,area.top+area.height+MARGIN);
  const pixelSpare=sparePixels;sparePixels=undefined;
  const pixelLength=outer.width*outer.height*3;
  // Retain at most one MiB per game. Different sizes replace the spare.
  const lendPixels=capturing&&pixelLength<=1024*1024&&privateRollback(m,outer);
  const pixelsSaved=read(m,outer,lendPixels&&pixelSpare?.length===pixelLength?pixelSpare:undefined);
  try{
   write(m,b.area,b.under);
   // The restored rectangle already has a packed copy in draw order.
   const sameArea=area.left===b.area.left&&area.top===b.area.top&&area.width===b.area.width&&area.height===b.area.height;
   const before=sameArea?b.under:read(m,area);
   rendering=true;ballzBytes.set(b.ballzBefore);surfaceBytes.set(b.surfaceBefore);for(const [bytes,before] of b.texturesBefore)bytes.set(before);
   let replay=0,random;
   world.nextRandom=()=>replay<b.draws.length?b.draws[replay++]:(random??=new NativeRandom(0x5eed1234)).next();
   world.getNativeBallzDrawingCartesian=()=>frame;
   // Screen position is bounds - frame origin + point; all three interpolate.
   const bounds={};for(const k of ['field0','field4','field8','fieldc'])bounds[k]=lerp((t<1?a:b).bounds[k],b.bounds[k],t);
   localDrawing??=createNativeBallzDrawing(world);
   localDrawing.draw(actor,ballz,b.destination,bounds,target.state);
   let pixels;
   const mask=new Uint8Array(area.width*area.height);
   if(!sameArea&&Object.getPrototypeOf(m.pixels)===Uint8Array.prototype&&!Object.hasOwn(m.pixels,'subarray')&&!Object.hasOwn(m.pixels,'constructor')){
    pixels=before;replaceMovingBaseline(m,area,pixels,mask);
   }else{
    pixels=read(m,area);
    for(let i=0;i<mask.length;i++)if(pixels[i*3]!==before[i*3]||pixels[i*3+1]!==before[i*3+1]||pixels[i*3+2]!==before[i*3+2])mask[i]=1;
   }
   // These two packed outputs belong exclusively to this call. Erase and
   // verification pixels stay with the capture across updates.
   ownedPlanes?.push(pixels.buffer,mask.buffer);
   return {...area,pixels,mask,destination:b.destination,handle:m.handle,ox:m.ox,oy:m.oy};
  }finally{
   const returnPixels=lendPixels&&capturing&&saveEpoch===epoch&&privateRollback(m,outer)&&ordinarySlice(pixelsSaved)&&pixelsSaved.subarray===nativeSubarray;
   write(m,outer,pixelsSaved);
   if(returnPixels)sparePixels=pixelsSaved;
   const restore=ballzBytes.set;
   Reflect.apply(restore,ballzBytes,[ballzSaved]);
   const restoreSurface=surfaceBytes.set;
   Reflect.apply(restoreSurface,surfaceBytes,[surfaceSaved]);
   for(const [bytes,live] of textures){
    const restore=bytes.set;
    Reflect.apply(restore,bytes,[live]);
    if(restore!==nativeSet)keepTextures=false;
   }
   rendering=false;world.nextRandom=sharedRandom;
   if(sharedCartesian)Object.defineProperty(world,'getNativeBallzDrawingCartesian',sharedCartesian);else delete world.getNativeBallzDrawingCartesian;
   if(canLend&&restore===nativeSet&&capturing&&saveEpoch===epoch)spareBallz=ballzSaved;
   if(lendSurface&&restoreSurface===nativeSet&&capturing&&saveEpoch===epoch)spareSurface=surfaceSaved;
   if(keepTextures&&textures.length&&capturing&&saveEpoch===epoch&&!exposed.has(b)){
    spareTextures=oldTextures?texturePool:new WeakMap();
    spareTextures.set(b,textures);
   }
  }
 }
 function setCapturing(on){on=Boolean(on);if(on&&!capturing)epoch++;if(!on){spareBallz=undefined;spareSurface=undefined;sparePixels=undefined;spareTextures=undefined;}capturing=on;}
 // Pets drawn since the previous call, in first-observation order.
 function drawnActors(){const list=[...observed];observed.clear();return list;}
 // Whether a destination surface draws into the given bitmap handle.
 const sameBitmap=(destination,handle)=>{try{return surface.bitmapForSurface(destination)===handle;}catch{return false;}};
 // rendering: whether a Ballz draw running now is one of render()'s in-between poses, not the game's own.
 return {observe,drawn,render,setCapturing,drawnActors,discardDrawnActors:()=>observed.clear(),sameBitmap,get capturing(){return capturing;},get rendering(){return rendering;},
  setRemote(value,{reportsCopies=false}={}){remote=value;reportsWorkerCopies=reportsCopies;},
  // Headers need only geometry. Returning these numbers keeps the copies of
  // the coordinates private if the worker resumes with the next observation.
  stepArea(actor){const e=poses.get(actor);return e?.previous?ballzPoseStepArea(e.previous.bounds,e.current.bounds):null;},
  // Diagnostics can retain or mutate both snapshots of an actor's last step.
  snapshots:actor=>{
   const entry=poses.get(actor);
   // During a draw its replica layout can escape here and remain mutable on later captures.
   if(entry)(inspectedActors??=new WeakSet()).add(actor);
   expose(entry);return entry??null;
  },
  continuous:actor=>{const entry=poses.get(actor);return entryContinuous(entry,entry?.previous,entry?.current);},
  // The current pose's area, underlay and native pixels (regression checks).
  current:actor=>{const entry=poses.get(actor),c=entry?.current;if(!c?.area)return null;const prev=entry.previous?.projection;return {...c.area,...(c.projection?{projection:{...c.projection,previousX:prev?.x,previousY:prev?.y}}:{}),under:c.under,native:c.native,destination:c.destination,ox:c.ox,oy:c.oy,local:c.ballzBefore!==null};},
  // Milliseconds the capture took since the previous call (the pose drawing worker's budget rule).
  captureSpent(){const value=spent;spent=0;return value;},
  // Recent native Ballz draw cost in milliseconds, or null before the first draw.
  drawCost:()=>drawCost,
  stats:()=>({...skipped,...(idleSampling?{idleSampling:idleSampling()}:{}),...(remote?{worker:{live:remote.live(),...remote.stats()}}:{})})};
}
