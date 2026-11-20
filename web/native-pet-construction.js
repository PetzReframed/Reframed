import {NATIVE_PETZ_INFO_REFERENCE_LINK_VTABLE,NATIVE_LEDGE_REFERENCE_TABLE} from './native-reference-link.js';
import {
  createNativeReferenceLink, NATIVE_REFERENCE_LINK_BASE_VTABLE, NATIVE_CHARACTER_REFERENCE_LINK_VTABLE,
  NATIVE_GLOBAL_PET_OWNER_LINK_VTABLE, NATIVE_SPRITE_REFERENCE_LINK_VTABLE, NATIVE_UTILITY_REFERENCE_LINK_VTABLE,
} from "./native-reference-link.js";
import { createNativePetInitialization } from "./native-pet-initialization.js";
import { constructNativeStateMachine } from "./native-pet-state.js";
import { createNativeAlpoConstruction } from "./native-alpo-construction.js";
import { constructNativePetzInfo } from "./native-petz-info-construction.js";

// Original EXE SHA256:
// 908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab.
// PetSprite ctor 4cf750..4cfc62 (1298 bytes, NOT 1336):
// 5682b6324454af3c1947a42aafadb1e0a7d9bd518c6ccd0e175bc51fe976255b.
// tests/petz/test_native_pet_construction.py pins all small member/token bodies.
//
// construct(virtualBaseFlag) is the real outer ctor, NOT allocation or startup.
// actor/execution and any existing embedded records are live storage. The byte
// execution.flag3e14 is read before being written by Init: its allocator value
// must be supplied, never synthesized. StateMachine +8/+34 and all other
// uninitialized bytes/words are left alone. No GUID/resource/save identity is
// derived from an object address; kind/id/name are not constructor stores.
//
// Synchronous services (this=world), checked only when the call is reached:
// constructNativeAlpoSprite(actor, 0) -> optional override of recovered 4a6700.
// allocateNativePetConstruction(bytes) -> allocation object/Array or null
//   [463ff0]; called for ALL zero-sized vectors and for PetzInfo(0x5bc88).
// constructNativePetzInfo(allocation) -> optional override of recovered 4d7b10.
// nextUnixTime(null) -> signed DWORD [MSVCRT time(NULL), twice; not game ticks].
// getNativeNullSprite() -> actual global66acf8 sprite or null [4eace0, twice].
// resolveReferenceLinkHead(sprite, (0x130+sprite.field130.field4)|0) -> live head.
// nextRandom() -> shared MSVCRT sample [Init4d0800].
// linkBallStateResource(reference, unknownVtable, info, 0x1408) -> ignored,
//   only if a service changes the constructed PetzInfo reference's vtable.
// Default AlpoSprite/PetzInfo construction uses recovered modules, including
// the deeper ScriptSprite, Sprite and LnZ constructors.
// PetzInfo exposes its constructed field1408 intrusive head; its reference uses
// +1408, NEVER the sprite +130 adjustment.
//
// execution.field3430 and field364c are embedded receiver records with field0
// vtable. actor.stateMachine alone owns +3d00. actor.field130 is a live alias of
// execution.field130, a vbtable record; field3430.field4 aliases field3434.
// References have field0/table, field4/next, field8/previous, fieldc/target.
// field4b64 aliases field4b58.fieldc; field3ef4 aliases field3ee8.fieldc for
// native goal interruption. No duplicate pointer scalars.
// EventToken field3ea4 owns +0/table,+4/id,+8 and+18/reference records.
// Vector field48e0/48ec/4b48/4bc0 owns allocation/count/capacity at +0/+4/+8.
// Exceptions preserve completed writes/allocations/rings. Contract errors do
// not emulate C++ SEH unwinding or silently roll back partially built objects.
const table = address => Object.freeze({ address });
export const NATIVE_PET_CONSTRUCTION_VTABLES = Object.freeze({
  root: table(0x5b7e28), update: table(0x5b7df4), member364c: table(0x5b7de4),
  state: table(0x5b7dc0), head: table(0x5b7db0),
  intermediateRoot: table(0x5b7648), intermediateUpdate: table(0x5b7614),
  intermediate364c: table(0x5b7604), intermediateHead: table(0x5b75f4),
  linkHead: table(0x5a76d0), interaction: table(0x5b87c8), event: table(0x5be0c4),
  reference3cd0: NATIVE_CHARACTER_REFERENCE_LINK_VTABLE, petReference: NATIVE_GLOBAL_PET_OWNER_LINK_VTABLE,
  spriteReference: NATIVE_SPRITE_REFERENCE_LINK_VTABLE,
  reference495c: NATIVE_LEDGE_REFERENCE_TABLE, reference4ac0: table(0x5b9c78),
  reference4ad0: NATIVE_UTILITY_REFERENCE_LINK_VTABLE, petzInfoReference: NATIVE_PETZ_INFO_REFERENCE_LINK_VTABLE,
});
export const NATIVE_PET_VBTABLE = Object.freeze({
  address: 0x5b87bc, field0: -0x130, field4: 0x4aa8,
});
export const NATIVE_PET_UPDATE_VBTABLE = Object.freeze({
  address: 0x5b87b4, field0: -4, field4: 0x17a4,
});

