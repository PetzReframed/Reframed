import { createNativeRawFrameRelease } from "/petz/native-raw-frame-release.js";

function fixture() {
  const actor = {}, calls = [], errorState = { parameter: "", code: 0 };
  const root = { field4: "root", field158: 0, field154: 2,
    field138: [0, 1], field164: "header" };
  const nodes = new Map([["root", root]]);
  const header = { field496: ["group", "other"] };
  const group = { field8: 10, fieldc: 1, field2c: "manager", field24: "group", field28: "group" };
  const manager = { field34: 0, field38: 100, field24: "manager", field28: "manager" };
  const memories = new Map([["group", group], ["manager", manager]]);
  const world = {
    getRawFrameNode(a, k) { if (a !== actor) throw new Error("actor"); return nodes.get(k); },
    getRawFrameMemory(a, k) { if (a !== actor) throw new Error("actor"); return memories.get(k); },
    getRawFrameErrorState(a) { if (a !== actor) throw new Error("actor"); return errorState; },
    lockRawFrameMemory(a, k, write, discard) {
      if (a !== actor) throw new Error("actor");
      calls.push(["lock", k, write, discard]); return header;
    },
    unlockRawFrameMemory(a, k) {
      if (a !== actor) throw new Error("actor");
      calls.push(["unlock", k]);
    },
    freeRawFrameMemory(a, k) {
      if (a !== actor) throw new Error("actor");
      calls.push(["evict", k]);
      const candidate = memories.get(k);
      candidate.field8 = 0;
    },
  };
  const add = (k, size = 10, locks = 0) => {
    const value = { field8: size, fieldc: locks, field2c: "manager", field24: k, field28: k };
    memories.set(k, value);
    return value;
  };
  const ring = (...keys) => {
    const all = ["manager", ...keys];
    for (let i = 0; i < all.length; i++) {
      Object.assign(memories.get(all[i]), {
        field24: all[(i + 1) % all.length],
        field28: all[(i + all.length - 1) % all.length],
      });
    }
  };
  return { actor, calls, root, nodes, header, group, manager, memories, world,
    errorState, add, ring, api: createNativeRawFrameRelease(actor, world) };
}

