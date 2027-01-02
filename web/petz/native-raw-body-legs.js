import { nativeRawFrameOffsetReader, nativeRawFrameStorageData } from "./native-raw-frame-storage.js";
// Original Petz 5.exe SHA256:
// 908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab.
// Read-only PeFile + Capstone verified [entry,end), including RET:
// CatzExtendBody 45d8c0..45dbf2, 818 bytes:
// 9450a0348ce90132ea7dc357f2b38dd300d991a2d8462eeb96a08d513c872751
// DogzExtendBody 4625f0..462919, 809 bytes:
// a15df61889ec7b75868d7f43a0a60d249f03d5222cf021dda15fc7a90d29493e
// CatzExtendLegLength 45cab0..45d8b9, 3593 bytes:
// d8870d4382cc018d8e745fd48c0886876e9963a4461640ff51ca0923505bec47
// DogzExtendLegLength 4617b0..4625ed, 3645 bytes:
// 0646a18b3600555d248932416815733c7ef29cec26fbffcb2daef4742bc63d2e
// Pins: 45d929=668b7e4a; 45d92d=662b7e2c; 45d981=d9fa;
// 45d998=0faf442438; 45d99e=f7f9; 45d9c8=66017e2c;
// 45cb65=0fbf8712010000; 45cbbc=668b571c; 45ce4e=66898f12010000;
// 461867=0fbf87bc010000; 4618be=668b9702010000;
// 462049=668b4500; 46204d=662b8780010000.
// Lock/unlock/RET pins: 45d8fb=e8b04dfeff; 45dbe3=e8184bfeff; 45dbef=c20800;
// 46262b=e88000feff; 46290a=e8f1fdfdff; 462916=c20800;
// 45caf4=e8b75bfeff; 45d8a7=e8544efeff; 45d8b6=c20c00;
// 4617f4=e8b70efeff; 4625db=e82001feff; 4625ea=c20c00.
// Shared helpers 45e7a0(add),45e7d0(sum),45e800(difference),45e830(divide),
// 45e860(midpoint),45e8b0(length),45e900(scale) verified against original bytes.
// Same short/vector arithmetic as texture-body's private preview primitives,
// but NEVER its immutable pipeline, zero-argument skips, or point replacement.
//
// Synchronous actor-first world callbacks, with world retained as receiver:
// getRawFrameNode(actor,key); getRawModificationHeader(actor,node.field164);
// lockRawFrameMemory(actor,header.field496[group],false,false);
// getRawFramePointer(actor,locked,header.fieldc66[index]);
// unlockRawFrameMemory(actor,header.field496[group]).
// fieldae holds signed-short cumulative ends, fieldc66 unsigned DWORD offsets.
// Frame points are LIVE signed-short triples; rotations/fieldc/params untouched.
// Empty ranges still lock/unlock. Zero amounts still visit and write all points.
// Only reached observations are required; errors retain writes and locks.
// Negative pointer indices are unsupported, not clamped; no invented cleanup.

const RULES = {
  cat: {
    from: 6, to: 3, belly: 2,
    body: [3, 43, 44, 45, 46, 47, 48, 26, 25, 33, 32, 1, 0, 42, 41, 52, 53, 54, 49, 50, 51, 34, 35],
    back: [[42, 1, 33, 26], [41, 0, 32, 25]],
    front: [[42, 64, 13, 39], [41, 63, 12, 38]],
    rear: [3, 43, 44, 45, 46, 47, 48],
    fore: [10, 11, 8, 9, 15, 28, 14, 27, 24, 29, 7, 40, 31, 30, 55, 56, 36, 37, 6, 4, 5, 57, 58, 59, 60, 61, 62, 65, 65],
  },
  dog: {
    from: 50, to: 49, belly: 48,
    body: [49, 57, 58, 59, 60, 61, 62, 0, 24, 12, 36, 19, 43, 20, 21, 22, 44, 45, 46, 40, 16],
    back: [[36, 24, 40, 43], [12, 0, 16, 19]],
    front: [[37, 47, 31, 42], [13, 23, 7, 18]],
    rear: [49, 57, 58, 59, 60, 61, 62],
    fore: [1, 2, 3, 25, 26, 27, 4, 5, 6, 28, 29, 30, 32, 38, 8, 14, 52, 53, 51, 56, 39, 15, 63, 64, 54, 55, 50, 17, 41, 65, 65],
  },
};
RULES.horse = RULES.cat;
const short = value => (value << 16) >> 16;
const midpoint = (a, b) => Math.trunc((a + b) / 2) | 0;
// Squares and their sum are exact in binary64 for signed-short inputs.
// sqrt followed by truncation agrees with x87 FSQRT/ftol on this bounded domain.
const length = v => Math.trunc(Math.sqrt(v[0] * v[0] + v[1] * v[1] + v[2] * v[2]));
const scale = (v, numerator, denominator) => denominator === 0 ? v :
  v.map(value => short(Math.trunc(Math.imul(value, numerator) / denominator)));

