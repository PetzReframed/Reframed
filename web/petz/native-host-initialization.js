import {nativeSavedHostReadName} from './native-saved-toy-read-identity.js';
import {createNativeFamilyRoomToyPhases} from './native-family-room-toy-phases.js';
import {nativeKitchenPropHostKind,nativeScenePropModule} from './native-kitchen-prop-tables.js';
import {createNativeSceneAreaVirtuals} from './native-scene-area-virtuals.js';
import {isNativeSceneAreaTable} from './native-scene-area-tables.js';
import {isNativeEnchantedBoxHostTable} from './native-enchanted-box-construction.js';
import {createNativeNurseryLifecycle} from './native-nursery-lifecycle.js';
import {isNativeNurseryAreaTable} from './native-nursery-construction.js';
import {isNativeFamilyRoomAreaTable} from './native-family-room-construction.js';
import {createNativeFamilyRoomInitialization} from './native-family-room-initialization.js';
import {NATIVE_DOWNLOAD_AREA_TABLES,isNativeAdoptionAreaTable} from './native-download-area-construction.js';
import {createNativeAdoptionAreaInitialization} from './native-adoption-area-initialization.js';
import {NATIVE_CURSOR_TABLES} from './native-cursor-construction.js';
import {NATIVE_BANNER_SPRITE_TABLES} from './native-banner-sprite-construction.js';
import {NATIVE_MOUSE_SPRITE_TABLES} from './native-mouse-sprite-construction.js';
import {nativeFamilyRoomToyHostKind} from './native-family-room-toy-construction.js';
import {isNativePictureFrameHostTable} from './native-family-room-picture-frame.js';
import {isNativeCaseTable,NATIVE_CASE_TABLES} from './native-case-construction.js';
import {isNativeFamilyRoomBackgroundHostTable} from './native-family-room-background.js';
import {NATIVE_LAIR_TABLES} from './native-family-room-lair.js';
import {NATIVE_HART_TABLES} from './native-hart-construction.js';
import {isNativeEditorAreaTable} from './native-editor-area-construction.js';
import { createNativeScriptStorage } from "./native-script-storage.js";
import { nativeRuntimeMemoryFor } from "../shared/native-runtime-memory.js";

// InitHost 4c0790..4c08d2, OnceOnly option initialization 4c08e0..4c09b0.
// Known Host/Alpo/Character/Pet tables use the same option reader and the actual
// empty +1c implementation (519180, RET 8). Unknown RTTI/virtuals require services.
// actor-first synchronous services: castNativeHost(host,"Area"/"AlpoSprite"),
// readNativeHostOption(key,cell,4,3,0), writeNativeHostOption(key,cell,4,3),
// getScriptCallbackGlobals(), initNativeHostOptions(host), and
// setNativeHostOnceOnly(host,value,explicit,vtable). Option cells expose signed field0;
// keys are byte strings, not Unicode-normalized names. Only unknown casts and
// virtuals require their services; read/write options always need real storage.
// Shared allocateNativePetConstruction(bytes)/freeNativePetConstruction(value)
// retain their actor-less ABI. Host fields and caller-owned byte backing remain
// live. Vector elements are DWORD values/pointers, not cloned sprite records.
const downloadArea=table=>(isNativeNurseryAreaTable(table)||isNativeSceneAreaTable(table))||table===NATIVE_DOWNLOAD_AREA_TABLES.root||isNativeAdoptionAreaTable(table)||isNativeFamilyRoomAreaTable(table);
const areaTables = new Set([0x5b590c, 0x5b7c54]);
const tables = new Set([0x5b6930, 0x5b54dc, 0x5b7614, 0x5b7df4, 0x5bace4, 0x5b9e64, ...areaTables]);
const fail = name => { throw new Error(`Native Host initialization requires ${name}.`); };
const record = (value, name) => {
  if (!value || typeof value !== "object" || Array.isArray(value)) fail(name);
  return value;
};
const signed = (value, name) => {
  if (!Number.isInteger(value) || value < -0x80000000 || value > 0x7fffffff) fail(`signed ${name}`);
  return value;
};
const byte = (value, name) => {
  if (typeof value === "boolean") return Number(value);
  if (!Number.isInteger(value) || value < 0 || value > 255) fail(`byte ${name}`);
  return value;
};
function cString(backing) {
  if (!Array.isArray(backing) && !(backing instanceof Uint8Array)) fail("C-string byte backing");
  let result = "";
  for (let i = 0; i < backing.length; i++) {
    const value = byte(backing[i], "C string");
    if (!value) return result;
    result += String.fromCharCode(value);
  }
  fail("terminated C string");
}
function writeString(backing, text) {
  if (!Array.isArray(backing) && !(backing instanceof Uint8Array)) fail("writable C-string backing");
  for (let i = 0; i <= text.length; i++) {
    if (i >= backing.length) fail("sufficient C-string backing");
    backing[i] = i === text.length ? 0 : text.charCodeAt(i);
  }
}

