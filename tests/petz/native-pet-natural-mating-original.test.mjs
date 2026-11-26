import test from 'node:test';
import assert from 'node:assert/strict';
import {runSavedPetWorldOriginal,createNativeShellMessageWindow} from './native-saved-pet-world-runner.js';
import {BUILT_PETS} from './native-built-pet-fixture.js';
import {installNativeReproductionFixturePlatform} from './native-pet-conception-fixture.js';
import {createBrowserSystemTime,createBrowserCrtTime} from '../../web/shared/browser-system-time.js';
import {createNativeWorldUpdate} from '../../web/petz/native-world-update.js';
import {createNativeApplicationUpdate} from '../../web/petz/native-application-update.js';
import {inspectPetAppearance} from '../../web/petz/pet-save.js';
import {writeFileSync} from 'node:fs';
import {productionStackNames} from './native-production-stack-names.mjs';
import {createNativeBannerSpriteConstruction} from '../../web/petz/native-banner-sprite-construction.js';
import {createNativeAlpoIdAllocation} from '../../web/petz/native-alpo-id-allocation.js';
import {createNativePetDestruction} from '../../web/petz/native-pet-destruction.js';
import {snapshotNaturalPregnancy,readBackNaturalPregnancyWrite,restoreNaturalPregnancyAndDeliver} from './native-pet-natural-birth-fixture.js';

