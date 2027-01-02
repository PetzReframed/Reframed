// Behavior Options > Affinity Goals (port addition, docs/petz/pets/affinity.md): the rules' catalog, a choice made
// valid, the rules in effect, the stored record and the questions the courtship, Mate and relationship code asks.
// No original file is read. The pets are stand-ins of the base classes CatSprite 5b88c0 and DogSprite 5b92d8. A pig or
// a bunny is a pet of its breed module, so their pairs are checked by kind here, and with admitted children of the Pig
// and Bunny modules in native-affinity-courtship.test.mjs and native-affinity-mate.test.mjs.
import test from 'node:test';import assert from 'node:assert/strict';
import {NATIVE_AFFINITY_RULES,nativeAffinityRulesOf,normalizeNativeAffinity,nativeAffinityRules,nativeAffinityPairRule,nativeAffinityCourtsSameSex,nativeAffinityCourtsAcross,nativeAffinityMateSceneRefused,nativeAffinityCrossMateScene,nativeAffinityCrossLitter,nativeAffinitySameSexLitter,nativeAffinityFamilyBlocks,nativeAffinityMultiFatherOn,nativeAffinityMultiFatherCandidate,nativeAffinityCourtshipLasts,NATIVE_AFFINITY_FRIENDLY_GOALS,NATIVE_AFFINITY_FIGHT_GOALS,NATIVE_AFFINITY_CARRIER_GENES,NATIVE_AFFINITY_MIXED_LOOKS_GENES,nativeAffinityMixedLooksOn,nativeAffinityLitterNeeds} from '../../web/petz/native-affinity-rules.js';
import {createNativeLnzAppearanceSelection} from '../../web/petz/native-lnz-appearance-selection.js';
import {NATIVE_AFFINITY_GOALS,NATIVE_BEHAVIOR_SPECIES,nativeAffinityGoal,nativeBehaviorGoals,normalizeNativeBehaviorOff,nativeBehaviorVeto} from '../../web/petz/native-behavior-options.js';
import {createBrowserBehaviorSettings,BROWSER_BEHAVIOR_OPTIONS_KEY} from '../../web/petz/browser-behavior-options.js';

const CAT={address:0x5b88c0},DOG={address:0x5b92d8};
const pet=(table,female,extra={})=>({execution:{field0:table,field4900:-1,field4b64:{flag5bbb0:female?1:0,field5bb90:null},...extra}});
const NONE=Object.freeze({dogz:[],catz:[],pigz:[],bunnyz:[],horsez:[],pairs:[]});

