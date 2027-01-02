import { nativeRawFrameOffsetReader, nativeRawFrameStorageData } from "./native-raw-frame-storage.js";
import { nativeBallzAccessorsIntact } from "./native-ballz-storage.js";
import { nativeHeapRecordHasDirectFields } from "./native-actor-storage.js";
import { nativeRuntimeKnownPointer, nativeRuntimeSpan } from "../shared/native-runtime-memory.js";
// Original Petz 5.exe SHA256:
// 908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab.
// PeFile/Capstone read-only verification, whole bodies including RET:
// CatzExtendFace 45dc00..45dec3 (707):
// c3e8d43498e77ce720f1c1aaaf42c3de576d330c2326188f728550473d93f174
// DogzExtendFace 462920..462b9b (635):
// 1384b2b571ef90e7eac9cb18c18211c3a23081ec5283b2df0beefbecb5b00a79
// CatzEnlargeHead 45ded0..45e068 (408):
// 36d1241b4a5ade046d13a9fedcd77e28b390ab36d38a9cd7f465dc90b73b4dfa
// DogzEnlargeHead 462ba0..462d38 (408):
// 5ed579d4f0d3b902d45f7f458136b2829c2012f5d28f239f6651a0a1e9138b1a
// Add-point helper 45e7a0..45e7c9 (41):
// 12b487d85d3a98eec99c4ccf6aedd5b8932ea620f9b6478c65bdbf3de76c24d7
// Pins: 45dc70=662bbe80010000; 45dcd3=d9fa; 45dcf0=f7f9;
// 45dd1a=6601be80010000; 462990=662bbe34020000;
// 45de7b=6a41; 45de88=6a41; 462b53=6a41; 462b60=6a41;
// 45def9=2b9af0180100; 45df78=8a14c59caa5a00;
// 45df9d=0fafd3; 45dfa2=c1fa05; 45dfae=6689540e0e;
// 45e01b=8b9550010000; 45e7b5=660110; 45e7c4=66014804.
//
// Synchronous actor-first world methods, retaining world as receiver:
// getRawFrameNode(actor,key), getRawModificationHeader(actor,node.field164),
// lockRawFrameMemory(actor,groupKey,false,false),
// getRawFramePointer(actor,groupHeader,unsignedOffset),
// unlockRawFrameMemory(actor,groupKey). Header fieldae is signed-short cumulative
// ends, field496 live group keys, fieldc66 live DWORD offsets. The offset array
// pointer is captured after locking; unlock rereads the captured header's key.
// Frame points are live signed-short XYZ arrays; rotations/metadata are untouched.
// Head additionally reads node.field150 (live signed count), node.fieldc.field184
// params.field118f0 (captured signed balance) and params.field74 (live area array).
// Areas outside 0..20 and negative memory indices are unsupported, not clamped.
// No preview pipeline, caller-level zero/default skips, root lock, or finally.
// Failures retain earlier writes and outstanding locks. Private preview vector
// primitives cannot be imported; integer arithmetic here follows the x86 body.
// Short squares/sum are exact in binary64; sqrt then truncation agrees with
// FSQRT/ftol for this bounded integer domain (not general x87 emulation).

// DAT_005aaa98, 21 records of 8 bytes; flags at record+4 (005aaa9c).
// SHA256 of 168 original bytes:
// 5f7e15a0fa9097a974fb7aa29577af3503a50b2bf8c6af86e014f1e1aed64aa6.
const HEAD_FLAGS = [0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 1, 1, 0, 1, 1, 1, 1, 1, 0, 1];
const FACE = {
  cat: { from: 29, to: 37, targets: [37, 40, 7, 31, 30, 55, 56, 4, 5, 57, 58, 59, 60, 61, 62, 65, 65] },
  dog: { from: 53, to: 55, targets: [55, 56, 51, 39, 15, 63, 64, 17, 41, 65, 65] },
};
FACE.horse = FACE.cat;

// A frame built by createNativeRawFrameStorage, for in-range balls:
// points[ball][axis] is the Int16 at 14 + ball * 10 + axis * 2, which the
// ball's alias row would read and write; reached directly, no alias row is
// built. Other frames and indexes keep the checked path and its failures.
const rawPoints = (frame, a, b = a) => {
  const data = nativeRawFrameStorageData(frame);
  return data !== null && Number.isInteger(a) && a >= 0 && a < data.ballCount && Number.isInteger(b) && b >= 0 && b < data.ballCount ? data.data : null;
};
const at = (ball, axis) => 14 + ball * 10 + axis * 2;

