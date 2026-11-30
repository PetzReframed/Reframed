// Behavior Options > Affinity Goals (port addition, docs/petz/pets/affinity.md): the courtship step and the decay of
// Pet+59c 52a630 under the rules. Two pets of one sex court under that sex's rule of their kind; two kinds whose
// species values differ court under their pair's rule; a pregnancy or young to look after stops the step unless the
// pet's kind lifts that part; under courtshipLasts the decay writes no lower stage and clears nothing. With every rule
// off the calls and writes are the original's. No original file is read: cats and dogs are stand-ins of CatSprite
// 5b88c0 and DogSprite 5b92d8, a pig and a bunny admitted children of the Pig and Bunny modules; the pets' virtuals
// have recorded answers (native-pet-peer-relationship-update.test.mjs).
import test from 'node:test';import assert from 'node:assert/strict';
import {createNativePetPeerRelationshipUpdate} from '../../web/petz/native-pet-peer-relationship-update.js';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeActorStorage} from '../../web/petz/native-actor-storage.js';
import {nativeAffinityRules} from '../../web/petz/native-affinity-rules.js';
import {NATIVE_BREED_STARTUP_EVIDENCE} from '../../web/petz/native-breed-startup-values.js';
import {authoredChildBinding} from './admitted-breed-fixture.mjs';

const CAT={address:0x5b88c0},DOG={address:0x5b92d8};
const breed=async name=>(await authoredChildBinding(NATIVE_BREED_STARTUP_EVIDENCE.find(row=>row.name===name))).vtable;
const PIG=await breed('Pig.dog'),BUNNY=await breed('Bunny.cat');
// The species value +18c(1): 0 for the cat kind (cats and bunnies), 1 for the dog kind (dogs and pigs).
const VALUE=new Map([[CAT,0],[BUNNY,0],[DOG,1],[PIG,1]]);
// actor and peer: [sex byte, class]. rules: absent (undefined), null, or a choice for nativeAffinityRules.
function fixture({actor:[actorSex,actorTable]=[0,CAT],peer:[peerSex,peerTable]=[1,CAT],rules}={}){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),events=[],writes=[],world={...heap.hostServices,nextUnixTime:()=>1260};
 if(rules!==undefined)world.nativeAffinityRules=rules===null?null:nativeAffinityRules(rules);
 const make=(sex,table)=>{const a=createNativeActorStorage(heap,world.allocateNativePetConstruction(0x4be4),'pet');a.execution.field0=table;a.execution.field4900=-1;a.execution.field4b64={flag5bbb0:sex,field5bb90:null,field5bbd0:0,field5bbd4:0};a.execution.field3d44={actor:a};return a;};
 const actor=make(actorSex,actorTable),peer=make(peerSex,peerTable),level={actor:0,peer:0};
 const answer=new Map([[0x48c,1],[0x574,0],[0x578,1],[0x57c,1],[0x580,0],[0x588,0],[0x58c,0],[0x594,0],[0x590,0],[0x598,21]]);
 world.getNativePetPeerRelationshipUpdateStackBytes=(_a,n)=>new Uint8Array(n).fill(0xa5);
 world.invokeNativePeerRelationshipUpdateVirtual=(a,_t,slot,...args)=>{events.push([a===actor?'actor':'peer',slot]);if(slot===0x760){const o=args[1];o.field0=50;o.flag4=1;o.field8=2;o.fieldc=a===actor?level.actor:level.peer;return;}if(slot===0x2ec)return a.execution.field3d44;if(slot===0x18c)return VALUE.get(a.execution.field0);return answer.get(slot)??0;};
 world.readNativePeerRelationshipPair=(_p,_g,out)=>{out.field0=1;out.field4=0;return true;};
 world.writeNativePeerRelationshipPair=(p,_g,pair,clear)=>writes.push({owner:p.actor===actor?'actor':'peer',pair:[pair.field0,pair.field4],clear});
 const api=createNativePetPeerRelationshipUpdate(world);
 return{world,actor,peer,events,writes,answer,level,court:()=>api.update(actor,peer,1),fade:()=>api.update(actor,peer,0)};
}
const courts=options=>{const f=fixture(options);f.court();return f.writes.map(w=>w.pair);};
const STEP=[[2,1],[2,1]];

