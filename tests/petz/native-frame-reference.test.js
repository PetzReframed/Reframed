import { createNativeFrameReference, clearNativeBallStateRaw, copyNativeBallStateRaw, nativeBallStatesEqualRaw } from "/petz/native-frame-reference.js";

const key = offset => `field${offset.toString(16)}`;
const resource = displacement => ({ field130: { field4: displacement } });
const list = (count = 0, capacity = count) => {
  const link = { field0: {}, fieldc: null };
  link.field4 = link; link.field8 = link;
  return { field0: Array.from({ length: capacity }, () => ({ fieldc: null })),
    field4: count, field8: capacity, fieldc: link };
};

// Minimal valid runtime fixture: 77 explicit DWORD slots in each range,
// +e4 list pointers, zero-length reference allocations and self-linked null
// resources. Flags are output-only; world hooks are unnecessary on this path.
export function frameReferenceFixture() {
  const execution = {};
  for (const base of [0x3084, 0x31b8]) {
    for (let i = 0; i < 0x134; i += 4) execution[key(base + i)] = 0;
    execution[key(base + 0xe4)] = list();
  }
  const actor = { execution }, world = {};
  return { actor, world, api: createNativeFrameReference(actor, world) };
}

function hooks(fixture) {
  const calls = [];
  Object.assign(fixture.world, {
    ballStateCapacity(target, count) { calls.push(["capacity", this, target, count]); return count + 2; },
    resizeBallStateReferences(target, capacity) {
      calls.push(["resize", this, target, capacity]);
      target.field0 = [...target.field0]; target.field8 = capacity;
    },
    constructBallStateReferences(target, storage, start, count) {
      calls.push(["construct", this, target, storage, start, count]);
      for (let i = 0; i < count; i++) storage[start / 16 + i] = { fieldc: null };
    },
    destroyBallStateReferences(target, storage, start, count) {
      calls.push(["destroy", this, target, storage, start, count]);
    },
    assignBallStateReference(target, value) {
      calls.push(["assign", this, target, value]); target.fieldc = value;
    },
    linkBallStateResource(link, vtable, value, displacement) {
      calls.push(["link", this, link, vtable, value, displacement]);
    },
  });
  return calls;
}

