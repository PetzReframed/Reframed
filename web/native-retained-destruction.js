import { createNativeReferenceLink } from "./native-reference-link.js";

// Original Petz 5.exe SHA256:
// 908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab.
// Parent Ghidra report: pyghidra-live-cache-destruction.json, FUN_0045b450.
// Read-only PE/Capstone verification, exclusive end:
// 45b450..45b4b1 (97 bytes), SHA256:
// 7c3ef3ab674341eeb71babde2b6590dccf42bd23c5ca9158b7b630b688dfa6d1.
// Pins: 45b453=8b4f10; 45b45b=c700ac765a00; 45b466=895108;
// 45b46f=895104; 45b472=894008; 45b475=894004; 45b478=8b4704;
// 45b47c=8b37; 45b48f=ff5208; 45b492=83c610; 45b499=8b07;
// 45b4a1=e83a8b0000; 45b4a9=c70700000000.
//
// Same live backing and hooks as native-retained-vector:
// field0 Array|null, field4 signed DWORD count, field8 capacity (untouched),
// fieldc embedded reference link. No allocation, count/capacity reset, resource
// release, owner deletion, or fieldc resource clearing occurs in this body.
// Embedded link destruction reuses the exact shared base-vtable/unlink stores.
// Required synchronous world hooks (this=world), only when reached:
// destroyRetainedReference(record, 0) [virtual +8, host dispatches vtable]
// freeRetainedReferences(allocation) [463fe0, not the containing owner]
// destroy returns undefined. Wire destroyBallStateRetained(token) by resolving
// the retained object and calling destroy; BallState owns the subsequent free.
// Initial count/storage stay captured through callbacks; the allocation freed
// is reloaded afterward. Failures preserve the completed prefix without cleanup.
const fail = detail => { throw new Error(`Native retained destruction requires ${detail}.`); };
const object = (value, name) => {
  if (value === null || typeof value !== "object" || Array.isArray(value)) fail(name);
  return value;
};
const allocation = value => {
  if (value !== null && !Array.isArray(value)) fail("allocation Array or null");
  return value;
};
const call = (world, name, ...args) => {
  const callback = world?.[name];
  if (typeof callback !== "function") fail(name);
  const result = callback.call(world, ...args);
  if (result && typeof result.then === "function") fail(`synchronous ${name}`);
};

export function createNativeRetainedDestruction(world) {
  const links = createNativeReferenceLink(world);

  function destroy(list) {
    object(list, "retained object");
    links.destroy(object(list.fieldc, "embedded retained+c link"), 0);
    const count = list.field4;
    const storage = list.field0;
    if (!Number.isInteger(count) || count < -0x80000000 || count > 0x7fffffff) {
      fail("signed retained count");
    }
    for (let index = 0; index < (count >>> 0); index++) {
      const byteOffset = (index * 16) >>> 0;
      const record = object(allocation(storage)?.[byteOffset / 16],
        `record at byte offset ${byteOffset}`);
      call(world, "destroyRetainedReference", record, 0);
    }
    const current = list.field0;
    if (current !== null) {
      call(world, "freeRetainedReferences", allocation(current));
      list.field0 = null;
    }
  }

  return { destroy };
}
