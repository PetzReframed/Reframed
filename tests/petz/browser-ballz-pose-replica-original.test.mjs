import test from 'node:test';
import assert from 'node:assert/strict';
import {runSavedPetWorldOriginal} from './native-saved-pet-world-runner.js';
import {createNativeWorldUpdate} from '../../web/petz/native-world-update.js';
import {createBrowserBallzPoseFrames} from '../../web/petz/browser-ballz-pose-frames.js';
import {createBrowserBallzPoseSource} from '../../web/petz/browser-ballz-pose-source.js';
import {createBrowserBallzPoseReplica,BallzPoseMissing,ballzPoseMatchesNative} from '../../web/petz/browser-ballz-pose-replica.js';

// Pixel identity of the pose drawing replica (browser-ballz-pose-replica.js) with today's renderer
// (browser-ballz-pose-frames.js render()) for the same poses, in one thread. Two pets built by port code run
// ordinary updates; after each, for every pet, both renderers draw the published pose and, on a continuous step,
// the poses at 1/3 and 2/3 from the same snapshots. Every pixel today's mask holds must be in the replica's mask,
// every pixel the replica wrote must have today's colour, the published pose must equal the native pixels, and
// the replica's bitmap must be blank again. A job that had to ask the game's side for copies is not compared (the
// worker gives no pose for it either). The only draw the replica may refuse is the clip effect's temporary
// surface. PETZ_POSE_REPLICA_SPECIES=pig,bunny,cat,dog (all four), PETZ_POSE_REPLICA_UPDATES (80).
const SETS={
 pig:[{name:'Sow',species:'dog',breed:'Pig',sex:'female',age:60,lnzSeed:18,pigsBunnies:true},{name:'Boar',species:'dog',breed:'Pig',sex:'male',age:60,lnzSeed:68,pigsBunnies:true}],
 bunny:[{name:'Doe',species:'cat',breed:'Bunny',sex:'female',age:60,lnzSeed:18,pigsBunnies:true},{name:'Buck',species:'cat',breed:'Bunny',sex:'male',age:60,lnzSeed:68,pigsBunnies:true}],
 cat:[{name:'Tom',species:'cat',breed:'B+W Shorthair',sex:'male',age:33},{name:'Tib',species:'cat',breed:'Siamese',sex:'female',age:45}],
 dog:[{name:'Rex',species:'dog',breed:'Scottie',sex:'male',age:51},{name:'Bess',species:'dog',breed:'Scottie',sex:'female',age:51}],
};
const species=(process.env.PETZ_POSE_REPLICA_SPECIES??'pig,bunny,cat,dog').split(','),updates=Number(process.env.PETZ_POSE_REPLICA_UPDATES??80);

for(const kind of species)test(`the replica draws ${kind} poses as today's renderer does`,{timeout:1800000},async context=>{
 const pets=SETS[kind];let surface=null,stats=null;
 await runSavedPetWorldOriginal(true,context,{tickCount:2,primaryPet:pets[0],companionPet:pets[1],createWindowHandle:owners=>{surface=owners.surface;return {};},afterLiveTicks:async({world,heap,shell,actor,companionActor})=>{
  const update=createNativeWorldUpdate(shell,world),poses=createBrowserBallzPoseFrames({world,heap,surface}),source=createBrowserBallzPoseSource({world,heap,surface});
  const parts=new Map(),replicas=new Map();let unlock=null;
  // Bunny.cat's sound list names recordings that never shipped (none.wav): the game plays nothing and reports it.
  const strict=world.reportSoundPlaybackError;world.reportSoundPlaybackError=(a,code,detail)=>{if(code!=='sound-file-not-found'||!/\\none\.wav$/i.test(detail.filename))strict(a,code,detail);};
  // Both captures of every draw: the replica's part first, then today's whole snapshot.
  world.nativeBallzPoseFrames={observe(a,ballz,frame,bounds,state,destination){parts.set(a,source.capture(a,ballz,destination));unlock=source.recordLocks();poses.observe(a,ballz,frame,bounds,state,destination);},
   drawn(a){poses.drawn(a);unlock?.();unlock=null;const part=parts.get(a);if(part)source.settle(part);}};
  poses.setCapturing(false);for(let i=0;i<20;i++)update.update();poses.setCapturing(true);
  stats={compared:0,inBetween:0,native:0,learning:0,refused:new Map(),written:0,extra:0};
  for(let i=0;i<updates;i++){
   parts.clear();update.update();
   for(const pet of [actor,companionActor]){
    const entry=poses.snapshots(pet),part=parts.get(pet);if(!entry?.current?.native)continue;
    assert.ok(part,'the game\'s side copies the pet');
    const continuous=poses.continuous(pet),current=entry.current,previous=continuous?entry.previous:current;
    const pose=s=>({frame:s.frame,points:s.points,state:s.state,bounds:s.bounds,count:s.count,draws:s.draws});
    const job={...part,a:pose(previous),b:pose(current)};
    let replica=replicas.get(part.pet);if(!replica){replica=createBrowserBallzPoseReplica();replicas.set(part.pet,replica);}
    replica.learn(job.learned);source.sent(part);
    let learning=false;
    const draw=t=>{
     for(let round=0;round<2000;round++){
      try{return replica.render(job,t);}
      catch(error){
       if(!(error instanceof BallzPoseMissing))throw error;
       learning=true;const answers=source.answer(part.pet,error.kind==='global'?{globals:[error.key]}:{tokens:[error.key]});replica.learn(answers);Object.assign(job.globals,answers.globals);
      }
     }
     assert.fail('the replica keeps asking');
    };
    for(const t of continuous?[1,1/3,2/3]:[1]){
     let output;try{output=draw(t);}catch(error){const reason=String(error.message);stats.refused.set(reason,(stats.refused.get(reason)??0)+1);break;}
     if(learning){stats.learning++;break;}
     const today=poses.render(pet,t);assert.ok(today&&output,'both renderers draw the pose');
     assert.deepEqual([output.left,output.top,output.width,output.height],[today.left,today.top,today.width,today.height]);
     let wrong=0,missing=0;
     for(let k=0,p=0;k<output.mask.length;k++,p+=3){
      if(output.mask[k]){stats.written++;if(!today.mask[k])stats.extra++;if(output.pixels[p]!==today.pixels[p]||output.pixels[p+1]!==today.pixels[p+1]||output.pixels[p+2]!==today.pixels[p+2])wrong++;}
      else if(today.mask[k])missing++;
     }
     assert.deepEqual({wrong,missing},{wrong:0,missing:0},`update ${i}, t ${t}`);
     stats.compared++;if(t<1)stats.inBetween++;
     if(t===1){assert.ok(ballzPoseMatchesNative(output,{left:current.area.left,top:current.area.top,width:current.area.width,height:current.area.height},current.under,current.native),'the published pose equals the native pixels');stats.native++;}
     assert.ok(replica.blank(),'the replica\'s bitmap is blank again');
    }
   }
  }
  return null;
 }});
 if(!stats)return;
 context.diagnostic(`${kind}: ${stats.compared} poses compared (${stats.inBetween} in-between, ${stats.native} published against native), ${stats.written} written pixels of which ${stats.extra} outside today's mask, ${stats.learning} learning jobs, refused ${JSON.stringify([...stats.refused])}`);
 assert.ok(stats.inBetween>0&&stats.native>0,'in-between and published poses were compared');
 assert.ok(stats.learning<=6,'the replica is whole after a few jobs');
 for(const reason of stats.refused.keys())assert.match(reason,/allocateNativePetConstruction/,'only the clip effect is refused');
});
