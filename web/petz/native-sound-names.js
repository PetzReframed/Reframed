import { createNativeRawMemory } from "./native-raw-memory.js";
import { createNativeMemoryLines } from "./native-memory-lines.js";

// Read-only Petz 5.exe SHA256:
// 908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab.
// XSound::GetSoundName 0048c950..0048cb3b, 492 bytes, SHA256:
// b355aa3a04695080de08548159d62c1cefb68750a3ceef2727224f5773116b9c.
// Pins: 48c950=81ec04050000 (uninitialized stack allocation);
// 48c9ae=7243 (unsigned id<count); 48ca11=e87a4b0000,
// 48ca2c=e85f4b0000 (ignored fgets results); 48ca85=8b4e20
// (fresh memory before unlock); 48ca90=8d7e2c (prefix AFTER unlock).
// 48cab9=bfa4b56300: static 0063b5a4=5c00, literal backslash.
// 48cb2d=b8688c6600: shared buffer ADDRESS 00668c68, not a pointer load.
// That address lies in zero-filled virtual data; its capacity is not established.
//
// execution is the XSound base: field1c=u32 count, field20=opaque memory
// pointer (null/0 absent), field2c=C byte-string prefix. JS string ends imply
// NUL; explicit NUL ends the reached byte domain. No Unicode encoding/trim.
// World overrides are synchronous, actor-first, with world as receiver:
// rewindSoundList(a,m); lockSoundList(a,m,false,false);
// readSoundListLine(a,m,mutableBuffer,260); unlockSoundList(a,m);
// getSoundNameBuffer(a)->world-owned shared mutable {value:byteString}.
// Undefined cursor/lock overrides use actual XMemory lines and raw memory.
// Numeric memory tokens require shared resolveRawMemoryPointer(token).
// Reads share one initially uninitialized {value:undefined}; callback return
// values are ignored. Actual XMemory::fgets clears byte zero at 0049159e,
// even at EOF, but that behavior belongs to the callback, not this wrapper.
// The 260-byte local permits 259 text bytes + NUL. Unsafe longer C strings
// are rejected, not allowed to overflow. No unsupported global size is imposed.
// Errors preserve mutations; notably empty-line failure does NOT unlock.
// All three native throws use ThrowInfo 005d8a08 -> CatchableTypeArray
// 005d8a00 -> CatchableType 005d89e0 -> TypeDescriptor 0063c3e0,
// whose name is .?AVExceptf@@. Only these native failures carry this type;
// projection and observation errors must not enter XSoundPlay's Exceptf catch.
export class NativeSoundNameError extends Error {}

// Reframed correction (engine/bugs/original/sound-list-rows-name-sounds-that-cannot-be-found.md). The Dachshund's
// sound list writes its six struggle rows with forward slashes (dh/sounds/dh_struggle01.wav); the Jack Russell's list
// copies them and has a time typed into the file name of one bark. The original cuts a name at its last backslash only
// (GetFilenameWOExtension 490320), asks for the whole path and plays nothing. Here a forward slash separates as a
// backslash does, and that bark is named as its recording (PS_BARKHAPPY05 in Dogz 5 Snd.dll), so the Dachshund plays
// the struggle recordings its breed file holds. Only the part before an explicit NUL is read and changed.
const TYPED_TIME_BARK = "ps_b5:53 PM 7/23/2002arkhappy05";
// Only these adult rows name absent recordings. The first two breeds have
// spelling errors. Honey Bear and Scottish Fold reuse their own nearby calls.
// See engine/bugs/original/missing-cat-sounds.md.
const CAT_RECORDINGS = new Map([
  ["dl_pick01", "dl_pick1"], ["dl_pick02", "dl_pick2"], ["dl_pick03", "dl_pick3"],
  ["em_anggry07", "em_angry07"],
  ["hb_tbgrunt0", "hb_tbGRUNT2"], ["hb_tbgrunt1", "hb_tbGRUNT3"],
  ["sf_meow10", "sf_meowl0"], ["sf_meowp0", "sf_meowl0"], ["sf_meowp1", "sf_meowl2"],
  ["sf_meowp2", "sf_meowl3"], ["sf_meowp5", "sf_meowl4"], ["sf_meowp6", "sf_meowl5"],
  ["sf_meowp8", "sf_meowl0"], ["sf_meowp9", "sf_meowl2"],
]);
export function nativeCorrectedSoundName(value) {
  if (typeof value !== "string") return value;
  const end = value.indexOf("\0"), head = end < 0 ? value : value.slice(0, end);
  let corrected = head.replace(TYPED_TIME_BARK, "ps_barkhappy05").replaceAll("/", "\\");
  const slash = corrected.lastIndexOf("\\"), file = corrected.slice(slash + 1).toLowerCase();
  const stem = file.endsWith(".wav") && file.slice(0, -4);
  const replacement = CAT_RECORDINGS.get(stem);
  if (replacement && corrected.toLowerCase().endsWith("\\" + stem.slice(0, 2) + "\\sounds\\" + file))
    corrected = corrected.slice(0, slash + 1) + replacement + corrected.slice(-4);
  return corrected === head ? value : corrected + (end < 0 ? "" : value.slice(end));
}

