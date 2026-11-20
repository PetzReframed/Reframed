import { createNativeRetainedDestruction } from "/petz/native-retained-destruction.js";
import { createNativeRetainedVector } from "/petz/native-retained-vector.js";
import {
  createNativeReferenceLink, NATIVE_REFERENCE_LINK_VTABLE,
  NATIVE_REFERENCE_LINK_BASE_VTABLE,
} from "/petz/native-reference-link.js";

const link = resource => {
  const item = { field0: NATIVE_REFERENCE_LINK_VTABLE, fieldc: resource };
  item.field4 = item; item.field8 = item;
  return item;
};
const retained = (storage, count = storage?.length ?? 0) => ({
  field0: storage, field4: count, field8: 17, fieldc: link({ embedded: true }),
});

export default async function (test, equal, assert) {
  const fails = (run, text) => {
    let error;
    try { run(); } catch (caught) { error = caught; }
    assert(error && error.message.includes(text), `Expected ${text}, got ${error?.message}`);
  };

  await test("Retained destructor matches independent count and callback oracle", () => {
    for (let count = 0; count < 5; count++) {
      const storage = Array.from({ length: 6 }, (_, id) => ({ id }));
      const list = retained(storage, count), resource = list.fieldc.fieldc, events = [];
      const world = {
        destroyRetainedReference(record, flags) {
          assert(this === world);
          assert(list.fieldc.field0 === NATIVE_REFERENCE_LINK_BASE_VTABLE);
          events.push(["destroy", record.id, flags]);
        },
        freeRetainedReferences(value) {
          assert(this === world && value === storage && list.field0 === storage);
          events.push(["free"]);
        },
      };
      equal(createNativeRetainedDestruction(world).destroy(list), undefined);
      equal(events, [...Array.from({ length: count }, (_, id) => ["destroy", id, 0]), ["free"]]);
      assert(list.field0 === null && list.field4 === count && list.field8 === 17);
      assert(list.fieldc.fieldc === resource && list.fieldc.field4 === list.fieldc);
    }
  });

  await test("Retained destructor preserves exact embedded link and list access order", () => {
    const events = [], names = new Map();
    const watch = (name, target) => {
      const proxy = new Proxy(target, {
        get(object, field) { events.push(["get", name, field]); return object[field]; },
        set(object, field, value) {
          events.push(["set", name, field, names.get(value) ?? value]);
          object[field] = value; return true;
        },
      });
      names.set(proxy, name); return proxy;
    };
    names.set(NATIVE_REFERENCE_LINK_BASE_VTABLE, "base");
    const next = watch("next", {}), previous = watch("previous", {});
    const embedded = watch("link", { field4: next, field8: previous });
    const list = watch("list", { fieldc: embedded, field4: 0, field0: null });
    createNativeRetainedDestruction({}).destroy(list);
    equal(events, [
      ["get", "list", "fieldc"], ["get", "link", "field4"],
      ["set", "link", "field0", "base"], ["get", "link", "field8"],
      ["set", "next", "field8", "previous"], ["get", "link", "field8"],
      ["get", "link", "field4"], ["set", "previous", "field4", "next"],
      ["set", "link", "field8", "link"], ["set", "link", "field4", "link"],
      ["get", "list", "field4"], ["get", "list", "field0"], ["get", "list", "field0"],
    ]);
  });

  await test("Retained destructor captures next before mutable vtable write", () => {
    const next = {}, changedNext = {}, previous = {};
    const embedded = { field4: next, field8: previous };
    Object.defineProperty(embedded, "field0", {
      set(value) {
        assert(value === NATIVE_REFERENCE_LINK_BASE_VTABLE);
        embedded.field4 = changedNext;
      },
    });
    const list = retained(null); list.fieldc = embedded;
    createNativeRetainedDestruction({}).destroy(list);
    assert(next.field8 === previous && previous.field4 === changedNext);
    assert(embedded.field4 === embedded && embedded.field8 === embedded);
  });

  await test("Retained destructor keeps pointer-write prefix on malformed previous link", () => {
    const next = {}, list = retained(null);
    list.fieldc.field4 = next; list.fieldc.field8 = null;
    fails(() => createNativeRetainedDestruction({}).destroy(list), "previous link");
    assert(next.field8 === null && list.fieldc.field4 === next);
    assert(list.fieldc.field0 === NATIVE_REFERENCE_LINK_BASE_VTABLE);
  });

  await test("Retained destructor snapshots count and array but frees reloaded allocation", () => {
    const storage = [{ id: 0 }, { id: 1 }], replacement = [], list = retained(storage), events = [];
    createNativeRetainedDestruction({
      destroyRetainedReference(record) {
        events.push(record.id);
        list.field4 = 0; list.field0 = replacement;
      },
      freeRetainedReferences(value) {
        assert(value === replacement && list.field0 === replacement);
        events.push("free");
        list.field0 = storage;
      },
    }).destroy(list);
    equal(events, [0, 1, "free"]); assert(list.field0 === null && list.field4 === 0);
  });

  await test("Retained destructor reads count before a storage getter mutates it", () => {
    const storage = [{ id: 0 }], list = retained(storage), events = [];
    Object.defineProperty(list, "field0", {
      get() { list.field4 = 0; return storage; },
      set(value) { events.push(value); },
    });
    createNativeRetainedDestruction({
      destroyRetainedReference(record) { events.push(record.id); },
      freeRetainedReferences(value) { assert(value === storage); events.push("free"); },
    }).destroy(list);
    equal(events, [0, "free", null]);
  });

  await test("Retained destructor skips null reloaded allocation and lazily needs callbacks", () => {
    const empty = retained(null);
    createNativeRetainedDestruction({}).destroy(empty);
    const list = retained([{}]);
    createNativeRetainedDestruction({
      destroyRetainedReference() { list.field0 = null; },
    }).destroy(list);
    assert(list.field0 === null && list.field4 === 1);
  });

  await test("Retained destructor fails on first missing record without rollback or free", () => {
    for (const count of [2, -1]) {
      const storage = [{}], list = retained(storage, count), events = [];
      fails(() => createNativeRetainedDestruction({
        destroyRetainedReference() { events.push("destroy"); },
        freeRetainedReferences() { events.push("free"); },
      }).destroy(list), "record at byte offset 16");
      equal(events, ["destroy"]);
      assert(list.field0 === storage && list.field4 === count);
      assert(list.fieldc.field0 === NATIVE_REFERENCE_LINK_BASE_VTABLE);
    }
    fails(() => createNativeRetainedDestruction({}).destroy(retained(null, 1)), "record at byte offset 0");
    fails(() => createNativeRetainedDestruction({}).destroy(null), "retained object");
  });

  await test("Retained destructor leaves successful prefix on missing, throwing, and async hooks", () => {
    for (const mode of ["missing", "throw", "async"]) {
      const list = retained([{}, {}]), storage = list.field0, events = [];
      const world = { freeRetainedReferences() { events.push("free"); } };
      if (mode !== "missing") world.destroyRetainedReference = () => {
        events.push("destroy");
        if (mode === "throw") throw new Error("record failure");
        return Promise.resolve();
      };
      fails(() => createNativeRetainedDestruction(world).destroy(list),
        mode === "missing" ? "destroyRetainedReference" : mode === "throw" ? "record failure" : "synchronous");
      equal(events, mode === "missing" ? [] : ["destroy"]);
      assert(list.field0 === storage && list.field4 === 2);
      assert(list.fieldc.field0 === NATIVE_REFERENCE_LINK_BASE_VTABLE);
    }
    for (const mode of ["missing", "throw", "async"]) {
      const list = retained([]), storage = list.field0;
      const world = {};
      if (mode !== "missing") world.freeRetainedReferences = () => {
        if (mode === "throw") throw new Error("free failure");
        return Promise.resolve();
      };
      fails(() => createNativeRetainedDestruction(world).destroy(list),
        mode === "missing" ? "freeRetainedReferences" : mode === "throw" ? "free failure" : "synchronous");
      assert(list.field0 === storage);
    }
  });

  await test("Retained destructor shares vector records and real link destruction without resource release", () => {
    const storage = [{}, {}], head = link(null), resource = { field130: { field4: 0 }, head };
    const list = retained(storage), events = [];
    const world = {
      resolveReferenceLinkHead(value, offset) {
        assert(value === resource && offset === 0x130); return head;
      },
      destroyRetainedReference(record, flags) {
        events.push(["destroy", storage.indexOf(record), flags]);
        references.destroy(record, flags);
      },
      freeRetainedReferences(value) { assert(value === storage); events.push(["free"]); },
      deleteReferenceLink() { throw new Error("unexpected record/embedded delete"); },
      releaseReferenceLink() { throw new Error("unexpected resource release"); },
    };
    const references = createNativeReferenceLink(world);
    createNativeRetainedVector(world).construct(storage, 0, 2);
    references.assign(list.fieldc, resource);
    for (const record of storage) references.assign(record, resource);
    createNativeRetainedDestruction(world).destroy(list);
    equal(events, [["destroy", 0, 0], ["destroy", 1, 0], ["free"]]);
    assert(head.field4 === head && head.field8 === head);
    for (const record of [...storage, list.fieldc]) {
      assert(record.field0 === NATIVE_REFERENCE_LINK_BASE_VTABLE);
      assert(record.field4 === record && record.field8 === record && record.fieldc === resource);
    }
    assert(list.field4 === 2 && list.field8 === 17 && list.field0 === null);
  });
}
