import test from 'node:test';
import assert from 'node:assert/strict';
import {runSavedPetWorldOriginal} from './native-saved-pet-world-runner.js';
import {createNativeWorldUpdate} from '../../web/petz/native-world-update.js';
import {createBrowserBallzPoseFrames} from '../../web/petz/browser-ballz-pose-frames.js';
import {createBrowserBallzPoseSource} from '../../web/petz/browser-ballz-pose-source.js';
import {createBrowserBallzPoseReplica,BallzPoseMissing,ballzPoseMatchesNative} from '../../web/petz/browser-ballz-pose-replica.js';
import {createNativeBallzColor} from '../../web/petz/native-ballz-color.js';
import {createNativePetColorRestore} from '../../web/petz/native-pet-color-restore.js';
import {createNativePetLnzGeometry} from '../../web/petz/native-pet-lnz-geometry.js';
import {createNativePetBiorhythmUpdate} from '../../web/petz/native-pet-biorhythm-update.js';
import {nativePetzInfoTraits} from '../../web/petz/native-petz-info-storage.js';

// The pose drawing replica (browser-ballz-pose-replica.js) after a pet's drawing data changed in place. A replica
// is given a texture's pixel block once and every other copy with each job, so a change of anything but a block
// must show in the very next pose, and a block must never change once it has been given. Two cats built by port
// code run ordinary updates with a whole replica each; then the game's own code changes one of them in place and
// the updates go on. After every update, for every pet, the replica draws the published pose and, on a continuous
// step, the poses at 1/3 and 2/3, from the job the game's side makes (browser-ballz-pose-source.js): each must be
// today's renderer's (browser-ballz-pose-frames.js render()) pixel for pixel and the published pose the native
// pixels, as in browser-ballz-pose-replica-original.test.mjs. A job that had to ask for copies is not compared
// (the worker gives no pose for it). Every block a native draw locked is kept and compared after every update:
// none may change in place.
// - paint and the towel: every colour group of one cat is painted (Ballz::SetGroupColor, native-ballz-color.js),
//   later restored (DoRestorePetColor, native-pet-color-restore.js);
// - growing up: the cat's age goes from 33 to 70 to 100 and its LnZ, Ballz geometry and appearance are rebuilt
//   (UpdateLinezFileStuff 57da00, native-pet-lnz-geometry.js);
// - the palette written in place (nothing in the game does it; a breed's palette swaps the table): the copy sent
//   with every job follows it;
// - a texture block written in place (nothing in the game does it): the replica's published pose then differs from
//   the native pixels, which is what the worker's self-check compares, and a replica learned again is right.
// PETZ_POSE_CHANGES_UPDATES (30) updates run before and after each change.
const PETS=[{name:'Tom',species:'cat',breed:'B+W Shorthair',sex:'male',age:33},{name:'Tib',species:'cat',breed:'Siamese',sex:'female',age:45}];
const updates=Number(process.env.PETZ_POSE_CHANGES_UPDATES??30);

