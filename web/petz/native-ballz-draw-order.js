import { nativeBallFramePoints } from './native-ball-frame-construction.js';
import { allocateNativeAutomaticBytes, nativeByteDataView, nativeRuntimeMemoryFor, nativeRuntimeSpan } from '../shared/native-runtime-memory.js';
import { nativeBallzAccessorsIntact } from './native-ballz-storage.js';
// Original EXE 458310..458719: 450669bf1760d56ee0e6bdf802195215c1e391f627b9e56d20a6438dd528637a.
// Adjacent depth exchanges, shading hysteresis, then iris/feet constraints.
// The inverse map uses caller-supplied stack bytes, never zero-filled defaults.
const fail = name => { throw new Error(`Native Ballz draw order requires ${name}.`); };
const integer = value => Number.isInteger(value) ? value | 0 : fail('signed DWORD storage');
function depth(storage, index) {
  const memory = nativeRuntimeMemoryFor(storage), bytes = memory ? memory.bytes(storage) : storage?.bytes;
  if (bytes instanceof Uint8Array) {
    // The checked heap lookup still resolves each depth operand at its point
    // of use. Reuse only the byte view over an ordinary fixed allocation.
    const ordinary = memory && Object.getPrototypeOf(bytes) === Uint8Array.prototype &&
      !Object.hasOwn(bytes, 'buffer') && !Object.hasOwn(bytes, 'byteOffset') && !Object.hasOwn(bytes, 'byteLength') &&
      bytes.buffer instanceof ArrayBuffer && !bytes.buffer.resizable;
    const data = ordinary ? nativeByteDataView(bytes) : new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    return data.getInt16(index * 10 + 4, true);
  }
  return integer(storage?.points?.[index]?.[2]);
}
// Validated sources for the exchange and shading loops, which call nothing
// and write only the given Int32Array members. A native frame.field544 read there
// is the decorated BallFrameEx accessor over the same pointer word, and every
// depth() the same DWORD-free Int16 read of the same Cartesian bytes; neither
// changes while the loops write elsewhere. Validation only reads; any failure
// or exception keeps the checked loops, which then raise the same errors.
const overlaps = (array, bytes, start, end) => array.buffer === bytes.buffer
  && array.byteOffset < bytes.byteOffset + end && bytes.byteOffset + start < array.byteOffset + array.byteLength;
