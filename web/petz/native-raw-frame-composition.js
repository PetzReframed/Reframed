import { createNativeRawFrameStorage, nativeRawFrameStorageData } from "./native-raw-frame-storage.js";
import { normalizePetzAngle } from "./motion.js";
import { nativeRuntimeMemoryFor } from "../shared/native-runtime-memory.js";
import { nativeBallzAccessorsIntact } from "./native-ballz-storage.js";
import { nativeAngleTrig, rotateRawOffset } from "../shared/texture-orientation.js";
import { nativeWasmKernels } from "./native-wasm-kernels.js";

// Original Petz 5.exe: 8679424 bytes, SHA256
// 908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab.
// GenerateBlendFrame 455520..455919 (1017 bytes), body SHA256
// 41b1ea1025bda1fb43c985c5b600cf422b5961baabb4e78ceb4f223c187502d0.
// GenerateDiffFrame 455920..456070 (1872 bytes), body SHA256
// f8334974376b782f5829d3697dab224c5a5849cca7707d939d1a71e44371e569.
// Read-only x86 pins: 455573=f3a5; 455593=f3a5; 45559a=f3a4;
// 4555e4=e8e7d2ffff; 455637=8b10; 455648=668b4008;
// 4558cf=c20800; 455916=c20800; 455942=e839380c00;
// 455955=e836c60200; 455b00=837c817410; 455bfd=e86e040000;
// 455d58=e813030000; 455e1c=890a; 455ed4=668974500e;
// 456021=c21000; 45606d=c21000.
// The decompiler's DispatchGoals at 519180 is RET 8 (c20800), NOT a goal
// dispatch; 481f90..481fa1 clears 512 DWORDs (481f9b=f3ab).
//
// getRawFrameNode(actor,key) returns the LIVE XBallz receiver:
// field150 signed ball count; field7b34 mutable, preallocated raw scratch;
// diff also uses DIRECT field184, not fieldc.field184: field74 signed ball
// types, field89e byte special-ball gate, field880 pivot, field884/888 ends.
// Raw frames have signed-short field0/2/4/6/8/a, unsigned-short fieldc,
// points:[[i16 x,y,z]], rotations:[[i8 x,y,z]], trailingBytes:[u8],
// sizeChangeCount:i16 and sizeChanges:[{ball:i16,delta:i16}]. Capacity past
// sizeChangeCount stays live; clearing the count never truncates the trailer.
// Blend state uses signed field0/8c frames, field90 weight (NOT clamped),
// field94/98/9c offsets. Live state reads may differ at acquire/alignment/release.
//
// Synchronous actor-first callbacks (world is `this`):
// acquireRawFrame(actor,key,frame) returns a live raw pointer.
// getRawFrameAlignment(actor,key,from,to) owns CheckAlignment (4528d0).
// releaseRawFrame(actor,key,frame) owns EACH complete outer release traversal,
// including root inline header-lock/group-unlock/header-unlock versus delegated
// ReleaseRawFramePtr, live owner selection, and native missing-frame error 24.
// No finally/rollback: failed acquisition/alignment/release retains mutations
// and earlier leases. Return rereads field7b34 AFTER both releases.
// Object identity represents pointer aliasing, including base===scratch.
// Packed MOVSD/MOVSW capture order is retained; arbitrary byte-offset overlapping
// pointers, invalid native memory and observation getter reentrancy are not an
// emulated address space. Such invalid records fail, without invented XApex codes.
// Adapters contain only a byte view and layout; actor/world factories share them.
// Every lookup still validates the allocation lifetime and current ball count.
//
// Raw paths: when the frames involved are raw frame storages built by
// createNativeRawFrameStorage over byte ranges disjoint from each other and
// from the receiver, the base copy, the per-ball difference loop and the size
// change output loop read and write their bytes directly, in the checked
// order, with the receiver's ball count and scratch frame read once. Any
// failed validation runs the checked code, which fails exactly as before.
const scratchViews = new WeakMap();
// A synchronous composition takes exclusive ownership until its last size read.
// A callback can enter a second composition while the outer table is in use.
let spareSizeDeltas = null;
const pointViewPrototype = DataView.prototype;
const pointBuffer = Object.getOwnPropertyDescriptor(pointViewPrototype, "buffer").get;
const pointOffset = Object.getOwnPropertyDescriptor(pointViewPrototype, "byteOffset").get;
const pointLength = Object.getOwnPropertyDescriptor(pointViewPrototype, "byteLength").get;
const bufferResizable = Object.getOwnPropertyDescriptor(ArrayBuffer.prototype, "resizable")?.get;
const bufferLength = Object.getOwnPropertyDescriptor(ArrayBuffer.prototype, "byteLength").get;
const readShort = pointViewPrototype.getInt16, writeShort = pointViewPrototype.setInt16, readByte = pointViewPrototype.getInt8;
const readPair = pointViewPrototype.getInt32, writePair = pointViewPrototype.setInt32;
function privatePointView(view, required) {
  if (!ArrayBuffer.isView(view) || Object.getPrototypeOf(view) !== pointViewPrototype ||
      Object.hasOwn(view, "getInt16") || Object.hasOwn(view, "setInt16") || Object.hasOwn(view, "getInt8")) return false;
  const buffer = pointBuffer.call(view);
  return buffer instanceof ArrayBuffer && !(bufferResizable && bufferResizable.call(buffer)) &&
    bufferLength.call(buffer) > 0 && pointLength.call(view) >= required;
}
// The raw difference loop rotates on scalars: rotateRawOffset's arithmetic on the
// same table values (nativeAngleTrig of each angle -128..128, which the
// primitive's own table holds). Its argument checks always pass there: the
// differences of two signed shorts and three signed rotation bytes.
const COS = new Float64Array(257), SIN = new Float64Array(257);
for (let angle = -128; angle <= 128; angle++) { const [c, s] = nativeAngleTrig(angle); COS[angle + 128] = c; SIN[angle + 128] = s; }
const RAW_NODE = ["field150", "field7b34"];
const canonical = node => node instanceof Uint8Array && nativeBallzAccessorsIntact(node, RAW_NODE);
const disjoint = (a, b) => a.buffer !== b.buffer || a.byteOffset + a.byteLength <= b.byteOffset ||
  b.byteOffset + b.byteLength <= a.byteOffset;