export default async function (test, equal, assert) {
  const same = (a, b) => equal(JSON.stringify(a), JSON.stringify(b));
  const fails = (work, text) => {
    let message;
    try { work(); } catch (error) { message = error.message; }
    assert(typeof message === "string" && message.includes(text), `Expected ${text}, got ${message}`);
  };
  await test("Frame reference initialization clears both complete states without identity pose defaults", () => {
    const f = frameReferenceFixture(), e = f.actor.execution;
    const owners = [e.field3168, e.field329c];
    for (const base of [0x3084, 0x31b8]) {
      for (let i = 0; i < 0x134; i += 4) if (i !== 0xe4) e[key(base + i)] = 91;
    }
    e.flag2d48 = 7; e.flag2d49 = 9; e.field32ec = 123;
    equal(f.api.initBallStates(), undefined);
    for (const [index, base] of [0x3084, 0x31b8].entries()) {
      for (let i = 0; i < 0x134; i += 4) {
        if (i === 0xe4) assert(e[key(base + i)] === owners[index], "Retained identity survives");
        else equal(e[key(base + i)], i === 0xa0 ? -2 : 0);
      }
    }
    equal(e.flag2d48, 7); equal(e.flag2d49, 1); equal(e.field32ec, 123);
  });
  await test("Frame reference initialization performs ordered live stores then publishes its flag", () => {
    const f = frameReferenceFixture(), writes = [], original = f.actor.execution;
    f.actor.execution = new Proxy(original, {
      set(target, name, value) { writes.push(name); target[name] = value; return true; },
    });
    f.api.initBallStates();
    same(writes, [0x3084, 0x31b8].flatMap(base => [
      ...Array.from({ length: 77 }, (_, i) => key(base + i * 4)),
      key(base + 0xe4), key(base + 0xa0),
    ]).concat("flag2d49"));
  });
  await test("Frame reference raw Clear retains capacity, destroys records and detaches the embedded resource", () => {
    const f = frameReferenceFixture(), e = f.actor.execution, retained = list(2, 3);
    e.field3168 = retained;
    const storage = retained.field0, link = retained.fieldc;
    const neighbor = { field4: link, field8: link };
    link.field4 = neighbor; link.field8 = neighbor; link.fieldc = resource(0);
    const calls = [];
    f.world.destroyRetainedReference = function (record, flags) {
      assert(this === f.world, "Destructor retains world receiver");
      equal(flags, 0); equal(retained.field4, 2); equal(e.field3124, 0);
      calls.push(record);
    };
    assert(clearNativeBallStateRaw(e, 0x3084, f.world) === e, "Clear returns its memory receiver");
    assert(calls[0] === storage[0] && calls[1] === storage[1], "Destruction follows record order");
    equal(calls.length, 2); equal(retained.field4, 0); equal(retained.field8, 3);
    assert(retained.field0 === storage && e.field3168 === retained, "Owner and allocation survive");
    assert(neighbor.field4 === neighbor && neighbor.field8 === neighbor, "Neighbor is detached");
    assert(link.field4 === link && link.field8 === link, "Embedded link is self-linked");
    equal(link.fieldc, null); equal(e.field3124, -2);
  });
  await test("Frame reference raw Clear captures count and storage before destructor mutations", () => {
    const f = frameReferenceFixture(), e = f.actor.execution, retained = list(2);
    e.field3168 = retained;
    const storage = retained.field0, replacement = { fieldc: null }, calls = [];
    f.world.destroyRetainedReference = record => {
      calls.push(record);
      if (calls.length === 1) {
        retained.field0 = []; retained.field4 = 0; storage[1] = replacement;
      }
    };
    clearNativeBallStateRaw(e, 0x3084, f.world);
    equal(calls.length, 2); assert(calls[1] === replacement, "Captured allocation remains live");
  });
  await test("Frame reference empty Clear does not dereference unused allocation or link vtable", () => {
    const memory = { fielde4: { field4: 0, fieldc: { fieldc: null } } };
    clearNativeBallStateRaw(memory, 0, {});
    equal(memory.fielda0, -2); equal(memory.fielde4.field4, 0);
  });
  await test("Frame reference initialization handles shared retained owners without double destruction", () => {
    const f = frameReferenceFixture(), e = f.actor.execution;
    e.field3168 = e.field329c = list(1);
    let destroyed = 0;
    f.world.destroyRetainedReference = () => { destroyed++; };
    f.api.initBallStates();
    equal(destroyed, 1); assert(e.field3168 === e.field329c, "Shared owner remains shared");
    f.api.initBallStates();
    equal(destroyed, 1);
  });
  await test("Frame reference initialization retains the captured actor execution through callbacks", () => {
    const f = frameReferenceFixture(), e = f.actor.execution;
    e.field3168 = list(1); e.field31b8 = 42;
    f.world.destroyRetainedReference = () => { f.actor.execution = {}; };
    f.api.initBallStates();
    equal(e.field31b8, 0); equal(e.flag2d49, 1);
    equal(Object.keys(f.actor.execution).length, 0);
  });
  await test("Frame reference first Clear failure does not touch next state or publish initialization", () => {
    const f = frameReferenceFixture(), e = f.actor.execution;
    e.field3168 = list(1); e.field31b8 = 42; e.flag2d49 = 9;
    fails(() => f.api.initBallStates(), "destroyRetainedReference");
    equal(e.field3084, 0); equal(e.field3124, 0); equal(e.field3168.field4, 1);
    equal(e.field31b8, 42); equal(e.flag2d49, 9);
  });
  await test("Frame reference second Clear failure preserves first completed Clear and rejects async hooks", () => {
    const f = frameReferenceFixture(), e = f.actor.execution;
    e.field329c = list(1); e.flag2d49 = 9;
    f.world.destroyRetainedReference = () => Promise.resolve();
    fails(() => f.api.initBallStates(), "synchronous destroyRetainedReference");
    equal(e.field3124, -2); equal(e.field3258, 0);
    equal(e.field329c.field4, 1); equal(e.flag2d49, 9);
  });
  await test("Frame reference raw Clear null owner fails after all zero stores and pointer restoration", () => {
    const memory = { fielde4: null, field134: 71 };
    fails(() => clearNativeBallStateRaw(memory, 0, {}), "reference list");
    for (let i = 0; i < 0x134; i += 4) equal(memory[key(i)], i === 0xe4 ? null : 0);
    equal(memory.field134, 71);
    fails(() => clearNativeBallStateRaw(memory, 2, {}), "aligned DWORD offset");
    fails(() => clearNativeBallStateRaw(null, 0, {}), "state memory");
  });
  await test("Frame reference invalidation changes only the next-state revision and wraps signed DWORDs", () => {
    for (const revision of [-2147483648, -1, 0, 2147483647]) {
      const f = frameReferenceFixture(), e = f.actor.execution, before = { ...e };
      e.field3234 = revision;
      equal(f.api.invalidateBallState(), undefined);
      equal(e.field3234, (revision + 1) | 0);
      for (const name of Object.keys(before)) if (name !== "field3234") {
        assert(e[name] === before[name], `Unchanged ${name}`);
      }
      assert(!Object.hasOwn(e, "flag2d48")); assert(!Object.hasOwn(e, "flag2d49"));
    }
  });
  await test("Frame reference initialized revision invalidation participates in native compare and advance", () => {
    const f = frameReferenceFixture(), e = f.actor.execution;
    f.api.initBallStates(); f.api.advanceToNextBallState(false);
    equal(e.flag2d48, 0);
    f.api.invalidateBallState();
    equal(e.field3100, 0); equal(e.field3234, 1);
    f.api.advanceToNextBallState(false);
    equal(e.flag2d48, 1); equal(e.field3100, 1);
    f.api.advanceToNextBallState(false);
    equal(e.flag2d48, 0);
  });
  await test("Frame reference invalidation rejects absent or non-DWORD revisions without mutation", () => {
    for (const revision of [undefined, NaN, 1.5, 2147483648]) {
      const f = frameReferenceFixture(), e = f.actor.execution;
      e.field3234 = revision;
      fails(() => f.api.invalidateBallState(), "field3234 signed DWORD");
      assert(Object.is(e.field3234, revision), "Invalid revision was not replaced");
    }
    const api = createNativeFrameReference({}, {});
    fails(() => api.initBallStates(), "actor.execution");
    fails(() => api.invalidateBallState(), "actor.execution");
  });
  await test("Frame reference minimum fixture and public return values", () => {
    const f = frameReferenceFixture(), e = f.actor.execution;
    equal(Object.keys(e).length, 154);
    const target = e.field3168;
    equal(f.api.advanceToNextBallState(false), undefined);
    equal(e.flag2d48, 0); equal(e.flag2d49, 1); equal(e.field31bc, 0);
    assert(!Object.hasOwn(e, "field2d48")); assert(!Object.hasOwn(e, "field2d49"));
    assert(e.field3168 === target, "Destination list identity is retained");
    assert(copyNativeBallStateRaw(e, 0x3084, e, 0x31b8, {}) === e, "Assignment returns destination memory");
  });
  await test("Frame reference compares every one of exactly 57 DWORDs", () => {
    for (let i = 0; i < 77; i++) {
      if (i === 57) continue;
      const f = frameReferenceFixture(), e = f.actor.execution;
      e[key(0x31b8 + i * 4)] = -2147483648;
      f.api.advanceToNextBallState(false);
      equal(e.flag2d48, Number(i < 57));
      equal(e[key(0x3084 + i * 4)], -2147483648);
    }
  });
  await test("Frame reference equality stops before unread malformed words", () => {
    const left = { field0: -1 }, right = { field0: 1 };
    equal(nativeBallStatesEqualRaw(left, 0, right, 0), false);
    right.field0 = -1;
    fails(() => nativeBallStatesEqualRaw(left, 0, right, 0), "field4");
    for (let i = 0; i < 57; i++) left[key(i * 4)] = right[key(i * 4)] = i;
    equal(nativeBallStatesEqualRaw(left, 0, right, 0), true);
  });
  await test("Frame reference copy is 77 forward live DWORD stores then pointer restore", () => {
    const f = frameReferenceFixture(), original = f.actor.execution, log = [];
    const retained = original.field3168, incoming = original.field329c;
    f.actor.execution = new Proxy(original, {
      set(target, name, value) {
        log.push([name, value]);
        target[name] = value;
        if (name === "field3084") target.field31bc = 94;
        return true;
      },
    });
    f.api.advanceToNextBallState(false);
    equal(original.field3088, 94);
    equal(log.length, 80);
    equal(log[0][0], "flag2d48");
    for (let i = 0; i < 77; i++) equal(log[i + 1][0], key(0x3084 + i * 4));
    assert(log[58][1] === incoming, "Forward copy writes incoming list pointer");
    equal(log[78][0], "field3168"); assert(log[78][1] === retained, "Destination list pointer is restored");
    equal(log[79][0], "flag2d49");
  });
  await test("Frame reference signed counter increment follows copy and wraps", () => {
    for (const count of [-2147483648, -1, 0, 2147483647]) {
      const f = frameReferenceFixture(), e = f.actor.execution;
      e.field31bc = count;
      f.api.advanceToNextBallState(true);
      equal(e.field3088, count); equal(e.field31bc, (count + 1) | 0);
      equal(e.flag2d48, Number(count !== 0));
    }
  });
  await test("Frame reference callbacks observe pre-commit flags and live counter", () => {
    const f = frameReferenceFixture(), e = f.actor.execution;
    e.flag2d49 = 17; e.field329c = list(1); hooks(f);
    f.world.assignBallStateReference = () => {
      equal(e.flag2d48, 0); equal(e.flag2d49, 17);
      equal(e.field3088, 0); e.field31bc = 2147483647;
    };
    f.api.advanceToNextBallState(true);
    equal(e.field31bc, -2147483648); equal(e.field3088, 0); equal(e.flag2d49, 1);
  });
  await test("Frame reference growth calls exact native helpers with byte offsets", () => {
    const f = frameReferenceFixture(), e = f.actor.execution;
    e.field3168 = list(1); e.field329c = list(3);
    const r = resource(4); e.field329c.field0[1].fieldc = r;
    const calls = hooks(f), target = e.field3168;
    f.api.advanceToNextBallState(false);
    same(calls.map(call => call[0]), ["capacity", "resize", "construct", "assign", "assign", "assign"]);
    for (const call of calls) assert(call[1] === f.world, "Hook retains world receiver");
    assert(calls[0][2] === target, "Capacity hook receives destination list"); equal(calls[0][3], 3);
    equal(calls[1][3], 5);
    assert(calls[2][3] === target.field0, "Constructor receives current allocation"); equal(calls[2][4], 16); equal(calls[2][5], 2);
    equal(target.field4, 3); equal(target.field8, 5); assert(target.field0[1].fieldc === r, "Record retains resource identity");
    assert(e.field3168 === target, "Growth retains destination list identity");
  });
  await test("Frame reference capacity is loaded before source count", () => {
    const f = frameReferenceFixture(), e = f.actor.execution, source = e.field329c;
    source.field0 = [{ fieldc: null }];
    Object.defineProperty(e.field3168, "field8", { get() { source.field4 = 1; return 1; } });
    hooks(f); f.api.advanceToNextBallState(false);
    equal(e.field3168.field4, 1);
  });
  await test("Frame reference resize precedes reread count and constructor storage", () => {
    const f = frameReferenceFixture(), e = f.actor.execution;
    e.field329c = list(2); const calls = hooks(f);
    f.world.resizeBallStateReferences = target => {
      target.field4 = 1; target.field0 = [{ fieldc: null }]; target.field8 = 4;
      e.field329c.field4 = 99;
    };
    f.api.advanceToNextBallState(false);
    const construct = calls.find(call => call[0] === "construct");
    equal(construct[4], 16); equal(construct[5], 1); equal(e.field3168.field4, 2);
  });
  await test("Frame reference shrink and equal-size paths retain allocations and tails", () => {
    for (const n of [0, 1, 2]) {
      const f = frameReferenceFixture(), e = f.actor.execution;
      e.field3168 = list(2); e.field329c = list(n); const storage = e.field3168.field0;
      const tail = storage[1], calls = hooks(f);
      f.api.advanceToNextBallState(false);
      assert(e.field3168.field0 === storage, "Shrink retains allocation"); assert(storage[1] === tail, "Shrink retains tail record"); equal(e.field3168.field8, 2);
      equal(e.field3168.field4, n);
      same(calls.map(call => call[0]), [...(n < 2 ? ["destroy"] : []), ...Array(n).fill("assign")]);
      if (n < 2) { equal(calls[0][4], n * 16); equal(calls[0][5], 2 - n); }
    }
  });
  await test("Frame reference captures allocations but reads each source record live", () => {
    const f = frameReferenceFixture(), e = f.actor.execution;
    e.field3168 = list(2); e.field329c = list(2);
    const destination = e.field3168.field0, source = e.field329c.field0, r = resource(0);
    let count = 0;
    f.world.assignBallStateReference = (target, value) => {
      if (count++ === 0) {
        source[1].fieldc = r; e.field329c.field0 = []; e.field3168.field0 = [];
      } else {
        assert(target === destination[1], "Assignment uses captured destination allocation");
        assert(value === r, "Assignment reads live source resource");
      }
    };
    f.api.advanceToNextBallState(false);
    equal(count, 2);
  });
  await test("Frame reference self-assignment does not skip resource assignments", () => {
    const f = frameReferenceFixture(), e = f.actor.execution;
    e.field3168 = list(2);
    const calls = hooks(f), target = e.field3168;
    copyNativeBallStateRaw(e, 0x3084, e, 0x3084, f.world);
    assert(e.field3168 === target, "Self-assignment retains list identity");
    same(calls.map(call => call[0]), ["assign", "assign"]);
  });
  await test("Frame reference raw forward overlap is not a snapshot or memmove", () => {
    const memory = {};
    for (let i = 0; i <= 0x134; i += 4) memory[key(i)] = i;
    const retained = list();
    memory.fielde4 = list(); memory.fielde8 = retained;
    // Forward overlap propagates the first DWORD and overwrites the source
    // list pointer. Native would fault only AFTER the full copy and restore.
    fails(() => copyNativeBallStateRaw(memory, 4, memory, 0, {}), "source reference list");
    for (let i = 4; i <= 0x134; i += 4) {
      if (i === 0xe8) assert(memory[key(i)] === retained, "Overlap restores destination list pointer");
      else equal(memory[key(i)], 0);
    }
  });
  await test("Frame reference raw lower overlap copies opaque pointer DWORDs", () => {
    const memory = {};
    for (let i = 0; i <= 0x134; i += 4) memory[key(i)] = i;
    const retained = list(), incoming = list();
    memory.fielde4 = retained; memory.fielde8 = incoming; memory.fieldec = incoming;
    assert(copyNativeBallStateRaw(memory, 0, memory, 4, {}) === memory, "Overlap returns destination memory");
    equal(memory.field0, 4); assert(memory.fielde0 === retained, "Overlap copies opaque pointer word");
    assert(memory.fielde4 === retained, "Overlap restores retained list"); assert(memory.fielde8 === incoming, "Overlap preserves incoming list identity");
    equal(memory.field130, 0x134); equal(memory.field134, 0x134);
  });
  await test("Frame reference shared reference-list aliases preserve identity", () => {
    const f = frameReferenceFixture(), e = f.actor.execution;
    e.field3168 = e.field329c = list(1); const target = e.field3168;
    const calls = hooks(f);
    f.api.advanceToNextBallState(false);
    assert(e.field3168 === target, "Destination keeps shared list"); assert(e.field329c === target, "Source keeps shared list"); equal(calls.length, 1);
    assert(calls[0][2] === target.field0[0], "Assignment receives shared record");
  });
  await test("Frame reference changed resource unlinks before virtual relink", () => {
    const f = frameReferenceFixture(), e = f.actor.execution, calls = hooks(f);
    const link = e.field3168.fieldc, before = {}, after = {}, r = resource(-0x140);
    before.field4 = link; after.field8 = link;
    link.field4 = after; link.field8 = before; link.fieldc = resource(0);
    e.field329c.fieldc.fieldc = r;
    f.api.advanceToNextBallState(false);
    assert(before.field4 === after, "Previous link points to next"); assert(after.field8 === before, "Next link points to previous");
    assert(link.field4 === link, "Next becomes self"); assert(link.field8 === link, "Previous becomes self"); assert(link.fieldc === r, "Link retains incoming resource");
    equal(calls.length, 1);
    assert(calls[0][2] === link, "Relink receives embedded link"); assert(calls[0][3] === link.field0, "Relink receives vtable identity");
    assert(calls[0][4] === r, "Relink receives resource identity"); equal(calls[0][5], -16);
  });
  await test("Frame reference null resource unlinks without vtable or callback", () => {
    const f = frameReferenceFixture(), link = f.actor.execution.field3168.fieldc;
    link.fieldc = resource(0); delete link.field0;
    const neighbor = { field4: link, field8: link };
    link.field4 = neighbor; link.field8 = neighbor;
    f.api.advanceToNextBallState(false);
    assert(neighbor.field4 === neighbor, "Neighbor next becomes self"); assert(neighbor.field8 === neighbor, "Neighbor previous becomes self"); equal(link.fieldc, null);
  });
  await test("Frame reference equal resources do not touch links or vtables", () => {
    const f = frameReferenceFixture(), e = f.actor.execution, r = resource(0);
    e.field3168.fieldc = { fieldc: r }; e.field329c.fieldc = { fieldc: r };
    f.api.advanceToNextBallState(false);
    assert(e.field3168.fieldc.fieldc === r, "Equal resource identity remains unchanged");
  });
  await test("Frame reference source resource is reread after record helper", () => {
    const f = frameReferenceFixture(), e = f.actor.execution, calls = hooks(f);
    e.field3168 = list(1); e.field329c = list(1); const r = resource(0x7fffffff);
    f.world.assignBallStateReference = () => { e.field329c.fieldc.fieldc = r; };
    f.api.advanceToNextBallState(false);
    equal(calls[0][0], "link"); equal(calls[0][5], (0x7fffffff + 0x130) | 0);
  });
  await test("Frame reference unlink reloads aliased links after first store", () => {
    const f = frameReferenceFixture(), link = f.actor.execution.field3168.fieldc;
    const previous = { field4: link };
    link.fieldc = resource(0); link.field8 = previous;
    // next aliases previous: the first store mutates the second load's object.
    link.field4 = previous;
    f.api.advanceToNextBallState(false);
    assert(previous.field8 === previous, "Aliased previous pointer becomes self"); assert(previous.field4 === previous, "Aliased next pointer becomes self");
    assert(link.field4 === link, "Detached next becomes self"); assert(link.field8 === link, "Detached previous becomes self");
  });
  await test("Frame reference destination allocation capture precedes count store", () => {
    const f = frameReferenceFixture(), e = f.actor.execution;
    const target = list(1), old = target.field0;
    e.field3168 = new Proxy(target, {
      set(object, name, value) {
        object[name] = value;
        if (name === "field4") object.field0 = [];
        return true;
      },
    });
    e.field329c = list(1);
    f.world.assignBallStateReference = record => assert(record === old[0], "Assignment uses allocation captured before count store");
    f.api.advanceToNextBallState(false);
  });
  await test("Frame reference methods use current execution then retain native receiver", () => {
    const f = frameReferenceFixture(), old = f.actor.execution;
    f.actor.execution = frameReferenceFixture().actor.execution;
    const current = f.actor.execution;
    current.field329c = list(1); hooks(f);
    f.world.assignBallStateReference = () => { f.actor.execution = old; };
    f.api.advanceToNextBallState(true);
    equal(current.flag2d49, 1); equal(current.field31bc, 1);
    equal(old.flag2d49, undefined); equal(old.field31bc, 0);
  });
  await test("Frame reference absent helpers fail after completed native writes", () => {
    const f = frameReferenceFixture(), e = f.actor.execution;
    e.field31b8 = 72; e.field329c = list(1);
    const retained = e.field3168;
    fails(() => f.api.advanceToNextBallState(true), "ballStateCapacity");
    equal(e.field3084, 72); assert(e.field3168 === retained, "Failure preserves restored list identity"); equal(e.flag2d48, 1);
    equal(e.flag2d49, undefined); equal(e.field31bc, 0);
  });
  await test("Frame reference rejects malformed reached DWORDs, flags and pointers", () => {
    for (const value of [undefined, null, 1.5, NaN, Infinity, -2147483649, 2147483648]) {
      const f = frameReferenceFixture(); f.actor.execution.field31b8 = value;
      fails(() => f.api.advanceToNextBallState(false), "signed DWORD");
    }
    for (const flag of [undefined, 0, 1, null, "true"]) {
      const f = frameReferenceFixture(); fails(() => f.api.advanceToNextBallState(flag), "boolean");
      equal(f.actor.execution.flag2d48, undefined);
    }
    const f = frameReferenceFixture(); f.actor.execution.field3168 = null;
    fails(() => f.api.advanceToNextBallState(false), "destination reference list");
    fails(() => nativeBallStatesEqualRaw({}, 1, {}, 0), "aligned");
  });
  await test("Frame reference synchronous hooks reject thenables", () => {
    const f = frameReferenceFixture(), e = f.actor.execution;
    e.field329c = list(1);
    f.world.ballStateCapacity = () => Promise.resolve(1);
    fails(() => f.api.advanceToNextBallState(false), "synchronous ballStateCapacity");
    equal(e.flag2d49, undefined);
  });
}
