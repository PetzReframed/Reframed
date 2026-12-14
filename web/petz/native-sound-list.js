import { createNativeRawMemory } from "./native-raw-memory.js";
import { createNativeMemoryLoading } from "./native-memory-loading.js";
import { createNativeMemoryLines } from "./native-memory-lines.js";
import { NativeSoundNameError } from "./native-sound-names.js";

// XSound::LoadSoundList48bd50..48c03a. Owns the published XMemory at+20;
// caller48ba90 deletes it on Exceptf. Ordinary boundary failures keep their
// completed stores and locks. Construction native exceptions free only the
// unpublished raw allocation. Source names/resources are ANSI byte strings.
// Reuses shared raw memory/library/resource services. Optional actor-first
// loadNativeSoundListMemory overrides441ce0 for foreign XMemory subclasses.
const fail = name => { throw new Error(`Native sound list requires ${name}.`); };
const nil = value => value === null || value === 0;
const record = value => { if (!value || typeof value !== "object" || Array.isArray(value)) fail("live record"); return value; };
const signed = value => { if (!Number.isInteger(value) || value < -2147483648 || value > 2147483647) fail("signed DWORD"); return value; };
const native = (line, message) => {
  const error = new NativeSoundNameError(message); error.sourceLine = line; error.sourceAddress = 0x6440f0; throw error;
};
const string = bytes => {
  if (!(bytes instanceof Uint8Array)) fail("ANSI byte backing");
  const end = bytes.indexOf(0); if (end < 0) fail("NUL-terminated bytes");
  return String.fromCharCode(...bytes.subarray(0, end));
};
export function createNativeSoundList(actor, world) {
  const memory = createNativeRawMemory(world), lines = createNativeMemoryLines();
  const state = () => record(actor?.execution);
  const call = (name, ...args) => {
    if (typeof world?.[name] !== "function") fail(name);
    const result = world[name].call(world, ...args);
    if (result && typeof result.then === "function") fail(`synchronous ${name}`);
    return result;
  };
  const prefix = (receiver, text) => {
    if (receiver.field2c instanceof Uint8Array) {
      for (let i = 0; i <= text.length; i++) {
        if (i >= receiver.field2c.length) fail("allocated sound prefix bytes");
        receiver.field2c[i] = i === text.length ? 0 : text.charCodeAt(i);
      }
    } else receiver.field2c = text;
  };
  function load(name, receiver = state()) {
    receiver.field1c = 0; prefix(receiver, "");
    const allocation = call("allocateNativePetConstruction", 0x20);
    let constructed = allocation;
    if (!nil(allocation)) {
      try { constructed = memory.construct(record(allocation), receiver.field4); }
      catch (error) {
        if (Number.isInteger(error?.nativeCode) || error instanceof NativeSoundNameError) call("freeNativePetConstruction", allocation);
        throw error;
      }
    }
    receiver.field20 = constructed;
    if (nil(constructed)) native(0x9b, "SoundList XMemory object failed to construct itself.");
    const list = world.nativePetSounds?.list?.(name);
    if (list) {
      memory.allocate(constructed, list.length, 4);
      const destination = memory.lock(constructed, 0, 0);
      try { new Uint8Array(destination.buffer, destination.byteOffset, list.length).set(list); }
      finally { memory.unlock(constructed); }
    } else {
      const result = world?.loadNativeSoundListMemory === undefined
        ? createNativeMemoryLoading(world).load(constructed, name, "rt", 4, 0)
        : call("loadNativeSoundListMemory", actor, constructed, name, "rt", 4, 0);
      if (signed(result) !== 0) native(0x9f, "Unable to load sound list.");
    }
    memory.lock(receiver.field20, 0, 0);
    const buffer = new Uint8Array(260), expected = "Sounds root path=";
    lines.read(receiver.field20, buffer, 260);
    const header = string(buffer);
    if (!header.startsWith(expected)) {
      memory.unlock(receiver.field20); prefix(receiver, "");
      native(0xaa, `Unable to parse sound list; expected ${expected}, received ${header}`);
    }
    prefix(receiver, "\\");
    const text = "\\" + header.slice(header.indexOf("=") + 1);
    prefix(receiver, text);
    const newline = text.indexOf("\n");
    if (newline < 0) fail("header newline pointer");
    prefix(receiver, text.slice(0, newline));
    if (record(call("getShlGlobals")).flag18) {
      const current = receiver.field2c instanceof Uint8Array ? string(receiver.field2c) : receiver.field2c;
      const reverse = value => value.split("").reverse().join("");
      prefix(receiver, reverse(current));
      prefix(receiver, reverse(current) + reverse("\\..\\AlpoSounds"));
      prefix(receiver, "\\..\\AlpoSounds" + current);
    }
    let line = lines.read(receiver.field20, buffer, 260);
    while (line !== null && buffer[0] !== 10) {
      const count = (signed(receiver.field1c) + 1) | 0, nextMemory = receiver.field20;
      receiver.field1c = count;
      line = lines.read(nextMemory, buffer, 260);
    }
    lines.rewind(receiver.field20); memory.unlock(receiver.field20);
  }
  return { load };
}
