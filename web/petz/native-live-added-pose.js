import { createNativeFramePose } from "./native-frame-pose.js";

// This boundary is AFTER base-only Project Ball and BEFORE head rotation/scale.
// Complete caller scratch preserves inactive rotations and uninterpreted bytes.
// null trailer slots denote unknown inactive storage, never an invented byte.
export function prepareNativeLiveAddedPose(definitions, geometry, frame, projections = null) {
  const fail = () => { throw new Error("Live native added pose requires earlier parents, complete signed point/rotation scratch, actual parent trailing bytes and bounded activity/projection metadata."); };
  const integer = (value, low, high) => Number.isInteger(value) && value >= low && value <= high;
  const signed = value => integer(value, -0x80000000, 0x7fffffff);
  const rows = (value, length, low, high) => Array.isArray(value) && value.length === length &&
    Array.from(value).every(row => Array.isArray(row) && row.length === 3 &&
      Array.from(row).every(item => integer(item, low, high)));
  const base = frame?.baseBallCount, active = frame?.activeCount;
  if (!Array.isArray(definitions) || !integer(base, 1, 512)) fail();
  const count = base + definitions.length;
  if (count > 512 || !integer(active, base, count) ||
      !Array.from(definitions).every((row, index) => row && integer(row.parent, 0, base + index - 1)) ||
      !rows(geometry?.offsets, definitions.length, -0x80000000, 0x7fffffff) ||
      !Array.isArray(geometry?.addedActivity) || geometry.addedActivity.length !== definitions.length ||
      !Array.from(geometry.addedActivity).every(signed) ||
      !rows(frame?.points, count, -32768, 32767) ||
      !rows(frame?.rotations, count, -128, 127) ||
      !Array.isArray(frame?.trailingBytes) || frame.trailingBytes.length !== count ||
      !Array.from(frame.trailingBytes).every(value => value === null || integer(value, 0, 255))) fail();
  if (projections !== null && (!Array.isArray(projections) || projections.length > 512 ||
      !Array.from(projections).every(row => row && integer(row.anchor, 0, count - 1) &&
        integer(row.target, 0, count - 1) && signed(row.percent)))) fail();
  const header = {
    points: frame.points.map(row => row.slice()),
    rotations: frame.rotations.map(row => row.slice()),
    trailingBytes: frame.trailingBytes.slice(),
  };
  // Resolve record-copy provenance before invoking the mutating kernel. An
  // active child of an inactive parent needs that parent's actual stale byte.
  const tails = header.trailingBytes.slice();
  for (let ball = base; ball < active; ball++) {
    if (geometry.addedActivity[ball - base] <= 0) continue;
    const value = tails[definitions[ball - base].parent];
    if (!integer(value, 0, 255)) fail();
    tails[ball] = value;
  }
  const node = {
    field150: base, field10c0: active - base,
    field9cc: geometry.addedActivity.slice(),
    field7b38: geometry.offsets.map(row => row.slice()),
    field184: {
      field15110: definitions.map(row => ({ field0: row.parent })),
      field1b268: projections === null ? 0 : 1,
      field1b26c: projections?.length ?? 0,
      field1b270: projections?.map(row => ({ field0: row.anchor, field4: row.target, field8: row.percent })) ?? [],
    },
  };
  // apply(..., 0) skips exactly the head loop; field50=1 skips automatic tilt.
  // No body-area IDs, head angles, neck pivot or raw tilt frame are consumed.
  // Existing caller head/actor transforms must still run exactly once later.
  createNativeFramePose({}, { getRawFrameNode: () => node })
    .apply("live-added", { field50: 1 }, { field544: header }, null, 0);
  return { ...frame, ...header };
}
