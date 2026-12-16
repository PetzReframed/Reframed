import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews,createNativeFixedLink} from './native-actor-storage.js';
// Original Petz 5.exe SHA256:
// 908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab.
// Read-only PeFile/Capstone ranges (exclusive ends), SHA256:
// 481e80..481ecb assignment:
// a704f40939c187063bebeb3e2fcb5bca50b2b0a602c61612241d23aed18b3743.
// 403300..403323 link:
// 72839e247b3de61ef26722cdd9cb0ddf7bac4c2347f312892867ed02d388dad3.
// 406470..40649f unlink:
// 558a62d3bd2326bacaa1217da4350c0d49b7428bc53103eff579d988bce3245e.
// 4929b0..4929ce scalar deleting destructor:
// 2ae0fc2d74c586e9f4ea2e7d22f9c17bbe008b095ba5a04736637c6051ebea65.
// 4acbf0..4acc13 destructor body:
// a0cd709258c2765ab5b4019bbd4d0f2f7182a5d450c4791ada2d9b63f9f94e6c.
// 4032e0..4032fd base unlink:
// fb0f16407240880561b6be5b48c65d505a28663c18018d59c087de056a0c6889.
// 4098f0..4098f1 release (RET):
// ae3f4619b0413d70d3004b9131c3752153074e45725be13b9a148978895e359e.
// 463fe0..463fed low-level delete wrapper (callback boundary):
// 4726aaff10c190014e9717755951bcff4bd975aac582391c78bb14f76d3aa52c.
// Pins: 481e8a=7439; 481e96=895008; 481e9f=895004; 481ec2=ff5004;
// 40330a=ff10; 403313=894e04; 403316=897108; 40331c=897004;
// 406493=ff520c; 406496=c7460c00000000; 4acbf3=c701ac765a00;
// 4929b3=e838a20100; 4929b8=f644240801; 4929c0=e81b16fdff.
//
// Live record/head backing: field0 vtable identity, field4 next, field8
// previous, fieldc resource object/null. Self-linked records point to themselves.
// resource.field130.field4 is a signed DWORD virtual-base displacement.
// Constructor 45b1f0 installs 005a94a0: slots +0=406470, +4=403300,
// +8=4929b0, +c=4098f0. Base 005a76ac: +0=4032e0, +4=403300.
// The exports below are identities, NOT duck-typed numeric address lookups.
export const NATIVE_LEDGE_REFERENCE_TABLE = Object.freeze({ address: 0x5b5a3c });
// The heap may have interned this original address through another native constructor.
export function isNativeLedgeReferenceTable(table, record) {
  if (table === NATIVE_LEDGE_REFERENCE_TABLE) return true;
  const heap = nativeRuntimeMemoryFor(record);
  return !!heap && table === heap.resolvePointer(heap.token(NATIVE_LEDGE_REFERENCE_TABLE));
}
export const NATIVE_PETZ_INFO_REFERENCE_LINK_VTABLE = Object.freeze({ address: 0x5a79ec });
export const NATIVE_WORLD_CONTROLLER_REFERENCE_TABLE = Object.freeze({ address: 0x5bdcf4 });
export const NATIVE_ADOPTION_REFERENCE_TABLE = Object.freeze({ address: 0x5ba188 });
export const NATIVE_CASE_REFERENCE_TABLE = Object.freeze({ address: 0x5b1524 });
// ScriptSprite 5aa8d0 has the same four slots (source pinned by clone evidence).
export const NATIVE_SCRIPT_REFERENCE_LINK_VTABLE = Object.freeze({ address: 0x5aa8d0 });
export const NATIVE_REFERENCE_LINK_VTABLE = Object.freeze({ address: 0x5a94a0 });
export const NATIVE_REFERENCE_LINK_BASE_VTABLE = Object.freeze({ address: 0x5a76ac });
export const NATIVE_SPRITE_REFERENCE_LINK_VTABLE = Object.freeze({ address: 0x5b57ec });
export const NATIVE_CHARACTER_REFERENCE_LINK_VTABLE = Object.freeze({ address: 0x5b63b4 });
export const NATIVE_GLOBAL_PET_OWNER_LINK_VTABLE = Object.freeze({ address: 0x5b6400 });
export const NATIVE_TEXTURE_REFERENCE_LINK_VTABLE = Object.freeze({ address: 0x5ab574 });
export const NATIVE_TEXTURE_CACHE_LINK_VTABLE = Object.freeze({ address: 0x5ab53c });
export const NATIVE_UTILITY_REFERENCE_LINK_VTABLE = Object.freeze({ address: 0x5b75e0 });

