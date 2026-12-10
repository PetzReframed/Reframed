import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {productionStackNames} from './native-production-stack-names.mjs';
import {runSavedPetWorldOriginal,createNativeShellMessageWindow} from './native-saved-pet-world-runner.js';
import {BUILT_PETS} from './native-built-pet-fixture.js';
import {installNativeReproductionFixturePlatform} from './native-pet-conception-fixture.js';
import {createBrowserSystemTime,createBrowserCrtTime} from '../../web/shared/browser-system-time.js';
import {allocateNativeAutomaticBytes,nativeRuntimeMemoryFor} from '../../web/shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';
import {createNativeWorldUpdate} from '../../web/petz/native-world-update.js';
import {createNativePetDrawing} from '../../web/petz/native-pet-drawing.js';
import {createNativePetSaveCoordinator} from '../../web/petz/native-pet-save-coordinator.js';
import {markNativeBallzPageWorld,markNativeBallzLockRecorder,nativeBallzShortcutDraws} from '../../web/petz/native-ballz-draw-kernel.js';

// The production-world shortcut of the Ballz drawing kernel (web/petz/native-ballz-draw-kernel.js, docs
// petz/performance/ballz-drawing.md) on built pets. The built cat pair, male and female, enters a saved-pet world as
// native-ballz-pose-frames-original.test.mjs builds it, twice, and runs the same ordinary updates. After each update
// each pet is drawn over the back surface as the pet draw bench draws it (benchmark-native-pet-draw.mjs): with the page's
// stack providers and none of the hooks that replace part of a draw, through
// createNativePetDrawing(world).invoke(pet,table,0x74,bounds,bounds,destination,0). In the first run the world is
// registered for these draws as the page registers its own (markNativeBallzPageWorld), so the drawing kernel takes its
// shortcut. In the second it is not, so the kernel takes its strict path. After every second update the Ballz draws run
// under pose capture's lock recorder (recordLocks in web/petz/browser-ballz-pose-source.js, copied here and registered
// with markNativeBallzLockRecorder), which the coordinator's pose capture calls install and remove as the page's do,
// and the first run must take the shortcut under it too. After every draw the two runs must have the same outcome, last
// errors, back surface, Ballz bytes, heap and frame counts, random draws, blocks the recorder noted (size and bytes, in
// the order it noted them) and next pointer token, and at the end the same random sequence and .pet save bytes. The
// synthetic differential test (native-ballz-page-shortcut.test.mjs) also compares every allocation's bytes. Like the
// saved-pet world tests this one needs the imported originals (resources/petz) and the project Python (.venv, or
// PETZ_TEST_PYTHON), and it skips without them.
//
// The second test repeats the comparison for other breeds, over fewer updates. PETZ_SHORTCUT_BREEDS lists them as
// species:breed file stem, separated by commas (cat:Alley Cat,cat:Calico,dog:Pug). Two breeds of one species share a
// world, the first as the male and the second as the female, and a breed left over is both. Each pet is its role's
// test pet with the listed breed. A Pig or Bunny has a world of its own with the built boar and sow or buck and doe,
// because the fixture's world holds either those or ordinary pets. Without the variable the test skips: every stock
// breed takes about half an hour. The fixture does not build a Bulldog or a Chinchilla Persian: loading a clothing
// section fails during their adoption, before any draw.
const stepMs=100;
const digest=bytes=>createHash('sha256').update(bytes).digest('hex');
// The page's providers and no hook, as the pet draw bench sets them: the automatic allocator itself where the page
// gives it, fresh bytes of the size passed last elsewhere.
const application=readFileSync(new URL('../../web/petz/browser-native-application.js',import.meta.url),'utf8');
const itself=new Set([...application.matchAll(/\bworld\.getNative(\w+)StackBytes=automaticBytes;/g)].map(m=>m[1]));
const fresh=(...args)=>allocateNativeAutomaticBytes(args.at(-1));
const pageWorld=[...productionStackNames.map(name=>['getNative'+name+'StackBytes',itself.has(name)?allocateNativeAutomaticBytes:fresh]),
 ...['drawNativeBallz459140','drawNativeBallzLines458e30','prepareNativeBallzPen458740','drawNativeSurfaceCircle467500','drawNativeBallzIris459ba0','drawNativeBallzWhiskers458f00','drawNativeWhiskerLine467e50','drawNativeWhiskerRaster467bf0','drawNativeBallzEffect459040','nativeBallzPoseFrames','nativePetNameTags'].map(name=>[name,undefined])];

