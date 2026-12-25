import { nativeRawFrameStorageData } from "./native-raw-frame-storage.js";
import { nativeBallzAccessorsIntact } from "./native-ballz-storage.js";
import { nativeHeapRecordHasDirectFields } from "./native-actor-storage.js";
import { nativeRuntimeSpan } from "../shared/native-runtime-memory.js";
import { nativeLnzAddedSizeReference } from "./native-lnz-added-storage.js";

// Petz 5.exe SHA256:
// 908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab.
// Read-only PeFile + Capstone verification, [entry,end), including RET:
// XBallz::DoDynamicBallSizeMods 457010..45718f (383 bytes):
// 35638411b18f89b28baf89e0c811cfe5a901ac0ede2b3d6ca4e8c405e4eccaff.
// Pins: 457033=0fbf32; 45703b=0f8c47010000; 457043=0f8f3f010000;
// 45705d=8b94b118920000; 457075=0faf453c; 45707f=c1f809;
// 457082=83bd3c32000000; 45709c=66890473; 4570c0=668b556c;
// 4570d8=668b5568; 4570e6=8a9008510100; 457106=8b941044510100;
// 457120=0faf7d3c; 457124=c1ff08; 45712b=66893c43;
// 457133=8b81c0100000; 45713a=83c238; 45717c=668b09; 45718c=c20c00.
//
// apply(nodeKey,ballState,rawFrame,radii[,words]) mutates live signed-short radii,
// returning void. getRawFrameNode(actor,key) is synchronous, world-bound.
// Receiver field150/field10c0 are signed i32 base/active-added counts;
// field188/field9218 are embedded signed i32 diameters/offsets.
// OWN field184 params (not fieldc.field184): field323c signed i32
// DrawSmallBalls; field8a0/field8a4 signed i32 eye indices; field15108 u8
// reference gate; field15110 rows (stride 0x38), field34 signed i32 reference
// (15110+34=15144). BallState field3c is i32 scale; field6c/field68 are i16.
// rawFrame.sizeChangeCount is explicit i16, separate from live sizeChanges
// [{ball:i16,delta:i16}]. Invalid native counts skip the ENTIRE function.
// Only reached slots are required. No decoder prevalidation, snapshots,
// locks, rollback, preview sizing, or automatic array extension. Unsupported
// pointer/out-of-storage accesses fail at observation/store, retaining writes.
// The heap pose supplies the scale word and fixed arrays. Validate before
// writing so a short or malformed row takes the checked path with its
// original partial writes. A reference may read a radius just written.
const SIZE_FIELDS = ["field150", "field10c0", "field184", "field188"];
const ADDED_SIZE_GATE_FIELDS = Object.freeze(["field15108"]);
function privateArray(value, type) {
  return ArrayBuffer.isView(value) && Object.getPrototypeOf(value) === type.prototype &&
    !Object.hasOwn(value, "buffer") && !Object.hasOwn(value, "length") &&
    value.buffer instanceof ArrayBuffer && !value.buffer.resizable;
}
function applyAddedSizes(node, words, radii) {
  if (!words || !nativeBallzAccessorsIntact(node, SIZE_FIELDS) || !nativeRuntimeSpan(node)) return false;
  const base = node.field150, added = node.field10c0, own = node.field184;
  if (!nativeHeapRecordHasDirectFields(own, ADDED_SIZE_GATE_FIELDS)) return false;
  const rows = Object.getOwnPropertyDescriptor(own, "field15110")?.value, diameters = node.field188;
  if (!privateArray(rows, Int32Array) || !privateArray(diameters, Int32Array) ||
      !privateArray(radii, Int16Array) || !privateArray(words, Uint32Array) || words.length !== 77 ||
      !Number.isInteger(base) || base < 0 || !Number.isInteger(added) || added <= 0 ||
      base + added > diameters.length || base + added > radii.length || added * 14 > rows.length ||
      radii.buffer === rows.buffer || radii.buffer === diameters.buffer || radii.buffer === words.buffer) return false;
  for (let i = 0; i < added; i++) if (rows[i * 14 + 13] >= radii.length) return false;
  const scale = words[0x3c / 4] | 0;
  for (let i = 0; i < added; i++) {
    const reference = rows[i * 14 + 13];
    if (reference >= 0) radii[base + i] = (Math.imul(diameters[base + i], scale) >> 8) + radii[reference];
  }
  return true;
}