test('every tab has its own kind\'s rules and the rules between its kind and another, in the catalog\'s order: by pair, courtship, mating, litter',()=>{
 assert.equal(NATIVE_AFFINITY_RULES.length,29);
 const names=species=>nativeAffinityRulesOf(species).map(rule=>rule.name);
 const own=['femaleCourtship','maleCourtship','femaleMateScene','maleMateScene','femaleLitter','maleLitter'],later=['mixedLooks','raisingYoung','pregnantCourtship','multiFatherLitter','enemiesBecomeFriends','friendsFallOut','courtshipLasts'];
 assert.deepEqual(names('dogz'),[...own,'dogzCatzCourtship','dogzCatzMateScene','dogzCatzLitter','dogzPigzMateScene','dogzPigzLitter','dogzBunnyzCourtship','dogzBunnyzMateScene','dogzBunnyzLitter',...later]);
 assert.deepEqual(names('catz'),[...own,'dogzCatzCourtship','dogzCatzMateScene','dogzCatzLitter','catzPigzCourtship','catzPigzMateScene','catzPigzLitter','catzBunnyzMateScene','catzBunnyzLitter',...later]);
 assert.deepEqual(names('pigz'),[...own,'dogzPigzMateScene','dogzPigzLitter','catzPigzCourtship','catzPigzMateScene','catzPigzLitter','pigzBunnyzCourtship','pigzBunnyzMateScene','pigzBunnyzLitter',...later]);
 assert.deepEqual(names('bunnyz'),[...own,'dogzBunnyzCourtship','dogzBunnyzMateScene','dogzBunnyzLitter','catzBunnyzMateScene','catzBunnyzLitter','pigzBunnyzCourtship','pigzBunnyzMateScene','pigzBunnyzLitter',...later]);
 assert.deepEqual(names('horsez'),[...own,...later]);
 assert.deepEqual(NATIVE_BEHAVIOR_SPECIES.map(species=>names(species).length),[21,21,21,21,13]);
 // A rule between kinds is on exactly its kinds' tabs: a pair's on its two, Mixed looks on all five.
 for(const rule of NATIVE_AFFINITY_RULES.filter(rule=>rule.kinds))assert.deepEqual(NATIVE_BEHAVIOR_SPECIES.filter(species=>names(species).includes(rule.name)),NATIVE_BEHAVIOR_SPECIES.filter(species=>rule.kinds.includes(species)),rule.name);
 assert.deepEqual(NATIVE_AFFINITY_RULES.find(rule=>rule.name==='mixedLooks').kinds,NATIVE_BEHAVIOR_SPECIES);
 assert.deepEqual(NATIVE_AFFINITY_RULES.filter(rule=>rule.needs).map(rule=>[rule.name,rule.needs]),[['femaleMateScene','femaleCourtship'],['maleMateScene','maleCourtship'],['femaleLitter','femaleMateScene'],['maleLitter','maleMateScene'],
  ['dogzCatzMateScene','dogzCatzCourtship'],['dogzCatzLitter','dogzCatzMateScene'],['dogzPigzLitter','dogzPigzMateScene'],['dogzBunnyzMateScene','dogzBunnyzCourtship'],['dogzBunnyzLitter','dogzBunnyzMateScene'],
  ['catzPigzMateScene','catzPigzCourtship'],['catzPigzLitter','catzPigzMateScene'],['catzBunnyzLitter','catzBunnyzMateScene'],['pigzBunnyzMateScene','pigzBunnyzCourtship'],['pigzBunnyzLitter','pigzBunnyzMateScene'],
  ['mixedLooks',['dogzCatzLitter','dogzPigzLitter','dogzBunnyzLitter','catzPigzLitter','catzBunnyzLitter','pigzBunnyzLitter']],
  ['multiFatherLitter','pregnantCourtship']]);
 assert.ok(Object.isFrozen(NATIVE_AFFINITY_RULES.find(rule=>rule.name==='mixedLooks').needs));
 // Every pair of kinds has a litter, last of its pair's rules.
 assert.deepEqual(NATIVE_AFFINITY_RULES.filter(rule=>rule.kinds&&rule.name.endsWith('Litter')).map(rule=>rule.name),['dogzCatzLitter','dogzPigzLitter','dogzBunnyzLitter','catzPigzLitter','catzBunnyzLitter','pigzBunnyzLitter']);
 // Every rule is the port's own (Behavior Options marks it "(Reframed)").
 assert.ok(NATIVE_AFFINITY_RULES.every(rule=>rule.port===true));
 assert.deepEqual([...new Set(NATIVE_AFFINITY_RULES.map(rule=>rule.group))],['sameSex','acrossKinds','ageFamily','overTime']);
 assert.deepEqual(NATIVE_AFFINITY_FRIENDLY_GOALS,[20003,20007,20035,20041,20046,20051,20055,20086,20091,0x7101]);assert.deepEqual(NATIVE_AFFINITY_FIGHT_GOALS,[20012,20066,20108]);
});

