import {isNativeSceneAreaTable} from './native-scene-area-tables.js';
import {isNativeNurseryAreaTable} from './native-nursery-construction.js';
import {runNativeSynchronousTask,resolveNativeTaskResultTask} from './native-runtime-continuation.js';
import {createNativeStackReset} from './native-stack-reset.js';
import {createNativeScriptSpriteAttachment} from './native-script-sprite-attachment.js';
import {createNativePetGoalPause} from './native-pet-goal-pause.js';
import {createNativePetState} from './native-pet-state.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import { createNativePetGoalNotification } from './native-pet-goal-notification.js';
import { createNativePetCursorInteraction } from './native-pet-cursor-interaction.js';
import { createNativePersonalityTraitDescriptor } from './native-personality-trait-descriptor.js';
import { isNativeFamilyRoomAreaTable } from './native-family-room-construction.js';
import { isNativeAdoptionAreaTable } from './native-download-area-construction.js';
import { NATIVE_AREA_TABLES } from './native-area-construction.js';
import { createNativeGoalManagerQueries } from './native-goal-manager-queries.js';
import { createNativePetSocialObjects } from './native-pet-social-objects.js';
import { createNativePetRelativePoint } from './native-pet-relative-point.js';
import { createNativePetSocialAwareness } from './native-pet-social-awareness.js';
import { createNativePetStateVirtuals } from './native-pet-state-virtuals.js';
import { randomSample } from "./goal-selection.js";
import { createNativePettingContact } from "./native-petting-contact.js";
import { nativeRoundedPointDistance } from "./native-sprite-kinematics.js";
import { createNativePettingCursor } from "./native-petting-cursor.js";
import { createNativePettingCleanup, clearNativePettingFuzz } from "./native-petting-cleanup.js";
import { createNativeSceneCandidateQuery } from "./native-scene-candidate-query.js";
import { createNativeSurprise, nativeSurpriseKind } from "./native-surprise.js";
import { createNativePetILoveYouMom } from "./native-pet-i-love-you-mom.js";

