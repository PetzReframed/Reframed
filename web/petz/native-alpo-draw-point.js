import {isMountedWallDecoration} from './native-wall-decorations.js';
import {isNativeMiniGameTable} from './native-mini-game-tables.js';
import {isNativeEditorAreaTable} from './native-editor-area-construction.js';
import {nativeEditorOutlineKind} from './native-editor-outline.js';
import {isNativeUtilitySpriteTable} from './native-utility-sprite-tables.js';
import {isNativeSceneAreaTable} from './native-scene-area-tables.js';
import {createNativeAreaWorldBoundary} from './native-area-world-boundary.js';
import {nativeKitchenPropKind} from './native-kitchen-prop-tables.js';
import {isNativeEnchantedBoxTable} from './native-enchanted-box-construction.js';
import {nativeNurseryPropKind} from './native-nursery-prop-construction.js';
import {isNativeNurseryAreaTable} from './native-nursery-construction.js';
import {isNativeFootprintTable} from './native-footprint.js';
import {NATIVE_MOUSE_SPRITE_TABLES} from './native-mouse-sprite-construction.js';
import {NATIVE_BANNER_SPRITE_TABLES} from './native-banner-sprite-construction.js';
import {nativeFamilyRoomToyKind} from './native-family-room-toy-construction.js';
import {isNativeFamilyRoomAreaTable} from './native-family-room-construction.js';
import {isNativePictureFrameTable} from './native-family-room-picture-frame.js';
import {isNativeCaseTable} from './native-case-construction.js';
import {nativeFamilyRoomBackgroundKind} from './native-family-room-background.js';
import {isNativeLairTable} from './native-family-room-lair.js';
import {NATIVE_HART_TABLES} from './native-hart-construction.js';
import {nativeWeatherSpriteKind} from './native-weather-sprite-construction.js';
import {nativeWeatherParticleKind} from './native-weather-particles.js';
import {isNativeAdoptionAreaTable} from './native-download-area-construction.js';
import {isNativeAdoptionBackgroundTable} from './native-adoption-background-construction.js';
import {nativeStarterToyKind} from './native-adoption-starter-toy-construction.js';
import {nativeAdoptionBallKind} from './native-adoption-ball-construction.js';
import { NATIVE_UTILITY_SPRITE_VTABLES } from "./native-pet-utility-sprites.js";
import { isNativeBreedVtable } from './native-breed-startup-values.js';
import { castNativeStartupArea, castNativeStartupAlpoSprite, nativePetStartupWorldReferencesFor } from './native-pet-startup-world-references.js';
import { NATIVE_AREA_TABLES } from './native-area-construction.js';
import {NATIVE_SPECIAL_AREA_TABLES} from './native-special-area-construction.js';
import {isNativePlaypenAreaTable} from './native-playpen-area-tables.js';
import { createNativeReferenceLink } from './native-reference-link.js';
import { nativeRuntimeMemoryFor } from '../shared/native-runtime-memory.js';
import { createNativeHeapRecordViews, nativePlainHeapRecord } from './native-actor-storage.js';
import { isNativeAdoptionSpriteTable } from './native-adoption-sprite-construction.js';
import { createNativeRegionAdd } from './native-region-add.js';
import {isNativeKitchenCabinetTable} from './native-kitchen-cabinet.js';

// SetDrawPt4a80a0, Dirty4a7d00, Clip4a83a0. All callbacks are synchronous.
// Unknown virtuals: invokeNativeDrawPointVirtual(receiver,capturedTable,slot,...args).
// Optional dispatchNativeAlpoDrawPoint overrides the actor's own virtual calls.
// Unknown Host->Alpo RTTI: castNativeDrawPointAlpo(host). Area RTTI uses the
// shared castNativeStartupArea contract. Dirty parent+44 receives member+160,
// not a copied rectangle. Area/Crib+f0 uses4aeab0's expanded shell rectangle;
// unknown parent and scene virtuals remain explicit.
const fail = name => { throw new Error(`Native Alpo draw point requires ${name}.`); };
const object = value => { if (!value || typeof value !== 'object') fail('live record'); return value; };
const nil = value => value === null || value === 0;
const integer = value => { if (!Number.isInteger(value) || value < -2147483648 || value > 2147483647) fail('signed DWORD'); return value; };
const midpoint = (a, b) => { const sum = (integer(a) + integer(b)) | 0; return ((sum - (sum >> 31)) | 0) >> 1; };
const copy = source => ({ field0: integer(source.field0), field8: integer(source.field8),
  field4: integer(source.field4), fieldc: integer(source.fieldc) });