test('the port\'s goals, one a tab in the order they are registered: Groom Buddy (Catz), Root Together (Pigz), Play Chase With Buddy (Dogz), Nap With Buddy (Bunnyz), Groom Withers With Buddy (Horsez), each cleared like any goal of its own tab',()=>{
 assert.deepEqual(NATIVE_AFFINITY_GOALS.map(goal=>[goal.id,goal.name,goal.species,goal.about]),[
  [0x7101,'groomBuddy',['catz'],['groomBuddy']],[0x7102,'rootTogether',['pigz'],['rootTogether','pigsBunniesSwitch']],
  [0x7103,'playChaseWithBuddy',['dogz'],['playChaseWithBuddy']],[0x7104,'napWithBuddy',['bunnyz'],['napWithBuddy','pigsBunniesSwitch']],
  [0x7105,'groomWithersWithBuddy',['horsez'],['groomWithersWithBuddy','horsezSwitch']]]);
 assert.deepEqual(NATIVE_BEHAVIOR_SPECIES.map(species=>nativeAffinityGoal(species)?.name??null),['playChaseWithBuddy','groomBuddy','rootTogether','napWithBuddy','groomWithersWithBuddy']);
 const all=[0x7101,0x7102,0x7103,0x7104,0x7105];
 assert.deepEqual(normalizeNativeBehaviorOff({dogz:all,catz:[...all].reverse(),pigz:all,bunnyz:all,horsez:all}),{dogz:[0x7103],catz:[0x7101],pigz:[0x7102],bunnyz:[0x7104],horsez:[0x7105]});
 assert.deepEqual([...nativeBehaviorVeto({catz:[0x7101]}).catz],[0x7101]);assert.deepEqual([...nativeBehaviorVeto({dogz:[0x7103],bunnyz:[0x7104],horsez:[0x7105]}).bunnyz],[0x7104]);
 // They are not rows of the Goals lists, whose counts are as before (plus Horsez's own four goals).
 assert.deepEqual(NATIVE_BEHAVIOR_SPECIES.map(species=>nativeBehaviorGoals(species).length),[84,83,87,75,76]);
 for(const species of NATIVE_BEHAVIOR_SPECIES)assert.ok(!nativeBehaviorGoals(species).some(goal=>all.includes(goal.id)),species);
});

