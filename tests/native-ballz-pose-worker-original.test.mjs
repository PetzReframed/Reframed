import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {runSavedPetWorldOriginal} from './native-saved-pet-world-runner.js';
import {createNativeWorldUpdate} from '../web/native-world-update.js';
import {createBrowserFrameProducer} from '../web/browser-frame-producer.js';
import {createBrowserBallzPoseDrawer} from '../web/browser-ballz-pose-drawer.js';

// Gate for the pose drawing worker (browser-ballz-pose-worker.js), with the worker's work run in this thread: the
// producer's capture, the jobs, the worker's questions and the game's answers cross as structured clones, as
// between threads. Two pets built by port code run the same ordinary updates twice, once with pose capture off
// and once with every step going to the drawer. The back surface after every update, every shared random value
// and the goal/plan frequencies must be identical: the capture reads, and nothing the drawer does reaches the
// game. The drawer must deliver poses, and every published pose it draws to check itself must equal the native
// pixels. PETZ_POSE_WORKER_SPECIES=pig|cat|dog (pig), PETZ_POSE_WORKER_UPDATES (60).
const SETS={
 pig:[{name:'Sow',species:'dog',breed:'Pig',sex:'female',age:60,lnzSeed:18,pigsBunnies:true},{name:'Boar',species:'dog',breed:'Pig',sex:'male',age:60,lnzSeed:68,pigsBunnies:true}],
 cat:[{name:'Tom',species:'cat',breed:'B+W Shorthair',sex:'male',age:33},{name:'Tib',species:'cat',breed:'Siamese',sex:'female',age:45}],
 dog:[{name:'Rex',species:'dog',breed:'Scottie',sex:'male',age:51},{name:'Bess',species:'dog',breed:'Scottie',sex:'female',age:51}],
};
const pets=SETS[process.env.PETZ_POSE_WORKER_SPECIES??'pig'],updates=Number(process.env.PETZ_POSE_WORKER_UPDATES??60);
const digest=bytes=>createHash('sha256').update(bytes).digest('hex');

async function run(context,withWorker){
 let surface=null,result=null;
 await runSavedPetWorldOriginal(true,context,{tickCount:2,primaryPet:pets[0],companionPet:pets[1],createWindowHandle:owners=>{surface=owners.surface;return {};},afterLiveTicks:async({world,heap,shell,actor,companionActor})=>{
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
  for(let tick=0;tick<updates;tick++){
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
