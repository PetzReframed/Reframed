import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {runSavedPetWorldOriginal} from './native-saved-pet-world-runner.js';
import {createNativeWorldUpdate} from '../../web/petz/native-world-update.js';
import {createNativeWorldRendererSurfaces} from '../../web/petz/native-world-renderer-surfaces.js';
import {createBrowserFrameProducer} from '../../web/petz/browser-frame-producer.js';
import {createBrowserBallzPoseDrawer} from '../../web/petz/browser-ballz-pose-drawer.js';

// Gate for the pose drawing worker (browser-ballz-pose-worker.js), with the worker's work run in this thread: the
// producer's capture, the jobs, the worker's questions and the game's answers cross as structured clones, as
// between threads. Two pets built by port code run the same ordinary updates twice, once with pose capture off
// and once with every step going to the drawer. The back surface after every update, every shared random value
// and the goal/plan frequencies must be identical: the capture reads, and nothing the drawer does reaches the
// game. The drawer must deliver poses, and every published pose it draws to check itself must equal the native
// pixels. PETZ_POSE_WORKER_SPECIES=pig|bunny|cat|dog (pig), PETZ_POSE_WORKER_UPDATES (60).
const SETS={
 pig:[{name:'Sow',species:'dog',breed:'Pig',sex:'female',age:60,lnzSeed:18,pigsBunnies:true},{name:'Boar',species:'dog',breed:'Pig',sex:'male',age:60,lnzSeed:68,pigsBunnies:true}],
 bunny:[{name:'Doe',species:'cat',breed:'Bunny',sex:'female',age:60,lnzSeed:18,pigsBunnies:true},{name:'Buck',species:'cat',breed:'Bunny',sex:'male',age:60,lnzSeed:68,pigsBunnies:true}],
 cat:[{name:'Tom',species:'cat',breed:'B+W Shorthair',sex:'male',age:33},{name:'Tib',species:'cat',breed:'Siamese',sex:'female',age:45}],
 dog:[{name:'Rex',species:'dog',breed:'Scottie',sex:'male',age:51},{name:'Bess',species:'dog',breed:'Scottie',sex:'female',age:51}],
};
const pets=SETS[process.env.PETZ_POSE_WORKER_SPECIES??'pig'],updates=Number(process.env.PETZ_POSE_WORKER_UPDATES??60);
const digest=bytes=>createHash('sha256').update(bytes).digest('hex');
// The second test's updates (PETZ_POSE_WORKER_ORDER_UPDATES, 150), and a step by its content: the job's two snapshots.
const orderUpdates=Number(process.env.PETZ_POSE_WORKER_ORDER_UPDATES??150),view=array=>new Uint8Array(array.buffer,array.byteOffset,array.byteLength);
const stepKey=job=>digest(Buffer.concat([job.a.frame,job.a.points,job.b.frame,job.b.points,job.b.state,view(job.b.draws),Buffer.from(JSON.stringify([job.a.bounds,job.b.bounds]))]));

// swap: {at, updates, make}: this run has its own number of updates and make(owners) is called before update `at`.
async function run(context,withWorker,swap=null){
 let surface=null,result=null;
 await runSavedPetWorldOriginal(true,context,{tickCount:2,primaryPet:pets[0],companionPet:pets[1],createWindowHandle:owners=>{surface=owners.surface;return {};},afterLiveTicks:async({world,heap,shell,actor,companionActor})=>{
  // Bunny.cat's sound list names recordings that never shipped (none.wav): the game plays nothing and reports it.
  const strict=world.reportSoundPlaybackError;world.reportSoundPlaybackError=(a,code,detail)=>{if(code!=='sound-file-not-found'||!/\\none\.wav$/i.test(detail.filename))strict(a,code,detail);};
  const draws=[],shared=world.nextRandom;world.nextRandom=()=>{const value=shared();draws.push(value);return value;};
  // The link both ways, in one thread.
  const toDrawer=[],toGame=[],turns=[],poses=[],listeners=[];let failed=false;
  const drawer=createBrowserBallzPoseDrawer({toGame:(message,transfer=[])=>toGame.push(structuredClone(message,{transfer})),toPage:(message,transfer=[])=>poses.push(structuredClone(message,{transfer})),defer:fn=>turns.push(fn),now:()=>0});
  const link={attach(){},live:()=>withWorker&&!failed,listen:fn=>listeners.push(fn),fail(){failed=true;},post:(message,transfer=[])=>toDrawer.push(structuredClone(message,{transfer}))};
  function settle(){for(let n=0;toDrawer.length||toGame.length||turns.length;n++){assert.ok(n<100000,'the exchange ends');if(toDrawer.length)drawer.receive(toDrawer.shift());else if(turns.length)turns.shift()();else{const message=toGame.shift();for(const fn of listeners)fn(message);}}}
  const producer=createBrowserFrameProducer({canvasFor:()=>{throw Error('no canvas in this gate');},snapshot(){},sendPoses(){},poseWorker:link});
  const frames=producer.poses({world,heap,surface});world.nativeBallzPoseFrames=frames;frames.setCapturing(withWorker);
  const backHash=()=>digest(surface.bitmapPixels(surface.bitmapForSurface(world.global668e30.fieldc)));
  const goal=a=>{const g=a.execution.field3d50?.field14?.[0];return g?`${g.field4}/${g.field44}`:'-';};
  const update=createNativeWorldUpdate(shell,world),hashes=[],seen=new Map();
  for(let tick=0;tick<(swap?.updates??updates);tick++){
   if(tick===swap?.at)swap.make({world,heap,drawer,poses});
   update.update();hashes.push(backHash());
   for(const [who,a] of [['first',actor],['second',companionActor]])seen.set(who+':'+goal(a),(seen.get(who+':'+goal(a))??0)+1);
   settle();
  }
  result={hashes,draws:digest(Uint32Array.from(draws)),drawCount:draws.length,frequencies:[...seen].sort(),poses:poses.length,phases:[...new Set(poses.map(pose=>pose.t.toFixed(3)))].sort(),drawer:drawer.stats(),worker:producer.poseWorker(),failed};
  return null;
 }});
 return result;
}