test('a choice is made valid; a rule is in effect only with what it needs; with none in effect the game sees null',()=>{
 for(const value of [null,undefined,{},7,{catz:'x'},{pairs:{}}])assert.deepEqual(normalizeNativeAffinity(value),NONE);
 assert.deepEqual(normalizeNativeAffinity({catz:['maleLitter','femaleCourtship','femaleCourtship','dogzCatzCourtship','nope'],pairs:['courtshipLasts','pigzBunnyzCourtship','dogzCatzCourtship'],horsez:['femaleCourtship']}),
  {...NONE,catz:['femaleCourtship','maleLitter'],horsez:['femaleCourtship'],pairs:['dogzCatzCourtship','pigzBunnyzCourtship']});
 assert.equal(nativeAffinityRules(null),null);assert.equal(nativeAffinityRules(NONE),null);
 assert.equal(nativeAffinityRules({catz:['femaleLitter','femaleMateScene']}),null,'neither has its courtship');
 assert.deepEqual([...nativeAffinityRules({catz:['femaleCourtship','femaleLitter']}).kinds.catz],['femaleCourtship'],'the litter needs the scene');
 const all=nativeAffinityRules({catz:['femaleCourtship','femaleMateScene','femaleLitter','courtshipLasts'],dogz:['courtshipLasts'],pairs:['dogzPigzMateScene']});
 assert.deepEqual([...all.kinds.catz],['femaleCourtship','femaleMateScene','femaleLitter','courtshipLasts']);assert.deepEqual([...all.kinds.dogz],['courtshipLasts']);assert.deepEqual([...all.kinds.pigz],[]);assert.deepEqual([...all.pairs],['dogzPigzMateScene']);
 assert.ok(Object.isFrozen(all)&&Object.isFrozen(all.kinds));
 // A rule between two kinds is in effect only with its pair's rule before it: the mating needs the courtship, the
 // litter the mating.
 assert.equal(nativeAffinityRules({pairs:['dogzCatzMateScene']}),null,'the mating without its courtship');
 assert.deepEqual([...nativeAffinityRules({pairs:['dogzCatzMateScene','dogzCatzCourtship']}).pairs],['dogzCatzCourtship','dogzCatzMateScene']);
 assert.equal(nativeAffinityRules({pairs:['dogzPigzLitter']}),null,'the litter without its mating');
 assert.deepEqual([...nativeAffinityRules({pairs:['dogzPigzLitter','dogzPigzMateScene','catzBunnyzLitter']}).pairs],['dogzPigzMateScene','dogzPigzLitter'],'the other pair\'s litter needs its own mating');
 // The litter of a pair that courts only through its rule needs the mating, and the mating the courtship.
 assert.equal(nativeAffinityRules({pairs:['dogzCatzLitter','dogzCatzMateScene']}),null,'the litter without the courtship');
 assert.deepEqual([...nativeAffinityRules({pairs:['pigzBunnyzLitter','pigzBunnyzMateScene','pigzBunnyzCourtship']}).pairs],['pigzBunnyzCourtship','pigzBunnyzMateScene','pigzBunnyzLitter']);
 // Mixed looks needs a list, any one of which will do: some pair's litter rule in effect.
 assert.equal(nativeAffinityRules({pairs:['mixedLooks']}),null,'no litter rule');
 assert.equal(nativeAffinityRules({pairs:['mixedLooks','dogzCatzLitter','dogzCatzMateScene']}),null,'a litter rule not in effect: its pair\'s courtship is missing');
 assert.equal(nativeAffinityMixedLooksOn(null),false);
 for(const chain of [['dogzPigzMateScene','dogzPigzLitter'],['catzBunnyzMateScene','catzBunnyzLitter'],['pigzBunnyzCourtship','pigzBunnyzMateScene','pigzBunnyzLitter'],['dogzCatzCourtship','dogzCatzMateScene','dogzCatzLitter']]){
  const on=nativeAffinityRules({pairs:['mixedLooks',...chain]});assert.deepEqual([...on.pairs],[...chain,'mixedLooks'],chain.at(-1));assert.equal(nativeAffinityMixedLooksOn(on),true,chain.at(-1));
  assert.equal(nativeAffinityMixedLooksOn(nativeAffinityRules({pairs:chain})),false,'unticked with '+chain.at(-1));
 }
 assert.equal(nativeAffinityMixedLooksOn(nativeAffinityRules({pairs:['mixedLooks','dogzPigzMateScene'],catz:['femaleCourtship','femaleMateScene','femaleLitter']})),false,'a litter of one sex is no litter of two kinds');
});

