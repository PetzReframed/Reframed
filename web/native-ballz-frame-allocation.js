import { createNativeCartesianBuffers } from "./native-cartesian-buffers.js";
import { createNativeReferenceLink, NATIVE_REFERENCE_LINK_VTABLE } from "./native-reference-link.js";

// Read-only PE/Capstone verification of original Petz 5.exe.
export const NATIVE_BALLZ_FRAME_ALLOCATION_EVIDENCE = Object.freeze({
  executableSha256: "908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab",
  ranges: [
    [0x4542e0, 0x4544ae, "0473a79c587ce872f29fbbf20a75a043ce5570f3887f9ea5bba4924fe94b7281"],
    [0x451110, 0x451188, "885a0b1ef87a358b30a7a1a43199f3d0aa8a1a4deada8032567f87937a46f5a6"],
    [0x48d270, 0x48d29b, "5bccead4b5616385932eed417dbc23018146ff1b01d547088fd0cca79c2c13c0"],
  ],
  pins: [
    [0x453f84, "e857030000"], [0x454314, "6850050000"],
    [0x454335, "8b9e50010000"], [0x454361, "e80a8f0300"],
    [0x45437e, "89b7e4000000"], [0x454384, "e887cdffff"],
    [0x454389, "8d83bd010000"], [0x45439d, "c70600000000"],
    [0x4543a6, "c7460400000000"], [0x4543ad, "894608"],
    [0x45442b, "8928"], [0x454443, "6a20"],
    [0x454461, "e81ad5feff"], [0x45446a, "8986307b0000"],
    [0x454483, "ff5204"], [0x454490, "e81be2feff"],
    [0x454499, "8986347b0000"],
  ],
});

// SetupBallzCache, exported at 4542e0; InitBallz calls it at 453f84,
// AFTER 450bb0 and BEFORE InitAddedBallz/LoadTextures. This is four SEPARATE
// 0x550 allocations, not one array allocation. Each capacity/count is the live
// field150 captured after its outer allocation, plus 0x1bd (445), wrapped i32.
// The inline constructor differs from 451510: retained capacity precedes its
// pointer/count, the retained token is published before 451110 clears state,
// and Cartesian pointer/count precede capacity. Do not substitute construct().
//
// setup(node) requires the existing four-slot field10cc array. It captures
// that table once and overwrites slots without freeing previous contents.
// allocateBallFrame(0x550,node) -> null or createNativeBallFrameStorage(bytes).
// Reuses that storage/retained pointer-token convention, reference links and
// Cartesian buffers. allocateBallFrameRetained(0x1c,frame),
// allocateRetainedReferences(0), allocateCartesianRecords(bytes,frame), and
// destroyRetainedReference(record,0) have the existing constructor contracts.
//
// Explicit synchronous host boundaries for the raw XMemory lifecycle:
// allocateRawFrameMemory(0x20,node) -> object|null                 [463ff0]
// constructRawFrameMemory(memory,null) -> constructed object     [441980]
// allocateRawFrameScratch(memory,0x3ba,0) -> ignored              [virtual+4]
// lockRawFrameScratch(memory,0,1) -> raw scratch object|null      [4426b0]
// Original vtable 5a8bac+4 is XMemory::XAllocate at 441b20.
// The host owns XMemory fields, application registration, OS allocation and
// locking, and raw byte aliases. 0x3ba=954 is FIXED, not field150-derived.
// No raw-frame constructor/zeroing is inferred. field7b30 publishes BEFORE
// allocation/lock, field7b34 AFTER lock; the latter may legitimately be null.
// No SEH cleanup/rollback, heap emulator, slot-index reset or raw sentinel reset.
const fail = name => { throw new Error(`Native Ballz frame allocation requires ${name}.`); };
const object = (value, name) => {
  if (!value || typeof value !== "object" || Array.isArray(value)) fail(name);
  return value;
};
const signed = (value, name) => {
  if (!Number.isInteger(value) || value < -0x80000000 || value > 0x7fffffff) fail(name);
  return value;
};
const call = (world, name, ...args) => {
  if (typeof world?.[name] !== "function") fail(name);
  const result = world[name].call(world, ...args);
  if (result && typeof result.then === "function") fail(`synchronous ${name}`);
  return result;
};

export function createNativeBallzFrameAllocation(world) {
  const buffers = createNativeCartesianBuffers(world);
  const links = createNativeReferenceLink(world);

  function construct(frame, baseCount) {
    if (!(frame?.state?.words instanceof Uint32Array) || frame.state.words.length !== 77) {
      fail("explicit BallFrame storage");
    }
    frame.fieldf4 = 0;
    const retained = call(world, "allocateBallFrameRetained", 0x1c, frame);
    if (retained !== null) {
      object(retained, "retained allocation or null");
      retained.field8 = 0;
      retained.field0 = null;
      retained.field4 = 0;
      retained.field0 = call(world, "allocateRetainedReferences", 0);
      const link = object(retained.fieldc, "embedded retained link");
      link.field8 = link;
      link.field4 = link;
      link.fieldc = null;
      link.field0 = NATIVE_REFERENCE_LINK_VTABLE;
    }
    const token = retained === null ? 0 : retained.pointerToken;
    if (!Number.isInteger(token) || token < 0 || token > 0xffffffff ||
        (retained !== null && token === 0)) fail("nonzero retained pointer token");
    frame.fieldf4 = token;
    for (let index = 0; index < 77; index++) frame.state.words[index] = 0;
    frame.fieldf4 = token;
    object(retained, "nonnull retained receiver at 45112d");
    const count = signed(retained.field4, "signed retained count");
    const records = retained.field0;
    for (let index = 0; index < (count >>> 0); index++) {
      call(world, "destroyRetainedReference", object(records?.[index], `retained record ${index}`), 0);
    }
    retained.field4 = 0;
    links.assign(retained.fieldc, null);
    frame.fieldb0 = -2;
    const capacity = (baseCount + 0x1bd) | 0;
    frame.field544 = null;
    frame.field548 = 0;
    frame.field54c = capacity;
    frame.field544 = call(world, "allocateCartesianRecords", Math.imul(capacity, 10) >>> 0, frame);
    frame.field10 = -1;
    frame.field130 = 0;
    buffers.resize(frame, frame.field54c);
    return frame;
  }

  function setup(node) {
    object(node, "XBallz receiver");
    const slots = node.field10cc;
    for (let index = 0; index < 4; index++) {
      const frame = call(world, "allocateBallFrame", 0x550, node);
      if (frame !== null) construct(frame, signed(node.field150, "signed field150"));
      if (!Array.isArray(slots) || index >= slots.length) fail(`existing frame slot ${index}`);
      slots[index] = frame;
    }
    let memory = call(world, "allocateRawFrameMemory", 0x20, node);
    if (memory !== null) {
      memory = call(world, "constructRawFrameMemory", object(memory, "raw XMemory allocation"), null);
    }
    node.field7b30 = memory;
    call(world, "allocateRawFrameScratch", object(memory, "nonnull XMemory receiver"), 0x3ba, 0);
    const scratch = call(world, "lockRawFrameScratch", object(node.field7b30, "live XMemory receiver"), 0, 1);
    if (scratch !== null) object(scratch, "raw scratch object or null");
    node.field7b34 = scratch;
    return node;
  }

  return { setup };
}
