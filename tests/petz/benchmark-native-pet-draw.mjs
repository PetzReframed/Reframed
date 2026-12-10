// node --expose-gc tests/petz/benchmark-native-pet-draw.mjs [--updates=30] [--draws=40] [--rounds=5] [--recorder]
// PETZ_PET_DRAW_UPDATES, PETZ_PET_DRAW_COUNT and PETZ_PET_DRAW_ROUNDS set the same counts, and PETZ_PET_DRAW_RECORDER=1
// the recorder. Like the saved-pet world tests it needs the imported originals (resources/petz) and the project Python
// (.venv, or PETZ_TEST_PYTHON).
//
// The time of one pet's draw on the production draw path, for comparing two revisions run in alternation. The built
// cat pair, male and female, enters a saved-pet world as native-ballz-pose-frames-original.test.mjs builds it and runs
// ordinary updates. Each pet is then drawn many times in a row, in rounds, over the back surface through
// createNativePetDrawing(world).invoke(pet,table,0x74,bounds,bounds,destination,0), the slot a frame calls: Pet Draw
// 4d3400, ScriptSprite 481bb0 and Ballz 459140 with the drawing kernel. For the timed draws the world holds the page's
// stack providers (browser-native-application.js: the automatic allocator itself where the page gives it, fresh
// zeroed bytes elsewhere) and none of the hooks that replace part of a draw. It is then registered as the page registers
// its own world (markNativeBallzPageWorld), so a timed draw takes the drawing kernel's production-world shortcut where a
// page draw would (docs petz/performance/ballz-drawing.md). The fixture's providers and its Ballz draw hook come back
// afterwards, unregistered. Around each draw the loop only reads the clock and stores the time. It reads the shortcut
// counter outside that window.
//
// With --recorder every draw, the untimed ones too, runs under pose capture's lock recorder (recordLocks in
// web/petz/browser-ballz-pose-source.js, copied here), the world's GlobalLock while a page whose pose worker draws its
// pets captures a pet's draw. The recorder notes a handle's block at the handle's first lock, keeps the handles it has
// seen, and empties its list after each draw as a job's settle does. It is put in place and taken away outside the
// timed window, and registered with markNativeBallzLockRecorder where the drawing kernel has it. A revision without it
// draws these through the strict path, which shortcutDraws shows.
//
// One JSON line: microseconds per pet draw (minimum, first quartile, median, third quartile) over every timed draw and
// per pet, each round's median, the counts (shortcutDraws: the timed draws whose kernel took the shortcut), and SHA-256
// hashes of the back surface after the updates and after the last draw. With --recorder it also gives the number of
// handles the recorder noted (lockRecorder). Two revisions that draw the same pictures print the same hashes.
//
// Measured: the whole pet draw, from the frame and the draw order through balls, lines, paint, eyes, whiskers and
// textures, with their automatic frames, and with --recorder the recorder's calls. Not measured: the world update, the
// frame publication around a pet draw (dirty rectangles, the clip, the after-draw region retirement 0x50, the screen
// copy), the rest of pose capture and name tags (the page calls both during a draw, they are absent here), other pets
// and sprites, and a browser's JIT, GC and compositor.
// A round redraws one unchanged pose with warm caches where the game draws each pet once per update in a new pose, so
// the figures rank revisions and are no frame budget.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {performance} from 'node:perf_hooks';
import {productionStackNames} from './native-production-stack-names.mjs';
import {runSavedPetWorldOriginal,createNativeShellMessageWindow} from './native-saved-pet-world-runner.js';
import {BUILT_PETS} from './native-built-pet-fixture.js';
import {installNativeReproductionFixturePlatform} from './native-pet-conception-fixture.js';
import {createBrowserSystemTime,createBrowserCrtTime} from '../../web/shared/browser-system-time.js';
import {allocateNativeAutomaticBytes,nativeRuntimeMemoryFor} from '../../web/shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';
import {createNativeWorldUpdate} from '../../web/petz/native-world-update.js';
import {createNativePetDrawing} from '../../web/petz/native-pet-drawing.js';
import {markNativeBallzPageWorld,nativeBallzShortcutDraws} from '../../web/petz/native-ballz-draw-kernel.js';
// Looked up by name, so that the bench also runs on a revision whose kernel has no lock recorders.
import * as drawKernel from '../../web/petz/native-ballz-draw-kernel.js';

