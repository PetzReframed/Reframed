import { rotateNativeAddedOffsetInPlace } from "../shared/texture-orientation.js";
import { nativeRawFrameOffsetReader, nativeRawFrameStorageData } from "./native-raw-frame-storage.js";
import { nativeLnzMoveDefinition, nativeLnzProjectionDefinition, nativeLnzRuleWord } from "./native-lnz-added-storage.js";

// Petz 5.exe SHA256 908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab.
// MoveBallz 450e70..450fcc (348 bytes):
// 1a590031b31e0a11ac87cf901aa9a8444ada9ee7fa97270c843bb064c45b6f89.
// Pins: 450ea0=7e0e; 450ebb=e8f017ffff; 450f45=e826510000;
// 450f5a=6601544f0e; 450f82=8b08; 450fbd=e83e17ffff.
// ProjectBallz 450cc0..450e6d (429 bytes):
// f721036edb8a43bd270ba61c3b3d875f91b1d62b805edf929bc55d84ef122b2b.
// Pins: 450cf0=7e0e; 450d66=8bbb50010000; 450da6=0fafd6;
// 450db7=668911; 450e1b=8b9184010000; 450e5e=e89d18ffff.
// sRotatePoint 456070..456169 (249 bytes):
// 30b115bde6c9a54c01fc7a134e906d3a9474cccd4040eb48924f94c171049b42.
// The Move caller passes bytes 7,8,6,0: XZ, XY, YZ, then no fourth
// rotation. This is rotateNativeAddedOffset's raw rotation order, with i32
// coordinates (rotateRawPoint's signed-short input restriction is unsuitable).
//
// Synchronous actor-first world callbacks (world remains their receiver):
// getRawFrameNode(actor,key) -> live node
// getRawModificationHeader(actor,node.field164) -> captured live memory+4/header
// lockRawFrameMemory(actor,groupKey,false,false) -> live group header
// getRawFramePointer(actor,groupHeader,unsignedOffset) -> live {points,rotations}
// unlockRawFrameMemory(actor,groupKey) -> void
// No root lock is acquired. Header fieldae contains signed-short cumulative
// group ends; field496 group keys and fieldc66 offsets remain live.
// Node fieldc.field184 is live params: field12904/field12908 are move count/rows
// {field0:target,field4:x,field8:y,fieldc:z,field10:reference};
// field1b26c/field1b270 are projection count/rows
// {field0:anchor,field4:target,field8:percent}. field150 is signed baseballcount.
// Points are mutable signed-short XYZ; rotations are signed-byte XYZ.
// Unreached observations are not required. Unsupported negative array/pointer
// accesses throw rather than clamping. Failures preserve stores/locks; no finally.
// A frame built by createNativeRawFrameStorage, for an in-range ball: its
// points[ball] row is the Int16 triple at 14 + ball * 10 and its rotations
// row the Int8 triple at 20 + ball * 10, which the alias rows would read and
// write; reached directly, no alias row is built. Other frames and balls keep
// the checked path and its failures.
const rawBall = (frame, ball) => {
  const data = nativeRawFrameStorageData(frame);
  return data !== null && Number.isInteger(ball) && ball >= 0 && ball < data.ballCount ? data.data : null;
};

const signedByte = value => Number.isInteger(value) && value >= -128 && value <= 127;

