import test from "node:test";
import assert from "node:assert/strict";
import {
  createNativePetConstruction, NATIVE_PET_CONSTRUCTION_VTABLES as T,
  NATIVE_PET_VBTABLE, NATIVE_PET_UPDATE_VBTABLE,
} from "../../web/petz/native-pet-construction.js";
import {
  createNativeReferenceLink, NATIVE_REFERENCE_LINK_BASE_VTABLE,
  NATIVE_SPRITE_REFERENCE_LINK_VTABLE, NATIVE_GLOBAL_PET_OWNER_LINK_VTABLE,
} from "../../web/petz/native-reference-link.js";

function head() {
  const value = {};
  value.field4 = value;
  value.field8 = value;
  return value;
}
function ring(value) {
  const result = [];
  let previous = value;
  for (let link = value.field4; link !== value; link = link.field4) {
    assert.equal(link.field8, previous);
    assert.ok(result.length < 30, "finite intrusive ring");
    result.push(link);
    previous = link;
  }
  assert.equal(value.field8, previous);
  return result;
}
function sprite(displacement = 0x80) {
  return { field130: { field4: displacement }, head: head() };
}
// These explicit boundary doubles isolate the recovered OUTER constructor;
// they do not claim to reconstruct AlpoSprite, PetzInfo, a model, or an actor
// usable by a game renderer. Separate composition tests exercise real defaults.
function fixture({ virtual = 1, nullSprite = null, nullInfo = false } = {}) {
  const state = { flag3e14: 255, untouched: 456, field3ce0: 987,
    field491c: "old time", field3d48: "old manager", field4bd4: 999 };
  const actor = { execution: state, stateMachine: { field8: 123, field34: 456 } };
  const events = [], allocations = [], info = { untouched: 77 };
  const world = {
    constructNativeAlpoSprite(receiver, flag) {
      assert.equal(this, world);
      assert.equal(receiver, actor);
      assert.equal(flag, 0);
      events.push("alpo");
      state.field3430.baseWitness = 1;
    },
    nextUnixTime(argument) {
      assert.equal(this, world);
      assert.equal(argument, null);
      events.push("time");
      return events.filter(event => event === "time").length * 1000;
    },
    allocateNativePetConstruction(bytes) {
      assert.equal(this, world);
      events.push(`allocate:${bytes}`);
      if (bytes === 0x5bc88) return nullInfo ? null : info;
      assert.equal(bytes, 0);
      const allocation = [];
      allocations.push(allocation);
      return allocation;
    },
    getNativeNullSprite() {
      assert.equal(this, world);
      events.push("nullSprite");
      return nullSprite;
    },
    resolveReferenceLinkHead(resource, adjusted) {
      assert.equal(this, world);
      assert.equal(adjusted, (0x130 + resource.field130.field4) | 0);
      events.push("head");
      return resource === actor ? state[`field${adjusted.toString(16)}`] : resource.head;
    },
    nextRandom() { assert.equal(this, world); events.push("random"); return 20; },
    constructNativePetzInfo(allocation) {
      assert.equal(this, world);
      assert.equal(allocation, info);
      events.push("info");
      allocation.field1408 = head();
      return allocation;
    },
  };
  const api = createNativePetConstruction(actor, world);
  return { state, actor, world, api, events, allocations, info, run: () => api.construct(virtual) };
}

test("outer constructor uses exact service order and real zero-byte allocations", () => {
  const f = fixture();
  assert.equal(f.run(), f.actor);
  assert.deepEqual(f.events, [
    "alpo", "time", "allocate:0", "allocate:0", "nullSprite", "nullSprite", "random",
    "time", "allocate:0", "allocate:0", `allocate:${0x5bc88}`, "info",
  ]);
  assert.equal(f.state.field3ecc, 1000);
  assert.equal(f.state.field491c, 2000);
  for (const [index, offset] of [0x48e0, 0x48ec, 0x4b48, 0x4bc0].entries()) {
    assert.deepEqual(f.state[`field${offset.toString(16)}`], {
      field0: f.allocations[index], field4: 0, field8: 0,
    });
  }
  assert.equal(new Set(f.allocations).size, 4);
  assert.equal(f.state.field3f38, 300);
  assert.equal(f.state.field3f40, 100);
  assert.equal(f.state.field3e04, 130);
  assert.equal(f.state.flag3ed5, 0);
  assert.equal(f.state.field4bd4, 0);
  assert.equal(f.state.flag4bcd, 0);
  assert.equal(f.state.flag2d3a, 1);
  assert.equal(f.state.flag490f, 0);
  assert.equal(f.state.flag4918, 1);
  for (const name of ["field3d44", "field3d48", "field3d4c", "field3d50",
    "field3d54", "field3d58", "field3c28"]) assert.equal(f.state[name], null);
});

