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
const empty = r => r.field0 === 0 && r.field8 === 0 && r.field4 === 0 && r.fieldc === 0;
const copy = (a, b) => { a.field0 = b.field0; a.field8 = b.field8; a.field4 = b.field4; a.fieldc = b.fieldc; };
const equal = (a, b) => a.field0 === b.field0 && a.field4 === b.field4 && a.field8 === b.field8 && a.fieldc === b.fieldc;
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
  function actorBounds(memory, actor) {
    const span = !actor || (typeof actor === 'object' && 'backing' in actor) ? null : nativeRuntimeSpan(actor);
    if (!span || span.life.freed || span.memory !== memory || (span.backed && span.held !== undefined) || span.offset !== 0 || span.length < 0x150 || !span.direct()) {
      return record(actor, 0x140, 16);
    }
    let cached = boundsRecords.get(actor);
    if (!cached || cached.memory !== memory) {
      cached = { memory, rect: record(actor, 0x140, 16) };
      boundsRecords.set(actor, cached);
    }
    return cached.rect;
  }
  function directRegionRows(memory, region) {
    if (!nativeHeapRecordHasDirectFields(region, REGION_FIELDS)) return null;
    const regSpan = nativeRuntimeSpan(region);
    if (!regSpan || regSpan.life.freed || regSpan.memory !== memory || !regSpan.direct() || regSpan.length < 0x30 || regSpan.offset + 0x30 > regSpan.bytes.length) return null;
    if (!nil(region.field2c)) return null;
    const n = regSpan.data.getInt32(regSpan.offset + 4, true);
    if (n <= 0) return { count: 0, data: null, offset: 0 };
    const rows = region.field0;
    if (!ArrayBuffer.isView(rows) || 'backing' in rows) return null;
    const rowsSpan = nativeRuntimeSpan(rows);
    const need = Math.imul(n, 16);
    if (!rowsSpan || rowsSpan.life.freed || rowsSpan.memory !== memory || !rowsSpan.direct() || rowsSpan.length < need || rowsSpan.offset + need > rowsSpan.bytes.length) return null;
    return { count: n, data: rowsSpan.data, offset: rowsSpan.offset };
  }
  let petDrawing;
  const drawings = new Map();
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
    const memory = nativeRuntimeMemoryFor(actor); if (!memory) fail('actual actor backing');
    // state and dirty are read here only: the fresh projections' records,
    // reused while they still match one. bounds is passed on to +74.
    const state = nativePlainHeapRecord(memory, actor, 0, 0x18c, STATE_POINTERS), bounds = wideBeachWaveBounds(world,actor,wideDoorBounds(world,actor,actorBounds(memory, actor))), dirty = wideBeachWaveBounds(world,actor,nativePlainHeapRecord(memory, actor, 0x17c, 16));
    const scratch = call('getNativeFrameActorDrawingStackBytes', 0x20);
    if (!(scratch instanceof Uint8Array) || scratch.length !== 0x20) fail('actual32-byte scratch');
    // Both frame rectangles are records over the one fresh frame: one set of
    // views serves them (record() would build a second for the same frame).
    const stack = memory.registerStackStorage(scratch), frameMemory = nativeRuntimeMemoryFor(stack); if (!frameMemory) fail('actual heap storage');
    const frame = createNativeHeapRecordViews(frameMemory, stack), combined = frame.record(0, 16), clipped = frame.record(16, 16);
    let snapshot;
    const paint = clip => {
      snapshot?.();snapshot=null;
      const finishFixture=shadeWeather?.beforeFixture(state.field0,clip,bounds);
      virtual(actor, state.field0, 0x74, clip, bounds, destination, 0);
      finishFixture?.();
    };
    try {
      combined.field0 = combined.field4 = combined.field8 = combined.fieldc = 0;
      if (!empty(bounds)) copy(combined, bounds);
      if (!empty(dirty)) {
        if (empty(combined)) copy(combined, dirty);
        else {
          combined.field0 = Math.min(combined.field0, dirty.field0); combined.field4 = Math.min(combined.field4, dirty.field4);
          combined.field8 = Math.max(combined.field8, dirty.field8); combined.fieldc = Math.max(combined.fieldc, dirty.fieldc);
        }
      }
      // Presentation-only observer (in-between frames): reads pixels and bounds.
      const motion = world.nativeFrameMotion;
      if (motion) {
        const beforeClip = motion.beforeClip;
        if (beforeClip && beforeClip===motion.before && nativeHeapRecordHasDirectFields(region,REGION_FIELDS)) {
          snapshot=beforeClip.call(motion,actor,destination,combined,scratch);
        } else motion.before(actor,destination,combined);
      }
      if (state.flag13c !== 0) paint(combined);
      else {
        let fast = directRegionRows(memory, region);
        if (fast !== null) {
          const c0 = combined.field0, c4 = combined.field4, c8 = combined.field8, cc = combined.fieldc;
          if (!(c0 === 0 && c8 === 0 && c4 === 0 && cc === 0)) {
            for (let i = 0; i < fast.count; i++) {
              const off = fast.offset + (i << 4);
              const r0 = fast.data.getInt32(off, true), r4 = fast.data.getInt32(off + 4, true), r8 = fast.data.getInt32(off + 8, true), rc = fast.data.getInt32(off + 12, true);
              if (!(c0 < r8 && c4 < rc && c8 > r0 && cc > r4)) continue;
              const l0 = c0 > r0 ? c0 : r0, l4 = c4 > r4 ? c4 : r4, l8 = c8 < r8 ? c8 : r8, lc = cc < rc ? cc : rc;
              if (l0 === 0 && l8 === 0 && l4 === 0 && lc === 0) continue;
              if (state.field138 !== 0 || (l0 === c0 && l4 === c4 && l8 === c8 && lc === cc)) { paint(combined); break; }
              clipped.field0 = l0; clipped.field4 = l4; clipped.field8 = l8; clipped.fieldc = lc;
              paint(clipped);
              fast = directRegionRows(memory, region);
              if (fast === null) {
                for (let j = i + 1; j < count(region, snapshot); j++) {
                  const r = at(region, j, snapshot);
                  if (combined.field0 < r.field8 && combined.field4 < r.fieldc && combined.field8 > r.field0 && combined.fieldc > r.field4) {
                    clipped.field0 = Math.max(combined.field0, r.field0); clipped.field4 = Math.max(combined.field4, r.field4);
                    clipped.field8 = Math.min(combined.field8, r.field8); clipped.fieldc = Math.min(combined.fieldc, r.fieldc);
                  } else clipped.field0 = clipped.field4 = clipped.field8 = clipped.fieldc = 0;
                  if (empty(clipped)) continue;
                  if (state.field138 !== 0 || equal(clipped, combined)) { paint(combined); break; }
                  paint(clipped);
                }
                break;
              }
            }
          }
        } else for (let i = 0; i < count(region,snapshot); i++) {
          const r = at(region, i,snapshot);
          if (combined.field0 < r.field8 && combined.field4 < r.fieldc && combined.field8 > r.field0 && combined.fieldc > r.field4) {
            clipped.field0 = Math.max(combined.field0, r.field0); clipped.field4 = Math.max(combined.field4, r.field4);
            clipped.field8 = Math.min(combined.field8, r.field8); clipped.fieldc = Math.min(combined.fieldc, r.fieldc);
          } else clipped.field0 = clipped.field4 = clipped.field8 = clipped.fieldc = 0;
          if (empty(clipped)) continue;
          if (state.field138 !== 0 || equal(clipped, combined)) { paint(combined); break; }
          paint(clipped);
        }
      }
      motion?.after(actor, destination, combined, bounds);
      const field=outdoorWeatherField(actor);
      if(field?.wide&&field.actor.execution.flag3c75&&world.wideRoomActive?.()){
        const top=bounds.field4,bottom=bounds.fieldc;
        forWideWeatherCopies(actor,bounds,dx=>{
          const copy={field0:bounds.field0+dx,field4:top,field8:bounds.field8+dx,fieldc:bottom};
          // Publication has already added this moving actor's translated footprint.
          if(state.flag137&&(state.field138||state.flag13c)){
            drawProjectedWeatherSprite(world,actor,copy,copy,destination);return;
          }
          let fast=directRegionRows(memory,region);
          if(fast!==null){
            for(let i=0;i<fast.count;i++){
              const off=fast.offset+(i<<4);
              const r0=fast.data.getInt32(off,true),r4=fast.data.getInt32(off+4,true),r8=fast.data.getInt32(off+8,true),rc=fast.data.getInt32(off+12,true);
              const l=copy.field0>r0?copy.field0:r0,t=top>r4?top:r4;
              const right=copy.field8<r8?copy.field8:r8,b=bottom<rc?bottom:rc;
              if(right<=l||b<=t)continue;
              if(state.field138||state.flag13c){
                drawProjectedWeatherSprite(world,actor,copy,copy,destination);break;
              }
              drawProjectedWeatherSprite(world,actor,{field0:l,field4:t,field8:right,fieldc:b},copy,destination);
              fast=directRegionRows(memory,region);
              if(fast===null){
                for(let j=i+1;j<count(region);j++){
                  const r=at(region,j);
                  const l2=Math.max(copy.field0,r.field0),t2=Math.max(top,r.field4);
                  const r2=Math.min(copy.field8,r.field8),b2=Math.min(bottom,r.fieldc);
                  if(r2<=l2||b2<=t2)continue;
                  if(state.field138||state.flag13c){drawProjectedWeatherSprite(world,actor,copy,copy,destination);break;}
                  drawProjectedWeatherSprite(world,actor,{field0:l2,field4:t2,field8:r2,fieldc:b2},copy,destination);
                }
                break;
              }
            }
            return;
          }
          for(let i=0;i<count(region);i++){
            const r=at(region,i);
            const l=Math.max(copy.field0,r.field0),t=Math.max(top,r.field4);
            const right=Math.min(copy.field8,r.field8),b=Math.min(bottom,r.fieldc);
            if(right<=l||b<=t)continue;
            // Like the native actor, moving drops repaint their whole footprint.
            // Each projection has no simulation or motion-history owner of its own.
            if(state.field138||state.flag13c){
              drawProjectedWeatherSprite(world,actor,copy,copy,destination);break;
            }
            drawProjectedWeatherSprite(world,actor,{field0:l,field4:t,field8:right,fieldc:b},copy,destination);
          }
        });
      }
      virtual(actor, state.field0, 0x50);
      memory.releaseStackStorage(stack);
    } catch (error) {
      if (Number.isInteger(error?.nativeCode)) memory.releaseStackStorage(stack);
      throw error;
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
