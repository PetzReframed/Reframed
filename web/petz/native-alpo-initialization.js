import {nativeEditorOutlineKind} from './native-editor-outline.js';
import {isNativeUtilitySpriteSubclass} from './native-utility-sprite-tables.js';
import {nativeKitchenPropKind} from './native-kitchen-prop-tables.js';
import {isNativeEnchantedBoxTable} from './native-enchanted-box-construction.js';
import {nativeNurseryPropKind} from './native-nursery-prop-construction.js';
import {isNativeFootprintTable} from './native-footprint.js';
import {NATIVE_CURSOR_TABLES} from './native-cursor-construction.js';
import {NATIVE_BANNER_SPRITE_TABLES} from './native-banner-sprite-construction.js';
import {NATIVE_MOUSE_SPRITE_TABLES} from './native-mouse-sprite-construction.js';
import {nativeFamilyRoomToyKind} from './native-family-room-toy-construction.js';
import {isNativePictureFrameTable} from './native-family-room-picture-frame.js';
import {isNativeCaseTable,NATIVE_CASE_TABLES} from './native-case-construction.js';
import {nativeFamilyRoomBackgroundKind} from './native-family-room-background.js';
import {isNativeLairTable} from './native-family-room-lair.js';
import {NATIVE_HART_TABLES} from './native-hart-construction.js';
import {isNativeAdoptionBackgroundTable} from './native-adoption-background-construction.js';
import { clearNativeBallStateRaw } from "./native-frame-reference.js";
import { isNativeAdoptionSpriteTable } from './native-adoption-sprite-construction.js';
import { nativeStarterToyKind } from './native-adoption-starter-toy-construction.js';
import { nativeAdoptionBallKind } from './native-adoption-ball-construction.js';
import { createNativeReferenceLink, clearNativeReferenceTarget } from "./native-reference-link.js";
import { NATIVE_SCRIPT_SPRITE_CONSTRUCTION_VTABLES } from "./native-script-sprite-construction.js";
import { NATIVE_ALPO_CONSTRUCTION_VTABLES } from "./native-alpo-construction.js";
import { NATIVE_PET_CONSTRUCTION_VTABLES } from "./native-pet-construction.js";
import { createNativeFudgerControls } from "./native-fudger-controls.js";
import { createNativeFudgerSetup } from "./native-fudger-setup.js";
import { createNativeFudgerStep } from "./native-fudger-step.js";
import { createNativeGazeTargets } from "./native-gaze-targets.js";
import { createNativeAlpoIdAllocation } from "./native-alpo-id-allocation.js";
import { createNativeRawMemory, NATIVE_RAW_MEMORY_VTABLE } from "./native-raw-memory.js";
import { createNativeBallzInitialization } from "./native-ballz-initialization.js";
import { nativeActorPointers } from "./native-actor-storage.js";
import { nativeRuntimeMemoryFor, nativeRuntimePointerSlots } from "../shared/native-runtime-memory.js";
import { nativeStackStorage, nativeStackWords, resolveNativeStack, NATIVE_STACK_VTABLE } from "./native-stack-storage.js";

