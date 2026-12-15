import { createNativeCartesianPoseFrame } from "./native-cartesian-pose-cache.js";
import { createNativeCartesianBuffers } from "./native-cartesian-buffers.js";
import { createNativeReferenceLink, NATIVE_REFERENCE_LINK_VTABLE } from "./native-reference-link.js";

// Original Petz 5.exe SHA256:
// 908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab.
// Read-only PeFile + Capstone verified ranges (exclusive ends), SHA256:
// 451510..45163c BallFrameEx(unsigned):
// d4932f1eca732eda0db6eec8bc7b44ac160681f05dfb1b166eb6066e5d7a342e
// 45ad40..45ad56 embedded link constructor:
// aef90d5f35929fd4ac89fa88fc51298be794f683e3d704ae041fb050ab326a5e
// 45ad60..45ad9c retained clear:
// b7323af3ff063770aa033c137ce40d4143baab8fb8dbc59bd9e99f9fa150f7a0
// 453920..453ba1 XBallz constructor (IDENTIFICATION ONLY):
// b83c6abd604c5595195f594ca952d854046b4c64c22c98a7e4661be876bc6a55
// 4539f4..453a23 frame-slot prelude:
// 0c08698768eb3e29cc628e68d8c05f026392e493bba7213327e4e53cb7dfab7e
// 453afb..453b12 raw-scratch prelude:
// 7625c93ac8541c31e2843da6c8f3c63b27bb76b744aabd44c66013be7ac7a602
// Pins: 451539=89abe4000000 (pointer zero BEFORE allocation);
// 451570=e8cb970000 (45ad40 on retained+c); 451588=f3ab (77 DWORDs);
// 451592=e8c9970000 (45ad60 on retained); 45159d=e8de080300
// (481e80 on retained+c, resource NULL); 4515a2=c783a0000000feffffff;
// 4515d8=898644050000; 451616=f3ab; 45161d=f3aa;
// 451623=899648050000 (count LAST). 45ad42/45ad45 store previous/next
// before resource/vtable: this is NOT 45b1f0's zero-then-construct operation.
// 453a06=898ecc100000; 453a1d=898ed8100000; 453b0c=899e347b0000.
//
// createNativeBallFrameStorage(bytes): explicit aligned >=0x550 byte backing.
// Reuses the pose factory; bounds [0,c), padding [c,10), and radii [144,544)
// remain STALE during construction. Count/capacity alias bytes at 548/54c.
// As in native-cartesian-buffers, field544 is an allocation OBJECT/null,
// not a numeric pointer: bytes [544,548) are NOT its pointer representation.
// The host owns that pointer mapping; factory does not guess a stale pointer.
// fieldf4 is a uint32 retained pointer token, aliasing state.fielde4.
//
// createNativeBallFrameConstruction(world).construct(frame, unsignedCount)
// returns frame. Required synchronous hooks, checked only when reached:
// allocateBallFrameRetained(0x1c, frame) -> null or host-owned retained object:
//   { pointerToken: nonzero uint32, fieldc: embeddedLinkObject, ...staleFields }.
//   Register pointerToken in the host's retained registry before returning.
//   field0/4/8 are the retained vector's allocation/count/capacity; fieldc is
//   its embedded link, whose fieldc corresponds to retained.field18.
// allocateRetainedReferences(0) -> Array|null (native zero-byte 463ff0).
// allocateCartesianRecords(uint32(unsignedCount*10), frame) -> storage|null,
//   using createNativeCartesianRecordStorage; exact returned identity retained.
// destroyRetainedReference(record, 0) -> ignored, only if live retained count
//   was changed by the allocation hook; native 45ad60 calls virtual +8.
// Reference assignment reuses createNativeReferenceLink(world); its existing
// callbacks apply if the host supplies observable/mutating link properties.
// No allocator fallback, min-one policy, frame allocation, destructor, SEH
// unwinding or rollback. Exceptions leave the completed forward-write prefix.
//
// XBallz projections below are TWO DISJOINT PRELUDES, NOT its constructor.
// initializeFrameSlots requires an existing four-element node.field10cc Array;
// writes 9c8,7b28,7b2c and four NULL slots, stopping at 453a23 BEFORE the
// 469940(this+78e9,512) call and subsequent 512-entry basis initialization.
// initializeRawScratchPrelude writes 7b30=0,9a18=-7,7b34=NULL, stopping at
// 453b12 BEFORE abs/sin/divide/45b320 and 9a1c publication.
// Earlier XBallzData/smart-object/vector/basis construction and the intervening
// loop are caller prerequisites, NOT executed here. 453920 allocates NEITHER
// four BallFrameEx objects NOR raw scratch: all five pointers start NULL.
const fail = name => { throw new Error(`Native BallFrame construction requires ${name}.`); };
const object = (value, name) => {
  if (!value || typeof value !== "object" || Array.isArray(value)) fail(name);
  return value;
};
const word = (value, name) => {
  if (!Number.isInteger(value) || value < 0 || value > 0xffffffff) fail(name);
  return value;
};
const call = (world, name, ...args) => {
  if (typeof world?.[name] !== "function") fail(name);
  const result = world[name].call(world, ...args);
  if (result && typeof result.then === "function") fail(`synchronous ${name}`);
  return result;
};

