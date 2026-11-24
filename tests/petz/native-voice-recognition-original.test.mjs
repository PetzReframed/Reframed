import test from 'node:test';import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';import {existsSync,readFileSync} from 'node:fs';import {createHash} from 'node:crypto';import {fileURLToPath} from 'node:url';
import {runSavedPetWorldOriginal} from './native-saved-pet-world-runner.js';
import {BUILT_PETS} from './native-built-pet-fixture.js';
import {createNativeWorldUpdate} from '../../web/petz/native-world-update.js';
import {createNativePetRelativePoint} from '../../web/petz/native-pet-relative-point.js';
import {createNativePetRestoredAdmission} from '../../web/petz/native-pet-restored-admission.js';
import {createNativeVoiceRecognition} from '../../web/petz/native-voice-recognition.js';
import {buildNativeVoiceDictionary,nativeVoiceBaseWords,NATIVE_VOICE_CONCEPTS} from '../../web/petz/native-voice-vocabulary.js';
// Concept injection with the saved test pets (a male cat and a female cat) in
// the original Family Room: word ids go through the real world update, the
// HandleEvents and RunUpdate hooks, the native GoalManager and goal execution.
const root=fileURLToPath(new URL('../..',import.meta.url));
function originalResources(context){
 const python=`${root}/.venv/${process.platform==='win32'?'Scripts/python.exe':'bin/python'}`,game=process.env.PETZ_GAME_DIR??'';
 if(!existsSync(python)||!existsSync(`${game}/Resource/Petz 5 Rez.dll`)){context.skip('Petz 5 installation and project Python required');return null;}
 const result=spawnSync(python,['-c','import json,sys;from pathlib import Path;from server.petz.native_voice_resources import native_voice_resources;print(json.dumps(native_voice_resources(Path(sys.argv[1])/"Resource")))',game],{cwd:root,encoding:'utf8'});assert.equal(result.status,0,result.stderr);
 return JSON.parse(result.stdout).map(r=>Uint8Array.from(Buffer.from(r.bytes,'base64')));
}
// The production page's stack scratch providers (as the toy soak installs them).
const productionStackNames=[...readFileSync(new URL('../../web/petz/browser-native-application.js',import.meta.url),'utf8').matchAll(/for\(const name of \[([^\]]*)\]\)world\['getNative'\+name\+'StackBytes'\]/g)].flatMap(m=>m[1].match(/'([^']+)'/g).map(x=>x.slice(1,-1)));
function installStacks(world){for(const name of [...productionStackNames,'PetMatePoint','PetColorRestore','SpriteColorRemap','HostLoad'])world['getNative'+name+'StackBytes']??=(...args)=>new Uint8Array(args.at(-1)).fill(0xa5);}
const text=b=>String.fromCharCode(...b.subarray(0,b.indexOf(0)<0?b.length:b.indexOf(0)));
function install(world,petRegistry,resources,options={}){
 installStacks(world);
 const dictionary=buildNativeVoiceDictionary(resources),words=nativeVoiceBaseWords(dictionary);
 const voice=createNativeVoiceRecognition(world,{dictionary,adoptedName:i=>petRegistry.descriptorRows()[i]?.field2??null,...options});
 world.nativeVoiceRecognition=voice;
 const first=concept=>words.find(w=>w.concept===NATIVE_VOICE_CONCEPTS[concept]).index;
 const nameId=actor=>1000+petRegistry.descriptorRows().findIndex(row=>text(row.field2)===text(actor.execution.field4b64.field5bbb4.field8));
 return{voice,first,nameId};
}
const active=actor=>actor.execution.field3d50.field14[0];
const goals=actor=>actor.execution.field3d50.field14.filter(g=>g&&g.field4>=0).map(g=>[g.field4,g.field28,g.field2c,g.field30]);
function untilInterruptible(update,pets,limit=400){for(let n=0;n<limit;n++){if(pets.every(p=>active(p)?.flag139))return n;update.update();}assert.fail('pets never became interruptible: '+JSON.stringify(pets.map(p=>({goal:active(p)?.field4,plan:active(p)?.field44,state:p.stateMachine.field4}))));}
// The player points at the floor beside a pet: only the Shell's mouse position changes (as the player-interaction
// fixture's step sets it); the cursor's own update moves the cursor there. "Come" sends the cat to the cursor
// (followSprite 29 or affectionToCursor 2, a draw); at the Shell's starting position, above the floor, the cursor
// is out of her reach, and either plan then ends only through its own give-up test, which the next command's
// 400-update wait does not always cover.
function pointBeside(world,shell,pet){
 const p=createNativePetRelativePoint(world).relativePoint(pet,{},pet),view=shell.field2ac,area=world.global66a820;
 const x=p.field0+(p.field0<((view.left+view.right)>>1)?120:-120),floor=createNativePetRestoredAdmission(world).floor(area,area.field0,{field0:x,field4:p.field4});
 shell.field300=shell.field2f8;shell.field304=shell.field2fc;shell.field2f8=x;shell.field2fc=Math.max(p.field4,floor+20);
}

