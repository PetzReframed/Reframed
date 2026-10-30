import {isNativeKitchenCabinetHostTable} from './native-kitchen-cabinet.js';
import {nativeKitchenPropHostKind} from './native-kitchen-prop-tables.js';
import {isNativeSceneAreaTable} from './native-scene-area-tables.js';
import {isNativeNurseryAreaTable} from './native-nursery-construction.js';
import {isNativeBreedHostVtable} from './native-breed-construction.js';
import {isNativeFamilyRoomAreaTable} from './native-family-room-construction.js';
import {isNativeEditorAreaTable} from './native-editor-area-construction.js';
import {NATIVE_DOWNLOAD_AREA_TABLES,isNativeAdoptionAreaTable} from './native-download-area-construction.js';
import {NATIVE_DOOR_TABLES} from './native-adoption-door.js';
import {NATIVE_CASE_TABLES} from './native-case-construction.js';
import { createNativeReferenceLink,NATIVE_CASE_REFERENCE_TABLE } from './native-reference-link.js';
import { NATIVE_AREA_TABLES } from './native-area-construction.js';
import { NATIVE_UPDATE_INTERFACE_VTABLE } from './native-update-interface-construction.js';
import { NATIVE_CURSOR_TABLES } from './native-cursor-construction.js';
import {NATIVE_LAIR_TABLES} from './native-family-room-lair.js';
import {nativeFamilyRoomToyHostKind} from './native-family-room-toy-construction.js';
import {NATIVE_MOUSE_SPRITE_TABLES} from './native-mouse-sprite-construction.js'; // MouseSprite Host 5b70f0: RTTI has Host at +3430 and no Area, so a carried toy's Clip4a83a0 stops.

const fail = name => { throw new Error(`Native startup world references require ${name}.`); };
const record = value => { if (!value || typeof value !== 'object') fail('live record'); return value; };
const nil = value => value === null || value === 0;
export {NATIVE_CASE_REFERENCE_TABLE} from './native-reference-link.js';
const caseTable = NATIVE_CASE_REFERENCE_TABLE;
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
  if (isNativeBreedHostVtable(table) || table === NATIVE_UPDATE_INTERFACE_VTABLE || table === NATIVE_CURSOR_TABLES.update || table===NATIVE_DOOR_TABLES.update || table===NATIVE_CASE_TABLES.host || table===NATIVE_LAIR_TABLES.host || table===NATIVE_MOUSE_SPRITE_TABLES.host || table?.address===0x5b000c || table?.address===0x5b9e64) return null; // 0x5b000c: Sprite_Hole Host; 0x5b9e64: Sprite_Adpt Host (the Adoption Door's parent)
  if (['jackolantern','fleacircus','paintcan','paintbrush','fishfood','goldfishbowl','goldfish','vase','xmastree','xmasbox','xmasornament','xmaslight','medicine','dogbed','skateboard','carpet','tbox','chest','coalbag','coal','bask','easterbasket','easteregg','danc','surprise','surpriselid','bubblemaker','bubble'].includes(nativeFamilyRoomToyHostKind(table))) return null; // Toy containers, including Sprite_Bask, inherit Host without Area.
  if (isNativeKitchenCabinetHostTable(table) || nativeKitchenPropHostKind(table)) return null; // Kitchen Sprite_Cabn and window/sink Hosts are sprites, not Areas
  if (typeof world.castNativeAreaHost !== 'function') fail('castNativeAreaHost for unknown Host RTTI');
  const result = world.castNativeAreaHost(host);
  if (result?.then) fail('synchronous castNativeAreaHost');
  return result;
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
