import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {runSavedPetWorldOriginal} from './native-saved-pet-world-runner.js';
import {BUILT_PETS} from './native-built-pet-fixture.js';
import {installNativeReproductionFixturePlatform} from './native-pet-conception-fixture.js';
import {createBrowserSystemTime,createBrowserCrtTime} from '../../web/shared/browser-system-time.js';
import {createNativeWorldUpdate} from '../../web/petz/native-world-update.js';
import {createNativePetSaveCoordinator} from '../../web/petz/native-pet-save-coordinator.js';
import {createBrowserBallzPoseFrames} from '../../web/petz/browser-ballz-pose-frames.js';
import {createNativePetPickupAttachment} from '../../web/petz/native-pet-pickup-attachment.js';

// Gate for presentation-only pose frames. The original cat pair runs the same
// ordinary updates twice; the second run renders in-between poses for both pets
// after every update. Goal/plan frequencies, the back surface after every
// update, every shared random draw and the final .pet save bytes must be
// identical. A render of the current pose over its underlay must reproduce the
// pixels the native Ballz draw produced, exactly (both pets share one breed
// model, so this also checks the model-level state replay).
const updates=Number(process.env.PETZ_POSE_FRAME_UPDATES??60),stepMs=100;
const productionStackNames=[...readFileSync(new URL('../../web/petz/browser-native-application.js',import.meta.url),'utf8').matchAll(/for\(const name of \[([^\]]*)\]\)world\['getNative'\+name\+'StackBytes'\]/g)].flatMap(m=>m[1].match(/'([^']+)'/g).map(x=>x.slice(1,-1)));
const digest=bytes=>createHash('sha256').update(bytes).digest('hex');

async function run(context,renderPoses){
 let surface=null,result=null;
 await runSavedPetWorldOriginal(true,context,{tickCount:1,familyMode:2,primaryPet:BUILT_PETS.maleCat,companionPet:BUILT_PETS.femaleCat,createWindowHandle:owners=>{surface=owners.surface;return {};},
  launchDay:{currentMilliseconds:new Date(2026,9,26,12).getTime(),previousMilliseconds:new Date(2026,9,25,12).getTime()},afterLiveTicks:async owners=>{
  const {world,heap,shell,filesystem,actor:father,companionActor:mother}=owners;
  installNativeReproductionFixturePlatform(context,owners);
  for(const name of productionStackNames)world['getNative'+name+'StackBytes']??=(...args)=>new Uint8Array(args.at(-1)).fill(0xa5);
  for(const name of['PetChildFactory','PetChildRestoration','PetDelivery','PetUpdate'])world['getNative'+name+'StackBytes']??=(_actor,n)=>new Uint8Array(n).fill(0xa5);
  for(const name of['PetSavePreparation','PetRegistryIdentity','PetHistorySnapshot'])world['getNative'+name+'StackBytes']??=n=>new Uint8Array(n).fill(0xa5);
  const start=world.nextUnixTime()*1000;let elapsed=0;const now=()=>start+elapsed;
  Object.assign(world,createBrowserSystemTime({now}).hostServices,createBrowserCrtTime(heap,{now}).hostServices);world.getPettingGoalTime=()=>world.nextUnixTime();
  // Every shared random draw is recorded; pose renders never consult the shared generator.
  const draws=[],shared=world.nextRandom;world.nextRandom=()=>{const value=shared();draws.push(value);return value;};
  // The plain run keeps capture off, as the scheduler does when updates leave no time.
  const poses=createBrowserBallzPoseFrames({world,heap,surface});world.nativeBallzPoseFrames=poses;poses.setCapturing(renderPoses);
  const backHash=()=>digest(surface.bitmapPixels(surface.bitmapForSurface(world.global668e30.fieldc)));
  const goal=a=>{const g=a.execution.field3d50?.field14?.[0];return g?`${g.field4}/${g.field44}`:'-';};
  const frames=[],seen=new Map();let rendered=0,continuous=0,exact=0;
  async function finish(task){let step=task.next();while(!step.done){const t=world.nextUnixTime();filesystem.mountFile({path:'C:\\Petz5'+step.value.relativePath,bytes:step.value.bytes,stat:{mtime:t,ctime:t}});step=task.next(true);}return step.value;}
  const update=createNativeWorldUpdate(shell,world);
  for(let tick=0;tick<updates;tick++){
   await finish(update.updateTask());elapsed+=stepMs;
   frames.push(backHash());
   for(const [who,a] of [['male',father],['female',mother]])seen.set(who+':'+goal(a),(seen.get(who+':'+goal(a))??0)+1);
   if(!renderPoses)continue;
   // Renders restore a bounded region; the whole destination bitmap must be unchanged.
   const back=surface.bitmapPixels(surface.bitmapForSurface(world.global668e30.fieldc)),backBefore=back.slice();
   for(const pet of [father,mother]){
    if(poses.continuous(pet))continuous++;
    for(const t of [1/3,2/3])if(poses.render(pet,t))rendered++;
    const current=poses.current(pet),output=current?.native&&poses.render(pet,1);
    if(!output)continue;
    assert.deepEqual([output.left,output.top,output.width,output.height],[current.left,current.top,current.width,current.height]);
    assert.ok(Buffer.compare(Buffer.from(output.pixels),Buffer.from(current.native))===0,'a current-pose render reproduces the native pet pixels');exact++;
   }
   assert.ok(Buffer.compare(Buffer.from(back),Buffer.from(backBefore))===0,'renders leave the whole back surface unchanged');
  }
  const saves=[];
  for(const [descriptor,actor] of [[owners.descriptor,father],[owners.companionHeader,mother]]){const task=createNativePetSaveCoordinator(world).save(descriptor,actor.execution.field4b64,1);let step=task.next();while(!step.done){saves.push(digest(step.value.bytes));step=task.next(true);}}
  result={frames,draws:digest(Uint32Array.from(draws)),drawCount:draws.length,frequencies:[...seen].sort(),saves,rendered,continuous,exact,skipped:poses.stats(),drawCost:poses.drawCost()};
  // Teardown writes (pet retirement) need a completion; they are not compared.
  return {commitNativeWrite:async()=>{}};
 }});
 return result;
}

