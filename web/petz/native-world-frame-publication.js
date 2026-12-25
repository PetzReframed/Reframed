import {WIDE_ROOM_WING,WIDE_ROOM_WIDTH} from './wide-room-geometry.js';
import {wideDoorBounds} from './native-wide-kitchen-door.js';
import {isWideBeachWave,wideBeachWaveBounds} from './native-wide-beach-wave.js';
import {forWideWeatherCopies,outdoorWeatherField} from './native-wide-weather.js';
import {NATIVE_SPECIAL_AREA_TABLES} from './native-special-area-construction.js';
import {createNativeSurfaceBrightness} from './native-surface-brightness.js';
import { nativeRuntimeMemoryFor, nativeRuntimePointerSlots, nativeRuntimeSpan } from '../shared/native-runtime-memory.js';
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
  function append(destination, source) {
    for (let i = 0; i < count(source); i++) add(destination, at(source, i));
  }
  const reuseRect = { field0: 0, field4: 0, field8: 0, fieldc: 0 };
  function appendActor(destination, actor, offset) {
    const source=region(actor,offset);
    if(isWideBeachWave(world,actor)){
      for(let i=0;i<count(source);i++)add(destination,wideBeachWaveBounds(world,actor,at(source,i)));
      return;
    }
    if(world.wideKitchenDoorFor?.(actor)){
      const left=rectangle(actor,0x140).field0;
      for(let i=0;i<count(source);i++){
        const rect=at(source,i);
        add(destination,rect.field0===left?wideDoorBounds(world,actor,rect):rect);
      }
      return;
    }
    if(!outdoorWeatherField(actor)?.wide||!world.wideRoomActive?.())return append(destination,source);
    const nativeAdd=world.addNativeFramePublicationRegion===undefined;
    for(let i=0;i<count(source);i++){
      const rect=at(source,i);
      add(destination,rect);
      const r0=rect.field0,r4=rect.field4,r8=rect.field8,rc=rect.fieldc;
      forWideWeatherCopies(actor,rect,dx=>{
        if(nativeAdd){
          reuseRect.field0=r0+dx;reuseRect.field4=r4;reuseRect.field8=r8+dx;reuseRect.fieldc=rc;
          regions.add(destination,reuseRect);
        }else add(destination,{field0:r0+dx,field4:r4,field8:r8+dx,fieldc:rc});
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
  const ACTOR_PUB_FIELDS = Object.freeze(['flag136', 'flag137', 'field138', 'flag13c', 'flag13d', 'field140', 'field144', 'field148', 'field14c', 'field150', 'field154', 'field158', 'field15c']);
  const ACTOR_REG_FIELDS = Object.freeze(['field4', 'field2c']);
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
  function publish(renderer, vector) {
    const memory = nativeRuntimeMemoryFor(renderer); if (!memory) fail('renderer storage');
    const rendererRaw = memory.owner(renderer);
    const rendererOwner = renderer === rendererRaw || (!ArrayBuffer.isView(renderer) && (!('backing' in renderer) || renderer.backing === rendererRaw)) ? rendererRaw : renderer;
    const state = record(rendererOwner, 0, 0xbc, rendererPointers, rendererBit);
    const stack = memory.registerStackStorage(call('getNativeFramePublicationStackBytes', 0x1c));
    let scratchRect = null;
    const getScratchRect = () => scratchRect ??= createNativeHeapRecordViews(memory, stack).record(0xc, 16);
    try {
      const mode = world.global668e20, surface = state.fieldc;
      virtual(surface, 0x20, mode+(world.wideRoomActive?.()?WIDE_ROOM_WING:0), mode);
      const nativeAdd = world.addNativeFramePublicationRegion === undefined;
      for (let i = 0; i < vector.field4; i++) {
        let actor = entry(vector, i);
        let span = directActorSpan(actor);
        if (span) {
          const d = span.data;
          const b0 = d.getInt32(0x140, true), b4 = d.getInt32(0x144, true), b8 = d.getInt32(0x148, true), bc = d.getInt32(0x14c, true);
          const p0 = d.getInt32(0x150, true), p4 = d.getInt32(0x154, true), p8 = d.getInt32(0x158, true), pc = d.getInt32(0x15c, true);
          if (b0 !== p0 || b4 !== p4 || b8 !== p8 || bc !== pc) {
            if (nativeAdd && world.addNativeFramePublicationRegion === undefined) {
              reuseRect.field0 = p0; reuseRect.field4 = p4; reuseRect.field8 = p8; reuseRect.fieldc = pc;
              regions.add(region(span.bytes, 0x194), reuseRect);
            } else {
              add(region(span.bytes, 0x194), rectangle(span.bytes, 0x150));
            }
            const next = entry(vector, i);
            if (next !== actor || span.life.freed || !span.direct()) { actor = next; span = directActorSpan(actor); }
          }
          if (span) {
            if (span.data.getInt32(0x138, true) !== 0 || span.bytes[0x13c] !== 0) {
              if (nativeAdd && world.addNativeFramePublicationRegion === undefined) {
                const sd = span.data;
                reuseRect.field0 = sd.getInt32(0x140, true); reuseRect.field4 = sd.getInt32(0x144, true);
                reuseRect.field8 = sd.getInt32(0x148, true); reuseRect.fieldc = sd.getInt32(0x14c, true);
                regions.add(region(span.bytes, 0x160), reuseRect);
              } else {
                add(region(span.bytes, 0x160), rectangle(span.bytes, 0x140));
              }
            }
            continue;
          }
        }
        let s = actorRecord(actor);
        if (s.field140 !== s.field150 || s.field144 !== s.field154 || s.field148 !== s.field158 || s.field14c !== s.field15c)
          add(region(actor, 0x194), rectangle(actor, 0x150));
        actor = entry(vector, i); s = actorRecord(actor);
        if (s.field138 !== 0 || s.flag13c !== 0) add(region(actor, 0x160), rectangle(actor, 0x140));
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
        for (let i = 0; i < vector.field4; i++) {
          let actor = entry(vector, i);
          let span = directActorSpan(actor);
          if (span) {
            if (span.bytes[0x137] === 0 || span.bytes[0x136] === 0) continue;
          } else {
            const s = actorRecord(actor);
            if (s.flag137 === 0 || s.flag136 === 0) continue;
          }
          if (!emptyDirectActorRegion(span, 0x194)) {
            appendActor(current, actor, 0x194);
            const next = entry(vector, i);
            if (next !== actor || !span || span.life.freed || !span.direct()) { actor = next; span = directActorSpan(actor); }
          }
          if (!emptyDirectActorRegion(span, 0x160)) {
            appendActor(current, actor, 0x160);
            const next = entry(vector, i);
            if (next !== actor || !span || span.life.freed || !span.direct()) { actor = next; span = directActorSpan(actor); }
          }
          if (span ? span.bytes[0x13d] !== 0 : actorRecord(actor).flag13d !== 0) {
            if (!emptyDirectActorRegion(span, 0x194)) {
              appendActor(background, actor, 0x194);
              const next = entry(vector, i);
              if (next !== actor || !span || span.life.freed || !span.direct()) { actor = next; span = directActorSpan(actor); }
            }
            if (!emptyDirectActorRegion(span, 0x160)) appendActor(background, actor, 0x160);
          }
        }
      }
      const shadeWeather=world.nativeRareWeather?.beginDraw(state.fieldc,()=>{state.flag11=1;},rectangle(shell(),0x2ac));
      world.updateWideRoomAnimation?.(rect=>{add(current,rect);add(background,rect);},
        (state.fieldb8>>>0)===0x3f800000?state.fieldc:null,shadeWeather);
      if (count(current) !== 0 && !nil(state.field8)) {
        for (let i = 0; i < count(background); i++) {
          const rect = at(background, i);
          if (!nil(state.field4) && state.flagb4 === 0)
            call('drawNativeFramePublicationBackground', renderer, state.field8, rect); //48e040
          else if (shell().field274 !== 3) virtual(state.field8, 0x18, rect, state.fieldb0);
        }
        for (let i = 0; i < vector.field4; i++) {
          const actor = entry(vector, i), span = directActorSpan(actor);
          if (span ? span.bytes[0x136] !== 0 : actorRecord(actor).flag136 !== 0) call('drawNativeFramePublicationActor', renderer, actor, state.field8, current); //48f780
        }
      }
      if (state.flag11 !== 0) {
        state.flag11 = 0;
        clear(pending); add(pending, rectangle(shell(), 0x2ac));
        clear(background); add(background, rectangle(shell(), 0x2ac));
      } else {
        append(pending, current);
        clear(background); append(background, pending);
        for (let i = 0; i < vector.field4; i++) {
          let actor = entry(vector, i);
          let span = directActorSpan(actor);
          if (span ? span.bytes[0x137] === 0 : actorRecord(actor).flag137 === 0) continue;
          if (!emptyDirectActorRegion(span, 0x194)) {
            appendActor(pending, actor, 0x194);
            const next = entry(vector, i);
            if (next !== actor || !span || span.life.freed || !span.direct()) { actor = next; span = directActorSpan(actor); }
          }
          if (!emptyDirectActorRegion(span, 0x160)) {
            appendActor(pending, actor, 0x160);
            const next = entry(vector, i);
            if (next !== actor || !span || span.life.freed || !span.direct()) { actor = next; span = directActorSpan(actor); }
          }
          if (span ? span.bytes[0x13d] !== 0 : actorRecord(actor).flag13d !== 0) {
            if (!emptyDirectActorRegion(span, 0x194)) {
              appendActor(background, actor, 0x194);
              const next = entry(vector, i);
              if (next !== actor || !span || span.life.freed || !span.direct()) { actor = next; span = directActorSpan(actor); }
            }
            if (!emptyDirectActorRegion(span, 0x160)) appendActor(background, actor, 0x160);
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
          shadeWeather?.(rect);
        }
        // Port addition: the part of each of the Case's port controls that this frame shows (browser-case-controls.js).
        const caseControls = world.nativeCaseControls;
        caseControls?.composing(state.fieldc);
        const antClips=[];
        if(world.nativeBackyardAnts)for(let i=0;i<count(pending);i++){const r=at(pending,i);antClips.push({field0:r.field0,field4:r.field4,field8:r.field8,fieldc:r.fieldc});}
        const ants=world.nativeBackyardAnts?.beginDraw(state.fieldc,antClips);
        world.nativeSandstorm?.draw(state.fieldc);
        const tumbleweeds=world.nativeSandstorm?.beginDraw(state.fieldc);
        for (let i = 0; i < vector.field4; i++) {
          const actor = entry(vector, i), span = directActorSpan(actor);
          if (span ? span.bytes[0x136] === 0 : actorRecord(actor).flag136 === 0) {ants?.beforeActor(actor);tumbleweeds?.beforeActor(actor);call('drawNativeFramePublicationActor', renderer, actor, state.fieldc, pending, shadeWeather);}
        }
        ants?.finish();tumbleweeds?.finish();
        // Port addition (Fast weather): the AfterDraw each parked weather particle missed here.
        world.nativeWeatherDormancy?.afterDraw();
        caseControls?.composed(state.fieldc);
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
      memory.releaseStackStorage(stack);
    } catch (error) {
      if (Number.isInteger(error?.nativeCode)) memory.releaseStackStorage(stack);
      throw error;
    }
  }
  const publishWorldFrameOutput = vector => publish(world.global668e30, vector);
  return { publish, count, at, hostServices: { publishWorldFrameOutput } };
}
