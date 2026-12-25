import {hiddenWallDecoration} from './native-wall-decorations.js';
import { isNativeFrameActorTable } from './native-world-frame-actor-drawing.js';
import { setNativeAlpoHolder } from './native-toy-update-virtuals.js';
import {isNativeSceneAreaTable} from './native-scene-area-tables.js';
import {isNativeEditorAreaTable} from './native-editor-area-construction.js';
import {createNativeEditorUpdate} from './native-editor-update.js';
import {createNativeSceneAreaVirtuals} from './native-scene-area-virtuals.js';
import {createNativeNurseryLifecycle} from './native-nursery-lifecycle.js';
import {isNativeNurseryAreaTable} from './native-nursery-construction.js';
import {runNativeTask,isNativeTaskContinuation,claimNativeTaskContinuation,runNativeSynchronousTask,resolveNativeTaskResultTask} from './native-runtime-continuation.js';
import {createNativeWorldAdmissionPrelude} from './native-world-admission-prelude.js';
import {isNativeFamilyRoomAreaTable} from './native-family-room-construction.js';
import {createNativeFamilyRoomLifecycle} from './native-family-room-lifecycle.js';
import {createNativeAdoptionAreaUpdate} from './native-adoption-area-update.js';
import {createNativeWorldAdmission} from './native-world-admission.js';
import {createNativeAdoptionAreaLifecycle} from './native-adoption-area-lifecycle.js';
import {NATIVE_SPECIAL_AREA_TABLES} from './native-special-area-construction.js';
import {isNativeAdoptionAreaTable} from './native-download-area-construction.js';
import { randomSample } from "./goal-selection.js";
import { createNativePettingCursor } from "./native-petting-cursor.js";
import { createNativeReferenceLink } from "./native-reference-link.js";
import { createNativePetUpdate } from "./native-pet-update.js";
import { createNativePetUpdatePhases } from "./native-pet-update-phases.js";
import { createNativeSceneMembership } from "./native-scene-membership.js";
import { createNativeWorldSceneOrder } from "./native-world-scene-order.js";
import { createNativeWorldSceneChanges } from "./native-world-scene-changes.js";
import { NATIVE_AREA_TABLES } from './native-area-construction.js';
import { createNativeAreaUpdate } from './native-area-update.js';
import { nativeRuntimeMemoryFor, nativeRuntimePointerSlots } from "../shared/native-runtime-memory.js";
import { NATIVE_UPDATE_INTERFACE_VTABLE } from "./native-update-interface-construction.js";
import { nativeWorldFrameOutputVector, createNativeWorldFrameOutput } from './native-world-frame-output.js';
import { createNativeWorldFramePublication } from './native-world-frame-publication.js';
import { isNativePlaypenAreaTable } from './native-playpen-area-tables.js';
import { nativeHeapRecordHasDirectFields } from './native-actor-storage.js';
import { hasNativeParticleChecks } from './native-weather-dormancy.js';
import { isNativeDoneTask } from './native-shared-world-routing.js';

