import {runNativeSynchronousTask,resolveNativeTaskResultTask} from './native-runtime-continuation.js';
import {createNativePetBiorhythmGoals} from './native-pet-biorhythm-goals.js';
import {createNativePetGoalPause} from './native-pet-goal-pause.js';
import {createNativePetStateVirtuals} from './native-pet-state-virtuals.js';
import { nativeRuntimeMemoryFor } from "../shared/native-runtime-memory.js";
import { setNativeGoalHistory } from "./native-goal-history.js";
import { createNativePettingCursor } from "./native-petting-cursor.js";
import {
  createNativeReferenceLink, NATIVE_SPRITE_REFERENCE_LINK_VTABLE, NATIVE_REFERENCE_LINK_BASE_VTABLE,
} from "./native-reference-link.js";
import { planPhasePosition } from "./tug-execution.js";

// Shared InteractionToken prefix: constructor 519270, Initialize 519500,
// operator= 519570. Embedded reference records retain their own ring identity.
export function createNativeInteractionTokens(world) {
  const invoke = (name, ...args) => {
    if (typeof world?.[name] !== "function") throw new Error(`Native interaction token requires ${name}.`);
    const result = world[name](...args);
    if (result && typeof result.then === "function") throw new Error(`Native interaction token requires synchronous ${name}.`);
    return result;
  };
  const links = createNativeReferenceLink({
    resolveReferenceLinkHead: (...args) => invoke("resolveReferenceLinkHead", ...args),
    linkBallStateResource(record, vtable, resource, offset) {
      if (vtable.address === 0x5b57ec || vtable.address === 0x5b5a3c) {
        links.link(record, invoke("resolveReferenceLinkHead", resource, offset));
      } else invoke("linkBallStateResource", record, vtable, resource, offset);
    },
  });
  function construct(token = {}) {
    for (const field of ["field8", "field18"]) {
      const ref = token[field] ?? (token[field] = {});
      ref.field8 = ref; ref.field4 = ref; ref.fieldc = null;
      ref.field0 = NATIVE_SPRITE_REFERENCE_LINK_VTABLE;
    }
    token.field0 = { address: 0x5b87c8 };
    token.field4 = -1;
    return token;
  }
  function initialize(token) {
    token.field4 = -1;
    links.assign(token.field8, null); links.assign(token.field18, null);
  }
  function copy(destination, source) {
    const id = source.field4;
    if (!Number.isInteger(id) || id < -0x80000000 || id > 0x7fffffff) {
      throw new Error("Native interaction token requires signed field4.");
    }
    destination.field4 = id;
    links.assign(destination.field8, source.field8.fieldc);
    links.assign(destination.field18, source.field18.fieldc);
  }
  function destroy(token) {
    token.field0 = { address: 0x5b87c8 };
    links.destroy(token.field18, 0); links.destroy(token.field8, 0);
  }
  return { links, construct, initialize, copy, destroy };
}

export function zeroNativeInteractionToken(token) {
  token.field0 = null; token.field4 = 0;
  for (const name of ["field8", "field18"]) {
    const ref = token[name] ?? (token[name] = {});
    ref.field0 = null; ref.field4 = null; ref.field8 = null; ref.fieldc = null;
  }
}

