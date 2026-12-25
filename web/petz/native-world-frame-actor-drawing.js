import {createNativeKitchenPropPhases} from './native-kitchen-prop-phases.js';
import {nativeKitchenPropKind} from './native-kitchen-prop-tables.js';
import {isNativeFootprintTable,createNativeFootprint} from './native-footprint.js';
import {createNativeHartDrawing} from './native-hart-drawing.js';
import {NATIVE_HART_TABLES} from './native-hart-construction.js';
import {NATIVE_BANNER_SPRITE_TABLES} from './native-banner-sprite-construction.js';
import {createNativeBannerDrawing} from './native-banner-drawing.js';
import {isNativeCaseTable} from './native-case-construction.js';
import {createNativeCaseDrawing} from './native-case-drawing.js';
import {isNativeLairTable} from './native-family-room-lair.js';
import {createNativeLairPhases} from './native-lair-phases.js';
import {nativeFamilyRoomToyKind} from './native-family-room-toy-construction.js';
import {isNativePictureFrameTable} from './native-family-room-picture-frame.js';
import {createNativeFamilyRoomToyPhases} from './native-family-room-toy-phases.js';
import {nativeFamilyRoomBackgroundKind} from './native-family-room-background.js';
import {createNativeFamilyRoomBackgroundPhases} from './native-family-room-background-phases.js';
import {NATIVE_CURSOR_TABLES} from './native-cursor-construction.js';
import {createNativeCursorDrawing} from './native-cursor-drawing.js';
import {nativeWeatherParticleKind} from './native-weather-particles.js';
import {wideDoorBounds} from './native-wide-kitchen-door.js';
import {wideBeachWaveBounds} from './native-wide-beach-wave.js';
import {forWideWeatherCopies,outdoorWeatherField} from './native-wide-weather.js';
import {createNativeWeatherParticleDrawing} from './native-weather-particle-drawing.js';
import {NATIVE_DOOR_TABLES} from './native-adoption-door.js';
import {createNativeAdoptionDoorDrawing} from './native-adoption-door-drawing.js';
import {isNativeAdoptionSpriteTable} from './native-adoption-sprite-construction.js';
import {createNativeAdoptionSpriteDrawing} from './native-adoption-sprite-drawing.js';
import {isNativeToyDrawingTable,createNativeToyDrawing,drawProjectedWeatherSprite} from './native-toy-drawing.js';
import {NATIVE_MOUSE_SPRITE_TABLES} from './native-mouse-sprite-construction.js';
import {nativeStarterToyKind} from './native-adoption-starter-toy-construction.js';
import {nativeAdoptionBackgroundKind} from './native-adoption-background-construction.js';
import {createNativeAdoptionBackgroundDrawing} from './native-adoption-background-drawing.js';
import { createNativePetDrawing } from './native-pet-drawing.js';
import { isNativeBreedVtable } from './native-breed-startup-values.js';
import { nativeRuntimeMemoryFor, nativeRuntimeSpan } from '../shared/native-runtime-memory.js';
import { createNativeHeapRecordViews, nativePlainHeapRecord, nativeHeapRecordHasDirectFields } from './native-actor-storage.js';
import {createNativeKitchenCabinet,isNativeKitchenCabinetTable} from './native-kitchen-cabinet.js';
import {nativeEditorOutlineKind} from './native-editor-outline.js';
import {createNativeEditorObjects} from './native-editor-objects.js';