// The main Ballz node owns its parameters. After each frame callback, its
// count and pointers stay fixed only if point writes cannot reach the node
// and neither the heap nor the points can call back into the modifier.
const HEAD_NODE = ["field150", "fieldc", "field184"], HEAD_PARAMS = ["field118f0"];
const headMethods = ["getInt16", "setInt16", "getInt32", "getUint32"].map(name => [name, DataView.prototype[name]]);
function fixedView(view, type) {
  return ArrayBuffer.isView(view) && Object.getPrototypeOf(view) === type.prototype &&
    !Object.hasOwn(view, "buffer") && view.buffer instanceof ArrayBuffer && !view.buffer.resizable;
}
function packedHead(node, frame, anchor) {
  const raw = nativeRawFrameStorageData(frame);
  if (!raw || !nativeBallzAccessorsIntact(node, HEAD_NODE) || !fixedView(node, Uint8Array)) return null;
  for (const [name, original] of headMethods) {
    if (Object.getOwnPropertyDescriptor(DataView.prototype, name)?.value !== original) return null;
  }
  const data = Object.getOwnPropertyDescriptor(raw, "data")?.value;
  const balls = Object.getOwnPropertyDescriptor(raw, "ballCount")?.value;
  if (!Number.isInteger(balls) || anchor >= balls || !fixedView(data, DataView) ||
      Object.hasOwn(data, "getInt16") || Object.hasOwn(data, "setInt16") || data.buffer === node.buffer) return null;
  const span = nativeRuntimeSpan(node);
  if (!span || span.bytes !== node || span.length < 0x188 || Object.hasOwn(node, "byteOffset") || (node.byteOffset & 3) ||
      Object.hasOwn(span.data, "getUint32") || Object.hasOwn(span.data, "getInt32")) return null;
  const count = node.field150;
  if (!Number.isInteger(count) || count <= 0 || count > balls) return null;
  // An unresolved pointer can call the host on every ball. Leave both
  // lookups to the checked loop unless their tokens are already bound.
  if (nativeRuntimeKnownPointer(span.memory, span.data.getUint32(0xc, true)) !== node) return null;
  const params = nativeRuntimeKnownPointer(span.memory, span.data.getUint32(0x184, true));
  if (!nativeHeapRecordHasDirectFields(params, HEAD_PARAMS, true)) return null;
  const areas = Object.getOwnPropertyDescriptor(params, "field74")?.value;
  if (!fixedView(areas, Int32Array) || Object.hasOwn(areas, "length") || areas.length < count) return null;
  return { count, areas, data };
}