test('the pose drawing worker leaves the simulation, its frames and its random stream unchanged',{timeout:1800000},async context=>{
 const plain=await run(context,false);if(!plain)return;
 const worked=await run(context,true);
 context.diagnostic(`poses ${worked.poses} at ${worked.phases.join(' ')}, drawer ${JSON.stringify(worked.drawer)}, game side ${JSON.stringify(worked.worker)}`);
 assert.equal(plain.poses,0);
 assert.deepEqual(worked.frequencies,plain.frequencies,'goal/plan frequencies');
 assert.equal(worked.drawCount,plain.drawCount,'shared random draw count');assert.equal(worked.draws,plain.draws,'shared random sequence');
 assert.deepEqual(worked.hashes,plain.hashes,'back surface after every update');
 assert.equal(worked.failed,false,'the link stays up');
 assert.ok(worked.poses>0,'poses are delivered');assert.deepEqual(worked.phases,['0.333','0.667']);
 assert.ok(worked.drawer.verified>0,'published poses were drawn and compared with the native pixels');
 assert.equal(worked.drawer.mismatches,0,'every compared pose equals the native pixels');
});

// The exchange in other orders than the first test's. In both runs the clock the game's side reads for a pet's
// expiry jumps past it at every update, so each sweep forgets every pet not yet captured in that update: pets are
// learned again and again under new numbers, several in one update, with a job or a question of the old number still
// on its way. The second run also holds back the game's answer to the last question of each learning (counted in the
// first run) and to every later question until that pet's next job has been posted, and the drawer receives the job
// and then the answer before it draws anything: a busy game thread and a busy drawing thread.
async function ordered(context,finals){
 let surface=null,result=null,skew=0;const real=performance.now;performance.now=()=>real.call(performance)+skew;
 try{
  await runSavedPetWorldOriginal(true,context,{tickCount:2,primaryPet:pets[0],companionPet:pets[1],createWindowHandle:owners=>{surface=owners.surface;return {};},afterLiveTicks:async({world,heap,shell})=>{
   const strict=world.reportSoundPlaybackError;world.reportSoundPlaybackError=(a,code,detail)=>{if(code!=='sound-file-not-found'||!/\\none\.wav$/i.test(detail.filename))strict(a,code,detail);};
   const toDrawer=[],toGame=[],turns=[],listeners=[],steps=new Map(),poses=new Map(),asked=new Map(),learned=new Map(),forgotten=new Map();let failed=false,tick=0,crossed=0;
   const drawer=createBrowserBallzPoseDrawer({defer:fn=>turns.push(fn),now:()=>0,
    toGame(message,transfer=[]){
     const copy=structuredClone(message,{transfer});
     if(message.k==='need'){const n=(asked.get(message.pet)??0)+1;asked.set(message.pet,n);copy.late=finals!==null&&n>=(finals.get(message.pet)??Infinity);}
     if(message.k==='learned'&&!learned.has(message.pet))learned.set(message.pet,asked.get(message.pet)??0);
     toGame.push(copy);
    },
    toPage(message){poses.set(steps.get(message.pet+':'+message.sequence)+':'+message.t.toFixed(3),digest(Buffer.concat([message.pixels,message.mask,Buffer.from(JSON.stringify([message.left,message.top,message.width,message.height]))])));}});
   const link={attach(){},live:()=>!failed,listen:fn=>listeners.push(fn),fail(){failed=true;},want(){},post(message,transfer=[]){
    if(message.k==='job')steps.set(message.pet+':'+message.sequence,stepKey(message));
    if(message.k==='forget')forgotten.set(tick,(forgotten.get(tick)??0)+1);
    toDrawer.push(structuredClone(message,{transfer}));
   }};
   const hear=message=>{for(const fn of listeners)fn(message);};
   function settle(){
    // The held questions of the pets whose next job has just been posted: their answers follow that job.
    const posted=new Set(toDrawer.filter(message=>message.k==='job').map(message=>message.pet)),kept=[];
    while(toGame.length){const message=toGame.shift();if(!message.late)hear(message);else if(!posted.has(message.pet))kept.push(message);else{const before=toDrawer.length;hear(message);if(toDrawer.length>before)crossed++;}}
    toGame.push(...kept);while(toDrawer.length)drawer.receive(toDrawer.shift());while(turns.length)turns.shift()();
    // Everything else as in the first test.
    for(let n=0;toDrawer.length||turns.length||toGame.some(message=>!message.late);n++){
     assert.ok(n<100000,'the exchange ends');
     if(toDrawer.length)drawer.receive(toDrawer.shift());else if(turns.length)turns.shift()();else hear(toGame.splice(toGame.findIndex(message=>!message.late),1)[0]);
    }
   }
   const producer=createBrowserFrameProducer({canvasFor:()=>{throw Error('no canvas in this gate');},snapshot(){},sendPoses(){},poseWorker:link,now:()=>tick*50});
   const frames=producer.poses({world,heap,surface});world.nativeBallzPoseFrames=frames;frames.setCapturing(true);
   const backHash=()=>digest(surface.bitmapPixels(surface.bitmapForSurface(world.global668e30.fieldc)));
   const update=createNativeWorldUpdate(shell,world),hashes=[];
   for(tick=0;tick<orderUpdates;tick++){skew+=11000;update.update();hashes.push(backHash());settle();}
   result={hashes,poses,finals:learned,crossed,forgets:[...forgotten.values()].reduce((a,b)=>a+b,0),together:Math.max(0,...forgotten.values()),drawer:drawer.stats(),worker:producer.poseWorker(),failed};
   return null;
  }});
 }finally{performance.now=real;}
 return result;
}