//4acbd0..4acbe6, also used by static initializers4a6640/4a6680.
export function constructNativeSpriteReference(reference) {
  reference.field8 = reference; reference.field4 = reference;
  reference.fieldc = null; reference.field0 = NATIVE_SPRITE_REFERENCE_LINK_VTABLE;
  return reference;
}

// Static references constructed at4a6640/4a6680. The direct actor globals
// are the +c words of those same records, including writes during unlink.
export function bindNativeSpriteReferenceGlobals(world, held, selected) {
  world.global66a088 = held; world.global66a098 = selected;
  for (const [name, reference] of [['global66a094', 'global66a088'], ['global66a0a4', 'global66a098']]) {
    Object.defineProperty(world, name, { configurable: true, enumerable: true,
      get: () => world[reference].fieldc,
      set: value => { world[reference].fieldc = value; },
    });
  }
}

// Synchronous world callbacks, required only on paths that invoke them:
// resolveReferenceLinkHead(resource, signedAdjustedOffset) -> head object
//   resolves resource + ((0x130 + resource.field130.field4)|0).
// deleteReferenceLink(record) -> ignored                      [463fe0]
// Unknown vtables (no guessed implementations):
// linkBallStateResource(record, vtable, resource, signedAdjustedOffset) -> ignored
// unlinkReferenceLink(record, vtable) -> ignored               [vtable+0]
// releaseReferenceLink(record, vtable) -> ignored              [vtable+c]
// All retain this=world; promises are rejected after synchronous side effects.
// assign returns the original resource argument; link/unlink return undefined;
// destroy returns record. destroy is the concrete 4929b0 body, not a virtual
// destructor dispatcher: it always installs the base vtable, never clears
// fieldc, and calls delete only if the supplied DWORD flags have bit 0 set.
const fail = message => { throw new Error(`Native reference link requires ${message}.`); };
const object = (value, name) => {
  if (!value || typeof value !== "object" || Array.isArray(value)) fail(name);
  return value;
};
const signed = value => {
  if (!Number.isInteger(value) || value < -0x80000000 || value > 0x7fffffff) {
    fail("resource.field130.field4 signed DWORD");
  }
  return value;
};
const call = (world, name, ...args) => {
  const callback = world?.[name];
  if (typeof callback !== "function") fail(name);
  const result = callback.call(world, ...args);
  if (result && typeof result.then === "function") fail(`synchronous ${name}`);
  return result;
};
// Module XTSmartPtr tables whose +0 and +c are byte copies of 406470 and the
// 4098f0 RET (Arabia.env 4710/46fc: 10002390/10002380, 10002570/10002560).
// Canonical module XDLink heads have only three slots and no +c payload.
const moduleDetaching = new WeakSet();
export const registerNativeModuleDetachingReferenceTable = table => { moduleDetaching.add(table); return table; };
export const isNativeModuleDetachingReferenceTable = table => moduleDetaching.has(table);
const moduleReleasing = new WeakSet();
export const registerNativeModuleReleasingReferenceTable = table => { moduleReleasing.add(table); return table; };
export const isNativeModuleReleasingReferenceTable = table => moduleReleasing.has(table);
// LnZ5aa4ac shares406470 unlink and4098f0 release; its deleting slot differs.
// Pet +4ac0 (the dug Sprite_Dirt, 5b9c78) has 5b5fec's 406470/403300/4929b0/4098f0.
const releasing = (vtable, record) => isNativeLedgeReferenceTable(vtable, record) || moduleReleasing.has(vtable) || vtable?.address === 0x5aa4ac || vtable?.address === 0x5b5fec || vtable?.address === 0x5b9c78 || vtable === NATIVE_SCRIPT_REFERENCE_LINK_VTABLE || vtable === NATIVE_REFERENCE_LINK_VTABLE || vtable === NATIVE_CHARACTER_REFERENCE_LINK_VTABLE ||
  vtable === NATIVE_SPRITE_REFERENCE_LINK_VTABLE || vtable === NATIVE_GLOBAL_PET_OWNER_LINK_VTABLE ||
  vtable === NATIVE_TEXTURE_REFERENCE_LINK_VTABLE || vtable === NATIVE_TEXTURE_CACHE_LINK_VTABLE ||
  vtable === NATIVE_UTILITY_REFERENCE_LINK_VTABLE || vtable === NATIVE_CASE_REFERENCE_TABLE || vtable === NATIVE_ADOPTION_REFERENCE_TABLE || vtable === NATIVE_WORLD_CONTROLLER_REFERENCE_TABLE ||
  vtable === NATIVE_PETZ_INFO_REFERENCE_LINK_VTABLE;
