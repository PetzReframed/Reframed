import { nativeRawFrameOffsetReader, nativeRawFrameStorageData } from "./native-raw-frame-storage.js";
// Original Petz 5.exe SHA256:
// 908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab.
// Read-only PeFile/Capstone verified bodies [entry,end), including RET:
// CatzExtendEars 45e070..45e1f9 (393):
// 33c6ed611ab4035faad4cf4b323bd914f3baebf90f3067dd4b0f7bfa387e40c6
// DogzExtendEars 462d40..462fda (666):
// 92d4244a8093829f23a04345e3485e76c64d3fdc291b1669e16b580c310cf2be
// CatzEnlargeFeet 45e200..45e5d9 (985):
// a9dacc5f7c019179e5cde2015b400db987dd2ba59a98e3d32302d5f4bcad0eee
// DogzEnlargeFeet 462fe0..463395 (949):
// 896255dbfeb0b10e7b7ed179f9d6771a6c0caf203a39b3eab2a428caa2205598
// Projection helper 45e6c0..45e755 (149):
// 94956e0a771faa0af9b818685fb5d89f6d6416f82a67299d228256589e0409d0
// Pins: 45e0ab=e80046feff; 45e0cf=668bb9fe000000;
// 45e0e4=0fafd6; 45e0f5=66895168; 462d9f=668bb916020000;
// 45e209=8b490c; 45e21c=8b8af8180100; 45e22b=0fbf9c75ae000000;
// 45e283=0fbf88cc000000; 45e28a=668b98f4000000;
// 463063=0fbf8858010000; 46306a=668b9880010000;
// 45e55c=e85f010000; 463318=e8a3b3ffff;
// 45e6e8=2bd0; 45e6ef=0fafd3; 45e700=668911; 45e72b=668b7604.
//
// Synchronous actor-first callbacks (world retained as receiver):
// getRawFrameNode(actor,key) -> live node; getRawModificationHeader(actor,
// node.field164) -> live header (no root lock); lockRawFrameMemory(actor,
// groupKey,false,false) -> group header; getRawFramePointer(actor,groupHeader,
// unsignedOffset) -> live frame; unlockRawFrameMemory(actor,groupKey).
// Header: fieldae signed-short cumulative ends, field496 group keys, fieldc66
// DWORD offsets. Frame: mutable signed-short points; rotations are untouched.
// Feet capture node.fieldc.field184 before header lookup, then field118f8
// (signed i32 balance) before the group end. No anatomy/size lists are consulted.
// These are direct kernels: percent=100 still runs; caller owns neutral guards.
// No clones, eager frame validation, finally/unlock-on-failure or invented codes.
const EAR_PAIRS = {
  cat: [[24, 9], [24, 11]],
  dog: [[52, 5], [52, 29], [5, 6], [29, 30]],
};
EAR_PAIRS.horse = EAR_PAIRS.cat;
const FEET_PAIRS = {
  cat: [[23, 19], [23, 20], [23, 21], [22, 16], [22, 17], [22, 18],
    [42, 52], [42, 53], [42, 54], [41, 49], [41, 50], [41, 51]],
  dog: [[37, 33], [37, 34], [37, 35], [13, 9], [13, 10], [13, 11],
    [36, 44], [36, 45], [36, 46], [12, 20], [12, 21], [12, 22]],
};
FEET_PAIRS.horse = FEET_PAIRS.cat;

// A frame built by createNativeRawFrameStorage, for in-range balls:
// points[ball][axis] is the Int16 at 14 + ball * 10 + axis * 2, which the
// ball's alias row would read and write; reached directly, no alias row is
// built. Other frames and indexes keep the checked path and its failures.
const rawPoints = (frame, a, b = a) => {
  const data = nativeRawFrameStorageData(frame);
  return data !== null && Number.isInteger(a) && a >= 0 && a < data.ballCount && Number.isInteger(b) && b >= 0 && b < data.ballCount ? data.data : null;
};
const at = (ball, axis) => 14 + ball * 10 + axis * 2;

