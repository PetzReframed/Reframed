// Behavior Options > Affinity Goals (port addition, docs/petz/pets/affinity.md): the Mate goal and scene under the
// rules. GoalMate::Filter 543020 refuses a pair of one sex, and a pair of kinds that court only through a rule, unless
// that sex's or that pair's mating rule is in effect; Plan 52 phase 0 (55f9f0) lets a pig or a bunny start the scene
// with a pet of another kind under their pair's mating rule; PetSprite::Mate 57f1b0 lets a pair of one sex conceive
// under the litter rule, the caller carrying, never while either is pregnant or keeps a dependent child, and two pets
// of two kinds under their pair's litter rule, a litter of the carrier's kind with no value its kind could not have;
// the Hart names the carrier first, and its young. No original file is read: cats and dogs are stand-ins of CatSprite
// 5b88c0 and DogSprite 5b92d8, a pig and a bunny admitted children of the Pig and Bunny modules.
import test from 'node:test';import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeActorStorage,createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';
import {createNativePetMating} from '../../web/petz/native-pet-mating.js';
import {createNativePetChildFactory} from '../../web/petz/native-pet-child-factory.js';
import {createNativeLnzObjectConstruction} from '../../web/petz/native-lnz-object-construction.js';
import {createNativeLnzSaveStreamPlatform} from '../../web/petz/native-lnz-save-stream-platform.js';
import {createNativePetRegistry} from '../../web/petz/native-pet-registry.js';
import {nativeLoadInfoStorage} from '../../web/petz/native-breed-load-info.js';
import {extractNativeUnbornSireFromLnzBytes} from '../../web/petz/native-unborn-sire.js';
import {createNativeGenomeStartup,nativeGenomeValues} from '../../web/petz/native-genome-startup.js';
import {createNativePetIdentityInfo} from '../../web/petz/native-pet-identity-info.js';
import {createNativeGoalCandidateFilters} from '../../web/petz/native-goal-candidate-filters.js';
import {createNativePlanMate} from '../../web/petz/native-plan-mate.js';
import {constructNativeSpriteReference} from '../../web/petz/native-reference-link.js';
import {nativeAffinityRules,NATIVE_AFFINITY_CARRIER_GENES,NATIVE_AFFINITY_MIXED_LOOKS_GENES} from '../../web/petz/native-affinity-rules.js';
import {nativeAffinityLooksColours,nativeAffinityLooksGene} from '../../web/petz/native-affinity-looks.js';
import {NATIVE_BREED_STARTUP_EVIDENCE} from '../../web/petz/native-breed-startup-values.js';
import {NATIVE_PIG_BREED_ID} from '../../web/petz/native-pigs-bunnies.js';
import {authoredChildBinding} from './admitted-breed-fixture.mjs';
import {stateFixture} from './native-mating-continuation-fixture.js';
import {assertCarrierLitterGenome,nativeGenomeAlleles} from './native-carrier-genome-fixture.js';

const CAT={address:0x5b88c0},DOG={address:0x5b92d8};
const breed=async name=>(await authoredChildBinding(NATIVE_BREED_STARTUP_EVIDENCE.find(row=>row.name===name))).vtable;
const PIG=await breed('Pig.dog'),BUNNY=await breed('Bunny.cat');
const FEMALE_SCENE={catz:['femaleCourtship','femaleMateScene']},LITTERS={catz:['femaleCourtship','femaleMateScene','femaleLitter','maleCourtship','maleMateScene','maleLitter']};

// GoalMate::Filter 543020 through the social wrapper, with recorded answers for the pets' virtuals.
function mateFilter(pet,partner,rules=null){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),descriptor=createNativeHeapRecordViews(heap,heap.hostServices.allocateNativePetConstruction(0x2c)).record(0,0x2c);
 Object.assign(descriptor,{field0:{address:0x5be63c},flag19:0,flag1a:0,flag1b:0,field20:58});
 const slots=[],world={global66a338:{execution:{field3cbc:12000}},nativePigsBunnies:true,nativeAffinityRules:rules===null?null:nativeAffinityRules(rules),getNativeGoalCandidateFilterStackBytes:n=>new Uint8Array(n),
  invokeNativeGoalCandidateOwnerVirtual(_actor,table,slot){slots.push(slot);if(slot===0x14)return Number(table?.address===0x5b88c0);if(slot===0x18)return Number(table?.address===0x5b92d8);if(slot===0x810)return 3;return 0;}};
 const parameters=[1,7,{field0:0},{fieldc:null},{fieldc:partner},{field0:-1},{field0:-1},{field0:-1}];
 return{slots,result:createNativeGoalCandidateFilters(world).invoke(descriptor,descriptor.field0,0xc,pet,...parameters),frames:heap.stackDiagnostics().frames};
}
const pet=(table,female)=>({execution:{field0:table,field4900:-1,field4b64:{flag5bbb0:female?1:0,field5bb90:null}}});
test('Mate\'s Filter: a female and a male as before; two pets of one sex only with that sex\'s Mate scene rule in effect; a dog and a cat never',()=>{
 const asked=(label,{result,slots,frames},chosen)=>{assert.equal(result,chosen?60:0,label);assert.equal(slots.includes(0x810),chosen,label);assert.equal(frames,0,label);};
 asked('a female and a male',mateFilter(pet(CAT,true),pet(CAT,false)),true);asked('a male and a female',mateFilter(pet(CAT,false),pet(CAT,true)),true);
 asked('no partner yet: the original path',mateFilter(pet(CAT,true),null),true);
 asked('two females',mateFilter(pet(CAT,true),pet(CAT,true)),false);asked('two males',mateFilter(pet(CAT,false),pet(CAT,false)),false);
 asked('two females with their scene',mateFilter(pet(CAT,true),pet(CAT,true),FEMALE_SCENE),true);
 asked('two males with the females\' scene',mateFilter(pet(CAT,false),pet(CAT,false),FEMALE_SCENE),false);
 asked('the scene without its courtship rule',mateFilter(pet(CAT,true),pet(CAT,true),{catz:['femaleMateScene']}),false);
 asked('the scene on another kind\'s tab',mateFilter(pet(CAT,true),pet(CAT,true),{dogz:['femaleCourtship','femaleMateScene']}),false);
 asked('a dog and a cat',mateFilter(pet(DOG,true),pet(CAT,false)),false);asked('a dog and a cat that court through a rule',mateFilter(pet(DOG,true),pet(CAT,false),{pairs:['dogzCatzCourtship']}),false);
 asked('a dog and a bunny',mateFilter(pet(DOG,false),pet(BUNNY,true)),false);
});
test('Mate\'s Filter for the four pairs that court through a rule: each only under its own pair\'s mating rule, which needs its courtship, whichever pet chooses',()=>{
 const asked=(label,{result,slots,frames},chosen)=>{assert.equal(result,chosen?60:0,label);assert.equal(slots.includes(0x810),chosen,label);assert.equal(frames,0,label);};
 const PAIRS=[['dogzCatzCourtship','dogzCatzMateScene',DOG,CAT],['dogzBunnyzCourtship','dogzBunnyzMateScene',DOG,BUNNY],['catzPigzCourtship','catzPigzMateScene',CAT,PIG],['pigzBunnyzCourtship','pigzBunnyzMateScene',PIG,BUNNY]];
 for(const [court,scene,a,b] of PAIRS)for(const [x,y] of [[a,b],[b,a]]){
  asked(scene+': every rule off',mateFilter(pet(x,true),pet(y,false)),false);
  asked(scene+': the courtship alone',mateFilter(pet(x,true),pet(y,false),{pairs:[court]}),false);
  asked(scene+': the mating without its courtship',mateFilter(pet(x,true),pet(y,false),{pairs:[scene]}),false);
  asked(scene+': with its courtship',mateFilter(pet(x,true),pet(y,false),{pairs:[court,scene]}),true);
  const others=PAIRS.filter(row=>row[1]!==scene).flatMap(([c,s])=>[c,s]);
  asked(scene+': every other pair\'s rules',mateFilter(pet(x,true),pet(y,false),{pairs:others}),false);
 }
});