// The original purebred library omits two breeds named by the sound lists.
// Reuse the pinned stock modules, leaving local replacements and their order alone.
export function createNativeCatSoundFallback(breeds) {
  const stock = new Map();
  for (const {provider, custom} of breeds) {
    const module = provider.modules[0];
    if (!custom) stock.set(module.container, module);
  }
  return (modules, path) => {
    const folder = path.toLowerCase().split("\\").slice(-3, -1).join("\\");
    for (const module of modules) {
      if (!module) break;
      if (folder === "rb\\sounds" && module === stock.get("Catz/Desert Lynx.cat"))
        return stock.get("Catz/Russian Blue.cat");
      if (folder === "bw\\sounds" && module === stock.get("Catz/Japanese Bobtail.cat"))
        return stock.get("Catz/B+W Shorthair.cat");
    }
    return null;
  };
}

export function createNativeSoundNames(actor, world) {
  const raw = createNativeRawMemory(world), lines = createNativeMemoryLines();
  const fail = message => { throw new Error(`Native sound names ${message}.`); };
  const nativeFail = message => { throw new NativeSoundNameError(`Native sound names ${message}.`); };
  const object = (value, name) => {
    if (!value || typeof value !== "object" || Array.isArray(value)) fail(`requires ${name}`);
    return value;
  };
  const state = () => object(actor?.execution, "actor.execution");
  const uint = (value, name) => {
    if (!Number.isInteger(value) || value < 0 || value > 0xffffffff) fail(`requires unsigned ${name}`);
    return value;
  };
  const memory = receiver => {
    const value = receiver.field20;
    if (value === null || value === 0) return value;
    if (typeof value === "number") return uint(value, "field20 pointer");
    return object(value, "field20 pointer");
  };
  const call = (name, ...args) => {
    if (typeof world?.[name] !== "function") fail(`requires ${name}`);
    const result = world[name](actor, ...args);
    if (result && typeof result.then === "function") fail(`requires synchronous ${name}`);
    return result;
  };
  const resolve = value => typeof value === "number" ? (() => {
    if (typeof world?.resolveRawMemoryPointer !== "function") fail("requires resolveRawMemoryPointer");
    const memory = world.resolveRawMemoryPointer(value);
    if (memory && typeof memory.then === "function") fail("requires synchronous resolveRawMemoryPointer");
    return object(memory, "resolved memory");
  })() : object(value, "live XMemory");
  const use = (name, body, ...args) => world?.[name] === undefined ? body(...args) : call(name, ...args);
  const cString = (value, name, capacity) => {
    if (typeof value !== "string") fail(`requires initialized ${name} byte-string`);
    const nul = value.indexOf("\0");
    const text = nul < 0 ? value : value.slice(0, nul);
    for (let i = 0; i < text.length; i++) {
      if (text.charCodeAt(i) > 0xff) fail(`requires ${name} byte-string`);
    }
    if (capacity !== undefined && text.length >= capacity) fail(`${name} exceeds ${capacity}-byte projection buffer`);
    return text;
  };
  function getSoundName(soundId) {
    const receiver = state(), initialMemory = memory(receiver);
    if (initialMemory === null || initialMemory === 0) nativeFail("Sound list not initialized?!");
    const count = uint(receiver.field1c, "field1c");
    const id = uint(soundId, "soundId");
    if (id >= count) nativeFail(`Bad sound number?!: ${id | 0} (${count | 0} nsounds)`);
    use("rewindSoundList", value => lines.rewind(resolve(value)), initialMemory);
    use("lockSoundList", value => raw.lock(resolve(value), 0, 0), memory(receiver), false, false);
    const buffer = { value: undefined };
    const backing = new Uint8Array(260);
    // Speed pass: until a readSoundListLine override has been handed buffer,
    // buffer.value is seen only after the reads, so the byte-string of the
    // actual fgets bytes is made once, from the last read, not per line.
    let pending = false, exposed = false;
    const settle = () => {
      if (!pending) return;
      const end = backing.indexOf(0);
      buffer.value = String.fromCharCode(...backing.subarray(0, end < 0 ? backing.length : end));
      pending = false;
    };
    const read = () => {
      const value = memory(receiver);
      if (world?.readSoundListLine !== undefined) { settle(); exposed = true; call("readSoundListLine", value, buffer, 260); return; }
      lines.read(resolve(value), backing, 260);
      pending = true;
      if (exposed) settle();
    };
    read();
    for (let remaining = id + 1; remaining !== 0; remaining--) {
      read();
    }
    settle();
    if (cString(buffer.value, "line buffer", 260).length === 0) nativeFail("szBuffer is zero length");
    use("unlockSoundList", value => raw.unlock(resolve(value)), memory(receiver));
    const prefixBytes = receiver.field2c;
    if (prefixBytes instanceof Uint8Array && prefixBytes.indexOf(0) < 0) fail("requires terminated sound prefix");
    const prefix = cString(prefixBytes instanceof Uint8Array ? String.fromCharCode(...prefixBytes.subarray(0, prefixBytes.indexOf(0))) : prefixBytes, "field2c");
    const shared = object(call("getSoundNameBuffer"), "shared sound-name buffer");
    shared.value = prefix;
    shared.value = cString(shared.value, "shared sound-name buffer") + "\\";
    const line = cString(buffer.value, "line buffer", 260);
    shared.value = cString(shared.value, "shared sound-name buffer") + line;
    const fullName = cString(shared.value, "shared sound-name buffer");
    const lf = fullName.indexOf("\n");
    // The Reframed correction above writes the buffer only for a name it changes.
    const name = lf >= 0 ? fullName.slice(0, lf) : fullName, corrected = nativeCorrectedSoundName(name);
    if (lf >= 0 || corrected !== name) shared.value = corrected;
    return shared;
  }
  return { getSoundName };
}