export function createNativeHostInitialization(actor, world) {
  const storage = createNativeScriptStorage(actor, world);
  const invoke = (name, ...args) => {
    if (typeof world?.[name] !== "function") fail(name);
    const value = world[name](...args);
    if (value && typeof value.then === "function") fail(`synchronous ${name}`);
    return value;
  };
  const call = (name, ...args) => invoke(name, actor, ...args);
  function cast(host, type) {
    if (world?.castNativeHost !== undefined) return call("castNativeHost", host, type);
    if (isNativeEditorAreaTable(host.field0)||downloadArea(host.field0)) return type === 'Area' ? host : null;
    const address = host.field0?.address;
    if (nativeKitchenPropHostKind(host.field0)!=='circuswagon'&&host.field0!==NATIVE_CURSOR_TABLES.update&&host.field0!==NATIVE_BANNER_SPRITE_TABLES.host&&host.field0!==NATIVE_MOUSE_SPRITE_TABLES.host&&host.field0!==NATIVE_CASE_TABLES.host&&!isNativeEnchantedBoxHostTable(host.field0)&&!nativeFamilyRoomToyHostKind(host.field0)&&!isNativePictureFrameHostTable(host.field0)&&!isNativeFamilyRoomBackgroundHostTable(host.field0)&&host.field0!==NATIVE_LAIR_TABLES.host&&host.field0!==NATIVE_HART_TABLES.host&&!tables.has(address)) fail("castNativeHost for unknown RTTI");
    if (areaTables.has(address)) return type === "Area" ? host : null;
    if (address === 0x5b6930 || type === "Area") return null;
    if (actor?.execution?.field3430 !== host) fail("owning AlpoSprite for embedded Host");
    return actor;
  }
  const shellValue = () => signed(record(call("getScriptCallbackGlobals"), "shell").field278, "shell.field278");
  function setOnceOnly(host, value, explicit, vtable = host.field0) {
    if(world?.setNativeHostOnceOnly===undefined&&nativeFamilyRoomToyHostKind(vtable)==='paintcan')return createNativeFamilyRoomToyPhases(world).invokeHost(actor,vtable,0x1c,value,explicit);
    if(world?.setNativeHostOnceOnly===undefined&&nativeFamilyRoomToyHostKind(vtable)==='surprise')return createNativeFamilyRoomToyPhases(world).invokeHost(actor,vtable,0x1c,value,explicit); //Surprise Pres_W1 10002480
    if(world?.setNativeHostOnceOnly===undefined&&nativeKitchenPropHostKind(vtable)==='circuswagon')return nativeScenePropModule('circuswagon').factory(world).fillOnce(host,value,explicit);
    if(world?.setNativeHostOnceOnly===undefined){if(isNativeNurseryAreaTable(vtable))return createNativeNurseryLifecycle(world).onceOnly(host,value,explicit);if(isNativeSceneAreaTable(vtable))return createNativeSceneAreaVirtuals(world).invoke(host,vtable,0x1c,value,explicit);if(isNativeFamilyRoomAreaTable(vtable))return createNativeFamilyRoomInitialization(world).onceOnly(host,value,explicit);if(isNativeAdoptionAreaTable(vtable))return createNativeAdoptionAreaInitialization(world).onceOnly(host,value,explicit);if(vtable===NATIVE_DOWNLOAD_AREA_TABLES.root)return;}
    if (world?.setNativeHostOnceOnly === undefined && isNativeEditorAreaTable(vtable)) return; //Editor10010190 RET8
    if (world?.setNativeHostOnceOnly !== undefined || (vtable!==NATIVE_CURSOR_TABLES.update&&vtable!==NATIVE_BANNER_SPRITE_TABLES.host&&vtable!==NATIVE_MOUSE_SPRITE_TABLES.host&&vtable!==NATIVE_CASE_TABLES.host&&!isNativeEnchantedBoxHostTable(vtable)&&!nativeFamilyRoomToyHostKind(vtable)&&!isNativePictureFrameHostTable(vtable)&&!isNativeFamilyRoomBackgroundHostTable(vtable)&&vtable!==NATIVE_LAIR_TABLES.host&&vtable!==NATIVE_HART_TABLES.host&&!tables.has(vtable?.address))) {
      call("setNativeHostOnceOnly", host, value, explicit, vtable);
    }
  }
  function initOptions(host) {
    record(host, "Host");
    const key = `Host ${cString(host.field9)}'s OnceOnly`;
    if (key.length >= 256) fail("256-byte option key backing");
    const cell = { field0: -1 };
    const sourceName = nativeSavedHostReadName(host);
    const readKey = sourceName === null ? key : `Host ${sourceName}'s OnceOnly`;
    if (readKey.length >= 256) fail("256-byte option key backing");
    call("readNativeHostOption", readKey, cell, 4, 3, 0);
    const value = signed(cell.field0, "stored OnceOnly");
    if (value === -1) {
      const vtable = host.field0;
      setOnceOnly(host, shellValue(), 0, vtable);
    }
    else if (value === 0) {
      if (shellValue() !== 0) setOnceOnly(host, 1, 1);
    } else if (value === 1 && shellValue() !== 1) setOnceOnly(host, 0, 1);
    cell.field0 = shellValue();
    call("writeNativeHostOption", key, cell, 4, 3);
  }
  function slot(array, index) {
    if (!Array.isArray(array) || index < 0 || index >= array.length) fail("allocated Host pointer backing");
    return index;
  }
  const pointers = allocation => nativeRuntimeMemoryFor(allocation)?.pointerWords(allocation) ?? allocation;
  function resize(host, count) {
    signed(count, "Host list count");
    const capacity = signed(host.field118, "Host list capacity");
    if (count > capacity) {
      const old = host.field110;
      host.field118 = Math.max(count, 1, (capacity * 2) | 0);
      const allocated = invoke("allocateNativePetConstruction", (host.field118 * 4) >>> 0);
      if (allocated !== null && (!allocated || typeof allocated !== "object")) fail("allocation or null");
      const length = signed(host.field114, "Host list length");
      host.field110 = allocated;
      storage.zeroWords(pointers(allocated), length);
      const copied = signed(host.field114, "Host copy length"), destination = pointers(host.field110), source = pointers(old);
      for (let i = 0; i < copied; i++) {
        if (i >= 1048576) fail("bounded Host pointer walk");
        const value = source[slot(source, i)];
        destination[slot(destination, i)] = value;
      }
      signed(host.field114, "Host free length");
      if (old === undefined) fail("old Host allocation");
      if (old !== null) invoke("freeNativePetConstruction", nativeRuntimeMemoryFor(old)?.owner(old) ?? old);
    }
    const length = signed(host.field114, "Host list length");
    const destination = length < count ? pointers(host.field110) : null;
    for (let i = length; i < count; i++) {
      if (i - length >= 1048576) fail("bounded Host pointer walk");
      destination[slot(destination, i)] = 0;
    }
    host.field114 = count;
  }
  function init(host, type, enabled, count) {
    record(host, "Host");
    const area = cast(host, "Area"), alpo = cast(host, "AlpoSprite");
    if (area !== null) writeString(host.field9, cString(record(area, "Area").field32a));
    if (alpo !== null) {
      const state = record(record(alpo, "AlpoSprite").execution, "AlpoSprite.execution");
      const id = signed(state.field3694, "AlpoSprite ID");
      if (id < -32768 || id > 32767) fail("AlpoSprite WORD ID");
      writeString(host.field9, `${cString(state.field3696)} ${id}`);
    }
    const active = byte(enabled, "Host enabled");
    host.flag109 = active;
    host.flag8 = 1;
    host.field10c = signed(type, "Host type");
    if (active) resize(host, count);
    if (world?.initNativeHostOptions !== undefined || (nativeKitchenPropHostKind(host.field0)!=='circuswagon'&&host.field0!==NATIVE_CURSOR_TABLES.update&&host.field0!==NATIVE_BANNER_SPRITE_TABLES.host&&host.field0!==NATIVE_MOUSE_SPRITE_TABLES.host&&host.field0!==NATIVE_CASE_TABLES.host&&!isNativeEnchantedBoxHostTable(host.field0)&&!nativeFamilyRoomToyHostKind(host.field0)&&!isNativePictureFrameHostTable(host.field0)&&!isNativeFamilyRoomBackgroundHostTable(host.field0)&&host.field0!==NATIVE_LAIR_TABLES.host&&host.field0!==NATIVE_HART_TABLES.host&&!isNativeEditorAreaTable(host.field0)&&!downloadArea(host.field0)&&!tables.has(host.field0?.address))) {
      call("initNativeHostOptions", host);
    } else initOptions(host);
  }
  return { init, initOptions };
}
