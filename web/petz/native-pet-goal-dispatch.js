import {nativeSpecialBreedBehavior} from './native-special-breed-initialization.js';
import {nativeFamilyRoomToyKind} from './native-family-room-toy-construction.js';
import {nativeCatFishAvailable} from './native-cat-fish-food.js';
import {createNativeSpecialBreedBehavior} from './native-special-breed-behavior.js';
import {isNativeAffinityGoalTable,nativeAffinityGoalName,executeNativeRootTogetherTask} from './native-affinity-goals.js';
import {nativeAffinityAfterGoal} from './native-affinity-rules.js';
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
import {runNativeSynchronousTask,resolveNativeTaskResultTask} from './native-runtime-continuation.js';
import {createNativePetGoalPause} from './native-pet-goal-pause.js';
import {createNativePetLocomotionVirtuals} from './native-pet-locomotion-virtuals.js';
import {createNativePetCaseZSort} from './native-pet-case-z-sort.js';
import {createNativePlanMate} from './native-plan-mate.js';
import {createNativeGoalSleepwalk} from './native-goal-sleepwalk.js';
import {createNativeGoalMate} from './native-goal-mate.js';
import {createNativePlanDropZone} from './native-plan-drop-zone.js';
import {createNativeGoalCircleTogether} from './native-goal-circle-together.js';
import {createNativePlanCircleTogether} from './native-plan-circle-together.js';
import {createNativeGoalSleep} from './native-goal-sleep.js';
import {createNativeGoalCatnap} from './native-goal-catnap.js';
import {createNativeGoalNesting} from './native-goal-nesting.js';
import {createNativePlanSleepOnSprite} from './native-plan-sleep-on-sprite.js';
import {createNativePlanSleepTogether} from './native-plan-sleep-together.js';
import {createNativePlanLookAtLover} from './native-plan-look-at-lover.js';
import {createNativeGoalLookAtLover} from './native-goal-look-at-lover.js';
import {createNativeGoalChaseFlirt} from './native-goal-chase-flirt.js';
import {createNativePlanChaseFlirt} from './native-plan-chase-flirt.js';
import {createNativePlanRunawayFlirt} from './native-plan-runaway-flirt.js';
import {createNativeGoalRunawayFlirt} from './native-goal-runaway-flirt.js';
import {createNativePlanPlayWithCapturedSprite} from './native-plan-play-with-captured-sprite.js';
import {createNativePlanAmbushPet} from './native-plan-ambush-pet.js';
import {createNativePlanPeerCombat} from './native-plan-peer-combat.js';
import {createNativeGoalAdoptionKitFaceoff} from './native-goal-adoption-kit-faceoff.js';
import {createNativeGoalPeerCombat} from './native-goal-peer-combat.js';
import {createNativePlanAdoptionKitFaceoff} from './native-plan-adoption-kit-faceoff.js';
import {createNativePlanNudged} from './native-plan-nudged.js';
import {createNativePlanPushWithNose} from './native-plan-push-with-nose.js';
import {createNativePlanBringSpriteToSprite} from './native-plan-bring-sprite-to-sprite.js';
import {createNativeGoalGiveGiftSolo} from './native-goal-give-gift-solo.js';
import {createNativePlanSnagHangFromSprite} from './native-plan-snag-hang-from-sprite.js';
import {createNativePlanHairball} from './native-plan-hairball.js';
import {createNativeGoalHairball} from './native-goal-hairball.js';
import {createNativePlanGivingGifts} from './native-plan-giving-gifts.js';
import {createNativeGoalPairedActions} from './native-goal-paired-actions.js';
import {createNativeGoalDealWithEnemy} from './native-goal-deal-with-enemy.js';
import {createNativeGoalAdultAndChildTogether} from './native-goal-adult-and-child-together.js';
import {createNativeGoalGivingGiftsTogether} from './native-goal-giving-gifts-together.js';
import {createNativeGoalIdleWithPet} from './native-goal-idle-with-pet.js';
import {createNativeGoalGravityExecution} from './native-goal-gravity-execution.js';
import {createNativePlanNaughtyMakeAMess} from './native-plan-naughty-make-a-mess.js';
import {createNativePlanNaughtyMetascript} from './native-plan-naughty-metascript.js';
import {createNativeGoalNaughtyExecution} from './native-goal-naughty-execution.js';
import {createNativePlanMaltoScript} from './native-plan-malto-script.js';
import {createNativeGoalGroomOther} from './native-goal-groom-other.js';
import {createNativePlanCursorAffection} from './native-plan-cursor-affection.js';
import {createNativePlanWantAttention} from './native-plan-want-attention.js';
import {createNativePlanBatEyes} from './native-plan-bat-eyes.js';
import {createNativePlanInBasket} from './native-plan-in-basket.js';
import {createNativePlanEmotional} from './native-plan-emotional.js';
import {createNativeGoalBatEyesExecution} from './native-goal-bat-eyes-execution.js';
import {createNativeGoalEmotionalExecution} from './native-goal-emotional-execution.js';
import {createNativeGoalPlaySpriteExecution} from './native-goal-play-sprite-execution.js';
import {createNativePlanEnterPetDoor} from './native-plan-enter-pet-door.js';
import {createNativePlanFollowSprite} from './native-plan-follow-sprite.js';
import {createNativeGoalCursorAffectionExecution} from './native-goal-cursor-affection-execution.js';
import {createNativePlanLonely} from './native-plan-lonely.js';
import {createNativePlanSwatSprite} from './native-plan-swat-sprite.js';
import {createNativePlanInvestigateSprite} from './native-plan-investigate-sprite.js';
import {createNativePetTargetGate} from './native-pet-target-gate.js';
import {createNativePetAreaExit} from './native-pet-area-exit.js';
import {createNativeGoalTargetTypes} from './native-goal-target-types.js';
import {createNativePlanSocialApproach} from './native-plan-social-approach.js';
import {createNativePlanBounceOffShelf} from './native-plan-bounce-off-shelf.js';
import {createNativePlanSnubSprite} from './native-plan-snub-sprite.js';
import {createNativePlanChewOnSprite} from './native-plan-chew-on-sprite.js';
import {createNativePlanChaseSprite} from './native-plan-chase-sprite.js';
import {createNativePlanCatNap} from './native-plan-cat-nap.js';
import {createNativeGoalTugExecution} from './native-goal-tug-execution.js';
import {createNativePlanStalkAttackSprite} from './native-plan-stalk-attack-sprite.js';
import {createNativePlanBeOnLedge} from './native-plan-be-on-ledge.js';
import {createNativePlanSharpenClaws} from './native-plan-sharpen-claws.js';
import {createNativeScriptSpriteAttachment} from './native-script-sprite-attachment.js';
import {createNativePlanCatMoment} from './native-plan-cat-moment.js';
import {createNativePlanSSBringProp} from './native-plan-ss-bring-prop.js';
import {createNativePlanMarkTerritory} from './native-plan-mark-territory.js';
import {createNativePlanPickUpSprite} from './native-plan-pick-up-sprite.js';
import {createNativePlanGoToSprite} from './native-plan-go-to-sprite.js';
import {createNativeGoalManagerPlanControl} from './native-goal-manager-plan-control.js';
import {createNativePetSocialObjects} from './native-pet-social-objects.js';
import {createNativePetCandidateSelection} from './native-pet-candidate-selection.js';
import {createNativePetGoalNotification} from './native-pet-goal-notification.js';
import {createNativeGoalInsertion} from './native-goal-insertion.js';
import {createNativePetActionRequest} from './native-pet-action-request.js';
import {createNativePettingCleanup} from './native-petting-cleanup.js';
import { createNativePetStateVirtuals } from './native-pet-state-virtuals.js';
import { isNativeBreedVtable } from "./native-breed-startup-values.js";
import { randomSample } from "./goal-selection.js";
import { clearNativeReferenceTarget, createNativeReferenceLink } from "./native-reference-link.js";
import { createNativeActionResets } from "./native-action-resets.js";
import { createNativeStackReset } from "./native-stack-reset.js";
import { createNativePetState } from "./native-pet-state.js";
import { getNativeGoalRegistry, getNativePlanRegistry } from "./native-behavior-registry.js";
import {createNativePlushBehavior,isNativePlushBehaviorTable} from './native-plush-behavior.js';
import {createNativeMusicBoxBehavior,isNativeMusicBoxBehaviorTable} from './native-music-box-behavior.js';
import {createNativeBackYardBehavior,isNativeBackYardBehaviorTable} from './native-back-yard-behavior.js';
import {createNativeFamilyRoomBehaviorRegistration,isNativeFamilyRoomBehaviorTable} from './native-family-room-behavior-registration.js';
import {createNativeSceneAreaVirtuals} from './native-scene-area-virtuals.js';
import {createNativePlanGoToOpenFullscreenArea} from './native-plan-go-to-open-fullscreen-area.js';
import {createNativePlanDefendToy} from './native-plan-defend-toy.js';
import {createNativePlanScarePet} from './native-plan-scare-pet.js';
import {createNativePlanNurse} from './native-plan-nurse.js';
import {createNativePlanRideOnSprite} from './native-plan-ride-on-sprite.js';
import {createNativePlanCarryPet} from './native-plan-carry-pet.js';
import {createNativePlanSprayed} from './native-plan-sprayed.js';
import {createNativePlanWatchClouds} from './native-plan-watch-clouds.js';
import {createNativePlanSuckleSprite} from './native-plan-suckle-sprite.js';
import {createNativePlanRollOnGround} from './native-plan-roll-on-ground.js';
import {createNativePlanFierceInfant} from './native-plan-fierce-infant.js';
import {createNativePlanPainted} from './native-plan-painted.js';
import {createNativePlanSniffSprite} from './native-plan-sniff-sprite.js';
import {createNativePlanSunYourself} from './native-plan-sun-yourself.js';
import {createNativePlanClimbWall} from './native-plan-climb-wall.js';
import {createNativePlanRunAround} from './native-plan-run-around.js';
import {createNativePlanDig} from './native-plan-dig.js';
import {createNativePetActionViewport} from './native-pet-action-viewport.js';
import {createNativePetGoalPairing} from './native-pet-goal-pairing.js';
import {createNativeSpriteHolderQuery} from './native-sprite-holder-query.js';
import {createNativePetAlertActions} from './native-pet-alert-actions.js';
import {getNativePetUpdateBrainValue} from './native-pet-update.js';
import {createNativeGoalBatch3} from './native-goal-batch-3.js';
import {createNativePetGoalTargetReadiness} from './native-pet-goal-target-readiness.js';
import {createNativePetFoodPreference} from './native-pet-food-preference.js';
import {createNativeGoalManagerQueries} from './native-goal-manager-queries.js';
import {createNativeTraitMapping} from './native-trait-mapping.js';
import {createNativePetBiorhythmPosition} from './native-pet-biorhythm-position.js';
import {createNativePlanMountSprite} from './native-plan-mount-sprite.js';
import {createNativePlanActNeglected} from './native-plan-act-neglected.js';
import {createNativePlanBringToyInShame} from './native-plan-bring-toy-in-shame.js';
import {createNativePlanComfortPet} from './native-plan-comfort-pet.js';
import {createNativePlanJumpThroughHoop} from './native-plan-jump-through-hoop.js';
import {createNativePlanMothering} from './native-plan-mothering.js';
import {createNativePlanNewbornCrawl} from './native-plan-newborn-crawl.js';
import {createNativePlanNipAtPet} from './native-plan-nip-at-pet.js';
import {createNativePlanSpraySprite} from './native-plan-spray-sprite.js';
import {createNativePlanSwitchSprite} from './native-plan-switch-sprite.js';
import {createNativePlanPlayFetch} from './native-plan-play-fetch.js';
import {createNativePlanEatDrinkFromBowl} from './native-plan-eat-drink-from-bowl.js';
import {createNativePlanInsanity} from './native-plan-insanity.js';
import {createNativePlanTossSpriteWithPet} from './native-plan-toss-sprite-with-pet.js';
import {createNativePlanBatchJ} from './native-plan-batch-j.js';
import {createNativePetHoardTarget} from './native-pet-hoard-target.js';
import {createNativePlanLureMouse} from './native-plan-lure-mouse.js';
import {createNativePlanPutToBed} from './native-plan-put-to-bed.js';
import {createNativePlanTugOnSprite} from './native-plan-tug-on-sprite.js';
import {createNativePlanRunAwayFromSprite} from './native-plan-run-away-from-sprite.js';
import {createNativePlanTrickPreWait} from './native-plan-trick-pre-wait.js';
import {createNativePlanTrickPerform} from './native-plan-trick-perform.js';
import {createNativePlanTrickSprite} from './native-plan-trick-sprite.js';
import {createNativePlanCaptureSprite} from './native-plan-capture-sprite.js';
import {createNativeToyUpdateVirtuals} from './native-toy-update-virtuals.js';
import {createNativePetFoodProp} from './native-pet-food-prop.js';

