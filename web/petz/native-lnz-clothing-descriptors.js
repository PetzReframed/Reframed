import { createNativeModuleLoading } from './native-module-loading.js';
import { createNativeResourceLibrary } from './native-resource-library.js';
import { createNativeLnzClothingResources } from './native-lnz-clothing-resources.js';
import { createNativeLnzSections } from './native-lnz-sections.js';
import { createNativeLnzClothingConstruction, createNativeLnzClothingRecordStorage,
  nativeLnzClothingPointerView, NATIVE_CLOTHING_VTABLES } from './native-lnz-clothing-construction.js';
import { createNativeLnzClothingFlat } from './native-lnz-clothing-flat.js';
import { createNativeLnzClothingAdded } from './native-lnz-clothing-added.js';

// Saved descriptor chain429e00 ->429d80 ->4259c0/426b30 ->426070.
// descriptors is the live caller record with .backing, or its byte prefix.
// Slots1..17 have stride0xc4: category DWORD, filename64, resource128.
// Slot0 and the container's512-byte mask are deliberately left untouched.
// Both section names may exist: the native second selection replaces/leaks
// the first temporary.426b30 returns only the first result and frees only its
// pointer vector, even if426070 produced additional owned records.
// All reached services use the existing synchronous module/resource ABI.
// Ordinary backing/service errors retain their prefix; nativeCode exceptions
// follow the actual constructor/catch/unwind boundaries, without rollback.
const fail = name => { throw new Error(`Native clothing descriptors require ${name}.`); };
const native = error => Number.isInteger(error?.nativeCode);
const nil = value => value === null || value === 0;
const signed = value => {
  if (!Number.isInteger(value) || value < -2147483648 || value > 2147483647) fail('signed DWORD');
  return value;
};
const pointer = value => { if (value === undefined || typeof value === 'boolean') fail('explicit native pointer'); return value; };
const encoded = text => new TextEncoder().encode(`${text}\0`);
const raw = value => {
  const bytes = value instanceof Uint8Array ? value : value?.backing;
  if (!(bytes instanceof Uint8Array)) fail('actual byte backing');
  return bytes;
};
function stringAt(backing, at) {
  const data = new DataView(backing.buffer, backing.byteOffset, backing.byteLength);
  data.getUint8(at);
  return backing.subarray(at);
}
function copyString(destination, source) {
  const from = raw(source), to = raw(destination);
  const nul = from.indexOf(0);
  if (nul < 0) fail('NUL-terminated native source string');
  const input = new DataView(from.buffer, from.byteOffset, from.byteLength), output = new DataView(to.buffer, to.byteOffset, to.byteLength);
  let at = 0;
  for (; at + 4 <= nul + 1; at += 4) output.setUint32(at, input.getUint32(at, true), true);
  for (; at <= nul; at++) output.setUint8(at, input.getUint8(at));
}
const recordOwners = new WeakMap();