// Read-only original Petz 5.exe: 908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab.
// WhichRegionBeingPet 4d5b20 (tables 4d5bfc/4d5c60), PetRegionSwitch 4d5da0,
// Init/Set/GetPettingMode 4d57d0/4d57f0/4d5820, GetBadPetReaction 4d60e0,
// AmIPetting 4d6540. See tests/petz/test_native_petting.py for original-byte pins.
// GetCursorMovement 4d5cb0, HasUserStoppedPetting 4d5f40,
// IsPetGettingMoreIntimate 4d5830 use live point/button history and mode history.
//
// State executors are in native-petting-states.js; contact uses the native
// Cartesian picker unless explicitly overridden by the actual actor virtual.
// No gesture, actor state, contact, initialization or successful playback is
// inferred here. Numeric regions/modes retain native values without UI labels.
//
// actor.pettingModes aliases the 40 DWORDs at +49ac..4a48. The host allocates
// this storage; initPettingModes performs the native zero-fill. Current state
// is actor.stateMachine.field4 (+3d04), NOT a second execution.field3d04 copy.
// execution.flag4a75, field339c and field33b0 are reached-only native fields.
//
// Required synchronous world consumers: resetStack(actor,1,5),
// newState(actor,state) (bind createNativePetState.newState, not a field write),
// pushStoredAction(actor,action,-1,0) (bind createNativeStoredActions).
// Returned variant indices are ignored by native Push*Action. State 34 needs
// StatePetting::Execute; state 37 needs StateUpsetPetting::Execute. Neither is
// replaced by playback of a queued cue. This producer never pops a script.
// Readers: getScriptCallbackGlobals(actor)->{field30}, getAdjValue(actor,1)
// (0=cat, 1=dog), whichBallBeingPet(actor)->signed ball. Shared nextRandom()
// supplies original raw rand words. Optional virtual overrides are reached
// through setPettingMode/getBadPetReaction/pushUAction/pushCatAction/pushDogAction
// and percentChance; callbacks retain world as receiver.
// HandlePetting [51eb60,51eff6), 1174 bytes:
// daa0c8ab2f99266df0dd0dfae4c1a22be048f8160dc746d1c39e6a19c939463c.
// execution.field3d50 is the live GoalManager, field3d44 the trait owner.
// queryPettingGoal(actor,manager,-1,0,0,100) is manager virtual+8.
// rewardPetting(actor,target,cursor,0,1) is +8a8; beginPettingInteraction is +7ec.
// readPettingTraitDescriptor(actor,owner,37,out) is 5303e0. It must populate
// the original bit descriptor, including its native source-update behavior.
// castPettingAttachment, pettingAttachmentIsActive, pettingAttachmentAllowsRelease
// own RTTI/+8/+240 on field3b64. They are not inferred from JS object presence.
// Defaults: castNativeHost(Host->AlpoSprite, descriptors 63bf30/63bfb0), +8
// GetIsAlpo 4cfdb0 (true in every table), +240 IsBasketLike (Sprite_Bask
// 4cfdb0 true; Sprite_Pres 4a0be0; every other class 4b2670 false).
// pettingAlignmentRequest(-1,666) binds +3a0: the original held-sprite drop,
// despite the legacy callback name. Cleanup defaults to the recovered
// +5e4/GoalManager implementation in native-petting-cleanup.js.
// Cursor feedback +5ec [4d6100,4d61ff) and fuzz history +5f0 [4d6220,4d6328)
// have native defaults below. getPettingCursorManager returns global 663238;
// its field124 queue supplies field90/field98 for native 45f4b0.
// isPettingCursorFeedbackSuppressed is +404 (also isUserHoldingBrush).
// Cursor +2dc/45ef60 default to native-petting-cursor.js; actual virtual
// overrides remain supported. The host owns cursor ticks and frame delivery.
const REGIONS = [
  [0,4,4,6,7,2,2,2,2,1,1,1,1,6,6,1,1,3,3,3,3,3,3,3,3,1,7,7,1,1,2,2,2,6,6,3,3,2,2,2,2,2,4,4,5,5,5,5,5,5,4,4,4,4,4,4,2,2,1,1,1,1,1,1,3,3],
  [0,4,1,1,1,1,1,1,6,1,3,3,3,4,3,1,2,6,1,2,7,4,4,4,3,4,1,1,1,1,1,1,6,1,3,3,3,4,3,1,2,6,1,2,7,4,4,4,3,6,7,2,2,1,2,2,1,2,5,5,5,5,5,5,2,2],
];

// UActions reachable from PetRegionSwitch and StatePetting (including virtual
// overrides). Original tables 6527fc/65335c, not SCP sample choices.
export const NATIVE_PETTING_ACTIONS = Object.freeze({
  1: Object.freeze([210, 305]),
  7: Object.freeze([181, 183]),
  19: Object.freeze([526, 298]),
  27: Object.freeze([13, 529]),
  96: Object.freeze([215, 276]),
  97: Object.freeze([220, 277]),
  164: Object.freeze([111, 104]),
  165: Object.freeze([230, 116]),
  166: Object.freeze([153, 117]),
  167: Object.freeze([185, 708]),
  168: Object.freeze([183, 106]),
  169: Object.freeze([196, 708]),
  170: Object.freeze([195, 708]),
  171: Object.freeze([188, 934]),
  172: Object.freeze([187, 934]),
  173: Object.freeze([235, 1056]),
  174: Object.freeze([1426, 703]),
  175: Object.freeze([268, 31]),
  176: Object.freeze([267, 36]),
  177: Object.freeze([207, 54]),
  178: Object.freeze([206, 54]),
  179: Object.freeze([624, 1056]),
  180: Object.freeze([227, 1056]),
  181: Object.freeze([202, 1049]),
  182: Object.freeze([50, 52]),
  183: Object.freeze([49, 1052]),
  184: Object.freeze([198, 1049]),
  185: Object.freeze([199, 52]),
  186: Object.freeze([223, 47]),
  187: Object.freeze([224, 46]),
  188: Object.freeze([585, 291]),
  189: Object.freeze([211, 1245]),
  190: Object.freeze([584, 99]),
  193: Object.freeze([308, 32]),
  194: Object.freeze([227, 1059]),
  195: Object.freeze([624, 1060]),
  196: Object.freeze([624, 1061]),
  197: Object.freeze([-1, 1064]),
  198: Object.freeze([-1, 1065]),
  200: Object.freeze([-1, 1187]),
  428: Object.freeze([1643, 1591]),
  603: Object.freeze([688, 1237]),
});

