import { NATIVE_REFERENCE_LINK_VTABLE } from "./native-reference-link.js";

// Original Petz 5.exe (8679424 bytes), SHA256:
// 908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab.
// Read-only PE/Capstone verification; exclusive ends, no alignment padding:
// 42e0b0..42e0e7 (55 bytes), capacity:
// c12e675e11a3c53f5188939762f1554dfbf615dddfc100a96a14364ef868b2d0.
// 45aee0..45afe5 (261 bytes), copy:
// c4e27180a2ff060422c3d9a8cdd321e82aa4f39c10f5155b24942fb56ca8e767.
// 45b240..45b312 (210 bytes), resize:
// e5b8b85fc73f77ddd5f3bed8f3c54b884deef79dae8e2a687c9c2f58abd96ad6.
// 45b1f0..45b23d (77 bytes), construct:
// b6bd8e6bd5ae83e52cd76eea84799cda1f3f3d9b8bd113118965d1b66e50c90d.
// Pins: 45aeed=8b7804; 45aef7=03c0; 45af71=8b5d00;
// 45af74=897d04; 45af77=8b30; 45b24d=894608; 45b25d=8b4e04;
// 45b263=8906; 45b26e=8b4604; 45b2dd=8b4604; 45b209=f3ab;
// 45b222=895208; 45b225=895204; 45b228=894a0c; 45b22b=c702a0945a00.
// Capacity pins: 42e0b3=8b4108; 42e0be=d1e0; 42e0cb=7c04;
// 42e0d9=7e04; 42e0e4=c20400. BallState assignment calls capacity at
// 4512ed=e8becdfdff then resize at 4512f5=e8469f0000, only when the
// source count exceeds destination capacity (signed jle at 4512e8=7e10).
// The inline growth at 45aef7..45af23 uses the same signed max/doubling.
//
// Lists: field0 Array allocation/null, field4 signed count, field8 signed
// capacity. fieldc (the embedded link) is deliberately NOT touched by copy.
// Each 16-byte allocation slot must already be an object identity with DWORD
// fields field0/field4/field8/fieldc. Unconstructed slots may be {} but not
// holes: the allocator owns identities, this helper only writes their fields.
// construct's zero phase writes numeric 0 to ALL fields before any constructor
// runs. Its constructor writes previous=self, next=self, resource=null, vtable.
// No slicing/snapshotting: shared slots, arrays, and live getters stay aliased.
//
// Synchronous world hooks (this=world), required only when reached:
// allocateRetainedReferences(unsignedByteLength) -> Array|null [463ff0]
// freeRetainedReferences(allocation)                         [463fe0]
// assignBallStateReference(record, resource|null)            [481e80 semantics]
// destroyRetainedReference(record, flags=0)                  [virtual +8]
// Assignment/destruction hooks own link mutations; wire the shared native
// reference-link implementation, not a resource-only synthetic assignment.
// copy/resize return their destination; construct returns undefined.
// Counts/capacities are signed DWORD inputs (construct also accepts unsigned
// counts); byte offsets are aligned unsigned DWORDs. Address wrap outside the
// supplied allocation fails at the first missing slot, without rollback.
const fail = detail => { throw new Error(`Native retained vector requires ${detail}.`); };
const object = (value, name) => {
  if (value === null || typeof value !== "object" || Array.isArray(value)) fail(name);
  return value;
};
const signed = (value, name) => {
  if (!Number.isInteger(value) || value < -0x80000000 || value > 0x7fffffff) fail(`${name} signed DWORD`);
  return value === 0 ? 0 : value;
};
const countWord = value => {
  if (!Number.isInteger(value) || value < -0x80000000 || value > 0xffffffff) fail("count DWORD");
  return value >>> 0;
};
const allocation = value => {
  if (value !== null && !Array.isArray(value)) fail("allocation Array or null");
  return value;
};
const record = (storage, byteOffset) => {
  allocation(storage);
  return object(storage?.[byteOffset / 16], `record at byte offset ${byteOffset}`);
};
const call = (world, name, ...args) => {
  const callback = world?.[name];
  if (typeof callback !== "function") fail(name);
  const result = callback.call(world, ...args);
  if (result && typeof result.then === "function") fail(`synchronous ${name}`);
  return result;
};
const resource = value => value === null ? null : object(value, "resource or null");
const grownCapacity = (capacity, count) => Math.max(1, (capacity << 1) | 0, count);

// 42e0b0 reads only list+8 and never allocates or mutates the list.
// Doubling wraps before both signed comparisons; there is no overflow clamp.
export function nativeBallStateCapacity(list, count) {
  const capacity = signed(object(list, "list").field8, "capacity");
  return grownCapacity(capacity, signed(count, "count"));
}

export function createNativeRetainedVector(world) {
  function construct(storage, byteOffset, count) {
    if (!Number.isInteger(byteOffset) || byteOffset < 0 || byteOffset > 0xffffffff || byteOffset % 16) {
      fail("aligned unsigned byte offset");
    }
    count = countWord(count);
    const zeroCount = ((count << 4) >>> 0) / 16;
    for (let i = 0; i < zeroCount; i++) {
      const target = record(storage, (byteOffset + i * 16) >>> 0);
      target.field0 = 0;
      target.field4 = 0;
      target.field8 = 0;
      target.fieldc = 0;
    }
    for (let i = 0; i < count; i++) {
      const target = record(storage, (byteOffset + i * 16) >>> 0);
      target.field8 = target;
      target.field4 = target;
      target.fieldc = null;
      target.field0 = NATIVE_REFERENCE_LINK_VTABLE;
    }
  }

  function assignRecords(destination, source, count) {
    for (let i = 0; i < count; i++) {
      // Native loads the source resource before reading destination fields.
      const value = resource(record(source, (i * 16) >>> 0).fieldc);
      call(world, "assignBallStateReference", record(destination, (i * 16) >>> 0), value);
    }
  }

  function destroyRecords(storage, byteOffset, count) {
    for (let i = 0; i < (count >>> 0); i++) {
      call(world, "destroyRetainedReference", record(storage, (byteOffset + i * 16) >>> 0), 0);
    }
  }

  function resize(list, capacity) {
    object(list, "list");
    capacity = signed(capacity, "capacity");
    const previous = list.field0;
    list.field8 = capacity;
    const next = call(world, "allocateRetainedReferences", (capacity << 4) >>> 0);
    const initialCount = signed(list.field4, "count");
    list.field0 = next;
    construct(next, 0, initialCount);
    const retainedCount = signed(list.field4, "count");
    const destination = list.field0;
    assignRecords(destination, previous, retainedCount);
    destroyRecords(previous, 0, signed(list.field4, "count"));
    if (previous !== null) call(world, "freeRetainedReferences", allocation(previous));
    return list;
  }

  function copy(destination, source) {
    object(destination, "destination list"); object(source, "source list");
    const count = signed(source.field4, "source count");
    const capacity = signed(destination.field8, "destination capacity");
    if (count > capacity) {
      resize(destination, grownCapacity(capacity, count));
    }
    const previousCount = signed(destination.field4, "destination count");
    if (previousCount < count) {
      construct(destination.field0, (previousCount << 4) >>> 0, (count - previousCount) | 0);
    } else if (count < previousCount) {
      destroyRecords(destination.field0, (count << 4) >>> 0, (previousCount - count) | 0);
    }
    const destinationRecords = destination.field0;
    destination.field4 = count;
    const sourceRecords = source.field0;
    assignRecords(destinationRecords, sourceRecords, count);
    return destination;
  }

  return { copy, resize, construct };
}