export async function runNativeRawFrameReleaseTests(test, equal) {
  const same = (a, b) => equal(JSON.stringify(a), JSON.stringify(b));
  const throws = (work, text) => {
    let error;
    try { work(); } catch (caught) { error = caught; }
    equal(error instanceof Error, true);
    if (text) equal(error.message.includes(text), true);
    return error;
  };
  const order = f => {
    const keys = [], seen = new Set();
    let k = f.manager.field24;
    while (k !== "manager") {
      if (seen.has(k)) throw new Error("bad test ring");
      seen.add(k); keys.push(k); k = f.memories.get(k).field24;
    }
    return keys;
  };

  await test("raw release: selected group unlock precedes live header unlock", () => {
    const f = fixture();
    equal(f.api.release("root", 1), undefined);
    same(f.calls, [["lock", "header", false, false], ["unlock", "other"], ["unlock", "header"]]);
    same(f.errorState, { parameter: "", code: 0 });
  });
  await test("raw release: ring search rechecks selected receiver before locking", () => {
    const f = fixture(), reads = [];
    f.root.field4 = "second";
    const second = { field4: "root", field154: 2, field138: [1, 0], field164: "secondHeader" };
    Object.defineProperty(second, "field158", { get() { reads.push("first"); return 8; } });
    f.nodes.set("second", second);
    f.api.release("root", 8);
    same(reads, ["first", "first", "first"]);
    same(f.calls, [["lock", "secondHeader", false, false], ["unlock", "other"], ["unlock", "secondHeader"]]);
  });
  await test("raw release: missing frame preserves native parameter and code", () => {
    const f = fixture();
    f.root.field4 = "second";
    f.nodes.set("second", { field4: "root", field158: 8, field154: 2 });
    const error = throws(() => f.api.release("root", -2147483648), "0x24");
    same(f.errorState, { parameter: "-2147483648", code: 0x24 });
    same([error.code, error.nativeCode, error.parameter], [0x24, 0x24, "-2147483648"]);
    same(f.calls, []);
  });
  await test("raw release: missing-frame error state writes keep native order", () => {
    const f = fixture(), writes = [];
    f.world.getRawFrameErrorState = () => new Proxy({}, {
      set(o, p, v) { writes.push([p, v]); o[p] = v; return true; },
    });
    throws(() => f.api.release("root", 2));
    same(writes, [["parameter", "2"], ["code", 36]]);
  });
  await test("raw release: range addition wraps signed DWORD and short circuits count", () => {
    const f = fixture();
    Object.assign(f.root, { field158: 0x7ffffffe, field154: 4 });
    throws(() => f.api.release("root", 0x7fffffff), "0x24");
    Object.defineProperty(f.root, "field154", { get() { throw new Error("unread count"); } });
    throws(() => f.api.release("root", -1), "0x24");
    same(f.calls, []);
  });
  await test("raw release: frame index retained but mapping read after header lock", () => {
    const f = fixture();
    f.world.lockRawFrameMemory = (a, k, w, d) => {
      f.calls.push(["lock", k, w, d]);
      f.root.field158 = 100;
      f.root.field138 = [1, 0];
      return f.header;
    };
    f.api.release("root", 0);
    same(f.calls, [["lock", "header", false, false], ["unlock", "other"], ["unlock", "header"]]);
  });
  await test("raw release: group unlock changes header pointer used by next unlock", () => {
    const f = fixture();
    f.world.unlockRawFrameMemory = (a, k) => {
      f.calls.push(["unlock", k]);
      if (k === "group") f.root.field164 = "replacement";
    };
    f.api.release("root", 0);
    same(f.calls, [["lock", "header", false, false], ["unlock", "group"], ["unlock", "replacement"]]);
  });
  await test("raw release: null lock leaves completed prefix without implicit unlock", () => {
    const f = fixture();
    f.world.lockRawFrameMemory = () => { f.calls.push(["lock"]); return null; };
    throws(() => f.api.release("root", 0), "locked raw frame header");
    same(f.calls, [["lock"]]);
  });
  await test("raw release: failed group unlock does not unlock header", () => {
    const f = fixture(), sentinel = new Error("group unlock failed");
    f.world.unlockRawFrameMemory = (a, k) => { f.calls.push(["unlock", k]); throw sentinel; };
    equal(throws(() => f.api.release("root", 0)), sentinel);
    same(f.calls, [["lock", "header", false, false], ["unlock", "group"]]);
  });
  await test("raw release: missing and asynchronous reached hooks fail explicitly", () => {
    const f = fixture();
    delete f.world.unlockRawFrameMemory;
    throws(() => f.api.release("root", 0), "unlockRawFrameMemory");
    f.world.lockRawFrameMemory = () => Promise.resolve(f.header);
    throws(() => f.api.release("root", 0), "synchronous lockRawFrameMemory");
  });
  await test("raw release: invalid indices and noncanonical keys fail before unlock", () => {
    const f = fixture();
    f.root.field138 = [-1];
    throws(() => f.api.release("root", 0), "field496[-1]");
    same(f.calls, [["lock", "header", false, false]]);
    throws(() => f.api.release(7, 0), "string key");
    throws(() => f.api.release("root", 0x100000000), "signed frame");
  });
  await test("raw release: corrupt ring not returning to root is bounded", () => {
    const f = fixture();
    f.root.field4 = "loop";
    f.nodes.set("loop", { field4: "loop", field158: 9, field154: 1 });
    throws(() => f.api.release("root", 4), "bounded frame ring");
    same(f.calls, []);
  });

  await test("raw touch: detached group accounts bytes and attaches after manager", () => {
    const f = fixture();
    equal(f.api.touch("root", "group"), undefined);
    same(order(f), ["group"]);
    same([f.manager.field24, f.manager.field28, f.group.field24, f.group.field28],
      ["group", "group", "manager", "manager"]);
    equal(f.manager.field34, 10);
    same(f.calls, []);
  });
  await test("raw touch: linked group moves to front without adding bytes twice", () => {
    const f = fixture();
    f.add("new"); f.add("old");
    f.ring("new", "old", "group");
    f.manager.field34 = 30;
    f.api.touch("root", "group");
    same(order(f), ["group", "new", "old"]);
    same([f.manager.field28, f.memories.get("old").field24, f.memories.get("new").field28],
      ["old", "manager", "group"]);
    equal(f.manager.field34, 30);
    f.api.touch("root", "group");
    equal(f.manager.field34, 30);
    same(order(f), ["group", "new", "old"]);
  });
  await test("raw touch: no acquisition node lookup, base gate or memory locks", () => {
    const f = fixture();
    delete f.world.getRawFrameNode; delete f.world.lockRawFrameMemory;
    delete f.world.unlockRawFrameMemory; delete f.world.getRawFrameErrorState;
    delete f.world.freeRawFrameMemory;
    f.api.touch("node-not-in-registry", "group");
    equal(f.manager.field34, 10);
  });
  await test("raw touch: oldest-first eviction ends immediately on exact budget", () => {
    const f = fixture();
    f.add("recent"); f.add("middle"); f.add("oldest");
    f.ring("recent", "middle", "oldest");
    Object.assign(f.manager, { field34: 30, field38: 20 });
    f.api.touch("root", "group");
    same(f.calls, [["evict", "oldest"], ["evict", "middle"]]);
    equal(f.manager.field34, 20);
    same(order(f), ["group", "recent", "middle", "oldest"]);
  });
  await test("raw touch: positive locks skip, negative signed locks evict", () => {
    const f = fixture();
    f.add("negative", 10, -1); f.add("locked", 10, 1);
    f.ring("negative", "locked");
    Object.assign(f.manager, { field34: 20, field38: 20 });
    f.api.touch("root", "group");
    same(f.calls, [["evict", "negative"]]);
    equal(f.memories.get("locked").field8, 10);
  });
  await test("raw touch: current group is never evicted even if unlocked and over budget", () => {
    const f = fixture();
    f.manager.field38 = 0;
    Object.defineProperty(f.group, "fieldc", { get() { throw new Error("current lock read"); } });
    delete f.world.freeRawFrameMemory;
    f.api.touch("root", "group");
    equal(f.manager.field34, 10);
  });
  await test("raw touch: manager sentinel stops before reading a lock count", () => {
    const f = fixture(), old = f.add("old", 10, 1);
    f.ring("old");
    Object.assign(f.manager, { field34: 10, field38: 0 });
    old.field28 = "manager";
    Object.defineProperty(f.manager, "fieldc", { get() { throw new Error("manager lock read"); } });
    f.api.touch("root", "group");
    same(f.calls, []);
  });
  await test("raw touch: unsigned capacities and wrapping size accounting", () => {
    const f = fixture();
    f.group.field8 = 0;
    Object.assign(f.manager, { field34: -1, field38: 0x7fffffff });
    f.add("old", 1); f.ring("old");
    f.world.freeRawFrameMemory = (a, k) => { f.calls.push(["evict", k]); f.manager.field34 = 0; };
    f.api.touch("root", "group");
    same(f.calls, [["evict", "old"]]);
    const g = fixture();
    Object.assign(g.manager, { field34: 0xfffffffc, field38: 6 });
    g.api.touch("root", "group");
    equal(g.manager.field34, 6);
    same(g.calls, []);
    const h = fixture();
    Object.assign(h.manager, { field34: 1, field38: -1 });
    h.api.touch("root", "group");
    same(h.calls, []);
  });
  await test("raw touch: eviction reloads candidate previous pointer after callback", () => {
    const f = fixture(), old = f.add("old");
    f.add("skipped"); f.add("redirected");
    f.ring("redirected", "skipped", "old");
    Object.assign(f.manager, { field34: 30, field38: 0 });
    f.world.freeRawFrameMemory = (a, k) => {
      f.calls.push(["evict", k]);
      if (k === "old") old.field28 = "redirected";
      else f.manager.field34 = 0;
    };
    f.api.touch("root", "group");
    same(f.calls, [["evict", "old"], ["evict", "redirected"]]);
  });
  await test("raw touch: eviction reloads current group manager and live budget", () => {
    const f = fixture();
    f.add("old"); f.ring("old");
    Object.assign(f.manager, { field34: 10, field38: 0 });
    f.memories.set("newManager", { field34: 3, field38: 3 });
    f.world.freeRawFrameMemory = (a, k) => {
      f.calls.push(["evict", k]); f.group.field2c = "newManager";
    };
    f.api.touch("root", "group");
    same(f.calls, [["evict", "old"]]);
    equal(f.manager.field34, 10);
  });
  await test("raw touch: manager sentinel comparison uses manager reread after eviction", () => {
    const f = fixture(), old = f.add("old");
    f.ring("old"); Object.assign(f.manager, { field34: 10, field38: 0 });
    f.memories.set("newManager", { field34: 3, field38: 0 });
    f.world.freeRawFrameMemory = () => { old.field28 = "newManager"; f.group.field2c = "newManager"; };
    f.api.touch("root", "group");
    equal(f.group.field2c, "newManager");
  });
  await test("raw touch: target link captured before attach accounting rereads manager", () => {
    const f = fixture();
    f.memories.set("accounting", { field34: 20, field38: 100 });
    let reads = 0;
    Object.defineProperty(f.group, "field2c", { get() { return ++reads === 1 ? "manager" : "accounting"; } });
    f.api.touch("root", "group");
    same(order(f), ["group"]);
    equal(f.manager.field34, 0);
    equal(f.memories.get("accounting").field34, 30);
    equal(reads, 3);
  });
  await test("raw touch: detach neighbor stores reload aliased live links", () => {
    const f = fixture(), neighbor = f.add("neighbor");
    f.ring("group", "neighbor");
    // A write to next.previous changes the current group's previous pointer.
    let previous = neighbor.field28;
    Object.defineProperty(neighbor, "field28", {
      get() { return previous; },
      set(value) { previous = value; f.group.field28 = "neighbor"; },
    });
    f.api.touch("root", "group");
    equal(neighbor.field24, "neighbor");
    equal(f.group.field28, "manager");
  });
  await test("raw touch: accounting store mutation is observed before optional detach", () => {
    const f = fixture(), neighbor = f.add("neighbor");
    let bytes = 0;
    Object.defineProperty(f.manager, "field34", {
      get() { return bytes; },
      set(value) {
        bytes = value;
        f.group.field24 = "neighbor"; f.group.field28 = "manager";
        neighbor.field24 = "manager"; neighbor.field28 = "group";
        f.manager.field24 = "group"; f.manager.field28 = "neighbor";
      },
    });
    f.api.touch("root", "group");
    equal(bytes, 10);
    same(order(f), ["group", "neighbor"]);
    equal(neighbor.field28, "group");
  });
  await test("raw touch: required virtual eviction preserves attached prefix on failure", () => {
    const f = fixture();
    f.add("old"); f.ring("old"); f.manager.field38 = 0;
    delete f.world.freeRawFrameMemory;
    throws(() => f.api.touch("root", "group"), "freeRawFrameMemory");
    same(order(f), ["group", "old"]);
    equal(f.manager.field34, 0);
    same(f.calls, []);
  });
  await test("raw touch: callback exception and asynchronous eviction do not unlock or roll back", () => {
    for (const asynchronous of [false, true]) {
      const f = fixture(), sentinel = new Error("free failed");
      f.add("old"); f.ring("old"); f.manager.field38 = 0;
      f.world.freeRawFrameMemory = () => {
        f.manager.field34 = 7;
        if (asynchronous) return Promise.resolve();
        throw sentinel;
      };
      const error = throws(() => f.api.touch("root", "group"));
      if (asynchronous) equal(error.message.includes("synchronous freeRawFrameMemory"), true);
      else equal(error, sentinel);
      equal(f.manager.field34, 7);
      same(order(f), ["group", "old"]);
      same(f.calls, []);
    }
  });
  await test("raw touch: invalid target keeps completed accounting prefix", () => {
    const f = fixture();
    let reads = 0;
    Object.defineProperty(f.group, "field2c", { get() { return ++reads === 1 ? 0 : "manager"; } });
    throws(() => f.api.touch("root", "group"), "string key");
    equal(f.manager.field34, 10);
    same([f.group.field24, f.group.field28], ["group", "group"]);
  });
  await test("raw touch: corrupted locked cache traversal is bounded", () => {
    const f = fixture(), old = f.add("old", 10, 1);
    f.add("recent");
    f.ring("recent", "old"); old.field28 = "old"; f.manager.field38 = 0;
    throws(() => f.api.touch("root", "group"), "bounded cache group ring");
    same(f.calls, []);
  });
  await test("raw touch: warm root and cold base remain locked while stale bytes are evicted", () => {
    const f = fixture(), rootGroup = f.add("rootGroup", 512, 1);
    const stale = f.add("stale", 128);
    f.group.field8 = 512;
    f.ring("rootGroup", "stale");
    Object.assign(f.manager, { field34: 640, field38: 1024 });
    f.api.touch("root", "rootGroup");
    equal(f.manager.field34, 640);
    let observedUsage;
    const free = f.world.freeRawFrameMemory, accounting = [];
    let usage = f.manager.field34;
    Object.defineProperty(f.manager, "field34", {
      get() { return usage; },
      set(value) { accounting.push(value); usage = value; },
    });
    f.world.freeRawFrameMemory = (a, k) => {
      observedUsage = f.manager.field34;
      equal(rootGroup.fieldc, 1);
      equal(f.group.fieldc, 1);
      free(a, k);
    };
    f.api.touch("base", "group");
    same(f.calls, [["evict", "stale"]]);
    same(accounting, [1152, 1024]);
    same([observedUsage, f.manager.field34, stale.field8], [1024, 1024, 0]);
    same(order(f), ["group", "rootGroup", "stale"]);
  });
  await test("raw touch: identical group and target use real embedded link identity", () => {
    const f = fixture();
    Object.assign(f.group, { field2c: "group", field34: 0, field38: 0 });
    f.api.touch("root", "group");
    same([f.group.field24, f.group.field28, f.group.field34], ["group", "group", 10]);
    same(f.calls, []);
  });
  await test("raw free: linked accounting read/store order precedes underlying free", () => {
    const f = fixture(), old = f.add("old"), events = [];
    f.ring("group", "old");
    f.manager.field38 = 19;
    let bytes = 20, size = 10;
    Object.defineProperty(old, "field24", { get() { events.push("link"); return "manager"; } });
    Object.defineProperty(old, "field2c", { get() { events.push("owner"); return "manager"; } });
    Object.defineProperty(old, "field8", {
      get() { events.push("size"); return size; },
      set(value) { events.push(`size=${value}`); size = value; },
    });
    Object.defineProperty(f.manager, "field34", {
      get() { events.push("usage"); return bytes; },
      set(value) { events.push(`usage=${value}`); bytes = value; },
    });
    f.world.freeRawFrameMemory = (a, k) => {
      equal(a, f.actor); equal(k, "old");
      events.push("free"); old.field8 = 0;
    };
    f.api.touch("root", "group");
    same(events, ["usage", "link", "owner", "size", "usage", "usage=10",
      "free", "size=0", "usage"]);
    equal(bytes, 10);
    same(order(f), ["group", "old"]);
  });
  await test("raw free: detached candidate skips manager and size but still frees memory", () => {
    const f = fixture(), old = f.add("old");
    f.ring("group", "old");
    Object.assign(f.manager, { field34: 20, field38: 19 });
    Object.defineProperty(old, "fieldc", { get() { old.field24 = "old"; return 0; } });
    Object.defineProperty(old, "field2c", { get() { throw new Error("unread owner"); } });
    Object.defineProperty(old, "field8", { get() { throw new Error("unread size"); } });
    f.world.freeRawFrameMemory = (a, k) => { f.calls.push(["free", k]); old.header = null; };
    f.api.touch("root", "group");
    same(f.calls, [["free", "old"]]);
    equal(f.manager.field34, 20);
    equal(old.header, null);
  });
  await test("raw free: byte subtraction wraps to unsigned DWORD on underflow", () => {
    const f = fixture(), old = f.add("old", 2);
    f.ring("group", "old");
    Object.assign(f.manager, { field34: 1, field38: 0 });
    const free = f.world.freeRawFrameMemory;
    f.world.freeRawFrameMemory = (a, k) => {
      equal(f.manager.field34, 0xffffffff);
      free(a, k);
    };
    f.api.touch("root", "group");
    equal(f.manager.field34, 0xffffffff);
    equal(old.field8, 0);
    same(f.calls, [["evict", "old"]]);
  });
  await test("raw free: manager key is captured before size getter mutates owner", () => {
    const f = fixture(), old = f.add("old");
    f.ring("group", "old");
    Object.assign(f.manager, { field34: 20, field38: 19 });
    f.memories.set("newOwner", { field34: 77 });
    let size = 10;
    Object.defineProperty(old, "field8", {
      get() { old.field2c = "newOwner"; return size; },
      set(value) { size = value; },
    });
    f.api.touch("root", "group");
    equal(f.manager.field34, 10);
    equal(f.memories.get("newOwner").field34, 77);
    equal(size, 0);
  });
  await test("raw free: usage is read after size getter mutates manager bytes", () => {
    const f = fixture(), old = f.add("old");
    f.ring("group", "old");
    Object.assign(f.manager, { field34: 20, field38: 19 });
    let size = 10;
    Object.defineProperty(old, "field8", {
      get() { f.manager.field34 = 25; return size; },
      set(value) { size = value; },
    });
    f.api.touch("root", "group");
    equal(f.manager.field34, 15);
    equal(size, 0);
  });
  await test("raw free: size is captured before usage getter mutates size", () => {
    const f = fixture(), old = f.add("old");
    f.ring("group", "old");
    f.manager.field38 = 19;
    let reads = 0, bytes = 20;
    Object.defineProperty(f.manager, "field34", {
      get() { if (++reads === 2) old.field8 = 100; return bytes; },
      set(value) { bytes = value; },
    });
    const free = f.world.freeRawFrameMemory;
    f.world.freeRawFrameMemory = (a, k) => { equal(old.field8, 100); free(a, k); };
    f.api.touch("root", "group");
    equal(bytes, 10);
    equal(old.field8, 0);
  });
  await test("raw free: underlying exception retains subtraction without detaching or zeroing", () => {
    const f = fixture(), old = f.add("old"), sentinel = new Error("underlying free failed");
    f.ring("group", "old");
    Object.assign(f.manager, { field34: 20, field38: 19 });
    f.world.freeRawFrameMemory = () => { equal(f.manager.field34, 10); throw sentinel; };
    equal(throws(() => f.api.touch("root", "group")), sentinel);
    equal(f.manager.field34, 10);
    equal(old.field8, 10);
    same(order(f), ["group", "old"]);
    same(f.calls, []);
  });
  await test("raw free: accounting-store failure prevents underlying free", () => {
    const f = fixture(), old = f.add("old"), sentinel = new Error("usage store failed");
    f.ring("group", "old");
    f.manager.field38 = 19;
    Object.defineProperty(f.manager, "field34", {
      get() { return 20; },
      set(value) { equal(value, 10); throw sentinel; },
    });
    equal(throws(() => f.api.touch("root", "group")), sentinel);
    equal(old.field8, 10);
    same(f.calls, []);
  });
  await test("raw free: usage-store link mutation is reread after underlying memory free", () => {
    const f = fixture(), old = f.add("old");
    f.add("redirected", 0);
    f.ring("group", "redirected", "old");
    f.manager.field38 = 0;
    let bytes = 20;
    Object.defineProperty(f.manager, "field34", {
      get() { return bytes; },
      set(value) { bytes = value; old.field28 = "group"; },
    });
    f.api.touch("root", "group");
    equal(bytes, 10);
    same(f.calls, [["evict", "old"]]);
    equal(f.memories.get("redirected").field8, 0);
  });
}

export default runNativeRawFrameReleaseTests;