export function createNativeRawFrameComposition(actor, world, { wasm = nativeWasmKernels } = {}) {
  const fail = message => { throw new Error(`Native raw frame composition ${message}.`); };
  const integer = (value, name, low = -0x80000000, high = 0x7fffffff) => {
    if (!Number.isInteger(value) || value < low || value > high) fail(`requires ${name}`);
    return value;
  };
  const object = (value, name) => {
    if (!value || typeof value !== "object" || Array.isArray(value)) fail(`requires ${name}`);
    return value;
  };
  const call = (name, ...args) => {
    if (typeof world?.[name] !== "function") fail(`requires ${name}`);
    const result = world[name](actor, ...args);
    if (result && typeof result.then === "function") fail(`requires synchronous ${name}`);
    return result;
  };
  const short = value => (value << 16) >> 16;
  const i16 = value => integer(value, "signed-short value", -32768, 32767);
  const item = (array, index, name) => {
    if (!array || !Number.isInteger(array.length) || index < 0 || index >= array.length) {
      fail(`requires ${name}[${index}]`);
    }
    const value = array[index];
    if (value === undefined) fail(`requires ${name}[${index}]`);
    return value;
  };
  const row = (frame, field, ball) => item(frame[field], ball, field);
  const coordinate = (frame, ball, axis) => i16(item(row(frame, "points", ball), axis, "point"));
  const count = node => integer(node.field150, "field150", 0, 512);
  const scratch = node => {
    const pointer = object(node.field7b34, "field7b34 scratch");
    const memory = nativeRuntimeMemoryFor(pointer);
    if (!(pointer instanceof Uint8Array) || !memory) return pointer;
    memory.bytes(pointer); // Validate lifetime without replacing the native pointer cell.
    const balls = count(node), cached = scratchViews.get(pointer);
    if (cached?.balls === balls) return cached.frame;
    const frame = createNativeRawFrameStorage(pointer, balls);
    scratchViews.set(pointer, {balls,frame});
    return frame;
  };
  const definition = node => object(node.field184, "direct field184");
  const index = value => integer(value, "512-slot size index", 0, 511);
  const gate = values => integer(values.field89e, "field89e byte", 0, 255) !== 0;
  const trailerCount = frame => i16(frame.sizeChangeCount);
  const receiver = nodeKey => {
    if (!(typeof nodeKey === "string" && nodeKey.length) && !nativeRuntimeMemoryFor(nodeKey)) fail("requires node key");
    return object(call("getRawFrameNode", nodeKey), "node");
  };
  const headers = ["field0", "field2", "field4", "field6", "field8", "fielda", "fieldc"];
  // A packed read captures a whole MOVSD before any component of its store.
  function slot(frame, offset) {
    if (offset < 14) return [frame, headers[offset / 2], 2, offset === 12 ? 0 : -32768,
      offset === 12 ? 65535 : 32767];
    const ball = Math.floor((offset - 14) / 10), at = (offset - 14) % 10;
    if (at < 6) return [row(frame, "points", ball), at / 2, 2, -32768, 32767];
    if (at < 9) return [row(frame, "rotations", ball), at - 6, 1, -128, 127];
    return [frame.trailingBytes, ball, 1, 0, 255];
  }
  function readPacked(frame, offset, bytes) {
    const values = [];
    for (let consumed = 0; consumed < bytes;) {
      const [array, key, width, low, high] = slot(frame, offset + consumed);
      if (!array) fail("requires packed frame storage");
      values.push(integer(array[key], "packed frame component", low, high));
      consumed += width;
    }
    return values;
  }
  function writePacked(frame, offset, bytes, values) {
    let part = 0;
    for (let consumed = 0; consumed < bytes;) {
      const [array, key, width] = slot(frame, offset + consumed);
      if (!array) fail("requires packed scratch storage");
      array[key] = values[part++];
      consumed += width;
    }
  }
  // The special size correction needs only two balls of each cached frame.
  // Both indices have already passed index(). Keep the row path for bad bounds.
  function pivotCoordinate(frame, ball, axis) {
    const raw = nativeRawFrameStorageData(frame);
    if (raw && ball < raw.ballCount) return i16(raw.data.getInt16(14 + ball * 10 + axis * 2, true));
    return coordinate(frame, ball, axis);
  }
  function copyBlock(from, to, offset, bytes, targetOffset = offset) {
    writePacked(to, targetOffset, bytes, readPacked(from, offset, bytes));
  }
  function copyPivot(base, target, pivot, ball) {
    const start = 14 + pivot * 10, destination = 14 + ball * 10;
    const src = nativeRawFrameStorageData(base), dst = nativeRawFrameStorageData(target);
    if (!src || !dst || pivot >= src.ballCount || ball >= dst.ballCount) {
      copyBlock(base, target, start, 4, destination);
      copyBlock(base, target, start + 4, 4, destination + 4);
      copyBlock(base, target, start + 8, 2, destination + 8);
      return;
    }
    // Source and scratch can overlap. Capture each 4, 4, 2 byte group
    // just before writing it, preserving the signed component reads.
    const a = src.data, b = dst.data;
    const x = integer(a.getInt16(start, true), "packed frame component", -32768, 32767);
    const y = integer(a.getInt16(start + 2, true), "packed frame component", -32768, 32767);
    b.setInt16(destination, x, true);
    b.setInt16(destination + 2, y, true);
    const z = integer(a.getInt16(start + 4, true), "packed frame component", -32768, 32767);
    const roll = integer(a.getInt8(start + 6, true), "packed frame component", -128, 127);
    const heading = integer(a.getInt8(start + 7, true), "packed frame component", -128, 127);
    b.setInt16(destination + 4, z, true);
    b.setInt8(destination + 6, roll, true);
    b.setInt8(destination + 7, heading, true);
    const pitch = integer(a.getInt8(start + 8, true), "packed frame component", -128, 127);
    const tail = integer(a.getUint8(start + 9, true), "packed frame component", 0, 255);
    b.setInt8(destination + 8, pitch, true);
    b.setUint8(destination + 9, tail, true);
  }
  // The base copy is one forward copy of [0, 14 + 10 * count) when both
  // frames are raw storages holding count balls in disjoint bytes.
  function rawCopy(node, base, target) {
    try {
      const from = nativeRawFrameStorageData(base), to = nativeRawFrameStorageData(target), balls = node.field150;
      if (!from || !to || !canonical(node) || !Number.isInteger(balls) || balls < 1 || balls > 512 ||
          balls > from.ballCount || balls > to.ballCount || !disjoint(from.bytes, to.bytes) || !disjoint(to.bytes, node)) return false;
      to.bytes.set(from.bytes.subarray(0, 14 + balls * 10));
      return true;
    } catch {
      return false;
    }
  }
  function copyBase(node, base) {
    let target = scratch(node);
    if (target === base || (target.bytes && base.bytes &&
        target.bytes.buffer === base.bytes.buffer && target.bytes.byteOffset === base.bytes.byteOffset)) return;
    if (rawCopy(node, base, target)) {
      scratch(node).sizeChangeCount = 0;
      return;
    }
    for (let offset = 0; offset < 24; offset += 4) copyBlock(base, target, offset, 4);
    const bytes = count(node) * 10 - 10;
    if (bytes < 0) fail("cannot copy a zero-ball native unsigned extent");
    target = scratch(node);
    let offset = 24;
    for (; offset + 4 <= 24 + bytes; offset += 4) copyBlock(base, target, offset, 4);
    for (; offset < 24 + bytes; offset++) copyBlock(base, target, offset, 1);
    count(node);
    scratch(node).sizeChangeCount = 0;
  }
  function addPoint(frame, ball, delta) {
    for (let axis = 0; axis < 3; axis++) {
      const point = row(frame, "points", ball);
      point[axis] = short(i16(item(point, axis, "point")) + delta[axis]);
    }
  }
  function rotate(node, ball, delta) {
    const frame = scratch(node);
    const rotation = row(frame, "rotations", ball);
    // Native argument evaluation: bytes 6, 8, 7, passed as 7, 8, 6.
    const x = integer(item(rotation, 0, "rotation"), "rotation byte", -128, 127);
    const z = integer(item(rotation, 2, "rotation"), "rotation byte", -128, 127);
    const y = integer(item(rotation, 1, "rotation"), "rotation byte", -128, 127);
    return rotateRawOffset(delta, [x, y, z]);
  }
  // The difference loop reads from/to points and writes scratch points; the
  // scratch frame and ball count are those of the checked loop's first test.
  function rawDifference(node, from, to) {
    try {
      const balls = count(node), frame = scratch(node);
      const source = nativeRawFrameStorageData(from), target = nativeRawFrameStorageData(to), output = nativeRawFrameStorageData(frame);
      if (!source || !target || !output || !canonical(node) || balls > source.ballCount ||
          balls > target.ballCount || balls > output.ballCount) return null;
      for (const bytes of [source.bytes, target.bytes, node]) if (!disjoint(output.bytes, bytes)) return null;
      return { balls, source: source.data, target: target.data, output: output.data };
    } catch {
      return null;
    }
  }
  function generateDiffFrame(nodeKey, baseFrame, fromFrame, toFrame, flag) {
    const node = receiver(nodeKey);
    let baseSizes, diffSizes, firstChanged = 512, lastChanged = -1;
    const from = object(call("acquireRawFrame", nodeKey, integer(fromFrame, "from frame")), "from frame");
    const to = object(call("acquireRawFrame", nodeKey, integer(toFrame, "to frame")), "to frame");
    copyBase(node, baseFrame);
    count(node);
    const baseCount = trailerCount(baseFrame), fromCount = trailerCount(from), toCount = trailerCount(to);
    let sizes = null;
    if (baseCount > 0 || fromCount > 0 || toCount > 0) {
      sizes = spareSizeDeltas ?? new Int32Array(512);
      spareSizeDeltas = null;
    }
    const baseChanges = baseCount > 0 ? baseFrame.sizeChanges : null;
    for (const [raw, length, sign] of [[from, fromCount, -1], [to, toCount, 1]]) {
      const changes = length > 0 ? raw.sizeChanges : null;
      for (let i = 0; i < length; i++) {
        const change = object(item(changes, i, "sizeChanges"), "size change");
        const ball = index(i16(change.ball));
        firstChanged = Math.min(firstChanged, ball); lastChanged = Math.max(lastChanged, ball);
        sizes[ball] = (sizes[ball] + sign * i16(change.delta)) | 0;
      }
    }
    let values = definition(node);
    if (gate(values)) {
      for (const field of ["field884", "field888"]) {
        const ball = index(values[field]);
        if (sizes) sizes[ball] = Math.max(0, sizes[ball]);
      }
      const first = index(values.field884), second = index(values.field888);
      diffSizes = new Map(); baseSizes = new Map();
      diffSizes.set(first, sizes ? sizes[first] : 0); diffSizes.set(second, sizes ? sizes[second] : 0);
      baseSizes.set(first, 0); baseSizes.set(second, 0);
    }
    for (let i = 0; i < baseCount; i++) {
      const change = object(item(baseChanges, i, "base sizeChanges"), "base size change");
      const ball = index(i16(change.ball));
      firstChanged = Math.min(firstChanged, ball); lastChanged = Math.max(lastChanged, ball);
      if (integer(item(definition(node).field74, ball, "field74"), "ball type") === 16) {
        const amount = Math.max(0, i16(change.delta));
        (baseSizes ??= new Map()).set(ball, amount);
        sizes[ball] = Math.max(amount, sizes[ball]);
      } else {
        sizes[ball] = (sizes[ball] + i16(change.delta)) | 0;
      }
    }
    const raw = rawDifference(node, from, to);
    if (raw) {
      const { balls, source, target, output } = raw;
      const required = 14 + balls * 10;
      const packed = Object.getOwnPropertyDescriptor(pointViewPrototype, "getInt16")?.value === readShort &&
        Object.getOwnPropertyDescriptor(pointViewPrototype, "setInt16")?.value === writeShort &&
        Object.getOwnPropertyDescriptor(pointViewPrototype, "getInt8")?.value === readByte && privatePointView(source, required) &&
        privatePointView(target, required) && privatePointView(output, required);
      if (packed && balls >= 8 && wasm?.ready && typeof wasm.diffRawFramePoints === "function") {
        const span = balls * 10;
        wasm.diffRawFramePoints(
          new Uint8Array(pointBuffer.call(source), pointOffset.call(source) + 14, span),
          new Uint8Array(pointBuffer.call(target), pointOffset.call(target) + 14, span),
          new Uint8Array(pointBuffer.call(output), pointOffset.call(output) + 14, span),
          balls,
          flag ? 1 : 0,
        );
      } else for (let ball = 0; ball < balls; ball++) {
        const at = 14 + ball * 10;
        let x, y, z;
        if (packed) {
          const fromXY = readPair.call(source, at, true), toXY = readPair.call(target, at, true);
          x = (toXY << 16 >> 16) - (fromXY << 16 >> 16);
          y = (toXY >> 16) - (fromXY >> 16);
          z = target.getInt16(at + 4, true) - source.getInt16(at + 4, true);
        } else {
          const fx = source.getInt16(at, true), tx = target.getInt16(at, true);
          const ty = target.getInt16(at + 2, true), tz = target.getInt16(at + 4, true);
          const fy = source.getInt16(at + 2, true), fz = source.getInt16(at + 4, true);
          x = tx - fx; y = ty - fy; z = tz - fz;
        }
        if (x !== 0 || y !== 0 || z !== 0) {
          if (!flag) {
            // rotateRawOffset([x, y, z], [byte 6, byte 7, byte 8]): XZ by 7, XY by 8, YZ by 6.
            const r0 = output.getInt8(at + 6), r1 = output.getInt8(at + 7), r2 = output.getInt8(at + 8);
            let c, s, t;
            if (r1 !== 0) { c = COS[r1 + 128]; s = SIN[r1 + 128]; t = (c * x + s * z) >> 8; z = (c * z - s * x) >> 8; x = t; }
            if (r2 !== 0) { c = COS[r2 + 128]; s = SIN[r2 + 128]; t = (c * x + s * y) >> 8; y = (c * y - s * x) >> 8; x = t; }
            if (r0 !== 0) { c = COS[r0 + 128]; s = SIN[r0 + 128]; t = (c * y + s * z) >> 8; z = (c * z - s * y) >> 8; y = t; }
          }
          if (packed) {
            const xy = readPair.call(output, at, true);
            writePair.call(output, at, (((xy >> 16) + y) << 16) | ((xy + x) & 65535), true);
          } else {
            output.setInt16(at, short(output.getInt16(at, true) + x), true);
            output.setInt16(at + 2, short(output.getInt16(at + 2, true) + y), true);
          }
          output.setInt16(at + 4, short(output.getInt16(at + 4, true) + z), true);
        }
      }
    } else for (let ball = 0; ball < count(node); ball++) {
      const fx = coordinate(from, ball, 0), tx = coordinate(to, ball, 0);
      const ty = coordinate(to, ball, 1), tz = coordinate(to, ball, 2);
      const fy = coordinate(from, ball, 1), fz = coordinate(from, ball, 2);
      let delta = [tx - fx, ty - fy, tz - fz];
      if (delta.some(value => value !== 0)) {
        if (!flag) delta = rotate(node, ball, delta);
        addPoint(scratch(node), ball, delta);
      }
    }
    values = definition(node);
    function specialSize(ball) {
      const i = index(ball);
      return sizes ? sizes[i] : 0;
    }
    if (gate(values) && (specialSize(values.field884) > 0 || specialSize(values.field888) > 0)) {
      const pivot = index(values.field880);
      let ball = index(values.field884);
      while (true) {
        const original = [];
        for (let axis = 0; axis < 3; axis++) {
          const anchor = pivotCoordinate(baseFrame, pivot, axis);
          original.push(pivotCoordinate(baseFrame, ball, axis) - anchor);
        }
        const fx = pivotCoordinate(from, pivot, 0), tx = pivotCoordinate(to, ball, 0);
        const ty = pivotCoordinate(to, ball, 1), fy = pivotCoordinate(from, pivot, 1);
        const tz = pivotCoordinate(to, ball, 2), fz = pivotCoordinate(from, pivot, 2);
        let delta = [tx - fx, ty - fy, tz - fz];
        if (!flag) delta = rotate(node, pivot, delta);
        if (!baseSizes?.has(ball) || !diffSizes?.has(ball)) fail("cannot read uninitialized special size locals");
        const diff = diffSizes.get(ball), total = (baseSizes.get(ball) + diff) | 0;
        if (total > 0) {
          const weight = Math.trunc(Math.imul(diff, 100) / total) | 0;
          delta = delta.map((value, axis) =>
            (Math.trunc(Math.imul((value - original[axis]) | 0, weight) / 100) + original[axis]) | 0);
        }
        copyPivot(baseFrame, scratch(node), pivot, ball);
        addPoint(scratch(node), ball, delta);
        const next = index(definition(node).field888);
        if (ball === next) break;
        ball = next;
      }
    }
    const balls = count(node);
    const output = scratch(node);
    const outputRaw = nativeRawFrameStorageData(output);
    // The loop below writes only the scratch frame's size changes.
    const stable = outputRaw !== null && canonical(node) && disjoint(outputRaw.bytes, node);
    let outputCount = 0;
    // Untouched trailer indices are zero. Only a live count accessor requires
    // the full loop and its original observations.
    const end = Math.min(balls, lastChanged + 1);
    for (let ball = stable ? firstChanged : 0; ball < (stable ? end : count(node)); ball++) {
      if (sizes && sizes[ball] !== 0) {
        const changes = output.sizeChanges;
        if (!Array.isArray(changes)) fail("requires scratch sizeChanges storage");
        const change = changes[outputCount] ?? (changes[outputCount] = {});
        change.ball = short(ball);
        change.delta = short(sizes[ball]);
        outputCount++;
      }
    }
    if (sizes) {
      // The special-ball clamp leaves untouched zero cells at zero. Only
      // trailer indices can have acquired a nonzero delta.
      sizes.fill(0, firstChanged, lastChanged + 1);
      spareSizeDeltas = sizes;
    }
    count(node);
    scratch(node).sizeChangeCount = short(outputCount);
    call("releaseRawFrame", nodeKey, fromFrame);
    call("releaseRawFrame", nodeKey, toFrame);
    return scratch(node);
  }
  function generateBlendFrame(nodeKey, baseFrame, state) {
    const node = receiver(nodeKey);
    const firstFrame = integer(state.field0, "state field0");
    const weight = integer(state.field90, "state field90"), otherWeight = (100 - weight) | 0;
    const from = object(call("acquireRawFrame", nodeKey, firstFrame), "from frame");
    const to = object(call("acquireRawFrame", nodeKey, integer(state.field8c, "state field8c")), "to frame");
    copyBase(node, baseFrame);
    const xOffset = integer(state.field94, "state field94");
    const alignmentTo = integer(state.field8c, "state field8c");
    const yOffset = integer(state.field98, "state field98");
    const alignmentFrom = integer(state.field0, "state field0");
    const zOffset = integer(state.field9c, "state field9c");
    const angle = normalizePetzAngle(integer(
      call("getRawFrameAlignment", nodeKey, alignmentFrom, alignmentTo), "alignment"));
    const offsets = [xOffset, yOffset, zOffset];
    function capturedPoint(frame, ball) {
      const start = 14 + ball * 10;
      const xy = readPacked(frame, start, 4), zr = readPacked(frame, start + 4, 4);
      readPacked(frame, start + 8, 2);
      return [xy[0], xy[1], zr[0]];
    }
    const raw = rawDifference(node, from, to);
    if (raw) {
      const { balls, source, target, output } = raw;
      const cos = COS[angle + 128], sin = SIN[angle + 128];
      const required = 14 + balls * 10;
      const packed = Object.getOwnPropertyDescriptor(pointViewPrototype, "getInt16")?.value === readShort &&
        Object.getOwnPropertyDescriptor(pointViewPrototype, "setInt16")?.value === writeShort &&
        privatePointView(source, required) && privatePointView(target, required) && privatePointView(output, required);
      if (packed && balls >= 8 && wasm?.ready && typeof wasm.blendRawFramePoints === "function") {
        const span = balls * 10;
        wasm.blendRawFramePoints(
          new Uint8Array(pointBuffer.call(source), pointOffset.call(source) + 14, span),
          new Uint8Array(pointBuffer.call(target), pointOffset.call(target) + 14, span),
          new Uint8Array(pointBuffer.call(output), pointOffset.call(output) + 14, span),
          balls,
          cos | 0,
          sin | 0,
          angle !== 0 ? 1 : 0,
          xOffset,
          yOffset,
          zOffset,
          weight,
          otherWeight,
        );
      } else for (let ball = 0; ball < balls; ball++) {
        const at = 14 + ball * 10;
        let x, y, z, firstX, firstY, firstZ;
        if (packed) {
          const xy = readPair.call(target, at, true);
          x = xy << 16 >> 16; y = xy >> 16; z = target.getInt16(at + 4, true);
          const firstXY = readPair.call(source, at, true);
          firstX = firstXY << 16 >> 16; firstY = firstXY >> 16; firstZ = source.getInt16(at + 4, true);
        } else {
          x = target.getInt16(at, true); y = target.getInt16(at + 2, true); z = target.getInt16(at + 4, true);
          firstX = source.getInt16(at, true); firstY = source.getInt16(at + 2, true); firstZ = source.getInt16(at + 4, true);
        }
        if (angle !== 0) {
          const rotatedZ = short((Math.imul(cos, z) - Math.imul(sin, x)) >> 8);
          x = short((Math.imul(sin, z) + Math.imul(cos, x)) >> 8);
          z = rotatedZ;
        }
        const sumX = (Math.imul((x + xOffset) | 0, otherWeight) + Math.imul(firstX, weight)) | 0;
        const outX = short(Math.trunc(sumX / 100));
        if (!packed) output.setInt16(at, outX, true);
        const sumY = (Math.imul((y + yOffset) | 0, otherWeight) + Math.imul(firstY, weight)) | 0;
        const outY = short(Math.trunc(sumY / 100));
        if (packed) writePair.call(output, at, (outY << 16) | (outX & 65535), true);
        else output.setInt16(at + 2, outY, true);
        const sumZ = (Math.imul((z + zOffset) | 0, otherWeight) + Math.imul(firstZ, weight)) | 0;
        output.setInt16(at + 4, short(Math.trunc(sumZ / 100)), true);
      }
    } else for (let ball = 0; ball < count(node); ball++) {
      const second = capturedPoint(to, ball), first = capturedPoint(from, ball);
      if (angle !== 0) {
        const [cos, sin] = nativeAngleTrig(angle), [x, , z] = second;
        second[2] = short((Math.imul(cos, z) - Math.imul(sin, x)) >> 8);
        second[0] = short((Math.imul(sin, z) + Math.imul(cos, x)) >> 8);
      }
      for (let axis = 0; axis < 3; axis++) {
        const sum = (Math.imul((second[axis] + offsets[axis]) | 0, otherWeight) +
          Math.imul(first[axis], weight)) | 0;
        row(scratch(node), "points", ball)[axis] = short(Math.trunc(sum / 100));
      }
    }
    count(node);
    scratch(node).sizeChangeCount = 0;
    call("releaseRawFrame", nodeKey, integer(state.field0, "state field0"));
    call("releaseRawFrame", nodeKey, integer(state.field8c, "state field8c"));
    return scratch(node);
  }
  return { generateDiffFrame, generateBlendFrame };
}
