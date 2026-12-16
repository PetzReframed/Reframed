import { nativeCartesianRecordData } from "./native-cartesian-buffers.js";

// XBallzData::DogzExtendLegLength, dynamic BallFrameEx pose (NOT raw anatomy).
// Original Petz 5.exe SHA256:
// 908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab.
// Read-only PeFile/Capstone verified [460970,4617ac), 3644 bytes, through RET:
// c45460f637693b68082ff588c4cd9f5c1dee72d638500174c34a8511065b7404.
// Pins: 4609b6=8bba44050000; 460af0=d9fa; 460ba6=0fafc2;
// 460baa=f7f9; 460c9b=8b06; 460d0b=8b3e; 46106e=660181ea010000;
// 46118d=8b0e; 461451=e87ad3ffff; 4615f5=e866d1ffff;
// 46178a=e8d1cfffff; 461797=e8c4cfffff; 4617a9=c20c00.
// Helpers: 45e760 translate, 45e7d0 sum, 45e800 difference,
// 45e860 midpoint, 45e8b0 length, 45e900 scale.
//
// apply(nodeKey, frame, fore, hind): synchronous, returns undefined.
// world.getRawFrameNode(actor,key) supplies the live receiver (no fields read).
// fore/hind are signed i32; frame.field544 is a live pointer to {points}.
// Points are mutable signed-short triples at 10-byte record strides; neither
// rotations nor trailingBytes are read/written. No zero-amount shortcut,
// preflight of coordinates, rollback, raw cache ownership, or pose integration.
// Each helper captures field544 once, except translate which reloads per axis.

const short = value => (value << 16) >> 16;
const midpoint = (a, b) => Math.trunc((a + b) / 2) | 0;
// Reuse the verified private raw-body-legs/texture-body arithmetic, not their
// static-anatomy traversal. Short squares/sums are exact in binary64; bounded
// FSQRT/ftol truncation agrees with this integer result.
const length = v => Math.trunc(Math.sqrt(v[0] ** 2 + v[1] ** 2 + v[2] ** 2));
const scale = (v, amount, size) => size === 0 ? v :
  v.map(value => short(Math.trunc(Math.imul(value, (size + amount) | 0) / size)));
const REAR = [49, 57, 58, 59, 60, 61, 62];
const FORE = [1, 2, 3, 25, 26, 27, 4, 5, 6, 28, 29, 30, 32, 38, 8, 14,
  52, 53, 51, 56, 39, 15, 63, 64, 54, 55, 50, 17, 41, 65, 65];

