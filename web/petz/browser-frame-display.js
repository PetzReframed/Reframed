// Presentation only. A native window display is a game-owned backing canvas:
// native drawing, text readback and regression hashes use that backing. Each
// animation frame copies backings written since the previous presentation to
// their visible canvases. Simulation timing, drawing and backing pixels are
// unchanged; only the moment the browser shows a published frame moves to vsync.
// submit(visible, bitmap, motion) shows a snapshot produced elsewhere (a worker
// canvas); a newer snapshot for the same canvas replaces an unshown one. With
// motion (browser-frame-motion.js), the frame's moving actors are composed at
// interpolated positions on each animation frame until the next expected update,
// ending exactly on the submitted frame. submitPoses(visible, poses) adds that
// frame's pet poses (composeBrowserFramePoses) when they arrive in time.
// Phases follow the selected frame rate (20, 40 or 60) by elapsed time, so the
// cadence is the same on any display refresh rate.
// A frame that comes later than the game's update interval (a busy game) is shown over the longer time it then
// stays, in as many phases as the selected frame rate has display frames in that time (browserFrameSteps), so the
// moving actors still move at that rate. A frame whose pet poses are drawn for the usual phases keeps those.
// The time a frame is expected to stay is taken from the canvas's last gaps between frames (five at most): the
// smaller of their median and their mean. The median keeps one update that takes unusually long or short from
// setting the time of the frame after it. The mean keeps gaps whose median lies above their average (two long ones
// and a short one, again and again) from being planned as a slow game. Of two guesses the smaller is the safer one:
// a frame planned for too short a time rests at its end, one planned for too long is cut by the next frame.
// stats() counts frames: a frame is what one task (one native update) wrote to
// a canvas. It is presented when an animation frame draws it and skipped when a
// newer frame replaces it first. intervals holds the time between successive
// presented frames of a canvas (the last 4096). unshown() is whether a frame
// waits for presentation; afterPresent(fn) calls fn after the next animation
// frame's presentation (inside that callback). frames() counts the animation
// frames that showed something new, a published frame or a new in-between
// phase (the FPS / TPS overlay reads it; one increment per such frame).
// Overlays (the Case search, browser-case-search.js): an element placed at
// display coordinates that belongs to a frame. overlay(backing, record) shows
// a record at the next animation frame, with the backing it was drawn with;
// submit's overlays are shown with their frame, each phase moving the element
// as that frame's moving actors move: x + round(dx * (1 - phase)) as in
// composeBrowserFrameMotion. A frame without its own record for an element
// (the Case was not drawn again) shows the previous frame's record at rest.
// A record {seq, element, x, y, hidden, dx, dy, styles} sets its styles once,
// then the element's left, top and hidden; a record older (seq) than one
// already shown for its element is skipped.
// dispose() releases this presenter's pending bitmaps, callbacks and rendering resources; backing and visible
// canvases remain caller-owned. Later publications are ignored, closing any transferred bitmap they carry.
// retire(visible) releases a worker window after its last ordered publication; local windows use unbind(backing).
// gpuDrawing (General Options > Use GPU drawing, a setting with enabled and subscribe; off when absent): while
// on, the in-between phases are composed by browser-frame-gpu.js, and by the lines below whenever it reports
// that it did not draw one. drawing() is its state, or null while the option is off.
// The pose drawing worker (browser-ballz-pose-link.js): with it a frame's poses come as a header first (submitPoses
// with every pet's key and no poses) and then one by one (submitPose, from the worker or the producer), in any
// order with the frame itself; each is shown from the animation frame after it arrived, and a pose whose frame has
// been replaced is dropped. On the main-thread runtime this presenter starts the worker where the page allows it, and
// onRecoveredError(error, where) receives the worker's own report of an exception while drawing (the link's).
// Once one has come, stats() has poses: {joined (to a frame while it showed), dropped (their frame was over),
// phases (in-between phases shown with at least one pose)}.
// An overlay record with tags (Draw name tags on petz, browser-pet-name-tags.js) is placed as any record and then
// handed, with the frame's phase, to browser-name-tag-frames.js, which draws the tags on a canvas of its own.
import {composeBrowserFrameMotion,composeBrowserFramePoses,browserFramePhase,browserFramePhases,browserFrameSteps} from './browser-frame-motion.js';
import {createBrowserNameTagFrames} from './browser-name-tag-frames.js';
import {createBrowserDebugGeometryFrames} from './browser-debug-geometry-frames.js';
import {carryBrowserFrameOverlays} from './browser-frame-overlays.js';
import {createBrowserFrameGpu} from './browser-frame-gpu.js';
import {browserFramePhaseRate} from '../shared/browser-game-speed.js';
import {browserBallzPoseWorkerAllowed,createBrowserBallzPoseWorker,createBrowserBallzPoseLink} from './browser-ballz-pose-link.js';
const imageDataConstructor=globalThis.ImageData;
const canvasPrototype=globalThis.CanvasRenderingContext2D?.prototype;
const canvasPutImage=canvasPrototype?.putImageData;
const phaseImageLimit=4*1024*1024;
// A preinstalled JS wrapper can retain its ImageData even when it is the
// method captured above. Only the platform constructors/writer can borrow
// backing storage across publications.
const platformFunction=(fn,name)=>typeof fn==='function'&&Function.prototype.toString.call(fn).trim()===`function ${name}() { [native code] }`;
const phaseBytes=Uint8ClampedArray,phaseSet=phaseBytes.prototype.set,phaseWords=Uint32Array;
const nativePhaseUpload=platformFunction(canvasPutImage,'putImageData')&&platformFunction(imageDataConstructor,'ImageData')&&
 platformFunction(phaseBytes,'Uint8ClampedArray')&&platformFunction(phaseWords,'Uint32Array')&&platformFunction(phaseSet,'set');
