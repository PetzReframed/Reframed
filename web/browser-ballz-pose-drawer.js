// The pose drawing worker's work, without the worker around it (browser-ballz-pose-worker.js is the worker;
// tests drive this directly). Presentation only.
//
// toGame(message, transfer) and toPage(message, transfer) send; receive(message) takes the game's messages:
// - {k:'job', pet, sequence, phases, a, b, replica part, verify?:{area, under, native}}: one pet's step of one update.
//   The poses are drawn first phase first across the pets waiting, each posted to the page as it is done:
//   {k:'pose', pet, sequence, t, left, top, width, height, pixels, mask}. A job replaced by the pet's next one is
//   dropped, and so is one older than STALE ms (its frame is no longer showing).
// - {k:'answer', pet, added, named, globals}: the game's reply to {k:'need', pet, tokens | globals}.
// - {k:'forget', pet}: the pet's replica is discarded.
// A draw that misses a pointer word or a global asks for it ({k:'need'}) and that job gives no pose; the draw is
// tried again with each answer until it completes ({k:'learned'}), so a new pet's replica is whole within a few
// updates. An answer that reaches the replica while a job waits to be drawn brings copies that job's bytes were
// taken without: that job only teaches too. A draw the replica cannot do reports {k:'unsupported', pet, reason}.
// A job with verify draws the published pose first and compares it with the native pixels: {k:'verified', pet,
// sequence}, or {k:'mismatch', pet} if they differ. After a mismatch that job gives no pose and the replica draws
// nothing more: the pet's later jobs are dropped until the game's forget.
// Every job's buffer goes back to the game ({k:'recycle', buffer}).
import {createBrowserBallzPoseReplica,BallzPoseMissing,ballzPoseMatchesNative} from './browser-ballz-pose-replica.js';

const STALE=150;
export function createBrowserBallzPoseDrawer({toGame,toPage,now=()=>performance.timeOrigin+performance.now(),defer,createReplica=createBrowserBallzPoseReplica}){
 const pets=new Map(),counts={jobs:0,poses:0,dropped:0,stale:0,learning:0,needs:0,unsupported:0,mismatches:0,verified:0};
 let queue=[],pumping=false,order=0;
 const pet=id=>{let p=pets.get(id);if(!p){p={replica:createReplica(),have:[0,0],learning:null,job:null,failed:false};pets.set(id,p);}return p;};
 function recycle(job){if(job.buffer&&!job.recycled){job.recycled=true;if(job.buffer.byteLength)toGame({k:'recycle',buffer:job.buffer},[job.buffer]);}}
 function finish(job){job.left--;if(job.left<=0&&pets.get(job.pet)?.learning!==job)recycle(job);}
 function learn(p,learned){p.replica.learn(learned);p.have=[Math.max(p.have[0],learned.upTo[0]),Math.max(p.have[1],learned.upTo[1])];}
 // Draws for the game's answers until the draw completes or misses nothing new.
 function study(id,p,job,missed=null){
  try{if(missed)throw missed;p.replica.render(job,1);p.learning=null;toGame({k:'learned',pet:id});recycle(job);}
  catch(error){
   if(error instanceof BallzPoseMissing){p.learning=job;counts.needs++;toGame({k:'need',pet:id,[error.kind==='global'?'globals':'tokens']:[error.key]});}
   else{p.learning=null;counts.unsupported++;toGame({k:'unsupported',pet:id,reason:String(error?.message??error)});recycle(job);}
  }
 }
 // Whether the replica holds a copy this job's bytes were taken without (it came with an answer).
 const behind=(p,job)=>p.have[0]>job.learned.upTo[0]||p.have[1]>job.learned.upTo[1];
 function run(task){
  const {job,t,verify}=task,p=pets.get(job.pet);
  if(!p||p.job!==job||job.failed){finish(job);return;}
  if(now()-job.at>STALE){counts.stale++;finish(job);return;}
  // An answer came while the job waited: the job only teaches, as one that arrives after the answer does.
  if(behind(p,job)){job.failed=true;counts.learning++;study(job.pet,p,job);finish(job);return;}
  try{
   const output=p.replica.render(job,t);
   if(verify){
    if(ballzPoseMatchesNative(output,job.verify.area,job.verify.under,job.verify.native)){counts.verified++;toGame({k:'verified',pet:job.pet,sequence:job.sequence});}
    else{job.failed=true;p.failed=true;counts.mismatches++;toGame({k:'mismatch',pet:job.pet});}
   }else if(output){counts.poses++;toPage({k:'pose',pet:job.pet,sequence:job.sequence,t,left:output.left,top:output.top,width:output.width,height:output.height,pixels:output.pixels,mask:output.mask},[output.pixels.buffer,output.mask.buffer]);}
  }catch(error){
   job.failed=true;
   if(error instanceof BallzPoseMissing){counts.learning++;study(job.pet,p,job,error);finish(job);return;}
   counts.unsupported++;toGame({k:'unsupported',pet:job.pet,reason:String(error?.message??error)});
  }
  finish(job);
 }
 function pump(){
  pumping=false;if(!queue.length)return;
  // The earliest phase first; among equal phases, the job that came first.
  let best=0;for(let i=1;i<queue.length;i++)if(queue[i].rank<queue[best].rank||(queue[i].rank===queue[best].rank&&queue[i].order<queue[best].order))best=i;
  const [task]=queue.splice(best,1);run(task);
  if(queue.length&&!pumping){pumping=true;defer(pump);}
 }
 function receive(message){
  if(message.k==='job'){
   const p=pet(message.pet),job=message;counts.jobs++;job.at=now();
   // A replica whose published pose differed from the native one draws nothing more.
   if(p.failed){recycle(job);return;}
   // The pet's earlier job is over: its frame has been replaced.
   const before=queue.length;queue=queue.filter(task=>{if(task.job.pet!==job.pet)return true;finish(task.job);return false;});counts.dropped+=before-queue.length;
   if(p.learning&&p.learning!==job){const old=p.learning;p.learning=null;recycle(old);}
   p.job=job;
   // A copy the replica learned after this job's bytes were taken has no bytes in it: the job only teaches.
   const late=behind(p,job);
   learn(p,job.learned);
   if(late){counts.learning++;job.left=1;study(job.pet,p,job);return;}
   const tasks=[...(job.verify?[{job,t:1,verify:true,rank:-1}]:[]),...job.phases.map((t,rank)=>({job,t,verify:false,rank}))];
   job.left=tasks.length;for(const task of tasks){task.order=order++;queue.push(task);}
   if(!tasks.length)recycle(job);
   if(!pumping){pumping=true;defer(pump);}
  }else if(message.k==='answer'){
   const p=pets.get(message.pet);if(!p)return;
   const news=(message.added?.length??0)+(message.named?.filter(item=>!item.retry).length??0)+Object.keys(message.globals??{}).length;
   learn(p,message);
   const job=p.learning;if(!job)return;
   Object.assign(job.globals,message.globals);
   if(news)study(message.pet,p,job);else{p.learning=null;recycle(job);}
  }else if(message.k==='forget'){
   const p=pets.get(message.pet);if(!p)return;
   queue=queue.filter(task=>{if(task.job.pet!==message.pet)return true;finish(task.job);return false;});
   if(p.learning)recycle(p.learning);pets.delete(message.pet);
  }
 }
 return {receive,stats:()=>({...counts,pets:pets.size,queued:queue.length})};
}