test('late answers and pets learned again together leave every delivered pose as in the usual order',{timeout:1800000},async context=>{
 const usual=await ordered(context,null);if(!usual)return;
 const late=await ordered(context,usual.finals);
 let same=0,alone=0;
 for(const [key,pose] of late.poses){const expected=usual.poses.get(key);if(expected===undefined){alone++;continue;}assert.equal(pose,expected,'a pose drawn around a late answer is the pose of the usual order for that step');same++;}
 context.diagnostic(`usual order: poses ${usual.poses.size}, forgets ${usual.forgets} (${usual.together} in one update), drawer ${JSON.stringify(usual.drawer)}; late answers: ${late.crossed} behind a job taken before them, poses ${late.poses.size} (${same} compared, ${alone} of steps the usual order gave none), forgets ${late.forgets}, drawer ${JSON.stringify(late.drawer)}`);
 for(const [name,r] of [['usual',usual],['late',late]]){
  assert.equal(r.failed,false,name+': the link stays up');assert.equal(r.drawer.mismatches,0,name+': every compared pose equals the native pixels');
  assert.ok(r.drawer.verified>0,name+': published poses were compared');assert.ok(r.together>=2,name+': several pets were learned again in one update');
 }
 assert.deepEqual(late.hashes,usual.hashes,'back surface after every update');
 assert.ok(late.crossed>=2,'answers reached the drawer behind a job taken before them');assert.ok(same>0,'poses of the same steps were compared');
});

// A pet's destination can become another surface while its replica lives. The renderer's screen surface is made
// anew here as the application's start makes it (48dd40; the earlier one is not released: the fixture has no
// release service). Every replica must go on, drawing into and reading the bitmap that stands for the new surface.
test('a new destination surface under living replicas: they go on and no published pose differs',{timeout:1800000},async context=>{
 let before=null;
 const result=await run(context,true,{at:80,updates:130,make({world,heap,drawer,poses}){
  const surfaces=createNativeWorldRendererSurfaces(world),bytes=heap.bytes(world.getShell()),data=new DataView(bytes.buffer,bytes.byteOffset,bytes.length),amount=world.global668e20;
  const rect={field0:data.getInt32(0x288,true)-amount,field4:data.getInt32(0x28c,true)-amount,field8:data.getInt32(0x290,true)+amount,fieldc:data.getInt32(0x294,true)+amount};
  const raw=world.allocateNativePetConstruction(0xac);heap.bytes(raw).fill(0);const made=surfaces.constructSurface(raw);surfaces.initializeSurface(made,rect,24,1,1,1);
  world.global668e30.fieldc=made;before={...drawer.stats(),poses:poses.length};
 }});
 if(!result)return;
 context.diagnostic(`before the new surface: ${JSON.stringify(before)}; at the end: poses ${result.poses}, drawer ${JSON.stringify(result.drawer)}`);
 assert.ok(before.verified>0&&before.poses>0,'replicas were whole before the new surface');
 assert.equal(result.failed,false,'the link stays up');assert.equal(result.drawer.mismatches,0,'every compared pose equals the native pixels');
 assert.ok(result.drawer.needs>before.needs,'the new surface was asked for');
 assert.ok(result.drawer.verified>before.verified,'published poses were compared on the new surface');assert.ok(result.poses>before.poses,'and poses are delivered again');
});
