import { createNativeRawFrameOffsets } from './native-raw-frame-offsets.js';
import { nativeRuntimeMemoryFor } from './native-runtime-memory.js';
import { createNativeHeapRecordViews, nativeActorRetainedView } from './native-actor-storage.js';
import { nativeBallzCartesianStorage, nativeBallzDwords } from './native-ballz-storage.js';
import { createNativeCartesianPoseCache, createNativeCartesianPoseState } from './native-cartesian-pose-cache.js';
import { createNativeCartesianBuffers } from './native-cartesian-buffers.js';
import { createNativeRetainedVector } from './native-retained-vector.js';
import { createNativeReferenceLink } from './native-reference-link.js';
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

// Actual heap composition of GetCartesianCoordinates 4564b0. The cold prefix
// 4565b8..4566d4 acquires/composes raw data, clears radii, resizes Cartesian
// records, copies DWORD/DWORD/WORD records and applies species modifications.
// Prefix SHA256: ba2c3de6898bd5650bb14bdf425d988b7fa1be6f269f030a64b09ab9ef8fb17e.
// Subsequent stages and cache ownership are the separately pinned native kernels.
// Allocation and all raw leases remain owned by the shared world's platform host.
export function createNativeHeapFrameGeometry(world) {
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
    if (!states) poseStates.set(bytes, states = new Map());
    let state = states.get(base);
    if (!state) {
      const view = bytes.subarray(base, base + 0x134);
      states.set(base, state = createNativeCartesianPoseState(new Uint32Array(view.buffer, view.byteOffset, 77)));
    }
    return state;
  }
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
    const views = createNativeHeapRecordViews(memory, allocation);
    const result = Array.from({ length: Math.floor(bytes.length / 16) }, (_, index) => {
      for (const relative of [0, 4, 8, 12]) views.pointers.add(index * 16 + relative);
      // Rows past the count keep stale +c words that may name freed sprites (4929b0); 45aee0 never
      // reads them, so the canonical row is chosen without reading its contents.
      const row=views.record(index * 16,16),canonical=memory.resolvePointer(memory.token(row));
      return canonical!==null&&typeof canonical==='object'&&'fieldc' in canonical?canonical:row;
    });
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
      let raw = scoped.acquireRawFrame(actor, node, state.field0);
      const data = createNativeFrameData(actor, scoped), composition = createNativeRawFrameComposition(actor, scoped);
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
      const source = new DataView(raw.bytes.buffer, raw.bytes.byteOffset, raw.bytes.byteLength);
      const bytes = frame.field544.bytes, destination = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
      for (let ball = 0; ball < baseCount; ball++) {
        for (const [offset, width] of [[0, 4], [4, 4], [8, 2]]) {
          const at = ball * 10 + offset;
          const value = width === 4 ? source.getUint32(14 + at, true) : source.getUint16(14 + at, true);
          if (width === 4) destination.setUint32(at, value, true); else destination.setUint16(at, value, true);
        }
      }
      createNativeSpeciesPoseMods(actor, scoped).apply(node, frame, state);
      const narrowed = Object.create(state), words = new DataView(state.bytes.buffer, state.bytes.byteOffset, state.bytes.byteLength);
      Object.defineProperty(narrowed, 'field50', { get: () => state.bytes[0x50] });
      for (const offset of [0x68, 0x6c]) Object.defineProperty(narrowed, `field${offset.toString(16)}`, {
        get: () => words.getInt16(offset, true),
      });
      createNativeFramePose(actor, scoped).apply(node, narrowed, frame, raw, count);
      createNativeInitialFrameSizing(actor, scoped).apply(node, narrowed, frame, count);
      createNativeDynamicBallSizes(actor, scoped).apply(node, narrowed, raw, frame.field144);
    },
    computeCartesianPoseBounds: (actor, node, state, frame, count) =>
      createNativeFrameBounds(actor, scoped).apply(node, state, frame, count),
    releaseCartesianPoseRawFrame: (actor, node, frame) => scoped.releaseRawFrame(actor, node, frame),
    getFrameGeometryResources: actor => actor.execution.field3080,
    getStackPlaybackResources: actor => actor.execution.field3080,
    getFrameGeometryBallCount: actor => actor.execution.field3080.fieldc.field184.field8,
    getFrameGeometryDefaultGlueBall: actor => actor.execution.field3080.fieldc.field184.field322c,
    getFrameGeometryData: actor => headingNode(actor.execution.field3080),
    loadFrameGeometryRawFrame: (actor, node, frame) => scoped.acquireRawFrame(actor, originalNodes.get(node) ?? node, frame),
    releaseFrameGeometryRawFrame: (actor, node, frame) => scoped.releaseRawFrame(actor, originalNodes.get(node) ?? node, frame),
    getFrameGeometryDrawRect: actor => scoped.getGazeDrawRect(actor),
    getPettingCartesianPose(actor, node, base) {
      if (base !== 0x31b8) fail("native petting BallState offset");
      const state = poseState(heap(actor), actor, base);
      return createNativeCartesianPoseCache(actor, scoped).get(node, state);
    },
    getFrameGeometryPose(actor, node, base) {
      if (base !== 0x3084 && base !== 0x31b8) fail('native actor BallState offset');
      const state = poseState(heap(actor), actor, base);
      const frame = createNativeCartesianPoseCache(actor, scoped).get(node, state);
      return { get points() { return frame.field544.points; }, bounds: {
        get left() { return frame.bounds[0]; }, get top() { return frame.bounds[1]; },
      } };
    },
    //4552b0 captures both raw leases and the Ballz receiver before alignment.
    //452580 performs the same root lock/group unlock sequence as its inlined
    //root branch; nonroot calls start from the selected live ring node.
    acquireRawOffsetFrame: (actor, node, frame) => scoped.acquireRawFrame(actor, node, frame),
    getRawOffsetAlignment: (actor, node, from, to) => alignment(actor, node, from, to),
    getRawOffsetData: (_actor, node) => node,
    releaseRawOffsetRootFrame: (actor, _resource, frame, _raw, node) => scoped.releaseRawFrame(actor, node, frame),
    releaseRawOffsetFrame: (actor, _resource, frame, _raw, node) => scoped.releaseRawFrame(actor, node, frame),
    getFrameUpdateRawOffset: (actor, node, from, to, ball) => createNativeRawFrameOffsets(actor, scoped).getRawOffset(node, from, to, ball),
    getSpatialRawOffset: (actor, node, from, to, ball) => createNativeRawFrameOffsets(actor, scoped).getRawOffset(node, from, to, ball),
    getRawFrameAlignment: (actor, node, from, to) => alignment(actor, node, from, to),
    extendCatLegs: (actor, ...args) => createNativeCatLegExtensions(actor, scoped).apply(...args),
    extendDogLegs: (actor, ...args) => createNativeDogLegExtensions(actor, scoped).apply(...args),
  };
  // Preserve one shared callback environment and its live overrides.
  const scoped = new Proxy(world, { get(target, name) {
    if (Object.hasOwn(services, name)) return services[name];
    const value = Reflect.get(target, name, target);
    return typeof value === 'function' ? value.bind(target) : value;
  } });
  const links = createNativeReferenceLink(scoped), retainedVector = createNativeRetainedVector(scoped);
  const buffers = createNativeCartesianBuffers(scoped);
  function alignment(actor, node, from, to) {
    // CheckAlignment has an explicit XBallz receiver; the screen helper normally
    // obtains it through actor+3080. Preserve the supplied captured receiver.
    const context = new Proxy(scoped, { get(target, name) {
      if (name === 'getFrameGeometryData') return () => headingNode(node);
      return target[name];
    } });
    return createNativeFrameGeometry(actor, context).checkStackPlaybackAlignment(actor, from, to);
  }
  for (const [constructor, methods] of [
    [createNativeRawBallModifiers, { moveRawBallz: 'moveBallz', projectRawBallz: 'projectBallz' }],
    [createNativeRawFrameAlignment, { updateRawFrameAlignment: 'updateAlignment' }],
    [createNativeRawBodyLegs, { extendRawBody: 'extendBody', extendRawLegs: 'extendLegs' }],
    [createNativeRawFaceHead, { extendRawFace: 'extendFace', enlargeRawHead: 'enlargeHead' }],
    [createNativeRawEarsFeet, { extendRawEars: 'extendEars', enlargeRawFeet: 'enlargeFeet' }],
  ]) for (const [service, method] of Object.entries(methods)) services[service] = (actor, ...args) => constructor(actor, scoped)[method](...args);
  for (const name of ['getGazeBallOffset', 'moveStackPlaybackRect', 'checkStackPlaybackAlignment',
    'getStackPlaybackGlueBall', 'moveStackPlaybackRectBall', 'makeFocusRect', 'makeFocusRectBall']) {
    services[name] = (actor, ...args) => {
      if (name === 'moveStackPlaybackRect' || name === 'moveStackPlaybackRectBall') {
        const index = name === 'moveStackPlaybackRect' ? 0 : 1, context = args[index];
        if (context && !('rect' in context) && 'drawRect' in context) {
          args[index] = Object.create(context, { rect: { get: () => context.drawRect } });
        }
      }
      return createNativeFrameGeometry(actor, scoped)[name](actor, ...args);
    };
  }
  const nonActor = new Set(['allocateRetainedReferences', 'freeRetainedReferences', 'assignBallStateReference',
    'destroyRetainedReference', 'allocateCartesianRecords', 'freeCartesianRecords']);
  return { hostServices: services,
    actorHostServices: Object.fromEntries(Object.entries(services).filter(([name]) => !nonActor.has(name))) };
}