// Plan 52 at phase 0, the start of the scene (native-plan-mate.test.mjs): IsCat and IsDog by the stand-in classes, the
// Pig and the Bunny answering no to both.
function planFixture(actorTable,peerTable,rules){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),heads=new Map(),make=table=>{const a=createNativeActorStorage(heap,heap.hostServices.allocateNativePetConstruction(0x4be4),'pet');a.execution.field0=table;a.execution.field3d50={field0:{},field10:a};Object.defineProperty(a,'field130',{value:{field4:0}});heads.set(a,constructNativeSpriteReference({}));return a;};
 const actor=make(actorTable),peer=make(peerTable),s=actor.execution,plan={field4:52,field34:1,field38:0,field14:null,field24:peer,field28:0,field30:0,field2c:0,field58:0,field3c:0,field40:0},calls=[];
 constructNativeSpriteReference(s.field3dd8);constructNativeSpriteReference(s.field4b20);constructNativeSpriteReference(s.field3b7c);constructNativeSpriteReference(peer.execution.field3b7c);s.field3e04=30;s.field4aec=peer;
 const shells=[{field2ac:0,field2b4:100},{field2ac:20},{field2b0:0,field2b8:200},{field2b0:10}];
 const world={...heap.hostServices,nativePigsBunnies:true,nativeAffinityRules:rules===null?null:nativeAffinityRules(rules),getNativeMatePlanStackBytes:n=>new Uint8Array(n).fill(0xa5),global66acf8:null,global66a820:{field0:{}},nextRandom:()=>0,resolveReferenceLinkHead:a=>heads.get(a),getShell:()=>shells.shift(),
  invokeNativeMatePlanAreaVirtual:(_area,_table,_slot,p)=>{p.field0=77;return 30;},
  invokeNativeMatePlanVirtual(_a,t,slot,...args){calls.push([slot,...args]);if(slot===0x14)return Number(t?.address===0x5b88c0);if(slot===0x18)return Number(t?.address===0x5b92d8);return 0;},
  invokeNativeMatePlanManagerVirtual(_a,_m,_t,slot,...args){calls.push(['manager',slot,...args]);}};
 createNativePlanMate(world).execute(actor,plan);
 return{calls,frames:heap.stackDiagnostics().frames,started:calls.at(-1)?.[0]===0x6b4,aborted:calls.some(call=>call[0]==='manager'&&call[1]===0x58)};
}
test('Plan 52: a pig with a dog, or a bunny with a cat, starts the Mate scene only while that pair\'s Mate scene rule is on; the dog or the cat starts it as before',()=>{
 const scene=(label,f,started)=>{assert.equal(f.started,started,label);assert.equal(f.aborted,!started,label);assert.equal(f.frames,0,label);};
 scene('a dog with a pig',planFixture(DOG,PIG,null),true);scene('a cat with a bunny',planFixture(CAT,BUNNY,null),true);
 scene('a pig with a dog',planFixture(PIG,DOG,null),false);scene('a bunny with a cat',planFixture(BUNNY,CAT,null),false);
 scene('a pig with a dog, rule on',planFixture(PIG,DOG,{pairs:['dogzPigzMateScene']}),true);scene('a bunny with a cat, rule on',planFixture(BUNNY,CAT,{pairs:['catzBunnyzMateScene']}),true);
 scene('a pig with a dog, the other pair\'s rule',planFixture(PIG,DOG,{pairs:['catzBunnyzMateScene']}),false);
 scene('a pig with a cat',planFixture(PIG,CAT,{pairs:['dogzPigzMateScene','catzBunnyzMateScene']}),false);
 const aborted=planFixture(PIG,DOG,null).calls;assert.deepEqual(aborted.slice(-2),[[0x84,0,5],['manager',0x58]],'the original abort: the partner reset, then the plan fails');
 // The four pairs that court through a rule: a pig or a bunny starts only under its pair's mating rule in effect; a dog
 // or a cat passes phase 0 as before (Mate's Filter is what refuses it).
 for(const [court,mating,starter,partner] of [['catzPigzCourtship','catzPigzMateScene',PIG,CAT],['dogzBunnyzCourtship','dogzBunnyzMateScene',BUNNY,DOG],['pigzBunnyzCourtship','pigzBunnyzMateScene',PIG,BUNNY],['pigzBunnyzCourtship','pigzBunnyzMateScene',BUNNY,PIG]]){
  scene(mating+' on',planFixture(starter,partner,{pairs:[court,mating]}),true);
  scene(mating+' without its courtship',planFixture(starter,partner,{pairs:[mating]}),false);
  scene(mating+': the courtship alone',planFixture(starter,partner,{pairs:[court]}),false);
 }
 scene('a cat with a pig, every rule off',planFixture(CAT,PIG,null),true);scene('a dog with a bunny, every rule off',planFixture(DOG,BUNNY,null),true);
});

