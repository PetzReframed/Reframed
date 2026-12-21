import {
  createNativeReferenceLink, NATIVE_SPRITE_REFERENCE_LINK_VTABLE,
} from "./native-reference-link.js";
import { createNativeScriptSpriteConstruction } from "./native-script-sprite-construction.js";
import { nativeActorDwords } from "./native-actor-storage.js";
import { createNativeUpdateInterfaceConstruction, NATIVE_UPDATE_INTERFACE_VTABLE,
  NATIVE_UPDATE_INTERFACE_HEAD_VTABLE } from "./native-update-interface-construction.js";

// Original Petz 5.exe SHA256:
// 908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab.
// AlpoSprite 4a6700..4a6b6f (1135 bytes):
// 7aaa077bd8392be4ac904bab8b779862ea0fef7a5d4940b2f127003f1173f8e0.
// UpdateInterface 4c04d0..4c05da;
// identifier 4c8f70..4c9084 (the reached -1,NULL specialization).
// Tests pin these entire bodies and the vector helpers, including both returns.
//
// Required synchronous host services (this=world), checked only when reached:
// constructNativeScriptSprite(actor, 0) [47bb50] is an optional override.
// The recovered default includes Sprite construction (48cc20), retaining
// execution/Fudger/action-stack identities.
// allocateNativePetConstruction(unsignedBytes) [463ff0] -> allocation/null.
// freeNativePetConstruction(allocation) [463fe0] -> ignored.
// Zero-byte allocations are real calls. Reached vector cells require a flat
// writable DWORD Array/typed array with sufficient backing; no invented cells.
//
// execution is canonical. field3430/field364c are existing embedded receivers;
// their flat execution aliases share storage. field3434 is the vbtable, not a
// duplicate of field3430.field4. References retain field0/4/8/c identity; flat
// pointer aliases forward to fieldc. History field3ba0 and field3c18 are flat
// allocation pointers, not records. C strings are byte arrays, retaining any
// supplied backing. The update constructor writes ONLY the first NUL of its
// two strings; identifier construction clears the full original byte ranges.
// Unwritten padding/fields, allocator bytes and derived-class vbtables survive.
// Contract failures preserve completed stores; no fake success or SEH unwind.
const table = address => Object.freeze({ address });
const fillBytes = Uint8Array.prototype.fill;
export const NATIVE_ALPO_CONSTRUCTION_VTABLES = Object.freeze({
  root: table(0x5b5510), update: table(0x5b54dc), member364c: table(0x5b54cc),
  head: table(0x5b54bc), linkHead: table(0x5a76d0),
  baseUpdate: NATIVE_UPDATE_INTERFACE_VTABLE, baseUpdateHead: NATIVE_UPDATE_INTERFACE_HEAD_VTABLE,
  base364c: table(0x5b5814), attachment: table(0x5b5800),
  spriteReference: NATIVE_SPRITE_REFERENCE_LINK_VTABLE,
});
export const NATIVE_ALPO_VBTABLE = Object.freeze({
  address: 0x5b5828, field0: -0x130, field4: 0x3b30,
});
export const NATIVE_ALPO_UPDATE_VBTABLE = Object.freeze({
  address: 0x5b5820, field0: -4, field4: 0x82c,
});

const fail = name => { throw new Error(`Native AlpoSprite construction requires ${name}.`); };
const record = (value, name) => {
  if (!value || typeof value !== "object" || Array.isArray(value)) fail(name);
  return value;
};
const integer = (value, name) => {
  if (!Number.isInteger(value) || value < -0x80000000 || value > 0x7fffffff) fail(name);
  return value;
};
const key = offset => `field${offset.toString(16)}`;
const flag = offset => `flag${offset.toString(16)}`;
const embedded = (owner, name) => {
  if (owner[name] === undefined) owner[name] = {};
  return record(owner[name], name);
};
// The scene attachment is also exposed at the flat +3b64 offset. An
// installed alias reads its own link. A replacement may run arbitrary code.
const attachmentReaders = new WeakMap();
export function hasNativeAttachmentAlias(state) {
  const alias = attachmentReaders.get(state);
  return alias !== undefined && Object.getOwnPropertyDescriptor(state, "field3b64")?.get === alias.get &&
    !Object.hasOwn(alias.target, "fieldc");
}
function alias(owner, name, target, property) {
  if (owner[name] !== undefined && target[property] === undefined) target[property] = owner[name];
  if (owner[name] !== undefined && owner[name] !== target[property]) fail(`one shared ${name}`);
  const get = () => target[property];
  Object.defineProperty(owner, name, {
    configurable: true, enumerable: true,
    get, set: value => { target[property] = value; },
  });
  if (name === "field3b64") attachmentReaders.set(owner, { get, target });
}