// Original executable SHA256:
// 908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab.
// Complete bodies are pinned in test_native_alpo_initialization.py.
// 4a6e00 -> 4a6e70 (identity) -> virtual190(0,value). It DOES NOT allocate
// stacks. SetStateMachine instead calls 47c9f0 -> 47cb60 before SetFudgerValues.
//
// Bound methods (actor already captured):
// initAlpoSprite(LoadInfo,value); initScriptSprite(path,LnzInfo,name,owner,mode).
// initScriptInternals(path,LnzInfo,name,owner) is the actual 47cb60 inner body;
// its first three arguments are unread. It requires already configured counts.
// LoadInfo uses field0 WORD, field2/102/330 NUL-terminated byte Array/Uint8Array,
// field320 16 GUID bytes, field310/314 DWORDs. Passing actor.execution denotes
// the embedded LoadInfo interior pointer (the native self-copy shortcut).
//
// Required synchronous world services, ONLY when reached, this=world:
// allocateNativePetConstruction(bytes) -> object/Array/null [463ff0].
// nextRandom() -> CRT rand 0..32767 (150 calls, each stored >>2); no time calls.
// destroyNativeScriptBallz(resource,1) (no actor, shared constructor ABI), only
// on reached last-reference release.
// All following callbacks receive actor first:
// getScriptCallbackGlobals() -> shell/null (flag2b, queried twice when nonnull).
// getAlpoInitializationRegistry() -> {actors,count,minimumId}; live 66a85c,
// 66a860 and signed WORD 5b5488. Entries are actors with execution.field3694.
// getUniqueAlpoInitializationId(start) -> optional override of recovered4ac930.
// Its default uses getReservedAlpoInitializationIds() -> live {entries,count},
// shared allocation/free, and known/explicit actor screening virtuals.
// constructScriptInitializationBallz(allocation,execution.field4) [453920]
// initScriptInitializationBallz(resource,path,LnzInfo,name) [453e50] are optional
// overrides of recovered Ballz bodies. Header and texture loading remain real
// required boundaries, with shared native frame/memory allocation contracts.
// The Ballz constructor returns its allocation and supplies field168 intrusive
// head plus field174 signed reference count (same cell as head+0xc).
// Optional constructScriptSelectorBuffer(allocation,execution.field4) [441980] returns
// its receiver; initScriptSelectorBuffer(buffer,600,0) [v4]; then
// lockScriptSelectorBuffer(buffer,0,1) [4426b0] -> actual DWORD Array/null.
// All three selector operations default to shared native-raw-memory bodies.
// Their established actor-less getShlGlobals/progress/library/globalAlloc/
// globalLock/error services own actual handles and backing, not fabricated tables.
// Unknown allocation virtuals require initScriptSelectorBuffer.
// The two shared BallState clears also require the established
// destroyRetainedReference(record,0) callback if retained entries are present.
//
// Optional virtual overrides: isAlpoInitializationPet() [v10]: known Pet
// 5b7e28 -> 4cfdb0 true; Alpo 5b5510, Character 5b7648, Script 5aa794,
// Utility 5bbe20 ->
// 4b2670 false. Unknown receiver tables REQUIRE that service when reached.
// getAlpoInitializationId() [v188] defaults to field3692 ONLY for known Pet;
// Utility 5bbe20 +188 -> 4eadb0 returns211. Alpo/Character have purecall
// 594306, and require an explicit override.
// setAdjValue(index,value)
// [v190], resetScriptInitialization() [v88, default 47ed40], setEyesTarget(point)
// [vc8, default existing native helper]. Unknown reference vtables use the
// established linkBallStateResource(reference,vtable,resource,0x168) ABI.
//
// Constructor-installed execution/stackReset/fudgers aliases are mandatory.
// stacks is a pointer registry: new entries preserve actual allocator records,
// never empty queue stand-ins. Stack words are separately allocated, unfilled.
// Constructor leaves field58/savedPositions/fielda0 unwritten and field84=0.
// All existing stack execution/reset/queue helpers consume the registered IDs.
// Reinitialization leaks old allocations exactly as these native bodies do.
// Errors retain completed stores, callbacks, allocation publication and RNG.
const key = offset => `field${offset.toString(16)}`;
const fail = text => { throw new Error(`Native Alpo initialization requires ${text}.`); };
const record = (value, name) => {
  if (!value || typeof value !== "object" || Array.isArray(value)) fail(name);
  return value;
};
const integer = (value, name, low = -0x80000000, high = 0x7fffffff) => {
  if (!Number.isInteger(value) || value < low || value > high) fail(name);
  return value;
};
const word = value => (integer(value, "WORD", -32768, 65535) << 16) >> 16;
const array = (value, name) => {
  if (!Array.isArray(value)) fail(name);
  return value;
};
const bytes = (value, name) => {
  if (!(value instanceof Uint8Array) && !Array.isArray(value)) fail(name);
  return value;
};
const stackVtable = NATIVE_STACK_VTABLE;
// Exported ??_7CharacterSprite@@6BXSound@@@, its primary/root receiver table.
export const NATIVE_CHARACTER_INITIALIZATION_VTABLE = Object.freeze({ address: 0x5b7648 });
const ownPointerArrays = new WeakSet();
const fastSlots = value => {
  if (!Array.isArray(value)) return nativeRuntimePointerSlots(value);
  const storage = value.backing, slots = nativeRuntimePointerSlots(storage);
  if (!slots || value.length !== slots.count) return null;
  if (!ownPointerArrays.has(value)) {
    if (slots.memory.pointerWords(storage) !== value) return null;
    ownPointerArrays.add(value);
  }
  return slots;
};