// PetSprite::Mate 57f1b0 (native-pet-mating.test.mjs) with pets built through the port's genome and ancestry code.
function mating(){
 const h=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),world={...h.hostServices,nextRandom:()=>0,nextUnixTime:()=>10000,global6696c0:19},identity=createNativePetIdentityInfo(world),genome=createNativeGenomeStartup(null,world),parents=[];
 const make=female=>{const a=createNativeActorStorage(h,world.allocateNativePetConstruction(0x4be4),'pet'),sex=female?1:0;a.execution.field0=CAT;a.execution.field4900=-1;a.execution.field4b64={flag5bbb0:sex,flag5bbb1:0,field5bb90:null,field5bb94:null,field5bba0:null,field5bba4:null,field5bba8:null,field5bbac:null,field5bb88:genome.construct(world.allocateNativePetConstruction(24)),field5bbb4:identity.constructAncestry(world.allocateNativePetConstruction(52),sex,0),field5bb78:world.allocateNativePetConstruction(12)};return a;};
 Object.assign(world,{getNativePetMatingStackBytes:(_a,n)=>new Uint8Array(n).fill(0xa5),getNativeGenomeGameteStackBytes:n=>new Uint8Array(n),initializeNativeMatingGuid:out=>out.fill(7),writeNativeMatingConceptionOption:()=>{},
  invokeNativePetMatingVirtual:(_a,_t,slot)=>{if(slot===0x18c||slot===0x18)return 0;if(slot===0x14||slot===0x48c||slot===0x2b8)return 1;assert.fail(slot.toString(16));},
  createNativePregnancyOffspringAppearance:(_lnz,mother,father,type,name)=>{parents.push([mother,father]);type.field0=1;const old=name.field0,next=world.allocateNativePetConstruction(4);next.set([67,97,116,0]);name.field0=next;world.freeNativePetConstruction(old);},
  saveNativeMatingPet:function*(carrier){parents.push(['saved',carrier]);yield {kind:'durable-save'};return 1;}});
 const shell=createNativeHeapRecordViews(h,world.allocateNativePetConstruction(64)).record(0,64);shell.field20=4;world.getShlGlobals=()=>shell;
 const run=(first,second)=>{const op=createNativePetMating(world).mate(first,second);let step;do step=op.next();while(!step.done);return step.value;};
 return{h,world,make,parents,run};
}
test('Mate under the litter rule: a pair of one sex conceives, the caller carrying and the other in the father\'s place; without the rule, or of another kind\'s tab, it does not',()=>{
 for(const female of [true,false]){
  const f=mating(),first=f.make(female),second=f.make(female);f.world.nativeAffinityRules=nativeAffinityRules(LITTERS);
  assert.equal(f.run(first,second),1,female?'two females':'two males');
  assert.ok(first.execution.field4b64.field5bb90,'the caller carries');assert.equal(second.execution.field4b64.field5bb90,null);
  assert.deepEqual(f.parents,[[first,second],['saved',first]]);assert.equal(f.h.stackDiagnostics().frames,0);
  const g=mating(),a=g.make(female),b=g.make(female);g.world.nativeAffinityRules=nativeAffinityRules(LITTERS);assert.equal(g.run(b,a),1);assert.ok(b.execution.field4b64.field5bb90,'whichever calls');
 }
 for(const [label,rules] of [['every rule off',null],['the scene without the litter',FEMALE_SCENE],['the litter without the scene',{catz:['femaleCourtship','femaleLitter']}],['another kind\'s tab',{dogz:LITTERS.catz}]]){
  const f=mating(),first=f.make(true),second=f.make(true);f.world.nativeAffinityRules=rules===null?null:nativeAffinityRules(rules);f.world.nextRandom=()=>assert.fail('a draw before the gate');
  assert.equal(f.run(first,second),0,label);assert.equal(first.execution.field4b64.field5bb90,null,label);assert.deepEqual(f.parents,[],label);assert.equal(f.h.stackDiagnostics().frames,0,label);
 }
 // A female and a male under the same rules: the female carries, whoever calls, as in the original.
 const f=mating(),male=f.make(false),female=f.make(true);f.world.nativeAffinityRules=nativeAffinityRules(LITTERS);assert.equal(f.run(male,female),1);
 assert.ok(female.execution.field4b64.field5bb90);assert.equal(male.execution.field4b64.field5bb90,null);assert.deepEqual(f.parents[0],[female,male]);
});
test('a pair of one sex never conceives while either pet is pregnant or keeps a dependent child',()=>{
 for(const [who,state] of [['first','pregnant'],['second','pregnant'],['first','young'],['second','young']]){
  const f=mating(),pets={first:f.make(true),second:f.make(true)};f.world.nativeAffinityRules=nativeAffinityRules(LITTERS);f.world.nextRandom=()=>assert.fail('a draw before the gate');
  if(state==='pregnant')pets[who].execution.field4b64.field5bb90={};else pets[who].execution.field4900=3;
  assert.equal(f.run(pets.first,pets.second),0,who+' '+state);assert.deepEqual(f.parents,[],who+' '+state);assert.equal(f.h.stackDiagnostics().frames,0);
 }
});

