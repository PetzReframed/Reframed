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
import {createBrowserBallzPoseFrames,ballzPoseStepArea} from './browser-ballz-pose-frames.js';
import {createBrowserBallzPoseSource} from './browser-ballz-pose-source.js';
const emptyPosePlan=Object.freeze([]);
const nativeRandomWord=value=>Number.isInteger(value)&&value>=0&&value<=32767&&!Object.is(value,-0);
function stationaryScenePose(scenePose){
 const a=scenePose?.a,b=scenePose?.b;
 if(!a||!b||a.count!==b.count)return false;
 const ab=a.bounds,bb=b.bounds;
 if(!ab||!bb||ab.field0!==bb.field0||ab.field4!==bb.field4||ab.field8!==bb.field8||ab.fieldc!==bb.fieldc)return false;
 const af=a.frame,bf=b.frame,ap=a.points,bp=b.points,count=b.count;
 if(!(af instanceof Uint8Array)||!(bf instanceof Uint8Array)||!(ap instanceof Uint8Array)||!(bp instanceof Uint8Array))return false;
 const radiiEnd=0x144+count*2,pointsEnd=count*10;
 if(af.length<radiiEnd||bf.length<radiiEnd||ap.length<pointsEnd||bp.length<pointsEnd)return false;
 for(let o=0;o<12;o++)if(af[o]!==bf[o])return false;
 for(let o=0x144;o<radiiEnd;o++)if(af[o]!==bf[o])return false;
 for(let at=0;at<pointsEnd;at+=10){
  if(ap[at]!==bp[at]||ap[at+1]!==bp[at+1]||ap[at+2]!==bp[at+2]||ap[at+3]!==bp[at+3]||ap[at+4]!==bp[at+4]||ap[at+5]!==bp[at+5])return false;
 }
 return true;
}
export {carryBrowserFrameOverlays} from './browser-frame-overlays.js';