// A frame built by createNativeRawFrameStorage, for in-range ball and axis:
// points[ball][axis] is the Int16 at 14 + ball * 10 + axis * 2, which the
// ball's alias row would read and write; reached directly, no alias row is
// built. Other frames and indexes keep the checked path and its failures.
const rawPoint = (frame, ball, axis) => {
  const data = nativeRawFrameStorageData(frame);
  return data !== null && Number.isInteger(ball) && ball >= 0 && ball < data.ballCount && Number.isInteger(axis) && axis >= 0 && axis < 3 ? data.data : null;
};

export function createNativeRawBodyLegs(actor, world) {
  const fail = message => { throw new Error(`Native raw body/legs ${message}.`); };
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
  const indexed = (array, index, name) => {
    if (index < 0) fail(`does not support negative ${name} index ${index}`);
    if ((!Array.isArray(array) && !ArrayBuffer.isView(array)) ||
        !Number.isInteger(array.length) || index >= array.length) fail(`requires ${name}[${index}]`);
    return array;
  };
  const item = (array, index, name) => observed(indexed(array, index, name)[index], `${name}[${index}]`);
  const call = (name, ...args) => {
    if (typeof world?.[name] !== "function") fail(`requires ${name}`);
    const result = world[name](actor, ...args);
    if (result && typeof result.then === "function") fail(`requires synchronous ${name}`);
    return result;
  };
  const point = (frame, ball) => item(object(frame, "frame").points, ball, "points");
  const readRow = (frame, ball, axis) => integer(item(point(frame, ball), axis, "coordinate"), "signed-short coordinate", -32768, 32767);
  const writeRow = (frame, ball, axis, value) => { indexed(point(frame, ball), axis, "coordinate")[axis] = short(value); };
  const read = (frame, ball, axis) => {
    const data = rawPoint(frame, ball, axis);
    if (data !== null) return data.getInt16(14 + ball * 10 + axis * 2, true);
    return readRow(frame, ball, axis);
  };
  const write = (frame, ball, axis, value) => {
    const data = rawPoint(frame, ball, axis);
    if (data !== null) { data.setInt16(14 + ball * 10 + axis * 2, short(value), true); return; }
    writeRow(frame, ball, axis, value);
  };
  const difference = (frame, a, b) => [0, 1, 2].map(axis => short(read(frame, a, axis) - read(frame, b, axis)));
  const middle = (frame, a, b) => [0, 1, 2].map(axis => midpoint(read(frame, a, axis), read(frame, b, axis)));
  const translate = (frame, balls, delta) => {
    // The body lists contain fixed ball numbers. Read a packed frame once
    // for the whole list, including the repeated last ball in each foreleg.
    const packed = nativeRawFrameStorageData(frame);
    for (const ball of balls) {
      for (let axis = 0, at = 14 + ball * 10; axis < 3; axis++, at += 2) {
        // Resolve the destination after the read, which can replace the writer.
        const source = packed && ball < packed.ballCount ? packed.data : null;
        const value = (source !== null ? source.getInt16(at, true) : readRow(frame, ball, axis)) + delta[axis];
        const target = packed && ball < packed.ballCount ? packed.data : null;
        if (target !== null) target.setInt16(at, short(value), true);
        else writeRow(frame, ball, axis, value);
      }
    }
  };

  function rearVectors(frame, chain, first) {
    const r = (segment, axis) => read(frame, chain[segment], axis);
    // Both species' inlined hind chains interleave loads, unlike the front
    // helper calls. Retain these reads even when the same coordinate is reused.
    const z0 = short(r(1, 2) - r(0, 2));
    const y0 = short(r(1, 1) - r(0, 1));
    let x0 = r(1, 0), x1, y1, z1, x2, y2, z2;
    if (first) {
      y1 = short(r(2, 1) - r(1, 1));
      x0 = short(x0 - r(0, 0));
      x1 = r(2, 0);
      z1 = short(r(2, 2) - r(1, 2));
      x2 = r(3, 0);
      z2 = short(r(3, 2) - r(2, 2));
      y2 = r(3, 1);
      x1 = short(x1 - r(1, 0));
      x2 = short(x2 - r(2, 0));
      y2 = short(y2 - r(2, 1));
    } else {
      x1 = short(r(2, 0) - r(1, 0));
      x0 = short(x0 - r(0, 0));
      x2 = r(3, 0);
      y1 = short(r(2, 1) - r(1, 1));
      y2 = r(3, 1);
      z1 = short(r(2, 2) - r(1, 2));
      x2 = short(x2 - r(2, 0));
      y2 = short(y2 - r(2, 1));
      z2 = short(r(3, 2) - r(2, 2));
    }
    return [[x0, y0, z0], [x1, y1, z1], [x2, y2, z2]];
  }

  function chain(frame, ids, amount, fifth, rear, first) {
    const vectors = rear ? rearVectors(frame, ids, first) :
      ids.slice(1).map((id, index) => difference(frame, id, ids[index]));
    const lengths = vectors.map(length);
    const scaled = vectors.map((vector, index) =>
      scale(vector, (lengths[index] + (index === 0 ? fifth : amount)) | 0, lengths[index]));
    let middleX;
    for (let segment = 0; segment < 3; segment++) {
      for (let axis = 0; axis < 3; axis++) {
        // The first rear chain keeps its newly stored middle X in SI; no
        // memory reload before the tip X store (45ce1e/45ce4e, dog equivalent).
        const base = rear && first && segment === 2 && axis === 0 ? middleX :
          read(frame, ids[segment], axis);
        const value = short(base + scaled[segment][axis]);
        write(frame, ids[segment + 1], axis, value);
        if (segment === 1 && axis === 0) middleX = value;
      }
    }
  }

  function pair(frame, ids, amount, fifth, rear) {
    const before = middle(frame, ids[0][3], ids[1][3]);
    chain(frame, ids[0], amount, fifth, rear, true);
    chain(frame, ids[1], amount, fifth, rear, false);
    return middle(frame, ids[0][3], ids[1][3]).map((value, axis) => short(value - before[axis]));
  }

  function modify(nodeKey, group, species, body, amount, back) {
    if (species !== "cat" && species !== "dog") fail("requires cat/dog species");
    const rules = RULES[species];
    const node = object(call("getRawFrameNode", nodeKey), "node");
    const header = object(call("getRawModificationHeader", observed(node.field164, "field164")), "header");
    integer(group, "signed group");
    let start = 0;
    let count = integer(item(header.fieldae, group, "fieldae"), "signed group end", -32768, 32767);
    if (group !== 0) {
      start = integer(item(header.fieldae, group - 1, "fieldae"), "signed group start", -32768, 32767);
      count -= start;
    }
    const locked = call("lockRawFrameMemory", item(header.field496, group, "field496"), false, false);
    let frontFifth, backFifth, negative;
    if (!body) {
      backFifth = Math.trunc(integer(back, "back amount") / 5);
      frontFifth = Math.trunc(integer(amount, "front amount") / 5);
    } else if (count > 0) {
      negative = -integer(amount, "body amount") | 0;
    }
    for (let index = start; count > 0; index++, count--) {
      const offset = integer(nativeRawFrameOffsetReader(header, item)(index), "unsigned frame offset", 0, 0xffffffff);
      const frame = call("getRawFramePointer", locked, offset);
      if (body) {
        const vector = difference(frame, rules.from, rules.to);
        const delta = scale(vector, negative, length(vector));
        translate(frame, rules.body, delta);
        translate(frame, [rules.belly], delta.map(value => Math.trunc(value / 2)));
      } else {
        const rear = pair(frame, rules.back, back, backFifth, true);
        translate(frame, rules.rear, rear);
        const fore = pair(frame, rules.front, amount, frontFifth, false);
        translate(frame, rules.fore, fore);
        translate(frame, [rules.belly], fore.map((value, axis) => midpoint(value, rear[axis])));
      }
    }
    call("unlockRawFrameMemory", item(header.field496, group, "field496"));
  }
  return {
    extendBody: (nodeKey, group, species, amount) => modify(nodeKey, group, species, true, amount),
    extendLegs: (nodeKey, group, species, front, back) => modify(nodeKey, group, species, false, front, back),
  };
}
