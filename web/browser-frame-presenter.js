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
// been replaced is dropped. On the main-thread runtime this presenter starts the worker where the page allows it.
// Once one has come, stats() has poses: {joined (to a frame while it showed), dropped (their frame was over),
// phases (in-between phases shown with at least one pose)}.
import {composeBrowserFrameMotion,composeBrowserFramePoses,browserFramePhase,browserFramePhases} from './browser-frame-motion.js';
import {createBrowserFrameProducer} from './browser-frame-producer.js';
import {createBrowserFrameGpu} from './browser-frame-gpu.js';
import {browserFramePhaseRate} from './browser-game-speed.js';
import {browserBallzPoseWorkerAllowed,createBrowserBallzPoseWorker,createBrowserBallzPoseLink} from './browser-ballz-pose-link.js';
export function createBrowserFramePresenter(view,{interpolation='pose',gpuDrawing=null}={}){
 if(typeof view?.requestAnimationFrame!=='function'||typeof view.cancelAnimationFrame!=='function')throw TypeError('Frame presenter requires requestAnimationFrame.');
 const visibles=new Map(),pending=new Set(),submitted=new Map(),motions=new Map(),arrivals=new Map();let frame=0,fps=60,frames=0,selected=60,speed=1;
 let producer=null;const snapshots=new Map(),snapshotRecords=new Map();
 const poseCounts={joined:0,dropped:0,phases:0},counts={published:0,presented:0,skipped:0},intervals=[],shownAt=new Map(),marked=new Set(),waiters=[],overlays=[],overlaid=new WeakMap();
 let gpu=null,unsubscribeGpu=null,disposed=false,ownedPoseWorker=null,ownedPoseLink=null;
 // Pose headers that came before their frame, and poses that came before their header (by pet key).
 const early=new Map(),waiting=new Map();
 const poseKey=pose=>pose.key??pose.pet+':'+pose.sequence;
 // A new header with the pose added (the canvas and the GPU path compose a header they have not seen).
 function withPose(header,pose){
  const key=poseKey(pose);
  return {...header,pets:header.pets.map(pet=>pet.key===key?{...pet,poses:[...pet.poses,{t:pose.t,x:pose.left+pet.dx,y:pose.top+pet.dy,width:pose.width,height:pose.height,pixels:pose.pixels,mask:pose.mask}]}:pet)};
 }
 function withWaiting(header){
  for(const pet of header.pets){const poses=pet.key===undefined?null:waiting.get(pet.key);if(poses){waiting.delete(pet.key);poseCounts.joined+=poses.length;for(const pose of poses)header=withPose(header,pose);}}
  return header;
 }
 function poseLink(){
  if(interpolation!=='pose'||!browserBallzPoseWorkerAllowed(view))return null;
  return ownedPoseLink=createBrowserBallzPoseLink({request(link){
   if(disposed){link.fail();return;}
   const worker=createBrowserBallzPoseWorker(view);if(!worker){link.fail();return;}
   ownedPoseWorker=worker;link.attach(worker);worker.addEventListener('message',event=>{if(!disposed&&event.data?.k==='pose')api.submitPose(event.data);});
  }});
 }
 function useGpu(on){
  if(disposed)return;
  if(on===(gpu!==null))return;
  if(!on){gpu.dispose();gpu=null;return;}
  // When it stops drawing by itself, the phases showing now are composed again, by the canvas path.
  gpu=createBrowserFrameGpu(view,{onChange(){for(const m of motions.values())m.phase=null;if(motions.size)schedule();}});
 }
 function published(key,unshown){
  if(marked.has(key))return;
  if(!marked.size)queueMicrotask(()=>marked.clear());
  marked.add(key);counts.published++;if(unshown)counts.skipped++;
 }
 function shown(key,time){
  counts.presented++;const last=shownAt.get(key);shownAt.set(key,time);
  if(last!==undefined){if(intervals.length>=4096)intervals.shift();intervals.push(time-last);}
 }
 function place(o,phase){
  const last=overlaid.get(o.element);if(last!==undefined&&o.seq<last)return;overlaid.set(o.element,o.seq);
  if(o.styles.length){for(const [element,key,value] of o.styles)element.style[key]=value;o.styles=[];}
  const s=o.element.style,left=`${o.x+Math.round((o.dx??0)*(1-phase))}px`,top=`${o.y+Math.round((o.dy??0)*(1-phase))}px`;
  if(s.left!==left)s.left=left;if(s.top!==top)s.top=top;if(o.element.hidden!==o.hidden)o.element.hidden=o.hidden;
 }
 function present(time){
  if(disposed)return;
  frame=0;let shownNew=pending.size+submitted.size>0;
  for(const backing of pending){draw(visibles.get(backing),backing);shown(backing,time);}
  pending.clear();
  for(const [visible,source] of submitted){draw(visible,source);source.close?.();shown(visible,time);}
  submitted.clear();
  for(const [visible,m] of motions){
   const t=(time-m.arrival)/m.interval,phase=browserFramePhase(t,fps),context=visible.getContext('2d');
   if(m.overlays&&phase!==m.phase)for(const o of m.overlays)place(o,phase);
   if(phase!==m.phase||m.posesShown!==m.poses){
    m.phase=phase;m.posesShown=m.poses;shownNew=true;
    if(m.motion&&!gpu?.motion(context,m.motion,phase)){const {patch,base}=m.motion;context.putImageData(new view.ImageData(composeBrowserFrameMotion(patch,base,phase),patch.width,patch.height),patch.x,patch.y);}
    if(m.poses&&phase<1&&m.poses.pets.some(pet=>pet.poses.some(p=>Math.abs(p.t-phase)<1e-9)))poseCounts.phases++;
    if(m.poses&&!gpu?.poses(context,m.poses,phase)){const p=m.poses;context.putImageData(new view.ImageData(composeBrowserFramePoses(p,phase),p.width,p.height),p.x,p.y);}
   }
   if(t>=1)motions.delete(visible);
  }
  for(const {record} of overlays.splice(0))place(record,1);
  if(shownNew)frames++;
  if(motions.size)schedule();
  for(const fn of waiters.splice(0)){if(disposed)break;fn();}
 }
 function draw(visible,source){
  if(visible.width!==source.width)visible.width=source.width;
  if(visible.height!==source.height)visible.height=source.height;
  const context=visible.getContext('2d');context.globalCompositeOperation='copy';context.drawImage(source,0,0);context.globalCompositeOperation='source-over';
 }
 function schedule(){if(!disposed&&!frame)frame=view.requestAnimationFrame(present);}
 function submit(visible,source,motion,frame,records,countPublication){
   if(disposed){source.close?.();return;}
   const prior=submitted.get(visible);if(countPublication)published(visible,prior!==undefined);else if(prior!==undefined)counts.skipped++;if(prior&&prior!==source)prior.close?.();submitted.set(visible,source);
   const arrival=view.performance.now(),last=arrivals.get(visible);arrivals.set(visible,arrival);
   // The frame this one replaces passes its overlays on at their own frame's place (this frame shows
   // that frame's end): styles not yet set and the last record, without its slide.
   const before=motions.get(visible)?.overlays;if(before){const kept=before.filter((o,i)=>o.styles.length||i===before.length-1).map(o=>({...o,dx:0,dy:0}));records=records?kept.concat(records):kept;}
   const header=early.get(visible);if(header)early.delete(visible);
   motions.set(visible,{motion,poses:header?.frame===frame?withWaiting(header):null,posesShown:null,phase:null,frame,arrival,interval:Math.min(250,Math.max(16,last===undefined?50:arrival-last)),overlays:records});
   schedule();
   }
 function queueDirectRecords(backing,records){for(const record of records)overlays.push({backing,record});}
 function takeDirectRecords(backing){
  const records=[];for(let i=overlays.length-1;i>=0;i--)if(overlays[i].backing===backing)records.unshift(overlays.splice(i,1)[0].record);return records;
 }
 function retainSnapshotRecords(backing){
  const records=snapshots.get(backing)?.records;if(!records)return;
  const previous=snapshotRecords.get(backing)??[];snapshotRecords.set(backing,previous.concat(records.map(o=>({...o,dx:0,dy:0}))));
 }
 function takeSnapshotRecords(backing,records=null){
  const previous=snapshotRecords.get(backing);snapshotRecords.delete(backing);return previous?previous.concat(records??[]):records;
 }
 function production(){
  if(producer)return producer;
  producer=createBrowserFrameProducer({canvasFor:backing=>backing,interpolation,now:()=>view.performance.now(),publishOnBind:false,
   snapshot(backing,visible,motion,id,records,current){
    if(disposed)return;
    records=takeSnapshotRecords(backing,records);
    if(!producer.interpolating()){snapshots.delete(backing);pending.add(backing);if(records)queueDirectRecords(backing,records);schedule();return;}
    const token={records};snapshots.set(backing,token);
    return view.createImageBitmap(backing).then(image=>{
     if(!current()||snapshots.get(backing)!==token){image.close();return;}
     snapshots.delete(backing);submit(visible,image,motion,id,records,false);
    }).finally(()=>{if(snapshots.get(backing)===token)snapshots.delete(backing);});
   },sendPoses:(visible,poses)=>api.submitPoses(visible,poses),sendPose:(_visible,pose)=>api.submitPose(pose),poseWorker:poseLink()});
  producer.setFrameRate(selected);producer.setGameSpeed(speed);
  for(const [backing,visible] of visibles)producer.bind(backing,visible);
  return producer;
 }
 function invalidate(backing,blit){
  if(disposed||!visibles.has(backing))return;
  if(producer?.interpolating()){retainSnapshotRecords(backing);const direct=takeDirectRecords(backing);if(direct.length)snapshotRecords.set(backing,(snapshotRecords.get(backing)??[]).concat(direct));published(backing,pending.has(backing)||snapshots.has(backing));pending.delete(backing);snapshots.set(backing,null);producer.invalidate(backing,blit);return;}
  retainSnapshotRecords(backing);const carried=takeSnapshotRecords(backing),direct=takeDirectRecords(backing);
  published(backing,pending.has(backing)||snapshots.has(backing));snapshots.delete(backing);
  const visible=visibles.get(backing),prior=submitted.get(visible);
  if(prior!==undefined){counts.skipped++;prior.close?.();submitted.delete(visible);}
  const records=motions.get(visible)?.overlays;if(records)queueDirectRecords(backing,records);if(carried)queueDirectRecords(backing,carried);queueDirectRecords(backing,direct);motions.delete(visible);
  pending.add(backing);schedule();
 }
 function retireVisible(visible){
  if(visible){submitted.get(visible)?.close?.();submitted.delete(visible);motions.delete(visible);arrivals.delete(visible);shownAt.delete(visible);early.delete(visible);}
  if(!pending.size&&!submitted.size&&!motions.size&&frame){view.cancelAnimationFrame(frame);frame=0;}
 }
 function dispose(){
  if(disposed)return;disposed=true;
  try{unsubscribeGpu?.();}finally{
   unsubscribeGpu=null;if(frame){view.cancelAnimationFrame(frame);frame=0;}
   for(const backing of visibles.keys())producer?.unbind(backing);
   producer=null;ownedPoseLink?.fail();ownedPoseLink=null;
   ownedPoseWorker?.terminate();ownedPoseWorker=null;
   for(const source of new Set(submitted.values()))source.close?.();
   for(const collection of [visibles,pending,submitted,motions,arrivals,snapshots,snapshotRecords,shownAt,marked,early,waiting])collection.clear();
   waiters.length=overlays.length=0;
   gpu?.dispose();gpu=null;
  }
 }
 const api=Object.freeze({
  dispose,retire:retireVisible,
  bind(backing,visible){if(disposed)return;if(visibles.has(backing))throw Error('Frame presenter backing is already bound.');visibles.set(backing,visible);producer?.bind(backing,visible);invalidate(backing);},
  unbind(backing){const visible=visibles.get(backing);producer?.unbind(backing);snapshots.delete(backing);snapshotRecords.delete(backing);takeDirectRecords(backing);visibles.delete(backing);pending.delete(backing);shownAt.delete(backing);retireVisible(visible);},
  invalidate,
  motion(surface){if(!disposed)return production().motion(surface);},
  poses(owners){if(!disposed)return production().poses(owners);},
  submit(visible,source,motion=null,frame=0,records=null){submit(visible,source,motion,frame,records,true);},
  submitPoses(visible,poses){if(disposed)return;const m=motions.get(visible);if(m&&m.frame===poses.frame){m.poses=withWaiting(poses);schedule();}else if((!m||m.frame<poses.frame)&&poses.pets.some(pet=>pet.key!==undefined))early.set(visible,poses);},
  submitPose(pose){
   if(disposed)return;
   const key=poseKey(pose);
   for(const m of motions.values())if(m.poses?.pets.some(pet=>pet.key===key)){m.poses=withPose(m.poses,pose);poseCounts.joined++;schedule();return;}
   // Its header has not come yet (or its frame is over): kept for the header, a few keys at most.
   const poses=waiting.get(key);if(poses)poses.push(pose);else{waiting.set(key,[pose]);if(waiting.size>32){const first=waiting.keys().next().value;poseCounts.dropped+=waiting.get(first).length;waiting.delete(first);}}
  },
  setFrameRate(value){if(disposed)return;browserFramePhases(value);selected=value;fps=browserFramePhaseRate(selected,speed);producer?.setFrameRate(value);},
  // Options > Game Speed: updates arrive 2 or 3 times as often, so fewer phases fit between them.
  setGameSpeed(value){if(disposed)return;speed=value;fps=browserFramePhaseRate(selected,speed);producer?.setGameSpeed(value);},
  pending:()=>pending.size+submitted.size+motions.size+snapshots.size,
  stats:()=>({...counts,intervals:intervals.slice(),...(poseCounts.joined+poseCounts.dropped?{poses:{...poseCounts}}:{})}),
  frames:()=>frames,
  drawing:()=>gpu?.state()??null,
  unshown:()=>pending.size+submitted.size+snapshots.size>0,
  afterPresent(fn){if(disposed)return;waiters.push(fn);schedule();},
  overlay(backing,record){if(disposed)return;if(producer?.interpolating()){producer.overlay(backing,record);return;}queueDirectRecords(backing,[record]);schedule();},
 });
 if(gpuDrawing){useGpu(gpuDrawing.enabled===true);unsubscribeGpu=gpuDrawing.subscribe(value=>useGpu(value===true));}
 return api;
}
