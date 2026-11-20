import { createNativeBallStateConstruction } from "/petz/native-ball-state-construction.js";
import { createNativeCartesianPoseState } from "/petz/native-cartesian-pose-cache.js";
import { createNativeReferenceLink, NATIVE_REFERENCE_LINK_VTABLE } from "/petz/native-reference-link.js";

function fixture() {
  const backing = new Uint32Array(79).fill(0xa5a5a5a5);
  const state = createNativeCartesianPoseState(backing.subarray(1, 78));
  const retained = { pointerToken: 0xf1234567, fieldc: {} }, calls = [];
  const world = {
    allocateBallStateRetained(size, receiver) {
      calls.push(["allocate", size, receiver === state, state.fielde4, state.field0]);
      return retained;
    },
    allocateRetainedReferences(size) {
      calls.push(["references", size, retained.field0, retained.field4, retained.field8]);
      return [];
    },
    getBallStateRetained(token) { calls.push(["resolve", token]); return retained; },
  };
  return { backing, state, retained, calls, world, api: createNativeBallStateConstruction(world) };
}

function copyFixture(count = 2) {
  const f = fixture(), token = 0xabcddcba;
  const source = createNativeCartesianPoseState(Uint32Array.from({ length: 77 },
    (_, index) => (0x80000000 + index * 0x1020304) >>> 0));
  source.fielde4 = token;
  const resources = Array.from({ length: count + 1 }, () => {
    const head = {};
    head.field4 = head; head.field8 = head;
    return { field130: { field4: -16 }, head };
  });
  const sourceRetained = { field0: resources.slice(0, count).map(fieldc => ({ fieldc })),
    field4: count, field8: count, fieldc: { fieldc: resources[count] } };
  const links = createNativeReferenceLink(f.world);
  f.world.getBallStateRetained = function (value) {
    assertWorld(this);
    f.calls.push(["resolve-copy", value, f.state.fielde4, f.state.words[76]]);
    return value === token ? sourceRetained : f.retained;
  };
  f.world.allocateRetainedReferences = function (size) {
    assertWorld(this);
    f.calls.push(["allocate-records", size, f.retained.field4, f.retained.field8]);
    return Array.from({ length: size / 16 }, () => ({}));
  };
  f.world.freeRetainedReferences = function (allocation) {
    assertWorld(this); f.calls.push(["free-records", allocation.length]);
  };
  f.world.assignBallStateReference = function (record, resource) {
    assertWorld(this);
    f.calls.push(["assign-record", resources.indexOf(resource), f.retained.field4]);
    return links.assign(record, resource);
  };
  f.world.resolveReferenceLinkHead = function (resource, offset) {
    assertWorld(this);
    f.calls.push(["head", resources.indexOf(resource), offset]);
    return resource.head;
  };
  f.world.destroyRetainedReference = function (record, flags) {
    assertWorld(this); f.calls.push(["destroy-record", flags]); links.destroy(record, flags);
  };
  function assertWorld(receiver) {
    if (receiver !== f.world) throw new Error("lost world receiver");
  }
  return { ...f, source, sourceRetained, resources, links, sourceToken: token };
}