// Original PE SHA256 908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab.
// Read-only complete-body hashes and instruction/ABI pins are in
// tests/petz/test_native_world_update.py. Addresses below have exclusive ends.
//
// shell is the live 4783f0 object: flag29 (pause), flag2b/flag1d (admission
// mode/startup), field274, unsigned WORD field348/field34a, signed DWORD
// field368 (tick), field370 (admission countdown), field2f8/field2fc (signed x/y),
// flag2c4 (cursor reset), flag2da/flag2d0 (held-object release gates).
// No clock, RAF counter, raw-state initialization, or per-pet cursor pumping.
//
// world.global66a810 is the scene manager. Embedded references field4/field14/
// field24 contain fieldc at native +10/+20/+30; these are the ONLY storage for
// those pointers. field58 is its existing output vector. global66a098 and
// global66a088 are the actual transient/held sprite references; their fieldc
// aliases native 66a0a4/66a094. global66a678 is the signed traversal depth.
// A base scene has field0=NATIVE_WORLD_SCENE_VTABLE, flag8, field10c,
// field110 (live Array of owning actor identities/null), field114 (signed count).
// Each actor exposes execution.field3430, its embedded update interface; adapters
// must alias existing actor storage rather than construct replacement actors.
//
// Every service is synchronous, this=world, required only when reached:
// getCursorSprite(shell) -> cursor; getPettingCursorManager(cursor) -> 663238.
// updateWorldCursorPosition(cursor, outputPoint, x, y) [cursor+2d8/4ba950],
// including the real 4a80a0 move/coordinate effects (output is call-local).
// applyPettingCursorFrame(cursor, manager, frame) is the actual 45f310 service.
// nextRandom() is the shared raw MSVCRT stream, never a second scheduler RNG.
//
// runWorldAdmissionPrelude(shell, {startupIndex}) -> boolean:
// owns [4f2d29,4f2e3b), all local list/reference lifetimes and random choice;
// true means the 4f2e39 branch to 4f2e58, false the 4f2e3b continuation.
// runWorldAdmissionSelection(shell, {startupIndex}):
// owns [4f2e58,4f33d0), including nested selection gates, allocation, retained
// references, constructors, and native recovery. It must not reset +370.
// Optional overrides preserve the same ABI; default prelude and selection
// compose the recovered native admission bodies.
//
// dispatchWorldSceneUpdate(receiver, slot) handles derived root interfaces.
// dispatchWorldSpriteUpdate(sprite, receiver, slot) handles derived children;
// receiver is exactly sprite.execution.field3430, slot is 0/4/8. Known pet
// tables 5b7df4/5b888c/5b92a4 default to their distinct recovered phases when
// the dispatcher is absent; an explicit dispatcher overrides these defaults.
// Slots0/4 are separate consumers, NOT three calls to pet RunUpdate. Base interfaces
// recurse here by default. Every child uses the same live shell tick.
// dispatchWorldSceneLifecycle(receiver, slot) [old+74/new+70].
// assignWorldSceneReference(reference, scene) owns scene-specific +4 vbtable
// adjustment/linking [4cf150 semantics], NOT sprite's +130 adjustment.
// collectWorldSpriteOrdinals(manager) [4cda10], resolveWorldSceneChanges(manager)
// [4ce070], updateWorldSceneCollisions(receiver,0) [4c1ce0],
// collectWorldFrameOutput(manager.field58,0x10) [4cf460],
// publishWorldFrameOutput(manager.field58) [global668e30,48e350],
// releaseWorldHeldSprite(sprite,0,0) [sprite+220].
// Collection services own native temporary allocations and unwinding.
//
// Host contract failures propagate with completed writes/links intact. They
// are not C++ game exceptions: the outer 4f3612 diagnostic recovery handler
// (global6696c0 etc.) is not fabricated or used to swallow missing services.
export const NATIVE_WORLD_SCENE_VTABLE = NATIVE_UPDATE_INTERFACE_VTABLE;
export const NATIVE_WORLD_UPDATE_SCOPE = Object.freeze({
  shellEntry: 0x4f3550, shellNormalEnd: 0x4f3612,
  admissionEntry: 0x4f2be0, admissionEnd: 0x4f3444,
  transitionEntry: 0x4cd940, transitionEnd: 0x4cda09,
  worldEntry: 0x4cdb10, worldEnd: 0x4cdc94,
  phases: Object.freeze([0x4c0b50, 0x4c0bc0, 0x4c0c20]),
});

const UPDATE_SLOTS = [0, 4, 8];
const UNSET_ALLOCATION = {};
const SCENE_PHASE_FIELDS = Object.freeze(["field110", "field10c"]);
const worldUpdateServices=new WeakMap();
function servicesForWorld(world){
 let s=worldUpdateServices.get(world);
 if(!s){
  s={
   links:createNativeReferenceLink(world),
   pettingCursors:new WeakMap(),
   sceneChanges:null,
   sceneAreaVirtuals:null,
   nurseryLifecycle:null,
   familyRoomLifecycle:null,
   adoptionLifecycle:null,
   admissionPrelude:null,
   admission:null,
   membership:null,
   sceneOrder:null,
   frameOutput:null,
   framePublication:null,
  };
  worldUpdateServices.set(world,s);
 }
 return s;
}