// PlanToken 519a30/519eb0/51a060, GoalToken 51a2f0/51a460/51a880 and the
// inlined last-goal constructor in GoalManager 51b170 share this live storage.
export function createNativeGoalTokens(actor, world) {
  const interaction = createNativeInteractionTokens(world);
  const { links } = interaction;
  const table = address => ({ address });
  const object = (value, name) => {
    if (!value || typeof value !== "object" || Array.isArray(value)) {
      throw new Error(`Native goal token requires ${name}.`);
    }
    return value;
  };
  const member = (owner, name) => object(owner[name] ?? (owner[name] = {}), name);
  const signed = (value, name) => {
    if (!Number.isInteger(value) || value < -0x80000000 || value > 0x7fffffff) {
      throw new Error(`Native goal token requires signed ${name}.`);
    }
    return value;
  };
  const call = (name, token) => {
    if (typeof world?.[name] !== "function") throw new Error(`Native goal token requires ${name}.`);
    const result = world[name](actor, token);
    if (result && typeof result.then === "function") throw new Error(`Native goal token requires synchronous ${name}.`);
  };
  const assign = (token, name, value) => links.assign(object(token[name], name), value);
  function reference(ref, vtable) {
    ref.field8 = ref; ref.field4 = ref; ref.fieldc = null; ref.field0 = vtable;
  }
  function resetPlanFields(token) {
    token.field34 = 0; token.field38 = -1;
    for (let offset = 0x3c; offset <= 0x68; offset += 4) {
      token[`field${offset.toString(16)}`] = offset === 0x4c ? -1 : 0;
    }
    token.flag6c = 0; token.flag6d = 0; token.flag6e = 0;
    for (let offset = 0x70; offset <= 0xbc; offset += 4) token[`field${offset.toString(16)}`] = 0;
    assign(token, "fieldc0", null); assign(token, "fieldd0", null);
    token.fielde0 = -1;
    assign(token, "fielde4", null);
  }
  function initializePlan(token, vtable = token.field0) {
    if (object(vtable, "PlanToken vtable").address !== 0x5b8824) {
      call("initializePettingPlanToken", token); return;
    }
    interaction.initialize(token);
    token.field28 = -1; token.field2c = -1; token.field30 = -1;
    resetPlanFields(token);
  }
  function goalFields(token) {
    token.field38 = 0; token.field34 = 0; token.field3c = 0;
    token.field134 = 0; token.flag138 = 0; token.field13c = 0;
  }
  function initializeGoal(token) {
    if (object(token.field0, "GoalToken vtable").address !== 0x5b8830) {
      call("initializePettingGoalToken", token); return;
    }
    interaction.initialize(token);
    token.field28 = -1; token.field2c = -1; token.field30 = -1;
    goalFields(token);
    initializePlan(object(token.field40, "GoalToken.field40"));
  }
  function constructPlan(token, inlined) {
    interaction.construct(token);
    if (inlined) token.field0 = table(0x5b883c);
    token.field28 = -1; token.field2c = -1; token.field30 = -1;
    reference(member(token, "fieldc0"), table(0x5b5a3c));
    reference(member(token, "fieldd0"), table(0x5b5a3c));
    reference(member(token, "fielde4"), NATIVE_SPRITE_REFERENCE_LINK_VTABLE);
    token.field0 = table(0x5b8824);
    resetPlanFields(token);
    return token;
  }
  function constructGoal(token, embedded = false) {
    if (embedded) interaction.construct(token);
    else {
      const first = member(token, "field8"), second = member(token, "field18");
      first.field0 = NATIVE_REFERENCE_LINK_BASE_VTABLE;
      first.field8 = first; first.field4 = first;
      first.field0 = NATIVE_SPRITE_REFERENCE_LINK_VTABLE; first.fieldc = null;
      second.field0 = NATIVE_REFERENCE_LINK_BASE_VTABLE;
      second.field8 = second; second.field4 = second;
      second.fieldc = null; second.field0 = NATIVE_SPRITE_REFERENCE_LINK_VTABLE;
      token.field0 = table(0x5b87c8); token.field4 = -1;
      links.assign(first, null); links.assign(second, null);
    }
    token.field0 = table(0x5b883c);
    token.field28 = -1; token.field2c = -1; token.field30 = -1;
    const plan = constructPlan(member(token, "field40"), !embedded);
    const planVtable = plan.field0;
    token.field0 = table(0x5b8830);
    goalFields(token);
    initializePlan(plan, planVtable);
    return token;
  }
  function retireArgument(ref) {
    if (ref.field4 !== ref) {
      object(ref.field4, "next argument link").field8 = ref.field8;
      object(ref.field8, "previous argument link").field4 = ref.field4;
    }
  }
  function constructParameterizedGoal(token, id, priority, first, second, value28, value2c, value30) {
    const active = new Set([second, first]);
    function copy(source, destination = {}) {
      // Track before the link callback: native exceptions unwind completed
      // reference bases even if the target link itself did not finish.
      destination.field8 = destination; destination.field4 = destination;
      const target = object(source, "reference argument").fieldc;
      destination.fieldc = null; destination.field0 = NATIVE_SPRITE_REFERENCE_LINK_VTABLE;
      active.add(destination);
      links.assign(destination, target);
      return destination;
    }
    const retire = ref => { retireArgument(ref); active.delete(ref); };
    try {
      const outerSecond = copy(second), outerFirst = copy(first);
      const innerSecond = copy(outerSecond), innerFirst = copy(outerFirst);
      token.field4 = signed(id, "goal ID");
      copy(innerFirst, member(token, "field8"));
      copy(innerSecond, member(token, "field18"));
      token.field0 = table(0x5b87c8);
      retire(innerFirst); retire(innerSecond);
      token.field28 = signed(value28, "field28"); token.field2c = signed(value2c, "field2c");
      token.field0 = table(0x5b883c); token.field30 = signed(value30, "field30");
      retire(outerFirst); retire(outerSecond);
      const plan = constructPlan(member(token, "field40"), true), planVtable = plan.field0;
      token.field0 = table(0x5b8830);
      goalFields(token);
      initializePlan(plan, planVtable);
      token.field38 = signed(priority, "priority");
      retire(first); retire(second);
      return token;
    } catch (error) {
      if (Number.isInteger(error?.nativeCode)) {
        for (const ref of [...active].reverse()) links.destroy(ref, 0);
      }
      throw error;
    }
  }
  function zeroGoal(token) {
    zeroNativeInteractionToken(token);
    for (let offset = 0x28; offset <= 0x3c; offset += 4) token[`field${offset.toString(16)}`] = 0;
    const plan = member(token, "field40");
    zeroNativeInteractionToken(plan);
    for (let offset = 0x28; offset <= 0xbc; offset += 4) {
      if (offset !== 0x6c) plan[`field${offset.toString(16)}`] = 0;
    }
    for (const name of ["flag6c", "flag6d", "flag6e", "flag6f"]) plan[name] = 0;
    for (const name of ["fieldc0", "fieldd0", "fielde4"]) {
      const ref = member(plan, name);
      ref.field0 = null; ref.field4 = null; ref.field8 = null; ref.fieldc = null;
    }
    plan.fielde0 = 0;
    token.field134 = 0;
    for (const name of ["flag138", "flag139", "flag13a", "flag13b"]) token[name] = 0;
    token.field13c = 0;
  }
  return { constructGoal, constructParameterizedGoal, zeroGoal, initializeGoal, initializePlan };
}

