import { nativeRawFrameStorageData } from "./native-raw-frame-storage.js";
import { NATIVE_HEAD_FLAGS } from "./native-base-ball-sizes.js";
import { rotateNativeAddedOffset, rotateHeadPoint, nativeActorTilt, nativeAngleTrig } from "../shared/texture-orientation.js";
import { nativeLnzAddedDefinition, nativeLnzProjectionDefinition } from "./native-lnz-added-storage.js";
import { nativeBallzAccessorsIntact } from "./native-ballz-storage.js";
import { nativeCartesianRecordData } from "./native-cartesian-buffers.js";
import { nativeHeapRecordHasDirectFields } from "./native-actor-storage.js";
import { createHorseHairState, invalidateHorseHairPoseCache, stepHorseHairState } from "./native-horse-hair-physics.js";
import { nativeRuntimeSpan } from "../shared/native-runtime-memory.js";

// Validated raw paths for added balls, projection rules and head rotation. For the canonical
// Ballz receiver, frame and Cartesian record storage, the receiver members,
// field544, the parameter record and its arrays are read once per loop after
// validation; points, rotations and trailing bytes are read and written
// through the record DataView in the checked loop's order. The loops write
// only that record storage, which must be disjoint from every hoisted cell.
// A failed validation runs the checked loop, which raises its errors as before.
const disjoint = (a, b) => a.buffer !== b.buffer || a.byteOffset + a.byteLength <= b.byteOffset ||
  b.byteOffset + b.byteLength <= a.byteOffset;
