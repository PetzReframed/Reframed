import { createNativeRawMemory, NATIVE_RAW_MEMORY_VTABLE } from "./native-raw-memory.js";
import { createNativeMemoryDestruction } from "./native-memory-destruction.js";
import { createNativeSoundList } from "./native-sound-list.js";
import { NativeSoundNameError } from "./native-sound-names.js";
import { nativeRuntimeMemoryFor } from "../shared/native-runtime-memory.js";
import { createNativeSoundMixerStorage, createNativeSoundMixer } from "./native-sound-mixer.js";

// XSound initialization48ba90..48bd1e. The pre-try deletions and final8-bit
// device warning are outside its Exceptf catch. Only that native type is caught;
// ErrorType and host contract failures preserve their native successful prefix.
// Mixer initialization42eeb0 and deletion42ece0 default to native lifecycle
// with reached platform services; no device success is inferred.
export const NATIVE_SOUND_MIXER_VTABLE = 0x5ab38c;
const fail = name => { throw new Error(`Native sound startup requires ${name}.`); };
const nil = value => value === null || value === 0;
const record = value => { if (!value || typeof value !== "object" || Array.isArray(value)) fail("live receiver"); return value; };
const signed = value => { if (!Number.isInteger(value) || value < -2147483648 || value > 2147483647) fail("signed DWORD"); return value; };
const byte = value => { if (typeof value === "boolean") return Number(value); if (!Number.isInteger(value) || value < 0 || value > 255) fail("byte flag"); return value; };
const native = (line, message) => { const error = new NativeSoundNameError(message); error.sourceLine = line; throw error; };
const nativeException = error => Number.isInteger(error?.nativeCode) || error instanceof NativeSoundNameError;
export function createNativeSoundStartup(actor, world) {
  const raw = createNativeRawMemory(world), destruction = createNativeMemoryDestruction(world);
  const call = (name, ...args) => {
    if (typeof world?.[name] !== "function") fail(name);
    const result = world[name].call(world, ...args);
    if (result && typeof result.then === "function") fail(`synchronous ${name}`);
    return result;
  };
  function constructMixer(mixer) {
    //42ec40: keep untouched90/94 fields and array padding; no backend created.
    if (nativeRuntimeMemoryFor(mixer)) mixer = createNativeSoundMixerStorage(mixer);
    record(mixer);
    mixer.field64 = 0; mixer.flag68 = 0; mixer.field6a = 0;
    mixer.field84 = 0; mixer.field88 = 0; mixer.field298 = 0; mixer.field0 = 0x5a8a1c;
    const globals = record(call("getNativeSoundMixerGlobals"));
    const count = (signed(globals.field662060) + 1) | 0;
    globals.field662060 = count; mixer.field64 = count;
    for (const [field, size] of [["field6c", 24], ["field4", 96]]) {
      const bytes = mixer[field];
      if (!(bytes instanceof Uint8Array) || bytes.length < size) fail("allocated mixer structure bytes");
      bytes.fill(0, 0, size);
    }
    new DataView(mixer.field4.buffer, mixer.field4.byteOffset, mixer.field4.byteLength).setInt32(0, 0x60, true);
    for (let i = 0; i < 64; i++) {
      for (const field of ["field98", "field198"]) {
        const array = mixer[field];
        if (!Array.isArray(array) || i >= array.length) fail("allocated mixer handle slots");
        array[i] = 0;
      }
    }
    mixer.field0 = NATIVE_SOUND_MIXER_VTABLE;
    return mixer;
  }
  function load(name) {
    const state = record(actor?.execution);
    function clear() {
      for (const field of ["field24", "field20", "field28"]) {
        const target = state[field];
        if (target === undefined) fail("explicit sound owner pointer");
        if (nil(target)) continue;
        if (field === "field28") {
          if (world?.deleteNativeSoundMixer === undefined) createNativeSoundMixer(world).deleteMixer(target, 1);
          else call("deleteNativeSoundMixer", actor, target, 1);
        }
        else if (target.field0 === NATIVE_RAW_MEMORY_VTABLE) destruction.deleteMemory(target, 1);
        else call("deleteNativeSoundMemory", actor, target, 1);
        state[field] = 0;
      }
    }
    clear();
    try {
      const allocation = call("allocateNativePetConstruction", 0x29c);
      let mixer = allocation;
      if (!nil(allocation)) {
        try { mixer = constructMixer(allocation); }
        catch (error) { if (nativeException(error)) call("freeNativePetConstruction", allocation); throw error; }
      }
      state.field28 = mixer;
      if (nil(mixer)) native(0x61, "Sound mixer object failed to construct itself.");
      const shell = record(call("getShlGlobals"));
      const ready = world.initializeNativeSoundMixer === undefined
        ? createNativeSoundMixer(world).initialize(state.field28, shell.field544, 2)
        : call("initializeNativeSoundMixer", actor, state.field28, shell.field544, 2);
      if (!Number.isInteger(ready) && typeof ready !== "boolean") fail("mixer initialization byte");
      if (!(Number(ready) & 255)) {
        const flags = record(call("getNativeSoundStartupGlobals"));
        if (!byte(flags.flag668d78)) call("reportNativeSoundDeviceWarning", actor, 0x10, 0x159f, 0x1589, 0x16c);
        record(call("getNativeSoundStartupGlobals")).flag668d78 = 1;
        native(0x6b, "Unable to initialize sound mixer.");
      }
      if (!nil(name)) {
        createNativeSoundList(actor, world).load(name, state);
        const allocation = call("allocateNativePetConstruction", 0x20);
        let memory = allocation;
        if (!nil(allocation)) {
          try { memory = raw.construct(record(allocation), state.field4); }
          catch (error) { if (nativeException(error)) call("freeNativePetConstruction", allocation); throw error; }
        }
        state.field24 = memory;
        if (nil(memory)) native(0x77, "Sound data XMemory object failed to construct itself.");
      }
    } catch (error) {
      if (!(error instanceof NativeSoundNameError)) throw error;
      // The following native4098f0 diagnostic is a verified RET.
      clear(); state.flag18 = 0; return false;
    }
    if (!byte(record(call("getNativeSoundStartupGlobals")).flag668d79) && state.field28.field6a === 8)
      call("reportNativeSoundDeviceWarning", actor, 0x32, 0x159f, 0x1589, 0x16f);
    record(call("getNativeSoundStartupGlobals")).flag668d79 = 1;
    state.flag18 = 1; return true;
  }
  return { load, constructMixer };
}
