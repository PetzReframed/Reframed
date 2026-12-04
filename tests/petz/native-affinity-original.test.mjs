import test from 'node:test';
import assert from 'node:assert/strict';
import {observePlayerInteraction} from './native-player-interaction-fixture.js';
import {traceWorld} from './native-cat-mouse-fixture.js';
import {BUILT_PETS} from './native-built-pet-fixture.js';
import {nativeBehaviorVeto,nativeBehaviorSpecies,NATIVE_BEHAVIOR_SPECIES,NATIVE_AFFINITY_GOALS} from '../../web/petz/native-behavior-options.js';
import {registerNativeAffinityGoals} from '../../web/petz/native-affinity-goals.js';
import {NATIVE_AFFINITY_RULES,nativeAffinityRules,nativeAffinityPartMixingOn} from '../../web/petz/native-affinity-rules.js';

// Behavior Options > Affinity Goals (port addition, docs/petz/pets/affinity.md) with the port's goals unticked and no
// rule in effect for a pet in the room is the original game. One pet of each kind is adopted by the test through the
// port's own adoption path (native-built-pet-fixture.js; no saved pet file is read) and the same recorded run is made
// three times in the Family Room (as native-behavior-options-original.test.mjs does for the goal veto):
//   absent:  the port's goals are not registered and world.nativeAffinityRules is not defined, as in every other test
//            world (its registry step 50bc70 is the fixture's own);
//   cleared: the goals are registered when the run begins and each is unticked on its tab (all four: Play Chase With
//            Buddy on Dogz, Groom Buddy on Catz, Root Together on Pigz, Nap With Buddy on Bunnyz), and every rule is
//            unticked, the courtship, mating and litter rules of every pair of kinds and Mixed looks among them;
//   rules:   as cleared, and every rule of each kind with no pet in the room is ticked, with every rule between two
//            such kinds (their courtship, mating and litter: every pair of kinds has a litter rule), so
//            world.nativeAffinityRules is not null but concerns no pet there; and Mixed looks, in effect with those
//            litter rules (with the dog's and the pig's, part mixing too), which acts only when pets conceive.
// Every update's published frames, frame hash, random draw count and hash of the drawn values, the pet's state and
// its goals (as class ids, with their plans) must be equal in the three runs. Registered at the start of the run, the
// goals follow every goal registered before; the game registers them right after its own 107, so there a goal
// registered later has a registry index four higher, which is why goals are compared by class id. The cleared and rules
// runs register them at the same point, so their live actors' bytes (pointer tokens masked) must be equal too. A dog's
// Chase Flirt plan also asks the registry whether the pet it chases runs Play Chase With Buddy: a read, with no effect.
// PETZ_AFFINITY_UPDATES shortens the runs; PETZ_AFFINITY_KINDS (for example "pigz,bunnyz") runs only those kinds.
const UPDATES=Number(process.env.PETZ_AFFINITY_UPDATES??240);
const KINDS=process.env.PETZ_AFFINITY_KINDS?process.env.PETZ_AFFINITY_KINDS.split(',').map(kind=>kind.trim()):NATIVE_BEHAVIOR_SPECIES;
// One test pet of each kind as Adopt Now leaves it (tests/petz/test-pets.js).
const PETS={catz:BUILT_PETS.newCalico,dogz:BUILT_PETS.newScottie,pigz:BUILT_PETS.newPig,bunnyz:BUILT_PETS.newBunny};
const POINTER=Object.freeze({x:512,y:650}),runs={};
// Bunny.cat's sound list names recordings that never shipped (none.wav): the report for exactly that file is counted
// instead of failing the run (native-behavior-options-original.test.mjs).
function tolerateMissingBunnySound(world,counts){
 let strict=world.reportSoundPlaybackError;
 const report=(a,code,detail)=>{if(code==='sound-file-not-found'&&/\\none\.wav$/i.test(String(detail?.filename))){counts.none++;return;}if(typeof strict!=='function')throw Error('Sound playback error before the audio fixture: '+JSON.stringify({code,detail}));return strict(a,code,detail);};
 Object.defineProperty(world,'reportSoundPlaybackError',{configurable:true,enumerable:true,get:()=>report,set(value){strict=value;}});
}
// Every rule of the given kinds, and every rule between two of them; and Mixed looks.
const between=kinds=>NATIVE_AFFINITY_RULES.filter(rule=>rule.kinds&&rule.kinds.every(kind=>kinds.includes(kind))).map(rule=>rule.name);
const rulesOf=kinds=>({...Object.fromEntries(kinds.map(kind=>[kind,NATIVE_AFFINITY_RULES.filter(rule=>!rule.kinds).map(rule=>rule.name)])),pairs:[...between(kinds),'mixedLooks']});
function script(species,mode){
 const sounds={none:0};
 return context=>observePlayerInteraction(context,async owners=>{
  const {world,heap,actor,step,s}=owners,trace=traceWorld(world),lines=[];let reads=0,indices=null,absentKinds=[],unticked=null;
  const scene=()=>{const m=world.global66a810;return[...new Set(heap.pointerWords(m.field4c).slice(0,m.field50).map(a=>a?nativeBehaviorSpecies(a):null).filter(Boolean))].sort();};
  const before=scene();
  if(mode!=='absent'){
   indices=registerNativeAffinityGoals(world);
   const veto=nativeBehaviorVeto(Object.fromEntries(NATIVE_AFFINITY_GOALS.map(goal=>[goal.species[0],[goal.id]])));
   unticked=Object.fromEntries(NATIVE_BEHAVIOR_SPECIES.map(species=>[species,[...(veto[species]??[])]]));
   Object.defineProperty(world,'nativeBehaviorVeto',{configurable:true,get(){reads++;return veto;}});
   absentKinds=NATIVE_BEHAVIOR_SPECIES.filter(kind=>!before.includes(kind));
   world.nativeAffinityRules=mode==='rules'?nativeAffinityRules(rulesOf(absentKinds)):null;
  }
  const classOf=goal=>world.global66b0c0[goal.field4]?.field28&0xffff;
  const state=()=>`${actor.stateMachine.field4} ${s.field3d50.field14.filter(g=>g.field4>0).map(g=>`${classOf(g)}/${g.field40.field4}`).join(',')}`;
  for(let i=0;i<UPDATES;i++){step(`u${i}`,POINTER,false);lines.push(`${i} ${trace.line()} ${state()}`);}
  runs[species+':'+mode]={lines,...trace.actors(heap),reads,indices,unticked,absentKinds,rules:world.nativeAffinityRules??null,kind:nativeBehaviorSpecies(actor),draws:trace.draws(),frames:trace.frames(),scene:[before,scene()],sounds:sounds.none};
  context.diagnostic(JSON.stringify({species,mode,reads,indices,absentKinds,draws:trace.draws(),frames:trace.frames(),last:lines.at(-1),scene:[before,scene()],missingNoneWav:sounds.none}));
 },{displaySize:[1024,768],familyMode:2,primaryPet:PETS[species],...(species==='bunnyz'?{createWindowHandle:({world})=>{tolerateMissingBunnySound(world,sounds);return {};}}:{})});
}
for(const species of KINDS){
 assert.ok(NATIVE_BEHAVIOR_SPECIES.includes(species),'PETZ_AFFINITY_KINDS: '+species);
 for(const mode of ['absent','cleared','rules'])test(`${species}: Affinity Goals ${mode}`,script(species,mode));
 test(`${species}: the goals registered and unticked, and rules for no pet in the room, give the original's frames, random draws, states and goals`,context=>{
  const absent=runs[species+':absent'],cleared=runs[species+':cleared'],rules=runs[species+':rules'];
  // Without the imported originals the three runs skip themselves (runSavedPetWorldOriginal) and there is nothing to compare.
  if(!absent&&!cleared&&!rules){context.skip('the three runs did not run (imported originals and project Python required, or a run failed above)');return;}
  assert.ok(absent&&cleared&&rules,'the three runs completed');
  assert.equal(absent.kind,species,'the adopted pet is recognised as its kind');assert.ok(absent.scene[0].includes(species),'the adopted pet is in the room: '+JSON.stringify(absent.scene));
  assert.equal(absent.rules,null);assert.equal(cleared.rules,null);assert.ok(rules.absentKinds.length>0&&rules.rules!==null,'a kind without a pet in the room has its rules ticked: '+JSON.stringify(rules.scene));
  // Every rule between two kinds without a pet in the room is in effect there, its pair's mating and litter too, and
  // with their litter rules Mixed looks.
  const pairs=between(rules.absentKinds);
  assert.deepEqual([...rules.rules.pairs],[...pairs,...(pairs.some(name=>name.endsWith('Litter'))?['mixedLooks']:[])],'the rules between the kinds without a pet in the room');
  if(rules.absentKinds.includes('dogz')&&rules.absentKinds.includes('pigz'))assert.ok(nativeAffinityPartMixingOn(rules.rules),'part mixing of a dog and a pig in effect too');
  assert.deepEqual(cleared.indices,rules.indices);assert.ok(cleared.indices.every(index=>index>=107),'after the game\'s own goals: '+JSON.stringify(cleared.indices));
  assert.equal(cleared.indices.length,4,'every goal registered');assert.deepEqual(cleared.unticked,{dogz:[0x7103],catz:[0x7101],pigz:[0x7102],bunnyz:[0x7104]},'each unticked on its tab');
  for(const [name,run] of [['cleared',cleared],['rules',rules]]){
   assert.equal(run.lines.length,absent.lines.length);
   for(let i=0;i<absent.lines.length;i++)assert.equal(run.lines[i],absent.lines[i],`${species} ${name}: update ${i}`);
   assert.ok(run.reads>0,`${species} ${name}: goal searches were reached`);
  }
  assert.equal(rules.masked,cleared.masked,`${species}: every live actor byte but pointer tokens`);assert.equal(rules.count,cleared.count);
  assert.ok(absent.draws>100&&absent.frames>=UPDATES,'the run draws random numbers and publishes frames');
 });
}