export function createNativeAlpoInitialization(actor, world) {
  const state = () => record(actor?.execution, "actor.execution");
  const data = () => record(actor?.stackReset, "actor.stackReset");
  const invoke = (name, ...args) => {
    if (typeof world?.[name] !== "function") fail(name);
    const result = world[name](...args);
    if (result && typeof result.then === "function") fail(`synchronous ${name}`);
    return result;
  };
  const call = (name, ...args) => invoke(name, actor, ...args);
  const use = (name, fallback, ...args) =>
    world?.[name] === undefined ? fallback(...args) : call(name, ...args);
  const allocate = size => {
    const result = invoke("allocateNativePetConstruction", size);
    if (result !== null && (!result || typeof result !== "object")) fail("allocation or null");
    return result;
  };
  let controls, setup, steps, links, idAllocation, memory, ballz;
  const getControls = () => controls ??= createNativeFudgerControls(actor, world);
  const getSetup = () => setup ??= createNativeFudgerSetup(actor, world);
  const getSteps = () => steps ??= createNativeFudgerStep(actor, world);
  const getLinks = () => links ??= createNativeReferenceLink(world);
  const ids = { getUniqueId: start => (idAllocation ??= createNativeAlpoIdAllocation(actor, world)).getUniqueId(start) };
  const getMemory = () => memory ??= createNativeRawMemory(world);
  const getBallz = () => ballz ??= createNativeBallzInitialization(actor, world);
  const fudger = offset => record(actor.fudgers?.[`0x${offset.toString(16)}`], "constructed Fudger");
  const isPet = () => {
    const result = use("isAlpoInitializationPet", () => {
      const table = state().field0;
      if (table === NATIVE_PET_CONSTRUCTION_VTABLES.root) return true;
      if (nativeEditorOutlineKind(table) || isNativeEnchantedBoxTable(table) || (nativeNurseryPropKind(table)||nativeKitchenPropKind(table)) || isNativeFootprintTable(table) || table === NATIVE_CURSOR_TABLES.root || table === NATIVE_BANNER_SPRITE_TABLES.root || table === NATIVE_MOUSE_SPRITE_TABLES.root || isNativeCaseTable(table) || nativeFamilyRoomBackgroundKind(table) || isNativeLairTable(table) || table === NATIVE_HART_TABLES.root || table === NATIVE_ALPO_CONSTRUCTION_VTABLES.root ||
          table === NATIVE_CHARACTER_INITIALIZATION_VTABLE ||
          table === NATIVE_SCRIPT_SPRITE_CONSTRUCTION_VTABLES.root ||
          isNativeAdoptionSpriteTable(table) || isNativeAdoptionBackgroundTable(table) || (nativeFamilyRoomToyKind(table)||isNativePictureFrameTable(table)||nativeStarterToyKind(table)) || nativeAdoptionBallKind(table) || ([0x5bbe20,0x5bad18,0x5b9e98].includes(table?.address)||isNativeUtilitySpriteSubclass(table))) return false; // UtilitySprite +10 -> 4b2670
      return call("isAlpoInitializationPet");
    });
    return typeof result === "boolean" ? result : (integer(result, "pet predicate") & 255) !== 0;
  };
  function copyString(destination, source) {
    bytes(source, "LoadInfo string backing");
    let length = 0;
    while (length < source.length && integer(source[length], "string byte", 0, 255) !== 0) length++;
    if (length === source.length) fail("terminated LoadInfo string");
    bytes(destination, "embedded LoadInfo string backing");
    const count = length + 1, dwords = count >>> 2;
    for (let i = 0; i < dwords; i++) {
      const offset = i * 4;
      const value = [0, 1, 2, 3].map(j => integer(source[offset + j], "string byte", 0, 255));
      if (offset + 4 > destination.length) fail("in-bounds LoadInfo copy");
      for (let j = 0; j < 4; j++) destination[offset + j] = value[j];
    }
    for (let i = dwords * 4; i < count; i++) {
      const value = integer(source[i], "string byte", 0, 255);
      if (i >= destination.length) fail("in-bounds LoadInfo copy");
      destination[i] = value;
    }
  }
  function ensureUniqueId() {
    const registry = record(call("getAlpoInitializationRegistry"), "Alpo registry");
    const count = integer(registry.count, "Alpo registry count");
    let collision = false;
    for (let i = 0; i < count; i++) {
      if (i >= 1048576) fail("bounded Alpo registry");
      const actors = registry.actors, slots = fastSlots(actors);
      const other = record(slots && i < slots.count ? slots.read(i * 4) : array(nativeActorPointers(actors), "Alpo registry actors")[i], "registered actor");
      if (other !== actor && word(state().field3694) ===
          word(record(other.execution, "registered execution").field3694)) {
        collision = true;
        break;
      }
    }
    if (collision || word(state().field3694) < 100 || world.nativeInactiveRoomIds?.has(state().field3694&65535)) {
      const start = Math.max(word(state().field3694), word(registry.minimumId));
      state().field3694 = word(use("getUniqueAlpoInitializationId", ids.getUniqueId, start));
    }
    return word(state().field3694);
  }
  function initAlpoIdentity(loadInfo) {
    if (loadInfo !== state()) {
      record(loadInfo, "LoadInfo");
      state().field3694 = word(loadInfo.field0);
      const source = bytes(loadInfo.field320, "LoadInfo GUID");
      if (source.length < 16) fail("16-byte LoadInfo GUID");
      const guidWord = offset => {
        let value = 0;
        for (let i = 0; i < 4; i++) value |= integer(source[offset + i], "GUID byte", 0, 255) << (i * 8);
        return value;
      };
      const firstWord = guidWord(0);
      const copyNames = word(state().field3692) === -1;
      state().field39b4 = firstWord;
      for (let i = 1; i < 4; i++) state()[key(0x39b4 + i * 4)] = guidWord(i * 4);
      if (copyNames) {
        copyString(state().field3696, loadInfo.field2);
        copyString(state().field3796, loadInfo.field102);
        copyString(state().field39c4, loadInfo.field330);
        state().field39a4 = integer(loadInfo.field310, "LoadInfo.field310");
        state().field39a8 = integer(loadInfo.field314, "LoadInfo.field314");
      }
      if (isPet()) copyString(state().field3696, loadInfo.field2);
    }
    if (call("getScriptCallbackGlobals") !== null) {
      const shell = record(call("getScriptCallbackGlobals"), "shell");
      const flag = shell.flag2b;
      if ((typeof flag === "boolean" ? flag : integer(flag, "shell.flag2b", 0, 255) !== 0) && isPet()) {
        state().field3694 = word(use("getUniqueAlpoInitializationId", ids.getUniqueId, 4000));
      }
    }
    state().field3692 = word(use("getAlpoInitializationId", () =>
      state().field0 === NATIVE_PET_CONSTRUCTION_VTABLES.root || (isNativeEnchantedBoxTable(state().field0)||nativeFamilyRoomToyKind(state().field0)||isNativePictureFrameTable(state().field0)||nativeStarterToyKind(state().field0)) || nativeAdoptionBallKind(state().field0)
        ? state().field3692 : state().field0?.address === 0x5bbe20
          ? 211 : nativeEditorOutlineKind(state().field0) ? 209 : (nativeNurseryPropKind(state().field0)||nativeKitchenPropKind(state().field0)) ? 209 : isNativeFootprintTable(state().field0) ? 205 : state().field0===NATIVE_BANNER_SPRITE_TABLES.root ? 101 : state().field0===NATIVE_CURSOR_TABLES.root ? 100 : state().field0===NATIVE_MOUSE_SPRITE_TABLES.root ? 300 : isNativeCaseTable(state().field0) ? 201 : nativeFamilyRoomBackgroundKind(state().field0) ? 209 : isNativeLairTable(state().field0) ? 208 : state().field0===NATIVE_HART_TABLES.root ? 206 : isNativeAdoptionBackgroundTable(state().field0) ? 209 : state().field0?.address === 0x5bad18 ? 204 : isNativeAdoptionSpriteTable(state().field0) || state().field0?.address === 0x5b9e98 ? 200 : call("getAlpoInitializationId"))); // UtilitySprite +188 -> 4eadb0
    ensureUniqueId();
    return state();
  }
  function initAlpoSprite(loadInfo, value) {
    initAlpoIdentity(loadInfo);
    use("setAdjValue", (index, next) => { state()[key(0x3ac4 + index * 4)] = next; }, 0, value);
  }
  function constructStack(stack) {
    stack = nativeStackStorage(stack);
    record(stack, "stack allocation");
    stack.field88 = -1; stack.field8c = -1;
    stack.field0 = stackVtable;
    stack.field90 = 0; stack.field98 = 0; stack.field94 = 0; stack.field84 = 0;
    stack.words = null;
    stack.field4 = 0;
    // Backing for embedded, uninitialized +5c..+80 cells, not zero stores.
    if (stack.savedPositions === undefined) stack.savedPositions = new Array(10);
    if (stack.savedStates === undefined) stack.savedStates = [];
    if (stack.savedWords === undefined) stack.savedWords = [];
    for (let i = 0; i < 10; i++) {
      array(stack.savedStates, "savedStates")[i] = null;
      array(stack.savedWords, "savedWords")[i] = null;
    }
    return stack;
  }
  function initStack(stack, capacity) {
    integer(capacity, "stack capacity");
    const words = allocate((capacity * 4) >>> 0);
    // Init allocates even for a NULL this, then faults on the first store.
    record(stack, "nonnull stack receiver").field94 = capacity;
    stack.words = words;
  }
  function registerStack(stack) {
    if (stack === null) return null;
    if (nativeRuntimeMemoryFor(stack)) return stack;
    if (data().stacks === undefined) data().stacks = {};
    const registry = record(data().stacks, "stack pointer registry");
    for (const id of Object.keys(registry)) if (registry[id] === stack) return id;
    let index = 0;
    while (Object.hasOwn(registry, `native-stack-${index}`)) index++;
    const id = `native-stack-${index}`;
    registry[id] = stack;
    return id;
  }
  function allocateStacks(name, countField, limit) {
    for (let i = 0; i < integer(state()[countField], countField); i++) {
      if (i >= limit) fail("in-bounds stack slot");
      const allocation = allocate(0xa4);
      const stack = allocation === null ? null : constructStack(allocation);
      array(data()[name], name)[i] = registerStack(stack);
      initStack(stack, integer(state().field2d4c, "stack capacity"));
    }
  }
  function initializeFudgers() {
    // Labels passed to 469b10 are unread; only its kind argument is stored.
    // Two repeated 858 initializations below are present in the original.
    const entries = [
      [0x1e0, 1, 1000, 3, null], [0x298, 1, 1000, 3, 0],
      [0x350, 1, 1000, 3, 0], [0x1de8, 1, 1000, 3, 0],
      [0x1ea0, 1, 1000, 3, 0], [0x1f58, 1, 1000, 3, 0],
      [0x408, 2, 1000, 3, 0], [0x4c0, 1, 1000, 3, 0],
      [0x578, 1, 1000, 3, 0], [0x630, 0, 5000, 3, 30],
      [0x6e8, 0, 5000, 3, 30], [0x7a0, 0, 1000, 3, 0],
      [0x858, 0, 1000, 3, 0], [0x910, 0, 1000, 1, 0],
      [0x9c8, 0, 1000, 1, 0], [0x858, 0, 4000, 3, 0],
      [0x858, 0, 1000, 3, 0], [0x1828, 0, 1000, 3, 0],
      [0x1770, 0, 1000, 3, 0], [0x18e0, 0, 1000, 3, 0],
      [0x1998, 0, 1000, 3, 0], [0x1a50, 0, 1000, 3, 0],
      [0x1b08, 0, 1000, 3, 0], [0x1bc0, 0, 1000, 3, 0],
      [0x1c78, 0, 1000, 3, 0], [0x1d30, 0, 1000, 3, 0],
    ];
    const fudgerControls = getControls(), fudgerSetup = getSetup();
    for (const [offset, kind, rate, acceleration, target] of entries) {
      fudger(offset).field0 = kind;
      fudgerControls.setDefaultAimRate(offset, rate, acceleration, 90, 0);
      if (target !== null) fudger(offset).field30 = target;
      else fudger(offset).field34 = 1;
    }
    fudger(0x2b90).field0 = 0;
    for (const [offset, limit] of [[0x298, 70], [0x350, 70], [0x408, 80], [0x4c0, 75], [0x578, 70]]) {
      fudgerControls.setLowerLim(offset, -limit);
      fudgerControls.setUpperLim(offset, limit);
    }
    for (let index = 14; index < 21; index++) {
      const offset = 0x1e0 + index * 0xb8;
      fudger(offset).field0 = 0;
      fudgerControls.setDefaultAimRate(offset, 1000, 3, 90, 0);
      fudger(offset).field30 = 0;
    }
    for (let index = 42; index < 58; index++) {
      const offset = 0x1e0 + index * 0xb8, value = fudger(offset);
      value.field0 = 0;
      fudgerControls.setDefaultAimRate(offset, 1000, 3, 90, 0);
      value.field30 = 0;
      const mode = integer(value.field8, "Fudger mode");
      value.field20 = 0;
      if (mode !== 0 || integer(value.field4, "Fudger forced flag", 0, 255) !== 0) {
        getSteps().internalUpdate(offset, 0);
      }
    }
    for (let i = 0; i < 59; i++) fudgerSetup.resetStackFudger(0x1e0 + i * 0xb8);
  }
  function resetScriptInitialization() {
    const s = state();
    s.field2fc0 = 0;
    clearNativeReferenceTarget(record(s.field3368, "reference3368"));
    clearNativeReferenceTarget(record(s.field3378, "reference3378"));
    s.flag3015 = 0; s.field2d64 = 0;
    const id = array(data().stackSlots, "stackSlots")[0];
    data().activeStack = id;
    if (id !== null) {
      const stack = record(resolveNativeStack(data(), id), "active stack");
      stack.field98 = 0; stack.field90 = 0;
    }
    s.field303c = integer(s.field3040, "field3040");
    s.field3240 = 1; s.field3230 = 0; s.flag3034 = 0;
    use("setEyesTarget", point => createNativeGazeTargets(actor, world).setEyesTarget(point), null);
    s.flag2dc4 = 0; s.flag2dc5 = 0;
    const fudgerSetup = getSetup();
    for (let i = 0; i < 59; i++) fudgerSetup.resetStackFudger(0x1e0 + i * 0xb8);
    s.field3064 = 4; s.flag3014 = 1;
    s.field3244 = -1; s.field3248 = 0; s.field2df0 = 0; s.field2df4 = 0;
    s.field2f88 = -1; s.field2f8c = -1; s.field2f90 = 0; s.field1d8 = 0;
    s.field304c = -2;
  }
  function initScriptInternals(unusedPath, unusedLnz, unusedName, owner) {
    state().field2f94 = 0;
    state().field3354 = owner;
    clearNativeBallStateRaw(state(), 0x3084, world);
    clearNativeBallStateRaw(state(), 0x31b8, world);
    state().flag2d49 = 1;
    const allocation = allocate(0x20);
    let buffer = null;
    if (allocation !== null) {
      buffer = use("constructScriptSelectorBuffer", (target, library) => getMemory().construct(target, library), allocation, state().field4);
      if (buffer !== allocation) fail("selector constructor returning its receiver");
    }
    state().field33f8 = buffer;
    record(buffer, "nonnull selector buffer");
    use("initScriptSelectorBuffer", (target, size, flags) => {
      if (target.field0 !== NATIVE_RAW_MEMORY_VTABLE) fail("initScriptSelectorBuffer for unknown vtable");
      getMemory().allocate(target, size, flags);
    }, buffer, 600, 0);
    const words = use("lockScriptSelectorBuffer", (target, first, second) => getMemory().lock(target, first, second), state().field33f8, 0, 1);
    state().field33f4 = words;
    for (let i = 0; i < 150; i++) {
      const sample = integer(invoke("nextRandom"), "CRT rand", 0, 32767);
      const destination = array(nativeStackWords(state().field33f4), "selector DWORD allocation");
      if (i >= destination.length) fail("600-byte selector backing");
      destination[i] = sample >> 2;
    }
    allocateStacks("stackSlots", "field2d50", 6);
    state().field2d64 = 0;
    data().activeStack = array(data().stackSlots, "stackSlots")[0];
    allocateStacks("secondaryStacks", "field2d54", 5);
    initializeFudgers();
    use("resetScriptInitialization", resetScriptInitialization);
  }
  function initScriptSprite(path, lnz, name, owner, mode) {
    const allocation = allocate(0xb220);
    let resource = null;
    if (allocation !== null) {
      resource = use("constructScriptInitializationBallz", (target, library) => getBallz().construct(target, library), allocation, state().field4);
      if (resource !== allocation) fail("Ballz constructor returning its receiver");
    }
    const reference = record(state().field3074, "Ballz reference");
    const old = state().field3080;
    if (resource !== old) {
      if (reference.field4 !== reference) {
        record(old, "old Ballz").field174 = (integer(old.field174, "Ballz reference count") - 1) | 0;
        getLinks().detach(reference);
      }
      reference.fieldc = resource;
      if (resource !== null) {
        if (reference.field0 === NATIVE_SCRIPT_SPRITE_CONSTRUCTION_VTABLES.ballzReference) {
          getLinks().link(reference, record(resource.field168, "Ballz reference head"));
        } else {
          invoke("linkBallStateResource", reference, reference.field0, resource, 0x168);
        }
        resource.field174 = (integer(resource.field174, "Ballz reference count") + 1) | 0;
      }
      if (old !== null && integer(record(old, "old Ballz").field174, "old Ballz count") <= 0) {
        invoke("destroyNativeScriptBallz", old, 1);
      }
    }
    use("initScriptInitializationBallz", (target, p, l, n) => getBallz().init(target, p, l, n), state().field3080, path, lnz, name);
    state().field2d5c = mode;
    if (mode === 0 || mode === 1 || mode === 2) {
      state().field2d4c = mode === 2 ? 1000 : 5000;
      state().field2d50 = mode === 0 ? 6 : mode === 1 ? 2 : 1;
      state().field2d54 = mode === 0 ? 5 : mode === 1 ? 2 : 0;
      state().flag2d58 = 1;
    }
    initScriptInternals(path, lnz, name, owner);
  }
  return { initAlpoSprite, initAlpoIdentity, ensureUniqueId, initScriptSprite,
    initScriptInternals, resetScriptInitialization, constructStack, initStack };
}