test('in-between pose renders leave the simulation, frames, random stream and saves unchanged',async context=>{
 const plain=await run(context,false);if(!plain)return;
 const posed=await run(context,true);
 context.diagnostic(`renders ${posed.rendered}, continuous pose pairs ${posed.continuous}, exact current-pose renders ${posed.exact}, random draws ${posed.drawCount}, skipped ${JSON.stringify(posed.skipped)}`);
 assert.ok(posed.rendered>0&&posed.exact>0,'pose renders and current-pose comparisons ran');
 assert.ok(plain.drawCost>0,'native Ballz draw cost is measured while capture is off');
 assert.deepEqual(posed.frequencies,plain.frequencies,'goal/plan frequencies');
 assert.equal(posed.drawCount,plain.drawCount,'shared random draw count');assert.equal(posed.draws,plain.draws,'shared random sequence');
 assert.deepEqual(posed.frames,plain.frames,'back surface after every update');
 assert.deepEqual(posed.saves,plain.saves,'.pet save bytes');
});

// A pet that another pet carries is drawn inside its carrier's Ballz draw (DrawStacked, native-ballz-drawing.js),
// so its observe and drawn come between the carrier's. A cat built by port code takes the Family Room's stray into
// its hold through the port's own attachment (PetSprite +394, as native-pet-state-drop-sprite-original.test.mjs
// holds a room toy) and ordinary updates run with capture on, with a pose worker's side attached. After every
// update the shared random function and GlobalLock must be the game's own again, and neither pet may have a pose
// to interpolate or a job: the two are one picture while one is drawn inside the other.
test('a pet drawn inside its carrier\'s draw is not captured and leaves the shared random function as it was',async context=>{
 let surface=null,result=null;
 await runSavedPetWorldOriginal(true,context,{tickCount:10,familyMode:2,primaryPet:BUILT_PETS.maleCat,createWindowHandle:owners=>{surface=owners.surface;return {};},afterLiveTicks:async({world,heap,shell,actor})=>{
  const update=createNativeWorldUpdate(shell,world),attachment=createNativePetPickupAttachment(world),ball=attachment.invoke(actor,actor.execution.field0,0xe8,20);
  // The other sprites drawn through the Ballz draw: the stray that walks in.
  const others=new Set();world.nativeBallzPoseFrames={observe(a){if(a!==actor)others.add(a);},drawn(){}};
  for(let i=0;i<40;i++)update.update();
  let carried=null;
  for(let frames=0;!carried&&frames<100;frames++){
   for(const target of others){const invoke=(slot,...args)=>attachment.invoke(target,target.execution.field0,slot,...args);if(invoke(0x18c,8)===100||invoke(0x18c,2)===16||!invoke(0x214)||attachment.invoke(actor,actor.execution.field0,0x358,target))continue;attachment.invoke(actor,actor.execution.field0,0x394,target,ball,0,-1,0,1,0);if(actor.execution.field32fc===target){carried=target;break;}}
   if(!carried)update.update();
  }
  assert.ok(carried,'the cat holds the stray');
  const poses=createBrowserBallzPoseFrames({world,heap,surface}),open=[];let inside=0,jobs=0,held=0;
  poses.setRemote({live:()=>true,stats:()=>({}),wants:()=>true,capture:()=>({}),drawn(){jobs++;},recordLocks(){const shared=world.globalLock;world.globalLock=function(handle){return shared.call(this,handle);};return ()=>{world.globalLock=shared;};}});
  world.nativeBallzPoseFrames={observe(...a){if(open.length&&a[0]===carried)inside++;open.push(a[0]);poses.observe(...a);},drawn(a){poses.drawn(a);if(open.at(-1)===a)open.pop();}};
  poses.setCapturing(true);const random=world.nextRandom,lock=world.globalLock;
  for(let i=0;i<12&&actor.execution.field32fc===carried;i++){
   update.update();held++;
   assert.equal(world.nextRandom,random,`update ${i}: the shared random function`);assert.equal(world.globalLock,lock,`update ${i}: GlobalLock`);
   for(const pet of [actor,carried]){assert.equal(poses.continuous(pet),false);assert.equal(poses.render(pet,1/3),null);}
  }
  result={held,inside,jobs};
  return null;
 }});
 if(!result)return;
 context.diagnostic(`held for ${result.held} updates, the carried pet drawn inside its carrier's draw ${result.inside} times, jobs ${result.jobs}`);
 assert.ok(result.held>=5&&result.inside>=result.held,'the carried pet was drawn inside its carrier\'s draw in every update');
 assert.equal(result.jobs,0,'no job for either pet');
});
