import { nativeRawFrameOffsetReader, nativeRawFrameStorageData } from "./native-raw-frame-storage.js";
import { readNativeBallzDword } from "./native-ballz-storage.js";
import { nativeRuntimeMemoryFor } from "../shared/native-runtime-memory.js";
// XBallzData::GetRawFramePtr, 451f80..452572 (1522 bytes), read-only x86.
// Petz 5.exe: 8679424 bytes, SHA256
// 908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab.
// Body SHA256: bf5f82eeed0ba07eedaa1cae67f8c28e58f3e1b036f2355dc4dbe569f67413aa.
// Pins: 451fa9=8b8158010000; 45203b=2bd9; 45204d=8b9738010000;
// 452080=890dc0316600; 452086=8b94b096040000; 4520ed=89bcb096040000;
// 452148=e893fbfeff; 452161=e84a05ffff; 4521d5=3bc8; 452246=663d0f00;
// 4522c3=ff1560735a00; 4523b6=e875e7ffff; 4523c1=8b470c;
// 4523d5=8bb4b196040000; 45254f=8bb49a660c0000; 452558=e8a301ffff;
// 45256f=c20400.
// EH pins: 45234c=e8af03ffff; 452351=8b8cbe96040000; 452360=ff10;
// 452365=c784be9604000000000000; 452376=e88503ffff; 4523f8=e80303ffff;
// 452440=a3c4966600; 452445=c705c096660000000000;
// 4524a0=8915c0316600; 4524ae=c705c096660007000000.
//
// Stable nonempty string keys identify nodes/groups/memory; null/0 are absent.
// getRawFrameNode(actor,key) returns a LIVE node: field4 next key, signed
// field158 first/field154 count, field138 group-index array, field164 header
// memory key, fieldc base object with field180 manager key, field10 source
// memory key, field14/field118 byte-string path segments.
// lockRawFrameMemory(actor,key,write,discard) returns a LIVE header or null/0.
// Node headers expose field496 group keys and fieldc66 unsigned DWORD offsets.
// Group headers expose signed field0 declared size, signed-short field4 version,
// and field6 byte-string signature (a JS string has an implicit trailing NUL).
// getRawFrameMemory(actor,key) returns a LIVE record with signed field8 size.
// allocateRawFrameGroup(actor,nodeKey) owns allocation AND the XBallGroup
// constructor, including its live source/base reads; returns a group key/null.
// loadRawFrameGroup(actor,key,path,"rb",2,true) owns XLoadFromFile.
// modifyRawBallzData(actor,nodeKey,index) owns 450b30.
// touchRawFrameGroup(actor,nodeKey,key) owns maintenance AFTER our live base
// field180 gate and header slot reread. It must not gate again.
// getRawFramePointer(actor,lockedGroupHeader,offset) returns a LIVE {points:[]}.
// unlockRawFrameMemory(actor,key) unlocks ONLY the node header on success.
// destroyRawFrameGroup(actor,key,1) owns the validation-catch virtual deletion.
// getRawFrameErrorState(actor) returns mutable {parameter,code}.
// getRawFrameGenerationState(actor) returns mutable
// {lastBdtFileNotFoundBase,lastBdtLoadErrorCode}, globals 6631c0/6696c4.
// Only lastBdtFileNotFoundBase resets on cold entry. A typed load error6/14
// saves the LIVE error state's code to lastBdtLoadErrorCode, clears state.code,
// stores the live node.fieldc base identity, copies the path, then sets code7.
// Callbacks throwing NativeRawFrameCacheError MUST first publish native error
// globals: native catch handlers ignore the caught payload and rethrow globals.
// All callbacks are synchronous and actor-first, with world as their receiver.
//
// Verified MSVC EH: 595ccb -> FuncInfo 5d9768; try table 5d97b0 maps states
// 0..1 to 4523ef and state 3 to 45233b (handlers 5d97d8/5d97e8).
// Typed validation cleanup 45233b..4523af and load catch 4523ef..4524e8
// are implemented ONLY for NativeRawFrameCacheError. Arbitrary JS observation
// errors are never cleaned up/remapped. The post-load lock/error6 and Modify
// lie OUTSIDE these try regions. Handler failures do not re-enter the handler.
// Remaining boundaries: allocation callback owns constructor unwind/free
// 595cc0, including partial allocation on failure. Native diagnostic calls
// 4098f0 and their possible side effects are not modeled. No generic MSVC/SEH
// machinery is emulated. An allocation error6/14 before filename construction
// leaves the native catch path buffer uninitialized: we preserve prior handler
// writes, then fail explicitly instead of inventing a filename.
// Null dereferences, malformed rings/arrays and overflowing 260-byte path
// buffers are explicit observation errors, not fabricated XApex error codes.
export const NATIVE_RAW_FRAME_SIGNATURE =
  "PFM_[V4.015] (c) 1999 The Learning Company Properties, Inc. (Hi Mom, indeed!)";