export function createBrowserFrameProducer({canvasFor,readRgba=null,snapshot,sendPoses,sendPose=()=>{},transferLocalPoses=false,poseWorker=null,interpolation='pose',now=()=>performance.now(),publishOnBind=true,clipMotionToBitmap=false,packMotionLayers=null,managedIdle=false,gpuDrawing=null}){
  const bindings=new Map(),visibles=new Map(),overlays=new Map(),UPDATE=50,SAFETY=6;
  let pending=new Set(),publishing=new Set();
  // phases: in-between frames per update for the selected frame rate (none at 20).
  let scheduled=false,capture=null,poses=null,frame=0,idleAt=now(),phases=browserFramePhases(60);
  // General Options > Game Speed: the update interval is 50 ms divided by the speed.
  let selected=60,speed=1,update=UPDATE;
  let idleTimer=0,paused=false,pageHidden=false,scenePosesOn=gpuDrawing?.enabled===true;
  const scenePosesActive=()=>scenePosesOn&&Boolean(poses?.scenePoses);
  gpuDrawing?.subscribe?.(value=>{scenePosesOn=value===true;poses?.setScenePoses?.(scenePosesOn);if(scenePosesActive()&&phases.length>0)poses?.setCapturing(true);});
  const idleActive=()=>!paused&&!pageHidden&&Boolean(poses)&&phases.length>0&&visibles.size>0;
  function idle(){idleAt=now();idleTimer=setTimeout(idle,2);}
  function idleMode(){if(managedIdle){if(idleActive())idleAt=now();return;}if(!idleActive()){if(idleTimer)clearTimeout(idleTimer);idleTimer=0;}else if(!idleTimer)idle();}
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
   let source=createBrowserBallzPoseSource(owners),unlisten=null;
   const endpoints=new WeakMap(),layoutSequences=new WeakMap();let privateTransport=true;
   const held=new Map(),posted=new WeakMap(),fruitless=new Map(),distrust=new WeakMap();let waiting=null,heard=now(),taught=false;
   function dispose(){source=null;held.clear();fruitless.clear();waiting=null;taught=false;const remove=unlisten;unlisten=null;if(typeof remove==='function')remove();}
   unlisten=poseWorker.listen(message=>{
    if(!source)return;
    heard=now();
    if(message.k==='need'){
     counts.needs++;taught=true;const answers=source.answer(message.pet,message);if(!answers)return;
     const learned=answers.added.length>0||answers.named.some(item=>!item.retry)||Object.keys(answers.globals).length>0;
     const misses=learned?0:(fruitless.get(message.pet)??0)+1;
     if(misses>=3){fruitless.delete(message.pet);held.set(message.pet,now()+HOLD);}else if(misses)fruitless.set(message.pet,misses);else fruitless.delete(message.pet);
     const transfer=[];
     for(const item of answers.added)if(item.bytes)transfer.push(item.bytes.buffer);
     poseWorker.post({k:'answer',pet:message.pet,...answers},transfer);
    }else if(message.k==='unsupported'){counts.unsupported++;held.set(message.pet,now()+HOLD);}
    else if(message.k==='mismatch'){
     counts.mismatches++;const actor=source.reset(message.pet);
     if(actor){const record=distrust.get(actor)??{failures:0,until:0};record.failures++;record.until=now()+DISTRUST;distrust.set(actor,record);}
     poseWorker.post({k:'forget',pet:message.pet});
    }else if(message.k==='verified'){counts.verified++;source.verified(message.pet,message.sequence);}
    else if(message.k==='layoutMissing'){layoutSequences.delete(source.retryLayout(message.pet));}
    else if(message.k==='recycle'){waiting=null;source.recycle(message.buffer);}
   },dispose);
   return {
    dispose,live:()=>source!==null&&poseWorker.live(),
    wants(actor,ballz){
     posted.delete(actor);if(!source||!poseWorker.live())return false;
     // A worker that keeps jobs and says nothing has stopped: everything is drawn here again.
     if(waiting!==null&&now()-Math.max(heard,waiting)>SILENCE){poseWorker.fail();return false;}
     const record=distrust.get(actor);if(record&&(record.failures>=FAILURES||record.until>now()))return false;
     const id=source.petId(actor,ballz),until=id===undefined?undefined:held.get(id);
     if(until!==undefined){if(until>now())return false;held.delete(id);}
     const expired=source.expired(null);
     if(expired)for(const pet of expired)poseWorker.post({k:'forget',pet});
     return true;
    },
    capture:(actor,ballz,destination,state)=>source?.capture(actor,ballz,destination,state)??null,
    recordLocks:()=>source?.recordLocks()??(()=>{}),
    drawn(actor,previous,current,reusableCoordinates,privateActor){
     const activeSource=source;if(!activeSource)return;
     // A pose's rectangle lies in the step's two bounds.
     const area=ballzPoseStepArea(previous.bounds,current.bounds);
     const part=current.replica;
     activeSource.settle(part);
     const job={k:'job',...part,phases,
      b:{frame:current.frame,points:current.points,bounds:current.bounds,count:current.count,
       state:current.state,draws:reusableCoordinates?.(current)&&privateActor&&current.draws.every(nativeRandomWord)
        ?Uint16Array.from(current.draws):Float64Array.from(current.draws)},
      verify:part.verify?{area:{...current.area},under:current.under,native:current.native}:null,
     };
     // What the replica learns with this job (a new pet's copies, a texture's block) is paid once.
     const transfer=[part.buffer];
     // The replay list was packed for this job. The native capture keeps its original array.
     if(job.b.draws.byteLength)transfer.push(job.b.draws.buffer);
     for(const item of part.learned.added)if(item.bytes)transfer.push(item.bytes.buffer);
     if(part.learned.added.length)taught=true;
     const reuseLayout=privateTransport&&privateActor&&poseWorker.layoutReuse===true;
     if(reuseLayout||poseWorker.endpointReuse===true){
      job.keepEndpoint=true;
      const prior=endpoints.get(previous);
      if(prior?.pet===part.pet&&prior.sequence===part.sequence-1&&reusableCoordinates?.(previous)){
       job.aFrom=prior.sequence;
      }
      // An uninspected replica layout belongs solely to its source and a
      // change of node or range always constructs a different typed array.
      if(reuseLayout){
       if(!job.verify&&job.aFrom!==undefined&&layoutSequences.get(part.layout)===job.aFrom){
        delete job.layout;job.layoutFrom=job.aFrom;
       }else job.keepLayout=true;
      }
     }else privateTransport=false; // an adapter may have kept the full job
     job.a=job.aFrom===undefined
      ?{frame:previous.frame,points:previous.points,bounds:previous.bounds,count:previous.count}
      :{bounds:previous.bounds,count:previous.count};
     // post may fail synchronously and release this remote's source owner.
     const copied=poseWorker.post(job,transfer);activeSource.sent(part);counts.jobs++;if(!source)return;if(waiting===null)waiting=now();
     if(copied!==true)privateTransport=false;
     if(copied===true&&job.keepEndpoint)endpoints.set(current,{pet:part.pet,sequence:part.sequence});
     if(copied===true&&(job.keepLayout||job.layoutFrom!==undefined))layoutSequences.set(part.layout,part.sequence);
     posted.set(actor,{pet:part.pet,sequence:part.sequence,area});
     return copied===true;
    },
    posted:actor=>posted.get(actor)??null,
    // Whether a replica was taught since the last call: that update's capture is not the usual one.
    taught(){const value=taught;taught=false;return value;},
    stats:()=>({...counts,captureCost}),
   };
  }
  // Native windows can publish together. Keep unmatched actors available for the
  // next bitmap and share one update's allowance for local draws across them.
  function drawnForBatch(batch){return batch?(batch.actors??=poses.drawnActors()):poses.drawnActors();}
  function plan(busy,backing,batch){
   const budget=update-busy-SAFETY;
   if(scenePosesOn&&poses.scenePoses){
    if(!phases.length){poses.discardDrawnActors();poses.setCapturing(false);return emptyPosePlan;}
    const actors=drawnForBatch(batch);
    poses.setCapturing(true);
    if(!actors.length)return emptyPosePlan;
    const offset=capture?.offset(backing);if(!offset)return emptyPosePlan;
    const renders=phases.length*(poses.drawCost()??20);
    const localLimit=budget>=renders?Math.floor(budget/renders)-(batch?.localCount??0):0;
    let planned,canvas,localUsed=0;
    for(let i=0;i<actors.length;i++){
     const actor=actors[i];if(!actor||!poses.continuous(actor))continue;
     const current=poses.current(actor);
     if(!current?.native||!poses.sameBitmap(current.destination,offset.source))continue;
     if(!current.scenePose){
      if(!current.local||localUsed>=localLimit||poses.stationary?.(actor))continue;
     }else if(stationaryScenePose(current.scenePose))continue;
     const dx=offset.dx+current.ox,dy=offset.dy+current.oy;
     const item={actor,current,dx,dy,displayDx:offset.dx,displayDy:offset.dy,x:current.left+dx-24,y:current.top+dy-24,width:current.width+48,height:current.height+48};
     (planned??=[]).push(item);
     if(!current.scenePose){
      if((batch||localLimit-localUsed<actors.length-i)&&!visibleLocalPose(canvas??=canvasFor(backing),item))continue;
      localUsed++;
      if(batch){actors[i]=null;batch.localCount++;}
     }else if(batch&&visibleLocalPose(canvas??=canvasFor(backing),item))actors[i]=null;
    }
    return planned??emptyPosePlan;
   }
   const renders=phases.length&&phases.length*(poses.drawCost()??20);
   if(!phases.length||budget<renders){
    poses.discardDrawnActors();poses.setCapturing(false);return emptyPosePlan;
   }
   const actors=drawnForBatch(batch);
   poses.setCapturing(budget>=renders);
   if(!actors.length)return emptyPosePlan;
   const offset=capture?.offset(backing);if(!offset)return emptyPosePlan;
   const limit=Math.floor(budget/renders)-(batch?.localCount??0);
   let planned,used=0,canvas;
   for(let i=0;i<actors.length&&used<limit;i++){
    const actor=actors[i];if(!actor||!poses.continuous(actor))continue;
    const current=poses.current(actor);
    if(!current?.native||!poses.sameBitmap(current.destination,offset.source))continue;
    const dx=offset.dx+current.ox,dy=offset.dy+current.oy;
    const item={actor,current,dx,dy,x:current.left+dx-24,y:current.top+dy-24,width:current.width+48,height:current.height+48};
    (planned??=[]).push(item);
    // Keep the erase slot, but leave a wholly cropped pet's allowance and
    // batch ownership available to a later pet or another display.
    if((batch||limit-used<actors.length-i)&&!visibleLocalPose(canvas??=canvasFor(backing),item))continue;
    used++;
    if(batch){actors[i]=null;batch.localCount++;}
   }
   return planned??emptyPosePlan;
  }
  // With the worker: the pets whose jobs left with this update, and those it does not draw under the rule above.
  function planAway(busy,backing,batch){
   if(!phases.length){poses.discardDrawnActors();return emptyPosePlan;}
   const budget=update-busy-SAFETY,cost=poses.drawCost()??20,actors=drawnForBatch(batch),renders=phases.length*cost;
   if(!actors.length)return emptyPosePlan;
   const offset=capture?.offset(backing);if(!offset)return emptyPosePlan;
   const localLimit=Math.floor(budget/renders)||0;
   let planned,localCount=batch?.localCount??0,canvas;
   for(let i=0;i<actors.length;i++){
    const actor=actors[i];if(!actor)continue;
    const job=remote.posted(actor);
    if(!job&&localCount>=localLimit)continue;
    if(!poses.continuous(actor))continue;
    const current=poses.current(actor);
    if(!current?.native||(!job&&!current.local&&!current.scenePose)||!poses.sameBitmap(current.destination,offset.source))continue;
    const dx=offset.dx+current.ox,dy=offset.dy+current.oy;
    const item={actor,current,job,dx,dy,displayDx:offset.dx,displayDy:offset.dy,x:current.left+dx-24,y:current.top+dy-24,width:current.width+48,height:current.height+48};
    (planned??=[]).push(item);
    if((batch||(!job&&localLimit-localCount<actors.length-i))&&!visibleLocalPose(canvas??=canvasFor(backing),item)){
     // A remote reply joins the first header with its key. Reserve the key
     // for the display that can show this job, keeping the erase slot here.
     if(job)item.eraseOnly=true;
     continue;
    }
    if(batch)actors[i]=null;
    if(!job)localCount++;
   }
   if(batch)batch.localCount=localCount;
   // Worker replies are matched by key. Paint overlapping pets in native draw order.
   return planned??emptyPosePlan;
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
  function sendPoseReadback(backing,state,visible,binding,frame,framePhases,x,y,width,height,pets,ownedPlanes){
   const frontWeather=phases.length?capture?.weatherFor?.(backing)??null:null;
   let base,owned;
   if(frontWeather){
    const fallbackRead=(rx,ry,rw,rh)=>readRgba?.(backing,rx,ry,rw,rh)??state.getContext('2d').getImageData(rx,ry,rw,rh).data;
    base=frontWeather.readRgba(x,y,width,height,fallbackRead);owned=true;
   }else{
    const shadow=readRgba?.(backing,x,y,width,height);
    if(shadow){
     base=shadow;owned=true;
    }else{
     const context=state.getContext('2d'),read=context.getImageData;
     base=read.call(context,x,y,width,height).data;
     // Native OffscreenCanvas readback creates fresh ImageData. Adapters can
     // return retained storage, so they continue to publish without a transfer.
     const Offscreen2D=globalThis.OffscreenCanvasRenderingContext2D;
     owned=typeof Offscreen2D==='function'&&context instanceof Offscreen2D&&read===Offscreen2D.prototype.getImageData;
    }
   }
   if(phases!==framePhases||!binding()||binding.poseFrame!==frame)return;
   sendPoses(visible,{frame,x,y,width,height,base,pets,...(frontWeather?{weather:frontWeather.spec}:{})},owned?base.buffer:undefined,ownedPlanes);
  }
  function visiblePoseBounds(canvas){
   return {width:canvas.width,height:canvas.height,x0:Infinity,y0:Infinity,x1:-Infinity,y1:-Infinity};
  }
  function includePoseRect(bounds,x,y,width,height){
   const left=Math.max(0,x),top=Math.max(0,y),right=Math.min(bounds.width,x+width),bottom=Math.min(bounds.height,y+height);
   if(left>=right||top>=bottom)return false;
   bounds.x0=Math.min(bounds.x0,left);bounds.y0=Math.min(bounds.y0,top);
   bounds.x1=Math.max(bounds.x1,right);bounds.y1=Math.max(bounds.y1,bottom);
   return true;
  }
  function intersectsCanvas(canvas,rect,dx,dy){
   const x=rect.left+dx,y=rect.top+dy;
   return x<canvas.width&&y<canvas.height&&x+rect.width>0&&y+rect.height>0;
  }
  function visibleLocalPose(canvas,{current,actor,dx,dy,job}){
   if(intersectsCanvas(canvas,current,dx,dy))return true;
   // A pet may cross the canvas between two offscreen endpoints.
   const step=job?job.area:poses.stepArea(actor);
   return !step||intersectsCanvas(canvas,step,dx,dy);
  }
  function renderPoses(backing,visible,planned,id,deadline,binding){
   const framePhases=phases,state=canvasFor(backing);
   let first=0;
   while(first<planned.length&&!visibleLocalPose(state,planned[first]))first++;
   if(first===planned.length)return;
   const pets=[],ownedPlanes=transferLocalPoses?[]:undefined;
   let bounds=visiblePoseBounds(state);
   for(let i=0;i<planned.length;i++){
    const item=planned[i],{actor,current,dx,dy,displayDx=0,displayDy=0}=item;
    const paint=i===first||(i>first&&visibleLocalPose(state,item));
    if(current.scenePose){
     const erase={x:current.left+dx,y:current.top+dy,width:current.width,height:current.height,under:current.under,native:current.native};
     if(item.underBackground)erase.underBackground=item.underBackground;
     const step=poses.stepArea(actor);
     pets.push({erase,poses:[],scenePose:paint?current.scenePose:null,displayDx,displayDy});
     includePoseRect(bounds,erase.x,erase.y,erase.width,erase.height);
     const pad=current.scenePose.topology?.whiskers?.length>0?16:4;
     if(paint&&step)includePoseRect(bounds,step.left+dx-pad,step.top+dy-pad,step.width+pad*2,step.height+pad*2);
     continue;
    }
    const rendered=[],firstPlane=ownedPlanes?.length;
    const {x0,y0,x1,y1}=bounds;
    if(paint)for(const t of framePhases){
     if(now()+(poses.drawCost()??20)>deadline)break;
     const output=poses.render(actor,t,ownedPlanes,current.native);
     if(phases!==framePhases||!binding()||binding.poseFrame!==id)return;
     if(!output)break;
     const pose={t,x:output.left+dx,y:output.top+dy,width:output.width,height:output.height,pixels:output.pixels,mask:output.mask};
     rendered.push(pose);
     includePoseRect(bounds,pose.x,pose.y,pose.width,pose.height);
    }
    // Keep native erase records in paint order, including culled pets.
    if(!paint||rendered.length===framePhases.length){
     const erase={x:current.left+dx,y:current.top+dy,width:current.width,height:current.height,under:current.under,native:current.native};
     if(item.underBackground)erase.underBackground=item.underBackground;
     pets.push({erase,poses:rendered});
     includePoseRect(bounds,erase.x,erase.y,erase.width,erase.height);
    }else{
     bounds.x0=x0;bounds.y0=y0;bounds.x1=x1;bounds.y1=y1;
     if(ownedPlanes)ownedPlanes.length=firstPlane;
    }
   }
   if(!pets.length||phases!==framePhases||!binding()||binding.poseFrame!==id)return;
   // A drawing callback can resize the backing. Clip to its final dimensions
   // in that case, including any accepted pose that was outside the old size.
   if(bounds.width!==state.width||bounds.height!==state.height){
    bounds=visiblePoseBounds(state);
    for(const {erase,poses} of pets){
     includePoseRect(bounds,erase.x,erase.y,erase.width,erase.height);
     for(const r of poses)includePoseRect(bounds,r.x,r.y,r.width,r.height);
    }
   }
   const {x0,y0,x1,y1}=bounds;
   if(x0>=x1||y0>=y1)return;
   sendPoseReadback(backing,state,visible,binding,id,framePhases,x0,y0,x1-x0,y1-y0,pets,ownedPlanes);
  }
  // With the worker: the frame's pets and the region their poses can touch, sent with the frame. Each pet has a
  // key its poses carry; the poses of a pet drawn here are made afterwards, within the deadline.
  function poseHeader(backing,visible,planned,id,deadline,binding){
   const framePhases=phases,state=canvasFor(backing),bounds=visiblePoseBounds(state);
   for(const item of planned){
    const {actor,current,job,dx,dy}=item;
    const step=job?job.area:poses.stepArea(actor);
    const currentVisible=includePoseRect(bounds,current.left+dx,current.top+dy,current.width,current.height);
    if(step){
     const stepVisible=includePoseRect(bounds,step.left+dx,step.top+dy,step.width,step.height);
     if(!job&&!currentVisible&&!stepVisible)item.offscreen=true;
    }
   }
   const {x0,y0,x1,y1}=bounds;
   if(x0>=x1||y0>=y1)return;
   const pets=planned.map(({current,job,eraseOnly,dx,dy,displayDx=0,displayDy=0,underBackground,offscreen})=>({
    key:(eraseOnly||current.scenePose)?undefined:job?job.pet+':'+job.sequence:'here:'+id+':'+(++local),
    dx,dy,displayDx,displayDy,
    ...(current.scenePose&&!eraseOnly&&!offscreen?{scenePose:current.scenePose}:{}),
    erase:{x:current.left+dx,y:current.top+dy,width:current.width,height:current.height,under:current.under,native:current.native,...(underBackground?{underBackground}:{})},
    poses:[]
   }));
   sendPoseReadback(backing,state,visible,binding,id,framePhases,x0,y0,x1-x0,y1-y0,pets);
   if(phases!==framePhases||!binding()||binding.poseFrame!==id)return;
   let here=null;for(let i=0;i<planned.length;i++){const p=planned[i];if(!p.job&&!p.offscreen&&!p.current.scenePose)(here??=[]).push({actor:p.actor,current:p.current,key:pets[i].key});}if(!here)return;
   setTimeout(()=>{
    for(const {actor,key,current} of here)for(const t of framePhases){
     if(phases!==framePhases||!binding()||binding.poseFrame!==id)return;
     if(now()+(poses.drawCost()??20)>deadline)return;
     const ownedPlanes=transferLocalPoses?[]:undefined,output=poses.render(actor,t,ownedPlanes,current.native);
     if(phases!==framePhases||!binding()||binding.poseFrame!==id)return;
     if(output)sendPose(visible,{frame:id,key,t,left:output.left,top:output.top,width:output.width,height:output.height,pixels:output.pixels,mask:output.mask},ownedPlanes);
    }
   },0);
  }
  function present(){
   scheduled=false;
   // Publication and all backing surfaces share the original idle deadline.
   const busy=now()-idleAt,deadline=idleAt+update-SAFETY;
   const away=poses!==null&&remote?.live()===true;if(away)decide(busy);
   // The pose replica worker is requested only when display-list GPU scene poses are off.
   else if(remote&&!scenePosesActive()&&phases.length&&poses.drawCost()!==null){room=Math.max(0,room+(roomFor(busy,false,0)>=ENTER?1:-1));if(room>=ROOM)poseWorker.want();}
   // A snapshot may invalidate its own canvas. Queue that change for the next
   // publication while still coalescing changes to canvases awaiting this one.
   const next=publishing;publishing=pending;pending=next;
   const batch=poses&&publishing.size>1?{actors:null,localCount:0}:null;
   try{
    for(const backing of publishing){
     publishing.delete(backing);
     const visible=visibles.get(backing);if(!visible)continue;
     const binding=bindings.get(backing),id=++frame,framePhases=phases;
     binding.poseFrame=id;
     const planned=poses?(away?planAway(busy,backing,batch):plan(busy,backing,batch)):emptyPosePlan;
     if(planned.length&&capture?.background){
      const offset=capture.offset(backing);
      if(offset)for(const item of planned){
       const under=capture.backgroundUnder(item.actor,offset.source);
       if(under)item.underBackground={x:under.left+offset.dx,y:under.top+offset.dy,width:under.width,height:under.height,mask:under.mask};
      }
     }
     const taken=capture?.take(backing,planned)??null,patch=phases.length?taken:null;
     const frontWeather=patch?capture?.weatherFor?.(backing)??null:null;
     let motion=null;
     if(patch){
      const canvas=canvasFor(backing);
      // The stock presenter sizes the visible canvas to this publication's bitmap.
      // An entirely hidden sweep still supplies the overlay controls' displacement.
      const hidden=clipMotionToBitmap&&patch.x===(patch.x|0)&&patch.y===(patch.y|0)&&canvas.width>0&&canvas.height>0&&
       (patch.x+patch.width<=0||patch.y+patch.height<=0||patch.x>=canvas.width||patch.y>=canvas.height);
      if(!hidden){
       if(frontWeather)patch.weather=frontWeather.spec;
       const fallbackRead=(rx,ry,rw,rh)=>readRgba?.(backing,rx,ry,rw,rh)??canvas.getContext('2d').getImageData(rx,ry,rw,rh).data;
       const base=frontWeather?frontWeather.readRgba(patch.x,patch.y,patch.width,patch.height,fallbackRead):fallbackRead(patch.x,patch.y,patch.width,patch.height);
       motion={patch,base};
      }
     }
     // Readback can replace the window. Its successor owns any newly queued overlays.
     if(!binding())continue;
     // Overlays drawn with this frame slide as their actor's layer does (none without a patch).
     const own=overlays.get(backing)??null;if(own){overlays.delete(backing);for(const o of own){const slide=patch&&o.actor?capture.slide(o.actor):null;o.dx=slide?slide.dx:0;o.dy=slide?slide.dy:0;}}
     void snapshot(backing,visible,motion,id,own,binding,planned.length>0);
     if(!planned.length||phases!==framePhases||!binding()||binding.poseFrame!==id)continue;
     if(away)poseHeader(backing,visible,planned,id,deadline,binding);
     else if(planned.every(p=>p.current?.scenePose))renderPoses(backing,visible,planned,id,deadline,binding);
     else setTimeout(()=>{if(phases===framePhases&&binding()&&binding.poseFrame===id)renderPoses(backing,visible,planned,id,deadline,binding);},0);
    }
   }finally{publishing.clear();}
  }
  function invalidate(backing,blit){const binding=bindings.get(backing);if(!binding)return;binding.poseFrame=0;capture?.display(backing,blit);if(publishing.has(backing))return;pending.add(backing);if(!scheduled){scheduled=true;queueMicrotask(present);}}
  return Object.freeze({
   bind(backing,visible){
    if(visibles.has(backing))throw Error('Frame presenter backing is already bound.');
    const current=()=>bindings.get(backing)===current;
    visibles.set(backing,visible);bindings.set(backing,current);
    idleMode();
    if(publishOnBind)invalidate(backing);
   },
   unbind(backing){visibles.delete(backing);bindings.delete(backing);pending.delete(backing);publishing.delete(backing);overlays.delete(backing);capture?.unbind(backing);if(!visibles.size&&idleTimer){clearTimeout(idleTimer);idleTimer=0;}},
   invalidate,
   motion(surface){if(interpolation==='off')return undefined;capture=createBrowserFrameMotionCapture({surface,viewportFor:clipMotionToBitmap?canvasFor:null,packMotionLayers});capture.setActive(phases.length>0);return capture;},
   poses(owners){if(interpolation!=='pose')return undefined;remote?.dispose();remote=null;poses=createBrowserBallzPoseFrames(owners,()=>managedIdle?idleActive():idleTimer!==0);poses.setScenePoses?.(scenePosesOn);poses.setCapturing(scenePosesActive()&&phases.length>0);if(poseWorker){remote=createRemote(owners);poses.setRemote(remote,{reportsCopies:poseWorker.reportsCopies===true});}idleMode();return poses;},
   markIdle(){idleAt=now();},
   setFrameRate(fps){if(fps===selected)return;phases=browserFramePhases(fps,speed);selected=fps;capture?.setActive(phases.length>0);if(!phases.length)poses?.setCapturing(false);idleMode();},
   setPaused(value){paused=Boolean(value);idleMode();},
   setPageHidden(value){pageHidden=Boolean(value);idleMode();},
   setGameSpeed(value){if(value===speed)return;phases=browserFramePhases(selected,value);speed=value;update=UPDATE/speed;capture?.setActive(phases.length>0);if(!phases.length)poses?.setCapturing(false);idleMode();},
   pending:()=>pending.size+publishing.size,
   interpolating:()=>interpolation!=='off'&&phases.length>0,
   // The pose drawing worker's counters on this side, or null without one.
   poseWorker:()=>remote?{live:remote.live(),...remote.stats()}:null,
   // A placed element (see browser-frame-presenter.js overlay) goes with the next frame of backing.
   overlay(backing,record){const own=overlays.get(backing);if(own)own.push(record);else overlays.set(backing,[record]);},
  });
}
