import {createNativeDogbedBehaviorRegistration,isNativeDogbedBehaviorTable} from './native-legacy-dogbed-registration.js';
import {createNativeSkateboardBehaviorRegistration,isNativeSkateboardBehaviorTable} from './native-legacy-skateboard-registration.js';
import {createNativeSledBehaviorRegistration,isNativeSledBehaviorTable} from './native-sled-behavior-registration.js';
import {createNativeSnowballGoal,isNativeSnowballGoalTable} from './native-snowball-goal.js';
import {createNativeSnowSceneBehaviorRegistration,isNativeSnowSceneBehaviorTable} from './native-snow-scene-behavior-registration.js';
import {isNativeEnchantedBoxBehaviorTable,createNativeEnchantedBoxBehaviorRegistration} from './native-enchanted-box-behavior-registration.js';
import {isNativeFamilyRoomBehaviorTable,createNativeFamilyRoomBehaviorRegistration} from './native-family-room-behavior-registration.js';
import {isNativePlushBehaviorTable,createNativePlushBehavior} from './native-plush-behavior.js';
import {createNativeMusicBoxBehavior,isNativeMusicBoxBehaviorTable} from './native-music-box-behavior.js';
import {createNativeBackYardBehavior,isNativeBackYardBehaviorTable} from './native-back-yard-behavior.js';
import { NATIVE_BEHAVIOR_REGISTRY_DATA } from "./native-behavior-registry-data.js";
import { createNativeHeapRecordViews } from "./native-actor-storage.js";
import { nativeRuntimeMemoryFor } from "../shared/native-runtime-memory.js";
import { randomSample } from "./goal-selection.js";
import {nativeSpecialBreedBehavior,destroyNativeSpecialBreedDescriptor} from './native-special-breed-initialization.js';
import {isNativeAffinityGoalTable,destroyNativeAffinityGoalDescriptor} from './native-affinity-goals.js';

// Static vectors 50bb20/50bb90/50bc00; Init 50bc70, registrations
// 50c390/511c80/5177b0, append 50be90/50bf60/50c030, clear 50bdf0.
// Explicit world lifetime: getters never create registries implicitly. These
// are descriptors, not runnable implementations of their Execute virtuals.
// allocateNativePetConstruction/freeNativePetConstruction use the shared heap.
// nextRandom is consumed by PlanSwitchSprite 56c190 BEFORE its clone allocation.
// Unknown/modified descriptor and condition tables require
// callNativeBehaviorDescriptorVirtual(receiver, slot, ...args).
const layouts = {
  goal: { base: 0x66b0c0, index: 0x20, name: 0x1c, key: [0x24, 0x28] },
  plan: { base: 0x66b0d8, index: 0xc, name: 8, key: [0x10, 8] },
  action: { base: 0x66b0e8, index: 8, name: null, key: [0xc, 0x10] },
};
const states = new WeakMap(), tables = new Map(), names = new Map(), known = new Map();
const fail = detail => { throw new Error(`Native behavior registry requires ${detail}.`); };
const field = offset => `field${offset.toString(16)}`;
const global = address => `global${address.toString(16)}`;
function reference(map, address, extra = {}) {
  if (!map.has(address)) map.set(address, Object.freeze({ address, ...extra }));
  return map.get(address);
}
for (const [kind, rows] of Object.entries(NATIVE_BEHAVIOR_REGISTRY_DATA)) {
  for (const row of rows) {
    known.set(row.vtable, { kind, row });
    reference(tables, row.vtable);
    if (layouts[kind].name !== null) {
      const address = row.stores.find(([offset]) => offset === layouts[kind].name)[2];
      reference(names, address, { text: row.name });
    }
  }
}
function call(world, name, ...args) {
  if (typeof world?.[name] !== "function") fail(name);
  const value = world[name](...args);
  if (value && typeof value.then === "function") fail(`synchronous ${name}`);
  return value;
}
function allocate(world, size) {
  const allocation = call(world, "allocateNativePetConstruction", size);
  if (size === 0 && allocation === null) return null;
  if (!nativeRuntimeMemoryFor(allocation)) fail("shared heap allocation");
  return allocation;
}
function vector(world, kind) {
  // A breed's scoped world proxy (native-shared-world-routing.js) stands for its world.
  const state = states.get(world) ?? states.get(world?.[Symbol.for('petz.native.scopedWorldTarget')]);
  if (!state || state.released) fail("explicit world registry initialization");
  return state[kind];
}
export const getNativeGoalRegistry = world => vector(world, "goal");
export const getNativePlanRegistry = world => vector(world, "plan");
export const getNativeActionRegistry = world => vector(world, "action");

