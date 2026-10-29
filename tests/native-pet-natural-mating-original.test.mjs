import test from 'node:test';
import assert from 'node:assert/strict';
import {runSavedPetWorldOriginal} from './native-saved-pet-world-original.test.mjs';
import {installNativeReproductionFixturePlatform} from './native-pet-conception-fixture.js';
import {createBrowserSystemTime,createBrowserCrtTime} from '../web/browser-system-time.js';
import {createNativeWorldUpdate} from '../web/native-world-update.js';
import {inspectPetAppearance} from '../../Petz5OnlineEditor/web/pet-save.js';
import {readFileSync,writeFileSync} from 'node:fs';
import {createNativeBannerSpriteConstruction} from '../web/native-banner-sprite-construction.js';
import {createNativeAlpoIdAllocation} from '../web/native-alpo-id-allocation.js';
import {snapshotNaturalPregnancy,readBackNaturalPregnancyWrite,restoreNaturalDogPregnancyAndDeliver} from './native-pet-natural-birth-fixture.js';

// Production's automatic-stack name lists; each provider takes its size as the last argument.
const productionStackNames=[...readFileSync(new URL('../web/browser-native-application.js',import.meta.url),'utf8').matchAll(/for\(const name of \[([^\]]*)\]\)world\['getNative'\+name\+'StackBytes'\]/g)].flatMap(m=>m[1].match(/'([^']+)'/g).map(x=>x.slice(1,-1)));

// Observation of naturally selected mating: the original Pouncer/Jeep pair runs
// ordinary world updates while only platform time advances. No goal, plan,
// relationship or trait is assigned. The dog run then restores its actual
// pregnancy write in a fresh world, advances platform time through birth, then
// launches on four successive days through native puppy independence/readback.
// The session launches one day after the saved one, so native launch-day aging
// matures Pouncer (age 27 -> 33); Pet+48c requires age >= 30 to conceive.
// Opt-in long original-resource simulation. Set PETZ_NATURAL_MATING=1 to run it.
const enabled=process.env.PETZ_NATURAL_MATING==='1';
const updates=Number(process.env.PETZ_NATURAL_MATING_UPDATES??12000),stepMs=Number(process.env.PETZ_NATURAL_MATING_STEP_MS??100);
// pair names the saved files; the primary is the male and the companion the female.
async function observe(context,{primaryName,companionName,primaryBreed=null,primaryDefinitionPath=null,constructBanner=false,allowMissingSounds=false,companionBreed='Siamese',companionDefinitionPath=undefined,continueThroughBirth=false}){let outcome=null,pregnancy=null;
 const filePattern=new RegExp(String.raw`^\\Adopted Petz\\(?:${primaryName}|${companionName})\.pet$`);
 await runSavedPetWorldOriginal(true,context,{tickCount:1,familyMode:2,primaryName,primaryBreed,primaryDefinitionPath,companionName,companionBreed,...(companionDefinitionPath?{companionDefinitionPath}:{}),launchDay:{currentMilliseconds:new Date(2026,9,26,12).getTime(),previousMilliseconds:new Date(2026,9,25,12).getTime()},afterLiveTicks:async owners=>{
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
  const update=createNativeWorldUpdate(shell,world),seen=new Map(),trace=[],stackBaseline=heap.stackDiagnostics();let ticks=0,failure=null;
  try{for(;ticks<updates&&(info.field5bb90===null||info.field5bb90===0);ticks++){
   await finish(update.updateTask());assert.deepEqual(heap.stackDiagnostics(),stackBaseline);elapsed+=stepMs;
   for(const[who,a]of[[primaryName,father],[companionName,mother]]){const g=goal(a);const key=who+':'+g;seen.set(key,(seen.get(key)??0)+1);}
   if(ticks%250===0)trace.push(`${ticks}:${goal(father)},${goal(mother)}`);
   if(ticks%500===0)console.log('natural mating progress '+JSON.stringify({primaryName,ticks,goals:[goal(father),goal(mother)]}));
   if(!live(father)||!live(mother))break;
  }}catch(error){failure=error;}
  outcome={ticks,pregnant:info.field5bb90!==null&&info.field5bb90!==0,offspring:info.field5bb8c,written,missingSounds:[...missingSounds],failure:failure?String(failure.message).slice(0,300):null};
  context.diagnostic(JSON.stringify(outcome));context.diagnostic('goal trace '+trace.join(' '));
  context.diagnostic('goal/plan frequencies '+JSON.stringify([...seen].sort((a,b)=>b[1]-a[1]).slice(0,40)));
  if(failure)context.diagnostic(failure.stack.split('\n').slice(0,25).join(' | '));
  if(continueThroughBirth&&outcome.pregnant&&!failure){pregnancy=snapshotNaturalPregnancy(world,info,pregnancyBytes);if(process.env.PETZ_NATURAL_PREGNANCY_OUTPUT){writeFileSync(process.env.PETZ_NATURAL_PREGNANCY_OUTPUT,pregnancy.bytes);writeFileSync(process.env.PETZ_NATURAL_PREGNANCY_OUTPUT+'.json',JSON.stringify({...pregnancy,bytes:undefined,genome:Array.from(pregnancy.genome),ancestry:Array.from(pregnancy.ancestry)}));}}
  return{commitNativeWrite,companionRetired:!live(mother),primaryRetired:!live(father)};
 }});
 assert.equal(outcome?.failure,null,'no native boundary is reached during the observation');
 assert.ok(outcome.pregnant,'natural mating produced a pregnancy within the observation window');
 if(continueThroughBirth)await restoreNaturalDogPregnancyAndDeliver(context,pregnancy);
}
test('original Pouncer and Jeep reach naturally selected mating through ordinary updates',{skip:!enabled&&'set PETZ_NATURAL_MATING=1 (30+ minute observation)'},context=>observe(context,{primaryName:'Pouncer',companionName:'Jeep'}));
// Dog pair: the saved male dog and a female dog test save derived from it (same breed).
test('original male and female dogs reach natural conception, saved pregnancy, birth and puppy independence',{skip:!enabled&&'set PETZ_NATURAL_MATING=1 (long native simulation)'},context=>observe(context,{continueThroughBirth:true,constructBanner:true,allowMissingSounds:true,primaryName:'Chip',primaryBreed:'Scottie',primaryDefinitionPath:String.raw`\Resource\Dogz\Scottie.dog`,companionName:'Lass',companionBreed:'Scottie',companionDefinitionPath:String.raw`\Resource\Dogz\Scottie.dog`}));