export function createNativeRawFaceHead(actor, world) {
  const fail = message => { throw new Error(`Native raw face/head ${message}.`); };
  const integer = (value, name, low = -0x80000000, high = 0x7fffffff) => {
    if (!Number.isInteger(value) || value < low || value > high) fail(`requires ${name}`);
    return value;
  };
  const object = (value, name) => {
    if (!value || typeof value !== "object" || Array.isArray(value)) fail(`requires ${name}`);
    return value;
  };
  const observed = (value, name) => {
    if (value === undefined) fail(`requires ${name}`);
    return value;
  };
  const item = (array, index, name) => {
    if (index < 0) fail(`does not support negative ${name} index ${index}`);
    if ((!Array.isArray(array) && !ArrayBuffer.isView(array)) ||
        !Number.isInteger(array.length) || index >= array.length) fail(`requires ${name}[${index}]`);
    return observed(array[index], `${name}[${index}]`);
  };
  const call = (name, ...args) => {
    if (typeof world?.[name] !== "function") fail(`requires ${name}`);
    const result = world[name](actor, ...args);
    if (result && typeof result.then === "function") fail(`requires synchronous ${name}`);
    return result;
  };
  const short = value => (value << 16) >> 16;
  const coordinate = (point, axis) =>
    integer(item(point, axis, "point"), "signed-short coordinate", -32768, 32767);
  const params = owner => object(owner.field184, "field184 params");
  const owner = node => object(node.fieldc, "node.fieldc");

  function modify(nodeKey, group, species, amount, head) {
    if (species !== "cat" && species !== "dog") fail("requires cat/dog species");
    const node = object(call("getRawFrameNode", nodeKey), "node");
    // Head loads fieldc, field164, field184, memory+4, then field118f0.
    const receiver = head ? owner(node) : null;
    const memoryKey = observed(node.field164, "field164");
    const initialParams = head ? params(receiver) : null;
    const header = object(call("getRawModificationHeader", memoryKey), "modification header");
    let factor = head ? (integer(amount, "percent") - integer(initialParams.field118f0, "field118f0")) | 0 : 0;
    integer(group, "signed group");
    let start = 0;
    let count = integer(item(header.fieldae, group, "fieldae"), "signed group end", -32768, 32767);
    if (group !== 0) {
      start = integer(item(header.fieldae, group - 1, "fieldae"), "signed group start", -32768, 32767);
      count -= start;
    }
    const locked = call("lockRawFrameMemory", item(header.field496, group, "field496"), false, false);
    if (count > 0) {
      const offsetAt = nativeRawFrameOffsetReader(header, item);
      if (!head) factor = (-integer(amount, "amount")) | 0;
      for (let index = start; count > 0; index++, count--) {
        const offset = integer(offsetAt(index), "unsigned frame offset", 0, 0xffffffff);
        const frame = call("getRawFramePointer", locked, offset);
        if (head) {
          const anchor = species === "cat" ? 24 : 52, packed = packedHead(node, frame, anchor);
          let ball = 0;
          while (ball < (packed ? packed.count : integer(node.field150, "field150"))) {
            const area = packed ? packed.areas[ball] : integer(item(params(owner(node)).field74, ball, "field74"), "body area");
            const flag = packed && area >= 0 && area < HEAD_FLAGS.length ? HEAD_FLAGS[area] : item(HEAD_FLAGS, area, "head flags");
            if (flag !== 0) {
              const data = packed ? packed.data : rawPoints(object(frame, "frame"), anchor, ball);
              if (data !== null) {
                for (let axis = 0; axis < 3; axis++) {
                  const origin = data.getInt16(at(anchor, axis), true);
                  data.setInt16(at(ball, axis), short(origin + Math.trunc(Math.imul(data.getInt16(at(ball, axis), true) - origin, factor) / 100)), true);
                }
                ball++;
                continue;
              }
              const points = object(frame, "frame").points;
              for (let axis = 0; axis < 3; axis++) {
                const origin = coordinate(item(points, anchor, "points"), axis);
                const point = item(points, ball, "points");
                point[axis] = short(origin + Math.trunc(Math.imul(coordinate(point, axis) - origin, factor) / 100));
              }
            }
            ball++;
          }
        } else if (rawPoints(object(frame, "frame"), 0, 65) !== null) {
          // Every face ball (at most 65) is in range.
          const data = rawPoints(frame, 0, 65), rule = FACE[species], vector = [];
          for (let axis = 0; axis < 3; axis++) vector.push(short(data.getInt16(at(rule.from, axis), true) - data.getInt16(at(rule.to, axis), true)));
          const length = Math.trunc(Math.sqrt(vector[0] * vector[0] + vector[1] * vector[1] + vector[2] * vector[2]));
          const delta = length === 0 ? vector : vector.map(value => short(Math.trunc(Math.imul(value, factor) / length)));
          for (const ball of rule.targets) {
            for (let axis = 0; axis < 3; axis++) data.setInt16(at(ball, axis), short(data.getInt16(at(ball, axis), true) + delta[axis]), true);
          }
        } else {
          const points = object(frame, "frame").points, rule = FACE[species], vector = [];
          for (let axis = 0; axis < 3; axis++) {
            vector.push(short(coordinate(item(points, rule.from, "points"), axis) -
              coordinate(item(points, rule.to, "points"), axis)));
          }
          const length = Math.trunc(Math.sqrt(vector[0] * vector[0] + vector[1] * vector[1] + vector[2] * vector[2]));
          const delta = length === 0 ? vector : vector.map(value => short(Math.trunc(Math.imul(value, factor) / length)));
          // The final index 65 occurs twice, including its second read/write.
          for (const ball of rule.targets) {
            const point = item(points, ball, "points");
            for (let axis = 0; axis < 3; axis++) point[axis] = short(coordinate(point, axis) + delta[axis]);
          }
        }
      }
    }
    call("unlockRawFrameMemory", item(header.field496, group, "field496"));
  }
  return {
    extendFace: (nodeKey, group, species, amount) => modify(nodeKey, group, species, amount, false),
    enlargeHead: (nodeKey, group, species, percent) => modify(nodeKey, group, species, percent, true),
  };
}