function reserve(world, vector, capacity) {
  const previous = vector.field0;
  vector.field8 = capacity;
  const storage = allocate(world, capacity * 4);
  const memory = nativeRuntimeMemoryFor(storage);
  vector.field0 = memory.pointerWords(storage);
  // 4efa00 clears only the active prefix; unused capacity keeps heap bytes.
  for (let i = 0; i < vector.field4; i++) vector.field0[i] = null;
  for (let i = 0; i < vector.field4; i++) vector.field0[i] = previous[i];
  if (previous !== null) call(world, "freeNativePetConstruction", previous);
}
function cloneDefault(world, kind, row, randomValue) {
  const allocation = allocate(world, row.size), memory = nativeRuntimeMemoryFor(allocation);
  const views = createNativeHeapRecordViews(memory, allocation);
  const words = row.stores.filter(([, width]) => width === 2).map(([offset]) => offset);
  const entry = views.record(0, row.size, { words });
  views.pointers.add(0); views.pointers.add(4);
  if (layouts[kind].name !== null) views.pointers.add(layouts[kind].name);
  // Base copy constructors copy individual fields, never the padding bytes.
  for (const [offset, width, value] of row.stores) {
    const property = width === 1 ? `flag${offset.toString(16)}` : field(offset);
    entry[property] = offset === 0 ? tables.get(value)
      : offset === 4 ? null : offset === layouts[kind].name ? names.get(value)
      : row.constructor === 0x56c190 && offset === 0x18 ? randomValue : value;
  }
  return entry;
}
export function initializeNativeBehaviorRegistryStorage(world, registerExit = false) {
  if (states.has(world)) fail("one initialization per world lifetime");
  const state = { released: false };
  states.set(world, state);
  for (const [kind, { base }] of Object.entries(layouts)) {
    const view = {};
    for (const offset of [0, 4, 8]) Object.defineProperty(view, field(offset), {
      enumerable: true, get: () => world[global(base + offset)],
      set: value => { world[global(base + offset)] = value; },
    });
    state[kind] = view;
    view.field0 = null; view.field4 = 0; view.field8 = 0;
    const allocation = allocate(world, 0);
    view.field0 = allocation === null ? null : nativeRuntimeMemoryFor(allocation).pointerWords(allocation);
    if(registerExit)call(world, "registerNativeExitHandler", ()=>retireNativeBehaviorRegistryStorage(world,kind));
  }
  return state;
}

//50bc70 follows the three CRT static vector constructors.
export function initializeNativeBehaviorRegistryEntries(world) {
  const state = states.get(world);
  if (!state || state.released) fail("explicit static registry storage before entries");
  for (const kind of Object.keys(layouts)) {
    reserve(world, state[kind], 100);
    state[kind].field4 = 0;
  }
  for (const [kind, rows] of Object.entries(NATIVE_BEHAVIOR_REGISTRY_DATA)) {
    const target = state[kind], layout = layouts[kind];
    for (const row of rows) {
      // The sole constructor side effect precedes registration and allocation.
      const randomValue = row.constructor === 0x56c190
        ? ((randomSample(() => call(world, "nextRandom")) >> 2) % 100 < 50 ? 29 : 4) : undefined;
      const keys = layout.key.map(offset => {
        const value = row.stores.find(([where]) => where === offset)[2];
        return offset === layout.name ? names.get(value) : value;
      });
      let found = false;
      for (let i = 0; i < target.field4; i++) {
        if (layout.key.every((offset, j) => target.field0[i][field(offset)] === keys[j])) { found = true; break; }
      }
      if (found) continue;
      const entry = cloneDefault(world, kind, row, randomValue);
      if (target.field4 + 1 > target.field8) reserve(world, target, Math.max(target.field4 + 1, target.field8 * 2, 1));
      target.field4++;
      target.field0[target.field4 - 1] = null;
      target.field0[target.field4 - 1] = entry;
      entry[field(layout.index)] = target.field4 - 1;
      entry.field4 = null;
    }
  }
  return state;
}

export function initializeNativeBehaviorRegistries(world) {
  initializeNativeBehaviorRegistryStorage(world);
  return initializeNativeBehaviorRegistryEntries(world);
}

