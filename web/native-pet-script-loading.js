import { createNativeMemoryDestruction } from "./native-memory-destruction.js";
import { randomSample } from "./goal-selection.js";
import { createNativeRawMemory } from "./native-raw-memory.js";
import { createNativeMemoryLoading } from "./native-memory-loading.js";
import { createNativeScriptStorage } from "./native-script-storage.js";
import { createNativeHeapRecordViews } from "./native-actor-storage.js";
import { nativeRuntimeMemoryFor } from "./native-runtime-memory.js";
import { nativeBallzDwords } from "./native-ballz-storage.js";
import { createNativeStackReset } from "./native-stack-reset.js";
import { createNativeAlpoInitialization } from "./native-alpo-initialization.js";
import { clearNativeReferenceTarget } from "./native-reference-link.js";

// LoadScripts47d910..47e5c8, including ErrorType catch47e579.
// SHA25649090394aec9af79f962885568c437f04af4e059a535e5916b4ff98ccdd12b4e. Binary SCP
// headers/actions/command pools remain mutable allocated native storage.
// Shared services use existing XMemory/XLoad and heap ABIs. nextRandom()
// supplies the shared MSVCRT rand sample. Optional setAction(actor,2,5) and
// resetScriptInitialization(actor) override the recovered pet virtuals84/88.
// Only nativeCode failures inside the native catch region destroy temporaries.
const fail = name => { throw new Error(`Native pet script loading requires ${name}.`); };
const nil = value => value === null || value === 0;
const key = offset => `field${offset.toString(16)}`;
const sentinel = Uint8Array.from([..."PFM_[V2.001] (c) 1997 PF. Magic, Inc. Lets not talk about me.\0"].map(c => c.charCodeAt(0)));
const fields = ["field0", "field4", "field8", "fieldc", "field10", "field14", "field16", "field18", "field1a", "field1c"];
const actionViews = new WeakMap();
function actions(allocation) {
  if (nil(allocation) || Array.isArray(allocation)) return allocation;
  if (actionViews.has(allocation)) return actionViews.get(allocation);
  const memory = nativeRuntimeMemoryFor(allocation);
  if (!memory) fail("shared heap action allocation");
  const { record, backing } = createNativeHeapRecordViews(memory, allocation);
  if (backing.length % 32) fail("32-byte action records");
  const result = Array.from({ length: backing.length / 32 }, (_, i) => record(i * 32, 32, { words: [20, 22, 24, 26] }));
  memory.bindView(result, allocation); actionViews.set(allocation, result); return result;
}
function view(value) {
  if (!(value instanceof Uint8Array)) fail("locked SCP byte storage");
  return new DataView(value.buffer, value.byteOffset, value.byteLength);
}
function pathText(value) {
  if (typeof value === "string") return value.split("\0")[0];
  if (!(value instanceof Uint8Array) || value.indexOf(0) < 0) fail("NUL-terminated script name");
  return String.fromCharCode(...value.subarray(0, value.indexOf(0)));
}

