import { createNativeRawFrameOffsets } from './native-raw-frame-offsets.js';
import { nativeRuntimeMemoryFor, nativeRuntimeAttachments, nativeRuntimeSpan } from '../shared/native-runtime-memory.js';
import { nativeActorRetainedView } from './native-actor-storage.js';
import { nativeBallzCartesianStorage, nativeBallzDwords, nativeBallzAccessorsIntact } from './native-ballz-storage.js';
import { createNativeCartesianPoseCache, createNativeCartesianPoseState, nativeCartesianPoseStateWords } from './native-cartesian-pose-cache.js';
import { createNativeCartesianBuffers } from './native-cartesian-buffers.js';
import { createNativeRetainedVector } from './native-retained-vector.js';
import { createNativeReferenceLink, nativeReferenceRow } from './native-reference-link.js';
import { createNativeFrameData } from './native-frame-data.js';
import { createNativeRawFrameComposition } from './native-raw-frame-composition.js';
import { createNativeSpeciesPoseMods } from './native-species-pose-mods.js';
import { createNativeCatLegExtensions } from './native-cat-leg-extensions.js';
import { createNativeDogLegExtensions } from './native-dog-leg-extensions.js';
import { createNativeFramePose } from './native-frame-pose.js';
import { createNativeInitialFrameSizing } from './native-initial-frame-sizing.js';
import { createNativeDynamicBallSizes } from './native-dynamic-ball-sizes.js';
import { createNativeFrameBounds } from './native-frame-bounds.js';
import { createNativeFrameGeometry } from './native-frame-geometry.js';
import { createNativeRawBallModifiers } from './native-raw-ball-modifiers.js';
import { createNativeRawFrameAlignment } from './native-raw-frame-alignment.js';
import { createNativeRawBodyLegs } from './native-raw-body-legs.js';
import { createNativeRawFaceHead } from './native-raw-face-head.js';
import { createNativeRawEarsFeet } from './native-raw-ears-feet.js';