const known = vtable => releasing(vtable) || vtable === NATIVE_REFERENCE_LINK_BASE_VTABLE;

// The next register can be captured before a vtable store (destructor).
// Pointer copies are not dereferences: even a bad previous pointer is stored
// into next+8 before the subsequent dereference fails. Reloads preserve aliases.
function detach(record, next) {
  if (next !== record) {
    object(next, "next link").field8 = record.field8;
    object(record.field8, "previous link").field4 = record.field4;
    record.field8 = record;
    record.field4 = record;
  }
}

export function createNativeReferenceLink(world) {
  // Diagnostics only (native-case-null-watch.js): a Case-table reference whose
  // clear takes g_Case (66ab54) from a sprite to null. One table compare otherwise.
  function caseWatched(record, vtable) {
    if (vtable !== NATIVE_CASE_REFERENCE_TABLE || world.noteNativeCaseCleared === undefined) return null;
    const current = world.global66ab54;
    return current === null || current === 0 || current === undefined ? null : current;
  }
  function caseCleared(previous) {
    const current = world.global66ab54;
    if (current === null || current === 0) world.noteNativeCaseCleared(previous);
  }
  function detachReference(record) {
    object(record, "record");
    detach(record, record.field4);
  }

  function unlink(record) {
    object(record, "record");
    detach(record, record.field4);
    const vtable = object(record.field0, "record vtable");
    if (!releasing(vtable, record)) {
      call(world, "releaseReferenceLink", record, vtable);
    }
    const watched = caseWatched(record, vtable);
    record.fieldc = null;
    if (watched !== null) caseCleared(watched);
  }

  function link(record, targetHead) {
    object(record, "record");
    if (record.field4 !== record) {
      const vtable = object(record.field0, "record vtable");
      if (releasing(vtable, record)) unlink(record);
      else if (vtable === NATIVE_REFERENCE_LINK_BASE_VTABLE || moduleDetaching.has(vtable)) detach(record, record.field4);
      else call(world, "unlinkReferenceLink", record, vtable);
    }
    const head = object(targetHead, "target head");
    const next = head.field4;
    record.field4 = next;
    object(next, "target next link").field8 = record;
    record.field8 = head;
    head.field4 = record;
  }

  function assign(record, resource) {
    object(record, "record");
    const previous = record.fieldc;
    if (resource !== null) object(resource, "resource or null");
    if (resource !== previous) {
      detach(record, record.field4);
      const watched = resource === null ? caseWatched(record, record.field0) : null;
      record.fieldc = resource;
      if (watched !== null) caseCleared(watched);
      if (resource !== null) {
        const base = resource.field130;
        const vtable = object(record.field0, "record vtable");
        const adjusted = (signed(object(base, "resource.field130").field4) + 0x130) | 0;
        if (known(vtable)) {
          const head = call(world, "resolveReferenceLinkHead", resource, adjusted);
          link(record, head);
        } else {
          call(world, "linkBallStateResource", record, vtable, resource, adjusted);
        }
      }
    }
    return resource;
  }

  function destroy(record, flags) {
    object(record, "record");
    const next = record.field4;
    record.field0 = NATIVE_REFERENCE_LINK_BASE_VTABLE;
    detach(record, next);
    if (!Number.isInteger(flags) || flags < -0x80000000 || flags > 0xffffffff) {
      fail("destructor flags DWORD");
    }
    if (flags & 1) call(world, "deleteReferenceLink", record);
    return record;
  }

  return { assign, link, unlink, destroy, detach: detachReference };
}