// A presentation frame holds its Cartesian storage as a direct property.
// Only inspect frames created here so a foreign receiver never sees a
// speculative descriptor lookup before the checked depth comparisons.
const frames = new WeakSet();
export function nativeBallFramePoints(frame) {
  return frames.has(frame) ? Object.getOwnPropertyDescriptor(frame, 'field544')?.value : undefined;
}

export function createNativeBallFrameStorage(bytes) {
  if (!(bytes instanceof Uint8Array) || bytes.length < 0x550 || bytes.byteOffset % 4) {
    fail("aligned explicit frame bytes covering [0,550)");
  }
  const frame = createNativeCartesianPoseFrame(bytes);
  frames.add(frame);
  frame.field144 = new Int16Array(bytes.buffer, bytes.byteOffset + 0x144, 512);
  const data = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  for (const offset of [0x548, 0x54c]) {
    Object.defineProperty(frame, `field${offset.toString(16)}`, {
      enumerable: true,
      get: () => data.getInt32(offset, true),
      set: value => data.setInt32(offset, value, true),
    });
  }
  return frame;
}

export function createNativeBallFrameConstruction(world) {
  const links = createNativeReferenceLink(world);
  const buffers = createNativeCartesianBuffers(world);

  function clearRetained(retained) {
    const list = object(retained, "a nonnull retained receiver for 45ad60");
    const count = list.field4;
    const storage = list.field0;
    if (!Number.isInteger(count) || count < -0x80000000 || count > 0x7fffffff) {
      fail("signed retained count");
    }
    for (let index = 0; index < (count >>> 0); index++) {
      const record = object(storage?.[index], `retained record ${index}`);
      call(world, "destroyRetainedReference", record, 0);
    }
    list.field4 = 0;
  }

  function construct(frame, count) {
    word(count, "unsigned constructor count");
    if (!(frame?.state?.words instanceof Uint32Array) || frame.state.words.length !== 77) {
      fail("a byte-backed Cartesian frame");
    }
    frame.fieldf4 = 0;
    const retained = call(world, "allocateBallFrameRetained", 0x1c, frame);
    if (retained !== null) {
      object(retained, "retained allocation or null");
      retained.field0 = null;
      retained.field4 = 0;
      retained.field8 = 0;
      retained.field0 = call(world, "allocateRetainedReferences", 0);
      const link = object(retained.fieldc, "embedded retained+c link");
      link.field8 = link;
      link.field4 = link;
      link.fieldc = null;
      link.field0 = NATIVE_REFERENCE_LINK_VTABLE;
    }
    for (let index = 0; index < 77; index++) frame.state.words[index] = 0;
    const token = retained === null ? 0 : word(retained.pointerToken, "retained pointer token");
    if (retained !== null && token === 0) fail("nonzero retained pointer token");
    frame.fieldf4 = token;
    clearRetained(retained);
    links.assign(retained.fieldc, null);
    frame.fieldb0 = -2;
    frame.field54c = count | 0;
    frame.field544 = null;
    frame.field548 = 0;
    frame.field544 = call(world, "allocateCartesianRecords", Math.imul(count, 10) >>> 0, frame);
    frame.field10 = -1;
    frame.field130 = 0;
    buffers.resize(frame, frame.field54c);
    return frame;
  }

  function initializeFrameSlots(node) {
    object(node, "XBallz receiver");
    node.field9c8 = 0;
    node.field7b28 = 0;
    node.field7b2c = 0;
    for (let index = 0; index < 4; index++) {
      const slots = node.field10cc;
      if (!Array.isArray(slots) || index >= slots.length) fail(`existing frame slot ${index}`);
      slots[index] = null;
    }
    return node;
  }

  function initializeRawScratchPrelude(node) {
    object(node, "XBallz receiver");
    node.field7b30 = 0;
    node.field9a18 = -7;
    node.field7b34 = null;
    return node;
  }

  return { construct, initializeFrameSlots, initializeRawScratchPrelude };
}
