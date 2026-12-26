import { rotateNativeActorPoint, nativeAngleTrig } from "../shared/texture-orientation.js";
import { nativeBallzAccessorsIntact } from "./native-ballz-storage.js";
import { nativeCartesianRecordData } from "./native-cartesian-buffers.js";
import { nativeCartesianPoseStateWords } from "./native-cartesian-pose-cache.js";
import { nativeHeapRecordHasDirectFields } from "./native-actor-storage.js";
import { nativeRuntimeSpan } from "../shared/native-runtime-memory.js";

// Original Petz 5.exe SHA256:
// 908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab.
// Read-only project PeFile + Capstone: GetCartesianCoordinates initial pass,
// [456a8f,456c58), 457 bytes (456c35 is inside an instruction):
// a5bd5fd65f0a19d2cfd2f313c1352cc3c60f4c7dbdc605134545aba31f546267.
// Pins: 456a8f=8b4314; 456ab5=7523; 456b09=8b8550010000;
// 456b1b=8b8495cc090000; 456b26=b800500000; 456b3a=8b8744050000;
// 456b50=8b9744050000; 456b67=8b8f44050000; 456ba7=e8c4f4ffff;
// 456bc4=e8a7f4ffff; 456bd0=8b8890900000; 456bd6=8b10;
// 456be9=83ba3c32000000; 456bf6=85c9; 456c07=668902;
// 456c0a=8b9744050000; 456c1d=668910; 456c25=66895002;
// 456c2e=66895004; 456c52=0f8cb1feffff.
//
// apply(nodeKey,ballState,frame,capturedCount[,words]) mutates only output points/radii.
// Synchronous world.getRawFrameNode(actor,key) returns the live XBallz receiver.
// Receiver: field150 signed i32 base count; field9cc signed i32 added activity;
// field188 signed i32 diameters; field9218 signed i32 diameter offsets;
// own field184.field323c signed i32 small-ball flag (NOT fieldc.field184).
// Embedded arrays model fixed native storage; individual slots are live.
// BallState: field14 point scale plus field8/c/10 axis offsets, field3c radius
// scale, fielda4/a8/ac/b0 auxiliary yaw/roll/pitch/tilt, field40/44/48/4c
// primary yaw/roll/pitch/tilt. Rotation arithmetic reuses the native primitive;
// its supported angle-table domain is -128..128, with no normalization.
// frame.field544 -> live mutable {points:[[i16 X,Y,Z],...], rotations:[...]}.
// The header pointer is reread for each coordinate load and once after the
// radius store. Rotation bytes/packed trailing bytes are never touched.
// frame.field144 is embedded mutable signed-short radius storage.
// frame.initialScratchZ supplies the incoming signed i32 local_28 only if an
// inactive ball occurs before any active one. It is observed at the first Z
// store, never guessed from the destination. Later inactive balls retain the
// last computed scratch Z. All short stores wrap; failures preserve writes.
//
// This is ONE projected pass: caller supplies the previously captured outer
// count and a fresh mutable composed frame. No raw composition, heading,
// head transforms, CalcAfterTilt, dynamic sizes, final clamps/bounds or cache
// ownership. Scale sums and the auxiliary zero gate are captured before the
// count test; base/activity, rotations, size operands and flag remain live.
//
// For the canonical Ballz receiver, frame and Cartesian record storage, the
// receiver members, field544 and its points are read once per call after
// validation and points are read and written through the record DataView, in
// the checked loop's order. The loop writes only radii and points, which are
// disjoint from the hoisted cells, so every read sees the same value. Any
// failed validation (including an inactive ball before the first active one)
// runs the checked loop, which raises its errors exactly as before.
const TYPED_ARRAY = Object.getPrototypeOf(Uint8Array.prototype);
const typedBuffer = Object.getOwnPropertyDescriptor(TYPED_ARRAY, "buffer").get;
const typedOffset = Object.getOwnPropertyDescriptor(TYPED_ARRAY, "byteOffset").get;
const typedBytes = Object.getOwnPropertyDescriptor(TYPED_ARRAY, "byteLength").get;
const typedLength = Object.getOwnPropertyDescriptor(TYPED_ARRAY, "length").get;
const dataBuffer = Object.getOwnPropertyDescriptor(DataView.prototype, "buffer").get;
const dataOffset = Object.getOwnPropertyDescriptor(DataView.prototype, "byteOffset").get;
const dataBytes = Object.getOwnPropertyDescriptor(DataView.prototype, "byteLength").get;
const bufferResizable = Object.getOwnPropertyDescriptor(ArrayBuffer.prototype, "resizable")?.get;
const fixedPrivate = buffer => buffer instanceof ArrayBuffer && !(bufferResizable && bufferResizable.call(buffer));
function completePrivateArray(value, prototype, count) {
  return ArrayBuffer.isView(value) && Object.getPrototypeOf(value) === prototype &&
    !Object.hasOwn(value, "length") && !Object.hasOwn(prototype, "length") &&
    fixedPrivate(typedBuffer.call(value)) && typedLength.call(value) >= count;
}
function disjointRanges(bufA, offA, lenA, bufB, offB, lenB) {
  return bufA !== bufB || offA + lenA <= offB || offB + lenB <= offA;
}
const RAW_NODE = ["field150", "field9cc", "field9218", "field188", "field184"], RAW_FRAME = ["field544"], RAW_HEADER = ["points"];
const SMALL_BALL_FIELDS = Object.freeze(["field323c"]);
const SIZING_STATE_FIELDS = new Set([
  "field8", "fieldc", "field10", "field14", "field3c",
  "field40", "field44", "field48", "field4c",
  "fielda4", "fielda8", "fieldac", "fieldb0",
]);
const verifiedNarrowedStates = new WeakMap();
function directPoseStateWords(state) {
  const own = nativeCartesianPoseStateWords(state);
  if (own !== null) return typedLength.call(own) === 77 ? own : null;
  const cached = verifiedNarrowedStates.get(state);
  if (cached !== undefined) return cached !== null && typedLength.call(cached) === 77 ? cached : null;
  if (Object.isExtensible(state)) return null;
  const proto = Object.getPrototypeOf(state), protoWords = nativeCartesianPoseStateWords(proto);
  if (protoWords === null) { verifiedNarrowedStates.set(state, null); return null; }
  const keys = Reflect.ownKeys(state);
  for (let i = 0; i < keys.length; i++) {
    if (SIZING_STATE_FIELDS.has(keys[i])) { verifiedNarrowedStates.set(state, null); return null; }
  }
  verifiedNarrowedStates.set(state, protoWords);
  return typedLength.call(protoWords) === 77 ? protoWords : null;
}
function rawSizing(node, frame, radii, count) {
  try {
    if (!(radii instanceof Int16Array) || !(node instanceof Uint8Array) ||
        !nativeBallzAccessorsIntact(node, RAW_NODE) || !nativeBallzAccessorsIntact(frame, RAW_FRAME)) return null;
    const radiiLen = typedLength.call(radii);
    if (count > radiiLen) return null;
    const header = frame.field544;
    if (!nativeBallzAccessorsIntact(header, RAW_HEADER)) return null;
    const points = header.points, data = nativeCartesianRecordData(points);
    if (!data || count > points.length) return null;
    const base = node.field150, activity = node.field9cc, offsets = node.field9218, diameters = node.field188, own = node.field184;
    if (!Number.isInteger(base) || !(activity instanceof Int32Array) || !(offsets instanceof Int32Array) ||
        !(diameters instanceof Int32Array) || !own || typeof own !== "object" || Array.isArray(own)) return null;
    let small, ownBacking;
    if (nativeHeapRecordHasDirectFields(own, SMALL_BALL_FIELDS, true)) {
      const ownSpan = nativeRuntimeSpan(own);
      if (ownSpan && ownSpan.offset + 0x3240 <= dataBytes.call(ownSpan.data)) {
        small = ownSpan.data.getInt32(ownSpan.offset + 0x323c, true);
        ownBacking = ownSpan.bytes;
      } else {
        ownBacking = own.backing;
        if (!(ownBacking instanceof Uint8Array)) return null;
        small = own.field323c;
        if (!Number.isInteger(small) || small < -0x80000000 || small > 0x7fffffff) return null;
      }
    } else {
      ownBacking = own.backing;
      if (!(ownBacking instanceof Uint8Array)) return null;
      const desc = Object.getOwnPropertyDescriptor(own, "field323c");
      if (!desc || !("value" in desc)) return null;
      small = desc.value;
      if (!Number.isInteger(small) || small < -0x80000000 || small > 0x7fffffff) return null;
    }
    const radiiBuf = typedBuffer.call(radii), radiiOff = typedOffset.call(radii), radiiBytes = typedBytes.call(radii);
    const dataBuf = dataBuffer.call(data), dataOff = dataOffset.call(data), dataLen = dataBytes.call(data);
    const nodeBuf = typedBuffer.call(node), nodeOff = typedOffset.call(node), nodeLen = typedBytes.call(node);
    const ownBuf = typedBuffer.call(ownBacking), ownOff = typedOffset.call(ownBacking), ownLen = typedBytes.call(ownBacking);
    if (!disjointRanges(radiiBuf, radiiOff, radiiBytes, nodeBuf, nodeOff, nodeLen) ||
        !disjointRanges(radiiBuf, radiiOff, radiiBytes, ownBuf, ownOff, ownLen) ||
        !disjointRanges(dataBuf, dataOff, dataLen, nodeBuf, nodeOff, nodeLen) ||
        !disjointRanges(dataBuf, dataOff, dataLen, ownBuf, ownOff, ownLen)) return null;
    if (base >= 0 && points.length >= count && fixedPrivate(dataBuf) &&
        completePrivateArray(radii, Int16Array.prototype, count) &&
        completePrivateArray(offsets, Int32Array.prototype, count) &&
        completePrivateArray(diameters, Int32Array.prototype, count) &&
        (base >= count || completePrivateArray(activity, Int32Array.prototype, count - base)) &&
        (base > 0 || activity[0] > 0)) {
      return { base, activity, offsets, diameters, small, data, dataBuf, dataOff, dataLen };
    }
    const activityLen = typedLength.call(activity), offsetsLen = typedLength.call(offsets), diametersLen = typedLength.call(diameters);
    let started = false;
    for (let ball = 0; ball < count; ball++) {
      const added = (ball - base) | 0;
      if (ball >= base && (added < 0 || added >= activityLen)) return null;
      if (ball < base || activity[added] > 0) {
        if (ball >= offsetsLen || ball >= diametersLen) return null;
        started = true;
      } else if (!started) return null;
    }
    return { base, activity, offsets, diameters, small, data, dataBuf, dataOff, dataLen };
  } catch {
    return null;
  }
}
// When the caller passes the DWORDs the BallState's rotation and radius-scale
// fields read (nativeCartesianPoseStateWords) and they are disjoint from the
// radii and points the loop writes, those fields are the same on every ball:
// they are read once, and both rotations run on scalars with each angle's
// cosine and sine taken once. The arithmetic is rotateNativeActorPoint's, on
// the same table values (nativeAngleTrig of each angle -128..128, which the
// primitive's own table holds). An angle outside that range keeps the loop
// above, which fails at the first active ball exactly as before.
const COS = new Float64Array(257), SIN = new Float64Array(257);
for (let angle = -128; angle <= 128; angle++) { const [c, s] = nativeAngleTrig(angle); COS[angle + 128] = c; SIN[angle + 128] = s; }
const inRange = value => value >= -128 && value <= 128;
function tryFixedSizing(words, sx, sy, sz, auxiliary, raw, radii, count) {
  if (!(words instanceof Uint32Array) || Object.getPrototypeOf(words) !== Uint32Array.prototype ||
      Object.hasOwn(words, "length") || typedLength.call(words) !== 77) return false;
  const wordsBuf = typedBuffer.call(words), wordsOff = typedOffset.call(words), wordsLen = typedBytes.call(words);
  if (!disjointRanges(wordsBuf, wordsOff, wordsLen, typedBuffer.call(radii), typedOffset.call(radii), typedBytes.call(radii)) ||
      !disjointRanges(wordsBuf, wordsOff, wordsLen, raw.dataBuf, raw.dataOff, raw.dataLen)) return false;
  // +40/+44/+48/+4c primary yaw/roll/pitch/tilt; +a4/+a8/+ac/+b0 auxiliary; +3c radius scale.
  const yaw = words[0x10] | 0, roll = words[0x11] | 0, pitch = words[0x12] | 0, tilt = words[0x13] | 0;
  if (!inRange(yaw) || !inRange(roll) || !inRange(pitch) || !inRange(tilt)) return false;
  let ayaw = 0, aroll = 0, apitch = 0, atilt = 0;
  let acy = 0, asy = 0, acp = 0, asp = 0, acr = 0, asr = 0, act = 0, ast = 0;
  if (auxiliary) {
    ayaw = words[0x29] | 0; aroll = words[0x2a] | 0; apitch = words[0x2b] | 0; atilt = words[0x2c] | 0;
    if (!inRange(ayaw) || !inRange(aroll) || !inRange(apitch) || !inRange(atilt)) return false;
    acy = COS[ayaw + 128]; asy = SIN[ayaw + 128]; acp = COS[apitch + 128]; asp = SIN[apitch + 128];
    acr = COS[aroll + 128]; asr = SIN[aroll + 128]; act = COS[atilt + 128]; ast = SIN[atilt + 128];
  }
  const radiusScale = words[0xf] | 0;
  const { base, activity, offsets, diameters, small, data } = raw;
  const cy = COS[yaw + 128], sy0 = SIN[yaw + 128], cp = COS[pitch + 128], sp = SIN[pitch + 128];
  const cr = COS[roll + 128], sr = SIN[roll + 128], ct = COS[tilt + 128], st = SIN[tilt + 128];
  let z, t;
  for (let ball = 0; ball < count; ball++) {
    const at = ball * 10;
    let x, y, radius;
    if (ball < base || activity[(ball - base) | 0] > 0) {
      x = Math.imul(data.getInt16(at, true), sx) >> 8;
      y = Math.imul(data.getInt16(at + 2, true), sy) >> 8;
      z = Math.imul(data.getInt16(at + 4, true), sz) >> 8;
      // Native fields +0x40/+0x48/+0x44/+0x4c use XZ, XY, YZ, then a separate YZ stage.
      if (auxiliary) {
        if (ayaw !== 0) { t = (acy * x + asy * z) >> 8; z = (acy * z - asy * x) >> 8; x = t; }
        if (apitch !== 0) { t = (acp * x + asp * y) >> 8; y = (acp * y - asp * x) >> 8; x = t; }
        if (aroll !== 0) { t = (acr * y + asr * z) >> 8; z = (acr * z - asr * y) >> 8; y = t; }
        if (atilt !== 0) { t = (act * y + ast * z) >> 8; z = (act * z - ast * y) >> 8; y = t; }
      }
      if (yaw !== 0) { t = (cy * x + sy0 * z) >> 8; z = (cy * z - sy0 * x) >> 8; x = t; }
      if (pitch !== 0) { t = (cp * x + sp * y) >> 8; y = (cp * y - sp * x) >> 8; x = t; }
      if (roll !== 0) { t = (cr * y + sr * z) >> 8; z = (cr * z - sr * y) >> 8; y = t; }
      if (tilt !== 0) { t = (ct * y + st * z) >> 8; z = (ct * z - st * y) >> 8; y = t; }
      const sum = (offsets[ball] + diameters[ball]) | 0;
      radius = Math.imul(radiusScale, sum) >> 9;
      if (small !== 0 && radius <= 0 && sum > 0) radius = 1;
    } else {
      x = y = 0x5000;
      radius = 0;
    }
    radii[ball] = (radius << 16) >> 16;
    data.setInt16(at, (x << 16) >> 16, true);
    data.setInt16(at + 2, (y << 16) >> 16, true);
    data.setInt16(at + 4, (z << 16) >> 16, true);
  }
  return true;
}
export function createNativeInitialFrameSizing(actor, world) {
  const fail = message => { throw new Error(`Native initial frame sizing ${message}.`); };
  const integer = (value, name, low = -0x80000000, high = 0x7fffffff) => {
    if (!Number.isInteger(value) || value < low || value > high) fail(`requires ${name}`);
    return value;
  };
  const object = (value, name) => {
    if (!value || typeof value !== "object" || Array.isArray(value)) fail(`requires ${name}`);
    return value;
  };
  const indexed = (array, index, name) => {
    if ((!Array.isArray(array) && !ArrayBuffer.isView(array)) ||
        !Number.isInteger(array.length) || index < 0 || index >= array.length) {
      fail(`requires ${name}[${index}]`);
    }
    return array;
  };
  const item = (array, index, name) => indexed(array, index, name)[index];
  const short = value => (value << 16) >> 16;
  const point = (header, ball) => item(object(header, "field544").points, ball, "points");
  const rotation = (state, auxiliary) => {
    // Native stack arguments are loaded tilt, roll, pitch, yaw, in that order.
    const tilt = integer(state[auxiliary ? "fieldb0" : "field4c"], "rotation tilt");
    const roll = integer(state[auxiliary ? "fielda8" : "field44"], "rotation roll");
    const pitch = integer(state[auxiliary ? "fieldac" : "field48"], "rotation pitch");
    const yaw = integer(state[auxiliary ? "fielda4" : "field40"], "rotation yaw");
    return { yaw, pitch, roll, tilt };
  };

  function apply(nodeKey, ballState, frame, count, words) {
    integer(count, "explicit captured count");
    if (typeof world?.getRawFrameNode !== "function") fail("requires getRawFrameNode");
    const result = world.getRawFrameNode(actor, nodeKey);
    if (result && typeof result.then === "function") fail("requires synchronous getRawFrameNode");
    const node = object(result, "receiver");
    const state = object(ballState, "BallState");
    const stateWords = directPoseStateWords(state);
    let sx, sy, sz, auxiliary;
    if (stateWords !== null) {
      const scale = stateWords[5] | 0;
      sx = ((stateWords[2] | 0) + scale) | 0;
      sy = ((stateWords[3] | 0) + scale) | 0;
      sz = ((stateWords[4] | 0) + scale) | 0;
      auxiliary = (stateWords[0x29] | stateWords[0x2a] | stateWords[0x2b] | stateWords[0x2c]) !== 0;
    } else {
      const scale = integer(state.field14, "field14");
      sx = (integer(state.field8, "field8") + scale) | 0;
      sy = (integer(state.fieldc, "fieldc") + scale) | 0;
      sz = (integer(state.field10, "field10") + scale) | 0;
      auxiliary = integer(state.fielda4, "fielda4") !== 0 ||
        integer(state.fielda8, "fielda8") !== 0 ||
        integer(state.fieldac, "fieldac") !== 0 ||
        integer(state.fieldb0, "fieldb0") !== 0;
    }
    if (count <= 0) return;
    object(frame, "frame");
    const radii = frame.field144;
    const raw = rawSizing(node, frame, radii, count);
    const effectiveWords = words !== undefined ? words : stateWords;
    if (raw && tryFixedSizing(effectiveWords, sx, sy, sz, auxiliary, raw, radii, count)) return;
    if (raw) {
      const { base, activity, offsets, diameters, small, data } = raw;
      let z;
      for (let ball = 0; ball < count; ball++) {
        const at = ball * 10;
        let x, y, radius;
        if (ball < base || activity[(ball - base) | 0] > 0) {
          x = Math.imul(data.getInt16(at, true), sx) >> 8;
          y = Math.imul(data.getInt16(at + 2, true), sy) >> 8;
          z = Math.imul(data.getInt16(at + 4, true), sz) >> 8;
          if (auxiliary) [x, y, z] = rotateNativeActorPoint([x, y, z], rotation(state, true));
          [x, y, z] = rotateNativeActorPoint([x, y, z], rotation(state, false));
          const offset = offsets[ball], diameter = diameters[ball];
          const radiusScale = integer(state.field3c, "field3c");
          const sum = (offset + diameter) | 0;
          radius = Math.imul(radiusScale, sum) >> 9;
          if (small !== 0 && radius <= 0 && sum > 0) radius = 1;
        } else {
          x = y = 0x5000;
          radius = 0;
        }
        radii[ball] = short(radius);
        data.setInt16(at, short(x), true);
        data.setInt16(at + 2, short(y), true);
        data.setInt16(at + 4, short(z), true);
      }
      return;
    }
    let z;
    for (let ball = 0; ball < count; ball++) {
      const baseCount = integer(node.field150, "field150");
      const active = ball < baseCount ||
        integer(item(node.field9cc, (ball - baseCount) | 0, "field9cc"), "added activity") > 0;
      let x, y, radius;
      if (active) {
        const coordinate = axis => integer(item(point(frame.field544, ball), axis, "point"),
          "signed-short coordinate", -32768, 32767);
        x = Math.imul(coordinate(0), sx) >> 8;
        y = Math.imul(coordinate(1), sy) >> 8;
        z = Math.imul(coordinate(2), sz) >> 8;
        if (auxiliary) [x, y, z] = rotateNativeActorPoint([x, y, z], rotation(state, true));
        [x, y, z] = rotateNativeActorPoint([x, y, z], rotation(state, false));
        const offset = integer(item(node.field9218, ball, "field9218"), "diameter offset");
        const diameter = integer(item(node.field188, ball, "field188"), "diameter");
        const radiusScale = integer(state.field3c, "field3c");
        const sum = (offset + diameter) | 0;
        radius = Math.imul(radiusScale, sum) >> 9;
        const small = integer(object(node.field184, "own field184").field323c, "field323c");
        if (small !== 0 && radius <= 0 && sum > 0) radius = 1;
      } else {
        x = y = 0x5000;
        radius = 0;
      }
      indexed(radii, ball, "field144")[ball] = short(radius);
      const output = point(frame.field544, ball);
      indexed(output, 0, "point")[0] = short(x);
      indexed(output, 1, "point")[1] = short(y);
      if (z === undefined) z = integer(frame.initialScratchZ, "initialScratchZ");
      indexed(output, 2, "point")[2] = short(z);
    }
  }
  return { apply };
}
