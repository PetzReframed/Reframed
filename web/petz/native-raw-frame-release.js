import { readNativeBallzDword } from "./native-ballz-storage.js";
import { nativeRuntimeMemoryFor } from "../shared/native-runtime-memory.js";
// Original Petz 5.exe: 8679424 bytes; SHA256
// 908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab.
// Direct PeFile + capstone verification; exclusive-end spans exclude alignment:
// ReleaseRawFramePtr 452580..45263c (188 bytes):
// 6aa509a95a8c5c90cb80eafe2b1bc90005cb8db605dad6c8e48365a93f6dce82.
// GetRawFramePtr maintenance through actual return 4523c1..452572 (433 bytes):
// 393eaa72cd85602d7af7fb059ac158444e3811e1d01b4c7aa9254366e7b97052.
// That span contains out-of-line acquisition EH code, not executed by touch.
// XBallGroup::Attach 4517b0..4517ea (58 bytes):
// f5c04262a0d1917dee6884f2e07e312c3fdc8c11318ca63a8b10f2c540950a8a.
// XBallGroup::Detach 451790..4517ad (29 bytes):
// fb0f16407240880561b6be5b48c65d505a28663c18018d59c087de056a0c6889.
// XBallGroup free-memory override 4518e0..4518ff (31 bytes):
// bd7afcb247ec4e04136c0b401e4fafdb38dc57124706d80246e00b77a0755e4e.
// Pins: 4525ad=8bf8; 452612=e89900ffff; 452627=e8d400ffff;
// 45262c=8b8f64010000; 452639=c20400; 4524f1=ff5204;
// 4524ff=7642; 45251c=7f07; 452522=ff5208; 452533=8b462c;
// 45253e=77cf; 45256f=c20400; 4517c3=895034; 4517dd=897108.
// Free pins: 4518e0=8b5124; 4518e8=7410; 4518ea=8b412c;
// 4518ed=8b5108; 4518f1=8b7034; 4518f4=2bf2; 4518f6=897034;
// 4518fa=e9d101ffff (tail-call XMemory free at 441ad0).
// Link vtable 5a94c4..5a94cc = 90174500b0174500:
// 77e95ce763bcd9bf345e08cd791a0342265fdd675571e9709084635ae20dc9c9.
// Memory vtable 5a94b4..5a94c0 = f0824500b0184500e0184500:
// 9ce44a0f1947cfbc90d93ea069d7323d6171b156e2b3213c86b689e08c8085b2.
//
// All pointer identities are stable nonempty string keys; 0/null are NULL.
// getRawFrameNode/getRawFrameMemory(actor,key) return actual LIVE records.
// Embedded +20 links are represented by their owner's memory key: field24 is
// next, field28 previous. A detached group has both fields equal to its key.
// Thus group and manager links cannot be confused with node.field4 ring links.
// group.field8 is byte size, fieldc signed lockcount, field2c manager key;
// manager.field34/current and field38/maximum are unsigned DWORD byte counts.
// lockRawFrameMemory(actor,key,false,false) returns a live header.field496
// group-key array. node.field138 is the live frame-to-group index array.
// unlockRawFrameMemory(actor,key) and freeRawFrameMemory(actor,key) are required
// synchronous hooks when reached. The verified 4518e0 virtual override below
// subtracts group size from its live manager iff linked, BEFORE calling the
// 441ad0 underlying-memory boundary. freeRawFrameMemory only frees underlying
// memory and supplies its live header/size observations; it MUST NOT subtract
// manager usage again or silently succeed without releasing memory.
// touch begins AFTER acquisition's live base.field180 gate and header slot
// reread; it does not lock/unlock or repeat those acquisition-owned accesses.
// Missing frames set getRawFrameErrorState(actor).parameter/code and throw.
// Host errors keep the native completed prefix; no invented finally/unlocks,
// rollback, or C++ diagnostic/SEH emulation. Malformed traversals are bounded.
const fail = name => { throw new Error(`Native raw frame release requires ${name}.`); };
const record = (value, name) => {
  if (!value || typeof value !== "object" || Array.isArray(value)) fail(name);
  return value;
};
const key = value => {
  if (!(typeof value === "string" && value.length) && !nativeRuntimeMemoryFor(value)) fail("a stable nonempty string key");
  return value;
};
const pointer = value => value === 0 || value === null ? value : key(value);
const signed = (value, name) => {
  if (!Number.isInteger(value) || value < -0x80000000 || value > 0x7fffffff) fail(`signed ${name}`);
  return value;
};
const dword = (value, name) => {
  if (!Number.isInteger(value) || value < -0x80000000 || value > 0xffffffff) fail(`DWORD ${name}`);
  return value >>> 0;
};
const indexAt = (array, index, name) => {
  if ((!Array.isArray(array) && !ArrayBuffer.isView(array))
    || index < 0 || index >= array.length) fail(`${name}[${index}]`);
  return array[index];
};
const readGroupIndex = (array, index) => indexAt(array, index, "field138");
const traversalLimit = 65536;