export function createNativeRawEarsFeet(actor, world) {
  const fail = message => { throw new Error(`Native raw ears/feet ${message}.`); };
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
  const project = (origin, target, percent) =>
    short(origin + Math.trunc(Math.imul(target - origin, percent) / 100));

  function inline(frame, anchor, target, percent, targetFirst) {
    const data = rawPoints(frame, anchor, target);
    if (data !== null) {
      for (let axis = 0; axis < 3; axis++) {
        data.setInt16(at(target, axis), project(data.getInt16(at(anchor, axis), true), data.getInt16(at(target, axis), true), percent), true);
      }
      return;
    }
    for (let axis = 0; axis < 3; axis++) {
      let to, value, origin;
      // Feet's first X load precedes its anchor load; all remaining inline
      // loads, and every ear load, read the anchor first.
      if (targetFirst && axis === 0) {
        to = item(frame.points, target, "points");
        value = coordinate(to, axis);
        origin = coordinate(item(frame.points, anchor, "points"), axis);
      } else {
        origin = coordinate(item(frame.points, anchor, "points"), axis);
        to = item(frame.points, target, "points");
        value = coordinate(to, axis);
      }
      to[axis] = project(origin, value, percent);
    }
  }

  function helper(frame, anchor, target, percent) {
    // 45e6c0 retains both point addresses, not copied XYZ values. Unlike
    // extension helpers, this helper never narrows the coordinate difference.
    const data = rawPoints(frame, anchor, target);
    if (data !== null) {
      for (let axis = 0; axis < 3; axis++) {
        data.setInt16(at(target, axis), project(data.getInt16(at(anchor, axis), true), data.getInt16(at(target, axis), true), percent), true);
      }
      return;
    }
    const from = item(frame.points, anchor, "points");
    const x = coordinate(from, 0);
    const to = item(frame.points, target, "points");
    to[0] = project(x, coordinate(to, 0), percent);
    for (let axis = 1; axis < 3; axis++) {
      const origin = coordinate(from, axis);
      to[axis] = project(origin, coordinate(to, axis), percent);
    }
  }

  function modify(nodeKey, group, species, percent, feet) {
    if (species !== "cat" && species !== "dog") fail("requires cat/dog species");
    const node = object(call("getRawFrameNode", nodeKey), "node");
    const root = observed(node.field164, "field164");
    const params = feet ? object(object(node.fieldc, "node.fieldc").field184, "field184 params") : null;
    const header = object(call("getRawModificationHeader", root), "modification header");
    const balance = feet ? integer(params.field118f8, "field118f8") : 0;
    integer(group, "signed group");
    const end = integer(item(header.fieldae, group, "fieldae"), "signed group end", -32768, 32767);
    const effective = feet ? (integer(percent, "signed percent") - balance) | 0 : percent;
    const start = group === 0 ? 0 :
      integer(item(header.fieldae, group - 1, "fieldae"), "signed group start", -32768, 32767);
    const locked = call("lockRawFrameMemory", item(header.field496, group, "field496"), false, false);
    const pairs = feet ? FEET_PAIRS[species] : EAR_PAIRS[species];
    for (let index = start; index < end; index++) {
      integer(effective, "signed percent");
      const offset = integer(nativeRawFrameOffsetReader(header, item)(index), "unsigned frame offset", 0, 0xffffffff);
      const frame = object(call("getRawFramePointer", locked, offset), "frame");
      for (let pair = 0; pair < pairs.length; pair++) {
        const [anchor, target] = pairs[pair];
        if (feet && pair >= 5) helper(frame, anchor, target, effective);
        else inline(frame, anchor, target, effective, feet && pair === 0);
      }
    }
    call("unlockRawFrameMemory", item(header.field496, group, "field496"));
  }
  return {
    extendEars: (nodeKey, group, species, percent) => modify(nodeKey, group, species, percent, false),
    enlargeFeet: (nodeKey, group, species, percent) => modify(nodeKey, group, species, percent, true),
  };
}