const count=(name,variable,fallback,least)=>{const value=Number(process.argv.find(a=>a.startsWith(`--${name}=`))?.slice(name.length+3)??process.env[variable]??fallback);if(!Number.isInteger(value)||value<least)throw new Error(`--${name} (or ${variable}) must be a whole number of at least ${least}.`);return value;};
const updates=count('updates','PETZ_PET_DRAW_UPDATES',30,0),draws=count('draws','PETZ_PET_DRAW_COUNT',40,1),rounds=count('rounds','PETZ_PET_DRAW_ROUNDS',5,1),stepMs=100;
const withRecorder=process.argv.includes('--recorder')||process.env.PETZ_PET_DRAW_RECORDER==='1';
const digest=bytes=>createHash('sha256').update(bytes).digest('hex');
// The page gives the automatic allocator itself to the stack providers of its drawing frames (the kernel takes its
// fresh-frame paths only for that function) and fresh bytes of the size passed last to every other provider.
const application=readFileSync(new URL('../../web/petz/browser-native-application.js',import.meta.url),'utf8');
const itself=new Set([...application.matchAll(/\bworld\.getNative(\w+)StackBytes=automaticBytes;/g)].map(m=>m[1]));
assert.ok(itself.has('SurfaceLine')&&itself.has('BallzPen'),'the page gives its drawing frames the automatic allocator itself');
const fresh=(...args)=>allocateNativeAutomaticBytes(args.at(-1));
// The world of the timed draws: the page's providers, and no hook that replaces part of the draw (the saved-pet
// fixture gives the Ballz one, the page none) or presentation addition that the page calls during a draw.
const pageWorld=[...productionStackNames.map(name=>['getNative'+name+'StackBytes',itself.has(name)?allocateNativeAutomaticBytes:fresh]),
 ...['drawNativeBallz459140','drawNativeBallzLines458e30','prepareNativeBallzPen458740','drawNativeSurfaceCircle467500','drawNativeBallzIris459ba0','drawNativeBallzWhiskers458f00','drawNativeWhiskerLine467e50','drawNativeWhiskerRaster467bf0','drawNativeBallzEffect459040','nativeBallzPoseFrames','nativePetNameTags'].map(name=>[name,undefined])];

