// Canvases created by worker code draw into a worker OffscreenCanvas. The page
// element (the mirror) carries style, attributes, layout and events. A canvas
// inserted into the page sends a bitmap after the worker task that drew into
// it; a native display backing is never inserted, and the frame presenter sends
// its pixels to the visible canvas it is bound to.
const NO_DRAW=new Set(['measureText','getImageData','isPointInPath','isPointInStroke','getTransform','getLineDash','getContextAttributes','createLinearGradient','createRadialGradient','createConicGradient','createPattern','createImageData','save','restore','setTransform','resetTransform','translate','rotate','scale','transform','setLineDash','beginPath','closePath','moveTo','lineTo','rect','arc','arcTo','ellipse','bezierCurveTo','quadraticCurveTo','roundRect','clip']);
import {REMOTE_ATTACH} from './browser-remote-objects.js';
import {createBrowserFrameMotionCapture,browserFramePhases} from './browser-frame-motion.js';
import {browserFramePhaseRate} from './browser-game-speed.js';
import {createBrowserBallzPoseFrames} from './browser-ballz-pose-frames.js';
export const WORKER_CANVAS=Symbol('worker canvas');
export function createBrowserWorkerCanvases({send,sendPoses=()=>{}}){
 // send(canvas, bitmap, motion, frame, overlays): deliver a snapshot to the page element
 // of canvas; sendPoses(canvas, poses) delivers that frame's in-between poses.
 function snapshot(state,target,motion=null,frame=0,overlays=null){return createImageBitmap(state.offscreen).then(image=>send(target,image,motion,frame,overlays));}
 function wrap(mirror){
  const offscreen=new OffscreenCanvas(300,150),state={offscreen,attached:false,scheduled:false,context:null,canvas:null};
  function dirty(){if(!state.attached||state.scheduled)return;state.scheduled=true;queueMicrotask(()=>{state.scheduled=false;void snapshot(state,canvas);});}
  function context(kind,options){
   if(kind!=='2d')throw TypeError('Worker canvases support only 2d contexts.');
   if(state.context)return state.context;
   const native=offscreen.getContext('2d',options);if(!native)return null;
   const methods=new Map();
   state.context=new Proxy(native,{
    get(target,k){
     if(k==='canvas')return canvas;
     const value=Reflect.get(target,k,target);if(typeof value!=='function')return value;
     let method=methods.get(k);if(!method){method=(...args)=>{const result=value.apply(target,args);if(!NO_DRAW.has(k))dirty();return result;};methods.set(k,method);}
     return method;
    },
    set(target,k,value){return Reflect.set(target,k,value,target);},
   });
   return state.context;
  }
  // The proxy's target is a local object and every other trap forwards to the
  // mirror. With the mirror itself as target, each read here (width and height
  // too) made the engine check the target's own property descriptor: a
  // synchronous page call per blit.
  const canvas=new Proxy({},{
   get(_target,k,receiver){
    if(k===WORKER_CANVAS)return state;
    if(k==='width'||k==='height')return offscreen[k];
    if(k==='getContext')return context;
    if(k===REMOTE_ATTACH)return ()=>{state.attached=true;};
    const value=Reflect.get(mirror,k,receiver);
    return value;
   },
   set(_target,k,value,receiver){
    if(k==='width'||k==='height'){offscreen[k]=value;dirty();return true;}
    return Reflect.set(mirror,k,value,receiver);
   },
   has:(_target,k)=>Reflect.has(mirror,k),
   ownKeys:()=>Reflect.ownKeys(mirror),
   getOwnPropertyDescriptor:(_target,k)=>Reflect.getOwnPropertyDescriptor(mirror,k),
   defineProperty:(_target,k,descriptor)=>Reflect.defineProperty(mirror,k,descriptor),
   deleteProperty:(_target,k)=>Reflect.deleteProperty(mirror,k),
  });
  state.canvas=canvas;return canvas;
 }
 // Worker-side frame presenter: same contract as createBrowserFramePresenter,
 // plus in-between frames. interpolation 'off' installs no capture,
 // 'translation' captures moving actors, 'pose' also renders pets at
 // intermediate poses (PETZ_FRAME_INTERPOLATION).
 //
 // Pose renders run only in idle time. An idle probe records the last moment
 // the worker was idle, so an update's cost is the time from then to its
 // presentation. Pets are rendered at 1/3 and 2/3 only while the 50 ms update
 // interval leaves room for the render cost, estimated from the pets' own
 // native Ballz draws (measured every update, so renders resume as soon as
 // draws get faster); capture of drawing state is switched on for the next
 // update only when that holds.
 function presenter({interpolation='pose',now=()=>performance.now()}={}){
  const visibles=new Map(),pending=new Set(),overlays=new Map(),UPDATE=50,SAFETY=6;
  // phases: in-between frames per update for the selected frame rate (none at 20).
  let scheduled=false,capture=null,poses=null,frame=0,idleAt=now(),phases=browserFramePhases(60);
  // Options > Game Speed: the update interval is 50 ms divided by the speed.
  let selected=60,speed=1,update=UPDATE;
  function idle(){idleAt=now();setTimeout(idle,2);}
  function plan(busy,backing){
   const budget=update-busy-SAFETY,cost=poses.drawCost()??20,actors=poses.drawnActors(),renders=phases.length*cost;
   poses.setCapturing(phases.length>0&&budget>=renders);
   const offset=capture?.offset(backing);if(!offset||!phases.length||budget<renders)return [];
   return actors.filter(actor=>poses.continuous(actor)).map(actor=>({actor,current:poses.current(actor)}))
    .filter(({current})=>current&&current.native&&poses.sameBitmap(current.destination,offset.source))
    .slice(0,Math.floor(budget/renders))
    .map(({actor,current})=>({actor,current,dx:offset.dx+current.ox,dy:offset.dy+current.oy,area:{x:current.left+offset.dx+current.ox-24,y:current.top+offset.dy+current.oy-24,width:current.width+48,height:current.height+48}}));
  }
  function renderPoses(backing,visible,planned,id,deadline){
   const pets=[];
   for(const {actor,current,dx,dy} of planned){
    const rendered=[];
    for(const t of phases){
     if(now()+(poses.drawCost()??20)>deadline)break;
     const output=poses.render(actor,t);
     if(output)rendered.push({t,x:output.left+dx,y:output.top+dy,width:output.width,height:output.height,pixels:output.pixels,mask:output.mask});
    }
    if(rendered.length===phases.length)pets.push({erase:{x:current.left+dx,y:current.top+dy,width:current.width,height:current.height,under:current.under,native:current.native},poses:rendered});
   }
   if(!pets.length)return;
   let x0=Infinity,y0=Infinity,x1=-Infinity,y1=-Infinity;
   for(const pet of pets)for(const r of [pet.erase,...pet.poses]){x0=Math.min(x0,r.x);y0=Math.min(y0,r.y);x1=Math.max(x1,r.x+r.width);y1=Math.max(y1,r.y+r.height);}
   const state=backing[WORKER_CANVAS];x0=Math.max(0,x0);y0=Math.max(0,y0);x1=Math.min(state.offscreen.width,x1);y1=Math.min(state.offscreen.height,y1);
   if(x0>=x1||y0>=y1)return;
   sendPoses(visible,{frame:id,x:x0,y:y0,width:x1-x0,height:y1-y0,base:state.offscreen.getContext('2d').getImageData(x0,y0,x1-x0,y1-y0).data,pets});
  }
  function present(){
   scheduled=false;
   const busy=now()-idleAt;
   for(const backing of pending){
    const visible=visibles.get(backing);if(!visible)continue;
    const id=++frame,planned=poses?plan(busy,backing):[];
    const state=backing[WORKER_CANVAS],taken=capture?.take(backing,planned.map(p=>p.area))??null,patch=phases.length?taken:null;
    const motion=patch&&{patch,base:state.offscreen.getContext('2d').getImageData(patch.x,patch.y,patch.width,patch.height).data};
    // Overlays drawn with this frame slide as their actor's layer does (none without a patch).
    const own=overlays.get(backing)??null;if(own){overlays.delete(backing);for(const o of own){const slide=patch&&o.actor?capture.slide(o.actor):null;o.dx=slide?slide.dx:0;o.dy=slide?slide.dy:0;}}
    void snapshot(state,visible,motion,id,own);
    if(planned.length){const deadline=now()+(update-busy-SAFETY);setTimeout(()=>renderPoses(backing,visible,planned,id,deadline),0);}
   }
   pending.clear();
  }
  function invalidate(backing,blit){if(!visibles.has(backing))return;capture?.display(backing,blit);pending.add(backing);if(!scheduled){scheduled=true;queueMicrotask(present);}}
  return Object.freeze({
   bind(backing,visible){if(!backing?.[WORKER_CANVAS]||!visible?.[WORKER_CANVAS])throw TypeError('Worker presenter requires worker canvases.');if(visibles.has(backing))throw Error('Frame presenter backing is already bound.');visibles.set(backing,visible);invalidate(backing);},
   unbind(backing){visibles.delete(backing);pending.delete(backing);},
   invalidate,
   motion(surface){if(interpolation==='off')return undefined;capture=createBrowserFrameMotionCapture({surface});capture.setActive(phases.length>0);return capture;},
   poses(owners){if(interpolation!=='pose')return undefined;poses=createBrowserBallzPoseFrames(owners);poses.setCapturing(false);idle();return poses;},
   setFrameRate(fps){selected=fps;phases=browserFramePhases(browserFramePhaseRate(selected,speed));capture?.setActive(phases.length>0);if(!phases.length)poses?.setCapturing(false);},
   setGameSpeed(value){speed=value;update=UPDATE/speed;phases=browserFramePhases(browserFramePhaseRate(selected,speed));capture?.setActive(phases.length>0);if(!phases.length)poses?.setCapturing(false);},
   pending:()=>pending.size,
   // A placed element (see browser-frame-presenter.js overlay) goes with the next frame of backing.
   overlay(backing,record){const own=overlays.get(backing);if(own)own.push(record);else overlays.set(backing,[record]);},
  });
 }
 return {wrap,presenter};
}
