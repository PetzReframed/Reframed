import {NATIVE_BEHAVIOR_SPECIES,NATIVE_AFFINITY_GOALS,nativeBehaviorSpecies} from './native-behavior-options.js';
import {NATIVE_DEFAULT_GOAL_LIBRARY_ID} from './native-goals.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {randomSample} from './goal-selection.js';
// Behavior Options > Affinity Goals (port addition, petz/pets/affinity.md): the rules that lift what the original always
// enforces about two pets: the courtship step and the decay of Pet+59c 52a630, the Mate goal 543020, Plan 52 55f9f0 and
// PetSprite::Mate 57f1b0, and the base pair the first meeting 575400 draws, which nothing else writes. Every rule is
// off to begin with. With every rule off world.nativeAffinityRules is null, and each change point reads that one
// property and takes the original path: no call, no write and no random draw of its own.
// A rule of one kind's tab is that kind's own setting (the kind's list); a rule between two kinds is one setting shown
// on both kinds' tabs (pairs), listed by pair: its courtship, its Mate scene, its litter. A rule whose needed rule is
// not in effect keeps its tick but is not in effect.
// A rule about two pets is in effect when both pets' kinds have it, a rule about one pet (raisingYoung,
// pregnantCourtship, enemiesBecomeFriends, friendsFallOut) when that pet's kind has it.
// A dog and a pig, or a cat and a bunny, court and reach the Mate scene in the original, so their pair starts at the
// scene; the four other pairs court only through their courtship rule. Every pair's litter rule gives a litter of the
// carrier's kind (native-pet-mating.js). Mixed looks is one setting for every pair, shown on all four tabs: it needs
// any pair's litter rule (its needs are a list, any of which will do) and mixes the looks of a litter of two kinds
// (native-affinity-looks.js).
const D='dogz',C='catz',P='pigz',B='bunnyz',H='horsez';
export const NATIVE_AFFINITY_RULES=Object.freeze([
 ['femaleCourtship','sameSex'],['maleCourtship','sameSex'],
 ['femaleMateScene','sameSex','femaleCourtship'],['maleMateScene','sameSex','maleCourtship'],
 ['femaleLitter','sameSex','femaleMateScene'],['maleLitter','sameSex','maleMateScene'],
 ['dogzCatzCourtship','acrossKinds',null,[D,C]],['dogzCatzMateScene','acrossKinds','dogzCatzCourtship',[D,C]],['dogzCatzLitter','acrossKinds','dogzCatzMateScene',[D,C]],
 ['dogzPigzMateScene','acrossKinds',null,[D,P]],['dogzPigzLitter','acrossKinds','dogzPigzMateScene',[D,P]],
 ['dogzBunnyzCourtship','acrossKinds',null,[D,B]],['dogzBunnyzMateScene','acrossKinds','dogzBunnyzCourtship',[D,B]],['dogzBunnyzLitter','acrossKinds','dogzBunnyzMateScene',[D,B]],
 ['catzPigzCourtship','acrossKinds',null,[C,P]],['catzPigzMateScene','acrossKinds','catzPigzCourtship',[C,P]],['catzPigzLitter','acrossKinds','catzPigzMateScene',[C,P]],
 ['catzBunnyzMateScene','acrossKinds',null,[C,B]],['catzBunnyzLitter','acrossKinds','catzBunnyzMateScene',[C,B]],
 ['pigzBunnyzCourtship','acrossKinds',null,[P,B]],['pigzBunnyzMateScene','acrossKinds','pigzBunnyzCourtship',[P,B]],['pigzBunnyzLitter','acrossKinds','pigzBunnyzMateScene',[P,B]],
 ['mixedLooks','acrossKinds',['dogzCatzLitter','dogzPigzLitter','dogzBunnyzLitter','catzPigzLitter','catzBunnyzLitter','pigzBunnyzLitter'],[D,C,P,B,H]],
 ['raisingYoung','ageFamily'],['pregnantCourtship','ageFamily'],['multiFatherLitter','ageFamily','pregnantCourtship'],
 ['enemiesBecomeFriends','overTime'],['friendsFallOut','overTime'],['courtshipLasts','overTime'],
].map(([name,group,needs=null,kinds=null])=>Object.freeze({name,group,needs:Array.isArray(needs)?Object.freeze(needs):needs,kinds:kinds&&Object.freeze(kinds),port:true}))); //port: only this port has the rule (Behavior Options marks it "(Reframed)")
const RULES=new Map(NATIVE_AFFINITY_RULES.map(rule=>[rule.name,rule]));
// A tab's lines, in the catalog's order: every rule of one kind, and the rules between this kind and another.
export const nativeAffinityRulesOf=species=>NATIVE_AFFINITY_RULES.filter(rule=>rule.kinds===null||rule.kinds.includes(species));
// A stored or requested choice made valid: {dogz:[names],catz:[],pigz:[],bunnyz:[],pairs:[names]}, each list in the
// catalog's order; a name that is not a rule of its list is dropped.
const ticked=(names,pairs)=>{const asked=new Set(Array.isArray(names)?names:[]);return NATIVE_AFFINITY_RULES.filter(rule=>(rule.kinds!==null)===pairs&&asked.has(rule.name)).map(rule=>rule.name);};
export function normalizeNativeAffinity(value){
 return{...Object.fromEntries(NATIVE_BEHAVIOR_SPECIES.map(species=>[species,ticked(value?.[species],false)])),pairs:ticked(value?.pairs,true)};
}
// world.nativeAffinityRules for a choice: null when no rule is in effect, else each kind's rules in effect and the
// rules between kinds in effect. A rule whose needs are a list is in effect with any one of them.
export function nativeAffinityRules(value){
 const choice=normalizeNativeAffinity(value),kinds={};let any=false;
 const effective=(names)=>{const own=new Set(names),on=name=>{const needs=RULES.get(name).needs;return own.has(name)&&(needs===null||(Array.isArray(needs)?needs.some(on):on(needs)));};return new Set(names.filter(on));};
 for(const species of NATIVE_BEHAVIOR_SPECIES){kinds[species]=effective(choice[species]);if(kinds[species].size)any=true;}
 const pairs=effective(choice.pairs);if(pairs.size)any=true;
 return any?Object.freeze({kinds:Object.freeze(kinds),pairs}):null;
}
// Port deviation kept from the courtship and mating code: a sex byte that is not 0 is a female
// (petz/pets/bugs/original/sex-byte-other-than-0-or-1-pairs-with-both-sexes.md).
const female=pet=>(Number(pet.execution.field4b64.flag5bbb0)&255)!==0;
// A rule of one kind's tab in effect for that kind (one of NATIVE_BEHAVIOR_SPECIES, or null for none), and for a pet.
const kindHas=(rules,kind,name)=>rules!==null&&kind!==null&&rules.kinds[kind].has(name);
const onFor=(rules,name,pet)=>kindHas(rules,nativeBehaviorSpecies(pet),name);
const both=(rules,name,a,b)=>onFor(rules,name,a)&&onFor(rules,name,b);
// A rule between two kinds, for two kinds (its tabs in either order).
export function nativeAffinityPairRule(rules,name,kindA,kindB){const rule=RULES.get(name);return rules!==null&&rules.pairs.has(name)&&kindA!==kindB&&rule.kinds.includes(kindA)&&rule.kinds.includes(kindB);}
const pairOn=(rules,name,a,b)=>nativeAffinityPairRule(rules,name,nativeBehaviorSpecies(a),nativeBehaviorSpecies(b));
// 52a630, the courtship step's "of the other sex": two females, or two males, whose kinds have the rule.
export function nativeAffinityCourtsSameSex(rules,a,b){const sex=female(a);return sex===female(b)&&both(rules,sex?'femaleCourtship':'maleCourtship',a,b);}
// 52a630's "of one species" (the species value +18c(1)): the pairs of kinds whose values differ, which the original
// never lets court. A dog and a pig, or a cat and a bunny, share the value and court already.
const COURTSHIPS=['dogzCatzCourtship','dogzBunnyzCourtship','catzPigzCourtship','pigzBunnyzCourtship'];
export const nativeAffinityCourtsAcross=(rules,a,b)=>COURTSHIPS.some(name=>pairOn(rules,name,a,b));
// The pairs' Mate scene rules, and their litter rules.
const MATE_SCENES=['dogzCatzMateScene','dogzPigzMateScene','dogzBunnyzMateScene','catzPigzMateScene','catzBunnyzMateScene','pigzBunnyzMateScene'];
const LITTERS=['dogzCatzLitter','dogzPigzLitter','dogzBunnyzLitter','catzPigzLitter','catzBunnyzLitter','pigzBunnyzLitter'];
// GoalMate::Filter 543020, applied whatever the rules (rules is null when none is in effect): two pets of one sex never
// choose Mate unless their kinds have that sex's Mate scene rule, and two pets of kinds that court only through a rule
// above (dog and cat, dog and bunny, cat and pig, pig and bunny) choose it only under their pair's Mate scene rule.
// Neither pair reaches the last courtship stage with every rule off, except through a pet file changed outside the
// game.
const COURT_ONLY=[[D,C],[D,B],[C,P],[P,B]];
export function nativeAffinityMateSceneRefused(rules,a,b){
 const sex=female(a);if(sex===female(b)&&!(rules!==null&&both(rules,sex?'femaleMateScene':'maleMateScene',a,b)))return true;
 const kindA=nativeBehaviorSpecies(a),kindB=nativeBehaviorSpecies(b);
 return kindA!==null&&kindB!==null&&COURT_ONLY.some(([x,y])=>kindA===x&&kindB===y||kindA===y&&kindB===x)&&!(rules!==null&&nativeAffinityCrossMateScene(rules,a,b));
}
// Plan 52 phase 0 (55f9f0): a pet that is neither a cat nor a dog (a pig or a bunny) may start the Mate scene with a pet
// of another kind under the pair's Mate scene rule, as a dog or a cat already starts the scene of a dog and a pig, or
// of a cat and a bunny.
export const nativeAffinityCrossMateScene=(rules,a,b)=>MATE_SCENES.some(name=>pairOn(rules,name,a,b));
// PetSprite::Mate 57f1b0: two pets of two kinds may conceive under their pair's litter rule, whichever starts the
// scene and whatever their species values, while each pig or bunny of the pair has its animal on (which Mate asks).
// Their litter takes the carrier's kind (native-pet-mating.js).
export const nativeAffinityCrossLitter=(rules,a,b)=>LITTERS.some(name=>pairOn(rules,name,a,b));
// Such a litter's genes from the carrier besides its LnZ genes (chromosome 2), on both sides: of chromosomes 0 (sprite)
// and 1 (behavior), the genes whose start PetSprite::ConstructGenome 4bed10 sets by the species value +18c(1)
// (native-genome-startup.js createBody), every other gene of the two starting alike in every pet:
// - sprite 7, the bits it may hold: mostly 1, 7 and 11 for the dog kind, 0, 2, 3, 4 and 7 for the cat kind;
// - sprite 19 and 20, a range by kind (19: 50 to 100 for the dog kind and 0 to 25 for the cat kind, mostly; 20: 0 for
//   the cat kind);
// - sprite 24, 27 and 31, 80 to 100 for the cat kind and 0 to 20 for the dog kind;
// - sprite 32 and 36, 0 or 100 at different odds by kind;
// - sprite 38, a bit: bit 6 is the cat kind's alone;
// - behavior 9 (Finickiness), 0 to 20 for the cat kind and 0 for the dog kind (a dog's cursor affection reads it);
// - behavior 16 (Dogginess), 100 for the dog kind and mostly 0 for the cat kind.
// A sprite gene is the pet's liking for the adjective of that index in the sprites it meets (the attitudes the
// personality compares, native-personality-goal-scoring.js), a behavior gene a trait read through MapTraitToRange 0x410;
// neither reader changes a gene's meaning by the pet's kind. So the litter has its own kind's start for these genes,
// and every other value is one of a start both kinds share (0 to 100, or -1 for none): no value is clamped.
export const NATIVE_AFFINITY_CARRIER_GENES=Object.freeze([Object.freeze([0,Object.freeze([7,19,20,24,27,31,32,36,38])]),Object.freeze([1,Object.freeze([9,16])])]);
// Rule mixedLooks, in effect while any pair's litter rule is (its needs): a litter of two kinds under its pair's litter
// rule takes after both parents in its looks, and a look kept in a genome shows in the young of any litter.
export const nativeAffinityMixedLooksOn=rules=>rules!==null&&rules.pairs.has('mixedLooks');
// With it, of the carrier's chromosome 2 only the genes that choose a breed are taken as above, those 476b30 gives a
// breed range (native-lnz-appearance-selection.js getRange): 1, 3 to 11, 21 and 22. So BodyDef 4c8260 still gathers the
// carrier's family breeds only, and the other parent keeps his values on his side: gene 2 (size), 12 (eye colour), 13
// (eyelid colour), 14 to 18 (coat hues), 19 and 20 (spots), 23 (leg length) and 24 (body length), each within the
// range its reader keeps it in, and gene 0, which nothing reads (native-affinity-looks.js keeps a look there).
export const NATIVE_AFFINITY_MIXED_LOOKS_GENES=Object.freeze([...NATIVE_AFFINITY_CARRIER_GENES,Object.freeze([2,Object.freeze([1,3,4,5,6,7,8,9,10,11,21,22])])]);
// Mixed looks with the litter rule of a dog and a pig in effect: part mixing for that pair. A dog and the Pig share the
// dog's skeleton, ball numbers, animations and body categories, so MixTraits 4899c0 can take each part from either
// parent's breeds. The carrier gives the other parent's gamete only the genes 4bed10 starts by kind (chromosomes 0 and
// 1, as above), and his chromosome 2 stays his, breeds and values, so BodyDef 4c8260 gathers both kinds' breeds. The
// young's own breed is still of its carrier's kind (native-lnz-appearance-descriptor.js), and a genome with both kinds'
// breeds gives a litter of one kind's breeds otherwise (native-pet-mating.js keepCarrierKind).
export const nativeAffinityPartMixingOn=rules=>nativeAffinityMixedLooksOn(rules)&&rules.pairs.has('dogzPigzLitter');
export const nativeAffinityPartMixing=(rules,a,b)=>nativeAffinityPartMixingOn(rules)&&nativeAffinityPairRule(rules,'dogzPigzLitter',nativeBehaviorSpecies(a),nativeBehaviorSpecies(b));
export const NATIVE_AFFINITY_PART_MIXING_GENES=Object.freeze([...NATIVE_AFFINITY_CARRIER_GENES,Object.freeze([2,Object.freeze([])])]);
// PetSprite::Mate 57f1b0: two females, or two males, whose kinds have the litter rule may conceive.
export function nativeAffinitySameSexLitter(rules,a,b){const sex=female(a);return sex===female(b)&&both(rules,sex?'femaleLitter':'maleLitter',a,b);}
// A rule and the rules it needs, in their order (courtship, mating, litter).
const chain=name=>{const needs=RULES.get(name).needs;return needs===null?[name]:[...chain(needs),name];};
const ORDER=new Map(NATIVE_AFFINITY_RULES.map((rule,i)=>[rule.name,i]));
// Tools > Breed (browser-breed-tool.js), which asks before it has sprites: what a litter of two pets of these kinds
// (NATIVE_BEHAVIOR_SPECIES) and sexes needs of the rules in effect, by the same rules Mate asks of its pets above.
// null: allowed, as a female and a male of one kind always are. Otherwise the rules not yet in effect, {pair, sex,
// tabs}: pair, the two kinds' litter rule and the rules it needs (every two kinds have one, LITTERS); sex, that sex's
// chain (courtship, mating, litter) as a tab of the two kinds lacks it; tabs, those kinds. Each list is in the
// catalog's order.
export function nativeAffinityLitterNeeds(rules,kindA,femaleA,kindB,femaleB){
 const litter=kindA===kindB?null:LITTERS.find(name=>RULES.get(name).kinds.includes(kindA)&&RULES.get(name).kinds.includes(kindB));
 const pair=litter===null?[]:chain(litter).filter(name=>!nativeAffinityPairRule(rules,name,kindA,kindB)),sex=new Set(),tabs=[];
 if(femaleA===femaleB)for(const kind of NATIVE_BEHAVIOR_SPECIES.filter(kind=>kind===kindA||kind===kindB)){
  const lacking=chain(femaleA?'femaleLitter':'maleLitter').filter(name=>!kindHas(rules,kind,name));
  if(lacking.length){tabs.push(kind);for(const name of lacking)sex.add(name);}
 }
 return pair.length||sex.size?{pair,sex:[...sex].sort((x,y)=>ORDER.get(x)-ORDER.get(y)),tabs}:null;
}
// 52a630's Pet+594 (either pet pregnant, PetzInfo +5bb90, or keeping a dependent child, +4900 not -1) as its parts:
// each pet's part is lifted by its own kind's rule. True while a part that is not lifted remains.
export function nativeAffinityFamilyBlocks(rules,a,b){
 const blocks=pet=>{const s=pet.execution,unborn=s.field4b64.field5bb90,pregnant=unborn!==null&&unborn!==0&&unborn!==undefined,young=(s.field4900&65535)!==65535;
  return pregnant&&!onFor(rules,'pregnantCourtship',pet)||young&&!onFor(rules,'raisingYoung',pet);};
 return blocks(a)||blocks(b);
}
// GoalMate::Filter 543020 and PetSprite::Mate 57f1b0: a pregnant female whose litter has fewer than four unborn young
// may mate with a different male and add his young to the same litter while Multi-Father Litters is in effect for her kind.
export function nativeAffinityMultiFatherOn(rules,mother){return onFor(rules,'multiFatherLitter',mother);}
export function nativeAffinityMultiFatherCandidate(rules,mother,father,hasSire=null){
 if(!onFor(rules,'multiFatherLitter',mother)||!female(mother)||female(father))return false;
 const m=mother.execution,f=father.execution,unborn=m.field4b64?.field5bb90,count=m.field4b64?.field5bb8c,fatherUnborn=f.field4b64?.field5bb90;
 if(unborn===null||unborn===0||unborn===undefined||!Number.isInteger(count)||count<1||count>=4)return false;
 if((m.field4900&65535)!==65535||![0,-1].includes(m.field4bd0??0))return false;
 if(fatherUnborn!==null&&fatherUnborn!==0&&fatherUnborn!==undefined||(f.field4900&65535)!==65535)return false;
 return !(typeof hasSire==='function'&&hasSire(mother,father));
}
// 52a630 mode 0, the decay.
export const nativeAffinityCourtshipLasts=(rules,a,b)=>both(rules,'courtshipLasts',a,b);
// Rules enemiesBecomeFriends and friendsFallOut. When a pet's goal with a partner has done what it is for, the pet's
// own base type for that partner (+16 of the row of its AssociationMatrix +5bb7c for the partner's GUID, the pair the
// first meeting drew; the row's layout and the temporary pair are untouched) may move one step, on one draw of the
// game's random stream: up after a paired goal of friends (every Pet+804 goal but Deal With Enemy, and Groom Buddy),
// with 10 in 100; down after a fight (Cat Fight, Wrestle Pet, Nip At Pet), with 25 in 100. Never past enemy (0) or
// buddy (2), and no draw when there is no step to take.
const GROOM_BUDDY=NATIVE_AFFINITY_GOALS.find(goal=>goal.name==='groomBuddy').id;
export const NATIVE_AFFINITY_FRIENDLY_GOALS=Object.freeze([20003,20007,20035,20041,20046,20051,20055,20086,20091,GROOM_BUDDY]);
export const NATIVE_AFFINITY_FIGHT_GOALS=Object.freeze([20012,20066,20108]);
const FRIENDLY=new Set(NATIVE_AFFINITY_FRIENDLY_GOALS),FIGHTS=new Set(NATIVE_AFFINITY_FIGHT_GOALS);
function baseRow(pet,partner){
 const matrix=pet.execution.field4b64?.field5bb7c,heap=matrix===null||matrix===0||matrix===undefined?null:nativeRuntimeMemoryFor(matrix);if(!heap)return null;
 const bytes=heap.bytes(matrix),view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength),count=view.getInt32(64,true),rows=heap.readPointer(matrix,60),guid=nativeRuntimeMemoryFor(partner)?.bytes(partner,0x39b4,16);
 if(count<=0||rows===null||rows===0||!guid)return null;
 for(let i=0;i<count;i++){const row=heap.bytes(rows,i*36,36);if(row.subarray(0,16).every((b,n)=>b===guid[n])){const data=new DataView(row.buffer,row.byteOffset,36);return{get:()=>data.getInt32(16,true),set:value=>data.setInt32(16,value,true)};}}
 return null;
}
export function nativeAffinityAfterGoal(world,pet,token){
 const rules=world.nativeAffinityRules??null;if(rules===null)return;
 const id=token.field4,descriptor=Number.isInteger(id)&&id>=0&&id<world.global66b0c4?world.global66b0c0[id]:null;
 if(descriptor===null||descriptor===undefined||descriptor.field24!==NATIVE_DEFAULT_GOAL_LIBRARY_ID)return;
 const code=descriptor.field28&0xffff,up=FRIENDLY.has(code);if(!up&&!FIGHTS.has(code))return;
 if(!onFor(rules,up?'enemiesBecomeFriends':'friendsFallOut',pet))return;
 const partner=token.field24;if(partner===null||partner===0||partner===undefined||partner===pet||!partner.execution)return;
 const row=baseRow(pet,partner);if(row===null)return;
 const type=row.get();if(up?type>=2:type<=0)return;
 if(typeof world.nextRandom!=='function')throw Error('Native Affinity rules require nextRandom.');
 if((randomSample(()=>world.nextRandom())>>2)%100<(up?10:25))row.set(up?type+1:type-1);
}