const int32Array = value => ArrayBuffer.isView(value) && Object.getPrototypeOf(value) === Int32Array.prototype;
const DEPTH_FIELD = ['field544'];
function independentDepthWrite(array, frame, points) {
  return int32Array(array) && (!frame || !overlaps(array, frame, 0x544, 0x548)) && !overlaps(array, points, 0, points.length);
}
function depthSource(frame, firstWrite, secondWrite) {
  try {
    // Presentation frames hold the points directly. No pointer word
    // can alias the writes, but the point bytes must still be disjoint.
    if (!nativeBallzAccessorsIntact(frame, DEPTH_FIELD)) {
      const points = nativeBallFramePoints(frame);
      if (!ArrayBuffer.isView(points)) return null;
      const span = nativeRuntimeSpan(points);
      if (!span || !span.direct()) return null;
      // A gameplay replica exposes just the captured points of its larger
      // scratch allocation. Keep that exact view for both bounds and depth
      // reads. The allocation-wide DataView could admit a missing point.
      if (span.bytes !== points && (Object.getPrototypeOf(points) !== Uint8Array.prototype ||
          Object.hasOwn(points, 'length') || Object.hasOwn(points, 'buffer') ||
          Object.hasOwn(points, 'byteOffset') || Object.hasOwn(points, 'byteLength') ||
          !(points.buffer instanceof ArrayBuffer) || points.buffer.resizable)) return null;
      if (!independentDepthWrite(firstWrite, null, points) ||
          (secondWrite !== undefined && !independentDepthWrite(secondWrite, null, points))) return null;
      return span.bytes === points ? span.data : nativeByteDataView(points);
    }
    const frameSpan = nativeRuntimeSpan(frame);
    if (!frameSpan || frameSpan.bytes !== frame || !frameSpan.direct()) return null;
    const points = frameSpan.memory.readPointer(frame, 0x544), span = nativeRuntimeSpan(points);
    if (!span || span.bytes !== points || !span.direct()) return null;
    if (!independentDepthWrite(firstWrite, frame, points) ||
        (secondWrite !== undefined && !independentDepthWrite(secondWrite, frame, points))) return null;
    return span.data;
  } catch { return null; }
}
const SHADING_FIELDS = ['field150', 'field9cc', 'fieldaa20', 'fielda220'];
const BASE_COUNT_FIELD = ['field150'];
function disabledShadingStart(ballz, total) {
  if (total <= 1 || !nativeBallzAccessorsIntact(ballz, BASE_COUNT_FIELD)) return 0;
  const span = nativeRuntimeSpan(ballz);
  if (!span || span.bytes !== ballz || !span.direct() || !(span.data.buffer instanceof ArrayBuffer)) return 0;
  // With shading disabled, the base-ball iterations only read this count.
  // Extra balls can still invoke a delegated active-cell accessor.
  return Math.min(total, Math.max(0, integer(ballz.field150)));
}
function shadingSource(ballz, frame) {
  try {
    if (!nativeBallzAccessorsIntact(ballz, SHADING_FIELDS)) return null;
    const span = nativeRuntimeSpan(ballz);
    if (!span || span.bytes !== ballz || !span.direct()) return null;
    const base = ballz.field150, active = ballz.field9cc, previous = ballz.fieldaa20, shade = ballz.fielda220;
    if (!int32Array(active) || !int32Array(previous) || !int32Array(shade)) return null;
    // The +150 DWORD and the read-only +9cc cells stay outside the written members.
    if (overlaps(previous, ballz, 0x150, 0x154) || overlaps(previous, active, 0, active.byteLength) ||
        overlaps(shade, ballz, 0x150, 0x154) || overlaps(shade, active, 0, active.byteLength)) return null;
    const depths = depthSource(frame, previous, shade);
    return depths && { base, active, previous, shade, depths };
  } catch { return null; }
}
function round(value) {
  // 45b320..45b395; its _ftol boundary is explicit outside signed conversion range.
  if (Number.isNaN(value)) fail('finite native shading conversion');
  const truncated = Math.trunc(value);
  if (truncated < -2147483648 || truncated > 2147483647 || !Number.isFinite(value)) fail('representable native shading conversion');
  return (truncated + (value > 0 && value - truncated >= .5 ? 1 : value < 0 && truncated - value >= .5 ? -1 : 0)) | 0;
}
function inverseScratch(bytes, privateStack) {
  const data = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let first = bytes.length, end = 0;
  const get = i => data.getInt32(0x28 + i * 4, true);
  const set = privateStack ? (i, n) => {
    const at = 0x28 + i * 4;
    data.setInt32(at, n, true);
    if (at < first) first = at;
    if (at >= end) end = at + 4;
  } : (i, n) => data.setInt32(0x28 + i * 4, n, true);
  function clear() {
    if (end > first) bytes.fill(0, first, end);
    first = bytes.length; end = 0;
  }
  const xorSwap = (a, b) => { set(a, get(a) ^ get(b)); set(b, get(b) ^ get(a)); set(a, get(a) ^ get(b)); };
  return { bytes, get, set, clear, xorSwap, feet: null };
}