test("final vtables use native receivers and the shared reference identities", () => {
  const f = fixture();
  f.run();
  assert.equal(f.state.field0, T.root);
  assert.equal(f.state.field3430.field0, T.update);
  assert.equal(f.state.field3430.baseWitness, 1);
  assert.equal(f.state.field364c.field0, T.member364c);
  assert.equal(f.actor.stateMachine.field0, T.state);
  assert.equal(f.state.field4bd8.field0, T.head);
  assert.equal(f.state.field3ed8.field0, NATIVE_GLOBAL_PET_OWNER_LINK_VTABLE);
  assert.equal(f.state.field3ee8.field0, NATIVE_GLOBAL_PET_OWNER_LINK_VTABLE);
  assert.equal(f.state.field3dc8.field0, NATIVE_SPRITE_REFERENCE_LINK_VTABLE);
  assert.equal(f.state.field495c.field0.address, 0x5b5a3c);
  assert.equal(f.state.field4ac0.field0.address, 0x5b9c78);
  assert.equal(f.state.field4ad0.field0.address, 0x5b75e0);
  assert.equal(f.state.field4b58.field0.address, 0x5a79ec);
  assert.equal(f.state.field4bb0.field0, f.state.field495c.field0);
  for (const offset of [0x3cd0, 0x3dc8, 0x3dd8, 0x3ed8, 0x3ee8, 0x3ef8,
    0x3f08, 0x3f18, 0x3f28, 0x48b0, 0x48c0, 0x48d0, 0x4930, 0x495c,
    0x4a80, 0x4a90, 0x4aa0, 0x4ab0, 0x4ac0, 0x4ad0, 0x4ae0, 0x4af0,
    0x4b00, 0x4b10, 0x4b20, 0x4b34, 0x4ba0, 0x4bb0]) {
    const reference = f.state[`field${offset.toString(16)}`];
    assert.equal(reference.field4, reference);
    assert.equal(reference.field8, reference);
    assert.equal(reference.fieldc, null);
  }
});

test("vbtables, PetzInfo alias and state storage are live, never duplicate pointers", () => {
  const f = fixture();
  const machine = f.actor.stateMachine;
  f.run();
  assert.equal(f.actor.field130, NATIVE_PET_VBTABLE);
  assert.equal(f.state.field3430.field4, NATIVE_PET_UPDATE_VBTABLE);
  const replacementBase = { field4: 17 };
  f.actor.field130 = replacementBase;
  assert.equal(f.state.field130, replacementBase);
  f.state.field130 = NATIVE_PET_VBTABLE;
  assert.equal(f.actor.field130, NATIVE_PET_VBTABLE);
  f.state.field3430.field4 = replacementBase;
  assert.equal(f.state.field3434, replacementBase);
  f.state.field3434 = NATIVE_PET_UPDATE_VBTABLE;
  assert.equal(f.state.field3430.field4, NATIVE_PET_UPDATE_VBTABLE);
  assert.equal(f.state.field4b64, f.info);
  assert.equal(f.state.field4b58.fieldc, f.info);
  assert.deepEqual(ring(f.info.field1408), [f.state.field4b58]);
  const next = {};
  f.state.field4b64 = next;
  assert.equal(f.state.field4b58.fieldc, next);
  f.state.field4b58.fieldc = f.info;
  assert.equal(f.state.field4b64, f.info);
  assert.equal(f.actor.stateMachine, machine);
  assert.equal(typeof Object.getOwnPropertyDescriptor(f.state, "field3ef4").get, "function");
  assert.equal(f.state.field3ef4, null);
  f.state.field3ef4 = next;
  assert.equal(f.state.field3ee8.fieldc, next);
  f.state.field3ee8.fieldc = null;
  assert.equal(f.state.field3ef4, null);
  for (const key of ["field3d00", "field3ee4", "field3f04"]) {
    assert.equal(Object.hasOwn(f.state, key), false, key);
  }
});