const motionPoolLimit=2*1024*1024,wideMotionLimit=8*1024*1024,motionPoolStep=128*1024,motionPoolMin=64*1024;
const medianGap=gaps=>{const sorted=gaps.slice().sort((a,b)=>a-b),half=sorted.length>>1;return sorted.length%2?sorted[half]:(sorted[half-1]+sorted[half])/2;};
const expectedStay=gaps=>Math.min(medianGap(gaps),gaps.reduce((sum,gap)=>sum+gap,0)/gaps.length);
export function createBrowserFrameDisplay(view,{interpolation='pose',gpuDrawing=null,onRecoveredError=null}={},makeProducer,stockProducer=false){
 if(typeof view?.requestAnimationFrame!=='function'||typeof view.cancelAnimationFrame!=='function')throw TypeError('Frame presenter requires requestAnimationFrame.');
 const visibles=new Map(),pending=new Set(),submitted=new Map(),motions=new Map(),arrivals=new Map(),gaps=new Map();let frame=0,fps=60,frames=0,selected=60,speed=1;
 let producer=null;const snapshots=new Map(),snapshotRecords=new Map();
 const poseCounts={joined:0,dropped:0,phases:0},counts={published:0,presented:0,skipped:0},intervals=[],shownAt=new Map(),marked=new Set(),waiters=[],overlaid=new WeakMap();
 let overlays=[],spareOverlays=null,nameTags=null,debugGeometry=null;
 const drainingOverlays=[];
 const intervalLimit=4096;
 let oldestInterval=0;
 let gpu=null,unsubscribeGpu=null,disposed=false,paused=false,pageHidden=false,ownedPoseWorker=null,ownedPoseLink=null;
 // Pose headers that came before their frame, and poses that came before their header (by pet key).
 const early=new Map(),waiting=new Map();
 const poseKey=pose=>pose.key??pose.pet+':'+pose.sequence;
 const placedPose=(pet,pose)=>({t:pose.t,x:pose.left+pet.dx,y:pose.top+pet.dy,width:pose.width,height:pose.height,pixels:pose.pixels,mask:pose.mask});
 // A new header with the pose added (the canvas and the GPU path compose a header they have not seen).
 function withPose(header,key,pose){
  let pets=null;
  header.pets.forEach((pet,i)=>{
   if(pet.key!==key)return;
   pets??=header.pets.slice();
   pets[i]={...pet,poses:[...pet.poses,placedPose(pet,pose)]};
  });
  return pets?{...header,pets}:null;
 }
 function withWaiting(header){
  if(!waiting.size)return header;
  let pets=null;
  for(let i=0;i<header.pets.length;i++){
   const pet=header.pets[i],poses=waiting.get(pet.key);
   if(!poses)continue;
   pets??=header.pets.slice();
   const joined=[...pet.poses];
   for(const pose of poses)joined.push(placedPose(pet,pose));
   pets[i]={...pet,poses:joined};
  }
  if(!pets)return header;
  // A key can appear at several placements. Consume its replies once all placements have them.
  for(let i=0;i<pets.length;i++){
   if(pets[i]===header.pets[i])continue;
   const key=pets[i].key,poses=waiting.get(key);
   if(poses){poseCounts.joined+=poses.length;waiting.delete(key);}
  }
  return {...header,pets};
 }
 function poseLink(){
  if(interpolation!=='pose'||!browserBallzPoseWorkerAllowed(view))return null;
  return ownedPoseLink=createBrowserBallzPoseLink({onRecoveredError,request(link){
   if(disposed){link.fail();return;}
   const worker=createBrowserBallzPoseWorker(view);if(!worker){link.fail();return;}
   ownedPoseWorker=worker;link.attach(worker);worker.addEventListener('message',event=>{if(!disposed&&event.data?.k==='pose')api.submitPose(event.data);});
  }});
 }
 let phasePool=null,widePhasePool=null,poolEpoch=0,phaseScratchCounts=null;
 function clearPhasePool(){phasePool=null;widePhasePool=null;poolEpoch++;}
 function useGpu(on){
  clearPhasePool();
  if(disposed)return;
  if(on===(gpu!==null))return;
  if(!on){gpu.dispose();gpu=null;return;}
  // When it stops drawing by itself, the phases showing now are composed again, by the canvas path.
  gpu=createBrowserFrameGpu(view,{onChange(){clearPhasePool();for(const m of motions.values()){m.phase=null;m.poseBaseShown=null;m.gpuBase=null;}if(motions.size)schedule();}});
 }
 function clearPublishedMarks(){marked.clear();}
 function published(key,unshown){
  if(marked.has(key))return;
  if(!marked.size)queueMicrotask(clearPublishedMarks);
  marked.add(key);counts.published++;if(unshown)counts.skipped++;
 }
 const roomFrames=new WeakMap();
 function finishRoomFrame(key){
  const complete=roomFrames.get(key);
  if(complete){roomFrames.delete(key);complete();}
 }
 function shown(key,time){
  counts.presented++;const last=shownAt.get(key);shownAt.set(key,time);
  if(last===undefined)return;
  if(intervals.length<intervalLimit)intervals.push(time-last);
  else{
   intervals[oldestInterval]=time-last;
   oldestInterval=(oldestInterval+1)%intervalLimit;
  }
 }
 function recentIntervals(){
  if(!oldestInterval)return intervals.slice();
  const history=new Array(intervals.length);
  let out=0;
  for(let i=oldestInterval;i<intervals.length;i++)history[out++]=intervals[i];
  for(let i=0;i<oldestInterval;i++)history[out++]=intervals[i];
  return history;
 }
 function place(o,phase,visible,frame){
  const last=overlaid.get(o.element);if(last!==undefined&&o.seq<last)return;overlaid.set(o.element,o.seq);
  if(o.styles.length){for(const [element,key,value] of o.styles)element.style[key]=value;o.styles=[];}
  const s=o.element.style,left=`${o.x+Math.round((o.dx??0)*(1-phase))}px`,top=`${o.y+Math.round((o.dy??0)*(1-phase))}px`;
  if(s.left!==left)s.left=left;if(s.top!==top)s.top=top;if(o.element.hidden!==o.hidden)o.element.hidden=o.hidden;
  if(o.tags)(nameTags??=createBrowserNameTagFrames(view))(o,phase,visible,frame);
  if(o.geometry!==undefined)(debugGeometry??=createBrowserDebugGeometryFrames(view)).show(o,visible);
 }
 function hasPoseAt(header,phase){return header.pets.some(pet=>Boolean(pet.scenePose)||pet.poses.some(p=>Math.abs(p.t-phase)<1e-9));}
 function disjoint(a,b,canvas){
  // Compare the actual destination pixels used by putImageData, including at the canvas edge.
  const ax=Math.trunc(a.x),bx=Math.trunc(b.x),ay=Math.trunc(a.y),by=Math.trunc(b.y);
  if(ax+a.width<=bx||bx+b.width<=ax||ay+a.height<=by||by+b.height<=ay)return true;
  // The rectangles overlap, but either may lie wholly outside the canvas.
  return !!canvas&&(ax>=canvas.width||bx>=canvas.width||ay>=canvas.height||by>=canvas.height||
   ax+a.width<=0||bx+b.width<=0||ay+a.height<=0||by+b.height<=0);
 }
 function boundedBlit(x,y,width,height){
  return x===(x|0)&&y===(y|0)&&width===(width|0)&&width>0&&height===(height|0)&&height>0;
 }
 const watchedCanvases=new Set();
 function restoredCanvas(event){
  const m=motions.get(event.currentTarget);
  if(m){m.gpuBase=null;m.poseBaseShown=null;m.phase=null;schedule();}
 }
 function watchCanvas(visible){
  if(watchedCanvases.has(visible)||typeof visible.addEventListener!=='function'||typeof visible.removeEventListener!=='function')return;
  visible.addEventListener('contextrestored',restoredCanvas);watchedCanvases.add(visible);
 }
 const rectangleFields=['x','y','width','height'];
 function hasIntegerRectangleFields(rect){
  for(let i=0;i<rectangleFields.length;i++){
   if(!Number.isInteger(Object.getOwnPropertyDescriptor(rect,rectangleFields[i])?.value))return false;
  }
  return true;
 }
 function waitingGpuHeader(header){
  const pets=Object.getOwnPropertyDescriptor(header,'pets')?.value;
  if(!Array.isArray(pets)||Object.getPrototypeOf(pets)!==Array.prototype||
     Object.hasOwn(pets,'some')||Object.hasOwn(pets,'reduce'))return false;
  for(let i=0;i<pets.length;i++){
   const pet=Object.getOwnPropertyDescriptor(pets,i)?.value;
   const poses=pet&&Object.getOwnPropertyDescriptor(pet,'poses')?.value;
   if(Object.getOwnPropertyDescriptor(pet,'scenePose')?.value)return false;
   if(!Array.isArray(poses)||poses.length||Object.getPrototypeOf(poses)!==Array.prototype||
      Object.hasOwn(poses,'some')||Object.hasOwn(poses,'findIndex'))return false;
  }
  return hasIntegerRectangleFields(header);
 }
 function presentBacking(backing,time){
  if(!pending.delete(backing))return;
  draw(visibles.get(backing),backing);shown(backing,time);
  finishRoomFrame(backing);finishRoomFrame(visibles.get(backing));
 }
 function presentBitmap(visible,time){
  const source=submitted.get(visible);if(!source)return;
  submitted.delete(visible);
  try{draw(visible,source);shown(visible,time);finishRoomFrame(visible);}
  finally{if(submitted.get(visible)!==source)source.close?.();}
 }
 function putMotionPhase(context,m,phase,desktop){
  if(phaseScratchCounts&&phase<1)phaseScratchCounts.cpuIntermediate++;
  const {patch,base}=m.motion,put=context.putImageData,Image=view.ImageData;
  const previous=m.motionImage;m.motionImage=null;
  // Reached only when GPU composition declined this motion phase. The
  // native writer has finished synchronously before a pose can overlay it.
  if(m.ownedMotion&&nativePhaseUpload&&!paused&&!pageHidden&&phase<1&&
     put===canvasPutImage&&Image===imageDataConstructor&&Object.getPrototypeOf(context)===canvasPrototype&&
     !Object.hasOwn(context,'putImageData')&&Uint8ClampedArray===phaseBytes&&Uint32Array===phaseWords&&
     phaseBytes.prototype.set===phaseSet&&ArrayBuffer.isView(base)&&Object.getPrototypeOf(base)===phaseBytes.prototype&&
     !Object.hasOwn(base,'length')&&!Object.hasOwn(base,'buffer')&&base.buffer instanceof ArrayBuffer&&
     !base.buffer.resizable&&base.length>=motionPoolMin&&base.length<=motionPoolLimit&&
     (m.poseImage?.data.length??0)<=phaseImageLimit-motionPoolLimit){
   const size=Math.ceil(base.length/motionPoolStep)*motionPoolStep,epoch=poolEpoch;
   let storage=phasePool;phasePool=null; // A nested draw must obtain its own storage.
   if(!storage||storage.length<size||storage.length>=size*4){
    storage=new phaseBytes(size);
    if(phaseScratchCounts){phaseScratchCounts.allocations++;phaseScratchCounts.allocatedBytes+=size;}
   }
   const pixels=storage.length===base.length?storage:new phaseBytes(storage.buffer,0,base.length);
   composeBrowserFrameMotion(patch,base,phase,pixels,desktop);
   const image=new Image(pixels,patch.width,patch.height);
   Reflect.apply(put,context,[image,patch.x,patch.y]);
   if(phaseScratchCounts)phaseScratchCounts.pooled++;
   if(!disposed&&epoch===poolEpoch&&!phasePool)phasePool=storage;
   return;
  }
  if(m.ownedMotion&&nativePhaseUpload&&!paused&&!pageHidden&&phase<1&&
     put===canvasPutImage&&Image===imageDataConstructor&&Object.getPrototypeOf(context)===canvasPrototype&&
     !Object.hasOwn(context,'putImageData')&&Uint8ClampedArray===phaseBytes&&Uint32Array===phaseWords&&
     phaseBytes.prototype.set===phaseSet&&ArrayBuffer.isView(base)&&Object.getPrototypeOf(base)===phaseBytes.prototype&&
     !Object.hasOwn(base,'length')&&!Object.hasOwn(base,'buffer')&&base.buffer instanceof ArrayBuffer&&
     !base.buffer.resizable&&base.length>motionPoolLimit&&base.length<=wideMotionLimit){
   const size=Math.ceil(base.length/motionPoolStep)*motionPoolStep,epoch=poolEpoch;
   let storage=widePhasePool;widePhasePool=null;
   if(!storage||storage.length<size||storage.length>=size*2)storage=new phaseBytes(size);
   const pixels=storage.length===base.length?storage:new phaseBytes(storage.buffer,0,base.length);
   composeBrowserFrameMotion(patch,base,phase,pixels,desktop);
   const image=new Image(pixels,patch.width,patch.height);
   Reflect.apply(put,context,[image,patch.x,patch.y]);
   if(!disposed&&epoch===poolEpoch&&!widePhasePool)widePhasePool=storage;
   return;
  }
  if((phasePool||widePhasePool)&&phase<1)clearPhasePool();
  // Only the stock canvas copies the image synchronously. An adapter may keep it.
  // Keep at most 4 MiB for the second intermediate phase of this publication.
  const reuse=phase<1&&fps===60&&Image===imageDataConstructor&&put===canvasPutImage&&
   Object.getPrototypeOf(context)===canvasPrototype&&!Object.hasOwn(context,'putImageData')&&
   ArrayBuffer.isView(base)&&Object.getPrototypeOf(base)===Uint8ClampedArray.prototype&&
   !Object.hasOwn(base,'length')&&!Object.hasOwn(base,'buffer')&&base.buffer instanceof ArrayBuffer&&
   !base.buffer.resizable&&base.length<=phaseImageLimit;
  const scratch=reuse&&previous?.data.length===base.length?previous.data:undefined;
  const pixels=phase>=1&&!patch.weather&&base instanceof Uint8ClampedArray&&base.buffer instanceof ArrayBuffer?base:composeBrowserFrameMotion(patch,base,phase,scratch,desktop);
  const width=patch.width,height=patch.height;
  const image=scratch&&previous.width===width&&previous.height===height?previous:new Image(pixels,width,height);
  Reflect.apply(put,context,[image,patch.x,patch.y]);
  if(reuse&&phase<2/3&&base.length+(m.poseImage?.data.length??0)<=phaseImageLimit)m.motionImage=image;
 }
 function putPosePhase(context,m,p,phase,desktop){
  // Motion and pose uploads share the publication's four-MiB retention budget.
  // Read the actual writer after composition: an adapter can replace it during the draw.
  const previous=m.poseImage;m.poseImage=null;
  const base=previous&&Object.getOwnPropertyDescriptor(p,'base')?.value;
  const scratch=ArrayBuffer.isView(base)&&Object.getPrototypeOf(base)===Uint8ClampedArray.prototype&&
   !Object.hasOwn(base,'length')&&!Object.hasOwn(base,'buffer')&&base.buffer instanceof ArrayBuffer&&
   !base.buffer.resizable&&previous.data.length===base.length?previous.data:undefined;
  const pixels=composeBrowserFramePoses(p,phase,scratch,desktop,m.motion?.patch);
  const Image=view.ImageData,width=p.width,height=p.height;
  const image=scratch&&Image===imageDataConstructor&&previous.width===width&&previous.height===height?previous:new Image(pixels,width,height);
  const put=context.putImageData;
  Reflect.apply(put,context,[image,p.x,p.y]);
  if(fps===60&&phase<2/3&&pixels.length+(m.motionImage?.data.length??0)<=phaseImageLimit&&Image===imageDataConstructor&&
     put===canvasPutImage&&Object.getPrototypeOf(context)===canvasPrototype&&!Object.hasOwn(context,'putImageData')){
   if(phasePool&&phasePool.length+pixels.length>phaseImageLimit)clearPhasePool();
   m.poseImage=image;
  }
 }
 let spareDrawKeys=null;
 function drainDraws(queue,visit,time){
  if(queue.size===1){visit(queue.keys().next().value,time);return;}
  // Drawing can queue a newer frame for the same visible canvas or retire
  // another canvas. Visit only the keys awaiting this animation frame.
  if(queue.size>1){
   const keys=spareDrawKeys??[];spareDrawKeys=null;
   try{
    for(const key of queue.keys())keys.push(key);
    for(const key of keys)visit(key,time);
   }finally{keys.length=0;spareDrawKeys=keys;}
  }
 }
 function present(time){
  if(disposed)return;
  frame=0;let shownNew=pending.size+submitted.size>0;
  drainDraws(pending,presentBacking,time);
  drainDraws(submitted,presentBitmap,time);
  for(const [visible,m] of motions){
   if(submitted.has(visible))continue; // Its base bitmap is still queued.
   const t=(time-m.arrival)/m.interval,phase=browserFramePhase(t,m.posed||m.poses?fps:20*browserFrameSteps(fps/20,m.interval,selected));
   // Resizing the visible canvas clears its pixels even between two callbacks
   // in the same phase. Any waiting CPU pose and toy must be repainted.
   if(m.poseBaseShown&&(visible.width!==m.poseCanvasWidth||visible.height!==m.poseCanvasHeight)){
    m.poseBaseShown=null;m.phase=null;
   }
   const phaseChanged=phase!==m.phase;
   if(m.overlays&&phaseChanged)for(const o of m.overlays)place(o,phase,visible,m.frame);
   if(phaseChanged||m.posesShown!==m.poses){
    // At the same phase only the old pose rectangle can have overwritten the toy.
    // A CPU pose replaces its whole rectangle, including any toy pixels beneath it.
    const oldPose=m.posesShown,nextPose=m.poses;
    const repaintsOldPose=!gpu&&oldPose&&nextPose&&oldPose.x===nextPose.x&&oldPose.y===nextPose.y&&
     oldPose.width===nextPose.width&&oldPose.height===nextPose.height;
    const drawMotion=m.motion&&(phaseChanged||!oldPose||(!repaintsOldPose&&!disjoint(m.motion.patch,oldPose)));
    m.phase=phase;m.posesShown=m.poses;shownNew=true;
    const context=m.motion||m.poses?visible.getContext('2d'):null;
    const inactiveGpu=gpu&&!gpu.ready?gpu:null;
    const desktop=!!visible.closest?.('[data-petz-desktop-layer] [data-petz-main-window]');
    if(phaseScratchCounts&&drawMotion&&phase<1)phaseScratchCounts.intermediate++;
    // Animated background and front-weather phases use the CPU compositor for this
    // publication, including pose underlays. The GPU path handles ordinary frames unchanged.
    const animatedBackground=Boolean(m.motion?.patch.background||m.motion?.patch.weather||m.poses?.weather);
    if(drawMotion&&(animatedBackground||!gpu?.motion(context,m.motion,phase,desktop)))putMotionPhase(context,m,phase,desktop);
    const header=m.poses;
    if(header){
     const resident=m.poseBaseShown,residentBase=m.poseBasePixels;
     m.poseBasePixels=null;
     m.poseBaseShown=null;
     const hasPose=phase<1&&hasPoseAt(header,phase);
     if(hasPose)poseCounts.phases++;
     const cpuOnly=!gpu||animatedBackground;
     // Only the presenter owns the visible frame. Direct GPU callers can
     // supply a freshly cleared target on every call, even for the same header.
     const previous=m.gpuBase;m.gpuBase=null;
     if(!animatedBackground&&previous?.header===header&&previous.gpu===gpu&&!hasPose&&m.poses===header&&!drawMotion&&previous.context===context&&
        gpu?.retainsEmptyPose(header,m.posePublication)&&waitingGpuHeader(header)&&
        previous.width===visible.width&&previous.height===visible.height&&
        previous.x===header.x&&previous.y===header.y&&previous.w===header.width&&previous.h===header.height){
      m.gpuBase=previous;
     }else if(!animatedBackground&&m.poses&&gpu?.poses(context,m.poses,phase,m.posePublication,m.ownedPosePlanes&&m.poses===m.posePublication,desktop)){
      if(!hasPose&&m.poses===header&&gpu?.retainsEmptyPose(header,m.posePublication)&&waitingGpuHeader(header)){
       watchCanvas(visible);
       m.gpuBase={header,context,gpu,width:visible.width,height:visible.height,x:header.x,y:header.y,w:header.width,h:header.height};
      }
     }else if(m.poses){
      const p=m.poses;
      // The GPU attempt can deliver a pose. Recheck an unmatched header before borrowing its pixels.
      const unchanged=!p.weather&&(phase>=1||(!animatedBackground&&p===header&&!hasPose&&(cpuOnly||!hasPoseAt(p,phase))));
      const base=unchanged?p.base:null;
      const borrowed=base instanceof Uint8ClampedArray&&base.buffer instanceof ArrayBuffer;
      // A resident base needs restoring only where this phase's toy blit
      // overwrote it. A newly arrived pose still paints its own pixels.
      // A consistently unavailable backend never touches the visible canvas.
      // Still try it and recheck the phase above: reading the draw arguments
      // can deliver a late pose, including on a backend without a context.
      const fallback=borrowed&&inactiveGpu&&gpu===inactiveGpu&&!gpu.ready&&
       Object.getPrototypeOf(base)===Uint8ClampedArray.prototype&&!Object.hasOwn(base,'buffer')&&
       Object.getOwnPropertyDescriptor(p,'base')?.value===base&&
       hasIntegerRectangleFields(p);
      const keep=borrowed&&(cpuOnly||fallback)&&!base.buffer.resizable;
      const sameResident=resident===p&&residentBase===base&&
       m.poseBaseX===p.x&&m.poseBaseY===p.y&&m.poseBaseWidth===p.width&&m.poseBaseHeight===p.height;
      if(!borrowed)putPosePhase(context,m,p,phase,desktop);
      else if(!keep||!sameResident||(drawMotion&&!disjoint(m.motion.patch,p,visible))){
       const width=p.width,height=p.height,image=new view.ImageData(base,width,height);
       const left=p.x,top=p.y;
       let cropped=false;
       if(keep&&sameResident){
        // The toy upload replaced its entire patch, including gaps between its sprites.
        // Canvas truncates each origin before applying integer source offsets.
        const patch=m.motion.patch,px=Math.trunc(left),py=Math.trunc(top),tx=Math.trunc(patch.x),ty=Math.trunc(patch.y);
        if(boundedBlit(px,py,width,height)&&boundedBlit(tx,ty,patch.width,patch.height)){
         const x=Math.max(0,px,tx),y=Math.max(0,py,ty);
         const right=Math.min(visible.width,px+width,tx+patch.width),bottom=Math.min(visible.height,py+height,ty+patch.height);
         context.putImageData(image,left,top,x-px,y-py,right-x,bottom-y);cropped=true;
        }
       }
       if(!cropped)context.putImageData(image,left,top);
       if(keep){m.poseBaseX=left;m.poseBaseY=top;m.poseBaseWidth=width;m.poseBaseHeight=height;}
      }
      if(keep){
       watchCanvas(visible);m.poseBaseShown=p;m.poseBasePixels=base;
       m.poseCanvasWidth=visible.width;m.poseCanvasHeight=visible.height;
      }
     }
    }
   }
   // A native-rate bitmap with no further work is complete on its first paint.
   if((t>=1||(fps===20&&m.bitmapOnly&&!m.poses))&&motions.get(visible)===m)motions.delete(visible);
  }
  if(overlays.length===1){const {backing,record}=overlays.pop();place(record,1,visibles.get(backing));}
  else if(overlays.length){
   // Style setters can enqueue more controls or unbind a backing. They see
   // the next queue while this frame finishes its original placements.
   const batch=overlays;overlays=spareOverlays??[];spareOverlays=null;
   drainingOverlays.push(batch);
   try{
    for(const entry of batch){
     if(disposed)break;
     if(entry)place(entry.record,1,visibles.get(entry.backing));
    }
   }finally{drainingOverlays.pop();batch.length=0;if(!disposed)spareOverlays=batch;}
  }
  if(shownNew)frames++;
  if(motions.size)schedule();
  if(waiters.length===1){
   const fn=waiters.pop();if(!disposed)fn();
  }else if(waiters.length){
   for(const fn of waiters.splice(0)){if(disposed)break;fn();}
  }
 }
 function draw(visible,source){
  const current=motions.get(visible);if(current){current.poseBaseShown=null;current.gpuBase=null;}
  if(visible.width!==source.width)visible.width=source.width;
  if(visible.height!==source.height)visible.height=source.height;
  const context=visible.getContext('2d');context.globalCompositeOperation='copy';context.drawImage(source,0,0);context.globalCompositeOperation='source-over';
 }
 function schedule(){if(!disposed&&!frame)frame=view.requestAnimationFrame(present);}
 function submit(visible,source,motion,frame,records,countPublication,expectsPoses,owned=false){
   if(disposed){source.close?.();return;}
   const prior=submitted.get(visible);if(countPublication)published(visible,prior!==undefined);else if(prior!==undefined)counts.skipped++;submitted.set(visible,source);
   const arrival=view.performance.now(),last=arrivals.get(visible);arrivals.set(visible,arrival);
   let recent=gaps.get(visible);
   if(last!==undefined){if(!recent)gaps.set(visible,recent=[]);recent.push(arrival-last);if(recent.length>5)recent.shift();}
   // The frame this one replaces passes its overlays on at their own frame's place (this frame shows
   // that frame's end): styles not yet set and each control's last placement, without its slide.
   const before=motions.get(visible)?.overlays;if(before)records=carryBrowserFrameOverlays(before,records);
   const header=early.get(visible);
   if(header&&header.poses.frame<=frame)early.delete(visible);
   const posePublication=header&&header.poses.frame===frame?header.poses:null;
   const bitmapOnly=expectsPoses===false&&!motion&&!records?.length;
   motions.set(visible,{bitmapOnly,motion,posed:expectsPoses!==false,ownedMotion:owned,posePublication,ownedPosePlanes:Boolean(posePublication&&header.owned),poses:posePublication?withWaiting(posePublication):null,posesShown:null,phase:null,frame,arrival,interval:Math.min(250,Math.max(16,recent?expectedStay(recent):50)),overlays:records});
   schedule();
   if(prior&&prior!==source)prior.close?.();
 }
 function queueDirectRecords(backing,records){for(const record of records)overlays.push({backing,record});}
 function takeDirectRecords(backing,keepTrailing=false){
  let records=null,kept=0;
  for(let i=0;i<overlays.length;i++){
   const entry=overlays[i];
   if(entry.backing===backing){
    // Moving a contiguous suffix to the end would reproduce the same queue.
    if(keepTrailing){
     let last=overlays.length-1;
     while(last>i&&overlays[last].backing===backing)last--;
     if(last===i)return null;
     keepTrailing=false;
    }
    if(!records)records=[];
    records.push(entry.record);
   }else{
    if(kept!==i)overlays[kept]=entry;
    kept++;
   }
  }
  if(records)overlays.length=kept;
  return records;
 }
 function discardDirectRecords(backing){
  takeDirectRecords(backing);
  // A retired window still has entries in any batch detached by present().
  // Mark them in place so a later bind of the same backing cannot adopt them.
  for(const batch of drainingOverlays)for(let i=0;i<batch.length;i++){
   const entry=batch[i];
   if(entry&&entry.backing===backing)batch[i]=null;
  }
 }
 function joinSnapshotRecords(previous,records,settled){
  if(!previous)return {records,settled};
  if(!records)return {records:previous.records,settled:previous.settled};
  const count=previous.settled;
  return {records:previous.records.concat(records),settled:count===previous.records.length?count+settled:count};
 }
 function retainSnapshotRecords(backing){
  const token=snapshots.get(backing);if(!token?.records)return;
  const previous=snapshotRecords.get(backing);
  let {records,settled}=token;
  // Only the prefix already copied on an earlier supersession is private.
  // Freeze each new caller record at its native endpoint the first time it is carried.
  if(settled===0)records=records.map(o=>({...o,dx:0,dy:0}));
  else if(settled<records.length){
   records=records.slice();
   for(let i=settled;i<records.length;i++)records[i]={...records[i],dx:0,dy:0};
  }
  snapshotRecords.set(backing,joinSnapshotRecords(previous,records,records.length));
 }
 function releaseSnapshot(backing,token){
  if(snapshots.get(backing)!==token)return false;
  snapshots.delete(backing);return true;
 }
 function production(){
  if(producer)return producer;
  producer=makeProducer({canvasFor:backing=>backing,interpolation,now:()=>view.performance.now(),publishOnBind:false,clipMotionToBitmap:true,managedIdle:stockProducer,gpuDrawing,
   snapshot(backing,visible,motion,id,records,current,expectsPoses){
    if(disposed)return;
    const carried=snapshotRecords.get(backing);snapshotRecords.delete(backing);
    const token=joinSnapshotRecords(carried,records,0);records=token.records;
    if(!producer.interpolating()){snapshots.delete(backing);pending.add(backing);if(records)queueDirectRecords(backing,records);schedule();return;}
    snapshots.set(backing,token);
    return view.createImageBitmap(backing).then(image=>{
     if(!releaseSnapshot(backing,token)||!current()){image.close();return;}
     const complete=roomFrames.get(backing);
     if(complete){roomFrames.delete(backing);roomFrames.set(visible,complete);}
     submit(visible,image,motion,id,records,false,expectsPoses,stockProducer);
    },error=>{
     if(releaseSnapshot(backing,token)&&current())throw error;
    });
   },sendPoses:(visible,poses)=>api.submitPoses(visible,poses),sendPose:(_visible,pose)=>api.submitPose(pose),poseWorker:poseLink()});
  producer.setPaused(paused);producer.setPageHidden?.(pageHidden);producer.setFrameRate(selected);producer.setGameSpeed(speed);
  for(const [backing,visible] of visibles)producer.bind(backing,visible);
  return producer;
 }
 function invalidate(backing,blit){
  if(disposed||!visibles.has(backing))return;
  if(producer?.interpolating()){retainSnapshotRecords(backing);const direct=takeDirectRecords(backing);if(direct)snapshotRecords.set(backing,joinSnapshotRecords(snapshotRecords.get(backing),direct,0));published(backing,pending.has(backing)||snapshots.has(backing));pending.delete(backing);snapshots.set(backing,null);producer.invalidate(backing,blit);return;}
  retainSnapshotRecords(backing);const carried=snapshotRecords.get(backing)?.records,visible=visibles.get(backing);
  // A closing bitmap can queue controls. Older snapshot and motion records
  // must also be inserted before this backing's direct controls.
  const keepTrailing=overlays.length>0&&!carried&&!submitted.has(visible)&&!motions.get(visible)?.overlays;
  const direct=takeDirectRecords(backing,keepTrailing);snapshotRecords.delete(backing);
  published(backing,pending.has(backing)||snapshots.has(backing));snapshots.delete(backing);
  const prior=submitted.get(visible),records=motions.get(visible)?.overlays;
  motions.delete(visible);pending.add(backing);schedule();
  if(prior!==undefined){
   submitted.delete(visible);counts.skipped++;prior.close?.();
   if(disposed||visibles.get(backing)!==visible)return;
  }
  if(records)queueDirectRecords(backing,records);if(carried)queueDirectRecords(backing,carried);if(direct)queueDirectRecords(backing,direct);
 }
 function retireVisible(visible){
  clearPhasePool();
  debugGeometry?.retire(visible);
  if(watchedCanvases.delete(visible))visible.removeEventListener('contextrestored',restoredCanvas);
  if(visible){
   const source=submitted.get(visible);
   submitted.delete(visible);motions.delete(visible);arrivals.delete(visible);gaps.delete(visible);shownAt.delete(visible);early.delete(visible);
   source?.close?.();
  }
  if(frame&&!pending.size&&!submitted.size&&!motions.size&&!overlays.length&&!waiters.length){view.cancelAnimationFrame(frame);frame=0;}
 }
 function dispose(){
  clearPhasePool();
  if(disposed)return;disposed=true;
  try{unsubscribeGpu?.();}finally{
   unsubscribeGpu=null;if(frame){view.cancelAnimationFrame(frame);frame=0;}
   for(const canvas of watchedCanvases)canvas.removeEventListener('contextrestored',restoredCanvas);
   watchedCanvases.clear();
   for(const backing of visibles.keys())producer?.unbind(backing);
   producer=null;ownedPoseLink?.fail();ownedPoseLink=null;
   ownedPoseWorker?.terminate();ownedPoseWorker=null;
   for(const source of new Set(submitted.values()))source.close?.();
   for(const collection of [visibles,pending,submitted,motions,arrivals,gaps,snapshots,snapshotRecords,shownAt,marked,early,waiting])collection.clear();
   waiters.length=overlays.length=0;spareOverlays=null;
   gpu?.dispose();gpu=null;
   debugGeometry?.dispose();debugGeometry=null;
  }
 }
 const api=Object.freeze({
  dispose,retire:retireVisible,
  setPaused(value){if(disposed)return;paused=Boolean(value);if(paused)clearPhasePool();producer?.setPaused(paused);},
  setPageHidden(value){if(disposed)return;pageHidden=Boolean(value);if(pageHidden)clearPhasePool();producer?.setPageHidden?.(pageHidden);},
  bind(backing,visible){if(disposed)return;if(visibles.has(backing))throw Error('Frame presenter backing is already bound.');visibles.set(backing,visible);producer?.bind(backing,visible);invalidate(backing);},
  unbind(backing){const visible=visibles.get(backing);producer?.unbind(backing);snapshots.delete(backing);snapshotRecords.delete(backing);discardDirectRecords(backing);visibles.delete(backing);pending.delete(backing);shownAt.delete(backing);retireVisible(visible);},
  invalidate,
  afterRoomFrame(backing,complete){roomFrames.delete(visibles.get(backing));roomFrames.set(backing,complete);},
  motion(surface){if(!disposed&&makeProducer)return production().motion(surface);},
  poses(owners){if(!disposed&&makeProducer)return production().poses(owners);},
  markIdle(){producer?.markIdle?.();},
  submit(visible,source,motion=null,frame=0,records=null,expectsPoses,owned=false){submit(visible,source,motion,frame,records,true,expectsPoses,owned);},
  // Only the worker message receiver owns the structured clone of the erase planes.
  submitPoses(visible,poses,owned=false){if(disposed)return;const m=motions.get(visible);if(m&&m.frame===poses.frame){m.poseBaseShown=null;m.gpuBase=null;m.posePublication=poses;m.ownedPosePlanes=owned;m.poses=withWaiting(poses);schedule();}else if((!m||m.frame<poses.frame)&&poses.pets.some(pet=>pet.key!==undefined||Boolean(pet.scenePose))){
   // Snapshot creation is asynchronous. Only a matching or newer publication can supersede this header.
   const pendingHeader=early.get(visible);
   if(!pendingHeader||pendingHeader.poses.frame<=poses.frame)early.set(visible,{poses,owned});
  }},
  submitPose(pose){
   if(disposed)return;
   const key=poseKey(pose);
   for(const m of motions.values()){
    if(!m.poses)continue;
    const joined=withPose(m.poses,key,pose);if(!joined)continue;
    // A reply for another phase leaves the displayed pixels intact. A pending
    // header or an earlier matching reply must still reach the compositor.
    if(m.posesShown===m.poses&&m.phase!==null&&
       (m.phase===1||!(Math.abs(pose.t-m.phase)<1e-9))){
     m.posesShown=joined;
     // A late worker reply changes only the phase lists of its private header.
     // Keep the already-painted native rectangle until a visible pose replaces it.
     if(m.ownedPosePlanes&&m.poseBaseShown===m.poses)m.poseBaseShown=joined;
    }
    m.poses=joined;poseCounts.joined++;schedule();return;
   }
   // Its header has not come yet (or its frame is over): kept for the header, a few keys at most.
   const poses=waiting.get(key);if(poses)poses.push(pose);else{waiting.set(key,[pose]);if(waiting.size>32){const first=waiting.keys().next().value;poseCounts.dropped+=waiting.get(first).length;waiting.delete(first);}}
  },
  setFrameRate(value){if(disposed)return;browserFramePhases(value);selected=value;fps=browserFramePhaseRate(selected,speed);if(fps===20)clearPhasePool();producer?.setFrameRate(value);},
  // General Options changes the number of presentation phases that fit between updates.
  setGameSpeed(value){if(disposed)return;speed=value;fps=browserFramePhaseRate(selected,speed);if(fps===20)clearPhasePool();producer?.setGameSpeed(value);},
  pending:()=>pending.size+submitted.size+motions.size+snapshots.size,
  stats(diagnostics=false){
   if(diagnostics===true)phaseScratchCounts??={intermediate:0,cpuIntermediate:0,pooled:0,allocations:0,allocatedBytes:0};
   return {...counts,intervals:recentIntervals(),...(poseCounts.joined+poseCounts.dropped?{poses:{...poseCounts}}:{}),
    ...(diagnostics===true?{phaseScratch:{...phaseScratchCounts}}:{})};
  },
  frames:()=>frames,
  drawing:()=>gpu?.state()??null,
  // A hidden page can receive worker frames while animation callbacks are suspended.
  // Borrow the latest image synchronously. The presenter still owns and closes it.
  frameSource:visible=>submitted.get(visible)??visible,
  unshown:()=>pending.size+submitted.size+snapshots.size>0,
  afterPresent(fn){if(disposed)return;waiters.push(fn);schedule();},
  overlay(backing,record){if(disposed)return;if(producer?.interpolating()){producer.overlay(backing,record);return;}overlays.push({backing,record});schedule();},
 });
 if(gpuDrawing){useGpu(gpuDrawing.enabled===true);unsubscribeGpu=gpuDrawing.subscribe(value=>useGpu(value===true));}
 return api;
}
