// Shared native-frame producer. Capture, pose continuity and idle-budget rules
// are identical on main and worker; adapters own immutable frame delivery.
// The idle probe measures work since the last idle opportunity. Intermediate
// draws fit only in the remaining update budget, leaving the same 6 ms margin.
// Native draw cost is measured even while pose capture is disabled.
import {createBrowserFrameMotionCapture,browserFramePhases} from './browser-frame-motion.js';
import {browserFramePhaseRate} from './browser-game-speed.js';
import {createBrowserBallzPoseFrames} from './browser-ballz-pose-frames.js';
export function createBrowserFrameProducer({canvasFor,snapshot,sendPoses,interpolation='pose',now=()=>performance.now(),publishOnBind=true}){
  const bindings=new Map(),visibles=new Map(),pending=new Set(),overlays=new Map(),UPDATE=50,SAFETY=6;
  // phases: in-between frames per update for the selected frame rate (none at 20).
  let scheduled=false,capture=null,poses=null,frame=0,idleAt=now(),phases=browserFramePhases(60);
  // Options > Game Speed: the update interval is 50 ms divided by the speed.
  let selected=60,speed=1,update=UPDATE;
  let idleTimer=0;
  function idle(){idleAt=now();idleTimer=visibles.size&&phases.length?setTimeout(idle,2):0;}
  function idleMode(){if(!phases.length||!visibles.size){if(idleTimer)clearTimeout(idleTimer);idleTimer=0;}else if(poses&&!idleTimer)idle();}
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
   const state=canvasFor(backing);x0=Math.max(0,x0);y0=Math.max(0,y0);x1=Math.min(state.width,x1);y1=Math.min(state.height,y1);
   if(x0>=x1||y0>=y1)return;
   sendPoses(visible,{frame:id,x:x0,y:y0,width:x1-x0,height:y1-y0,base:state.getContext('2d').getImageData(x0,y0,x1-x0,y1-y0).data,pets});
  }
  function present(){
   scheduled=false;
   // Publication and all backing surfaces share the original idle deadline.
   const busy=now()-idleAt,deadline=idleAt+update-SAFETY;
   for(const backing of pending){
    const visible=visibles.get(backing);if(!visible)continue;
    const binding=bindings.get(backing),id=++frame,planned=poses?plan(busy,backing):[];
    const state=canvasFor(backing),taken=capture?.take(backing,planned.map(p=>p.area))??null,patch=phases.length?taken:null;
    const motion=patch&&{patch,base:state.getContext('2d').getImageData(patch.x,patch.y,patch.width,patch.height).data};
    // Overlays drawn with this frame slide as their actor's layer does (none without a patch).
    const own=overlays.get(backing)??null;if(own){overlays.delete(backing);for(const o of own){const slide=patch&&o.actor?capture.slide(o.actor):null;o.dx=slide?slide.dx:0;o.dy=slide?slide.dy:0;}}
    void snapshot(backing,visible,motion,id,own,()=>visibles.get(backing)===visible&&bindings.get(backing)===binding);
    if(planned.length){const framePhases=phases;setTimeout(()=>{if(phases===framePhases&&visibles.get(backing)===visible&&bindings.get(backing)===binding)renderPoses(backing,visible,planned,id,deadline);},0);}
   }
   pending.clear();
  }
  function invalidate(backing,blit){if(!visibles.has(backing))return;capture?.display(backing,blit);pending.add(backing);if(!scheduled){scheduled=true;queueMicrotask(present);}}
  return Object.freeze({
   bind(backing,visible){if(visibles.has(backing))throw Error('Frame presenter backing is already bound.');visibles.set(backing,visible);bindings.set(backing,{});if(poses&&!idleTimer)idle();if(publishOnBind)invalidate(backing);},
   unbind(backing){visibles.delete(backing);bindings.delete(backing);pending.delete(backing);overlays.delete(backing);if(!visibles.size&&idleTimer){clearTimeout(idleTimer);idleTimer=0;}},
   invalidate,
   motion(surface){if(interpolation==='off')return undefined;capture=createBrowserFrameMotionCapture({surface});capture.setActive(phases.length>0);return capture;},
   poses(owners){if(interpolation!=='pose')return undefined;poses=createBrowserBallzPoseFrames(owners);poses.setCapturing(false);idle();return poses;},
   setFrameRate(fps){selected=fps;phases=browserFramePhases(browserFramePhaseRate(selected,speed));capture?.setActive(phases.length>0);if(!phases.length)poses?.setCapturing(false);idleMode();},
   setGameSpeed(value){speed=value;update=UPDATE/speed;phases=browserFramePhases(browserFramePhaseRate(selected,speed));capture?.setActive(phases.length>0);if(!phases.length)poses?.setCapturing(false);idleMode();},
   pending:()=>pending.size,
   interpolating:()=>interpolation!=='off'&&phases.length>0,
   // A placed element (see browser-frame-presenter.js overlay) goes with the next frame of backing.
   overlay(backing,record){const own=overlays.get(backing);if(own)own.push(record);else overlays.set(backing,[record]);},
  });
}
