// GetCartesianCoordinates bounds: 456c6c..456e54, plus empty-prefix jump 456ec4.
// Cold publication keeps full i32 bounds; the cached prefix contains wrapped i16s.
import { nativeBallzAccessorsIntact } from "./native-ballz-storage.js";
import { nativeCartesianRecordData } from "./native-cartesian-buffers.js";
// The accumulation loop only reads. For the canonical Ballz receiver, frame
// and Cartesian record storage it reads their members once per call and the
// points through the record DataView; any failed validation runs the checked
// loop, which raises its errors exactly as before.
const RAW_NODE = ["field150", "field9cc", "field184"], RAW_FRAME = ["field544", "field144"], RAW_HEADER = ["points"];
const typedArrayBuffer = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(Uint8Array.prototype), "buffer").get;
const recordBuffer = Object.getOwnPropertyDescriptor(DataView.prototype, "buffer").get;
const bufferResizable = Object.getOwnPropertyDescriptor(ArrayBuffer.prototype, "resizable")?.get;
const fixedPrivate = buffer => buffer instanceof ArrayBuffer && !(bufferResizable && bufferResizable.call(buffer));
function completePrivateArray(value, prototype, count) {
  return ArrayBuffer.isView(value) && Object.getPrototypeOf(value) === prototype &&
    !Object.hasOwn(value, "length") && !Object.hasOwn(prototype, "length") &&
    fixedPrivate(typedArrayBuffer.call(value)) && value.length >= count;
}
function rawBounds(node, frame, count) {
  try {
    if (!(node instanceof Uint8Array) || !nativeBallzAccessorsIntact(node, RAW_NODE) ||
        !nativeBallzAccessorsIntact(frame, RAW_FRAME)) return null;
    const header = frame.field544;
    if (!nativeBallzAccessorsIntact(header, RAW_HEADER)) return null;
    const points = header.points, data = nativeCartesianRecordData(points), radii = frame.field144;
    const base = node.field150, activity = node.field9cc, own = node.field184;
    if (!data || !(radii instanceof Int16Array) || !Number.isInteger(base) || !(activity instanceof Int32Array) ||
        !own || typeof own !== "object" || Array.isArray(own)) return null;
    const omitted = own.field35cc;
    if (!(omitted instanceof Uint8Array)) return null;
    // The canonical points array has one frozen row per ten storage bytes.
    // With every possible index backed, omission and activity only affect
    // the bounds calculation. Sparse buffers still require the per-ball proof.
    if (points.length >= count && fixedPrivate(recordBuffer.call(data)) &&
        completePrivateArray(omitted, Uint8Array.prototype, count) &&
        completePrivateArray(radii, Int16Array.prototype, count) &&
        (base >= count || completePrivateArray(activity, Int32Array.prototype, count - base))) {
      return { base, activity, omitted, radii, data };
    }
    for (let ball = 0; ball < count; ball++) {
      if (ball >= base) {
        const added = ball - base;
        if (added < 0 || added >= activity.length) return null;
        if (activity[added] <= 0) continue;
      }
      if (ball >= omitted.length) return null;
      if (omitted[ball] !== 0) continue;
      if (ball >= radii.length || ball >= points.length) return null;
    }
    return { base, activity, omitted, radii, data };
  } catch {
    return null;
  }
}
export function createNativeFrameBounds(actor, world) {
  const fail = message => { throw new Error(`Native frame bounds requires ${message}.`); };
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
        !Number.isInteger(values.length) || !Number.isInteger(index) || index < 0 || index >= values.length) {
      fail(`${name}[${index}]`);
    }
    return values[index];
  };
  const short = value => (value << 16) >> 16;
  const coordinate = (point, axis) => integer(item(point, axis, "point"), "signed-short coordinate", -32768, 32767);
  if (typeof world?.getRawFrameNode !== "function") fail("getRawFrameNode");
  return {
    apply(nodeKey, state, frame, capturedCount) {
      const node = object(world.getRawFrameNode(actor, nodeKey), "live receiver");
      object(state, "BallState"); object(frame, "BallFrameEx"); integer(capturedCount, "captured count");
      let left = 9999, top = 9999, near = 9999, right = -9999, bottom = -9999, far = -9999;
      const raw = capturedCount > 0 ? rawBounds(node, frame, capturedCount) : null;
      if (raw) {
        const { base, activity, omitted, radii, data } = raw;
        for (let ball = 0; ball < capturedCount; ball++) {
          if (ball >= base && activity[ball - base] <= 0) continue;
          if (omitted[ball] !== 0) continue;
          const radius = radii[ball], at = ball * 10, x = data.getInt16(at, true), y = data.getInt16(at + 2, true);
          left = Math.min(left, x - radius);
          right = Math.max(right, x + radius);
          top = Math.min(top, y - radius);
          bottom = Math.max(bottom, y + radius);
          const z = data.getInt16(at + 4, true);
          near = Math.min(near, z - radius); far = Math.max(far, z + radius);
        }
      } else if (capturedCount > 0) {
        const activityBase = integer(node.field150, "captured activity base");
        for (let ball = 0; ball < capturedCount; ball++) {
          if (ball >= integer(node.field150, "live base count") &&
              integer(item(node.field9cc, ball - activityBase, "added activity"), "added activity") <= 0) continue;
          const own = object(node.field184, "own parameters");
          if (integer(item(own.field35cc, ball, "omission bytes"), "omission byte", 0, 255) !== 0) continue;
          const header = object(frame.field544, "field544");
          const radius = integer(item(frame.field144, ball, "radii"), "signed-short radius", -32768, 32767);
          const point = item(header.points, ball, "points");
          left = Math.min(left, coordinate(point, 0) - radius);
          right = Math.max(right, coordinate(point, 0) + radius);
          top = Math.min(top, coordinate(point, 1) - radius);
          bottom = Math.max(bottom, coordinate(point, 1) + radius);
          const z = coordinate(point, 2);
          near = Math.min(near, z - radius); far = Math.max(far, z + radius);
        }
      }
      left -= 5; top -= 5; right += 5; bottom += 5;
      frame.field114 = left; frame.field118 = top; frame.field11c = right; frame.field120 = bottom;
      state.field108 = top; state.field10c = right; state.field104 = left; state.field110 = bottom;
      frame.field0 = short(left); frame.field2 = short(top); frame.field4 = short(near);
      frame.field6 = short(right); frame.field8 = short(bottom); frame.fielda = short(far);
      frame.field128 = far; state.field118 = far; frame.field128 = far;
      frame.field124 = near; state.field114 = near; frame.field124 = near;
      const span = (far - near) | 0;
      frame.field12c = span; state.field11c = span; frame.field12c = span;
      return frame;
    },
  };
}
