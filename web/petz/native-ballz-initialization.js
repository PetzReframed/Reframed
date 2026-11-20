import { createNativeReferenceLink } from "./native-reference-link.js";
import { NATIVE_LNZ_VTABLES } from "./native-lnz-construction.js";
import { createNativeBaseBallSizes } from "./native-base-ball-sizes.js";
import { createNativeBallzFrameAllocation } from "./native-ballz-frame-allocation.js";
import { createNativeAddedBallInitialization } from "./native-added-ball-initialization.js";
import { createNativeRawMemory, NATIVE_RAW_MEMORY_VTABLE } from "./native-raw-memory.js";
import { createNativeBallzHeader } from "./native-ballz-header.js";
import { createNativeBallzTextures } from "./native-ballz-textures.js";
import { nativeRuntimeMemoryFor } from "../shared/native-runtime-memory.js";
import { prepareNativeBallzStorage, nativeBallzFrameStorage, nativeBallzRetainedStorage,
  nativeBallzCartesianStorage } from "./native-ballz-storage.js";

// Read-only Petz 5.exe evidence (complete bodies, not prefixes) lives in
// test_native_ballz_initialization.py. 453920 constructs 0xb220 bytes;
// 453e50 is Init(path, LnZ*, name), returning void, NOT a success predicate.
//
// createNativeBallzInitialization(actor, world).construct(receiver, source)
// returns receiver; .init(receiver,path,lnz,name) returns undefined.
// Path/name accept ANSI strings or NUL-terminated Array/Uint8Array bytes.
// Source is execution.field4 (0/null both mean native NULL), NOT the actor. XBallzData's fieldc is receiver
// itself. field168 is the live intrusive head; field174 aliases head.fieldc.
// Native vectors 138/144/10dc retain pointer/count/capacity in adjacent fields.
// Embedded arrays use live Arrays/typed arrays; absent UNWRITTEN cells are
// holes, not invented zero values. field10e8 has 512 0x34-byte records with
// field0/4/8/c and three XYZ rows at field10/1c/28. Existing backing survives.
//
// Required synchronous services (this=world), reached lazily:
// allocateNativePetConstruction(bytes) -> object/Array/null (three 0-byte
// allocations, in order 138,144,10dc; null is retained, NOT a constructor fault).
// invokeNativeBallzSourceVirtual8(actor,source) -> actual pointer/null, only
// for nonnull source; defaults to shared getRawMemoryLibrary(source) virtual+8.
// Optional loadNativeBallzHeader(actor,node) -> ignored: ENTIRE 4519b0 resource loader,
// including previous BHD destruction, XMemory allocation/load/lock, validation,
// live field150/154/158/15c and vectors, unlock and failure behavior. Must load
// actual resources; defaults to createNativeBallzHeader (see its IO services).
// Optional lockNativeBallzHeader(actor,memory,0,0) -> original live
// Uint8Array/DataView (4426b0); defaults to createNativeRawMemory.lock.
// Optional unlockNativeBallzHeader(actor,memory) -> ignored (442700); default
// recovered unlock decrements fieldc, clears field4, then globalUnlock(handle).
// getGlobalBallGroupMaster(actor) -> actual nonnull s_Global identity (663150).
// Optional loadNativeBallzTextures(actor,node,false) overrides 454120 texture
// ownership; defaults to native-ballz-textures.js, including real clone ownership.
// destroyNativeScriptBallz(old,1) -> ignored: shared actor-free deleting ABI.
// Unknown LnZ reference vtables require linkBallStateResource(link,vtable,node,
// 0x168), the existing actor-free reference-link ABI; known LnZ vtables use
// the real intrusive link helper, including detach on a live callback relink.
//
// Cache allocation reuses createNativeBallzFrameAllocation(world):
// allocateBallFrame(0x550,node), allocateBallFrameRetained(0x1c,frame),
// allocateRetainedReferences(0), allocateCartesianRecords(bytes,frame),
// destroyRetainedReference(record,0), allocateRawFrameMemory(0x20,node),
// constructRawFrameMemory(memory,null), allocateRawFrameScratch(memory,954,0),
// lockRawFrameScratch(memory,0,1). Allocation hooks default to the shared
// allocateNativePetConstruction with typed views over registered raw heap
// allocations. Explicit overrides retain their existing contracts. The last four have real defaults:
// shared allocateNativePetConstruction plus createNativeRawMemory's
// construct/allocate/lock. Existing overrides retain world as `this`.
// Default XMemory services are actor-free getShlGlobals/updateInitGasGuage,
// getRawMemoryLibrary, globalAlloc, globalLock, freeRawMemory, getLastError,
// getRawMemoryErrorState, reportRawMemoryDiagnostic (see native-raw-memory.js).
// These own actual storage/pointer tokens; no OS handle or backing is fabricated.
// Base sizing and added-ball/fatness initialization run their real helpers
// against the captured receiver, with no host lookup or placeholder override.
// No implicit LnZ construction/reset, resource loading fallback, SEH unwind,
// rollback, cleanup, frame defaults, or renderer implementation is inferred.
export const NATIVE_BALLZ_VTABLES = Object.freeze({
  linkBase: Object.freeze({ address: 0x5a76ac }),
  frameData: Object.freeze({ address: 0x5a94d4 }),
  headBase: Object.freeze({ address: 0x5a76d0 }),
  countedHead: Object.freeze({ address: 0x5a9530 }),
  dataBase: Object.freeze({ address: 0x5a94f8 }),
  dataHead: Object.freeze({ address: 0x5a94e8 }),
  ballz: Object.freeze({ address: 0x5a955c }),
  head: Object.freeze({ address: 0x5a954c }),
});

