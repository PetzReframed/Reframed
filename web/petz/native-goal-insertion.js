import {runNativeSynchronousTask,resolveNativeTaskResultTask} from './native-runtime-continuation.js';
import {createNativePetGoalPause} from './native-pet-goal-pause.js';
import { isNativeBreedVtable } from "./native-breed-startup-values.js";
import { createNativeGoalTokens, createNativeInteractionTokens,
  createNativePettingCleanup } from "./native-petting-cleanup.js";
import { createNativeSpriteHolderQuery } from './native-sprite-holder-query.js';
import { nativeGoalStartVetoed } from './native-behavior-options.js';

// GoalManager::AddGoal 51b7c0..51bae1 (including the continuation after the
// capacity RET at 51b8aa). Fixed ten-slot storage; never owns its input token.
// Only GoalToken's ID, adjusted priority, targets and +28/+2c/+30 are inserted.
// Unknown vtables require synchronous dispatch; no inferred owner defaults.
//
// ABI (this=world, synchronous, only required when reached):
// callNativePetManagerVirtual(manager,offset,...args)
// callNativePetGoalOwnerVirtual(owner,offset,...args)
// adjustPetGoalWillingness(owner,id,priorityPointer,firstTarget,secondTarget)
//   optionally overrides owner +2e4/5201c0. Its default adjusts competing
//   priority-75 goals and increments the first matching lower-priority goal.
//   priorityPointer={value} is writable stack storage, NOT the input GoalToken.
// getNativeGoalRegistry() -> {field0:entries,field4:signedCount} [66b0c0/c4].
//   Entries expose flag16. Out-of-range/null entries fault AFTER status=2.
// nextUnixTime(null) -> signed time_t (only when saving the interrupted goal).
// maybeAddPettingPauseGoal(owner,id) -> native low-byte boolean [+2dc].
// Known +2e0/5523f0 resets owner references; its reached +3a0 animation remains
// callNativePetGoalOwnerVirtual(owner,0x3a0,-1,0x29a).
// UpdateGoals, PrintGoals and reference-link services retain cleanup's ABI.
// Void native returns are undefined, including rejection/full-list returns.
const fail = name => { throw new Error(`Native goal insertion requires ${name}.`); };
const object = (value, name) => {
  if (!value || typeof value !== "object" || Array.isArray(value)) fail(name);
  return value;
};
const state = owner => object(object(owner, "owner").execution, "owner.execution");
const owner = gm => object(gm.field10, "manager.field10");

// GoalManager +28 only consults its owner's debug window.
export function printNativePetGoals(gm, world) {
  const receiver = owner(gm), window = state(receiver).field3ce4;
  if (window === undefined) fail("owner.field3ce4");
  if (window !== null && window !== 0) {
    if (typeof world?.printPettingGoals !== "function") fail("printPettingGoals");
    const result = world.printPettingGoals(receiver, gm);
    if (result && typeof result.then === "function") fail("synchronous printPettingGoals");
  }
}