export function createNativePetting(actor, world) {
  const contact = createNativePettingContact(actor, world);
  const cursor = createNativePettingCursor(actor, world);
  const cleanup = createNativePettingCleanup(actor, world);
  const fail = text => { throw new Error(`Native petting requires ${text}.`); };
  const signed = (value, name) => {
    if (!Number.isInteger(value) || value < -2147483648 || value > 2147483647) fail(`signed ${name}`);
    return value;
  };
  const byte = (value, name) => {
    if (!Number.isInteger(value) || value < 0 || value > 255) fail(`byte ${name}`);
    return value;
  };
  const record = (value, name) => {
    if (!value || typeof value !== "object" || Array.isArray(value)) fail(name);
    return value;
  };
  const dwords = (array, name) => {
    if (!Array.isArray(array) && !(array instanceof Uint32Array) && !(array instanceof Int32Array)) {
      fail(`DWORD array ${name}`);
    }
    return array;
  };
  const item = (array, index, name) => {
    if ((!Array.isArray(array) && !ArrayBuffer.isView(array)) ||
        !Number.isInteger(array.length) || index < 0 || index >= array.length) fail(`${name}[${index}]`);
    return array[index];
  };
  const boolean = (value, name) => {
    if (typeof value === "boolean") return value;
    if (!Number.isInteger(value) || value < -2147483648 || value > 4294967295) fail(`native boolean ${name}`);
    return (value & 255) !== 0;
  };
  const call = (name, ...args) => {
    if (name === "getPettingHeldSprite" && world[name] === undefined) {
      const held = world.global66a094 === undefined ? world.global66a088?.fieldc : world.global66a094;
      if (held === undefined) fail("getPettingHeldSprite or global66a094 / global66a088.fieldc");
      return held;
    }
    if (name === "getPettingRelativePoint" && world[name] === undefined) return createNativePetRelativePoint(world).getPettingRelativePoint(actor, ...args);
    if (world[name] === undefined) {
      if (name === 'getEmptySprite' && world.global66acf8 !== undefined) return world.global66acf8;
      if (name === 'mapTraitToRange') return createNativePetStateVirtuals(world).invoke(actor,actor.execution.field0,0x410,...args);
      if (name === 'getPettingRelativeRect') {
        const r=createNativePetSocialAwareness(world).invoke(actor,actor.execution.field0,0x328,{},args[0]);
        return {left:r.field0,top:r.field4,right:r.field8,bottom:r.fieldc};
      }
      if (name === 'pettingAlignmentRequest') return createNativeScriptSpriteAttachment(world).invoke(actor,actor.execution.field0,0x3a0,...args);
      if (name === 'resetStack' && nativeRuntimeMemoryFor(actor)) return createNativeStackReset(actor,world).resetStack(...args);
      if (name === 'getIsNewborn') return createNativePetGoalPause(world).child(actor,actor.execution.field0,0x47c);
      if (name === 'newState' && nativeRuntimeMemoryFor(actor)) return createNativePetState(actor,world).newState(...args);
      if (name === 'getPettingFuzzCursor' && world.global66a240 !== undefined && world.global66a240 !== null) { const b=nativeRuntimeMemoryFor(actor).bytes(world.global66a240.execution.field3650); return {field3650:new Int32Array(b.buffer,b.byteOffset,144)}; }
      if (name === 'getPettingFuzzBackup' && world.global647d28 !== undefined) { const b=nativeRuntimeMemoryFor(actor).bytes(world.global647d28); return new Int32Array(b.buffer,b.byteOffset,144); }
      if (name === 'rewardPetting') return createNativePetGoalNotification(world).invoke(actor, actor.execution.field0, 0x8a8, ...args);
      if (name === 'beginPettingInteraction') return createNativePetCursorInteraction(world).invoke(actor, actor.execution.field0, 0x7ec);
      if (name === 'readPettingTraitDescriptor') return createNativePersonalityTraitDescriptor(world).read(...args);
      if (name === 'castPettingAttachment' && (args[0].field0 === NATIVE_AREA_TABLES.root || args[0].field0 === NATIVE_AREA_TABLES.crib || (isNativeFamilyRoomAreaTable(args[0].field0)||(isNativeNurseryAreaTable(args[0].field0)||isNativeSceneAreaTable(args[0].field0))||isNativeAdoptionAreaTable(args[0].field0)))) return null; // 51ed79 dynamic_cast<AlpoSprite*>(Host): no Area class has an AlpoSprite base
      if (name === 'castPettingAttachment' && world.castNativeHost !== undefined) return call('castNativeHost', args[0], 'AlpoSprite'); // 51ed79 dynamic_cast<AlpoSprite*>(Host) of a toy, pet or cursor Host
      if (name === 'pettingAttachmentIsActive') return 1; // +8 GetIsAlpo 4cfdb0 (mov al,1): no AlpoSprite table overrides it
      if (name === 'pettingAttachmentAllowsRelease') { // +240 IsBasketLike: Sprite_Bask 4cfdb0, Sprite_Pres 4a0be0, else AlpoSprite 4b2670
        const table = args[0].execution.field0;
        if (nativeSurpriseKind(table) === 'surprise') return createNativeSurprise(world).basketLike(args[0]);
        return createNativeSceneCandidateQuery(world).invokeActor(args[0], 0x240);
      }
      if (name === 'queryPettingGoal') return Number(createNativeGoalManagerQueries(world).invoke(args[0], args[0].field0, 8, ...args.slice(1)) !== null);
      if (name === 'getPettingHeldType') return createNativePetSocialObjects(world).actorVirtual(args[0], args[0].execution.field0, 0x18c, args[1]);
    }
    if (typeof world?.[name] !== "function") fail(name);
    const value = world[name](actor, ...args);
    if (value && typeof value.then === "function") fail(`synchronous ${name}`);
    return value;
  };
  const override = (name, implementation, ...args) => world?.[name] === undefined
    ? implementation(...args) : call(name, ...args);
  const species = () => signed(call("getAdjValue", 1), "species adjective");
  const currentState = () => signed(actor?.stateMachine?.field4, "stateMachine.field4");
  const modes = () => {
    if (!Array.isArray(actor?.pettingModes) || actor.pettingModes.length !== 40) fail("40-slot pettingModes");
    return actor.pettingModes;
  };
  const random = () => {
    if (typeof world?.nextRandom !== "function") fail("nextRandom");
    return randomSample(() => world.nextRandom());
  };
  const push = action => call("pushStoredAction", action, -1, 0);

  function initPettingModes() {
    modes().fill(0);
  }
  function setPettingMode(mode) {
    const values = modes();
    for (let i = 39; i > 0; i--) values[i] = signed(values[i - 1], `pettingModes[${i - 1}]`);
    values[0] = signed(mode, "mode");
  }
  function getPettingModeHistory(index) {
    signed(index, "history index");
    if (index < 0 || index >= 40) fail("history index in 0..39");
    return signed(modes()[index], "history mode");
  }
  function whichRegionBeingPet() {
    const ball = signed(override("whichBallBeingPet", contact.whichBallBeingPet), "contact ball");
    let kind;
    if (species() === 0) kind = 0;
    else if (species() === 1) kind = 1;
    else return 6;
    // Original LEA ball+1 followed by unsigned comparison with 0x41.
    const index = (ball + 1) >>> 0;
    return index <= 65 ? REGIONS[kind][index] : 6;
  }
  function percentChance(threshold) {
    const result = world?.percentChance === undefined ? Number((random() >> 2) % 100 < threshold)
      : call("percentChance", threshold);
    // The breed-module percentChance (420b90) returns the native AL as a boolean.
    if (typeof result === "boolean") return result;
    if (!Number.isInteger(result) || result < -2147483648 || result > 4294967295) fail("integer percentChance return");
    return (result & 255) !== 0;
  }
  function getBadPetReaction() {
    return percentChance(50) ? 3 : 4;
  }
  function cursorPoint() {
    const value = record(call("getPettingRelativePoint", call("getCursorSprite")), "cursor point");
    return { x: signed(value.x, "cursor x"), y: signed(value.y, "cursor y") };
  }
  function getCursorMovement() {
    const state = record(actor?.execution, "actor.execution");
    if (signed(state.field4a64, "previous cursor x") === -1) return 1;
    const point = cursorPoint();
    return nativeRoundedPointDistance(point, {
      x: signed(state.field4a64, "previous cursor x"),
      y: signed(state.field4a68, "previous cursor y"),
    });
  }
  function hasUserStoppedPetting() {
    const rect = record(call("getPettingRelativeRect", actor), "petting bounds");
    const left = (signed(rect.left, "left") - 10) | 0, top = (signed(rect.top, "top") - 10) | 0;
    const right = (signed(rect.right, "right") + 10) | 0, bottom = (signed(rect.bottom, "bottom") + 10) | 0;
    let pressed = false;
    for (const name of ["flag2da", "flag2db", "flag2dc", "flag2dd"]) {
      if (!pressed) pressed = boolean(record(call("getScriptCallbackGlobals"), "shell")[name], name);
    }
    const movement = signed(override("getCursorMovement", getCursorMovement), "cursor movement");
    const point = cursorPoint();
    if (movement === 0 && !boolean(override("isUserHoldingBrush", isUserHoldingBrush), "held brush")) return true;
    return !(point.x >= left && point.x < right && point.y >= top && point.y < bottom && pressed);
  }
  function isPetGettingMoreIntimate() {
    const count = (signed(call("mapTraitToRange", 1, 10, 6), "mode history span") - 1) | 0;
    const mode = index => signed(override("getPettingModeHistory", getPettingModeHistory, index), "history mode");
    for (let index = 0; index < count; index++) {
      const previous = mode(index + 1);
      if (mode(index) !== previous) return false;
    }
    if (mode(0) === 5) return percentChance(5);
    if (mode(0) === 3 && species() === 1) return percentChance(75);
    if (mode(0) === 4 && species() === 1) return percentChance(5);
    return percentChance(15);
  }
  function isUserHoldingBrush() {
    return override("isPettingCursorFeedbackSuppressed", cursor.isPettingCursorFeedbackSuppressed);
  }
  function amIPetting() {
    return [0x34, 0x35, 0x36, 0x37].includes(currentState());
  }
  function pushUAction(action) {
    signed(action, "UAction");
    const pair = NATIVE_PETTING_ACTIONS[action];
    if (!pair) fail("petting UAction");
    let mapped = pair[species() === 0 ? 0 : 1];
    // PushUAction's missing-map fallback rereads species after its diagnostic.
    if (mapped === -1) mapped = species() === 0 ? 330 : 273;
    push(mapped);
  }
  function pushSpeciesAction(action, kind) {
    if (species() !== kind) return;
    signed(action, "action");
    const count = signed(actor?.execution?.field339c, "field339c");
    if (action >= 0 && action < count) { push(action); return; }
    if (action >= 100000 &&
        action < ((signed(actor?.execution?.field33b0, "field33b0") + 100000) | 0)) {
      push(action);
      return;
    }
    push(NATIVE_PETTING_ACTIONS[1][kind]);
  }
  function* petRegionSwitchTask(region) {
    const shellMode = signed(call("getScriptCallbackGlobals")?.field30, "globals.field30");
    const effective = shellMode === 0 ? 6 : signed(region, "region");
    const mode = value => override("setPettingMode", setPettingMode, value);
    const cue = value => override("pushUAction", pushUAction, value);
    if (effective !== 3 && effective !== 4 && effective !== 5) {
      const repeat = currentState() === 0x34 &&
        byte(actor?.execution?.flag4a75, "flag4a75") !== 0;
      mode(repeat ? 3 : 2);
      if (!actor?.execution || typeof actor.execution !== "object") fail("actor.execution");
      actor.execution.flag4a75 = 0;
      yield* changeStateTask(0x34);
      return;
    }
    mode(1);
    call("resetStack", 1, 5);
    if (effective === 3) cue(0xbe);
    else if (effective === 4) cue(0xc1);
    else {
      const reaction = signed(override("getBadPetReaction", getBadPetReaction), "bad pet reaction");
      if (reaction === 4) cue(1);
      else if (reaction === 3) {
        if (species() === 0) override("pushCatAction", action => pushSpeciesAction(action, 0), 0x6c);
        else override("pushDogAction", action => pushSpeciesAction(action, 1), 0xdb);
      } else if (reaction === 2) {
        cue(0x60);
        cue(((random() >> 2) % 2) === 1 ? 7 : 0x13);
      }
    }
    yield* changeStateTask(0x37);
  }

  function* changeStateTask(id){if(world.newStateTask!==undefined)return yield* resolveNativeTaskResultTask(call('newStateTask',id));if(world.newState===undefined&&nativeRuntimeMemoryFor(actor))return yield* createNativePetState(actor,world).newStateTask(id);return yield* resolveNativeTaskResultTask(call('newState',id));}
  const petRegionSwitch=(...args)=>runNativeSynchronousTask(petRegionSwitchTask(...args));
  const fuzzParameters = () => record(record(record(actor?.execution?.field3080,
    "Ballz").fieldc, "Ballz.fieldc").field184, "Ballz parameters");

  function clearPettingFuzz() {
    clearNativePettingFuzz(actor);
  }

  function setPettingFuzz(ball, amount) {
    const parameters = fuzzParameters();
    signed(ball, "fuzz ball");
    const color = signed(item(parameters.field74, ball, "ball colors"), "ball color");
    if (color === 19 || color === 20) return;
    const mask = parameters.field3218;
    if (mask !== null && mask !== 0) {
      if (byte(item(record(mask, "fuzz exclusions").field18, ball, "fuzz exclusions"), "fuzz exclusion") !== 0) return;
    }
    const fuzz = dwords(parameters.field1da70, "fuzz");
    item(fuzz, ball, "fuzz");
    fuzz[ball] = signed(amount, "fuzz amount");
  }

  function updatePettingFuzz() {
    const state = record(actor?.execution, "actor.execution");
    const ball = signed(override("whichBallBeingPet", contact.whichBallBeingPet), "contact ball");
    if (ball !== signed(state.field4a4c, "first contact ball") &&
        ![10, 11, 12, 13, 14].some(value => ball === contact.getModelBall(value))) {
      for (let offset = 0x4a54; offset >= 0x4a50; offset -= 4) {
        state[`field${offset.toString(16)}`] = signed(state[`field${(offset - 4).toString(16)}`], "contact ball");
        state[`field${(offset + 12).toString(16)}`] = signed(state[`field${(offset + 8).toString(16)}`], "contact strength");
      }
      state.field4a4c = ball;
    }
    state.field4a58 = (signed(state.field4a58, "first contact strength") + 1) | 0;
    if (state.field4a58 > 7) state.field4a58 = (state.field4a58 - 2) | 0;
    for (const name of ["field4a5c", "field4a60"]) {
      state[name] = (signed(state[name], name) - 1) | 0;
      if (state[name] < 0) state[name] = 0;
    }
    override("clearPettingFuzz", clearPettingFuzz);
    for (let index = 0; index < 3; index++) {
      const current = signed(state[`field${(0x4a4c + 4 * index).toString(16)}`], "contact ball");
      if (current !== contact.getModelBall(0)) {
        setPettingFuzz(current, signed(state[`field${(0x4a58 + 4 * index).toString(16)}`], "contact strength"));
      }
    }
  }

  function updatePettingCursor() {
    const manager = record(call("getPettingCursorManager"), "cursor manager");
    const queue = record(manager.field124, "cursor command queue");
    if (signed(queue.field90, "cursor queue end") > signed(queue.field98, "cursor queue position")) return;
    if (boolean(override("isUserHoldingBrush", isUserHoldingBrush), "cursor feedback suppression")) return;
    const state = record(actor?.execution, "actor.execution");
    const region = signed(override("whichRegionBeingPet", whichRegionBeingPet), "region");
    state.field4a78 = region;
    if (region === 0 && byte(state.flag4a76, "flag4a76") === 0) return;
    if (byte(state.flag4a76, "flag4a76") === 0) { state.flag4a76 = 1; return; }
    state.flag4a76 = 0;
    if (region === 0) {
      override("queuePettingCursorCommand", cursor.queuePettingCursorCommand, call("getPettingCursorManager"), 4, 1);
      override("queuePettingCursorCommand", cursor.queuePettingCursorCommand, call("getPettingCursorManager"), 5, 1);
      return;
    }
    const mode = signed(override("getPettingModeHistory", getPettingModeHistory, 0), "petting mode");
    if (region < 1 || region > 7) return;
    const action = region === 2 ? (mode === 2 ? 14 : 10)
      : region === 3 || region === 4 ? (mode === 2 ? 11 : 10) : region === 6 ? 10 : 11;
    override("setPettingCursorAction", cursor.setPettingCursorAction, call("getCursorSprite"), action);
  }

  function* handlePettingTask() {
    const state = record(actor?.execution, "actor.execution");
    const read = name => signed(state[name], name);
    const flag = name => byte(state[name], name) !== 0;
    const active = () => boolean(override("amIPetting", amIPetting), "amIPetting");
    const goal = () => signed(call("queryPettingGoal", record(state.field3d50, "GoalManager"),
      -1, 0, 0, 100), "goal query") !== 0;
    const held = () => {
      const value = call("getPettingHeldSprite");
      return value === null ? null : record(value, "held sprite");
    };
    const heldType = value => signed(call("getPettingHeldType", value, 2), "held type");
    let wasState30 = false;
    if (flag("flag496c")) return;
    if (byte(record(state.field3d50, "GoalManager").flag20, "GoalManager.flag20") === 0) return;
    if (currentState() === 0x41) return;

    function* continuing() {
      if (!active() && !flag("flag4a7c") && !wasState30) return;
      if (goal() && !flag("flag4a7c") && !wasState30) {
        const result=world.cleanUpAfterPettingTask!==undefined?call("cleanUpAfterPettingTask"):override("cleanUpAfterPetting", cleanup.cleanUpAfterPettingTask);
        yield* resolveNativeTaskResultTask(result);
        return;
      }
      const target = held();
      if (target !== null && heldType(target) !== 6) return;
      override("updatePettingCursor", updatePettingCursor);
      override("updatePettingFuzz", updatePettingFuzz);
    }

    if (active() || flag("flag4a74") || flag("flag4a7c")) { yield* continuing(); return; }
    const bounds = contact.getPettingAreaRect();
    const at = record(call("getPettingRelativePoint", actor), "relative point");
    const x = signed(at.x, "relative x"), y = signed(at.y, "relative y");
    const inside = x >= bounds.left && x < bounds.right && y >= bounds.top && y < bounds.bottom;
    if (flag("flag4916")) { yield* continuing(); return; }
    const fallback = contact.getModelBall(0);
    if (signed(override("whichBallBeingPet", contact.whichBallBeingPet), "contact ball") === fallback) {
      yield* continuing(); return;
    }
    if (read("field3b6c") === -30000 && inside) { yield* continuing(); return; }
    const blockedByGoal = goal();
    let target = held();
    const current = currentState();
    wasState30 = current === 0x30;
    const blockedByHolder = target === null ? current === 0x43 || current === 0x3d : heldType(target) !== 6;
    for (let index = 0; index < 3; index++) {
      state[`field${(0x4a4c + 4 * index).toString(16)}`] = contact.getModelBall(0);
      state[`field${(0x4a58 + 4 * index).toString(16)}`] = 0;
    }
    const raw = state.field3b64;
    if (raw === undefined) fail("field3b64 pointer");
    const attached = raw === null || raw === 0 ? null : call("castPettingAttachment", record(raw, "field3b64"));
    if (attached !== null) record(attached, "cast attachment");
    if (!blockedByHolder && attached !== null &&
        boolean(call("pettingAttachmentIsActive", attached), "attachment active") &&
        boolean(call("pettingAttachmentAllowsRelease", attached), "attachment release")) {
      call("resetStack", 0, 5);
      state.flag4a7c = 1;
      return;
    }
    if (blockedByGoal || wasState30 || blockedByHolder) { yield* continuing(); return; }
    if (target === null) target = call("getEmptySprite");
    const cursor = call("getCursorSprite");
    call("rewardPetting", target, cursor, 0, 1);
    call("beginPettingInteraction");
    const descriptor = { field0: { address: 0x5b68a0 }, field4: -1, field8: 0, fieldc: 100,
      flag10: 1, flag11: 0, flag12: 0, field14: 0, field18: 60, field1c: 0 };
    try {
      call("readPettingTraitDescriptor", record(state.field3d44, "trait owner"), 37, descriptor);
      const bits = descriptor.field4;
      if (!Number.isInteger(bits) || bits < -2147483648 || bits > 4294967295 || bits === 0) {
        fail("nonzero trait descriptor bits");
      }
      const value = (bits | 0) === -1 ? -1 : 31 - Math.clz32(bits & -bits);
      if (value === 1 && boolean(world?.percentChance === undefined
        ? Number((random() >> 2) % 100 < 75) : call("percentChance", 75), "percentChance")) {
        state.flag3e35 = 1;
      }
      const glue = read("field3310");
      if (glue !== contact.getModelBall(3)) call("pettingAlignmentRequest", -1, 666);
      state.flag4a75 = 0;
      override("initPettingModes", initPettingModes);
      state.flag4a76 = 0;
      state.field4a78 = 6;
      state.field4b90 = 0;
      const source = record(call("getPettingFuzzCursor"), "fuzz cursor").field3650;
      const backup = call("getPettingFuzzBackup");
      for (const [array, name] of [[source, "fuzz source"], [backup, "fuzz backup"]]) {
        if ((!Array.isArray(array) && !(array instanceof Uint32Array) && !(array instanceof Int32Array)) ||
            !Number.isInteger(array.length) || array.length < 144) fail(`144 DWORD ${name}`);
      }
      for (let i = 0; i < 144; i++) {
        const word = source[i];
        if (!Number.isInteger(word) || word < -2147483648 || word > 4294967295) fail("fuzz DWORD");
        backup[i] = word >>> 0;
      }
      // 51eee4..51ef00: a newborn (+47c) runs Pet +988 ILoveYouMom(0x22) 581840, not a sound.
      if (boolean(call("getIsNewborn"), "getIsNewborn")) yield* resolveNativeTaskResultTask(world.iLoveYouMom === undefined ? createNativePetILoveYouMom(world).executeTask(actor, 0x22) : call("iLoveYouMom", 0x22));
      const region = signed(override("whichRegionBeingPet", whichRegionBeingPet), "contact region");
      call("resetStack", 1, 5);
      yield* resolveNativeTaskResultTask(world.petRegionSwitchTask!==undefined?call("petRegionSwitchTask",region):override("petRegionSwitch", petRegionSwitchTask, region));
    } finally {
      descriptor.field0 = { address: 0x5b6888 };
    }
  }
  const handlePetting=()=>runNativeSynchronousTask(handlePettingTask());
  return { initPettingModes, setPettingMode, getPettingModeHistory,
    whichBallBeingPet: contact.whichBallBeingPet, whichRegionBeingPet,
    getModelBall: contact.getModelBall, whichRegionBeingPet,
    getBadPetReaction, amIPetting, petRegionSwitch, petRegionSwitchTask, pushUAction, handlePetting, handlePettingTask,
    updatePettingCursor, updatePettingFuzz, clearPettingFuzz, setPettingFuzz,
    getCursorMovement, hasUserStoppedPetting, isPetGettingMoreIntimate,
    isUserHoldingBrush,
    cleanUpAfterPetting: cleanup.cleanUpAfterPetting, cleanUpAfterPettingTask: cleanup.cleanUpAfterPettingTask,
    pushCatAction: action => pushSpeciesAction(action, 0),
    pushDogAction: action => pushSpeciesAction(action, 1) };
}
