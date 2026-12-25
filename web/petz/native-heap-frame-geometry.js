import { createNativeRawFrameOffsets } from './native-raw-frame-offsets.js';
import { nativeRuntimeMemoryFor } from '../shared/native-runtime-memory.js';
import { nativeActorRetainedView } from './native-actor-storage.js';
import { nativeBallzCartesianStorage, nativeBallzDwords } from './native-ballz-storage.js';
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
  const host = world;
  const fail = name => { throw new Error(`Native heap frame geometry requires ${name}.`); };
  const heap = value => {
    const memory = nativeRuntimeMemoryFor(value);
    if (!memory) fail('shared heap receiver');
    memory.bytes(value);
    return memory;
  };
  const vectors = new WeakMap(), facades = new WeakMap();
  // The BallState at actor+3084/31b8 as a Cartesian pose state. Its fields
  // are live accessors over the actor's own bytes and it carries no other
  // state, so one projection per allocation and base serves every lookup;
  // the caller still checks the actor's lifetime first.
  const poseStates = new WeakMap();
  function poseState(memory, actor, base) {
    const bytes = memory.bytes(actor);
    let states = poseStates.get(bytes);
    if (!states) poseStates.set(bytes, states = { s3084: null, s31b8: null });
    if (base === 0x31b8) {
      let state = states.s31b8;
      if (!state) {
        const view = bytes.subarray(base, base + 0x134);
        state = states.s31b8 = createNativeCartesianPoseState(new Uint32Array(view.buffer, view.byteOffset, 77));
      }
      return state;
    }
    if (base === 0x3084) {
      let state = states.s3084;
      if (!state) {
        const view = bytes.subarray(base, base + 0x134);
        state = states.s3084 = createNativeCartesianPoseState(new Uint32Array(view.buffer, view.byteOffset, 77));
      }
      return state;
    }
    const view = bytes.subarray(base, base + 0x134);
    return createNativeCartesianPoseState(new Uint32Array(view.buffer, view.byteOffset, 77));
  }
  // Every stage factory used per call below only defines closures over
  // (actor, scoped). Species modifications, frame pose and bounds also test
  // that getRawFrameNode is a function, which the raw frame host always
  // provides. Keep one plain stage bag per actor inside a single WeakMap.
  const stageInstances = new WeakMap();
  function actorStages(actor) {
    if (actor === null || (typeof actor !== 'object' && typeof actor !== 'function')) return null;
    let bag = stageInstances.get(actor);
    if (bag === undefined) {
      bag = {
        data: null, comp: null, species: null, pose: null, sizing: null, dynamic: null,
        bounds: null, cache: null, offsets: null, catLegs: null, dogLegs: null,
        ballMods: null, alignment: null, bodyLegs: null, faceHead: null, earsFeet: null,
        geometry: null,
      };
      stageInstances.set(actor, bag);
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
      let raw = host.acquireRawFrame(actor, node, state.field0);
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
      if (state.field90 !== 0) raw = composition.generateBlendFrame(node, raw, state);
      buffers.clearRadii(frame, count);
      const baseCount = node.field150;
      buffers.resize(frame, Math.max(frame.field548, baseCount));
      const rawBytes = raw.bytes, bytes = frame.field544.bytes, length = baseCount * 10;
      // The DWORD, DWORD, WORD little-endian copy of each ball is its 10 bytes:
      // one copy when both ranges are in bounds and do not overlap.
      if (rawBytes instanceof Uint8Array && bytes instanceof Uint8Array && Number.isInteger(baseCount) && baseCount > 0 &&
          14 + length <= rawBytes.length && length <= bytes.length &&
          (rawBytes.buffer !== bytes.buffer || rawBytes.byteOffset + 14 + length <= bytes.byteOffset ||
           bytes.byteOffset + length <= rawBytes.byteOffset + 14)) {
        bytes.set(rawBytes.subarray(14, 14 + length));
      } else {
        const source = new DataView(rawBytes.buffer, rawBytes.byteOffset, rawBytes.byteLength);
        const destination = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
        for (let ball = 0; ball < baseCount; ball++) {
          const at = ball * 10;
          destination.setUint32(at, source.getUint32(14 + at, true), true);
          destination.setUint32(at + 4, source.getUint32(18 + at, true), true);
          destination.setUint16(at + 8, source.getUint16(22 + at, true), true);
        }
      }
      (bag ? (bag.species ??= createNativeSpeciesPoseMods(actor, scoped)) : createNativeSpeciesPoseMods(actor, scoped)).apply(node, frame, state);
      let narrowed, words = null;
      if (state.bytes instanceof Uint8Array && state.bytes.length >= 0x6e) {
        narrowed = narrowedStates.get(state);
        if (narrowed === undefined) narrowedStates.set(state, narrowed = Object.create(state, NARROWED_FIELDS));
        words = nativeCartesianPoseStateWords(state);
      } else {
        narrowed = Object.create(state);
        const words = new DataView(state.bytes.buffer, state.bytes.byteOffset, state.bytes.byteLength);
        Object.defineProperty(narrowed, 'field50', { get: () => state.bytes[0x50] });
        for (const offset of [0x68, 0x6c]) Object.defineProperty(narrowed, `field${offset.toString(16)}`, {
          get: () => words.getInt16(offset, true),
        });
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
      const state = poseState(heap(actor), actor, base);
      return stage(actor, 'cache', createNativeCartesianPoseCache).get(node, state);
    },
    getFrameGeometryPose(actor, node, base) {
      if (base !== 0x3084 && base !== 0x31b8) fail('native actor BallState offset');
      const state = poseState(heap(actor), actor, base);
      return new FrameGeometryPose(stage(actor, 'cache', createNativeCartesianPoseCache).get(node, state));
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
  for (const name of ['getGazeBallOffset', 'moveStackPlaybackRect', 'checkStackPlaybackAlignment',
    'getStackPlaybackGlueBall', 'moveStackPlaybackRectBall', 'makeFocusRect', 'makeFocusRectBall']) {
    scoped[name] = services[name] = (actor, ...args) => {
      if (name === 'moveStackPlaybackRect' || name === 'moveStackPlaybackRectBall') {
        const index = name === 'moveStackPlaybackRect' ? 0 : 1, context = args[index];
        if (context && !('rect' in context) && 'drawRect' in context) {
          args[index] = Object.create(context, { rect: { get: () => context.drawRect } });
        }
      }
      return stage(actor, 'geometry', createNativeFrameGeometry)[name](actor, ...args);
    };
  }
  const nonActor = new Set(['allocateRetainedReferences', 'freeRetainedReferences', 'assignBallStateReference',
    'destroyRetainedReference', 'allocateCartesianRecords', 'freeCartesianRecords']);
  return { hostServices: services,
    actorHostServices: Object.fromEntries(Object.entries(services).filter(([name]) => !nonActor.has(name))) };
}