//48f780..48f99d: union current bounds with dirty-region bounds, clip each draw,
//then invoke the live actor's completion virtual. Pixel/actor virtuals are real
//dispatch dependencies; this coordinator does not substitute a rendered actor.
const nil = value => value === null || value === 0;
// Frozen, so nativePlainHeapRecord keeps its layout key.
const STATE_POINTERS = Object.freeze([0]);
const REGION_FIELDS = Object.freeze(['field0','field4','field2c']);
const LAZY_SCRATCH = new Uint8Array(0);
const STATIC_ALPO_KITCHEN_PROPS = new Set(['circusprop','circusart','window','yardleaf','yardprop','atcloudy','bhcloud','bhplane','ssship','fcbook','salonweather','salondoor','saloncloudy','salontub','salonhandle','salonbubbles','salonsuds','salonhead','vaselid','atmonkey','atweather','fcarm','fcknight']);
const SNOW_ALPO_KITCHEN_PROPS = new Set(['snowlights','snowsmoke','snowtree','snowgeesens','snowgeeseew']);
const empty = r => r.field0 === 0 && r.field8 === 0 && r.field4 === 0 && r.fieldc === 0;
const copy = (a, b) => { a.field0 = b.field0; a.field8 = b.field8; a.field4 = b.field4; a.fieldc = b.fieldc; };
const equal = (a, b) => a.field0 === b.field0 && a.field4 === b.field4 && a.field8 === b.field8 && a.fieldc === b.fieldc;
function readActorTable(memory, actor, directSpan, directTableAligned, state) {
  if (directTableAligned) {
    if (!directSpan.life.freed && directSpan.direct()) {
      const w = directSpan.data.getUint32(0, true);
      return directSpan.resolveWord ? directSpan.resolveWord(w) : directSpan.resolvePointer(w);
    }
    return memory.readPointer(actor, 0);
  }
  return directSpan ? memory.readPointer(actor, 0) : state.field0;
}
function isGuaranteedNoOpDraw(world, table, span) {
  const kitchen = nativeKitchenPropKind(table);
  if (kitchen) {
    if (kitchen === 'snowground' || kitchen === 'fcarmor') return true;
    if (kitchen === 'ocslalom') return world.invokeNativeObstacleCourseChildVirtual === undefined;
    if (kitchen === 'snowlights') {
      return world.invokeNativeSnowScenePropVirtual === undefined && span !== null && span.length > 0x3c60 && span.bytes[0x3c60] === 0;
    }
    return false;
  }
  const familyBg = nativeFamilyRoomBackgroundKind(table);
  if (familyBg === 'foreground') {
    return Boolean(world.wideFamilyWindowActive?.()) || (world.restoredFamilyRoom === true && span !== null && span.length > 0x3c60 && span.bytes[0x3c60] === 0);
  }
  if (familyBg === 'weather') {
    return span !== null && span.length > 0x3c60 && span.bytes[0x3c60] === 0;
  }
  return false;
}
function isNoOpMotionActor(world, table, span) {
  return nativeWeatherParticleKind(table) !== null || isGuaranteedNoOpDraw(world, table, span);
}
const staticMotionTableClass = new WeakMap();
function classifyStaticMotionTable(table) {
  if (!table || typeof table !== 'object') return 0;
  let kind = staticMotionTableClass.get(table);
  if (kind !== undefined) return kind;
  if (isNativeCaseTable(table) || nativeAdoptionBackgroundKind(table) !== null || table === NATIVE_DOOR_TABLES.root) kind = 1;
  else if (isNativeBreedVtable(table) || table === NATIVE_MOUSE_SPRITE_TABLES.root || nativeStarterToyKind(table) !== null) kind = 2;
  else {
    const familyBg = nativeFamilyRoomBackgroundKind(table);
    if (familyBg === 'weather') kind = 3;
    else if (familyBg) kind = 4;
    else if (isNativeAdoptionSpriteTable(table) || isNativeLairTable(table)) kind = 5;
    else if (isNativeKitchenCabinetTable(table)) kind = 6;
    else {
      const familyToy = nativeFamilyRoomToyKind(table);
      if (familyToy) kind = familyToy === 'menorah' ? 0 : 5;
      else {
        const kitchen = nativeKitchenPropKind(table);
        if (kitchen && STATIC_ALPO_KITCHEN_PROPS.has(kitchen)) kind = 5;
        else if (kitchen && SNOW_ALPO_KITCHEN_PROPS.has(kitchen)) kind = 7;
        else kind = 0;
      }
    }
  }
  staticMotionTableClass.set(table, kind);
  return kind;
}
function fillStaticMotionHint(world, actor, table, bounds, target, directSpan) {
  const kind = classifyStaticMotionTable(table);
  if (kind === 0) return null;
  if (kind === 1) { target.bounds = bounds; target.film = null; target.originalPaint = false; return target; }
  if (kind === 2) {
    if (world.drawNativeBallz459140 !== undefined) return null;
    target.bounds = bounds; target.film = null; target.originalPaint = false; return target;
  }
  if (kind === 3 || kind === 4) {
    if (world.drawNativeFamilyRoomAlpo !== undefined) return null;
    if (kind === 3 && (world.restoredFamilyRoom === true || world.wideFamilyWindowActive?.())) {
      target.bounds = bounds; target.film = null; target.originalPaint = false; return target;
    }
  } else if (kind === 6 && world.wideKitchenDoorFor?.(actor)) return null;
  else if (kind === 7 && world.invokeNativeSnowScenePropVirtual !== undefined) return null;
  let rawFilm;
  if (directSpan && directSpan.length >= 0x3c28 && !(directSpan.bytes.byteOffset & 3) && !directSpan.life.freed && directSpan.direct()) {
    const w = directSpan.data.getUint32(0x3c24, true);
    rawFilm = w === 0 ? null : (directSpan.resolveWord ? directSpan.resolveWord(w) : directSpan.resolvePointer(w));
  } else {
    rawFilm = actor && actor.execution ? actor.execution.field3c24 : null;
  }
  const validFilm = rawFilm !== null && typeof rawFilm === 'object' && !(rawFilm instanceof Uint8Array) ? rawFilm : null;
  if (!validFilm) return null;
  target.bounds = bounds; target.film = validFilm; target.originalPaint = true; return target;
}
function isStrictlyClippedTextureProp(table) {
  const kitchen = nativeKitchenPropKind(table);
  if (kitchen) return kitchen !== 'sink' && kitchen !== 'salonclosetcase';
  return Boolean(nativeFamilyRoomBackgroundKind(table) || nativeAdoptionBackgroundKind(table) || isNativeAdoptionSpriteTable(table) || isNativeLairTable(table));
}
// The +74/+50 drawing owner of each verified sprite table; Pet drawing takes the rest.
export const nativeFrameActorDrawingFactory = table => nativeEditorOutlineKind(table)?createNativeEditorObjects:isNativeFootprintTable(table)?createNativeFootprint:table===NATIVE_HART_TABLES.root?createNativeHartDrawing:table===NATIVE_BANNER_SPRITE_TABLES.root?createNativeBannerDrawing:isNativeCaseTable(table)?createNativeCaseDrawing:isNativeLairTable(table)?createNativeLairPhases:nativeFamilyRoomToyKind(table)||isNativePictureFrameTable(table)?createNativeFamilyRoomToyPhases:nativeFamilyRoomBackgroundKind(table)?createNativeFamilyRoomBackgroundPhases:nativeAdoptionBackgroundKind(table)?createNativeAdoptionBackgroundDrawing:isNativeAdoptionSpriteTable(table)?createNativeAdoptionSpriteDrawing:table===NATIVE_DOOR_TABLES.root?createNativeAdoptionDoorDrawing:table===NATIVE_CURSOR_TABLES.root?createNativeCursorDrawing:nativeWeatherParticleKind(table)?createNativeWeatherParticleDrawing:isNativeKitchenCabinetTable(table)?createNativeKitchenCabinet:nativeKitchenPropKind(table)?createNativeKitchenPropPhases:isNativeToyDrawingTable(table)?createNativeToyDrawing:null;
// A verified sprite table (one drawn here, or a pet's), cached per table. Every AlpoSprite class holds
// DrawStacked 48d230 at +70 and the same +10c/+28/+3c/+44/+48 bodies (tests/petz/test_native_held_sprite_drawing.py).
const verified = new WeakMap();
export const isNativeFrameActorTable = table => {
  if (table === null || typeof table !== 'object') return false;
  let value = verified.get(table);
  if (value === undefined) { value = nativeFrameActorDrawingFactory(table) !== null || isNativeBreedVtable(table) || [0x5b7e28, 0x5b88c0, 0x5b92d8].includes(table.address); verified.set(table, value); }
  return value;
};
export function createNativeWorldFrameActorDrawing(world) {
  const fail = name => { throw new Error(`Native world actor drawing requires ${name}.`); };
  const call = (name, ...args) => {
    if (typeof world[name] !== 'function') fail(name);
    const value = world[name].call(world, ...args); if (value?.then) fail(`synchronous ${name}`); return value;
  };
  function record(owner, offset, length, pointers = []) {
    const memory = nativeRuntimeMemoryFor(owner); if (!memory) fail('actual heap storage');
    const views = createNativeHeapRecordViews(memory, owner);
    for (const n of pointers) views.pointers.add(offset + n);
    return views.record(offset, length);
  }
  const boundsRecords = new WeakMap();
  function actorBounds(memory, actor, span) {
    if (!span) {
      const s = !actor || (typeof actor === 'object' && 'backing' in actor) ? null : nativeRuntimeSpan(actor);
      if (!s || s.life.freed || s.memory !== memory || (s.backed && s.held !== undefined) || s.offset !== 0 || s.length < 0x150 || !s.direct()) {
        return record(actor, 0x140, 16);
      }
      span = s;
    }
    const raw = span.bytes;
    let cached = boundsRecords.get(raw);
    if (!cached || cached.memory !== memory) {
      cached = { memory, rect: record(raw, 0x140, 16) };
      boundsRecords.set(raw, cached);
    }
    return cached.rect;
  }
  let lastReg = null, lastRegSpan = null, lastRows = null, lastRowsSpan = null;
  function directRegionRows(memory, region) {
    if (!nativeHeapRecordHasDirectFields(region, REGION_FIELDS)) return null;
    let regSpan;
    if (region === lastReg && lastRegSpan !== null && !lastRegSpan.life.freed && lastRegSpan.memory === memory && lastRegSpan.direct()) {
      regSpan = lastRegSpan;
    } else {
      regSpan = nativeRuntimeSpan(region);
      if (!regSpan || regSpan.life.freed || regSpan.memory !== memory || !regSpan.direct() || ((regSpan.bytes.byteOffset + regSpan.offset) & 3) || regSpan.length < 0x30 || regSpan.offset + 0x30 > regSpan.bytes.length) return null;
      lastReg = region; lastRegSpan = regSpan;
    }
    if (regSpan.data.getUint32(regSpan.offset + 0x2c, true) !== 0) return null;
    const n = regSpan.data.getInt32(regSpan.offset + 4, true);
    if (n <= 0) return { count: 0, data: null, offset: 0 };
    const rows = (regSpan.resolveWord ?? regSpan.resolvePointer)(regSpan.data.getUint32(regSpan.offset, true));
    if (!ArrayBuffer.isView(rows) || 'backing' in rows) return null;
    let rowsSpan;
    const need = Math.imul(n, 16);
    if (rows === lastRows && lastRowsSpan !== null && !lastRowsSpan.life.freed && lastRowsSpan.memory === memory && lastRowsSpan.direct() && lastRowsSpan.length >= need && lastRowsSpan.offset + need <= lastRowsSpan.bytes.length) {
      rowsSpan = lastRowsSpan;
    } else {
      rowsSpan = nativeRuntimeSpan(rows);
      if (!rowsSpan || rowsSpan.life.freed || rowsSpan.memory !== memory || !rowsSpan.direct() || rowsSpan.length < need || rowsSpan.offset + need > rowsSpan.bytes.length) return null;
      lastRows = rows; lastRowsSpan = rowsSpan;
    }
    return { count: n, data: rowsSpan.data, offset: rowsSpan.offset };
  }
  let petDrawing;
  const drawings = new Map();
  const scratchRawDirty = { field0: 0, field4: 0, field8: 0, fieldc: 0 };
  const scratchPlainCombined = { field0: 0, field4: 0, field8: 0, fieldc: 0 };
  const scratchPlainClipped = { field0: 0, field4: 0, field8: 0, fieldc: 0 };
  const scratchMotionRect = { field0: 0, field4: 0, field8: 0, fieldc: 0 };
  const scratchStaticHint = { bounds: null, film: null, originalPaint: false };
  const scratchWideCopy = { field0: 0, field4: 0, field8: 0, fieldc: 0 };
  const scratchWideClip = { field0: 0, field4: 0, field8: 0, fieldc: 0 };
  let drawScratchBusy = false;
  function virtual(receiver, table, slot, ...args) {
    if (world.invokeNativeFramePublicationVirtual !== undefined || (slot !== 0x74 && slot !== 0x50))
      return call('invokeNativeFramePublicationVirtual', receiver, table, slot, ...args);
    const factory = nativeFrameActorDrawingFactory(table);
    let drawing;
    if (factory) {
      drawing = drawings.get(factory);
      if (!drawing) { drawing = factory(world); drawings.set(factory, drawing); }
    } else drawing = (petDrawing ??= createNativePetDrawing(world));
    return drawing.invoke(receiver, table, slot, ...args);
  }
  function count(region, beforeDelegate) {
    const delegate = region.field2c;
    if(nil(delegate))return region.field4;
    beforeDelegate?.();
    return virtual(delegate, delegate.field0, 8, region.field30);
  }
  // A region rectangle is only read here: the fresh projection's record,
  // reused while it still matches one.
  function at(region, index, beforeDelegate) {
    const delegate = region.field2c;
    if (!nil(delegate)) {beforeDelegate?.();return virtual(delegate, delegate.field0, 0x10, region.field30);}
    const rows = region.field0;
    // Resolving an indirect host owner can run its backing accessor.
    if (beforeDelegate && (!ArrayBuffer.isView(rows) || 'backing' in rows)) beforeDelegate();
    const memory = nativeRuntimeMemoryFor(rows); if (!memory) fail('actual heap storage');
    return nativePlainHeapRecord(memory, rows, Math.imul(index, 16), 16);
  }
  function draw(_renderer, actor, destination, region, shadeWeather) {
    const ownScratch = !drawScratchBusy;
    if (ownScratch) drawScratchBusy = true;
    try {
    const memory = nativeRuntimeMemoryFor(actor); if (!memory) fail('actual actor backing');
    const span = !actor || (typeof actor === 'object' && 'backing' in actor) ? null : nativeRuntimeSpan(actor);
    const directSpan = span && !span.life.freed && span.memory === memory && (!span.backed || span.held === undefined) && span.offset === 0 && span.length >= 0x18c && span.bytes.length >= 0x18c && span.direct() ? span : null;
    const state = directSpan ? null : nativePlainHeapRecord(memory, actor, 0, 0x18c, STATE_POINTERS);
    const bounds = wideBeachWaveBounds(world,actor,wideDoorBounds(world,actor,actorBounds(memory, actor, directSpan)));
    const hasVirtualHook = world.invokeNativeFramePublicationVirtual !== undefined;
    let rawDirty;
    if (!hasVirtualHook && directSpan) {
      rawDirty = ownScratch ? scratchRawDirty : { field0: 0, field4: 0, field8: 0, fieldc: 0 };
      rawDirty.field0 = directSpan.data.getInt32(0x17c, true);
      rawDirty.field4 = directSpan.data.getInt32(0x180, true);
      rawDirty.field8 = directSpan.data.getInt32(0x184, true);
      rawDirty.fieldc = directSpan.data.getInt32(0x188, true);
    } else {
      rawDirty = nativePlainHeapRecord(memory, actor, 0x17c, 16);
    }
    const dirty = wideBeachWaveBounds(world,actor,rawDirty);
    const directTableAligned = directSpan !== null && (directSpan.bytes.byteOffset & 3) === 0;
    let scratch = hasVirtualHook ? call('getNativeFrameActorDrawingStackBytes', 0x20) : null;
    if (hasVirtualHook && (!(scratch instanceof Uint8Array) || scratch.length !== 0x20)) fail('actual32-byte scratch');
    const stockBitmapDraw = world.drawNativeBitmap === undefined && world.drawNativeBitmapSpriteClipped === undefined && world.blitNativeBitmapSpriteFrame === undefined;
    const fastWeatherClip = Boolean(world.nativeWeatherDormancy?.enabled && !hasVirtualHook && stockBitmapDraw);
    let stack = null, combined = null, clipped = null;
    let c0 = 0, c4 = 0, c8 = 0, cc = 0;
    const plainCombined = ownScratch ? scratchPlainCombined : { field0: 0, field4: 0, field8: 0, fieldc: 0 };
    const plainClipped = ownScratch ? scratchPlainClipped : { field0: 0, field4: 0, field8: 0, fieldc: 0 };
    function ensureStackFrame() {
      if (stack !== null) return;
      if (scratch === null) {
        scratch = call('getNativeFrameActorDrawingStackBytes', 0x20);
        if (!(scratch instanceof Uint8Array) || scratch.length !== 0x20) fail('actual32-byte scratch');
      }
      stack = memory.registerStackStorage(scratch);
      const frameMemory = nativeRuntimeMemoryFor(stack); if (!frameMemory) fail('actual heap storage');
      const frame = createNativeHeapRecordViews(frameMemory, stack);
      combined = frame.record(0, 16); clipped = frame.record(16, 16);
      combined.field0 = c0; combined.field4 = c4; combined.field8 = c8; combined.fieldc = cc;
    }
    let snapshot, poseFrames = null, priorPoseNative = undefined, firstPose = null, posePaints = 0;
    const paintRect = (rect, isCombined) => {
      snapshot?.(); snapshot = null;
      const table = readActorTable(memory, actor, directSpan, directTableAligned, state);
      let clipArg;
      const noStackClip = (fastWeatherClip && nativeWeatherParticleKind(table)) ||
        (!hasVirtualHook && (
          (world.drawNativeBallz459140 === undefined && (isNativeBreedVtable(table) || table === NATIVE_MOUSE_SPRITE_TABLES.root || nativeStarterToyKind(table) !== null)) ||
          isGuaranteedNoOpDraw(world, table, directSpan)
        ));
      if (noStackClip) {
        clipArg = rect;
      } else {
        ensureStackFrame();
        if (isCombined) clipArg = combined;
        else {
          clipped.field0 = rect.field0; clipped.field4 = rect.field4;
          clipped.field8 = rect.field8; clipped.fieldc = rect.fieldc;
          clipArg = clipped;
        }
      }
      if (poseFrames && posePaints === 0) priorPoseNative = poseFrames.current(actor)?.native;
      const finishFixture = shadeWeather?.beforeFixture(table, clipArg, bounds);
      virtual(actor, table, 0x74, clipArg, bounds, destination, 0);
      finishFixture?.();
      if (poseFrames) {
        if (posePaints === 0) {
          const p = poseFrames.current(actor);
          if (p && p.native && p.native !== priorPoseNative) firstPose = p;
        }
        posePaints++;
      }
    };
    try {
      const b0 = bounds.field0, b4 = bounds.field4, b8 = bounds.field8, bc = bounds.fieldc;
      const d0 = dirty.field0, d4 = dirty.field4, d8 = dirty.field8, dc = dirty.fieldc;
      const bEmpty = b0 === 0 && b8 === 0 && b4 === 0 && bc === 0;
      const dEmpty = d0 === 0 && d8 === 0 && d4 === 0 && dc === 0;
      if (!bEmpty) { c0 = b0; c4 = b4; c8 = b8; cc = bc; }
      if (!dEmpty) {
        if (bEmpty) { c0 = d0; c4 = d4; c8 = d8; cc = dc; }
        else {
          c0 = Math.min(c0, d0); c4 = Math.min(c4, d4);
          c8 = Math.max(c8, d8); cc = Math.max(cc, dc);
        }
      }
      plainCombined.field0 = c0; plainCombined.field4 = c4; plainCombined.field8 = c8; plainCombined.fieldc = cc;
      if (hasVirtualHook) ensureStackFrame();
      // Presentation-only observer (in-between frames): reads pixels and bounds.
      const motion = world.nativeFrameMotion;
      const beforeClip = motion?.beforeClip;
      const stockMotion = Boolean(beforeClip && beforeClip === motion.before && !hasVirtualHook);
      const table0 = stockMotion ? readActorTable(memory, actor, directSpan, directTableAligned, state) : null;
      const skipWeatherMotion = stockMotion && isNoOpMotionActor(world, table0, directSpan);
      if (stockMotion && !skipWeatherMotion && world.drawNativeBallz459140 === undefined &&
          typeof motion.deferPose === 'function' && world.nativeBallzPoseFrames?.capturing &&
          isNativeBreedVtable(table0) && !motion.hasBackground?.(destination)) {
        poseFrames = world.nativeBallzPoseFrames;
      }
      let fast = undefined;
      let motionRect = plainCombined;
      if (motion && !skipWeatherMotion && !poseFrames) {
        if (beforeClip && beforeClip === motion.before && nativeHeapRecordHasDirectFields(region, REGION_FIELDS)) {
          if (stockMotion && (directSpan ? directSpan.bytes[0x13c] : state.flag13c) === 0 && (directSpan ? directSpan.data.getInt32(0x138, true) : state.field138) === 0 && isStrictlyClippedTextureProp(table0)) {
            fast = directRegionRows(memory, region);
            if (fast !== null && !(c0 === 0 && c8 === 0 && c4 === 0 && cc === 0)) {
              let u0 = 0x7fffffff, u4 = 0x7fffffff, u8 = -0x80000000, uc = -0x80000000;
              for (let i = 0; i < fast.count; i++) {
                const off = fast.offset + (i << 4);
                const r0 = fast.data.getInt32(off, true), r4 = fast.data.getInt32(off + 4, true);
                const r8 = fast.data.getInt32(off + 8, true), rc = fast.data.getInt32(off + 12, true);
                if (!(c0 < r8 && c4 < rc && c8 > r0 && cc > r4)) continue;
                const l0 = c0 > r0 ? c0 : r0, l4 = c4 > r4 ? c4 : r4, l8 = c8 < r8 ? c8 : r8, lc = cc < rc ? cc : rc;
                if (l0 === 0 && l8 === 0 && l4 === 0 && lc === 0) continue;
                if (l0 < u0) u0 = l0; if (l4 < u4) u4 = l4;
                if (l8 > u8) u8 = l8; if (lc > uc) uc = lc;
              }
              if (u0 < u8 && u4 < uc) {
                motionRect = ownScratch ? scratchMotionRect : { field0: 0, field4: 0, field8: 0, fieldc: 0 };
                motionRect.field0 = u0; motionRect.field4 = u4; motionRect.field8 = u8; motionRect.fieldc = uc;
              }
            }
          }
          const staticHint = stockMotion && stockBitmapDraw
            ? fillStaticMotionHint(world, actor, table0, bounds, ownScratch ? scratchStaticHint : { bounds: null, film: null, originalPaint: false }, directSpan)
            : null;
          snapshot = beforeClip.call(motion, actor, destination, motionRect, scratch ?? LAZY_SCRATCH, staticHint);
        } else {
          ensureStackFrame();
          motion.before(actor, destination, combined);
        }
      }
      if ((directSpan ? directSpan.bytes[0x13c] : state.flag13c) !== 0) paintRect(plainCombined, true);
      else {
        if (fast === undefined) fast = hasVirtualHook ? null : directRegionRows(memory, region);
        if (fast !== null) {
          if (!(c0 === 0 && c8 === 0 && c4 === 0 && cc === 0)) {
            for (let i = 0; i < fast.count; i++) {
              const off = fast.offset + (i << 4);
              const r0 = fast.data.getInt32(off, true), r4 = fast.data.getInt32(off + 4, true), r8 = fast.data.getInt32(off + 8, true), rc = fast.data.getInt32(off + 12, true);
              if (!(c0 < r8 && c4 < rc && c8 > r0 && cc > r4)) continue;
              const l0 = c0 > r0 ? c0 : r0, l4 = c4 > r4 ? c4 : r4, l8 = c8 < r8 ? c8 : r8, lc = cc < rc ? cc : rc;
              if (l0 === 0 && l8 === 0 && l4 === 0 && lc === 0) continue;
              if ((directSpan ? directSpan.data.getInt32(0x138, true) : state.field138) !== 0 || (l0 === c0 && l4 === c4 && l8 === c8 && lc === cc)) { paintRect(plainCombined, true); break; }
              plainClipped.field0 = l0; plainClipped.field4 = l4; plainClipped.field8 = l8; plainClipped.fieldc = lc;
              paintRect(plainClipped, false);
              fast = directRegionRows(memory, region);
              if (fast === null) {
                ensureStackFrame();
                for (let j = i + 1; j < count(region, snapshot); j++) {
                  const r = at(region, j, snapshot);
                  if (combined.field0 < r.field8 && combined.field4 < r.fieldc && combined.field8 > r.field0 && combined.fieldc > r.field4) {
                    clipped.field0 = Math.max(combined.field0, r.field0); clipped.field4 = Math.max(combined.field4, r.field4);
                    clipped.field8 = Math.min(combined.field8, r.field8); clipped.fieldc = Math.min(combined.fieldc, r.fieldc);
                  } else clipped.field0 = clipped.field4 = clipped.field8 = clipped.fieldc = 0;
                  if (empty(clipped)) continue;
                  if ((directSpan ? directSpan.data.getInt32(0x138, true) : state.field138) !== 0 || equal(clipped, combined)) { paintRect(plainCombined, true); break; }
                  paintRect(clipped, false);
                }
                break;
              }
            }
          }
        } else {
          ensureStackFrame();
          for (let i = 0; i < count(region,snapshot); i++) {
            const r = at(region, i,snapshot);
            if (combined.field0 < r.field8 && combined.field4 < r.fieldc && combined.field8 > r.field0 && combined.fieldc > r.field4) {
              clipped.field0 = Math.max(combined.field0, r.field0); clipped.field4 = Math.max(combined.field4, r.field4);
              clipped.field8 = Math.min(combined.field8, r.field8); clipped.fieldc = Math.min(combined.fieldc, r.fieldc);
            } else clipped.field0 = clipped.field4 = clipped.field8 = clipped.fieldc = 0;
            if (empty(clipped)) continue;
            if ((directSpan ? directSpan.data.getInt32(0x138, true) : state.field138) !== 0 || equal(clipped, combined)) { paintRect(plainCombined, true); break; }
            paintRect(clipped, false);
          }
        }
      }
      if (poseFrames) {
        motion.deferPose(actor, destination, bounds, () => {
          if (posePaints === 0) return null;
          if (posePaints === 1) return firstPose;
          const cur = poseFrames.current(actor);
          if (!cur || !cur.native || cur.native === priorPoseNative) return null;
          if (firstPose && firstPose.under && firstPose.left === cur.left && firstPose.top === cur.top &&
              firstPose.width === cur.width && firstPose.height === cur.height) {
            return { ...cur, under: firstPose.under };
          }
          return cur;
        });
      } else if (motion && !skipWeatherMotion) {
        motion.after(actor, destination, motionRect !== plainCombined ? motionRect : (combined ?? plainCombined), bounds);
      }
      const field=outdoorWeatherField(actor);
      if(field?.wide&&field.actor.execution.flag3c75&&world.wideRoomActive?.()){
        const top=bounds.field4,bottom=bounds.fieldc;
        const reuseWide=ownScratch&&stockBitmapDraw;
        forWideWeatherCopies(actor,bounds,dx=>{
          const copyRect=reuseWide?scratchWideCopy:{field0:0,field4:0,field8:0,fieldc:0};
          copyRect.field0=bounds.field0+dx;copyRect.field4=top;copyRect.field8=bounds.field8+dx;copyRect.fieldc=bottom;
          // Publication has already added this moving actor's translated footprint.
          if((directSpan?directSpan.bytes[0x137]:state.flag137)&&((directSpan?directSpan.data.getInt32(0x138,true):state.field138)||(directSpan?directSpan.bytes[0x13c]:state.flag13c))){
            drawProjectedWeatherSprite(world,actor,copyRect,copyRect,destination);return;
          }
          let fast=directRegionRows(memory,region);
          if(fast!==null){
            for(let i=0;i<fast.count;i++){
              const off=fast.offset+(i<<4);
              const r0=fast.data.getInt32(off,true),r4=fast.data.getInt32(off+4,true),r8=fast.data.getInt32(off+8,true),rc=fast.data.getInt32(off+12,true);
              const l=copyRect.field0>r0?copyRect.field0:r0,t=top>r4?top:r4;
              const right=copyRect.field8<r8?copyRect.field8:r8,b=bottom<rc?bottom:rc;
              if(right<=l||b<=t)continue;
              if((directSpan?directSpan.data.getInt32(0x138,true):state.field138)||(directSpan?directSpan.bytes[0x13c]:state.flag13c)){
                drawProjectedWeatherSprite(world,actor,copyRect,copyRect,destination);break;
              }
              const clipRect=reuseWide?scratchWideClip:{field0:0,field4:0,field8:0,fieldc:0};
              clipRect.field0=l;clipRect.field4=t;clipRect.field8=right;clipRect.fieldc=b;
              drawProjectedWeatherSprite(world,actor,clipRect,copyRect,destination);
              fast=directRegionRows(memory,region);
              if(fast===null){
                for(let j=i+1;j<count(region);j++){
                  const r=at(region,j);
                  const l2=Math.max(copyRect.field0,r.field0),t2=Math.max(top,r.field4);
                  const r2=Math.min(copyRect.field8,r.field8),b2=Math.min(bottom,r.fieldc);
                  if(r2<=l2||b2<=t2)continue;
                  if((directSpan?directSpan.data.getInt32(0x138,true):state.field138)||(directSpan?directSpan.bytes[0x13c]:state.flag13c)){drawProjectedWeatherSprite(world,actor,copyRect,copyRect,destination);break;}
                  const clipRect2=reuseWide?scratchWideClip:{field0:0,field4:0,field8:0,fieldc:0};
                  clipRect2.field0=l2;clipRect2.field4=t2;clipRect2.field8=r2;clipRect2.fieldc=b2;
                  drawProjectedWeatherSprite(world,actor,clipRect2,copyRect,destination);
                }
                break;
              }
            }
            return;
          }
          for(let i=0;i<count(region);i++){
            const r=at(region,i);
            const l=Math.max(copyRect.field0,r.field0),t=Math.max(top,r.field4);
            const right=Math.min(copyRect.field8,r.field8),b=Math.min(bottom,r.fieldc);
            if(right<=l||b<=t)continue;
            // Like the native actor, moving drops repaint their whole footprint.
            // Each projection has no simulation or motion-history owner of its own.
            if((directSpan?directSpan.data.getInt32(0x138,true):state.field138)||(directSpan?directSpan.bytes[0x13c]:state.flag13c)){
              drawProjectedWeatherSprite(world,actor,copyRect,copyRect,destination);break;
            }
            const clipRect=reuseWide?scratchWideClip:{field0:0,field4:0,field8:0,fieldc:0};
            clipRect.field0=l;clipRect.field4=t;clipRect.field8=right;clipRect.fieldc=b;
            drawProjectedWeatherSprite(world,actor,clipRect,copyRect,destination);
          }
        });
      }
      if (hasVirtualHook) ensureStackFrame();
      virtual(actor, readActorTable(memory, actor, directSpan, directTableAligned, state), 0x50);
      if (stack !== null) memory.releaseStackStorage(stack);
    } catch (error) {
      if (Number.isInteger(error?.nativeCode)) { if (stack !== null) memory.releaseStackStorage(stack); }
      else if (stack === null) {
        if (scratch === null) {
          scratch = call('getNativeFrameActorDrawingStackBytes', 0x20);
          if (!(scratch instanceof Uint8Array) || scratch.length !== 0x20) fail('actual32-byte scratch');
        }
        stack = memory.registerStackStorage(scratch);
      }
      throw error;
    }
    } finally {
      if (ownScratch) {
        scratchStaticHint.bounds = null;
        scratchStaticHint.film = null;
        drawScratchBusy = false;
      }
    }
  }
  // 48d230: +70 draws through +74 with the live +140 rectangle as clip and bounds
  // (a Host drawing its children, Sprite_Bask Draw 493ac0).
  function drawChild(actor, destination, flags) {
    const bounds = wideBeachWaveBounds(world,actor,wideDoorBounds(world,actor,record(actor, 0x140, 16))), table = record(actor, 0, 4, [0]).field0;
    return virtual(actor, table, 0x74, bounds, bounds, destination, flags);
  }
  return { draw, drawChild, virtual, hostServices: { drawNativeFramePublicationActor: draw } };
}
