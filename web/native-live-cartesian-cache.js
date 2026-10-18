import { createNativeCartesianPoseCache, createNativeCartesianPoseState } from "./native-cartesian-pose-cache.js";
import { createNativeBallFrameConstruction } from "./native-ball-frame-construction.js";
import { createNativeFrameBounds } from "./native-frame-bounds.js";
import { createCartesianLifecycleHost } from "./cartesian-lifecycle-host.js";

const fail = message => { throw new Error(`Prepared Cartesian cache: ${message}.`); };
const integer = (value, low, high) => Number.isInteger(value) && value >= low && value <= high;
const dense = (values, count, check) => Array.isArray(values) && values.length === count &&
  Array.from(values).every(check);

// This is a cache of ONE immutable prepared model, not a live actor calculation.
// The genuine BallState constructor supplies every key word except +0, the
// resource frame number consumed by GetCartesianCoordinates: 4565b8=8b13,
// 4565ba=52, 4565bb=e8c0b9ffff loads/pushes +0 into GetRawFramePtr(451f80).
// Its zero scales are NOT suitable inputs to the full native geometry calculation.
// Here the geometry callback explicitly copies a private prepared snapshot.
// Different geometry/activity under the same original ID is therefore rejected,
// never distinguished by invented frame numbers or other invented state words.
// Allocations/reference operations execute existing native translations using
// bounded browser storage, not OS heap emulation. The raw owner is held by this
// closure; its original resource lease exists only during a cold computation.
// Trace yaw, glue placement and camera projection stay outside this cache.
// A repeated frame can reuse these unprojected coordinates at different poses.
export function createNativeLiveCartesianCache(model, rawResources) {
  const baseCount = model?.baseBallCount, count = model?.balls?.length;
  const frameCount = model?.frames?.length;
  const frameLimit = model?.frameIds === null ? 32767 : 256;
  if (!["cat", "dog"].includes(model?.species) || !integer(baseCount, 1, 67) ||
      !integer(count, baseCount, baseCount + 445) || !integer(frameCount, 1, frameLimit) ||
      !dense(model.balls, count, ball => ball && typeof ball.omitted === "boolean") ||
      !dense(model.resourceFrameIds, frameCount, id => integer(id, 0, 32766))) {
    fail("requires complete bounded cat/dog prepared geometry and original frame IDs");
  }
  for (const [name, low, high] of [["frames", -32768, 32767], ["frameRotations", -128, 127]]) {
    if (!dense(model[name], frameCount, rows => dense(rows, count,
      row => dense(row, 3, value => integer(value, low, high))))) {
      fail(`${name} must contain dense native integer triples`);
    }
  }
  if (!dense(model.frameRadii, frameCount, row => dense(row, count, value => integer(value, 0, 64)))) {
    fail("frameRadii must contain dense prepared radii");
  }
  const additions = model.balls.slice(baseCount);
  if (model.frameAddedActivity === undefined &&
      !additions.every(ball => integer(ball.addGroup, 0, 0x7fffffff))) {
    fail("requires explicit added groups or frame activity");
  }
  const activity = model.frameAddedActivity ??
    model.frames.map(() => additions.map(ball => ball.addGroup === 0 ? 1 : 0));
  if (!dense(activity, frameCount, row => dense(row, count - baseCount,
    value => integer(value, -0x80000000, 0x7fffffff)))) fail("requires dense added activity");
  if (!rawResources || !["directory", "acquire", "release", "assertBalanced", "diagnostics"]
    .every(name => typeof rawResources[name] === "function") || rawResources.owner?.species !== model.species) {
    fail("requires the matching original raw-resource owner");
  }
  const directory = rawResources.directory();
  if (!integer(directory.frameCount, 1, 32767) || directory.ballCount !== baseCount ||
      model.resourceFrameIds.some(id => id >= directory.frameCount)) {
    fail("prepared frame IDs/base count do not match the raw owner");
  }
  if (model.frameIds === null) {
    const animation = model.animation, group = directory.groups?.[animation];
    const first = animation === 0 ? 0 : directory.groupEnds?.[animation - 1];
    if (!integer(animation, 0, (directory.groups?.length ?? 0) - 1) ||
        !Array.isArray(group) || group.length !== frameCount || !integer(first, 0, directory.frameCount - 1) ||
        model.resourceFrameIds.some((id, index) => id !== first + index)) {
      fail("whole animation must match its complete directory group");
    }
  } else if (model.frameIds !== undefined &&
      !dense(model.frameIds, frameCount, (id, index) => id === model.resourceFrameIds[index])) {
    fail("frameIds must match resourceFrameIds in requested order");
  }
  const ids = model.resourceFrameIds.slice(), prepared = new Map();
  for (let index = 0; index < frameCount; index++) {
    const geometry = {
      points: model.frames[index], radii: model.frameRadii[index],
      rotations: model.frameRotations[index], activity: activity[index],
    };
    const previous = prepared.get(ids[index]);
    if (previous && JSON.stringify(previous) !== JSON.stringify(geometry)) {
      fail(`original frame ID ${ids[index]} has different prepared geometry or activity`);
    }
    if (!previous) prepared.set(ids[index], structuredClone(geometry));
  }
  let lifecycle = createCartesianLifecycleHost({
    resources: {},
    retained: Object.fromEntries([1, 2, 3, 4, 5].map(token =>
      [token, { capacity: 0, records: [], resource: null }])),
  });
  let state = createNativeCartesianPoseState(new Uint32Array(77));
  lifecycle.constructBallState(state, 1);
  const actor = {}, key = rawResources.rootKey;
  let node = {
    field150: baseCount, field10c0: count - baseCount, field10cc: Array(4).fill(null),
    field184: { field35cc: model.balls.map(ball => Number(ball.omitted)) },
    field9cc: [],
  };
  const construction = createNativeBallFrameConstruction({});
  construction.initializeFrameSlots(node);
  construction.initializeRawScratchPrelude(node);
  // Zero fill is this browser allocator's policy, not native heap/scratch state.
  lifecycle.setupFrameCache(node, [2, 3, 4, 5], 0, 0);
  let cold = 0, hits = 0, lease = null, failure = null, disposedSnapshot = null, disposalFailed = false;
  const releaseLease = () => {
    rawResources.release(rawResources.actor, rawResources.rootKey, lease);
    lease = null;
  };
  const world = {
    getRawFrameNode: () => node,
    copyCartesianPoseRetainedState: (_actor, destination, source) => lifecycle.copyRetainedState(destination, source),
    getCartesianPoseRetainedState: (_actor, token) => lifecycle.getRetainedState(token),
    linkCartesianPoseRetainedState: (_actor, destination, resource) => lifecycle.linkRetainedState(destination, resource),
    computeCartesianPoseGeometry(_actor, _key, input, frame, capturedCount) {
      rawResources.acquire(rawResources.actor, rawResources.rootKey, input.field0);
      lease = input.field0;
      const source = prepared.get(input.field0);
      lifecycle.prepareFrame(frame, capturedCount, baseCount);
      node.field9cc = source.activity;
      for (let ball = 0; ball < capturedCount; ball++) {
        frame.field144[ball] = source.radii[ball];
        for (let axis = 0; axis < 3; axis++) {
          frame.field544.points[ball][axis] = source.points[ball][axis];
          frame.field544.rotations[ball][axis] = source.rotations[ball][axis];
        }
      }
      cold++;
    },
    computeCartesianPoseBounds: (_actor, nodeKey, input, frame, capturedCount) =>
      bounds.apply(nodeKey, input, frame, capturedCount),
    releaseCartesianPoseRawFrame: releaseLease,
  };
  let bounds = createNativeFrameBounds(actor, world);
  let cache = createNativeCartesianPoseCache(actor, world);
  const snapshot = () => disposedSnapshot ? structuredClone(disposedSnapshot) : ({
    scope: "immutable-prepared-geometry", geometryComputation: "copy-prepared-snapshot",
    disposed: false, failure,
    hits, cold, current: node.field7b28, next: node.field7b2c,
    stateWords: Array.from(state.words),
    lifecycle: lifecycle.snapshot(), rawResources: rawResources.diagnostics(),
  });
  return Object.freeze({
    // Geometry views are borrowed until eviction or disposal; callers must not
    // modify them. Material/texture/trace metadata stays with the source model.
    get(index) {
      if (disposedSnapshot) fail("cache is disposed");
      if (failure !== null) fail("cache failed; dispose it before replacing it");
      if (!integer(index, 0, frameCount - 1)) fail("frame index outside the prepared selection");
      state.field0 = ids[index];
      const before = cold;
      let frame;
      try {
        frame = cache.get(key, state);
      } catch (error) {
        // Keep the native kernel's partial writes, but never reuse its valid=1
        // incomplete slot or retain a browser lease after a failed computation.
        failure = String(error);
        throw error;
      } finally {
        if (lease !== null) releaseLease();
      }
      const hit = cold === before;
      if (hit) hits++;
      return {
        resourceFrameId: ids[index], slot: node.field7b28, hit,
        points: frame.field544.points.slice(0, count),
        rotations: frame.field544.rotations.slice(0, count),
        radii: frame.field144.subarray(0, count),
        bounds: Array.from(frame.bounds),
        rect: { left: state.field104, top: state.field108, right: state.field10c, bottom: state.field110 },
        // Native warm calls refresh the short rect only, not input depth.
        depth: { near: state.field114, far: state.field118, span: state.field11c },
      };
    },
    snapshot,
    dispose() {
      if (disposedSnapshot) return;
      if (disposalFailed) fail("native disposal failed; retry is not supported");
      try {
        lifecycle.destroyFrameCache(node);
        lifecycle.destroyBallState(state);
      } catch (error) {
        failure = String(error);
        disposalFailed = true;
        throw error;
      }
      disposedSnapshot = { ...snapshot(), disposed: true, disposal: "native-owned-storage" };
      prepared.clear();
      ids.length = 0;
      state = node = lifecycle = bounds = cache = null;
      model = rawResources = null;
    },
  });
}