test('voice: saved cats hear a name, take focus, and only the focused cat obeys sit',async context=>{
 const resources=originalResources(context);if(!resources)return;
 await runSavedPetWorldOriginal(true,context,{tickCount:10,companionPet:BUILT_PETS.femaleCat,afterLiveTicks:async({world,heap,actor,companionActor,shell,petRegistry})=>{
  const {voice,first,nameId}=install(world,petRegistry,resources),update=createNativeWorldUpdate(shell,world),pets=[actor,companionActor],baseline=heap.stackDiagnostics();
  const waited=untilInterruptible(update,pets);context.diagnostic(`both cats interruptible after ${waited} updates`);
  // "<companion>, sit" as one utterance: the name, then sit on the next update.
  voice.queueWords([nameId(companionActor),first('sit')]);update.update();
  assert.equal(voice.focus,companionActor,'saying its name gives the companion the voice focus');
  assert.ok(goals(companionActor).some(([id,a])=>id===75&&a===400),'myName adds reactToSound 400');
  assert.ok(goals(actor).some(([id,a])=>id===75&&a===400),'before any focus the other cat hears otherName and reacts to the sound');
  update.update();
  assert.ok(!goals(companionActor).some(([id,a])=>id===75&&a===27),'sit arriving while reactToSound runs is dropped (+139 is clear)');
  assert.deepEqual(voice.inspect(companionActor).tokens.map(t=>t.handled),[true,true]);
  // Once the focused cat is interruptible again, sit reaches it alone.
  const later=untilInterruptible(update,pets);context.diagnostic(`interruptible again after ${later} updates`);
  voice.queueWords([first('sit')]);update.update();
  assert.ok(goals(companionActor).some(([id,a,b,c])=>id===75&&a===27&&b===0&&c===0),'focused cat: reactToSound with action 27');
  assert.ok(!goals(actor).some(([id,a])=>id===75&&a===27),'the other cat ignores commands once a focus exists');
  context.diagnostic(`companion active goal ${active(companionActor).field4}, plan ${active(companionActor).field44}`);
  // "no" clears the queue and adds reactToYesNo; then come with the cursor.
  untilInterruptible(update,[companionActor]);const queued=goals(companionActor).map(String);voice.queueWords([first('negativeFeedback')]);update.update();
  assert.equal(active(companionActor).field4,76,'reactToYesNo after no');
  // A goal the cat takes up again in the same update (the built test cat takes cursor affection, goal 3, at once)
  // is not one left over: none of the goals queued before "no" remains.
  assert.deepEqual(goals(companionActor).filter(g=>g[0]!==76&&queued.includes(String(g))),[],'the queue was cleared first');
  untilInterruptible(update,[companionActor]);pointBeside(world,shell,companionActor);voice.queueWords([first('comeHere')]);update.update();
  const come=companionActor.execution.field3d50.field14.find(g=>g?.field4===75);assert.ok(come,'come adds reactToSound');
  assert.ok([2,29].includes(come.field28));assert.equal(come.field8.fieldc,world.global66a338??world.getNativeCursorSprite4ba5a0());assert.equal(come.field2c,Math.trunc(companionActor.execution.field3e04/2));assert.ok([1,27].includes(come.field30));
  // Toy words: the shell search finds nothing in the Family Room (case c).
  untilInterruptible(update,[companionActor]);const before=voice.snapshot();voice.queueWords([first('shell')]);update.update();
  assert.equal(voice.snapshot().lastConcept,NATIVE_VOICE_CONCEPTS.shell);assert.ok(goals(companionActor).some(([id,a])=>id===75&&a===400)||before.lastConcept!==null);
  for(let n=0;n<20;n++)update.update();assert.deepEqual(heap.stackDiagnostics(),baseline,'no stack storage left behind');
  delete world.nativeVoiceRecognition;
  return{commitNativeWrite:async()=>{}};
 }});
});