export function createNativeRawBallModifiers(actor, world) {
  const fail = message => { throw new Error(`Native raw ball modifiers ${message}.`); };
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
  const owner = node => object(node.fieldc, "node.fieldc");
  const params = receiver => object(receiver.field184, "field184 params");
  const coordinate = (point, axis) => integer(item(point, axis, "point"), "signed-short coordinate", -32768, 32767);
  const short = value => (value << 16) >> 16;

  function modify(nodeKey, group, move) {
    const node = object(call("getRawFrameNode", nodeKey), "node");
    const header = object(call("getRawModificationHeader",
      observed(node.field164, "field164")), "modification header");
    integer(group, "signed group");
    let start = 0;
    let count = integer(item(header.fieldae, group, "fieldae"), "signed group end", -32768, 32767);
    if (group > 0) {
      start = integer(item(header.fieldae, group - 1, "fieldae"), "signed group start", -32768, 32767);
      count -= start;
    }
    const groupHeader = call("lockRawFrameMemory", item(header.field496, group, "field496"), false, false);
    const rotated = move ? new Int32Array(3) : null;
    for (let frameIndex = start; count > 0; frameIndex++, count--) {
      // Move captures the fieldc receiver before loading the offset; Project
      // captures it afterwards. Move also reloads field184 at every row entry.
      let receiver = move ? owner(node) : null;
      const offset = integer(nativeRawFrameOffsetReader(header, item)(frameIndex), "unsigned frame offset", 0, 0xffffffff);
      const frame = call("getRawFramePointer", groupHeader, offset);
      if (!move) receiver = owner(node);
      let p = params(receiver);
      const countField = move ? "field12904" : "field1b26c";
      let rowIndex = 0;
      while (rowIndex < integer(p[countField], countField)) {
        if (move) p = params(receiver);
        const rows = p[move ? "field12908" : "field1b270"];
        const packed = ArrayBuffer.isView(rows) && rows instanceof Int32Array;
        const row = packed ? null : rows instanceof Int32Array
          ? (move ? nativeLnzMoveDefinition(rows, rowIndex) : nativeLnzProjectionDefinition(rows, rowIndex))
          : object(item(rows, rowIndex, "rows"), "row");
        if (move) {
          rotated[0] = integer(packed ? nativeLnzRuleWord(rows, rowIndex, true, 1) : row.field4, "move x");
          rotated[1] = integer(packed ? nativeLnzRuleWord(rows, rowIndex, true, 2) : row.field8, "move y");
          rotated[2] = integer(packed ? nativeLnzRuleWord(rows, rowIndex, true, 3) : row.fieldc, "move z");
          const reference = integer(packed ? nativeLnzRuleWord(rows, rowIndex, true, 4) : row.field10, "move reference");
          let rx, ry, rz, data = rawBall(frame, reference);
          if (data !== null) {
            const at = 20 + reference * 10;
            rx = data.getInt8(at); rz = data.getInt8(at + 2); ry = data.getInt8(at + 1);
            if (!signedByte(rx) || !signedByte(ry) || !signedByte(rz)) {
              throw new Error("Native added offsets require signed 32-bit coordinates and signed rotation bytes.");
            }
          } else {
            const rotation = item(object(frame, "frame").rotations, reference, "rotations");
            rx = integer(item(rotation, 0, "rotation"), "rotation byte", -128, 127);
            rz = integer(item(rotation, 2, "rotation"), "rotation byte", -128, 127);
            ry = integer(item(rotation, 1, "rotation"), "rotation byte", -128, 127);
          }
          rotateNativeAddedOffsetInPlace(rotated, rx, ry, rz);
          const target = integer(packed ? nativeLnzRuleWord(rows, rowIndex, true, 0) : row.field0, "move target");
          data = rawBall(frame, target);
          if (data !== null) {
            for (let axis = 0, at = 14 + target * 10; axis < 3; axis++, at += 2) data.setInt16(at, short(data.getInt16(at, true) + rotated[axis]), true);
          } else {
            const point = item(frame.points, target, "points");
            for (let axis = 0; axis < 3; axis++) point[axis] = short(coordinate(point, axis) + rotated[axis]);
          }
        } else {
          const anchor = integer(packed ? nativeLnzRuleWord(rows, rowIndex, false, 0) : row.field0, "projection anchor");
          const ballCount = integer(node.field150, "field150");
          if (anchor < ballCount) {
            const target = integer(packed ? nativeLnzRuleWord(rows, rowIndex, false, 1) : row.field4, "projection target");
            if (target < ballCount) {
              const percent = integer(packed ? nativeLnzRuleWord(rows, rowIndex, false, 2) : row.field8, "projection percent");
              const data = rawBall(frame, anchor) !== null ? rawBall(frame, target) : null;
              if (data !== null) {
                const from = 14 + anchor * 10, to = 14 + target * 10, x = data.getInt16(from, true);
                data.setInt16(to, short(x + Math.trunc(Math.imul(data.getInt16(to, true) - x, percent) / 100)), true);
                for (let axis = 1; axis < 3; axis++) {
                  const origin = data.getInt16(from + axis * 2, true);
                  data.setInt16(to + axis * 2, short(origin + Math.trunc(Math.imul(data.getInt16(to + axis * 2, true) - origin, percent) / 100)), true);
                }
              } else {
                const from = item(object(frame, "frame").points, anchor, "points");
                const x = coordinate(from, 0);
                const to = item(frame.points, target, "points");
                to[0] = short(x + Math.trunc(Math.imul(coordinate(to, 0) - x, percent) / 100));
                for (let axis = 1; axis < 3; axis++) {
                  const origin = coordinate(from, axis);
                  to[axis] = short(origin + Math.trunc(Math.imul(coordinate(to, axis) - origin, percent) / 100));
                }
              }
            }
          }
        }
        receiver = owner(node);
        rowIndex++;
        p = params(receiver);
      }
    }
    call("unlockRawFrameMemory", item(header.field496, group, "field496"));
  }
  return {
    moveBallz: (nodeKey, group) => modify(nodeKey, group, true),
    projectBallz: (nodeKey, group) => modify(nodeKey, group, false),
  };
}