// GetCartesianCoordinates' pose stages read +50 as a byte and +68/+6c as
// signed little-endian WORDs of the state's byte view (the narrowed view's
// prototype); other byte views keep the DataView construction.
const NARROWED_FIELDS = {
  field50: { get() { return this.bytes[0x50]; } },
  field68: { get() { const b = this.bytes; return ((b[0x68] | b[0x69] << 8) << 16) >> 16; } },
  field6c: { get() { const b = this.bytes; return ((b[0x6c] | b[0x6d] << 8) << 16) >> 16; } },
};
// getFrameGeometryPose's view: points and the bounds' left/top are read live
// from the cached frame on each access.
class FrameGeometryPoseBounds {
  #frame;
  constructor(frame) { this.#frame = frame; }
  get left() { return this.#frame.bounds[0]; }
  get top() { return this.#frame.bounds[1]; }
}
class FrameGeometryPose {
  #frame;
  constructor(frame) { this.#frame = frame; this.bounds = new FrameGeometryPoseBounds(frame); }
  get points() { return this.#frame.field544.points; }
}

const TYPED_ARRAY = Object.getPrototypeOf(Uint8Array.prototype);
const typedBuffer = Object.getOwnPropertyDescriptor(TYPED_ARRAY, 'buffer').get;
const typedOffset = Object.getOwnPropertyDescriptor(TYPED_ARRAY, 'byteOffset').get;
const typedLength = Object.getOwnPropertyDescriptor(TYPED_ARRAY, 'length').get;
const typedSubarray = Object.getOwnPropertyDescriptor(TYPED_ARRAY, 'subarray').value;
const bufferResizable = Object.getOwnPropertyDescriptor(ArrayBuffer.prototype, 'resizable')?.get;
const int16Fill = Int16Array.prototype.fill;
const GEOMETRY_FRAME_FIELDS = Object.freeze(['field144', 'field544', 'field548', 'field54c']);
const POSE_STATES = Symbol('Cartesian pose states');
const FRAME_POSE_VIEW = Symbol('frame geometry pose view');
const fallbackPoseStates = new WeakMap(), fallbackFramePoseViews = new WeakMap();
const geometryByWorld = new WeakMap();
function privateInt16Array(value, count) {
  if (!ArrayBuffer.isView(value) || Object.getPrototypeOf(value) !== Int16Array.prototype ||
      Object.hasOwn(value, 'length') || Object.hasOwn(Int16Array.prototype, 'length')) return false;
  const buffer = typedBuffer.call(value);
  return buffer instanceof ArrayBuffer && !(bufferResizable && bufferResizable.call(buffer)) &&
    typedLength.call(value) >= count;
}
function framePoseView(frame) {
  if (frame === null || (typeof frame !== 'object' && typeof frame !== 'function')) return new FrameGeometryPose(frame);
  const attached = nativeRuntimeAttachments(frame);
  if (attached !== null) return attached[FRAME_POSE_VIEW] ??= new FrameGeometryPose(frame);
  let view = fallbackFramePoseViews.get(frame);
  if (view === undefined) fallbackFramePoseViews.set(frame, view = new FrameGeometryPose(frame));
  return view;
}
function copyPackedBalls(rawBytes, bytes, baseCount) {
  const source = new DataView(rawBytes.buffer, rawBytes.byteOffset, rawBytes.byteLength);
  const destination = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  for (let ball = 0; ball < baseCount; ball++) {
    const at = ball * 10;
    destination.setUint32(at, source.getUint32(14 + at, true), true);
    destination.setUint32(at + 4, source.getUint32(18 + at, true), true);
    destination.setUint16(at + 8, source.getUint16(22 + at, true), true);
  }
}

const UNSET = {};
function bindWorldGetter(target, name) {
  let lastFn = UNSET, lastBound;
  return {
    enumerable: true,
    configurable: true,
    get() {
      const fn = target[name];
      if (fn === lastFn) return lastBound;
      if (typeof fn !== 'function') return fn;
      lastFn = fn;
      return lastBound = fn.bind(target);
    },
  };
}

// Actual heap composition of GetCartesianCoordinates 4564b0. The cold prefix
// 4565b8..4566d4 acquires/composes raw data, clears radii, resizes Cartesian
// records, copies DWORD/DWORD/WORD records and applies species modifications.
// Prefix SHA256: ba2c3de6898bd5650bb14bdf425d988b7fa1be6f269f030a64b09ab9ef8fb17e.
// Subsequent stages and cache ownership are the separately pinned native kernels.
// Allocation and all raw leases remain owned by the shared world's platform host.
export function createNativeHeapFrameGeometry(world) {
  if (world && (typeof world === 'object' || typeof world === 'function')) {
    const existing = geometryByWorld.get(world);
    if (existing) return existing;
  }
  const host = world;
  const fail = name => { throw new Error(`Native heap frame geometry requires ${name}.`); };
  const heap = value => {
    const memory = nativeRuntimeMemoryFor(value);
    if (!memory) fail('shared heap receiver');
    memory.bytes(value);
    return memory;
  };
  const heapBytes = value => {
    const memory = nativeRuntimeMemoryFor(value);
    if (!memory) fail('shared heap receiver');
    return memory.bytes(value);
  };
  const vectors = new WeakMap(), facades = new WeakMap();
  // The BallState at actor+3084/31b8 as a Cartesian pose state. Its fields
  // are live accessors over the actor's own bytes and it carries no other
  // state, so one projection per allocation and base serves every lookup;
  // the caller still checks the actor's lifetime first.
  function poseState(actor, base) {
    const bytes = heapBytes(actor), attached = nativeRuntimeAttachments(bytes);
    let states = attached !== null ? attached[POSE_STATES] : fallbackPoseStates.get(bytes);
    if (!states) {
      states = { s3084: null, s31b8: null };
      if (attached !== null) attached[POSE_STATES] = states;
      else fallbackPoseStates.set(bytes, states);
    }
    if (base === 0x31b8) {
      let state = states.s31b8;
      if (!state) {
        const view = typedSubarray.call(bytes, base, base + 0x134);
        state = states.s31b8 = createNativeCartesianPoseState(new Uint32Array(typedBuffer.call(view), typedOffset.call(view), 77));
      }
      return state;
    }
    if (base === 0x3084) {
      let state = states.s3084;
      if (!state) {
        const view = typedSubarray.call(bytes, base, base + 0x134);
        state = states.s3084 = createNativeCartesianPoseState(new Uint32Array(typedBuffer.call(view), typedOffset.call(view), 77));
      }
      return state;
    }
    const view = bytes.subarray(base, base + 0x134);
    return createNativeCartesianPoseState(new Uint32Array(view.buffer, view.byteOffset, 77));
  }
  // Every stage factory used per call below only defines closures over
  // (actor, scoped). Species modifications, frame pose and bounds also test
  // that getRawFrameNode is a function, which the raw frame host always
  // provides. Keep one plain stage bag per actor as an attachment when available.
  const STAGE_BAG = Symbol('heap frame geometry stages');
  const stageInstances = new WeakMap();
  function actorStages(actor) {
    if (actor === null || (typeof actor !== 'object' && typeof actor !== 'function')) return null;
    const attached = nativeRuntimeAttachments(actor);
    let bag = attached !== null ? attached[STAGE_BAG] : stageInstances.get(actor);
    if (bag === undefined) {
      bag = {
        data: null, comp: null, species: null, pose: null, sizing: null, dynamic: null,
        bounds: null, cache: null, offsets: null, catLegs: null, dogLegs: null,
        ballMods: null, alignment: null, bodyLegs: null, faceHead: null, earsFeet: null,
        geometry: null,
      };
      if (attached !== null) attached[STAGE_BAG] = bag;
      else stageInstances.set(actor, bag);
    }
    return bag;
  }
  function stage(actor, key, create) {
    const bag = actorStages(actor);
    if (bag === null) return create(actor, scoped);
    return bag[key] ??= create(actor, scoped);
  }
  // The narrowed view of a byte-backed state has no own data and is passed only
  // to the pose stages below, so one view per state serves every call.
  const narrowedStates = new WeakMap();
  const rings = new WeakMap(), originalNodes = new WeakMap();
  function headingNode(node) {
    heap(node);
    if (rings.has(node)) return rings.get(node);
    const view = new Proxy(node, { get(target, name) {
      if (name === 'field144') return nativeBallzDwords(target.field144);
      if (name === 'field4') return headingNode(target.field4);
      return Reflect.get(target, name, target);
    } });
    rings.set(node, view); originalNodes.set(view, node); return view;
  }
  function references(allocation) {
    if (allocation === null || allocation === 0) return null;
    if (vectors.has(allocation)) return vectors.get(allocation);
    const memory = heap(allocation), pointer = memory.bytes(allocation), owner = memory.owner(allocation);
    if (pointer.byteOffset !== owner.byteOffset) fail('base retained vector allocation');
    allocation = owner;
    if (vectors.has(allocation)) return vectors.get(allocation);
    const bytes = memory.bytes(allocation);
    // Preserve canonical self links without reading stale unused row contents.
    const result = Array.from({ length: Math.floor(bytes.length / 16) }, (_, index) => nativeReferenceRow(allocation,index));
    Object.defineProperty(result, 'backing', { value: bytes });
    memory.bindView(result, allocation);
    vectors.set(allocation, result); vectors.set(result, result);
    return result;
  }
  function retained(actor, token) {
    const memory = heap(actor), value = memory.resolvePointer(token);
    heap(value);
    return value.fieldc && typeof value.fieldc === 'object' ? value : nativeActorRetainedView(value);
  }
  function list(value) {
    if (facades.has(value)) return facades.get(value);
    const result = {};
    Object.defineProperty(result, 'field0', {
      get: () => references(value.field0), set: allocation => { value.field0 = allocation; },
    });
    for (const field of ['field4', 'field8']) Object.defineProperty(result, field, {
      get: () => value[field], set: word => { value[field] = word; },
    });
    facades.set(value, result); return result;
  }
  const services = {
    allocateRetainedReferences: size => references(world.allocateNativePetConstruction(size)),
    freeRetainedReferences: allocation => world.freeNativePetConstruction(allocation),
    assignBallStateReference: (record, resource) => links.assign(record, resource),
    destroyRetainedReference: (record, flags) => links.destroy(record, flags),
    allocateCartesianRecords: size => nativeBallzCartesianStorage(world.allocateNativePetConstruction(size)),
    freeCartesianRecords: allocation => world.freeNativePetConstruction(allocation),
    copyCartesianPoseRetainedState: (actor, destination, source) =>
      retainedVector.copy(list(retained(actor, destination)), list(retained(actor, source))),
    getCartesianPoseRetainedState: (actor, token) => retained(actor, token),
    linkCartesianPoseRetainedState: (actor, token, resource) => links.assign(retained(actor, token).fieldc, resource),
    computeCartesianPoseGeometry(actor, node, state, frame, count) {
      heap(node);
      const byteState = state.bytes instanceof Uint8Array && typedLength.call(state.bytes) >= 0x6e;
      const words = byteState ? nativeCartesianPoseStateWords(state) : null;
      let raw = host.acquireRawFrame(actor, node, words !== null ? words[0] | 0 : state.field0);
      const bag = actorStages(actor);
      const data = bag ? (bag.data ??= createNativeFrameData(actor, scoped)) : createNativeFrameData(actor, scoped);
      const composition = bag ? (bag.comp ??= createNativeRawFrameComposition(actor, scoped)) : createNativeRawFrameComposition(actor, scoped);
      for (let index = 0; index < 5; index++) {
        const from = state.words[0xb4 / 4 + index] | 0, to = state.words[0xc8 / 4 + index] | 0;
        if (from >= 0 && to >= 0 && from !== to && data.getRealData(node, from, false) !== null &&
            data.getRealData(node, state.words[0xc8 / 4 + index] | 0, false) !== null) {
          const flag = state.bytes[0xdc + index] !== 0;
          const liveTo = state.words[0xc8 / 4 + index] | 0, liveFrom = state.words[0xb4 / 4 + index] | 0;
          raw = composition.generateDiffFrame(node, raw, liveFrom, liveTo, flag);
        }
      }
      if ((words !== null ? words[0x24] | 0 : state.field90) !== 0) raw = composition.generateBlendFrame(node, raw, state);
      const frameSpan = nativeBallzAccessorsIntact(frame, GEOMETRY_FRAME_FIELDS) ? nativeRuntimeSpan(frame) : null;
      const canonicalFrame = frameSpan !== null && frameSpan.bytes === frame && frameSpan.length >= 0x550;
      let radiiCleared = false;
      if (canonicalFrame && Number.isInteger(count) && count >= 0 && count <= 512) {
        const radii = frame.field144;
        if (privateInt16Array(radii, count)) {
          if (count > 0) int16Fill.call(radii, 0, 0, count);
          radiiCleared = true;
        }
      }
      if (!radiiCleared) buffers.clearRadii(frame, count);
      const baseCount = node.field150;
      let resized = false;
      if (canonicalFrame && !frameSpan.life.freed && Number.isInteger(baseCount) &&
          baseCount >= -0x80000000 && baseCount <= 0x7fffffff) {
        const currentCount = frameSpan.data.getInt32(0x548, true), capacity = frameSpan.data.getInt32(0x54c, true);
        if (currentCount >= baseCount && capacity >= currentCount) resized = true;
      }
      if (!resized) buffers.resize(frame, Math.max(frame.field548, baseCount));
      const rawBytes = raw.bytes, bytes = frame.field544.bytes, length = baseCount * 10;
      // The DWORD, DWORD, WORD little-endian copy of each ball is its 10 bytes:
      // one copy when both ranges are in bounds and do not overlap.
      if (rawBytes instanceof Uint8Array && bytes instanceof Uint8Array && Number.isInteger(baseCount) && baseCount >= 0) {
        if (baseCount > 0) {
          const rawLen = typedLength.call(rawBytes), dstLen = typedLength.call(bytes);
          if (14 + length <= rawLen && length <= dstLen) {
            const rawBuf = typedBuffer.call(rawBytes), dstBuf = typedBuffer.call(bytes);
            const rawOff = typedOffset.call(rawBytes) + 14, dstOff = typedOffset.call(bytes);
            if (rawBuf !== dstBuf || rawOff + length <= dstOff || dstOff + length <= rawOff) {
              bytes.set(typedSubarray.call(rawBytes, 14, 14 + length));
            } else {
              copyPackedBalls(rawBytes, bytes, baseCount);
            }
          } else {
            copyPackedBalls(rawBytes, bytes, baseCount);
          }
        }
      } else {
        copyPackedBalls(rawBytes, bytes, baseCount);
      }
      (bag ? (bag.species ??= createNativeSpeciesPoseMods(actor, scoped)) : createNativeSpeciesPoseMods(actor, scoped)).apply(node, frame, state);
      let narrowed;
      if (byteState) {
        narrowed = narrowedStates.get(state);
        if (narrowed === undefined) narrowedStates.set(state, narrowed = Object.preventExtensions(Object.create(state, NARROWED_FIELDS)));
      } else {
        narrowed = Object.create(state);
        const stateData = new DataView(state.bytes.buffer, state.bytes.byteOffset, state.bytes.byteLength);
        Object.defineProperty(narrowed, 'field50', { get: () => state.bytes[0x50] });
        Object.defineProperty(narrowed, 'field68', { get: () => stateData.getInt16(0x68, true) });
        Object.defineProperty(narrowed, 'field6c', { get: () => stateData.getInt16(0x6c, true) });
      }
      (bag ? (bag.pose ??= createNativeFramePose(actor, scoped)) : createNativeFramePose(actor, scoped)).apply(node, narrowed, frame, raw, count, words);
      (bag ? (bag.sizing ??= createNativeInitialFrameSizing(actor, scoped)) : createNativeInitialFrameSizing(actor, scoped)).apply(node, narrowed, frame, count, words);
      (bag ? (bag.dynamic ??= createNativeDynamicBallSizes(actor, scoped)) : createNativeDynamicBallSizes(actor, scoped)).apply(node, narrowed, raw, frame.field144, words);
    },
    computeCartesianPoseBounds: (actor, node, state, frame, count) =>
      stage(actor, 'bounds', createNativeFrameBounds).apply(node, state, frame, count),
    releaseCartesianPoseRawFrame: (actor, node, frame) => host.releaseRawFrame(actor, node, frame),
    getFrameGeometryResources: actor => actor.execution.field3080,
    getStackPlaybackResources: actor => actor.execution.field3080,
    getFrameGeometryBallCount: actor => actor.execution.field3080.fieldc.field184.field8,
    getFrameGeometryDefaultGlueBall: actor => actor.execution.field3080.fieldc.field184.field322c,
    getFrameGeometryData: actor => headingNode(actor.execution.field3080),
    loadFrameGeometryRawFrame: (actor, node, frame) => host.acquireRawFrame(actor, originalNodes.get(node) ?? node, frame),
    releaseFrameGeometryRawFrame: (actor, node, frame) => host.releaseRawFrame(actor, originalNodes.get(node) ?? node, frame),
    getFrameGeometryDrawRect: actor => host.getGazeDrawRect(actor),
    getPettingCartesianPose(actor, node, base) {
      if (base !== 0x31b8) fail("native petting BallState offset");
      const state = poseState(actor, base);
      return stage(actor, 'cache', createNativeCartesianPoseCache).get(node, state);
    },
    getFrameGeometryPose(actor, node, base) {
      if (base !== 0x3084 && base !== 0x31b8) fail('native actor BallState offset');
      const state = poseState(actor, base);
      return framePoseView(stage(actor, 'cache', createNativeCartesianPoseCache).get(node, state));
    },
    //4552b0 captures both raw leases and the Ballz receiver before alignment.
    //452580 performs the same root lock/group unlock sequence as its inlined
    //root branch; nonroot calls start from the selected live ring node.
    acquireRawOffsetFrame: (actor, node, frame) => host.acquireRawFrame(actor, node, frame),
    getRawOffsetAlignment: (actor, node, from, to) => alignment(actor, node, from, to),
    getRawOffsetData: (_actor, node) => node,
    releaseRawOffsetRootFrame: (actor, _resource, frame, _raw, node) => host.releaseRawFrame(actor, node, frame),
    releaseRawOffsetFrame: (actor, _resource, frame, _raw, node) => host.releaseRawFrame(actor, node, frame),
    getFrameUpdateRawOffset: (actor, node, from, to, ball) => stage(actor, 'offsets', createNativeRawFrameOffsets).getRawOffset(node, from, to, ball),
    getSpatialRawOffset: (actor, node, from, to, ball) => stage(actor, 'offsets', createNativeRawFrameOffsets).getRawOffset(node, from, to, ball),
    getRawFrameAlignment: (actor, node, from, to) => alignment(actor, node, from, to),
    extendCatLegs: (actor, ...args) => stage(actor, 'catLegs', createNativeCatLegExtensions).apply(...args),
    extendDogLegs: (actor, ...args) => stage(actor, 'dogLegs', createNativeDogLegExtensions).apply(...args),
  };
  // Preserve one shared callback environment and its live overrides. Services
  // live directly on a plain object inheriting from the fallback proxy so
  // internal stage lookups avoid Proxy traps, while hot host callbacks use
  // inline-cached bound getters.
  const bound = new WeakMap();
  const worldProxy = new Proxy(world, { get(target, name) {
    const value = Reflect.get(target, name, target);
    if (typeof value !== 'function') return value;
    let result = bound.get(value);
    if (result === undefined) bound.set(value, result = value.bind(target));
    return result;
  } });
  const scoped = Object.create(worldProxy);
  for (const name of ['getRawFrameNode', 'getFrameDataNode', 'acquireRawFrame', 'releaseRawFrame',
    'getGazeDrawRect', 'allocateNativePetConstruction', 'freeNativePetConstruction', 'resolveReferenceLinkHead']) {
    Object.defineProperty(scoped, name, bindWorldGetter(world, name));
  }
  Object.assign(scoped, services);
  const links = createNativeReferenceLink(scoped), retainedVector = createNativeRetainedVector(scoped);
  const buffers = createNativeCartesianBuffers(scoped);
  function alignment(actor, node, from, to) {
    // CheckAlignment has an explicit XBallz receiver; the screen helper normally
    // obtains it through actor+3080. Preserve the supplied captured receiver.
    const context = Object.create(scoped);
    context.getFrameGeometryData = () => headingNode(node);
    return createNativeFrameGeometry(actor, context).checkStackPlaybackAlignment(actor, from, to);
  }
  for (const [key, constructor, methods] of [
    ['ballMods', createNativeRawBallModifiers, { moveRawBallz: 'moveBallz', projectRawBallz: 'projectBallz' }],
    ['alignment', createNativeRawFrameAlignment, { updateRawFrameAlignment: 'updateAlignment' }],
    ['bodyLegs', createNativeRawBodyLegs, { extendRawBody: 'extendBody', extendRawLegs: 'extendLegs' }],
    ['faceHead', createNativeRawFaceHead, { extendRawFace: 'extendFace', enlargeRawHead: 'enlargeHead' }],
    ['earsFeet', createNativeRawEarsFeet, { extendRawEars: 'extendEars', enlargeRawFeet: 'enlargeFeet' }],
  ]) for (const [service, method] of Object.entries(methods)) {
    scoped[service] = services[service] = (actor, ...args) => stage(actor, key, constructor)[method](...args);
  }
  const drawRectDescriptor = { rect: { get() { return this.drawRect; } } };
  const adaptDrawRect = context => context && !('rect' in context) && 'drawRect' in context
    ? Object.create(context, drawRectDescriptor) : context;
  scoped.moveStackPlaybackRect = services.moveStackPlaybackRect = (actor, context, ...rest) =>
    stage(actor, 'geometry', createNativeFrameGeometry).moveStackPlaybackRect(actor, adaptDrawRect(context), ...rest);
  scoped.moveStackPlaybackRectBall = services.moveStackPlaybackRectBall = (actor, resource, context, ...rest) =>
    stage(actor, 'geometry', createNativeFrameGeometry).moveStackPlaybackRectBall(actor, resource, adaptDrawRect(context), ...rest);
  for (const name of ['getGazeBallOffset', 'checkStackPlaybackAlignment',
    'getStackPlaybackGlueBall', 'makeFocusRect', 'makeFocusRectBall']) {
    scoped[name] = services[name] = (actor, ...args) =>
      stage(actor, 'geometry', createNativeFrameGeometry)[name](actor, ...args);
  }
  const nonActor = new Set(['allocateRetainedReferences', 'freeRetainedReferences', 'assignBallStateReference',
    'destroyRetainedReference', 'allocateCartesianRecords', 'freeCartesianRecords']);
  const api = { hostServices: services,
    actorHostServices: Object.fromEntries(Object.entries(services).filter(([name]) => !nonActor.has(name))) };
  if (world && (typeof world === 'object' || typeof world === 'function')) geometryByWorld.set(world, api);
  return api;
}