test('voice PORT EXTENSION: "<name>, sit" in one breath reaches the focused cat once it can be interrupted',async context=>{
 const resources=originalResources(context);if(!resources)return;
 await runSavedPetWorldOriginal(true,context,{tickCount:10,companionPet:BUILT_PETS.femaleCat,afterLiveTicks:async({world,heap,actor,companionActor,shell,petRegistry})=>{
  const {voice,first,nameId}=install(world,petRegistry,resources,{holdCommandsAfterName:true}),update=createNativeWorldUpdate(shell,world),pets=[actor,companionActor],baseline=heap.stackDiagnostics();
  untilInterruptible(update,pets);voice.queueWords([nameId(companionActor),first('sit')]);update.update();update.update();
  assert.equal(voice.focus,companionActor);assert.deepEqual(voice.inspect(companionActor).tokens.map(t=>t.handled),[false,true],'sit is held while the cat reacts to its name');
  assert.equal(voice.inspect(actor).tokens[0].handled,true,'the other cat takes the native path');
  let n=0;while(!goals(companionActor).some(([id,a])=>id===75&&a===27)&&n<400){update.update();n++;}
  context.diagnostic(`held sit reached the focused cat after ${n} more updates`);
  assert.ok(goals(companionActor).some(([id,a])=>id===75&&a===27),'the held sit reacts once +139 is set');
  assert.ok(!goals(actor).some(([id,a])=>id===75&&a===27));
  for(let i=0;i<10;i++)update.update();assert.deepEqual(heap.stackDiagnostics(),baseline);
  delete world.nativeVoiceRecognition;return{commitNativeWrite:async()=>{}};
 }});
});

// Off state: no hook is installed, so nothing runs. With the module installed but
// idle (no words, level 0) the shared RNG and pet state stay byte-identical.
async function observe(context,mode,resources){
 let observation=null;
 await runSavedPetWorldOriginal(true,context,{tickCount:10,companionPet:BUILT_PETS.femaleCat,afterLiveTicks:async({world,heap,actor,companionActor,shell,petRegistry})=>{
  installStacks(world);let installed=null;if(mode!=='off')installed=install(world,petRegistry,resources);
  if(mode==='word')installed.voice.queueWords([installed.first('sit'),installed.first('comeHere')],5);
  const draws=[],shared=world.nextRandom;world.nextRandom=()=>{const value=shared.call(world);draws.push(value);return value;};
  const update=createNativeWorldUpdate(shell,world);for(let n=0;n<60;n++)update.update();
  world.nextRandom=shared;delete world.nativeVoiceRecognition;
  const digest=createHash('sha256');for(const p of [actor,companionActor])digest.update(heap.bytes(p));
  observation={draws:createHash('sha256').update(draws.join(',')).digest('hex'),count:draws.length,state:digest.digest('hex')};
  return{commitNativeWrite:async()=>{}};
 }});
 return observation;
}
test('voice off and voice idle leave RNG and pet state byte-identical; a word changes them',async context=>{
 const resources=originalResources(context);if(!resources)return;
 const off=await observe(context,'off',resources);if(!off)return;
 const idle=await observe(context,'idle',resources),word=await observe(context,'word',resources);
 context.diagnostic(JSON.stringify({off,idle,word}));
 assert.deepEqual(idle,off);
 assert.notDeepEqual(word,off,'the measurement is sensitive to voice input');
});
