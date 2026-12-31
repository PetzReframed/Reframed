import { createNativeTextureBitmap, createNativeTextureBitmapStorage } from './native-texture-bitmap.js';
import { createNativeRawMemory } from './native-raw-memory.js';
import { createNativeMemoryLoading } from './native-memory-loading.js';
import { createNativeMemoryDestruction } from './native-memory-destruction.js';
import { createNativeAlpoInitialization } from './native-alpo-initialization.js';
import { createNativeStackDestruction } from './native-stack-destruction.js';
import { createNativeHeapRecordViews } from './native-actor-storage.js';
import { nativeRuntimeMemoryFor } from '../shared/native-runtime-memory.js';
import { createNativeSpriteLoading } from './native-sprite-loading.js';
import { restoredRoomInventory } from './native-restored-room-inventory.js';

// Filmstrip434c40, shared SPR parse4346d0 and process registry4345d0/4d6840.
// Stock cache keys are exact case-sensitive ANSI paths, independent of libraries.
// Successful entries own copied Sprite data; XMemory is unlocked and destroyed.
// The registry is process global662120: it is published as a non-enumerable
// property, so wrappers of the initialized world (each breed module's
// registerStartupProvider Proxy, Object.create adapters) reach the same cache.
const processCache = Symbol('Filmstrip process cache662120');
const lookupIndex = Symbol('Filmstrip process cache index');
function terminatedAsciiKey(bytes) {
  let out = '';
  for (let i = 0; i < bytes.length && bytes[i] !== 0; i++) out += String.fromCharCode(bytes[i]);
  return out;
}
function exactTerminatedMatch(name, previous) {
  let at = 0;
  while (at < name.length && at < previous.length && name[at] === previous[at]) {
    if (name[at] === 0) break;
    at++;
  }
  return at < name.length && at < previous.length && name[at] === 0 && previous[at] === 0;
}
function syncFilmstripIndex(cache) {
  let state = cache[lookupIndex];
  if (!state) {
    state = { count: 0, first: null, byKey: new Map(), byItem: new WeakMap() };
    Object.defineProperty(cache, lookupIndex, { value: state });
  }
  const total = cache.field4 | 0, first = total > 0 ? cache.field0?.[0] ?? null : null;
  if (total < state.count || (state.count > 0 && first !== state.first)) {
    state.count = 0; state.first = null; state.byKey.clear(); state.byItem = new WeakMap();
  }
  for (let i = state.count; i < total; i++) {
    const entry = cache.field0?.[i];
    if (!nil(entry) && entry.name instanceof Uint8Array) {
      const key = terminatedAsciiKey(entry.name), owner = itemFilms.get(entry);
      if (owner) {
        let map = state.byItem.get(owner);
        if (!map) { map = new Map(); state.byItem.set(owner, map); }
        let list = map.get(key);
        if (!list) { list = []; map.set(key, list); }
        list.push(i);
      } else {
        let list = state.byKey.get(key);
        if (!list) { list = []; state.byKey.set(key, list); }
        list.push(i);
      }
    }
  }
  state.count = total; state.first = first;
  return state;
}
// The two editions intentionally supply different bytes at the same native
// room and Adoption Center paths. Both live owners retain their own sprites.
const restoredRoomFilms = new WeakSet();
// A new toy or garment retains its template's SPR filenames. Its own frames
// must stay separate even if the stock item is already on the same shelf.
const itemFilms = new WeakMap();
const roomSpriteFiles = new Set(Object.values(restoredRoomInventory).flatMap(room =>
  Object.keys(room.props).filter(key => key.startsWith('SPR:')).map(key => key.slice(4) + '.SPR')));
