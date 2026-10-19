import { createNativePettingCursor } from "./native-petting-cursor.js";
import { createNativeReferenceLink } from "./native-reference-link.js";
import { planPhasePosition } from "./tug-execution.js";

// CleanUpAfterPetting 4d6040..4d60d2. Original PE SHA256:
// 908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab.
// GoalManager: DeleteGoal 51baf0, CopyGoal 51b6b0, ClearGoal 51b690,
// UpdateGoals 51b520, SetPlanStepStatus 51bb30, UpdatePlan 51cbd0.
//
// execution.field3d50 is the LIVE manager; manager.field10 is its owning actor.
// manager.field14 is the ten-slot, fixed-address GoalToken array (stride 140).
// GoalToken.field40 is its embedded PlanToken. Both tokens retain native field
// offsets, including field8/field18 reference records (NOT copied JS pointers).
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
  const lowByte = (value, name) => {
    if (typeof value === "boolean") return value;
    if (!Number.isInteger(value) || value < -0x80000000 || value > 0xffffffff) fail(`native boolean ${name}`);
    return (value & 255) !== 0;
  };
  const invoke = (name, ...args) => {
    if (typeof world?.[name] !== "function") fail(name);
    const result = world[name](...args);
    if (result && typeof result.then === "function") fail(`synchronous ${name}`);
    return result;
  };
  const call = (name, ...args) => invoke(name, actor, ...args);
  const cursor = createNativePettingCursor(actor, world);
  const links = createNativeReferenceLink({
    resolveReferenceLinkHead: (...args) => invoke("resolveReferenceLinkHead", ...args),
    linkBallStateResource(record, vtable, resource, offset) {
      // These two concrete reference vtables have exactly 406470/403300/
      // 4929b0/4098f0, the same implementation as native-reference-link.
      if (vtable.address === 0x5b57ec || vtable.address === 0x5b5a3c) {
        links.link(record, invoke("resolveReferenceLinkHead", resource, offset));
      } else invoke("linkBallStateResource", record, vtable, resource, offset);
    },
  });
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
  const copy = (destination, source, fields) => {
    for (const field of fields) destination[field] = read(source, field);
  };

  function clearPettingFuzz() {
    if (world?.clearPettingFuzz !== undefined) { call("clearPettingFuzz"); return; }
    const parameters = object(object(object(state().field3080, "Ballz").fieldc,
      "Ballz.fieldc").field184, "Ballz parameters");
    const count = (read(parameters, "field8") + read(parameters, "fieldc")) | 0;
    if (count < 0) fail("nonnegative fuzz clear count");
    if (count === 0) return;
    const fuzz = parameters.field1da70;
    if ((!Array.isArray(fuzz) && !(fuzz instanceof Int32Array) && !(fuzz instanceof Uint32Array)) ||
        fuzz.length < count) fail("live per-ball fuzz DWORD storage");
    for (let i = 0; i < count; i++) fuzz[i] = 0;
  }

  function initializePlan(token) {
    if (object(token.field0, "PlanToken vtable").address !== 0x5b8824) {
      call("initializePettingPlanToken", token); return;
    }
    token.field4 = -1;
    assign(token, "field8", null); assign(token, "field18", null);
    token.field28 = -1; token.field2c = -1; token.field30 = -1;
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

  function initializeGoal(token) {
    if (object(token.field0, "GoalToken vtable").address !== 0x5b8830) {
      call("initializePettingGoalToken", token); return;
    }
    token.field4 = -1;
    assign(token, "field8", null); assign(token, "field18", null);
    token.field28 = -1; token.field2c = -1; token.field30 = -1;
    token.field38 = 0; token.field34 = 0; token.field3c = 0;
    token.field134 = 0; token.flag138 = 0; token.field13c = 0;
    initializePlan(plan(token));
  }

  function copyPlan(destination, source) {
    destination.field4 = read(source, "field4");
    assign(destination, "field8", ref(source, "field8").fieldc);
    assign(destination, "field18", ref(source, "field18").fieldc);
    for (let offset = 0x28; offset <= 0x68; offset += 4) {
      const field = `field${offset.toString(16)}`;
      destination[field] = read(source, field);
    }
    for (const field of ["flag6c", "flag6d", "flag6e"]) destination[field] = byte(source[field], field);
    // Preserve the source read/store order of the native vector components.
    for (const offset of [0x70,0x74,0x78,0x7c,0x80,0x84,0x88,0x8c,0x90,
      0x98,0x94,0x9c,0xa0,0xa8,0xa4,0xac,0xb0,0xb4,0xb8,0xbc,0xe0]) {
      const field = `field${offset.toString(16)}`;
      destination[field] = read(source, field);
    }
    assign(destination, "fielde4", ref(source, "fielde4").fieldc);
  }

  function copyGoal(gm, sourceIndex, destinationIndex) {
    const source = slot(gm, sourceIndex), destination = slot(gm, destinationIndex);
    destination.field4 = read(source, "field4");
    assign(destination, "field8", ref(source, "field8").fieldc);
    assign(destination, "field18", ref(source, "field18").fieldc);
    copy(destination, source, ["field28", "field2c", "field30", "field34", "field38", "field3c"]);
    copyPlan(plan(destination), plan(source));
    destination.field134 = read(source, "field134");
    destination.flag138 = byte(source.flag138, "flag138");
    destination.field13c = read(source, "field13c");
  }

  function printGoals(gm) {
    if (read(ownerState(gm), "field3ce4") !== 0) call("printPettingGoals", gm);
  }

  function deleteGoal(gm, index, print) {
    for (let i = index; i < 9; i++) copyGoal(gm, i + 1, i);
    initializeGoal(slot(gm, 9));
    if (print) printGoals(gm);
  }

  function setGoalHistory(gm, id, time) {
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

  function updatePlan(gm, token) {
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
    invoke("dispatchPettingPlan", owner(gm), token);
    if (read(token, "field38") % 4 === 0) moveToPhase(token, 1);
    if (Math.trunc(previous / 4) !== Math.trunc(read(token, "field38") / 4)) printGoals(gm);
  }

  function updateGoals(gm) {
    if (byte(gm.flag20, "GoalManager.flag20") === 0) return;
    let active = slot(gm, 0);
    if (read(active, "field4") === -1) invoke("generatePettingGoal", owner(gm));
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
      invoke("dispatchPettingGoal", owner(gm), read(active, "field4"), active);
      printGoals(gm);
    }
    active = slot(gm, 0);
    if (read(active, "field34") === 0) active.field34 = 1;
    active = slot(gm, 0);
    if (read(active, "field34") === 5) {
      const finishedId = read(active, "field4");
      deleteGoal(gm, 0, true);
      invoke("maybeAddPettingPauseGoal", owner(gm), finishedId);
      updateGoals(gm);
    } else if (read(active, "field34") === 1) updatePlan(gm, plan(active));
  }

  function cleanUpAfterPetting() {
    cursor.setPettingCursorState(object(call("getPettingCursorManager"), "cursor manager"), 0);
    clearPettingFuzz();
    if (lowByte(call("getIsNewborn"), "getIsNewborn")) call("eyesClosed");
    else call("resetEyelids");
    call("lookForward");
    const active = slot(manager(), 0);
    if (byte(active.flag138, "GoalToken.flag138") !== 0 && byte(state().flag4a74, "flag4a74") === 0) {
      deleteGoal(manager(), 0, true);
      updateGoals(manager());
    } else {
      const gm = manager();
      plan(slot(gm, 0)).field34 = 2;
      updateGoals(gm);
    }
  }

  return { cleanUpAfterPetting };
}
