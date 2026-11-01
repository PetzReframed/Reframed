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
import {composeBrowserFrameMotion,composeBrowserFramePoses,browserFramePhase,browserFramePhases} from './browser-frame-motion.js';
import {browserFramePhaseRate} from './browser-game-speed.js';
export function createBrowserFramePresenter(view){
 if(typeof view?.requestAnimationFrame!=='function'||typeof view.cancelAnimationFrame!=='function')throw TypeError('Frame presenter requires requestAnimationFrame.');
 const visibles=new Map(),pending=new Set(),submitted=new Map(),motions=new Map(),arrivals=new Map();let frame=0,fps=60,frames=0,selected=60,speed=1;
 const counts={published:0,presented:0,skipped:0},intervals=[],shownAt=new Map(),marked=new Set(),waiters=[],overlays=[],overlaid=new WeakMap();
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
    if(m.motion){const {patch,base}=m.motion;context.putImageData(new view.ImageData(composeBrowserFrameMotion(patch,base,phase),patch.width,patch.height),patch.x,patch.y);}
    if(m.poses){const p=m.poses;context.putImageData(new view.ImageData(composeBrowserFramePoses(p,phase),p.width,p.height),p.x,p.y);}
   }
   if(t>=1)motions.delete(visible);
  }
  for(const o of overlays.splice(0))place(o,1);
  if(shownNew)frames++;
  if(motions.size)schedule();
  for(const fn of waiters.splice(0))fn();
 }
 function draw(visible,source){
  if(visible.width!==source.width)visible.width=source.width;
  if(visible.height!==source.height)visible.height=source.height;
  const context=visible.getContext('2d');context.globalCompositeOperation='copy';context.drawImage(source,0,0);context.globalCompositeOperation='source-over';
 }
 function schedule(){if(!frame)frame=view.requestAnimationFrame(present);}
 function invalidate(backing){
  if(!visibles.has(backing))return;
  published(backing,pending.has(backing));pending.add(backing);schedule();
 }
 return Object.freeze({
  bind(backing,visible){if(visibles.has(backing))throw Error('Frame presenter backing is already bound.');visibles.set(backing,visible);invalidate(backing);},
  unbind(backing){visibles.delete(backing);pending.delete(backing);if(!pending.size&&!submitted.size&&!motions.size&&frame){view.cancelAnimationFrame(frame);frame=0;}},
  invalidate,
  submit(visible,source,motion=null,frame=0,records=null){
   const prior=submitted.get(visible);published(visible,prior!==undefined);if(prior&&prior!==source)prior.close?.();submitted.set(visible,source);
   const arrival=view.performance.now(),last=arrivals.get(visible);arrivals.set(visible,arrival);
   // The frame this one replaces passes its overlays on at their own frame's place (this frame shows
   // that frame's end): styles not yet set and the last record, without its slide.
   const before=motions.get(visible)?.overlays;if(before){const kept=before.filter((o,i)=>o.styles.length||i===before.length-1).map(o=>({...o,dx:0,dy:0}));records=records?kept.concat(records):kept;}
   motions.set(visible,{motion,poses:null,posesShown:null,phase:null,frame,arrival,interval:Math.min(250,Math.max(16,last===undefined?50:arrival-last)),overlays:records});
   schedule();
  },
  submitPoses(visible,poses){const m=motions.get(visible);if(m&&m.frame===poses.frame){m.poses=poses;schedule();}},
  setFrameRate(value){browserFramePhases(value);selected=value;fps=browserFramePhaseRate(selected,speed);},
  // Options > Game Speed: updates arrive 2 or 3 times as often, so fewer phases fit between them.
  setGameSpeed(value){speed=value;fps=browserFramePhaseRate(selected,speed);},
  pending:()=>pending.size+submitted.size+motions.size,
  stats:()=>({...counts,intervals:intervals.slice()}),
  frames:()=>frames,
  unshown:()=>pending.size+submitted.size>0,
  afterPresent(fn){waiters.push(fn);schedule();},
  overlay(_backing,record){overlays.push(record);schedule();},
 });
}
