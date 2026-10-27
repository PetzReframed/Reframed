import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {runSavedPetWorldOriginal} from './native-saved-pet-world-original.test.mjs';
import {installNativeReproductionFixturePlatform} from './native-pet-conception-fixture.js';
import {createBrowserSystemTime,createBrowserCrtTime} from '../web/browser-system-time.js';
import {createNativeWorldUpdate} from '../web/native-world-update.js';
import {createNativePetSaveCoordinator} from '../web/native-pet-save-coordinator.js';
import {createBrowserBallzPoseFrames} from '../web/browser-ballz-pose-frames.js';

// Gate for presentation-only pose frames. The original cat pair runs the same
// ordinary updates twice; the second run renders in-between poses for both pets
// after every update. Goal/plan frequencies, the back surface after every
// update, every shared random draw and the final .pet save bytes must be
// identical. A render of the current pose over its underlay must reproduce the
// pixels the native Ballz draw produced, exactly (both pets share one breed
// model, so this also checks the model-level state replay).
const updates=Number(process.env.PETZ_POSE_FRAME_UPDATES??60),stepMs=100;
const productionStackNames=[...readFileSync(new URL('../web/browser-native-application.js',import.meta.url),'utf8').matchAll(/for\(const name of \[([^\]]*)\]\)world\['getNative'\+name\+'StackBytes'\]/g)].flatMap(m=>m[1].match(/'([^']+)'/g).map(x=>x.slice(1,-1)));
const digest=bytes=>createHash('sha256').update(bytes).digest('hex');

async function run(context,renderPoses){
 let surface=null,result=null;
 await runSavedPetWorldOriginal(true,context,{tickCount:1,familyMode:2,primaryName:'Pouncer',companionName:'Jeep',createWindowHandle:owners=>{surface=owners.surface;return {};},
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
