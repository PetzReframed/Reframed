import { nativeRuntimeMemoryFor } from '../shared/native-runtime-memory.js';

// Original Petz 5.exe (8679424 bytes), SHA256:
// 908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab.
// Exclusive-end spans, including RET and excluding alignment:
// XBallzData constructor 452af0..452bd0 (224 bytes):
// a1d41583e49a44d13efb0d1d4f63d6341aca808372bf5319e3a46d3bd87bd1a9.
// Scalar deleting destructor 452bd0..452bee (30 bytes):
// 448351506309f8a63f3f93e28d051df3969bd19e35096233f5b20081d9f0d436.
// XBallzData destructor 452bf0..452d05 (277 bytes):
// cd64a00288331d82c6b4219f602a040fdd9d0bfd3512d3f4f02351fb8bd00009.
// Pins: 452b0e=c706ac765a00; 452b73=c706d4945a00;
// 452bd3=e818000000; 452bd8=f644240801; 452be0=e8fb130100;
// 452c0e=c706d4945a00; 452c42=8db896040000; 452c52=ff10;
// 452c54=891f; 452c56=8b865c010000; 452c65=8b8e64010000;
// 452c6b=e890fafeff; 452c71=8b8e64010000; 452cd2=8b4604;
// 452cd5=c706ac765a00; 452ce2=894808; 452ce5=8b5608;
// 452ce8=8b4604; 452ceb=894204; 452cee=897608; 452cf1=897604.
// Vtable 5a94d4..5a94e0: e032400000334000d02b4500 (slot +8=452bd0),
// SHA256 79d7d110bf89236362c73a0db894e21ecbaf89f6b2c862ce108e25e85ffbb7f8.
//
// Node pointers are canonical nonempty string or positive uint32 registry keys.
// getFrameDataNode(actor, key) returns the actual live record, never a snapshot.
// field4/field8 are next/previous keys; field0 is the raw vtable DWORD.
// field164/field10 are memory pointers, field144/field138 allocation pointers:
// nonempty string/uint32 tokens, objects, or null. Native zero stores write 0;
// null and 0 both mean NULL. field15c is a live signed cached-frame count.
// lockFrameDataMemory(actor, memory, true, false) returns null or a live header
// whose field496 is the actual mutable pointer array (native UNALIGNED +496).
// The array allocation is retained, not recopied/re-resolved after callbacks.
// Other synchronous hooks: unlockFrameDataMemory(actor, memory),
// destroyFrameDataCache(actor, cache, 1), destroyFrameDataMemory(actor, memory, 1),
// freeFrameDataAllocation(actor, pointer), freeFrameDataNode(actor, nodeKey).
// Only reached hooks/fields are required. destroy returns the original key;
// only flags&1 frees the node, after destruction and unlinking.
// Ordinary JS exceptions preserve partial writes; they are not native SEH.
// Verified SEH: 595d34 -> FuncInfo 5d9830, unwind map 5d9850:
// state 2 -> 1: 595d26 -> 482160(this+144); 1 -> 0: 595d18 ->
// 482160(this+138); 0 -> -1: 595d10 -> 4acbf0(this).
// This native member/base unwind is outside the ordinary-JS-error contract:
// no speculative catch/finally, implicit unlock, rollback, or emergency free.
const fail = name => { throw new Error(`Native frame data destruction requires ${name}.`); };
const record = (value, name) => {
  if (!value || typeof value !== "object" || Array.isArray(value)) fail(name);
  return value;
};
const token = value => Boolean(nativeRuntimeMemoryFor(value)) || (typeof value === "string" && value.length > 0)
  || (Number.isInteger(value) && value > 0 && value <= 0xffffffff);
const nodeKey = value => {
  if (!token(value)) fail("a canonical non-null node key");
  return value;
};
const linkPointer = value => {
  if (value !== null && value !== 0 && !token(value)) fail("a canonical link pointer");
  return value;
};
const pointer = (value, name) => {
  if (value !== null && value !== 0 && !token(value)
    && (typeof value !== "object" || !value)) fail(`${name} pointer or null`);
  return value;
};
const isNull = value => value === null || value === 0;
const count = node => {
  const value = node.field15c;
  if (!Number.isInteger(value) || value < -0x80000000 || value > 0x7fffffff) fail("signed field15c");
  return value;
};

export function createNativeFrameDataDestruction(actor, world) {
  const call = (name, ...args) => {
    const callback = world?.[name];
    if (typeof callback !== "function") fail(name);
    const result = callback.call(world, actor, ...args);
    if (result && typeof result.then === "function") fail(`synchronous ${name}`);
    return result;
  };
  const lookup = key => record(call("getFrameDataNode", nodeKey(key)), "a live frame data node");

  function destroy(key, flags) {
    nodeKey(key);
    if (!Number.isInteger(flags) || flags < -0x80000000 || flags > 0xffffffff) fail("DWORD deleting flags");
    const node = lookup(key);
    node.field0 = 0x5a94d4;
    const initialMemory = pointer(node.field164, "field164");
    if (!isNull(initialMemory)) {
      const header = call("lockFrameDataMemory", initialMemory, true, false);
      if (header !== null) {
        record(header, "a lock header or null");
        if (count(node) > 0) {
          const slots = header.field496;
          if (!Array.isArray(slots)) fail("a live field496 pointer array");
          let index = 0;
          do {
            const cache = pointer(slots[index], `field496[${index}]`);
            if (!isNull(cache)) {
              call("destroyFrameDataCache", cache, 1);
              slots[index] = 0;
            }
            const liveCount = count(node);
            index++;
            if (index >= liveCount) break;
          } while (true);
        }
        call("unlockFrameDataMemory", pointer(node.field164, "field164"));
      }
      const memory = pointer(node.field164, "field164");
      if (!isNull(memory)) {
        call("destroyFrameDataMemory", memory, 1);
        node.field164 = 0;
      }
    }
    const memory = pointer(node.field10, "field10");
    if (!isNull(memory)) {
      call("destroyFrameDataMemory", memory, 1);
      node.field10 = 0;
    }
    const headings = pointer(node.field144, "field144");
    if (!isNull(headings)) {
      call("freeFrameDataAllocation", headings);
      node.field144 = 0;
    }
    const allocation = pointer(node.field138, "field138");
    if (!isNull(allocation)) {
      call("freeFrameDataAllocation", allocation);
      node.field138 = 0;
    }
    // EAX/next is read BEFORE the base-vtable store; the second splice reloads
    // both pointers after the first neighbor store, preserving alias effects.
    const next = node.field4;
    node.field0 = 0x5a76ac;
    if (next !== key) {
      const previous = node.field8;
      lookup(next).field8 = linkPointer(previous);
      const reloadedPrevious = node.field8;
      const reloadedNext = node.field4;
      lookup(reloadedPrevious).field4 = linkPointer(reloadedNext);
      node.field8 = key;
      node.field4 = key;
    }
    if (flags & 1) call("freeFrameDataNode", key);
    return key;
  }

  return { destroy };
}
