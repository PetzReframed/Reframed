import {NATIVE_PETZ_INFO_REFERENCE_LINK_VTABLE} from './native-reference-link.js';
import { createNativeReferenceLink } from "./native-reference-link.js";
import { createNativeLnzConstruction } from "./native-lnz-construction.js";
import { nativeRuntimeMemoryFor } from "../shared/native-runtime-memory.js";
import { prepareNativePetzInfoStorage, nativePetzInfoTraits,
  prepareNativePetzInfoDescriptors } from "./native-petz-info-storage.js";

// Original EXE SHA256:
// 908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab.
// PetzInfo 4d7b10..4d7d1e, base 4d75e0..4d778d, LnZ aggregate
// 4c7100..4c71fa. Full-byte evidence: test_native_petz_info_construction.py.
//
// constructNativePetzInfo(info, world) constructs, never allocates, the supplied
// 0x5bc88 live allocation and returns that SAME object. No identity, resource,
// save, or untouched storage is invented. field1408 is the direct intrusive
// head, NOT a sprite virtual base. Byte fields use flag<offset>.
//
// Required synchronous services, this=world, checked only when reached:
// allocateNativePetConstruction(bytes) [463ff0] -> allocation or null.
//   Shared-heap raw allocations receive live typed views at their consumers.
//   Legacy0x18c Arrays contain nine live0x2c traits (missing records are
//   constructed in-place). Legacy0xdd8 requires an object;0x10 and0 permit opaque
//   objects/Arrays or null. Null at 0x18c fails at the native memset boundary;
//   null at 0xdd8 is a genuine supported branch and skips the 0x10 allocation.
// constructNativePetzInfoLnz(lnz, null) [46d9c0] and
// resetNativePetzInfoLnz(lnz) [46e930] are optional overrides of recovered bodies.
// Default LnZ construction shares this allocator; retained pointers use the
// shared heap token table or explicit legacy pointerToken metadata.
//
// Canonical storage: field9b0/5bbc0/5bbdc/5bbe8/5bbf4 are vectors with
// field0=allocation, field4=count, field8=capacity. field1414 is the LnZ
// aggregate AND its first LnZ receiver; its other LnZ receivers are embedded
// field1e274 and field3c4e8. Its field5a760 points to the descriptor allocation,
// whose fielddcc is another vector. Descriptor buffers field4/field44 hold
// 64/128 bytes. field50, field5bc44, field5bc6c are live byte buffers.
// Existing consumers' field462c/field12d10, startup limits field49c4..49d0,
// and flag5bc80 are accessors onto canonical storage, never snapshots.
// Failures preserve completed writes;
// JS contract errors do not pretend to perform C++ SEH destructor unwinding.
const table = address => Object.freeze({ address });
export const NATIVE_PETZ_INFO_VTABLES = Object.freeze({
  base: table(0x5b9d70), intermediate: table(0x5b9d80),
  root: table(0x5b9d90), headBase: table(0x5a76d0),
  head: table(0x5b9da4), reference: NATIVE_PETZ_INFO_REFERENCE_LINK_VTABLE, trait: table(0x5a95bc),
});

const fail = name => { throw new Error(`Native PetzInfo construction requires ${name}.`); };
const record = (value, name) => {
  if (!value || typeof value !== "object" || Array.isArray(value)) fail(name);
  return value;
};
const key = offset => `field${offset.toString(16)}`;
const embedded = (owner, offset) => {
  const name = key(offset);
  if (owner[name] === undefined) owner[name] = {};
  return record(owner[name], name);
};
const alias = (owner, name, get, set) =>
  Object.defineProperty(owner, name, { configurable: true, enumerable: true, get, set });
function zeroBytes(owner, offset, length) {
  const name = key(offset);
  if (owner[name] === undefined) owner[name] = new Uint8Array(length);
  const bytes = owner[name];
  if (!(bytes instanceof Uint8Array) || bytes.length < length) fail(`${name} live ${length}-byte buffer`);
  bytes.fill(0, 0, length);
  return bytes;
}