export function createNativeAlpoConstruction(actor, world) {
  const tables = NATIVE_ALPO_CONSTRUCTION_VTABLES;
  const links = createNativeReferenceLink(world);
  const state = () => record(record(actor, "actor").execution, "actor.execution");
  const member = offset => embedded(state(), key(offset));
  const call = (name, ...args) => {
    if (typeof world?.[name] !== "function") fail(name);
    const result = world[name].call(world, ...args);
    if (result && typeof result.then === "function") fail(`synchronous ${name}`);
    return result;
  };
  const allocate = size => {
    const allocation = call("allocateNativePetConstruction", size);
    if (allocation !== null && (typeof allocation !== "object" || !allocation)) {
      fail("allocation object or explicit null");
    }
    return allocation;
  };
  function clearIdentifierBytes(owner, property, length) {
    if (owner[property] === undefined) owner[property] = new Array(length);
    const backing = owner[property];
    if ((!Array.isArray(backing) && !(backing instanceof Uint8Array)) ||
        backing.length < length) fail(`${property} byte backing (${length})`);
    if (ArrayBuffer.isView(backing) && Object.getPrototypeOf(backing) === Uint8Array.prototype &&
        !Object.hasOwn(backing, "length")) {
      fillBytes.call(backing, 0, 0, length);
    } else {
      for (let i = 0; i < length; i++) backing[i] = 0;
    }
  }
  function headFrom(base, vbtable) {
    return member((base + integer(record(vbtable, "vbtable").field4, "vbtable displacement")) | 0);
  }
  function vector(base, capacityFirst = false) {
    const s = state();
    if (capacityFirst) s[key(base + 8)] = 0;
    s[key(base)] = null;
    s[key(base + 4)] = 0;
    if (!capacityFirst) s[key(base + 8)] = 0;
    s[key(base)] = allocate(0);
  }
  function slot(array, index) {
    if ((!Array.isArray(array) && !(array instanceof Int32Array) && !(array instanceof Uint32Array)) ||
        index < 0 || index >= array.length) fail("allocated DWORD backing");
    return index;
  }
  function zero(array, count, start = 0) {
    array = nativeActorDwords(array);
    for (let i = 0; i < count; i++) {
      if (i >= 1048576) fail("bounded DWORD walk");
      array[slot(array, start + i)] = 0;
    }
  }
  function grow(base, capacity, inline = false) {
    const s = state(), old = s[key(base)];
    s[key(base + 8)] = capacity;
    const storage = allocate((capacity << 4) >>> 0);
    // 47bac0 captures count before publishing; the inlined 4a69e4 path
    // also captures it, but 48d360 publishes after its count load.
    const count = integer(s[key(base + 4)], "vector count");
    s[key(base)] = storage;
    zero(storage, ((count << 4) >>> 0) / 4);
    const copyCount = integer(s[key(base + 4)], "vector copy count");
    const destination = nativeActorDwords(s[key(base)]), source = nativeActorDwords(old);
    for (let i = 0; i < copyCount; i++) {
      if (i >= 262144) fail("bounded rectangle walk");
      for (const j of [0, 2, 1, 3]) {
        const value = source[slot(source, i * 4 + j)];
        destination[slot(destination, i * 4 + j)] = value;
      }
    }
    // Out-of-line 48ad00 reads the live count argument even though it ignores it.
    if (!inline) integer(s[key(base + 4)], "vector free count");
    if (old !== null) call("freeNativePetConstruction", old);
  }
  function resize(base, length) {
    const s = state(), capacity = integer(s[key(base + 8)], "vector capacity");
    if (length > capacity) grow(base, Math.max(length, 1, (capacity * 2) | 0));
    const count = integer(s[key(base + 4)], "vector count");
    if (length > count) zero(s[key(base)], (((length - count) << 4) >>> 0) / 4, count * 4);
    s[key(base + 4)] = length;
  }
  function constructUpdate(update) {
    const s = state();
    for (const offset of [0x110, 0x114, 0x118, 0x10c, 9, 0x11c]) {
      alias(s, key(0x3430 + offset), update, key(offset));
    }
    for (const offset of [8, 0x109, 0x10a]) alias(s, flag(0x3430 + offset), update, flag(offset));
    createNativeUpdateInterfaceConstruction(world, {
      resolveHead: (_receiver, relative) => member(0x3430 + relative),
    }).construct(update, 0);
  }
  function constructIdentity() {
    const s = state();
    s.field3694 = -1;
    clearIdentifierBytes(s, "field3696", 256);
    clearIdentifierBytes(s, "field3796", 256);
    clearIdentifierBytes(s, "field3896", 260);
    s.field399c = -1;
    s.field39a0 = -1;
    s.field39a4 = -1;
    s.field39a8 = 0;
    s.field39ac = 0x0acb0003;
    s.field39b0 = 0;
    s.field39b2 = 0;
    s.field39b4 = 0;
    s.field39b8 = 0;
    s.field39bc = 0;
    s.field39c0 = 0;
    s.field3694 = -1;
    clearIdentifierBytes(s, "field39c4", 256);
  }
  function reference(offset, vtable) {
    const value = member(offset);
    alias(state(), key(offset + 12), value, "fieldc");
    value.field8 = value;
    value.field4 = value;
    value.fieldc = null;
    value.field0 = vtable;
  }
  function clearReference(offset) {
    const value = member(offset);
    if (value.fieldc !== null) {
      if (value.field4 !== value) links.detach(value);
      value.fieldc = null;
    }
  }
  function construct(virtualBaseFlag) {
    if (!Number.isInteger(virtualBaseFlag) || virtualBaseFlag < -0x80000000 ||
        virtualBaseFlag > 0xffffffff) fail("virtual-base flag DWORD");
    const s = state();
    alias(actor, "field130", s, "field130");
    const update = member(0x3430);
    alias(update, "field4", s, "field3434");
    if (virtualBaseFlag !== 0) {
      s.field130 = NATIVE_ALPO_VBTABLE;
      s.field3434 = NATIVE_ALPO_UPDATE_VBTABLE;
      const head = member(0x3c60);
      head.field8 = head;
      head.field4 = head;
      head.field0 = tables.linkHead;
    }
    if (world?.constructNativeScriptSprite === undefined) createNativeScriptSpriteConstruction(actor, world).construct(0);
    else call("constructNativeScriptSprite", actor, 0);
    constructUpdate(update);
    const secondary = member(0x364c);
    for (const offset of [4, 8, 12]) alias(s, key(0x364c + offset), secondary, key(offset));
    vector(0x3650);
    secondary.field0 = tables.base364c;
    constructIdentity();
    reference(0x3b58, tables.attachment);
    reference(0x3b7c, tables.spriteReference);
    vector(0x3ba0, true);
    vector(0x3c18);
    for (const offset of [0x3c2c, 0x3c3c, 0x3c4c]) reference(offset, tables.spriteReference);
    s.field0 = tables.root;
    update.field0 = tables.update;
    secondary.field0 = tables.member364c;
    headFrom(0x130, s.field130).field0 = tables.head;
    for (const offset of [0x365d, 0x365c, 0x365e, 0x365f, 0x3660, 0x3661, 0x3662]) s[flag(offset)] = 0;
    for (let offset = 0x3665; offset <= 0x366a; offset++) s[flag(offset)] = 1;
    s.field366c = 4;
    s.field3692 = -1;
    for (let offset = 0x3ac4; offset < 0x3b58; offset += 4) s[key(offset)] = -1;
    clearReference(0x3b58);
    s.flag3b68 = 0;
    for (const offset of [0x3b6c, 0x3b70, 0x3b74]) s[key(offset)] = 0;
    s.flag3b78 = 0;
    s.flag3b90 = 0;
    clearReference(0x3b7c);
    s.field3b8c = -1;
    s.field3b94 = -1;
    s.field3b98 = 1;
    s.flag3690 = 1;
    for (const offset of [0x3b9c, 0x3b9d, 0x3b9e]) s[flag(offset)] = 0;
    s.field3670 = -1;
    s.field3674 = -1;
    for (let offset = 0x3678; offset <= 0x368c; offset += 4) s[key(offset)] = 0;
    grow(0x3ba0, 8);
    s.flag3bac = 1;
    for (const offset of [0x3c2c, 0x3c3c, 0x3c4c]) clearReference(offset);
    for (const offset of [0x3bb0, 0x3bb4, 0x3bb8, 0x3bbc, 0x3bc4, 0x3bc8, 0x3bd0, 0x3bd8]) s[key(offset)] = 0;
    s.flag3bc0 = 0;
    s.flag3bcc = 1;
    for (const offset of [
      0x3bd4, 0x3bdc, 0x3be0, 0x3be8, 0x3be4, 0x3bec, 0x3bf0, 0x3bf8,
      0x3bf4, 0x3bfc, 0x3c00, 0x3c04, 0x3c08, 0x3c0c,
    ]) s[key(offset)] = 0;
    s.field3c10 = 1;
    s.flag3c14 = 1;
    s.field3c24 = 0;
    s.flag3663 = 1;
    s.flag3664 = 0;
    grow(0x3c18, 5, true);
    resize(0x3c18, 5);
    s.field3b18 = 50;
    s.field3b1c = 0;
    return actor;
  }
  return { construct };
}