// Row index of a 16-byte reference array at raw: the object its pointer reads
// back as. Publishing the array (a vector's +0) makes the raw allocation itself
// the pointer of row 0, so ring links read and write that raw object through
// byte accessors, never as plain properties of it. One record-view set per owner.
const referenceRowViews = new WeakMap();
export function nativeReferenceRow(raw, index) {
  const heap = nativeRuntimeMemoryFor(raw) ?? fail("shared heap reference array");
  const owner = heap.owner(raw), offset = heap.bytes(raw).byteOffset - owner.byteOffset + Math.imul(index, 16);
  let views = referenceRowViews.get(owner);
  if (!views) { views = createNativeHeapRecordViews(heap, owner); referenceRowViews.set(owner, views); }
  const projected = createNativeFixedLink(views, offset), reference = heap.resolvePointer(heap.token(projected));
  if (reference instanceof Uint8Array && reference !== projected) {
    // Published vectors often return the allocation itself as the first
    // link. Keep its accessors only while both halves are still installed.
    const first = reference === owner && offset === 0 ? (views.firstLink ??= []) : null;
    for (const at of [0, 4, 8, 12]) {
      const name = `field${at.toString(16)}`, current = Object.getOwnPropertyDescriptor(reference, name);
      if (current?.configurable === false) continue;
      const saved = first?.[at >> 2];
      if (saved && current?.enumerable && current.get === saved.get && current.set === saved.set) continue;
      const access = saved ?? {configurable: true, enumerable: true,
        get: () => heap.readPointer(owner, offset + at), set: value => heap.writePointer(owner, offset + at, value)};
      Object.defineProperty(reference, name, access);
      if (first) first[at >> 2] = access;
    }
  }
  return reference;
}

// 4eaa20: the count and allocation are captured before any virtual destructor.
export function destroyNativeReferenceArray(storage, byteOffset, count, world) {
  if (!Number.isInteger(byteOffset) || byteOffset < 0 || byteOffset % 16 !== 0) {
    fail("aligned reference array offset");
  }
  if (!Number.isInteger(count) || count < -0x80000000 || count > 0x7fffffff) {
    fail("signed reference array count");
  }
  const links = createNativeReferenceLink(world);
  for (let i = 0; i < (count >>> 0); i++) {
    const record = object(storage?.[byteOffset / 16 + i], "reference array entry");
    const table = object(record.field0, "reference array entry vtable");
    if (releasing(table)) links.destroy(record, 0);
    else call(world, "destroyRetainedReference", record, 0);
  }

}

// Inline null check followed by the original out-of-line base Detach.
export function clearNativeReferenceTarget(record) {
  object(record, "record");
  const target = record.fieldc;
  if (target === null) return;
  object(target, "reference target or null");
  if (record.field4 !== record) detach(record, record.field4);
  record.fieldc = null;
}
