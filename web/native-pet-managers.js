import { bindNativePetManagerStorage, nativePetTokenArray } from "./native-pet-manager-storage.js";
import { createNativeGoalTokens, zeroNativeInteractionToken } from "./native-petting-cleanup.js";
import {
  createNativePetEmotions, constructNativeEmotionToken, NATIVE_EMOTION_MANAGER_VTABLE,
} from "./native-pet-emotions.js";

// SetPetManagers 4d1150, GoalManager 51b170/51b510, EmotionManager 4ff2c0,
// StochasticsManager 5779f0, CharacterDebugManager::Init 4fa610.
// Allocation/free/time use the same non-actor-prefixed ABI as pet construction:
// allocateNativePetConstruction(bytes), freeNativePetConstruction(allocation),
// nextUnixTime(null). Positive token allocations are writable arrays; zero-size
// allocations may be null. Constructors retain supplied allocation identities.
// Reached non-default vector operations remain explicit native consumers:
// resizeNativeGoalTokens(manager,capacity), resizeNativeEmotionTokens(manager,capacity),
// destroyNativeGoalTokens(storage,start,count), destroyPetEmotionToken(actor,token,0),
// reserveNativeGoalTodo(manager,count), constructNativeGoalTodo(storage,start,count),
// destroyNativeGoalTodo(storage,start,count).
// Unknown manager virtuals use callNativePetManagerVirtual(manager,offset,...args).
// Goal diagnostics reuse printPettingGoals(actor,manager), only for a live window.
export const NATIVE_GOAL_MANAGER_VTABLE = Object.freeze({ address: 0x5bf1ec });
export const NATIVE_STOCHASTICS_MANAGER_VTABLE = Object.freeze({ address: 0x5bf66c });
export const NATIVE_CHARACTER_DEBUG_MANAGER_VTABLE = Object.freeze({ address: 0x5b8804 });