const fail = name => { throw new Error(`Native Ballz initialization requires ${name}.`); };
const object = (value, name) => {
  if (!value || typeof value !== "object" || Array.isArray(value) ||
      (ArrayBuffer.isView(value) && !nativeRuntimeMemoryFor(value))) fail(name);
  return value;
};
const signed = (value, name) => {
  if (!Number.isInteger(value) || value < -0x80000000 || value > 0x7fffffff) fail(`signed ${name}`);
  return value;
};
function array(owner, name, length) {
  if (owner[name] === undefined) owner[name] = new Array(length);
  const value = owner[name];
  if ((!Array.isArray(value) && !ArrayBuffer.isView(value)) || value.length < length) fail(`${name} backing`);
  return value;
}
function stringHead(owner, name) {
  if (owner[name] instanceof Uint8Array || Array.isArray(owner[name])) {
    if (!owner[name].length) fail(`${name} byte backing`);
    owner[name][0] = 0;
  } else owner[name] = "";
}
function copyString(owner, name, input, capacity) {
  let source;
  if (typeof input === "string") {
    const end = input.indexOf("\0");
    const text = end < 0 ? input : input.slice(0, end);
    source = new Uint8Array(text.length + 1);
    for (let i = 0; i < text.length; i++) {
      const code = text.charCodeAt(i);
      if (code > 255) fail("native ANSI string bytes");
      source[i] = code;
    }
  } else if (input instanceof Uint8Array || Array.isArray(input)) {
    const end = input.indexOf(0);
    if (end < 0) fail("NUL-terminated native string");
    source = input;
  } else fail("native path/name string");
  const length = source.indexOf(0) + 1;
  if (length > capacity) fail("in-bounds native path/name copy");
  const read = index => {
    const value = source[index];
    if (!Number.isInteger(value) || value < 0 || value > 255) fail("native ANSI string byte");
    return value;
  };
  if (owner[name] instanceof Uint8Array || Array.isArray(owner[name])) {
    const destination = owner[name];
    let i = 0;
    for (; i + 4 <= length; i += 4) {
      const word = [read(i), read(i + 1), read(i + 2), read(i + 3)];
      if (i + 4 > destination.length) fail(`${name} byte backing`);
      for (let j = 0; j < 4; j++) destination[i + j] = word[j];
    }
    for (; i < length; i++) {
      const value = read(i);
      if (i >= destination.length) fail(`${name} byte backing`);
      destination[i] = value;
    }
  } else {
    let text = "";
    for (let i = 0; i < length - 1; i++) text += String.fromCharCode(read(i));
    owner[name] = text;
  }
}

