import { nativeCartesianRecordData } from "./native-cartesian-buffers.js";

// XBallzData::CatzExtendLegLength, dynamic pose overload (NOT raw anatomy).
// Original Petz 5.exe SHA256:
// 908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab.
// Read-only PeFile/Capstone: [45bce0,45caad), RET included, 3533 bytes,
// SHA256 622c384f9c9e494b5787e03affee19f9e01e273a29f08bfae580670cfecd6d7b.
// Pins: 45bd26=8bba44050000; 45bd32=0fbf87fa000000;
// 45be4e=d9fa; 45bf04=0fafc2; 45bf08=f7f9; 45bfcc=6689570a;
// 45bff0=8b06; 45c022=8b06; 45c3cc=6601411e;
// 45c751=e8aa210000; 45c76d=e85e200000; 45c7c1=e83a200000;
// 45c8cf=e88c1f0000; 45c910=e84b1e0000; 45ca88=6a41;
// 45ca95=6a41; 45caaa=c20c00.
//
// apply(nodeKey, frame, fore, hind) -> undefined. Synchronous actor-first
// world.getRawFrameNode(actor,key), retaining world as this, supplies the LIVE
// receiver; this overload reads NO receiver fields. frame.field544 is a live
// pointer to {points: signed-short triples, rotations, trailingBytes}. Only
// points are touched. No count/flags, locks, zero-amount skips or size changes.
// Each chain snapshots its differences, not its subsequent reconstruction
// sources. Reload field544 per reconstructed triple and per translated axis.
// Short differences/stores and i32 products/additions wrap; division truncates.
// Zero-length segments alone skip scaling. Aliases and partial writes survive.
// Arithmetic follows native-raw-body-legs's private primitives; those and
// texture-body's immutable preview helpers cannot be imported as live kernels.

const short = value => (value << 16) >> 16;
const midpoint = (a, b) => Math.trunc((a + b) / 2) | 0;
const length = v => Math.trunc(Math.sqrt(v[0] ** 2 + v[1] ** 2 + v[2] ** 2));
const rear = [3, 43, 44, 45, 46, 47, 48];
const front = [10, 11, 8, 9, 15, 28, 14, 27, 24, 29, 7, 40, 31, 30,
  55, 56, 36, 37, 6, 4, 5, 57, 58, 59, 60, 61, 62, 65, 65];