let surface=null,result=null,skipped=false,shortcutDraws=0;
const context={skip(){skipped=true;},diagnostic(){}};
// The pose test's launch: the next day, which ages the female cat to 51. Her first update earns the Happy Pet
// Certificate, whose notice goes to the game's window.
await runSavedPetWorldOriginal(true,context,{tickCount:1,familyMode:2,primaryPet:BUILT_PETS.maleCat,companionPet:BUILT_PETS.femaleCat,createWindowHandle:owners=>{surface=owners.surface;return createNativeShellMessageWindow(owners);},
 launchDay:{currentMilliseconds:new Date(2026,9,26,12).getTime(),previousMilliseconds:new Date(2026,9,25,12).getTime()},afterLiveTicks:async owners=>{
 const {world,heap,shell,filesystem,actor:maleCat,companionActor:femaleCat}=owners;
 installNativeReproductionFixturePlatform(context,owners);
 for(const name of productionStackNames)world['getNative'+name+'StackBytes']??=(...args)=>new Uint8Array(args.at(-1)).fill(0xa5);
 for(const name of['PetChildFactory','PetChildRestoration','PetDelivery','PetUpdate'])world['getNative'+name+'StackBytes']??=(_actor,n)=>new Uint8Array(n).fill(0xa5);
 for(const name of['PetSavePreparation','PetRegistryIdentity','PetHistorySnapshot'])world['getNative'+name+'StackBytes']??=n=>new Uint8Array(n).fill(0xa5);
 const start=world.nextUnixTime()*1000;let elapsed=0;const now=()=>start+elapsed;
 Object.assign(world,createBrowserSystemTime({now}).hostServices,createBrowserCrtTime(heap,{now}).hostServices);world.getPettingGoalTime=()=>world.nextUnixTime();
 async function finish(task){let step=task.next();while(!step.done){const t=world.nextUnixTime();filesystem.mountFile({path:'C:\\Petz5'+step.value.relativePath,bytes:step.value.bytes,stat:{mtime:t,ctime:t}});step=task.next(true);}return step.value;}
 const update=createNativeWorldUpdate(shell,world);
 for(let tick=0;tick<updates;tick++){await finish(update.updateTask());elapsed+=stepMs;}
 const destination=world.global668e30.fieldc,back=()=>digest(surface.bitmapPixels(surface.bitmapForSurface(destination))),afterUpdates=back();
 const drawing=createNativePetDrawing(world);
 // The lock recorder of --recorder (see above): record() puts it in place and returns the function that takes it away.
 const blocks=new WeakMap();let fresh=[],noted=0;
 const record=()=>{if(!withRecorder)return null;const lock=world.globalLock,recorder=function(handle){const block=lock.call(this,handle);if(block instanceof Uint8Array&&handle!==null&&typeof handle==='object'&&!blocks.has(handle)){blocks.set(handle,block);fresh.push(handle);}return block;};drawKernel.markNativeBallzLockRecorder?.(recorder,lock);world.globalLock=recorder;return ()=>{world.globalLock=lock;noted+=fresh.length;fresh=[];};};
 const pets=[['maleCat',maleCat],['femaleCat',femaleCat]].map(([role,actor])=>{const memory=nativeRuntimeMemoryFor(actor);return {role,actor,table:actor.execution.field0,bounds:createNativeHeapRecordViews(memory,memory.owner(actor)).record(0x140,16),times:new Float64Array(rounds*draws)};});
 const kept=pageWorld.map(([name])=>[name,Object.hasOwn(world,name),world[name]]);
 for(const [name,value] of pageWorld)if(value===undefined)delete world[name];else world[name]=value;
 const unmark=markNativeBallzPageWorld(world);
 try{
  // One untimed draw of each pet must draw balls. A draw clears the drawn flags (Ballz +9014) only after its early
  // returns, so they are cleared here first.
  for(const {role,actor,table,bounds} of pets){const ballz=actor.execution.field3080,flags=heap.bytes(ballz).subarray(0x9014,0x9014+((ballz.field150+ballz.field10c0)|0));flags.fill(0);const unrecord=record();drawing.invoke(actor,table,0x74,bounds,bounds,destination,0);unrecord?.();assert.ok(flags.some(flag=>flag!==0),`${role}: the untimed draw draws balls`);}
  for(let round=0;round<rounds;round++){
   for(const {actor,table,bounds,times} of pets)for(let i=round*draws,end=i+draws;i<end;i++){const unrecord=record(),shortcuts=nativeBallzShortcutDraws,before=performance.now();drawing.invoke(actor,table,0x74,bounds,bounds,destination,0);times[i]=performance.now()-before;unrecord?.();if(nativeBallzShortcutDraws!==shortcuts)shortcutDraws++;}
   globalThis.gc?.();
  }
 }finally{unmark();for(const [name,had,value] of kept)if(had)world[name]=value;else delete world[name];}
 result={afterUpdates,afterDraws:back(),pets,noted};
 // Teardown writes (pet retirement) need a completion. They are not compared.
 return {commitNativeWrite:async()=>{}};
}});

if(skipped){console.error('The pet draw bench needs the imported originals in resources/petz and the project Python (.venv, or PETZ_TEST_PYTHON).');process.exitCode=1;}
else{
 const micro=ms=>Math.round(ms*10000)/10;
 const summary=values=>{const s=Float64Array.from(values).sort(),at=p=>{const x=p*(s.length-1),i=Math.floor(x);return s[i]+(s[Math.min(i+1,s.length-1)]-s[i])*(x-i);};return {min:micro(s[0]),q1:micro(at(0.25)),median:micro(at(0.5)),q3:micro(at(0.75))};};
 const {pets}=result,all=pets.flatMap(pet=>[...pet.times]);
 console.log(JSON.stringify({node:process.version,updates,drawsInARow:draws,rounds,timedDraws:all.length,shortcutDraws,...(withRecorder?{lockRecorder:{handles:result.noted}}:{}),microsecondsPerPetDraw:summary(all),
  pets:Object.fromEntries(pets.map(pet=>[pet.role,summary(pet.times)])),roundMedians:Array.from({length:rounds},(_,r)=>summary(pets.flatMap(pet=>[...pet.times.subarray(r*draws,(r+1)*draws)])).median),
  backAfterUpdates:result.afterUpdates,backAfterDraws:result.afterDraws}));
}
