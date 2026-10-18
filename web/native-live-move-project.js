import { createNativeLiveFrameHost } from "./native-live-frame-host.js";
import { createNativeRawBallModifiers } from "./native-raw-ball-modifiers.js";
import { createNativeFramePose } from "./native-frame-pose.js";

const integer = (value, low, high) => Number.isInteger(value) && value >= low && value <= high;
const vector = (value, low, high) => Array.isArray(value) && value.length === 3 &&
  Array.from(value).every(item => integer(item, low, high));
const fail = message => { throw new Error(`Live native Move/Project requires ${message}.`); };

function projectionRows(rules, count) {
  if (!integer(count, 1, 512) || !Array.isArray(rules) || rules.length > 512 ||
      !Array.from(rules).every(row => row && integer(row.anchor, 0, count - 1) &&
        integer(row.target, 0, count - 1) && integer(row.percent, -0x80000000, 0x7fffffff))) {
    fail("1 to 512 balls, at most 512 projection rules, valid endpoints and signed 32-bit percentages");
  }
  return rules.map(row => ({ field0: row.anchor, field4: row.target, field8: row.percent }));
}

// Rotated Move only. The caller retains the prototype rotate:false path: its
// unwrapped additions are deliberately not equivalent to native short stores.
export function prepareNativeLiveMoveFrames(species, source, frameRotations, moves) {
  if (!Array.isArray(moves) || moves.length > 512 ||
      !Array.from(moves).every(row => row && integer(row.target, 0, 66) &&
        integer(row.reference, 0, 66) && vector(row.offset, -32768, 32767))) {
    fail("at most 512 base-ball Move rules with signed-short offsets");
  }
  const parameters = { field12904: moves.length, field12908: moves.map(row => ({
    field0: row.target, field4: row.offset[0], field8: row.offset[1],
    fieldc: row.offset[2], field10: row.reference,
  })) };
  const host = createNativeLiveFrameHost(species, source, parameters, "Move");
  if (!Array.isArray(frameRotations) || frameRotations.length !== source.length ||
      !Array.from(frameRotations).every(frame => Array.isArray(frame) && frame.length === 67 &&
        Array.from(frame).every(rotation => vector(rotation, -128, 127)))) {
    fail("aligned complete 67-ball signed-byte rotations");
  }
  const rotations = frameRotations.map(frame => frame.map(rotation => rotation.slice()));
  const world = { ...host.world, getRawFramePointer(...args) {
    const frame = host.world.getRawFramePointer(...args);
    // These are actual caller rotations, not identity/stale placeholder bytes.
    return { points: frame.points, rotations: rotations[args[2]] };
  } };
  if (moves.length) createNativeRawBallModifiers(host.actor, world).moveBallz(host.key, 0);
  return host.result();
}

// Call before attachment construction, with the already-partitioned base rules.
export function prepareNativeLiveBaseProjectFrames(species, source, rules) {
  const rows = projectionRows(rules, 67);
  const host = createNativeLiveFrameHost(species, source,
    { field1b26c: rows.length, field1b270: rows }, "Project");
  if (rows.length) createNativeRawBallModifiers(host.actor, host.world).projectBallz(host.key, 0);
  return host.result();
}

// Call AFTER attachment construction, with the added rules. The caller retains
// inactive-group rejection and excludes this entire stage when attachments are
// off. Base-only rows are ignored by the native late projection branch.
export function prepareNativeLiveAddedProjectFrames(baseBallCount, source, rules) {
  const count = source?.[0]?.length;
  if (!integer(baseBallCount, 1, 512) || !integer(count, baseBallCount, 512) ||
      !Array.isArray(source) || !integer(source.length, 1, 32767) ||
      !Array.from(source).every(frame => Array.isArray(frame) && frame.length === count &&
        Array.from(frame).every(point => vector(point, -32768, 32767)))) {
    fail("bounded complete signed-short frames with a valid base-ball prefix");
  }
  const rows = projectionRows(rules, count), frames = source.map(frame => frame.map(point => point.slice()));
  const actor = {}, key = {};
  const node = { field150: baseBallCount, field10c0: 0,
    field184: { field1b268: 1, field1b26c: rows.length, field1b270: rows } };
  const pose = createNativeFramePose(actor, { getRawFrameNode(receiver, nodeKey) {
    if (receiver !== actor || nodeKey !== key) fail("the owned projection receiver");
    return node;
  } });
  // Zero construction/captured-head counts and forced-tilt skip isolate the
  // verified point-only branch; no rotations, trailing bytes or head state are
  // read. Do not rebuild added children after any of these sequential stores.
  for (const points of frames) pose.apply(key, { field50: 1 }, { field544: { points } }, null, 0);
  return frames;
}