export function createNativeRawFrameRelease(actor, world) {
  const call = (name, ...args) => {
    if (typeof world?.[name] !== "function") fail(name);
    const result = world[name].call(world, actor, ...args);
    if (result && typeof result.then === "function") fail(`synchronous ${name}`);
    return result;
  };
  const node = k => record(call("getRawFrameNode", key(k)), "a live raw frame node");
  const memory = k => record(call("getRawFrameMemory", key(k)), "a live raw frame memory");

  function release(rootKey, frame) {
    let receiver = key(rootKey), cursor = receiver;
    signed(frame, "frame");
    let traversed = 0;
    for (;;) {
      if (++traversed > traversalLimit) fail("a bounded frame ring");
      const current = node(cursor), first = signed(current.field158, "field158");
      if (frame >= first && frame < ((signed(current.field154, "field154") + first) | 0)) {
        // Native tail-recursive receiver selection repeats the range test.
        if (cursor !== receiver) { receiver = cursor; continue; }
        const localIndex = (frame - signed(current.field158, "field158")) | 0;
        const header = record(call("lockRawFrameMemory", key(current.field164), false, false),
          "a locked raw frame header");
        const groupIndex = signed(readNativeBallzDword(current.field138, localIndex, readGroupIndex), "group index");
        const groupKey = key(indexAt(header.field496, groupIndex, "field496"));
        call("unlockRawFrameMemory", groupKey);
        call("unlockRawFrameMemory", key(current.field164));
        return;
      }
      cursor = key(current.field4);
      if (cursor === receiver) {
        const state = record(call("getRawFrameErrorState"), "a live raw frame error state");
        state.parameter = String(frame);
        state.code = 0x24;
        const error = new Error(`Native raw frame release: frame ${frame} was not found (0x24).`);
        error.code = state.code;
        error.nativeCode = state.code;
        error.parameter = state.parameter;
        throw error;
      }
    }
  }

  function detach(groupKey, group) {
    const next = pointer(group.field24);
    if (next !== groupKey) {
      const previous = pointer(group.field28);
      memory(next).field28 = previous;
      // The original reloads both links after the first neighbor write.
      const reloadedPrevious = pointer(group.field28);
      const reloadedNext = pointer(group.field24);
      memory(reloadedPrevious).field24 = reloadedNext;
      group.field28 = groupKey;
      group.field24 = groupKey;
    }
  }

  function freeGroup(groupKey, group) {
    if (pointer(group.field24) !== groupKey) {
      const managerKey = pointer(group.field2c);
      const size = dword(group.field8, "field8");
      const manager = memory(managerKey);
      manager.field34 = (dword(manager.field34, "field34") - size) >>> 0;
    }
    call("freeRawFrameMemory", groupKey);
  }

  function touch(nodeKey, groupKey) {
    key(nodeKey);
    key(groupKey);
    const group = memory(groupKey);
    // The target argument is captured before the virtual Attach call.
    const targetKey = pointer(group.field2c);
    if (pointer(group.field24) === groupKey) {
      const managerKey = pointer(group.field2c);
      const size = dword(group.field8, "field8");
      const manager = memory(managerKey);
      manager.field34 = (dword(manager.field34, "field34") + size) >>> 0;
      if (pointer(group.field24) !== groupKey) detach(groupKey, group);
    } else {
      detach(groupKey, group);
    }
    const target = memory(targetKey);
    const nextKey = pointer(target.field24);
    group.field24 = nextKey;
    memory(nextKey).field28 = groupKey;
    group.field28 = targetKey;
    target.field24 = groupKey;

    let managerKey = pointer(group.field2c), manager = memory(managerKey);
    let overBudget = dword(manager.field34, "field34") > dword(manager.field38, "field38");
    if (!overBudget) return;
    let candidateKey = pointer(manager.field28), traversed = 0;
    do {
      if (candidateKey === groupKey || candidateKey === managerKey) return;
      if (++traversed > traversalLimit) fail("a bounded cache group ring");
      const candidate = memory(candidateKey);
      if (signed(candidate.fieldc, "fieldc") <= 0) freeGroup(candidateKey, candidate);
      // Eviction may change this link and even the current group's manager.
      candidateKey = pointer(candidate.field28);
      managerKey = pointer(group.field2c);
      manager = memory(managerKey);
      overBudget = dword(manager.field34, "field34") > dword(manager.field38, "field38");
    } while (overBudget);
  }

  return { release, touch };
}