export class NativeRawFrameCacheError extends Error {
  constructor(code, parameter) {
    super(`Native raw frame cache XApex 0x${code.toString(16)}: ${parameter}`);
    this.name = "NativeRawFrameCacheError";
    this.nativeCode = code;
    this.code = code;
    this.parameter = parameter;
  }
}

export function createNativeRawFrameCache(actor, world) {
  const fail = message => { throw new Error(`Native raw frame cache ${message}.`); };
  const absent = value => value === null || value === 0;
  const key = (value, name, nullable = false) => {
    if (nullable && absent(value)) return value;
    if (!(typeof value === "string" && value.length) && !nativeRuntimeMemoryFor(value)) fail(`requires ${name} key`);
    return value;
  };
  const object = (value, name) => {
    if (!value || typeof value !== "object" || Array.isArray(value)) fail(`requires ${name}`);
    return value;
  };
  const integer = (value, name, low = -0x80000000, high = 0x7fffffff) => {
    if (!Number.isInteger(value) || value < low || value > high) fail(`requires ${name}`);
    return value;
  };
  const call = (name, ...args) => {
    if (typeof world?.[name] !== "function") fail(`requires ${name}`);
    const result = world[name](actor, ...args);
    if (result && typeof result.then === "function") fail(`requires synchronous ${name}`);
    return result;
  };
  const indexed = (array, index, name) => {
    if (!Array.isArray(array) && !ArrayBuffer.isView(array)) fail(`requires ${name} array`);
    integer(index, `${name} index`, 0);
    if (!Number.isInteger(array.length) || index >= array.length) fail(`requires ${name}[${index}]`);
    return array;
  };
  const item = (array, index, name) => {
    const value = indexed(array, index, name)[index];
    if (value === undefined) fail(`requires ${name}[${index}]`);
    return value;
  };
  const bytes = (value, name) => {
    if (value instanceof Uint8Array) {
      const end = value.indexOf(0);
      if (end < 0) fail(`requires ${name} terminated bytes`);
      value = String.fromCharCode(...value.subarray(0,end));
    }
    if (typeof value !== "string") fail(`requires ${name} byte string`);
    const result = value.split("\0", 1)[0];
    for (let i = 0; i < result.length; i++) {
      if (result.charCodeAt(i) > 255) fail(`requires ${name} byte string`);
    }
    return result;
  };
  const readGroupIndex = (array, index) => item(array, index, "field138");
  const groupAt = (header, index) => key(item(header.field496, index, "field496"), "group", true);
  const errorState = () => object(call("getRawFrameErrorState"), "error state");
  const throwState = state => {
    throw new NativeRawFrameCacheError(integer(state.code, "native error code"), state.parameter);
  };
  const nativeError = (code, parameter) => {
    const state = errorState();
    state.parameter = parameter;
    state.code = code;
    throwState(state);
  };

  function acquire(rootKey, frame) {
    key(rootKey, "root");
    integer(frame, "signed frame");
    let nodeKey = rootKey, node;
    let visited = new Set(), steps = 0;
    // The selected nonroot receives a NEW GetRawFramePtr call. Re-read its
    // range instead of shortcutting directly to its lock path.
    while (true) {
      if (++steps > 65536) fail("ring/redispatch exceeds 65536 observations");
      key(nodeKey, "node");
      if (visited.has(nodeKey)) fail("requires a ring returning to its root");
      visited.add(nodeKey);
      node = object(call("getRawFrameNode", nodeKey), "node");
      const first = integer(node.field158, "field158");
      if (frame >= first &&
          frame < ((first + integer(node.field154, "field154")) | 0)) {
        if (nodeKey === rootKey) break;
        rootKey = nodeKey;
        visited = new Set();
      } else {
        nodeKey = node.field4;
        if (nodeKey === rootKey) nativeError(0x24, String(frame));
      }
    }

    const localFrame = (frame - integer(node.field158, "field158")) | 0;
    const header = object(call("lockRawFrameMemory",
      key(node.field164, "header memory"), false, false), "locked node header");
    const groupIndex = integer(readNativeBallzDword(node.field138, localFrame, readGroupIndex), "group index", 0);
    const warmKey = groupAt(header, groupIndex);
    let groupHeader = null;
    if (!absent(warmKey)) {
      groupHeader = call("lockRawFrameMemory", warmKey, true, false);
      if (!absent(groupHeader)) object(groupHeader, "locked group header");
    }
    if (absent(groupHeader)) {
      const generation = object(call("getRawFrameGenerationState"), "generation state");
      generation.lastBdtFileNotFoundBase = null;
      const coldKey = groupAt(header, groupIndex);
      let path;
      try {
        if (absent(coldKey)) {
          const allocated = key(call("allocateRawFrameGroup", nodeKey), "allocated group", true);
          // The slot address is read again after allocation; the callback may
          // have replaced the field496 array or written the old slot.
          indexed(header.field496, groupIndex, "field496")[groupIndex] = allocated;
        }
        const loadKey = groupAt(header, groupIndex);
        path = bytes(node.field14, "field14") +
          bytes(node.field118, "field118") + `${groupIndex}.bdt`;
        if (path.length >= 260) fail("path exceeds native 260-byte buffer");
        key(loadKey, "load group");
        call("loadRawFrameGroup", loadKey, path, "rb", 2, true);
      } catch (error) {
        if (!(error instanceof NativeRawFrameCacheError)) throw error;
        call("unlockRawFrameMemory", key(node.field164, "header memory"));
        const state = errorState();
        const code = integer(state.code, "native error code");
        if (code !== 6 && code !== 14) throwState(state);
        generation.lastBdtLoadErrorCode = code;
        state.code = 0;
        generation.lastBdtFileNotFoundBase = node.fieldc;
        if (path === undefined) fail("requires constructed load path in native catch");
        state.parameter = path;
        state.code = 7;
        throwState(state);
      }
      groupHeader = call("lockRawFrameMemory",
        key(groupAt(header, groupIndex), "load result group"), false, false);
      if (absent(groupHeader)) nativeError(6, path);
      object(groupHeader, "locked group header");
      const validatedKey = key(groupAt(header, groupIndex), "validated group");
      try {
        const memory = object(call("getRawFrameMemory", validatedKey), "group memory");
        const size = integer(memory.field8, "signed field8 size");
        if (integer(groupHeader.field0, "signed declared size") > size) nativeError(9, path);
        if (integer(groupHeader.field4, "version short", -32768, 32767) !== 15) nativeError(10, path);
        if (bytes(groupHeader.field6, "signature") !== NATIVE_RAW_FRAME_SIGNATURE) nativeError(9, path);
      } catch (error) {
        if (!(error instanceof NativeRawFrameCacheError)) throw error;
        const unlockGroup = groupAt(header, groupIndex);
        if (!absent(unlockGroup)) {
          call("unlockRawFrameMemory", unlockGroup);
          const destroyGroup = groupAt(header, groupIndex);
          if (!absent(destroyGroup)) call("destroyRawFrameGroup", destroyGroup, 1);
        }
        indexed(header.field496, groupIndex, "field496")[groupIndex] = 0;
        call("unlockRawFrameMemory", key(node.field164, "header memory"));
        throwState(errorState());
      }
      call("modifyRawBallzData", nodeKey, groupIndex);
    }

    const base = object(node.fieldc, "base");
    if (!absent(key(base.field180, "base manager", true))) {
      call("touchRawFrameGroup", nodeKey, key(groupAt(header, groupIndex), "touched group"));
    }
    // x86 captures the unlock receiver BEFORE reading the final live offset.
    const unlockKey = key(node.field164, "header memory");
    const offset = integer(nativeRawFrameOffsetReader(header, item)(localFrame),
      "DWORD frame offset", 0, 0xffffffff);
    const pointer = object(call("getRawFramePointer", groupHeader, offset), "raw frame pointer");
    // Internally branded, frozen frames guarantee the points array. Don't
    // build it for a packed read. Host-supplied pointers still need checking.
    if (!nativeRawFrameStorageData(pointer) && !Array.isArray(pointer.points)) fail("requires raw frame points");
    call("unlockRawFrameMemory", unlockKey);
    return pointer;
  }
  return { acquire };
}
