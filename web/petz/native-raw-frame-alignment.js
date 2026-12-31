import { nativeRawFrameOffsetReader, nativeRawFrameStorageData } from "./native-raw-frame-storage.js";
import { writeNativeBallzDword } from "./native-ballz-storage.js";
import { nativeRuntimeMemoryFor } from "../shared/native-runtime-memory.js";
// XBallzData::{Catz,Dogz}UpdateAlignmentList; original Petz 5.exe (8679424 bytes)
// SHA256 908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab.
// Read-only PeFile + Capstone verified whole bodies [entry,end), including RET:
// cat 45bb40..45bcda (410):
//   83e1dfa88578fa97c07303b968a1684cb64d3c69b8156e4944bd34c5b59008b1
// dog 4607d0..460970 (416):
//   171ef4492915d701e1ee651ef64b68bf2a7c06e50a85307b492d99bf9378c64e
// Pins: 45bb4f=8b6804; 45bb56=0fbfb45dae000000; 45bb7f=e82c6bfeff;
// 45bbab=0fbf8876010000; 45bbb2=0fbf702c; 45bbb6=0fbf907a010000;
// 45bbbd=0fbf7830; 46083b=0fbf882a020000; 460842=0fbfb0f8010000;
// 460849=0fbf902e020000; 460850=0fbfb8fc010000; 45bbf3=d9f3;
// 45bc7f=89040b; 45bc86=0fafd7; 45bc89=0fafc6; 45bc8c=03d0;
// 45bc8e=81faf4010000; 45bc94=7d11; 45bca0=c704130f270000;
// 45bcc4=8b8c9d96040000; 45bccb=e8306afeff; 45bcd7=c20400;
// 460924=81faf4010000; 46092a=7d11; 46095a=8b8c9d96040000;
// 460961=e89a1dfeff; 46096d=c20400.
// Constants from ORIGINAL file bytes: 5a7678=0000000000007040 (256),
// 5a9570=000000000000e03f (.5), 5a9578=0000000000000000 (0).
// Initializers 45e620/4633e0 copy 5a9620/5aa2f0, both
// 182d4454fb211940 (2*pi), to runtime 663220/6632d0 respectively.
// Raw points begin at +e, stride 10: cat 3/36 => +2c/+176;
// dog 49/54 => +1f8/+22a. Z is X+4; Y/rotations are never read.
//
// Synchronous actor-first callbacks, retaining world as receiver:
// getRawFrameNode(actor,nodeKey) -> LIVE node (field164 header memory key,
//   field144 signed heading array, re-read for EVERY store).
// getRawModificationHeader(actor,memoryKey) -> LIVE memory+4 header, NO lock.
//   fieldae = signed-short cumulative ends, field496 = group memory keys,
//   fieldc66 = unsigned DWORD frame offsets, all indexed from zero.
// lockRawFrameMemory(actor,groupKey,false,false) -> LIVE groupHeader.
// getRawFramePointer(actor,groupHeader,offset) -> LIVE {points:[[x,y,z],...]}.
// unlockRawFrameMemory(actor,groupKey) -> void (key re-read from captured header).
// Keys are nonempty strings. Ends/count are captured before the single lock;
// offsets/points are consumed only as reached. No finally, cloning or defaults.
// Invalid observations throw JS errors, not invented XApex codes.
//
// JS/x87 boundary: Math.atan2 and binary64 multiply/divide approximate native
// FPATAN/x87 intermediates, not bit-exact floating-point emulation. Preserve
// operation order and half-away-from-zero rounding (including zero -> +0).
// Existing angle helpers are private or use different axes/normalization;
// no exported equivalent can be reused without changing unrelated modules.
// A frame built by createNativeRawFrameStorage, for in-range balls:
// points[ball][axis] is the Int16 at 14 + ball * 10 + axis * 2, which the
// ball's alias row would read and write; reached directly, no alias row is
// built. Other frames and indexes keep the checked path and its failures.
const rawPoints = (frame, a, b = a) => {
  const data = nativeRawFrameStorageData(frame);
  return data !== null && Number.isInteger(a) && a >= 0 && a < data.ballCount && Number.isInteger(b) && b >= 0 && b < data.ballCount ? data.data : null;
};

export function createNativeRawFrameAlignment(actor, world) {
  const fail = message => { throw new Error(`Native raw frame alignment ${message}.`); };
  const integer = (value, name, low, high) => {
    if (!Number.isInteger(value) || value < low || value > high) fail(`requires ${name}`);
    return value;
  };
  const key = (value, name) => {
    if (!(typeof value === "string" && value.length) && !nativeRuntimeMemoryFor(value)) fail(`requires ${name} key`);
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
  const indexed = (array, index, name) => {
    if ((!Array.isArray(array) && !ArrayBuffer.isView(array)) ||
        !Number.isInteger(array.length) || index < 0 || index >= array.length) {
      fail(`requires ${name}[${index}]`);
    }
    return array;
  };
  const item = (array, index, name) => indexed(array, index, name)[index];
  const short = (value, name) => integer(value, name, -32768, 32767);
  const coordinate = (frame, ball, axis) => {
    const data = rawPoints(frame, ball);
    if (data !== null) return data.getInt16(14 + ball * 10 + axis * 2, true);
    return short(item(item(frame.points, ball, "points"), axis, `points[${ball}]`), "signed-short coordinate");
  };
  const round = value => {
    if (value === 0) return 0;
    const whole = Math.trunc(value);
    return (value > 0 ? whole + (value - whole >= .5 ? 1 : 0) :
      whole - (whole - value >= .5 ? 1 : 0)) | 0;
  };
  function updateAlignment(nodeKey, group, species) {
    key(nodeKey, "node");
    integer(group, "group index", 0, 0x7fffffff);
    if (species !== "cat" && species !== "dog") fail("requires cat/dog species");
    const node = object(call("getRawFrameNode", nodeKey), "node");
    const header = object(call("getRawModificationHeader", key(node.field164, "header memory")), "header");
    const end = short(item(header.fieldae, group, "fieldae"), "signed-short group end");
    const start = group === 0 ? 0 :
      short(item(header.fieldae, group - 1, "fieldae"), "signed-short previous group end");
    const groupKey = () => key(item(header.field496, group, "field496"), "group");
    const locked = call("lockRawFrameMemory", groupKey(), false, false);
    const first = species === "cat" ? 3 : 49, second = species === "cat" ? 36 : 54;
    const writeFallback = (array, index, value) => { indexed(array, index, "field144")[index] = value; };
    const write = (index, value) => { writeNativeBallzDword(node.field144, index, value, writeFallback); };
    for (let index = start; index < end; index++) {
      const offset = integer(nativeRawFrameOffsetReader(header, item)(index), "DWORD frame offset", 0, 0xffffffff);
      const frame = object(call("getRawFramePointer", object(locked, "group header"), offset), "raw frame");
      // x86 loads the second point before the first, separately for X then Z.
      const bx = coordinate(frame, second, 0), ax = coordinate(frame, first, 0);
      const bz = coordinate(frame, second, 2), az = coordinate(frame, first, 2);
      const x = ax - bx, z = az - bz;
      write(index, x === 0 && z === 0 ? 9999 : round(Math.atan2(z, x) * 256 / (2 * Math.PI)));
      if (((Math.imul(z, z) + Math.imul(x, x)) | 0) < 500) write(index, 9999);
    }
    call("unlockRawFrameMemory", groupKey());
  }
  return { updateAlignment };
}