export function constructNativePetzInfo(info, world) {
  record(info, "PetzInfo allocation");
  const memory = nativeRuntimeMemoryFor(info);
  if (memory) prepareNativePetzInfoStorage(memory, info);
  const T = NATIVE_PETZ_INFO_VTABLES;
  const call = (name, ...args) => {
    if (typeof world?.[name] !== "function") fail(name);
    const result = world[name].call(world, ...args);
    if (result && typeof result.then === "function") fail(`synchronous ${name}`);
    return result;
  };
  const allocate = bytes => {
    const value = call("allocateNativePetConstruction", bytes);
    if (value !== null && (!value || typeof value !== "object")) fail("allocation object or null");
    return value;
  };
  const lnzConstruction = createNativeLnzConstruction(world);
  const constructLnz = lnz => world?.constructNativePetzInfoLnz === undefined
    ? lnzConstruction.construct(lnz, null) : call("constructNativePetzInfoLnz", lnz, null);
  const resetLnz = lnz => world?.resetNativePetzInfoLnz === undefined
    ? lnzConstruction.reset(lnz) : call("resetNativePetzInfoLnz", lnz);
  function vector(owner, offset, capacity, bytes) {
    const value = embedded(owner, offset);
    value.field0 = null;
    value.field4 = 0;
    value.field8 = capacity;
    value.field0 = allocate(bytes);
    return value;
  }
  function constructBase() {
    info.flag4 = 1;
    for (let offset = 8; offset <= 0x24; offset += 4) info[key(offset)] = 0;
    info.flag2c = 0;
    for (let offset = 0x30; offset <= 0x4c; offset += 4) info[key(offset)] = 0;
    const traits = vector(info, 0x9b0, 9, 0x18c);
    info.field9bc = 0;
    info.field0 = T.base;
    // 4cc500(9) cannot grow the freshly capacity-9 vector. 4cc600 first
    // memsets ALL nine records, then invokes 45b4e0 in ascending order.
    const allocation = nativePetzInfoTraits(traits.field0);
    if (!Array.isArray(allocation)) fail("0x18c live trait allocation Array (native memset)");
    for (let index = 0; index < 9; index++) {
      if (allocation[index] === undefined) allocation[index] = {};
      const trait = record(allocation[index], `trait ${index}`);
      for (let offset = 0; offset < 0x2c; offset += 4) trait[key(offset)] = 0;
    }
    for (let index = 0; index < 9; index++) {
      const trait = allocation[index];
      trait.field0 = T.trait;
      trait.field1c = 0;
      trait.field18 = 0;
      trait.field10 = 50;
      trait.field8 = 50;
      trait.field4 = 50;
      trait.field24 = 0;
      trait.field28 = 0;
    }
    traits.field4 = 9;
    // Virtual +10 is 45b590. Fresh mode +1c=0 excludes its timed mode-3
    // branch; these nine constants are already inside its [0,100] clamp.
    for (const [index, value] of [[0, 50], [1, 50], [3, 0], [4, 0], [5, 0],
      [6, 10], [2, 50], [7, 0], [8, 0]]) allocation[index].field4 = value;
    zeroBytes(info, 0x50, 0x960);
    info.flag9c1 = 0;
    info.flag9c0 = 0;
  }
  function constructLnzAggregate() {
    const aggregate = embedded(info, 0x1414);
    // Raw-offset consumers must observe host writes immediately.
    alias(info, "field462c", () => aggregate.field3218, value => { aggregate.field3218 = value; });
    alias(info, "field12d10", () => aggregate.field118fc, value => { aggregate.field118fc = value; });
    for (const [outer, inner] of [[0x49c4, 0x35b0], [0x49c8, 0x35b4],
      [0x49cc, 0x35b8], [0x49d0, 0x35bc]]) {
      alias(info, key(outer), () => aggregate[key(inner)], value => { aggregate[key(inner)] = value; });
    }
    constructLnz(aggregate);
    const second = embedded(aggregate, 0x1e274);
    constructLnz(second);
    const third = embedded(aggregate, 0x3c4e8);
    constructLnz(third);
    aggregate.field5a75c = 0;
    for (const lnz of [aggregate, second, third]) resetLnz(lnz);
    const descriptors = prepareNativePetzInfoDescriptors(allocate(0xdd8));
    if (descriptors === null) {
      aggregate.field5a760 = null;
      return;
    }
    record(descriptors, "0xdd8 descriptor allocation");
    for (let index = 0; index < 18; index++) {
      const descriptor = embedded(descriptors, index * 0xc4);
      descriptor.field0 = 0;
      zeroBytes(descriptor, 4, 64);
      zeroBytes(descriptor, 0x44, 128);
    }
    descriptors.fielddc8 = 0;
    vector(descriptors, 0xdcc, 2, 0x10);
    aggregate.field5a760 = descriptors;
  }

  constructBase();
  info.field0 = T.intermediate;
  info.field1404 = 0;
  const head = embedded(info, 0x1408);
  head.field8 = head;
  head.field4 = head;
  head.field0 = T.headBase;
  constructLnzAggregate();
  for (const offset of [0x5bb78, 0x5bb7c, 0x5bb80, 0x5bb84, 0x5bb88,
    0x5bb90]) info[key(offset)] = 0;
  info.field5bb94 = null;
  info.field5bb98 = 0;
  info.flag5bb9c = 0;
  info.flag5bbb0 = 1;
  info.flag5bbb1 = 0;
  info.flag5bbb2 = 0;
  info.field5bbb4 = null;
  info.field5bbb8 = null;
  info.field5bbbc = null;
  vector(info, 0x5bbc0, 0, 0);
  info.field5bbcc = 0;
  info.field5bbd0 = 0;
  info.field5bbd4 = 0;
  info.flag5bbd8 = 0;
  for (const offset of [0x5bbdc, 0x5bbe8, 0x5bbf4]) vector(info, offset, 0, 0);
  info.field5bc00 = 0;
  for (let index = 0; index < 4; index++) {
    const reference = embedded(info, 0x5bc04 + index * 0x10);
    reference.field8 = reference;
    reference.field4 = reference;
    reference.fieldc = null;
    reference.field0 = T.reference;
  }
  head.field0 = T.head;
  info.field5bc84 = 0;
  info.field0 = T.root;
  zeroBytes(info, 0x5bc44, 40);
  const flags = zeroBytes(info, 0x5bc6c, 24);
  alias(info, "flag5bc80", () => flags[20], value => { flags[20] = value; });
  const links = createNativeReferenceLink(world);
  for (let index = 0; index < 4; index++) {
    info[key(0x5bba0 + index * 4)] = 0;
    const reference = info[key(0x5bc04 + index * 0x10)];
    if (reference.fieldc !== null) {
      links.detach(reference);
      reference.fieldc = null;
    }
  }
  info.field5bb8c = 0;
  return info;
}
