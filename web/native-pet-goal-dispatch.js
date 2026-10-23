import {createNativePetActionRequest} from './native-pet-action-request.js';
import {createNativePettingCleanup} from './native-petting-cleanup.js';
import { createNativePetStateVirtuals } from './native-pet-state-virtuals.js';
import { isNativeBreedVtable } from "./native-breed-startup-values.js";
import { randomSample } from "./goal-selection.js";
import { clearNativeReferenceTarget } from "./native-reference-link.js";
import { createNativeActionResets } from "./native-action-resets.js";
import { createNativeStackReset } from "./native-stack-reset.js";
import { createNativePetState } from "./native-pet-state.js";
import { getNativeGoalRegistry, getNativePlanRegistry } from "./native-behavior-registry.js";

// Root dispatch 551f90/56dd40 -> 50c130/50c160. GoalSSIdle54d510,
// PlanSSIdle56a9e0, and LocomoteToPoint4f4920. Registry slots are runtime
// indices, not class IDs: canonical goal95/class20097 selects plan91.
// Unknown owner/descriptor virtuals require synchronous host implementations.
// Later SSIdle phases require owner3b0/6e0/8a8 and manager0c/50/54/58;
// phase8 also requires getNativeCurrentPet (global66acf8, accessor4eace0).
export function createNativePetGoalDispatch(world) {
  const call = (name, ...args) => {
    if (typeof world?.[name] !== "function") throw new Error(`Native goal dispatch requires ${name}.`);
    const value = world[name](...args);
    if (value && typeof value.then === "function") throw new Error(`Native goal dispatch requires synchronous ${name}.`);
    return value;
  };
  const address = table => typeof table === "number" ? table : table?.address;
  const known = table => isNativeBreedVtable(table) || [0x5b7e28, 0x5b88c0, 0x5b92d8].includes(address(table));
  function ownerVirtual(owner, table, slot, ...args) {
    if (!known(table)) return call("callNativePetGoalOwnerVirtual", owner, slot, ...args);
    if (slot === 0x454 || slot === 0x458) return args[0]; //551fc0
    if (slot === 0x3b0) return createNativePetStateVirtuals(world).invoke(owner, table, slot, ...args);
    if (slot === 0x6e0 && world.callNativePetGoalOwnerVirtual===undefined) return createNativePetActionRequest(world).invoke(owner,table,slot,...args);
    if (slot === 0x740) return createNativeActionResets(owner, world).resetLocomoteVariables();
    if (slot === 0x6b4) return locomoteToPoint(owner, ...args);
    if (slot === 0x84) return world?.resetStack === undefined
      ? createNativeStackReset(owner, world).resetStack(...args) : call("resetStack", owner, ...args);
    return call("callNativePetGoalOwnerVirtual", owner, slot, ...args);
  }
  const managerVirtual = (owner, slot, ...args) => {
    const manager=owner.execution.field3d50;
    if(world.callNativePetManagerVirtual===undefined&&manager.field0?.address===0x5bf1ec){
      if(slot===0xc)return manager.field14[0];
      if(slot===0x50)return createNativePettingCleanup(owner,world).updatePlan(manager,...args);
    }
    return call("callNativePetManagerVirtual",manager,slot,...args);
  };
  function dispatchGoal(owner, id, token) {
    const mapped = ownerVirtual(owner, owner.execution.field0, 0x454, id);
    const registry = world?.getNativeGoalRegistry === undefined ? getNativeGoalRegistry(world) : call("getNativeGoalRegistry");
    // Native goal lookup deliberately has no signed/count guard.
    const descriptor = registry.field0[mapped];
    if (descriptor === null) return;
    if (descriptor === undefined) throw new Error(`Native goal registry read outside initialized storage: ${mapped}.`);
    if (address(descriptor.field0) === 0x5be948) return executeSSIdleGoal(owner, token);
    return call("executeNativeGoalVirtual", descriptor, owner, token);
  }
  function dispatchPlan(owner, plan) {
    const mapped = ownerVirtual(owner, owner.execution.field0, 0x458, plan.field4);
    const registry = world?.getNativePlanRegistry === undefined ? getNativePlanRegistry(world) : call("getNativePlanRegistry");
    if (mapped < 0 || mapped >= registry.field4) return;
    const descriptor = registry.field0[mapped];
    if (descriptor === null) return;
    if (descriptor === undefined) throw new Error(`Native plan registry read outside initialized storage: ${mapped}.`);
    if (address(descriptor.field0) === 0x5beff8) return executeSSIdlePlan(owner, plan);
    return call("executeNativePlanVirtual", descriptor, owner, plan);
  }
  function executeSSIdleGoal(owner, token) {
    const status = token.field34;
    token.flag139 = 0;
    if (status === 0) token.field44 = 91;
    else if (status > 2 && status <= 4) token.field34 = 5;
  }
  function locomoteToPoint(owner, x, y) {
    owner.execution.field3cc4 = x;
    owner.execution.field3cc8 = y;
    clearNativeReferenceTarget(owner.execution.field3dc8);
    ownerVirtual(owner, owner.execution.field0, 0x84, 0, 5);
    createNativePetState(owner, world).newState(3);
  }
  function executeSSIdlePlan(owner, plan) {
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
        ownerVirtual(owner, table, 0x6b4, x, y);
        break;
      }
      case 1:
        ownerVirtual(owner, owner.execution.field0, 0x3b0);
        break;
      case 4: {
        const second = plan.field24, first = plan.field14, table = owner.execution.field0;
        const choice = ((randomSample(() => call("nextRandom")) >> 2) % 2) === 0 ? 0x1f9 : 0x1df;
        ownerVirtual(owner, table, 0x6e0, choice, 0, first, second, 1);
        break;
      }
      case 8: {
        const goal = managerVirtual(owner, 0xc);
        const first = goal.field14, table = owner.execution.field0;
        const currentPet = call("getNativeCurrentPet");
        ownerVirtual(owner, table, 0x8a8, first, currentPet, 1, 0);
        managerVirtual(owner, 0x54);
        return;
      }
    }
    if (originalId !== plan.field4) return;
    const remainder = plan.field38 % 4;
    if (remainder === 2) {
      plan.field34 = 5;
      managerVirtual(owner, 0x50, plan);
    } else if (remainder === 3) managerVirtual(owner, 0x58);
  }
  return Object.freeze({ dispatchGoal, dispatchPlan, dispatchPettingGoal: dispatchGoal,
    dispatchPettingPlan: dispatchPlan, executeSSIdleGoal, executeSSIdlePlan, locomoteToPoint });
}