// CleanUpAfterPetting 4d6040..4d60d2. Original PE SHA256:
// 908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab.
// GoalManager: DeleteGoal 51baf0, CopyGoal 51b6b0, ClearGoal 51b690,
// UpdateGoals 51b520, SetPlanStepStatus 51bb30, UpdatePlan 51cbd0.
//
// execution.field3d50 is the LIVE manager; manager.field10 is its owning actor.
// manager.field14 is the ten-slot, fixed-address GoalToken array (stride 140).
// GoalToken.field40 is its embedded PlanToken. Both tokens retain native field
// offsets, including field8/field18 reference records (NOT copied JS pointers).
// Scalar copy fields are raw DWORD views (signed or unsigned), not float values.
// Plan references fieldc0/fieldd0 are intentionally NOT copied by operator=.
// field138/field6c etc. bytes are named flag138/flag6c. Token field0.address
// identifies Initialize: GoalToken 5b8830; PlanToken 5b8824.
// History field168 contains {field0:{address:5bf1e4},field4:id,field8:time},
// with count field16c and capacity field170. Storage growth is a real boundary.
//
// Required synchronous world services, reached only on their native paths:
// getPettingCursorManager(actor), getIsNewborn(actor), eyesClosed(actor),
// resetEyelids(actor), lookForward(actor); cursor services are documented in
// native-petting-cursor.js. clearPettingFuzz(actor) may override the base body.
// generatePettingGoal(owner) [+2d8], dispatchPettingGoal(owner,id,token) [+2f4],
// dispatchPettingPlan(owner,plan) [+2f8], maybeAddPettingPauseGoal(owner,id)
// [+2dc] are actual AI/registry boundaries, not successful empty fallbacks.
// getPettingGoalTime(actor) returns signed time_t from time(NULL).
// growPettingGoalHistory(actor,manager,requiredCount) implements 42e0b0/51d3f0
// and must update manager.field168/field170. printPettingGoals(actor,manager)
// implements diagnostic 51bc90, required only when owner.execution.field3ce4!=0.
// initializePettingGoalToken/initializePettingPlanToken(actor,token) dispatch
// unknown token Initialize virtuals, never inferred from object contents.
// Native reference-link services preserve their existing non-actor-prefixed ABI.
// No modes, shell ownership, stateMachine.field4, or 4a74 flags are cleared here.
export function clearNativePettingFuzz(actor) {
  const fail = name => { throw new Error(`Native petting requires ${name}.`); };
  const signed = (value, name) => {
    if (!Number.isInteger(value) || value < -2147483648 || value > 2147483647) fail(`signed ${name}`);
    return value;
  };
  const parameters = actor?.execution?.field3080?.fieldc?.field184;
  const count = (signed(parameters?.fieldc, "added count") + signed(parameters?.field8, "base count")) | 0;
  if (count < 0) fail("nonnegative fuzz clear count");
  if (count === 0) return;
  const fuzz = parameters.field1da70;
  if (!Array.isArray(fuzz) && !(fuzz instanceof Uint32Array) && !(fuzz instanceof Int32Array)) {
    fail("DWORD array fuzz");
  }
  for (let ball = 0; ball < count; ball++) {
    if (ball >= fuzz.length) fail(`fuzz[${ball}]`);
    fuzz[ball] = 0;
  }
}