export function createNativeWorldUpdate(shell, world) {
  const fail = name => { throw new Error(`Native world update requires ${name}.`); };
  const object = (value, name) => {
    if (!value || typeof value !== "object" || Array.isArray(value)) fail(name);
    return value;
  };
  const pointer = (value, name) => value === null ? null : object(value, name);
  const integer = (value, name, low = -0x80000000, high = 0x7fffffff) => {
    if (!Number.isInteger(value) || value < low || value > high) fail(name);
    return value;
  };
  const read = (value, name) => integer(value[name], name);
  const byte = (value, name) => integer(value[name], name, 0, 255);
  const word = name => integer(shell[name], name, 0, 65535);
  const call = (name, ...args) => {
    if (typeof world?.[name] !== "function") fail(name);
    const result = world[name](...args);
    if (result && typeof result.then === "function") fail(`synchronous ${name}`);
    return result;
  };
  const reference = (owner, name) => object(owner[name], name);
  const resource = (owner, name) => pointer(reference(owner, name).fieldc, `${name}.fieldc`);
  const manager = () => object(world.global66a810, "global66a810");
  const currentScene = value => object(resource(value, "field4"), "current scene");
  const svc = world && (typeof world === "object" || typeof world === "function") ? servicesForWorld(world) : { links: createNativeReferenceLink(world), pettingCursors: new WeakMap() };
  const links = svc.links;
  let editorUpdate, adoptionAreaUpdate, areaUpdate;
  const petUpdates = new WeakMap(), petPhases = new WeakMap();
  function pettingCursorFor(cursor) {
    let p = svc.pettingCursors.get(cursor);
    if (!p) { p = createNativePettingCursor(cursor, world); svc.pettingCursors.set(cursor, p); }
    return p;
  }
  function petUpdaterFor(sprite) {
    let u = petUpdates.get(sprite);
    if (!u) { u = createNativePetUpdate(sprite, world, updateScenePhaseTask); petUpdates.set(sprite, u); }
    return u;
  }
  function petPhasesFor(sprite) {
    let p = petPhases.get(sprite);
    if (!p) { p = createNativePetUpdatePhases(sprite, world, updateScenePhase); petPhases.set(sprite, p); }
    return p;
  }
  function* resolveSceneChangesTask(value) {
    if(world.resolveWorldSceneChangesTask!==undefined)return yield* call('resolveWorldSceneChangesTask',value);
    if(world.resolveWorldSceneChanges!==undefined)return call('resolveWorldSceneChanges',value);
    const r = runNativeTask((svc.sceneChanges??=createNativeWorldSceneChanges(world)).resolveWorldSceneChangesTask(value));
    if(isNativeTaskContinuation(r))return yield* claimNativeTaskContinuation(r);
    return r;
  }

  function isPetUpdateTable(table) {
    const a = table?.address;
    return a === 0x5b7df4 || a === 0x5b888c || a === 0x5b92a4;
  }

  function* dispatchSceneTask(receiver, slot, sprite = null) {
    object(receiver, "scene receiver");
    if (receiver.field0 === NATIVE_WORLD_SCENE_VTABLE || (sprite===null && (receiver.field0===NATIVE_SPECIAL_AREA_TABLES.screenSaver||receiver.field0===NATIVE_SPECIAL_AREA_TABLES.transitory))) yield* updateScenePhaseTask(receiver, slot);
      else if(sprite===null&&world.dispatchWorldSceneUpdate===undefined&&world.dispatchWorldSceneUpdateTask===undefined&&isNativeEditorAreaTable(receiver.field0)){if(slot===8)yield* (editorUpdate??=createNativeEditorUpdate(world,updateScenePhaseTask)).runTask(receiver);else yield* updateScenePhaseTask(receiver,slot);}
    else if(sprite===null&&world.dispatchWorldSceneUpdate===undefined&&world.dispatchWorldSceneUpdateTask===undefined&&isNativeSceneAreaTable(receiver.field0)){if(slot===8)yield* (svc.sceneAreaVirtuals??=createNativeSceneAreaVirtuals(world)).runUpdateTask(receiver,updateScenePhaseTask);else if(slot===0)yield* (svc.sceneAreaVirtuals??=createNativeSceneAreaVirtuals(world)).runClicksTask(receiver,updateScenePhaseTask);else yield* updateScenePhaseTask(receiver,slot);}
    else if(sprite===null&&world.dispatchWorldSceneUpdate===undefined&&world.dispatchWorldSceneUpdateTask===undefined&&isNativeNurseryAreaTable(receiver.field0)){if(slot===8)yield* (svc.nurseryLifecycle??=createNativeNurseryLifecycle(world)).runUpdateTask(receiver,updateScenePhaseTask);else yield* updateScenePhaseTask(receiver,slot);}
    else if(sprite===null&&world.dispatchWorldSceneUpdate===undefined&&world.dispatchWorldSceneUpdateTask===undefined&&isNativeFamilyRoomAreaTable(receiver.field0)){if(slot===8)yield* (svc.familyRoomLifecycle??=createNativeFamilyRoomLifecycle(world)).updateTask(receiver,updateScenePhaseTask);else yield* updateScenePhaseTask(receiver,slot);}
    else if(sprite===null&&world.dispatchWorldSceneUpdate===undefined&&world.dispatchWorldSceneUpdateTask===undefined&&isNativeAdoptionAreaTable(receiver.field0)){if(slot===8)yield* (adoptionAreaUpdate??=createNativeAdoptionAreaUpdate(world,updateScenePhaseTask)).runTask(receiver);else yield* updateScenePhaseTask(receiver,slot);}
    else if (sprite === null && world.dispatchWorldSceneUpdate === undefined && world.dispatchWorldSceneUpdateTask === undefined &&
        (receiver.field0 === NATIVE_AREA_TABLES.root || receiver.field0 === NATIVE_AREA_TABLES.crib || isNativePlaypenAreaTable(receiver.field0))) { // the Playpen keeps Area::RunUpdate
      if (slot === 8) yield* (areaUpdate??=createNativeAreaUpdate(world, updateScenePhaseTask)).runUpdateTask(receiver);
      else yield* updateScenePhaseTask(receiver, slot);
    } else if (sprite !== null && world.dispatchWorldSpriteUpdate === undefined && world.dispatchWorldSpriteUpdateTask === undefined &&
        isPetUpdateTable(receiver.field0)) {
      if (slot === 8) {
        const r = runNativeTask(petUpdaterFor(sprite).runUpdateTask());
        if (isNativeTaskContinuation(r)) yield* claimNativeTaskContinuation(r);
      } else {
        const phases = petPhasesFor(sprite);
        if (slot === 0) phases.runInputPhase();
        else phases.runHistoryPhase();
      }
    } else if (sprite !== null) {
      const isTask = world.dispatchWorldSpriteUpdateTask !== undefined;
      let res;
      if (!isTask) {
        if (typeof world.dispatchWorldSpriteUpdate !== "function") fail("dispatchWorldSpriteUpdate");
        res = world.dispatchWorldSpriteUpdate(sprite, receiver, slot);
      } else {
        if (typeof world.dispatchWorldSpriteUpdateTask !== "function") fail("dispatchWorldSpriteUpdateTask");
        res = world.dispatchWorldSpriteUpdateTask(sprite, receiver, slot);
      }
      if (res !== undefined && res !== null && !isNativeDoneTask(res)) {
        if (typeof res.then === "function") fail(isTask ? "synchronous dispatchWorldSpriteUpdateTask" : "synchronous dispatchWorldSpriteUpdate");
        if (typeof res === "object") {
          if (isNativeTaskContinuation(res)) yield* claimNativeTaskContinuation(res);
          else if (typeof res.next === "function" && typeof res.throw === "function") {
            const r = runNativeTask(res);
            if (isNativeTaskContinuation(r)) yield* claimNativeTaskContinuation(r);
          }
        }
      }
    }
    else yield* resolveNativeTaskResultTask(call(world.dispatchWorldSceneUpdateTask===undefined?"dispatchWorldSceneUpdate":"dispatchWorldSceneUpdateTask", receiver, slot));
  }

  function* updateScenePhaseTask(receiver, slot) {
    object(receiver, "scene receiver");
    if (slot !== 0 && slot !== 4 && slot !== 8) fail("scene slot 0, 4 or 8");
    // read/byte with each name spelled at its access (one property cache per
    // name instead of a computed name across every record shape).
    if (integer(receiver.flag8, "flag8", 0, 255) === 0) return;
    let cachedMode = 0;
    if (slot === 0) { cachedMode = integer(receiver.field10c, "field10c"); if (cachedMode < 1) return; }
    if (slot === 8 && integer(receiver.field10c, "field10c") !== 3) return;
    if (integer(receiver.field114, "field114") === 0) return;
    world.global66a678 = (integer(world.global66a678, "global66a678") + 1) | 0;
    // Port addition (Fast weather, native-weather-dormancy.js): a parked idle
    // weather particle's three phases change nothing, so they are skipped.
    const dormancy = world.nativeWeatherDormancy;
    const directReceiver = nativeHeapRecordHasDirectFields(receiver, SCENE_PHASE_FIELDS) &&
      (dormancy === undefined || hasNativeParticleChecks(world));
    let lastAlloc = UNSET_ALLOCATION, lastSlots = null;
    // Native reloads the array every iteration, but captures the initial index.
    // There is no finally/depth restoration when a child throws.
    for (let index = (integer(receiver.field114, "field114") - 1) | 0; index >= 0; index--) {
      let allocation, slots;
      if (directReceiver && lastAlloc !== UNSET_ALLOCATION) {
        allocation = lastAlloc; slots = lastSlots;
      } else {
        allocation = receiver.field110;
        // An in-range slot of a live base allocation reads through the heap's
        // pointer slots: pointerWords(allocation)[index] is readPointer(allocation, index * 4).
        if (allocation === lastAlloc) slots = lastSlots;
        else { slots = nativeRuntimePointerSlots(allocation); lastAlloc = allocation; lastSlots = slots; }
      }
      let child;
      if (slots !== null && index < slots.count) child = slots.read(index * 4);
      else {
        const storage = nativeRuntimeMemoryFor(allocation)?.pointerWords(allocation) ?? allocation;
        if (!Array.isArray(storage) || !(index in storage)) fail(`scene child ${index}`);
        child = storage[index];
      }
      const sprite = pointer(child, `scene child ${index}`);
      if (sprite !== null) {
        if ((dormancy === undefined || !dormancy.parked(sprite)) && !hiddenWallDecoration(sprite)) {
          lastAlloc = UNSET_ALLOCATION; lastSlots = null;
          const childReceiver = object(object(sprite.execution, "sprite.execution").field3430,
            "sprite.execution.field3430");
          // Synchronous fast dispatch for child actors avoids per-actor generator allocations.
          if (childReceiver.field0 === NATIVE_WORLD_SCENE_VTABLE) {
            const r = runNativeTask(updateScenePhaseTask(childReceiver, slot));
            if (isNativeTaskContinuation(r)) yield* claimNativeTaskContinuation(r);
          } else if (world.dispatchWorldSpriteUpdate === undefined && world.dispatchWorldSpriteUpdateTask === undefined && isPetUpdateTable(childReceiver.field0)) {
            if (slot === 8) {
              const r = runNativeTask(petUpdaterFor(sprite).runUpdateTask());
              if (isNativeTaskContinuation(r)) yield* claimNativeTaskContinuation(r);
            } else if (slot === 0) petPhasesFor(sprite).runInputPhase();
            else petPhasesFor(sprite).runHistoryPhase();
          } else {
            const isTask = world.dispatchWorldSpriteUpdateTask !== undefined;
            let res;
            if (!isTask) {
              if (typeof world.dispatchWorldSpriteUpdate !== "function") fail("dispatchWorldSpriteUpdate");
              res = world.dispatchWorldSpriteUpdate(sprite, childReceiver, slot);
            } else {
              if (typeof world.dispatchWorldSpriteUpdateTask !== "function") fail("dispatchWorldSpriteUpdateTask");
              res = world.dispatchWorldSpriteUpdateTask(sprite, childReceiver, slot);
            }
            if (res !== undefined && res !== null && !isNativeDoneTask(res)) {
              if (typeof res.then === "function") fail(isTask ? "synchronous dispatchWorldSpriteUpdateTask" : "synchronous dispatchWorldSpriteUpdate");
              if (typeof res === "object") {
                if (isNativeTaskContinuation(res)) yield* claimNativeTaskContinuation(res);
                else if (typeof res.next === "function" && typeof res.throw === "function") {
                  const r = runNativeTask(res);
                  if (isNativeTaskContinuation(r)) yield* claimNativeTaskContinuation(r);
                }
              }
            }
          }
          if (slot === 0) { cachedMode = integer(receiver.field10c, "field10c"); if (cachedMode === 1) break; }
        } else if (slot === 0) {
          const mode = directReceiver ? cachedMode : integer(receiver.field10c, "field10c");
          if (mode === 1) break;
        }
      }
    }
    world.global66a678 = (integer(world.global66a678, "global66a678") - 1) | 0;
  }

  const sceneLifecycle=(receiver,slot)=>world.dispatchWorldSceneLifecycle===undefined
    ?(svc.adoptionLifecycle??=createNativeAdoptionAreaLifecycle(world)).invoke(receiver,receiver.field0,slot)
    :call('dispatchWorldSceneLifecycle',receiver,slot);
  function* transitionOrPauseTask(changeRoomSet) {
    const value = manager();
    const pending = resource(value, "field14");
    if (changeRoomSet || (pending !== null && pending !== resource(value, "field4"))) {
      // Port addition (load on demand, native-asset-store.js): the pending room's files, before the old room is left.
      const destination = changeRoomSet?.destination ?? pending;
      if (world.nativeAssets) { const wait = world.nativeAssets.sceneGate(destination, isNativeEditorAreaTable(destination.field0)); if (wait) yield wait; }
      const antWait=world.nativeBackyardAnts?.sceneGate(destination);if(antWait)yield antWait;
      world.nativeBackyardAnts?.reset();
      world.nativeSandstorm?.reset();
      world.nativeRareWeather?.reset();
      changeRoomSet?.leaving?.();
      // Port addition: a scene change closes the Case search (browser-case-search.js).
      if (world.nativeCaseSearch) world.nativeCaseSearch.close();
      world.nativeCaseMenuToggle?.close();
      // Port addition: and the clothes closet's search row (browser-clothes-closet-filter.js).
      if (world.nativeClothesClosetFilter) world.nativeClothesClosetFilter.close();
      world.nativeToyClosetFilter?.close();
      sceneLifecycle(currentScene(value), 0x74);
      yield* resolveSceneChangesTask(value);
      const previous = resource(value, "field4");
      if (previous !== resource(value, "field24")) {
        call("assignWorldSceneReference", reference(value, "field24"), previous);
      }
      if (changeRoomSet) changeRoomSet.activate();
      const next = resource(value, "field14");
      if (next !== resource(value, "field4")) {
        call("assignWorldSceneReference", reference(value, "field4"), next);
      }
      world.enteringWideRoom?.(currentScene(value));
      sceneLifecycle(currentScene(value), 0x70);
      yield* resolveSceneChangesTask(value);
      return true;
    }
    return byte(shell, "flag29") !== 0;
  }

  function updateAdmission() {
    let startupIndex = -1;
    if (word("field348") !== 0 && read(shell, "field274") !== 0 &&
        (read(shell, "field368") === 1 || read(shell, "field368") === 80)) {
      for (const [index, name] of ["field348", "field34a"].entries()) {
        if (word(name) !== 0) startupIndex = index;
      }
    }
    const admissionMode = byte(shell, "flag2b") !== 0;
    shell.field370 = (read(shell, "field370") - 1) | 0;
    if (admissionMode) {
      if (shell.field370 > 0 && startupIndex === -1 &&
          (byte(shell, "flag1d") === 0 || read(shell, "field368") !== 20)) return;
    } else {
      if (shell.field370 > 0) return;
      if (startupIndex === -1 &&
          (byte(shell, "flag1d") === 0 || read(shell, "field368") !== 20)) return;
    }
    const context = { startupIndex };
    let select = false;
    if (byte(shell, "flag2b") === 0) {
      select = world.runWorldAdmissionPrelude === undefined ? (svc.admissionPrelude??=createNativeWorldAdmissionPrelude(world)).run(shell) : call("runWorldAdmissionPrelude", shell, context);
      if (typeof select !== "boolean") fail("admission prelude branch boolean");
    }
    if (select || byte(shell, "flag2b") !== 0) {
      if (world.runWorldAdmissionSelection === undefined) (svc.admission??=createNativeWorldAdmission(world)).selection(shell, context);
      else call("runWorldAdmissionSelection", shell, context);
    }
    const slow = read(shell, "field274") !== 0 && byte(shell, "flag2b") === 0;
    const sample = randomSample(() => call("nextRandom")) >> 2;
    shell.field370 = slow ? ((sample % 30) + 30) * 20 : ((sample % 8) + 2) * 20;
  }

  function* updateWorldTask() {
    const value = manager();
    const antWait=world.nativeBackyardAnts?.sceneGate(currentScene(value));if(antWait)yield antWait;
    const draws = world.nativeBallzDraws;
    draws?.begin();
    try {
      if (world.collectWorldSpriteOrdinals === undefined) (svc.membership??=createNativeSceneMembership(world)).collectOrdinals(value);
      else call("collectWorldSpriteOrdinals", value);
      for (const slot of UPDATE_SLOTS) {
        const r = runNativeTask(dispatchSceneTask(currentScene(value), slot));
        if (isNativeTaskContinuation(r)) yield* claimNativeTaskContinuation(r);
      }
      world.nativeBackyardAnts?.update(currentScene(value));
      world.nativeSandstorm?.update(currentScene(value));
      world.nativeSceneOptions?.refresh(currentScene(value)); // port addition: the Scene menu's rows follow the room
      if (world.updateWorldSceneCollisions === undefined) (svc.sceneOrder??=createNativeWorldSceneOrder(world)).sort(currentScene(value), 0);
      else call("updateWorldSceneCollisions", currentScene(value), 0);
      if (world.collectWorldFrameOutput === undefined) (svc.frameOutput??=createNativeWorldFrameOutput(world)).collect(nativeWorldFrameOutputVector(value), 0x10);
      else call("collectWorldFrameOutput", nativeWorldFrameOutputVector(value), 0x10);
      const output = nativeWorldFrameOutputVector(value);
      if (world.publishWorldFrameOutput === undefined) (svc.framePublication??=createNativeWorldFramePublication(world)).hostServices.publishWorldFrameOutput(output);
      else call("publishWorldFrameOutput", output);
    } finally { draws?.end(); }
    // Port addition (browser-touch-long-press.js): the sprite that had the pointer this update, before it is let go.
    if (world.nativePointerClaimed !== undefined) world.nativePointerClaimed(resource(world, "global66a098"));
    if (resource(world, "global66a098") !== null) {
      links.assign(reference(world, "global66a098"), null);
    }
    yield* resolveSceneChangesTask(value);
    if (byte(shell, "flag2da") !== 0 || byte(shell, "flag2d0") !== 0) return;
    const held = resource(world, "global66a088");
    if (held !== null) {
      // +220 is SetHolder 4a86e0 in every AlpoSprite class (tests/petz/test_native_held_sprite_drawing.py).
      if (world.releaseWorldHeldSprite === undefined && isNativeFrameActorTable(held.execution?.field0)) setNativeAlpoHolder(held, world, 0, 0);
      else call("releaseWorldHeldSprite", held, 0, 0);
      // The virtual may replace or clear the global; never release a snapshot.
      if (resource(world, "global66a088") !== null) {
        links.assign(reference(world, "global66a088"), null);
      }
    }
  }

  function* updateTask() {
    object(shell, "shell");
    const cursor = object(call("getCursorSprite", shell), "cursor singleton");
    const y = read(shell, "field2fc"), x = read(shell, "field2f8");
    call("updateWorldCursorPosition", cursor, {}, x, y);
    {
      const mgr = manager(), pend = resource(mgr, "field14");
      if (pend !== null && pend !== resource(mgr, "field4")) {
        if (yield* transitionOrPauseTask()) return;
      } else if (byte(shell, "flag29") !== 0) return;
    }
    shell.field368 = (read(shell, "field368") + 1) | 0;
    updateAdmission();
    pettingCursorFor(cursor).tickPettingCursor(
      object(call("getPettingCursorManager", cursor), "global663238"));
    // Port addition (voice option only): Petz 4 DoDrawFrame 4ed2bd..4ed32f.
    const voice = world.nativeVoiceRecognition;
    if (voice) voice.beginFrame(shell);
    yield* updateWorldTask();
    // Port addition: a WM_MOUSEWHEEL delta no Case or closet input kept this update is dropped, so a
    // wheel turned where neither runs never scrolls one later (native-case-phases.js wheel,
    // native-clothes-closet.js wheel).
    if (world.nativeMouseWheelKept) world.nativeMouseWheelKept = false;
    else if (world.nativeMouseWheelDelta) world.nativeMouseWheelDelta = 0;
    // Port addition: a Case search no open Case ran input for this update closes (browser-case-search.js).
    if (world.nativeCaseSearch) world.nativeCaseSearch.endUpdate();
    world.nativeCaseMenuToggle?.endUpdate();
    // Port addition: a closet search row no closet ran input for this update closes (browser-clothes-closet-filter.js).
    if (world.nativeClothesClosetFilter) world.nativeClothesClosetFilter.endUpdate();
    world.nativeToyClosetFilter?.endUpdate();
    // Port addition: the camera button's zone follows the Case that ran input (browser-camera-options.js).
    if (world.nativeCameraOptions) world.nativeCameraOptions.endUpdate();
    if (voice) voice.endFrame();
    if (byte(shell, "flag2c4") !== 0) {
      shell.flag2c4 = 0;
      const cursorManager = object(call("getPettingCursorManager", cursor), "global663238");
      const queue = object(cursorManager.field124, "cursor queue");
      queue.field98 = 0;
      queue.field90 = 0;
      cursorManager.field130 = -1;
      cursorManager.field12c = 0;
      cursorManager.field128 = -1;
      cursorManager.field128 = 0;
      cursorManager.field11c = 0;
      pettingCursorFor(cursor).applyPettingCursorFrame(cursorManager, 0);
    }
  }

  const updateScenePhase=(...args)=>runNativeSynchronousTask(updateScenePhaseTask(...args));
  const update=()=>runNativeSynchronousTask(updateTask()),updateWorld=()=>runNativeSynchronousTask(updateWorldTask()),transitionOrPause=()=>runNativeSynchronousTask(transitionOrPauseTask());
  return { update,updateTask, updateAdmission, updateWorld,updateWorldTask, updateScenePhase, updateScenePhaseTask, transitionOrPause,transitionOrPauseTask };
}
