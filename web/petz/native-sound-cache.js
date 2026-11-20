import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {nativeSoundCacheStorage} from './native-sound-cache-storage.js';
// Original Petz 5.exe bodies, including the terminal RET, excluding alignment:
// 0042f520: 548 bytes, SHA-256 54a242d1b2613806f47cf7105411d4fded069e93449732d0736a17e93099e847.
// 0042eb80:  79 bytes, SHA-256 912b299c2e079e49dd8b251d52e4a59dcb82ac25cf2facccc04e7f22817a0c8b.
// Pins: 42f53e=8b450c (name, after hidden result pointer); 42f619=8b3d90b36500;
// 42f698=c686f0b4650000; 42f741=c21000; 42ebc6=c6410800.
//
// getSoundCache(actor) exposes shared {count, slots}. count is unsigned.
// Slots start at 0065b3a0, stride 15c: field0 is a NUL-terminated byte-string
// (an implicit trailing NUL is allowed); field120 is a buffer or explicit null;
// field124/field128/field12c are signed volume/pan/frequency; field134 is age.
// handle is the ONLY backing for the five signed DWORDs at 138..148:
// [slotID, generation, rawWord140, owner, identity]. rawWord140's low byte is
// validity; its other bytes are preserved, not a second flag140 property.
// field14c is the signed busy DWORD; flag150 is a byte cleared after Play.
// The all-zero miss handle canonicalizes the native default handle's
// unspecified three padding bytes; cache-hit padding is copied losslessly.
export function createNativeSoundCache(actor, world) {
  const fail = name => { throw new Error(`Native sound cache requires ${name}.`); };
  const call = (name, ...args) => {
    if(world?.[name]===undefined&&nativeRuntimeMemoryFor(actor)){
      const globals=()=>{if(typeof world.getNativeSoundMixerGlobals!=="function")fail("getNativeSoundMixerGlobals");return world.getNativeSoundMixerGlobals();};
      if(name==="getSoundCache")return nativeSoundCacheStorage(globals());
      if(name==="enterSoundCache"||name==="leaveSoundCache"){
        const service=name==="enterSoundCache"?"enterCriticalSection":"leaveCriticalSection";
        if(typeof world[service]!=="function")fail(service);return world[service](globals().field662070);
      }
      if(name==="playSoundBuffer"){
        if(typeof world.invokeNativeSoundBuffer!=="function")fail("invokeNativeSoundBuffer");
        const [buffer,...rest]=args;return world.invokeNativeSoundBuffer(buffer,buffer.field0,0x30,...rest);
      }
    }
    if (typeof world?.[name] !== "function") fail(name);
    return world[name](actor, ...args);
  };
  const signed = (value, name) => {
    if (!Number.isInteger(value) || value < -2147483648 || value > 2147483647) fail(`signed ${name}`);
    return value;
  };
  const handleArray = handle => {
    if (!Array.isArray(handle) || handle.length !== 5) fail("a five-DWORD handle");
    return handle;
  };
  const word = (handle, index) => signed(handleArray(handle)[index], `handle[${index}]`);
  const cacheState = () => {
    const cache = call("getSoundCache");
    if (!cache || !Array.isArray(cache.slots)) fail("shared cache slots");
    return cache;
  };
  const count = cache => {
    const value = cache.count;
    if (!Number.isInteger(value) || value < 0 || value > 4294967295) fail("unsigned cache count");
    return value;
  };
  const slotAt = (cache, index) => {
    const slot = cache.slots[index];
    if (!slot || typeof slot !== "object") fail(`cache slot ${index}`);
    return slot;
  };
  const byteAt = (value, index) => {
    if (typeof value !== "string") fail("a byte-string name");
    const byte = index < value.length ? value.charCodeAt(index) : 0;
    if (byte > 255) fail("a byte-string name");
    return byte;
  };
  // The shared source name stays live per byte. The cache slot's name is read
  // once, at the first byte: its getter rebuilt the whole string from the
  // slot's heap bytes on every read, and only the source read runs in between.
  const sameName = (name, slot) => {
    let cached;
    for (let index = 0; ; index += 1) {
      // Native strcmp reads the shared source byte before the cache byte.
      const byte = byteAt(name.value, index);
      if (index === 0) cached = slot.field0;
      if (byte !== byteAt(cached, index)) return false;
      if (byte === 0) return true;
    }
  };
  function playCachedSound(mixer, name, fx, owner) {
    const result = [0, 0, 0, 0, 0];
    // ECX/mixer is unused in this static-cache path. A null char pointer skips
    // the lock and all cache/FX observations, unlike an empty C string.
    if (name === null) return result;
    if (!name || typeof name !== "object") fail("a shared name reference or null");
    call("enterSoundCache");
    const cache = cacheState();
    let selected = -1;
    if (count(cache) !== 0) {
      for (let index = 0; ; index += 1) {
        const slot = slotAt(cache, index);
        if (signed(owner, "owner") === word(slot.handle, 3)
          && signed(slot.field124, "slot.field124") === signed(fx?.field0, "fx.field0")
          && signed(slot.field128, "slot.field128") === signed(fx?.field4, "fx.field4")
          && signed(slot.field12c, "slot.field12c") === signed(fx?.field8, "fx.field8")
          && signed(slot.field14c, "slot.field14c") === 0
          && sameName(name, slot)) {
          selected = index | 0;
          break;
        }
        if (index + 1 >= count(cache)) break;
      }
    }
    if (selected >= 0) {
      // Reload AFTER the scan, then hold this bound throughout the age pass.
      const ageCount = count(cache);
      for (let index = 0; index < ageCount; index += 1) {
        const slot = slotAt(cache, index);
        const age = signed(slot.field134, "slot.field134");
        if (age !== -1) slot.field134 = (age + 1) | 0;
      }
      const slot = slotAt(cache, selected);
      const buffer = slot.field120;
      if (buffer === undefined) fail("slot.field120 buffer or null");
      let hresult = -2147467259; // E_FAIL, including a null buffer.
      if (buffer !== null && buffer !== 0) {
        slot.field134 = 0;
        const loop = fx?.flagc;
        if (!Number.isInteger(loop) || loop < 0 || loop > 255) fail("fx.flagc byte");
        if(world.routeNativeSoundBuffer!==undefined){
          if(typeof world.routeNativeSoundBuffer!=='function')fail('routeNativeSoundBuffer');
          const routed=world.routeNativeSoundBuffer(buffer,{mixer,name:slot.field0,owner});
          if(routed?.then)fail('synchronous routeNativeSoundBuffer');
        }
        hresult = signed(call("playSoundBuffer", buffer, 0, 0, loop), "playSoundBuffer HRESULT");
      }
      slotAt(cache, selected).flag150 = 0;
      if (hresult !== 0) {
        call("reportSoundError", hresult);
        // SEH 005d8aa8 catches Exceptf at 0042f6e8 and resumes at 0042f717.
        // Both unwind-map entries have no cleanup. Only the native HRESULT
        // failure is handled here; unrelated JS callback errors do not unlock.
      } else {
        for (let index = 0; index < 5; index += 1) result[index] = word(slotAt(cache, selected).handle, index);
      }
    }
    call("leaveSoundCache");
    return result;
  }
  function isValid(handle) {
    if ((word(handle, 2) & 255) !== 0) {
      const index = word(handle, 0);
      const slot = slotAt(cacheState(), index);
      if (word(slot.handle, 0) !== index
        || word(slot.handle, 1) !== word(handle, 1)
        || word(slot.handle, 4) !== word(handle, 4)
        || (word(slot.handle, 2) & 255) === 0) {
        handle[2] = word(handle, 2) & -256;
      }
    }
    // Native returns the original byte, not a normalized 0/1.
    return word(handle, 2) & 255;
  }
  return { playCachedSound, isValid };
}
