// Shared native-frame producer. Capture, pose continuity and idle-budget rules
// are identical on main and worker; adapters own immutable frame delivery.
// The idle probe measures work since the last idle opportunity. Intermediate
// draws fit only in the remaining update budget, leaving the same 6 ms margin.
// Native draw cost is measured even while pose capture is disabled.
// poseWorker (a link of browser-ballz-pose-link.js, or absent): while it is live the in-between poses are drawn
// by the pose drawing worker (browser-ballz-pose-worker.js) and the update's thread only captures: capture is on
// when the budget covers the capture's measured cost instead of two draws of a pet, a pet's job leaves at its own
// native draw, the frame's pose header (sendPoses, each pet with no poses yet) goes with the frame, and each pose
// reaches the page by itself. A pet the worker cannot draw is captured and drawn here, under the rule above, and
// its poses follow the header one by one (sendPose). Without a live worker everything is as without the option.
import {createBrowserFrameMotionCapture,browserFramePhases} from './browser-frame-motion.js';
import {browserFramePhaseRate} from './browser-game-speed.js';
import {createBrowserBallzPoseFrames,ballzPoseRect} from './browser-ballz-pose-frames.js';
import {createBrowserBallzPoseSource} from './browser-ballz-pose-source.js';
export function createBrowserFrameProducer({canvasFor,snapshot,sendPoses,sendPose=()=>{},poseWorker=null,interpolation='pose',now=()=>performance.now(),publishOnBind=true}){
  const bindings=new Map(),visibles=new Map(),pending=new Set(),overlays=new Map(),UPDATE=50,SAFETY=6;
  // phases: in-between frames per update for the selected frame rate (none at 20).
  let scheduled=false,capture=null,poses=null,frame=0,idleAt=now(),phases=browserFramePhases(60);
  // Options > Game Speed: the update interval is 50 ms divided by the speed.
  let selected=60,speed=1,update=UPDATE;
  let idleTimer=0;
  function idle(){idleAt=now();idleTimer=visibles.size&&phases.length?setTimeout(idle,2):0;}
  function idleMode(){if(!phases.length||!visibles.size){if(idleTimer)clearTimeout(idleTimer);idleTimer=0;}else if(poses&&!idleTimer)idle();}
  // The pose drawing worker's side of the capture (browser-ballz-pose-frames.js setRemote), or null without a link.
  // A pet is left to this thread for a while after the worker could not draw it (HOLD ms; a held toy is put down
  // again) and for longer after a published pose it drew differed from the native one (DISTRUST ms, then its replica
  // is learned again from nothing). After FAILURES such differences the pet stays with this thread for as long as
  // it is out: one may come from something a new replica cures, a second says this pet's replica cannot be trusted,
  // and a comparison is made only every few jobs.
  const HOLD=2000,DISTRUST=60000,FAILURES=2,SILENCE=2000,ROOM=20,ENTER=3,STAY=1;
  let remote=null,captureCost=null,local=0,room=0;
  const counts={jobs:0,needs:0,unsupported:0,verified:0,mismatches:0,captureOn:0,captureOff:0};
  function createRemote(owners){
   const source=createBrowserBallzPoseSource(owners),held=new Map(),posted=new WeakMap(),fruitless=new Map(),distrust=new WeakMap();let waiting=0,heard=now(),taught=false;
   poseWorker.listen(message=>{
    heard=now();
    if(message.k==='need'){
     counts.needs++;taught=true;const answers=source.answer(message.pet,message);if(!answers)return;
     const news=answers.added.length+answers.named.filter(item=>!item.retry).length+Object.keys(answers.globals).length,misses=news?0:(fruitless.get(message.pet)??0)+1;
     if(misses>=3){fruitless.delete(message.pet);held.set(message.pet,now()+HOLD);}else if(misses)fruitless.set(message.pet,misses);else fruitless.delete(message.pet);
     poseWorker.post({k:'answer',pet:message.pet,...answers},answers.added.filter(item=>item.bytes).map(item=>item.bytes.buffer));
    }else if(message.k==='unsupported'){counts.unsupported++;held.set(message.pet,now()+HOLD);}
    else if(message.k==='mismatch'){
     counts.mismatches++;const actor=source.reset(message.pet);
     if(actor){const record=distrust.get(actor)??{failures:0,until:0};record.failures++;record.until=now()+DISTRUST;distrust.set(actor,record);}
     poseWorker.post({k:'forget',pet:message.pet});
    }else if(message.k==='verified'){counts.verified++;source.verified(message.pet,message.sequence);}
    else if(message.k==='recycle'){waiting=0;source.recycle(message.buffer);}
   });
   return {
    live:()=>poseWorker.live(),
    wants(actor,ballz){
     posted.delete(actor);if(!poseWorker.live())return false;
     // A worker that keeps jobs and says nothing has stopped: everything is drawn here again.
     if(waiting&&now()-Math.max(heard,waiting)>SILENCE){poseWorker.fail();return false;}
     const record=distrust.get(actor);if(record&&(record.failures>=FAILURES||record.until>now()))return false;
     const id=source.petId(actor,ballz),until=id===undefined?undefined:held.get(id);
     if(until!==undefined){if(until>now())return false;held.delete(id);}
     for(const pet of source.expired())poseWorker.post({k:'forget',pet});
     return true;
    },
    capture:(actor,ballz,destination)=>source.capture(actor,ballz,destination),
    recordLocks:()=>source.recordLocks(),
    drawn(actor,previous,current){
     // A pose's rectangle lies in the step's two bounds.
     const r=ballzPoseRect(current.bounds),q=ballzPoseRect(previous.bounds),left=Math.min(r.left,q.left),top=Math.min(r.top,q.top),area={left,top,width:Math.max(r.right,q.right)-left,height:Math.max(r.bottom,q.bottom)-top};
     const part=current.replica,pose=s=>({frame:s.frame,points:s.points,bounds:s.bounds,count:s.count});source.settle(part);
     const job={k:'job',...part,phases,a:pose(previous),b:{...pose(current),state:current.state,draws:Float64Array.from(current.draws)},verify:part.verify?{area:{...current.area},under:current.under,native:current.native}:null};
     // What the replica learns with this job (a new pet's copies, a texture's block) is paid once.
     const news=part.learned.added.filter(item=>item.bytes).map(item=>item.bytes.buffer);if(part.learned.added.length)taught=true;
     poseWorker.post(job,[part.buffer,...news]);source.sent(part);counts.jobs++;if(!waiting)waiting=now();
     posted.set(actor,{pet:part.pet,sequence:part.sequence,area});
    },
    posted:actor=>posted.get(actor)??null,
    // Whether a replica was taught since the last call: that update's capture is not the usual one.
    taught(){const value=taught;taught=false;return value;},
    stats:()=>({...counts,captureCost}),
   };
  }
  function plan(busy,backing){
   const budget=update-busy-SAFETY,cost=poses.drawCost()??20,actors=poses.drawnActors(),renders=phases.length*cost;
   poses.setCapturing(phases.length>0&&budget>=renders);
   const offset=capture?.offset(backing);if(!offset||!phases.length||budget<renders)return [];
   return actors.filter(actor=>poses.continuous(actor)).map(actor=>({actor,current:poses.current(actor)}))
    .filter(({current})=>current&&current.native&&poses.sameBitmap(current.destination,offset.source))
    .slice(0,Math.floor(budget/renders))
    .map(({actor,current})=>({actor,current,dx:offset.dx+current.ox,dy:offset.dy+current.oy,area:{x:current.left+offset.dx+current.ox-24,y:current.top+offset.dy+current.oy-24,width:current.width+48,height:current.height+48}}));
  }
  // With the worker: the pets whose jobs left with this update, and those it does not draw under the rule above.
  function planAway(busy,backing){
   const budget=update-busy-SAFETY,cost=poses.drawCost()??20,actors=poses.drawnActors(),renders=phases.length*cost;
   const offset=capture?.offset(backing);if(!offset||!phases.length)return [];
   const placed=actors.filter(actor=>poses.continuous(actor)).map(actor=>({actor,current:poses.current(actor)}))
    .filter(({current})=>current&&current.native&&poses.sameBitmap(current.destination,offset.source))
    .map(({actor,current})=>({actor,current,job:remote.posted(actor),dx:offset.dx+current.ox,dy:offset.dy+current.oy,area:{x:current.left+offset.dx+current.ox-24,y:current.top+offset.dy+current.oy-24,width:current.width+48,height:current.height+48}}));
   const here=budget<renders?[]:placed.filter(p=>!p.job&&p.current.local).slice(0,Math.floor(budget/renders));
   return [...placed.filter(p=>p.job),...here];
  }
  // With the worker, once per publication. The capture is the only work the poses add to the update, so it is on
  // while the update interval has room for it: the time since the thread was last idle (busy, less the capture
  // just paid) plus the capture's measured cost stays inside the interval, with ENTER ms to spare before it is
  // switched on and STAY ms while it is on (a switch ends a capture run, and poses of different runs are not
  // joined). An update that fills the interval leaves the thread no idle time, busy grows past it and capture
  // goes off, as without the worker.
  function roomFor(busy,was,spent){return update-busy+(was?spent:0)-(captureCost??2);}
  function decide(busy){
   const spent=poses.captureSpent(),was=poses.capturing,usual=!remote.taught();
   // The cost is the usual capture's: an update that taught a replica is left out, and while capture is off the
   // estimate eases, so one dear update cannot keep capture off for good.
   if(was&&spent>0&&usual)captureCost=captureCost===null?spent:captureCost*0.8+spent*0.2;else if(!was&&captureCost!==null)captureCost=Math.max(0.5,captureCost*0.95);
   const on=phases.length>0&&roomFor(busy,was,spent)>=(was?STAY:ENTER);poses.setCapturing(on);counts[on?'captureOn':'captureOff']++;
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
  // With the worker: the frame's pets and the region their poses can touch, sent with the frame. Each pet has a
  // key its poses carry; the poses of a pet drawn here are made afterwards, within the deadline.
  function stepArea(actor){
   const pair=poses.snapshots(actor);if(!pair?.previous)return null;
   const r=ballzPoseRect(pair.current.bounds),q=ballzPoseRect(pair.previous.bounds),left=Math.min(r.left,q.left),top=Math.min(r.top,q.top);
   return {left,top,width:Math.max(r.right,q.right)-left,height:Math.max(r.bottom,q.bottom)-top};
  }
  function poseHeader(backing,visible,planned,id,deadline){
   const pets=planned.map(({current,job,dx,dy})=>({key:job?job.pet+':'+job.sequence:'here:'+id+':'+(++local),dx,dy,erase:{x:current.left+dx,y:current.top+dy,width:current.width,height:current.height,under:current.under,native:current.native},poses:[]}));
   let x0=Infinity,y0=Infinity,x1=-Infinity,y1=-Infinity;
   planned.forEach(({current,job,dx,dy},i)=>{
    const e=pets[i].erase,step=job?job.area:stepArea(planned[i].actor),a=step?{x:step.left+dx,y:step.top+dy,width:step.width,height:step.height}:e;
    for(const r of [e,a]){x0=Math.min(x0,r.x);y0=Math.min(y0,r.y);x1=Math.max(x1,r.x+r.width);y1=Math.max(y1,r.y+r.height);}
   });
   const state=canvasFor(backing);x0=Math.max(0,x0);y0=Math.max(0,y0);x1=Math.min(state.width,x1);y1=Math.min(state.height,y1);
   if(x0>=x1||y0>=y1)return;
   sendPoses(visible,{frame:id,x:x0,y:y0,width:x1-x0,height:y1-y0,base:state.getContext('2d').getImageData(x0,y0,x1-x0,y1-y0).data,pets});
   const here=planned.map((p,i)=>({...p,key:pets[i].key})).filter(p=>!p.job);if(!here.length)return;
   const framePhases=phases,binding=bindings.get(backing);
   setTimeout(()=>{
    if(phases!==framePhases||visibles.get(backing)!==visible||bindings.get(backing)!==binding)return;
    for(const {actor,key} of here)for(const t of phases){
     if(now()+(poses.drawCost()??20)>deadline)return;
     const output=poses.render(actor,t);
     if(output)sendPose(visible,{frame:id,key,t,left:output.left,top:output.top,width:output.width,height:output.height,pixels:output.pixels,mask:output.mask});
    }
   },0);
  }
  function present(){
   scheduled=false;
   // Publication and all backing surfaces share the original idle deadline.
   const busy=now()-idleAt,deadline=idleAt+update-SAFETY;
   const away=poses!==null&&remote?.live()===true;if(away)decide(busy);
   // The worker is asked for once publications that leave room to capture the pets being drawn outnumber the
   // others by ROOM.
   else if(remote&&phases.length&&poses.drawCost()!==null){room=Math.max(0,room+(roomFor(busy,false,0)>=ENTER?1:-1));if(room>=ROOM)poseWorker.want();}
   for(const backing of pending){
    const visible=visibles.get(backing);if(!visible)continue;
    const binding=bindings.get(backing),id=++frame,planned=poses?(away?planAway(busy,backing):plan(busy,backing)):[];
    const state=canvasFor(backing),taken=capture?.take(backing,planned.map(p=>p.area))??null,patch=phases.length?taken:null;
    const motion=patch&&{patch,base:state.getContext('2d').getImageData(patch.x,patch.y,patch.width,patch.height).data};
    // Overlays drawn with this frame slide as their actor's layer does (none without a patch).
    const own=overlays.get(backing)??null;if(own){overlays.delete(backing);for(const o of own){const slide=patch&&o.actor?capture.slide(o.actor):null;o.dx=slide?slide.dx:0;o.dy=slide?slide.dy:0;}}
    void snapshot(backing,visible,motion,id,own,()=>visibles.get(backing)===visible&&bindings.get(backing)===binding);
    if(planned.length&&away)poseHeader(backing,visible,planned,id,deadline);else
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
   poses(owners){if(interpolation!=='pose')return undefined;poses=createBrowserBallzPoseFrames(owners);poses.setCapturing(false);if(poseWorker){remote=createRemote(owners);poses.setRemote(remote);}idle();return poses;},
   setFrameRate(fps){selected=fps;phases=browserFramePhases(browserFramePhaseRate(selected,speed));capture?.setActive(phases.length>0);if(!phases.length)poses?.setCapturing(false);idleMode();},
   setGameSpeed(value){speed=value;update=UPDATE/speed;phases=browserFramePhases(browserFramePhaseRate(selected,speed));capture?.setActive(phases.length>0);if(!phases.length)poses?.setCapturing(false);idleMode();},
   pending:()=>pending.size,
   interpolating:()=>interpolation!=='off'&&phases.length>0,
   // The pose drawing worker's counters on this side, or null without one.
   poseWorker:()=>remote?{live:remote.live(),...remote.stats()}:null,
   // A placed element (see browser-frame-presenter.js overlay) goes with the next frame of backing.
   overlay(backing,record){const own=overlays.get(backing);if(own)own.push(record);else overlays.set(backing,[record]);},
  });
}