// Root dispatch 551f90/56dd40 -> 50c130/50c160. GoalSSIdle54d510,
// PlanSSIdle56a9e0, and LocomoteToPoint4f4920. Registry slots are runtime
// indices, not class IDs: canonical goal95/class20097 selects plan91.
// Unknown owner/descriptor virtuals require synchronous host implementations.
// Later SSIdle phases require owner3b0/6e0/8a8 and manager0c/50/54/58;
// phase8 also requires getNativeCurrentPet (global66acf8, accessor4eace0).
// Status-only goal executes: table -> [+139, +138 (null: untouched), plan, +68.. sources].
// digUpSprite53bfb0 defendToy53ba40 rollOnGround548a40 runAround548f80
// sunYourself54e5b0 watchClouds550b00 goToOpenFullscreenArea53e6a0 scarePet549d10
// fierceInfant53cfd0 sprayed54cb80 sniffSprite54c580 suckleSprite54f260 carryPet538620.
const NATIVE_SMALL_GOALS=new Map([
 [0x5be290,[1,null,21,[null]]],[0x5be2a4,[1,1,20,[]]],[0x5be7f4,[1,1,73,[]]],[0x5be808,[1,1,74,[]]],
 [0x5be984,[1,1,95,[]]],[0x5be9fc,[1,1,108,[]]],[0x5be1dc,[1,null,33,['field28','field2c']]],[0x5be844,[1,1,77,['field28']]],
 [0x5be22c,[0,1,28,['field28','field28','field28']]],[0x5be90c,[0,1,88,['field28','field2c']]],[0x5be8e4,[1,null,85,[]]],
 [0x5be9ac,[0,null,94,[]]],[0x5be380,[0,null,10,['field28','field2c',null]]],
]);
const NATIVE_GOAL_BATCH3_NAMES=new Map([
  [0x5be614,'lureMouse'],[0x5be9c0,'tossSpriteWithPet'],[0x5be3bc,'bringSpriteToSprite'],
  [0x5be9e8,'tugOnSprite'],[0x5be7b8,'reactToSound'],[0x5be4d4,'groomCapturedSprite'],
  [0x5be7a4,'putToBed'],[0x5be790,'pushWithNose'],[0x5be510,'hoardSprites'],
  [0x5be524,'hostPassThrough'],[0x5be394,'burySprite'],[0x5be830,'runawayFromSprite'],
  [0x5be27c,'eat'],[0x5be970,'stealToy'],[0x5be2e0,'clothed'],
  [0x5be574,'insanity'],[0x5be9d4,'trainTricks'],
]);
export function createNativePetGoalDispatch(world) {
  let batch2Handlers;
  const call = (name, ...args) => {
    if (name === "getNativeCurrentPet" && world[name] === undefined && "global66acf8" in world) return world.global66acf8;
    if (name === "getNativeCurrentPet" && world[name] === undefined && typeof world.getNativeNullSprite === "function") return world.getNativeNullSprite();
    if (typeof world?.[name] !== "function") throw new Error(`Native goal dispatch requires ${name}.`);
    const value = world[name](...args);
    if (value && typeof value.then === "function") throw new Error(`Native goal dispatch requires synchronous ${name}.`);
    return value;
  };
  const address = table => typeof table === "number" ? table : table?.address;
  // For error messages: an executable table by address, a module table as container:rva.
  const tableLabel = table => table?.module ? ` ${table.module.container}:${Number(table.rva).toString(16)}` : `0x${Number(address(table)).toString(16)}`;
  const known = table => isNativeBreedVtable(table) || [0x5b7e28, 0x5b88c0, 0x5b92d8].includes(address(table));
  function ownerVirtual(owner, table, slot, ...args) {
    if((slot===0x260||slot===0x26c)&&world.callNativePetGoalOwnerVirtual===undefined)return createNativeGoalTargetTypes(world).invoke(owner,table,slot,...args);
    if(known(table)&&world.callNativePetGoalOwnerVirtual===undefined){
      if(slot===0x6d4||slot===0x6d8)return createNativePlanRunAround(world).ownerVirtual(owner,table,slot,...args);
      if(slot===0x930)return owner.execution.flag3e14;
      if(slot===0x35c)return createNativePetTargetGate(world).invoke(owner,table,slot,...args);
      if(slot===0x358)return createNativePetAreaExit(world).invoke(owner,owner,table,slot,...args);
      if(slot===0x364)return createNativePetLocomotionVirtuals(world).invoke(owner,table,slot,...args);
      if(slot===0x330)return createNativePetCaseZSort(world).invoke(owner,table,slot,...args);
      if(slot===0x39c)return 1; //4fa790 mov al,1
      if(slot===0x808)return createNativeGoalTugExecution(world).approach(owner,...args); //5516f0
      if(slot===0x3bc)return createNativePetActionViewport(world).invoke(owner,table,slot,...args); //4b7510
      if(slot===0x920)return createNativePetGoalPairing(world).invoke(owner,table,slot,...args); //57f9b0
      if(slot===0x33c)return createNativeSpriteHolderQuery(world).invoke(owner,table,slot,...args); //4b5f20
      if(slot===0x6c0)return createNativePetAlertActions(world).invoke(owner,table,slot,...args); //4f4a30
      if(slot===0x47c)return createNativePetGoalPause(world).child(owner,table,slot,...args);
      if(slot===0x410)return createNativeTraitMapping(owner,world).map(...args); //4b8b40
      if(slot===0x3b8)return createNativePetStateVirtuals(world).invoke(owner,table,slot,...args); //4b74d0
      if(slot===0x73c)return owner.execution.field3ef4; //4cfe80
      if(slot===0x350)return createNativePetCaseZSort(world).invoke(owner,table,slot,...args);
      if(slot===0x370)return createNativePlanDig(world).ownerVirtual(owner,table,slot,...args);
      if(slot===0x414)return createNativePetLocomotionVirtuals(world).invoke(owner,table,slot,...args); //4b8ca0
      if(slot===0x7f0||slot===0x7f4)return createNativePetGoalTargetReadiness(world).invoke(owner,table,slot,...args); //5203d0/5204d0
      if(slot===0x4dc)return createNativePetFoodPreference(world).invoke(owner,table,slot,...args); //4fea20
      if(slot===0x834)return createNativePetFoodProp(world).invoke(owner,table,slot,...args); //5718d0 FindAFoodProp (plush Respond)
      if(slot===0x940)return createNativePetHoardTarget(world).invoke(owner,table,slot,...args); //57fed0 hoard-target search
      if(slot===0x334)return createNativePlanPlayFetch(world).ownerVirtual(owner,table,slot,...args); //4b5750 pair check (trainTricks status3)
      if(slot===0x900){ //57e500: target kind5, or kind31 whose own +260 holds
        const target=args[0],kind=()=>createNativePetSocialObjects(world).actorVirtual(target,target.execution.field0,0x18c,2);
        if(nativeFamilyRoomToyKind(target.execution.field0)==='goldfishbowl')return 1; //Drink from the bowl while retaining kind52 for Fish Food.
        if(world.nativeCatsEatFish===true&&nativeCatFishAvailable(target))return 1;
        if(kind()===5)return 1;return kind()===31&&(Number(ownerVirtual(target,target.execution.field0,0x260))&255)!==0?1:0;
      }
      if(slot===0x984)return createNativePetBiorhythmPosition(world).invoke(owner,table,slot,...args); //5817b0
    }
    if (!known(table)) return call("callNativePetGoalOwnerVirtual", owner, slot, ...args);
    if(slot===0x18c&&world.callNativePetGoalOwnerVirtual===undefined)return createNativePetSocialObjects(world).actorVirtual(owner,table,slot,...args);
    if(slot===0x3a0&&world.callNativePetGoalOwnerVirtual===undefined)return createNativeScriptSpriteAttachment(world).invoke(owner,table,slot,...args);
    if(slot===0x380&&world.callNativePetGoalOwnerVirtual===undefined)return createNativePetCandidateSelection(world).select(...args);
    if (slot === 0x454 || slot === 0x458) return args[0]; //551fc0
    if (slot === 0x2e8 && world.callNativePetGoalOwnerVirtual===undefined) return createNativePetStateVirtuals(world).invoke(owner,table,slot,...args);
    if (slot === 0x3b0) return createNativePetStateVirtuals(world).invoke(owner, table, slot, ...args);
    if (slot === 0x6e0 && world.callNativePetGoalOwnerVirtual===undefined) return createNativePetActionRequest(world).invoke(owner,table,slot,...args);
    if (slot === 0x8a8 && world.callNativePetGoalOwnerVirtual===undefined) return createNativePetGoalNotification(world).invoke(owner,table,slot,...args);
    if (slot === 0x2e0 && world.callNativePetGoalOwnerVirtual===undefined) return createNativeGoalInsertion(owner,world).interruptGoal(owner);
    if(slot===0x690&&world.callNativePetGoalOwnerVirtual===undefined){ownerVirtual(owner,owner.execution.field0,0x84,0,5);return createNativePetState(owner,world).newState(11);}
    if (slot === 0x740) return createNativeActionResets(owner, world).resetLocomoteVariables();
    if (slot === 0x6b4) return locomoteToPoint(owner, ...args);
    if(slot===0x6bc){const captured=owner.execution.field0;owner.execution.field4b30=args[0];ownerVirtual(owner,captured,0x84,0,5);createNativePetState(owner,world).newState(35);return;}
    if (slot === 0x84) return world?.resetStack === undefined
      ? createNativeStackReset(owner, world).resetStack(...args) : call("resetStack", owner, ...args);
    return call("callNativePetGoalOwnerVirtual", owner, slot, ...args);
  }
  function* ownerVirtualTask(owner,table,slot,...args) {
    if(known(table)){
      if(slot===0x6b4)return yield* locomoteToPointTask(owner,...args);
      if(slot===0x6bc){const captured=owner.execution.field0;owner.execution.field4b30=args[0];ownerVirtual(owner,captured,0x84,0,5);yield* createNativePetState(owner,world).newStateTask(35);return;}
      if(world.callNativePetGoalOwnerVirtual===undefined){
        if(slot===0x690){ownerVirtual(owner,owner.execution.field0,0x84,0,5);return yield* createNativePetState(owner,world).newStateTask(11);}
        if(slot===0x6d4||slot===0x6d8)return yield* createNativePlanRunAround(world).ownerVirtualTask(owner,table,slot,...args);
        if(slot===0x6e0)return yield* createNativePetActionRequest(world).invokeTask(owner,table,slot,...args);
      }
    }
    return yield* resolveNativeTaskResultTask(ownerVirtual(owner,table,slot,...args));
  }
  function* managerVirtualTask(owner, slot, ...args) {
    const manager=owner.execution.field3d50;
    if(world.callNativePetManagerVirtual===undefined&&manager.field0?.address===0x5bf1ec){
      if(slot===0xc)return manager.field14[0];
      if(slot===0x28)return createNativeGoalInsertion(owner,world).printGoals(manager);
      if(slot===0x14)return yield* createNativePettingCleanup(owner,world).updateGoalsTask(manager);
      if(slot===8)return createNativeGoalManagerQueries(world).find(manager,...args); //GoalManager+8 find goal
      if(slot===0x10)return yield* createNativeGoalInsertion(owner,world).addGoalTask(manager,...args);
      if(slot===0x68)return yield* createNativeGoalManagerPlanControl(world).jumpTask(manager,...args);
      if(slot===0x54){
        const actor=manager.field10;ownerVirtual(actor,actor.execution.field0,0x2e0);
        manager.field14[0].field34=3;
        const table=manager.field0;
        if(table?.address===0x5bf1ec)return yield* createNativePettingCleanup(owner,world).updateGoalsTask(manager);
        return yield* resolveNativeTaskResultTask(call("callNativePetManagerVirtual",manager,0x14));
      }
      if(slot===0x58)return yield* createNativePlanCatMoment(world).managerVirtualTask(owner,manager,manager.field0,slot,...args);
      if(slot===0x50)return yield* createNativePettingCleanup(owner,world).updatePlanTask(manager,...args);
    }
    return yield* resolveNativeTaskResultTask(call("callNativePetManagerVirtual",manager,slot,...args));
  };
  const managerVirtual=(...args)=>runNativeSynchronousTask(managerVirtualTask(...args));
  // Goal87 sleepTogether54bab0..54baf3; the owner argument is unused. Also Behavior Options' Nap With Buddy (port
  // addition, native-affinity-goals.js).
  function executeSleepTogether(token){
    const status=token.field34;token.flag139=0;
    if(status===0){const role=token.field28,mode=token.field2c;token.flag138=1;token.field44=81;token.field68=role;token.field6c=mode;}
    else if(status>2&&status<=4)token.field34=5;
  }
  function* dispatchGoalTask(owner, id, token) {
    const mapped = ownerVirtual(owner, owner.execution.field0, 0x454, id);
    const registry = world?.getNativeGoalRegistry === undefined ? getNativeGoalRegistry(world) : call("getNativeGoalRegistry");
    // Native goal lookup deliberately has no signed/count guard.
    const descriptor = registry.field0[mapped];
    if (descriptor === null) return;
    if (descriptor === undefined) throw new Error(`Native goal registry read outside initialized storage: ${mapped}.`);
    if(address(descriptor.field0)===0x5be8a8)return executeSleepTogether(token);
    if(isNativePlushBehaviorTable(descriptor.field0))return createNativePlushBehavior(world).executeGoal(descriptor,owner,token,{ownerVirtual,managerVirtual,toyVirtual:(toy,table,slot,...args)=>createNativeToyUpdateVirtuals(world)(toy,table,slot,...args)}); //Catz/Dogz/Parrot Plush module goals; Execute calls the target toy's +1ec
    if(isNativeSnowballGoalTable(descriptor.field0))return yield* createNativeSnowballGoal(world).executeGoalTask(descriptor,owner,token);
    if(isNativeSnowSceneWatchSnowmanTable(descriptor.field0))return yield* createNativeSnowSceneWatchSnowman(world).executeGoalTask(descriptor,owner,token);
    if(nativeSnowRunAndSlideKind(descriptor.field0)==='goal')return createNativeSnowSceneRunAndSlide(world).executeGoal(descriptor,owner,token);
    if(nativeDogbedBehaviorKind(descriptor.field0)==='goal')return yield* createNativeLegacyDogbedBehavior(world).executeGoalTask(descriptor,owner,token);
    if(nativeSkateboardBehaviorKind(descriptor.field0)==='goal')return yield* createNativeLegacySkateboardBehavior(world).executeGoalTask(descriptor,owner,token);
    if(nativeSledBehaviorKind(descriptor.field0)==='goal')return yield* createNativeSledBehavior(world).executeGoalTask(descriptor,owner,token);
    if(nativeSpecialBreedBehavior(descriptor.field0)?.kind==='goal')return yield* createNativeSpecialBreedBehavior(world).executeGoalTask(descriptor,owner,token); //Bunny/Pig module goals
    if(isNativeAffinityGoalTable(descriptor.field0)){ //Affinity Goals (port addition, native-affinity-goals.js): one branch a goal
      const name=nativeAffinityGoalName(descriptor.field0);
      if(name==='groomBuddy')return yield* executePlanTask(createNativeGoalGroomOther(world),owner,token); //Groom Other's Execute 53fe00
      if(name==='rootTogether'){const links=createNativeReferenceLink(world);return yield* executeNativeRootTogetherTask(goalPet(owner),token,{ownerVirtual,managerVirtualTask,assign:(reference,target)=>links.assign(reference,target),empty:()=>call('getNativeCurrentPet')});}
      if(name==='playChaseWithBuddy')return yield* executePlanTask(createNativeGoalRunawayFlirt(world,{self:descriptor.field20}),owner,token); //Run Away Flirt's Execute 549120 with this goal's index
      if(name==='napWithBuddy')return executeSleepTogether(token); //Sleep Together's Execute 54bab0
      if(name==='groomWithersWithBuddy')return yield* executePlanTask(createNativeGoalGroomOther(world),owner,token); //Groom Other's Execute 53fe00
      throw new Error(`Native Affinity goal ${name} has no Execute.`);
    }
    if(isNativeSnowSceneActColdTable(descriptor.field0))return createNativeSnowSceneActCold(world).executeGoal(descriptor,owner,token);
    if(isNativeBackYardBehaviorTable(descriptor.field0))return createNativeBackYardBehavior(world).executeGoal(descriptor,owner,token,{ownerVirtual,managerVirtual,patchBackYard:(area,...a)=>createNativeSceneAreaVirtuals(world).invoke(area,area.field0,0x11c,...a)}); //Back Yard GoalDistantDogBarking Execute 10001520
    if(isNativeFamilyRoomBehaviorTable(descriptor.field0))return yield* createNativeFamilyRoomBehaviorRegistration(world).executeGoalTask(descriptor,owner,token,{ownerVirtual,managerVirtualTask,cast:input=>known(input?.execution?.field0)?input:call('castNativeGoalCandidateOwnerToPet',input,0,0x10009750,0x10009770,1)}); //Family Room GoalWatchFire Execute 100027d0
    if(isNativeMusicBoxBehaviorTable(descriptor.field0))return yield* createNativeMusicBoxBehavior(world).executeGoalTask(descriptor,owner,token,{managerVirtual,toyVirtual:(toy,table,slot,...args)=>createNativeToyUpdateVirtuals(world)(toy,table,slot,...args)}); //Music Box goal 2b10; Respond and +1ec
    if(address(descriptor.field0)===0x5be308)return yield* executePlanTask(createNativeGoalCircleTogether(world),owner,token);
    if(address(descriptor.field0)===0x5be8bc)return yield* executePlanTask(createNativeGoalSleepwalk(world),owner,token);
    if(address(descriptor.field0)===0x5be63c)return yield* executePlanTask(createNativeGoalMate(world),owner,token);
    if(address(descriptor.field0)===0x5be894)return yield* executePlanTask(createNativeGoalSleep(world),owner,token);
    if(address(descriptor.field0)===0x5be358)return yield* executePlanTask(createNativeGoalCatnap(world),owner,token);
    if(address(descriptor.field0)===0x5be6b4)return yield* executePlanTask(createNativeGoalNesting(world),owner,token);
    if(address(descriptor.field0)===0x5be5ec)return yield* executePlanTask(createNativeGoalLookAtLover(world),owner,token);
    if(address(descriptor.field0)===0x5be344)return yield* executePlanTask(createNativeGoalChaseFlirt(world),owner,token);
    if(address(descriptor.field0)===0x5be81c)return yield* executePlanTask(createNativeGoalRunawayFlirt(world),owner,token);
    if(address(descriptor.field0)===0x5be434)return yield* executePlanTask(createNativeGoalAdoptionKitFaceoff(world),owner,token);
    if(address(descriptor.field0)===0x5be36c)return yield* executePlanTask(createNativeGoalPeerCombat(world),owner,token,11);
    if(address(descriptor.field0)===0x5bea24)return yield* executePlanTask(createNativeGoalPeerCombat(world),owner,token,106);
    if(address(descriptor.field0)===0x5be3f8)return yield* executePlanTask(createNativeGoalBatEyesExecution(world),owner,token);
    if(address(descriptor.field0)===0x5be2b8)return yield* executePlanTask(createNativeGoalDealWithEnemy(world),owner,token);
    if(address(descriptor.field0)===0x5be420)return yield* executePlanTask(createNativeGoalAdultAndChildTogether(world),owner,token);
    if(address(descriptor.field0)===0x5be3d0)return yield* executePlanTask(createNativeGoalPairedActions(world),owner,token,6);
    if(address(descriptor.field0)===0x5be5b0)return yield* executePlanTask(createNativeGoalPairedActions(world),owner,token,49);
    if(address(descriptor.field0)===0x5be600)return yield* executePlanTask(createNativeGoalPairedActions(world),owner,token,53);
    if(address(descriptor.field0)===0x5be86c)return yield* executePlanTask(createNativeGoalPairedActions(world),owner,token,84);
    if(address(descriptor.field0)===0x5be8d0)return yield* executePlanTask(createNativeGoalPairedActions(world),owner,token,89);
    // Goal66 Nudged544c50..544c87; incoming owner is unused.
    if(address(descriptor.field0)===0x5be6f0){const status=token.field34;token.flag139=1;if(status===0){token.flag138=1;token.field44=61;}else if(status>2&&status<=4)token.field34=5;return;}
    if(address(descriptor.field0)===0x5be204)return yield* executePlanTask(createNativeGoalGiveGiftSolo(world),owner,token);
    if(address(descriptor.field0)===0x5be4fc)return yield* executePlanTask(createNativeGoalHairball(world),owner,token);
    if(address(descriptor.field0)===0x5be1f0)return yield* executePlanTask(createNativeGoalGivingGiftsTogether(world),owner,token);
    if(address(descriptor.field0)===0x5be54c)return yield* executePlanTask(createNativeGoalIdleWithPet(world),owner,token);
    if(address(descriptor.field0)===0x5be470)return yield* executePlanTask(createNativeGoalGravityExecution(world),owner,token);
    if(address(descriptor.field0)===0x5be6a0)return yield* executePlanTask(createNativeGoalNaughtyExecution(world),owner,token);
    if(address(descriptor.field0)===0x5be4e8)return yield* executePlanTask(createNativeGoalGroomOther(world),owner,token);
    if(address(descriptor.field0)===0x5be560)return executeInBasketGoal(owner,token);
    if(address(descriptor.field0)===0x5be268)return yield* executePlanTask(createNativeGoalEmotionalExecution(world),owner,token);
    if(address(descriptor.field0)===0x5be754)return yield* executePlanTask(createNativeGoalPlaySpriteExecution(world),owner,token);
    if(address(descriptor.field0)===0x5be40c)return yield* executePlanTask(createNativeGoalCursorAffectionExecution(world),owner,token);
    if(address(descriptor.field0)===0x5be218)return executeFollowSpriteGoal(token);
    if(address(descriptor.field0)===0x5be254)return executeEnterDoorGoal(owner,token);
    if(address(descriptor.field0)===0x5be5c4)return executeLonelyGoal(owner,token);
    if(address(descriptor.field0)===0x5be588)return executeInvestigateSpriteGoal(owner,token);
    if(address(descriptor.field0)===0x5be498)return yield* executePlanTask(createNativeGoalTugExecution(world),owner,token);
    if(address(descriptor.field0)===0x5be3e4)return executeBeOnLedgeGoal(owner,token);
    if(address(descriptor.field0)===0x5be858){const status=token.field34;token.flag139=1;if(status===0){token.flag138=1;token.field44=78;}else if(status>2&&status<=4)token.field34=5;return;}
    // GoalStalkAttackSprite54dc30..54dc60 preserves flag138 and other plan fields.
    if(address(descriptor.field0)===0x5be95c){const status=token.field34;token.flag139=1;if(status===0)token.field44=92;else if(status>2&&status<=4)token.field34=5;return;}
    if (address(descriptor.field0) === 0x5be538) return yield* executeIdleGoalTask(owner,token);
    if (address(descriptor.field0) === 0x5be4ac) return executeGreetUserGoal(owner,token);
    // Goal37, full53f860..53f8db. Drop precedes publication of Plan53/action404.
    if(address(descriptor.field0)===0x5be4c0){const actor=known(owner?.execution?.field0)?owner:call('castNativeGoalCandidateOwnerToPet',owner,0,0x649510,0x6477a0,1),state=token.field34;token.flag139=1;if(state===0){ownerVirtual(actor,actor.execution.field0,0x3a0,-1,666);token.flag138=1;token.field44=53;token.field68=404;token.field6c=0;token.field70=0;}else if(state>2&&state<=4)token.field34=5;return;}
    if(address(descriptor.field0)===0x5be5d8){const state=token.field34;token.flag139=1;if(state===0){token.flag138=1;token.field44=47;}else if(state>2&&state<=4)token.field34=5;return;}
    if (address(descriptor.field0) === 0x5be628) return executeMarkTerritoryGoal(owner,token);
    if (address(descriptor.field0) === 0x5be72c) return yield* executePauseGoalTask(owner,token);
    if (address(descriptor.field0) === 0x5be934) return yield* executeSSBringPropGoalTask(owner,token);
    if (address(descriptor.field0) === 0x5be948) return executeSSIdleGoal(owner, token);
    if (address(descriptor.field0) === 0x5be8f8) return executeSnubSpriteGoal(token);
    if (address(descriptor.field0) === 0x5be31c) return executeChewOnSpriteGoal(owner, token);
    if (address(descriptor.field0) === 0x5be330) return executeChaseSpriteGoal(owner, token);
    if (address(descriptor.field0) === 0x5be240 || address(descriptor.field0) === 0x5be768) return; //559cd0 RET8: exploreOceanWaves, postMating
    if (NATIVE_SMALL_GOALS.has(address(descriptor.field0))) return executeSmallGoal(token, ...NATIVE_SMALL_GOALS.get(address(descriptor.field0)));
    if (address(descriptor.field0) === 0x5be650) return executeMetascriptGoal(owner, token);
    if (address(descriptor.field0) === 0x5be718) return executePaintedGoal(owner, token);
    if (address(descriptor.field0) === 0x5be484) return executeGreetNewSpeciesGoal(owner, token);
    if (address(descriptor.field0) === 0x5be704) return executeNurseGoal(owner, token);
    if (address(descriptor.field0) === 0x5be2f4) return executeClimbWallGoal(owner, token);
    const handlers=batch2Handlers??=createBatch2Handlers();
    if (handlers.has(address(descriptor.field0))) return handlers.get(address(descriptor.field0))(owner, token);
    // Goal batch 3 (native-goal-batch-3.js): status machines over the acquire plans.
    const batch3Goal=NATIVE_GOAL_BATCH3_NAMES.get(address(descriptor.field0));
    if(batch3Goal!==undefined)return createNativeGoalBatch3(world,{call,cast:input=>known(input?.execution?.field0)?input:call('castNativeGoalCandidateOwnerToPet',input,0,0x649510,0x6477a0,1),ownerVirtual,managerVirtual})[batch3Goal](owner,token);
    if(typeof world.executeNativeGoalVirtual!=="function")throw Error(`Native goal dispatch requires executeNativeGoalVirtual (id${mapped}, table${tableLabel(descriptor.field0)}).`);
    return yield* resolveNativeTaskResultTask(call("executeNativeGoalVirtual", descriptor, owner, token));
  }
  //GoalInBasket541460..541555. Rechecks target after the printed priority change.
  function executeInBasketGoal(input,token){
    const actor=known(input.execution.field0)?input:call('castNativeGoalCandidateOwnerToPet',input,0,0x649510,0x6477a0,1),status=token.field34;
    token.flag139=0;
    if(status===4){token.field34=5;return;}
    if(status===3){
      if(token.field3c!==0){token.field34=5;return;}
      managerVirtual(actor,0xc).field34=0;return managerVirtual(actor,0x14);
    }
    if(status!==0)return;
    token.flag138=1;token.field38=98;managerVirtual(actor,0x28);
    const first=token.field14,table=actor.execution.field0;
    if(Number(ownerVirtual(actor,table,0x35c,first))&255){token.field34=5;return;}
    const target=token.field14,live=actor.execution.field0;
    token.field3c=(Number(ownerVirtual(actor,live,0x358,target))&255)?0:1;
    const phase=token.field3c;
    if(phase===0)token.field44=96;
    else if(phase===1){const action=token.field28;token.field44=40;token.field68=action;}
  }
  //GoalChaseSprite53a420..53a571. Status is captured before flag139. Status0
  //publishes Plan15, copies the goal target past the Empty accessor and stores
  //the +26c target type in +68; retries clear +3c and rerun the manager.
  function executeChaseSpriteGoal(input,token){
    const actor=known(input.execution.field0)?input:call('castNativeGoalCandidateOwnerToPet',input,0,0x649510,0x6477a0,1),status=token.field34;
    token.flag139=1;
    const low=value=>(Number(value)&255)!==0,v=(slot,...args)=>ownerVirtual(actor,actor.execution.field0,slot,...args);
    if(status===0){
      token.field44=15;const target=token.field24,empty=call('getNativeCurrentPet');
      if(target!==empty){const links=createNativeReferenceLink(world);links.assign(token.field40.field8,target);links.assign(token.field8,target);}
      token.field68=Number(v(0x26c,token.field14))&255;return;
    }
    if(status===3){token.field34=5;return;}
    if(status!==4)return;
    if(low(v(0x358,token.field14))||low(v(0x364,token.field14))){token.field34=5;return;}
    token.field134=(token.field134+1)|0;
    if(token.field134>3){token.field34=5;return;}
    managerVirtual(actor,0xc).field34=0;token.field3c=0;return managerVirtual(actor,0x14);
  }
  //GoalChewOnSprite53ab90..53ad2b. Status is captured before flag139. Phase +3c
  //picks Plan96 (+358 accepts the target), Plan64/83 (target held elsewhere) or
  //Plan16 (target is +330c); retries rerun the manager at most three times.
  function executeChewOnSpriteGoal(input,token){
    const actor=known(input.execution.field0)?input:call('castNativeGoalCandidateOwnerToPet',input,0,0x649510,0x6477a0,1),status=token.field34;
    token.flag139=1;
    const low=value=>(Number(value)&255)!==0,v=(slot,...args)=>ownerVirtual(actor,actor.execution.field0,slot,...args);
    if(status===0){
      if(low(v(0x35c,token.field14))){token.field34=5;return;}
      if(low(v(0x358,token.field14)))token.field3c=0;
      else token.field3c=actor.execution.field330c!==token.field14?1:2;
      const phase=token.field3c;
      if(phase===0)token.field44=96;
      else if(phase===1){token.field44=low(v(0x39c))&&low(v(0x330,token.field14))&&call('getShell').field30!==0?83:64;token.field68=0;token.field6c=0;}
      else if(phase===2)token.field44=16;
      return;
    }
    if(status===3){if(token.field3c<2){managerVirtual(actor,0xc).field34=0;return managerVirtual(actor,0x14);}v(0x3a0,10,666);token.field34=5;return;}
    if(status!==4)return;
    if(low(v(0x358,token.field14))||low(v(0x364,token.field14))){token.field34=5;return;}
    token.field134=(token.field134+1)|0;
    if(token.field134>3){token.field34=5;return;}
    managerVirtual(actor,0xc).field34=0;return managerVirtual(actor,0x14);
  }
  //Status-only goal executes: status is read before +139; status0 publishes the
  //plan, optional +138 and +68.. copies (null stores zero); status3/4 finish with5.
  function executeSmallGoal(token,flag139,flag138,plan,values){
    const status=token.field34;token.flag139=flag139;
    if(status===0){
      if(flag138!==null)token.flag138=flag138;token.field44=plan;
      const copied=values.map(field=>field===null?0:token[field]);copied.forEach((value,i)=>{token['field'+(0x68+i*4).toString(16)]=value;});
    }else if(status>2&&status<=4)token.field34=5;
  }
  const goalPet=input=>known(input.execution.field0)?input:call('castNativeGoalCandidateOwnerToPet',input,0,0x649510,0x6477a0,1);
  const goalLow=value=>(Number(value)&255)!==0;
  //GoalMetascript543270..5432d5: Plan53 with +28/+2c/+30; status3/4 marks the
  //manager's current goal (+c), not necessarily this token, with5.
  function executeMetascriptGoal(input,token){
    const actor=goalPet(input),status=token.field34;token.flag139=1;
    if(status===0){token.field68=token.field28;token.field44=53;token.field6c=token.field2c;token.field70=token.field30;}
    else if(status>2&&status<=4)managerVirtual(actor,0xc).field34=5;
  }
  //GoalPainted545080..5450eb: an infant (Pet+47c, age<6) finishes immediately.
  function executePaintedGoal(input,token){
    const actor=goalPet(input),status=token.field34;token.flag139=0;
    if(status===0){if(goalLow(ownerVirtual(actor,actor.execution.field0,0x47c))){token.field34=5;return;}token.flag138=1;token.field44=63;}
    else if(status>2&&status<=4)token.field34=5;
  }
  //GoalGreetNewSpecies53f350..53f3c8: +3a0(-1,666) then Plan53 action399.
  function executeGreetNewSpeciesGoal(input,token){
    const actor=goalPet(input),status=token.field34;token.flag139=1;
    if(status===0){ownerVirtual(actor,actor.execution.field0,0x3a0,-1,666);token.flag138=1;token.field44=53;token.field68=399;token.field6c=1;token.field70=0;}
    else if(status>2&&status<=4)token.field34=5;
  }
  //GoalNurse544fa0..545029: raises the current goal's +38 to at least100, then
  //Plan62 with +68 = !Pet+47c (not an infant).
  function executeNurseGoal(input,token){
    const actor=goalPet(input),status=token.field34;token.flag139=0;
    if(status===0){const current=managerVirtual(actor,0xc);if(current.field38<100)current.field38=100;token.flag138=0;token.field44=62;token.field68=goalLow(ownerVirtual(actor,actor.execution.field0,0x47c))?0:1;}
    else if(status>2&&status<=4)token.field34=5;
  }
  //GoalClimbWall53b1a0..53b22e: Plan18 with +28; status4 retries through the
  //manager at most three times while +28 is zero.
  function executeClimbWallGoal(input,token){
    const actor=goalPet(input),status=token.field34;token.flag139=0;
    if(status===0){token.field44=18;token.field68=token.field28;return;}
    if(status===3){token.field34=5;return;}
    if(status!==4)return;
    if(token.field28!==0){token.field34=5;return;}
    token.field134=(token.field134+1)|0;
    if(token.field134>3){token.field34=5;return;}
    managerVirtual(actor,0xc).field34=0;return managerVirtual(actor,0x14);
  }
  //Goal batch2 executes, keyed by descriptor table. Status 0 publishes the plan;
  //3/4 finish or retry through the manager. comfortPet53b5b0 mothering5435b0
  //jumpThroughHoop542010 motheringGroom543940 nipAtPet544b40 sinkDrink54ab50
  //rideOnSprite5485c0 playFetch545990 bringToyInShame537c70 actNeglected5364a0
  //reactToYesNo547e30 propUsed546b40 newbornWriggle5448b0 watchObject551290
  //goToSprite53e730 spraySprite54d1c0 switchSprite54ea30 mountSprite543a20.
  //575010 (newborn age bound) is xor eax,eax; watch/switch read [manager+14]
  //directly, the others use manager+c.
  function createBatch2Handlers(){
    const ov=(actor,slot,...args)=>ownerVirtual(actor,actor.execution.field0,slot,...args),low=value=>(Number(value)&255)!==0,nil=value=>value===null||value===0||value===undefined;
    const draw=()=>randomSample(()=>call('nextRandom'))>>2,rand2=(lo,hi)=>{const span=(hi-lo)|0;return span<=0?lo:((draw()%((span+1)|0))+lo)|0;};
    const assign=(record,target)=>createNativeReferenceLink(world).assign(record,nil(target)?null:target);
    const finish=token=>{const status=token.field34;if(status>2&&status<=4)token.field34=5;};
    const current=actor=>managerVirtual(actor,0xc),retry=actor=>{current(actor).field34=0;return managerVirtual(actor,0x14);};
    const direct=actor=>actor.execution.field3d50.field14[0];
    const cursor=()=>'global66a338'in world?world.global66a338:call('getNativeCursorSprite4ba5a0');
    const half=value=>Math.trunc((value|0)/2)|0;
    return new Map([
      [0x5be2cc,(input,token)=>{const actor=goalPet(input);token.flag139=1;if(token.field34!==0)return finish(token);
        token.flag138=1;token.field44=19;const peer=token.field24,mine=Number(ov(actor,0x920,peer))&255,theirs=Number(ov(peer,0x920,actor))&255;
        if(mine?theirs:!theirs){token.field34=5;return;}token.field68=mine;}],
      [0x5be664,(input,token)=>{token.flag139=0;if(token.field34!==0)return finish(token);
        token.flag138=1;token.field44=54;assign(token.field40.field18,token.field24);const roll=draw()%100;token.field6c=432;token.field68=roll>=50?-2:0;}],
      [0x5be59c,(input,token)=>{const actor=goalPet(input),status=token.field34;token.flag139=0;
        if(status===3||status===4){token.field34=5;return;}if(status!==0)return;
        if(!low(ov(actor,0x330,token.field14))){token.field34=5;return;}if(token.field3c!==0)return;
        token.field44=43;assign(token.field40.field8,token.field14);}],
      [0x5be678,(input,token)=>{token.flag139=0;if(token.field34!==0)return finish(token);
        token.flag138=1;token.field44=54;assign(token.field40.field18,token.field24);token.field68=-2;token.field6c=433;}],
      [0x5be6dc,(input,token)=>{const actor=goalPet(input),status=token.field34;token.flag139=1;
        if(status===4){token.field34=5;return;}
        if(status===3){if(token.field3c!==0){if(world.nativeAffinityRules)nativeAffinityAfterGoal(world,actor,token);token.field34=5;return;}current(actor).field34=0;token.field3c=1;return managerVirtual(actor,0x14);} //the nip is done: Affinity Goals' friendsFallOut (port addition, native-affinity-rules.js)
        if(status!==0)return;
        if(token.field3c===0){ov(actor,0x3a0,-1,666);ov(actor,0x808,token,20,27,60);return;}
        if(token.field3c===1){token.field44=60;token.field68=token.field28;}}],
      [0x5be880,(input,token)=>{const actor=goalPet(input);token.flag139=0;if(token.field34!==0)return finish(token);
        token.flag138=1;ov(actor,0x3a0,-1,666);token.field44=5;assign(token.field40.field8,call('getNativeCurrentPet'));token.field68=0;}],
      [0x5be7e0,(input,token)=>{const actor=goalPet(input),status=token.field34;token.flag139=0;
        if(status===0){token.field44=token.field134!==0?96:72;return;}
        if(status===3){token.field34=5;return;}if(status!==4)return;
        if(token.field134!==0||!nil(ov(actor,0x33c,token.field14))){token.field34=5;return;}
        if(draw()%100<50)token.field134=1;return retry(actor);}],
      [0x5be740,(input,token)=>{const actor=goalPet(input),status=token.field34;token.flag139=1;
        if(status===4){token.field34=5;return;}
        if(status===3){if(token.field3c>=1){token.field34=5;return;}return retry(actor);}
        if(status!==0)return;
        if(low(ov(actor,0x35c,token.field14))){token.field34=5;return;}
        token.field3c=low(ov(actor,0x358,token.field14))?0:1;token.field44=token.field3c===0?96:65;}],
      [0x5be3a8,(input,token)=>{const actor=goalPet(input),status=token.field34;token.flag139=0;
        if(status===4){token.field34=5;return;}
        if(status===3){if(token.field3c!==0){token.field34=5;return;}return retry(actor);}
        if(status!==0)return;
        token.flag138=1;if(low(ov(actor,0x358,token.field14))||low(ov(actor,0x330,token.field14))){token.field34=5;return;}
        token.field3c=actor.execution.field330c===token.field14?1:0;
        if(token.field3c===0){token.field44=64;token.field68=0;token.field6c=0;}else token.field44=7;}],
      [0x5be448,(input,token)=>{token.flag139=0;if(token.field34!==0)return finish(token);
        token.flag138=1;token.field44=0;const sprite=cursor();assign(token.field40.field18,sprite);assign(token.field40.field8,sprite);}],
      [0x5be7cc,(input,token)=>{const actor=goalPet(input),status=token.field34;token.flag139=0;
        const retryOnce=()=>{if(token.field28!==0&&token.field3c===0){token.field3c=1;return retry(actor);}token.field34=5;};
        if(status===4){current(actor).field34=5;return;}
        if(status===3)return retryOnce();if(status!==0)return;
        if(token.field3c===0){if(token.field28!==0){token.field44=53;token.field68=403;return;}ov(actor,0x3a0,rand2(10,20),666);token.field44=88;token.field68=510;token.field6c=0;return;}
        if(token.field3c===1){token.field44=25;token.field68=1;token.field6c=0;return;}
        return retryOnce();}],
      [0x5be77c,(input,token)=>{const actor=goalPet(input),status=token.field34;token.flag139=1;
        if(status>2&&status<=4){current(actor).field34=5;return;}if(status!==0)return;
        token.field44=34;assign(token.field40.field8,token.field14);assign(token.field40.field18,token.field24);token.field68=1;token.field6c=half(actor.execution.field3e04);}],
      [0x5be6c8,(input,token)=>{const actor=goalPet(input);token.flag139=0;if(token.field34!==0)return finish(token);
        token.flag138=1;ov(actor,0x3bc);token.field44=53;const brain=actor.execution.field4b64.field9b0;
        const age=world.getPetUpdateBrainValue===undefined?getNativePetUpdateBrainValue(actor,brain,0x160,world):call('getPetUpdateBrainValue',actor,brain,0x160);
        const wriggle=()=>{token.field68=429;token.field6c=0;token.field70=0;};
        if(age<=0||draw()%100>=((age+age)|0))return wriggle(); //cmp age,575010()=0; jle
        if(draw()%100<25){token.field44=59;token.field6c=0;token.field70=0;return;}
        token.field68=42;token.field6c=0;token.field70=0;}],
      [0x5bea10,(input,token)=>{const actor=goalPet(input),status=token.field34;token.flag139=1;
        const retryOnce=()=>{if(token.field3c!==0){token.field34=5;return;}token.field3c=1;direct(actor).field34=0;return managerVirtual(actor,0x14);};
        if(status===4){token.field34=5;return;}if(status===3)return retryOnce();if(status!==0)return;
        token.flag138=1;
        if(token.field3c===0){token.field44=34;assign(token.field40.field8,token.field14);token.field68=0;token.field6c=(actor.execution.field3e04<<1)|0;token.field70=1;return;}
        if(token.field3c===1){ov(actor,0x6c0,token.field14);token.field44=53;token.field68=462;token.field6c=1;token.field70=0;return;}
        return retryOnce();}],
      [0x5be45c,(input,token)=>{const actor=goalPet(input),status=token.field34;token.flag139=1;
        if(status>2&&status<=4){current(actor).field34=5;return;}if(status!==0)return;
        token.field44=34;assign(token.field40.field8,token.field14);assign(token.field40.field18,token.field24);token.field68=1;
        const distance=token.field28;token.field6c=distance===0||distance===-1?half(actor.execution.field3e04):distance;token.field70=1;}],
      [0x5be920,(input,token)=>{const actor=goalPet(input),status=token.field34;token.flag139=1;
        if(status===4){token.field34=5;return;}
        if(status===3){if(token.field3c>=2){token.field34=5;return;}return retry(actor);}
        if(status!==0)return;
        token.flag138=1;if(low(ov(actor,0x35c,token.field14))){token.field34=5;return;}
        token.field3c=low(ov(actor,0x358,token.field14))?0:actor.execution.field330c===token.field14?2:1;
        if(token.field3c===0)token.field44=96;
        else if(token.field3c===1){token.field44=low(ov(actor,0x39c))&&low(ov(actor,0x330,token.field14))&&call('getShell').field30!==0?83:64;token.field68=0;token.field6c=0;}
        else token.field44=89;}],
      [0x5be998,(input,token)=>{const actor=goalPet(input),status=token.field34;token.flag139=1;
        if(status===4){direct(actor).field34=5;return;}
        if(status===3){if(token.field3c>=3){direct(actor).field34=5;return;}direct(actor).field34=0;return managerVirtual(actor,0x14);}
        if(status!==0)return;
        if(low(ov(actor,0x35c,token.field14))){direct(actor).field34=5;return;}
        token.field3c=low(ov(actor,0x358,token.field14))?1:actor.execution.field330c===token.field14?3:2;
        if(token.field3c===1)token.field44=96;
        else if(token.field3c===2){token.field44=low(ov(actor,0x330,token.field14))&&call('getShell').field30!==0?83:64;token.field68=0;token.field6c=0;}
        else token.field44=97;}],
      [0x5be68c,(input,token)=>{const actor=goalPet(input);token.flag139=1;if(token.field34!==0)return finish(token);
        token.flag138=1;token.field44=55;const peer=token.field24,empty=call('getNativeCurrentPet');
        if(peer!==empty){assign(token.field40.field8,peer);assign(token.field8,peer);}
        if(low(ov(actor,0x26c,token.field40.field14))){const goal=managerVirtual(token.field14,0xc);if(goal.field4===60&&goal.field28===token.field28)token.field28=goal.field28===0?1:0;}
        token.field68=token.field28;}],
    ]);
  }
  //GoalSnubSprite54ca50..54cb2a: Plan86 with both target references taken
  //across the Empty accessor; status3/4 finishes with5.
  function executeSnubSpriteGoal(token){
    const status=token.field34;token.flag139=1;
    if(status===0){
      token.flag138=1;token.field44=86;const target=token.field24,empty=call('getNativeCurrentPet');
      if(target!==empty){const links=createNativeReferenceLink(world);links.assign(token.field40.field8,target);links.assign(token.field8,target);}
    }else if(status>2&&status<=4)token.field34=5;
  }
  //GoalFollowSprite53d960..53da45. No RTTI or automatic frame: the
  //second target is captured across the Empty accessor and both assignments.
  function executeFollowSpriteGoal(token){
    const status=token.field34;token.flag139=1;
    if(status===0){
      token.field44=29;const target=token.field24,empty=call('getNativeCurrentPet');
      if(target!==empty){const links=createNativeReferenceLink(world);links.assign(token.field40.field8,target);links.assign(token.field8,target);}
      const distance=token.field28,action=token.field2c,mode=token.field30;
      token.field68=distance;token.field6c=action;token.field70=mode;
    }else if(status>2&&status<=4)token.field34=5;
  }
  //GoalEnterPetDoor53cc30..53cc9a reloads status after its screen gate.
  function executeEnterDoorGoal(input,token){
    const actor=known(input.execution.field0)?input:call('castNativeGoalCandidateOwnerToPet',input,0,0x649510,0x6477a0,1);
    token.flag139=0;
    if(Number(ownerVirtual(actor,actor.execution.field0,0x930))&255)token.field34=4;
    const status=token.field34;
    if(status===0){token.flag138=1;token.field44=26;}
    else if(status>2&&status<=4)token.field34=5;
  }
  //GoalLonely5422c0..542370: lonely action followed by one follow plan.
  function executeLonelyGoal(input,token){
    const actor=known(input.execution.field0)?input:call('castNativeGoalCandidateOwnerToPet',input,0,0x649510,0x6477a0,1),status=token.field34;
    token.flag139=1;
    if(status===4){token.field34=5;return;}
    if(status===3){const phase=token.field3c;if(phase>=1){token.field34=5;return;}token.field3c=(phase+1)|0;managerVirtual(actor,0xc).field34=0;return managerVirtual(actor,0x14);}
    if(status!==0)return;
    const phase=token.field3c;token.flag138=1;
    if(phase===0)token.field44=46;
    else if(phase===1){token.field44=29;token.field68=actor.execution.field3e04;token.field6c=505;token.field70=0;}
  }
  //GoalInvestigateSprite541a40..541b33. Status is captured before flag139;
  //the retry arm resets the live first goal and reloads the owner manager.
  function executeInvestigateSpriteGoal(input,token){
    const actor=known(input.execution.field0)?input:call('castNativeGoalCandidateOwnerToPet',input,0,0x649510,0x6477a0,1),status=token.field34;
    token.flag139=1;
    if(status===4){token.field34=5;return;}
    if(status===3){if(token.field3c>=1){token.field34=5;return;}managerVirtual(actor,0xc).field34=0;return managerVirtual(actor,0x14);}
    if(status!==0)return;
    const low=value=>(Number(value)&255)!==0,v=(slot,...args)=>ownerVirtual(actor,actor.execution.field0,slot,...args),target=()=>{const peer=token.field14;return ownerVirtual(peer,peer.execution.field0,0x260);};
    if(low(v(0x35c,token.field14))&&!low(target())){token.field34=5;return;}
    token.field3c=low(v(0x358,token.field14))&&!low(target())?0:1;
    const phase=token.field3c;
    if(phase===0)token.field44=96;else if(phase===1)token.field44=42;
  }
  function* executePlanTask(implementation,...args){
    return yield* resolveNativeTaskResultTask(implementation.executeTask===undefined?implementation.execute(...args):implementation.executeTask(...args));
  }
  function* dispatchPlanTask(owner, plan) {
    const mapped = ownerVirtual(owner, owner.execution.field0, 0x458, plan.field4);
    const registry = world?.getNativePlanRegistry === undefined ? getNativePlanRegistry(world) : call("getNativePlanRegistry");
    if (mapped < 0 || mapped >= registry.field4) return;
    const descriptor = registry.field0[mapped];
    if (descriptor === null) return;
    if (descriptor === undefined) throw new Error(`Native plan registry read outside initialized storage: ${mapped}.`);
    if(nativeSnowRunAndSlideKind(descriptor.field0)==='plan')return yield* createNativeSnowSceneRunAndSlide(world).executePlanTask(descriptor,owner,plan);
    if(nativeDogbedBehaviorKind(descriptor.field0)==='plan')return yield* createNativeLegacyDogbedBehavior(world).executePlanTask(descriptor,owner,plan);
    if(nativeSkateboardBehaviorKind(descriptor.field0)==='plan')return yield* createNativeLegacySkateboardBehavior(world).executePlanTask(descriptor,owner,plan);
    if(nativeSledBehaviorKind(descriptor.field0)==='plan')return yield* createNativeSledBehavior(world).executePlanTask(descriptor,owner,plan);
    if(nativeSpecialBreedBehavior(descriptor.field0)?.kind==='plan')return yield* createNativeSpecialBreedBehavior(world).executePlanTask(descriptor,owner,plan); //Bunny/Pig module plans
    if(isNativePlushBehaviorTable(descriptor.field0))return yield* createNativePlushBehavior(world).executePlanTask(descriptor,owner,plan); //Plush module plans
    if(isNativeMusicBoxBehaviorTable(descriptor.field0))return yield* createNativeMusicBoxBehavior(world).executePlanTask(descriptor,owner,plan); //MusicBox_plan 35f0
    if(address(descriptor.field0)===0x5bed88)return yield* createNativePlanMate(world).executeTask(owner,plan);
    if(address(descriptor.field0)===0x5beb18)return yield* executePlanTask(createNativePlanCircleTogether(world),owner,plan);
    if(address(descriptor.field0)===0x5beac8)return yield* executePlanTask(createNativePlanDropZone(world),owner,plan);
    if(address(descriptor.field0)===0x5bef48)return yield* executePlanTask(createNativePlanSleepOnSprite(world),owner,plan);
    if(address(descriptor.field0)===0x5bef58)return yield* executePlanTask(createNativePlanSleepTogether(world),owner,plan);
    if(address(descriptor.field0)===0x5bed48)return yield* executePlanTask(createNativePlanLookAtLover(world),owner,plan);
    if(address(descriptor.field0)===0x5beb48)return yield* executePlanTask(createNativePlanChaseFlirt(world),owner,plan);
    if(address(descriptor.field0)===0x5beef8)return yield* executePlanTask(createNativePlanRunawayFlirt(world),owner,plan);
    if(address(descriptor.field0)===0x5bee68)return yield* executePlanTask(createNativePlanPlayWithCapturedSprite(world),owner,plan);
    if(address(descriptor.field0)===0x5bebf8)return yield* executePlanTask(createNativePlanAmbushPet(world),owner,plan);
    if(address(descriptor.field0)===0x5beb78)return yield* executePlanTask(createNativePlanPeerCombat(world),owner,plan,11);
    if(address(descriptor.field0)===0x5bf0a0)return yield* executePlanTask(createNativePlanPeerCombat(world),owner,plan,109);
    if(address(descriptor.field0)===0x5bec18)return yield* executePlanTask(createNativePlanAdoptionKitFaceoff(world),owner,plan);
    if(address(descriptor.field0)===0x5bee18)return yield* executePlanTask(createNativePlanNudged(world),owner,plan);
    if(address(descriptor.field0)===0x5bee98)return yield* executePlanTask(createNativePlanPushWithNose(world),owner,plan);
    if(address(descriptor.field0)===0x5bebc8)return yield* executePlanTask(createNativePlanBringSpriteToSprite(world),owner,plan);
    if(address(descriptor.field0)===0x5bef78)return yield* executePlanTask(createNativePlanSnagHangFromSprite(world),owner,plan);
    if(address(descriptor.field0)===0x5bec98)return yield* executePlanTask(createNativePlanHairball(world),owner,plan);
    if(address(descriptor.field0)===0x5bea38)return yield* executePlanTask(createNativePlanGivingGifts(world),owner,plan);
    if(address(descriptor.field0)===0x5bedd8)return yield* executePlanTask(createNativePlanNaughtyMakeAMess(world),owner,plan);
    if(address(descriptor.field0)===0x5bede8)return yield* executePlanTask(createNativePlanNaughtyMetascript(world),owner,plan);
    if(address(descriptor.field0)===0x5bed68)return yield* executePlanTask(createNativePlanMaltoScript(world),owner,plan);
    if(address(descriptor.field0)===0x5bec08)return yield* executePlanTask(createNativePlanCursorAffection(world),owner,plan);
    if(address(descriptor.field0)===0x5bec38)return yield* executePlanTask(createNativePlanWantAttention(world),owner,plan); //PlanWantAttention 56d4f0
    if(address(descriptor.field0)===0x5bebe8)return yield* executePlanTask(createNativePlanBatEyes(world),owner,plan);
    if(address(descriptor.field0)===0x5becc8)return yield* executePlanTask(createNativePlanInBasket(world),owner,plan);
    if(address(descriptor.field0)===0x5bea98)return yield* executePlanTask(createNativePlanEmotional(world),owner,plan);
    if(address(descriptor.field0)===0x5bea88)return yield* executePlanTask(createNativePlanEnterPetDoor(world),owner,plan);
    if(address(descriptor.field0)===0x5bea58)return yield* executePlanTask(createNativePlanFollowSprite(world),owner,plan);
    if(address(descriptor.field0)===0x5bed28)return yield* executePlanTask(createNativePlanLonely(world),owner,plan);
    if(address(descriptor.field0)===0x5bf048)return yield* executePlanTask(createNativePlanSwatSprite(world),owner,plan);
    if(address(descriptor.field0)===0x5bece8)return yield* executePlanTask(createNativePlanInvestigateSprite(world),owner,plan);
    if(address(descriptor.field0)===0x5beb58)return yield* executePlanTask(createNativePlanCatNap(world),owner,plan);
    if(address(descriptor.field0)===0x5bea48)return yield* executePlanTask(createNativePlanSocialApproach(world),owner,plan);
    if(address(descriptor.field0)===0x5beba8)return yield* executePlanTask(createNativePlanBounceOffShelf(world),owner,plan);
    if(address(descriptor.field0)===0x5befa8)return yield* executePlanTask(createNativePlanSnubSprite(world),owner,plan);
    if(address(descriptor.field0)===0x5bed58)return yield* executePlanTask(createNativePlanLureMouse(world),owner,plan);
    if(address(descriptor.field0)===0x5beea8)return yield* executePlanTask(createNativePlanPutToBed(world),owner,plan);
    if(address(descriptor.field0)===0x5bf080)return yield* executePlanTask(createNativePlanTugOnSprite(world),owner,plan);
    if(address(descriptor.field0)===0x5bef08)return yield* executePlanTask(createNativePlanRunAwayFromSprite(world),owner,plan);
    if(address(descriptor.field0)===0x5befc8)return yield* executePlanTask(createNativePlanSprayed(world),owner,plan);
    if(address(descriptor.field0)===0x5bf090)return yield* executePlanTask(createNativePlanWatchClouds(world),owner,plan);
    if(address(descriptor.field0)===0x5bf028)return yield* executePlanTask(createNativePlanSuckleSprite(world),owner,plan);
    if(address(descriptor.field0)===0x5beed8)return yield* executePlanTask(createNativePlanRollOnGround(world),owner,plan);
    if(address(descriptor.field0)===0x5bea68)return yield* executePlanTask(createNativePlanFierceInfant(world),owner,plan);
    if(address(descriptor.field0)===0x5beb28)return yield* executePlanTask(createNativePlanChewOnSprite(world),owner,plan);
    if(address(descriptor.field0)===0x5beca8)return yield* executePlanTask(createNativePlanBatchJ(world,38),owner,plan);
    if(address(descriptor.field0)===0x5bf018)return yield* executePlanTask(createNativePlanBatchJ(world,93),owner,plan);
    if(address(descriptor.field0)===0x5bec48)return yield* executePlanTask(createNativePlanBatchJ(world,32),owner,plan);
    if(address(descriptor.field0)===0x5bee88)return yield* executePlanTask(createNativePlanBatchJ(world,68),owner,plan);
    if(address(descriptor.field0)===0x5beeb8)return yield* executePlanTask(createNativePlanBatchJ(world,71),owner,plan);
    if(address(descriptor.field0)===0x5bec88)return yield* executePlanTask(createNativePlanBatchJ(world,36),owner,plan);
    if(address(descriptor.field0)===0x5beab8)return yield* executePlanTask(createNativePlanBatchJ(world,23),owner,plan);
    if(address(descriptor.field0)===0x5becb8)return yield* executePlanTask(createNativePlanBatchJ(world,39),owner,plan);
    if(address(descriptor.field0)===0x5bec78)return yield* executePlanTask(createNativePlanBatchJ(world,35),owner,plan);
    if(address(descriptor.field0)===0x5bed08)return yield* executePlanTask(createNativePlanBatchJ(world,44),owner,plan);
    if(address(descriptor.field0)===0x5bec58)return yield* executePlanTask(createNativePlanGoToOpenFullscreenArea(world),owner,plan);
    if(address(descriptor.field0)===0x5beae8)return yield* executePlanTask(createNativePlanDefendToy(world),owner,plan);
    if(address(descriptor.field0)===0x5bef18)return yield* executePlanTask(createNativePlanScarePet(world),owner,plan);
    if(address(descriptor.field0)===0x5bedb8)return yield* executePlanTask(createNativePlanMountSprite(world),owner,plan);
    if(address(descriptor.field0)===0x5bee58)return yield* executePlanTask(createNativePlanPlayFetch(world),owner,plan);
    if(address(descriptor.field0)===0x5bf0f0)return yield* executePlanTask(createNativePlanTrickPreWait(world),owner,plan);
    if(address(descriptor.field0)===0x5bf0d0)return yield* executePlanTask(createNativePlanTrickPerform(world,true),owner,plan);
    if(address(descriptor.field0)===0x5bf0e0)return yield* executePlanTask(createNativePlanTrickPerform(world,false),owner,plan);
    if(address(descriptor.field0)===0x5bf0b0)return yield* executePlanTask(createNativePlanTrickSprite(world,99),owner,plan);
    if(address(descriptor.field0)===0x5bf0c0)return yield* executePlanTask(createNativePlanTrickSprite(world,100),owner,plan);
    if(address(descriptor.field0)===0x5bf100)return yield* executePlanTask(createNativePlanTrickSprite(world,104),owner,plan);
    if(address(descriptor.field0)===0x5bf110)return yield* executePlanTask(createNativePlanTrickSprite(world,105),owner,plan);
    if(address(descriptor.field0)===0x5bee28)return yield* executePlanTask(createNativePlanNurse(world),owner,plan);
    if(address(descriptor.field0)===0x5beec8)return yield* executePlanTask(createNativePlanRideOnSprite(world),owner,plan);
    if(address(descriptor.field0)===0x5bec28)return yield* executePlanTask(createNativePlanActNeglected(world),owner,plan);
    if(address(descriptor.field0)===0x5bebb8)return yield* executePlanTask(createNativePlanBringToyInShame(world),owner,plan);
    if(address(descriptor.field0)===0x5beaf8)return yield* executePlanTask(createNativePlanComfortPet(world),owner,plan);
    if(address(descriptor.field0)===0x5becf8)return yield* executePlanTask(createNativePlanJumpThroughHoop(world),owner,plan);
    if(address(descriptor.field0)===0x5beda8)return yield* executePlanTask(createNativePlanMothering(world),owner,plan);
    if(address(descriptor.field0)===0x5beb88)return yield* executePlanTask(createNativePlanCarryPet(world),owner,plan);
    if(address(descriptor.field0)===0x5bead8)return yield* executePlanTask(createNativePlanDig(world),owner,plan);
    if(address(descriptor.field0)===0x5bedf8)return yield* executePlanTask(createNativePlanNewbornCrawl(world),owner,plan);
    if(address(descriptor.field0)===0x5bee08)return yield* executePlanTask(createNativePlanNipAtPet(world),owner,plan);
    if(address(descriptor.field0)===0x5befd8)return yield* executePlanTask(createNativePlanSpraySprite(world),owner,plan);
    if(address(descriptor.field0)===0x5bf058)return yield* executePlanTask(createNativePlanSwitchSprite(world),owner,plan,descriptor);
    if(address(descriptor.field0)===0x5beb38)return yield* executePlanTask(createNativePlanChaseSprite(world),owner,plan);
    if(address(descriptor.field0)===0x5beaa8)return yield* executePlanTask(createNativePlanEatDrinkFromBowl(world),owner,plan);
    if(address(descriptor.field0)===0x5becd8)return yield* executePlanTask(createNativePlanInsanity(world),owner,plan);
    if(address(descriptor.field0)===0x5bf070)return yield* executePlanTask(createNativePlanTossSpriteWithPet(world),owner,plan);
    if(address(descriptor.field0)===0x5bee38)return yield* executePlanTask(createNativePlanPainted(world),owner,plan);
    if(address(descriptor.field0)===0x5bef98)return yield* executePlanTask(createNativePlanSniffSprite(world),owner,plan);
    if(address(descriptor.field0)===0x5bf038)return yield* executePlanTask(createNativePlanSunYourself(world),owner,plan);
    if(address(descriptor.field0)===0x5beb08)return yield* executePlanTask(createNativePlanClimbWall(world),owner,plan);
    if(address(descriptor.field0)===0x5beee8)return yield* executePlanTask(createNativePlanRunAround(world),owner,plan);
    if (address(descriptor.field0) === 0x5beb68) return yield* executePlanTask(createNativePlanCatMoment(world),owner,plan);
    if(address(descriptor.field0)===0x5bed38)return yield* executeLookAroundAtToysPlanTask(owner,plan);
    if (address(descriptor.field0) === 0x5bed78) return yield* executePlanTask(createNativePlanMarkTerritory(world),owner,plan);
    if (address(descriptor.field0) === 0x5bed98) return yield* executeMetascriptPlanTask(owner,plan);
    if (address(descriptor.field0) === 0x5bebd8) return yield* executePlanTask(createNativePlanBeOnLedge(world),owner,plan);
    if (address(descriptor.field0) === 0x5bef28) return yield* executePlanTask(createNativePlanSharpenClaws(world),owner,plan);
    if (address(descriptor.field0) === 0x5bee48) return yield* executePlanTask(createNativePlanPickUpSprite(world),owner,plan);
    if (address(descriptor.field0) === 0x5bec68) return yield* executePlanTask(createNativePlanGoToSprite(world),owner,plan);
    if (address(descriptor.field0) === 0x5befe8) return yield* executePlanTask(createNativePlanSSBringProp(world),owner,plan);
    if (address(descriptor.field0) === 0x5bf008) return yield* executePlanTask(createNativePlanStalkAttackSprite(world),owner,plan);
    if (address(descriptor.field0) === 0x5beff8) return yield* executeSSIdlePlanTask(owner, plan);
    if (address(descriptor.field0) === 0x5beb98) return yield* executePlanTask(createNativePlanCaptureSprite(world),owner,plan);
    if(world.executeNativePlanVirtualTask!==undefined)return yield* resolveNativeTaskResultTask(call("executeNativePlanVirtualTask",descriptor,owner,plan));
    if(typeof world.executeNativePlanVirtual!=="function")throw Error(`Native goal dispatch requires executeNativePlanVirtual (id${mapped}, table${tableLabel(descriptor.field0)}, phase${plan.field38}).`);
    return yield* resolveNativeTaskResultTask(call("executeNativePlanVirtual", descriptor, owner, plan));
  }
  // GoalGreetUser53f420..53f54c: face the cursor, then one Metascript.
  // The embedded Plan starts at+40; its target reference is at+48.
  function executeGreetUserGoal(input,token){
    const owner=known(input?.execution?.field0)?input:call('castNativeGoalCandidateOwnerToPet',input,0,0x649510,0x6477a0,1),status=token.field34;
    token.flag139=1;
    if(status===0){
      const iteration=token.field3c;token.flag138=1;
      if(iteration===0){
        token.field44=34;
        const cursor='global66a338'in world?world.global66a338:call('getNativeCursorSprite4ba5a0');
        createNativeReferenceLink(world).assign(token.field40.field8,cursor===0?null:cursor);
        token.field68=0;token.field6c=owner.execution.field3e04;token.field70=1;
      }else if(iteration===1){
        token.field44=53;
        const shell=world.getShlGlobals===undefined?call('getScriptCallbackGlobals',owner):call('getShlGlobals'),mode=shell.field30;
        token.field6c=1;token.field70=1;token.field68=mode===null||mode===0?600:398;
      }
      return;
    }
    if(status<=2||status>4)return;
    const iteration=token.field3c;
    if(iteration<1){token.field3c=(iteration+1)|0;managerVirtual(owner,0xc).field34=0;managerVirtual(owner,0x14);}
    else token.field34=5;
  }
  // PlanLookAroundAtToys55eb10..55ebdc; owner6bc4f4a00..4f4a26.
  // GoalBeOnLedge537800..5378f5; retry only when the current plan phase is not3.
  function executeBeOnLedgeGoal(input,token){
    const owner=known(input?.execution?.field0)?input:call('castNativeGoalCandidateOwnerToPet',input,0,0x649510,0x6477a0,1),status=token.field34;token.flag139=0;
    if(status===0){token.flag138=1;token.field44=5;const target=token.field14;createNativeReferenceLink(world).assign(token.field40.field18,target===0?null:target);const value=token.field28;token.field6c=1;token.field68=value;return;}
    if(status===3){token.field34=5;return;}
    if(status!==4)return;
    if(managerVirtual(owner,0xc).field78===3){token.field34=5;return;}
    const iteration=(token.field134+1)|0;token.field134=iteration;
    if(iteration>3){token.field34=5;return;}
    managerVirtual(owner,0xc).field34=0;managerVirtual(owner,0x14);
  }
  function* executeLookAroundAtToysPlanTask(input,plan){
    const owner=known(input?.execution?.field0)?input:call('castNativeGoalCandidateOwnerToPet',input,0,0x649510,0x6477a0,1),state=plan.field34,id=plan.field4;
    if(state===0)plan.field34=1;
    const phase=plan.field38;
    if(phase===0)yield* ownerVirtualTask(owner,owner.execution.field0,0x6bc,1);
    else if(phase===4){const goal=yield* managerVirtualTask(owner,0xc),target=goal.field14,table=owner.execution.field0,empty=call('getNativeCurrentPet');ownerVirtual(owner,table,0x8a8,target,empty,1,0);yield* managerVirtualTask(owner,0x54);return;}
    if(id!==plan.field4)return;
    const remainder=plan.field38%4;
    if(remainder===2){plan.field34=5;yield* managerVirtualTask(owner,0x50,plan);}else if(remainder===3)yield* managerVirtualTask(owner,0x58);
  }
  // PlanMetascript5604e0..56067b, including native phase jump tables.
  function* executeMetascriptPlanTask(owner,plan) {
    if(!known(owner.execution.field0))return call("executeNativeMetascriptPlanWithForeignOwner",owner,plan);
    const state=plan.field34,originalId=plan.field4;
    if(state===0){const mode=plan.field30;plan.field34=1;if(mode===1){yield* managerVirtualTask(owner,0x68,plan,8);return;}}
    const phase=plan.field38;
    if(phase===0){
      const action=plan.field28,table=owner.execution.field0;
      if(action<100000){
        const second=plan.field24,first=plan.field14,flag=plan.field2c;
        yield* ownerVirtualTask(owner,table,0x6e0,action,(flag&0xffffff00)|(flag!==0?1:0),first,second,1);
      }else{
        const species=ownerVirtual(owner,table,0x18c),second=plan.field24,first=plan.field14,nextTable=owner.execution.field0,flag=plan.field2c,liveAction=plan.field28;
        yield* ownerVirtualTask(owner,nextTable,species===1?0x6d8:0x6d4,liveAction,(flag&0xffffff00)|(flag!==0?1:0),first,second,1);
      }
    }else if(phase===4){
      const goal=yield* managerVirtualTask(owner,0xc),target=goal.field14,table=owner.execution.field0;
      const other=call("getNativeCurrentPet");ownerVirtual(owner,table,0x8a8,target,other,1,0);yield* managerVirtualTask(owner,0x54);return;
    }else if(phase===8)yield* ownerVirtualTask(owner,owner.execution.field0,0x690);
    else if(phase===10){yield* managerVirtualTask(owner,0x68,plan,0);return;}
    if(originalId!==plan.field4)return;
    const remainder=plan.field38%4;
    if(remainder===2){plan.field34=5;yield* managerVirtualTask(owner,0x50,plan);}
    else if(remainder===3)yield* managerVirtualTask(owner,0x58);
  }
  // GoalPause545140..545278: RTTI-cast owner, then select the actual pause plan.
  function* executePauseGoalTask(owner,token) {
    if(!known(owner.execution.field0)) return call("executeNativePauseGoalWithForeignOwner",owner,token);
    const state=token.field34;token.flag139=1;
    if(state===4){token.field34=5;return;}
    if(state===3){
      const limit=token.field28;
      if(limit===0){token.field34=5;return;}
      const iteration=token.field134;
      if(iteration>=limit){token.field34=5;return;}
      token.field34=0;token.field134=(iteration+1)|0;
      const manager=owner.execution.field3d50,table=manager.field0;
      if(table?.address===0x5bf1ec&&world.callNativePetManagerVirtual===undefined)yield* createNativePettingCleanup(owner,world).updateGoalsTask(manager);
      else yield* resolveNativeTaskResultTask(call("callNativePetManagerVirtual",manager,0x14));
      return;
    }
    if(state!==0)return;
    token.flag138=1;
    ownerVirtual(owner,owner.execution.field0,0x84,1,5);
    token.field44=53;
    const emotion=id=>ownerVirtual(owner,owner.execution.field0,0x2e8,id);
    let action=489;
    if(emotion(6)>50||emotion(2)>50||emotion(10)>50)action=490;
    else if(emotion(4)>50||emotion(8)>50)action=491;
    token.field68=action;token.field6c=1;token.field70=0;
  }
  // GoalIdle540ca0..540dae. Its repeat branch finishes even after UpdateGoals.
  function* executeIdleGoalTask(owner,token) {
    if(!known(owner?.execution?.field0))owner=call('castNativeGoalOwnerToPet',owner);
    const state=token.field34;token.flag139=1;
    if(state===3){
      const limit=token.field28;
      if(limit!==0){const iteration=token.field134;if(iteration<limit){token.field34=0;token.field134=(iteration+1)|0;const manager=owner.execution.field3d50,table=manager.field0;if(table?.address===0x5bf1ec&&world.callNativePetManagerVirtual===undefined)yield* createNativePettingCleanup(owner,world).updateGoalsTask(manager);else yield* resolveNativeTaskResultTask(call('callNativePetManagerVirtual',manager,0x14));}}
      token.field34=5;return;
    }
    if(state===4){token.field34=5;return;}
    if(state!==0)return;
    token.flag138=1;token.field44=-1;
    if(ownerVirtual(owner,owner.execution.field0,0x18c,1)===0&&((randomSample(()=>call('nextRandom'))>>2)%100)<50)token.field44=12;
    if(token.field44!==-1)return;
    token.field44=53;const area=call('getShell').field30;
    token.field68=area===null||area===0?601:token.field28!==0?390:389;
    token.field6c=Number(token.field28===0);token.field70=0;
  }
  // GoalSSBringProp54d350..54d4bd. Plan and goal first-target references are
  // assigned in that order; the returned candidate remains captured across both.
  function* executeSSBringPropGoalTask(owner,token) {
    if(!known(owner?.execution?.field0))owner=call('castNativeGoalOwnerToPet',owner);
    const status=token.field34;token.flag139=0;
    if(status===4){token.field34=5;return;}
    if(status===3){
      if(token.field3c!==0){token.field34=5;return;}
      (yield* managerVirtualTask(owner,0xc)).field34=0;
      yield* managerVirtualTask(owner,0x14);return;
    }
    if(status!==0)return;
    if(token.field28!==0)token.field3c=1;
    else{
      const target=ownerVirtual(owner,owner.execution.field0,0x380,owner,0,0,0,0,6,-1);
      const links=createNativeReferenceLink(world);
      links.assign(token.field40.field8,target);
      links.assign(token.field8,target);
      const live=token.field14;
      if(live===null||live===0){token.field34=5;return;}
      token.field3c=Number(owner.execution.field330c===live);
    }
    const step=token.field3c;
    if(step===1){const value=token.field28;token.field44=90;token.field68=value;}
    else if(step===0){token.field44=64;token.field68=0;token.field6c=0;}
  }
  function executeSSIdleGoal(owner, token) {
    const status = token.field34;
    token.flag139 = 0;
    if (status === 0) token.field44 = 91;
    else if (status > 2 && status <= 4) token.field34 = 5;
  }
  // GoalMarkTerritory542f90..542fc0: captures status before the flag write.
  function executeMarkTerritoryGoal(owner,token) {
    const status=token.field34;token.flag139=1;
    if(status===0)token.field44=51;
    else if(status>2&&status<=4)token.field34=5;
  }
  function* locomoteToPointTask(owner, x, y) {
    owner.execution.field3cc4 = x;
    owner.execution.field3cc8 = y;
    clearNativeReferenceTarget(owner.execution.field3dc8);
    ownerVirtual(owner, owner.execution.field0, 0x84, 0, 5);
    yield* createNativePetState(owner, world).newStateTask(3);
  }
  function* executeSSIdlePlanTask(owner, plan) {
    // Original uses reference dynamic_cast to PetSprite (bad_cast on failure).
    if (!known(owner?.execution?.field0)) owner = call("castNativeGoalOwnerToPet", owner);
    const status = plan.field34;
    const originalId = plan.field4;
    if (status === 0) plan.field34 = 1;
    switch (plan.field38) {
      case 0: {
        ownerVirtual(owner, owner.execution.field0, 0x740);
        owner.execution.flag3d72 = 1;
        const first = call("getScriptCallbackGlobals", owner).field2ac;
        const second = call("getScriptCallbackGlobals", owner).field2ac;
        const third = call("getScriptCallbackGlobals", owner).field2ac;
        const width = (third.right - third.left) | 0;
        const fourth = call("getScriptCallbackGlobals", owner).field2ac;
        const table = owner.execution.field0; // captured before either RNG call
        const randomY = -100 + ((randomSample(() => call("nextRandom")) >> 2) % 201);
        const top = first.top, bottom = first.bottom, originY = second.top;
        const y = (randomY + Math.trunc(((bottom - top) | 0) / 2) + originY) | 0;
        const randomX = -200 + ((randomSample(() => call("nextRandom")) >> 2) % 401);
        const x = (randomX + Math.trunc(width / 2) + fourth.left) | 0;
        yield* ownerVirtualTask(owner, table, 0x6b4, x, y);
        break;
      }
      case 1:
        ownerVirtual(owner, owner.execution.field0, 0x3b0);
        break;
      case 4: {
        const second = plan.field24, first = plan.field14, table = owner.execution.field0;
        const choice = ((randomSample(() => call("nextRandom")) >> 2) % 2) === 0 ? 0x1f9 : 0x1df;
        yield* ownerVirtualTask(owner, table, 0x6e0, choice, 0, first, second, 1);
        break;
      }
      case 8: {
        const goal = yield* managerVirtualTask(owner, 0xc);
        const first = goal.field14, table = owner.execution.field0;
        const currentPet = call("getNativeCurrentPet");
        ownerVirtual(owner, table, 0x8a8, first, currentPet, 1, 0);
        yield* managerVirtualTask(owner, 0x54);
        return;
      }
    }
    if (originalId !== plan.field4) return;
    const remainder = plan.field38 % 4;
    if (remainder === 2) {
      plan.field34 = 5;
      yield* managerVirtualTask(owner, 0x50, plan);
    } else if (remainder === 3) yield* managerVirtualTask(owner, 0x58);
  }
  const locomoteToPoint=(...args)=>runNativeSynchronousTask(locomoteToPointTask(...args));
  const dispatchGoal=(...args)=>runNativeSynchronousTask(dispatchGoalTask(...args));
  const executeLookAroundAtToysPlan=(...args)=>runNativeSynchronousTask(executeLookAroundAtToysPlanTask(...args));
  const executeMetascriptPlan=(...args)=>runNativeSynchronousTask(executeMetascriptPlanTask(...args));
  const executeSSIdlePlan=(...args)=>runNativeSynchronousTask(executeSSIdlePlanTask(...args));
  const executePauseGoal=(...args)=>runNativeSynchronousTask(executePauseGoalTask(...args));
  const executeIdleGoal=(...args)=>runNativeSynchronousTask(executeIdleGoalTask(...args));
  const executeSSBringPropGoal=(...args)=>runNativeSynchronousTask(executeSSBringPropGoalTask(...args));
  const dispatchPlan=(...args)=>runNativeSynchronousTask(dispatchPlanTask(...args));
  return Object.freeze({ dispatchGoal, dispatchGoalTask, dispatchPettingGoalTask:dispatchGoalTask, executeLookAroundAtToysPlanTask, executeMetascriptPlanTask, executeSSIdlePlanTask, executePauseGoalTask, executeIdleGoalTask, executeSSBringPropGoalTask, dispatchPlan, dispatchPlanTask, dispatchPettingPlanTask:dispatchPlanTask, dispatchPettingGoal: dispatchGoal,
    dispatchPettingPlan: dispatchPlan, executeMetascriptPlan, executePauseGoal, executeIdleGoal, executeMarkTerritoryGoal, executeSSBringPropGoal, executeSSIdleGoal, executeSSIdlePlan, locomoteToPoint, locomoteToPointTask, ownerVirtualTask });
}
