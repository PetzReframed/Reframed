import { isNativeFrameActorTable } from './native-world-frame-actor-drawing.js';
import {createNativeLegacySnowGlobe,isNativeLegacySnowGlobeTable} from './native-legacy-snow-globe.js';
import {createNativeLegacyVacuum} from './native-legacy-vacuum.js';
import {createNativeLegacySkateboard} from './native-legacy-skateboard.js';
import {createNativePaintBrush} from './native-paint-brush.js';
import {createNativePaintCan} from './native-paint-can.js';
import {createNativeLegacyFeeder,isNativeLegacyFeederTable} from './native-legacy-feeder.js';
import {createNativeMarbleVase} from './native-marble-vase.js';
import {createNativeCatnipPlant,isNativeCatnipPlantTable} from './native-catnip-plant.js';
import {createNativeXmasDecoration} from './native-xmas-decoration.js';
import {createNativeSpriteCarpet} from './native-sprite-carpet.js';
import {createNativeLegacyEasterBasket} from './native-legacy-easter-basket.js';
import {NATIVE_MINI_GAME_TABLES} from './native-mini-game-tables.js';
import {createNativeCircusCannon} from './native-circus-cannon.js';
import {createNativeSpriteStool,NATIVE_STOOL_SLOTS} from './native-sprite-stool.js';
import {createNativeYellowCatDancer} from './native-yellow-cat-dancer.js';
import {createNativeCoal,isNativeCoalTable} from './native-coal.js';
import {createNativeCoalBag,isNativeCoalBagHostTable} from './native-coal-bag.js';
import {nativeEditorOutlineKind} from './native-editor-outline.js';
import {createNativeCarrotSeed,isNativeCarrotSeedTable} from './native-carrot-seed.js';
import {isNativeUtilitySpriteSubclass} from './native-utility-sprite-tables.js';
import {createNativeSpriteBask} from './native-sprite-bask.js';
import {createNativeSurprise} from './native-surprise.js';
import {isNativeSceneAreaTable} from './native-scene-area-tables.js';
import {nativeKitchenPropKind,nativeKitchenPropHostKind} from './native-kitchen-prop-tables.js';
import {createNativeEnchantedBoxPhases} from './native-enchanted-box-phases.js';
import { createNativeSpriteHole } from './native-sprite-hole.js';
import {isNativeEnchantedBoxTable} from './native-enchanted-box-construction.js';
import {nativeNurseryPropKind} from './native-nursery-prop-construction.js';
import {isNativeNurseryAreaTable} from './native-nursery-construction.js';
import {isNativeFootprintTable,NATIVE_FOOTPRINT_TABLES} from './native-footprint.js';
import {NATIVE_BANNER_SPRITE_TABLES} from './native-banner-sprite-construction.js';
import {castNativeStartupAlpoSprite} from './native-pet-startup-world-references.js';
import {isNativeEditorAreaTable} from './native-editor-area-construction.js';
import {isNativeBreedHostVtable} from './native-breed-construction.js';
import {NATIVE_MOUSE_SPRITE_TABLES} from './native-mouse-sprite-construction.js';
import {isNativeFamilyRoomAreaTable} from './native-family-room-construction.js';
import {nativeFamilyRoomToyKind,nativeFamilyRoomToyHostKind,isNativeFamilyRoomModuleToyRoot} from './native-family-room-toy-construction.js';
import {isNativePictureFrameTable} from './native-family-room-picture-frame.js';
import {isNativeCaseTable,NATIVE_CASE_TABLES} from './native-case-construction.js';
import {nativeFamilyRoomBackgroundKind} from './native-family-room-background.js';
import {isNativeLairTable,NATIVE_LAIR_TABLES} from './native-family-room-lair.js';
import {NATIVE_HART_TABLES} from './native-hart-construction.js';
import {NATIVE_CURSOR_TABLES} from './native-cursor-construction.js';
import {nativeWeatherSpriteKind} from './native-weather-sprite-construction.js';
import {nativeWeatherParticleKind} from './native-weather-particles.js';
import {createNativeSceneGraphicsRemoval} from './native-scene-graphics-removal.js';
import {isNativeAdoptionBackgroundTable} from './native-adoption-background-construction.js';
import {isNativeAdoptionAreaTable} from './native-download-area-construction.js';
import {createNativeEdibleToySceneMembership} from './native-edible-toy-scene-membership.js';
import {nativeStarterToyKind} from './native-adoption-starter-toy-construction.js';
import {nativeAdoptionBallKind} from './native-adoption-ball-construction.js';
import {createNativeToySceneMembership} from './native-toy-scene-membership.js';
import { createNativeActorStorage, isNativeBaseActor, nativeActorStorageExecution, nativeHeapRecordHasDirectFields } from "./native-actor-storage.js";
import { createNativeAlpoDrawPoint } from "./native-alpo-draw-point.js";
import { isNativeAdoptionSpriteTable } from "./native-adoption-sprite-construction.js";
import { createNativeReferenceLink, NATIVE_SPRITE_REFERENCE_LINK_VTABLE,
  NATIVE_REFERENCE_LINK_BASE_VTABLE } from "./native-reference-link.js";
import { NATIVE_ALPO_CONSTRUCTION_VTABLES } from "./native-alpo-construction.js";
import { isNativeBreedVtable } from "./native-breed-startup-values.js";
import { nativeRuntimeMemoryFor, canBorrowNativeSnapshot, nativeRuntimePointerWordsAreDirect, nativeRuntimePointerSlots, tryClearNativePointerTail, tryCopyNativeActorTail } from "../shared/native-runtime-memory.js";
import { createNativeSpriteBowl } from "./native-sprite-bowl.js";
import { createNativeSpriteSeed } from "./native-sprite-seed.js";
import { createNativeSpriteWateringCan } from "./native-sprite-watering-can.js";
import { createNativeSpriteHotC } from "./native-sprite-hotc.js";
import { createNativeSpriteTreatBox, isNativeTreatBoxModuleSlot } from "./native-sprite-treat-box.js";
import { createNativeMusicBox } from "./native-music-box.js";
import { createNativeToyUpdateVirtuals } from "./native-toy-update-virtuals.js";
import {isNativeKitchenCabinetTable,isNativeKitchenCabinetHostTable} from './native-kitchen-cabinet.js';
import {isNativePlaypenAreaTable} from './native-playpen-area-tables.js';
import {NATIVE_DOOR_TABLES} from './native-adoption-door.js';
import {hasNativeParticleChecks} from './native-weather-dormancy.js';