export function createNativeBallzDrawOrder(world) {
  let spareInverse = null;
  function sort(ballz, frame, tolerance) {
    tolerance = integer(tolerance);
    const total = (integer(ballz.field10c0) + integer(ballz.field150)) | 0, denominator = integer(frame.field12c);
    let model = ballz.field184, enabled = false, midpoint = -1;
    const first = integer(model.field878);
    if (first >= 0) {
      const second = integer(model.field894);
      if (second >= 0 && denominator !== 0) {
        const points = frame.field544; enabled = true;
        midpoint = Math.trunc((depth(points, second) + depth(points, first)) / 2);
      }
    }
    const order = ballz.field9a20;
    let swapped;
    const depths = total - 1 > 0 ? depthSource(frame, order) : null;
    const privateDepths = depths && depths.buffer instanceof ArrayBuffer && order.buffer instanceof ArrayBuffer;
    if (depths) for (let start = 0, end = total - 1; start < end;) {
      let firstExchange = -1, lastExchange = -1;
      let currentDepth;
      for (let i = start; i < end; i++) {
        const next = integer(order[i + 1]), current = integer(order[i]);
        const nextDepth = depths.getInt16(next * 10 + 4, true);
        if (i === start || !privateDepths) currentDepth = depths.getInt16(current * 10 + 4, true);
        // On exchange the current ball moves right into the following pair.
        // Otherwise the next ball takes that spot. Shared bytes need a fresh read.
        if ((nextDepth - currentDepth | 0) > tolerance) {
          if (lastExchange < 0) firstExchange = i;
          order[i + 1] = current; order[i] = next; lastExchange = i;
        } else currentDepth = nextDepth;
      }
      if (lastExchange < 0) break;
      // Before the first exchange both operands of each earlier comparison
      // stayed in place. Its preceding pair can now change, at any tolerance.
      if (privateDepths) start = Math.max(0, firstExchange - 1);
      // A dirty (zero-tolerance) pass bubbles the smallest depth right.
      // The suffix after its final exchange is already in descending order.
      if (privateDepths && tolerance === 0) end = lastExchange;
    }
    else do {
      swapped = false;
      for (let i = 0; i < total - 1; i++) {
        const next = integer(order[i + 1]), points = frame.field544, current = integer(order[i]);
        if ((depth(points, next) - depth(points, current) | 0) > tolerance) {
          order[i + 1] = current; order[i] = next; swapped = true;
        }
      }
    } while (swapped);
    const factor = integer(ballz.field184.field3230) * .02 + 2.2;
    const shading = enabled && total > 0 ? shadingSource(ballz, frame) : null;
    if (shading) {
      const { base, active, previous, shade, depths } = shading;
      for (let i = 0; i < total; i++) {
        if (i >= base && integer(active[i - base]) <= 0) continue;
        const current = (depths.getInt16(i * 10 + 4, true) - midpoint) | 0;
        let difference = (current - integer(previous[i])) | 0;
        if (difference < 0) difference = -difference | 0;
        if (difference <= 10) continue;
        const value = round(Math.imul(current, 6) * factor / denominator);
        shade[i] = value;
        if (value > 6) shade[i] = 6;
        if (shade[i] < -6) shade[i] = -6;
        previous[i] = current;
      }
    } else for (let i = enabled ? 0 : disabledShadingStart(ballz, total); i < total; i++) {
      const base = integer(ballz.field150);
      if (i >= base && integer(ballz.field9cc[i - base]) <= 0) continue;
      if (!enabled) continue;
      const current = (depth(frame.field544, i) - midpoint) | 0;
      let difference = (current - integer(ballz.fieldaa20[i])) | 0;
      if (difference < 0) difference = -difference | 0;
      if (difference <= 10) continue;
      const value = round(Math.imul(current, 6) * factor / denominator);
      ballz.fielda220[i] = value;
      if (value > 6) ballz.fielda220[i] = 6;
      if (ballz.fielda220[i] < -6) ballz.fielda220[i] = -6;
      ballz.fieldaa20[i] = current;
    }
    model = ballz.field184;
    let head = integer(model.field874);
    if (head < 0 || integer(model.field8a0) < 0) return;
    let iris = integer(model.field8a4);
    if (iris < 0 || integer(model.field880) < 0) return;
    const allocate = world.getNativeBallzDrawOrderStackBytes;
    const privateStack = allocate === allocateNativeAutomaticBytes;
    let scratch = privateStack ? spareInverse : null, bytes;
    if (scratch) {
      bytes = scratch.bytes;
      spareInverse = null; // A nested sort needs independent scratch.
      scratch.clear(); // Unwritten entries still hold the original stack zeros.
    } else bytes = allocate == null ? undefined : Reflect.apply(allocate,world,[0x828]);
    if (!(bytes instanceof Uint8Array) || bytes.length < 0x828) fail('getNativeBallzDrawOrderStackBytes(0x828)');
    try {
      // Native array begins at esp+38 after four pushes: local allocation offset28.
      scratch ??= inverseScratch(bytes, privateStack);
      const {get, set, xorSwap} = scratch;
      for (let i = 0; i < total; i++) set(integer(order[i]), i);
      for (const key of ['field8a4', 'field8a0']) {
        let points;
        if (key === 'field8a0') { model = ballz.field184; points = frame.field544; iris = integer(model[key]); head = integer(model.field874); }
        else points = frame.field544;
        if (depth(points, iris) < depth(points, head) && get(iris) < get(head)) {
          order[get(iris)] = head;
          model = ballz.field184;
          head = integer(model.field874); iris = integer(model[key]); order[get(head)] = iris;
          model = ballz.field184; iris = integer(model[key]); head = integer(model.field874);
          xorSwap(iris, head);
        }
      }
      model = ballz.field184;
      if (!(integer(model.flag89e) & 255) || !(integer(model.flag89d) & 255)) return;
      let sequence;
      if (privateStack) {
        // The original reads all four fields before validating any of them.
        const first = model.field880, second = model.field88c, third = model.field884, fourth = model.field888;
        sequence = scratch.feet ??= new Array(4);
        sequence[0] = integer(first); sequence[1] = integer(second);
        sequence[2] = integer(third); sequence[3] = integer(fourth);
      } else sequence = [model.field880, model.field88c, model.field884, model.field888].map(integer);
      for (let pass = 0; pass < 4; pass++) for (let j = 0; j < pass; j++) {
        const second = sequence[j + 1], first = sequence[j], a = get(first), b = get(second);
        if (a > b) { order[a] = second; order[b] = first; xorSwap(first, second); }
      }
    } finally {
      if (privateStack) spareInverse = scratch;
    }
  }
  return Object.freeze({ sort });
}