// PetSprite::Mate 57f1b0 for pets of two kinds: the species value (+18c(1)) is 1 for a dog and the Pig and 0 for a cat
// and the Bunny, IsDog (+18) a dog's alone and IsCat (+14) a cat's alone, as the stand-in classes and the modules
// answer. Each parent's genome is tagged by parent (10000 the first made, 20000 the second), side, chromosome and gene,
// so the litter's genome tells whose each allele is.
function crossMating(){
 const f=mating(),make=f.make,dogKind=new Set([DOG,PIG]);f.world.nativePigsBunnies=true;
 f.world.invokeNativePetMatingVirtual=(_a,t,slot)=>{if(slot===0x18c)return Number(dogKind.has(t));if(slot===0x18)return Number(t===DOG);if(slot===0x14)return Number(t===CAT);if(slot===0x48c||slot===0x2b8)return 1;assert.fail(slot.toString(16));};
 const tag=(a,base)=>{const g=a.execution.field4b64.field5bb88;for(const [side,key] of ['field0','fieldc'].entries())for(let k=0;k<3;k++){const c=f.h.readPointer(g[key],k*4),values=nativeGenomeValues(c.field4);for(let i=0;i<c.field8;i++){values[i].field4=base+1000*side+100*k+i;values[i].flag12=0;}}};
 const pet=(table,female,base)=>{const a=make(female);a.execution.field0=table;tag(a,base);return a;};
 // The carrier's unborn genome: for its maternal and paternal sides, each chromosome's alleles as 1 (the pet made with
 // 10000) or 2 (the one made with 20000).
 const origin=carrier=>{const g=carrier.execution.field4b64.field5bb90;return[0,12].map(at=>[0,1,2].map(k=>{const c=f.h.readPointer(f.h.readPointer(g,at),k*4),values=nativeGenomeValues(c.field4);return Array.from({length:c.field8},(_,i)=>Math.floor(values[i].field4/10000));}));};
 return{...f,pet,origin};
}
// The litter's expected origins with the carrier made as 2: its own gamete on the maternal side; on the paternal side the
// other parent's chromosomes 0 and 1 but for the genes started by kind, and the carrier's chromosome 2.
const carrierLine=(other,carrier,counts=[41,22,25])=>[[0,1,2].map(k=>Array(counts[k]).fill(carrier)),[0,1,2].map(k=>Array.from({length:counts[k]},(_,i)=>k===2||NATIVE_AFFINITY_CARRIER_GENES.some(([kind,genes])=>kind===k&&genes.includes(i))?carrier:other))];
// Every pair of kinds with its litter rule and the rules that rule needs, in their order: the courtship too for the four
// pairs that court only through their rule (a dog and a cat, a dog and a bunny, a cat and a pig, a pig and a bunny),
// whose species values differ, so that Mate's first test refuses them but for the litter rule.
const KIND_PAIRS=[['dogzCatz',DOG,CAT,true],['dogzPigz',DOG,PIG,false],['dogzBunnyz',DOG,BUNNY,true],['catzPigz',CAT,PIG,true],['catzBunnyz',CAT,BUNNY,false],['pigzBunnyz',PIG,BUNNY,true]].map(([name,a,b,court])=>({name,a,b,chain:[...(court?[name+'Courtship']:[]),name+'MateScene',name+'Litter']}));
const chainOf=name=>KIND_PAIRS.find(pair=>pair.name===name).chain,LITTER_CHAINS={dogPig:chainOf('dogzPigz'),catBunny:chainOf('catzBunnyz'),dogCat:chainOf('dogzCatz')};
const animalOf=table=>table===PIG?'pig':table===BUNNY?'bunny':null;
test('every pair of two kinds conceives only under its pair\'s whole chain, each kind carrying in turn: the litter takes the carrier\'s chromosome 2 on both sides and its kind\'s genes, the other parent the rest of chromosomes 0 and 1',()=>{
 for(const {name,a,b,chain} of KIND_PAIRS)for(const [fatherTable,motherTable] of [[a,b],[b,a]]){
  const label=name+' with the '+(motherTable===a?'first':'second')+' kind carrying',others=KIND_PAIRS.filter(pair=>pair.name!==name).flatMap(pair=>pair.chain);
  for(const [why,pairs] of [['every rule off',null],...chain.map(rule=>['without '+rule,chain.filter(x=>x!==rule)]),['every other pair\'s chain',others]]){
   const f=crossMating(),father=f.pet(fatherTable,false,10000),mother=f.pet(motherTable,true,20000);f.world.nativeAffinityRules=pairs===null?null:nativeAffinityRules({pairs});f.world.nextRandom=()=>assert.fail('a draw before the gate');
   assert.equal(f.run(father,mother),0,label+': '+why);assert.equal(mother.execution.field4b64.field5bb90,null,label+': '+why);assert.deepEqual(f.parents,[],label+': '+why);assert.equal(f.h.stackDiagnostics().frames,0);
  }
  // A pig's or a bunny's animal off (Breeds: Pigz, Breeds: Bunnyz): the original refusal under the whole chain.
  const animals=[fatherTable,motherTable].map(animalOf).filter(Boolean);
  for(const switches of animals.length?[false,...animals.map(animal=>({pig:true,bunny:true,[animal]:false}))]:[]){
   const f=crossMating(),father=f.pet(fatherTable,false,10000),mother=f.pet(motherTable,true,20000);f.world.nativePigsBunnies=switches;f.world.nativeAffinityRules=nativeAffinityRules({pairs:chain});f.world.nextRandom=()=>assert.fail('a draw before the gate');
   assert.equal(f.run(father,mother),0,label+': '+JSON.stringify(switches));assert.equal(mother.execution.field4b64.field5bb90,null);assert.deepEqual(f.parents,[]);assert.equal(f.h.stackDiagnostics().frames,0);
  }
  // Whichever pet calls Mate, the female carries; a dog and a cat whatever the two animals' switches.
  for(const [caller,switches] of [['father',true],['mother',true],...(animals.length?[]:[['father',false]])]){
   const f=crossMating(),father=f.pet(fatherTable,false,10000),mother=f.pet(motherTable,true,20000),pets={father,mother};f.world.nativePigsBunnies=switches;f.world.nativeAffinityRules=nativeAffinityRules({pairs:chain});
   assert.equal(f.run(pets[caller],caller==='father'?mother:father),1,label+', '+caller+' calling');
   assert.ok(mother.execution.field4b64.field5bb90,'the female carries');assert.equal(father.execution.field4b64.field5bb90,null);
   assert.deepEqual(f.origin(mother),carrierLine(1,2),label+': whose each allele is');
   assert.deepEqual(f.parents,[[mother,father],['saved',mother]]);assert.equal(f.h.stackDiagnostics().frames,0);
  }
 }
 // Pets of one kind keep the original: the father's whole gamete on the paternal side.
 const f=crossMating(),father=f.pet(CAT,false,10000),mother=f.pet(CAT,true,20000);f.world.nativeAffinityRules=nativeAffinityRules({pairs:LITTER_CHAINS.catBunny});
 assert.equal(f.run(father,mother),1);const [maternal,paternal]=f.origin(mother);assert.ok(maternal.flat().every(x=>x===2)&&paternal.flat().every(x=>x===1),'no carrier line for two cats');
});
test('two of one sex and two kinds need both chains, that sex\'s on both kinds\' tabs and their pair\'s, and the caller carries',()=>{
 // Two females, a dog and a pig: the dog calls and carries; the litter's chromosome 2 is the dog's on both sides.
 const females={dogz:['femaleCourtship','femaleMateScene','femaleLitter'],pigz:['femaleCourtship','femaleMateScene','femaleLitter']};
 for(const [why,rules,conceives] of [['the litter rules of one sex alone',females,false],['the pair\'s chain alone',{pairs:LITTER_CHAINS.dogPig},false],['both chains',{...females,pairs:LITTER_CHAINS.dogPig},true]]){
  const f=crossMating(),dog=f.pet(DOG,true,20000),sow=f.pet(PIG,true,10000);f.world.nativeAffinityRules=nativeAffinityRules(rules);
  assert.equal(f.run(dog,sow),Number(conceives),why);
  if(conceives){assert.ok(dog.execution.field4b64.field5bb90,'the caller carries');assert.equal(sow.execution.field4b64.field5bb90,null);assert.deepEqual(f.origin(dog),carrierLine(1,2));}
 }
 // Two males, a cat and a dog, whose species values differ: the cat calls and carries.
 const males={dogz:['maleCourtship','maleMateScene','maleLitter'],catz:['maleCourtship','maleMateScene','maleLitter']};
 for(const [why,rules,conceives] of [['the males\' rules on the Catz tab only',{catz:males.catz,pairs:LITTER_CHAINS.dogCat},false],['the pair\'s chain alone',{pairs:LITTER_CHAINS.dogCat},false],['both chains',{...males,pairs:LITTER_CHAINS.dogCat},true]]){
  const f=crossMating(),cat=f.pet(CAT,false,20000),dog=f.pet(DOG,false,10000);f.world.nativeAffinityRules=nativeAffinityRules(rules);
  assert.equal(f.run(cat,dog),Number(conceives),'two males: '+why);
  if(conceives){assert.ok(cat.execution.field4b64.field5bb90,'the caller carries');assert.equal(dog.execution.field4b64.field5bb90,null);assert.deepEqual(f.origin(cat),carrierLine(1,2));}
  else assert.equal(cat.execution.field4b64.field5bb90,null);
 }
});
// Tools > Breed (browser-breed-tool.js) names the mother: Mate then makes a litter of two kinds as in play, the chosen
// mother carrying, under the pair's litter rule and its animal's switch; the tool asks of the sexes itself.
test('a chosen mother of two kinds carries under the pair\'s litter rule, whatever the sexes; without it, or with the pig switched off, Mate refuses; a dog and a cat whatever the switches',()=>{
 const chosen=(f,first,second,mother)=>{const op=createNativePetMating(f.world).mate(first,second,{mother});let step;do step=op.next();while(!step.done);return step.value;};
 for(const [label,make] of [['a dog and the sow he is paired with, the sow chosen',f=>{const dog=f.pet(DOG,false,10000),sow=f.pet(PIG,true,20000);return[dog,sow,sow];}],['two males, a dog chosen and a boar',f=>{const boar=f.pet(PIG,false,10000),dog=f.pet(DOG,false,20000);return[boar,dog,dog];}]]){
  for(const [why,pairs,switches,conceives] of [['every rule off',null,true,false],['the mating alone',[LITTER_CHAINS.dogPig[0]],true,false],['the pig switched off',LITTER_CHAINS.dogPig,{pig:false,bunny:true},false],['the pair\'s chain',LITTER_CHAINS.dogPig,true,true]]){
   const f=crossMating(),[first,second,mother]=make(f),father=mother===first?second:first;f.world.nativePigsBunnies=switches;f.world.nativeAffinityRules=pairs===null?null:nativeAffinityRules({pairs});
   assert.equal(Number(chosen(f,first,second,mother))&255,Number(conceives),label+': '+why);
   if(conceives){assert.ok(mother.execution.field4b64.field5bb90,'the chosen mother carries');assert.equal(father.execution.field4b64.field5bb90,null);assert.deepEqual(f.origin(mother),carrierLine(1,2),label+': whose each allele is');assert.deepEqual(f.parents,[[mother,father]],'no save, as for any chosen mother');}
   else{assert.equal(mother.execution.field4b64.field5bb90,null,label+': '+why);assert.deepEqual(f.parents,[]);}
   assert.equal(f.h.stackDiagnostics().frames,0);
  }
 }
 // Two females, a dog and a cat, the cat chosen: their species values differ, which only their pair's chain lifts.
 for(const [why,pairs,conceives] of [['every rule off',null,false],['the mating without the litter',LITTER_CHAINS.dogCat.slice(0,2),false],['the pair\'s chain',LITTER_CHAINS.dogCat,true]]){
  const f=crossMating(),dog=f.pet(DOG,true,10000),cat=f.pet(CAT,true,20000);f.world.nativePigsBunnies=false;f.world.nativeAffinityRules=pairs===null?null:nativeAffinityRules({pairs});
  assert.equal(Number(chosen(f,dog,cat,cat))&255,Number(conceives),'a dog and a cat: '+why);
  if(conceives){assert.ok(cat.execution.field4b64.field5bb90,'the chosen mother carries');assert.equal(dog.execution.field4b64.field5bb90,null);assert.deepEqual(f.origin(cat),carrierLine(1,2));assert.deepEqual(f.parents,[[cat,dog]]);}
  else{assert.equal(cat.execution.field4b64.field5bb90,null,why);assert.deepEqual(f.parents,[]);}
  assert.equal(f.h.stackDiagnostics().frames,0);
 }
});
// Behavior Options > Affinity Goals' Mixed looks (native-affinity-looks.js): of the carrier's chromosome 2 only the
// genes that choose a breed reach the other parent's side, so the litter's paternal chromosome 2 is his but for them.
const BREED_GENES=NATIVE_AFFINITY_MIXED_LOOKS_GENES.find(([kind])=>kind===2)[1];
const mixedLine=(other,carrier)=>{const [maternal,paternal]=carrierLine(other,carrier);return[maternal,paternal.map((genes,k)=>k===2?genes.map((_,i)=>BREED_GENES.includes(i)?carrier:other):genes)];};
// Part mixing (a dog and a pig with Mixed looks): his chromosome 2 is his whole, breeds and values.
const partsLine=(other,carrier)=>{const [maternal,paternal]=carrierLine(other,carrier);return[maternal,paternal.map((genes,k)=>k===2?genes.map(()=>other):genes)];};
const chainBetween=(x,y)=>KIND_PAIRS.find(({a,b})=>a===x&&b===y||a===y&&b===x).chain;
test('Mixed looks: a litter of two kinds has the carrier\'s breed genes of chromosome 2 on both sides and the other parent\'s values on his, a dog\'s and a pig\'s his whole chromosome 2; unticked, every allele\'s origin is as before; no draw is added',()=>{
 for(const {name,a,b,chain} of KIND_PAIRS)for(const [fatherTable,motherTable] of [[a,b],[b,a]]){
  const label=name+' with the '+(motherTable===a?'first':'second')+' kind carrying',draws=[];
  for(const mixed of [false,true]){
   const f=crossMating(),father=f.pet(fatherTable,false,10000),mother=f.pet(motherTable,true,20000);let count=0;f.world.nextRandom=()=>{count++;return 0;};
   f.world.nativeAffinityRules=nativeAffinityRules({pairs:mixed?[...chain,'mixedLooks']:chain});
   assert.equal(f.run(father,mother),1,label);
   assert.deepEqual(f.origin(mother),mixed?(name==='dogzPigz'?partsLine(1,2):mixedLine(1,2)):carrierLine(1,2),label+(mixed?', mixed looks':', unticked')+': whose each allele is');
   assert.deepEqual(f.parents,[[mother,father],['saved',mother]]);assert.equal(f.h.stackDiagnostics().frames,0);draws.push(count);
  }
  assert.equal(draws[1],draws[0],label+': as many draws of the game\'s stream');
 }
 // Ticked while no litter rule is in effect: no litter, as with every rule off; two pets of one kind keep the original.
 const g=crossMating(),dog=g.pet(DOG,false,10000),cat=g.pet(CAT,true,20000);g.world.nativeAffinityRules=nativeAffinityRules({pairs:['mixedLooks',...chainBetween(DOG,CAT).slice(0,-1)]});g.world.nextRandom=()=>assert.fail('a draw before the gate');
 assert.equal(g.run(dog,cat),0);assert.equal(cat.execution.field4b64.field5bb90,null);
 const h=crossMating(),tom=h.pet(CAT,false,10000),queen=h.pet(CAT,true,20000);h.world.nativeAffinityRules=nativeAffinityRules({pairs:['mixedLooks',...chainBetween(DOG,CAT)]});
 assert.equal(h.run(tom,queen),1);const [maternal,paternal]=h.origin(queen);assert.ok(maternal.flat().every(x=>x===2)&&paternal.flat().every(x=>x===1),'no carrier line for two cats');
});
// The look kept in the litter's genome: chromosome 2 gene 0 on the father's side, the colour most of each part's coat
// balls have in his adult LnZ (PetzInfo +1414 +1e274). Here every ball of his is a coat ball of one colour.
test('Mixed looks: the other parent\'s look by part is kept in the litter\'s genome, chromosome 2 gene 0 on his side; unticked, without a look of his, or for a dog and a pig (whose parts mix), the gene is as before',()=>{
 const gene=(f,carrier)=>{const g=carrier.execution.field4b64.field5bb90,c=f.h.readPointer(f.h.readPointer(g,12),8);return nativeGenomeValues(c.field4)[0];};
 const look=(species,colour)=>{const lnz={field8:67,field18:species,fieldf7d4:new Int32Array(67),fielddfd4:new Int32Array(67).fill(colour)};return{field1e274:lnz};};
 for(const [fatherTable,motherTable,species] of [[DOG,CAT,2],[CAT,DOG,1],[PIG,BUNNY,2],[BUNNY,PIG,1],[PIG,DOG,2],[BUNNY,CAT,1]])for(const [why,mixed,own] of [['unticked',false,true],['mixed looks',true,true],['mixed looks without his look',true,false]]){
  const f=crossMating(),father=f.pet(fatherTable,false,10000),mother=f.pet(motherTable,true,20000),chain=chainBetween(fatherTable,motherTable),label=`${chain.at(-1)}, ${why}`;
  if(own)father.execution.field4b64.field1414=look(species,43);
  f.world.nativeAffinityRules=nativeAffinityRules({pairs:mixed?[...chain,'mixedLooks']:chain});assert.equal(f.run(father,mother),1,label);
  const allele=gene(f,mother),parts=chain.at(-1)==='dogzPigzLitter';
  if(mixed&&own&&!parts){assert.deepEqual(nativeAffinityLooksColours(allele),Array(6).fill(43),label);assert.deepEqual([allele.field4,allele.field8],Object.values(nativeAffinityLooksGene(Array(6).fill(43))),label);assert.deepEqual([allele.fieldc,allele.flag10,allele.flag11,allele.flag12],[100,1,0,0],label+': a new allele\'s weight and flags');}
  else{assert.equal(nativeAffinityLooksColours(allele),null,label);assert.equal(Math.floor(allele.field4/10000),mixed?1:2,label+': '+(mixed?'his':'the carrier\'s, chromosome 2 whole'));}
 }
 // Two pets of one kind under the rule: nothing is kept.
 const f=crossMating(),tom=f.pet(CAT,false,10000),queen=f.pet(CAT,true,20000);tom.execution.field4b64.field1414=look(1,43);f.world.nativeAffinityRules=nativeAffinityRules({pairs:['mixedLooks',...chainBetween(DOG,CAT)]});
 assert.equal(f.run(tom,queen),1);assert.equal(nativeAffinityLooksColours(gene(f,queen)),null);
});
// Part mixing gives a young of a dog and a pig both kinds' breeds in its genome (the Pig's breed id beside a dog's).
// Every other litter of a carrier of the dog kind keeps to the carrier's kind (native-pet-mating.js keepCarrierKind):
// the carrier's own gamete takes its own breed (+3692) and seed (its adult LnZ's) for a breed of the other kind, and
// the other parent's gamete the carrier gamete's allele, unless the litter mixes parts.
test('a genome with both kinds\' breeds gives a litter of the carrier\'s kind: its own gamete takes its breed and seed, the other parent\'s the carrier\'s allele; with part mixing his breeds stay',()=>{
 const DOG_BREED=1019,breeds=(f,carrier)=>[0,12].map(at=>{const c=f.h.readPointer(f.h.readPointer(carrier.execution.field4b64.field5bb90,at),8),values=nativeGenomeValues(c.field4);return BREED_GENES.map(i=>[values[i].field4,values[i].field8]);});
 const put=(f,a,value,{sides=[0,1],genes=BREED_GENES}={})=>{const g=a.execution.field4b64.field5bb88;for(const side of sides){const c=f.h.readPointer(g[['field0','fieldc'][side]],8),values=nativeGenomeValues(c.field4);for(const i of genes){values[i].field4=value;values[i].field8=value===NATIVE_PIG_BREED_ID?22:11;}}};
 const own=(a,breed,seed)=>{a.execution.field3692=breed;a.execution.field4b64.field1414={field1e274:{field8b0:{field104:seed}}};};
 // A dog with the Pig's breed on both sides carries a dog's litter, every rule off: her side takes her breed and seed.
 {const f=crossMating(),father=f.pet(DOG,false,10000),mother=f.pet(DOG,true,20000);put(f,mother,NATIVE_PIG_BREED_ID);own(mother,DOG_BREED,77);f.world.nativeAffinityRules=null;
  assert.equal(f.run(father,mother),1);const [hers,his]=breeds(f,mother);
  assert.deepEqual(hers,BREED_GENES.map(()=>[DOG_BREED,77]),'a dog carrier: her own breed and seed');assert.ok(his.every(([value])=>Math.floor(value/10000)===1),'his side his');}
 // A dog with the Pig's breed is the father of a dog's litter: his side takes her gamete's breeds.
 {const f=crossMating(),father=f.pet(DOG,false,10000),mother=f.pet(DOG,true,20000);put(f,father,NATIVE_PIG_BREED_ID);f.world.nativeAffinityRules=null;
  assert.equal(f.run(father,mother),1);const [hers,his]=breeds(f,mother);
  assert.ok(hers.every(([value])=>Math.floor(value/10000)===2),'her side hers');assert.deepEqual(his,hers,'his side: her gamete\'s breeds');}
 // A sow whose genome has a dog's breed beside the Pig's (a pig of such a litter) carries a pig litter with a boar that
 // has a dog's breed at gene 9: no dog's breed on either side.
 {const f=crossMating(),father=f.pet(PIG,false,10000),mother=f.pet(PIG,true,20000);put(f,mother,NATIVE_PIG_BREED_ID,{sides:[0]});put(f,mother,DOG_BREED,{sides:[1]});own(mother,NATIVE_PIG_BREED_ID,55);
  put(f,father,NATIVE_PIG_BREED_ID);put(f,father,DOG_BREED,{genes:[9]});f.world.nativeAffinityRules=null;
  assert.equal(f.run(father,mother),1);const [hers,his]=breeds(f,mother);
  assert.ok(hers.every(([value])=>value===NATIVE_PIG_BREED_ID)&&his.every(([value])=>value===NATIVE_PIG_BREED_ID),'the Pig\'s breed only: '+JSON.stringify({hers,his}));}
 // Part mixing: a dog with the Pig's breed (a young of such a litter) carries a boar's litter: her side takes her own,
 // his keeps the Pig's.
 {const f=crossMating(),father=f.pet(PIG,false,10000),mother=f.pet(DOG,true,20000);put(f,mother,NATIVE_PIG_BREED_ID);own(mother,DOG_BREED,77);put(f,father,NATIVE_PIG_BREED_ID);
  f.world.nativeAffinityRules=nativeAffinityRules({pairs:[...LITTER_CHAINS.dogPig,'mixedLooks']});
  assert.equal(f.run(father,mother),1);const [hers,his]=breeds(f,mother);
  assert.deepEqual(hers,BREED_GENES.map(()=>[DOG_BREED,77]),'part mixing: her own breed and seed');assert.deepEqual(his,BREED_GENES.map(()=>[NATIVE_PIG_BREED_ID,22]),'his the Pig\'s');}
});
// MSVCRT's rand from a seed: each parent's start drawn on a stream of its own, so the two parents' genomes differ.
const rand=seed=>()=>{seed=(Math.imul(seed,214013)+2531011)>>>0;return(seed>>>16)&0x7fff;};
test('a litter of a dog and a cat whose genomes PetSprite::ConstructGenome 4bed10 started has no value its kind could not have: a dog\'s litter has no bit 6 of sprite gene 38 from a cat that has it; with Mixed looks too',()=>{
 for(const mixed of [false,true])for(const [carrierTable,otherTable] of [[DOG,CAT],[CAT,DOG]]){
  const f=crossMating(),lnz=new Map(),setGene=(genome,k,i,value)=>{for(const key of ['field0','fieldc']){const c=f.h.readPointer(genome[key],k*4);nativeGenomeValues(c.field4)[i].field4=value;}};
  // The LnZ genes 4bed10 reads from the adult LnZ (native-genome-lnz.js): a value of each parent's own at every gene.
  f.world.createPetStartupBodyGenesFromLnz=(actor,genome)=>{for(let i=0;i<25;i++)setGene(genome,2,i,lnz.get(actor)+i);};
  const built=(table,female,seed,base)=>{const pet=f.make(female);pet.execution.field0=table;pet.execution.field3ac8=Number(table===DOG);lnz.set(pet,base);f.world.nextRandom=rand(seed);createNativeGenomeStartup(pet,f.world).createBody(pet.execution.field4b64.field5bb88);return pet;};
  const mother=built(carrierTable,true,1,100),father=built(otherTable,false,2,200),cat=carrierTable===CAT?mother:father;
  // Bit 6 of sprite gene 38, which only the cat kind's start gives (createBody), on both of the cat's sides.
  setGene(cat.execution.field4b64.field5bb88,0,38,1<<6);
  f.world.nextRandom=rand(3);f.world.nativeAffinityRules=nativeAffinityRules({pairs:mixed?[...LITTER_CHAINS.dogCat,'mixedLooks']:LITTER_CHAINS.dogCat});
  assert.equal(f.run(father,mother),1);
  const alleles=genome=>nativeGenomeAlleles(f.h,genome),info=pet=>pet.execution.field4b64;
  assertCarrierLitterGenome(alleles(info(mother).field5bb90),alleles(info(mother).field5bb88),alleles(info(father).field5bb88),{dog:carrierTable===DOG,mixed});
  if(carrierTable===CAT)assert.ok(alleles(info(mother).field5bb90).every(side=>side[0][38].value===1<<6),'a cat\'s litter keeps its own bit');
  assert.equal(f.h.stackDiagnostics().frames,0);
 }
});
test('the Hart after a litter of two kinds names the carrier\'s young: a sow that carries a dog\'s litter is told of piglets, a cat that carries a buck\'s or a dog\'s of kittens, a doe that carries a boar\'s of baby bunnies',()=>{
 for(const [own,partner,label] of [[DOG,PIG,'piglet'],[BUNNY,CAT,'kitten'],[DOG,CAT,'kitten'],[CAT,DOG,'puppy'],[PIG,BUNNY,'baby bunny'],[BUNNY,PIG,'piglet']]){
  // State 72's pet, the fixture's first, is a male of one kind; its partner, a female of the other, carries.
  const g=stateFixture();g.mother.execution.field0=own;g.mother.execution.field4b64.flag5bbb0=0;g.father.execution.field0=partner;g.father.execution.field4b64.flag5bbb0=1;g.world.nativePigsBunnies=true;
  g.world.createNativePregnancyOffspringAppearance=(_lnz,_m,_f,type,name)=>{type.field0=1;const old=name.field0,next=g.world.allocateNativePetConstruction(4);next.set([67,97,116,0]);name.field0=next;g.world.freeNativePetConstruction(old);};
  g.world.saveNativeMatingPet=function*(){yield {kind:'durable-save'};return 1;};
  const base=g.world.invokeNativeMateStateVirtual;g.world.invokeNativeMateStateVirtual=(a,t,slot,...args)=>slot===0x18?Number(t===DOG):base(a,t,slot,...args);
  const op=g.op();op.next();assert.equal(op.next().done,true);assert.ok(g.father.execution.field4b64.field5bb90,'the partner carries');
  assert.deepEqual(g.events.find(x=>x[0]==='hart').slice(3),['Father','Mother',label],'the carrier first, and its young');
 }
});
test('the Hart after a litter of two males names the carrier, the pet whose Mate state conceived, first; a male with a female still names the female first',()=>{
 const f=stateFixture();f.mother.execution.field4b64.flag5bbb0=0;f.world.nativeAffinityRules=nativeAffinityRules(LITTERS);
 const op=f.op();assert.equal(op.next().value.kind,'durable-save');assert.equal(op.next().done,true);
 assert.ok(f.s.field4b64.field5bb90,'the state\'s pet carries');assert.deepEqual(f.events.find(x=>x[0]==='hart').slice(3),['Mother','Father','kitten'],'its own name first');
 // Every rule off, two males: no litter and no Hart.
 const off=stateFixture();off.mother.execution.field4b64.flag5bbb0=0;assert.equal(off.op().next().done,true);assert.equal(off.events.some(x=>x[0]==='hart'),false);assert.equal(off.s.field4b64.field5bb90,null);
 // A male whose partner is a female: she carries and her name comes first.
 const g=stateFixture();g.mother.execution.field4b64.flag5bbb0=0;g.father.execution.field4b64.flag5bbb0=1;
 g.world.createNativePregnancyOffspringAppearance=(_lnz,_m,_f,type,name)=>{type.field0=1;const old=name.field0,next=g.world.allocateNativePetConstruction(4);next.set([67,97,116,0]);name.field0=next;g.world.freeNativePetConstruction(old);};
 g.world.saveNativeMatingPet=function*(){yield {kind:'durable-save'};return 1;};
 const other=g.op();other.next();assert.equal(other.next().done,true);assert.ok(g.father.execution.field4b64.field5bb90);
 assert.deepEqual(g.events.find(x=>x[0]==='hart').slice(3),['Father','Mother','kitten'],'the female (the fixture\'s second pet) first');
});