export function createNativePetManagers(actor, world) {
  const fail = name => { throw new Error(`Native pet managers requires ${name}.`); };
  const object = (value, name) => {
    if (!value || typeof value !== "object" || Array.isArray(value)) fail(name);
    return value;
  };
  const signed = (value, name) => {
    if (!Number.isInteger(value) || value < -0x80000000 || value > 0x7fffffff) fail(`signed ${name}`);
    return value;
  };
  const call = (name, ...args) => {
    if (typeof world?.[name] !== "function") fail(name);
    const value = world[name](...args);
    if (value && typeof value.then === "function") fail(`synchronous ${name}`);
    return value;
  };
  const allocate = bytes => {
    const value = call("allocateNativePetConstruction", bytes);
    if (value !== null && typeof value !== "object") fail("allocation object/array or null");
    return value;
  };
  const member = (owner, name) => object(owner[name] ?? (owner[name] = {}), name);
  const slot = (storage, index) => {
    if (!Array.isArray(storage)) fail("live token allocation");
    return member(storage, index);
  };
  const goalTokens = createNativeGoalTokens(actor, world);
  function dispatch(manager, offset, expected, body, ...args) {
    const vtable = object(object(manager, "manager").field0, "manager vtable");
    if (vtable.address !== expected.address) return call("callNativePetManagerVirtual", manager, offset, ...args);
    return body(manager, ...args);
  }
  function constructGoalManager(manager) {
    bindNativePetManagerStorage(manager, "goal");
    object(manager, "GoalManager allocation");
    manager.field4 = null; manager.field8 = 0; manager.fieldc = 0;
    manager.field4 = allocate(0);
    manager.field14 = null; manager.field18 = 0; manager.field1c = 10;
    manager.field14 = nativePetTokenArray(allocate(0xc80), "goal");
    goalTokens.constructGoal(member(manager, "field24"), true);
    manager.field164 = signed(call("nextUnixTime", null), "time(NULL)");
    manager.field168 = null; manager.field16c = 0; manager.field170 = 0;
    manager.field168 = allocate(0);
    manager.field0 = NATIVE_GOAL_MANAGER_VTABLE;
    const capacity = signed(manager.field1c, "goal capacity");
    if (capacity < 10) call("resizeNativeGoalTokens", manager, Math.max(10, (capacity * 2) | 0, 1));
    const count = signed(manager.field18, "goal count");
    if (count < 0) fail("nonnegative goal construction count");
    if (count < 10) {
      const storage = manager.field14;
      for (let i = count; i < 10; i++) goalTokens.zeroGoal(slot(storage, i));
      for (let i = count; i < 10; i++) goalTokens.constructGoal(slot(storage, i));
    } else if (count > 10) call("destroyNativeGoalTokens", manager.field14, 10, count - 10);
    manager.field18 = 10;
    if (signed(manager.fieldc, "todo capacity") < 0) call("reserveNativeGoalTodo", manager, 0);
    const todoCount = signed(manager.field8, "todo count");
    if (todoCount < 0) call("constructNativeGoalTodo", manager.field4, todoCount, -todoCount);
    else if (todoCount > 0) call("destroyNativeGoalTodo", manager.field4, 0, todoCount);
    manager.field8 = 0;
    manager.flag20 = 0;
    return manager;
  }
  function initGoalManager(manager, owner = actor) {
    const vtable = object(object(manager, "GoalManager").field0, "GoalManager vtable");
    manager.field10 = owner;
    if (vtable.address !== NATIVE_GOAL_MANAGER_VTABLE.address) {
      call("callNativePetManagerVirtual", manager, 0x28); return;
    }
    const boundOwner = object(manager.field10, "goal owner");
    const window = object(boundOwner.execution, "goal owner.execution").field3ce4;
    if (window === undefined) fail("goal owner.execution.field3ce4");
    if (window !== null && window !== 0) call("printPettingGoals", boundOwner, manager);
  }
  function constructEmotionManager(manager) {
    bindNativePetManagerStorage(manager, "emotion");
    object(manager, "EmotionManager allocation");
    manager.field4 = null; manager.field8 = 0; manager.fieldc = 30;
    manager.field4 = nativePetTokenArray(allocate(0x5a0), "emotion");
    manager.field0 = NATIVE_EMOTION_MANAGER_VTABLE;
    const capacity = signed(manager.fieldc, "emotion capacity");
    if (capacity < 30) call("resizeNativeEmotionTokens", manager, Math.max(30, (capacity * 2) | 0, 1));
    const count = signed(manager.field8, "emotion count");
    if (count < 0) fail("nonnegative emotion construction count");
    const storage = manager.field4;
    if (count < 30) {
      for (let i = count; i < 30; i++) {
        const token = slot(storage, i);
        zeroNativeInteractionToken(token);
        token.field28 = 0; token.field2c = 0;
      }
      for (let i = count; i < 30; i++) constructNativeEmotionToken(slot(storage, i));
    } else {
      for (let i = 30; i < count; i++) call("destroyPetEmotionToken", actor, slot(storage, i), 0);
    }
    manager.field8 = 30;
    return manager;
  }
  function constructStochasticsManager(manager) {
    bindNativePetManagerStorage(manager, "stochastic");
    object(manager, "StochasticsManager allocation");
    manager.field4 = null; manager.field8 = 0; manager.fieldc = 0;
    manager.field4 = allocate(0);
    manager.field0 = NATIVE_STOCHASTICS_MANAGER_VTABLE;
    const temporary = allocate(0);
    if (temporary === undefined) fail("temporary allocation or null");
    if (temporary !== null) call("freeNativePetConstruction", temporary);
    return manager;
  }
  function initCharacterDebugManager(manager, owner = actor) {
    object(manager, "CharacterDebugManager").field4 = owner;
  }
  function setPetManagers() {
    const state = object(object(actor, "actor").execution, "actor.execution");
    let manager = allocate(0x174);
    if (manager !== null) constructGoalManager(manager);
    state.field3d50 = manager;
    dispatch(manager, 4, NATIVE_GOAL_MANAGER_VTABLE, initGoalManager, actor);
    manager = allocate(0x18);
    if (manager !== null) constructEmotionManager(manager);
    state.field3d54 = manager;
    dispatch(manager, 4, NATIVE_EMOTION_MANAGER_VTABLE,
      createNativePetEmotions(actor, world).initEmotions, actor);
    manager = allocate(0x10);
    if (manager !== null) constructStochasticsManager(manager);
    state.field3c28 = manager;
    manager = allocate(8);
    if (manager !== null) bindNativePetManagerStorage(manager, "debug");
    if (manager !== null) object(manager, "CharacterDebugManager allocation").field0 = NATIVE_CHARACTER_DEBUG_MANAGER_VTABLE;
    state.field3d58 = manager;
    dispatch(manager, 4, NATIVE_CHARACTER_DEBUG_MANAGER_VTABLE, initCharacterDebugManager, actor);
  }
  return { setPetManagers, constructGoalManager, initGoalManager, constructEmotionManager,
    constructStochasticsManager, initCharacterDebugManager };
}