function write(target, source) {
  target.field0 = integer(source.field0); target.field8 = integer(source.field8);
  target.field4 = integer(source.field4); target.fieldc = integer(source.fieldc);
}
// Speed pass: the three rectangle projections are literal accessor objects over
// the live fields (own and enumerable, field0/4/8/c in that order), not four
// defineProperty calls on formatted keys per projection; tables and loops below
// are module constants, and the breed root (every pet frame) is tested first.
const MEMBER160_POINTERS = Object.freeze([0, 0xc, 0x2c]);
const DRAW_POINT_ADDRESSES = new Set([0x5b5510, 0x5b7e28, 0x5b88c0, 0x5b92d8, 0x5b64c8, 0x5bad18, 0x5b9e98]);
const CLIP_EDGES = [['field8', 'field0', true], ['fieldc', 'field4', true], ['field0', 'field8', false], ['field4', 'fieldc', false]];
const rectangle140 = s => ({ get field0() { return s.field140; }, set field0(value) { s.field140 = value; },
  get field4() { return s.field144; }, set field4(value) { s.field144 = value; },
  get field8() { return s.field148; }, set field8(value) { s.field148 = value; },
  get fieldc() { return s.field14c; }, set fieldc(value) { s.field14c = value; } });
const rectangle160 = s => ({ get field0() { return s.field160; }, set field0(value) { s.field160 = value; },
  get field4() { return s.field164; }, set field4(value) { s.field164 = value; },
  get field8() { return s.field168; }, set field8(value) { s.field168 = value; },
  get fieldc() { return s.field16c; }, set fieldc(value) { s.field16c = value; } });
const rectangle3bb0 = s => ({ get field0() { return s.field3bb0; }, set field0(value) { s.field3bb0 = value; },
  get field4() { return s.field3bb4; }, set field4(value) { s.field3bb4 = value; },
  get field8() { return s.field3bb8; }, set field8(value) { s.field3bb8 = value; },
  get fieldc() { return s.field3bbc; }, set fieldc(value) { s.field3bbc = value; } });
export const isNativeAlpoDrawPointTable = table => isNativeMiniGameTable(table) || nativeEditorOutlineKind(table) || isNativeEnchantedBoxTable(table) || isNativeKitchenCabinetTable(table) || (nativeNurseryPropKind(table)||nativeKitchenPropKind(table)) || isNativeFootprintTable(table) || table===NATIVE_MOUSE_SPRITE_TABLES.root || isNativeCaseTable(table) || nativeFamilyRoomBackgroundKind(table) || isNativeLairTable(table) || table === NATIVE_HART_TABLES.root || nativeWeatherSpriteKind(table) || nativeWeatherParticleKind(table) || isNativeAdoptionBackgroundTable(table) || (nativeFamilyRoomToyKind(table)||isNativePictureFrameTable(table)||nativeStarterToyKind(table)) || nativeAdoptionBallKind(table) || isNativeUtilitySpriteTable(table) || isNativeBreedVtable(table) || isNativeAdoptionSpriteTable(table) || DRAW_POINT_ADDRESSES.has(table?.address);

const supported = table=>isNativeBreedVtable(table)||table===NATIVE_BANNER_SPRITE_TABLES.root||isNativeAlpoDrawPointTable(table);