test("uninitialized storage, embedded identities and allocator byte are not fabricated", () => {
  for (const [before, after] of [[0, 0], [1, 1], [2, 0], [255, 0]]) {
    const f = fixture();
    const old = { untouched: "padding", fieldc: "dirty target" };
    f.state.field3ed8 = old;
    f.state.flag3e14 = before;
    f.run();
    assert.equal(f.state.field3ed8, old);
    assert.equal(old.untouched, "padding");
    assert.equal(f.state.flag3e14, after);
    assert.equal(f.actor.stateMachine.field8, 123);
    assert.equal(f.actor.stateMachine.field34, 456);
    assert.equal(f.state.untouched, 456);
    assert.equal(f.state.field3ce0, 987);
    assert.equal(f.info.untouched, 77);
    for (const key of ["id", "kind", "guidHex", "name", "resourceId"]) {
      assert.equal(Object.hasOwn(f.actor, key), false, key);
    }
    for (const key of ["field3ea2", "field3ed6", "field4b55", "field4b68", "field4bcc"]) {
      assert.equal(Object.hasOwn(f.state, key), false, key);
    }
  }
});

test("virtual-base flag zero preserves most-derived layout, head and existing ring", () => {
  const f = fixture({ virtual: 0 });
  const customBase = { field4: 0x5000 - 0x130 };
  const customUpdate = { field4: 0x5000 - 0x3434 };
  const customHead = head(), existing = { field4: customHead, field8: customHead };
  customHead.field4 = existing; customHead.field8 = existing;
  f.state.field130 = customBase;
  f.state.field3434 = customUpdate;
  f.state.field5000 = customHead;
  f.run();
  assert.equal(f.state.field130, customBase);
  assert.equal(f.state.field3434, customUpdate);
  assert.equal(customHead.field0, T.head);
  assert.deepEqual(ring(customHead), [existing]);
  assert.equal(Object.hasOwn(f.state, "field4bd8"), false);
  assert.equal(f.actor.field130, customBase);
});

test("every nonzero DWORD initializes the virtual base, without clearing head padding", () => {
  for (const virtual of [1, 2, -1, 0xffffffff]) {
    const f = fixture({ virtual });
    f.state.field4bd8 = { fieldc: 91, untouched: true };
    f.run();
    assert.equal(f.state.field130, NATIVE_PET_VBTABLE);
    assert.deepEqual(ring(f.state.field4bd8), []);
    assert.equal(f.state.field4bd8.fieldc, 91);
    assert.equal(f.state.field4bd8.untouched, true);
  }
});

test("event-token value arguments link in native right-to-left order and retire cleanly", () => {
  const firstRead = sprite(), secondRead = sprite(-0x20);
  const f = fixture(), calls = [], observedCounts = [];
  let reads = 0;
  f.world.getNativeNullSprite = () => ++reads === 1 ? firstRead : secondRead;
  f.world.resolveReferenceLinkHead = (resource, adjusted) => {
    assert.equal(adjusted, 0x130 + resource.field130.field4);
    calls.push(resource === firstRead ? "A" : "B");
    observedCounts.push(ring(resource.head).length);
    return resource.head;
  };
  f.run();
  assert.deepEqual(calls, ["A", "B", "A", "B", "B", "A", "B", "A"]);
  assert.deepEqual(observedCounts, [0, 0, 1, 1, 2, 2, 1, 1]);
  const token = f.state.field3ea4;
  assert.equal(token.field0, T.event);
  assert.equal(token.field4, -1);
  assert.equal(token.field8.fieldc, secondRead);
  assert.equal(token.field18.fieldc, firstRead);
  assert.deepEqual(ring(firstRead.head), [token.field18]);
  assert.deepEqual(ring(secondRead.head), [token.field8]);
});