export function createNativeGoalInsertion(actor, world) {
  const signed = (value, name) => {
    if (!Number.isInteger(value) || value < -0x80000000 || value > 0x7fffffff) fail(`signed ${name}`);
    return value;
  };
  const word = (value, name) => {
    if (!Number.isInteger(value) || value < -0x80000000 || value > 0xffffffff) fail(`DWORD ${name}`);
    return value;
  };
  const byte = (value, name) => {
    if (!Number.isInteger(value) || value < 0 || value > 255) fail(`byte ${name}`);
    return value;
  };
  const boolean = (value, name) => typeof value === "boolean" ? value : (word(value, name) & 255) !== 0;
  const invoke = (name, ...args) => {
    if (typeof world?.[name] !== "function") fail(name);
    const result = world[name](...args);
    if (result && typeof result.then === "function") fail(`synchronous ${name}`);
    return result;
  };
  const slot = (gm, index) => {
    if (!Array.isArray(gm.field14)) fail("live manager.field14");
    return object(gm.field14[index], `GoalToken[${index}]`);
  };
  const read = (token, field) => signed(token[field], field);
  const target = (token, field) => object(token[field], field).fieldc;
  const tokens = createNativeGoalTokens(actor, world);
  const { links } = createNativeInteractionTokens(world);
  const cleanup = createNativePettingCleanup(actor, world);

  function managerVirtual(gm, offset, ...args) {
    if (object(object(gm, "manager").field0, "manager vtable").address !== 0x5bf1ec) {
      return invoke("callNativePetManagerVirtual", gm, offset, ...args);
    }
    switch (offset) {
      case 0x0c: return slot(gm, 0);
      case 0x10: return runNativeSynchronousTask(insertTask(gm, ...args));
      case 0x14: return cleanup.updateGoals(gm);
      case 0x1c: return tokens.initializeGoal(slot(gm, args[0]));
      case 0x20: return cleanup.copyGoal(gm, ...args);
      case 0x24: return cleanup.deleteGoal(gm, ...args, managerVirtual);
      case 0x28: return printGoals(gm);
      case 0x38: return limitGoalPriority(gm, ...args);
      default: return invoke("callNativePetManagerVirtual", gm, offset, ...args);
    }
  }
  function* managerVirtualTask(gm,offset,...args){
    if(object(object(gm,"manager").field0,"manager vtable").address!==0x5bf1ec)return yield* resolveNativeTaskResultTask(invoke("callNativePetManagerVirtual",gm,offset,...args));
    if(offset===0x10)return yield* insertTask(gm,...args);
    if(offset===0x14)return yield* cleanup.updateGoalsTask(gm);
    return managerVirtual(gm,offset,...args);
  }
  function ownerVirtual(receiver, offset, ...args) {
    const identity = object(state(receiver).field0, "owner vtable"), table = identity.address;
    if (!isNativeBreedVtable(identity) && table !== 0x5b7e28 && table !== 0x5b88c0 && table !== 0x5b92d8) {
      return invoke("callNativePetGoalOwnerVirtual", receiver, offset, ...args);
    }
    switch (offset) {
      case 0x310: {
        const id = read(managerVirtual(state(receiver).field3d50, 0x0c), "field4");
        if ((id === 86 || id === 87) &&
            read(managerVirtual(state(receiver).field3d50, 0x0c), "field28") === 1) return true;
        return id === 88;
      }
      case 0x2e4:
        if (read(args[1], "value") === 75) {
          if (world.adjustPetGoalWillingness === undefined) adjustWillingness(receiver, ...args);
          else invoke("adjustPetGoalWillingness", receiver, ...args);
        }
        return;
      case 0x2e0: return interruptGoal(receiver);
      case 0x2dc: return world.maybeAddPettingPauseGoal===undefined?createNativePetGoalPause(world).maybeAdd(receiver,...args):invoke("maybeAddPettingPauseGoal", receiver, ...args);
      default: return invoke("callNativePetGoalOwnerVirtual", receiver, offset, ...args);
    }
  }
  function* pauseTask(receiver,...args) {
    const identity=object(state(receiver).field0,"owner vtable"),table=identity.address;
    if(!isNativeBreedVtable(identity)&&table!==0x5b7e28&&table!==0x5b88c0&&table!==0x5b92d8)return yield* resolveNativeTaskResultTask(invoke("callNativePetGoalOwnerVirtual",receiver,0x2dc,...args));
    if(world.maybeAddPettingPauseGoalTask!==undefined)return yield* resolveNativeTaskResultTask(invoke("maybeAddPettingPauseGoalTask",receiver,...args));
    return yield* resolveNativeTaskResultTask(world.maybeAddPettingPauseGoal===undefined?createNativePetGoalPause(world).maybeAddTask(receiver,...args):invoke("maybeAddPettingPauseGoal",receiver,...args));
  }
  // Complete5201c0..52031b. Manager and token storage are reloaded at each
  // original use; the held sprite and owner table are captured once.
  function adjustWillingness(receiver, id, priority, first, second) {
    if (read(priority, 'value') !== 75) return;
    const liveSlot = index => slot(state(receiver).field3d50, index);
    for (let index = 0; index < 10; index++) {
      const token = liveSlot(index);
      if (target(token, 'field8') === first && target(token, 'field18') === second &&
          read(token, 'field4') === id && read(token, 'field38') < 75) {
        token.field13c = (read(token, 'field13c') + 1) | 0;
        break;
      }
    }
    const captured = state(receiver).field0;
    const cursor = () => 'global66a338' in world ? world.global66a338 : invoke('getNativeCursorSprite4ba5a0');
    const empty = () => 'global66acf8' in world ? world.global66acf8 : invoke('getNativeNullSprite');
    const pointer = cursor();
    const held = world.callNativePetGoalOwnerVirtual === undefined
      ? createNativeSpriteHolderQuery(world).invoke(receiver, captured, 0x340, pointer)
      : invoke('callNativePetGoalOwnerVirtual', receiver, 0x340, pointer);
    for (let index = 0; index < 10; index++) {
      if (read(liveSlot(index), 'field38') !== 75) continue;
      let keep = false;
      if (held !== first) {
        if (first === empty() && second === cursor()) keep = target(liveSlot(index), 'field8') === held;
        else keep = true;
      }
      if (keep && (id === 23 || id === 47)) priority.value = 50;
      else {
        liveSlot(index).field38 = 60;
        for (let following = index + 1; following < 10; following++) {
          const token = liveSlot(following);
          if (read(token, 'field38') === 60) token.field38 = 50;
        }
      }
    }
  }
  function interruptGoal(receiver) {
    const execution = state(receiver);
    links.assign(object(execution.field3b7c, "owner.field3b7c"), null);
    execution.field3b8c = -1;
    links.assign(object(execution.field3ef8, "owner.field3ef8"), null);
    if (execution.field3ef4 === undefined) fail("owner.field3ef4");
    if (execution.field3ef4 !== null && execution.field3ef4 !== 0) {
      if ((word(execution.field4900, "owner.field4900") & 0xffff) === 0xffff &&
          read(execution, "field3e1c") < 200) ownerVirtual(receiver, 0x3a0, -1, 0x29a);
    }
  }
  const printGoals = gm => printNativePetGoals(gm, world);
  function limitGoalPriority(gm, priority, maximum) {
    const storage = gm.field14;
    if (!Array.isArray(storage)) fail("live manager.field14");
    let first = -1, count = 0;
    for (let index = 1; index < 10; index++) {
      if (read(object(storage[index], `GoalToken[${index}]`), "field38") === priority) {
        if (first === -1) first = index;
        count++;
      }
    }
    // The original advances indices even after deletion shifts the array.
    const end = (first + ((count - maximum) | 0)) | 0;
    for (let index = first; index < end; index++) managerVirtual(gm, 0x24, index, true);
  }
  function* insertTask(gm, input) {
    let replacedTemporary = false;
    if (boolean(ownerVirtual(owner(gm), 0x310), "owner +310") && read(input, "field38") !== 100) return;
    if (read(input, "field38") === 0) return;
    // Port addition (Behavior Options, native-behavior-options.js): a goal the game starts itself that the player cleared for this kind of pet is refused as a priority-0 one is. null (nothing cleared) is the original path.
    const veto = world?.nativeBehaviorVeto; if (veto && nativeGoalStartVetoed(veto, world, owner(gm), read(input, "field4"))) return;
    const priority = { value: read(input, "field38") };
    ownerVirtual(owner(gm), 0x2e4, read(input, "field4"), priority, target(input, "field8"), target(input, "field18"));
    for (let index = 0; index < 10; index++) {
      const existing = slot(gm, index), id = read(existing, "field4");
      if (id === read(input, "field4") && target(existing, "field8") === target(input, "field8") && id !== 10) {
        managerVirtual(gm, 0x24, index, false);
      }
    }
    const adjusted = read(priority, "value");
    let index = 0;
    for (; index < 10; index++) {
      const current = read(slot(gm, index), "field38");
      if ((adjusted >= 98 && adjusted >= current) || adjusted > current) break;
    }
    // 4098f0 is RET, not a logging/throwing callback. No capacity growth.
    if (index === 10) return;
    const displaced = slot(gm, index);
    if (read(displaced, "field34") === 1) {
      displaced.field34 = 2;
      const saved = slot(gm, index), id = read(saved, "field4");
      const registry = object(invoke("getNativeGoalRegistry"), "native goal registry");
      const count = read(registry, "field4");
      let definition = null;
      if (id >= 0 && id < count) {
        if (!Array.isArray(registry.field0)) fail("native goal registry entries");
        definition = registry.field0[id];
      }
      if (byte(object(definition, "native goal definition (original null dereference)").flag16, "goal definition.flag16")) {
        cleanup.copyGoalToken(object(gm.field24, "manager.field24"), saved);
        gm.field164 = signed(invoke("nextUnixTime", null), "time(NULL)");
      }
    }
    if (index === 0 && byte(slot(gm, 0).flag138, "GoalToken.flag138") !== 0) replacedTemporary = true;
    else for (let i = 8; i >= index; i--) managerVirtual(gm, 0x20, i, i + 1);
    managerVirtual(gm, 0x1c, index);
    slot(gm, index).field4 = read(input, "field4");
    slot(gm, index).field38 = adjusted;
    links.assign(object(slot(gm, index).field8, "GoalToken.field8"), target(input, "field8"));
    links.assign(object(slot(gm, index).field18, "GoalToken.field18"), target(input, "field18"));
    for (const field of ["field28", "field2c", "field30"]) slot(gm, index)[field] = word(input[field], field);
    managerVirtual(gm, 0x38, 50, 2);
    managerVirtual(gm, 0x38, 25, 2);
    managerVirtual(gm, 0x28);
    if (index !== 0) return;
    ownerVirtual(owner(gm), 0x2e0);
    if (replacedTemporary && boolean(yield* pauseTask(owner(gm), read(slot(gm, 0), "field4")), "owner +2dc")) return;
    yield* managerVirtualTask(gm, 0x14);
  }
  return { addGoalTask: (gm,input)=>managerVirtualTask(gm,0x10,input), addGoal: (gm, input) => managerVirtual(gm, 0x10, input), interruptGoal, printGoals, adjustWillingness };
}