// Optional readNativeRange(VA, exclusiveEnd) supplies ORIGINAL EXE bytes, not
// module-source strings. The standalone Node harness can map PE sections; the
// browser suite needs no filesystem permission. Hashes end at RET, not padding.
export default async function runNativeBallStateConstructionTests(test, equal, assert, readNativeRange) {
  const same = (a, b) => equal(JSON.stringify(a), JSON.stringify(b));
  const throws = (work, text) => {
    let error;
    try { work(); } catch (caught) { error = caught; }
    assert(error instanceof Error);
    if (text) assert(error.message.includes(text));
    return error;
  };
  const stale = 0xa5a5a5a5 | 0;
  const expected = token => {
    const words = new Uint32Array(77);
    words[0xa0 / 4] = 0xfffffffe;
    words[0xe4 / 4] = token;
    return Array.from(words);
  };

  await test("BallState ctor: actual zero defaults, token and sentinel in nonzero aliased bytes", () => {
    const f = fixture();
    assert(f.api.construct(f.state) === f.state);
    same(f.calls, [["allocate", 28, true, 0, stale], ["references", 0, null, 0, 0]]);
    same(Array.from(f.state.words), expected(0xf1234567));
    const data = new DataView(f.backing.buffer);
    for (let offset = 0; offset < 0x134; offset += 4) {
      equal(data.getUint32(4 + offset, true), expected(0xf1234567)[offset / 4]);
    }
    equal(f.backing[0], 0xa5a5a5a5); equal(f.backing[78], 0xa5a5a5a5);
    same([f.state.field0, f.state.field14, f.state.field3c, f.state.field120], [0, 0, 0, 0]);
    f.state.field0 = 23;
    equal(f.backing[1], 23);
    f.state.bytes[0x41] = 7;
    equal(f.state.field40, 0x700);
    assert(f.retained.fieldc.field8 === f.retained.fieldc);
    assert(f.retained.fieldc.field4 === f.retained.fieldc);
    equal(f.retained.fieldc.fieldc, null);
    assert(f.retained.fieldc.field0 === NATIVE_REFERENCE_LINK_VTABLE);
  });

  await test("BallState ctor: embedded link stores previous, next, resource, vtable without pre-zero", () => {
    const f = fixture(), writes = [], link = {};
    for (const name of ["field0", "field4", "field8", "fieldc"]) {
      let value = "stale";
      Object.defineProperty(link, name, {
        get: () => value,
        set(next) { writes.push([name, next === link ? "self" :
          next === NATIVE_REFERENCE_LINK_VTABLE ? "vtable" : next]); value = next; },
      });
    }
    f.retained.fieldc = link;
    f.api.construct(f.state);
    same(writes, [["field8", "self"], ["field4", "self"], ["fieldc", null], ["field0", "vtable"]]);
  });

  await test("BallState ctor: outer/inner allocation failures preserve distinct byte prefixes", () => {
    for (const hook of ["allocateBallStateRetained", "allocateRetainedReferences"]) {
      const f = fixture(), error = new Error(hook);
      f.world[hook] = () => { throw error; };
      assert(throws(() => f.api.construct(f.state)) === error);
      equal(f.state.fielde4, 0); equal(f.state.field0, stale); equal(f.state.fielda0, stale);
      if (hook === "allocateRetainedReferences") {
        same([f.retained.field0, f.retained.field4, f.retained.field8], [null, 0, 0]);
        same(f.retained.fieldc, {});
      }
    }
  });

  await test("BallState ctor: null allocation zeroes every word before null retained failure", () => {
    const f = fixture();
    f.world.allocateBallStateRetained = () => null;
    throws(() => f.api.construct(f.state), "nonnull retained");
    same(Array.from(f.state.words), new Array(77).fill(0));
    same(f.calls, []);
  });

  await test("BallState ctor: failing link store precedes whole-state zero", () => {
    const f = fixture();
    Object.defineProperty(f.retained.fieldc, "field4", { set() { throw new Error("next"); } });
    throws(() => f.api.construct(f.state), "next");
    assert(f.retained.fieldc.field8 === f.retained.fieldc);
    equal(f.retained.fieldc.field0, undefined);
    equal(f.state.field0, stale); equal(f.state.fielde4, 0);
  });

  await test("BallState ctor: mutated retained count is cleared before sentinel publication", () => {
    const f = fixture(), records = [{ id: 1 }, { id: 2 }], events = [];
    f.world.allocateRetainedReferences = () => { f.retained.field4 = 2; return records; };
    f.world.destroyRetainedReference = function (record, flags) {
      assert(this === f.world);
      events.push([record.id, flags, f.retained.field4, f.state.fielde4, f.state.fielda0]);
      if (record.id === 1) f.retained.field0 = null;
    };
    f.api.construct(f.state);
    same(events, [[1, 0, 2, 0xf1234567, 0], [2, 0, 2, 0xf1234567, 0]]);
    equal(f.retained.field4, 0);
    equal(f.state.fielda0, -2);
  });

  await test("BallState Clear: resolves preserved token AFTER byte zero; never reallocates", () => {
    const f = fixture();
    f.api.construct(f.state); f.calls.length = 0;
    f.state.words.fill(0xcccccccc); f.state.fielde4 = 0xf1234567;
    const allocation = f.retained.field0;
    f.retained.field8 = 19;
    f.world.getBallStateRetained = token => {
      equal(token, 0xf1234567);
      equal(f.state.field0, 0); equal(f.state.fielda0, 0);
      equal(f.state.fielde4, token);
      return f.retained;
    };
    assert(f.api.clear(f.state) === f.state);
    same(Array.from(f.state.words), expected(0xf1234567));
    assert(f.retained.field0 === allocation);
    equal(f.retained.field8, 19); same(f.calls, []);
  });

  await test("BallState Clear: attached resource unlinks next then previous before resetting self links", () => {
    const f = fixture();
    f.api.construct(f.state);
    const link = f.retained.fieldc, next = {}, previous = {};
    link.field4 = next; link.field8 = previous; link.fieldc = {};
    next.field8 = link; previous.field4 = link;
    f.api.clear(f.state);
    assert(next.field8 === previous); assert(previous.field4 === next);
    assert(link.field4 === link); assert(link.field8 === link); equal(link.fieldc, null);
  });

  await test("BallState Clear: null resource gate leaves even nonself ring untouched", () => {
    const f = fixture();
    f.api.construct(f.state);
    const link = f.retained.fieldc, next = {}, previous = {};
    link.field4 = next; link.field8 = previous;
    f.api.clear(f.state);
    assert(link.field4 === next); assert(link.field8 === previous);
    same(next, {}); same(previous, {});
    link.field4 = link; link.field8 = previous; link.fieldc = {};
    f.api.clear(f.state);
    assert(link.field8 === previous); equal(link.fieldc, null);
  });

  await test("BallState Clear: invalid previous link preserves first detach store and zero count", () => {
    const f = fixture();
    f.api.construct(f.state);
    const link = f.retained.fieldc, next = {};
    link.field4 = next; link.field8 = null; link.fieldc = {};
    throws(() => f.api.clear(f.state), "previous link");
    equal(next.field8, null); assert(link.field4 === next);
    equal(f.retained.field4, 0); equal(f.state.fielda0, 0);
    assert(link.fieldc !== null);
  });

  await test("BallState Clear: retained destruction captures list/count and preserves failure prefix", () => {
    const f = fixture();
    f.api.construct(f.state);
    const records = [{}, {}], destroyed = [];
    f.retained.field4 = 2; f.retained.field0 = records;
    f.world.destroyRetainedReference = record => {
      destroyed.push(record);
      if (record === records[0]) { f.retained.field4 = 99; f.retained.field0 = null; }
      else throw new Error("second destructor");
    };
    throws(() => f.api.clear(f.state), "second destructor");
    equal(destroyed.length, 2);
    equal(f.retained.field4, 99); equal(f.state.fielda0, 0);
    equal(f.state.fielde4, 0xf1234567);
  });

  await test("BallState Clear: missing resolver or null token faults only after state clearing", () => {
    for (const token of [0, 0xf1234567]) {
      const f = fixture();
      f.state.fielde4 = token; delete f.world.getBallStateRetained;
      throws(() => f.api.clear(f.state), token ? "getBallStateRetained" : "nonnull retained");
      const words = new Array(77).fill(0); words[0xe4 / 4] = token;
      same(Array.from(f.state.words), words);
    }
  });

  await test("BallState lifetime: captured token destroyed then freed, e4 zero LAST, no other resets", () => {
    const f = fixture(), events = [];
    f.api.construct(f.state); f.state.field0 = 42;
    f.world.destroyBallStateRetained = token => {
      events.push(["destroy", token]); f.state.fielde4 = 123;
    };
    f.world.freeBallStateRetained = token => { events.push(["free", token, f.state.fielde4]); };
    equal(f.api.destroy(f.state), undefined);
    same(events, [["destroy", 0xf1234567], ["free", 0xf1234567, 123]]);
    equal(f.state.fielde4, 0); equal(f.state.field0, 42); equal(f.state.fielda0, -2);
    delete f.world.destroyBallStateRetained; delete f.world.freeBallStateRetained;
    f.api.destroy(f.state);
  });

  await test("BallState lifetime: failing destruction/free does not prematurely zero the owner token", () => {
    for (const hook of ["destroyBallStateRetained", "freeBallStateRetained"]) {
      const f = fixture(), calls = [];
      f.api.construct(f.state);
      f.world.destroyBallStateRetained = () => { calls.push("destroy"); };
      f.world.freeBallStateRetained = () => { calls.push("free"); };
      f.world[hook] = () => { throw new Error(hook); };
      throws(() => f.api.destroy(f.state), hook);
      equal(f.state.fielde4, 0xf1234567);
      same(calls, hook === "freeBallStateRetained" ? ["destroy"] : []);
    }
  });

  await test("BallState boundaries: explicit backing/token and synchronous reached callbacks", () => {
    const f = fixture();
    throws(() => f.api.construct({ words: new Uint32Array(76) }), "77 DWORD");
    same(f.calls, []);
    f.retained.pointerToken = 0;
    throws(() => f.api.construct(f.state), "nonzero uint32");
    equal(f.state.field0, stale); equal(f.state.fielde4, 0);
    const g = fixture();
    g.world.allocateRetainedReferences = function () {
      assert(this === g.world);
      return Promise.resolve([]);
    };
    throws(() => g.api.construct(g.state), "synchronous allocateRetainedReferences");
    equal(g.state.field0, stale); equal(g.state.fielde4, 0);
    const h = fixture();
    h.api.construct(h.state);
    h.world.getBallStateRetained = () => Promise.resolve(h.retained);
    throws(() => h.api.clear(h.state), "synchronous getBallStateRetained");
    equal(h.state.fielda0, 0); equal(h.state.fielde4, 0xf1234567);
  });

  await test("BallState copy ctor: all 77 raw words copied except fresh retained token, not Clear defaults", () => {
    const f = copyFixture(), original = Array.from(f.source.words);
    assert(f.api.copyConstruct(f.state, f.source) === f.state);
    const wanted = [...original]; wanted[57] = 0xf1234567;
    same(Array.from(f.state.words), wanted);
    same(Array.from(f.source.words), original);
    equal(f.backing[0], 0xa5a5a5a5); equal(f.backing[78], 0xa5a5a5a5);
    assert(f.state.fielda0 !== -2);
    same([f.retained.field4, f.retained.field8], [2, 2]);
    for (let i = 0; i < 2; i++) {
      const record = f.retained.field0[i], resource = f.resources[i];
      assert(record !== f.sourceRetained.field0[i]);
      assert(record.fieldc === resource);
      assert(resource.head.field4 === record && resource.head.field8 === record);
      assert(record.field4 === resource.head && record.field8 === resource.head);
    }
    assert(f.retained.fieldc.fieldc === f.resources[2]);
    assert(f.resources[2].head.field4 === f.retained.fieldc);
  });

  await test("BallState copy ctor: allocate, byte copy, reserve, publish count, references, embedded link order", () => {
    const f = copyFixture();
    f.api.copyConstruct(f.state, f.source);
    same(f.calls, [
      ["allocate", 28, true, 0, stale], ["allocate-records", 0, 0, 0],
      ["resolve-copy", 0xabcddcba, 0xf1234567, f.source.words[76]],
      ["allocate-records", 32, 0, 2], ["free-records", 0],
      ["assign-record", 0, 2], ["head", 0, 0x120],
      ["assign-record", 1, 2], ["head", 1, 0x120], ["head", 2, 0x120],
    ]);
  });

  await test("BallState copy ctor: empty/null lists need no growth, assignment, free or resource hooks", () => {
    const f = copyFixture(0);
    f.sourceRetained.field0 = null; f.sourceRetained.fieldc.fieldc = null;
    f.world.allocateRetainedReferences = size => { equal(size, 0); return null; };
    delete f.world.freeRetainedReferences; delete f.world.assignBallStateReference;
    delete f.world.resolveReferenceLinkHead;
    f.api.copyConstruct(f.state, f.source);
    equal(f.retained.field0, null); equal(f.retained.field4, 0);
    assert(f.retained.fieldc.field4 === f.retained.fieldc);
    equal(f.retained.fieldc.fieldc, null);
  });

  await test("BallState copy ctor: existing source resource ring is spliced, not deep-cloned", () => {
    const f = copyFixture(1), resource = f.resources[0], head = resource.head;
    const existing = { field4: head, field8: head, fieldc: resource };
    head.field4 = existing; head.field8 = existing;
    f.api.copyConstruct(f.state, f.source);
    const record = f.retained.field0[0];
    assert(head.field4 === record && record.field4 === existing);
    assert(existing.field8 === record && head.field8 === existing);
    assert(f.sourceRetained.field0[0].fieldc === resource);
  });

  await test("BallState copy ctor: allocation faults precede word copy without cleanup", () => {
    for (const hook of ["allocateBallStateRetained", "allocateRetainedReferences"]) {
      const f = copyFixture(), error = new Error(hook);
      f.world[hook] = () => { throw error; };
      assert(throws(() => f.api.copyConstruct(f.state, f.source)) === error);
      equal(f.state.fielde4, 0); equal(f.state.field0, stale);
      equal(f.state.fielda0, stale); equal(f.source.fielde4, f.sourceToken);
    }
  });

  await test("BallState copy ctor: null outer allocation still copies words and restores zero token", () => {
    const f = copyFixture();
    f.world.allocateBallStateRetained = () => null;
    throws(() => f.api.copyConstruct(f.state, f.source), "nonnull retained");
    const wanted = Array.from(f.source.words); wanted[57] = 0;
    same(Array.from(f.state.words), wanted);
    equal(f.calls[0][0], "resolve-copy");
    equal(f.calls.length, 1);
  });

  await test("BallState copy ctor: bad source backing faults after fresh token publication", () => {
    const f = copyFixture();
    throws(() => f.api.copyConstruct(f.state, { words: new Uint32Array(76) }), "77 DWORD");
    equal(f.state.fielde4, 0xf1234567); equal(f.state.field0, stale);
    equal(f.retained.fieldc.fieldc, null);
  });

  await test("BallState copy ctor: source resolver/null failure happens after all copied bytes", () => {
    for (const nullToken of [false, true]) {
      const f = copyFixture(), error = new Error("resolve failed");
      if (nullToken) f.source.fielde4 = 0;
      f.world.getBallStateRetained = () => { throw error; };
      const failure = throws(() => f.api.copyConstruct(f.state, f.source));
      if (!nullToken) assert(failure === error);
      else assert(failure.message.includes("nonnull source"));
      const wanted = Array.from(f.source.words); wanted[57] = 0xf1234567;
      same(Array.from(f.state.words), wanted);
      equal(f.retained.field4, 0); equal(f.retained.field8, 0);
    }
  });

  await test("BallState copy ctor: failed growth publishes capacity, not replacement or count", () => {
    const f = copyFixture();
    const empty = [];
    f.world.allocateRetainedReferences = size => {
      if (size === 0) return empty;
      throw new Error("growth");
    };
    throws(() => f.api.copyConstruct(f.state, f.source), "growth");
    assert(f.retained.field0 === empty);
    equal(f.retained.field8, 2); equal(f.retained.field4, 0);
    equal(f.state.words[76], f.source.words[76]);
  });

  await test("BallState copy ctor: null growth frees old allocation before first missing slot fault", () => {
    const f = copyFixture();
    f.world.allocateRetainedReferences = size => size === 0 ? [] : null;
    throws(() => f.api.copyConstruct(f.state, f.source), "record at byte offset 0");
    equal(f.retained.field0, null); equal(f.retained.field8, 2); equal(f.retained.field4, 0);
    assert(f.calls.some(event => event[0] === "free-records"));
    assert(!f.calls.some(event => event[0] === "assign-record"));
  });

  await test("BallState copy ctor: failed second assignment retains published count and first reference only", () => {
    const f = copyFixture(), assign = f.world.assignBallStateReference;
    f.world.assignBallStateReference = function (record, resource) {
      if (resource === f.resources[1]) throw new Error("second reference");
      return assign.call(this, record, resource);
    };
    throws(() => f.api.copyConstruct(f.state, f.source), "second reference");
    equal(f.retained.field4, 2);
    assert(f.retained.field0[0].fieldc === f.resources[0]);
    equal(f.retained.field0[1].fieldc, null);
    equal(f.retained.fieldc.fieldc, null);
  });

  await test("BallState copy ctor: final embedded resource failure keeps copied records and resource store", () => {
    const f = copyFixture(), resolve = f.world.resolveReferenceLinkHead;
    f.world.resolveReferenceLinkHead = function (resource, offset) {
      if (resource === f.resources[2]) throw new Error("embedded head");
      return resolve.call(this, resource, offset);
    };
    throws(() => f.api.copyConstruct(f.state, f.source), "embedded head");
    equal(f.retained.field4, 2);
    assert(f.retained.field0[1].fieldc === f.resources[1]);
    assert(f.retained.fieldc.fieldc === f.resources[2]);
    assert(f.retained.fieldc.field4 === f.retained.fieldc);
  });

  await test("BallState copy ctor: live callbacks cannot replace captured source/destination record arrays", () => {
    const f = copyFixture(), assign = f.world.assignBallStateReference;
    let copied;
    f.world.assignBallStateReference = function (record, resource) {
      if (resource === f.resources[0]) {
        copied = f.retained.field0;
        f.retained.field0 = null; f.sourceRetained.field0 = null;
        f.sourceRetained.field4 = 99;
      }
      return assign.call(this, record, resource);
    };
    f.api.copyConstruct(f.state, f.source);
    assert(copied[1].fieldc === f.resources[1]); equal(f.retained.field4, 2);
    assert(f.retained.fieldc.fieldc === f.resources[2]);
  });

  await test("BallState copy ctor: self construction resolves the NEW owner, not saved old token", () => {
    const f = copyFixture();
    const original = Array.from(f.state.words);
    f.api.copyConstruct(f.state, f.state);
    original[57] = 0xf1234567;
    same(Array.from(f.state.words), original);
    const resolve = f.calls.find(event => event[0] === "resolve-copy");
    equal(resolve[1], 0xf1234567); equal(f.retained.field4, 0);
    assert(!f.calls.some(event => event[0] === "assign-record"));
  });

  await test("BallState copy ctor: overlapping backing follows forward MOVSD, not snapshot/memmove", () => {
    const f = copyFixture(0), backing = new Uint32Array(78).fill(17);
    const source = createNativeCartesianPoseState(backing.subarray(0, 77));
    const destination = createNativeCartesianPoseState(backing.subarray(1, 78));
    let resolved;
    f.world.getBallStateRetained = token => { resolved = token; return f.sourceRetained; };
    f.sourceRetained.fieldc.fieldc = null;
    f.api.copyConstruct(destination, source);
    equal(resolved, 17);
    for (let index = 0; index < 77; index++) {
      equal(destination.words[index], index === 57 ? 0xf1234567 : 17);
    }
  });

  await test("BallState copy ctor: mutated initial list shrinks forward then publishes source count", () => {
    const f = copyFixture(1), records = [{}, {}, {}], destroyed = [];
    f.world.allocateRetainedReferences = size => {
      equal(size, 0); f.retained.field4 = 3; f.retained.field8 = 3;
      return records;
    };
    f.world.destroyRetainedReference = (record, flags) => {
      destroyed.push([records.indexOf(record), flags, f.retained.field4]);
    };
    f.world.assignBallStateReference = (record, resource) => {
      assert(record === records[0]); assert(resource === f.resources[0]);
      equal(f.retained.field4, 1);
    };
    f.api.copyConstruct(f.state, f.source);
    same(destroyed, [[1, 0, 3], [2, 0, 3]]);
    equal(f.retained.field4, 1); equal(f.retained.field8, 3);
  });

  await test("BallState copy ctor: asynchronous assignment rejects after reached synchronous prefix", () => {
    const f = copyFixture();
    f.world.assignBallStateReference = record => {
      record.fieldc = f.resources[0]; return Promise.resolve();
    };
    throws(() => f.api.copyConstruct(f.state, f.source), "synchronous assignBallStateReference");
    equal(f.retained.field4, 2); assert(f.retained.field0[0].fieldc === f.resources[0]);
    equal(f.retained.field0[1].fieldc, null); equal(f.retained.fieldc.fieldc, null);
  });

  if (readNativeRange) {
    await test("BallState binary pins: exact exported Clear/constructor/destructor bodies and frame read", async () => {
      const ranges = [
        [0x451110, 0x451188, "885a0b1ef87a358b30a7a1a43199f3d0aa8a1a4deada8032567f87937a46f5a6"],
        [0x451190, 0x451277, "352e391c6d30a0475de5a9e4011f891250fb57bc250de63029063accf1fbd5b2"],
        [0x451280, 0x4512ab, "23eb1fb6aed2ef586d354e9cea3a356833f0fc224254f0653daa253feb47115a"],
      ];
      for (const [start, end, hash] of ranges) {
        const bytes = await readNativeRange(start, end);
        equal(bytes.length, end - start);
        const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", bytes));
        equal(Array.from(digest, value => value.toString(16).padStart(2, "0")).join(""), hash);
      }
      const bytes = await readNativeRange(0x4565b8, 0x4565c0);
      same(Array.from(bytes), [0x8b, 0x13, 0x52, 0xe8, 0xc0, 0xb9, 0xff, 0xff]);
    });
    await test("BallState copy binary pins: independent copy/reserve hashes and publication order", async () => {
      for (const [start, end, hash] of [
        [0x4513b0, 0x45150a, "73da1c254fb299c46cae8b7ab2c961a11aa1c4042a230877dca583c397497a87"],
        [0x45b0e0, 0x45b1ea, "fed767c05ba06a708738ac7e63ca710610fefd0f4e2c1e4344125e276eed0d0e"],
      ]) {
        const bytes = await readNativeRange(start, end);
        equal(bytes.length, end - start);
        const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", bytes));
        equal(Array.from(digest, value => value.toString(16).padStart(2, "0")).join(""), hash);
      }
      for (const [address, bytes] of [
        [0x451436, [0xf3, 0xa5, 0x89, 0x9d, 0xe4, 0, 0, 0]],
        [0x451486, [0x8b, 0x2b, 0x89, 0x73, 0x04, 0x8b, 0x3f]],
        [0x45149f, [0xe8, 0xdc, 0x09, 0x03, 0]],
        [0x4514ee, [0xff, 0x52, 0x04]],
      ]) same(Array.from(await readNativeRange(address, address + bytes.length)), bytes);
    });
  }
}