const RAW_FRAME = ["field544"], RAW_HEADER = ["points"];
const RAW_ADDED = ["field150", "field10c0", "field9cc", "field7b38", "field184"], RAW_HEAD = ["field150", "field9cc", "field184"];
function rawRecords(node, frame, names) {
  if (!(node instanceof Uint8Array) || !(frame instanceof Uint8Array) || !nativeBallzAccessorsIntact(node, names) ||
      !nativeBallzAccessorsIntact(frame, RAW_FRAME)) return null;
  const header = frame.field544;
  if (!nativeBallzAccessorsIntact(header, RAW_HEADER)) return null;
  const points = header.points, data = nativeCartesianRecordData(points), own = node.field184;
  if (!data || !own || typeof own !== "object" || Array.isArray(own) || !(own.backing instanceof Uint8Array)) return null;
  const bytes = new Uint8Array(data.buffer, data.byteOffset, data.byteLength);
  if (!disjoint(bytes, node) || !disjoint(bytes, frame) || !disjoint(bytes, own.backing)) return null;
  const base = node.field150, activity = node.field9cc;
  if (!Number.isInteger(base) || !(activity instanceof Int32Array)) return null;
  return { data, count: points.length, own, base, activity };
}
function rawAdded(node, frame) {
  try {
    const raw = rawRecords(node, frame, RAW_ADDED);
    if (!raw) return null;
    const { count, own, base, activity } = raw, added = node.field10c0, offsets = node.field7b38, definitions = own.field15110;
    if (!Number.isInteger(added) || !Array.isArray(offsets) || !(definitions instanceof Int32Array)) return null;
    for (let index = 0; index < added; index++) {
      const ball = (base + index) | 0;
      if (ball < 0 || ball >= count || index >= activity.length) return null;
      if (activity[index] <= 0) continue;
      if (index * 14 >= definitions.length) return null;
      const parent = definitions[index * 14];
      if (parent < 0 || parent >= count || index >= offsets.length) return null;
      const row = offsets[index];
      if (!(row instanceof Int32Array) || row.length < 3) return null;
    }
    return { ...raw, added, offsets, definitions };
  } catch {
    return null;
  }
}
const PROJECTION_COUNT = ["field1b26c"], RAW_PROJECTION_NODE = ["field150", "field184"];
const fixedBuffer = view => view.buffer instanceof ArrayBuffer && !view.buffer.resizable;
function projectNativeRules(node, own, frame) {
  if (!nativeBallzAccessorsIntact(node, RAW_PROJECTION_NODE) || !nativeHeapRecordHasDirectFields(own, PROJECTION_COUNT, true)) return false;
  const rules = Object.getOwnPropertyDescriptor(own, "field1b270")?.value;
  if (!ArrayBuffer.isView(rules) || Object.getPrototypeOf(rules) !== Int32Array.prototype ||
      Object.hasOwn(rules, "length") || Object.hasOwn(rules, "buffer") || Object.hasOwn(rules, "byteOffset") ||
      Object.hasOwn(rules, "byteLength") || !fixedBuffer(rules) || !fixedBuffer(node)) return false;
  const backing = Object.getOwnPropertyDescriptor(own, "backing")?.value;
  if (!(backing instanceof Uint8Array) || !fixedBuffer(backing) || !nativeRuntimeSpan(node)) return false;
  const parameters = nativeRuntimeSpan(own);
  if (!parameters || !fixedBuffer(parameters.data)) return false;
  const count = own.field1b26c;
  if (!Number.isInteger(count) || count * 3 > rules.length) return false;
  if (count <= 0) return true;
  const base = node.field150;
  if (!Number.isInteger(base) || base < -0x80000000 || base > 0x7fffffff) return false;
  const end = count * 3;
  let first = 0;
  while (first < end && rules[first] < base && rules[first + 1] < base) first += 3;
  if (first === end) return true;
  // A malformed later row must fault only after the earlier rules have written.
  // Validate every reached ball before writing so the checked path can replay from row zero.
  if (!(frame instanceof Uint8Array) || !fixedBuffer(frame) || !nativeRuntimeSpan(frame) ||
      !nativeBallzAccessorsIntact(frame, RAW_FRAME)) return false;
  let raw;
  try {
    if (!nativeRuntimeSpan(frame.field544)) return false;
    raw = rawRecords(node, frame, RAW_HEAD);
  } catch { return false; }
  if (!raw || raw.own !== own || !fixedBuffer(raw.data) || !disjoint(raw.data, rules) ||
      !disjoint(raw.data, parameters.data)) return false;
  for (let i = first; i < end; i += 3) {
    const anchor = rules[i], target = rules[i + 1];
    if (anchor < base && target < base) continue;
    if (anchor < 0 || target < 0 || anchor >= raw.count || target >= raw.count) return false;
  }
  const data = raw.data;
  for (let i = first; i < end; i += 3) {
    const anchor = rules[i], target = rules[i + 1];
    if (anchor < base && target < base) continue;
    const percent = rules[i + 2], from = anchor * 10, to = target * 10;
    for (let axis = 0; axis < 6; axis += 2) {
      const pivot = data.getInt16(from + axis, true), value = data.getInt16(to + axis, true);
      data.setInt16(to + axis, pivot + Math.trunc(Math.imul(value - pivot, percent) / 100), true);
    }
  }
  return true;
}
// The raw loops' rotations run on scalars: rotateNativeAddedOffset's and
// rotateHeadPoint's arithmetic on the same table values (nativeAngleTrig of each
// angle -128..128, which the primitives' own table holds). Their argument
// checks always pass there: offsets are Int32Array cells, rotation bytes are
// signed bytes and coordinate differences are 32-bit. When the caller passes the
// DWORDs the BallState's head angles (+54/+58/+5c) read
// (nativeCartesianPoseStateWords) and they are disjoint from the points the
// head loop writes, those angles are read once; an angle outside -128..128
// keeps the per-ball loop, which fails at the first head ball as before.
const COS = new Float64Array(257), SIN = new Float64Array(257);
for (let angle = -128; angle <= 128; angle++) { const [c, s] = nativeAngleTrig(angle); COS[angle + 128] = c; SIN[angle + 128] = s; }
function headAngles(words, data) {
  if (!(words instanceof Uint32Array) || words.length !== 77 || !disjoint(words, data)) return null;
  const yaw = words[0x15] | 0, pitch = words[0x16] | 0, roll = words[0x17] | 0;
  if (roll < -128 || roll > 128 || pitch < -128 || pitch > 128 || yaw < -128 || yaw > 128) return null;
  return { yaw, pitch, roll };
}
function fixedHead(raw, angles, capturedCount) {
  const { data, base, activity, areas, pivot } = raw, at = pivot * 10, { yaw, pitch, roll } = angles;
  // Each point rotates around the same neck. Even when the neck itself is
  // a head ball its relative vector is zero, so it cannot move the pivot.
  // Keep live pivot loads and stores for shared or externally observed rows.
  const buffer = data.buffer;
  const privateRecords = buffer instanceof ArrayBuffer && !buffer.resizable && buffer.byteLength > 0 &&
    ArrayBuffer.isView(areas) && ArrayBuffer.isView(activity);
  if (privateRecords && !yaw && !pitch && !roll) return;
  const cy = COS[yaw + 128], sy = SIN[yaw + 128], cp = COS[pitch + 128], sp = SIN[pitch + 128];
  const cr = COS[roll + 128], sr = SIN[roll + 128];
  let px, py, pz;
  for (let ball = 0; ball < capturedCount; ball++) {
    if (!NATIVE_HEAD_FLAGS[areas[ball]]) continue;
    if (ball >= base && activity[ball - base] <= 0) continue;
    const from = ball * 10;
    if (!privateRecords || px === undefined) {
      px = data.getInt16(at, true); py = data.getInt16(at + 2, true); pz = data.getInt16(at + 4, true);
    }
    let x = (data.getInt16(from, true) - px) | 0, y = (data.getInt16(from + 2, true) - py) | 0;
    let z = (data.getInt16(from + 4, true) - pz) | 0, t;
    // DoHeadRotation uses XY, YZ, XZ, unlike the raw animation rotation order.
    if (roll !== 0) { t = (Math.imul(cr, x) + Math.imul(sr, y)) >> 8; y = (Math.imul(cr, y) - Math.imul(sr, x)) >> 8; x = t; }
    if (pitch !== 0) { t = (Math.imul(cp, y) + Math.imul(sp, z)) >> 8; z = (Math.imul(cp, z) - Math.imul(sp, y)) >> 8; y = t; }
    if (yaw !== 0) { t = (Math.imul(cy, x) + Math.imul(sy, z)) >> 8; z = (Math.imul(cy, z) - Math.imul(sy, x)) >> 8; x = t; }
    data.setInt16(from, (((x + px) | 0) << 16) >> 16, true);
    data.setInt16(from + 2, (((y + py) | 0) << 16) >> 16, true);
    data.setInt16(from + 4, (((z + pz) | 0) << 16) >> 16, true);
  }
}
function rawHead(node, frame, capturedCount) {
  try {
    const raw = rawRecords(node, frame, RAW_HEAD);
    if (!raw) return null;
    const { count, own, base, activity } = raw, areas = own.field74, pivot = own.field87c;
    if (!(areas instanceof Int32Array) || !Number.isInteger(pivot) || pivot < 0 || pivot >= count) return null;
    for (let ball = 0; ball < capturedCount; ball++) {
      if (ball >= areas.length) return null;
      const area = areas[ball];
      if (area < 0 || area >= NATIVE_HEAD_FLAGS.length) return null;
      if (!NATIVE_HEAD_FLAGS[area]) continue;
      if (ball >= base && (ball - base >= activity.length)) return null;
      if (ball >= count) return null;
    }
    return { ...raw, areas, pivot };
  } catch {
    return null;
  }
}

