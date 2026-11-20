import {createNativePetSleepAfterPetting} from './native-pet-sleep-after-petting.js';
import {runNativeSynchronousTask,resolveNativeTaskResultTask} from './native-runtime-continuation.js';
import { randomSample } from "./goal-selection.js";
import { createNativePetting } from "./native-petting.js";
import { createNativeStackScheduling } from "./native-stack-scheduling.js";
import { createNativeReferenceLink,NATIVE_CHARACTER_REFERENCE_LINK_VTABLE } from "./native-reference-link.js";
import {createNativePetGoalPause} from './native-pet-goal-pause.js';
import {createNativePetStateVirtuals} from './native-pet-state-virtuals.js';
import {createNativeFrameUpdate} from './native-frame-update.js';
import {createNativePetAlertActions} from './native-pet-alert-actions.js';
import {createNativeDeviceControl} from './native-device-control.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeScriptSpriteSelection} from './native-script-sprite-selection.js';
import {createNativePetRelativePoint} from './native-pet-relative-point.js';
import {createNativePetState} from './native-pet-state.js';
import {createNativePetEventInsertion} from './native-pet-event-insertion.js';
import {createNativePetLookRandom} from './native-pet-look-random.js';

// StatePetting::Execute 4d4320..4d5238, tables 4d5238/4d5248;
// StateMayEndPetting::Execute 4d5300..4d553d, table 4d5540;
// StateAfterPetting::Execute 4d5600..4d56a7;
// StateUpsetPetting::Execute 4d5750..4d57ca. Evidence in test_native_petting.py.
// enter/exit are native low-byte booleans. Entry DOES fall through to playback.
// Upset ignores enter; on EXIT it resets eyelids without touching playback.
//
// popPetScript(actor,output)->boolean is PetSprite's gate: true means SKIPPED,
// false means output.value contains the frame mask. Bind the parent's actual
// createNativeFrameUpdate.popPetScript, never RAF or an unconditional VM step.
// dispatchPettingState(state,enter,exit) handles 34..37; false means that the
// real state dispatcher must supply an executor outside this petting cycle.
//
// Defaults compose native age checks, cue/purr selection, gaze/eyelids, trait
// reads, peer selection and frame playback. IncrementTraitValue3 is the original
// RET12 body. Named world callbacks may supply alternate virtual dispatch.
// Remaining reached boundaries include random gaze, sleep transition and the
// surrounding goal/plan consumers. Peer events default to the peer's Pet+790.
//
// getScriptCallbackGlobals returns live shell backing: field30, flag2da,
// field2c8 (current petted actor), field2cc (MMouse.VxD device controller;
// field1c holds float32 bits). DeviceIoControl52e620/52e6c0 use the native
// device-control adapter; a null device handle follows the original early exit.
// getNextPetState optionally overrides StateMachine::GetNextState;
// otherwise actor.stateMachine.field8 is its exact backing.
// StateMayEndPetting owns execution.field4a6c (entry mode snapshot). It selects
// cues from that snapshot AFTER possibly decreasing the current mode history.
// Gesture/history, brush and cleanup virtuals have reconstructed defaults.
// Cleanup runs native cursor/defuzz/GoalManager maintenance, but still requires
// real goal/plan registry effects. It never invents a goal or marks the pet idle.
const NEUTRALS = { 2: [116, 47], 3: [116, 49], 4: [67, 25],
  12: [24, -1], 22: [61, 53], 23: [118, 52] };
const SLOW_DEVICE_RATE = Math.fround(0.6);