export function createNativeBallzInitialization(actor, world) {
  const call = (name, ...args) => {
    if (typeof world?.[name] !== "function") fail(name);
    const result = world[name].call(world, ...args);
    if (result && typeof result.then === "function") fail(`synchronous ${name}`);
    return result;
  };
  const invoke = (name, ...args) => call(name, actor, ...args);
  const use = (name, fallback, ...args) => world?.[name] === undefined
    ? fallback(...args) : call(name, ...args);
  const links = createNativeReferenceLink(world);
  const memory = createNativeRawMemory(world);
  const cacheWorld = {};
  for (const name of ["destroyRetainedReference", "resolveReferenceLinkHead",
    "linkBallStateResource", "unlinkReferenceLink", "releaseReferenceLink"]) {
    cacheWorld[name] = (...args) => call(name, ...args);
  }
  for (const [name, adapt] of [["allocateBallFrame", nativeBallzFrameStorage],
    ["allocateBallFrameRetained", nativeBallzRetainedStorage],
    ["allocateCartesianRecords", nativeBallzCartesianStorage], ["allocateRetainedReferences", value => value]]) {
    cacheWorld[name] = (...args) => adapt(use(name,
      bytes => call("allocateNativePetConstruction", bytes), ...args));
  }
  cacheWorld.allocateRawFrameMemory = (bytes, node) =>
    use("allocateRawFrameMemory", bytes => call("allocateNativePetConstruction", bytes), bytes, node);
  cacheWorld.constructRawFrameMemory = (...args) => use("constructRawFrameMemory", memory.construct, ...args);
  cacheWorld.allocateRawFrameScratch = (...args) => use("allocateRawFrameScratch", (receiver, ...rest) => {
    if (receiver.field0 !== NATIVE_RAW_MEMORY_VTABLE) fail("allocateRawFrameScratch for unknown XMemory vtable");
    return memory.allocate(receiver, ...rest);
  }, ...args);
  cacheWorld.lockRawFrameScratch = (...args) => use("lockRawFrameScratch", memory.lock, ...args);
  const cache = createNativeBallzFrameAllocation(cacheWorld);
  function vector(node, pointer, count, capacity) {
    node[pointer] = null;
    node[count] = 0;
    node[capacity] = 0;
    const allocation = call("allocateNativePetConstruction", 0);
    if (allocation !== null && (!allocation || typeof allocation !== "object")) fail("allocation object or null");
    node[pointer] = allocation;
  }
  function construct(node, source) {
    const heap = nativeRuntimeMemoryFor(node);
    if (heap) prepareNativeBallzStorage(heap, node);
    object(node, "Ballz receiver");
    node.field0 = NATIVE_BALLZ_VTABLES.linkBase;
    node.field8 = node;
    node.field4 = node;
    vector(node, "field138", "field13c", "field140");
    vector(node, "field144", "field148", "field14c");
    node.field0 = NATIVE_BALLZ_VTABLES.frameData;
    node.fieldc = node;
    node.field10 = source === null || source === 0 ? null : use("invokeNativeBallzSourceVirtual8",
      (_actor, value) => call("getRawMemoryLibrary", value), actor, object(source, "source or explicit 0/null"));
    if (node.field10 === undefined) fail("source virtual +8 pointer or null");
    stringHead(node, "field14"); stringHead(node, "field118");
    node.field150 = 0; node.field158 = 0; node.field154 = 0; node.field15c = 0;
    node.field160 = -1; node.field164 = null;
    if (node.field168 === undefined) node.field168 = {};
    const head = object(node.field168, "reference head");
    head.field8 = head; head.field4 = head;
    head.field0 = NATIVE_BALLZ_VTABLES.headBase;
    head.fieldc = 0;
    Object.defineProperty(node, "field174", {
      configurable: true, enumerable: true,
      get: () => head.fieldc, set: value => { head.fieldc = value; },
    });
    head.field0 = NATIVE_BALLZ_VTABLES.countedHead;
    node.field178 = null; node.field17c = null; node.field180 = null; node.field184 = null;
    node.field0 = NATIVE_BALLZ_VTABLES.dataBase;
    head.field0 = NATIVE_BALLZ_VTABLES.dataHead;
    vector(node, "field10dc", "field10e0", "field10e4");
    // 4760d0's 1536 point constructors are true no-ops.
    node.field0 = NATIVE_BALLZ_VTABLES.ballz;
    head.field0 = NATIVE_BALLZ_VTABLES.head;
    node.field9c8 = 0;
    node.field7b28 = 0; node.field7b2c = 0;
    array(node, "field10cc", 4).fill(null, 0, 4);
    for (let i = 1; i < 4; i++) {
      Object.defineProperty(node, `field${(0x10cc + i * 4).toString(16)}`, {
        configurable: true, enumerable: true,
        get: () => node.field10cc[i], set: value => { node.field10cc[i] = value; },
      });
    }
    array(node, "field78e9", 512).fill(0, 0, 512);
    const groups = array(node, "field7aec", 15);
    for (let i = 14; i >= 0; i--) groups[i] = -1;
    const rows = array(node, "field10e8", 512);
    const permutation = array(node, "field9a20", 512);
    const flags = array(node, "fielda220", 512), limits = array(node, "fieldaa20", 512);
    for (let i = 0; i < 512; i++) {
      permutation[i] = i; flags[i] = 0; limits[i] = 9999;
      if (rows[i] === undefined) rows[i] = {};
      const row = object(rows[i], "0x34 transform row");
      row.field0 = 0; row.field4 = 0; row.field8 = 0; row.fieldc = 0;
      for (const [name, axis] of [["field10", 0], ["field1c", 1], ["field28", 2]]) {
        const xyz = array(row, name, 3);
        for (let j = 0; j < 3; j++) xyz[j] = axis === j ? 256 : 0;
      }
    }
    node.field7b30 = null; node.field9a18 = -7; node.field7b34 = null;
    // 454100 initializes 6631a8 to 2*pi/256; 45b320 rounds 1/sin(7*angle).
    node.field9a1c = Math.floor(1 / Math.sin(7 * (2 * Math.PI / 256)) + 0.5);
    node.field10c0 = 0;
    array(node, "field9cc", 445).fill(0, 0, 445);
    array(node, "field988", 16).fill(0, 0, 16);
    node.field10c4 = -1; node.field10c8 = -1; node.field9214 = -1;
    node.field78e8 = 1;
    // Reserve JS views for embedded storage without claiming native writes.
    array(node, "field188", 512); array(node, "field9218", 512);
    const added = array(node, "field7b38", 445);
    for (let i = 0; i < 445; i++) if (added[i] === undefined) added[i] = new Array(3);
    return node;
  }

  function init(node, path, lnz, name) {
    object(node, "nonnull Ballz receiver");
    object(node.fieldc, "Ballz owner").field184 = lnz;
    copyString(node, "field14", path, 0x104);
    copyString(node, "field118", name, 0x20);
    use("loadNativeBallzHeader", (_actor, value) => createNativeBallzHeader(actor, world).load(value), actor, node);
    const params = node.field184;
    if (params !== null) {
      object(params, "live LnZ or null");
      const link = object(params.field8bc, "LnZ reference");
      const previous = params.field8c8;
      if (previous !== node) {
        if (link.field4 !== link) {
          object(previous, "old Ballz").field174 = (signed(previous.field174, "old reference count") - 1) | 0;
          links.detach(link);
        }
        link.fieldc = node;
        const head = object(node.field168, "reference head");
        if (link.field0 === NATIVE_LNZ_VTABLES.reference) {
          links.link(link, head);
        } else call("linkBallStateResource", link, link.field0, node, 0x168);
        head.fieldc = (signed(head.fieldc, "reference count") + 1) | 0;
        if (previous !== null && signed(object(previous, "old Ballz").field174, "old reference count") <= 0) {
          call("destroyNativeScriptBallz", previous, 1);
        }
      }
      params.field8 = signed(node.field150, "base ball count");
    }
    const bytes = use("lockNativeBallzHeader", (_actor, ...args) => memory.lock(...args),
      actor, node.field164, 0, 0);
    let index = 0;
    while (index < signed(node.field150, "base ball count")) {
      const data = bytes instanceof DataView ? bytes : bytes instanceof Uint8Array
        ? new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength) : null;
      if (data === null || 0x28 + index * 2 > data.byteLength) fail("actual BHD signed size bytes");
      const sizes = node.field188;
      if ((!Array.isArray(sizes) && !(sizes instanceof Int32Array)) || index >= sizes.length) fail("field188 backing");
      sizes[index] = data.getInt16(0x26 + index * 2, true);
      index++;
    }
    use("unlockNativeBallzHeader", (_actor, value) => memory.unlock(value), actor, node.field164);
    const master = invoke("getGlobalBallGroupMaster");
    if (master === null || master === undefined || master === 0) fail("global ball group master");
    node.field180 = master;
    const captured = { getRawFrameNode() { return node; } };
    createNativeBaseBallSizes(actor, captured).initialize(node);
    cache.setup(node);
    createNativeAddedBallInitialization(actor, captured).initialize(node);
    use("loadNativeBallzTextures", (_actor, value, clothesOnly) =>
      createNativeBallzTextures(actor, world).load(value, clothesOnly), actor, node, false);
  }
  return { construct, init };
}
