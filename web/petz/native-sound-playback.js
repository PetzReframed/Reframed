import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeSoundWavePlayback} from './native-sound-wave-playback.js';
import {createNativeMemoryLoading} from './native-memory-loading.js';
import {createNativeRawMemory} from './native-raw-memory.js';
import {createNativeSoundCache} from './native-sound-cache.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import { createNativeSoundNames, NativeSoundNameError } from "./native-sound-names.js";
import { nativePigBunnyBreed } from "./native-pigs-bunnies.js";
import { nativePigBunnySoundRow } from "./native-pig-bunny-sounds.js";

// Original read-only Petz 5.exe SHA256:
// 908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab.
// XSoundPlay [48c040,48c398), 856 bytes:
// d3c74036b911a64743b1a57baaa90dea319dc19f0170f6fc3799419835c71716.
// Diagnostic [4098f0,4098f1), RET, 1 byte:
// ae3f4619b0413d70d3004b9131c3752153074e45725be13b9a148978895e359e.
// Pins: 48c128=8b7d0c (ID), 48c144=8b5d10 (FX pointer),
// 48c197=8b4d14 (owner), 48c31d=8b4508 (hidden result buffer),
// 48c33c=c21000 (four arguments), 48c38e=c645d000 (catch clears ONE byte).
// FuncInfo 5dae20 -> try map 5dae50 -> handler 5dae68:
// typed Exceptf (63c3e0), catch 48c37d. This is absent from the decompilation.
// 48c125=897dfc activates try state 0 BEFORE GetSoundName at 48c12e.
//
// actor.execution is the raw XSound; fx retains its original pointer identity,
// with actor+8 represented by execution.field8/fieldc/field10/flag14.
// XSound: flag18 enabled, field24 XMemory, field28 mixer. XMemory: field8 size.
// Shl globals: flag2b/flag2e/flag3ec/flag3ee/flag28, field274; SSv: flag8.
// Reached-only synchronous world callbacks, all actor first:
// getSoundShlGlobals(), getSoundSSvGlobals() -> record|null;
// getSoundName(id) -> shared mutable {value: byteString}, NEVER copied;
// playCachedSound(mixer,name,convertedFX,owner) -> five signed DWORDs;
// isSoundHandleValid(handle) -> byte/boolean;
// loadSoundFile(memory,name,"rb",4,false) -> signed native error;
// lockSoundMemory(memory,false,false) -> data; unlockSoundMemory(memory);
// cacheAndPlaySound(mixer,name,data,size,convertedFX,owner) -> five signed DWORDs.
// convertedFX is the SAME local {field0,field4,field8,flagc} on both calls.
// flagc is the native SETNE byte: integer 0 or 1, never a boolean.
// reportSoundPlaybackError(code,detail) observes native Exceptf failures:
// null-pointers, sound-file-not-found (6/14), unknown-sound-file-error,
// sound-name-error ({message}) for NativeSoundNameError only.
// Its normal return permits the native catch continuation; missing callback
// throws explicitly. Unexpected backend/validation exceptions are not Exceptf.

// Reframed correction (engine/bugs/original/sound-list-rows-name-sounds-that-cannot-be-found.md). The Dachshund's
// sound list writes its six struggle rows with forward slashes (dh/sounds/dh_struggle01.wav); the Jack Russell's list
// copies them and has a time typed into the file name of one bark. The original cuts a name at its last backslash only
// (GetFilenameWOExtension 490320), asks for the whole path and plays nothing. Here a forward slash separates as a
// backslash does, and that bark is named as its recording (PS_BARKHAPPY05 in Dogz 5 Snd.dll), so the Dachshund plays
// the struggle recordings its breed file holds. Only the part before an explicit NUL is read and changed.
const TYPED_TIME_BARK = "ps_b5:53 PM 7/23/2002arkhappy05";
export function nativeCorrectedSoundName(value) {
  if (typeof value !== "string") return value;
  const end = value.indexOf("\0"), head = end < 0 ? value : value.slice(0, end);
  const corrected = head.replace(TYPED_TIME_BARK, "ps_barkhappy05").replaceAll("/", "\\");
  return corrected === head ? value : corrected + (end < 0 ? "" : value.slice(end));
}
class NativeSoundPlaybackError extends Error {
  constructor(code, detail) {
    super(code);
    this.code = code;
    this.detail = detail;
  }
}

