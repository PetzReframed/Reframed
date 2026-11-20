import { createNativeFatnessOffsets } from "./native-fatness-offsets.js";
import { createNativeInitialFrameSizing } from "./native-initial-frame-sizing.js";
import { createNativeDynamicBallSizes } from "./native-dynamic-ball-sizes.js";

// Radius-only bridge AFTER live anatomy, attachments and coordinate transforms.
// baseDiameters are the caller's validated, head/feet-adjusted BHD diameters.
// Actual transformed points are cloned, never invented or scaled a second time.
// Initial sizing's inactive XYZ writes (including retained scratch Z) are discarded:
// only radii leave this bridge; all source geometry/rotations/metadata stay owned
// by the caller. Eye-expression adjustments remain a separate live-render stage.
export function prepareNativeLiveFrameSizing(base, { baseDiameters, scale = 256, fatness = 50 }) {
  const i32 = value => Number.isInteger(value) && value >= -2147483648 && value <= 2147483647;
  const i16 = value => Number.isInteger(value) && value >= -32768 && value <= 32767;
  const vector = (values, count, valid) => Array.isArray(values) && values.length === count &&
    Array.from(values).every(valid);
  const count = base?.baseBallCount, total = base?.balls?.length, spec = base?.sizing;
  if (!Number.isInteger(count) || count < 1 || !Number.isInteger(total) || total < count || total > 512 ||
      !Array.isArray(base.balls) || !vector(baseDiameters, count, i32) ||
      !vector(spec?.sizeOffsets, count, i32) || typeof spec?.drawSmallBalls !== "boolean" ||
      !i32(scale) || !Number.isInteger(fatness) || fatness < 0 || fatness > 100 ||
      !Array.isArray(base.frames) || base.frames.length < 1 || base.frames.length > 32767 ||
      !Array.from(base.frames).every(points => vector(points, total, point => vector(point, 3, i16))) ||
      !vector(spec.changes, base.frames.length, rows => Array.isArray(rows) && rows.length <= count &&
        Array.from(rows).every(row => row && Number.isInteger(row.ball) &&
          row.ball >= 0 && row.ball < count && i16(row.delta)))) {
    throw new Error("Live native sizing requires bounded frames, diameters, offsets, changes, scale and fatness.");
  }
  const additions = base.balls.slice(count);
  if (!Array.from(additions).every(ball => ball && i32(ball.sizeValue) && i32(ball.addGroup) &&
      (ball.sizeReference === null || (Number.isInteger(ball.sizeReference) &&
        ball.sizeReference >= 0 && ball.sizeReference < count)))) {
    throw new Error("Live native sizing requires signed added sizes/groups and base-ball size references.");
  }
  const thin = Array(total).fill(0), fat = Array(total).fill(0);
  if (fatness !== 50) {
    const inventory = base.attachments?.balls, rows = spec.thinFat;
    if (!Array.isArray(inventory) || count + inventory.length > 512 ||
        !Array.isArray(rows) || rows.length > 512 || !Array.from(rows).every(row => row &&
          Number.isInteger(row.ball) && row.ball >= 0 && row.ball < count + inventory.length &&
          i32(row.thin) && i32(row.fat))) {
      throw new Error("Live native sizing requires bounded actual Thin/Fat rows and the adult attachment inventory.");
    }
    for (const row of rows) if (row.ball < total) {
      thin[row.ball] = row.thin;
      fat[row.ball] = row.fat;
    }
  }
  const parameters = {
    field8: count, fieldc: additions.length,
    field1d270: [...spec.sizeOffsets, ...additions.map(() => 0)],
    field11904: thin, field12104: fat, field323c: Number(spec.drawSmallBalls),
    field8a0: -1, field8a4: -1,
    field15108: Number(additions.some(ball => ball.sizeReference !== null)),
    field15110: additions.map(ball => ({ field34: ball.sizeReference ?? -1 })),
  };
  const node = {
    field150: count, field10c0: additions.length,
    field9cc: additions.map(ball => Number(ball.addGroup === 0)),
    field188: [...baseDiameters, ...additions.map(ball => ball.addGroup === 0 ? ball.sizeValue : 0)],
    field9214: 50, field9218: Array(total).fill(0),
    field184: parameters, fieldc: { field184: parameters },
  };
  const actor = {}, key = {};
  const world = { getRawFrameNode(receiver, nodeKey) {
    if (receiver !== actor || nodeKey !== key) throw new Error("Invalid live sizing frame access.");
    return node;
  } };
  createNativeFatnessOffsets(actor, world).setFatness(key, fatness, true);
  const initial = createNativeInitialFrameSizing(actor, world);
  const dynamic = createNativeDynamicBallSizes(actor, world);
  const state = { field14: 256, field8: 0, fieldc: 0, field10: 0, field3c: scale,
    fielda4: 0, fielda8: 0, fieldac: 0, fieldb0: 0,
    field40: 0, field44: 0, field48: 0, field4c: 0, field6c: 0, field68: 0 };
  return base.frames.map((points, index) => {
    const frame = { field544: { points: points.map(point => [...point]) },
      field144: Array(total).fill(0) };
    initial.apply(key, state, frame, total);
    const changes = spec.changes[index];
    dynamic.apply(key, state, { sizeChangeCount: changes.length, sizeChanges: changes }, frame.field144);
    return frame.field144;
  });
}
