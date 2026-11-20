import {runNativeSynchronousTask,resolveNativeTaskResultTask,callNativeTaskResultTask,driveNativeTaskCallsTask} from './native-runtime-continuation.js';
import { isNativeBreedStateVtable } from "./native-breed-construction.js";
import { createNativePetStateDispatch } from "./native-pet-state-dispatch.js";
import { createNativeRawMemory } from "./native-raw-memory.js";
import { nativeRuntimeMemoryFor } from "../shared/native-runtime-memory.js";
import { isNativeBreedVtable } from "./native-breed-startup-values.js";
import { isSignedInteger, resolveSpriteTarget } from "./goal-selection.js";
import { NATIVE_GLOBAL_PET_OWNER_LINK_VTABLE, clearNativeReferenceTarget } from "./native-reference-link.js";
import { createNativeFudgerSetup } from "./native-fudger-setup.js";
import { nativeGlobalPetStateStorage } from "./native-actor-storage.js";

export { NATIVE_GLOBAL_PET_OWNER_LINK_VTABLE };

// Native bodies through final RET, excluding alignment; SHA-256:
// 004d32f0, 201 bytes: 429f67716ea90cdc5ec4853c1c34cd0b59b0462df709dbe9283b981e511fb3b6
// 0048fc20, 212 bytes: a5246483c609573ec88a8bef1be137eaf2b4ad6275e469933adec7c0d75ffa92
// Pins: 004d3305=ff5014; 004d3345=e8a665f3ff; 004098f0=c3;
// 004d3369=c7470c00000000; 0048fc64=b909000000; 0048fcc2=ff1524765a00;
// 0048fce4=c6464001. The apparent destructor at 4098f0 is a debug no-op RET.
export const NATIVE_PET_STATE_TRANSITION_LIMIT = 256;
export const NATIVE_STATE_MACHINE_VTABLE = Object.freeze({ address: 0x5ab4b4 });
export const NATIVE_GLOBAL_PET_STATE_MACHINE_VTABLE = Object.freeze({ address: 0x5b87d4 });

// 48fb80 leaves requested-state +8 and timestamp +34 uninitialized.
export function constructNativeStateMachine(machine) {
  if (!machine || typeof machine !== "object" || Array.isArray(machine)) {
    throw new Error("Native state construction requires a machine record.");
  }
  machine.field0 = NATIVE_STATE_MACHINE_VTABLE;
  machine.field38 = 0;
  machine.field3c = 0;
  machine.flag40 = 0;
  machine.flag41 = 0;
  machine.field4 = 0;
  for (let offset = 0xc; offset <= 0x30; offset += 4) machine[`field${offset.toString(16)}`] = 0;
  return machine;
}

// Inlined at4d0c46: the owner link at+44 is constructed, not assigned.
export function constructNativeGlobalPetStateMachine(machine) {
  machine = nativeGlobalPetStateStorage(machine);
  constructNativeStateMachine(machine);
  const link = machine.field44 === undefined ? {} : machine.field44;
  if (!link || typeof link !== "object" || Array.isArray(link)) {
    throw new Error("Native global state construction requires embedded owner-link storage.");
  }
  machine.field44 = link;
  link.field8 = link;
  link.field4 = link;
  link.fieldc = null;
  link.field0 = NATIVE_GLOBAL_PET_OWNER_LINK_VTABLE;
  machine.field0 = NATIVE_GLOBAL_PET_STATE_MACHINE_VTABLE;
  return machine;
}