// stages(owners) returns [{name, change?, stale?}]: change() runs before the stage's updates; stale: the changed
// pet's replica is expected to be wrong until it is learned again (the block case).
async function scene(context,stages){
 let surface=null,report=null;
 await runSavedPetWorldOriginal(true,context,{tickCount:2,primaryPet:PETS[0],companionPet:PETS[1],createWindowHandle:owners=>{surface=owners.surface;return {};},afterLiveTicks:async owners=>{
  const {world,heap,shell,actor,companionActor}=owners;
  const update=createNativeWorldUpdate(shell,world),poses=createBrowserBallzPoseFrames({world,heap,surface}),source=createBrowserBallzPoseSource({world,heap,surface});
  const parts=new Map(),replicas=new Map(),blocks=new Map(),locked=new Map();let unlock=null,unwatch=null,inPlace=0;
  // Every block a native draw locks, with its bytes when that draw was over.
  function watch(pet){
   const shared=world.globalLock,fresh=[],mine=locked.get(pet)??new Set();locked.set(pet,mine);
   world.globalLock=function(handle){const block=shared.call(this,handle);if(block instanceof Uint8Array&&handle!==null&&typeof handle==='object'){mine.add(block);if(!blocks.has(block)){blocks.set(block,null);fresh.push(block);}}return block;};
   return ()=>{world.globalLock=shared;for(const block of fresh)blocks.set(block,block.slice());};
  }
  world.nativeBallzPoseFrames={observe(a,ballz,frame,bounds,state,destination){parts.set(a,source.capture(a,ballz,destination));unwatch=watch(a);unlock=source.recordLocks();poses.observe(a,ballz,frame,bounds,state,destination);},
   drawn(a){poses.drawn(a);unlock?.();unlock=null;unwatch?.();unwatch=null;const part=parts.get(a);if(part)source.settle(part);}};
  poses.setCapturing(false);for(let i=0;i<20;i++)update.update();poses.setCapturing(true);
  report=[];
  for(const stage of stages({...owners,blocks,locked,source,replicas})){
   const stats={name:stage.name,compared:0,inBetween:0,native:0,learning:0,refused:0,stale:0};report.push(stats);
   stage.change?.();
   for(let i=0;i<updates;i++){
    parts.clear();update.update();
    for(const [block,copy] of blocks)if(copy&&!stage.stale&&block.some((value,k)=>value!==copy[k])){inPlace++;blocks.set(block,block.slice());}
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
      let output;try{output=draw(t);}catch(error){assert.match(String(error.message),/allocateNativePetConstruction/,'only the clip effect is refused');stats.refused++;break;}
      if(learning){stats.learning++;break;}
      const today=poses.render(pet,t);assert.ok(today&&output,'both renderers draw the pose');
      const native=t===1&&ballzPoseMatchesNative(output,{left:current.area.left,top:current.area.top,width:current.area.width,height:current.area.height},current.under,current.native);
      if(stage.stale?.(pet)){if(t===1&&!native)stats.stale++;break;}
      assert.deepEqual([output.left,output.top,output.width,output.height],[today.left,today.top,today.width,today.height]);
      let wrong=0,missing=0;
      for(let k=0,p=0;k<output.mask.length;k++,p+=3){
       if(output.mask[k]){if(output.pixels[p]!==today.pixels[p]||output.pixels[p+1]!==today.pixels[p+1]||output.pixels[p+2]!==today.pixels[p+2])wrong++;}
       else if(today.mask[k])missing++;
      }
      assert.deepEqual({wrong,missing},{wrong:0,missing:0},`${stage.name}, update ${i}, t ${t}`);
      stats.compared++;if(t<1)stats.inBetween++;
      if(t===1){assert.ok(native,`${stage.name}, update ${i}: the published pose equals the native pixels`);stats.native++;}
      assert.ok(replica.blank(),'the replica\'s bitmap is blank again');
     }
    }
   }
  }
  report.inPlace=inPlace;report.blocks=blocks.size;
  return null;
 }});
 if(!report)return null;
 context.diagnostic(`${report.map(s=>`${s.name}: ${s.compared} poses compared (${s.inBetween} in-between, ${s.native} published against native), ${s.learning} learning jobs, ${s.refused} refused${s.stale?`, ${s.stale} published poses unlike the native pixels`:''}`).join('; ')}; ${report.blocks} blocks locked, ${report.inPlace} changed in place`);
 return report;
}
const whole=(report,from=0)=>{for(const s of report.slice(from)){assert.ok(s.native>0&&s.inBetween>0,`${s.name}: published and in-between poses were compared`);}};
const stacks=(world,heap)=>{world.getNativeRuntimeMemory=()=>heap;for(const key of ['PetColorRestore','PetPicture','SurfaceDibExport'])world['getNative'+key+'StackBytes']??=n=>new Uint8Array(n).fill(0xa5);for(const key of ['BallzColor','BallzBitmap'])world['getNative'+key+'StackBytes']??=(_actor,n)=>new Uint8Array(n).fill(0xa5);};

