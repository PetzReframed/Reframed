import {nativeSpecialBreedBehavior} from './native-special-breed-initialization.js';
import {createNativeSpecialBreedBehavior} from './native-special-breed-behavior.js';
import {nativePigBunnyBreed} from './native-pigs-bunnies.js';
import {createNativeSnowSceneRunAndSlide,nativeSnowRunAndSlideKind} from './native-snow-scene-run-and-slide.js';
import {createNativeLegacyDogbedBehavior} from './native-legacy-dogbed-behavior.js';
import {nativeDogbedBehaviorKind} from './native-legacy-dogbed-registration.js';
import {createNativeLegacySkateboardBehavior} from './native-legacy-skateboard-behavior.js';
import {nativeSkateboardBehaviorKind} from './native-legacy-skateboard-registration.js';
import {createNativeSledBehavior} from './native-sled-behavior.js';
import {nativeSledBehaviorKind} from './native-sled-behavior-registration.js';
import {createNativeSnowSceneWatchSnowman,isNativeSnowSceneWatchSnowmanTable} from './native-snow-scene-watch-snowman.js';
import {createNativeSnowballGoal,isNativeSnowballGoalTable} from './native-snowball-goal.js';
import {createNativeSnowSceneActCold,isNativeSnowSceneActColdTable} from './native-snow-scene-act-cold.js';
import {isNativeUtilitySpriteSubclass} from './native-utility-sprite-tables.js';
import {isNativeAlpoSpriteTable} from './native-alpo-sprite-tables.js';
import {NATIVE_CURSOR_TABLES} from './native-cursor-construction.js';
import {NATIVE_MOUSE_SPRITE_TABLES} from './native-mouse-sprite-construction.js';
import {isNativeEnchantedBoxBehaviorTable} from './native-enchanted-box-behavior-registration.js';
import {createNativeEnchantedBoxGoalFilter} from './native-enchanted-box-goal-filter.js';
import {createNativePlushBehavior,isNativePlushBehaviorTable} from './native-plush-behavior.js';
import {createNativeMusicBoxBehavior,isNativeMusicBoxBehaviorTable} from './native-music-box-behavior.js';
import {createNativeFamilyRoomWatchFireFilter} from './native-family-room-watch-fire-filter.js';
import {isNativeFamilyRoomBehaviorTable} from './native-family-room-behavior-registration.js';
import {createNativeGoalWatchFilter} from './native-goal-watch-filter.js';
import {createNativeGoalWatchCloudsFilter} from './native-goal-watch-clouds-filter.js';
import {createNativeGoalTugFilter} from './native-goal-tug-filter.js';
import {createNativeGoalTossFilter} from './native-goal-toss-filter.js';
import {createNativeGoalSwitchFilter} from './native-goal-switch-filter.js';
import {createNativeGoalSunFilter} from './native-goal-sun-filter.js';
import {createNativeGoalSuckleFilter} from './native-goal-suckle-filter.js';
import {createNativeGoalStealFilter} from './native-goal-steal-filter.js';
import {createNativeGoalSprayFilter} from './native-goal-spray-filter.js';
import {createNativeGoalStalkFilter} from './native-goal-stalk-filter.js';
import {createNativeGoalSniffFilter} from './native-goal-sniff-filter.js';
import {createNativeGoalSnubFilter} from './native-goal-snub-filter.js';
import {createNativeGoalSinkDrinkFilter} from './native-goal-sink-drink-filter.js';
import {createNativeGoalSleepFilter} from './native-goal-sleep-filter.js';
import {createNativeGoalSharpenFilter} from './native-goal-sharpen-filter.js';
import {createNativeGoalRunawayFilter} from './native-goal-runaway-filter.js';
import {createNativeGoalRideFilter} from './native-goal-ride-filter.js';
import {createNativeGoalRollFilter} from './native-goal-roll-filter.js';
import {createNativeGoalRunAroundFilter} from './native-goal-run-around-filter.js';
import {createNativeGoalPutToBedFilter} from './native-goal-put-to-bed-filter.js';
import {isNativeBreedVtable,getNativeBreedVtableEvidence} from './native-breed-startup-values.js';
import {nativeRuntimeMemoryFor,nativeByteDataView} from '../shared/native-runtime-memory.js';
import {createNativePetGoalPause} from './native-pet-goal-pause.js';
import {createNativePetLocomotionVirtuals} from './native-pet-locomotion-virtuals.js';
import {createNativePetGoalSocialFilter} from './native-pet-goal-social-filter.js';
import {createNativeGoalCursorAffectionFilter} from './native-goal-cursor-affection-filter.js';
import {createNativeGoalLedgeFilter} from './native-goal-ledge-filter.js';
import {createNativeGoalBuryFilter} from './native-goal-bury-filter.js';
import {createNativeGoalCatnapFilter} from './native-goal-catnap-filter.js';
import {createNativeGoalChaseFilter} from './native-goal-chase-filter.js';
import {createNativeGoalChewFilter} from './native-goal-chew-filter.js';
import {createNativeGoalClimbFilter} from './native-goal-climb-filter.js';
import {createNativeGoalDefendToyFilter} from './native-goal-defend-toy-filter.js';
import {createNativeGoalDigUpFilter} from './native-goal-dig-up-filter.js';
import {createNativeGoalEatFilter} from './native-goal-eat-filter.js';
import {createNativeGoalFierceInfantFilter} from './native-goal-fierce-infant-filter.js';
import {createNativeGoalFollowFilter} from './native-goal-follow-filter.js';
import {createNativeGoalGiftFilter} from './native-goal-gift-filter.js';
import {createNativeGoalGravityFilter} from './native-goal-gravity-filter.js';
import {createNativeGoalGroomFilter} from './native-goal-groom-filter.js';
import {createNativeGoalGroomCapturedFilter} from './native-goal-groom-captured-filter.js';
import {createNativeGoalHoardFilter} from './native-goal-hoard-filter.js';
import {createNativeGoalHairballFilter} from './native-goal-hairball-filter.js';
import {createNativeGoalIdleFilter} from './native-goal-idle-filter.js';
import {createNativeGoalBasketFilter} from './native-goal-basket-filter.js';
import {createNativeGoalLureMouseFilter} from './native-goal-lure-mouse-filter.js';
import {createNativeGoalHoopFilter} from './native-goal-hoop-filter.js';
import {createNativeGoalMarkTerritoryFilter} from './native-goal-mark-territory-filter.js';
import {createNativeGoalMotheringFilter} from './native-goal-mothering-filter.js';
import {createNativeGoalNaughtyFilter} from './native-goal-naughty-filter.js';
import {createNativeGoalNestingFilter} from './native-goal-nesting-filter.js';
import {createNativeGoalNewbornFilter} from './native-goal-newborn-filter.js';
import {createNativeGoalNurseFilter} from './native-goal-nurse-filter.js';
import {createNativeGoalPlayFetchFilter} from './native-goal-play-fetch-filter.js';
import {createNativeGoalPlaySpriteFilter} from './native-goal-play-sprite-filter.js';
import {createNativeGoalPropUsedFilter} from './native-goal-prop-used-filter.js';
import {createNativeGoalPushWithNoseFilter} from './native-goal-push-with-nose-filter.js';
import {createNativeBackYardBehavior,isNativeBackYardBehaviorTable} from './native-back-yard-behavior.js';
import {isNativeAffinityGoalTable,nativeAffinityGoalName,NATIVE_AFFINITY_GOAL_DEFINITIONS} from './native-affinity-goals.js';
import {isNativeHorseBreedTable} from './native-behavior-options.js';
import {nativeAffinityMateSceneRefused,nativeAffinityMultiFatherCandidate} from './native-affinity-rules.js';
import {pregnancyHasNativeUnbornSire} from './native-unborn-sire.js';
import {nativePetTokenArray} from './native-pet-manager-storage.js';