export function clearNativeBehaviorRegistries(world) {
  for (const kind of Object.keys(layouts)) {
    const target = vector(world, kind), storage = target.field0, count = target.field4;
    for (let i = 0; i < count; i++) {
      const entry = storage[i];
      if (entry === null) continue;
      if (isNativeEnchantedBoxBehaviorTable(entry.field0) && world.callNativeBehaviorDescriptorVirtual === undefined) createNativeEnchantedBoxBehaviorRegistration(world).invoke(entry, 0, 1);
      else if (isNativeFamilyRoomBehaviorTable(entry.field0) && world.callNativeBehaviorDescriptorVirtual === undefined) createNativeFamilyRoomBehaviorRegistration(world).invoke(entry, 0, 1);
      else if(isNativePlushBehaviorTable(entry.field0)&&world.callNativeBehaviorDescriptorVirtual===undefined)createNativePlushBehavior(world).invoke(entry,0,1);
      else if(isNativeMusicBoxBehaviorTable(entry.field0)&&world.callNativeBehaviorDescriptorVirtual===undefined)createNativeMusicBoxBehavior(world).invoke(entry,0,1);
      else if(isNativeDogbedBehaviorTable(entry.field0)&&world.callNativeBehaviorDescriptorVirtual===undefined)createNativeDogbedBehaviorRegistration(world).invoke(entry,0,1);
      else if(isNativeSkateboardBehaviorTable(entry.field0)&&world.callNativeBehaviorDescriptorVirtual===undefined)createNativeSkateboardBehaviorRegistration(world).invoke(entry,0,1);
      else if(isNativeSledBehaviorTable(entry.field0)&&world.callNativeBehaviorDescriptorVirtual===undefined)createNativeSledBehaviorRegistration(world).invoke(entry,0,1);
      else if(isNativeSnowballGoalTable(entry.field0)&&world.callNativeBehaviorDescriptorVirtual===undefined)createNativeSnowballGoal(world).invoke(entry,0,1);
      else if(isNativeSnowSceneBehaviorTable(entry.field0)&&world.callNativeBehaviorDescriptorVirtual===undefined)createNativeSnowSceneBehaviorRegistration(world).invoke(entry,0,1);
      else if(isNativeBackYardBehaviorTable(entry.field0)&&world.callNativeBehaviorDescriptorVirtual===undefined)createNativeBackYardBehavior(world).invoke(entry,0,1); //Back Yard 100011a0
      else if(nativeSpecialBreedBehavior(entry.field0)&&world.callNativeBehaviorDescriptorVirtual===undefined)destroyNativeSpecialBreedDescriptor(world,entry,1); //Bunny/Pig descriptor slot 0
      else if(isNativeAffinityGoalTable(entry.field0)&&world.callNativeBehaviorDescriptorVirtual===undefined)destroyNativeAffinityGoalDescriptor(world,entry,1); //Affinity Goals (port addition) descriptor slot 0
      else if (!known.has(entry.field0?.address)) { if (world.callNativeBehaviorDescriptorVirtual === undefined) fail(`callNativeBehaviorDescriptorVirtual (${kind}[${i}], table ${entry.field0?.address?.toString(16) ?? (entry.field0?.module ? entry.field0.module.container + ':' + entry.field0.rva?.toString(16) : String(entry.field0))}, receiver ${entry?.constructor?.name ?? typeof entry})`); call(world, "callNativeBehaviorDescriptorVirtual", entry, 0, 1); }
      else {
        // All default descriptor deleting destructors reach 51af50/4f6850.
        entry.field0 = reference(tables, 0x5b9cc0);
        const condition = entry.field4;
        if (condition !== null) {
          call(world, "callNativeBehaviorDescriptorVirtual", condition, 0, 1);
          entry.field4 = null;
        }
        call(world, "freeNativePetConstruction", entry);
      }
      storage[i] = null;
    }
    target.field4 = 0;
  }
}

// World teardown composes native Clear with the three static-vector exits.
export function releaseNativeBehaviorRegistries(world) {
  clearNativeBehaviorRegistries(world);
  for (const kind of Object.keys(layouts).reverse()) {
    const target = vector(world, kind);
    if (target.field0 !== null) {
      call(world, "freeNativePetConstruction", target.field0);
      target.field0 = null;
    }
  }
  states.get(world).released = true;
}

//50bb50/50bbc0/50bc30: loader-zero66b0b8 gates each static vector exit.
//Descriptor Clear50bdf0 runs earlier; these exits own only vector backing.
export function retireNativeBehaviorRegistryStorage(world,kind){
 const bit={goal:1,plan:2,action:4}[kind];if(bit===undefined)fail('canonical static vector kind');
 const guard=world.global66b0b8;if(!Number.isInteger(guard))fail('loader byte global66b0b8');if(guard&bit)return;
 const target=vector(world,kind),old=target.field0;world.global66b0b8=guard|bit;
 if(old!==null&&old!==0){call(world,'freeNativePetConstruction',old);target.field0=null;}
}
export function initializeNativeBehaviorRegistryLifetime(world,memory){
 if(Object.hasOwn(world,'global66b0b8'))fail('unclaimed behavior CRT guard');
 const guard=memory.registerStaticStorage(new Uint8Array(1));Object.defineProperty(world,'global66b0b8',{enumerable:true,get:()=>guard[0],set:value=>{guard[0]=value;}});
 return initializeNativeBehaviorRegistryStorage(world,true);
}