async function run(context,registered,{primaryPet=BUILT_PETS.maleCat,companionPet=BUILT_PETS.femaleCat,updates=16}={}){
 let surface=null,result=null;
 // The pose test's launch: the next day, which ages the female cat to 51. Her first update earns the Happy Pet
 // Certificate, whose notice goes to the game's window.
 await runSavedPetWorldOriginal(true,context,{tickCount:1,familyMode:2,primaryPet,companionPet,createWindowHandle:owners=>{surface=owners.surface;return createNativeShellMessageWindow(owners);},
  launchDay:{currentMilliseconds:new Date(2026,9,26,12).getTime(),previousMilliseconds:new Date(2026,9,25,12).getTime()},afterLiveTicks:async owners=>{
  const {world,heap,shell,filesystem,actor:male,companionActor:female}=owners;
  installNativeReproductionFixturePlatform(context,owners);
  for(const name of productionStackNames)world['getNative'+name+'StackBytes']??=(...args)=>new Uint8Array(args.at(-1)).fill(0xa5);
  for(const name of['PetChildFactory','PetChildRestoration','PetDelivery','PetUpdate'])world['getNative'+name+'StackBytes']??=(_actor,n)=>new Uint8Array(n).fill(0xa5);
  for(const name of['PetSavePreparation','PetRegistryIdentity','PetHistorySnapshot'])world['getNative'+name+'StackBytes']??=n=>new Uint8Array(n).fill(0xa5);
  const start=world.nextUnixTime()*1000;let elapsed=0;const now=()=>start+elapsed;
  Object.assign(world,createBrowserSystemTime({now}).hostServices,createBrowserCrtTime(heap,{now}).hostServices);world.getPettingGoalTime=()=>world.nextUnixTime();
  // Every shared random draw is recorded. The shortcut does not check nextRandom.
  const draws=[],shared=world.nextRandom;world.nextRandom=()=>{const value=shared();draws.push(value);return value;};
  async function finish(task){let step=task.next();while(!step.done){const t=world.nextUnixTime();filesystem.mountFile({path:'C:\\Petz5'+step.value.relativePath,bytes:step.value.bytes,stat:{mtime:t,ctime:t}});step=task.next(true);}return step.value;}
  const update=createNativeWorldUpdate(shell,world),drawing=createNativePetDrawing(world),destination=world.global668e30.fieldc,back=()=>digest(surface.bitmapPixels(surface.bitmapForSurface(destination)));
  const pets=[['male',male],['female',female]].map(([role,actor])=>{const memory=nativeRuntimeMemoryFor(actor);return {role,actor,table:actor.execution.field0,bounds:createNativeHeapRecordViews(memory,memory.owner(actor)).record(0x140,16)};});
  const records=[];let shortcuts=0,recorded=0;
  for(let tick=0;tick<updates;tick++){
   await finish(update.updateTask());elapsed+=stepMs;
   // The updates run in the fixture's world, the pet draws in the page's.
   const kept=pageWorld.map(([name])=>[name,Object.hasOwn(world,name),world[name]]);
   for(const [name,value] of pageWorld)if(value===undefined)delete world[name];else world[name]=value;
   const unmark=registered?markNativeBallzPageWorld(world):null,recording=tick%2===1,noted=[];
   // The lock recorder, from before the kernel to the coordinator's finally, with a block noted at its handle's first lock.
   if(recording){let restore=null;world.nativeBallzPoseFrames={observe(){const lock=world.globalLock,blocks=new WeakMap();const recorder=function(handle){const block=lock.call(this,handle);if(block instanceof Uint8Array&&handle!==null&&typeof handle==='object'&&!blocks.has(handle)){blocks.set(handle,block);noted.push(block);}return block;};markNativeBallzLockRecorder(recorder,lock);world.globalLock=recorder;restore=()=>{world.globalLock=lock;};},drawn(){restore?.();restore=null;}};}
   try{
    for(const {role,actor,table,bounds} of pets){
     const before=nativeBallzShortcutDraws;let outcome='drawn';
     try{drawing.invoke(actor,table,0x74,bounds,bounds,destination,0);}catch(error){outcome=`${error.name}: ${error.message}`;}
     shortcuts+=nativeBallzShortcutDraws-before;if(recording)recorded+=nativeBallzShortcutDraws-before;
     // The last errors first, then the token a probe allocation takes (the next one the heap issues).
     const lastError=[heap.hostServices.getLastError(),world.getLastError?.()??null];
     const probe=heap.hostServices.allocateNativePetConstruction(4),next=heap.token(probe);heap.hostServices.freeNativePetConstruction(probe);
     records.push({tick,role,outcome,lastError,back:back(),ballz:digest(heap.bytes(actor.execution.field3080)),heap:heap.diagnostics(),frames:heap.stackDiagnostics(),draws:draws.length,blocks:noted.splice(0).map(block=>[block.length,digest(block)]),next});
    }
   }finally{unmark?.();for(const [name,had,value] of kept)if(had)world[name]=value;else delete world[name];}
  }
  const saves=[];
  for(const [descriptor,actor] of [[owners.descriptor,male],[owners.companionHeader,female]]){const task=createNativePetSaveCoordinator(world).save(descriptor,actor.execution.field4b64,1);let step=task.next();while(!step.done){saves.push(digest(step.value.bytes));step=task.next(true);}}
  result={records,shortcuts,recorded,draws:digest(Uint32Array.from(draws)),saves};
  // Teardown writes (pet retirement) need a completion. They are not compared.
  return {commitNativeWrite:async()=>{}};
 }});
 return result;
}