test('Multi-Father Litters: GoalMate::Filter and PetSprite::Mate add unborn young from different males up to four, preserve each father\'s genome and ancestry through LnZ stream comments and child delivery, and roll back only added slots on save failure',()=>{
 // 1. GoalMate::Filter 543020 in both directions when the female is already pregnant.
 const asked=(label,{result,slots,frames},chosen)=>{assert.equal(result,chosen?60:0,label);assert.equal(slots.includes(0x810),chosen,label);assert.equal(frames,0,label);};
 const expecting=(count=2)=>{const f=pet(CAT,true);f.execution.field4b64.field5bb90={};f.execution.field4b64.field5bb8c=count;f.execution.field4bd0=0;return f;};
 const MULTI={catz:['pregnantCourtship','multiFatherLitter']};
 asked('pregnant female, rules off',mateFilter(expecting(2),pet(CAT,false)),false);
 asked('pregnant female, courtship only',mateFilter(expecting(2),pet(CAT,false),{catz:['pregnantCourtship']}),false);
 asked('pregnant female, multiFatherLitter without pregnantCourtship',mateFilter(expecting(2),pet(CAT,false),{catz:['multiFatherLitter']}),false);
 asked('pregnant female with room left, rule on',mateFilter(expecting(2),pet(CAT,false),MULTI),true);
 asked('male toward pregnant female, courtship only',mateFilter(pet(CAT,false),expecting(2),{catz:['pregnantCourtship']}),false);
 asked('male toward pregnant female with room left, rule on',mateFilter(pet(CAT,false),expecting(2),MULTI),true);
 asked('pregnant female at full litter of four',mateFilter(expecting(4),pet(CAT,false),MULTI),false);
 asked('male toward pregnant female at full litter of four',mateFilter(pet(CAT,false),expecting(4),MULTI),false);

 // 2. PetSprite::Mate 57f1b0 + LnZ stream `; reframed-sire` encoding + child factory 57eb70 delivery.
 const f=crossMating(),streams=createNativeLnzSaveStreamPlatform(f.world);
 Object.assign(f.world,streams.hostServices);
 const mother=f.pet(CAT,true,30000),father1=f.pet(CAT,false,10000),father2=f.pet(CAT,false,20000),father3=f.pet(CAT,false,40000);
 const identity=createNativePetIdentityInfo(f.world);
 identity.setAncestryName(mother.execution.field4b64.field5bbb4,'Mother');
 identity.setAncestryName(father1.execution.field4b64.field5bbb4,'FirstSire');
 identity.setAncestryName(father2.execution.field4b64.field5bbb4,'SecondSire');
 identity.setAncestryName(father3.execution.field4b64.field5bbb4,'ThirdSire');
 f.h.bytes(mother.execution.field4b64.field5bbb4,0x1c,16).fill(0x11);
 f.h.bytes(father1.execution.field4b64.field5bbb4,0x1c,16).fill(0x22);
 f.h.bytes(father2.execution.field4b64.field5bbb4,0x1c,16).fill(0x33);
 f.h.bytes(father3.execution.field4b64.field5bbb4,0x1c,16).fill(0x44);

 // Materialize minimal adult/juvenile LnZ streams when appearance runs so attachNativeUnbornSire writes `; reframed-sire` lines.
 f.world.createNativePregnancyOffspringAppearance=(aggregate,m,sire,type,name)=>{
  f.parents.push([m,sire]);type.field0=1;
  const breedText=sire===father1?'Persian':'Siamese',old=name.field0,next=f.world.allocateNativePetConstruction(breedText.length+1);
  next.set([...breedText].map(c=>c.charCodeAt(0)).concat(0));name.field0=next;f.world.freeNativePetConstruction(old);
  for(const part of [aggregate.field1e274,aggregate.field3c4e8]){
   const raw=f.world.allocateNativePetConstruction(0x58);streams.construct(raw,1);
   const body=Uint8Array.from('[Species]\r\n0\r\n',c=>c.charCodeAt(0));
   streams.write(raw,body,body.length);streams.hostServices.putNativeLnzOutputStream(raw,0);
   part.field8b4=raw;part.flag4=1;
  }
  aggregate.field5a75c=sire===father1?101:202;
 };

 // First conception with father1: draw 2 kittens (rand>>2 = 1 -> 1%4+1 = 2) at t=10000.
 let nextDraw=1<<2,saveResult=1;
 f.world.nextRandom=()=>nextDraw;
 f.world.saveNativeMatingPet=function*(carrier){f.parents.push(['saved',carrier]);yield {kind:'durable-save'};return saveResult;};
 f.world.nativeAffinityRules=nativeAffinityRules(MULTI);
 assert.equal(f.run(father1,mother),1,'first father conceives 2 unborn');
 const mInfo=mother.execution.field4b64;
 assert.equal(mInfo.field5bb8c,2);assert.equal(mInfo.field5bb98,10000);

 // Same father1 trying to mate again during the same pregnancy is refused by both Filter and Mate.
 assert.equal(f.run(father1,mother),0,'same father cannot add again');
 assert.equal(mInfo.field5bb8c,2);

 // Failed save on second father rolls back only the added slots and keeps father1's pregnancy intact.
 f.world.nextUnixTime=()=>15000;nextDraw=1<<2;saveResult=0;
 const firstGenomeBefore=mInfo.field5bb90,slot0Before=mInfo.field5bba0,slot1Before=mInfo.field5bba4;
 assert.equal(f.run(father2,mother),0,'save failure refuses second conception');
 assert.equal(mInfo.field5bb8c,2);assert.equal(mInfo.field5bb90,firstGenomeBefore);
 assert.equal(mInfo.field5bba0,slot0Before);assert.equal(mInfo.field5bba4,slot1Before);
 assert.equal(mInfo.field5bba8,null);assert.equal(mInfo.field5bbac,null);

 // Successful conception with father2 adds 2 kittens (slots 2 and 3, total 4), keeping original conception time 10000.
 saveResult=1;nextDraw=1<<2; // remaining=2 -> (1%2)+1 = 2
 assert.equal(f.run(father2,mother),1,'second father fills remaining 2 slots');
 assert.equal(mInfo.field5bb8c,4);assert.equal(mInfo.field5bb98,10000,'conception timestamp stays first conception\'s');

 // Third father is now refused because all 4 litter slots are full.
 assert.equal(f.run(father3,mother),0,'litter of four accepts no more');

 // Slots 2 and 3 carry `; reframed-sire-begin ... ; reframed-sire-end` in their adult LnZ text stream, while slots 0 and 1 do not.
 const slotAdultText=i=>{const raw=streams.text(mInfo['field'+(0x5bba0+i*4).toString(16)].field1e274.field8b4);return String.fromCharCode(...raw.subarray(0,raw.indexOf(0)));};
 assert.equal(slotAdultText(0).includes('; reframed-sire-begin'),false);
 assert.equal(slotAdultText(1).includes('; reframed-sire-begin'),false);
 assert.equal(slotAdultText(2).includes('; reframed-sire-begin'),true);
 assert.equal(slotAdultText(3).includes('; reframed-sire-begin'),true);
 assert.ok(extractNativeUnbornSireFromLnzBytes(Uint8Array.from(slotAdultText(2),c=>c.charCodeAt(0)))?.sireBytes);

 // Child factory 57eb70 delivers 4 kittens: 0..1 get father1's breed, genome & ancestry; 2..3 get father2's and clean LnZ.
 const breedRows=['Persian','Siamese'].map((name,idx)=>{
  const raw=f.world.allocateNativePetConstruction(0x430),row=nativeLoadInfoStorage(raw);
  row.field0=3100+idx;
  row.field2.set([...name].map(c=>c.charCodeAt(0)).concat(0));
  row.field102.set([...name].map(c=>c.charCodeAt(0)).concat(0));
  row.field202.set([...`\\Resource\\Catz\\${name}.cat`].map(c=>c.charCodeAt(0)).concat(0));
  return row;
 });
 const registry=createNativePetRegistry(f.world,f.world.allocateNativePetConstruction(0x1c));
 registry.constructDescriptors(0);registry.constructInfos(0);registry.bind();
 f.world.getNativePetChildFactoryStackBytes=(_m,n)=>new Uint8Array(n);
 f.world.findNativeChildBreed4bb790=(_kind,name)=>{const s=String.fromCharCode(...name.subarray(0,name.indexOf(0)));return breedRows.find(r=>String.fromCharCode(...r.field102.subarray(0,r.field102.indexOf(0)))===s)??null;};
 f.world.loadNativeChildDownload463600=()=>{
  const child=f.make(true);
  child.execution.field4b64.field1414=createNativeLnzObjectConstruction(f.world).construct(f.world.allocateNativePetConstruction(0x5a764));
  child.execution.field4b64.field5bbb8=identity.constructText(f.world.allocateNativePetConstruction(12));
  const head=f.world.allocateNativePetConstruction(16),hv=createNativeHeapRecordViews(f.h,head);
  for(const o of [0,4,8,12])hv.pointers.add(o);
  const hrec=hv.record(0,16);hrec.field4=hrec;hrec.field8=hrec;
  child.execution.field4b64.field1408=hrec;
  return child;
 };
 for(let i=0;i<4;i++){
  const slot=f.world.allocateNativePetConstruction(16),sv=createNativeHeapRecordViews(f.h,slot);
  for(const o of [0,4,8,12])sv.pointers.add(o);
  const srec=sv.record(0,16);srec.field0={address:0x5a79ec};srec.field4=srec;srec.field8=srec;srec.fieldc=null;
  mInfo['field'+(0x5bc04+i*16).toString(16)]=srec;
 }
 f.world.allocateNativeChildId4ac930=base=>base+registry.descriptors.field4;
 f.world.fopen=()=>0;f.world.stricmp=(a,b)=>{const sa=String.fromCharCode(...a.subarray(0,a.indexOf(0))).toLowerCase(),sb=String.fromCharCode(...b.subarray(0,b.indexOf(0))).toLowerCase();return sa<sb?-1:sa>sb?1:0;};
 f.world.invokeNativePetChildFactoryVirtual=()=>0;
 f.world.getNativeChildMotherSeed46dea0=()=>77;
 f.world.prepareNativePetsForSave4d9f00=()=>{};
 mother.execution.field39a4=0;
 f.world.getShlGlobals=()=>({field20:4,field240:Uint8Array.from('Adopter\0',c=>c.charCodeAt(0))});
 mother.execution.field4b64.field5bbb8=f.world.allocateNativePetConstruction(16);

 const factory=createNativePetChildFactory(f.world);
 const delivered=[0,1,2,3].map(i=>factory.create(mother,i));
 const paternalTag=child=>{const g=child.execution.field4b64.field5bb88,c=f.h.readPointer(f.h.readPointer(g,12),0);return Math.floor(nativeGenomeValues(c.field4)[0].field4/10000);};
 const sireGuidByte=child=>{const sire=f.h.readPointer(child.execution.field4b64.field5bbb4,4);return f.h.bytes(sire,0x1c,16)[0];};
 const childBreed=child=>{const b=f.h.bytes(child.execution.field4b64.field5bbb4.fieldc);return String.fromCharCode(...b.subarray(0,b.indexOf(0)));};
 const childAdultText=child=>{const raw=streams.text(child.execution.field4b64.field1414.field1e274.field8b4);return String.fromCharCode(...raw.subarray(0,raw.indexOf(0)));};

 assert.deepEqual(delivered.map(paternalTag),[1,1,2,2],'slots 0..1 inherit father1 genome, slots 2..3 inherit father2 genome');
 assert.deepEqual(delivered.map(sireGuidByte),[0x22,0x22,0x33,0x33],'each newborn\'s family tree records its own father');
 assert.deepEqual(delivered.map(childBreed),['Persian','Persian','Siamese','Siamese'],'each newborn loads its own cross\'s breed');
 assert.ok(delivered.every(child=>!childAdultText(child).includes('; reframed-sire')),'comment lines are stripped from every born child\'s LnZ');
 assert.equal(f.h.stackDiagnostics().frames,0);
});
