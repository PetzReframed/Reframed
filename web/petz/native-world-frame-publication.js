import {reframedDrawBounds} from './native-reframed-ballz.js';
import {WIDE_ROOM_WING,WIDE_ROOM_WIDTH} from './wide-room-geometry.js';
import {wideDoorBounds} from './native-wide-kitchen-door.js';
import {isWideBeachWave,wideBeachWaveBounds} from './native-wide-beach-wave.js';
import {forWideWeatherCopies,outdoorWeatherField} from './native-wide-weather.js';
import {NATIVE_SPECIAL_AREA_TABLES} from './native-special-area-construction.js';
import {createNativeSurfaceBrightness} from './native-surface-brightness.js';
import { allocateNativeAutomaticBytes, nativeRuntimeMemoryFor, nativeRuntimePointerSlots, nativeRuntimePointerWordsAreDirect, nativeRuntimeSpan } from '../shared/native-runtime-memory.js';
import { createNativeHeapRecordViews, nativeHeapRecordHasDirectFields } from './native-actor-storage.js';
import { createNativeRegionAdd } from './native-region-add.js';
import { createNativeWorldFrameDrawing } from './native-world-frame-drawing.js';
import { createNativeWorldFrameActorDrawing } from './native-world-frame-actor-drawing.js';
import { createNativeSurfaceBlit } from './native-surface-blit.js';
import { invokeNativeFramePublicationVirtual } from './native-surface-virtuals.js';

// 48e350..48eb38. The renderer and region records are borrowed native storage.
// Reached drawing/blit bodies remain explicit services;47b240 has a native default.
const fail = name => { throw new Error(`Native world frame publication requires ${name}.`); };
const nil = value => value === null || value === 0;
const floatBytes = new DataView(new ArrayBuffer(4));
const float = bits => { floatBytes.setInt32(0, bits, true); return floatBytes.getFloat32(0, true); };
const equalOrUnordered = (a, b) => a === b || Number.isNaN(a) || Number.isNaN(b);
const recordCache = new WeakMap();
const rendererPointers = [0, 4, 8, 0xc], regionPointers = [0, 0xc, 0x2c];
const EMPTY_CLIPS = Object.freeze([]);
const VECTOR_FIELDS = Object.freeze(['field0', 'field4']);
const REGION_DIRECT_FIELDS = Object.freeze(['field0', 'field4', 'field2c']);
const ACTOR_PUB_FIELDS = Object.freeze(['flag136', 'flag137', 'field138', 'flag13c', 'flag13d', 'field140', 'field144', 'field148', 'field14c', 'field150', 'field154', 'field158', 'field15c']);
const ACTOR_REG_FIELDS = Object.freeze(['field4', 'field2c']);
// One bit per distinct layout within an owner's private projection.
const rendererBit = 1, actorBit = 64, regionBits = { 0x14: 2, 0x48: 4, 0x7c: 8, 0x160: 16, 0x194: 32 };
function record(owner, offset, length, pointerOffsets, layoutBit) {
  const memory = nativeRuntimeMemoryFor(owner); if (!memory) fail('live heap receiver');
  const key = !ArrayBuffer.isView(owner) && !('backing' in owner) ? memory.owner(owner) : owner;
  let views = recordCache.get(key);
  if (!views) { views = createNativeHeapRecordViews(memory, key); recordCache.set(key, views); }
  if (layoutBit && !(views.publicationLayouts & layoutBit)) {
    if (pointerOffsets) for (const pointer of pointerOffsets) views.pointers.add(offset + pointer);
    views.publicationLayouts |= layoutBit;
  }
  return views.record(offset, length);
}
const region = (owner, offset) => record(owner, offset, 0x34, regionPointers, regionBits[offset]);
const rectangle = (owner, offset) => record(owner, offset, 16);