test("self-reference resolves the root field130 alias and survives final head vtable store", () => {
  const f = fixture();
  f.world.getNativeNullSprite = () => f.actor;
  f.run();
  const token = f.state.field3ea4;
  assert.deepEqual(ring(f.state.field4bd8), [token.field18, token.field8]);
  assert.equal(token.field8.fieldc, f.actor);
  const links = createNativeReferenceLink(f.world);
  links.assign(token.field8, null);
  links.unlink(token.field18);
  assert.deepEqual(ring(f.state.field4bd8), []);
});

test("PetzInfo allocation failure is the native normal null branch, not a fake object", () => {
  const f = fixture({ nullInfo: true });
  delete f.world.constructNativePetzInfo;
  f.run();
  assert.equal(f.state.field4b64, null);
  assert.equal(f.state.field4b58.fieldc, null);
  assert.deepEqual(ring(f.state.field4b58), []);
  assert.equal(f.state.flag4918, 1);
  assert.equal(f.events.includes("info"), false);
});

test("zero-byte allocator may return null, still making all four calls", () => {
  const f = fixture();
  const allocate = f.world.allocateNativePetConstruction;
  f.world.allocateNativePetConstruction = function (bytes) {
    const result = allocate.call(this, bytes);
    return bytes === 0 ? null : result;
  };
  f.run();
  assert.equal(f.allocations.length, 4);
  for (const name of ["field48e0", "field48ec", "field4b48", "field4bc0"]) {
    assert.equal(f.state[name].field0, null);
  }
});

test("default Alpo/ScriptSprite construction rejects an invalid explicit Sprite override after the prefix", () => {
  const f = fixture();
  delete f.world.constructNativeAlpoSprite;
  f.world.constructNativeSprite = null;
  assert.throws(f.run, /constructNativeSprite/);
  assert.equal(f.state.field130, NATIVE_PET_VBTABLE);
  assert.equal(f.state.field4bd8.field0, T.linkHead);
  assert.equal(Object.hasOwn(f.state, "field3cd0"), false);
  assert.equal(Object.hasOwn(f.state, "field0"), false);
});

test("intermediate vtables are written before a missing inherited vbtable is dereferenced", () => {
  const f = fixture({ virtual: 0 });
  assert.throws(f.run, /execution.field130/);
  assert.equal(f.state.field0, T.intermediateRoot);
  assert.equal(f.state.field3430.field0, T.intermediateUpdate);
  assert.equal(f.state.field364c.field0, T.intermediate364c);
  assert.equal(f.state.field3cd0.field0, T.reference3cd0);
  assert.equal(Object.hasOwn(f.actor.stateMachine, "field0"), false);
});

test("first time service failure leaves completed state and event constructors only", () => {
  const f = fixture();
  f.state.field3ecc = 1234;
  delete f.world.nextUnixTime;
  assert.throws(f.run, /nextUnixTime/);
  assert.equal(f.state.field3ecc, 1234);
  assert.equal(f.state.field3ea4.field0, T.event);
  assert.equal(f.actor.stateMachine.field4, 0);
  assert.equal(Object.hasOwn(f.state, "field3ed8"), false);
  assert.equal(Object.hasOwn(f.state, "field3f38"), false);
});

test("second vector failure preserves first allocation and the partially built header", () => {
  const f = fixture();
  const allocate = f.world.allocateNativePetConstruction;
  let calls = 0;
  f.world.allocateNativePetConstruction = function (bytes) {
    if (++calls === 2) throw new Error("allocator failure");
    return allocate.call(this, bytes);
  };
  assert.throws(f.run, /allocator failure/);
  assert.equal(f.state.field48e0.field0, f.allocations[0]);
  assert.deepEqual(f.state.field48ec, { field8: 0, field0: null, field4: 0 });
  assert.equal(f.state.field3f38, 300);
  assert.equal(Object.hasOwn(f.state, "field3e04"), false);
});

test("failed transient link retains already linked native argument records", () => {
  const target = sprite(), f = fixture({ nullSprite: target });
  let calls = 0;
  f.world.resolveReferenceLinkHead = () => {
    if (++calls === 2) throw new Error("resolve failure");
    return target.head;
  };
  assert.throws(f.run, /resolve failure/);
  assert.equal(ring(target.head).length, 1);
  assert.equal(ring(target.head)[0].fieldc, target);
  assert.equal(f.state.field3ea4.field8.fieldc, null);
  assert.equal(Object.hasOwn(f.state, "field3e04"), false);
});