test('a painted pet and a pet wiped clean are drawn right from the next pose on',{timeout:1800000},async context=>{
 let painted=0;
 const report=await scene(context,({world,heap,actor,petRegistry})=>{
  stacks(world,heap);
  const node=actor.execution.field3080,lnz=node.field184,root=node.fieldc.field184,count=root.field8+root.fieldc;
  return [{name:'before'},
   {name:'painted',change(){
    const before=[...lnz.fieldd7d4],groups=new Set();for(let i=0;i<count;i++)if(lnz.fieldf7d4[i]>=0)groups.add(lnz.fieldf7d4[i]);
    let colour=1;for(const group of groups)createNativeBallzColor(actor,world).setGroupColor(node,group,colour++%14);
    for(let i=0;i<count;i++)if(lnz.fieldd7d4[i]!==before[i])painted++;
   }},
   {name:'wiped clean',change(){
    const index=petRegistry.descriptorRows().findIndex(row=>(row.field0&65535)===(actor.execution.field3694&65535));assert.ok(index>=0);
    createNativePetColorRestore(world).restore(index);assert.deepEqual([...lnz.fieldd7d4],[...lnz.fielddfd4],'the pet has its own colours again');
   }}];
 });
 if(!report)return;
 assert.ok(painted>0,'the paint changed ball colours');whole(report);assert.equal(report.inPlace,0,'no block changed in place');
});

test('a pet that grew is drawn right from the next pose on',{timeout:1800000},async context=>{
 const report=await scene(context,({world,heap,actor})=>{
  const grow=age=>()=>{
   const info=actor.execution.field4b64,trait=nativePetzInfoTraits(info.field9b0.field0)[8],lnz=heap.owner(info.field1414),before=Buffer.from(lnz.slice());
   createNativePetBiorhythmUpdate(world).traitVirtual(trait,trait.field0,0x10,age);createNativePetLnzGeometry(actor,world).reload();actor.execution.field3e44=age;
   assert.equal(heap.owner(info.field1414),lnz,'the same LnZ allocation');assert.notEqual(Buffer.compare(before,lnz),0,'the LnZ was rewritten in place');
  };
  return [{name:'age 33'},{name:'age 70',change:grow(70)},{name:'age 100',change:grow(100)}];
 });
 if(!report)return;
 whole(report);assert.equal(report.inPlace,0,'no block changed in place');
});

test('what is copied with every job follows a write in place; a block written in place is what the self-check finds',{timeout:1800000},async context=>{
 let flipped=0;
 const report=await scene(context,({world,actor,locked,blocks,source,replicas})=>{
  return [{name:'before'},
   {name:'palette written in place',change(){
    // Colours 10..149 are the pets' shade bands: the bands change places.
    const palette=world.global662cd8,band=palette.slice(10*4,150*4);for(let i=0;i<140;i++)palette.set(band.subarray((139-i)*4,(140-i)*4),(10+i)*4);
   }},
   {name:'texture blocks written in place',stale:()=>true,change(){
    for(const block of locked.get(actor)){for(let i=0;i<block.length;i++)if(block[i]>=10&&block[i]<150)block[i]=10+(block[i]-10+35)%140;flipped++;}
   }},
   {name:'learned again',change(){
    // What the producer does when the worker reports a mismatch: the pet is learned from nothing.
    for(const [id] of replicas){source.reset(id);}replicas.clear();for(const block of blocks.keys())blocks.set(block,block.slice());
   }}];
 });
 if(!report)return;
 whole([report[0],report[1],report[3]]);
 assert.ok(flipped>0,'the pet\'s texture blocks were written');
 assert.ok(report[2].stale>0,'a published pose drawn from the earlier block is not the native one: the self-check sees it');
 assert.equal(report.inPlace,0,'nothing but this test changed a block in place');
});