export function createNativeDynamicBallSizes(actor, world) {
  const fail = message => { throw new Error(`Native dynamic ball sizes ${message}.`); };
  const integer = (value, name, low = -0x80000000, high = 0x7fffffff) => {
    if (!Number.isInteger(value) || value < low || value > high) fail(`requires ${name}`);
    return value;
  };
  const object = (value, name) => {
    if (!value || typeof value !== "object" || Array.isArray(value)) fail(`requires ${name}`);
    return value;
  };
  const slot = (array, index, name) => {
    if (index < 0) fail(`does not support negative ${name} index ${index}`);
    if ((!Array.isArray(array) && !ArrayBuffer.isView(array)) ||
        !Number.isInteger(array.length) || index >= array.length) fail(`requires ${name}[${index}]`);
    return array;
  };
  const item = (array, index, name) => slot(array, index, name)[index];
  const short = value => (value << 16) >> 16;
  const i16 = (value, name) => integer(value, name, -32768, 32767);
  const params = node => object(node.field184, "receiver.field184 params");

  function apply(nodeKey, ballState, rawFrame, radii, words) {
    if (typeof world?.getRawFrameNode !== "function") fail("requires getRawFrameNode");
    const result = world.getRawFrameNode(actor, nodeKey);
    if (result && typeof result.then === "function") fail("requires synchronous getRawFrameNode");
    const node = object(result, "receiver");
    const baseCount = integer(node.field150, "field150");
    const activeCount = (baseCount + integer(node.field10c0, "field10c0")) | 0;
    const count = i16(object(rawFrame, "rawFrame").sizeChangeCount, "sizeChangeCount");
    if (count < 0 || count > baseCount) return;
    const readRadius = index => i16(item(radii, index, "radii"), "signed-short radius");
    const writeRadius = (index, value) => { slot(radii, index, "radii")[index] = short(value); };
    const state = () => object(ballState, "ballState");

    if (count > 0) {
      // The trailer follows the stored frame's balls, even if the active
      // model has more. Short trailers keep the checked partial-write path.
      const packed = nativeRawFrameStorageData(rawFrame);
      const start = packed ? 16 + 10 * packed.ballCount : 0;
      const data = packed && start + count * 4 <= packed.data.byteLength ? packed.data : null;
      const rows = data ? null : rawFrame.sizeChanges;
      for (let index = 0; index < count; index++) {
        const at = start + 4 * index;
        const row = data ? null : object(item(rows, index, "sizeChanges"), "size change row");
        const ball = data ? data.getInt16(at, true) : i16(row.ball, "size change ball");
        const offset = integer(item(node.field9218, ball, "field9218"), "size offset");
        const diameter = integer(item(node.field188, ball, "field188"), "diameter");
        const delta = data ? data.getInt16(at + 2, true) : i16(row.delta, "size change delta");
        const sum = ((offset + diameter) + delta) | 0;
        let radius = Math.imul(sum, integer(state().field3c, "field3c")) >> 9;
        const drawSmall = integer(params(node).field323c, "field323c");
        if (drawSmall !== 0 && radius <= 0 && sum > 0) radius = 1;
        writeRadius(ball, radius);
      }
    }
    const eye1 = integer(params(node).field8a0, "field8a0");
    if (eye1 >= 0) {
      const offset = i16(state().field6c, "field6c");
      writeRadius(eye1, readRadius(eye1) + offset);
    }
    const eye2 = integer(params(node).field8a4, "field8a4");
    if (eye2 >= 0) {
      const offset = i16(state().field68, "field68");
      writeRadius(eye2, readRadius(eye2) + offset);
    }
    const references = integer(params(node).field15108, "field15108 byte", 0, 255);
    if (references !== 0 && integer(node.field10c0, "field10c0") > 0 && !applyAddedSizes(node, words, radii)) {
      let index = 0;
      do {
        const reference = integer(nativeLnzAddedSizeReference(params(node).field15110, index), "field34 reference");
        if (reference >= 0) {
          const target = (integer(node.field150, "field150") + index) | 0;
          const diameter = integer(item(node.field188, target, "field188"), "added diameter");
          const radius = Math.imul(diameter, integer(state().field3c, "field3c")) >> 8;
          writeRadius(target, radius + readRadius(reference));
        }
        const addedCount = integer(node.field10c0, "field10c0");
        index = (index + 1) | 0;
        if (index >= addedCount) break;
      } while (true);
    }
    // Signed-short storage holding every active radius: each read is in range
    // and both reads of a slot see the same value, so the clamp reads it once.
    if (radii instanceof Int16Array && activeCount <= radii.length) {
      for (let index = 0; index < activeCount; index++) {
        const radius = radii[index];
        radii[index] = radius < 0 ? 0 : radius > 64 ? 64 : radius;
      }
      return;
    }
    for (let index = 0; index < activeCount; index++) {
      const radius = readRadius(index);
      // Native selects a pointer then loads it: in-range values are read twice.
      writeRadius(index, radius < 0 ? 0 : radius > 64 ? 64 : readRadius(index));
    }
  }
  return { apply };
}