export function createNativeCatLegExtensions(actor, world) {
  const fail = message => { throw new Error(`Native cat leg extensions requires ${message}.`); };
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
        !Number.isInteger(values.length) || index >= values.length) fail(`${name}[${index}]`);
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
  const difference = (header, a, b) => [0, 1, 2].map(axis => short(read(header, a, axis) - read(header, b, axis)));
  const middle = (header, a, b) => [0, 1, 2].map(axis => midpoint(read(header, a, axis), read(header, b, axis)));
  const extend = (vectors, amount, fifth) => {
    // Squared shorts and their sum are exact binary64 integers; FSQRT/ftol
    // and sqrt/trunc agree over this bounded input domain.
    const lengths = vectors.map(length);
    return vectors.map((v, index) => {
      const size = lengths[index], numerator = (size + (index === 0 ? fifth : amount)) | 0;
      return size === 0 ? v : v.map(value => short(Math.trunc(Math.imul(value, numerator) / size)));
    });
  };
  function firstHind(header) {
    const r = (ball, axis) => read(header, ball, axis);
    // Register-interleaved loads at 45bd89..45be16, not three vector helpers.
    const z0 = short(r(1, 2) - r(42, 2));
    let x0 = r(1, 0), y0 = r(1, 1), x2 = r(26, 0);
    const x1 = short(r(33, 0) - r(1, 0));
    let y2 = r(26, 1);
    x0 = short(x0 - r(42, 0)); y0 = short(y0 - r(42, 1));
    const y1 = short(r(33, 1) - r(1, 1));
    x2 = short(x2 - r(33, 0)); y2 = short(y2 - r(33, 1));
    const z1 = short(r(33, 2) - r(1, 2));
    const z2 = short(r(26, 2) - r(33, 2));
    return [[x0, y0, z0], [x1, y1, z1], [x2, y2, z2]];
  }
  function secondHind(header) {
    const r = (ball, axis) => read(header, ball, axis);
    let z0 = r(0, 2), x0 = r(0, 0);
    z0 = short(z0 - r(41, 2)); x0 = short(x0 - r(41, 0));
    let y0 = r(0, 1), x1 = r(32, 0);
    const y1 = short(r(32, 1) - r(0, 1));
    y0 = short(y0 - r(41, 1));
    let x2 = r(25, 0);
    const z1 = short(r(32, 2) - r(0, 2));
    x1 = short(x1 - r(0, 0));
    const y2 = short(r(25, 1) - r(32, 1));
    const z2 = short(r(25, 2) - r(32, 2));
    x2 = short(x2 - r(32, 0));
    return [[x0, y0, z0], [x1, y1, z1], [x2, y2, z2]];
  }
  function reconstruct(frame, header, ids, vectors) {
    for (let segment = 0; segment < 3; segment++) {
      if (segment !== 0) header = frame.field544;
      for (let axis = 0; axis < 3; axis++) {
        write(header, ids[segment + 1], axis, read(header, ids[segment], axis) + vectors[segment][axis]);
      }
    }
  }
  function translate(frame, balls, delta) {
    for (const ball of balls) {
      for (let axis = 0; axis < 3; axis++) {
        const header = frame.field544;
        write(header, ball, axis, read(header, ball, axis) + delta[axis]);
      }
    }
  }
  function apply(nodeKey, frame, fore, hind) {
    if (typeof world?.getRawFrameNode !== "function") fail("getRawFrameNode");
    const node = world.getRawFrameNode(actor, nodeKey);
    if (node && typeof node.then === "function") fail("synchronous getRawFrameNode");
    object(node, "live receiver");
    hind = integer(hind, "signed hind extension");
    const hindFifth = Math.trunc(hind / 5);
    fore = integer(fore, "signed fore extension");
    const foreFifth = Math.trunc(fore / 5);
    object(frame, "frame");
    let header = frame.field544;
    const beforeHind = [midpoint(read(header, 25, 0), read(header, 26, 0)),
      midpoint(read(header, 26, 1), read(header, 25, 1)),
      midpoint(read(header, 26, 2), read(header, 25, 2))];
    reconstruct(frame, header, [42, 1, 33, 26], extend(firstHind(header), hind, hindFifth));
    header = frame.field544;
    reconstruct(frame, header, [41, 0, 32, 25], extend(secondHind(header), hind, hindFifth));
    const hindDelta = middle(frame.field544, 26, 25).map((value, axis) => short(value - beforeHind[axis]));
    translate(frame, rear, hindDelta);
    header = frame.field544;
    const beforeFore = middle(header, 39, 38);
    const firstFore = [difference(header, 64, 42), difference(header, 13, 64), difference(header, 39, 13)];
    const firstScaled = extend(firstFore, fore, foreFifth);
    reconstruct(frame, frame.field544, [42, 64, 13, 39], firstScaled);
    const secondFore = [difference(frame.field544, 63, 41),
      difference(frame.field544, 12, 63), difference(frame.field544, 38, 12)];
    const secondScaled = extend(secondFore, fore, foreFifth);
    reconstruct(frame, frame.field544, [41, 63, 12, 38], secondScaled);
    const foreDelta = middle(frame.field544, 39, 38).map((value, axis) => short(value - beforeFore[axis]));
    translate(frame, [2], foreDelta.map((value, axis) => midpoint(value, hindDelta[axis])));
    translate(frame, front, foreDelta);
  }
  return { apply };
}
