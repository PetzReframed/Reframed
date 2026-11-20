import { createNativeGeometryRebuild } from "/petz/native-geometry-rebuild.js";
import { createNativeCartesianPoseFrame } from "/petz/native-cartesian-pose-cache.js";

function fixture() {
  const actor = {}, calls = [], master = {}, clothing = { name: "root clothes" };
  const linez = { field8bc: { name: "map" }, field8: -1, field3218: { name: "own clothes" } };
  const sizes = [10, 20], frames = Array.from({ length: 4 }, (_, i) => {
    const frame = createNativeCartesianPoseFrame(new Uint8Array(0x144));
    frame.bytes.fill(i + 1);
    frame.field10 = 21;
    frame.field130 = 1;
    return frame;
  });
  const node = {
    field4: "next", field184: { name: "old" }, field150: 7, field188: sizes,
    field180: { name: "old master" }, fieldc: { field184: { field3218: clothing } },
    field10cc: frames, field7b28: 2, field7b2c: 3,
  };
  const next = { field4: "node" }, nodes = { node, next };
  const world = {};
  const implementations = {
    getRawFrameNode(a, k) { calls.push(["node", k]); return nodes[k]; },
    purgeAllBallData(a, k) { calls.push(["purge", k]); },
    loadBallzHeader(a, k) { calls.push(["header", k]); },
    rebuildLinezBallMap(a, k, map) { calls.push(["map", k, map]); },
    initBallSize(a, k, value) { calls.push(["size", k, value]); },
    getGlobalBallGroupMaster() { calls.push(["master"]); return master; },
    firstTimeBallMods(a, k) { calls.push(["mods", k]); },
    initAddedBallz(a, k) { calls.push(["added", k]); },
    loadTextures(a, k, clothesOnly) { calls.push(["textures", k, clothesOnly]); },
    putOnAllClothing(a, value, k, reload) { calls.push(["clothing", value, k, reload]); },
  };
  for (const [name, impl] of Object.entries(implementations)) {
    world[name] = function (...args) {
      if (this !== world || args[0] !== actor) throw new Error(`wrong binding: ${name}`);
      return impl(...args);
    };
  }
  return { actor, calls, master, clothing, linez, sizes, frames, node, next, nodes, world,
    api: createNativeGeometryRebuild(actor, world) };
}

