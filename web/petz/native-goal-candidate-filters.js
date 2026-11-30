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
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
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
import {nativeAffinityMateSceneRefused} from './native-affinity-rules.js';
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
// CharacterSprite -> PetSprite is a reference cast; foreign RTTI stays explicit.
// The nine-DWORD by-value configuration retains its four uninitialized DWORDs.
export function createNativeGoalCandidateFilters(world){
 const fail=name=>{throw Error(`Native goal candidate filters requires ${name}.`);};
 const call=(name,...args)=>{if(typeof world[name]!=='function')fail(name);const value=world[name].call(world,...args);if(value?.then)fail(`synchronous ${name}`);return value;};
 const known=table=>isNativeBreedVtable(table)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(table?.address);
 const low=value=>(Number(value)&255)!==0;
 function child(actor,table,slot,...args){
  if(world.invokeNativeGoalCandidateOwnerVirtual!==undefined)return call('invokeNativeGoalCandidateOwnerVirtual',actor,table,slot,...args);
  // Empty UtilitySprite5bbe20 inherits IsCat/IsDog4b2670 (xor al,al;ret).
  if((table?.address===0x5bbe20||isNativeUtilitySpriteSubclass(table))&&(slot===0x14||slot===0x18))return 0;
  if(table===NATIVE_CURSOR_TABLES.root&&slot===0x14)return 0; //original4b2670 IsCat
  if(table===NATIVE_MOUSE_SPRITE_TABLES.root&&(slot===0x14||slot===0x18))return 0; //MouseSprite 5b7124 keeps 4b2670 at +14 and +18: a pet that knows a Mouse is asked its peer goals (5386b0) about it
  if(known(table)){
   if(slot===0x47c)return createNativePetGoalPause(world).child(actor,table,slot,...args);
   if(slot===0x480)return createNativePetLocomotionVirtuals(world).invoke(actor,table,slot,...args);
   if(slot===0x18c)return createNativePetLocomotionVirtuals(world).invoke(actor,table,slot,...args);
   if(slot===0x930)return actor.execution.flag3e14;
   if(slot===0x14||slot===0x18){
    const evidence=getNativeBreedVtableEvidence(table);
    if(evidence)return evidence.kind==='bunny'||evidence.kind==='pig'?0:Number(evidence.name.endsWith('.cat')===(slot===0x14));
    if(table?.address===0x5b88c0||table?.address===0x5b92d8)return Number((table.address===0x5b88c0)===(slot===0x14));
   }
   if(slot===0x810)return createNativePetGoalSocialFilter(world).invoke(actor,table,slot,...args);
  }
  // GoalCatFight::Filter 5386b0 asks the request's second target, any AlpoSprite, for +14. Every AlpoSprite class but
  // PetSprite, CatSprite, DogSprite and the Catz/Dogz breed classes keeps XSprite::GetIsCatz/GetIsDogz 4b2670 (xor al,al;ret)
  // at +14 and +18: 113 EXE classes directly, each Area, Toyz and Clothes class through import ordinals 4539 and 4550.
  // The Cursor 5b64c8 and the Mouse 5b7124 keep their identity routes above: a foreign object carrying their address still stops.
  if((slot===0x14||slot===0x18)&&!known(table)&&table?.address!==0x5b64c8&&table?.address!==0x5b7124&&isNativeAlpoSpriteTable(table)&&!/^(Catz|Dogz)\//.test(table.module?.container??''))return 0;
  if(world.invokeUnknownNativeGoalCandidateOwnerVirtual===undefined)fail(`invokeUnknownNativeGoalCandidateOwnerVirtual (slot0x${slot.toString(16)}, ${table?.module?.container??'EXE'}:${table?.rva!==undefined?'rva0x'+table.rva.toString(16):'0x'+Number(table?.address).toString(16)})`);
  return call('invokeUnknownNativeGoalCandidateOwnerVirtual',actor,table,slot,...args);
 }
 function social(descriptor,owner,parameters,definition){
  const heap=nativeRuntimeMemoryFor(descriptor)||nativeRuntimeMemoryFor(owner);if(!heap)fail('shared descriptor or owner storage');
  const input=call('getNativeGoalCandidateFilterStackBytes',40);if(!(input instanceof Uint8Array)||input.length!==40)fail('actual40-byte automatic storage');
  const raw=heap.registerStackStorage(input),data=new DataView(raw.buffer,raw.byteOffset,40);
  const finish=result=>{heap.releaseStackStorage(raw);return result;},body=definition.body,priority=parameters[1],affinity=typeof body==='string'?NATIVE_AFFINITY_GOAL_DEFINITIONS[body]??null:null;
  try{
   if(body===0x53f0a0&&(priority<24||priority>37))return finish(0);
   const pet=known(owner?.execution?.field0)?owner:call('castNativeGoalCandidateOwnerToPet',owner,0,0x649510,0x6477a0,1);
   let allowInfant,allowChild,hasMarker;
   if(definition.childFirst){allowChild=descriptor.flag1b;allowInfant=descriptor.flag1a;data.setUint8(3,allowChild);data.setUint8(2,allowInfant);hasMarker=pet.execution.field4900!==-1;}
   else{allowInfant=descriptor.flag1a;allowChild=descriptor.flag1b;hasMarker=pet.execution.field4900!==-1;data.setUint8(3,allowChild);}
   let rejected=hasMarker&&!low(descriptor.flag19);
   if(!rejected&&low(child(pet,pet.execution.field0,0x47c))&&!low(allowInfant))rejected=true;
   if(!rejected&&low(child(pet,pet.execution.field0,0x480))&&!low(allowChild))rejected=true;
   if(rejected)return finish(0);
   const v=(slot,...args)=>child(pet,pet.execution.field0,slot,...args);
   // Affinity Goals (port addition, native-affinity-goals.js): two pets of the goal's kind, neither a visiting host
   // (Pet+930), and for Root Together a buddy that is rooting. These reads draw nothing.
   if(affinity){
    const peer=parameters[4].fieldc;if(peer===null||peer===0||peer===pet||!known(peer.execution?.field0))return finish(0);
    if(low(v(0x930))||low(child(peer,peer.execution.field0,0x930)))return finish(0);
    if(!affinityKind(pet,affinity.partner)||!affinityKind(peer,affinity.partner))return finish(0);
    if(affinity.rooting&&!affinityRooting(peer,descriptor))return finish(0);
   }
   if(body===0x5386b0){
    if(!low(v(0x14)))return finish(0);
    const peer=parameters[4].fieldc;if(peer===null||peer===0||!low(child(peer,peer.execution.field0,0x14)))return finish(0);
   }
   if((body===0x5386b0||body===0x551400)&&priority>=24&&priority<=37)return finish(0);
   if(body===0x543020){
    const cursor='global66a338'in world?world.global66a338:call('getNativeCursorSprite4ba5a0');
    if(cursor.execution.field3cbc>12000||(pet.execution.field4b64.field5bb90!==null&&pet.execution.field4b64.field5bb90!==0)||pet.execution.field4900!==-1||low(v(0x930)))return finish(0);
    if(!low(v(0x14))&&!low(v(0x18))&&nativePigBunnyBreed(world,pet)===null)return finish(0); //port switch: a pig or bunny may seek a mate (native-pigs-bunnies.js)
    //Port addition (Affinity Goals, native-affinity-rules.js): two pets of one sex, or of two kinds that court only through a rule, never choose Mate unless their scene's rule is on.
    const partner=parameters[4].fieldc;if(partner!==null&&partner!==0&&partner!==pet&&known(partner.execution?.field0)&&nativeAffinityMateSceneRefused(world.nativeAffinityRules??null,pet,partner))return finish(0);
   }
   if(body===0x544a10&&v(0x18c,1)!==1)return finish(0);
   for(const [offset,value]of definition.before)data.setInt32(offset,value,true);
   if(body===0x5386b0){data.setInt32(12,0,true);data.setInt32(16,0,true);parameters[5].field0=1;for(const offset of[28,32,36])data.setInt32(offset,0,true);}
   if(body===0x551400)parameters[5].field0=1;
   const goalId=descriptor.field20;
   for(const [offset,value]of definition.after)data.setInt32(offset,value,true);
   const configuration=Array.from({length:9},(_,i)=>data.getInt32(4+i*4,true));
   const result=child(pet,pet.execution.field0,0x810,goalId,owner,...parameters,...configuration,-1);
   if(affinity&&affinity.priority!==null&&result)parameters[2].field0=affinity.priority;
   return finish(body===0x543020?Math.imul(result,20):affinity?Math.trunc(result/2)|0:result); //an Affinity goal weighs half of what Pet+810 gives
  }catch(error){if(Number.isInteger(error?.nativeCode))heap.releaseStackStorage(raw);throw error;}
 }
 // An Affinity goal's partner kind: a cat by IsCat (+14), a dog by IsDog (+18), which the Pig answers 0, and a pig or a
 // bunny by its breed module.
 const affinityKind=(pet,kind)=>kind==='cat'?low(child(pet,pet.execution.field0,0x14)):kind==='dog'?low(child(pet,pet.execution.field0,0x18)):getNativeBreedVtableEvidence(pet.execution.field0)?.kind===kind;
 // The buddy's current goal (slot 0 of its GoalManager) is the Pig module's GoalRooting (its registry index, +4be8 of
 // the pig) or this goal.
 function affinityRooting(peer,descriptor){const manager=peer.execution.field3d50;if(manager?.field0?.address!==0x5bf1ec)return false;const id=nativePetTokenArray(manager.field14,'goal')[0]?.field4;return Number.isInteger(id)&&id!==-1&&(id===peer.execution.field4be8||id===descriptor.field20);}
 function invoke(descriptor,table,slot,...args){
  // Affinity Goals (port addition, native-affinity-goals.js): offered where the game offers its social goals, through the
  // social wrapper and Pet+810 with Bond With Buddy's range.
  if(slot===0xc&&isNativeAffinityGoalTable(table)){const [owner,...parameters]=args;return social(descriptor,owner,parameters,affinityRange(nativeAffinityGoalName(table)));}
  // The table's address, read once: each test below compares it again.
  const address=slot===0xc?table?.address:undefined;
  if(slot===0xc&&socialTables.has(address)){const [owner,...parameters]=args;return social(descriptor,owner,parameters,socialTables.get(address));}
  if(slot===0xc&&address===0x5be40c)return createNativeGoalCursorAffectionFilter(world).filter(descriptor,...args);
  if(slot===0xc&&address===0x5be3e4)return createNativeGoalLedgeFilter(world).filter(descriptor,...args);
  if(slot===0xc&&address===0x5be394)return createNativeGoalBuryFilter(world).filter(descriptor,...args);
  if(slot===0xc&&address===0x5be358)return createNativeGoalCatnapFilter(world).filter(descriptor,...args);
  if(slot===0xc&&isNativeEnchantedBoxBehaviorTable(table))return createNativeEnchantedBoxGoalFilter(world).filter(descriptor,...args);
  if(slot===0xc&&isNativePlushBehaviorTable(table))return createNativePlushBehavior(world).filter(descriptor,...args);
  if(slot===0xc&&isNativeMusicBoxBehaviorTable(table))return createNativeMusicBoxBehavior(world).filter(descriptor,...args); //MusicBox_behavior 26e0
  if(slot===0xc&&address===0x5be330)return createNativeGoalChaseFilter(world).filter(descriptor,...args);
  if(slot===0xc&&address===0x5be31c)return createNativeGoalChewFilter(world).filter(descriptor,...args);
  if(slot===0xc&&address===0x5be2f4)return createNativeGoalClimbFilter(world).filter(descriptor,...args);
  if(slot===0xc&&address===0x5be2a4)return createNativeGoalDefendToyFilter(world).filter(descriptor,...args);
  if(slot===0xc&&address===0x5be290)return createNativeGoalDigUpFilter(world).filter(descriptor,...args);
  if(slot===0xc&&address===0x5be27c)return createNativeGoalEatFilter(world).filter(descriptor,...args);
  if(slot===0xc&&address===0x5be22c)return createNativeGoalFierceInfantFilter(world).filter(descriptor,...args);
  if(slot===0xc&&address===0x5be218)return createNativeGoalFollowFilter(world).filter(descriptor,...args);
  if(slot===0xc&&address===0x5be204)return createNativeGoalGiftFilter(world).filter(descriptor,...args);
  if(slot===0xc&&address===0x5be470)return createNativeGoalGravityFilter(world).filter(descriptor,...args);
  if(slot===0xc&&address===0x5be4c0)return createNativeGoalGroomFilter(world).filter(descriptor,...args);
  if(slot===0xc&&address===0x5be4d4)return createNativeGoalGroomCapturedFilter(world).filter(descriptor,...args);
  if(slot===0xc&&address===0x5be510)return createNativeGoalHoardFilter(world).filter(descriptor,...args);
  if(slot===0xc&&address===0x5be4fc)return createNativeGoalHairballFilter(world).filter(descriptor,...args);
  if(slot===0xc&&address===0x5be538)return createNativeGoalIdleFilter(world).filter(descriptor,...args);
  if(slot===0xc&&address===0x5be560)return createNativeGoalBasketFilter(world).filter(descriptor,...args);
  if(slot===0xc&&address===0x5be614)return createNativeGoalLureMouseFilter(world).filter(descriptor,...args);
  if(slot===0xc&&address===0x5be59c)return createNativeGoalHoopFilter(world).filter(descriptor,...args);
  if(slot===0xc&&address===0x5be628)return createNativeGoalMarkTerritoryFilter(world).filter(descriptor,...args);
  if(slot===0xc&&[0x5be664,0x5be678].includes(address))return createNativeGoalMotheringFilter(world).filter(descriptor,...args);
  if(slot===0xc&&address===0x5be6a0)return createNativeGoalNaughtyFilter(world).filter(descriptor,...args);
  if(slot===0xc&&address===0x5be6b4)return createNativeGoalNestingFilter(world).filter(descriptor,...args);
  if(slot===0xc&&address===0x5be6c8)return createNativeGoalNewbornFilter(world).filter(descriptor,...args);
  if(slot===0xc&&address===0x5be704)return createNativeGoalNurseFilter(world).filter(descriptor,...args);
  if(slot===0xc&&address===0x5be740)return createNativeGoalPlayFetchFilter(world).filter(descriptor,...args);
  if(slot===0xc&&address===0x5be754)return createNativeGoalPlaySpriteFilter(world).filter(descriptor,...args);
  if(slot===0xc&&address===0x5be77c)return createNativeGoalPropUsedFilter(world).filter(descriptor,...args);
  if(slot===0xc&&address===0x5be790)return createNativeGoalPushWithNoseFilter(world).filter(descriptor,...args);
  if(slot===0xc&&address===0x5be7a4)return createNativeGoalPutToBedFilter(world).filter(descriptor,...args);
  if(slot===0xc&&address===0x5be7e0)return createNativeGoalRideFilter(world).filter(descriptor,...args);
  if(slot===0xc&&address===0x5be7f4)return createNativeGoalRollFilter(world).filter(descriptor,...args);
  if(slot===0xc&&address===0x5be808)return createNativeGoalRunAroundFilter(world).filter(descriptor,...args);
  if(slot===0xc&&address===0x5be830)return createNativeGoalRunawayFilter(world).filter(descriptor,...args);
  if(slot===0xc&&address===0x5be858)return createNativeGoalSharpenFilter(world).filter(descriptor,...args);
  if(slot===0xc&&address===0x5be880)return createNativeGoalSinkDrinkFilter(world).filter(descriptor,...args);
  if(slot===0xc&&address===0x5be894)return createNativeGoalSleepFilter(world).filter(descriptor,...args);
  if(slot===0xc&&address===0x5be8e4)return createNativeGoalSniffFilter(world).filter(descriptor,...args);
  if(slot===0xc&&address===0x5be8f8)return createNativeGoalSnubFilter(world).filter(descriptor,...args);
  if(slot===0xc&&address===0x5be920)return createNativeGoalSprayFilter(world).filter(descriptor,...args);
  if(slot===0xc&&address===0x5be95c)return createNativeGoalStalkFilter(world).filter(descriptor,...args);
  if(slot===0xc&&address===0x5be970)return createNativeGoalStealFilter(world).filter(descriptor,...args);
  if(slot===0xc&&address===0x5be9ac)return createNativeGoalSuckleFilter(world).filter(descriptor,...args);
  if(slot===0xc&&address===0x5be984)return createNativeGoalSunFilter(world).filter(descriptor,...args);
  if(slot===0xc&&address===0x5be998)return createNativeGoalSwitchFilter(world).filter(descriptor,...args);
  if(slot===0xc&&address===0x5be9c0)return createNativeGoalTossFilter(world).filter(descriptor,...args);
  if(slot===0xc&&address===0x5be9e8)return createNativeGoalTugFilter(world).filter(descriptor,...args);
  if(slot===0xc&&address===0x5be9fc)return createNativeGoalWatchCloudsFilter(world).filter(descriptor,...args);
  if(slot===0xc&&isNativeFamilyRoomBehaviorTable(table))return createNativeFamilyRoomWatchFireFilter(world).filter(descriptor,...args);
  if(slot===0xc&&address===0x5bea10)return createNativeGoalWatchFilter(world).filter(descriptor,...args);
  if(slot===0xc&&isNativeSnowballGoalTable(table))return createNativeSnowballGoal(world).filter();
  if(slot===0xc&&isNativeSnowSceneWatchSnowmanTable(table))return createNativeSnowSceneWatchSnowman(world).filter(descriptor,...args);
  if(slot===0xc&&nativeSnowRunAndSlideKind(table)==='goal')return createNativeSnowSceneRunAndSlide(world).filter(descriptor,...args);
  if(slot===0xc&&nativeDogbedBehaviorKind(table)==='goal')return createNativeLegacyDogbedBehavior(world).filter(descriptor,...args);
  if(slot===0xc&&nativeSkateboardBehaviorKind(table)==='goal')return createNativeLegacySkateboardBehavior(world).filter(descriptor,...args);
  if(slot===0xc&&nativeSledBehaviorKind(table)==='goal')return createNativeSledBehavior(world).filter(descriptor,...args);
  if(slot===0xc&&isNativeSnowSceneActColdTable(table))return createNativeSnowSceneActCold(world).filter(descriptor,...args);
  if(slot===0xc&&isNativeBackYardBehaviorTable(table))return createNativeBackYardBehavior(world).filter(descriptor,...args); //Back Yard GoalDistantDogBarking 100011f0
  if(slot===0xc&&nativeSpecialBreedBehavior(table)?.kind==='goal')return createNativeSpecialBreedBehavior(world).filter(descriptor,...args); //Bunny/Pig module goals
  if(typeof world.invokeUnknownNativeGoalCandidateDescriptorVirtual!=='function')fail(`invokeUnknownNativeGoalCandidateDescriptorVirtual (slot0x${slot.toString(16)}, table ${table?.module?.container??'EXE'}:${table?.rva!==undefined?'rva0x'+table.rva.toString(16):'0x'+Number(table?.address).toString(16)})`);
  return call('invokeUnknownNativeGoalCandidateDescriptorVirtual',descriptor,table,slot,...args);
 }
 return{invoke,child};
}
