import {
  createNativeReferenceLink, NATIVE_REFERENCE_LINK_VTABLE, NATIVE_SCRIPT_REFERENCE_LINK_VTABLE,
  NATIVE_REFERENCE_LINK_BASE_VTABLE,
} from "./native-reference-link.js";
import { createNativeFrameReference } from "./native-frame-reference.js";
import { createNativeGazeTargets } from "./native-gaze-targets.js";
import { createNativeSpriteConstruction } from "./native-sprite-construction.js";
import { nativeActorRetainedView, nativeActorHasFudgerAlias, nativeActorHasFudgerAliases,
  tryWriteNativeHeapRecordScalars } from "./native-actor-storage.js";

// Petz 5.exe SHA256: 908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab.
// ScriptSprite 47bb50..47bfff, Fudger 469a40..469b0f, vectors
// 481ed0..481efb / 4cf360..4cf38b and raw BallState 451190..451277.
// Whole-body hashes, call targets and constants are pinned by the evidence tests.
//
// Required synchronous services, checked ONLY when reached (this=world):
// constructNativeSprite(actor, 0): optional override of recovered 48cc20 and
// its 48b9b0 base. Both paths retain execution/fudgers/stackReset identities
// and the supplied field130 virtual-base table.
// allocateNativePetConstruction(unsignedBytes): 463ff0, object/Array/null.
// BallState's 0x1c allocations are records; zero-byte allocations are retained
// pointers, not skipped. No token adapter or fabricated numeric address.
// destroyNativeScriptBallz(resource, 1): virtual +8, ONLY if a callback has
// populated the 3074 resource reference and its post-release count is <=0.
// destroyRetainedReference(record, 0): only for live retained elements.
// No time/RNG calls occur in this body; base services own their own draws.
//
// execution holds canonical raw fields; actor.field130 is a live alias.
// Fudgers preserve existing records, all padding, and expose live flat aliases
// (byte members use execution.flag<absolute>, Fudger.field<relative>).
// stackReset normalActions/specialActions, stackSlots, secondaryStacks,
// activeStack and selectorValues alias the corresponding native pointers.
// Unwritten field3418/33f4 and stack metadata remain uninitialized.
// Embedded links are records; their +c pointer aliases are live, never copies.
// In derived construction field3430 is NOT initialized here: its +4/3434
// remains the UpdateInterface vbtable installed by the derived constructor.
// Standalone flag1 instead places the intrusive head at 3430, so ONLY on that
// path its 3434/3438 aliases are the head's next/previous link pointers.
// BallStates use the existing raw execution ABI, with object retained pointers
// at 3168/329c, not the separate Uint32Array/token geometry adapter.
// Contract failures preserve completed stores; no invented SEH cleanup.
const table = address => Object.freeze({ address });
export const NATIVE_SCRIPT_SPRITE_CONSTRUCTION_VTABLES = Object.freeze({
  root: table(0x5aa794), head: table(0x5aa784), linkHead: table(0x5a76d0),
  ballzReference: table(0x5aa8e4), scriptReference: NATIVE_SCRIPT_REFERENCE_LINK_VTABLE,
});
export const NATIVE_SCRIPT_SPRITE_VBTABLE = Object.freeze({
  address: 0x5aa8f4, field0: -0x130, field4: 0x3300,
});
const fail = name => { throw new Error(`Native ScriptSprite construction requires ${name}.`); };
const record = (value, name) => {
  if (!value || typeof value !== "object" || Array.isArray(value)) fail(name);
  return value;
};
const key = offset => `field${offset.toString(16)}`;
const byte = offset => `flag${offset.toString(16)}`;
// constructFudger's constant stores, in order.
const FUDGER_INITIAL = [
  ...[0, 0x28, 0x38, 0x40, 0x48, 0x50, 0x58, 0x60, 0x88, 0x90, 0xa0, 4, 8, 12, 0x10].map(relative => [relative, 0]),
  [0x14, -0x80000000], [0x18, 0x7ffffffe], ...[0x1c, 0x20, 0x2c].map(relative => [relative, 0]), [0x30, 0x7fffffff],
  ...[0x34, 0x3c, 0x44, 0x4c, 0x54, 0x5c, 0x64, 0x68].map(relative => [relative, 0]), [0x6c, -1],
  ...[0x70, 0x74, 0x78, 0x7c, 0x80, 0x84, 0x8c, 0x94, 0x98, 0x9c, 0xa4].map(relative => [relative, 0]),
  [0xa8, 0x93], [0xb0, 0x9999999a], [0xb4, 0x3fc99999],
];
const FUDGER_INITIAL_NAMES = FUDGER_INITIAL.map(([relative]) => key(relative));
const FUDGER_INITIAL_VALUES = FUDGER_INITIAL.map(([, value]) => value);
const embedded = (owner, property) => {
  if (owner[property] === undefined) owner[property] = {};
  return record(owner[property], property);
};
function alias(owner, property, target, targetProperty) {
  // Actor storage already provides this exact Fudger alias; both reads below
  // would return the same live value and the redefinition would be equivalent.
  if (nativeActorHasFudgerAlias(owner, property, target, targetProperty)) return;
  if (owner[property] !== undefined && target[targetProperty] === undefined) {
    target[targetProperty] = owner[property];
  }
  if (owner[property] !== undefined && owner[property] !== target[targetProperty]) {
    fail(`one shared ${property}`);
  }
  Object.defineProperty(owner, property, {
    configurable: true, enumerable: true,
    get: () => target[targetProperty], set: value => { target[targetProperty] = value; },
  });
}

