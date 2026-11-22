import test from 'node:test';
import assert from 'node:assert/strict';
import {observePlayerInteraction} from './native-player-interaction-fixture.js';
import {traceWorld} from './native-cat-mouse-fixture.js';
import {nativeBehaviorVeto,nativeBehaviorSpecies,nativeBehaviorGoals,NATIVE_BEHAVIOR_SPECIES} from '../../web/petz/native-behavior-options.js';

// Behavior Options with every box ticked is the original game. One pet of each kind is adopted by the test through
// the port's own adoption path (native-built-pet-fixture.js; no saved pet file is read) and the same recorded run
// is made three times in the Family Room:
//   absent: world.nativeBehaviorVeto is not defined, as in every other test world;
//   null:   it is null (nothing cleared), read through a counting getter;
//   others: every clearable goal is cleared for each kind that has no pet in the room (the three other kinds when
//           the adopted pet is alone), none for a kind that has one.
// Every update's published frames, frame hash, random draw count and hash of the drawn values must be equal in the
// three runs, and so must every live actor's bytes at the end: the same candidate rows, the same random state and
// the same chosen goals. The pet must be recognised as its kind, and the searches must have been reached (the
// getter was read).
// The others run also records what the veto was asked: `asked` counts, by kind, every time a cleared kind's list
// was consulted (the veto does that only for a pet of that kind), and `hits` lists [update, kind, class id] for each
// goal passed over. Both must stay empty: a consulted list means a pet of a kind that was not in the room when the
// run began searched for a goal, and the comparison says so instead of only "update N differs". `scene` is the
// kinds of the pets in the room at the start and at the end.
// PETZ_BEHAVIOR_OPTIONS_UPDATES shortens the runs; PETZ_BEHAVIOR_OPTIONS_KINDS (for example "pigz,bunnyz") runs
// only those kinds.
const UPDATES=Number(process.env.PETZ_BEHAVIOR_OPTIONS_UPDATES??240);
// The boxes apply by the kind of animal, whoever it is (owner decision 2026-11-22: hosts and any other pet in the
// room included). The fixture's Family Room has a cat in it beside the adopted pet (`scene` shows catz in the pig's
// and the bunny's rooms). One more pig run, `present`, clears the goals of that other kind: the cat's list must then
// be consulted and goals passed over, while the pig's own kind is never consulted. Its length is its own
// (PETZ_BEHAVIOR_OPTIONS_PRESENT_UPDATES): the cat's first cleared goal came at update 143 of the first run of this file.
const PRESENT_UPDATES=Number(process.env.PETZ_BEHAVIOR_OPTIONS_PRESENT_UPDATES??180);
const KINDS=process.env.PETZ_BEHAVIOR_OPTIONS_KINDS?process.env.PETZ_BEHAVIOR_OPTIONS_KINDS.split(',').map(kind=>kind.trim()):NATIVE_BEHAVIOR_SPECIES;
const PETS={
 catz:{name:'Calla',species:'cat',breed:'Calico',sex:'female'},
 dogz:{name:'Scout',species:'dog',breed:'Scottie',sex:'male'},
 pigz:{name:'Truffle',species:'dog',breed:'Pig',sex:'female',pigsBunnies:true},
 bunnyz:{name:'Clover',species:'cat',breed:'Bunny',sex:'male',pigsBunnies:true},
};
const POINTER=Object.freeze({x:512,y:650}),runs={};
// Bunny.cat's sound list names recordings that never shipped (none.wav): the game plays nothing and reports it, and
// the fixture's audio makes every report an error. The report for exactly that file is counted instead; any other
// report stays an error. Installed when the world is made (the pet's entrance already runs before the test's body),
// as an accessor, so that the audio fixture's own later assignment becomes the strict handler behind it.
function tolerateMissingBunnySound(world,counts){
 let strict=world.reportSoundPlaybackError;
 const report=(a,code,detail)=>{if(code==='sound-file-not-found'&&/\\none\.wav$/i.test(String(detail?.filename))){counts.none++;return;}if(typeof strict!=='function')throw Error('Sound playback error before the audio fixture: '+JSON.stringify({code,detail}));return strict(a,code,detail);};
 Object.defineProperty(world,'reportSoundPlaybackError',{configurable:true,enumerable:true,get:()=>report,set(value){strict=value;}});
}
function script(species,mode){
 const sounds={none:0};
 return context=>observePlayerInteraction(context,async owners=>{
  const {world,heap,actor,step}=owners,trace=traceWorld(world),lines=[],asked={},hits=[];let reads=0,update=-1,cleared=[];
  // The kinds of the pets in the room: every live actor whose class is a pet's.
  const scene=()=>{const m=world.global66a810;return[...new Set(heap.pointerWords(m.field4c).slice(0,m.field50).map(a=>a?nativeBehaviorSpecies(a):null).filter(Boolean))].sort();};
  const before=scene();
  if(mode==='null')Object.defineProperty(world,'nativeBehaviorVeto',{configurable:true,get(){reads++;return null;}});
  if(mode==='others'||mode==='present'){
   // present: the opposite choice, the kinds of the OTHER pets that are in the room (below).
   cleared=NATIVE_BEHAVIOR_SPECIES.filter(other=>other!==species&&before.includes(other)===(mode==='present'));
   const plain=nativeBehaviorVeto(Object.fromEntries(cleared.map(other=>[other,nativeBehaviorGoals(other).map(goal=>goal.id)])));assert.ok(plain,'a kind without a pet in the room: '+JSON.stringify(before));assert.equal(plain[species],null);
   // The same veto with each list recording what it is asked.
   const veto=Object.fromEntries(NATIVE_BEHAVIOR_SPECIES.map(kind=>[kind,plain[kind]===null?null:{has(id){asked[kind]=(asked[kind]??0)+1;const found=plain[kind].has(id);if(found)hits.push([update,kind,id]);return found;}}]));
   Object.defineProperty(world,'nativeBehaviorVeto',{configurable:true,get(){reads++;return veto;}});
  }
  for(let i=0;i<(mode==='present'?PRESENT_UPDATES:UPDATES);i++){update=i;step(`u${i}`,POINTER,false);lines.push(`${i} ${trace.line()}`);}
  runs[species+':'+mode]={lines,...trace.actors(heap),reads,kind:nativeBehaviorSpecies(actor),present:'nativeBehaviorVeto' in world,draws:trace.draws(),frames:trace.frames(),scene:[before,scene()],cleared,asked,hits,sounds:sounds.none};
  context.diagnostic(JSON.stringify({species,mode,reads,draws:trace.draws(),frames:trace.frames(),last:lines.at(-1),scene:[before,scene()],cleared,asked,hits:hits.slice(0,8),missingNoneWav:sounds.none}));
 },{displaySize:[1024,768],familyMode:2,primaryPet:PETS[species],...(species==='bunnyz'?{createWindowHandle:({world})=>{tolerateMissingBunnySound(world,sounds);return {};}}:{})});
}
if(KINDS.includes('pigz')){
 test('pigz: veto present',script('pigz','present'));
 test('pigz: clearing the goals of the other kind in the room reaches that pet, whoever it is, and not the pig',context=>{
  const run=runs['pigz:present'];if(!run){context.skip('the run did not run (imported originals and project Python required, or it failed above)');return;}
  assert.ok(run.cleared.length>0&&!run.cleared.includes('pigz'),'another kind is in the pig\'s room: '+JSON.stringify(run.scene));
  for(const kind of run.cleared)assert.ok(run.asked[kind]>0,`the ${kind} list was consulted: ${JSON.stringify(run.asked)}`);
  assert.deepEqual(Object.keys(run.asked).sort(),[...run.cleared].sort(),'only the cleared kinds were consulted, never the pig\'s');
  assert.ok(run.hits.length>0&&run.hits.every(([,kind])=>run.cleared.includes(kind)),'goals of that kind were passed over: '+JSON.stringify(run.hits.slice(0,8)));
  assert.equal(run.kind,'pigz');
 });
}
for(const species of KINDS){
 assert.ok(NATIVE_BEHAVIOR_SPECIES.includes(species),'PETZ_BEHAVIOR_OPTIONS_KINDS: '+species);
 for(const mode of ['absent','null','others'])test(`${species}: veto ${mode}`,script(species,mode));
 test(`${species}: no veto, a null veto and the other kinds\' goals cleared give the same frames, random draws and actor bytes`,context=>{
  const absent=runs[species+':absent'],none=runs[species+':null'],others=runs[species+':others'];
  // Without the imported originals the three runs skip themselves (runSavedPetWorldOriginal) and there is nothing to compare.
  if(!absent&&!none&&!others){context.skip('the three runs did not run (imported originals and project Python required, or a run failed above)');return;}
  assert.ok(absent&&none&&others,'the three runs completed');
  assert.equal(absent.kind,species,'the adopted pet is recognised as its kind');assert.equal(absent.present,false);assert.equal(absent.reads,0);
  assert.ok(absent.scene[0].includes(species),'the adopted pet is in the room: '+JSON.stringify(absent.scene));
  assert.ok(others.cleared.length>0,'at least one kind has no pet in the room: '+JSON.stringify(others.scene));
  // A cleared kind's list was consulted: a pet of that kind searched for a goal although none was in the room at the start.
  assert.deepEqual({asked:others.asked,hits:others.hits.slice(0,8)},{asked:{},hits:[]},`${species} others: the veto of a kind without a pet in the room was consulted; room at start and end ${JSON.stringify(others.scene)}, cleared ${JSON.stringify(others.cleared)}`);
  for(const [name,run] of [['null',none],['others',others]]){
   assert.equal(run.lines.length,absent.lines.length);
   for(let i=0;i<absent.lines.length;i++)assert.equal(run.lines[i],absent.lines[i],`${species} ${name}: update ${i}`);
   assert.equal(run.masked,absent.masked,`${species} ${name}: every live actor byte but pointer tokens`);assert.equal(run.count,absent.count);
   assert.ok(run.reads>0,`${species} ${name}: goal searches were reached`);
  }
  assert.equal(none.reads,others.reads,'the same number of descriptors was reached with and without another kind\'s veto');
  assert.ok(absent.draws>100&&absent.frames>=UPDATES,'the run draws random numbers and publishes frames');
 });
}