// 4c1fd0 Add/4c21c0 Remove, 4cda10 ordinals and reached41b990(flags2)
// ->4c0c90 depth-first enumeration. Original full-body/effect pins in Python.
// Scene is the actual UpdateInterface receiver (standalone or embedded Host).
// Its field110/114/118 is the owning actor-pointer vector. Actor attachment
// lives ONLY in execution.field3b58.fieldc; flat3b64 is the same native cell.
// Scene reference adjustment uses scene.field4.field4+4, not Sprite+130.
// resolveWorldSceneReferenceHead(scene,relativeOffset) may map derived hosts;
// standalone constructed hosts expose their head as field21c directly.
//
// All synchronous services retain this=world, without implicit actor prefix:
// allocateNativePetConstruction(bytes), freeNativePetConstruction(owner),
// resolveReferenceLinkHead(actor,relativeOffset) (existing Sprite API),
// notifyNativeSceneMembership(scene,slot,actor) for unknown scene+28/+2c,
// notifyNativeActorSceneMembership(actor,slot,scene,...args) for unknown actor
// +1fc/+200, or reached Alpo carried/held-reference notification4cefd0.
// Known baseHost +28/+2c is actual RET4; known Alpo/Utility +1fc/+200 retains
// the actual null-reference fast path. No unknown virtual silently succeeds.
// isNativeSceneActorUnavailable(actor) overrides +68 for enumeration; known
// Alpo/Character/Pet/Utility tables read flag1c8 (420c90).
// Non-native contract failures retain completed stores/temporary ownership;
// integer nativeCode exceptions invoke only the original active cleanup.
const fail = name => { throw new Error(`Native scene membership requires ${name}.`); };
const SCENE_FIELDS = Object.freeze(['field110', 'field114']);
const VECTOR_FIELDS = Object.freeze(['field0', 'field4', 'field8']);
const PRED_FIELDS = Object.freeze(['field0', 'fieldc']);
const ACTOR_UNAVAILABLE_FIELDS = Object.freeze(['field0', 'flag1c8']);
const UNAVAILABLE_ADDRESSES = new Set([0x5b5510, 0x5b7648, 0x5b7e28, 0x5bbe20, 0x5bad18]);
const knownUnavailableTables = new WeakSet();
const membershipCache = new WeakMap();
function isCanonicalUnavailableTable(table) {
  if (!table || typeof table !== "object") return false;
  if (knownUnavailableTables.has(table)) return true;
  const canonical = table === NATIVE_FOOTPRINT_TABLES.root ||
    table === NATIVE_DOOR_TABLES.root || table === NATIVE_MINI_GAME_TABLES.root ||
    isNativeBreedVtable(table) || Boolean(nativeWeatherParticleKind(table)) ||
    isNativeFamilyRoomModuleToyRoot(table) || Boolean(nativeFamilyRoomToyKind(table)) ||
    isNativeUtilitySpriteSubclass(table) ||
    table === NATIVE_MOUSE_SPRITE_TABLES.root || isNativeCaseTable(table) ||
    Boolean(nativeFamilyRoomBackgroundKind(table)) || isNativeLairTable(table) ||
    table === NATIVE_HART_TABLES.root || table === NATIVE_CURSOR_TABLES.root ||
    table === NATIVE_BANNER_SPRITE_TABLES.root || isNativeAdoptionBackgroundTable(table) ||
    Boolean(nativeWeatherSpriteKind(table)) || isNativeAdoptionSpriteTable(table) ||
    isNativePictureFrameTable(table) || Boolean(nativeStarterToyKind(table)) ||
    Boolean(nativeAdoptionBallKind(table)) || isNativeEnchantedBoxTable(table) ||
    Boolean(nativeNurseryPropKind(table)) || Boolean(nativeKitchenPropKind(table)) ||
    isNativeKitchenCabinetTable(table) || Boolean(nativeEditorOutlineKind(table));
  if (canonical) {
    if (Object.isFrozen(table)) {
      const desc = Object.getOwnPropertyDescriptor(table, "address");
      if (desc === undefined || "value" in desc) knownUnavailableTables.add(table);
    }
    return true;
  }
  const addressDesc = Object.getOwnPropertyDescriptor(table, "address");
  if (addressDesc !== undefined && "value" in addressDesc && UNAVAILABLE_ADDRESSES.has(addressDesc.value)) {
    if (Object.isFrozen(table)) knownUnavailableTables.add(table);
    return true;
  }
  return false;
}
const object = (value, name) => {
  if (!value || typeof value !== "object" || Array.isArray(value)) fail(name);
  return value;
};
const nil = value => value === null || value === 0;
const samePointer = (first,second) => { if(first===second)return true;const heap=nativeRuntimeMemoryFor(first);return !!heap&&heap===nativeRuntimeMemoryFor(second)&&heap.token(first)===heap.token(second); };
const signed = (value, name = "signed DWORD") => {
  if (!Number.isInteger(value) || value < -0x80000000 || value > 0x7fffffff) fail(name);
  return value;
};
const byte = value => {
  if (typeof value === "boolean") return Number(value);
  if (!Number.isInteger(value) || value < 0 || value > 255) fail("byte flag");
  return value;
};
const state = actor => object(object(actor, "actor").execution, "actor.execution");
const attachment = actor => object(state(actor).field3b58, "constructed actor scene reference");
const pointers = storage => nativeRuntimeMemoryFor(storage)?.pointerWords(storage) ?? storage;
const wordSlot = (words, index) => {
  if (!Array.isArray(words) || !Number.isInteger(index) || index < 0 || index >= words.length) fail("allocated pointer slot");
  return index;
};
// Heap storage is indexed as pointerWords(storage) would be, through the
// heap's own checks, without building an accessor array per allocation.
const directMemory = storage => {
  const memory = nativeRuntimeMemoryFor(storage);
  return memory && nativeRuntimePointerWordsAreDirect(memory) ? memory : null;
};
const directSlot = (memory, storage, index) => {
  const count = memory.pointerWordCount(storage);
  if (!Number.isInteger(index) || index < 0 || index >= count) fail("allocated pointer slot");
  return index * 4;
};
// A live base allocation's slots (nativeRuntimePointerSlots) give the same
// count, reads and failures as directSlot and readPointer with fewer lookups.
const fastSlot = (slots, index) => {
  if (!Number.isInteger(index) || index < 0 || index >= slots.count) fail("allocated pointer slot");
  return index * 4;
};
const slot = (storage, index) => {
  const slots = nativeRuntimePointerSlots(storage);
  if (slots) { fastSlot(slots, index); return index; }
  const memory = directMemory(storage);
  if (memory) { directSlot(memory, storage, index); return index; }
  return wordSlot(pointers(storage), index);
};
const at = (storage, index) => {
  const slots = nativeRuntimePointerSlots(storage);
  if (slots) return slots.read(fastSlot(slots, index));
  const memory = directMemory(storage);
  if (memory) return memory.readPointer(storage, directSlot(memory, storage, index));
  const words = pointers(storage); return words[wordSlot(words, index)];
};
const put = (storage, index, value) => {
  const slots = nativeRuntimePointerSlots(storage);
  if (slots) { slots.write(fastSlot(slots, index), value); return; }
  const memory = directMemory(storage);
  if (memory) { memory.writePointer(storage, directSlot(memory, storage, index), value); return; }
  const words = pointers(storage); words[wordSlot(words, index)] = value;
};
// The scene's +110 vector as field0/4/8 over the live fields (only read and
// stored through): a literal, not three defineProperty calls per add.
const sceneVector = scene => ({ get field0() { return scene.field110; }, set field0(value) { scene.field110 = value; },
  get field4() { return scene.field114; }, set field4(value) { scene.field114 = value; },
  get field8() { return scene.field118; }, set field8(value) { scene.field118 = value; } });