export function createNativeScriptSpriteConstruction(actor, world) {
  const links = createNativeReferenceLink(world);
  const tables = NATIVE_SCRIPT_SPRITE_CONSTRUCTION_VTABLES;
  const call = (name, ...args) => {
    if (typeof world?.[name] !== "function") fail(name);
    const result = world[name].call(world, ...args);
    if (result && typeof result.then === "function") fail(`synchronous ${name}`);
    return result;
  };
  const allocate = size => {
    const value = call("allocateNativePetConstruction", size);
    if (value !== null && (!value || typeof value !== "object")) fail("allocation object or null");
    return value;
  };
  const state = () => record(actor?.execution, "actor.execution");
  const member = offset => embedded(state(), key(offset));
  function reference(offset, vtable, baseFirst = false) {
    const value = member(offset);
    alias(state(), key(offset + 12), value, "fieldc");
    if (baseFirst) value.field0 = NATIVE_REFERENCE_LINK_BASE_VTABLE;
    value.field8 = value;
    value.field4 = value;
    value.fieldc = null;
    value.field0 = vtable;
    return value;
  }
  function clearReference(offset) {
    const value = member(offset);
    if (value.fieldc !== null) {
      if (value.field4 !== value) links.detach(value);
      value.fieldc = null;
    }
  }
  function constructFudger(offset) {
    const f = embedded(embedded(actor, "fudgers"), `0x${offset.toString(16)}`);
    const index = (offset - 0x1e0) / 0xb8;
    // Every alias below would be left unchanged when actor storage already
    // provides all 46 of them; then the constant stores go in one checked pass.
    if (Number.isInteger(index) && nativeActorHasFudgerAliases(state(), index, f)) {
      if (tryWriteNativeHeapRecordScalars(f, FUDGER_INITIAL_NAMES, FUDGER_INITIAL_VALUES)) return;
    } else {
      const bytes = new Set([4, 0x34, 0x70, 0x7c]);
      for (let relative = 0; relative < 0xb8; relative += 4) {
        alias(state(), bytes.has(relative) ? byte(offset + relative) : key(offset + relative),
          f, key(relative));
      }
    }
    for (const relative of [0, 0x28, 0x38, 0x40, 0x48, 0x50, 0x58, 0x60, 0x88, 0x90, 0xa0,
      4, 8, 12, 0x10]) f[key(relative)] = 0;
    f.field14 = -0x80000000;
    f.field18 = 0x7ffffffe;
    for (const relative of [0x1c, 0x20, 0x2c]) f[key(relative)] = 0;
    f.field30 = 0x7fffffff;
    for (const relative of [0x34, 0x3c, 0x44, 0x4c, 0x54, 0x5c, 0x64, 0x68]) f[key(relative)] = 0;
    f.field6c = -1;
    for (const relative of [0x70, 0x74, 0x78, 0x7c, 0x80, 0x84, 0x8c, 0x94, 0x98, 0x9c, 0xa4]) {
      f[key(relative)] = 0;
    }
    f.fielda8 = 0x93;
    f.fieldb0 = 0x9999999a;
    f.fieldb4 = 0x3fc99999;
  }
  function constructBallState(offset) {
    const s = state();
    s[key(offset + 0xe4)] = 0;
    const retained = nativeActorRetainedView(allocate(0x1c));
    if (retained !== null) {
      record(retained, "BallState retained record");
      retained.field0 = null;
      retained.field4 = 0;
      retained.field8 = 0;
      retained.field0 = allocate(0);
      const link = embedded(retained, "fieldc");
      link.field8 = link;
      link.field4 = link;
      link.fieldc = null;
      link.field0 = NATIVE_REFERENCE_LINK_VTABLE;
    }
    for (let i = 0; i < 0x134; i += 4) s[key(offset + i)] = 0;
    s[key(offset + 0xe4)] = retained;
    record(retained, "nonnull BallState retained record");
    const count = retained.field4, storage = retained.field0;
    if (!Number.isInteger(count) || count < -0x80000000 || count > 0x7fffffff) fail("retained count");
    for (let i = 0; i < (count >>> 0); i++) {
      call("destroyRetainedReference", record(storage?.[i], "retained element"), 0);
    }
    retained.field4 = 0;
    links.assign(retained.fieldc, null);
    s[key(offset + 0xa0)] = -2;
  }
  function vector(base, capacityFirst) {
    const s = state();
    if (capacityFirst) s[key(base + 8)] = 0;
    s[key(base)] = null;
    s[key(base + 4)] = 0;
    if (!capacityFirst) s[key(base + 8)] = 0;
    s[key(base)] = allocate(0);
  }
  function storageAliases() {
    const s = state(), data = embedded(actor, "stackReset");
    for (const [name, offset] of [
      ["normalActions", 0x33a0], ["specialActions", 0x33ac],
      ["activeStack", 0x3418], ["selectorValues", 0x33f4],
    ]) alias(s, key(offset), data, name);
    for (const [name, base, count] of [["stackSlots", 0x3400, 6], ["secondaryStacks", 0x341c, 5]]) {
      if (data[name] === undefined) data[name] = [];
      if (!Array.isArray(data[name])) fail(name);
      for (let i = 0; i < count; i++) alias(s, key(base + i * 4), data[name], i);
    }
  }
  function construct(virtualBaseFlag) {
    if (!Number.isInteger(virtualBaseFlag) || virtualBaseFlag < -0x80000000 ||
        virtualBaseFlag > 0xffffffff) fail("virtual-base flag DWORD");
    const s = state();
    alias(actor, "field130", s, "field130");
    if (virtualBaseFlag !== 0) {
      s.field130 = NATIVE_SCRIPT_SPRITE_VBTABLE;
      const head = member(0x3430);
      alias(head, "field4", s, "field3434");
      alias(head, "field8", s, "field3438");
      head.field8 = head;
      head.field4 = head;
      head.field0 = tables.linkHead;
    }
    if (world?.constructNativeSprite === undefined) {
      createNativeSpriteConstruction(actor, world).construct(0);
    } else call("constructNativeSprite", actor, 0);
    storageAliases();
    for (let i = 0; i < 59; i++) constructFudger(0x1e0 + i * 0xb8);
    const ballzReference = reference(0x3074, tables.ballzReference, true);
    constructBallState(0x3084);
    constructBallState(0x31b8);
    for (const offset of [0x32f0, 0x3300, 0x3314]) reference(offset, tables.scriptReference);
    for (const offset of [0x3324, 0x3334, 0x3344]) reference(offset, NATIVE_REFERENCE_LINK_VTABLE);
    reference(0x3358, tables.scriptReference);
    for (const offset of [0x3368, 0x3378]) reference(offset, NATIVE_REFERENCE_LINK_VTABLE);
    vector(0x3390, false);
    for (const offset of [0x33a0, 0x33ac, 0x33b8, 0x33c8, 0x33d4, 0x33e0]) vector(offset, true);
    s.field33ec = 0;
    s.field33f0 = 0;
    s.field0 = tables.root;
    const displacement = record(s.field130, "virtual-base table").field4;
    if (!Number.isInteger(displacement) || displacement < -0x80000000 || displacement > 0x7fffffff) {
      fail("signed virtual-base displacement");
    }
    member((0x130 + displacement) | 0).field0 = tables.head;
    s.flag3048 = 0;
    for (let i = 0; i < 6; i++) s[key(0x3400 + 4 * i)] = null;
    s.field3354 = 0x343c;
    clearReference(0x32f0);
    clearReference(0x3300);
    s.field3310 = -1;
    clearReference(0x3314);
    clearReference(0x3358);
    for (const offset of [0x2d38, 0x2d39, 0x2d3a]) s[byte(offset)] = 0;
    s.field2d3c = 0x93;
    s.field2d40 = 0x9999999a;
    s.field2d44 = 0x3fc99999;
    s.flag2ded = 0;
    for (let i = 0; i < 5; i++) s[key(0x341c + i * 4)] = null;
    for (const offset of [0x2d64, 0x33f8, 0x2dc0]) s[key(offset)] = 0;
    const resource = ballzReference.fieldc;
    if (resource !== null) {
      record(resource, "Ballz resource");
      const count = () => {
        if (!Number.isInteger(resource.field174) ||
            resource.field174 < -0x80000000 || resource.field174 > 0x7fffffff) {
          fail("signed Ballz reference count");
        }
        return resource.field174;
      };
      if (ballzReference.field4 !== ballzReference) {
        resource.field174 = (count() - 1) | 0;
        links.detach(ballzReference);
      }
      ballzReference.fieldc = null;
      if (count() <= 0) call("destroyNativeScriptBallz", resource, 1);
    }
    s.field2fc0 = 0;
    clearReference(0x3368);
    links.assign(member(0x3378), null);
    for (const offset of [0x301a, 0x3028, 0x302c]) s[key(offset)] = -12;
    s.field339c = 0;
    s.field33c4 = null;
    s.field301e = -11;
    s.field3016 = 0;
    s.field3022 = 0;
    s.field3030 = -1;
    for (let i = 0; i < 5; i++) {
      s[key(0x2d68 + i * 4)] = -1;
      s[key(0x2d90 + i * 4)] = 0;
      s[key(0x2d7c + i * 4)] = -1;
    }
    s.field3038 = 6;
    s.field303c = 24;
    s.field3040 = 24;
    // The constructor's installed ScriptSprite vtable fixes c8 to 480ba0,
    // not a later derived override or a host callback.
    const gaze = createNativeGazeTargets(actor, {
      setEyesTarget(_actor, point) { return gaze.setEyesTarget(point); },
    });
    gaze.resetHeadEyes();
    s.flag2d60 = 0;
    s.field3044 = 0;
    createNativeFrameReference(actor, world).initBallStates();
    s.field2db8 = 0;
    s.flag2dbc = 0;
    s.field33fc = 0;
    s.flag3389 = 0;
    s.flag3388 = 1;
    s.field338c = 0;
    s.field3394 = 0;
    for (const offset of [0x3324, 0x3334, 0x3344]) links.assign(member(offset), null);
    s.field32ec = 0;
    for (const offset of [0x2d34, 0x2d35, 0x2d36, 0x2d37]) s[byte(offset)] = 0;
    return actor;
  }
  return { construct };
}
