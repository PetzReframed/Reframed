import { isSignedInteger, resolveSpriteTarget, randomSample } from "./goal-selection.js";
import { samplePercentChance } from "./pet-willingness.js";

function integer(value, name) {
  if (!isSignedInteger(value)) throw new Error(`Tug execution requires signed ${name}.`);
  return value;
}

export function planPhasePosition(position, phase) {
  integer(position, "position"); integer(phase, "phase");
  return (position - position % 4 + phase) | 0;
}

export function createTugPlanToken(primary, secondary) {
  return { id: -1, primary, secondary, field28: -1, field2c: -1, field30: -1,
    status: 0, position: -1, totalSeconds: 0, stepSeconds: 0, totalTicks: 0,
    stepTicks: 0, resume: -1, retries: 0, limitSeconds: 0, flag6c: 0, ledge: null };
}

// Tokens and actor fields are live projections; callers own them. External effects are callbacks.
export function createTugExecution(actor, world, nextRandom) {
  resolveSpriteTarget(actor);
  if (actor?.kind !== "pet") throw new Error("Tug execution requires a pet actor.");
  const trace = [];
  let remaining = 512;
  const enter = (operation, token) => {
    if (--remaining < 0) throw new Error("Tug execution exceeds the 512-entry control budget.");
    trace.push({ operation, id: token.id, status: token.status, position: token.position });
  };
  const call = (name, ...args) => {
    if (typeof world?.[name] !== "function") throw new Error(`Tug execution requires ${name}.`);
    return world[name](...args);
  };
  const number = (name, ...args) => integer(call(name, ...args), name);
  const sprite = (name, ...args) => {
    const value = call(name, ...args);
    resolveSpriteTarget(value);
    return value;
  };
  const flag = (name, ...args) => {
    const value = call(name, ...args);
    if (typeof value !== "boolean") throw new Error(`Tug execution requires boolean ${name}.`);
    return value;
  };
  const required = (value, name) => {
    if (!value) throw new Error(`Native ${name} would dereference a null sprite.`);
    return value;
  };
  const field = name => integer(actor.execution?.[name], name);
  const byte = (value, name) => {
    integer(value, name);
    if (value < 0 || value > 255) throw new Error(`Tug execution requires byte ${name}.`);
    return value;
  };
  const write = (name, value) => {
    if (!actor.execution) throw new Error("Tug execution requires actor.execution fields.");
    actor.execution[name] = value;
  };
  function moveToPhase(plan, phase) {
    plan.position = planPhasePosition(plan.position, phase);
  }
  function advanceToNextStep(plan) {
    moveToPhase(plan, 4);
    plan.stepTicks = 0; plan.stepSeconds = 0;
  }
  function updatePlan(plan) {
    enter("updatePlan", plan);
    const oldPosition = integer(plan.position, "position");
    plan.totalTicks = (integer(plan.totalTicks, "totalTicks") + 1) | 0;
    plan.totalSeconds = Math.trunc(plan.totalTicks / 20) | 0;
    plan.stepTicks = (integer(plan.stepTicks, "stepTicks") + 1) | 0;
    plan.stepSeconds = Math.trunc(plan.stepTicks / 20) | 0;
    switch (integer(plan.status, "plan status")) {
      case 0: plan.position = 0; break;
      case 2:
        plan.status = 1;
        if (integer(plan.resume, "resume") === -1) moveToPhase(plan, 0);
        else {
          plan.position = plan.resume;
          plan.stepTicks = 0; plan.stepSeconds = 0;
        }
        break;
      case 3: moveToPhase(plan, 2); break;
      case 4: moveToPhase(plan, 3); break;
      case 5:
        advanceToNextStep(plan);
        plan.status = 1; plan.resume = -1;
        break;
    }
    const mapped = number("mapPlan", integer(plan.id, "plan ID"));
    if (mapped < 0 || mapped >= integer(world.planCount, "planCount")) {
      trace.push({ operation: "notDispatched", mapped, reason: "registry-index" });
    } else {
      const execute = call("getRegisteredPlan", mapped);
      if (execute === null) trace.push({ operation: "notDispatched", mapped, reason: "null-registry-entry" });
      else {
        if (typeof execute !== "function") throw new Error("Registered plan requires an Execute callback.");
        execute(actor, plan);
      }
    }
    if (integer(plan.position, "position") % 4 === 0) moveToPhase(plan, 1);
    if (Math.trunc(oldPosition / 4) !== Math.trunc(plan.position / 4)) call("printOutGoals");
  }
  function setupGoToStep(plan, position) {
    enter("setupGoToStep", plan);
    integer(position, "go-to position");
    if (Math.trunc(position / 4) !== Math.trunc(integer(plan.position, "position") / 4)) {
      plan.stepTicks = 0; plan.stepSeconds = 0;
    }
    plan.position = position; plan.status = 2; plan.resume = -1;
    updatePlan(plan);
  }
  function finishPlan(status) {
    enter(status === 3 ? "planSuccess" : "planFailure", { status });
    call("cleanUpAfterPreviousGoal", actor);
    const active = required(call("getActiveGoal"), "active goal");
    active.status = status;
    call("updateGoals");
  }
  function rewardSuccess() {
    const primary = required(call("getActiveGoal"), "active goal").primary;
    const empty = sprite("getEmptySprite");
    call("handleRewarded", actor, primary, empty, true, false);
    finishPlan(3);
  }
  function finishPhase(plan) {
    if (integer(plan.position, "position") % 4 === 2) {
      plan.status = 5; updatePlan(plan);
    } else if (plan.position % 4 === 3) finishPlan(4);
  }
  function executeGoal(goal) {
    enter("executeGoal", goal);
    const status = integer(goal.status, "goal status");
    goal.flag139 = 1;
    if (status === 0) {
      const holder = sprite("getSpriteHoldingSprite", goal.primary);
      if (flag("isSpriteInStrongContainer", goal.primary)) { goal.status = 5; return; }
      if (flag("isSpriteInContainer", goal.primary)) goal.stage = 0;
      else if (holder === null) { goal.stage = 1; goal.field28 = 1; }
      else { goal.stage = 2; goal.field28 = holder === actor ? 1 : 0; }
      if (goal.stage === 0) goal.plan.id = 0x60;
      else if (goal.stage === 1) {
        goal.plan.id = 0x40; goal.plan.field28 = 1; goal.plan.field2c = 0;
      } else { goal.flag138 = 1; goal.plan.id = 0x6a; }
    } else if (status === 3 || status === 4) {
      const restart = status === 3 ? integer(goal.stage, "goal stage") < 2
        : sprite("getSpriteHoldingSprite", goal.primary) === sprite("getCursor");
      if (restart) {
        required(call("getActiveGoal"), "active goal").status = 0;
        call("updateGoals");
      } else goal.status = 5;
    }
  }
  function pickupAction(plan, floorAction) {
    call("resetPickUpVariables", actor);
    write("field3cbc", integer(plan.field28, "field28"));
    const target = plan.primary;
    if (integer(plan.field2c, "field2c") === 1 && flag("predicate0c", required(plan.primary, "pickup predicate"))) {
      plan.field2c = 0;
    }
    if (integer(plan.field2c, "field2c") === 1) {
      const active = required(call("getActiveGoal"), "active goal");
      if (plan.primary === active.primary) {
        const empty = sprite("getEmptySprite");
        required(call("getActiveGoal"), "active goal").primary = empty;
      }
      plan.primary = sprite("getEmptySprite");
    } else plan.resume = 0;
    let action = 76;
    if (floorAction) {
      action = 90;
      if (number("getAdjective", actor, 1) === 1) {
        const state = field("field302c"), consume = plan.field2c !== 0;
        action += flag("isDogLieDownNeutral", actor, state) ? 1 : 0;
        call("pickUpSprite", actor, target, action, null, consume);
        return;
      }
    }
    call("pickUpSprite", actor, target, action, null, plan.field2c !== 0);
  }
  function executePickUpPlan(plan) {
    enter("executePickUpPlan", plan);
    const savedId = integer(plan.id, "plan ID");
    if (integer(plan.status, "plan status") === 0) { plan.status = 1; plan.flag6c = 0; }
    switch (integer(plan.position, "position")) {
      case 0: {
        const target = plan.primary;
        if (target === sprite("getEmptySprite")) { finishPlan(4); return; }
        const ledge = call("getLedge", required(target, "pickup target"));
        if (ledge !== null) {
          if (!ledge || typeof ledge !== "object") throw new Error("Pickup requires an explicit ledge or null.");
          if (number("getAdjective", actor, 1) !== 1 || number("getPetBiorhythm", actor, 8) < 12) {
            finishPlan(4); return;
          }
          plan.ledge = required(call("getLedge", required(plan.primary, "ledge target")), "ledge");
          if (flag("getLedgeEnabled", plan.ledge)) { setupGoToStep(plan, 36); return; }
        }
        if (flag("amIAttachedToSprite", actor, plan.primary) && field("field3310") === number("mapFromUBall", actor, 3)) {
          setupGoToStep(plan, 28); return;
        }
        if (flag("amIAttachedToSprite", actor, plan.primary) && field("field3310") === number("mapFromUBall", actor, 20)) {
          setupGoToStep(plan, 20); return;
        }
        call("detachSprites", actor, -1, 666);
        call("resetLocomoteVariables", actor);
        write("flag3d70", samplePercentChance(10, nextRandom).passed);
        if (flag("areWeAsleep", actor)) write("field3d80", 0);
        if (integer(plan.field2c, "field2c") === 0) write("field3d84", 1);
        write("field3da4", 1);
        if (!flag("predicate39c", actor) && sprite("getSpriteHoldingSprite", plan.primary) !== null) write("field3d68", 32);
        if (byte(plan.flag6c, "flag6c") !== 0 && flag("isShelfHere")) {
          const targetAtShelf = flag("isSpriteJuxtaposedWithShelf", plan.primary, true);
          if (flag("isSpriteJuxtaposedWithShelf", actor, true) !== targetAtShelf) write("flag3d74", 1);
        }
        write("field3d6c", 2);
        call("locomoteToSprite", actor, plan.primary);
        break;
      }
      case 1:
        if (byte(field("flag3d88"), "flag3d88") === 1 && number("getSpriteSpeed", plan.primary) === 0) {
          setupGoToStep(plan, 4); return;
        }
        break;
      case 2:
        if (!flag("predicate39c", actor) && sprite("getSpriteHoldingSprite", plan.primary) !== null &&
            sprite("getSpriteHoldingSprite", plan.primary) !== actor) {
          plan.retries = 0; setupGoToStep(plan, 24); return;
        }
        if (number("getSpriteSpeed", plan.primary) > 5 && flag("predicate398", actor)) {
          setupGoToStep(plan, 16); return;
        }
        setupGoToStep(plan, 8); return;
      case 4:
        plan.resume = 0; call("resetDockingVariables", actor); write("flag3c74", 1);
        call("blendDockToSprite", actor, plan.primary); break;
      case 6: case 14: case 22: setupGoToStep(plan, 28); return;
      case 7: setupGoToStep(plan, 0); return;
      case 8:
        plan.resume = 0; call("resetDockingVariables", actor); write("field3c6c", 74);
        call("bounceDockToSprite", actor, plan.primary, -1); break;
      case 11: case 19:
        plan.flag6c = 1; setupGoToStep(plan, 0); return;
      case 12: {
        const empty = sprite("getEmptySprite");
        if (plan.primary === empty) { finishPlan(4); return; }
        pickupAction(plan, false); break;
      }
      case 16:
        plan.resume = 0; call("resetDockingVariables", actor);
        call("pounceOnSprite", actor, plan.primary); break;
      case 20: pickupAction(plan, true); break;
      case 24: call("playUAction", actor, 610, false, plan.primary, plan.secondary, true); break;
      case 25: {
        if (sprite("getSpriteHoldingSprite", plan.primary) === null ||
            number("getDistanceToSprite", plan.primary) > (field("field3e04") << 1)) {
          call("resetStack", actor, 0, 5); setupGoToStep(plan, 0); return;
        }
        plan.retries = (integer(plan.retries, "retries") + 1) | 0;
        const patienceLimit = Math.imul(number("mapTraitToRange", actor, 2, 8, 2), 20);
        if (integer(plan.retries, "retries") > patienceLimit) {
          call("resetStack", actor, 0, 5); finishPlan(4); return;
        }
        break;
      }
      case 26: setupGoToStep(plan, 24); return;
      case 28: case 48: rewardSuccess(); return;
      case 36: {
        plan.resume = 0;
        const point = call("getSpriteLocation", plan.primary);
        const x = (integer(point?.x, "ledge x") - 25) | 0, y = integer(point?.y, "ledge y");
        const height = number("getFloorHeight", { x, y });
        call("setDockingSpriteLocation", sprite("getDockingSprite", actor), x, (height + 5) | 0);
        call("resetLocomoteVariables", actor);
        write("field3d60", 100); write("field3d64", -100);
        call("setLedgeTarget", actor, plan.primary);
        call("locomoteToSprite", actor, sprite("getDockingSprite", actor)); break;
      }
      case 40:
        plan.resume = 0; call("resetDockingVariables", actor);
        write("field3cb0", number("mapFromUBall", actor, 6)); write("field3c80", 128);
        call("bounceDockToSprite", actor, sprite("getDockingSprite", actor), -1); break;
      case 43:
        if (integer(plan.stepSeconds, "stepSeconds") > 10) { finishPlan(4); return; }
        setupGoToStep(plan, 40); return;
      case 44:
        plan.resume = 0; call("leanOnLedge", actor, plan.ledge, plan.primary); break;
    }
    if (plan.id !== savedId) return;
    if (integer(plan.position, "position") % 4 === 1 && plan.primary !== null) {
      const holder = sprite("getSpriteHoldingSprite", plan.primary);
      // Native's actor-holder shortcut tests position < 16 AND >= 24, so never succeeds.
      if (holder !== actor && (flag("isSpriteInContainer", plan.primary) ||
          holder !== null && flag("predicate39c", actor))) { finishPlan(4); return; }
    }
    finishPhase(plan);
  }
  function executeSwatPlan(plan) {
    enter("executeSwatPlan", plan);
    const savedId = integer(plan.id, "plan ID");
    let cone = number("getSwatCone", actor, false);
    if (integer(plan.status, "plan status") === 0) {
      plan.status = 1; plan.flag6c = 0;
      if (flag("isSpriteInContainer", plan.primary)) {
        plan.limitSeconds = 20 + (randomSample(nextRandom) >> 2) % 11;
        cone = number("getSwatCone", actor, true);
      } else {
        const upper = samplePercentChance(50, nextRandom).passed ? 15 : 30;
        plan.limitSeconds = 10 + (randomSample(nextRandom) >> 2) % (upper - 9);
      }
    }
    switch (integer(plan.position, "position")) {
      case 0:
        call("resetLocomoteVariables", actor);
        write("field3d68", cone); write("field3d5c", Math.trunc(field("field3e04") / 2) | 0);
        if (flag("isShelfHere") && flag("isSpriteInShelf", plan.primary)) {
          const top = integer(call("getSpriteDrawRect", actor, sprite("getCase"))?.top, "shelf rectangle top");
          const y = integer(call("getSpriteLocation", plan.primary)?.y, "target y");
          if (((y - top) | 0) < 100) write("field3d5c", field("field3e04"));
        }
        write("flag3d74", byte(plan.flag6c, "flag6c")); plan.flag6c = 0;
        write("field3d6c", 2); call("locomoteToSprite", actor, plan.primary); break;
      case 4: plan.resume = 0; call("swatSprite", actor, plan.primary); break;
      case 5:
        if (!flag("isSpriteInContainer", plan.primary) && number("getDistanceToSprite", plan.primary) > field("field3e04")) {
          plan.flag6c = 1; setupGoToStep(plan, 0); return;
        }
        break;
      case 8: rewardSuccess(); return;
    }
    if (plan.id !== savedId) return;
    if (integer(plan.position, "position") % 4 === 1) {
      if (integer(plan.totalSeconds, "totalSeconds") > integer(plan.limitSeconds, "limitSeconds")) {
        rewardSuccess(); return;
      }
      if (flag("isMouse", plan.primary) && flag("isSpriteInContainer", plan.primary)) { finishPlan(4); return; }
    }
    finishPhase(plan);
  }
  function executeTugPlan(plan) {
    enter("executeTugPlan", plan);
    const savedId = integer(plan.id, "plan ID");
    if (integer(plan.status, "plan status") === 0) {
      plan.status = 1; plan.retries = 0;
      if (flag("isPet", plan.secondary)) { setupGoToStep(plan, 0x2c); return; }
    }
    switch (integer(plan.position, "position")) {
      case 0:
        call("resetLocomoteVariables", actor);
        write("field3d60", -64); write("field3d68", 64); write("field3d64", 64);
        write("flag3d70", samplePercentChance(50, nextRandom).passed);
        call("locomoteToSprite", actor, plan.primary);
        break;
      case 4:
        call("waitAndWatchSprite", actor, plan.primary, 0xde, false);
        call("eyesMean", actor);
        break;
      case 5: {
        if (!flag("isSpriteBeingHeldByCursor", plan.primary)) { finishPlan(4); return; }
        const reached = number("isLocomotionTargetReached", actor, plan.primary);
        if (reached < 0 || reached > 255) throw new Error("Locomotion target result must be a byte.");
        if (reached !== 1) { setupGoToStep(plan, 0); return; }
        if (number("getToyDistFromPetMouth", required(plan.primary, "mouth distance"), actor) < 20) {
          setupGoToStep(plan, 8); return;
        }
        break;
      }
      case 6: setupGoToStep(plan, 4); return;
      case 8:
        plan.resume = 0;
        call("userTugSprite", actor, plan.primary);
        break;
      case 12: case 56: rewardSuccess(); return;
      case 44:
        if (number("getAffinityType", actor, required(plan.secondary, "affinity")) === 0) call("eyesMean", actor);
        call("resetLocomoteVariables", actor);
        write("flag3d71", 0);
        write("field3d5c", field("field3e04") << 1);
        call("locomoteToSprite", actor, plan.secondary);
        break;
      case 48: {
        const right = integer(call("getSpriteDrawRect", actor, actor)?.right, "draw rectangle right");
        const boundary = number("getShellField2b4");
        const desired = field("field3e04") <= ((boundary - right) | 0) ? -64 : 64;
        const difference = (desired - number("getSpriteRotation", actor, actor)) | 0;
        if ((Math.abs(difference) | 0) < 25) { setupGoToStep(plan, 52); return; }
        call("bounceToRotation", actor, desired);
        if (plan.id !== savedId) return;
        call("lookAtSprite", actor, plan.secondary);
        write("field303c", 4);
        break;
      }
      case 51:
        if (integer(plan.stepSeconds, "stepSeconds") > 10) { finishPlan(4); return; }
        setupGoToStep(plan, 48); return;
      case 52:
        required(plan.secondary, "PushEvent");
        call("pushEvent", plan.secondary, 0x21, sprite("getEmptySprite"), actor);
        call("waitAndWatchSprite", actor, plan.secondary, 0x10a, false);
        break;
      case 53:
        if (integer(plan.retries, "retries") > 5) { finishPlan(4); return; }
        break;
      case 54:
        plan.retries = (integer(plan.retries, "retries") + 1) | 0;
        setupGoToStep(plan, 52); return;
    }
    if (plan.id !== savedId) return;
    if (integer(plan.position, "position") % 4 === 1 && flag("isSpriteInContainer", plan.primary)) {
      finishPlan(4); return;
    }
    // The container callback can change the position: reload before the next phase test.
    finishPhase(plan);
  }
  return { trace, executeGoal, executeTugPlan, executePickUpPlan, executeSwatPlan,
    updatePlan, setupGoToStep, moveToPhase, advanceToNextStep,
    planSuccess: () => finishPlan(3), planFailure: () => finishPlan(4) };
}