const fail = name => { throw new Error(`Native PetSprite construction requires ${name}.`); };
const record = (value, name) => {
  if (!value || typeof value !== "object" || Array.isArray(value)) fail(name);
  return value;
};
const integer = (value, name) => {
  if (!Number.isInteger(value) || value < -0x80000000 || value > 0x7fffffff) fail(name);
  return value;
};
const embedded = (owner, name) => {
  if (owner[name] === undefined) owner[name] = {};
  return record(owner[name], name);
};
const alias = (owner, name, get, set) => {
  Object.defineProperty(owner, name, { configurable: true, enumerable: true, get, set });
};

export function createNativePetConstruction(actor, world) {
  const tables = NATIVE_PET_CONSTRUCTION_VTABLES;
  const links = createNativeReferenceLink(world);
  const call = (name, ...args) => {
    if (typeof world?.[name] !== "function") fail(name);
    const result = world[name].call(world, ...args);
    if (result && typeof result.then === "function") fail(`synchronous ${name}`);
    return result;
  };
  const pointer = value => value === null ? null : record(value, "sprite pointer or null");
  const key = offset => `field${offset.toString(16)}`;
  const storage = () => record(record(actor, "actor").execution, "actor.execution");
  const member = offset => embedded(storage(), key(offset));

  function constructReference(reference, vtable, baseFirst = false) {
    if (baseFirst) reference.field0 = NATIVE_REFERENCE_LINK_BASE_VTABLE;
    reference.field8 = reference;
    reference.field4 = reference;
    reference.fieldc = null;
    reference.field0 = vtable;
    return reference;
  }
  function spriteHead(resource) {
    const displacement = integer(record(resource.field130, "sprite.field130").field4,
      "signed sprite virtual-base displacement");
    return call("resolveReferenceLinkHead", resource, (0x130 + displacement) | 0);
  }
  function constructSpriteReference(reference, target) {
    constructReference(reference, tables.spriteReference);
    if (pointer(target) !== null) {
      reference.fieldc = target;
      links.link(reference, spriteHead(target));
    }
    return reference;
  }
  function assignSpriteReference(reference, target) {
    links.assign(reference, target);
  }
  // Inlined by-value argument dtors only repair neighbors, not dying storage.
  function retireArgument(reference) {
    const next = reference.field4;
    if (next !== reference) {
      record(next, "next link").field8 = reference.field8;
      record(reference.field8, "previous link").field4 = reference.field4;
    }
  }
  function constructEvent(token) {
    constructReference(embedded(token, "field8"), tables.spriteReference);
    constructReference(embedded(token, "field18"), tables.spriteReference);
    token.field0 = tables.interaction;
    token.field4 = -1;
    assignSpriteReference(token.field8, null);
    assignSpriteReference(token.field18, null);
    token.field0 = tables.event;
  }
  function initializeEvent(token) {
    // 4cf8f5 evaluates right-to-left; reads of 66acf8 cannot be coalesced.
    const second = constructSpriteReference({}, call("getNativeNullSprite"));
    const first = constructSpriteReference({}, call("getNativeNullSprite"));
    const nestedSecond = constructSpriteReference({}, second.fieldc);
    const nestedFirst = constructSpriteReference({}, first.fieldc);
    const temporary = { field4: -1 };
    constructSpriteReference(embedded(temporary, "field8"), nestedFirst.fieldc);
    constructSpriteReference(embedded(temporary, "field18"), nestedSecond.fieldc);
    temporary.field0 = tables.interaction;
    retireArgument(nestedFirst);
    retireArgument(nestedSecond);
    temporary.field0 = tables.event;
    retireArgument(first);
    retireArgument(second);
    token.field4 = temporary.field4;
    assignSpriteReference(token.field8, temporary.field8.fieldc);
    assignSpriteReference(token.field18, temporary.field18.fieldc);
    temporary.field0 = tables.interaction;
    links.destroy(temporary.field18, 0);
    links.destroy(temporary.field8, 0);
  }
  function vector(offset) {
    const value = member(offset);
    value.field8 = 0;
    value.field0 = null;
    value.field4 = 0;
    const allocation = call("allocateNativePetConstruction", 0);
    if (allocation !== null && (!allocation || typeof allocation !== "object")) {
      fail("vector allocation object or null");
    }
    value.field0 = allocation;
  }
  function installTables(final) {
    const state = storage();
    const base = state.field130;
    // Native captures the vbtable before writing the other vtables.
    state.field0 = final ? tables.root : tables.intermediateRoot;
    member(0x3430).field0 = final ? tables.update : tables.intermediateUpdate;
    member(0x364c).field0 = final ? tables.member364c : tables.intermediate364c;
    if (final) actor.stateMachine.field0 = tables.state;
    const offset = (0x130 + integer(record(base, "execution.field130").field4,
      "signed sprite virtual-base displacement")) | 0;
    record(state[key(offset)], `constructed virtual-base head at ${key(offset)}`).field0 =
      final ? tables.head : tables.intermediateHead;
  }
  function constructInfoReference(reference, target) {
    constructReference(reference, tables.petzInfoReference);
    if (target !== null) {
      reference.fieldc = record(target, "PetzInfo");
      links.link(reference, record(target.field1408, "PetzInfo.field1408 head"));
    }
    return reference;
  }
  function assignInfoReference(reference, target) {
    if (target !== reference.fieldc) {
      links.detach(reference);
      reference.fieldc = target;
      if (target !== null) {
        const vtable = record(reference.field0, "PetzInfo reference vtable");
        if (vtable === tables.petzInfoReference) {
          links.link(reference, record(record(target, "PetzInfo").field1408, "PetzInfo.field1408 head"));
        } else {
          call("linkBallStateResource", reference, vtable, target, 0x1408);
        }
      }
    }
  }

  function construct(virtualBaseFlag) {
    if (!Number.isInteger(virtualBaseFlag) || virtualBaseFlag < -0x80000000 ||
        virtualBaseFlag > 0xffffffff) fail("virtual-base flag DWORD");
    const state = storage();
    if (actor.field130 !== undefined && state.field130 === undefined) state.field130 = actor.field130;
    if (actor.field130 !== undefined && actor.field130 !== state.field130) {
      fail("one shared actor/execution field130 vbtable");
    }
    alias(actor, "field130", () => state.field130, value => { state.field130 = value; });
    const update = member(0x3430);
    if (update.field4 !== undefined && state.field3434 === undefined) state.field3434 = update.field4;
    alias(update, "field4", () => state.field3434, value => { state.field3434 = value; });
    if (virtualBaseFlag !== 0) {
      state.field130 = NATIVE_PET_VBTABLE;
      state.field3434 = NATIVE_PET_UPDATE_VBTABLE;
      const head = member(0x4bd8);
      head.field8 = head;
      head.field4 = head;
      head.field0 = tables.linkHead;
    }
    if (world?.constructNativeAlpoSprite === undefined) createNativeAlpoConstruction(actor, world).construct(0);
    else call("constructNativeAlpoSprite", actor, 0);
    constructReference(member(0x3cd0), tables.reference3cd0);
    installTables(false);
    constructNativeStateMachine(embedded(actor, "stateMachine"));
    constructReference(member(0x3dc8), tables.spriteReference);
    constructReference(member(0x3dd8), tables.spriteReference);
    const event = member(0x3ea4);
    constructEvent(event);
    state.field3ecc = integer(call("nextUnixTime", null), "time(NULL) signed DWORD");
    for (const offset of [0x3ed8, 0x3ee8]) constructReference(member(offset), tables.petReference);
    alias(state, "field3ef4", () => state.field3ee8.fieldc,
      value => { state.field3ee8.fieldc = value; });
    for (const offset of [0x3ef8, 0x3f08, 0x3f18, 0x3f28, 0x48b0, 0x48c0, 0x48d0]) {
      constructReference(member(offset), tables.spriteReference);
    }
    const initialization = createNativePetInitialization(actor, world);
    initialization.initSocialAwareness();
    vector(0x48e0);
    vector(0x48ec);
    initializeEvent(event);
    initialization.initInternals();
    state.field491c = integer(call("nextUnixTime", null), "time(NULL) signed DWORD");
    constructReference(member(0x4930), tables.spriteReference);
    constructReference(member(0x495c), tables.reference495c);
    for (const offset of [0x4a80, 0x4a90, 0x4aa0, 0x4ab0]) {
      constructReference(member(offset), tables.spriteReference);
    }
    constructReference(member(0x4ac0), tables.reference4ac0);
    for (const offset of [0x4ad0, 0x4ae0, 0x4af0, 0x4b00]) {
      constructReference(member(offset), tables.reference4ad0, true);
    }
    for (const offset of [0x4b10, 0x4b20, 0x4b34]) {
      constructReference(member(offset), tables.spriteReference, true);
    }
    vector(0x4b48);
    state.flag4b54 = 0;
    const infoReference = member(0x4b58);
    alias(state, "field4b64", () => state.field4b58.fieldc,
      value => { state.field4b58.fieldc = value; });
    constructReference(infoReference, tables.petzInfoReference, true);
    constructReference(member(0x4ba0), tables.spriteReference);
    constructReference(member(0x4bb0), tables.reference495c);
    vector(0x4bc0);
    installTables(true);
    state.field4bd4 = 0;
    state.flag4bcd = 0;
    let info = call("allocateNativePetConstruction", 0x5bc88);
    if (info !== null) {
      const allocation = record(info, "PetzInfo allocation or null");
      info = record(world?.constructNativePetzInfo === undefined
        ? constructNativePetzInfo(allocation, world) : call("constructNativePetzInfo", allocation), "constructed PetzInfo");
      if (info !== allocation) fail("PetzInfo constructor returning its receiver");
    }
    const temporary = constructInfoReference({}, info);
    assignInfoReference(infoReference, temporary.fieldc);
    links.destroy(temporary, 0);
    state.flag2d3a = 1;
    state.field3d48 = null;
    state.field3d4c = null;
    state.field3ce4 = 0;
    state.field3ce8 = 0;
    state.field3d50 = null;
    state.field3d54 = null;
    state.field3c28 = null;
    state.field3d58 = null;
    state.field48f8 = 0x44454620;
    state.field48fc = 0x44454620;
    state.field3d44 = null;
    for (const offset of [0x4ad0, 0x4ae0, 0x4af0, 0x4b00, 0x4ac0]) {
      assignSpriteReference(member(offset), null);
    }
    state.flag490f = 0;
    state.flag4918 = 1;
    return actor;
  }
  return { construct };
}