// Observation of naturally selected mating: a built test pair of one species runs
// ordinary world updates while only platform time advances. No goal, plan,
// relationship or trait is assigned. Each run then restores its actual
// pregnancy write in a fresh world, advances platform time through birth, then
// launches on four successive days through native offspring independence/readback.
// The session launches one day after the saved one; native launch-day aging adds 6 (the male cat 33 -> 39, the female
// cat 45 -> 51, the dogs 51 -> 57); Pet+48c requires age >= 30 to conceive.
// Mate needs a finished courtship: GoalMate::Filter (543020) asks both pets for relationship type 2 at level 4 toward
// each other (RelationshipRange words 2, 3, 6 and 7, read by Pet+814 551d70). The built pets have not met. The
// courtship steps (Pet+59c 52a630, mode 1) start the courtship at level 0 or raise it by one at every 1,680th update
// of a pet except each 2,520th, so level 4 comes after 11,760 updates at the earliest. At each 2,520th update the
// same routine (mode 0), at most once in 20 minutes of platform time, lowers levels 1 to 3 by one and clears levels 0
// and 4. At the game's own 50 ms an update those 20 minutes are 24,000 updates, so a courtship holds level 4 from
// update 11,760 or 13,440 until about 27,720, and the next courtships until about 52,920 and 78,120; 100 ms halves the
// 20 minutes, which leaves level 4 a few thousand updates. GoalMate also refuses once the cursor has been idle for more
// than 12,000 updates. Plan 52 mostly fails (one of the 27 episodes of the first cat and dog runs conceived), so the
// defaults give three courtships: 80,000 updates at 50 ms, with the cursor moved every 600 updates. The run ends at
// conception.
// Opt-in long original-resource simulation. Set PETZ_NATURAL_MATING=1 to run it.
const enabled=process.env.PETZ_NATURAL_MATING==='1';
// A stop after many minutes is reported with the whole native call chain, not Node's ten frames.
if(enabled)Error.stackTraceLimit=Math.max(Error.stackTraceLimit,100);
// PETZ_NATURAL_MATING_PAIR_ONLY=1 deletes the startup fixture's cat (PetSprite deletion with its own save)
// before the first observed update, so only the saved pair is in the world, as in a real two-pet session.
const pairOnly=process.env.PETZ_NATURAL_MATING_PAIR_ONLY==='1';
// PETZ_NATURAL_MATING_CURSOR_EVERY=N runs the application input prelude (402f30: GetCursorPos -> Shell +2f8/+2fc)
// before every update, as production does, and moves the reported cursor 8 pixels right or back every N updates,
// with no button down, so the CursorSprite update (4bae10) resets its idle counter (+3cbc) as a moving mouse does.
// Default 600; 0 leaves the cursor idle.
const cursorEvery=Number(process.env.PETZ_NATURAL_MATING_CURSOR_EVERY??600);
const updates=Number(process.env.PETZ_NATURAL_MATING_UPDATES??80000),stepMs=Number(process.env.PETZ_NATURAL_MATING_STEP_MS??50);
// primary: the male, companion: the female, test pets of one species by role (BUILT_PETS); companionDefinitionPath: her
// breed file, which the birth's restored world names.
async function observe(context,{primary,companion,constructBanner=false,allowMissingSounds=false,companionDefinitionPath=String.raw`\Resource\Catz\Siamese.cat`,continueThroughBirth=false}){let outcome=null,pregnancy=null;
 const primaryName=primary.name,companionName=companion.name;
 const filePattern=new RegExp(String.raw`^\\Adopted Petz\\(?:${primaryName}|${companionName})\.pet$`);
 // With the cats, the same launch ages the female cat to 51: her first update earns the Happy Pet Certificate, whose
 // notice goes to the game's window (the female dog is built at 51 with the certificate).
 await runSavedPetWorldOriginal(true,context,{tickCount:1,familyMode:2,primaryPet:primary,companionPet:companion,createWindowHandle:createNativeShellMessageWindow,launchDay:{currentMilliseconds:new Date(2026,9,26,12).getTime(),previousMilliseconds:new Date(2026,9,25,12).getTime()},afterLiveTicks:async owners=>{
  const{world,heap,shell,filesystem,actor:father,companionActor:mother}=owners,info=mother.execution.field4b64;
  installNativeReproductionFixturePlatform(context,owners);
  // Unhandled-virtual boundaries report their slot; nothing tests these hooks for presence.
  for(const name of['invokeUnknownNativeSSBringPropOwnerVirtual','invokeUnknownNativePetLocomotionVirtual'])world[name]??=(_a,t,slot)=>{throw Error(`${name} reached slot 0x${slot.toString(16)} on table 0x${(t?.address??0).toString(16)}`);};
  assert.ok(productionStackNames.includes('CursorAffectionPlan'));for(const name of productionStackNames)world['getNative'+name+'StackBytes']??=(...args)=>new Uint8Array(args.at(-1)).fill(0xa5);
  for(const name of['PetChildFactory','PetChildRestoration','PetDelivery','PetUpdate'])world['getNative'+name+'StackBytes']??=(_actor,n)=>new Uint8Array(n).fill(0xa5);
  for(const name of['PetSavePreparation','PetRegistryIdentity','PetHistorySnapshot'])world['getNative'+name+'StackBytes']??=n=>new Uint8Array(n).fill(0xa5);
  // Production's Oberon initialization constructs the global banner (66a240, 4b3d10/4b3f10);
  // the minimal startup fixture leaves it null. The dog pair reaches plans that read its +3650 records.
  if(constructBanner&&(world.global66a240===null||world.global66a240===undefined)){
   world.getNativeBannerSpriteInitializationStackBytes??=(_actor,n)=>new Uint8Array(n).fill(0xa5);
   const raw=world.allocateNativePetConstruction(0x3ec4);heap.bytes(raw).fill(0);const banners=createNativeBannerSpriteConstruction(world);
   world.global66a240=banners.construct(raw,1);banners.initialize(world.global66a240,createNativeAlpoIdAllocation(null,world).getUniqueId(1000));
  }
  // Scripts can name sounds that no original module contains; the native catch
  // continuation skips them, as production's diagnostics handler does.
  const missingSounds=new Set();if(allowMissingSounds){const strict=world.reportSoundPlaybackError;world.reportSoundPlaybackError=(actor,code,detail)=>{if(code!=='sound-file-not-found')return strict(actor,code,detail);missingSounds.add(detail.filename);};}
  const start=world.nextUnixTime()*1000;let elapsed=0;const now=()=>start+elapsed;
  Object.assign(world,createBrowserSystemTime({now}).hostServices,createBrowserCrtTime(heap,{now}).hostServices);world.getPettingGoalTime=()=>world.nextUnixTime();
  const written=[];let pregnancyBytes=null;
  async function commitNativeWrite(intent){assert.equal(intent.kind,'write');assert.match(intent.relativePath,filePattern);assert.equal(inspectPetAppearance(intent.bytes).payloadChecksumVerified,true);written.push(intent.relativePath);if(continueThroughBirth&&intent.relativePath==='\\Adopted Petz\\'+companionName+'.pet'&&info.field5bb90&&!pregnancyBytes)pregnancyBytes=readBackNaturalPregnancyWrite(intent.bytes);}
  async function finish(task){let step=task.next(),count=0;while(!step.done){assert.ok(++count<=12,'bounded native writes per operation');await commitNativeWrite(step.value);const t=world.nextUnixTime();filesystem.mountFile({path:'C:\\Petz5'+step.value.relativePath,bytes:step.value.bytes,stat:{mtime:t,ctime:t}});step=task.next(true);}return step.value;}
  const live=a=>{try{heap.bytes(a);return true;}catch{return false;}};
  const goal=a=>{if(!live(a))return 'retired';const g=a.execution.field3d50?.field14?.[0];return g?`${g.field4}/${g.field44}`:'-';};
  if(pairOnly){const registry=world.global66a810,isPet=a=>{try{return Boolean(a.execution.field4b64);}catch{return false;}};const others=heap.pointerWords(registry.field4c).slice(0,registry.field50).filter(a=>a&&a!==father&&a!==mother&&isPet(a));assert.equal(others.length,1,'one startup pet besides the saved pair');const task=createNativePetDestruction(world).deletePetTask(others[0],1);let step=task.next(),count=0;while(!step.done){assert.ok(++count<=12,'bounded native writes per operation');assert.equal(step.value.kind,'write');const t=world.nextUnixTime();filesystem.mountFile({path:'C:\\Petz5'+step.value.relativePath,bytes:step.value.bytes,stat:{mtime:t,ctime:t}});step=task.next(true);}assert.ok(!live(others[0]),'startup pet freed');}
  let moveCursor=null;if(cursorEvery>0){const app={flag10:0,flag2c:0,flag2d:0,flag2e:0,flag2f:0},input=createNativeApplicationUpdate(world),x0=shell.field2f8,y0=shell.field2fc;let x=x0;
   world.getNativeApplicationInputScratch??=()=>new Uint8Array(32);world.getCursorPos=p=>{p.x=(x+shell.field2bc)|0;p.y=(y0+shell.field2c0)|0;return true;};
   world.clientToScreen??=()=>true;world.getClientRect??=(_hwnd,r)=>{r.left=r.top=0;r.right=640;r.bottom=480;return true;};world.offsetRect??=(r,dx,dy)=>{r.left+=dx;r.right+=dx;r.top+=dy;r.bottom+=dy;return true;};
   moveCursor=tick=>{x=Math.floor(tick/cursorEvery)%2===1?(x0+8)|0:x0;input.inputPrelude(app,true);assert.deepEqual([shell.field2f8,shell.field2fc],[x,y0],'cursor reaches Shell client position');};}
  // Mate episodes (goal 56) per pet: first and last update, last Plan 52 phase and state, following goal.
  const episodes=[],open=new Map(),mateStep=(who,a)=>{const g=goal(a),o=open.get(who);if(g.startsWith('56/')){const p=a.execution.field3d50.field14[0].field40,last=`ph${p?.field38}|t${p?.field40}|s${a.stateMachine?.field4}`;if(o){o.end=ticks;o.last=last;}else open.set(who,{who,start:ticks,end:ticks,last});}else if(o){episodes.push({...o,next:g});open.delete(who);}};
  const update=createNativeWorldUpdate(shell,world),seen=new Map(),trace=[],stackBaseline=heap.stackDiagnostics();let ticks=0,failure=null;
  try{for(;ticks<updates&&(info.field5bb90===null||info.field5bb90===0);ticks++){
   moveCursor?.(ticks);await finish(update.updateTask());assert.deepEqual(heap.stackDiagnostics(),stackBaseline);elapsed+=stepMs;
   for(const[who,a]of[[primaryName,father],[companionName,mother]]){const g=goal(a);const key=who+':'+g;seen.set(key,(seen.get(key)??0)+1);if(live(a))mateStep(who,a);}
   if(ticks%250===0)trace.push(`${ticks}:${goal(father)},${goal(mother)}`);
   if(ticks%500===0)console.log('natural mating progress '+JSON.stringify({primaryName,ticks,goals:[goal(father),goal(mother)]}));
   if(!live(father)||!live(mother))break;
  }}catch(error){failure=error;}
  outcome={ticks,pregnant:info.field5bb90!==null&&info.field5bb90!==0,offspring:info.field5bb8c,written,missingSounds:[...missingSounds],failure:failure?String(failure.message).slice(0,300):null};
  context.diagnostic(JSON.stringify(outcome));context.diagnostic('goal trace '+trace.join(' '));
  context.diagnostic('goal/plan frequencies '+JSON.stringify([...seen].sort((a,b)=>b[1]-a[1]).slice(0,40)));
  context.diagnostic('mate episodes '+JSON.stringify([...episodes,...open.values()]));context.diagnostic('cursor idle '+world.global66a338?.execution?.field3cbc);
  if(failure)context.diagnostic(failure.stack.split('\n').slice(0,25).join(' | '));
  if(continueThroughBirth&&outcome.pregnant&&!failure){pregnancy=snapshotNaturalPregnancy(world,info,pregnancyBytes);if(process.env.PETZ_NATURAL_PREGNANCY_OUTPUT){writeFileSync(process.env.PETZ_NATURAL_PREGNANCY_OUTPUT,pregnancy.bytes);writeFileSync(process.env.PETZ_NATURAL_PREGNANCY_OUTPUT+'.json',JSON.stringify({...pregnancy,bytes:undefined,genome:Array.from(pregnancy.genome),ancestry:Array.from(pregnancy.ancestry)}));}}
  return{commitNativeWrite,companionRetired:!live(mother),primaryRetired:!live(father)};
 }});
 assert.equal(outcome?.failure,null,'no native boundary is reached during the observation');
 assert.ok(outcome.pregnant,'natural mating produced a pregnancy within the observation window');
 if(continueThroughBirth)await restoreNaturalPregnancyAndDeliver(context,pregnancy,{primaryPet:primary,companionName,companionBreed:companion.breed,companionDefinitionPath});
}
test('original male and female cats reach natural conception, saved pregnancy, birth and kitten independence',{skip:!enabled&&'set PETZ_NATURAL_MATING=1 (30+ minute observation)'},context=>observe(context,{continueThroughBirth:true,primary:BUILT_PETS.maleCat,companion:BUILT_PETS.femaleCat}));
// Dog pair: the built male and female dogs (same breed).
test('original male and female dogs reach natural conception, saved pregnancy, birth and puppy independence',{skip:!enabled&&'set PETZ_NATURAL_MATING=1 (long native simulation)'},context=>observe(context,{continueThroughBirth:true,constructBanner:true,allowMissingSounds:true,primary:BUILT_PETS.maleDog,companion:BUILT_PETS.femaleDog,companionDefinitionPath:String.raw`\Resource\Dogz\Scottie.dog`}));