const pathDecoder = new TextDecoder('windows-1252');
const nil = value => value === null || value === 0;
const fail = name => { throw new Error(`Native filmstrip loading requires ${name}.`); };
function call(world, name, ...args) {
  if (typeof world[name] !== 'function') fail(name);
  const value = world[name].call(world, ...args);
  if (value?.then) fail(`synchronous ${name}`);
  return value;
}
function heap(value) {
  const memory = nativeRuntimeMemoryFor(value);
  if (!memory) fail('shared heap backing');
  memory.bytes(value); return memory;
}
function vector(memory, raw, offset) {
  const views = createNativeHeapRecordViews(memory, raw);
  views.pointers.add(offset);
  return views.record(offset, 12);
}
function allocate(world, size) {
  const raw = call(world, 'allocateNativePetConstruction', Math.max(size >>> 0, 1));
  if (nil(raw)) { call(world, 'reportNativeFilmstripAllocationFailure', size >>> 0); fail('non-returning PetzNew failure'); }
  heap(raw).bytes(raw).fill(0); return raw;
}
function pointers(value) {
  if (nil(value)) return null;
  const memory = heap(value); return memory.pointerWords(value, 0, Math.floor(memory.bytes(value).length / 4));
}
function reserve(world, vector, required) {
  if (required <= vector.field8) return;
  const capacity = Math.max(1, (vector.field8 * 2) | 0, required), previous = vector.field0;
  vector.field8 = capacity;
  const raw = allocate(world, Math.imul(capacity, 4));
  const count = vector.field4;
  vector.field0 = pointers(raw);
  for (let i = 0; i < count; i++) vector.field0[i] = null;
  const copyCount = vector.field4, destination = vector.field0;
  for (let i = 0; i < copyCount; i++) destination[i] = previous[i];
  if (!nil(previous)) call(world, 'freeNativePetConstruction', previous);
}
function append(world, vector, value) {
  reserve(world, vector, (vector.field4 + 1) | 0);
  const index = vector.field4, entries = vector.field0;
  vector.field4 = (index + 1) | 0; entries[index] = null; entries[index] = value;
}
export function initializeNativeFilmstripCache(world, memory) {
  if (world[processCache] !== undefined) fail('one process cache initialization');
  const raw = memory.registerStaticStorage(new Uint8Array(12));
  const cache = vector(memory, raw, 0);
  cache.field0 = null; cache.field4 = 0; cache.field8 = 0;
  cache.field0 = pointers(allocate(world, 0));
  for (const [name, field] of [['global662120', 'field0'], ['global662124', 'field4'], ['global662128', 'field8']]) {
    if (Object.hasOwn(world, name)) fail(`unclaimed ${name}`);
    Object.defineProperty(world, name, { enumerable: true, get: () => cache[field], set: value => { cache[field] = value; } });
  }
  Object.defineProperty(world, processCache, { value: cache }); return cache;
}
export function getNativeFilmstripCache(world) {
  const cache = world[processCache]; if (!cache) fail('explicit process cache initialization'); return cache;
}
function ansi(value) {
  if (typeof value === 'string') {
    const text = value.split('\0')[0];
    if ([...text].some(c => c.charCodeAt(0) > 255)) fail('ANSI path');
    return Uint8Array.from([...text].map(c => c.charCodeAt(0)).concat(0));
  }
  if (!(value instanceof Uint8Array)) fail('ANSI path bytes');
  const end = value.indexOf(0); if (end < 0) fail('terminated ANSI path');
  return value.subarray(0, end + 1);
}
const filmstripLoadingCache = new WeakMap();
export function createNativeFilmstripLoading(world) {
  const cacheable = world && (typeof world === 'object' || typeof world === 'function');
  if (cacheable) { const cached = filmstripLoadingCache.get(world); if (cached !== undefined) return cached; }
  const rawMemory = createNativeRawMemory(world), loading = createNativeMemoryLoading(world);
  const destruction = createNativeMemoryDestruction(world), sprites = createNativeSpriteLoading(world);
  const stacks = createNativeAlpoInitialization(null, { allocateNativePetConstruction: size => allocate(world, size) });
  let textureBitmap, stackDestruction;
  function construct(raw, library) { return (textureBitmap ??= createNativeTextureBitmap(world)).construct(raw, library); }
  function usesRestoredRoomSprite(name, library) {
    if (!world.restoredRoomSet && !world.restoredFamilyRoom) return false;
    const path = pathDecoder.decode(name.subarray(0, -1));
    if (!roomSpriteFiles.has(path.slice(path.lastIndexOf('\\') + 1).toUpperCase())) return false;
    // Room code also passes bare names (e.g. Band_X1.spr). Resolve the
    // resource through the same library order as XMemory so a breed or toy
    // with the same filename continues to share its original frames.
    const modules = nil(library) ? null : call(world, 'getRawMemoryLibraryHandles', library);
    const resource = {value: null};
    loading.findResource(name, {}, resource, modules);
    return typeof resource.value?.restored === 'string' && resource.value.restored.startsWith('Petz 4 ');
  }
  function shared(raw) {
    const memory = heap(raw), views = createNativeHeapRecordViews(memory, raw);
    views.pointers.add(0x84);
    const value = views.record(0, 0x90, { unsigned: [0x88] });
    Object.defineProperty(value, 'name', { value: memory.bytes(raw, 4, 0x80) });
    Object.defineProperty(value, 'vector', { value: vector(memory, raw, 0x84) });
    return value;
  }
  function parse(receiver, bytes) {
    if (nil(bytes)) return false;
    if (!(bytes instanceof Uint8Array)) fail('locked SPR bytes');
    const data = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    const count = data.getUint32(0, true), base = (4 + Math.imul(count, 4)) >>> 0;
    let cumulative = 0;
    for (let i = 0; i < count; i++) {
      const offset = base + data.getUint32(4 + i * 4, true);
      const raw = allocate(world, 0x28);
      let sprite = null;
      if (!nil(raw)) {
        try { sprite = sprites.construct(raw); }
        catch (error) { if (Number.isInteger(error?.nativeCode)) call(world, 'freeNativePetConstruction', raw); throw error; }
      }
      if (offset > bytes.length) fail('reached SPR Sprite pointer');
      sprites.load(sprite, bytes.subarray(offset));
      sprite.field14 = cumulative;
      append(world, receiver.vector, sprite);
      cumulative = (cumulative + sprite.field1c) | 0;
    }
    return true;
  }
  function destroyShared(receiver) {
    for (let i = 0; i < receiver.field88; i++) {
      const sprite = receiver.field84[i];
      if (!nil(sprite)) { sprites.destroy(sprite); call(world, 'freeNativePetConstruction', sprite); }
    }
    receiver.field88 = 0;
    const array = receiver.field84;
    if (!nil(array)) { call(world, 'freeNativePetConstruction', array); receiver.field84 = null; }
    call(world, 'freeNativePetConstruction', receiver);
  }
  function load(raw, path) {
    const strip = createNativeTextureBitmapStorage(raw);
    if (strip.field110 !== 0) return true;
    const memory = heap(raw), scratch = call(world, 'getNativeFilmstripStackBytes', 0x20);
    const stack = memory.registerStackStorage(scratch);
    let temporary, destroying = false;
    try {
      temporary = rawMemory.construct(stack, strip.field4);
      const finish = value => {
        destroying = true; destruction.destroy(temporary); memory.releaseStackStorage(stack); return value;
      };
      if (nil(path)) return finish(false);
      const name = ansi(path), cache = getNativeFilmstripCache(world);
      const restoredFilm = usesRestoredRoomSprite(name, strip.field4);
      const first = nil(strip.field4) ? null : world.getRawMemoryLibraryHandles?.(strip.field4)?.[0];
      // Existing sprites can keep the previous artwork alive when a
      // personal appearance is installed or removed under the same path.
      const item = first?.importedItem || world.nativeAssetTrial && first?.container?.startsWith('Toyz/') ? first : world.localItemFilms?.get(first?.container);
      const indexed = syncFilmstripIndex(cache), queryKey = terminatedAsciiKey(name);
      const candidates = (item ? indexed.byItem.get(item)?.get(queryKey) : indexed.byKey.get(queryKey)) ?? [];
      let index = cache.field4;
      for (let c = 0; c < candidates.length; c++) {
        const candidate = candidates[c], entry = cache.field0[candidate];
        if (!entry || restoredRoomFilms.has(entry) !== restoredFilm || itemFilms.get(entry) !== item) continue;
        if (exactTerminatedMatch(name, entry.name)) { index = candidate; break; }
      }
      if (index === cache.field4) {
        if (loading.load(temporary, path, 'rb', 0, true) !== 0) return finish(false);
        const bytes = rawMemory.lock(temporary, 0, 0);
        const allocation = allocate(world, 0x90);
        let entry = null;
        if (!nil(allocation)) {
          entry = shared(allocation);
          entry.field84 = null; entry.field88 = 0; entry.field8c = 0;
          entry.field84 = pointers(allocate(world, 0)); entry.field0 = 0; entry.name[0] = 0;
        }
        strip.field148 = entry;
        // Native strcpy can overwrite the following vector fields. Preserve
        // every reached write within this object before a host bounds failure.
        const target = heap(entry).bytes(entry), targetData = new DataView(target.buffer, target.byteOffset, target.length);
        for (let at = 0; at < name.length; at++) targetData.setUint8(4 + at, name[at]);
        if (!parse(entry, bytes)) { destroyShared(entry); strip.field148 = null; return finish(false); }
        rawMemory.unlock(temporary);
        append(world, cache, strip.field148);
        const published = strip.field148; published.field0 = (published.field0 + 1) | 0;
        if (restoredFilm) restoredRoomFilms.add(published);
        if (item) itemFilms.set(published, item);
      } else {
        if (cache.field0[index].field0 === 0) {
          if (loading.load(temporary, path, 'rb', 0, true) !== 0) return finish(false);
          const bytes = rawMemory.lock(temporary, 0, 0);
          if (!parse(cache.field0[index], bytes)) return finish(false);
          rawMemory.unlock(temporary);
        }
        const entry = cache.field0[index]; strip.field148 = entry; entry.field0 = (entry.field0 + 1) | 0;
      }
      if (!nil(strip.field114)) { (stackDestruction ??= createNativeStackDestruction(world)).deleteStack(strip.field114, 1); strip.field114 = null; }
      const allocated = allocate(world, 0xa4);
      let auxiliary = null;
      if (!nil(allocated)) {
        try { auxiliary = stacks.constructStack(allocated); }
        catch (error) { if (Number.isInteger(error?.nativeCode)) call(world, 'freeNativePetConstruction', allocated); throw error; }
      }
      strip.field114 = auxiliary; stacks.initStack(auxiliary, 0x100);
      strip.fieldc = 1; strip.field110 = 1;
      return finish(true);
    } catch (error) {
      if (Number.isInteger(error?.nativeCode)) {
        try { if (temporary && !destroying) destruction.destroy(temporary); }
        finally { memory.releaseStackStorage(stack); }
      }
      throw error;
    }
  }
  const api = { construct, load, parse, hostServices: { constructNativePetz5Filmstrip: construct, loadNativePetz5Filmstrip: load } };
  if (cacheable) filmstripLoadingCache.set(world, api);
  return api;
}