test('the questions of the change points: one sex, two kinds, the Mate scene, the litter, the family gate and the decay',()=>{
 const rules=value=>nativeAffinityRules(value),she=pet(CAT,true),her=pet(CAT,true),he=pet(CAT,false),him=pet(CAT,false),dog=pet(DOG,false),bitch=pet(DOG,true);
 const females=rules({catz:['femaleCourtship']});
 assert.equal(nativeAffinityCourtsSameSex(females,she,her),true);assert.equal(nativeAffinityCourtsSameSex(females,he,him),false);assert.equal(nativeAffinityCourtsSameSex(females,she,he),false);
 assert.equal(nativeAffinityCourtsSameSex(females,she,bitch),false,'the Dogz tab does not have it');assert.equal(nativeAffinityCourtsSameSex(rules({catz:['femaleCourtship'],dogz:['femaleCourtship']}),she,bitch),true);
 her.execution.field4b64.flag5bbb0=7;assert.equal(nativeAffinityCourtsSameSex(females,she,her),true,'a sex byte that is not 0 is a female');
 // Two kinds: one setting, either pet first.
 const across=rules({pairs:['dogzCatzCourtship']});
 assert.equal(nativeAffinityCourtsAcross(across,dog,she),true);assert.equal(nativeAffinityCourtsAcross(across,she,dog),true);assert.equal(nativeAffinityCourtsAcross(across,she,he),false);assert.equal(nativeAffinityCourtsAcross(rules({pairs:['dogzBunnyzCourtship']}),dog,she),false);
 for(const [name,a,b] of [['dogzCatzCourtship','dogz','catz'],['dogzBunnyzCourtship','bunnyz','dogz'],['catzPigzCourtship','pigz','catz'],['pigzBunnyzCourtship','pigz','bunnyz'],['dogzPigzMateScene','dogz','pigz'],['catzBunnyzMateScene','bunnyz','catz']]){
  const on=rules({pairs:[name]});assert.equal(nativeAffinityPairRule(on,name,a,b),true,name);assert.equal(nativeAffinityPairRule(on,name,a,a),false,name);assert.equal(nativeAffinityPairRule(null,name,a,b),false,name);}
 // Mate: a pair of one sex only with its scene in effect; a female and a male always; a dog and a cat never.
 assert.equal(nativeAffinityMateSceneRefused(null,she,her),true);assert.equal(nativeAffinityMateSceneRefused(females,she,her),true);
 assert.equal(nativeAffinityMateSceneRefused(rules({catz:['femaleCourtship','femaleMateScene']}),she,her),false);assert.equal(nativeAffinityMateSceneRefused(rules({catz:['femaleMateScene']}),she,her),true,'not in effect without its courtship');
 assert.equal(nativeAffinityMateSceneRefused(rules({catz:['femaleCourtship','femaleMateScene']}),he,him),true,'the other sex\'s scene');
 assert.equal(nativeAffinityMateSceneRefused(null,she,he),false);assert.equal(nativeAffinityMateSceneRefused(null,bitch,he),true,'a dog and a cat');assert.equal(nativeAffinityMateSceneRefused(across,bitch,he),true,'courtship only');
 assert.equal(nativeAffinityCrossMateScene(rules({pairs:['dogzPigzMateScene']}),dog,she),false,'a dog and a cat are not a dog and a pig');
 // Dogz with Catz mating, in effect with its courtship, lifts the refusal of that pair and of no other.
 const dogCatScene=rules({pairs:['dogzCatzCourtship','dogzCatzMateScene']});
 assert.equal(nativeAffinityMateSceneRefused(dogCatScene,bitch,he),false);assert.equal(nativeAffinityMateSceneRefused(dogCatScene,he,bitch),false,'either pet first');
 assert.equal(nativeAffinityCrossMateScene(dogCatScene,dog,she),true);assert.equal(nativeAffinityMateSceneRefused(rules({pairs:['dogzCatzMateScene']}),bitch,he),true,'without its courtship it is not in effect');
 assert.equal(nativeAffinityMateSceneRefused(dogCatScene,she,he),false,'a female and a male cat as before');
 // A litter of a dog and a cat: under Dogz with Catz litter with the rules it needs, either pet first, and no other
 // pair's litter.
 const dogCatLitter=rules({pairs:['dogzCatzCourtship','dogzCatzMateScene','dogzCatzLitter']});
 assert.equal(nativeAffinityCrossLitter(dogCatLitter,bitch,he),true);assert.equal(nativeAffinityCrossLitter(dogCatLitter,he,bitch),true,'either pet first');
 assert.equal(nativeAffinityCrossLitter(dogCatLitter,she,he),false,'two cats are not two kinds');assert.equal(nativeAffinityCrossLitter(null,bitch,he),false,'every rule off');
 assert.equal(nativeAffinityCrossLitter(rules({pairs:['dogzCatzMateScene','dogzCatzLitter']}),bitch,he),false,'without its courtship it is not in effect');
 assert.equal(nativeAffinityCrossLitter(rules({pairs:['dogzPigzMateScene','dogzPigzLitter','catzBunnyzMateScene','catzBunnyzLitter']}),bitch,he),false,'other pairs\' litters');
 // The litter.
 const litter=rules({catz:['maleCourtship','maleMateScene','maleLitter']});
 assert.equal(nativeAffinitySameSexLitter(litter,he,him),true);assert.equal(nativeAffinitySameSexLitter(litter,she,her),false);assert.equal(nativeAffinitySameSexLitter(litter,he,she),false);
 // The family gate: each pet's part lifted by its own kind's rule.
 const mother=pet(CAT,true,{field4900:12}),pregnant=pet(CAT,true);pregnant.execution.field4b64.field5bb90={};
 const young=rules({catz:['raisingYoung']}),expecting=rules({catz:['pregnantCourtship']});
 assert.equal(nativeAffinityFamilyBlocks(young,mother,he),false);assert.equal(nativeAffinityFamilyBlocks(expecting,mother,he),true);
 assert.equal(nativeAffinityFamilyBlocks(expecting,he,pregnant),false);assert.equal(nativeAffinityFamilyBlocks(young,he,pregnant),true);
 assert.equal(nativeAffinityFamilyBlocks(young,mother,pregnant),true,'the pregnant pet\'s part stays');assert.equal(nativeAffinityFamilyBlocks(rules({catz:['raisingYoung','pregnantCourtship']}),mother,pregnant),false);
 assert.equal(nativeAffinityFamilyBlocks(rules({dogz:['raisingYoung']}),mother,he),true,'another kind\'s rule');
 // The decay: both kinds.
 const lasting=rules({catz:['courtshipLasts']});assert.equal(nativeAffinityCourtshipLasts(lasting,she,he),true);assert.equal(nativeAffinityCourtshipLasts(lasting,she,dog),false);
 // Multi-father litters: needs Courtship while pregnant on the mother's kind, a pregnant female with 1..3 unborn, a
 // non-pregnant male without young, and a male who has not already sired young in that pregnancy.
 const multiOnly=rules({catz:['multiFatherLitter']}),multiOn=rules({catz:['pregnantCourtship','multiFatherLitter']});
 assert.equal(nativeAffinityMultiFatherOn(multiOnly,pregnant),false);assert.equal(nativeAffinityMultiFatherOn(multiOn,pregnant),true);
 pregnant.execution.field4b64.field5bb8c=2;
 assert.equal(nativeAffinityMultiFatherCandidate(null,pregnant,he),false);
 assert.equal(nativeAffinityMultiFatherCandidate(expecting,pregnant,he),false);
 assert.equal(nativeAffinityMultiFatherCandidate(multiOnly,pregnant,he),false);
 assert.equal(nativeAffinityMultiFatherCandidate(multiOn,pregnant,he),true);
 assert.equal(nativeAffinityMultiFatherCandidate(multiOn,pregnant,he,()=>true),false,'already sired this litter');
 assert.equal(nativeAffinityMultiFatherCandidate(multiOn,pregnant,she),false,'requires a male partner');
 assert.equal(nativeAffinityMultiFatherCandidate(multiOn,she,he),false,'requires an existing pregnancy');
 pregnant.execution.field4b64.field5bb8c=4;assert.equal(nativeAffinityMultiFatherCandidate(multiOn,pregnant,he),false,'full litter of four');
 pregnant.execution.field4b64.field5bb8c=2;pregnant.execution.field4bd0=1;assert.equal(nativeAffinityMultiFatherCandidate(multiOn,pregnant,he),false,'entering delivery');
 pregnant.execution.field4bd0=0;
});