async function compare(context,options){
 const page=await run(context,true,options);if(!page)return;
 const strict=await run(context,false,options);
 context.diagnostic(`${page.records.length} pet draws, ${page.shortcuts} kernel draws through the shortcut, ${page.recorded} of them under the lock recorder`);
 assert.ok(page.shortcuts>0,'draws over the registered world take the shortcut');
 assert.ok(page.recorded>0,'draws over the registered world take the shortcut under the lock recorder');
 assert.equal(strict.shortcuts,0,'draws over the unregistered world take the strict path');
 assert.equal(strict.records.length,page.records.length,'pet draws');
 for(let i=0;i<page.records.length;i++)assert.deepEqual(strict.records[i],page.records[i],`pet draw ${i} (update ${page.records[i].tick}, ${page.records[i].role})`);
 assert.equal(strict.draws,page.draws,'shared random sequence');
 assert.deepEqual(strict.saves,page.saves,'.pet save bytes');
}
test('built pets draw through the Ballz drawing kernel\'s shortcut as through its strict path',async context=>{await compare(context);});

const listed=(process.env.PETZ_SHORTCUT_BREEDS??'').split(',').map(item=>item.trim()).filter(Boolean).map(item=>{const at=item.indexOf(':'),species=item.slice(0,at),breed=item.slice(at+1);assert.ok(['cat','dog'].includes(species)&&breed,'PETZ_SHORTCUT_BREEDS lists species:breed, got '+item);return{species,breed};});
const role=({species,breed},male)=>breed==='Pig'?(male?'boar':'sow'):breed==='Bunny'?(male?'buck':'doe'):species==='dog'?(male?'maleDog':'femaleDog'):(male?'maleCat':'femaleCat');
const own=entry=>entry.breed==='Pig'||entry.breed==='Bunny';
const built=(entry,male)=>own(entry)?BUILT_PETS[role(entry,male)]:{...BUILT_PETS[role(entry,male)],breed:entry.breed};
test('listed breeds draw through the shortcut as through the strict path',{skip:listed.length===0&&'PETZ_SHORTCUT_BREEDS lists the breeds (species:breed file stem, separated by commas)'},async context=>{
 for(const species of['cat','dog']){
  const breeds=listed.filter(entry=>entry.species===species&&!own(entry)),pairs=listed.filter(entry=>entry.species===species&&own(entry)).map(entry=>[entry,entry]);
  for(let i=0;i<breeds.length;i+=2)pairs.push([breeds[i],breeds[i+1]??breeds[i]]);
  for(const [male,female] of pairs){
   await context.test(`${species}: ${male.breed} and ${female.breed}`,async pair=>{await compare(pair,{primaryPet:built(male,true),companionPet:built(female,false),updates:6});});
  }
 }
});