test("uninitialized byte and missing RNG failures preserve Init's actual prefix", () => {
  for (const invalid of ["byte", "rng"]) {
    const f = fixture();
    if (invalid === "byte") delete f.state.flag3e14;
    else delete f.world.nextRandom;
    assert.throws(f.run, invalid === "byte" ? /flag3e14/ : /nextRandom/);
    assert.equal(f.state.field3e04, 130);
    assert.equal(f.state.field3e10, 0);
    assert.equal(f.state.field3f38, 300); // Earlier SocialAwareness constructor.
    assert.equal(f.state.field491c, "old time");
    assert.equal(Object.hasOwn(f.state, "field4930"), false);
    if (invalid === "rng") assert.equal(f.state.flag3ed4, 0);
    else assert.equal(Object.hasOwn(f.state, "field3e16"), false);
  }
});

test("fourth vector failure occurs before final vtables and PetzInfo allocation", () => {
  const f = fixture();
  const allocate = f.world.allocateNativePetConstruction;
  let calls = 0;
  f.world.allocateNativePetConstruction = function (bytes) {
    if (++calls === 4) throw new Error("fourth allocation");
    return allocate.call(this, bytes);
  };
  assert.throws(f.run, /fourth allocation/);
  assert.equal(f.state.field0, T.intermediateRoot);
  assert.equal(f.state.field4b64, null);
  assert.equal(f.state.field4bb0.field0, T.reference495c);
  assert.deepEqual(f.state.field4bc0, { field8: 0, field0: null, field4: 0 });
  assert.equal(f.state.field4bd4, 999);
});

test("default PetzInfo/LnZ construction requires allocator pointer identity and preserves the outer prefix on failure", () => {
  const f = fixture();
  delete f.world.constructNativePetzInfo;
  const allocate = f.world.allocateNativePetConstruction;
  f.world.allocateNativePetConstruction = bytes => {
    if (bytes === 0x18c) return [];
    if (bytes === 0xdd8 || bytes === 0x10 || bytes === 0x1c) return {};
    return allocate.call(f.world, bytes);
  };
  assert.throws(f.run, /pointerToken/);
  assert.equal(f.state.field0, T.root);
  assert.equal(f.state.field4bd8.field0, T.head);
  assert.equal(f.state.field4bd4, 0);
  assert.equal(f.state.flag4bcd, 0);
  assert.equal(f.state.field3d48, "old manager");
  assert.equal(f.state.field4b64, null);
  assert.equal(Object.hasOwn(f.state, "flag2d3a"), false);
});

test("second time failure retains initialized internals and does not start later members", () => {
  const f = fixture();
  let calls = 0;
  f.world.nextUnixTime = () => {
    if (++calls === 2) throw new Error("second time");
    return -1;
  };
  assert.throws(f.run, /second time/);
  assert.equal(f.state.field3ecc, -1);
  assert.equal(f.state.field491c, "old time");
  assert.equal(f.state.field4900, -1);
  assert.equal(f.state.field4908, 0);
  assert.equal(Object.hasOwn(f.state, "field4930"), false);
});

test("PetzInfo allocator failure retains final vtables but not manager initialization", () => {
  const f = fixture(), allocate = f.world.allocateNativePetConstruction;
  f.world.allocateNativePetConstruction = function (bytes) {
    if (bytes === 0x5bc88) throw new Error("info allocation failed");
    return allocate.call(this, bytes);
  };
  assert.throws(f.run, /info allocation failed/);
  assert.equal(f.state.field0, T.root);
  assert.equal(f.state.field4bd4, 0);
  assert.equal(f.state.flag4bcd, 0);
  assert.equal(f.state.field3d48, "old manager");
  assert.equal(f.state.field4b64, null);
});