test('with every rule off the step and the decay make the original\'s calls and writes, whether the rules are absent, null or of other kinds',()=>{
 const trace=(options,run)=>{const f=fixture(options);f[run]();return{events:f.events,writes:f.writes};};
 for(const run of ['court','fade']){
  const plain=trace({},run);assert.equal(plain.writes.length,2,run);
  for(const rules of [null,{dogz:['femaleCourtship','maleCourtship','raisingYoung','pregnantCourtship','courtshipLasts'],pairs:['dogzBunnyzCourtship']}])assert.deepEqual(trace({rules},run),plain,run+' '+JSON.stringify(rules));
 }
});
test('two females, or two males, court only under their sex\'s rule on their kind\'s tab; of two kinds both tabs and the pair\'s rule are asked',()=>{
 const females={actor:[1,CAT],peer:[1,CAT]},males={actor:[0,CAT],peer:[0,CAT]};
 assert.deepEqual(courts(females),[]);assert.deepEqual(courts({...females,rules:{catz:['femaleCourtship']}}),STEP);
 assert.deepEqual(courts({...females,rules:{catz:['maleCourtship']}}),[]);assert.deepEqual(courts({...females,rules:{dogz:['femaleCourtship']}}),[]);
 assert.deepEqual(courts(males),[]);assert.deepEqual(courts({...males,rules:{catz:['maleCourtship']}}),STEP);assert.deepEqual(courts({...males,rules:{catz:['femaleCourtship']}}),[]);
 // A sex byte that is not 0 is a female (petz/pets/bugs/original/sex-byte-other-than-0-or-1-pairs-with-both-sexes.md).
 assert.deepEqual(courts({actor:[7,CAT],peer:[1,CAT],rules:{catz:['femaleCourtship']}}),STEP);
 const across={actor:[1,DOG],peer:[1,CAT]};
 assert.deepEqual(courts({...across,rules:{catz:['femaleCourtship'],dogz:['femaleCourtship']}}),[],'a dog and a cat need their pair\'s rule too');
 assert.deepEqual(courts({...across,rules:{catz:['femaleCourtship'],dogz:['femaleCourtship'],pairs:['dogzCatzCourtship']}}),STEP);
 assert.deepEqual(courts({...across,rules:{catz:['femaleCourtship'],pairs:['dogzCatzCourtship']}}),[],'the Dogz tab does not have it');
 // A female and a male court as before whatever the same-sex rules.
 assert.deepEqual(courts({rules:{catz:['femaleCourtship','maleCourtship']}}),STEP);
});
test('a dog and a cat, a dog and a bunny, a cat and a pig, a pig and a bunny court only under their pair\'s rule; a dog and a pig, a cat and a bunny court as before',()=>{
 const NAMES=['dogzCatzCourtship','dogzBunnyzCourtship','catzPigzCourtship','pigzBunnyzCourtship'];
 for(const [a,b,name] of [[DOG,CAT,NAMES[0]],[DOG,BUNNY,NAMES[1]],[CAT,PIG,NAMES[2]],[PIG,BUNNY,NAMES[3]]])for(const [first,second] of [[a,b],[b,a]]){
  const pair={actor:[0,first],peer:[1,second]};
  assert.deepEqual(courts(pair),[],name+' off');assert.deepEqual(courts({...pair,rules:{pairs:[name]}}),STEP,name);
  assert.deepEqual(courts({...pair,rules:{pairs:NAMES.filter(other=>other!==name)}}),[],name+': the other pairs\' rules');
 }
 for(const [a,b] of [[DOG,PIG],[CAT,BUNNY]])assert.deepEqual(courts({actor:[0,a],peer:[1,b]}),STEP);
});
test('young to look after and a pregnancy stop the step as before, unless the pet\'s own kind has the rule that lifts its part',()=>{
 const blocked=(setup,rules)=>{const f=fixture({rules});f.answer.set(0x594,1);setup(f);f.court();return f.writes.length===0;};
 const young=f=>{f.actor.execution.field4900=3;},pregnant=f=>{f.peer.execution.field4b64.field5bb90={};},both=f=>{young(f);pregnant(f);};
 assert.equal(blocked(young),true);assert.equal(blocked(young,{catz:['raisingYoung']}),false);assert.equal(blocked(young,{catz:['pregnantCourtship']}),true);assert.equal(blocked(young,{dogz:['raisingYoung']}),true);
 assert.equal(blocked(pregnant),true);assert.equal(blocked(pregnant,{catz:['pregnantCourtship']}),false);assert.equal(blocked(pregnant,{catz:['raisingYoung']}),true);
 assert.equal(blocked(both,{catz:['raisingYoung']}),true);assert.equal(blocked(both,{catz:['pregnantCourtship']}),true);assert.equal(blocked(both,{catz:['raisingYoung','pregnantCourtship']}),false);
});
test('under courtshipLasts the decay writes no lower stage and clears nothing, for two pets whose kinds both have it; the twenty-minute clock still runs',()=>{
 const fade=(level,rules,family=0,pets={})=>{const f=fixture({...pets,rules});f.level.actor=level;f.answer.set(0x594,family);f.fade();return{writes:f.writes.map(w=>w.clear?'clear':w.pair[1]),clock:[f.actor.execution.field4b64.field5bbd4,f.peer.execution.field4b64.field5bbd4]};};
 const LASTS={catz:['courtshipLasts']};
 for(const [level,before] of [[3,[2,2]],[2,[1,1]],[1,[0,0]],[0,['clear','clear']],[4,['clear','clear']]]){
  assert.deepEqual(fade(level).writes,before,'off: '+level);
  const kept=fade(level,LASTS);assert.deepEqual(kept.writes,[],'on: '+level);assert.deepEqual(kept.clock,[1260,1260]);
 }
 // A pet with young or a pregnancy keeps a couple at stage 1 in the original; from stage 1 that is the same stage.
 assert.deepEqual(fade(1,LASTS,1).writes,[1,1]);assert.deepEqual(fade(2,LASTS,1).writes,[]);
 // Both kinds must have it.
 assert.deepEqual(fade(3,LASTS,0,{actor:[0,DOG],peer:[1,PIG]}).writes,[2,2]);assert.deepEqual(fade(3,{catz:['courtshipLasts'],bunnyz:['courtshipLasts']},0,{actor:[0,CAT],peer:[1,BUNNY]}).writes,[]);
 assert.deepEqual(fade(3,LASTS,0,{actor:[0,CAT],peer:[1,BUNNY]}).writes,[2,2],'the bunny\'s tab does not have it');
});