export function createNativeAlpoDrawPoint(actor, world) {
  const s = object(actor.execution);
  function call(name, ...args) {
    const callback = world[name];
    if (typeof callback !== 'function') fail(name);
    const result = callback.call(world, ...args);
    if (result?.then) fail(`synchronous ${name}`);
    return result;
  }
  function rectangle(offset) {
    return offset === 0x140 ? rectangle140(s) : offset === 0x3bb0 ? rectangle3bb0(s) : rectangle160(s);
  }
  function virtual(slot, ...args) {
    const table = s.field0;
    if (world.dispatchNativeAlpoDrawPoint !== undefined) return call('dispatchNativeAlpoDrawPoint', actor, table, slot, ...args);
    if (!supported(table)) return call('invokeNativeDrawPointVirtual', actor, table, slot, ...args);
    if (slot === 0x28) return rectangle(0x140); //420c10
    if (slot === 0x4c) return dirty(...args);
    if (slot === 0x160) return s.flag3665; //420620
    if (slot === 0x208) return clip();
    if (slot === 0x228) { //420970, native left/right/top/bottom short circuit
      const rect = rectangle(0x3bb0);
      return rect.field0 || rect.field8 || rect.field4 || rect.fieldc ? rect : virtual(0x28);
    }
    if (slot === 0x22c) { write(rectangle(0x3bb0), args[0]); return; } //4209a0
    fail(`virtual ${slot.toString(16)}`);
  }
  // __RTDynamicCast(Host -> AlpoSprite) by the Host's RTTI shape (castNativeStartupAlpoSprite): the
  // sprite owning a Host at +3430/+3450, null for an Area or the bare Host; only an unknown table at +0
  // reaches castNativeDrawPointAlpo.
  function castParent(host) {
    return castNativeStartupAlpoSprite(host, unknown => call('castNativeDrawPointAlpo', unknown));
  }
  function member160() {
    const heap = nativeRuntimeMemoryFor(actor);
    if (heap) return nativePlainHeapRecord(heap, actor, 0x160, 0x34, MEMBER160_POINTERS);
    return rectangle(0x160);
  }
  function parentVirtual(parent, table, slot, ...args) {
    if (world.invokeNativeDrawPointVirtual !== undefined || !supported(table)) return call('invokeNativeDrawPointVirtual', parent, table, slot, ...args);
    return createNativeAlpoDrawPoint(parent, world).forwardDirty(slot, ...args);
  }
  //4207b0(+48) and420840(+44): propagate to the live parent's parent;
  //the outermost Alpo owns the actual region47b240. RTTI is evaluated twice.
  function forwardDirty(slot, source, value) {
    if (slot !== 0x44 && slot !== 0x48) fail('dirty region virtual44/48');
    if (!nil(castParent(s.field3b64))) {
      const parent = object(castParent(s.field3b64)), table = object(parent.execution).field0;
      return parentVirtual(parent, table, slot, source, value);
    }
    if ((value & 255) !== 0) s.flag137 = 1;
    const add = createNativeRegionAdd(world), target = member160();
    if (slot === 0x48) return add.add(target, source);
    let index = 0;
    for (;;) {
      const manager = source.field2c;
      const count = nil(manager) ? source.field4 : call('invokeNativeDrawPointRegionVirtual', manager, manager.field0, 8, source.field30);
      if (index >= count) break;
      const current = source.field2c;
      let rect;
      if (!nil(current)) rect = call('invokeNativeDrawPointRegionVirtual', current, current.field0, 0x10, source.field30);
      else {
        const allocation = source.field0, heap = nativeRuntimeMemoryFor(allocation);
        if (!heap) fail('actual source region rectangle storage');
        rect = nativePlainHeapRecord(heap, allocation, Math.imul(index, 16), 16);
      }
      add.add(target, rect); index++;
    }
    return source;
  }
  function dirty(value) {
    integer(value);
    const first = castParent(s.field3b64);
    if (!nil(first)) {
      if (s.flag13c !== 0) {
        const parent = object(castParent(s.field3b64)), table = object(parent.execution).field0;
        const rect = virtual(0x28);
        parentVirtual(parent, table, 0x48, rect, value);
      }
      const parent = object(castParent(s.field3b64)), table = object(parent.execution).field0;
      parentVirtual(parent, table, 0x44, member160(), value);
      return value & 255;
    }
    if ((value & 255) !== 0) s.flag137 = 1;
    s.flag13c = 1;
    return value & 255;
  }
  function currentScene() {
    const scene = world.global66a820;
    if (scene === undefined) fail('global66a820');
    return scene;
  }
  function sceneBounds(scene, bounds) {
    const table = scene.field0;
    if (world.invokeNativeDrawPointVirtual !== undefined ||
        (table !== NATIVE_AREA_TABLES.root && table !== NATIVE_AREA_TABLES.crib && table !== NATIVE_SPECIAL_AREA_TABLES.screenSaver && table !== NATIVE_SPECIAL_AREA_TABLES.transitory && !isNativePlaypenAreaTable(table) && !isNativeAdoptionAreaTable(table) && !isNativeEditorAreaTable(table) && !(isNativeFamilyRoomAreaTable(table)||(isNativeNurseryAreaTable(table)||isNativeSceneAreaTable(table))))) {
      return call('invokeNativeDrawPointVirtual', scene, table, 0xf0, bounds);
    }
    // The room's GetWorldBoundary (+f0): its own body, or Area4aeab0, which copies the live shell RECT in
    // left/right/top/bottom order and inflates each edge by200 with signed DWORD wrap (native-area-world-boundary.js).
    const shellRect = object(object(call('getScriptCallbackGlobals', actor)).field2ac);
    createNativeAreaWorldBoundary(world).invoke(scene, table, bounds, { left: integer(shellRect.left), right: integer(shellRect.right), top: integer(shellRect.top), bottom: integer(shellRect.bottom) });
  }
  function clip() {
    // The heart grows over eleven frames. Keep the announcement inside the
    // visible client on each new frame and on resize, even for a fixed sprite.
    if (s.field0 === NATIVE_HART_TABLES.root) {
      const room = world.getShlGlobals?.().field2ac;
      if (room && room.right > room.left && room.bottom > room.top) {
        const dx = Math.max(room.left - s.field140, Math.min(0, room.right - s.field148));
        const dy = Math.max(room.top - s.field144, Math.min(0, room.bottom - s.field14c));
        if (dx || dy) {
          s.field140 += dx; s.field148 += dx; s.field144 += dy; s.field14c += dy;
          // A resize can happen after playback stops refreshing the button.
          s.field3c60 += dx; s.field3c68 += dx; s.field3c64 += dy; s.field3c6c += dy;
          s.flag3bcc = 1; virtual(0x4c, 1);
        }
        return;
      }
    }
    const enabled = virtual(0x160);
    if (!Number.isInteger(enabled) && typeof enabled !== 'boolean') fail('virtual160 byte');
    if ((Number(enabled) & 255) === 0) return;
    const attachment = s.field3b64;
    if (nil(attachment) || nil(castNativeStartupArea(attachment, world))) return;
    // A full Classic client can still be narrower than the previous room.
    // Keep wall coordinates through entry and subsequent offscreen checks.
    if (isMountedWallDecoration(s) && !isNativePlaypenAreaTable(attachment.field0)) return;
    // A cropped viewport also keeps other fixed sprites and ledge occupants.
    if (world.nativeRoomViewportCropped === true && nil(s.field3c38) &&
        (s.flag3669 === 0 || !nil(s.field367c))) return;
    // Entry may still have an intro's narrow viewport while wider artwork
    // loads. Retained ledge mounts already belong to the destination room.
    if (world.keepWideRoomLedgePosition?.(actor)) return;
    // Port design (docs petz/world/playpen.md#leaving-the-playpen): the WM_SIZE that puts the room's window back as the
    // Playpen is left (browser-native-stage.js) leaves the Playpen's sprites where they are, kept for the next visit.
    // The next room's entry holds the Case to its own client, as every entry does.
    if (world.nativePlaypenLeave === true && !nil(currentScene()) && isNativePlaypenAreaTable(object(currentScene()).field0)) return;
    let bounds;
    if (!nil(currentScene())) {
      let different;
      if (world.nativeWeatherDormancy?.enabled && nativeWeatherParticleKind(s.field0) && 'global66ab54' in world) {
        different = actor !== world.global66ab54;
      } else {
        const reference = nativePetStartupWorldReferencesFor(world).caseReference();
        different = actor !== reference.fieldc;
        createNativeReferenceLink(world).destroy(reference, 0);
      }
      // Port deviation (docs petz/world/playpen.md#a-smaller-playpen): in the Playpen, while its stage is resized
      // (browser-native-stage.js) and while it is entered (native-playpen-area.js), FixSpritesOffscreen (4ce3a0) holds
      // every sprite, toy and pet, to the client itself, as this clip holds the Case, not to the world boundary 200
      // pixels around it, so a smaller Playpen leaves nothing out of view. Every other clip, there and in every other
      // room, keeps the boundary: a pet may walk past the edge and back as in the original. A room's visible crop
      // uses the same pull-back while nativeRoomResize is set, without changing the drawing surface's origin.
      if (different && world.nativeRoomResize !== true && !(isNativePlaypenAreaTable(object(currentScene()).field0) && world.nativePlaypenResize === true)) {
        const scene = object(currentScene()); bounds = {};
        sceneBounds(scene, bounds);
      }
    }
    if (bounds === undefined) {
      const rect = object(object(call('getScriptCallbackGlobals', actor)).field2ac);
      // Shell stores its RECT with named edges, unlike native field-offset views.
      bounds = { field0: integer(rect.left), field8: integer(rect.right), field4: integer(rect.top), fieldc: integer(rect.bottom) };
    }
    const rect = copy(object(virtual(0x28))), auxiliary = copy(object(virtual(0x228)));
    const oldX = midpoint(rect.field0, rect.field8), oldY = midpoint(rect.field4, rect.fieldc);
    let changed = false;
    for (const [edge, opposite, high] of CLIP_EDGES) {
      const limit = integer(bounds[edge]);
      if (high ? rect[edge] > limit : rect[edge] < limit) {
        const delta = (limit - rect[edge]) | 0;
        rect[opposite] = (rect[opposite] + delta) | 0; rect[edge] = (rect[edge] + delta) | 0;
        changed = true;
      }
    }
    if (!changed) return;
    s.flag3bcc = 1; write(rectangle(0x140), rect); virtual(0x4c, 1);
    if (!(auxiliary.field0 || auxiliary.field8 || auxiliary.field4 || auxiliary.fieldc)) return;
    const dx = (midpoint(rect.field0, rect.field8) - oldX) | 0, dy = (midpoint(rect.field4, rect.fieldc) - oldY) | 0;
    auxiliary.field0 = (auxiliary.field0 + dx) | 0; auxiliary.field4 = (auxiliary.field4 + dy) | 0;
    auxiliary.field8 = (auxiliary.field8 + dx) | 0; auxiliary.fieldc = (auxiliary.fieldc + dy) | 0;
    virtual(0x22c, auxiliary);
  }
  function setDrawPoint(output, x, y) {
    object(output); integer(x); integer(y);
    s.flag3bcc = 1;
    s.field3bb0 = 0; s.field3bb4 = 0; s.field3bb8 = 0; s.field3bbc = 0;
    const right = integer(s.field148), left = integer(s.field140), top = integer(s.field144);
    const mx = midpoint(right, left), my = midpoint(integer(s.field14c), top);
    const dx = (x - mx) | 0, dy = (y - my) | 0;
    s.field144 = (integer(s.field144) + dy) | 0;
    const bottom = (integer(s.field14c) + dy) | 0;
    s.field140 = (left + dx) | 0; s.field148 = (right + dx) | 0; s.field14c = bottom;
    virtual(0x4c, 1); virtual(0x208);
    const endRight = integer(s.field148), endLeft = integer(s.field140), endTop = integer(s.field144);
    const resultX = midpoint(endRight, endLeft), resultY = midpoint(s.field14c, endTop);
    world.noteWideRoomMove?.(actor,mx,my,resultX,resultY);
    output.field0 = resultX; output.field4 = resultY;
    return output;
  }
  function setDrawRect(source) {
    //4a8040: clear auxiliary bounds before reading the potentially aliased input.
    s.flag3bcc = 1;
    s.field3bb0 = 0; s.field3bb4 = 0; s.field3bb8 = 0; s.field3bbc = 0;
    const track=world.wideRoomActive?.()===true;
    const previousX=track?midpoint(s.field148,s.field140):0;
    const previousY=track?midpoint(s.field14c,s.field144):0;
    write(rectangle(0x140), object(source));
    virtual(0x4c, 1); virtual(0x208);
    if(track)world.noteWideRoomMove(actor,previousX,previousY,midpoint(s.field148,s.field140),midpoint(s.field14c,s.field144));
    return rectangle(0x140);
  }
  return { setDrawPoint, setDrawRect, dirty, clip, forwardDirty, castParent };
}