export function createNativeDogLegExtensions(actor, world) {
  const fail = message => { throw new Error(`Native dog leg extensions requires ${message}.`); };
  const integer = (value, name, low = -0x80000000, high = 0x7fffffff) => {
    if (!Number.isInteger(value) || value < low || value > high) fail(name);
    return value;
  };
  const object = (value, name) => {
    if (!value || typeof value !== "object" || Array.isArray(value)) fail(name);
    return value;
  };
  const indexed = (values, index, name) => {
    if ((!Array.isArray(values) && !ArrayBuffer.isView(values)) ||
        !Number.isInteger(values.length) || index < 0 || index >= values.length) fail(`${name}[${index}]`);
    return values;
  };
  // Frozen Cartesian rows alias the signed shorts at ten-byte strides.
  // Each read and write still obtains the current points array.
  const read = (header, ball, axis) => {
    const points = object(header, "field544").points, data = nativeCartesianRecordData(points);
    if (data && ball < points.length) return data.getInt16(ball * 10 + axis * 2, true);
    const row = indexed(points, ball, "points")[ball];
    return integer(indexed(row, axis, "coordinate")[axis], "signed-short coordinate", -32768, 32767);
  };
  const write = (header, ball, axis, value) => {
    const points = object(header, "field544").points, data = nativeCartesianRecordData(points);
    if (data && ball < points.length) data.setInt16(ball * 10 + axis * 2, short(value), true);
    else indexed(indexed(points, ball, "points")[ball], axis, "coordinate")[axis] = short(value);
  };
  const difference = (header, a, b) =>
    [0, 1, 2].map(axis => short(read(header, a, axis) - read(header, b, axis)));
  const middle = (header, a, b) =>
    [0, 1, 2].map(axis => midpoint(read(header, a, axis), read(header, b, axis)));
  const sum = (header, to, from, delta) => {
    for (let axis = 0; axis < 3; axis++) write(header, to, axis, read(header, from, axis) + delta[axis]);
  };
  const translate = (frame, ball, delta) => {
    for (let axis = 0; axis < 3; axis++) {
      const header = frame.field544;
      write(header, ball, axis, read(header, ball, axis) + delta[axis]);
    }
  };

  function hindVectors(header, first) {
    const ids = first ? [36, 24, 40, 43] : [12, 0, 16, 19];
    const r = (segment, axis) => read(header, ids[segment], axis);
    // Native inlining interleaves reads and retains register values. A generic
    // difference-map changes observable loads (and failure/alias boundaries).
    let z0 = r(1, 2), x0, y0, x1, y1, z1, x2, y2, z2;
    if (first) {
      z0 = short(z0 - r(0, 2));
      x0 = r(1, 0); y0 = r(1, 1); x2 = r(3, 0);
      x1 = short(r(2, 0) - r(1, 0));
      y2 = r(3, 1);
      x0 = short(x0 - r(0, 0)); y0 = short(y0 - r(0, 1));
      y1 = short(r(2, 1) - r(1, 1));
      x2 = short(x2 - r(2, 0)); y2 = short(y2 - r(2, 1));
      z1 = short(r(2, 2) - r(1, 2));
      z2 = short(r(3, 2) - r(2, 2));
    } else {
      x0 = r(1, 0);
      z0 = short(z0 - r(0, 2)); x0 = short(x0 - r(0, 0));
      y0 = r(1, 1); x1 = r(2, 0);
      y1 = short(r(2, 1) - r(1, 1));
      y0 = short(y0 - r(0, 1)); x2 = r(3, 0);
      z1 = short(r(2, 2) - r(1, 2)); x1 = short(x1 - r(1, 0));
      y2 = short(r(3, 1) - r(2, 1));
      z2 = short(r(3, 2) - r(2, 2)); x2 = short(x2 - r(2, 0));
    }
    return [[x0, y0, z0], [x1, y1, z1], [x2, y2, z2]];
  }

  function extend(frame, header, ids, vectors, amount, fifth) {
    const sizes = vectors.map(length);
    const deltas = vectors.map((v, i) => scale(v, i === 0 ? fifth : amount, sizes[i]));
    sum(header, ids[1], ids[0], deltas[0]);
    sum(frame.field544, ids[2], ids[1], deltas[1]);
    sum(frame.field544, ids[3], ids[2], deltas[2]);
  }

  return {
    apply(nodeKey, frame, fore, hind) {
      if (typeof world?.getRawFrameNode !== "function") fail("getRawFrameNode");
      const node = world.getRawFrameNode(actor, nodeKey);
      if (node && typeof node.then === "function") fail("synchronous getRawFrameNode");
      object(node, "live receiver");
      const hindFifth = Math.trunc(integer(hind, "hind extension") / 5);
      const foreFifth = Math.trunc(integer(fore, "fore extension") / 5);
      object(frame, "frame");
      let header = frame.field544;
      // First midpoint has a distinct X operand order from every later pair.
      const rearBefore = [midpoint(read(header, 19, 0), read(header, 43, 0)),
        midpoint(read(header, 43, 1), read(header, 19, 1)),
        midpoint(read(header, 43, 2), read(header, 19, 2))];
      extend(frame, header, [36, 24, 40, 43], hindVectors(header, true), hind, hindFifth);
      header = frame.field544;
      extend(frame, header, [12, 0, 16, 19], hindVectors(header, false), hind, hindFifth);
      const rearDelta = middle(frame.field544, 43, 19).map((v, axis) => short(v - rearBefore[axis]));
      for (const ball of REAR) translate(frame, ball, rearDelta);

      header = frame.field544;
      const foreBefore = middle(header, 42, 18);
      extend(frame, header, [37, 47, 31, 42],
        [difference(header, 47, 37), difference(header, 31, 47), difference(header, 42, 31)],
        fore, foreFifth);
      // Three separate helper calls each load the live header, even though
      // no output writes intervene. Their source operands share that capture.
      const vectors = [difference(frame.field544, 23, 13),
        difference(frame.field544, 7, 23), difference(frame.field544, 18, 7)];
      const sizes = vectors.map(length);
      const deltas = vectors.map((v, i) => scale(v, i === 0 ? foreFifth : fore, sizes[i]));
      sum(frame.field544, 23, 13, deltas[0]);
      sum(frame.field544, 7, 23, deltas[1]);
      sum(frame.field544, 18, 7, deltas[2]);
      const foreDelta = middle(frame.field544, 42, 18).map((v, axis) => short(v - foreBefore[axis]));
      translate(frame, 48, foreDelta.map((v, axis) => midpoint(v, rearDelta[axis])));
      for (const ball of FORE) translate(frame, ball, foreDelta);
    },
  };
}