// GetCartesianCoordinates [4566d4,456a8f): after species modifications, before sizing.
// Petz 5.exe SHA256 908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab.
// 955-byte range SHA256 eded2874e13078ed84e10c3b683aa71d84282bf399160d7c021e2c3c050ddbc6.
// Reused rotation primitives are bound by DoHeadRotation [456170,456291) and
// CalcAfterTilt [4562a0,456420); both complete helper bodies have native test pins.
// field544 is a live pointer; points/rotations/trailingBytes represent 10-byte records.
// Added activity/offsets are inline storage; inactive entries retain rotation/tail bytes.
// Raw blending, species leg extensions, pose-cache ownership and bounds are not included.
export function createNativeFramePose(actor, world) {
  const fail = message => { throw new Error(`Native frame pose requires ${message}.`); };
  const integer = (value, name, low = -0x80000000, high = 0x7fffffff) => {
    if (!Number.isInteger(value) || value < low || value > high) fail(name);
    return value;
  };
  const object = (value, name) => {
    if (!value || typeof value !== "object" || Array.isArray(value)) fail(name);
    return value;
  };
  const item = (values, index, name) => {
    if ((!Array.isArray(values) && !ArrayBuffer.isView(values)) ||
        !Number.isInteger(index) || index < 0 || index >= values.length) fail(`${name}[${index}]`);
    return values[index];
  };
  const point = (header, ball) => item(object(header, "field544").points, ball, "points");
  const rotation = (header, ball) => item(object(header, "field544").rotations, ball, "rotations");
  const coordinate = (row, axis) => integer(item(row, axis, "point"), "signed-short coordinate", -32768, 32767);
  const byte = value => integer(value, "signed rotation byte", -128, 127);
  const short = value => (value << 16) >> 16;
  const store = (row, axis, value) => { item(row, axis, "point"); row[axis] = short(value); };
  const params = node => object(node.field184, "own field184");
  const offset = (node, added, axis) =>
    integer(item(item(node.field7b38, added, "field7b38"), axis, "offset"), "signed offset");
  const headRotation = (state, coordinates, pivot) => {
    let result = coordinates.map((value, axis) => (value - coordinate(pivot, axis)) | 0);
    const roll = integer(state.field5c, "head roll", -128, 128);
    const pitch = integer(state.field58, "head pitch", -128, 128);
    const yaw = integer(state.field54, "head yaw", -128, 128);
    result = rotateHeadPoint(result, [yaw, pitch, roll]);
    return result.map((value, axis) => (value + coordinate(pivot, axis)) | 0);
  };
  if (typeof world?.getRawFrameNode !== "function") fail("getRawFrameNode");
  const horseHairStates = new WeakMap();
  return {
    apply(nodeKey, state, frame, rawFrame, capturedCount, words) {
      const node = object(world.getRawFrameNode(actor, nodeKey), "live receiver");
      integer(capturedCount, "captured count");
      const addedRaw = rawAdded(node, frame);
      if (addedRaw) {
        const { data, base, activity, added: addedCount, offsets, definitions } = addedRaw;
        for (let added = 0; added < addedCount; added++) {
          const ball = (base + added) | 0, at = ball * 10;
          if (activity[added] <= 0) {
            data.setInt16(at + 4, 0x5000, true); data.setInt16(at + 2, 0x5000, true); data.setInt16(at, 0x5000, true);
            continue;
          }
          const parent = definitions[added * 14], from = parent * 10;
          const x = data.getInt16(from, true), y = data.getInt16(from + 2, true);
          data.setInt16(at, x, true); data.setInt16(at + 2, y, true);
          const z = data.getInt16(from + 4, true), r0 = data.getInt8(from + 6), r1 = data.getInt8(from + 7);
          data.setInt16(at + 4, z, true);
          data.setUint8(at + 6, r0); data.setUint8(at + 7, r1);
          const r2 = data.getInt8(from + 8), tail = data.getUint8(from + 9);
          data.setUint8(at + 8, r2); data.setUint8(at + 9, tail);
          const row = offsets[added], ox = row[0];
          if (ox !== 0 || row[1] !== 0 || row[2] !== 0) {
            const oy = row[1], oz = row[2];
            const roll = data.getInt8(from + 6), pitch = data.getInt8(from + 8), yaw = data.getInt8(from + 7);
            // rotateNativeAddedOffset([ox, oy, oz], [roll, yaw, pitch]): XZ, XY, YZ.
            let x = ox, y = oy, z = oz, c, s, t;
            if (yaw !== 0) { c = COS[yaw + 128]; s = SIN[yaw + 128]; t = (c * x + s * z) >> 8; z = (c * z - s * x) >> 8; x = t; }
            if (pitch !== 0) { c = COS[pitch + 128]; s = SIN[pitch + 128]; t = (c * x + s * y) >> 8; y = (c * y - s * x) >> 8; x = t; }
            if (roll !== 0) { c = COS[roll + 128]; s = SIN[roll + 128]; t = (c * y + s * z) >> 8; z = (c * z - s * y) >> 8; y = t; }
            data.setInt16(at, short(data.getInt16(at, true) + x), true);
            data.setInt16(at + 2, short(data.getInt16(at + 2, true) + y), true);
            data.setInt16(at + 4, short(data.getInt16(at + 4, true) + z), true);
          }
        }
      } else for (let added = 0; added < integer(node.field10c0, "added count"); added++) {
        const ball = (integer(node.field150, "base count") + added) | 0;
        const header = object(frame.field544, "field544"), destination = point(header, ball);
        if (integer(item(node.field9cc, added, "activity"), "activity") <= 0) {
          store(destination, 2, 0x5000); store(destination, 1, 0x5000); store(destination, 0, 0x5000);
          continue;
        }
        const parent = integer(nativeLnzAddedDefinition(params(node).field15110, added).field0, "parent");
        const source = point(header, parent);
        const x = coordinate(source, 0), y = coordinate(source, 1);
        store(destination, 0, x); store(destination, 1, y);
        const sourceRotation = rotation(header, parent), destinationRotation = rotation(header, ball);
        const z = coordinate(source, 2), r0 = byte(item(sourceRotation, 0, "rotation")), r1 = byte(item(sourceRotation, 1, "rotation"));
        store(destination, 2, z);
        item(destinationRotation, 0, "rotation"); item(destinationRotation, 1, "rotation");
        destinationRotation[0] = r0; destinationRotation[1] = r1;
        const r2 = byte(item(sourceRotation, 2, "rotation"));
        const tail = integer(item(header.trailingBytes, parent, "trailing bytes"), "trailing byte", 0, 255);
        item(destinationRotation, 2, "rotation"); item(header.trailingBytes, ball, "trailing bytes");
        destinationRotation[2] = r2; header.trailingBytes[ball] = tail;
        const ox = offset(node, added, 0);
        if (ox !== 0 || offset(node, added, 1) !== 0 || offset(node, added, 2) !== 0) {
          const oy = offset(node, added, 1), oz = offset(node, added, 2);
          const angles = rotation(frame.field544, parent);
          const roll = byte(item(angles, 0, "rotation")), pitch = byte(item(angles, 2, "rotation")), yaw = byte(item(angles, 1, "rotation"));
          const transformed = rotateNativeAddedOffset([ox, oy, oz], [roll, yaw, pitch]);
          for (let axis = 0; axis < 3; axis++) store(destination, axis, coordinate(destination, axis) + transformed[axis]);
        }
      }
      let own = params(node);
      if (integer(own.field1b268, "projection flag byte", 0, 255) !== 0 && !projectNativeRules(node, own, frame)) {
        for (let index = 0; index < integer(own.field1b26c, "projection count"); index++) {
          const rule = nativeLnzProjectionDefinition(own.field1b270, index);
          const target = integer(rule.field4, "projection target"), base = integer(node.field150, "base count");
          if (target >= base || integer(rule.field0, "projection anchor") >= base) {
            const percent = integer(rule.field8, "projection percent"), anchor = integer(rule.field0, "projection anchor");
            let header = frame.field544;
            const targetX = coordinate(point(header, target), 0), anchorX = coordinate(point(header, anchor), 0);
            store(point(header, target), 0, anchorX + Math.trunc(Math.imul(targetX - anchorX, percent) / 100));
            header = frame.field544;
            const anchorY = coordinate(point(header, anchor), 1), targetY = coordinate(point(header, target), 1);
            store(point(frame.field544, target), 1, anchorY + Math.trunc(Math.imul(targetY - anchorY, percent) / 100));
            header = frame.field544;
            const anchorZ = coordinate(point(header, anchor), 2), targetZ = coordinate(point(header, target), 2);
            store(point(header, target), 2, anchorZ + Math.trunc(Math.imul(targetZ - anchorZ, percent) / 100));
          }
          own = params(node);
        }
      }
      const headRaw = rawHead(node, frame, capturedCount);
      const angles = headRaw && headAngles(words, headRaw.data);
      if (angles) fixedHead(headRaw, angles, capturedCount);
      else if (headRaw) {
        const { data, base, activity, areas, pivot } = headRaw, at = pivot * 10;
        for (let ball = 0; ball < capturedCount; ball++) {
          if (!NATIVE_HEAD_FLAGS[areas[ball]]) continue;
          if (ball >= base && activity[ball - base] <= 0) continue;
          const from = ball * 10;
          const coordinates = [data.getInt16(from, true), data.getInt16(from + 2, true), data.getInt16(from + 4, true)];
          const transformed = headRotation(state, coordinates, [data.getInt16(at, true), data.getInt16(at + 2, true), data.getInt16(at + 4, true)]);
          for (let axis = 0; axis < 3; axis++) data.setInt16(from + axis * 2, short(transformed[axis]), true);
        }
      } else for (let ball = 0; ball < capturedCount; ball++) {
        const area = integer(item(params(node).field74, ball, "body areas"), "body area");
        if (!item(NATIVE_HEAD_FLAGS, area, "head flags")) continue;
        const base = integer(node.field150, "base count");
        if (ball >= base && integer(item(node.field9cc, ball - base, "activity"), "activity") <= 0) continue;
        const source = point(frame.field544, ball), coordinates = [0, 1, 2].map(axis => coordinate(source, axis));
        own = params(node);
        const header = frame.field544, pivot = point(header, integer(own.field87c, "neck pivot"));
        const transformed = headRotation(state, coordinates, pivot);
        const destination = point(frame.field544, ball);
        for (let axis = 0; axis < 3; axis++) store(destination, axis, transformed[axis]);
      }
      const hairSpec = params(node)?.horseHairSpec ?? null;
      if (hairSpec) {
        const header = frame.field544;
        const basePoints = Array.from({ length: capturedCount }, (_, b) => {
          const p = point(header, b);
          return [coordinate(p, 0), coordinate(p, 1), coordinate(p, 2)];
        });
        let entry = horseHairStates.get(node);
        if (!entry || entry.spec !== hairSpec) {
          entry = { spec: hairSpec, sim: createHorseHairState(hairSpec, basePoints), lastTick: null };
          horseHairStates.set(node, entry);
        }
        const tick = world?.horseHairTick ?? null;
        const shouldStep = tick === null || entry.lastTick !== tick;
        const res = stepHorseHairState(hairSpec, entry.sim, basePoints, {
          velocity: world?.horseHairVelocity ?? [0, 0, 0],
          swishPhase: world?.horseHairSwishPhase ?? 0,
          swishAmplitude: world?.horseHairSwishAmplitude ?? 0,
          steps: shouldStep ? 1 : 0,
        });
        if (tick !== null) entry.lastTick = tick;
        for (const [ball, [hx, hy, hz]] of res.positions) {
          if (ball < 0 || ball >= capturedCount) continue;
          const dest = point(header, ball);
          store(dest, 0, hx);
          store(dest, 1, hy);
          store(dest, 2, hz);
        }
        invalidateHorseHairPoseCache(node, res.maxDelta);
      }
      if (integer(state.field50, "forced tilt byte", 0, 255) === 0) {
        const yaw = integer(state.field40, "actor yaw"), base = integer(node.field9a18, "tilt base");
        let tilt = 0;
        if (base !== 0) {
          const reference = integer(params(node).field878, "tilt reference");
          let angles = null;
          if (reference >= 0) {
            // Read 6, 8, 7 in native order without projecting every cached rotation.
            const raw = nativeRawFrameStorageData(rawFrame);
            if (raw && reference < raw.ballCount) {
              const at = 20 + 10 * reference, data = raw.data;
              const roll = byte(data.getInt8(at, true)), pitch = byte(data.getInt8(at + 2, true));
              angles = [roll, byte(data.getInt8(at + 1, true)), pitch];
            } else {
              const row = rotation(rawFrame, reference);
              const roll = byte(item(row, 0, "rotation")), pitch = byte(item(row, 2, "rotation")), heading = byte(item(row, 1, "rotation"));
              angles = [roll, heading, pitch];
            }
          }
          tilt = nativeActorTilt(base, yaw, angles);
        }
        state.field4c = tilt;
      }
      return frame;
    },
  };
}