export function createNativePettingCleanup(actor, world) {
  const fail = name => { throw new Error(`Native petting cleanup requires ${name}.`); };
  const object = (value, name) => {
    if (!value || typeof value !== "object" || Array.isArray(value)) fail(name);
    return value;
  };
  const signed = (value, name) => {
    if (!Number.isInteger(value) || value < -0x80000000 || value > 0x7fffffff) fail(`signed ${name}`);
    return value;
  };
  const byte = (value, name) => {
    if (!Number.isInteger(value) || value < 0 || value > 255) fail(`byte ${name}`);
    return value;
  };
  const word = (value, name) => {
    if (!Number.isInteger(value) || value < -0x80000000 || value > 0xffffffff) fail(`DWORD ${name}`);
    return value;
  };
  const lowByte = (value, name) => {
    if (typeof value === "boolean") return value;
    if (!Number.isInteger(value) || value < -0x80000000 || value > 0xffffffff) fail(`native boolean ${name}`);
    return (value & 255) !== 0;
  };
  const invoke = (name, ...args) => {
    if(name==="generatePettingGoal"&&world[name]===undefined&&nativeRuntimeMemoryFor(args[0]))return createNativePetBiorhythmGoals(world).invoke(args[0],args[0].execution.field0,0x2d8);
    if(name==="maybeAddPettingPauseGoal"&&world[name]===undefined&&nativeRuntimeMemoryFor(args[0]))return createNativePetGoalPause(world).invoke(args[0],args[0].execution.field0,0x2dc,args[1]);
    // 4d605e..4d6082: Pet +47c IsNewborn, then +3bc/+3b4 eyelids and +3ac LookForward.
    if(name==="getIsNewborn"&&world[name]===undefined&&nativeRuntimeMemoryFor(args[0]))return createNativePetGoalPause(world).child(args[0],args[0].execution.field0,0x47c);
    const eyes={eyesClosed:0x3bc,resetEyelids:0x3b4,lookForward:0x3ac};
    if(Object.hasOwn(eyes,name)&&world[name]===undefined&&nativeRuntimeMemoryFor(args[0]))return createNativePetStateVirtuals(world).invoke(args[0],args[0].execution.field0,eyes[name]);
    if (typeof world?.[name] !== "function") fail(name);
    const result = world[name](...args);
    if (result && typeof result.then === "function") fail(`synchronous ${name}`);
    return result;
  };
  function* generatePettingGoalTask(owner) {
    if(world.generatePettingGoalTask!==undefined)return yield* resolveNativeTaskResultTask(invoke('generatePettingGoalTask',owner));
    if(world.generatePettingGoal===undefined&&nativeRuntimeMemoryFor(owner))return yield* createNativePetBiorhythmGoals(world).invokeTask(owner,owner.execution.field0,0x2d8);
    return yield* resolveNativeTaskResultTask(invoke('generatePettingGoal',owner));
  }
  function* maybeAddPettingPauseGoalTask(owner,value) {
    if(world.maybeAddPettingPauseGoalTask!==undefined)return yield* resolveNativeTaskResultTask(invoke('maybeAddPettingPauseGoalTask',owner,value));
    if(world.maybeAddPettingPauseGoal===undefined&&nativeRuntimeMemoryFor(owner))return yield* createNativePetGoalPause(world).invokeTask(owner,owner.execution.field0,0x2dc,value);
    return yield* resolveNativeTaskResultTask(invoke('maybeAddPettingPauseGoal',owner,value));
  }
  const call = (name, ...args) => invoke(name, actor, ...args);
  const cursor = createNativePettingCursor(actor, world);
  const interaction = createNativeInteractionTokens(world);
  const { links } = interaction;
  const { initializeGoal, initializePlan } = createNativeGoalTokens(actor, world);
  const state = () => object(actor?.execution, "actor.execution");
  const manager = () => object(state().field3d50, "GoalManager");
  const owner = gm => object(gm.field10, "GoalManager.field10");
  const ownerState = gm => object(owner(gm).execution, "GoalManager owner.execution");
  const slot = (gm, index) => {
    if (!Array.isArray(gm.field14) || gm.field14.length !== 10) fail("ten live GoalManager.field14 slots");
    return object(gm.field14[index], `GoalToken[${index}]`);
  };
  const plan = goal => object(goal.field40, "GoalToken.field40");
  const read = (record, field) => signed(record[field], field);
  const ref = (token, field) => object(token[field], field);
  const assign = (token, field, value) => links.assign(ref(token, field), value);

  function clearPettingFuzz() {
    if (world?.clearPettingFuzz !== undefined) { call("clearPettingFuzz"); return; }
    clearNativePettingFuzz(actor);
  }

  // Each named access has a stable field offset. A computed key here dispatches
  // through dozens of different record accessors on every goal shift.
  // PlanToken assignment copies these DWORDs on either side of the three flag bytes.
  // The two vector components at +98/+94 and +a8/+a4 are copied in this order.
  function copyPlan(destination, source) {
    interaction.copy(destination, source);
    destination.field28 = word(source.field28, "field28");
    destination.field2c = word(source.field2c, "field2c");
    destination.field30 = word(source.field30, "field30");
    destination.field34 = word(source.field34, "field34");
    destination.field38 = word(source.field38, "field38");
    destination.field3c = word(source.field3c, "field3c");
    destination.field40 = word(source.field40, "field40");
    destination.field44 = word(source.field44, "field44");
    destination.field48 = word(source.field48, "field48");
    destination.field4c = word(source.field4c, "field4c");
    destination.field50 = word(source.field50, "field50");
    destination.field54 = word(source.field54, "field54");
    destination.field58 = word(source.field58, "field58");
    destination.field5c = word(source.field5c, "field5c");
    destination.field60 = word(source.field60, "field60");
    destination.field64 = word(source.field64, "field64");
    destination.field68 = word(source.field68, "field68");
    destination.flag6c = byte(source.flag6c, "flag6c");
    destination.flag6d = byte(source.flag6d, "flag6d");
    destination.flag6e = byte(source.flag6e, "flag6e");
    destination.field70 = word(source.field70, "field70");
    destination.field74 = word(source.field74, "field74");
    destination.field78 = word(source.field78, "field78");
    destination.field7c = word(source.field7c, "field7c");
    destination.field80 = word(source.field80, "field80");
    destination.field84 = word(source.field84, "field84");
    destination.field88 = word(source.field88, "field88");
    destination.field8c = word(source.field8c, "field8c");
    destination.field90 = word(source.field90, "field90");
    destination.field98 = word(source.field98, "field98");
    destination.field94 = word(source.field94, "field94");
    destination.field9c = word(source.field9c, "field9c");
    destination.fielda0 = word(source.fielda0, "fielda0");
    destination.fielda8 = word(source.fielda8, "fielda8");
    destination.fielda4 = word(source.fielda4, "fielda4");
    destination.fieldac = word(source.fieldac, "fieldac");
    destination.fieldb0 = word(source.fieldb0, "fieldb0");
    destination.fieldb4 = word(source.fieldb4, "fieldb4");
    destination.fieldb8 = word(source.fieldb8, "fieldb8");
    destination.fieldbc = word(source.fieldbc, "fieldbc");
    destination.fielde0 = word(source.fielde0, "fielde0");
    assign(destination, "fielde4", ref(source, "fielde4").fieldc);
  }

  function copyGoal(gm, sourceIndex, destinationIndex) {
    const source = slot(gm, sourceIndex), destination = slot(gm, destinationIndex);
    copyGoalToken(destination, source);
  }

  function copyGoalToken(destination, source) {
    interaction.copy(destination, source);
    destination.field28 = word(source.field28, "field28");
    destination.field2c = word(source.field2c, "field2c");
    destination.field30 = word(source.field30, "field30");
    destination.field34 = word(source.field34, "field34");
    destination.field38 = word(source.field38, "field38");
    destination.field3c = word(source.field3c, "field3c");
    copyPlan(plan(destination), plan(source));
    destination.field134 = word(source.field134, "field134");
    destination.flag138 = byte(source.flag138, "flag138");
    destination.field13c = word(source.field13c, "field13c");
  }

  function printGoals(gm) {
    if (read(ownerState(gm), "field3ce4") !== 0) call("printPettingGoals", gm);
  }

  function deleteGoal(gm, index, print, dispatch) {
    for (let i = index; i < 9; i++) {
      if (dispatch) dispatch(gm, 0x20, i + 1, i);
      else copyGoal(gm, i + 1, i);
    }
    if (dispatch) dispatch(gm, 0x1c, 9);
    else initializeGoal(slot(gm, 9));
    if (print) {
      if (dispatch) dispatch(gm, 0x28);
      else printGoals(gm);
    }
  }

  function setGoalHistory(gm, id, time) {
    if (nativeRuntimeMemoryFor(gm) && world?.growPettingGoalHistory === undefined) {
      setNativeGoalHistory(gm, id, time, world); return;
    }
    const count = read(gm, "field16c");
    if (!Array.isArray(gm.field168) || count < 0 || gm.field168.length < count) fail("goal history storage");
    for (let i = 0; i < count; i++) {
      const entry = object(gm.field168[i], "goal history entry");
      if (read(entry, "field4") === id) { entry.field8 = time; return; }
    }
    const required = (count + 1) | 0;
    if (required > read(gm, "field170")) {
      call("growPettingGoalHistory", gm, required);
      if (!Array.isArray(gm.field168) || read(gm, "field170") < required) fail("grown goal history storage");
    }
    gm.field16c = (read(gm, "field16c") + 1) | 0;
    gm.field168[gm.field16c - 1] = { field0: { address: 0x5bf1e4 }, field4: id, field8: time };
  }

  function moveToPhase(token, phase) {
    token.field38 = planPhasePosition(read(token, "field38"), phase);
  }

  function* updatePlanTask(gm, token) {
    const previous = read(token, "field38");
    token.field44 = (read(token, "field44") + 1) | 0;
    token.field3c = Math.trunc(token.field44 / 20) | 0;
    token.field48 = (read(token, "field48") + 1) | 0;
    token.field40 = Math.trunc(token.field48 / 20) | 0;
    switch (read(token, "field34")) {
      case 0: token.field38 = 0; break;
      case 2: {
        const resume = read(token, "field4c");
        token.field34 = 1;
        if (resume === -1) moveToPhase(token, 0);
        else { token.field38 = resume; token.field48 = 0; token.field40 = 0; }
        break;
      }
      case 3: moveToPhase(token, 2); break;
      case 4: moveToPhase(token, 3); break;
      case 5:
        moveToPhase(token, 4); token.field48 = 0; token.field40 = 0;
        token.field34 = 1; token.field4c = -1;
        break;
    }
    yield* resolveNativeTaskResultTask(invoke(world.dispatchPettingPlanTask===undefined?"dispatchPettingPlan":"dispatchPettingPlanTask", owner(gm), token));
    if (read(token, "field38") % 4 === 0) moveToPhase(token, 1);
    if (Math.trunc(previous / 4) !== Math.trunc(read(token, "field38") / 4)) printGoals(gm);
  }

  function* updateGoalsTask(gm) {
    if (byte(gm.flag20, "GoalManager.flag20") === 0) return;
    let active = slot(gm, 0);
    if (read(active, "field4") === -1) yield* generatePettingGoalTask(owner(gm));
    else if ([60, 50].includes(read(active, "field38"))) active.field38 = 75;
    active = slot(gm, 0);
    const id = read(active, "field4");
    if (id !== -1 && read(ownerState(gm), "field338c") > 0 &&
        id !== read(ownerState(gm), "field3ce0")) {
      const requested = world?.getHasRemoveDownloadActionRequest === undefined
        ? byte(ownerState(gm).flag3389, "flag3389") !== 0
        : lowByte(invoke("getHasRemoveDownloadActionRequest", owner(gm)), "remove download request");
      if (!requested) {
        const execution = ownerState(gm);
        execution.flag3388 = 0; execution.flag3389 = 1;
        ownerState(gm).field3ce0 = -1;
      }
    }
    active = slot(gm, 0);
    const status = read(active, "field34");
    if (status === 2) {
      active.field34 = 1;
      const current = plan(slot(gm, 0)), resume = read(current, "field4c");
      if (resume !== -1) current.field38 = resume;
      plan(slot(gm, 0)).field34 = 2;
    } else if (status === 0) {
      initializePlan(plan(active));
      assign(plan(slot(gm, 0)), "field8", ref(slot(gm, 0), "field8").fieldc);
      assign(plan(slot(gm, 0)), "field18", ref(slot(gm, 0), "field18").fieldc);
      const time = signed(call("getPettingGoalTime"), "time_t");
      setGoalHistory(gm, read(slot(gm, 0), "field4"), time);
    }
    active = slot(gm, 0);
    if (read(active, "field34") !== 1) {
      yield* resolveNativeTaskResultTask(invoke(world.dispatchPettingGoalTask===undefined?"dispatchPettingGoal":"dispatchPettingGoalTask", owner(gm), read(active, "field4"), active));
      printGoals(gm);
    }
    active = slot(gm, 0);
    if (read(active, "field34") === 0) active.field34 = 1;
    active = slot(gm, 0);
    if (read(active, "field34") === 5) {
      const finishedId = read(active, "field4");
      deleteGoal(gm, 0, true);
      yield* maybeAddPettingPauseGoalTask(owner(gm), finishedId);
      yield* updateGoalsTask(gm);
    } else if (read(active, "field34") === 1) yield* updatePlanTask(gm, plan(active));
  }

  function* cleanUpAfterPettingTask() {
    cursor.setPettingCursorState(object(call("getPettingCursorManager"), "cursor manager"), 0);
    clearPettingFuzz();
    if (lowByte(call("getIsNewborn"), "getIsNewborn")) call("eyesClosed");
    else call("resetEyelids");
    call("lookForward");
    const active = slot(manager(), 0);
    if (byte(active.flag138, "GoalToken.flag138") !== 0 && byte(state().flag4a74, "flag4a74") === 0) {
      deleteGoal(manager(), 0, true);
      yield* updateGoalsTask(manager());
    } else {
      const gm = manager();
      plan(slot(gm, 0)).field34 = 2;
      yield* updateGoalsTask(gm);
    }
  }

  const cleanUpAfterPetting=()=>runNativeSynchronousTask(cleanUpAfterPettingTask()),updateGoals=gm=>runNativeSynchronousTask(updateGoalsTask(gm)),updatePlan=(...args)=>runNativeSynchronousTask(updatePlanTask(...args));
  return { cleanUpAfterPetting, cleanUpAfterPettingTask, updateGoals, updateGoalsTask, updatePlan, updatePlanTask, copyGoalToken, copyGoal, deleteGoal };
}