export function createNativeSceneMembership(world) {
  const cacheable = world && (typeof world === "object" || typeof world === "function");
  if (cacheable) { const cached = membershipCache.get(world); if (cached !== undefined) return cached; }
  const links = createNativeReferenceLink(world);
  const call = (name, ...args) => {
    if (typeof world?.[name] !== "function") fail(name);
    const result = world[name].call(world, ...args);
    if (result && typeof result.then === "function") fail(`synchronous ${name}`);
    return result;
  };
  const allocate = bytes => {
    const result = call("allocateNativePetConstruction", bytes);
    if (result !== null && (!result || typeof result !== "object")) fail("allocation or null");
    return result;
  };
  const release = pointer => {
    if (!nil(pointer)) call("freeNativePetConstruction", nativeRuntimeMemoryFor(pointer)?.owner(pointer) ?? pointer);
  };
  const nativeError = error => Number.isInteger(error?.nativeCode);
  const temporary = () => {
    const reference = { field0: NATIVE_SPRITE_REFERENCE_LINK_VTABLE, fieldc: null };
    reference.field4 = reference; reference.field8 = reference;
    return reference;
  };
  function retire(reference, installBase, repairSelf) {
    const next = reference.field4;
    if (installBase) reference.field0 = NATIVE_REFERENCE_LINK_BASE_VTABLE;
    if (next !== reference) {
      object(next, "next reference").field8 = reference.field8;
      object(reference.field8, "previous reference").field4 = reference.field4;
      if (repairSelf) { reference.field8 = reference; reference.field4 = reference; }
    }
  }
  function reserve(vector, capacity) {
    const old = vector.field0;
    vector.field8 = capacity;
    const allocation = allocate((capacity * 4) >>> 0);
    const count = signed(vector.field4);
    vector.field0 = allocation;
    if (count > 0) {
      put(allocation, 0, 0);
      if (count < 16 || !tryClearNativePointerTail(allocation, count))
        for (let i = 1; i < count; i++) put(allocation, i, 0);
    }
    const copied = signed(vector.field4), destination = vector.field0;
    for (let i = 0; i < copied; i++) {
      const value = at(old, i);
      put(destination, i, value);
      if (i === 0 && copied >= 16 && tryCopyNativeActorTail(destination, old, copied, vector, isNativeBaseActor)) break;
    }
    release(old);
  }
  function grow(vector, needed) {
    if (needed > signed(vector.field8)) reserve(vector, Math.max(needed, 1, (signed(vector.field8) * 2) | 0));
  }
  function appendSlot(vector, captureBeforeCount) {
    grow(vector, (signed(vector.field4) + 1) | 0);
    const count = (signed(vector.field4) + 1) | 0;
    let output;
    if (captureBeforeCount) output = vector.field0;
    vector.field4 = count;
    if (!captureBeforeCount) output = vector.field0;
    const index = slot(output, count - 1);
    put(output, index, 0);
    return { output, index };
  }
  function sceneNotification(scene, offset, actor, paintBase=false) {
    if (world?.notifyNativeSceneMembership !== undefined) return call("notifyNativeSceneMembership", scene, offset, actor);
    if (scene.field0?.address === 0x5b6930) return; // 4ad580 RET4
    // Screen Saver, Fullscreen and Desktop inherit the Area add/remove callbacks, as does the port's Playpen.
    if ([0x5b590c, 0x5b5d84, 0x5b5ec0, 0x5b7b10, 0x5b7c54].includes(scene.field0?.address) || isNativeAdoptionAreaTable(scene.field0) || (isNativeFamilyRoomAreaTable(scene.field0)||(isNativeNurseryAreaTable(scene.field0)||isNativeSceneAreaTable(scene.field0))) || isNativeEditorAreaTable(scene.field0) || isNativePlaypenAreaTable(scene.field0)) {
      if (offset === 0x28) return; // Area/Crib4ad580 RET4
      if (offset === 0x2c) {
        const current = object(world?.global66a810, "canonical global66a810").field4.fieldc;
        if (nil(current) || current !== scene) return; //4af990 guard
        return world.removeNativeSceneActorGraphics===undefined?createNativeSceneGraphicsRemoval(world).remove(actor):call("removeNativeSceneActorGraphics", actor); //48d110
      }
    }
    if ((scene.field0===NATIVE_CASE_TABLES.host||isNativeKitchenCabinetHostTable(scene.field0)||nativeKitchenPropHostKind(scene.field0)==='circuswagon') && offset===0x28) { //Sprite_Cabn Host +28 is the same 4e3f80
      //Case4e3f80 clears placement mode/adjective before base4a7e00.
      const invoke=(slot,...args)=>{const receiver=state(actor),table=receiver.field0;
        // Sprite_Door and every AlpoSprite class reach the same 4206c0..420700 bodies (tests/petz/test_native_held_sprite_drawing.py).
        if(table?.address===0x5bad18||isNativeFrameActorTable(table)){if(slot===0x1c4)return receiver.field3b98;if(slot===0x1c8){receiver.field3b98=args[0];return;}if(slot===0x18c)return receiver[`field${(0x3ac4+args[0]*4).toString(16)}`];if(slot===0x190){receiver[`field${(0x3ac4+args[0]*4).toString(16)}`]=args[1];return;}}
        return call("invokeNativeSceneChildVirtual",actor,table,slot,...args);
      };
      if(invoke(0x1c4)===1)invoke(0x1c8,0);
      if(invoke(0x18c,14)===1)invoke(0x190,14,0);
    }
    if(nativeFamilyRoomToyHostKind(scene.field0)==='easterbasket'&&offset===0x2c){const h=nativeRuntimeMemoryFor(scene);return createNativeLegacyEasterBasket(world).removed(createNativeActorStorage(h,h.owner(scene)),actor);}
    if(isNativeCoalBagHostTable(scene.field0)&&offset===0x2c){const h=nativeRuntimeMemoryFor(scene);return createNativeCoalBag(world).removed(createNativeActorStorage(h,h.owner(scene)));}
    if(!paintBase&&nativeFamilyRoomToyHostKind(scene.field0)==='paintcan'&&(offset===0x28||offset===0x2c)){const h=nativeRuntimeMemoryFor(scene),owner=createNativeActorStorage(h,h.owner(scene)),api=createNativePaintCan(world,createNativeToyUpdateVirtuals(world));return api[offset===0x28?'childAdded':'childRemoved'](owner,actor,()=>sceneNotification(scene,offset,actor,true));}
    const treatBox = nativeFamilyRoomToyHostKind(scene.field0) === 'tbox';
    //Sprite_TBox +2c 4a4d20 refills an emptied box before the base 4a7e00.
    if (treatBox && offset === 0x2c) { const memory = nativeRuntimeMemoryFor(scene); createNativeSpriteTreatBox(world).removed(createNativeActorStorage(memory, memory.owner(scene))); }
    const vase = nativeFamilyRoomToyHostKind(scene.field0) === 'vase';
    if(vase&&(offset===0x28||offset===0x2c)){const h=nativeRuntimeMemoryFor(scene),owner=createNativeActorStorage(h,h.owner(scene)),api=createNativeMarbleVase(world);if(offset===0x28)api.childAdded(owner,actor);else api.childRemoved(owner,actor);}
    const basket = nativeFamilyRoomToyHostKind(scene.field0) === 'bask';
    //Sprite_Bask +28 4936d0 / +2c 493700: the basket's +138 follows its children's before the base 4a7e00.
    if (basket && (offset === 0x28 || offset === 0x2c)) { const memory = nativeRuntimeMemoryFor(scene); createNativeSpriteBask(world).extra(createNativeActorStorage(memory, memory.owner(scene)), actor, offset === 0x28 ? 1 : -1); }
    const surprise=nativeFamilyRoomToyHostKind(scene.field0)==='surprise';
    //Sprite_Pres +28 4a1270 / +2c 4a1310: the lid closes or opens the present, then +138 follows, before the base 4a7e00.
    if(surprise&&(offset===0x28||offset===0x2c)){const memory=nativeRuntimeMemoryFor(scene);createNativeSurprise(world,createNativeToyUpdateVirtuals(world)).lidChanged(createNativeActorStorage(memory,memory.owner(scene)),actor,offset===0x28?1:-1);}
    const cannon=nativeFamilyRoomToyHostKind(scene.field0)==='cannon';
    if ((['paintcan','goldfishbowl','xmastree','xmasbox','xmasornament','xmaslight','danc','surprise'].includes(nativeFamilyRoomToyHostKind(scene.field0)) || cannon || nativeFamilyRoomToyHostKind(scene.field0)==='easterbasket' || nativeKitchenPropHostKind(scene.field0)==='circuswagon' || nativeFamilyRoomToyHostKind(scene.field0)==='coalbag' || nativeFamilyRoomToyHostKind(scene.field0)==='chest' || nativeFamilyRoomToyHostKind(scene.field0)==='hole' || treatBox || basket || vase || isNativeBreedHostVtable(scene.field0) || scene.field0===NATIVE_MOUSE_SPRITE_TABLES.host || scene.field0===NATIVE_CASE_TABLES.host || isNativeKitchenCabinetHostTable(scene.field0) || scene.field0===NATIVE_HART_TABLES.host || scene.field0===NATIVE_LAIR_TABLES.host || [0x5b9e64, 0x5bace4, 0x5ba968].includes(scene.field0?.address)) && [0x28, 0x2c].includes(offset)) { //5ba968: the Salon closet's Host (Sprite_CClo) keeps 4a7e00
      //4a7e00 adjusts the embedded Host back to its Alpo owner.
      const memory = nativeRuntimeMemoryFor(scene), raw = memory?.owner(scene);
      const owner = raw ? createNativeActorStorage(memory, raw) : null;
      if (!owner?.execution || owner.execution.field3430 !== scene) fail("owned Alpo Host receiver");
      if(cannon&&offset===0x28)createNativeCircusCannon(world).childPolicy(owner,true);
      const cast = host => {
        if (nil(host)) return null;
        if(world.castNativeHost===undefined)return castNativeStartupAlpoSprite(host,unknown=>call("castNativeHost",owner,unknown,"AlpoSprite")); //Host->AlpoSprite by RTTI shape
        const heap = nativeRuntimeMemoryFor(host), allocation = heap?.owner(host);
        const target = allocation && heap.bytes(allocation).length >= 0x3c6c ? createNativeActorStorage(heap, allocation) : owner;
        return call("castNativeHost", target, host, "AlpoSprite");
      };
      if (!nil(cast(state(owner).field3b64))) {
        const parent = cast(state(owner).field3b64);
        const table=state(parent).field0;
        //4a7e00 +1ac(1): the parent's own FixRects by its class (4a7f70's per-class route), else AlpoSprite/ToySprite 4ad580 RET4.
        if(world.invokeNativeSceneChildVirtual===undefined)createNativeToySceneMembership(world).invokeGeometry(parent,table,0x1ac,1);
        else call("invokeNativeSceneChildVirtual", parent, table, 0x1ac, 1);
      }
      const table = state(owner).field0;
      let result;
      if (['paintcan','vase','goldfishbowl','xmastree','xmasbox','xmasornament','xmaslight','surprise'].includes(nativeFamilyRoomToyKind(table)) || nativeFamilyRoomToyKind(table)==='easterbasket' || nativeFamilyRoomToyKind(table)==='cannon' || nativeKitchenPropKind(table)==='circuswagon' || nativeFamilyRoomToyKind(table)==='coalbag' || nativeFamilyRoomToyKind(table)==='chest' || nativeFamilyRoomToyKind(table)==='hole' || nativeFamilyRoomToyKind(table)==='tbox' || nativeFamilyRoomToyKind(table)==='bask' || nativeFamilyRoomToyKind(table)==='danc' || table===NATIVE_MOUSE_SPRITE_TABLES.root || isNativeBreedVtable(table) || isNativeCaseTable(table) || isNativeLairTable(table) || table===NATIVE_HART_TABLES.root || isNativeAdoptionSpriteTable(table) || isNativeKitchenCabinetTable(table) || table?.address === 0x5bad18 || nativeKitchenPropKind(table)==='salonclosetcase') result=createNativeAlpoDrawPoint(owner, world).dirty(1);
      else result=call("invokeNativeSceneChildVirtual", owner, table, 0x4c, 1);
      if(cannon&&offset===0x2c)createNativeCircusCannon(world).childPolicy(owner,false);
      return result;
    }
    call("notifyNativeSceneMembership", scene, offset, actor);
  }
  function actorNotification(actor, offset, scene) {
    if(world?.notifyNativeActorSceneMembership===undefined&&isNativeLegacySnowGlobeTable(state(actor).field0)&&[0x1fc,0x200].includes(offset))return createNativeLegacySnowGlobe(world).invoke(actor,state(actor).field0,offset,...(offset===0x200?[scene,0,0]:[scene])); //P4 Snow Globe1f10/25e0, own weather/film lifecycle.
    const args = offset === 0x200 ? [scene, 0, 0] : [scene];
    if(world?.notifyNativeActorSceneMembership===undefined&&offset===0x200&&nativeFamilyRoomToyKind(state(actor).field0)==='paintcan')return createNativePaintCan(world,createNativeToyUpdateVirtuals(world)).removed(actor,...args);
    if(world?.notifyNativeActorSceneMembership===undefined&&offset===0x1fc&&nativeFamilyRoomToyKind(state(actor).field0)==='paintbrush')return createNativePaintBrush(world,createNativeToyUpdateVirtuals(world)).added(actor,scene);
    if(world?.notifyNativeActorSceneMembership===undefined&&offset===0x200&&['xmasornament','xmaslight'].includes(nativeFamilyRoomToyKind(state(actor).field0)))return createNativeXmasDecoration(world,createNativeToyUpdateVirtuals(world)).removed(actor,...args);
    if(world?.notifyNativeActorSceneMembership===undefined&&state(actor).field0===NATIVE_MINI_GAME_TABLES.root&&[0x1fc,0x200].includes(offset))return createNativeToySceneMembership(world).baseScene(actor,scene,offset===0x1fc); //MiniGame inherits4a7e70/4a7ef0, including its destructor publication.
    if(world?.notifyNativeActorSceneMembership===undefined&&nativeFamilyRoomToyKind(state(actor).field0)==='carpet'&&(offset===0x1fc||offset===0x200))return offset===0x1fc?createNativeSpriteCarpet(world).added(actor,scene):createNativeSpriteCarpet(world).removed(actor,...args);
    if(world?.notifyNativeActorSceneMembership===undefined&&nativeFamilyRoomToyKind(state(actor).field0)==='stol'&&(offset===0x1fc||offset===0x200))return createNativeSpriteStool(world).invoke(actor,state(actor).field0,offset,...args);
    if(world?.notifyNativeActorSceneMembership===undefined&&nativeFamilyRoomToyKind(state(actor).field0)==='danc'&&(offset===0x1fc||offset===0x200))return createNativeYellowCatDancer(world).invoke(actor,state(actor).field0,offset,...args); //Sprite_Danc 499a70/499b60
    if(world?.notifyNativeActorSceneMembership===undefined&&nativeEditorOutlineKind(state(actor).field0))return createNativeToySceneMembership(world).baseScene(actor,scene,offset===0x1fc);
    if(world?.notifyNativeActorSceneMembership===undefined&&offset===0x200&&isNativeCatnipPlantTable(state(actor).field0))return createNativeCatnipPlant(world).removed(actor,...args);
    if(world?.notifyNativeActorSceneMembership===undefined&&isNativeLegacyFeederTable(state(actor).field0)&&(offset===0x1fc||offset===0x200))return createNativeLegacyFeeder(world).invoke(actor,state(actor).field0,offset,...args); //Original Feeder1850/18f0, explicit P4 +200/+204 to P5 +1fc/+200.
    if(world?.notifyNativeActorSceneMembership===undefined && nativeFamilyRoomToyKind(state(actor).field0)==='bowl' && (offset===0x1fc||offset===0x200)) return offset===0x1fc ? createNativeSpriteBowl(world).added(actor,scene) : createNativeSpriteBowl(world).removed(actor,scene); //494e90/494f30
    if(world?.notifyNativeActorSceneMembership===undefined && nativeFamilyRoomToyKind(state(actor).field0)==='hotc' && (offset===0x1fc||offset===0x200)) return offset===0x1fc ? createNativeSpriteHotC(world).added(actor,scene) : createNativeSpriteHotC(world).removed(actor,scene); //49c9a0/49ca00
    if(world?.notifyNativeActorSceneMembership===undefined && offset===0x1fc && nativeFamilyRoomToyKind(state(actor).field0)==='wcan') return createNativeSpriteWateringCan(world).added(actor,scene); //Sprite_WCan 4a64f0
    if(world?.notifyNativeActorSceneMembership===undefined && offset===0x200 && isNativeCoalTable(state(actor).field0))return createNativeCoal(world).removed(actor,scene,0);
    if(world?.notifyNativeActorSceneMembership===undefined && offset===0x200 && isNativeCarrotSeedTable(state(actor).field0))return createNativeCarrotSeed(world).removed(actor,scene); //Carrot module19d0
    if(world?.notifyNativeActorSceneMembership===undefined && offset===0x200 && nativeFamilyRoomToyKind(state(actor).field0)==='seed') return createNativeSpriteSeed(world).removed(actor,scene); //Sprite_Seed 4a26a0
    if(world?.notifyNativeActorSceneMembership===undefined && offset===0x1fc && nativeFamilyRoomToyKind(state(actor).field0)==='vacuum') return createNativeLegacyVacuum(world).added(actor,scene); //Vacuum P4+200 12c0: ToySprite added, then stop all sounds
    if(world?.notifyNativeActorSceneMembership===undefined && offset===0x200 && nativeFamilyRoomToyKind(state(actor).field0)==='redcar')return createNativeToyUpdateVirtuals(world)(actor,state(actor).field0,offset,...args); //Red Toy Car 10002d40: both removal groups use its directional Grabbed film.
    if(world?.notifyNativeActorSceneMembership===undefined && offset===0x200 && nativeFamilyRoomToyKind(state(actor).field0)==='skateboard') return createNativeLegacySkateboard(world,createNativeToyUpdateVirtuals(world)).removed(actor,...args); //Skateboard P4+204 1bb0: ToySprite removal with direction groups
    if(world?.notifyNativeActorSceneMembership===undefined && offset===0x1fc && nativeFamilyRoomToyKind(state(actor).field0)==='musicbox') return createNativeMusicBox(world,createNativeToyUpdateVirtuals(world)).invoke(actor,state(actor).field0,0x1fc,scene); //Music Box 23b0
    if(world?.notifyNativeActorSceneMembership===undefined && offset===0x1fc && (nativeFamilyRoomToyKind(state(actor).field0)||isNativePictureFrameTable(state(actor).field0)||nativeStarterToyKind(state(actor).field0)||nativeAdoptionBallKind(state(actor).field0))) return createNativeToySceneMembership(world).added(actor,scene);
    if(world?.notifyNativeActorSceneMembership===undefined && offset===0x200 && isNativeTreatBoxModuleSlot(state(actor).field0,0x200)) return createNativeSpriteTreatBox(world).invoke(actor,state(actor).field0,0x200,...args); //Bacon and Spider Snacks module +200
    if(world?.notifyNativeActorSceneMembership===undefined && offset===0x200){
      if(nativeFamilyRoomToyKind(state(actor).field0)||isNativePictureFrameTable(state(actor).field0))return createNativeToySceneMembership(world).removedFamily(actor,...args);
      if(nativeStarterToyKind(state(actor).field0))return createNativeEdibleToySceneMembership(world).removed(actor,...args);
      if(nativeAdoptionBallKind(state(actor).field0))return createNativeToySceneMembership(world).removedBall(actor,...args);
    }
    if(world?.notifyNativeActorSceneMembership===undefined&&isNativeEnchantedBoxTable(state(actor).field0)&&[0x1fc,0x200].includes(offset))return createNativeEnchantedBoxPhases(world).invoke(actor,state(actor).field0,offset,...args);
    if(world?.notifyNativeActorSceneMembership===undefined&&(nativeNurseryPropKind(state(actor).field0)||nativeKitchenPropKind(state(actor).field0)||isNativeKitchenCabinetTable(state(actor).field0)))return createNativeToySceneMembership(world).baseScene(actor,scene,offset===0x1fc);
    if (world?.notifyNativeActorSceneMembership !== undefined) return call("notifyNativeActorSceneMembership", actor, offset, ...args);
    if (isNativeFootprintTable(state(actor).field0) || ([0x5b5510, 0x5b7648, 0x5b7e28, 0x5b88c0, 0x5b92d8, 0x5bbe20, 0x5bad18].includes(state(actor).field0?.address)||isNativeUtilitySpriteSubclass(state(actor).field0)) || (state(actor).field0===NATIVE_MOUSE_SPRITE_TABLES.root||isNativeCaseTable(state(actor).field0)||nativeFamilyRoomBackgroundKind(state(actor).field0)||isNativeLairTable(state(actor).field0)||state(actor).field0===NATIVE_HART_TABLES.root||state(actor).field0===NATIVE_CURSOR_TABLES.root||state(actor).field0===NATIVE_BANNER_SPRITE_TABLES.root||isNativeAdoptionBackgroundTable(state(actor).field0)||nativeWeatherSpriteKind(state(actor).field0)||nativeWeatherParticleKind(state(actor).field0)) || isNativeAdoptionSpriteTable(state(actor).field0) || isNativeBreedVtable(state(actor).field0)) {
      const reference = object(state(actor)[offset === 0x200 ? "field3c2c" : "field3c3c"], "constructed held reference");
      if (nil(reference.fieldc)) return; // 4a7ef0/4a7e70 first actual branch
      // AlpoSprite, the pets and these EXE classes keep Added 4a7e70 / Removed 4a7ef0, so a held
      // sprite (a toy a pet carries, deleted by KillTempAlpo) completes there: the Case-host event.
      // MouseSprite 5b7124 keeps them too: a pet taking a Mouse from the hand (+394 4b6c90) removes it with the cursor as holder.
      if ([0x5b5510, 0x5b7648, 0x5b7e28, 0x5b88c0, 0x5b92d8, 0x5bbe20, 0x5bad18].includes(state(actor).field0?.address) || isNativeBreedVtable(state(actor).field0) || state(actor).field0 === NATIVE_MOUSE_SPRITE_TABLES.root)
        return createNativeToySceneMembership(world).baseScene(actor, scene, offset === 0x1fc);
    }
    call("notifyNativeActorSceneMembership", actor, offset, ...args);
  }
  function assignScene(actor, scene) {
    const reference = attachment(actor);
    if (reference.fieldc === scene) return;
    links.detach(reference);
    reference.fieldc = scene;
    if (!nil(scene)) {
      const adjusted = (signed(object(scene.field4, "scene virtual-base table").field4) + 4) | 0;
      if (reference.field0 === NATIVE_ALPO_CONSTRUCTION_VTABLES.attachment) {
        let head;
        if (world?.resolveWorldSceneReferenceHead !== undefined) head = call("resolveWorldSceneReferenceHead", scene, adjusted);
        else {
          const memory = nativeRuntimeMemoryFor(scene), raw = memory?.owner(scene);
          const offset = raw ? memory.bytes(scene).byteOffset - memory.bytes(raw).byteOffset : 0;
          head = offset === 0x3430
            ? object(createNativeActorStorage(memory, raw).execution[`field${(offset + adjusted).toString(16)}`], "constructed Alpo virtual head")
            : object(scene[`field${adjusted.toString(16)}`], "constructed adjusted scene head");
        }
        links.link(reference, head);
      } else call("linkBallStateResource", reference, reference.field0, scene, adjusted);
    }
  }
  function add(scene, actor, index) {
    // Sprite_Hole Host +14 49bdd0 centres and clips the child before Host::AddChild4c1c60.
    if (scene?.field0?.address === 0x5b000c) { const heap = nativeRuntimeMemoryFor(scene); createNativeSpriteHole(world).prepareChild(createNativeActorStorage(heap, heap.owner(scene)), actor); }
    if (attachment(actor).fieldc === scene) return actor;
    object(scene, "scene receiver");
    const fixed = byte(scene.flag109) !== 0, reference = temporary();
    let active = true;
    state(actor).field3b74 = fixed ? signed(index, "scene slot") : signed(scene.field114);
    try {
      links.assign(reference, actor);
      if (fixed) {
        const output = scene.field110, value = reference.fieldc;
        active = false; // native EH scope ends before fixed-slot store
        put(output, signed(index), value);
        retire(reference, true, true);
      } else {
        const value = reference.fieldc;
        const out = appendSlot(sceneVector(scene), false);
        put(out.output, out.index, value);
        active = false;
        retire(reference, true, true);
      }
    } catch (error) {
      if (active && nativeError(error)) links.destroy(reference, 0);
      throw error;
    }
    sceneNotification(scene, 0x28, actor);
    assignScene(actor, scene);
    if (scene.field0 === NATIVE_CASE_TABLES.host) world.nativePetNameTags?.removed?.(actor);
    actorNotification(actor, 0x1fc, scene);
    return actor;
  }
  function remove(scene, actor) {
    const reference = temporary();
    try {
      links.assign(reference, actor);
      object(scene, "scene receiver");
      const count = signed(scene.field114);
      if (count > 0) {
        const output = scene.field110, target = reference.fieldc;
        for (let i = 0; i < count; i++) if (samePointer(at(output, i),target)) { put(output, i, 0); break; }
      }
      sceneNotification(scene, 0x2c, actor);
      const attached = attachment(actor);
      if (!nil(attached.fieldc)) { links.detach(attached); attached.fieldc = null; }
      actorNotification(actor, 0x200, scene);
      // Native inlined normal destructor repairs neighbors only.
      retire(reference, false, false);
      return actor;
    } catch (error) {
      if (nativeError(error)) links.destroy(reference, 0);
      throw error;
    }
  }
  function unavailable(actor) {
    if (world?.isNativeSceneActorUnavailable !== undefined) return byte(call("isNativeSceneActorUnavailable", actor)) !== 0;
    const s = state(actor), table = s.field0; //4c935c captures one virtual receiver table
    // Each footstep builds another snapshot. Match frozen canonical tables in
    // one set lookup before dynamic or mutable table predicates.
    if (isCanonicalUnavailableTable(table) ||
        nativeFamilyRoomToyKind(table) || isNativeFootprintTable(table) ||
        UNAVAILABLE_ADDRESSES.has(table?.address) || isNativeUtilitySpriteSubclass(table)) return byte(s.flag1c8) !== 0;
    return byte(call("isNativeSceneActorUnavailable", actor)) !== 0;
  }
  // Reached flags=2 specialization, with the original capacity pre-reserve,
  // predicate-before-append and post-predicate child reloads. No sort/copy of
  // the source tree, no suppression of native null-after-callback faults.
  function enumerate(scene, vector) {
    object(scene, "enumerated Host");
    const count = signed(scene.field114), before = signed(vector.field4);
    if (count === 0) return 0;
    const capacity = Math.max((count + before) | 0, (before * 2) | 0);
    if (capacity > signed(vector.field8)) reserve(vector, capacity);
    for (let i = 0; i < signed(scene.field114); i++) {
      const child = at(scene.field110, i);
      if (nil(child)) continue;
      if (!unavailable(child)) {
        const source = scene.field110;
        slot(source, i); // captured source slot before reserve
        const out = appendSlot(vector, true);
        const value = at(source, i);
        put(out.output, out.index, value);
      }
      const childAfter = at(scene.field110, i);
      const nested = object(state(childAfter).field3430, "constructed nested Host");
      if (byte(nested.flag8) !== 0) enumerate(nested, vector);
    }
    return (signed(vector.field4) - before) | 0;
  }
  // 4c0c90 flags0: unlike flags2 this passes null slots to the predicate and
  // never recurses through child Hosts. Source slot is captured AFTER the
  // predicate, then retained across any output allocation callback.
  function enumerateFlat(scene, vector, predicate, nativeOutput = null) {
    object(scene, "enumerated Host");
    const count = signed(scene.field114), before = signed(vector.field4);
    if (count === 0) return 0;
    const capacity = Math.max((count + before) | 0, (before * 2) | 0);
    if (capacity > signed(vector.field8)) reserve(vector, capacity);
    byte(scene.flag109); //4c1039 still reads the fixed-slot flag before flag1 test
    let start = 0;
    if (nativeOutput !== null && world?.isNativeSceneActorUnavailable === undefined &&
        world?.invokeNativeWorldScenePredicate === undefined &&
        nativeHeapRecordHasDirectFields(scene, SCENE_FIELDS) &&
        nativeHeapRecordHasDirectFields(vector, VECTOR_FIELDS) &&
        nativeHeapRecordHasDirectFields(nativeOutput.predicate, PRED_FIELDS) &&
        nativeOutput.predicate.field0 === nativeOutput.table) {
      const source = scene.field110, dst = vector.field0;
      const sourceSlots = nativeRuntimePointerSlots(source), dstSlots = nativeRuntimePointerSlots(dst);
      const dstCap = signed(vector.field8);
      let dstLen = signed(vector.field4);
      if (sourceSlots !== null && dstSlots !== null && source !== dst &&
          count <= sourceSlots.count && dstLen + count <= dstCap && dstLen + count <= dstSlots.count) {
        const inverse = nativeOutput.predicate.fieldc === 2;
        const dormancy = world?.nativeWeatherDormancy;
        const nativeChecks = dormancy !== undefined && typeof dormancy.particleData === "function" &&
          typeof dormancy.parkedData === "function" && hasNativeParticleChecks(world);
        const parked = nativeOutput.parked;
        const skipParked = parked !== null && dormancy !== undefined && parked === dormancy.parked && nativeChecks;
        if (dormancy !== undefined && !nativeChecks) {
          // Non-canonical dormancy mock keeps the live callback path.
        } else {
        let fellBack = false;
        for (let i = 0; i < count; i++) {
          const child = sourceSlots.read(i * 4);
          if (nil(child)) continue;
          if (skipParked && dormancy.parkedData(child) !== undefined) continue;
          if (nativeChecks) {
            const pData = dormancy.particleData(child);
            if (pData !== undefined) {
              if (pData.getUint8(0x1c8) !== 0) continue;
              if (!inverse) { dstSlots.write(dstLen * 4, child); dstLen++; }
              continue;
            }
          }
          if (parked !== null && !skipParked) {
            vector.field4 = dstLen;
            start = i; fellBack = true; break;
          }
          const exec = nativeActorStorageExecution(child);
          if (exec !== null && nativeHeapRecordHasDirectFields(exec, ACTOR_UNAVAILABLE_FIELDS) &&
              isCanonicalUnavailableTable(exec.field0)) {
            if (exec.flag1c8 !== 0) continue;
            if (!inverse) { dstSlots.write(dstLen * 4, child); dstLen++; }
            continue;
          }
          vector.field4 = dstLen;
          start = i; fellBack = true; break;
        }
        if (!fellBack) {
          vector.field4 = dstLen;
          return (dstLen - before) | 0;
        }
        }
      }
    }
    for (let i = start; i < signed(scene.field114); i++) {
      const value = at(scene.field110, i);
      const result = predicate(value);
      if (result?.then) fail("synchronous scene predicate");
      if (result === undefined) fail("scene predicate result");
      if (!nil(result) && result !== false) {
        const source = scene.field110;
        slot(source, i);
        grow(vector, (signed(vector.field4) + 1) | 0);
        const nextCount = (signed(vector.field4) + 1) | 0;
        const outStorage = vector.field0;
        vector.field4 = nextCount;
        const outIndex = slot(outStorage, nextCount - 1);
        put(outStorage, outIndex, 0);
        put(outStorage, outIndex, at(source, i));
      }
    }
    return (signed(vector.field4) - before) | 0;
  }
  // Snapshot the same depth-first order as enumerate. With Fast weather,
  // parked and falling weather particles with no child Host read their
  // availability and store their ordinal directly on their bytes.
  // A direct heap-record scene's +114/+110 and pointer slots as last read are
  // kept across null slots and fast-pathed weather particles and read again
  // after any other child.
  function walk(scene, list, datas, dormancy, hasParkedData, hasParticleData) {
    object(scene, "enumerated Host");
    if (signed(scene.field114) === 0) return;
    const direct = nativeHeapRecordHasDirectFields(scene, SCENE_FIELDS);
    let kept = false, count = 0, storage = null, slots = null;
    for (let i = 0; ; i++) {
      if (!kept) {
        count = signed(scene.field114);
        if (!(i < count)) break;
        storage = scene.field110;
        slots = nativeRuntimePointerSlots(storage);
        kept = direct;
      } else if (!(i < count)) break;
      const child = slots !== null && i < slots.count ? slots.read(i * 4) : at(storage, i);
      if (nil(child)) continue;
      if (dormancy !== null) {
        if (hasParticleData) {
          const pData = dormancy.particleData(child);
          if (pData !== undefined && pData.byteLength >= 0x3c84 && pData.getUint8(0x3438) === 0) {
            if (pData.getUint8(0x1c8) === 0) { list.push(child); datas.push(pData); }
            continue;
          }
        } else if (hasParkedData) {
          const data = dormancy.parkedData(child);
          if (data !== undefined) { list.push(child); datas.push(data); continue; }
        } else if (dormancy.parked(child)) {
          list.push(child); datas.push(null); continue;
        }
      }
      kept = false;
      // The ordinary snapshot captures the slot after the availability test.
      if (!unavailable(child)) {
        list.push(dormancy ? child : at(scene.field110, i));
        if (datas !== null) datas.push(undefined);
      }
      const nested = object(state(at(scene.field110, i)).field3430, "constructed nested Host");
      if (byte(nested.flag8) !== 0) walk(nested, list, datas, dormancy, hasParkedData, hasParticleData);
    }
  }
  function collectSnapshot(scene, vector) {
    const temporary = { field0: null, field4: 0, field8: 0 };
    temporary.field0 = allocate(0);
    try {
      enumerate(scene, temporary);
      if (signed(temporary.field4) !== 0) {
        const count = signed(vector.field4);
        const capacity = Math.max((count * 2) | 0, (count + signed(temporary.field4)) | 0);
        if (capacity > signed(vector.field8)) reserve(vector, capacity);
        for (let i = 0; i < signed(temporary.field4); i++) {
          const value = at(temporary.field0, i);
          const out = appendSlot(vector, false);
          put(out.output, out.index, value);
          // Both snapshot vectors are local. Keep the first append and its
          // checks, then copy only verified live actor slots in their order.
          if (i === 0 && count === 0 && temporary.field4 >= 16 &&
              tryCopyNativeActorTail(out.output, temporary.field0, temporary.field4, vector, isNativeBaseActor)) {
            vector.field4 = temporary.field4;
            break;
          }
        }
      }
    } catch (error) {
      if (nativeError(error)) release(temporary.field0);
      throw error;
    }
    release(temporary.field0);
  }
  function collectOrdinals(manager) {
    const initial = object(object(manager, "manager").field4, "current scene reference").fieldc;
    if (nil(initial)) return;
    const output = { field0: null, field4: 0, field8: 0 };
    output.field0 = allocate(0);
    try {
      // 4cda68 reads GLOBAL66a820 after allocation, not the captured argument.
      const global = object(world?.global66a810, "global66a810");
      const current = object(global.field4, "global current scene reference").fieldc;
      // An ordinary browser scene already holds each actor by its pointer.
      // Borrow those actors in order, completing the walk before any stores.
      // Custom allocators and availability callbacks keep the native vectors.
      const weather = world?.nativeWeatherDormancy;
      const dormancy = weather && weather.enabled !== false && (weather.hasParticles || weather.count > 0) ? weather : null;
      if (dormancy || (canBorrowNativeSnapshot(nativeRuntimeMemoryFor(output.field0), world) &&
          world.isNativeSceneActorUnavailable === undefined)) {
        const list = [];
        if (dormancy !== null) {
          const datas = [];
          const hasParticleData = world.isNativeSceneActorUnavailable === undefined &&
            typeof dormancy.particleData === "function" && hasNativeParticleChecks(world);
          walk(current, list, datas, dormancy, typeof dormancy.parkedData === "function", hasParticleData);
          for (let i = 0; i < list.length; i++) {
            const data = datas[i];
            if (data !== undefined) {
              if (data !== null) { if (data.getInt32(0x3b94, true) !== i) data.setInt32(0x3b94, i, true); }
              else dormancy.ordinal(list[i], i);
            } else state(list[i]).field3b94 = i;
          }
        } else {
          walk(current, list, null, null, false, false);
          for (let i = 0; i < list.length; i++) state(list[i]).field3b94 = i;
        }
      } else {
        collectSnapshot(current, output);
        for (let i = 0; i < signed(output.field4); i++) state(at(output.field0, i)).field3b94 = i;
      }
    } catch (error) {
      if (nativeError(error)) release(output.field0);
      throw error;
    }
    release(output.field0);
  }
  // Oberon::AddToCurrentArea4cdec0. Even transfer to the SAME current
  // scene removes first; removal callbacks can replace the current scene.
  function addToCurrent(manager, actor, index) {
    const previous = attachment(actor).fieldc;
    if (!nil(previous)) remove(previous, actor);
    add(object(object(manager, "manager").field4, "current scene reference").fieldc, actor, index);
    collectOrdinals(manager);
    return actor;
  }
  // Oberon::MoveToArea4cdf00 captures the explicit target argument; unlike
  // AddToCurrent it does not reload manager.current after removal callbacks.
  function moveToArea(manager, actor, scene, index) {
    const previous = attachment(actor).fieldc;
    if (!nil(previous)) remove(previous, actor);
    add(scene, actor, index);
    collectOrdinals(manager);
    return actor;
  }
  function trimEmptyTail(scene) {
    let count=scene.field114;
    while(count>0&&nil(at(scene.field110,count-1)))count--;
    scene.field114=count;
  }
  // A room-set change replaces the room beneath a toy. A native removal
  // or pickup dispatch would also unhang ornaments, empty bowls and reset
  // seed state. Rebind the original child pointer and its embedded smart
  // reference while retaining its full rectangle and gameplay state.
  function rebindEquivalentArea(actor, scene) {
    const previous=attachment(actor).fieldc;
    if(nil(previous)||previous.flag109||scene.flag109)fail("dynamic room child list");
    let index=0;
    while(index<previous.field114&&!samePointer(at(previous.field110,index),actor))index++;
    if(index===previous.field114)fail("room child slot");
    trimEmptyTail(scene);
    const slot=appendSlot(sceneVector(scene),false);
    put(slot.output,slot.index,at(previous.field110,index));
    put(previous.field110,index,0);
    trimEmptyTail(previous);
    state(actor).field3b74=slot.index;
    assignScene(actor,scene);
  }
  const api = { add, remove, collectOrdinals, addToCurrent, moveToArea, rebindEquivalentArea, enumerateFlat, isActorUnavailable: unavailable };
  if (cacheable) membershipCache.set(world, api);
  return api;
}