export function createNativeLnzClothingDescriptors(world) {
  const modules = createNativeModuleLoading(world), libraries = createNativeResourceLibrary(world);
  const lifecycle = createNativeLnzClothingResources(world), sections = createNativeLnzSections(world);
  const clothing = createNativeLnzClothingConstruction(world);
  const call = (name, ...args) => {
    if (typeof world?.[name] !== 'function') fail(name);
    const value = world[name].call(world, ...args);
    if (value && typeof value.then === 'function') fail(`synchronous ${name}`);
    return value;
  };
  const nextLine = section => {
    const cursor = section.field17c, entry = pointer(cursor.field10);
    if (nil(entry)) return null;
    const index = signed(cursor.field14);
    if (index >= signed(entry.field8)) return null;
    if (!Array.isArray(entry.field4) || index < 0 || index >= entry.field4.length) fail('allocated section line pointer');
    const line = pointer(entry.field4[index]);
    if (nil(line) || raw(line)[0] === 0) return null;
    cursor.field14 = (index + 1) | 0;
    return line;
  };
  const flat = createNativeLnzClothingFlat(world, { nextLine, clothing });
  const added = createNativeLnzClothingAdded(world, { nextLine, clothing });
  const slots = (allocation, index) => {
    const view = nativeLnzClothingPointerView(allocation);
    if (!Array.isArray(view) || index < 0 || index >= view.length) fail('allocated native pointer slot backing');
    return view;
  };
  function release(vector) {
    const allocation = pointer(vector.field0);
    if (!nil(allocation)) { call('freeNativePetConstruction', allocation); vector.field0 = null; }
  }
  function destroyRecord(record) {
    if (nil(record)) return;
    const kind = record.field0 === NATIVE_CLOTHING_VTABLES.flat ? 'flat' : record.field0 === NATIVE_CLOTHING_VTABLES.added ? 'added' : null;
    if (!kind) { call('destroyNativeLnzClothingRecord', record, 1); return; }
    clothing.destroyRecord(record, kind);
    call('freeNativePetConstruction', recordOwners.get(record) ?? record);
  }
  function allocateRecord(kind, source) {
    const allocation = pointer(call('allocateNativePetConstruction', kind === 'flat' ? 0x110 : 0x128));
    if (nil(allocation)) return null;
    const record = createNativeLnzClothingRecordStorage(raw(allocation), kind);
    recordOwners.set(record, allocation);
    try {
      if (source === undefined) clothing.initializeRecord(record, kind);
      else clothing.copyConstructRecord(record, source, kind);
    } catch (error) { if (native(error)) call('freeNativePetConstruction', allocation); throw error; }
    return record;
  }
  //48fae0: pointer capture before count publication; a real zero DWORD is
  // written at the appended slot before the caller stores its owned record.
  function appendPointer(vector, value) {
    const requested = (signed(vector.field4) + 1) | 0, capacity = signed(vector.field8);
    if (requested > capacity) {
      const previous = vector.field0, grown = Math.max((capacity * 2) | 0, 1, requested);
      vector.field8 = grown;
      const allocation = pointer(call('allocateNativePetConstruction', Math.imul(grown, 4) >>> 0));
      const initial = signed(vector.field4); vector.field0 = allocation;
      for (let i = 0; i < (initial >>> 0); i++) {
        const bytes = raw(allocation); new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength).setUint32(i * 4, 0, true);
        slots(allocation, i)[i] = 0;
      }
      const count = signed(vector.field4), destination = vector.field0;
      for (let i = 0; i < count; i++) slots(destination, i)[i] = pointer(slots(previous, i)[i]);
      if (!nil(previous)) call('freeNativePetConstruction', previous);
    }
    const count = (signed(vector.field4) + 1) | 0, allocation = vector.field0;
    vector.field4 = count;
    const bytes = raw(allocation); new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength).setUint32((count - 1) * 4, 0, true);
    slots(allocation, count - 1)[count - 1] = 0;
    slots(allocation, count - 1)[count - 1] = value;
  }
  function clearResults(vector) {
    const count = signed(vector.field4) >>> 0, allocation = vector.field0;
    for (let i = 0; i < count; i++) {
      const record = pointer(slots(allocation, i)[i]);
      if (!nil(record)) { destroyRecord(record); slots(allocation, i)[i] = null; }
    }
    vector.field4 = 0;
  }
  function loadLibrary(filename) {
    //575010 returns zero; the original then obtains the live4783f0 receiver.
    const globals = call('getShlGlobals');
    const module = pointer(world?.loadNativeClothingModule === undefined
      ? modules.load(globals, filename, 0, -1, -1)
      : call('loadNativeClothingModule', globals, filename, 0, -1, -1));
    if (nil(module)) return null;
    const allocation = pointer(call('allocateNativePetConstruction', 28));
    if (nil(allocation)) return null; // Native keeps the acquired module reference.
    return libraries.constructSmall(allocation, module, null);
  }
  function loadAll(output, resource, filename, category, species, library) {
    const section = lifecycle.createSection();
    let temporary = null, protectedRegion = true, sectionOwned = true;
    const destroySection = () => { sectionOwned = false; lifecycle.destroySection(section); };
    try {
      const index = signed(species);
      if (index < 0 || index >= 3) fail('native species seed table index');
      const status = world?.reloadNativeClothingSections === undefined
        ? sections.reload(section, resource, [3, 2, 5][index], library, null)
        : call('reloadNativeClothingSections', section, resource, [3, 2, 5][index], library, null);
      if (signed(status) === 0) {
        let kind = 'flat';
        if (sections.select(section.field17c, encoded('[Flat Clothing]'))) temporary = allocateRecord('flat');
        if (sections.select(section.field17c, encoded('[Add Clothing]'))) { kind = 'added'; temporary = allocateRecord('added'); }
        if (nil(temporary)) {
          protectedRegion = false; destroySection(); return false;
        }
        copyString(temporary.field48, resource);
        if (!nil(pointer(filename))) copyString(temporary.field8, filename);
        for (;;) {
          const callback = kind === 'flat' ? world?.loadNativeFlatClothingSection : world?.loadNativeAddedClothingSection;
          const loaded = callback === undefined ? (kind === 'flat' ? flat : added).load(temporary, section, library)
            : call(kind === 'flat' ? 'loadNativeFlatClothingSection' : 'loadNativeAddedClothingSection', temporary, section, library);
          if (!(typeof loaded === 'boolean' ? loaded : (signed(loaded) & 255) !== 0)) break;
          if (signed(category) !== 0 && signed(temporary.field4) !== category) continue;
          const copy = allocateRecord(kind, temporary);
          appendPointer(output, copy);
        }
      }
      protectedRegion = false;
      destroyRecord(temporary); temporary = null;
      const result = signed(output.field4) > 0;
      destroySection();
      return result;
    } catch (error) {
      if (!native(error)) throw error;
      if (protectedRegion) {
        try { destroyRecord(temporary); temporary = null; clearResults(output); }
        catch (cleanupError) { if (native(cleanupError) && sectionOwned) destroySection(); throw cleanupError; }
      }
      if (sectionOwned) destroySection();
      throw error;
    }
  }
  function loadFirst(resource, filename, category, species, library) {
    const output = { field0: null, field4: 0, field8: 0 };
    output.field0 = pointer(call('allocateNativePetConstruction', 0));
    let owned = true;
    try {
      const loaded = loadAll(output, resource, filename, category, species, library), allocation = output.field0;
      const first = loaded ? pointer(slots(allocation, 0)[0]) : null;
      owned = false;
      if (!nil(allocation)) call('freeNativePetConstruction', allocation);
      return first;
    } catch (error) { if (native(error) && owned) release(output); throw error; }
  }
  function loadDescriptor(container, descriptor, species) {
    const backing = raw(descriptor), filename = stringAt(backing, 4);
    const library = loadLibrary(filename);
    let result = false, item = null;
    if (!nil(library)) {
      const category = new DataView(backing.buffer, backing.byteOffset, backing.byteLength).getInt32(0, true);
      item = loadFirst(stringAt(backing, 0x44), filename, category, species, library);
      if (!nil(item)) { clothing.append(container, item); result = true; }
    }
    //429d80 has no EH cleanup scope: reached exceptions retain both owners.
    if (!nil(library)) libraries.deleteLibrary(library, 1);
    if (!nil(item)) destroyRecord(item);
    return result;
  }
  function rebuild(container, descriptors, species) {
    clothing.clearVector(container, 0, 'flat');
    clothing.clearVector(container, 12, 'added');
    const backing = raw(descriptors), data = new DataView(backing.buffer, backing.byteOffset, backing.byteLength);
    let result = true;
    for (let index = 1; index <= 17; index++) {
      const at = index * 0xc4;
      if (data.getUint8(at + 4) === 0 || data.getUint8(at + 0x44) === 0) continue;
      if (!loadDescriptor(container, backing.subarray(at), species)) result = false;
      // Failed rows reach4098f0, whose original body is RET.
    }
    return result;
  }
  return { rebuild, loadDescriptor, loadLibrary, loadFirst, loadAll };
}