// Original descriptor+c wrappers around Pet+810. Store lists retain ordering
// around the live descriptor ID read; offsets address the40-byte local frame.
// Full bodies and every mapped slot are pinned in the source evidence test.
const socialFilters=new Map([
 [0x536640,{tables:[0x5be420,0x5be2cc],before:[[12,1],[28,1]],after:[[16,0],[32,0],[36,2]]}],
 [0x537040,{tables:[0x5be3f8,0x5be5ec],before:[[12,2],[28,2]],after:[[16,1],[32,3],[36,0]]}],
 [0x537950,{tables:[0x5be3d0],before:[[12,2],[28,2]],after:[[16,0],[32,0],[36,1]]}],
 [0x5386b0,{tables:[0x5be36c],childFirst:true,before:[],after:[]}],
 [0x53e480,{tables:[0x5be1f0],before:[[12,2],[28,2],[32,2]],after:[[16,1],[36,1]]}],
 [0x53f0a0,{tables:[0x5be498],before:[[16,0],[32,0]],after:[[12,-1],[28,-1],[36,1]]}],
 [0x540e10,{tables:[0x5be54c],before:[[16,0],[32,0]],after:[[12,1],[28,1],[36,1]]}],
 [0x542120,{tables:[0x5be5b0,0x5be600],before:[[12,2],[16,2],[28,2]],after:[[32,3],[36,0]]}],
 [0x543020,{tables:[0x5be63c],before:[[16,4],[32,4]],after:[[12,2],[28,2],[36,0]]}],
 [0x544a10,{tables:[0x5be6dc],before:[],after:[[16,0],[32,0],[36,0],[12,1],[28,2]]}],
 [0x549010,{tables:[0x5be344,0x5be308,0x5be81c,0x5be8d0],before:[[12,2],[28,2],[32,2]],after:[[16,1],[36,0]]}],
 [0x549c00,{tables:[0x5be2b8,0x5be844],childFirst:true,before:[],after:[[12,0],[16,0],[28,0],[32,0],[36,0]]}],
 [0x54a4a0,{tables:[0x5be86c],before:[[12,2],[16,2],[28,2],[32,2]],after:[[36,0]]}],
 [0x54b9a0,{tables:[0x5be4e8,0x5be8a8],before:[[12,2],[16,2],[28,2]],after:[[32,3],[36,1]]}],
 [0x551400,{tables:[0x5bea24],childFirst:true,before:[],after:[[12,0],[16,0],[28,1],[32,0],[36,0]]}],
]);
const socialTables=new Map([...socialFilters].flatMap(([body,row])=>row.tables.map(table=>[table,{body,...row}])));
// The Affinity goals' range (port addition): Bond With Buddy's 537950, type 2 at level 0 from each pet toward the
// other, with the adult rule of the goal each is modelled on (NATIVE_AFFINITY_GOAL_DEFINITIONS: 1, or 0 for Play Chase
// With Buddy, as Run Away Flirt). Made at first use: the definitions module is read at call time, not while modules load.
const AFFINITY_RANGES=new Map();
function affinityRange(name){
 let range=AFFINITY_RANGES.get(name);
 if(!range){range=Object.freeze({body:name,before:Object.freeze([[12,2],[28,2]]),after:Object.freeze([[16,0],[32,0],[36,NATIVE_AFFINITY_GOAL_DEFINITIONS[name].adultRule]])});AFFINITY_RANGES.set(name,range);}
 return range;
}
const isBasePetAddress=address=>address===0x5b7e28||address===0x5b88c0||address===0x5b92d8;
const candidateFiltersByWorld=new WeakMap();
// CharacterSprite -> PetSprite is a reference cast; foreign RTTI stays explicit.
// The nine-DWORD by-value configuration retains its four uninitialized DWORDs.
export function createNativeGoalCandidateFilters(world){
 if(world&&(typeof world==='object'||typeof world==='function')){
  const existing=candidateFiltersByWorld.get(world);
  if(existing)return existing;
 }
 const fail=name=>{throw Error(`Native goal candidate filters requires ${name}.`);};
 const call=(name,...args)=>{if(typeof world[name]!=='function')fail(name);const value=world[name].call(world,...args);if(value?.then)fail(`synchronous ${name}`);return value;};
 const known=table=>isNativeBreedVtable(table)||isBasePetAddress(table?.address);
 const low=value=>(Number(value)&255)!==0;
 let goalPause,locomotionVirtuals,socialFilter;
 let fCursorAffection,fLedge,fBury,fCatnap,fChase,fChew,fClimb,fDefendToy,fDigUp,fEat,fFierceInfant,fFollow,fGift;
 let fGravity,fGroom,fGroomCaptured,fHoard,fHairball,fIdle,fBasket,fLureMouse,fHoop,fMarkTerritory,fMothering;
 let fNaughty,fNesting,fNewborn,fNurse,fPlayFetch,fPlaySprite,fPropUsed,fPushWithNose,fPutToBed,fRide,fRoll;
 let fRunAround,fRunaway,fSharpen,fSinkDrink,fSleep,fSniff,fSnub,fSpray,fStalk,fSteal,fSuckle,fSun,fSwitch;
 let fToss,fTug,fWatchClouds,fWatch,fEnchantedBox,fPlush,fMusicBox,fWatchFire,fSnowball,fWatchSnowman;
 let fSnowRunSlide,fDogbed,fSkateboard,fSled,fActCold,fBackYard,fSpecialBreed;
 function child(actor,table,slot,...args){
  if(world.invokeNativeGoalCandidateOwnerVirtual!==undefined)return call('invokeNativeGoalCandidateOwnerVirtual',actor,table,slot,...args);
  // Empty UtilitySprite5bbe20 inherits IsCat/IsDog4b2670 (xor al,al;ret).
  if((table?.address===0x5bbe20||isNativeUtilitySpriteSubclass(table))&&(slot===0x14||slot===0x18))return 0;
  if(table===NATIVE_CURSOR_TABLES.root&&slot===0x14)return 0; //original4b2670 IsCat
  if(table===NATIVE_MOUSE_SPRITE_TABLES.root&&(slot===0x14||slot===0x18))return 0; //MouseSprite 5b7124 keeps 4b2670 at +14 and +18: a pet that knows a Mouse is asked its peer goals (5386b0) about it
  if(known(table)){
   if(slot===0x47c)return (goalPause??=createNativePetGoalPause(world)).child(actor,table,slot,...args);
   if(slot===0x480)return (locomotionVirtuals??=createNativePetLocomotionVirtuals(world)).invoke(actor,table,slot,...args);
   if(slot===0x18c)return (locomotionVirtuals??=createNativePetLocomotionVirtuals(world)).invoke(actor,table,slot,...args);
   if(slot===0x930)return actor.execution.flag3e14;
   if(slot===0x14||slot===0x18){
    if(isNativeHorseBreedTable(table))return 0;
    const evidence=getNativeBreedVtableEvidence(table);
    if(evidence)return evidence.kind==='bunny'||evidence.kind==='pig'?0:Number(evidence.name.endsWith('.cat')===(slot===0x14));
    if(table?.address===0x5b88c0||table?.address===0x5b92d8)return Number((table.address===0x5b88c0)===(slot===0x14));
   }
   if(slot===0x810)return (socialFilter??=createNativePetGoalSocialFilter(world)).invoke(actor,table,slot,...args);
  }
  // GoalCatFight::Filter 5386b0 asks the request's second target, any AlpoSprite, for +14. Every AlpoSprite class but
  // PetSprite, CatSprite, DogSprite and the Catz/Dogz breed classes keeps XSprite::GetIsCatz/GetIsDogz 4b2670 (xor al,al;ret)
  // at +14 and +18: 113 EXE classes directly, each Area, Toyz and Clothes class through import ordinals 4539 and 4550.
  // The Cursor 5b64c8 and the Mouse 5b7124 keep their identity routes above: a foreign object carrying their address still stops.
  if((slot===0x14||slot===0x18)&&!known(table)&&table?.address!==0x5b64c8&&table?.address!==0x5b7124&&isNativeAlpoSpriteTable(table)&&!/^(Catz|Dogz)\//.test(table.module?.container??''))return 0;
  if(world.invokeUnknownNativeGoalCandidateOwnerVirtual===undefined)fail(`invokeUnknownNativeGoalCandidateOwnerVirtual (slot0x${slot.toString(16)}, ${table?.module?.container??'EXE'}:${table?.rva!==undefined?'rva0x'+table.rva.toString(16):'0x'+Number(table?.address).toString(16)})`);
  return call('invokeUnknownNativeGoalCandidateOwnerVirtual',actor,table,slot,...args);
 }
 function social(descriptor,owner,mode,priority,priorityOut,first,second,v28,v2c,v30,extraParameters,definition){
  const heap=nativeRuntimeMemoryFor(descriptor)||nativeRuntimeMemoryFor(owner);if(!heap)fail('shared descriptor or owner storage');
  const input=call('getNativeGoalCandidateFilterStackBytes',40);if(!(input instanceof Uint8Array)||input.length!==40)fail('actual40-byte automatic storage');
  const raw=heap.registerStackStorage(input),data=nativeByteDataView(raw);
  const body=definition.body,affinity=typeof body==='string'?NATIVE_AFFINITY_GOAL_DEFINITIONS[body]??null:null;
  try{
   if(body===0x53f0a0&&(priority<24||priority>37)){heap.releaseStackStorage(raw);return 0;}
   const pet=known(owner?.execution?.field0)?owner:call('castNativeGoalCandidateOwnerToPet',owner,0,0x649510,0x6477a0,1);
   let allowInfant,allowChild,hasMarker;
   if(definition.childFirst){allowChild=descriptor.flag1b;allowInfant=descriptor.flag1a;data.setUint8(3,allowChild);data.setUint8(2,allowInfant);hasMarker=pet.execution.field4900!==-1;}
   else{allowInfant=descriptor.flag1a;allowChild=descriptor.flag1b;hasMarker=pet.execution.field4900!==-1;data.setUint8(3,allowChild);}
   let rejected=hasMarker&&!low(descriptor.flag19);
   if(!rejected&&low(child(pet,pet.execution.field0,0x47c))&&!low(allowInfant))rejected=true;
   if(!rejected&&low(child(pet,pet.execution.field0,0x480))&&!low(allowChild))rejected=true;
   if(rejected){heap.releaseStackStorage(raw);return 0;}
   // Affinity Goals (port addition, native-affinity-goals.js): two pets of the goal's kind, neither a visiting host
   // (Pet+930), and for Root Together a buddy that is rooting. These reads draw nothing.
   if(affinity){
    const peer=second.fieldc;if(peer===null||peer===0||peer===pet||!known(peer.execution?.field0)){heap.releaseStackStorage(raw);return 0;}
    if(low(child(pet,pet.execution.field0,0x930))||low(child(peer,peer.execution.field0,0x930))){heap.releaseStackStorage(raw);return 0;}
    if(!affinityKind(pet,affinity.partner)||!affinityKind(peer,affinity.partner)){heap.releaseStackStorage(raw);return 0;}
    if(affinity.rooting&&!affinityRooting(peer,descriptor)){heap.releaseStackStorage(raw);return 0;}
   }
   if(body===0x5386b0){
    if(!low(child(pet,pet.execution.field0,0x14))){heap.releaseStackStorage(raw);return 0;}
    const peer=second.fieldc;if(peer===null||peer===0||!low(child(peer,peer.execution.field0,0x14))){heap.releaseStackStorage(raw);return 0;}
   }
   if((body===0x5386b0||body===0x551400)&&priority>=24&&priority<=37){heap.releaseStackStorage(raw);return 0;}
   if(body===0x543020){
    const cursor='global66a338'in world?world.global66a338:call('getNativeCursorSprite4ba5a0'),rules=world.nativeAffinityRules??null,partner=second.fieldc,hasPeer=partner!==null&&partner!==0&&partner!==pet&&known(partner.execution?.field0),pregnant=pet.execution.field4b64.field5bb90!==null&&pet.execution.field4b64.field5bb90!==0;
    const hasSire=(m,f)=>pregnancyHasNativeUnbornSire(world,m.execution.field4b64,f);
    if(cursor.execution.field3cbc>12000||(pregnant&&!(rules!==null&&hasPeer&&nativeAffinityMultiFatherCandidate(rules,pet,partner,hasSire)))||pet.execution.field4900!==-1||low(child(pet,pet.execution.field0,0x930))){heap.releaseStackStorage(raw);return 0;}
    const v=slot=>child(pet,pet.execution.field0,slot),finish=result=>{heap.releaseStackStorage(raw);return result;};
    if(!low(v(0x14))&&!low(v(0x18))&&nativePigBunnyBreed(world,pet)===null&&!(world.nativeHorses!==false&&isNativeHorseBreedTable(pet.execution.field0)))return finish(0); //port switches: a pig, bunny or horse may seek a mate (native-pigs-bunnies.js, native-behavior-options.js)
    //Port addition (Affinity Goals, native-affinity-rules.js): two pets of one sex, or of two kinds that court only through a rule, never choose Mate unless their scene's rule is on; a male courting a pregnant partner chooses Mate only when Multi-Father Litters can add to her litter.
    if(hasPeer&&nativeAffinityMateSceneRefused(rules,pet,partner))return finish(0);
    if(rules!==null&&hasPeer&&partner.execution.field4b64?.field5bb90!==null&&partner.execution.field4b64?.field5bb90!==0&&partner.execution.field4b64?.field5bb90!==undefined&&!nativeAffinityMultiFatherCandidate(rules,partner,pet,hasSire))return finish(0);
   }
   if(body===0x544a10&&child(pet,pet.execution.field0,0x18c,1)!==1){heap.releaseStackStorage(raw);return 0;}
   const before=definition.before;
   for(let i=0;i<before.length;i++){const pair=before[i];data.setInt32(pair[0],pair[1],true);}
   if(body===0x5386b0){data.setInt32(12,0,true);data.setInt32(16,0,true);v28.field0=1;data.setInt32(28,0,true);data.setInt32(32,0,true);data.setInt32(36,0,true);}
   if(body===0x551400)v28.field0=1;
   const goalId=descriptor.field20,after=definition.after;
   for(let i=0;i<after.length;i++){const pair=after[i];data.setInt32(pair[0],pair[1],true);}
   const d4=data.getInt32(4,true),d8=data.getInt32(8,true),d12=data.getInt32(12,true),d16=data.getInt32(16,true),d20=data.getInt32(20,true),d24=data.getInt32(24,true),d28=data.getInt32(28,true),d32=data.getInt32(32,true),d36=data.getInt32(36,true);
   const result=extraParameters===null?
    child(pet,pet.execution.field0,0x810,goalId,owner,mode,priority,priorityOut,first,second,v28,v2c,v30,d4,d8,d12,d16,d20,d24,d28,d32,d36,-1):
    child(pet,pet.execution.field0,0x810,goalId,owner,...extraParameters,d4,d8,d12,d16,d20,d24,d28,d32,d36,-1);
   if(affinity&&affinity.priority!==null&&result)priorityOut.field0=affinity.priority;
   heap.releaseStackStorage(raw);
   return body===0x543020?Math.imul(result,20):affinity?Math.trunc(result/2)|0:result; //an Affinity goal weighs half of what Pet+810 gives
  }catch(error){if(Number.isInteger(error?.nativeCode))heap.releaseStackStorage(raw);throw error;}
 }
 // An Affinity goal's partner kind: a cat by IsCat (+14), a dog by IsDog (+18), which the Pig answers 0, a horse by
 // its breed table (Horsez/.horse), and a pig or a bunny by its breed module.
 const affinityKind=(pet,kind)=>kind==='cat'?low(child(pet,pet.execution.field0,0x14)):kind==='dog'?low(child(pet,pet.execution.field0,0x18)):kind==='horse'?isNativeHorseBreedTable(pet.execution.field0):getNativeBreedVtableEvidence(pet.execution.field0)?.kind===kind;
 // The buddy's current goal (slot 0 of its GoalManager) is the Pig module's GoalRooting (its registry index, +4be8 of
 // the pig) or this goal.
 function affinityRooting(peer,descriptor){const manager=peer.execution.field3d50;if(manager?.field0?.address!==0x5bf1ec)return false;const id=nativePetTokenArray(manager.field14,'goal')[0]?.field4;return Number.isInteger(id)&&id!==-1&&(id===peer.execution.field4be8||id===descriptor.field20);}
 function invoke(descriptor,table,slot,a0,a1,a2,a3,a4,a5,a6,a7,a8){
  if(slot===0xc){
   if(isNativeAffinityGoalTable(table))return social(descriptor,a0,a1,a2,a3,a4,a5,a6,a7,a8,arguments.length===12?null:Array.prototype.slice.call(arguments,4),affinityRange(nativeAffinityGoalName(table)));
   const address=table?.address;
   const socialDef=socialTables.get(address);
   if(socialDef!==undefined)return social(descriptor,a0,a1,a2,a3,a4,a5,a6,a7,a8,arguments.length===12?null:Array.prototype.slice.call(arguments,4),socialDef);
   let inst;
   if(address!==undefined){
    if(address===0x5be40c)inst=fCursorAffection??=createNativeGoalCursorAffectionFilter(world);
    else if(address===0x5be3e4)inst=fLedge??=createNativeGoalLedgeFilter(world);
    else if(address===0x5be394)inst=fBury??=createNativeGoalBuryFilter(world);
    else if(address===0x5be358)inst=fCatnap??=createNativeGoalCatnapFilter(world);
    else if(address===0x5be330)inst=fChase??=createNativeGoalChaseFilter(world);
    else if(address===0x5be31c)inst=fChew??=createNativeGoalChewFilter(world);
    else if(address===0x5be2f4)inst=fClimb??=createNativeGoalClimbFilter(world);
    else if(address===0x5be2a4)inst=fDefendToy??=createNativeGoalDefendToyFilter(world);
    else if(address===0x5be290)inst=fDigUp??=createNativeGoalDigUpFilter(world);
    else if(address===0x5be27c)inst=fEat??=createNativeGoalEatFilter(world);
    else if(address===0x5be22c)inst=fFierceInfant??=createNativeGoalFierceInfantFilter(world);
    else if(address===0x5be218)inst=fFollow??=createNativeGoalFollowFilter(world);
    else if(address===0x5be204)inst=fGift??=createNativeGoalGiftFilter(world);
    else if(address===0x5be470)inst=fGravity??=createNativeGoalGravityFilter(world);
    else if(address===0x5be4c0)inst=fGroom??=createNativeGoalGroomFilter(world);
    else if(address===0x5be4d4)inst=fGroomCaptured??=createNativeGoalGroomCapturedFilter(world);
    else if(address===0x5be510)inst=fHoard??=createNativeGoalHoardFilter(world);
    else if(address===0x5be4fc)inst=fHairball??=createNativeGoalHairballFilter(world);
    else if(address===0x5be538)inst=fIdle??=createNativeGoalIdleFilter(world);
    else if(address===0x5be560)inst=fBasket??=createNativeGoalBasketFilter(world);
    else if(address===0x5be614)inst=fLureMouse??=createNativeGoalLureMouseFilter(world);
    else if(address===0x5be59c)inst=fHoop??=createNativeGoalHoopFilter(world);
    else if(address===0x5be628)inst=fMarkTerritory??=createNativeGoalMarkTerritoryFilter(world);
    else if(address===0x5be664||address===0x5be678)inst=fMothering??=createNativeGoalMotheringFilter(world);
    else if(address===0x5be6a0)inst=fNaughty??=createNativeGoalNaughtyFilter(world);
    else if(address===0x5be6b4)inst=fNesting??=createNativeGoalNestingFilter(world);
    else if(address===0x5be6c8)inst=fNewborn??=createNativeGoalNewbornFilter(world);
    else if(address===0x5be704)inst=fNurse??=createNativeGoalNurseFilter(world);
    else if(address===0x5be740)inst=fPlayFetch??=createNativeGoalPlayFetchFilter(world);
    else if(address===0x5be754)inst=fPlaySprite??=createNativeGoalPlaySpriteFilter(world);
    else if(address===0x5be77c)inst=fPropUsed??=createNativeGoalPropUsedFilter(world);
    else if(address===0x5be790)inst=fPushWithNose??=createNativeGoalPushWithNoseFilter(world);
    else if(address===0x5be7a4)inst=fPutToBed??=createNativeGoalPutToBedFilter(world);
    else if(address===0x5be7e0)inst=fRide??=createNativeGoalRideFilter(world);
    else if(address===0x5be7f4)inst=fRoll??=createNativeGoalRollFilter(world);
    else if(address===0x5be808)inst=fRunAround??=createNativeGoalRunAroundFilter(world);
    else if(address===0x5be830)inst=fRunaway??=createNativeGoalRunawayFilter(world);
    else if(address===0x5be858)inst=fSharpen??=createNativeGoalSharpenFilter(world);
    else if(address===0x5be880)inst=fSinkDrink??=createNativeGoalSinkDrinkFilter(world);
    else if(address===0x5be894)inst=fSleep??=createNativeGoalSleepFilter(world);
    else if(address===0x5be8e4)inst=fSniff??=createNativeGoalSniffFilter(world);
    else if(address===0x5be8f8)inst=fSnub??=createNativeGoalSnubFilter(world);
    else if(address===0x5be920)inst=fSpray??=createNativeGoalSprayFilter(world);
    else if(address===0x5be95c)inst=fStalk??=createNativeGoalStalkFilter(world);
    else if(address===0x5be970)inst=fSteal??=createNativeGoalStealFilter(world);
    else if(address===0x5be9ac)inst=fSuckle??=createNativeGoalSuckleFilter(world);
    else if(address===0x5be984)inst=fSun??=createNativeGoalSunFilter(world);
    else if(address===0x5be998)inst=fSwitch??=createNativeGoalSwitchFilter(world);
    else if(address===0x5be9c0)inst=fToss??=createNativeGoalTossFilter(world);
    else if(address===0x5be9e8)inst=fTug??=createNativeGoalTugFilter(world);
    else if(address===0x5be9fc)inst=fWatchClouds??=createNativeGoalWatchCloudsFilter(world);
    else if(address===0x5bea10)inst=fWatch??=createNativeGoalWatchFilter(world);
   }
   if(inst===undefined){
    if(isNativeEnchantedBoxBehaviorTable(table))inst=fEnchantedBox??=createNativeEnchantedBoxGoalFilter(world);
    else if(isNativePlushBehaviorTable(table))inst=fPlush??=createNativePlushBehavior(world);
    else if(isNativeMusicBoxBehaviorTable(table))inst=fMusicBox??=createNativeMusicBoxBehavior(world);
    else if(isNativeFamilyRoomBehaviorTable(table))inst=fWatchFire??=createNativeFamilyRoomWatchFireFilter(world);
    else if(isNativeSnowballGoalTable(table))return (fSnowball??=createNativeSnowballGoal(world)).filter();
    else if(isNativeSnowSceneWatchSnowmanTable(table))inst=fWatchSnowman??=createNativeSnowSceneWatchSnowman(world);
    else if(nativeSnowRunAndSlideKind(table)==='goal')inst=fSnowRunSlide??=createNativeSnowSceneRunAndSlide(world);
    else if(nativeDogbedBehaviorKind(table)==='goal')inst=fDogbed??=createNativeLegacyDogbedBehavior(world);
    else if(nativeSkateboardBehaviorKind(table)==='goal')inst=fSkateboard??=createNativeLegacySkateboardBehavior(world);
    else if(nativeSledBehaviorKind(table)==='goal')inst=fSled??=createNativeSledBehavior(world);
    else if(isNativeSnowSceneActColdTable(table))inst=fActCold??=createNativeSnowSceneActCold(world);
    else if(isNativeBackYardBehaviorTable(table))inst=fBackYard??=createNativeBackYardBehavior(world);
    else if(nativeSpecialBreedBehavior(table)?.kind==='goal')inst=fSpecialBreed??=createNativeSpecialBreedBehavior(world);
   }
   if(inst!==undefined)return arguments.length===12?inst.filter(descriptor,a0,a1,a2,a3,a4,a5,a6,a7,a8):inst.filter(descriptor,...Array.prototype.slice.call(arguments,3));
  }
  if(typeof world.invokeUnknownNativeGoalCandidateDescriptorVirtual!=='function')fail(`invokeUnknownNativeGoalCandidateDescriptorVirtual (slot0x${slot.toString(16)}, table ${table?.module?.container??'EXE'}:${table?.rva!==undefined?'rva0x'+table.rva.toString(16):'0x'+Number(table?.address).toString(16)})`);
  return arguments.length===12?call('invokeUnknownNativeGoalCandidateDescriptorVirtual',descriptor,table,slot,a0,a1,a2,a3,a4,a5,a6,a7,a8):call('invokeUnknownNativeGoalCandidateDescriptorVirtual',descriptor,table,slot,...Array.prototype.slice.call(arguments,3));
 }
 const api={invoke,child};
 if(world&&(typeof world==='object'||typeof world==='function'))candidateFiltersByWorld.set(world,api);
 return api;
}