export function createNativeSoundPlayback(actor, world) {
  const fail = message => { throw new Error(`Native sound playback ${message}.`); };
  const record = (value, name) => {
    if (!value || typeof value !== "object" || Array.isArray(value)) fail(`requires ${name}`);
    return value;
  };
  const signed = (value, name) => {
    if (!Number.isInteger(value) || value < -2147483648 || value > 2147483647) {
      fail(`requires signed DWORD ${name}`);
    }
    return value;
  };
  const unsigned = (value, name) => {
    if (!Number.isInteger(value) || value < 0 || value > 4294967295) {
      fail(`requires unsigned DWORD ${name}`);
    }
    return value;
  };
  const byte = (value, name) => {
    if (typeof value === "boolean") return Number(value);
    if (!Number.isInteger(value) || value < 0 || value > 255) fail(`requires byte ${name}`);
    return value;
  };
  const readByte = (value, name) => byte(record(value, "native globals")[name], name);
  const pointer = (value, name) => {
    if (value === null) return null;
    return record(value, name);
  };
  const call = (name, ...args) => {
    if(world?.[name]===undefined&&nativeRuntimeMemoryFor(actor)){
      if(name==="playCachedSound")return createNativeSoundCache(actor,world).playCachedSound(...args);
      if(name==="isSoundHandleValid")return createNativeSoundCache(actor,world).isValid(...args);
      if(name==="loadSoundFile"){const [memory,filename,mode,flags,binary]=args;return createNativeMemoryLoading(world).load(memory,filename.value,mode,flags,Number(binary));}
      if(name==="lockSoundMemory")return createNativeRawMemory(world).lock(...args);
      if(name==="unlockSoundMemory")return createNativeRawMemory(world).unlock(...args);
      if(name==="cacheAndPlaySound")return createNativeSoundWavePlayback(world).play(...args);
      if(name==="getSoundName")return createNativeSoundNames(actor,world).getSoundName(...args);
      if(name==="getSoundShlGlobals"&&typeof world.getShlGlobals==="function")return world.getShlGlobals(); //4783f0, reloaded each call.
      if(name==="getSoundSSvGlobals"&&typeof world.getNativeShellGlobalStorage==="function")return world.getNativeShellGlobalStorage().global668a84; //478400.
    }
    if (typeof world?.[name] !== "function") fail(`requires ${name}`);
    const result = world[name](actor, ...args);
    if (result && typeof result.then === "function") fail(`requires synchronous ${name}`);
    return result;
  };
  const shl = () => pointer(call("getSoundShlGlobals"), "Shl globals");
  const ssv = () => pointer(call("getSoundSSvGlobals"), "SSv globals");
  const copy = (destination, source) => {
    if (!Array.isArray(destination)) fail("requires result array");
    if (!Array.isArray(source)) fail("requires handle array");
    // REP MOVSD is forward and incremental, not an atomic slice/assignment.
    for (let i = 0; i < 5; i++) {
      const value = signed(source[i], `handle[${i}]`);
      if (i >= destination.length) fail(`result[${i}] outside physical capacity`);
      destination[i] = value;
    }
  };

  function play(resultArray, soundId, fx, owner) {
    const state = record(actor?.execution, "actor.execution");
    const handle = [0, 0, 0, 0, 0];
    let fxStack=null;const heap=nativeRuntimeMemoryFor(actor);
    const finish = () => { copy(resultArray, handle); if(fxStack){heap.releaseStackStorage(fxStack);fxStack=null;}return resultArray; };
    if (!byte(state.flag18, "flag18")) return finish();
    let skipFinalGate = false;
    if (shl() !== null && readByte(shl(), "flag2b")) {
      if (ssv() !== null && !readByte(ssv(), "flag8")) return finish();
    } else if (shl() !== null && readByte(shl(), "flag2e")) {
      skipFinalGate = true;
    } else if (shl() !== null && !readByte(shl(), "flag3ec")) {
      return finish();
    }
    if (!skipFinalGate) {
      if (shl() === null) return finish();
      if (readByte(shl(), "flag3ee")) {
        if (!readByte(shl(), "flag28")) return finish();
        if (signed(record(shl(), "Shl globals").field274, "field274") === 5) return finish();
      }
    }
    // Port addition (native-pig-bunny-sounds.js): a pig's or bunny's young rows and the
    // pig's dog-voice rows play the closest row of its own list, and a bunny's voice and
    // eating rows its own rabbit recordings; young rows pitched up.
    const pigBunny = nativePigBunnySoundRow(nativePigBunnyBreed(world, actor), soundId);
    if (pigBunny) soundId = pigBunny.row;
    try {
      const name = record(call("getSoundName", unsigned(soundId, "soundId")), "sound name buffer");
      // A bunny row with its own rabbit recording keeps the row's path, with that file stem.
      if (pigBunny?.file) name.value = name.value.slice(0, name.value.lastIndexOf("\\") + 1) + pigBunny.file + ".wav";
      const corrected = nativeCorrectedSoundName(name.value);
      if (corrected !== name.value) name.value = corrected;
      const sourceFX = record(fx, "FX pointer");
      // The diagnostic is RET, but its pitch/volume arguments are still read.
      signed(sourceFX.fieldc, "FX.fieldc");
      signed(sourceFX.field8, "FX.field8");
      const mixer = pointer(state.field28, "field28 mixer");
      if (mixer === null || pointer(state.field24, "field24 memory") === null) {
        throw new NativeSoundPlaybackError("null-pointers", { soundId, name, line: 0xeb });
      }
      let convertedFX = {};
      if(heap){const scratch=call("getNativeSoundPlaybackFxScratch",16);if(!(scratch instanceof Uint8Array)||scratch.length!==16)fail("exact16-byte FX scratch");fxStack=heap.registerStackStorage(scratch);convertedFX=createNativeHeapRecordViews(heap,fxStack).record(0,16);}

      const convert = () => {
        const loop = Number(byte(sourceFX.flag14, "FX.flag14") !== 0);
        const frequency = signed(sourceFX.field10, "FX.field10");
        const pan = signed(sourceFX.fieldc, "FX.fieldc");
        const volume = signed(sourceFX.field8, "FX.field8");
        convertedFX.field0 = Math.imul((volume - 100) | 0, 100);
        convertedFX.field4 = Math.trunc(Math.imul(Math.imul(pan, pan), pan) / 100) | 0;
        convertedFX.field8 = Math.imul(frequency, 10);
        // 0 keeps the recording's rate; every Pig and Bunny row recording is 22,050 Hz.
        if (pigBunny && pigBunny.pitch !== 1) convertedFX.field8 = Math.round((frequency === 0 ? 22050 : frequency * 10) * pigBunny.pitch);
        convertedFX.flagc = loop;
      };
      convert();
      copy(handle, call("playCachedSound", mixer, name, convertedFX, owner));
      if (byte(call("isSoundHandleValid", handle), "sound handle validity")) return finish();
      const memory = record(state.field24, "field24 memory");
      const error = signed(call("loadSoundFile", memory, name, "rb", 4, false), "file error");
      if (error !== 0) {
        const value = name.value;
        if (typeof value !== "string" || /[^\x00-\xff]/.test(value)) fail("requires byte-string sound name");
        throw new NativeSoundPlaybackError(
          error === 6 || error === 14 ? "sound-file-not-found" : "unknown-sound-file-error",
          { error, name, filename: value.split("\0", 1)[0], line: error === 6 || error === 14 ? 0xf7 : 0xf9 });
      }
      convert();
      const lockMemory = record(state.field24, "field24 memory");
      const size = unsigned(lockMemory.field8, "memory.field8");
      const data = call("lockSoundMemory", lockMemory, false, false);
      if (data === undefined) fail("requires locked sound data");
      copy(handle, call("cacheAndPlaySound", record(state.field28, "field28 mixer"),
        name, data, size, convertedFX, owner));
      call("unlockSoundMemory", record(state.field24, "field24 memory"));
    } catch (error) {
      if (error instanceof NativeSoundNameError) {
        call("reportSoundPlaybackError", "sound-name-error", { message: error.message });
      } else if (error instanceof NativeSoundPlaybackError) {
        call("reportSoundPlaybackError", error.code, error.detail);
      } else {
        if(fxStack&&Number.isInteger(error?.nativeCode)){heap.releaseStackStorage(fxStack);fxStack=null;}
        throw error;
      }
      handle[2] &= ~255;
    }
    return finish();
  }
  return { play };
}