test('a litter of two kinds takes from its carrier, besides the LnZ genes, the genes 4bed10 starts by kind',()=>{
 // Chromosome 0 (sprite) and 1 (behavior) genes whose start values createBody (native-genome-startup.js) sets by kind.
 assert.deepEqual(NATIVE_AFFINITY_CARRIER_GENES,[[0,[7,19,20,24,27,31,32,36,38]],[1,[9,16]]]);assert.ok(Object.isFrozen(NATIVE_AFFINITY_CARRIER_GENES));
 // With mixed looks, of chromosome 2 only the genes 476b30 gives a breed range: every other gene of the 25 is a value
 // gene of a fixed range (476a10), or gene 0, which has none.
 const breeds=NATIVE_AFFINITY_MIXED_LOOKS_GENES.find(([kind])=>kind===2)[1];
 assert.deepEqual(NATIVE_AFFINITY_MIXED_LOOKS_GENES,[...NATIVE_AFFINITY_CARRIER_GENES,[2,[1,3,4,5,6,7,8,9,10,11,21,22]]]);assert.ok(Object.isFrozen(NATIVE_AFFINITY_MIXED_LOOKS_GENES)&&Object.isFrozen(breeds));
 const selection=createNativeLnzAppearanceSelection({}),cell=()=>({field0:0}),receiver={field70:{field14:3}};
 assert.deepEqual(Array.from({length:25},(_,i)=>i).filter(i=>selection.getRange(receiver,i,cell(),cell(),cell())===1),breeds);
});
test('the Breed tool\'s question by kinds and sexes: a female and a male of one kind always; two of one sex that sex\'s chain on each tab; two kinds their pair\'s litter chain, which every two kinds have',()=>{
 const chain=sex=>[sex+'Courtship',sex+'MateScene',sex+'Litter'],litter=name=>[name+'MateScene',name+'Litter'],court=name=>[name+'Courtship',...litter(name)];
 for(const kind of NATIVE_BEHAVIOR_SPECIES){
  assert.equal(nativeAffinityLitterNeeds(null,kind,true,kind,false),null,kind);assert.equal(nativeAffinityLitterNeeds(null,kind,false,kind,true),null,kind);
  for(const [female,sex] of [[true,'female'],[false,'male']])assert.deepEqual(nativeAffinityLitterNeeds(null,kind,female,kind,female),{pair:[],sex:chain(sex),tabs:[kind]},kind+' '+sex);
 }
 // Every pair of two kinds, in either order: allowed with every rule ticked; with every rule off it needs its litter
 // and the rules before it, the courtship too for the four pairs that court only through their rule.
 const all=nativeAffinityRules({...Object.fromEntries(NATIVE_BEHAVIOR_SPECIES.map(kind=>[kind,NATIVE_AFFINITY_RULES.filter(rule=>!rule.kinds).map(rule=>rule.name)])),pairs:NATIVE_AFFINITY_RULES.filter(rule=>rule.kinds).map(rule=>rule.name)});
 for(const [a,b,pair] of [['dogz','catz',court('dogzCatz')],['dogz','pigz',litter('dogzPigz')],['dogz','bunnyz',court('dogzBunnyz')],['catz','pigz',court('catzPigz')],['catz','bunnyz',litter('catzBunnyz')],['pigz','bunnyz',court('pigzBunnyz')]])
  for(const [x,y] of [[a,b],[b,a]]){
   for(const female of [true,false])assert.equal(nativeAffinityLitterNeeds(all,x,female,y,!female),null,x+' '+y);
   assert.deepEqual(nativeAffinityLitterNeeds(null,x,true,y,false),{pair,sex:[],tabs:[]},x+' '+y+' with every rule off');
  }
 // Two of one sex and two kinds: both chains, the sex's on the tabs that lack it, in the tabs' order.
 assert.deepEqual(nativeAffinityLitterNeeds(null,'pigz',true,'dogz',true),{pair:litter('dogzPigz'),sex:chain('female'),tabs:['dogz','pigz']});
 assert.deepEqual(nativeAffinityLitterNeeds(null,'bunnyz',false,'pigz',false),{pair:court('pigzBunnyz'),sex:chain('male'),tabs:['pigz','bunnyz']});
 assert.deepEqual(nativeAffinityLitterNeeds(nativeAffinityRules({bunnyz:chain('male'),catz:['maleCourtship'],pairs:litter('catzBunnyz')}),'bunnyz',false,'catz',false),{pair:[],sex:['maleMateScene','maleLitter'],tabs:['catz']});
 // A rule ticked while the rule it needs is not is not in effect, so its chain is asked for whole; what is in effect
 // is not asked for.
 assert.deepEqual(nativeAffinityLitterNeeds(nativeAffinityRules({pairs:['dogzPigzLitter']}),'dogz',true,'pigz',false),{pair:litter('dogzPigz'),sex:[],tabs:[]});
 assert.deepEqual(nativeAffinityLitterNeeds(nativeAffinityRules({pairs:['dogzCatzMateScene','dogzCatzLitter']}),'catz',true,'dogz',false),{pair:court('dogzCatz'),sex:[],tabs:[]});
 assert.deepEqual(nativeAffinityLitterNeeds(nativeAffinityRules({pairs:['dogzCatzCourtship']}),'catz',true,'dogz',false),{pair:litter('dogzCatz'),sex:[],tabs:[]});
});