// actor.stateMachine is separate from actor.execution (offsets below are relative
// to the embedded StateMachine at pet +3d00): field4=current, field8=requested,
// fieldc..field30=ten history DWORDs, field34=tick, field38/field3c=unsigned
// XMemory handles (0=null), flag40/flag41=entry/exit bytes. No inferred defaults.
// Callbacks are synchronous and may mutate these records. The owner selects the
// actual vtable+14 implementation via petStateMachineNewState; it can explicitly
// wire that callback to baseNewState. dispatchPetState is vtable+4, not a scheduler.
export function createNativePetState(actor, world) {
  const native = nativeRuntimeMemoryFor(actor) !== null && isNativeBreedVtable(actor?.execution?.field0);
  if (!native) resolveSpriteTarget(actor);
  if ((!native && actor?.kind !== "pet") || !actor.execution || typeof actor.execution !== "object" ||
      Array.isArray(actor.execution)) {
    throw new Error("Native pet state requires a pet actor with execution fields.");
  }
  const integer = (value, name) => {
    if (!isSignedInteger(value)) throw new Error(`Native pet state requires signed ${name}.`);
    return value;
  };
  const unsigned = (value, name, maximum = 0xffffffff) => {
    if (!Number.isInteger(value) || value < 0 || value > maximum) {
      throw new Error(`Native pet state requires unsigned ${name} (0..${maximum}).`);
    }
    return value;
  };
  const call = (name, ...args) => {
    if (typeof world?.[name] !== "function") throw new Error(`Native pet state requires ${name}.`);
    const result = world[name](...args);
    if (result && typeof result.then === "function") {
      throw new Error(`Native pet state requires synchronous ${name}.`);
    }
    return result;
  };
  let depth = 0, transitions = 0;
  const settle=resolveNativeTaskResultTask;
  // The outermost transition drives an explicit call stack and each state
  // dispatch is a call on it (driveNativeTaskCallsTask): plans and states
  // re-enter each other through NewState as deeply as the original without
  // deepening the JavaScript stack.
  const nested=callNativeTaskResultTask;
  function* boundedTask(work) {
    if (depth === 0) transitions = 0;
    if (++transitions > NATIVE_PET_STATE_TRANSITION_LIMIT) {
      throw new Error("Native pet state transition budget exceeded.");
    }
    depth++;
    try { return yield* work(); } finally { depth--; }
  }
  function* transitionTask(requested, machine, dispatch) {
    return yield* driveNativeTaskCallsTask(boundedTask(function* () {
      integer(requested, "state");
      if (!machine || typeof machine !== "object" || Array.isArray(machine)) {
        throw new Error("Native pet state requires an explicit stateMachine record.");
      }
      const memory = unsigned(machine.field38, "stateMachine.field38");
      if (memory !== 0) {
        const unlock = handle => {
          if (native && world?.unlockStateMemory === undefined) {
            createNativeRawMemory(world).unlock(call("resolveRawMemoryPointer", handle));
          } else call("unlockStateMemory", actor, handle);
        };
        unlock(memory);
        unlock(unsigned(machine.field3c, "stateMachine.field3c"));
      }
      const entering = unsigned(machine.flag40, "stateMachine.flag40", 255) !== 0;
      if (entering) machine.flag40 = 0;
      machine.flag41 = 1;
      machine.field8 = requested;
      yield* nested(dispatch(machine, 0, 1));
      machine.flag41 = 0;
      if (entering) machine.flag40 = 1;
      for (let offset = 0x30; offset >= 0x10; offset -= 4) {
        const source = `field${(offset - 4).toString(16)}`;
        machine[`field${offset.toString(16)}`] = integer(machine[source], `stateMachine.${source}`);
      }
      machine.fieldc = requested;
      if (entering) {
        // Native only passes the low byte of each bool meaningfully; EDX's upper
        // bytes retain the last history value, not an additional callback input.
        const exit = unsigned(machine.flag41, "stateMachine.flag41", 255);
        const enter = unsigned(machine.flag40, "stateMachine.flag40", 255);
        machine.field4 = requested;
        yield* nested(dispatch(machine, enter, exit));
      } else {
        const milliseconds = unsigned(call("nextMilliseconds"), "milliseconds");
        const exit = unsigned(machine.flag41, "stateMachine.flag41", 255);
        machine.field34 = Math.floor(milliseconds / 17);
        machine.field4 = requested;
        machine.flag40 = 1;
        yield* nested(dispatch(machine, 1, exit));
      }
      machine.flag40 = 0;
    }));
  }
  function* baseNewStateTask(requested) {
    return yield* transitionTask(requested, actor.stateMachine,
      (machine, enter, exit) => dispatchStateTask(machine, enter, exit));
  }
  function* newGlobalStateTask(requested, machine = actor.execution.field3d48) {
    if (!machine || typeof machine !== "object" || Array.isArray(machine)) {
      throw new Error("Native pet state requires the global state machine.");
    }
    if (machine?.field0 !== NATIVE_GLOBAL_PET_STATE_MACHINE_VTABLE) {
      return yield* settle(call(world.newPetGlobalStateTask===undefined?"newPetGlobalState":"newPetGlobalStateTask", actor, machine, requested));
    }
    return yield* transitionTask(requested, machine, dispatchGlobalTask);
  }
  function* newStateTask(requested) {
    return yield* boundedTask(function* () {
      integer(requested, "state");
      if (world?.petStateMachineNewStateTask !== undefined) yield* settle(call("petStateMachineNewStateTask", actor, requested));
      else if (native && isNativeBreedStateVtable(actor.stateMachine?.field0) && world?.petStateMachineNewState === undefined) yield* baseNewStateTask(requested);
      else yield* settle(call("petStateMachineNewState", actor, requested));
      if ([9, 10, 17, 34].includes(requested)) return;
      const state = actor.execution;
      if (integer(state.field31fc, "field31fc") === 0 &&
          integer(state.field3200, "field3200") === 0) return;
      // 4d334a..4d33b4: native owners clear the 3358 reference and realign the swing fudgers.
      if (native && world?.getSmartReferenceTarget === undefined && world?.setupStateAlignment === undefined) {
        clearNativeReferenceTarget(state.field3358);
        const setup = createNativeFudgerSetup(actor, world);
        if (integer(state.field31fc, "field31fc") !== 0) { setup.setupStateAlignment(0x350, 0); setup.startStateAlignment(0x350, 5); }
        if (integer(state.field3200, "field3200") !== 0) { setup.setupStateAlignment(0x298, 0); setup.startStateAlignment(0x298, 5); }
        return;
      }
      const target = call("getSmartReferenceTarget", actor, 0x3358);
      resolveSpriteTarget(target);
      if (target !== null) {
        const linked = call("isSmartReferenceLinked", actor, 0x3358);
        if (typeof linked !== "boolean") {
          throw new Error("Native pet state requires boolean isSmartReferenceLinked.");
        }
        if (linked) call("unlinkSmartReference", actor, 0x3358);
        call("setSmartReferenceTarget", actor, 0x3358, null);
      }
      if (integer(state.field31fc, "field31fc") !== 0) {
        call("setupStateAlignment", actor, 0x350, 0);
        call("startStateAlignment", actor, 0x350, 5);
      }
      if (integer(state.field3200, "field3200") !== 0) {
        call("setupStateAlignment", actor, 0x298, 0);
        call("startStateAlignment", actor, 0x298, 5);
      }
    });
  }
  function* dispatchStateTask(machine, enter, exit) {
    if (world?.dispatchPetStateTask !== undefined) return yield* settle(call("dispatchPetStateTask", actor, machine, enter, exit));
    if (native && isNativeBreedStateVtable(machine?.field0) && world?.dispatchPetState === undefined) return yield* createNativePetStateDispatch(world).dispatchTask(actor, machine, enter, exit);
    return yield* settle(call("dispatchPetState", actor, machine, enter, exit));
  }
  function* updateStateTask() {
    const machine = actor.stateMachine;
    if (!machine || typeof machine !== "object" || Array.isArray(machine)) {
      throw new Error("Native pet state requires an explicit stateMachine record.");
    }
    const exit = unsigned(machine.flag41, "stateMachine.flag41", 255);
    const enter = unsigned(machine.flag40, "stateMachine.flag40", 255);
    yield* dispatchStateTask(machine, enter, exit);
  }
  function* updateGlobalStateTask(machine = actor.execution.field3d48) {
    if (!machine || typeof machine !== "object" || Array.isArray(machine)) {
      throw new Error("Native pet state requires the global state machine.");
    }
    const exit = unsigned(machine.flag41, "global stateMachine.flag41", 255);
    const table = machine.field0;
    const enter = unsigned(machine.flag40, "global stateMachine.flag40", 255);
    yield* dispatchGlobalTask(machine, enter, exit, table);
  }
  function* dispatchGlobalTask(machine, enter, exit, table = machine.field0) {
    if (world?.dispatchPetGlobalStateTask !== undefined) return yield* settle(call("dispatchPetGlobalStateTask", actor, machine, enter, exit, table));
    if (world?.dispatchPetGlobalState !== undefined ||
        (table !== NATIVE_GLOBAL_PET_STATE_MACHINE_VTABLE && table !== NATIVE_STATE_MACHINE_VTABLE)) {
      yield* settle(call("dispatchPetGlobalState", actor, machine, enter, exit, table));
    }
    // Both original +4 slots are 559cd0, an actual RET 8 (not trait updates).
  }
  const newState=(...args)=>runNativeSynchronousTask(newStateTask(...args)),baseNewState=(...args)=>runNativeSynchronousTask(baseNewStateTask(...args)),updateState=(...args)=>runNativeSynchronousTask(updateStateTask(...args)),updateGlobalState=(...args)=>runNativeSynchronousTask(updateGlobalStateTask(...args)),newGlobalState=(...args)=>runNativeSynchronousTask(newGlobalStateTask(...args));
  return { newState, baseNewState, updateState, updateGlobalState, newGlobalState, newStateTask, baseNewStateTask, updateStateTask, updateGlobalStateTask, newGlobalStateTask };
}
