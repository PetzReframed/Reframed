import {isNativeSceneAreaTable} from './native-scene-area-tables.js';
import {isNativeNurseryAreaTable} from './native-nursery-construction.js';
import {isNativeFamilyRoomAreaTable} from './native-family-room-construction.js';
import {isNativeEditorAreaTable} from './native-editor-area-construction.js';
import {NATIVE_DOWNLOAD_AREA_TABLES,isNativeAdoptionAreaTable} from './native-download-area-construction.js';
import { createNativeReferenceLink,NATIVE_CASE_REFERENCE_TABLE } from './native-reference-link.js';
import { NATIVE_AREA_TABLES } from './native-area-construction.js';
import { NATIVE_UPDATE_INTERFACE_VTABLE } from './native-update-interface-construction.js';
import {NATIVE_SPECIAL_AREA_TABLES} from './native-special-area-construction.js';
import {nativeRuntimeMemoryFor,nativeRuntimeAttachments} from '../shared/native-runtime-memory.js';
import {createNativeActorStorage} from './native-actor-storage.js';
import {isNativePlaypenAreaTable} from './native-playpen-area-tables.js';

const fail = name => { throw new Error(`Native startup world references require ${name}.`); };
const record = value => { if (!value || typeof value !== 'object') fail('live record'); return value; };
const nil = value => value === null || value === 0;
export {NATIVE_CASE_REFERENCE_TABLE} from './native-reference-link.js';
const caseTable = NATIVE_CASE_REFERENCE_TABLE;
// Whether a Host record sits at an AlpoSprite's Host displacement; fixed for the record's life.
const SPRITE_HOST = Symbol('AlpoSprite Host');
function global(world, name) { const value = world[name]; if (value === undefined) fail(name); return value; }
export function nativeStartupNonpetId(target) {
  const address = target?.execution?.field0?.address;
  if (address === 0x5b64c8) return 100; //4ba690
  if (address === 0x5ba5c8) return 201; //4e0f00
  return null;
}
export function castNativeStartupArea(host, world) {
  if (nil(host)) return null;
  const table = record(host).field0;
  if (table === NATIVE_AREA_TABLES.root || table === NATIVE_AREA_TABLES.crib || table === NATIVE_DOWNLOAD_AREA_TABLES.root || isNativeAdoptionAreaTable(table) || (isNativeFamilyRoomAreaTable(table)||(isNativeNurseryAreaTable(table)||isNativeSceneAreaTable(table))) || isNativeEditorAreaTable(table)) return host;
  if (isNativePlaypenAreaTable(table)) return host; // the port's Playpen, an Area class (Host at +0)
  // Original __RTDynamicCast(Host 63bf30 -> Area 643c98) reads the Host vtable's COL. Its RTTI
  // (tests/petz/test_native_startup_area_host_rtti.py) has three Host shapes: the 23 Area classes, whose
  // Host is at +0; the bare Host 5b6930 (UpdateInterface, ~Host), also at +0; and 612 AlpoSprite
  // classes, none of them an Area, whose Host is at +3430 (+3450 for a garment's interior ToySprite).
  // So a heap Host at +3430 or +3450 of its allocation is an AlpoSprite's and casts to null.
  const attachments = nativeRuntimeAttachments(host);
  let sprite = attachments?.[SPRITE_HOST];
  if (sprite === undefined) {
    const heap = nativeRuntimeMemoryFor(host);
    if (heap !== null) { const displacement = heap.bytes(host).byteOffset - heap.owner(host).byteOffset; sprite = displacement === 0x3430 || displacement === 0x3450; if (attachments) attachments[SPRITE_HOST] = sprite; }
  }
  if (sprite) return null;
  if (table === NATIVE_SPECIAL_AREA_TABLES.screenSaver || table === NATIVE_SPECIAL_AREA_TABLES.fullscreen || table === NATIVE_SPECIAL_AREA_TABLES.transitory) return host; // Area_ScreenSaver 5b5d84, Area_Transitory 5b5ec0, Area_Fullscreen 5b7b10
  if (table === NATIVE_UPDATE_INTERFACE_VTABLE) return null; // bare Host 5b6930: neither cast succeeds
  if (typeof world.castNativeAreaHost !== 'function') fail('castNativeAreaHost for unknown Host RTTI');
  const result = world.castNativeAreaHost(host);
  if (result?.then) fail('synchronous castNativeAreaHost');
  return result;
}
const ALPO_SPRITE = Symbol('AlpoSprite of a Host');
// Original __RTDynamicCast(Host 63bf30 -> AlpoSprite 63bfb0) over the same three Host shapes: a
// Host at +3430 of its allocation is its AlpoSprite's (at +0, or the interior ToySprite at +20 of a
// garment, whose Host is at +3450), in every table state up to and including ~AlpoSprite's own
// (5b5510/5b54dc); ~Host's bare 5b6930, an Area Host at +0 and no Host give null. unknown(host)
// answers a Host at +0 with a table outside the 23 Area classes.
export function castNativeStartupAlpoSprite(host, unknown) {
  if (nil(host)) return null;
  const table = record(host).field0;
  // An Area table is only ever an Area's (Host at +0), so it is tested first: the commonest parent.
  if (table === NATIVE_AREA_TABLES.root || table === NATIVE_AREA_TABLES.crib || table === NATIVE_DOWNLOAD_AREA_TABLES.root || isNativeAdoptionAreaTable(table) || isNativeFamilyRoomAreaTable(table) || isNativeNurseryAreaTable(table) || isNativeSceneAreaTable(table) || isNativeEditorAreaTable(table)
    || table === NATIVE_SPECIAL_AREA_TABLES.screenSaver || table === NATIVE_SPECIAL_AREA_TABLES.fullscreen || table === NATIVE_SPECIAL_AREA_TABLES.transitory) return null;
  if (isNativePlaypenAreaTable(table)) return null;
  if (table?.address === 0x5b6930) return null; // ~Host stores a fresh {address:5b6930}
  const attachments = nativeRuntimeAttachments(host);
  let sprite = attachments?.[ALPO_SPRITE];
  if (sprite === undefined) {
    sprite = null;
    const heap = nativeRuntimeMemoryFor(host);
    if (heap !== null) {
      const allocation = heap.owner(host), displacement = heap.bytes(host).byteOffset - allocation.byteOffset;
      if (displacement === 0x3430 || displacement === 0x3450) sprite = createNativeActorStorage(heap, allocation); // the interior actor for a garment
    }
    if (attachments) attachments[ALPO_SPRITE] = sprite;
  }
  if (sprite !== null) return sprite;
  return unknown(host);
}
// RunUpdate4a76c3 and the input/history attachment checks use the same
// __RTDynamicCast(Host63bf30 -> Area643c98), not Host -> AlpoSprite.
export function castNativePetUpdateAttachment(actor, host, world) {
  return castNativeStartupArea(host, {
    castNativeAreaHost(value) {
      if (typeof world.castNativeHost !== 'function') fail('castNativeHost for attachment Host RTTI');
      return world.castNativeHost.call(world, actor, value, 'Area');
    },
  });
}
//4ba5a0,4e0950 and IsShelfHere4b5910. Case references retain original
// 5b1524 identity; its +4 is the same403300 link body. No singleton is invented.
export function createNativePetStartupWorldReferences(world) {
  const links = createNativeReferenceLink(world);
  function cursor() { return global(world, 'global66a338'); }
  function caseReference(destination = null) {
    const ref = destination ?? {}; ref.field0=caseTable; ref.fieldc=null; ref.field4 = ref; ref.field8 = ref;
    const target = global(world, 'global66ab54');
    try {
      if (!nil(target)) {
        ref.fieldc = target;
        const offset = record(record(target).field130).field4;
        if (!Number.isInteger(offset)) fail('signed sprite virtual-base displacement');
        if (typeof world.resolveReferenceLinkHead !== 'function') fail('resolveReferenceLinkHead');
        const head = world.resolveReferenceLinkHead(target, (offset + 0x130) | 0);
        links.link(ref, head);
      }
    } catch (error) {
      //4e0950 state0 ->59ba00 ->4acbf0. Host contract failures do not
      //represent native C++ exceptions and retain their reached prefix.
      if (Number.isInteger(error?.nativeCode)) links.destroy(ref, 0);
      throw error;
    }
    return ref;
  }
  function retire(ref) {
    //4b5985/4b59ac inline dead-temporary retirement: only neighbor writes.
    //Unlike the EH destructor, neither its vtable nor self-links are reset.
    const next = ref.field4;
    if (next !== ref) {
      next.field8 = ref.field8;
      ref.field8.field4 = ref.field4;
    }
  }
  function shelfHere() {
    const outer = caseReference();
    let result = false;
    try {
      if (!nil(outer.fieldc)) {
        const inner = caseReference();
        const attachment = record(inner.fieldc.execution).field3b64;
        if (attachment === undefined) fail('live case scene attachment');
        const area = castNativeStartupArea(attachment, world);
        result = area === global(world, 'global66a820');
        retire(inner);
      }
      retire(outer);
    } catch (error) {
      //4b5910 state0 owns ONLY outer. Inner never gets an EH state here;
      //4e0950 owns it only while its own constructor is running.
      if (Number.isInteger(error?.nativeCode)) links.destroy(outer, 0);
      throw error;
    }
    return result;
  }
  return { cursor, caseReference, shelfHere };
}

const referencesByWorld = new WeakMap();
// Internal callers share the operations. Each call still reads the live world
// and constructs its own reference (including both links in shelfHere).
export function nativePetStartupWorldReferencesFor(world) {
  if (world === null || (typeof world !== 'object' && typeof world !== 'function')) {
    return createNativePetStartupWorldReferences(world);
  }
  let references = referencesByWorld.get(world);
  if (references === undefined) {
    references = Object.freeze(createNativePetStartupWorldReferences(world));
    referencesByWorld.set(world, references);
  }
  return references;
}