export function createNativePetScriptLoading(actor, world) {
  const s = actor.execution;
  const call = (name, ...args) => {
    if (typeof world?.[name] !== "function") fail(name);
    const result = world[name](...args);
    if (result && typeof result.then === "function") fail(`synchronous ${name}`);
    return result;
  };
  const raw = createNativeRawMemory(world);
  const destructionWorld = Object.create(world);
  if (world.freeRawMemoryObject === undefined) destructionWorld.freeRawMemoryObject = value => call("freeNativePetConstruction", value);
  const destroy = value => world.destroyRawMemory === undefined
    ? createNativeMemoryDestruction(destructionWorld).deleteMemory(value, 1)
    : call("destroyRawMemory", value, 1);
  const adapter = Object.create(world);
  adapter.allocateScriptStorage = (_actor, base, count, size) => {
    if (world.allocateScriptStorage !== undefined) return call("allocateScriptStorage", actor, base, count, size);
    const allocated = call("allocateNativePetConstruction", size);
    if (nil(allocated)) return null;
    const result = [0x33a0, 0x33ac, 0x33b8].includes(base) ? actions(allocated) : nativeBallzDwords(allocated);
    nativeRuntimeMemoryFor(allocated)?.bindView(result, allocated);
    return result;
  };
  adapter.freeScriptStorage = (_actor, old, count) => world.freeScriptStorage === undefined
    ? call("freeNativePetConstruction", old) : call("freeScriptStorage", actor, old, count);
  const storageActor = { execution: s, stackReset: new Proxy({}, {
    get(_target, name) {
      if (!actor.stackReset) fail("actor.stackReset");
      const value = actor.stackReset[name];
      if (nil(value) || Array.isArray(value)) return value;
      const result = ["normalActions", "specialActions", "baseActions"].includes(name) ? actions(value) : nativeBallzDwords(value);
      nativeRuntimeMemoryFor(value)?.bindView(result, value);
      return result;
    },
    set(_target, name, value) {
      if (!actor.stackReset) fail("actor.stackReset");
      actor.stackReset[name] = value; return true;
    },
  }) };
  const storage = createNativeScriptStorage(storageActor, adapter);
  const allocate = size => call("allocateNativePetConstruction", size >>> 0);
  function error(path, line, code) {
    const state = call("getRawMemoryErrorState");
    state.parameter = pathText(path).slice(0, 1023); state.code = code;
    call("reportRawMemoryDiagnostic", 0x63ac58, 0x64374c, line, code);
    raise();
  }
  function raise() {
    const state = call("getRawMemoryErrorState");
    const err = new Error(`Native script load failed (${state.code}): ${state.parameter}`);
    err.nativeCode = err.code = state.code; err.parameter = state.parameter; throw err;
  }
  function check(data, offset, path, line) {
    for (let i = 0; i < sentinel.length; i++) {
      if (data.getUint8(offset + i) !== sentinel[i]) error(path, line, 10);
    }
  }
  function readAction(data, offset, target) {
    for (const field of fields) {
      const at = parseInt(field.slice(5), 16);
      target[field] = at >= 20 && at < 28 ? data.getInt16(offset + at, true) : data.getInt32(offset + at, true);
    }
  }
  function action(index) {
    const normal = index < s.field33a4;
    const array = storage.pointer(normal ? 0x33a0 : 0x33ac), at = normal ? index : index - 100000;
    if (!array?.[at]) fail("allocated action slot");
    return array[at];
  }
  function word(array, at, value) {
    if (!Array.isArray(array) || at < 0 || at >= array.length) fail("allocated word slot");
    if (value === undefined) return array[at];
    array[at] = value;
  }
  function load(primaryPath, overlayPath, input = null, inputLength = 0) {
    let primary = null, overlay = null, pending = null, overlayData = null;
    s.field138 = 1;
    s.field2dc0 = (randomSample(() => call("nextRandom")) >> 2) % 150;
    for (let i = 0; i < 10; i++) s[key(0x2fec + i * 4)] = -1;
    for (let i = 0; i < 5; i++) s[key(0x2da4 + i * 4)] = -1;
    const construct = () => {
      pending = allocate(32);
      const result = nil(pending) ? null : raw.construct(pending, s.field4);
      pending = null; return result;
    };
    try {
      if (nil(input) && inputLength === 0) {
        primary = construct();
        const loader = (memory, path, required) => world.loadRawMemoryFile === undefined
          ? createNativeMemoryLoading(world).load(memory, pathText(path), "rb", 0, required)
          : call("loadRawMemoryFile", memory, pathText(path), "rb", 0, required);
        loader(primary, primaryPath, 1);
        if (!nil(overlayPath)) {
          overlay = construct();
          if (loader(overlay, overlayPath, 0) !== 0) {
            if (!nil(overlay)) { destroy(overlay); overlay = null; }
            call("reportRawMemoryDiagnostic", 0x643804, pathText(overlayPath));
          }
        }
      } else {
        primary = construct(); raw.allocate(primary, inputLength, 0);
        const target = raw.lock(primary, 0, 0);
        const source = view(input), dest = view(target);
        for (let i = 0; i < inputLength; i++) dest.setUint8(i, source.getUint8(i));
        raw.unlock(primary);
      }
      const p = view(raw.lock(primary, 0, 0));
      if (!nil(overlay)) overlayData = view(raw.lock(overlay, 0, 0));
      check(p, 0, primaryPath, 0x434);
      if (overlayData) check(overlayData, 0, overlayPath, 0x43b);
      for (let i = 0; i < 4; i++) s[key(0x3016 + i * 4)] = p.getInt32(62 + i * 4, true);
      if (overlayData) for (let i = 0; i < 4; i++) s[key(0x3016 + i * 4)] = overlayData.getInt32(62 + i * 4, true);
      const primaryCount = p.getInt32(78, true), overlayCount = overlayData ? overlayData.getInt32(78, true) : 0;
      storage.resizeActions(0x33a0, (primaryCount + overlayCount) | 0);
      s.field33bc = 0;
      const states = s.field3016;
      storage.resizeWords(0x33c8, Math.imul(states, states)); storage.clearWords(0x33c8);
      s.field33ec = states; s.field33f0 = 0;
      const specialStates = s.field3022;
      storage.resizeWords(0x33d4, Math.imul(s.field33ec, specialStates));
      storage.resizeWords(0x33e0, Math.imul((s.field33ec + specialStates) | 0, specialStates));
      storage.clearWords(0x33d4); storage.clearWords(0x33e0); s.field33f0 = specialStates;
      const base = s.field33a4 > 0 ? 0x33a0 : 0x33ac;
      storage.resizeActions(base, Math.max(s[key(base + 4)], primaryCount));
      for (let i = 0; i < primaryCount; i++) readAction(p, 82 + i * 32, storage.pointer(base)[i]);
      const primaryWords = p.getInt32(82 + primaryCount * 32, true);
      const overlayWords = overlayData ? overlayData.getInt32(82 + overlayCount * 32, true) : 0;
      s.field339c = primaryCount;
      for (let i = 0; i < overlayCount; i++) {
        const id = overlayData.getInt32(82 + i * 32, true);
        const target = action(id < primaryCount ? id : s.field339c);
        readAction(overlayData, 82 + i * 32, target);
        target.field1c = (target.field1c + primaryWords) | 0;
        if (id >= primaryCount) s.field339c = (s.field339c + 1) | 0;
      }
      if (!nil(s.field33c4)) { call("freeNativePetConstruction", s.field33c4); s.field33c4 = null; }
      s.field33c4 = allocate(((primaryWords + overlayWords) << 2) >>> 0);
      const pool = nativeBallzDwords(s.field33c4), start = 86 + primaryCount * 32, extraStart = 86 + overlayCount * 32;
      for (let i = 0; i < primaryWords; i++) word(pool, i, p.getInt32(start + i * 4, true));
      if (overlayData) for (let i = 0; i < overlayWords; i++) word(pool, primaryWords + i, overlayData.getInt32(extraStart + i * 4, true));
      check(p, start + primaryWords * 4, primaryPath, 0x4a1);
      if (overlayData) check(overlayData, extraStart + overlayWords * 4, overlayPath, 0x4a7);
      raw.unlock(primary); if (!nil(primary)) { destroy(primary); primary = null; }
      if (overlayData) { raw.unlock(overlay); if (!nil(overlay)) destroy(overlay); }
    } catch (err) {
      if (!Number.isInteger(err?.nativeCode)) throw err;
      if (!nil(pending)) call("freeNativePetConstruction", pending);
      if (!nil(overlay)) destroy(overlay);
      if (!nil(primary)) destroy(primary);
      call("reportRawMemoryDiagnostic", 0x63ac58, 0x64374c, 0x4b8, call("getRawMemoryErrorState").code);
      raise();
    }
    for (let i = 0; i < s.field339c; i++) action(i).field1a = 0;
    const pool = nativeBallzDwords(s.field33c4);
    for (let i = 0; i < s.field339c; i++) {
      let at = action(i).field1c;
      for (let j = 0; j < action(i).field4; j++) {
        if (word(pool, at + 1) !== 0x40000000) {
          call("reportRawMemoryDiagnostic", 0x6437d4, i, j); error(primaryPath, 0x4cc, 9);
        }
        at = (at + word(pool, at)) | 0;
      }
    }
    for (let i = 0; i < s.field339c; i++) {
      const row = action(i), from = row.field8, to = row.fieldc, count = s.field33ec, extra = s.field33f0;
      if (from === to || row.field14 === 0) continue;
      const base = from < count ? (to < count ? 0x33c8 : 0x33d4) : 0x33e0;
      const index = from < count ? (to < count ? Math.imul(count, from) + to : Math.imul(extra, from) + to - 20000)
        : Math.imul(extra + count, from - 20000) + (to < count ? to : count + to - 20000);
      const matrix = storage.pointer(base);
      if (word(matrix, index) !== 0) call("reportRawMemoryDiagnostic", 0x6437b8, i);
      else word(matrix, index, i);
    }
    if (world.setAction !== undefined) call("setAction", actor, 2, 5);
    else createNativeStackReset(actor, world).resetStack(2, 5);
    s.field3030 = -1; s.field3028 = s.field301a; s.field302c = s.field301a;
    clearNativeReferenceTarget(s.field3358);
    s.flag2ded = 0; s.field3044 = 0;
    if (!nil(s.field33fc)) { call("freeNativePetConstruction", s.field33fc); s.field33fc = null; }
    s.field33fc = allocate(s.field339c << 2);
    const last = nativeBallzDwords(s.field33fc);
    for (let i = 0; i < s.field339c; i++) word(last, i, -1);
    if (world.resetScriptInitialization !== undefined) call("resetScriptInitialization", actor);
    else createNativeAlpoInitialization(actor, world).resetScriptInitialization();
    storage.resizeActions(0x33b8, s.field33a4);
    storage.copyActions(storage.pointer(0x33b8), storage.pointer(0x33a0), s.field33a4);
  }
  return { load };
}