export default async function runNativeGeometryRebuildTests(test, equal, assert) {
  const same = (actual, expected) => equal(JSON.stringify(actual), JSON.stringify(expected));
  const throws = (work, message) => {
    let error;
    try { work(); } catch (caught) { error = caught; }
    assert(error instanceof Error, "expected Error");
    if (message) assert(error.message.includes(message), error.message);
    return error;
  };
  const reload = f => f.api.reload("node", f.linez);
  const labels = f => f.calls.map(call => call[0]);

  await test("Geometry rebuild: reload native order and every callback argument", () => {
    const f = fixture();
    equal(reload(f), undefined);
    same(f.calls, [
      ["node", "node"], ["purge", "node"], ["node", "next"], ["purge", "next"],
      ["header", "node"], ["map", "node", f.linez.field8bc], ["size", "node", f.sizes],
      ["master"], ["mods", "node"], ["added", "node"], ["textures", "node", false],
      ["clothing", f.clothing, "node", true],
    ]);
    assert(f.node.field184 === f.linez);
    equal(f.linez.field8, 7);
    assert(f.node.field180 === f.master);
    equal(f.node.field7b28, 2);
    equal(f.node.field7b2c, 3);
  });

  await test("Geometry rebuild: own Linez assignment follows entire purge ring", () => {
    const f = fixture(), old = f.node.field184, events = [];
    f.world.purgeAllBallData = (a, k) => {
      assert(f.node.field184 === old);
      events.push(k);
    };
    f.world.loadBallzHeader = () => {
      same(events, ["node", "next"]);
      assert(f.node.field184 === f.linez);
      assert(f.next.field184 === undefined);
    };
    reload(f);
  });

  await test("Geometry rebuild: purge reads next link live after each callback", () => {
    const f = fixture(), seen = [];
    f.nodes.inserted = { field4: "next" };
    f.world.purgeAllBallData = (a, k) => {
      seen.push(k);
      if (k === "node") f.node.field4 = "inserted";
      if (k === "inserted") f.nodes.inserted.field4 = "node";
    };
    reload(f);
    same(seen, ["node", "inserted"]);
    same(f.calls.filter(call => call[0] === "node"), [["node", "node"], ["node", "inserted"]]);
  });

  await test("Geometry rebuild: one-node ring purges exactly once", () => {
    const f = fixture();
    f.node.field4 = "node";
    reload(f);
    same(f.calls.filter(call => call[0] === "purge"), [["purge", "node"]]);
  });

  await test("Geometry rebuild: a live ring can revisit a nonroot before returning", () => {
    const f = fixture(), seen = [];
    f.next.field4 = "next";
    f.world.purgeAllBallData = (a, k) => {
      seen.push(k);
      if (seen.length === 3) f.next.field4 = "node";
    };
    reload(f);
    same(seen, ["node", "next", "next"]);
  });

  await test("Geometry rebuild: nonreturning ring retains purge prefix without assigning Linez", () => {
    const f = fixture(), old = f.node.field184;
    f.next.field4 = "next";
    throws(() => reload(f), "ring returning");
    equal(f.calls.filter(call => call[0] === "purge").length, 65536);
    assert(f.calls.every(call => call[0] === "node" || call[0] === "purge"));
    assert(f.node.field184 === old);
  });

  await test("Geometry rebuild: missing ring node fails after completed purges", () => {
    const f = fixture(), old = f.node.field184;
    delete f.nodes.next;
    throws(() => reload(f), "live node");
    same(labels(f), ["node", "purge", "node"]);
    assert(f.node.field184 === old);
  });

  await test("Geometry rebuild: captures header-replaced Linez across 45aca0", () => {
    const f = fixture(), replacement = { field8bc: {} }, newest = {};
    f.world.loadBallzHeader = () => { f.node.field184 = replacement; };
    f.world.rebuildLinezBallMap = (a, k, map) => {
      assert(map === replacement.field8bc);
      equal(k, "node");
      f.node.field184 = newest;
      f.node.field150 = 18;
    };
    reload(f);
    equal(replacement.field8, 18);
    equal(newest.field8, undefined);
    equal(f.linez.field8, -1);
    assert(f.node.field184 === newest);
  });

  for (const value of [null, 0]) {
    await test(`Geometry rebuild: null own Linez ${value} skips only 45aca0 and count store`, () => {
      const f = fixture();
      f.world.loadBallzHeader = () => { f.node.field184 = value; };
      delete f.world.rebuildLinezBallMap;
      reload(f);
      assert(!labels(f).includes("map"));
      assert(labels(f).includes("size"));
      assert(labels(f).includes("clothing"));
    });
  }

  await test("Geometry rebuild: size initialization precedes global master store and mods", () => {
    const f = fixture(), old = f.node.field180, events = [];
    f.world.initBallSize = (a, k, sizes) => {
      assert(f.node.field180 === old);
      assert(sizes === f.sizes);
      events.push("size");
    };
    f.world.getGlobalBallGroupMaster = () => {
      assert(f.node.field180 === old);
      events.push("master");
      return f.master;
    };
    f.world.firstTimeBallMods = () => {
      assert(f.node.field180 === f.master);
      events.push("mods");
    };
    reload(f);
    same(events, ["size", "master", "mods"]);
  });

  await test("Geometry rebuild: clothing uses live root, never own Linez clothing", () => {
    const f = fixture(), lateClothing = {};
    Object.defineProperty(f.linez, "field3218", { get() { throw new Error("own clothing read"); } });
    f.world.loadTextures = () => { f.node.fieldc = { field184: { field3218: lateClothing } }; };
    f.world.putOnAllClothing = (a, clothing, k, flag) => {
      assert(clothing === lateClothing);
      equal(k, "node");
      equal(flag, true);
      same(f.frames.map(frame => [frame.field130, frame.field10]), Array(4).fill([0, -1]));
    };
    reload(f);
  });

  await test("Geometry rebuild: root clothing lookup is after all invalidation stores", () => {
    const f = fixture(), root = { field184: { field3218: null } }, events = [];
    f.node.field10cc = Array.from({ length: 4 }, (_, index) => ({
      set field130(value) { events.push([index, "valid", value]); },
      set field10(value) {
        events.push([index, "frame", value]);
        if (index === 3) f.node.fieldc = root;
      },
    }));
    delete f.world.putOnAllClothing;
    reload(f);
    same(events, [0, 1, 2, 3].flatMap(i => [[i, "valid", 0], [i, "frame", -1]]));
  });

  for (const value of [null, 0]) {
    await test(`Geometry rebuild: absent root clothing ${value} needs no PutOnAll callback`, () => {
      const f = fixture();
      f.node.fieldc.field184.field3218 = value;
      delete f.world.putOnAllClothing;
      reload(f);
      assert(!labels(f).includes("clothing"));
    });
  }

  await test("Geometry rebuild: self-root uses own Linez after all earlier operations", () => {
    const f = fixture();
    f.node.fieldc = f.node;
    reload(f);
    assert(f.calls.at(-1)[1] === f.linez.field3218);
  });

  await test("Geometry rebuild: clothesChanged performs only added, textures(true), invalidation", () => {
    const f = fixture();
    for (const field of ["field4", "field184", "field180", "field150", "field188", "fieldc"]) {
      Object.defineProperty(f.node, field, {
        get() { throw new Error(`unexpected read ${field}`); },
        set() { throw new Error(`unexpected write ${field}`); },
      });
    }
    for (const name of Object.keys(f.world)) {
      if (!["getRawFrameNode", "initAddedBallz", "loadTextures"].includes(name)) delete f.world[name];
    }
    equal(f.api.clothesChanged("node"), undefined);
    same(f.calls, [["node", "node"], ["added", "node"], ["textures", "node", true]]);
    same(f.frames.map(frame => [frame.field130, frame.field10]), Array(4).fill([0, -1]));
  });

  for (const method of ["reload", "clothesChanged"]) {
    await test(`Geometry rebuild: ${method} completes initialization then textures before any cache clear`, () => {
      const f = fixture(), events = [], slots = f.frames;
      f.world.initAddedBallz = () => {
        same(slots.map(frame => [frame.field130, frame.field10]), Array(4).fill([1, 21]));
        f.node.initialized = true;
        events.push("added");
      };
      f.world.loadTextures = (a, k, clothesOnly) => {
        equal(f.node.initialized, true);
        equal(clothesOnly, method === "clothesChanged");
        same(slots.map(frame => [frame.field130, frame.field10]), Array(4).fill([1, 21]));
        events.push("textures");
        f.node.field10cc = Array.from({ length: 4 }, (_, i) => ({
          set field130(value) { events.push([i, "valid", value]); },
          set field10(value) { events.push([i, "frame", value]); },
        }));
      };
      f.api[method]("node", f.linez);
      same(events, ["added", "textures",
        ...[0, 1, 2, 3].flatMap(i => [[i, "valid", 0], [i, "frame", -1]])]);
      same(slots.map(frame => [frame.field130, frame.field10]), Array(4).fill([1, 21]));
    });
  }

  for (const method of ["reload", "clothesChanged"]) {
    await test(`Geometry rebuild: ${method} reuses real invalidation without retargeting receiver`, () => {
      const f = fixture(), replacement = { field10cc: [] };
      const expected = f.frames.map(frame => {
        const bytes = frame.bytes.slice();
        bytes.fill(0, 0x130, 0x134);
        bytes.fill(255, 0x10, 0x14);
        return Array.from(bytes);
      });
      f.world.loadTextures = () => { f.nodes.node = replacement; };
      f.api[method]("node", f.linez);
      same(f.frames.map(frame => Array.from(frame.bytes)), expected);
      equal(f.calls.filter(call => call[0] === "node" && call[1] === "node").length, 1);
      equal(replacement.field10cc.length, 0);
      equal(f.node.field7b28, 2);
      equal(f.node.field7b2c, 3);
    });
  }

  await test("Geometry rebuild: invalidation captures table and each frame but reads future slots live", () => {
    const f = fixture(), events = [], replacement = [];
    const observed = index => ({
      set field130(value) { events.push([index, "valid", value]); },
      set field10(value) { events.push([index, "frame", value]); },
    });
    const slots = Array.from({ length: 4 }, (_, i) => observed(i));
    slots[0] = {
      set field130(value) {
        events.push([0, "valid", value]);
        f.node.field10cc = replacement;
        slots[0] = observed(10);
        slots[1] = observed(11);
      },
      set field10(value) { events.push([0, "frame", value]); },
    };
    f.node.field10cc = slots;
    f.api.clothesChanged("node");
    same(events, [0, 11, 2, 3].flatMap(i => [[i, "valid", 0], [i, "frame", -1]]));
    equal(replacement.length, 0);
  });

  const prefixes = [
    ["purgeAllBallData", ["node"]],
    ["loadBallzHeader", ["node", "purge", "node", "purge"]],
    ["rebuildLinezBallMap", ["node", "purge", "node", "purge", "header"]],
    ["initBallSize", ["node", "purge", "node", "purge", "header", "map"]],
    ["getGlobalBallGroupMaster", ["node", "purge", "node", "purge", "header", "map", "size"]],
    ["firstTimeBallMods", ["node", "purge", "node", "purge", "header", "map", "size", "master"]],
    ["initAddedBallz", ["node", "purge", "node", "purge", "header", "map", "size", "master", "mods"]],
    ["loadTextures", ["node", "purge", "node", "purge", "header", "map", "size", "master", "mods", "added"]],
    ["putOnAllClothing", ["node", "purge", "node", "purge", "header", "map", "size", "master", "mods", "added", "textures"]],
  ];
  for (const [name, prefix] of prefixes) {
    await test(`Geometry rebuild: unavailable ${name} preserves exact completed prefix`, () => {
      const f = fixture(), oldLinez = f.node.field184, oldMaster = f.node.field180;
      f.world[name] = null;
      throws(() => reload(f), name);
      same(labels(f), prefix);
      assert(f.node.field184 === (name === "purgeAllBallData" ? oldLinez : f.linez));
      equal(f.linez.field8, prefix.includes("map") ? 7 : -1);
      assert(f.node.field180 === (prefix.includes("master") ? f.master : oldMaster));
      equal(f.frames[0].field130, name === "putOnAllClothing" ? 0 : 1);
    });
    await test(`Geometry rebuild: async ${name} rejected after its own side effects`, () => {
      const f = fixture(), marker = {};
      f.world[name] = function (a) {
        assert(this === f.world && a === f.actor);
        f.node.marker = marker;
        f.calls.push(["async"]);
        return Promise.resolve();
      };
      throws(() => reload(f), `synchronous ${name}`);
      same(labels(f), [...prefix, "async"]);
      assert(f.node.marker === marker);
    });
  }

  await test("Geometry rebuild: thrown callback error passes through unchanged without cleanup", () => {
    const f = fixture(), error = new Error("native header failure");
    f.world.loadBallzHeader = () => { f.node.field150 = 99; throw error; };
    assert(throws(() => reload(f)) === error);
    assert(f.node.field184 === f.linez);
    equal(f.node.field150, 99);
    equal(f.frames[0].field130, 1);
  });

  await test("Geometry rebuild: Linez count store failure prevents size initialization", () => {
    const f = fixture();
    Object.defineProperty(f.linez, "field8", { set() { throw new Error("count store"); } });
    throws(() => reload(f), "count store");
    same(labels(f), ["node", "purge", "node", "purge", "header", "map"]);
    equal(f.frames[0].field130, 1);
  });

  await test("Geometry rebuild: invalidation failure retains rebuild and earlier stores, skips clothing", () => {
    const f = fixture();
    f.frames[1] = { field130: 1, set field10(value) { throw new Error("second store"); } };
    throws(() => reload(f), "second store");
    equal(f.frames[0].field130, 0);
    equal(f.frames[0].field10, -1);
    equal(f.frames[1].field130, 0);
    equal(f.frames[2].field130, 1);
    assert(f.node.field180 === f.master);
    assert(!labels(f).includes("clothing"));
  });

  await test("Geometry rebuild: malformed root Linez fails only after complete invalidation", () => {
    const f = fixture();
    f.node.fieldc.field184 = null;
    throws(() => reload(f), "root Linez");
    same(f.frames.map(frame => [frame.field130, frame.field10]), Array(4).fill([0, -1]));
    equal(labels(f).at(-1), "textures");
  });

  await test("Geometry rebuild: missing global identity is never invented", () => {
    for (const value of [undefined, null, 0]) {
      const f = fixture(), old = f.node.field180;
      f.world.getGlobalBallGroupMaster = () => value;
      throws(() => reload(f), "global ball group master");
      assert(f.node.field180 === old);
      equal(labels(f).at(-1), "size");
    }
  });

  await test("Geometry rebuild: lookup is lazy, synchronous, required and live", () => {
    const f = fixture();
    same(f.calls, []);
    throws(() => createNativeGeometryRebuild(f.actor, {}).reload("node", f.linez), "getRawFrameNode");
    f.world.getRawFrameNode = () => Promise.resolve(f.node);
    throws(() => reload(f), "synchronous getRawFrameNode");
    f.world.getRawFrameNode = () => null;
    throws(() => reload(f), "live node");
    throws(() => f.api.clothesChanged(""), "node key");
  });

  for (const name of ["initAddedBallz", "loadTextures"]) {
    await test(`Geometry rebuild: clothesChanged unavailable ${name} preserves exact prefix`, () => {
      const f = fixture();
      f.world[name] = null;
      throws(() => f.api.clothesChanged("node"), name);
      same(labels(f), name === "initAddedBallz" ? ["node"] : ["node", "added"]);
      equal(f.frames[0].field130, 1);
    });
  }
}
