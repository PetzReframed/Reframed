import { createNativeFrameDataDestruction } from "/petz/native-frame-data-destruction.js";

function fixture() {
  const actor = {}, calls = [], key = "frame:1";
  const node = { field0: 17, field4: key, field8: key, field164: null,
    field10: null, field144: null, field138: null };
  const nodes = new Map([[key, node]]), header = { field496: ["cache:0", null, "cache:2"] };
  const world = {
    getFrameDataNode(a, k) { calls.push(["get", k]); return nodes.get(k); },
    lockFrameDataMemory(a, memory, read, write) { calls.push(["lock", memory, read, write]); return header; },
    unlockFrameDataMemory(a, memory) { calls.push(["unlock", memory]); },
    destroyFrameDataCache(a, pointer, flags) { calls.push(["cache", pointer, flags]); },
    destroyFrameDataMemory(a, pointer, flags) { calls.push(["memory", pointer, flags]); },
    freeFrameDataAllocation(a, pointer) { calls.push(["allocation", pointer]); },
    freeFrameDataNode(a, k) { calls.push(["free", k]); nodes.delete(k); },
  };
  return { actor, calls, key, node, nodes, header, world,
    api: createNativeFrameDataDestruction(actor, world) };
}

export default async function (test, equal, assert) {
  const same = (actual, expected) => equal(JSON.stringify(actual), JSON.stringify(expected));
  const fails = (work, fragment) => {
    let error;
    try { work(); } catch (caught) { error = caught; }
    assert(error instanceof Error && error.message.includes(fragment), `Expected ${fragment}, got ${error}`);
    return error;
  };
  const armed = () => {
    const f = fixture();
    Object.assign(f.node, { field164: "memory:cache", field15c: 3, field10: "memory:library",
      field144: "headings", field138: "other" });
    return f;
  };

  await test("frame destruction: empty singleton requires only the reached registry hook", () => {
    const f = fixture();
    const api = createNativeFrameDataDestruction(f.actor, { getFrameDataNode: () => f.node });
    equal(api.destroy(f.key, 0), f.key);
    equal(f.node.field0, 0x5a76ac);
    same([f.node.field4, f.node.field8], [f.key, f.key]);
    assert(!Object.hasOwn(f.node, "field15c"));
    equal(f.node.field164, null);
  });
  await test("frame destruction: exact cache, unlock, delete, allocation and wrapper order", () => {
    const f = armed(), original = f.node, slots = f.header.field496;
    equal(f.api.destroy(f.key, 1), f.key);
    same(f.calls, [["get", f.key], ["lock", "memory:cache", true, false],
      ["cache", "cache:0", 1], ["cache", "cache:2", 1], ["unlock", "memory:cache"],
      ["memory", "memory:cache", 1], ["memory", "memory:library", 1],
      ["allocation", "headings"], ["allocation", "other"], ["free", f.key]]);
    same(slots, [0, null, 0]);
    assert(original === f.node && slots === f.header.field496);
    same([f.node.field164, f.node.field10, f.node.field144, f.node.field138], [0, 0, 0, 0]);
    equal(f.node.field15c, 3);
    assert(!f.nodes.has(f.key));
  });
  await test("frame destruction: null lock does not read count/table or unlock", () => {
    const f = armed();
    delete f.node.field15c; delete f.world.unlockFrameDataMemory; delete f.world.destroyFrameDataCache;
    f.world.lockFrameDataMemory = () => null;
    f.api.destroy(f.key, 0);
    same(f.calls, [["get", f.key], ["memory", "memory:cache", 1],
      ["memory", "memory:library", 1], ["allocation", "headings"], ["allocation", "other"]]);
    same(f.header.field496, ["cache:0", null, "cache:2"]);
  });
  await test("frame destruction: null memory leaves cache count and callbacks untouched", () => {
    for (const empty of [0, null]) {
      const f = fixture();
      f.node.field164 = empty;
      Object.defineProperty(f.node, "field15c", { get() { throw new Error("unread count"); } });
      delete f.world.lockFrameDataMemory; delete f.world.unlockFrameDataMemory;
      f.api.destroy(f.key, 0);
      same(f.calls, [["get", f.key]]);
      equal(f.node.field164, empty);
    }
  });
  await test("frame destruction: nonpositive counts skip the table but still unlock/delete", () => {
    for (const count of [0, -1, -2147483648]) {
      const f = fixture();
      Object.assign(f.node, { field164: "cache", field15c: count });
      f.world.lockFrameDataMemory = () => ({});
      delete f.world.destroyFrameDataCache;
      f.api.destroy(f.key, 0);
      same(f.calls, [["get", f.key], ["unlock", "cache"], ["memory", "cache", 1]]);
    }
  });
  await test("frame destruction: callback grows live count and fills later slots", () => {
    const f = fixture();
    Object.assign(f.node, { field164: "cache", field15c: 1 });
    f.header.field496 = ["first"];
    f.world.destroyFrameDataCache = (a, p, flags) => {
      f.calls.push(["cache", p, flags]);
      if (p === "first") { f.node.field15c = 3; f.header.field496.push("second", "third"); }
    };
    f.api.destroy(f.key, 0);
    same(f.header.field496, [0, 0, 0]);
    same(f.calls.filter(c => c[0] === "cache"), [["cache", "first", 1], ["cache", "second", 1], ["cache", "third", 1]]);
  });
  await test("frame destruction: callback shrinks live count without touching later slots", () => {
    const f = armed();
    f.world.destroyFrameDataCache = () => { f.node.field15c = -1; };
    f.api.destroy(f.key, 0);
    same(f.header.field496, [0, null, "cache:2"]);
  });
  await test("frame destruction: slot read/zero precede each count reread, including null slots", () => {
    const f = fixture(), reads = [];
    Object.assign(f.node, { field164: "cache" });
    let countReads = 0;
    Object.defineProperty(f.node, "field15c", { get() { reads.push("count"); return ++countReads < 3 ? 3 : 2; } });
    f.header.field496 = new Proxy(["first", null, "unread"], {
      get(a, p) { if (/^\d+$/.test(String(p))) reads.push(`read${p}`); return a[p]; },
      set(a, p, v) { reads.push(`zero${p}`); a[p] = v; return true; },
    });
    f.world.destroyFrameDataCache = () => { reads.push("destroy"); };
    f.api.destroy(f.key, 0);
    same(reads, ["count", "read0", "destroy", "zero0", "count", "read1", "count"]);
  });
  await test("frame destruction: callback replacement cannot redirect retained pointer-table allocation", () => {
    const f = armed(), slots = f.header.field496, replacement = ["new"];
    f.world.destroyFrameDataCache = (a, p) => {
      f.calls.push(["cache", p]);
      if (p === "cache:0") {
        slots[0] = "rewritten"; slots[1] = "changed";
        f.header.field496 = replacement;
      }
    };
    f.api.destroy(f.key, 0);
    same(slots, [0, 0, 0]); same(replacement, ["new"]);
    same(f.calls.filter(c => c[0] === "cache"), [["cache", "cache:0"], ["cache", "changed"], ["cache", "cache:2"]]);
  });
  await test("frame destruction: retain node identity when registry entry changes during callbacks", () => {
    const f = armed(), replacement = { field0: 99, field164: "new" };
    f.world.destroyFrameDataCache = () => { f.nodes.set(f.key, replacement); };
    f.api.destroy(f.key, 0);
    equal(f.nodes.get(f.key), replacement);
    same(replacement, { field0: 99, field164: "new" });
    equal(f.node.field164, 0); equal(f.node.field0, 0x5a76ac);
    equal(f.calls.filter(c => c[0] === "get").length, 1);
  });
  await test("frame destruction: lock/cache/unlock mutations select independently reread memory pointers", () => {
    const f = armed(), seen = [];
    f.world.lockFrameDataMemory = (a, p) => { seen.push(["lock", p]); f.node.field164 = "after-lock"; return f.header; };
    f.world.destroyFrameDataCache = () => { f.node.field164 = "after-cache"; };
    f.world.unlockFrameDataMemory = (a, p) => { seen.push(["unlock", p]); f.node.field164 = "after-unlock"; };
    f.world.destroyFrameDataMemory = (a, p) => {
      seen.push(["destroy", p]);
      if (p === "after-unlock") { f.node.field164 = "discarded"; f.node.field10 = "new-library"; }
      else f.node.field10 = "also-discarded";
    };
    f.api.destroy(f.key, 0);
    same(seen, [["lock", "memory:cache"], ["unlock", "after-cache"],
      ["destroy", "after-unlock"], ["destroy", "new-library"]]);
    same([f.node.field164, f.node.field10], [0, 0]);
  });
  await test("frame destruction: unlocking receives live null and deletion skips newly-null memory", () => {
    const f = armed();
    f.world.destroyFrameDataCache = () => { f.node.field164 = null; };
    f.api.destroy(f.key, 0);
    assert(f.calls.some(c => c[0] === "unlock" && c[1] === null));
    same(f.calls.filter(c => c[0] === "memory"), [["memory", "memory:library", 1]]);
    equal(f.node.field164, null);
  });
  await test("frame destruction: failed lock still rereads memory before deleting", () => {
    const f = armed();
    f.world.lockFrameDataMemory = () => { f.node.field164 = "replacement"; return null; };
    f.api.destroy(f.key, 0);
    same(f.calls.filter(c => c[0] === "memory"), [["memory", "replacement", 1], ["memory", "memory:library", 1]]);
  });
  await test("frame destruction: independent allocations are reread and cleared after callbacks", () => {
    for (const [headings, other] of [[null, "other"], ["headings", null], ["same", "same"]]) {
      const f = fixture();
      Object.assign(f.node, { field144: headings, field138: other });
      f.api.destroy(f.key, 0);
      same(f.calls.filter(c => c[0] === "allocation"),
        [headings, other].filter(p => p !== null).map(p => ["allocation", p]));
      equal(f.node.field144, headings === null ? null : 0);
      equal(f.node.field138, other === null ? null : 0);
    }
    const f = armed();
    f.world.freeFrameDataAllocation = (a, p) => {
      f.calls.push(["allocation", p]);
      if (p === "headings") { f.node.field144 = "ignored"; f.node.field138 = "changed"; }
      else f.node.field138 = "ignored-too";
    };
    f.api.destroy(f.key, 0);
    same(f.calls.filter(c => c[0] === "allocation"), [["allocation", "headings"], ["allocation", "changed"]]);
    same([f.node.field144, f.node.field138], [0, 0]);
  });
  await test("frame destruction: linked three-node and two-node rings splice actual records", () => {
    for (const two of [false, true]) {
      const f = fixture(), next = { field4: two ? f.key : "previous", field8: f.key };
      const previous = two ? next : { field4: f.key, field8: "next" };
      f.nodes.set("next", next); f.nodes.set("previous", previous);
      f.node.field4 = "next"; f.node.field8 = two ? "next" : "previous";
      f.api.destroy(f.key, 0);
      equal(next.field8, two ? "next" : "previous"); equal(previous.field4, "next");
      same([f.node.field4, f.node.field8], [f.key, f.key]);
      same(f.calls, [["get", f.key], ["get", "next"], ["get", two ? "next" : "previous"]]);
    }
  });
  await test("frame destruction: singleton tests only next and leaves inconsistent previous unread", () => {
    const f = fixture();
    Object.defineProperty(f.node, "field8", { get() { throw new Error("unread previous"); } });
    f.api.destroy(f.key, 0);
    equal(f.node.field0, 0x5a76ac);
  });
  await test("frame destruction: next captured before base vtable store and second splice rereads both", () => {
    const f = fixture(), original = f.node, order = [];
    original.field4 = "next"; original.field8 = "previous";
    const next = new Proxy({}, { set(target, prop, value) {
      order.push(["next-write", prop, value]); target[prop] = value;
      original.field8 = "new-previous"; original.field4 = "new-next"; return true;
    } });
    const previous = {};
    f.nodes.set("next", next); f.nodes.set("new-previous", previous);
    f.nodes.set(f.key, new Proxy(original, {
      get(target, prop) { if (prop === "field4" || prop === "field8") order.push(["read", prop]); return target[prop]; },
      set(target, prop, value) {
        order.push(["write", prop, value]); target[prop] = value;
        if (prop === "field0" && value === 0x5a76ac) target.field4 = "must-not-resolve";
        return true;
      },
    }));
    f.api.destroy(f.key, 0);
    equal(previous.field4, "new-next");
    same(order, [["write", "field0", 0x5a94d4], ["read", "field4"], ["write", "field0", 0x5a76ac],
      ["read", "field8"], ["next-write", "field8", "previous"], ["read", "field8"], ["read", "field4"],
      ["write", "field8", f.key], ["write", "field4", f.key]]);
  });
  await test("frame destruction: callback link mutations are consumed after allocation destruction", () => {
    const f = armed(), next = {}, previous = {};
    f.nodes.set("next", next); f.nodes.set("previous", previous);
    f.world.freeFrameDataAllocation = () => { f.node.field4 = "next"; f.node.field8 = "previous"; };
    f.api.destroy(f.key, 0);
    same(next, { field8: "previous" }); same(previous, { field4: "next" });
  });
  await test("frame destruction: bad required pointers fail where reached and preserve partial splice", () => {
    const f = fixture(), next = {};
    f.node.field4 = "next"; f.node.field8 = "missing"; f.nodes.set("next", next);
    fails(() => f.api.destroy(f.key, 1), "live frame data node");
    equal(next.field8, "missing"); equal(f.node.field0, 0x5a76ac);
    same([f.node.field4, f.node.field8], ["next", "missing"]);
    assert(!f.calls.some(c => c[0] === "free"));
    for (const bad of [null, 0, undefined, {}, "", false]) {
      const g = fixture(); g.node.field4 = bad;
      fails(() => g.api.destroy(g.key, 0), "canonical non-null node key");
      equal(g.node.field0, 0x5a76ac);
    }
  });
  await test("frame destruction: deleting flags only use bit zero and return stable numeric/string keys", () => {
    for (const flags of [0, 1, 2, 3, 128, 256, 257, -1, 0xffffffff]) {
      const f = fixture();
      equal(f.api.destroy(f.key, flags), f.key);
      equal(f.calls.some(c => c[0] === "free"), Boolean(flags & 1));
    }
    const f = fixture(), key = 0xffffffff;
    f.node.field4 = key; f.node.field8 = key; f.nodes.set(key, f.node);
    equal(f.api.destroy(key, 1), key);
    equal(JSON.parse(JSON.stringify(f.node)).field4, key);
  });
  await test("frame destruction: null previous is copied before its required dereference fails", () => {
    for (const empty of [0, null]) {
      const f = fixture(), next = {};
      f.node.field4 = "next"; f.node.field8 = empty; f.nodes.set("next", next);
      fails(() => f.api.destroy(f.key, 1), "canonical non-null node key");
      equal(next.field8, empty);
      equal(f.node.field4, "next"); equal(f.node.field8, empty);
      equal(f.node.field0, 0x5a76ac);
      assert(!f.calls.some(c => c[0] === "free"));
    }
  });
  await test("frame destruction: second splice copies newly-null next without dereferencing it", () => {
    const f = fixture(), previous = {};
    f.node.field4 = "next"; f.node.field8 = "previous";
    f.nodes.set("next", new Proxy({}, { set(target, prop, value) {
      target[prop] = value; f.node.field4 = null; return true;
    } }));
    f.nodes.set("previous", previous);
    f.api.destroy(f.key, 0);
    equal(previous.field4, null);
    same([f.node.field4, f.node.field8], [f.key, f.key]);
  });
  await test("frame destruction: vtable DWORD writes agree with pinned native little-endian bytes", () => {
    const decode = hex => {
      const bytes = Uint8Array.from(hex.match(/../g), b => parseInt(b, 16));
      return new DataView(bytes.buffer).getUint32(0, true);
    };
    equal(decode("d02b4500"), 0x452bd0);
    const f = armed(), seen = [];
    for (const name of ["lockFrameDataMemory", "destroyFrameDataCache", "unlockFrameDataMemory",
      "destroyFrameDataMemory", "freeFrameDataAllocation", "freeFrameDataNode"]) {
      const callback = f.world[name];
      f.world[name] = function (...args) {
        seen.push([name, f.node.field0]); return callback.apply(this, args);
      };
    }
    f.api.destroy(f.key, 1);
    for (const [name, value] of seen) equal(value, decode(name === "freeFrameDataNode" ? "ac765a00" : "d4945a00"));
    equal(f.node.field0, decode("ac765a00"));
  });
  await test("frame destruction: missing callbacks fail only when reached", () => {
    for (const name of ["lockFrameDataMemory", "destroyFrameDataCache", "unlockFrameDataMemory",
      "destroyFrameDataMemory", "freeFrameDataAllocation", "freeFrameDataNode"]) {
      const f = armed(); delete f.world[name];
      fails(() => f.api.destroy(f.key, 1), name);
      equal(f.node.field0, name === "freeFrameDataNode" ? 0x5a76ac : 0x5a94d4);
      assert(!f.calls.some(c => c[0] === "free"));
    }
  });
  await test("frame destruction: callback errors propagate unchanged without invented cleanup", () => {
    for (const stage of ["lockFrameDataMemory", "destroyFrameDataCache", "unlockFrameDataMemory",
      "destroyFrameDataMemory", "freeFrameDataAllocation", "freeFrameDataNode"]) {
      const f = armed(), error = new Error(stage), reached = [];
      for (const name of ["lockFrameDataMemory", "destroyFrameDataCache", "unlockFrameDataMemory",
        "destroyFrameDataMemory", "freeFrameDataAllocation", "freeFrameDataNode"]) {
        const callback = f.world[name];
        f.world[name] = function (...args) {
          reached.push(name);
          if (name === stage) throw error;
          return callback.apply(this, args);
        };
      }
      assert(fails(() => f.api.destroy(f.key, 1), stage) === error);
      equal(reached.at(-1), stage);
      if (["lockFrameDataMemory", "destroyFrameDataCache"].includes(stage)) {
        same(f.header.field496, ["cache:0", null, "cache:2"]);
        equal(f.node.field164, "memory:cache");
      }
      if (stage === "unlockFrameDataMemory" || stage === "destroyFrameDataMemory") {
        same(f.header.field496, [0, null, 0]); equal(f.node.field164, "memory:cache");
      }
      if (stage === "freeFrameDataAllocation") {
        same([f.node.field164, f.node.field10], [0, 0]);
        same([f.node.field144, f.node.field138], ["headings", "other"]);
      }
      if (stage === "freeFrameDataNode") {
        same([f.node.field164, f.node.field10, f.node.field144, f.node.field138], [0, 0, 0, 0]);
        equal(f.node.field0, 0x5a76ac);
      }
    }
  });
  await test("frame destruction: exception in second cache preserves first clear and current callback mutation", () => {
    const f = armed(), error = new Error("cache failed");
    f.world.destroyFrameDataCache = (a, p) => {
      if (p === "cache:2") { f.header.field496[2] = "changed-before-throw"; throw error; }
    };
    assert(fails(() => f.api.destroy(f.key, 1), "cache failed") === error);
    same(f.header.field496, [0, null, "changed-before-throw"]);
    equal(f.node.field164, "memory:cache");
    assert(!f.calls.some(c => c[0] === "unlock" || c[0] === "memory" || c[0] === "free"));
  });
  await test("frame destruction: second allocation failure retains completed first free without unlinking", () => {
    const f = armed(), error = new Error("other failed");
    f.world.freeFrameDataAllocation = (a, p) => {
      f.calls.push(["allocation", p]);
      if (p === "other") { f.node.field138 = "callback-write"; throw error; }
    };
    assert(fails(() => f.api.destroy(f.key, 1), "other failed") === error);
    same([f.node.field164, f.node.field10, f.node.field144, f.node.field138], [0, 0, 0, "callback-write"]);
    equal(f.node.field0, 0x5a94d4);
    assert(!f.calls.some(c => c[0] === "free"));
  });
  await test("frame destruction: malformed live count/table and sparse slots fail without unlock", () => {
    for (const bad of [undefined, NaN, 1.5, 0x80000000, "1"]) {
      const f = armed(); f.node.field15c = bad;
      fails(() => f.api.destroy(f.key, 0), "signed field15c");
      assert(!f.calls.some(c => c[0] === "unlock"));
    }
    const f = armed(); f.header.field496 = {};
    fails(() => f.api.destroy(f.key, 0), "live field496");
    f.header.field496 = ["first"];
    fails(() => f.api.destroy(f.key, 0), "field496[1]");
    equal(f.header.field496[0], 0);
    assert(!f.calls.some(c => c[0] === "unlock"));
  });
  await test("frame destruction: object pointer identities and world/actor callback receivers are preserved", () => {
    const f = armed(), cache = {}, memory = {}, allocation = [];
    f.header.field496 = [cache]; f.node.field15c = 1;
    f.node.field164 = memory; f.node.field144 = allocation;
    for (const name of Object.keys(f.world)) {
      const callback = f.world[name];
      f.world[name] = function (actor, ...args) {
        assert(this === f.world && actor === f.actor);
        if (name === "destroyFrameDataCache") assert(args[0] === cache);
        if (name === "lockFrameDataMemory" || name === "unlockFrameDataMemory") assert(args[0] === memory);
        return callback.call(this, actor, ...args);
      };
    }
    f.api.destroy(f.key, 0);
    assert(f.calls.some(c => c[0] === "allocation" && c[1] === allocation));
  });
  await test("frame destruction: asynchronous hooks fail synchronously without subsequent writes", () => {
    const f = armed();
    f.world.destroyFrameDataCache = () => Promise.resolve();
    fails(() => f.api.destroy(f.key, 1), "synchronous destroyFrameDataCache");
    equal(f.header.field496[0], "cache:0"); equal(f.node.field164, "memory:cache");
    assert(!f.calls.some(c => c[0] === "unlock"));
    f.world.getFrameDataNode = () => Promise.resolve(f.node);
    fails(() => f.api.destroy(f.key, 0), "synchronous getFrameDataNode");
  });
}