export function createNativePettingStates(actor, world) {
  const petting = createNativePetting(actor, world);
  const scheduling = createNativeStackScheduling(actor, world);
  const links = createNativeReferenceLink(world);
  const fail = text => { throw new Error(`Native petting states requires ${text}.`); };
  const signed = (value, name) => {
    if (!Number.isInteger(value) || value < -2147483648 || value > 2147483647) fail(`signed ${name}`);
    return value;
  };
  const record = (value, name) => {
    if (!value || typeof value !== "object" || Array.isArray(value)) fail(name);
    return value;
  };
  const lowByte = (value, name) => {
    if (typeof value === "boolean") return value;
    if (!Number.isInteger(value) || value < -2147483648 || value > 4294967295) fail(`native boolean ${name}`);
    return (value & 255) !== 0;
  };
  const invoke = (name, ...args) => {
    if (typeof world?.[name] !== "function") fail(name);
    const value = world[name](...args);
    if (value && typeof value.then === "function") fail(`synchronous ${name}`);
    return value;
  };
  const call = (name, ...args) => {
    if(world[name]===undefined){
      if(name==='getIsNewborn')return createNativePetGoalPause(world).child(actor,actor.execution.field0,0x47c);
      if(name==='popPetScript')return createNativeFrameUpdate(actor,world).popPetScript(...args);
      if(name==='mapAndPlayPetSound')return createNativePetAlertActions(world).invoke(actor,actor.execution.field0,0x820,...args);
      if(name==='setPurring')return createNativePetAlertActions(world).purr(actor,...args);
      if(name==='setPettingDeviceRate')return createNativeDeviceControl(world).setRate(...args);
      if(name==='pettingDeviceCommand7')return createNativeDeviceControl(world).command7(...args);
      if(name==='getOtherSuitablePet')return createNativeScriptSpriteSelection(world).invoke(actor,actor.execution.field0,0x424,...args);
      if(name==='getSpriteLocation')return createNativePetRelativePoint(world).getPettingRelativePoint(actor,...args);
      if(name==='getEmptySprite'&&world.global66acf8!==undefined)return world.global66acf8; //4eace0 Empty singleton accessor.
      if(name==='newState')return createNativePetState(actor,world).newState(...args);
      if(name==='lookAtRandomPoint')return createNativePetLookRandom(world).execute(actor); //Pet+3a8 4b7330, called at 4d486b.
      const traits={mapTraitToRange:0x410,getTraitValue2:0x414,incrementTraitValue3:0x41c};
      if(Object.hasOwn(traits,name))return createNativePetStateVirtuals(world).invoke(actor,actor.execution.field0,traits[name],...args);
      const slots={lookAtUser:0x3b0,lookForward:0x3ac,eyesNormal:0x3b8,eyesClosed:0x3bc,eyesWideOpen:0x3c0,eyesSad:0x3c4,eyesPleased:0x3cc,resetEyelids:0x3b4,setHeadTracking:0xdc};
      if(Object.hasOwn(slots,name))return createNativePetStateVirtuals(world).invoke(actor,actor.execution.field0,slots[name],...args);
    }
    return invoke(name, actor, ...args);
  };
  const virtual = (name, ...args) => world?.[name] === undefined && typeof petting[name] === "function"
    ? petting[name](...args) : call(name, ...args);
  function* callTask(name,...args){if(world[name+'Task']!==undefined)return yield* resolveNativeTaskResultTask(invoke(name+'Task',actor,...args));if(name==='newState'&&world[name]===undefined)return yield* createNativePetState(actor,world).newStateTask(...args);if(name==='canGoToSleepAfterPetting'&&world[name]===undefined)return yield* createNativePetSleepAfterPetting(world).executeTask(actor,()=>virtualTask('cleanUpAfterPetting')); /*Pet 4d6330*/return yield* resolveNativeTaskResultTask(call(name,...args));}
  function* virtualTask(name,...args){if(world[name+'Task']!==undefined)return yield* resolveNativeTaskResultTask(invoke(name+'Task',actor,...args));if(world[name]===undefined&&typeof petting[name+'Task']==='function')return yield* petting[name+'Task'](...args);return yield* resolveNativeTaskResultTask(virtual(name,...args));}
  const state = () => record(actor?.execution, "actor.execution");
  const read = name => signed(state()[name], name);
  const shell = () => record(call("getScriptCallbackGlobals"), "shell globals");
  const shellMode = () => signed(shell().field30, "shell.field30");
  const boolean = (name, ...args) => lowByte(call(name, ...args), name);
  const species = () => signed(call("getAdjValue", 1), "species");
  const random = () => {
    if (typeof world?.nextRandom !== "function") fail("nextRandom");
    return randomSample(() => world.nextRandom()) >> 2;
  };
  const chance = threshold => random() % 100 < threshold;
  const pick = (...values) => values[random() % values.length];
  const mode = () => signed(virtual("getPettingModeHistory", 0), "petting mode");
  const cue = action => virtual("pushUAction", action);
  const sound = value => call("mapAndPlayPetSound", value);
  const mapNeutral = value => world?.mapFromUNeutral === undefined
    ? NEUTRALS[value][species() === 0 ? 0 : 1]
    : signed(call("mapFromUNeutral", value), "neutral");
  const atNeutral = value => {
    const neutral = read("field302c");
    return neutral === mapNeutral(value);
  };
  const pop = output => {
    const skipped = call("popPetScript", output);
    if (typeof skipped !== "boolean") fail("boolean popPetScript skip return");
    return skipped;
  };

  function notifyPeer() {
    const reference = { field0:NATIVE_CHARACTER_REFERENCE_LINK_VTABLE, fieldc: null };
    reference.field4 = reference;
    reference.field8 = reference;
    try {
      if (boolean("getOtherSuitablePet", reference, -1)) {
        const peer = record(reference.fieldc, "suitable pet reference target");
        const empty = call("getEmptySprite");
        // 4d4adc: peer Pet+790 PushEvent(0x2b, Empty, this).
        if (world.pushEvent === undefined) createNativePetEventInsertion(world).invoke(peer, record(peer.execution, "suitable pet execution").field0, 0x790, 0x2b, empty, actor);
        else invoke("pushEvent", peer, 0x2b, empty, actor);
      }
    } finally {
      links.destroy(reference, 0);
    }
  }

  function entry() {
    shell().field2c8 = actor;
    Object.assign(state(), { flag4b6c: 0, field4a64: -1, field4a68: -1, field4b90: 0, field4b68: 0 });
    if (chance(50)) {
      if (boolean("getIsNewborn")) sound(pick(13, 14));
      else {
        const third = species() === 1 ? 47 : 31;
        const second = species() === 1 ? 47 : 31;
        const first = species() === 1 ? 47 : 31;
        sound(pick(first, second, third, 30, 30));
      }
    }
    if (boolean("getIsNewborn")) call("eyesClosed");
    else { call("lookAtUser"); call("eyesNormal"); }
  }

  // Returns true only when native CanGoToSleepAfterPetting causes an early exit.
  function* ongoingEffectsTask() {
    if (lowByte(shell().flag2da, "shell.flag2da")) {
      const controller=record(shell().field2cc, "shell.field2cc"),rate=nativeRuntimeMemoryFor(controller)?createNativeDeviceControl(world).readRate(controller):controller.field1c;
      if (typeof rate !== "number") fail("device.field1c");
      // x87 unordered comparisons have C3 set: native treats NaN like equality.
      if (rate !== SLOW_DEVICE_RATE && !Number.isNaN(rate)) call("setPettingDeviceRate", shell().field2cc, SLOW_DEVICE_RATE);
      if (!boolean("getIsNewborn") && species() === 0 && chance(1)) {
        if (read("field3e9c") === 0) {
          call("setPurring", signed(call("getTraitValue2", actor, 1), "trait 1") >= 50 ? 2 : 1);
        } else if (!boolean("getIsNewborn") && chance(25)) call("setPurring", 0);
      }
      if (boolean("getIsNewborn")) {
        if (chance(20)) sound(pick(13, 14));
        return false;
      }
      const current = mode();
      if (current === 2) {
        const neutral = read("field302c");
        const settled = [23, 22, 2, 4, 12].some(value => neutral === mapNeutral(value));
        const cat = species() === 0;
        if (chance(cat ? 2 : 10) && read("field3e9c") === 0) {
          if (!settled && read("field4b68") >= 3) {
            const second = species() === 1 ? 52 : 28;
            const first = species() === 1 ? 39 : 27;
            sound(pick(first, second, 26, 15));
          } else sound(pick(26, 15));
        }
        if (chance(5)) call(random() % 2 === 0 ? "lookAtUser" : "lookForward");
        if (chance(5)) call(random() % 2 === 0 ? "eyesNormal" : "eyesPleased");
      } else if (current === 3) {
        const cat = species() === 0;
        if (chance(cat ? 5 : 20)) {
          const second = species() === 1 ? 52 : 31;
          const first = species() === 1 ? 45 : 31;
          sound(pick(first, second, 29, 15));
        }
        if (chance(5)) {
          const selection = random() % 3;
          if (selection === 0) call("lookAtUser");
          // Original case zero FALLS THROUGH into LookForward.
          call(selection === 1 ? "lookAtRandomPoint" : "lookForward");
        }
        if (chance(5)) call(["eyesNormal", "eyesClosed", "eyesPleased"][random() % 3]);
      } else if (current === 4 && chance(30)) {
        if (species() === 1) sound(pick(52, 29, 45, 52, 15));
        else if (chance(20)) sound(pick(31, 15));
        if (read("field4b90") > 400 && chance(3) && lowByte((yield* callTask("canGoToSleepAfterPetting")), "canGoToSleepAfterPetting")) return true;
      } else if (current === 5 && chance(30)) {
        const fourth = species() === 1 ? 45 : 31;
        const third = species() === 1 ? 52 : 31;
        const second = species() === 1 ? 52 : 31;
        sound(pick(9, second, third, fourth, 15));
        if (read("field4b90") > 900 && chance(10) && lowByte((yield* callTask("canGoToSleepAfterPetting")), "canGoToSleepAfterPetting")) return true;
      }
    } else {
      const controller=record(shell().field2cc, "shell.field2cc"),rate=nativeRuntimeMemoryFor(controller)?createNativeDeviceControl(world).readRate(controller):controller.field1c;
      if (typeof rate !== "number") fail("device.field1c");
      if (rate === SLOW_DEVICE_RATE || Number.isNaN(rate)) {
        call("setPettingDeviceRate", shell().field2cc, 1);
        call("pettingDeviceCommand7", shell().field2cc);
      }
    }
    return false;
  }

  function normalModeCue(region, movement) {
    if (region === 0) { cue(1); return; }
    if (atNeutral(23) && read("field4b68") < 5 && shellMode() !== 0) {
      cue(movement >= 10 ? 168 : 167); return;
    }
    if (atNeutral(22) && read("field4b68") < 5 && shellMode() !== 0) {
      cue(movement >= 10 ? 170 : 169); return;
    }
    if ((atNeutral(2) || atNeutral(3)) && read("field4b68") < 5) {
      cue(shellMode() === 0 ? 27 : movement >= 10 ? 172 : 171); return;
    }
    if (atNeutral(12) && read("field4b68") < 5 && shellMode() !== 0) { cue(173); return; }
    if (atNeutral(4) && read("field4b68") < 5 && shellMode() !== 0) { cue(174); return; }
    if (chance(signed(call("mapTraitToRange", 0, 3, 8), "trait range"))) {
      cue(shellMode() === 0 ? 603 : 188); return;
    }
    if (region === 1 || region === 2) {
      const fast = movement >= 10 && shellMode() !== 0;
      cue(region === 1 ? (fast ? 176 : 175) : (fast ? 178 : 177)); return;
    }
    if (region === 7) {
      if (shellMode() === 0 && species() === 0) cue(180);
      else cue(movement < 10 ? pick(179, 194) : pick(180, 195, 196));
      return;
    }
    if (movement > 30 && shellMode() !== 0) {
      if (chance(75)) cue(chance(50) ? 182 : 183);
      else {
        const reaction = signed(virtual("getBadPetReaction"), "reaction");
        if (reaction === 2 || reaction === 3) {
          cue(97);
          call("setHeadTracking", 1, call("getCursorSprite"), 0, 2500, 0);
          if (species() === 0) virtual("pushCatAction", pick(108, 599));
          else virtual("pushDogAction", 219);
        } else if (reaction === 4) cue(181);
      }
    } else if (shellMode() === 0) cue(species() === 0 ? 180 : 179);
    else cue(movement < 10 ? 185 : 184);
  }

  function* executePettingTask(enter, exit) {
    if (lowByte(enter, "enter")) entry();
    if (lowByte(exit, "exit")) {
      const next = world?.getNextPetState === undefined ? signed(actor?.stateMachine?.field8, "stateMachine.field8")
        : signed(call("getNextPetState"), "next state");
      if (next !== 0x34) call("setPurring", 0);
      return;
    }
    const output = {};
    if (pop(output)) return;
    state().field4b90 = (read("field4b90") + 1) | 0;
    if (yield* ongoingEffectsTask()) return;
    const remaining = world?.getStackRemaining === undefined ? scheduling.getStackRemaining()
      : signed(call("getStackRemaining"), "stack remaining");
    if (remaining < 5 && read("flag4b6c") === 1) {
      const point = record(call("getSpriteLocation", call("getCursorSprite")), "cursor position");
      state().field4a64 = signed(point.x, "cursor x");
      state().flag4b6c = 0;
      state().field4a68 = signed(point.y, "cursor y");
    }
    if (read("field4b90") === 1 || chance(1)) notifyPeer();
    if ((signed(output.value, "frame mask") & 1) === 0) return;
    call("incrementTraitValue3", actor, 3, 1);
    const movement = signed(virtual("getCursorMovement"), "cursor movement");
    const region = signed(virtual("whichRegionBeingPet"), "region");
    if (!boolean("getIsNewborn") && mode() === 2 && chance(30) && region >= 3 && region <= 5) {
      yield* virtualTask("petRegionSwitch", region); return;
    }
    const stopped = lowByte(virtual("hasUserStoppedPetting"), "hasUserStoppedPetting");
    if (stopped && chance(20)) {
      if (boolean("getIsNewborn")) yield* virtualTask("cleanUpAfterPetting");
      else yield* callTask("newState", 0x35);
      return;
    }
    state().flag4b6c = 1;
    if (boolean("getIsNewborn")) cue(428);
    else {
      if (lowByte(virtual("isPetGettingMoreIntimate"), "isPetGettingMoreIntimate") && !stopped) {
        virtual("setPettingMode", (mode() + 1) | 0);
        if (mode() === 3 && species() === 1 && chance(50)) virtual("setPettingMode", (mode() + 1) | 0);
        call("lookForward");
      } else virtual("setPettingMode", mode());
      if (lowByte(virtual("isUserHoldingBrush"), "isUserHoldingBrush") || shellMode() === 0) virtual("setPettingMode", 2);
      let current = mode();
      if (species() === 0 && current === 4) current = 5;
      if (current === 2) normalModeCue(region, movement);
      else if (current === 3) {
        if (stopped) { call("lookAtUser"); cue(164); }
        else cue(movement >= 10 ? 170 : 169);
      } else if (current === 4) {
        if (stopped) { call("lookAtUser"); cue(pick(165, 200)); }
        else cue(pick(187, 187, 187, 187, 197, 198));
      } else if (current === 5) {
        if (stopped) { call("lookAtUser"); cue(165); }
        else if (chance(50)) cue(187);
        else cue(mode() === 5 ? 166 : 186);
      } else if (current === 6) {
        yield* callTask("newState", 0x36); return;
      }
    }
    state().field4b68 = (read("field4b68") + 1) | 0;
    if (!pop(output)) shell().field2c8 = actor;
  }

  function* executeUpsetPettingTask(enter, exit) {
    // enter is unused in the native body, including validation.
    if (lowByte(exit, "exit")) { call("resetEyelids"); return; }
    const output = {};
    if (pop(output) || (signed(output.value, "frame mask") & 1) === 0) return;
    if (mode() > 2) yield* callTask("newState", 0x34);
    else yield* virtualTask("cleanUpAfterPetting");
  }

  function* executeMayEndPettingTask(enter, exit) {
    if (lowByte(enter, "enter")) {
      state().field4a6c = mode();
      call("lookAtUser");
      const selection = random() % 4;
      call(selection === 0 ? "eyesNormal" : selection === 1 ? "eyesWideOpen" : "eyesSad");
    }
    if (lowByte(exit, "exit")) { call("lookForward"); return; }
    const output = {};
    if (pop(output)) return;
    if (chance(5)) {
      const speciesSound = species() === 1 ? 47 : 31;
      sound(pick(3, 26, speciesSound, 28));
    }
    if ((signed(output.value, "frame mask") & 1) === 0) return;
    call("lookAtUser");
    const movement = read("field4a64") !== -1 && read("field4a68") !== -1
      ? signed(virtual("getCursorMovement"), "cursor movement") : 0;
    const region = signed(virtual("whichRegionBeingPet"), "region");
    if (region !== 0 && movement !== 0 && lowByte(shell().flag2da, "shell.flag2da")) {
      yield* virtualTask("petRegionSwitch", region);
      return;
    }
    if (mode() <= 1) { yield* virtualTask("cleanUpAfterPetting"); return; }
    const current = mode();
    const threshold = signed(call("mapTraitToRange", 2, 20, 50), "trait range");
    // Mode 2 skips the full-threshold draw. Other modes get a second draw only
    // after the first fails; the half-threshold uses signed truncation to zero.
    if ((current !== 2 && chance(threshold)) || chance(Math.trunc(threshold / 2))) {
      virtual("setPettingMode", (current - 1) | 0);
    }
    const original = read("field4a6c");
    if (original === 2) cue(1);
    else if (original === 3) cue(164);
    else if (original >= 4 && original <= 6) cue(165);
    pop(output); // Native intentionally ignores this second gate's return/mask.
  }

  function* executeAfterPettingTask(enter, exit) {
    if (lowByte(enter, "enter")) {
      call("resetStack", 1, 5);
      if (chance(50)) {
        if (lowByte((yield* callTask("canGoToSleepAfterPetting")), "canGoToSleepAfterPetting")) return;
      } else cue(189);
    }
    if (lowByte(exit, "exit")) { call("resetEyelids"); return; }
    const output = {};
    if (pop(output) || (signed(output.value, "frame mask") & 1) === 0) return;
    yield* virtualTask("cleanUpAfterPetting");
  }

  function* dispatchPettingStateTask(requested, enter, exit) {
    if (requested === 0x34) yield* executePettingTask(enter, exit);
    else if (requested === 0x35) yield* executeMayEndPettingTask(enter, exit);
    else if (requested === 0x36) yield* executeAfterPettingTask(enter, exit);
    else if (requested === 0x37) yield* executeUpsetPettingTask(enter, exit);
    else return false;
    return true;
  }
  const executePetting=(...args)=>runNativeSynchronousTask(executePettingTask(...args)),
    executeUpsetPetting=(...args)=>runNativeSynchronousTask(executeUpsetPettingTask(...args)),
    executeMayEndPetting=(...args)=>runNativeSynchronousTask(executeMayEndPettingTask(...args)),
    executeAfterPetting=(...args)=>runNativeSynchronousTask(executeAfterPettingTask(...args)),
    dispatchPettingState=(...args)=>runNativeSynchronousTask(dispatchPettingStateTask(...args));
  return { executePetting, executeMayEndPetting, executeAfterPetting,
    executeUpsetPetting, dispatchPettingState, executePettingTask,executeUpsetPettingTask,executeMayEndPettingTask,executeAfterPettingTask,dispatchPettingStateTask };
}