test("the final null assignments detach live references modified by the info boundary", () => {
  const f = fixture(), construct = f.world.constructNativePetzInfo;
  const heads = [];
  f.world.constructNativePetzInfo = function (value) {
    for (const name of ["field4ad0", "field4ae0", "field4af0", "field4b00", "field4ac0"]) {
      const link = f.state[name], owner = head();
      link.fieldc = {};
      createNativeReferenceLink(f.world).link(link, owner);
      heads.push(owner);
    }
    return construct.call(this, value);
  };
  f.run();
  for (const owner of heads) assert.deepEqual(ring(owner), []);
  for (const name of ["field4ad0", "field4ae0", "field4af0", "field4b00", "field4ac0"]) {
    assert.equal(f.state[name].fieldc, null);
  }
});

test("unknown changed info-reference vtable dispatch retains the direct +1408 receiver", () => {
  const f = fixture(), construct = f.world.constructNativePetzInfo, custom = {};
  f.world.constructNativePetzInfo = function (value) {
    f.state.field4b58.field0 = custom;
    return construct.call(this, value);
  };
  let calls = 0;
  f.world.linkBallStateResource = function (reference, vtable, target, offset) {
    assert.equal(this, f.world);
    assert.equal(reference, f.state.field4b58);
    assert.equal(vtable, custom);
    assert.equal(target, f.info);
    assert.equal(offset, 0x1408);
    calls++;
    createNativeReferenceLink(f.world).link(reference, target.field1408);
  };
  f.run();
  assert.equal(calls, 1);
  assert.deepEqual(ring(f.info.field1408), [f.state.field4b58]);
});

test("PetzInfo needs its real constructed intrusive head, never a guessed sprite base", () => {
  const f = fixture();
  f.world.constructNativePetzInfo = value => value;
  assert.throws(f.run, /PetzInfo.field1408/);
  assert.equal(f.state.field4b64, null);
  assert.equal(f.state.field3d48, "old manager");
});

test("reference and final scalar writes retain native instruction order", () => {
  const f = fixture(), writes = [];
  const reference = new Proxy({}, {
    set(target, key, value) { writes.push(key); target[key] = value; return true; },
  });
  f.state.field4ad0 = reference;
  const names = [];
  f.actor.execution = new Proxy(f.state, {
    set(target, key, value) { names.push(key); target[key] = value; return true; },
  });
  f.run();
  assert.deepEqual(writes, ["field0", "field8", "field4", "fieldc", "field0"]);
  const start = names.indexOf("flag2d3a");
  assert.deepEqual(names.slice(start), [
    "flag2d3a", "field3d48", "field3d4c", "field3ce4", "field3ce8",
    "field3d50", "field3d54", "field3c28", "field3d58",
    "field48f8", "field48fc", "field3d44", "flag490f", "flag4918",
  ]);
});

test("synchronous contracts reject promises after the service's own side effects", () => {
  const f = fixture();
  f.world.constructNativeAlpoSprite = () => {
    f.state.sideEffect = true;
    return Promise.resolve(f.actor);
  };
  assert.throws(f.run, /synchronous constructNativeAlpoSprite/);
  assert.equal(f.state.sideEffect, true);
  assert.equal(Object.hasOwn(f.state, "field3cd0"), false);
});

test("invalid ctor flag and conflicting resource aliases fail without invented identity", () => {
  for (const flag of [undefined, null, true, 1.5, 0x100000000]) {
    const f = fixture();
    assert.throws(() => f.api.construct(flag), /virtual-base flag DWORD/);
    assert.deepEqual(f.events, []);
  }
  const f = fixture();
  f.actor.field130 = {};
  f.state.field130 = {};
  assert.throws(f.run, /one shared/);
  assert.deepEqual(f.events, []);
});

test("existing root-only virtual-base storage becomes a live alias in branch zero", () => {
  const f = fixture({ virtual: 0 });
  f.actor.field130 = { field4: 0x4aa8 };
  f.state.field4bd8 = head();
  f.run();
  assert.equal(f.actor.field130, f.state.field130);
  assert.equal(f.state.field4bd8.field0, T.head);
});

test("destruction of retained info temporary leaves no phantom second owner", () => {
  const f = fixture();
  f.run();
  const owner = f.state.field4b58, value = f.info.field1408;
  assert.equal(owner.field4, value);
  assert.equal(owner.field8, value);
  assert.equal(value.field4, owner);
  assert.equal(value.field8, owner);
  assert.notEqual(owner.field0, NATIVE_REFERENCE_LINK_BASE_VTABLE);
});