test('the rules are kept in the Behavior Options record only while one is ticked, read back, validated and told to the game',()=>{
 const values=new Map(),storage={getItem:key=>values.get(key)??null,setItem:(key,value)=>values.set(key,String(value))},settings=createBrowserBehaviorSettings({storage}),heard=[];settings.subscribe(()=>heard.push(settings.affinity()));
 assert.deepEqual(settings.affinity(),NONE);assert.deepEqual(settings.snapshot(),{off:{dogz:[],catz:[],pigz:[],bunnyz:[],horsez:[]}},'the snapshot is the goals\' alone, as before');
 settings.apply({off:{},affinity:{catz:['femaleCourtship'],pairs:['dogzCatzCourtship']}});
 assert.deepEqual(JSON.parse(values.get(BROWSER_BEHAVIOR_OPTIONS_KEY)),{version:1,off:{dogz:[],catz:[],pigz:[],bunnyz:[],horsez:[]},affinity:{...NONE,catz:['femaleCourtship'],pairs:['dogzCatzCourtship']}});assert.equal(heard.length,1);
 // A value without affinity leaves the rules as they are; the same choice again writes and tells nothing.
 settings.apply({off:{catz:[20015]}});assert.deepEqual(settings.affinity().catz,['femaleCourtship']);assert.equal(heard.length,2);
 settings.apply({off:{catz:[20015]},affinity:settings.affinity()});assert.equal(heard.length,2);
 assert.deepEqual(createBrowserBehaviorSettings({storage}).affinity(),settings.affinity(),'read back by the next game');
 settings.affinity().catz.push('maleLitter');assert.deepEqual(settings.affinity().catz,['femaleCourtship'],'a copy');
 // Every rule unticked: the record is the goals' alone again.
 settings.apply({off:{catz:[20015]},affinity:NONE});assert.deepEqual(JSON.parse(values.get(BROWSER_BEHAVIOR_OPTIONS_KEY)),{version:1,off:{dogz:[],catz:[20015],pigz:[],bunnyz:[],horsez:[]}});
 for(const bad of [{off:{},affinity:null},{off:{},affinity:7},{off:{},affinity:{catz:'femaleCourtship'}},{off:{},affinity:{pairs:[1]}}])assert.throws(()=>settings.apply(bad),/Invalid behavior options/);
 // A record written before the rules, and one with unknown names, read as valid choices.
 values.set(BROWSER_BEHAVIOR_OPTIONS_KEY,JSON.stringify({version:1,off:{catz:[20015]}}));assert.deepEqual(createBrowserBehaviorSettings({storage}).affinity(),NONE);
 values.set(BROWSER_BEHAVIOR_OPTIONS_KEY,JSON.stringify({version:1,off:{},affinity:{catz:['nope','courtshipLasts'],pairs:['femaleCourtship']}}));assert.deepEqual(createBrowserBehaviorSettings({storage}).affinity(),{...NONE,catz:['courtshipLasts']});
});
