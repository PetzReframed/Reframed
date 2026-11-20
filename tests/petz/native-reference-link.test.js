import {
  createNativeReferenceLink, NATIVE_REFERENCE_LINK_VTABLE, NATIVE_REFERENCE_LINK_BASE_VTABLE,
  NATIVE_SPRITE_REFERENCE_LINK_VTABLE, NATIVE_GLOBAL_PET_OWNER_LINK_VTABLE,
} from "/petz/native-reference-link.js";

const record = (fieldc = null, field0 = NATIVE_REFERENCE_LINK_VTABLE) => {
  const result = { field0, fieldc };
  result.field4 = result; result.field8 = result;
  return result;
};
const resource = displacement => ({ field130: { field4: displacement } });
const ring = (head, ...members) => {
  const nodes = [head, ...members];
  nodes.forEach((node, i) => {
    node.field4 = nodes[(i + 1) % nodes.length];
    node.field8 = nodes[(i + nodes.length - 1) % nodes.length];
  });
};

export default async function (test, equal, assert) {
  const fails = (action, expected) => {
    let message;
    try { action(); } catch (error) { message = error.message; }
    assert(typeof message === "string" && message.includes(expected),
      `Expected ${expected}; got ${message}`);
  };
  const self = node => {
    assert(node.field4 === node); assert(node.field8 === node);
  };
  const neighbors = (node, next, previous) => {
    assert(node.field4 === next); assert(node.field8 === previous);
  };
  const watch = (node, names, log) => new Proxy(node, {
    set(target, key, value) {
      log.push([key, names.get(value) ?? value]);
      target[key] = value;
      return true;
    },
  });

  await test("Reference link exports concrete frozen vtable identities", () => {
    equal(NATIVE_REFERENCE_LINK_VTABLE.address, 0x5a94a0);
    equal(NATIVE_REFERENCE_LINK_BASE_VTABLE.address, 0x5a76ac);
    assert(Object.isFrozen(NATIVE_REFERENCE_LINK_VTABLE));
    assert(Object.isFrozen(NATIVE_REFERENCE_LINK_BASE_VTABLE));
    equal(Object.keys(createNativeReferenceLink({})), ["assign", "link", "unlink", "destroy", "detach"]);
  });
  await test("Reference base detach preserves target and vtable without virtual release", () => {
    const target = {}, table = {}, head = record(), r = record(target, table), tail = record();
    ring(head, r, tail);
    equal(createNativeReferenceLink().detach(r), undefined);
    neighbors(head, tail, tail); neighbors(tail, head, head); self(r);
    assert(r.fieldc === target); assert(r.field0 === table);
    createNativeReferenceLink().detach(r);
    self(r); assert(r.fieldc === target);
  });
  for (const table of [NATIVE_SPRITE_REFERENCE_LINK_VTABLE, NATIVE_GLOBAL_PET_OWNER_LINK_VTABLE]) {
    await test(`Reference table ${table.address.toString(16)} uses verified assignment/unlink/destruction`, () => {
      const value = resource(0), head = record(), r = record(null, table);
      const api = createNativeReferenceLink({
        resolveReferenceLinkHead(target, offset) {
          assert(target === value); equal(offset, 0x130); return head;
        },
      });
      api.assign(r, value);
      neighbors(head, r, r);
      api.unlink(r);
      equal(r.fieldc, null); self(head); self(r);
      api.assign(r, value);
      api.destroy(r, 0);
      assert(r.field0 === NATIVE_REFERENCE_LINK_BASE_VTABLE);
      assert(r.fieldc === value); self(head); self(r);
    });
  }
  await test("Reference assignment null equality reads no list or vtable", () => {
    const r = { fieldc: null };
    equal(createNativeReferenceLink().assign(r, null), null);
    equal(Object.keys(r), ["fieldc"]);
  });
  await test("Reference assignment same resource does not resolve even malformed resource", () => {
    const value = {}, r = { fieldc: value };
    assert(createNativeReferenceLink().assign(r, value) === value);
    equal(Object.keys(r), ["fieldc"]);
  });
  await test("Reference assignment null unlinks neighbors without virtual release", () => {
    const head = record(), r = record({}), tail = record();
    ring(head, r, tail);
    equal(createNativeReferenceLink().assign(r, null), null);
    neighbors(head, tail, tail); neighbors(tail, head, head); self(r);
    equal(r.fieldc, null);
  });
  await test("Reference assignment stores resource before resolving signed adjusted head", () => {
    const value = resource(-0x130), r = record(), head = record(), log = [];
    const world = {
      resolveReferenceLinkHead(received, adjusted) {
        assert(this === world); assert(received === value); assert(r.fieldc === value);
        self(r); log.push(adjusted); return head;
      },
    };
    assert(createNativeReferenceLink(world).assign(r, value) === value);
    equal(log, [0]); neighbors(head, r, r); neighbors(r, head, head);
    assert(r.fieldc === value);
  });
  await test("Reference assignment adjusted offsets wrap signed DWORD", () => {
    for (const [input, expected] of [[0, 0x130], [0x7fffffff, -2147483345],
      [-0x80000000, -2147483344], [-0x131, -1]]) {
      const r = record(), value = resource(input), head = record();
      const api = createNativeReferenceLink({
        resolveReferenceLinkHead(received, adjusted) {
          assert(received === value); equal(adjusted, expected); return head;
        },
      });
      api.assign(r, value);
      neighbors(r, head, head);
    }
  });
  await test("Reference assignment uses captured unknown vtable and exact virtual arguments", () => {
    const vtable = {}, r = record(null, vtable), value = resource(7);
    let called = 0;
    const world = {
      linkBallStateResource(target, table, received, adjusted) {
        assert(this === world); assert(target === r); assert(table === vtable);
        assert(received === value); equal(adjusted, 0x137); assert(r.fieldc === value);
        r.fieldc = null; called++;
        return 99;
      },
    };
    assert(createNativeReferenceLink(world).assign(r, value) === value);
    equal(called, 1); equal(r.fieldc, null);
  });
  await test("Reference assignment loads vtable before virtual displacement dereference", () => {
    const table = {}, replacement = {}, r = record(null, table);
    const value = { field130: { get field4() { r.field0 = replacement; return 0; } } };
    const api = createNativeReferenceLink({
      linkBallStateResource(target, vtable, received, adjusted) {
        assert(target === r); assert(vtable === table); assert(received === value);
        equal(adjusted, 0x130); assert(r.field0 === replacement);
      },
    });
    api.assign(r, value);
    const log = [], invalid = { field130: null }, other = record();
    Object.defineProperty(other, "field0", {
      get() { log.push("vtable"); return table; },
    });
    fails(() => api.assign(other, invalid), "resource.field130");
    equal(log, ["vtable"]); assert(other.fieldc === invalid);
  });
  await test("Reference vtable address lookalikes are not silently dispatched", () => {
    const r = record(null, { address: 0x5a94a0 }), value = resource(0);
    fails(() => createNativeReferenceLink().assign(r, value), "linkBallStateResource");
    assert(r.fieldc === value); self(r);
  });
  await test("Reference assignment resolver failure keeps unlink and resource store", () => {
    const head = record(), r = record({}), value = resource(0); ring(head, r);
    fails(() => createNativeReferenceLink().assign(r, value), "resolveReferenceLinkHead");
    self(head); self(r); assert(r.fieldc === value);
  });
  await test("Reference assignment rejects absent or noninteger displacement after resource store", () => {
    for (const displacement of [undefined, 0.5, 0x80000000, -0x80000001, NaN, "0"]) {
      const r = record(), value = resource(displacement);
      fails(() => createNativeReferenceLink().assign(r, value), "signed DWORD");
      assert(r.fieldc === value); self(r);
    }
    const r = record(), value = {};
    fails(() => createNativeReferenceLink().assign(r, value), "resource.field130");
    assert(r.fieldc === value);
  });
  await test("Reference assignment no guessed numeric pointer conversion", () => {
    for (const value of [0, undefined, false, [], 123]) {
      const r = record();
      fails(() => createNativeReferenceLink().assign(r, value), "resource or null");
      equal(r.fieldc, null); self(r);
    }
  });
  await test("Reference detach writes next previous before live previous next and self reset", () => {
    const names = new Map(), log = [];
    const r = watch(record({}), names, log);
    const next = watch(record(), names, log), previous = watch(record(), names, log);
    names.set(r, "record"); names.set(next, "next"); names.set(previous, "previous");
    r.field4 = next; r.field8 = previous; log.length = 0;
    createNativeReferenceLink().assign(r, null);
    equal(log, [["field8", "previous"], ["field4", "next"],
      ["field8", "record"], ["field4", "record"], ["fieldc", null]]);
  });
  await test("Reference detach previous aliases record and is reloaded after first store", () => {
    const r = record({}), next = record();
    r.field4 = next; r.field8 = r;
    createNativeReferenceLink().assign(r, null);
    self(r); assert(next.field8 === r);
  });
  await test("Reference detach next aliases previous in a two-node ring", () => {
    const r = record({}), head = record(); ring(head, r);
    createNativeReferenceLink().assign(r, null);
    self(r); self(head);
  });
  await test("Reference detach copies null previous before its dereference fails", () => {
    const original = {}, r = record(original), next = record();
    r.field4 = next; r.field8 = null;
    fails(() => createNativeReferenceLink().assign(r, null), "previous link");
    equal(next.field8, null); assert(r.fieldc === original); assert(r.field4 === next);
  });
  await test("Reference detach observes next-store mutation of record previous", () => {
    const originalPrevious = record(), changedPrevious = record(), r = record({});
    const next = new Proxy(record(), {
      set(target, key, value) {
        target[key] = value;
        if (key === "field8") r.field8 = changedPrevious;
        return true;
      },
    });
    r.field4 = next; r.field8 = originalPrevious;
    createNativeReferenceLink().assign(r, null);
    assert(changedPrevious.field4 === next); self(originalPrevious); self(r);
  });
  await test("Reference link inserts directly after target, including nonempty rings", () => {
    const head = record(), first = record(), last = record(), r = record({});
    const value = r.fieldc; ring(head, first, last);
    equal(createNativeReferenceLink().link(r, head), undefined);
    neighbors(head, r, last); neighbors(r, first, head);
    neighbors(first, last, r); neighbors(last, head, first);
    assert(r.fieldc === value);
  });
  await test("Reference link self target self linked is not special cased", () => {
    const r = record({});
    equal(createNativeReferenceLink().link(r, r), undefined);
    self(r); assert(r.fieldc !== null);
  });
  await test("Reference relink invokes native unlink and clears retained resource", () => {
    const oldHead = record(), newHead = record(), r = record({});
    ring(oldHead, r);
    createNativeReferenceLink().link(r, newHead);
    self(oldHead); neighbors(r, newHead, newHead); equal(r.fieldc, null);
  });
  await test("Reference relink to current head preserves ring but clears resource", () => {
    const head = record(), first = record(), r = record({}); ring(head, first, r);
    createNativeReferenceLink().link(r, head);
    neighbors(head, r, first); neighbors(r, first, head);
    neighbors(first, head, r); equal(r.fieldc, null);
  });
  await test("Reference relink to itself unlinks old ring then self links", () => {
    const head = record(), r = record({}); ring(head, r);
    createNativeReferenceLink().link(r, r);
    self(r); self(head); equal(r.fieldc, null);
  });
  await test("Reference base-vtable relink dispatches base unlink without resource clear", () => {
    const head = record(), target = record(), value = {};
    const r = record(value, NATIVE_REFERENCE_LINK_BASE_VTABLE); ring(head, r);
    createNativeReferenceLink().link(r, target);
    self(head); neighbors(r, target, target); assert(r.fieldc === value);
  });
  await test("Reference relink unknown virtual unlink keeps receiver and exact arguments", () => {
    const vtable = {}, r = record({}, vtable), oldHead = record(), head = record();
    ring(oldHead, r);
    const world = {
      unlinkReferenceLink(target, table) {
        assert(this === world); assert(target === r); assert(table === vtable);
        ring(oldHead); r.field4 = r; r.field8 = r;
      },
    };
    createNativeReferenceLink(world).link(r, head);
    neighbors(r, head, head); self(oldHead);
  });
  await test("Reference relink missing virtual unlink fails before insertion", () => {
    const r = record({}, {}), oldHead = record(), target = record(); ring(oldHead, r);
    fails(() => createNativeReferenceLink().link(r, target), "unlinkReferenceLink");
    neighbors(r, oldHead, oldHead); self(target);
  });
  await test("Reference relink invalid target is checked after native unlink", () => {
    const r = record({}), head = record(); ring(head, r);
    fails(() => createNativeReferenceLink().link(r, null), "target head");
    self(head); self(r); equal(r.fieldc, null);
  });
  await test("Reference link caches head next across aliasing stores", () => {
    const r = record(), head = record(), next = record();
    head.field4 = next;
    const log = [];
    Object.defineProperty(r, "field4", {
      get: () => r,
      set(value) { log.push(value === next); head.field4 = head; },
    });
    createNativeReferenceLink().link(r, head);
    equal(log, [true]); assert(next.field8 === r); assert(r.field8 === head);
    assert(head.field4 === r);
  });
  await test("Reference link bad target next preserves first insertion store", () => {
    const r = record(), head = { field4: null };
    fails(() => createNativeReferenceLink().link(r, head), "target next link");
    equal(r.field4, null); assert(r.field8 === r); equal(head.field4, null);
  });
  await test("Reference native unlink calls known no-op release then clears even self resource", () => {
    const r = record({});
    equal(createNativeReferenceLink().unlink(r), undefined);
    self(r); equal(r.fieldc, null);
  });
  await test("Reference unlink unknown release sees detached links and old resource", () => {
    const table = {}, value = {}, r = record(value, table), head = record(); ring(head, r);
    let count = 0;
    const world = {
      releaseReferenceLink(target, vtable) {
        assert(this === world); assert(target === r); assert(vtable === table);
        self(r); self(head); assert(r.fieldc === value); r.fieldc = {}; count++;
      },
    };
    createNativeReferenceLink(world).unlink(r);
    equal(count, 1); equal(r.fieldc, null);
  });
  await test("Reference unlink release failure retains resource after detaching", () => {
    const value = {}, r = record(value, {}), head = record(); ring(head, r);
    fails(() => createNativeReferenceLink().unlink(r), "releaseReferenceLink");
    self(r); self(head); assert(r.fieldc === value);
  });
  await test("Reference destructor always installs base table, unlinks, and retains resource", () => {
    const value = {}, r = record(value, {}), head = record(); ring(head, r);
    assert(createNativeReferenceLink().destroy(r, 0) === r);
    self(r); self(head); assert(r.field0 === NATIVE_REFERENCE_LINK_BASE_VTABLE);
    assert(r.fieldc === value);
  });
  await test("Reference destructor tests only low flag bit and preserves exact delete receiver", () => {
    for (const flags of [0, 1, 2, 3, 0x100, 0x101, -1, -2147483648, 0xffffffff]) {
      const r = record({}), value = r.fieldc; let count = 0;
      const world = {
        deleteReferenceLink(target) {
          assert(this === world); assert(target === r);
          assert(r.field0 === NATIVE_REFERENCE_LINK_BASE_VTABLE); self(r);
          assert(r.fieldc === value); count++; return null;
        },
      };
      assert(createNativeReferenceLink(world).destroy(r, flags) === r);
      equal(count, flags & 1);
    }
  });
  await test("Reference destructor repeated nondelete call has no extra cleanup", () => {
    const r = record({});
    const api = createNativeReferenceLink();
    api.destroy(r, 0); api.destroy(r, 0); self(r); assert(r.fieldc !== null);
  });
  await test("Reference destructor delete observes completed linked-ring removal", () => {
    const head = record(), tail = record(), value = {}, r = record(value);
    ring(head, r, tail); let count = 0;
    createNativeReferenceLink({
      deleteReferenceLink(target) {
        assert(target === r); self(r); neighbors(head, tail, tail);
        neighbors(tail, head, head); assert(r.fieldc === value); count++;
      },
    }).destroy(r, 1);
    equal(count, 1);
  });
  await test("Reference destructor missing delete preserves body mutations", () => {
    const r = record({}), head = record(); ring(head, r);
    fails(() => createNativeReferenceLink().destroy(r, 1), "deleteReferenceLink");
    self(r); self(head); assert(r.field0 === NATIVE_REFERENCE_LINK_BASE_VTABLE);
    assert(r.fieldc !== null);
  });
  await test("Reference destructor validates flags only after body", () => {
    for (const flags of [undefined, 0.5, 0x100000000, -2147483649, "1"]) {
      const r = record({}), head = record(); ring(head, r);
      fails(() => createNativeReferenceLink().destroy(r, flags), "flags DWORD");
      self(r); self(head); assert(r.field0 === NATIVE_REFERENCE_LINK_BASE_VTABLE);
    }
  });
  await test("Reference destructor bad next still writes base vtable first", () => {
    const r = record({}); r.field4 = null;
    fails(() => createNativeReferenceLink().destroy(r, 0), "next link");
    assert(r.field0 === NATIVE_REFERENCE_LINK_BASE_VTABLE);
    assert(r.fieldc !== null);
  });
  await test("Reference destructor caches next before vtable mutation", () => {
    const head = record(), r = record({}); ring(head, r);
    let table;
    Object.defineProperty(r, "field0", {
      get() { return table; },
      set(value) { table = value; r.field4 = r; },
    });
    createNativeReferenceLink().destroy(r, 0);
    assert(head.field8 === head); assert(head.field4 === r);
    self(r); assert(table === NATIVE_REFERENCE_LINK_BASE_VTABLE);
  });
  await test("Reference hooks reject promises after their synchronous side effects", () => {
    const promise = { then() {} };
    const r = record(), value = resource(0), head = record();
    fails(() => createNativeReferenceLink({
      resolveReferenceLinkHead() { head.fieldc = value; return promise; },
    }).assign(r, value), "synchronous resolveReferenceLinkHead");
    assert(r.fieldc === value); assert(head.fieldc === value); self(r);
    const unknown = record(null, {});
    fails(() => createNativeReferenceLink({
      linkBallStateResource(target) { target.fieldc = null; return promise; },
    }).assign(unknown, value), "synchronous linkBallStateResource");
    equal(unknown.fieldc, null);
    const deleting = record();
    fails(() => createNativeReferenceLink({
      deleteReferenceLink(target) { target.deleted = true; return promise; },
    }).destroy(deleting, 1), "synchronous deleteReferenceLink");
    equal(deleting.deleted, true);
  });
  await test("Reference virtual unlink and release reject thenables without rollback", () => {
    const promise = { then() {} }, head = record(), r = record({}, {});
    ring(head, r);
    fails(() => createNativeReferenceLink({
      unlinkReferenceLink(target) { target.field4 = target; return promise; },
    }).link(r, head), "synchronous unlinkReferenceLink");
    assert(r.field4 === r); assert(r.field8 === head);
    const original = r.fieldc;
    fails(() => createNativeReferenceLink({
      releaseReferenceLink(target) { target.released = true; return promise; },
    }).unlink(r), "synchronous releaseReferenceLink");
    equal(r.released, true); assert(r.fieldc === original);
  });
  await test("Reference assignment relinks between resources repeatedly without stale links", () => {
    const a = resource(0), b = resource(-8), headA = record(), headB = record(), r = record();
    const api = createNativeReferenceLink({
      resolveReferenceLinkHead(value) { return value === a ? headA : headB; },
    });
    for (let i = 0; i < 5; i++) {
      api.assign(r, a); neighbors(r, headA, headA); self(headB);
      api.assign(r, b); neighbors(r, headB, headB); self(headA);
      api.assign(r, null); self(r); self(headA); self(headB);
    }
  });
}