export function createNativeWorldFramePublication(world) {
  const drawing = { ...createNativeWorldFrameDrawing(world).hostServices, ...createNativeWorldFrameActorDrawing(world).hostServices,
    ...createNativeSurfaceBlit(world).hostServices, ...createNativeSurfaceBrightness(world).hostServices };
  const regions = createNativeRegionAdd(world);
  const call = (name, ...args) => {
    const service = world[name] === undefined ? drawing[name] : world[name];
    if (typeof service !== 'function') fail(name);
    const result = service.call(world, ...args);
    if (result?.then) fail(`synchronous ${name}`); return result;
  };
  const virtual = (receiver, slot, ...args) => invokeNativeFramePublicationVirtual(world, receiver, receiver.field0, slot, ...args);
  const shell = () => call('getShell'); //4783f0: intentionally reloaded at each call site
  const add = (destination, source) => world.addNativeFramePublicationRegion === undefined
    ? regions.add(destination, source) : call('addNativeFramePublicationRegion', destination, source);
  const clear = target => { //406460 twice,439310;519180 is RET8
    target.field4 = 0; target.field10 = 0;
    target.field1c = 0; target.field20 = 0; target.field24 = 0; target.field28 = 0;
  };
  function count(target) { //48d440
    const delegate = target.field2c;
    return nil(delegate) ? target.field4 : virtual(delegate, 8, target.field30);
  }
  function at(target, index) { //48d460: delegated virtual10 receives only field30
    const delegate = target.field2c;
    return nil(delegate) ? rectangle(target.field0, Math.imul(index, 16)) : virtual(delegate, 0x10, target.field30);
  }
  const reuseRect = { field0: 0, field4: 0, field8: 0, fieldc: 0 };
  function append(destination, source) {
    if (world.addNativeFramePublicationRegion === undefined) {
      const s = nativeRuntimeSpan(source);
      if (s !== null && !s.life.freed && s.direct() && s.length >= 0x30 && !((s.bytes.byteOffset + s.offset) & 3) &&
          (!s.backed || source.backing === s.held) && nativeHeapRecordHasDirectFields(source, REGION_DIRECT_FIELDS) &&
          s.data.getUint32(s.offset + 0x2c, true) === 0) {
        const n = s.data.getInt32(s.offset + 4, true);
        if (n <= 0) return;
        const rowWord = s.data.getUint32(s.offset, true);
        if (rowWord !== 0) {
          const rows = (s.resolveWord ?? s.resolvePointer)(rowWord);
          const rs = rows instanceof Uint8Array ? nativeRuntimeSpan(rows) : null;
          if (rs !== null && !rs.life.freed && rs.direct() && rs.length >= Math.imul(n, 16)) {
            const rd = rs.data, ro = rs.offset;
            for (let i = 0; i < n; i++) {
              const rowAt = ro + (i << 4);
              reuseRect.field0 = rd.getInt32(rowAt, true); reuseRect.field4 = rd.getInt32(rowAt + 4, true);
              reuseRect.field8 = rd.getInt32(rowAt + 8, true); reuseRect.fieldc = rd.getInt32(rowAt + 12, true);
              regions.add(destination, reuseRect);
              if (i + 1 < n && (s.life.freed || !s.direct() || rs.life.freed ||
                  world.addNativeFramePublicationRegion !== undefined ||
                  s.data.getUint32(s.offset + 0x2c, true) !== 0 || s.data.getInt32(s.offset + 4, true) !== n ||
                  s.data.getUint32(s.offset, true) !== rowWord)) {
                for (let j = i + 1; j < count(source); j++) add(destination, at(source, j));
                return;
              }
            }
            return;
          }
        }
      }
    }
    for (let i = 0; i < count(source); i++) add(destination, at(source, i));
  }
  function appendActor(destination, actor, offset, span = null) {
    if (isWideBeachWave(world, actor)) {
      const source = region(actor, offset);
      for (let i = 0; i < count(source); i++) add(destination, wideBeachWaveBounds(world, actor, at(source, i)));
      return;
    }
    if (world.wideKitchenDoorFor?.(actor)) {
      const source = region(actor, offset);
      const left = rectangle(actor, 0x140).field0;
      for (let i = 0; i < count(source); i++) {
        const rect = at(source, i);
        add(destination, rect.field0 === left ? wideDoorBounds(world, actor, rect) : rect);
      }
      return;
    }
    const wideWeather = Boolean(outdoorWeatherField(actor)?.wide && world.wideRoomActive?.());
    if (world.addNativeFramePublicationRegion === undefined && span !== null && !span.life.freed && span.direct() &&
        !(span.bytes.byteOffset & 3) && span.length >= offset + 0x34) {
      const views = recordCache.get(span.bytes);
      if (!(views && (views.publicationLayouts & regionBits[offset])) ||
          nativeHeapRecordHasDirectFields(views.record(offset, 0x34), REGION_DIRECT_FIELDS)) {
        if (span.data.getUint32(offset + 0x2c, true) === 0) {
          const n = span.data.getInt32(offset + 4, true);
          if (n <= 0) return;
          const rowWord = span.data.getUint32(offset, true);
          if (rowWord !== 0) {
            const rows = (span.resolveWord ?? span.resolvePointer)(rowWord);
            const rs = rows instanceof Uint8Array ? nativeRuntimeSpan(rows) : null;
            if (rs !== null && !rs.life.freed && rs.direct() && rs.length >= Math.imul(n, 16)) {
              const rd = rs.data, ro = rs.offset;
              for (let i = 0; i < n; i++) {
                const rowAt = ro + (i << 4);
                const r0 = rd.getInt32(rowAt, true), r4 = rd.getInt32(rowAt + 4, true);
                const r8 = rd.getInt32(rowAt + 8, true), rc = rd.getInt32(rowAt + 12, true);
                reuseRect.field0 = r0; reuseRect.field4 = r4; reuseRect.field8 = r8; reuseRect.fieldc = rc;
                regions.add(destination, reuseRect);
                if (wideWeather) {
                  forWideWeatherCopies(actor, reuseRect, dx => {
                    reuseRect.field0 = r0 + dx; reuseRect.field4 = r4; reuseRect.field8 = r8 + dx; reuseRect.fieldc = rc;
                    regions.add(destination, reuseRect);
                  });
                }
                if (i + 1 < n && (span.life.freed || !span.direct() || rs.life.freed ||
                    world.addNativeFramePublicationRegion !== undefined ||
                    span.data.getUint32(offset + 0x2c, true) !== 0 || span.data.getInt32(offset + 4, true) !== n ||
                    span.data.getUint32(offset, true) !== rowWord)) {
                  const source = region(actor, offset);
                  for (let j = i + 1; j < count(source); j++) {
                    const rect = at(source, j);
                    add(destination, rect);
                    if (wideWeather) {
                      const c0 = rect.field0, c4 = rect.field4, c8 = rect.field8, cc = rect.fieldc;
                      forWideWeatherCopies(actor, rect, dx => {
                        if (world.addNativeFramePublicationRegion === undefined) {
                          reuseRect.field0 = c0 + dx; reuseRect.field4 = c4; reuseRect.field8 = c8 + dx; reuseRect.fieldc = cc;
                          regions.add(destination, reuseRect);
                        } else add(destination, { field0: c0 + dx, field4: c4, field8: c8 + dx, fieldc: cc });
                      });
                    }
                  }
                  return;
                }
              }
              return;
            }
          }
        }
      }
    }
    const source = region(actor, offset);
    if (!wideWeather) return append(destination, source);
    const nativeAdd = world.addNativeFramePublicationRegion === undefined;
    for (let i = 0; i < count(source); i++) {
      const rect = at(source, i);
      add(destination, rect);
      const r0 = rect.field0, r4 = rect.field4, r8 = rect.field8, rc = rect.fieldc;
      forWideWeatherCopies(actor, rect, dx => {
        if (nativeAdd) {
          reuseRect.field0 = r0 + dx; reuseRect.field4 = r4; reuseRect.field8 = r8 + dx; reuseRect.fieldc = rc;
          regions.add(destination, reuseRect);
        } else add(destination, { field0: r0 + dx, field4: r4, field8: r8 + dx, fieldc: rc });
      });
    }
  }
  function entry(vector, index) {
    const allocation = vector.field0, memory = nativeRuntimeMemoryFor(allocation);
    if (!memory) fail('actual actor pointer vector');
    // An in-range slot of a live base allocation: pointerWords(allocation)[index]
    // is readPointer(allocation, index * 4), read through the heap's pointer slots.
    const slots = nativeRuntimePointerSlots(allocation);
    if (slots !== null && Number.isInteger(index) && index >= 0 && index < slots.count) return slots.read(index * 4);
    return memory.pointerWords(allocation)[index];
  }
  const actorRecord = actor => record(actor, 0, 0x1c8, null, actorBit);
  function directActorSpan(actor) {
    if (!actor || (typeof actor === 'object' && 'backing' in actor)) return null;
    const span = nativeRuntimeSpan(actor);
    if (!span || span.life.freed || (span.backed && span.held !== undefined) || span.offset !== 0 || span.length < 0x1c8 || !span.direct()) return null;
    const views = recordCache.get(span.bytes);
    if (views && (views.publicationLayouts & actorBit)) {
      const rec = views.record(0, 0x1c8);
      if (!nativeHeapRecordHasDirectFields(rec, ACTOR_PUB_FIELDS, true)) return null;
    }
    return span;
  }
  function emptyDirectActorRegion(span, offset) {
    if (!span || span.life.freed || !span.direct()) return false;
    const views = recordCache.get(span.bytes);
    if (views && (views.publicationLayouts & regionBits[offset])) {
      const reg = views.record(offset, 0x34);
      if (!nativeHeapRecordHasDirectFields(reg, ACTOR_REG_FIELDS)) return false;
    }
    return span.data.getUint32(offset + 0x2c, true) === 0 && span.data.getInt32(offset + 4, true) === 0;
  }
  // Direct region add for an actor's +194/+160 region in loop 1 when the stock
  // region add and automatic stack provider are active, avoiding record views
  // on the common empty and already-covered cases.
  function fastAddActorRegion(span, offset, left, top, right, bottom) {
    if (world.addNativeFramePublicationRegion !== undefined ||
        world.getNativeRegionAddStackBytes !== allocateNativeAutomaticBytes) return false;
    if (!span || span.life.freed || !span.direct() || (span.bytes.byteOffset & 3) || span.length < offset + 0x34) return false;
    const views = recordCache.get(span.bytes);
    if (views && (views.publicationLayouts & regionBits[offset])) return false;
    left |= 0; top |= 0; right |= 0; bottom |= 0;
    if (left > right) { const t = left; left = right; right = t; }
    if (top > bottom) { const t = top; top = bottom; bottom = t; }
    if (!(left < right && top < bottom)) return true;
    const d = span.data, resolve = span.resolveWord ?? span.resolvePointer;
    const n = d.getInt32(offset + 4, true);
    const rowWord = d.getUint32(offset, true), areaWord = d.getUint32(offset + 0xc, true);
    if (n === 0) {
      const cap = d.getInt32(offset + 8, true), areaCount = d.getInt32(offset + 0x10, true), areaCap = d.getInt32(offset + 0x14, true);
      if (cap < 1 || areaCount !== 0 || areaCap < 1 || rowWord === 0 || areaWord === 0) return false;
      const rowPtr = resolve(rowWord), areaPtr = resolve(areaWord);
      const rowSpan = rowPtr instanceof Uint8Array ? nativeRuntimeSpan(rowPtr) : null;
      const areaSpan = areaPtr instanceof Uint8Array ? nativeRuntimeSpan(areaPtr) : null;
      if (!rowSpan || rowSpan.life.freed || rowSpan.memory !== span.memory || rowSpan.length < 16 ||
          !areaSpan || areaSpan.life.freed || areaSpan.memory !== span.memory || areaSpan.length < 4) return false;
      const addedArea = Math.imul((right - left) | 0, (bottom - top) | 0);
      d.setInt32(offset + 4, 1, true);
      const rd = rowSpan.data, ro = rowSpan.offset;
      rd.setInt32(ro, left, true); rd.setInt32(ro + 4, top, true); rd.setInt32(ro + 8, right, true); rd.setInt32(ro + 12, bottom, true);
      d.setInt32(offset + 0x10, 1, true);
      areaSpan.data.setInt32(areaSpan.offset, addedArea, true);
      const b0 = d.getInt32(offset + 0x1c, true), b4 = d.getInt32(offset + 0x20, true);
      const b8 = d.getInt32(offset + 0x24, true), bc = d.getInt32(offset + 0x28, true);
      let nl = left, nt = top, nr = right, nb = bottom;
      if (!(b0 === 0 && b8 === 0 && b4 === 0 && bc === 0)) {
        if (b0 < nl) nl = b0;
        if (b4 < nt) nt = b4;
        if (b8 > nr) nr = b8;
        if (bc > nb) nb = bc;
      }
      if (nl !== b0) d.setInt32(offset + 0x1c, nl, true);
      if (nr !== b8) d.setInt32(offset + 0x24, nr, true);
      if (nt !== b4) d.setInt32(offset + 0x20, nt, true);
      if (nb !== bc) d.setInt32(offset + 0x28, nb, true);
      return true;
    }
    if (n > 0 && typeof world.getShell === 'function' && rowWord !== 0 && areaWord !== 0) {
      const rowPtr = resolve(rowWord), areaPtr = resolve(areaWord);
      const rowSpan = rowPtr instanceof Uint8Array ? nativeRuntimeSpan(rowPtr) : null;
      const areaSpan = areaPtr instanceof Uint8Array ? nativeRuntimeSpan(areaPtr) : null;
      if (!rowSpan || rowSpan.life.freed || rowSpan.memory !== span.memory || rowSpan.length < Math.imul(n, 16) ||
          !areaSpan || areaSpan.life.freed || areaSpan.memory !== span.memory || areaSpan.length < Math.imul(n, 4)) return false;
      const rd = rowSpan.data, ro = rowSpan.offset;
      for (let i = 0; i < n; i++) {
        const rowAt = ro + (i << 4);
        const e0 = rd.getInt32(rowAt, true), e4 = rd.getInt32(rowAt + 4, true);
        const e8 = rd.getInt32(rowAt + 8, true), ec = rd.getInt32(rowAt + 12, true);
        if (left >= e0 && left <= e8 && top >= e4 && top <= ec && right >= e0 && right <= e8 && bottom >= e4 && bottom <= ec) return true;
        if (e0 >= left && e0 <= right && e4 >= top && e4 <= bottom && e8 >= left && e8 <= right && ec >= top && ec <= bottom) return false;
      }
    }
    return false;
  }
  const cachedActors = [], cachedSpans = [];
  function publish(renderer, vector) {
    const memory = nativeRuntimeMemoryFor(renderer); if (!memory) fail('renderer storage');
    const rendererRaw = memory.owner(renderer);
    const rendererOwner = renderer === rendererRaw || (!ArrayBuffer.isView(renderer) && (!('backing' in renderer) || renderer.backing === rendererRaw)) ? rendererRaw : renderer;
    const state = record(rendererOwner, 0, 0xbc, rendererPointers, rendererBit);
    const deferred = world.getNativeFramePublicationStackBytes === allocateNativeAutomaticBytes ? Uint8Array : null;
    let stack = deferred === null ? memory.registerStackStorage(call('getNativeFramePublicationStackBytes', 0x1c)) : null;
    let scratchRect = null;
    const getScratchRect = () => {
      if (stack === null) stack = memory.registerStackStorage(new deferred(0x1c));
      return scratchRect ??= createNativeHeapRecordViews(memory, stack).record(0xc, 16);
    };
    let cachedCount = 0, actorRecordUsed = false;
    let vecSpan = null, vecDirect = false, vecResolve = null;
    let vecWord = 0, vecStorage = null, vecSlots = null, vecSlotsSpan = null, vecSlotsCount = 0, vecCount = 0;
    function loadVector() {
      if (!vecDirect) {
        const s = nativeRuntimeSpan(vector);
        if (s !== null && !s.life.freed && s.direct() && s.length >= 8 && !((s.bytes.byteOffset + s.offset) & 3) &&
            (!s.backed || vector.backing === s.held) && nativeHeapRecordHasDirectFields(vector, VECTOR_FIELDS)) {
          vecSpan = s; vecDirect = true; vecResolve = s.resolveWord ?? s.resolvePointer;
        }
      }
      if (vecDirect) {
        if (vecSpan.life.freed || !vecSpan.direct() || (vecSpan.backed && vector.backing !== vecSpan.held)) {
          vecDirect = false; vecSpan = null; vecSlots = null; vecSlotsSpan = null; vecStorage = null;
        } else {
          vecCount = vecSpan.data.getInt32(vecSpan.offset + 4, true);
          if (vecCount <= 0) return;
          const w = vecSpan.data.getUint32(vecSpan.offset, true);
          if (w !== 0 && w === vecWord && vecSlots !== null && vecSlotsSpan !== null && !vecSlotsSpan.life.freed &&
              vecSlotsSpan.direct() && nativeRuntimePointerWordsAreDirect(vecSlotsSpan.memory)) {
            vecSlotsCount = vecSlots.count;
            return;
          }
          vecWord = w;
          vecStorage = w === 0 ? null : vecResolve(w);
          if (vecStorage !== null) {
            vecSlots = nativeRuntimePointerSlots(vecStorage);
            vecSlotsSpan = vecSlots !== null ? nativeRuntimeSpan(vecStorage) : null;
            vecSlotsCount = vecSlots !== null ? vecSlots.count : 0;
          } else {
            vecSlots = null; vecSlotsSpan = null; vecSlotsCount = 0;
          }
          return;
        }
      }
      vecCount = vector.field4;
      vecSlots = null; vecSlotsSpan = null; vecStorage = null; vecSlotsCount = 0;
    }
    function readVectorEntry(index) {
      if (vecSlots !== null && index >= 0 && index < vecSlotsCount) return vecSlots.read(index * 4);
      return entry(vector, index);
    }
    function setCachedSpan(index, actor, span) {
      while (cachedCount <= index) { cachedActors[cachedCount] = null; cachedSpans[cachedCount] = null; cachedCount++; }
      cachedActors[index] = actor; cachedSpans[index] = span;
    }
    function spanFor(index, actor) {
      if (index < cachedCount && cachedActors[index] === actor) {
        const cached = cachedSpans[index];
        if (cached !== null) {
          if (!cached.life.freed && cached.direct() && !actorRecordUsed && !(typeof actor === 'object' && 'backing' in actor)) return cached;
          const fresh = directActorSpan(actor);
          cachedSpans[index] = fresh;
          return fresh;
        }
      }
      const span = directActorSpan(actor);
      setCachedSpan(index, actor, span);
      return span;
    }
    function getActorRecord(actor) { actorRecordUsed = true; return actorRecord(actor); }
    try {
      const mode = world.global668e20, surface = state.fieldc;
      virtual(surface, 0x20, mode+(world.wideRoomActive?.()?WIDE_ROOM_WING:0), mode);
      const nativeAdd = world.addNativeFramePublicationRegion === undefined;
      loadVector();
      for (let i = 0; i < vecCount; i++) {
        let actor = readVectorEntry(i);
        let span = spanFor(i, actor);
        if (span) {
          const d = span.data;
          const b0 = d.getInt32(0x140, true), b4 = d.getInt32(0x144, true), b8 = d.getInt32(0x148, true), bc = d.getInt32(0x14c, true);
          const p0 = d.getInt32(0x150, true), p4 = d.getInt32(0x154, true), p8 = d.getInt32(0x158, true), pc = d.getInt32(0x15c, true);
          if (b0 !== p0 || b4 !== p4 || b8 !== p8 || bc !== pc) {
            if (!fastAddActorRegion(span, 0x194, p0, p4, p8, pc)) {
              if (nativeAdd && world.addNativeFramePublicationRegion === undefined) {
                reuseRect.field0 = p0; reuseRect.field4 = p4; reuseRect.field8 = p8; reuseRect.fieldc = pc;
                regions.add(region(span.bytes, 0x194), reuseRect);
              } else {
                add(region(span.bytes, 0x194), rectangle(span.bytes, 0x150));
              }
              loadVector();
              const next = readVectorEntry(i);
              if (next !== actor || span.life.freed || !span.direct()) { actor = next; span = directActorSpan(actor); setCachedSpan(i, actor, span); }
            }
          }
          if (span) {
            if (span.data.getInt32(0x138, true) !== 0 || span.bytes[0x13c] !== 0) {
              const effects = world.nativeHexForPet?.(actor)?.reframed;
              const sd = span.data;
              let c0 = sd.getInt32(0x140, true), c4 = sd.getInt32(0x144, true), c8 = sd.getInt32(0x148, true), cc = sd.getInt32(0x14c, true);
              let expanded = null;
              if (effects) {
                reuseRect.field0 = c0; reuseRect.field4 = c4; reuseRect.field8 = c8; reuseRect.fieldc = cc;
                expanded = reframedDrawBounds(reuseRect, effects);
                c0 = expanded.field0; c4 = expanded.field4; c8 = expanded.field8; cc = expanded.fieldc;
              }
              if (!fastAddActorRegion(span, 0x160, c0, c4, c8, cc)) {
                if (nativeAdd && world.addNativeFramePublicationRegion === undefined) {
                  reuseRect.field0 = c0; reuseRect.field4 = c4; reuseRect.field8 = c8; reuseRect.fieldc = cc;
                  regions.add(region(span.bytes, 0x160), reuseRect);
                } else {
                  add(region(span.bytes, 0x160), expanded && expanded !== reuseRect ? expanded : rectangle(span.bytes, 0x140));
                }
                loadVector();
              }
            }
            continue;
          }
        }
        let s = getActorRecord(actor);
        if (s.field140 !== s.field150 || s.field144 !== s.field154 || s.field148 !== s.field158 || s.field14c !== s.field15c) {
          add(region(actor, 0x194), rectangle(actor, 0x150));
          loadVector();
        }
        actor = readVectorEntry(i); s = getActorRecord(actor);
        if (s.field138 !== 0 || s.flag13c !== 0) {
          const bounds = rectangle(actor, 0x140);
          const effects = world.nativeHexForPet?.(actor)?.reframed;
          add(region(actor, 0x160), effects ? reframedDrawBounds(bounds, effects) : bounds);
          loadVector();
        }
      }
      if ((state.fieldb8 >>> 0) !== 0x3f800000 || !equalOrUnordered(float(world.global6443bc), 1)) {
        if (nil(shell()) || shell().flag2b === 0) state.flag10 = 1;
      }
      const current = region(rendererOwner, 0x14), pending = region(rendererOwner, 0x48), background = region(rendererOwner, 0x7c);
      if (state.flag10 !== 0) {
        const hasBuffer = state.field8;
        state.flag11 = 1; state.flag10 = 0;
        if (!nil(hasBuffer)) {
          const fullBounds=()=>{
            const bounds=virtual(state.field8,0xc,getScratchRect());
            if(world.wideRoomActive?.()){bounds.field0=-WIDE_ROOM_WING;bounds.field8=WIDE_ROOM_WIDTH-WIDE_ROOM_WING;}
            return bounds;
          };
          clear(current);add(current,fullBounds());
          clear(background);add(background,fullBounds());
        }
      } else {
        clear(background);
        loadVector();
        for (let i = 0; i < vecCount; i++) {
          let actor = readVectorEntry(i);
          let span = spanFor(i, actor);
          if (span) {
            if (span.bytes[0x137] === 0 || span.bytes[0x136] === 0) continue;
          } else {
            const s = getActorRecord(actor);
            if (s.flag137 === 0 || s.flag136 === 0) continue;
          }
          if (!emptyDirectActorRegion(span, 0x194)) {
            appendActor(current, actor, 0x194, span);
            loadVector();
            const next = readVectorEntry(i);
            if (next !== actor || !span || span.life.freed || !span.direct()) { actor = next; span = directActorSpan(actor); setCachedSpan(i, actor, span); }
          }
          if (!emptyDirectActorRegion(span, 0x160)) {
            appendActor(current, actor, 0x160, span);
            loadVector();
            const next = readVectorEntry(i);
            if (next !== actor || !span || span.life.freed || !span.direct()) { actor = next; span = directActorSpan(actor); setCachedSpan(i, actor, span); }
          }
          if (span ? span.bytes[0x13d] !== 0 : getActorRecord(actor).flag13d !== 0) {
            if (!emptyDirectActorRegion(span, 0x194)) {
              appendActor(background, actor, 0x194, span);
              loadVector();
              const next = readVectorEntry(i);
              if (next !== actor || !span || span.life.freed || !span.direct()) { actor = next; span = directActorSpan(actor); setCachedSpan(i, actor, span); }
            }
            if (!emptyDirectActorRegion(span, 0x160)) { appendActor(background, actor, 0x160, span); loadVector(); }
          }
        }
      }
      const roomBounds=rectangle(shell(),0x2ac);
      const sandWeather=world.nativeSandstorm?.frontShader?.(state.fieldc,()=>{state.flag11=1;},roomBounds)??null;
      const rareWeather=world.nativeRareWeather?.beginDraw(state.fieldc,()=>{state.flag11=1;},roomBounds)??null;
      const shadeWeather=rareWeather??sandWeather;
      world.updateWideRoomAnimation?.(rect=>{add(current,rect);add(background,rect);},
        (state.fieldb8>>>0)===0x3f800000?state.fieldc:null);
      if (count(current) !== 0 && !nil(state.field8)) {
        for (let i = 0; i < count(background); i++) {
          const rect = at(background, i);
          if (!nil(state.field4) && state.flagb4 === 0)
            call('drawNativeFramePublicationBackground', renderer, state.field8, rect); //48e040
          else if (shell().field274 !== 3) virtual(state.field8, 0x18, rect, state.fieldb0);
        }
        loadVector();
        for (let i = 0; i < vecCount; i++) {
          const actor = readVectorEntry(i), span = spanFor(i, actor);
          if (span ? span.bytes[0x136] !== 0 : getActorRecord(actor).flag136 !== 0) {
            call('drawNativeFramePublicationActor', renderer, actor, state.field8, current); //48f780
            loadVector();
          }
        }
      }
      if (state.flag11 !== 0) {
        state.flag11 = 0;
        clear(pending); add(pending, rectangle(shell(), 0x2ac));
        clear(background); add(background, rectangle(shell(), 0x2ac));
      } else {
        append(pending, current);
        clear(background); append(background, pending);
        loadVector();
        for (let i = 0; i < vecCount; i++) {
          let actor = readVectorEntry(i);
          let span = spanFor(i, actor);
          if (span ? span.bytes[0x137] === 0 : getActorRecord(actor).flag137 === 0) continue;
          if (!emptyDirectActorRegion(span, 0x194)) {
            appendActor(pending, actor, 0x194, span);
            loadVector();
            const next = readVectorEntry(i);
            if (next !== actor || !span || span.life.freed || !span.direct()) { actor = next; span = directActorSpan(actor); setCachedSpan(i, actor, span); }
          }
          if (!emptyDirectActorRegion(span, 0x160)) {
            appendActor(pending, actor, 0x160, span);
            loadVector();
            const next = readVectorEntry(i);
            if (next !== actor || !span || span.life.freed || !span.direct()) { actor = next; span = directActorSpan(actor); setCachedSpan(i, actor, span); }
          }
          if (span ? span.bytes[0x13d] !== 0 : getActorRecord(actor).flag13d !== 0) {
            if (!emptyDirectActorRegion(span, 0x194)) {
              appendActor(background, actor, 0x194, span);
              loadVector();
              const next = readVectorEntry(i);
              if (next !== actor || !span || span.life.freed || !span.direct()) { actor = next; span = directActorSpan(actor); setCachedSpan(i, actor, span); }
            }
            if (!emptyDirectActorRegion(span, 0x160)) { appendActor(background, actor, 0x160, span); loadVector(); }
          }
        }
      }
      world.nativeBackyardAnts?.dirty(rect=>{add(pending,rect);add(background,rect);});
      world.nativeSandstorm?.dirty(rect=>{add(pending,rect);add(background,rect);});
      if (count(pending) !== 0) {
        for (let i = 0; i < count(background); i++) {
          const rect = at(background, i);
          if (!nil(state.field8) && state.flagb4 === 0)
            call('copyNativeFramePublicationBuffer', renderer, state.fieldc, rect); //48e230
          else if (!nil(state.field4) && state.flagb4 === 0)
            call('drawNativeFramePublicationBackground', renderer, state.fieldc, rect);
          else virtual(state.fieldc, 0x18, rect, state.fieldb0);
        }
        // Port addition: the part of each of the Case's port controls that this frame shows (browser-case-controls.js).
        const caseControls = world.nativeCaseControls;
        caseControls?.composing(state.fieldc);
        let antClips = EMPTY_CLIPS;
        if (world.nativeBackyardAnts && (!Array.isArray(world.nativeBackyardAnts.ants) || world.nativeBackyardAnts.ants.length > 0)) {
          antClips = [];
          for (let i = 0; i < count(pending); i++) {
            const r = at(pending, i);
            antClips.push({ field0: r.field0, field4: r.field4, field8: r.field8, fieldc: r.fieldc });
          }
        }
        const ants=world.nativeBackyardAnts?.beginDraw(state.fieldc,antClips);
        const tumbleweeds=world.nativeSandstorm?.beginDraw(state.fieldc);
        loadVector();
        for (let i = 0; i < vecCount; i++) {
          const actor = readVectorEntry(i), span = spanFor(i, actor);
          if (span ? span.bytes[0x136] === 0 : getActorRecord(actor).flag136 === 0) {
            ants?.beforeActor(actor); tumbleweeds?.beforeActor(actor);
            call('drawNativeFramePublicationActor', renderer, actor, state.fieldc, pending);
            loadVector();
          }
        }
        ants?.finish();tumbleweeds?.finish();
        // Port addition (Fast weather): the AfterDraw each parked weather particle missed here.
        world.nativeWeatherDormancy?.afterDraw();
        caseControls?.composed(state.fieldc);
        if (shadeWeather) {
          const nPending = count(pending), weatherRects = new Array(nPending);
          for (let i = 0; i < nPending; i++) {
            const r = at(pending, i);
            weatherRects[i] = { field0: r.field0, field4: r.field4, field8: r.field8, fieldc: r.fieldc };
          }
          if ((state.fieldb8 >>> 0) !== 0x3f800000)
            world.nativeFrameMotion?.weather?.(state.fieldc, null);
          else if (typeof shadeWeather.captureUnshaded === 'function')
            shadeWeather.captureUnshaded(weatherRects, world.nativeFrameMotion);
          if (typeof shadeWeather.shadeRects === 'function') shadeWeather.shadeRects(weatherRects);
          else for (let i = 0; i < nPending; i++) shadeWeather(weatherRects[i]);
        }
        if ((state.fieldb8 >>> 0) !== 0x3f800000 || !equalOrUnordered(float(state.fieldb8), float(world.global6443bc))) {
          if (nil(shell()) || shell().flag2b === 0) {
            world.global6443bc = state.fieldb8;
            const desktop = world.desktopSceneAvailable && world.global66a820?.field0 === NATIVE_SPECIAL_AREA_TABLES.transitory;
            call('scaleNativeFramePublicationSurface', state.fieldc, state.fieldb8, desktop); //43e770 raw float bits
            // Port addition: the Case search (browser-case-search.js) is shaded as this frame is.
            world.nativeCaseSearch?.shade(state.fieldb8);
            world.nativeClothesClosetFilter?.shade(state.fieldb8); // the clothes closet's search row (browser-clothes-closet-filter.js)
            world.nativeToyClosetFilter?.shade(state.fieldb8);
          }
        }
        // Continue native drawing and AfterDraw while an edition or lighting change loads.
        // Keep the previous complete frame on screen until its replacement can be drawn in full.
        if (!world.holdWideRoomFrame?.()) {
          for (let i = 0; i < count(pending); i++) {
            const destination = at(pending, i), source = at(pending, i);
            call('blitNativeFramePublicationSurface', state.fieldc, world.global663500, source, destination, 0); //43e970
          }
          world.wideRoomFrameComposed?.();
        }
      }
      clear(current); clear(pending);
      if (stack !== null) memory.releaseStackStorage(stack);
    } catch (error) {
      if (Number.isInteger(error?.nativeCode)) { if (stack !== null) memory.releaseStackStorage(stack); }
      else if (stack === null && deferred !== null) memory.registerStackStorage(new deferred(0x1c));
      throw error;
    } finally {
      for (let k = 0; k < cachedCount; k++) { cachedActors[k] = null; cachedSpans[k] = null; }
    }
  }
  const publishWorldFrameOutput = vector => publish(world.global668e30, vector);
  return { publish, count, at, hostServices: { publishWorldFrameOutput } };
}
