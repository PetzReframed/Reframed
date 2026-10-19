import { createNativePetting } from "./native-petting.js";
import { createNativePettingCleanup } from "./native-petting-cleanup.js";
import { createNativePetState } from "./native-pet-state.js";
import { createNativeReferenceLink } from "./native-reference-link.js";
import { createNativePetLifecycle } from "./native-pet-lifecycle.js";
import { createNativePetEmotions } from "./native-pet-emotions.js";

// PetSprite::RunUpdate [4d2d90,4d3294). Native receiver is pet+3430;
// this API accepts the owning actor and keeps all offsets relative to that actor.
// runAlpoUpdate is the direct base call 4a7670; its default uses the supplied
// native updateScenePhase for child traversal, then grabbed/physical ownership.
// updatePetLifecycle is 4d1270. Neither is skipped for a petting actor.
//
// Reached synchronous readers/effects are actor-first, receiver=world:
// getPetUpdateSceneName -> SSv+32a ANSI string; getPetUpdateBrainValue(brain,offset)
// invokes the embedded +c getter; getPetUpdateNamePointer(textInfo) is 4b9f70.
// isPetUpdateNoticeQueued -> global6587d0; queuePetUpdateNotice(record) ->406280
// on global6587e0; postPetUpdateMessage(hwnd,msg,wparam,lparam) -> PostMessageA.
// getMyAdoptedPetIndex(1) is +8fc. getScriptCallbackGlobals returns live shell.
// queuePetUpdateCarryGoal(dependentID) owns [4d3060,4d315b): roster lookup,
// by-value references, GoalToken(10,99,...,1,-1,-1), AddGoal and destruction.
// It is a real subsystem boundary, not an invented successful goal insertion.
//
// field4930 and linked actor.execution.field3b7c are live reference records;
// field3d00 is represented only by actor.stateMachine, not a duplicate snapshot.
// updatePetEmotions(field3d54), updatePetGlobalState(field3d48) and updatePetSliders
// retain their distinct native receivers. No actor initialization is inferred.
export function createNativePetUpdate(actor, world, updateScenePhase) {
  const fail = name => { throw new Error(`Native pet update requires ${name}.`); };
  const record = (value, name) => {
    if (!value || typeof value !== "object" || Array.isArray(value)) fail(name);
    return value;
  };
  const signed = (value, name) => {
    if (!Number.isInteger(value) || value < -2147483648 || value > 2147483647) fail(`signed ${name}`);
    return value;
  };
  const word = (value, name) => {
    if (!Number.isInteger(value) || value < -2147483648 || value > 4294967295) fail(`DWORD ${name}`);
    return value;
  };
  const byte = (value, name) => {
    if (typeof value === "boolean") return Number(value);
    if (!Number.isInteger(value) || value < 0 || value > 255) fail(`byte ${name}`);
    return value;
  };
  const call = (name, ...args) => {
    if (typeof world?.[name] !== "function") fail(name);
    const result = world[name](actor, ...args);
    if (result && typeof result.then === "function") fail(`synchronous ${name}`);
    return result;
  };
  const boolean = (value, name) => typeof value === "boolean" ? value : (word(value, name) & 255) !== 0;
  const state = () => record(actor?.execution, "actor.execution");
  const data = () => record(state().field4b64, "pet data");
  const shell = () => record(call("getScriptCallbackGlobals"), "shell");
  const links = createNativeReferenceLink(world);
  const petting = createNativePetting(actor, world);
  const goals = createNativePettingCleanup(actor, world);
  const sceneIs = expected => {
    const value = call("getPetUpdateSceneName");
    if (typeof value !== "string") fail("ANSI scene name");
    const name = value.split("\0", 1)[0];
    if ([...name].some(character => character.charCodeAt(0) > 255)) fail("ANSI scene name");
    return name.replace(/[A-Z]/g, character => character.toLowerCase()) === expected;
  };
  const brainValue = offset => signed(call("getPetUpdateBrainValue",
    record(data().field9b0, "pet brain"), offset), "brain value");
  const virtual = (name, implementation, ...args) => world?.[name] === undefined
    ? implementation(...args) : call(name, ...args);

  function runAlpoUpdate() {
    if (typeof updateScenePhase !== "function") fail("native child updateScenePhase");
    const result = updateScenePhase(record(state().field3430, "update interface"), 8);
    if (result && typeof result.then === "function") fail("synchronous child updateScenePhase");
    const cursor = call("getCursorSprite");
    if (cursor !== null) record(cursor, "cursor singleton");
    const holder = state().field3c38;
    if (holder !== null) record(holder, "holder");
    if (holder === cursor) call("runUpdateGrabbed");
    if (state().field3c38 === null && byte(state().flag3669, "physical flag") !== 0) {
      const attachment = state().field3b64;
      if (attachment !== null) {
        const cast = call("castPetUpdateAttachment", record(attachment, "attachment"));
        if (cast !== null) {
          record(cast, "attachment cast");
          // Both pet vtables resolve +2bc to the original empty RET at405ce0.
          if (world?.emptyPetSoundQueue !== undefined) call("emptyPetSoundQueue");
        }
      }
    }
  }

  function runUpdate() {
    virtual("runAlpoUpdate", runAlpoUpdate);
    virtual("updatePetLifecycle", () => createNativePetLifecycle(actor, world).updatePetLifecycle());
    if (sceneIs("nursery")) state().field4bd4 = (signed(state().field4bd4, "nursery ticks") + 1) | 0;
    else state().field4bd4 = 0;
    if (sceneIs("nursery") && signed(state().field4bd4, "nursery ticks") > 20) shell().flag19 = 1;

    if (byte(data().flag5bc80, "pet data.flag5bc80") === 0 &&
        brainValue(0x134) <= 10 && !sceneIs("adoption center") && brainValue(0x160) >= 50 &&
        (word(call("getPetUpdateNamePointer", record(data().field5bbb8, "pet name")), "name pointer") >>> 0) !== 0x5b6428) {
      data().flag5bc80 = 1;
      const queued = boolean(call("isPetUpdateNoticeQueued"), "notice queue flag");
      const index = signed(call("getMyAdoptedPetIndex", 1), "adopted pet index");
      if (queued) call("queuePetUpdateNotice", { field0: 12, field8: index });
      else call("postPetUpdateMessage", shell().field540, 0x865, 0x84a50000, index);
    }

    state().field3e1c = (signed(state().field3e1c, "update count") + 1) | 0;
    state().flag4912 = 0;
    state().flag4913 = 0;
    state().field3ed0 = (signed(state().field3ed0, "catnip countdown") - 1) | 0;
    if (state().field3ed0 < 0) state().field3ed0 = 0;
    if (byte(state().flag3ed4, "catnip pending") !== 0) {
      state().flag3ed4 = 0;
      call("handleCatnipped", 0);
    }
    if (byte(state().flag4916, "input latch") !== 0 && byte(shell().flag2da, "shell.flag2da") === 0) {
      state().flag4916 = 0;
    }
    const reference = record(state().field4930, "pet linked reference");
    const linked = reference.fieldc;
    if (linked !== null) {
      const other = record(record(linked, "linked actor").execution, "linked actor.execution");
      links.assign(record(other.field3b7c, "linked actor reference"), null);
      other.field3b8c = -1;
      links.assign(record(state().field4930, "pet linked reference"), null);
    }
    call("handleEvents");
    if (signed(state().field4928, "dependent countdown") > 0) {
      state().field4928 = (state().field4928 - 1) | 0;
      if (state().field4928 === 0 && boolean(call("carryBaby"), "carry baby")) {
        const id = signed(state().field4900, "dependent id");
        call("queuePetUpdateCarryGoal", (id << 16) >> 16);
      }
      return;
    }
    call("handleMiscEnvironment");
    call("handleMiscLayering");
    call("handleSocialAwareness");
    call("handleUserTugging");
    virtual("handlePetting", petting.handlePetting);
    call("handleBiorhythms");
    call("handleEvents");
    virtual("updatePetEmotions", manager => createNativePetEmotions(actor, world).updateEmotions(manager),
      record(state().field3d54, "emotion manager"));
    virtual("updatePetGoals", goals.updateGoals, record(state().field3d50, "goal manager"));
    virtual("updatePetGlobalState", machine => createNativePetState(actor, world).updateGlobalState(machine),
      record(state().field3d48, "global state machine"));
    virtual("updatePetState", () => createNativePetState(actor, world).updateState());
    call("handleCaseZSort");
    const sliders = state().field3d4c;
    if (sliders !== null) call("updatePetSliders", record(sliders, "slider window"));
    call("updateShiftSprite");
    const target = state().field330c;
    if (target !== null) {
      record(target, "carried sprite");
      if (signed(call("getPetUpdateTargetAdjective", target, 0), "target type") === 6 &&
          signed(call("getPetUpdateTargetAdjective", target, 5), "target subtype") === 100) {
        const current = signed(record(actor?.stateMachine, "state machine").field4, "current state");
        const enabled = current !== 0x18 && current !== 0x1b;
        const ball = signed(state().field3310, "attachment ball");
        const mapped = petting.getModelBall(3);
        call("updatePetCarriedSprite", target, enabled, ball === mapped, byte(state().flag496c, "flag496c"));
      }
    }
    state().flag490c = 0;
  }
  return { runUpdate };
}
