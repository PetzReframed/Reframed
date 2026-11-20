import { createNativeActionResidency } from "/petz/native-action-residency.js";

export default async function(test, equal, assert) {
  function throws(work, text) {
    let error;
    try { work(); } catch (caught) { error = caught; }
    assert(error instanceof Error, `Expected ${text}`);
    assert(error.message.includes(text), error.message);
  }
  function fixture(fields = {}) {
    const events = [];
    const raw = {
      flag3388: 0, flag3389: 1, field338c: 9, field3394: 8,
      field3030: 0, field339c: 3, field33a4: 3, field33b0: 1,
      field33bc: 2, field33d8: 2, field33e4: 2, field33f0: 7, field3022: 6,
      field3080: { field17c: "download" }, field3084: 4, field31b8: 5,
      field2d64: 0, flag3014: 9, flag214: 8, field304c: 7, field32ec: 0,
      ...fields,
    };
    const actor = {
      execution: new Proxy(raw, {
        get(target, key) { events.push(["read", key]); return target[key]; },
        set(target, key, value) { events.push(["write", key, value]); target[key] = value; return true; },
      }),
      stackReset: {
        normalActions: [{ field1a: 0 }, { field1a: 0 }, { field1a: 0 }],
        specialActions: [{ field1a: 0 }],
        baseActions: [{ field1a: 1, field0: 11 }, { field1a: 2, field0: 22 }],
        downloadActionIndices: [1, 2], downloadOffsets: [3, 4],
        activeStack: "main", stacks: { main: { field90: 7, field98: 7 } },
      },
    };
    const names = { 0x33a0: "normalActions", 0x33ac: "specialActions",
      0x33b8: "baseActions", 0x33d4: "downloadActionIndices", 0x33e0: "downloadOffsets" };
    const world = {
      resizeScriptWordVector(pet, base, count) { raw[`field${(base + 4).toString(16)}`] = count; },
      getScriptStoragePointer(pet, base) { return actor.stackReset[names[base]]; },
      zeroScriptWords(pet, words, count) {
        if (count > 0 && words === null) throw new Error("null word storage");
        for (let i = 0; i < count; i++) words[i] = 0;
      },
      clearScriptWordVector(pet, base) {
        const words = actor.stackReset[names[base]];
        for (let i = 0; i < raw[`field${(base + 4).toString(16)}`]; i++) words[i] = 0;
      },
      resizeScriptActionVector(pet, base, count) { raw[`field${(base + 4).toString(16)}`] = count; },
      copyScriptActions(pet, destination, source, count) {
        if (count > 0 && (destination === null || source === null)) throw new Error("null action storage");
        for (let i = 0; i < count; i++) destination[i] = { ...source[i] };
      },
      clearScriptVectorLength(pet, base) { raw[`field${(base + 4).toString(16)}`] = 0; },
      resolveFrameData(pet, resources, frame, required) { return `base:${frame}`; },
      destroyDownloadedFrameData() {},
    };
    for (const [name, callback] of Object.entries(world)) {
      world[name] = function(pet, ...args) {
        assert(pet === actor, name);
        assert(this === world, `${name} receiver`);
        events.push(["call", name, ...args]);
        return callback(pet, ...args);
      };
    }
    const api = createNativeActionResidency(actor, world);
    return { actor, raw, world, events, api };
  }
  const calls = events => events.filter(e => e[0] === "call");
  const writes = events => events.filter(e => e[0] === "write");

  await test("residency: first eligible completion arms delay without core writes or unload", () => {
    const f = fixture();
    delete f.raw.flag3389;
    delete f.raw.field32ec;
    delete f.raw.field2d64;
    equal(f.api.completeActionResidency(), undefined);
    equal(writes(f.events), [["write", "flag3388", 1]]);
    equal(calls(f.events), [
      ["call", "resolveFrameData", f.raw.field3080, 4, false],
      ["call", "resolveFrameData", f.raw.field3080, 5, false],
    ]);
    equal([f.raw.field3030, f.raw.flag3014, f.raw.flag214, f.raw.field304c], [0, 9, 8, 7]);
  });
  for (const flag of [1, 2, 255]) {
    for (const cursor of [7, 9]) {
      await test(`residency: already-set ${flag} unloads at cursor ${cursor} without normalizing`, () => {
        const f = fixture({ flag3388: flag });
        f.actor.stackReset.stacks.main.field98 = cursor;
        f.api.completeActionResidency();
        equal(f.raw.flag3388, flag);
        equal(f.raw.flag3389, 0);
        equal(f.raw.field3030, 0);
        assert(!writes(f.events).some(e => e[1] === "flag3388"));
        equal(calls(f.events).filter(e => e[1] === "destroyDownloadedFrameData").length, 1);
      });
    }
  }
  for (const depth of [-1, 1, 4]) {
    await test(`residency: depth ${depth} waits and skips active-stack observation`, () => {
      const f = fixture({ flag3388: 17, field2d64: depth });
      delete f.actor.stackReset.stacks;
      delete f.actor.stackReset.activeStack;
      f.api.completeActionResidency();
      equal(writes(f.events), []);
      equal(f.raw.flag3388, 17);
    });
  }
  await test("residency: waiting then exhausted repeat uses live stack cursor", () => {
    const f = fixture({ flag3388: 19 });
    f.actor.stackReset.stacks.main.field98 = 6;
    f.api.completeActionResidency();
    equal(writes(f.events), []);
    f.actor.stackReset.stacks.main.field98 = 7;
    f.api.completeActionResidency();
    equal(f.raw.flag3389, 0);
    equal(f.raw.flag3388, 19);
  });
  for (const action of [-2147483648, -1, 3, 2147483647]) {
    await test(`residency: out-of-bounds ${action} clears delay before reading records/resources`, () => {
      const f = fixture({ field3030: action, flag3388: 200 });
      delete f.raw.field3080;
      delete f.raw.field33a4;
      if (action < 0) delete f.raw.field339c;
      delete f.actor.stackReset;
      f.api.completeActionResidency();
      equal(writes(f.events), [["write", "flag3388", 0]]);
      equal(calls(f.events), []);
    });
  }
  for (const short of [-32768, -1, 1, 32767]) {
    await test(`residency: nonzero action short ${short} prevents resource reads`, () => {
      const f = fixture({ flag3388: 255 });
      f.actor.stackReset.normalActions[0].field1a = short;
      delete f.raw.field3080;
      f.api.completeActionResidency();
      equal(writes(f.events), [["write", "flag3388", 0]]);
      equal(calls(f.events), []);
    });
  }
  await test("residency: threshold selects special id minus 100000, bounded by field339c", () => {
    const f = fixture({ field3030: 100000, field339c: 100001, field33a4: 2 });
    delete f.actor.stackReset.normalActions;
    f.api.completeActionResidency();
    equal(f.raw.flag3388, 1);
    f.raw.field3030 = 2;
    throws(() => f.api.completeActionResidency(), "action record");
  });
  for (const matching of [4, 5]) {
    await test(`residency: downloaded frame ${matching} rejects eligibility and short-circuits`, () => {
      const f = fixture({ flag3388: 33 });
      const frames = [];
      f.world.resolveFrameData = (actor, resource, frame, required) => {
        assert(actor === f.actor);
        assert(resource === f.raw.field3080);
        equal(required, false);
        frames.push(frame);
        return frame === matching ? "download" : "base";
      };
      f.api.completeActionResidency();
      equal(frames, matching === 4 ? [4] : [4, 5]);
      equal(f.raw.flag3388, 0);
    });
  }
  for (const pointer of [0, null]) {
    await test(`residency: null download ${pointer} skips both resolver calls`, () => {
      const f = fixture({ field3080: { field17c: pointer } });
      delete f.world.resolveFrameData;
      f.api.completeActionResidency();
      equal(f.raw.flag3388, 1);
      equal(calls(f.events), []);
      assert(f.events.some(e => e[0] === "read" && e[1] === "field3084"));
      assert(f.events.some(e => e[0] === "read" && e[1] === "field31b8"));
    });
  }
  await test("residency: resolver compares live field17c on captured resource, not replacement", () => {
    const f = fixture({ flag3388: 8 });
    const captured = f.raw.field3080;
    f.world.resolveFrameData = () => {
      f.raw.field3080 = { field17c: "other" };
      captured.field17c = "changed";
      return "changed";
    };
    f.api.completeActionResidency();
    equal(f.raw.flag3388, 0);
  });
  await test("residency: null resolver result equals newly nulled captured download pointer", () => {
    const f = fixture({ flag3388: 8 });
    f.world.resolveFrameData = (actor, resource) => { resource.field17c = 0; return null; };
    f.api.completeActionResidency();
    equal(f.raw.flag3388, 0);
  });
  await test("residency: second frame rereads Ballz and frame after first resolver mutation", () => {
    const f = fixture();
    const first = f.raw.field3080, second = { field17c: "second" };
    const seen = [];
    f.world.resolveFrameData = (actor, resource, frame) => {
      seen.push([resource, frame]);
      f.raw.field3080 = second;
      f.raw.field31b8 = 22;
      return "base";
    };
    f.api.completeActionResidency();
    equal(seen, [[first, 4], [second, 22]]);
    equal(f.raw.flag3388, 1);
  });
  await test("residency: frame callbacks can change delayed flag, depth and active stack", () => {
    const f = fixture();
    f.world.resolveFrameData = () => {
      f.raw.flag3388 = 20;
      f.raw.field2d64 = 0;
      f.actor.stackReset.activeStack = "new";
      f.actor.stackReset.stacks.new = { field90: -3, field98: -2 };
      return "base";
    };
    f.api.completeActionResidency();
    equal(f.raw.flag3389, 0);
    equal(f.raw.flag3388, 20);
  });
  await test("residency: callback can disarm an already-set flag before the delayed gate", () => {
    const f = fixture({ flag3388: 255 });
    f.world.resolveFrameData = () => { f.raw.flag3388 = 0; return "base"; };
    delete f.raw.field2d64;
    f.api.completeActionResidency();
    equal(f.raw.flag3388, 1);
    equal(f.raw.flag3389, 1);
  });
  await test("residency: native frame argument loads precede null-pointer shortcut", () => {
    for (const key of ["field3084", "field31b8"]) {
      const f = fixture({ field3080: { field17c: null } });
      delete f.raw[key];
      throws(() => f.api.completeActionResidency(), key);
      equal(writes(f.events), []);
    }
  });
  await test("unload: full native callback order, scalar writes, copies and captured delete", () => {
    const f = fixture();
    const r = f.raw.field3080, s = f.actor.stackReset;
    equal(f.api.unloadDownloadedScripts(), undefined);
    equal(calls(f.events), [
      ["call", "resizeScriptWordVector", 0x33d4, 0],
      ["call", "resizeScriptWordVector", 0x33e0, 0],
      ["call", "getScriptStoragePointer", 0x33d4],
      ["call", "getScriptStoragePointer", 0x33d4],
      ["call", "zeroScriptWords", s.downloadActionIndices, 0],
      ["call", "clearScriptWordVector", 0x33e0],
      ["call", "resizeScriptActionVector", 0x33a0, 2],
      ["call", "getScriptStoragePointer", 0x33b8],
      ["call", "getScriptStoragePointer", 0x33a0],
      ["call", "copyScriptActions", s.normalActions, s.baseActions, 2],
      ["call", "clearScriptVectorLength", 0x33ac],
      ["call", "destroyDownloadedFrameData", "download", 1],
      ["call", "resolveFrameData", r, 4, false],
      ["call", "resolveFrameData", r, 5, false],
    ]);
    equal(writes(f.events), [["write", "flag3389", 0], ["write", "field338c", 0],
      ["write", "field3394", 0], ["write", "field33f0", 0], ["write", "field3022", 0]]);
    equal(s.normalActions.slice(0, 2), s.baseActions);
    assert(s.normalActions[0] !== s.baseActions[0]);
    equal([f.raw.field33d8, f.raw.field33e4, f.raw.field33a4, f.raw.field33b0], [0, 0, 2, 0]);
    equal(r.field17c, 0);
    equal([f.raw.flag3388, f.raw.field3030], [0, 0]);
    const boundRead = f.events.findIndex(e => e[0] === "read" && e[1] === "field339c");
    equal(f.events[boundRead - 1], ["write", "field33f0", 0]);
    equal(f.events[boundRead + 1], ["write", "field3022", 0]);
  });
  for (const bound of [-1, 0]) {
    await test(`unload: bound ${bound} skips action vectors and their counts`, () => {
      const f = fixture({ field339c: bound, field3080: null });
      for (const name of ["resizeScriptActionVector", "copyScriptActions", "clearScriptVectorLength"]) {
        delete f.world[name];
      }
      delete f.raw.field33bc;
      delete f.raw.field33a4;
      f.api.unloadDownloadedScripts();
      equal(f.raw.field33b0, 1);
      assert(!f.events.some(e => e[0] === "read" && e[1] === "field33bc"));
    });
  }
  await test("unload: RET helper operand loads and subsequent pointer/count reloads stay observable", () => {
    const f = fixture({ field339c: 0, field3080: null });
    const first = [4], second = [6, 7];
    let n = 0;
    f.world.resizeScriptWordVector = () => {};
    f.raw.field33d8 = 1;
    f.world.getScriptStoragePointer = (actor, base) => {
      equal(base, 0x33d4);
      if (++n === 1) { f.raw.field33d8 = 2; return first; }
      f.raw.field33d8 = 3;
      return second;
    };
    f.api.unloadDownloadedScripts();
    equal(n, 2);
    equal(first, [4]);
    equal(second, [0, 0]);
    equal(calls(f.events).find(e => e[1] === "zeroScriptWords"), ["call", "zeroScriptWords", second, 2]);
  });
  await test("unload: count is loaded before each word-storage observation, including RET no-op", () => {
    const f = fixture({ field339c: 0, field3080: null });
    f.api.unloadDownloadedScripts();
    const reads = f.events.filter(e => e[0] === "read" || e[1] === "getScriptStoragePointer");
    equal(reads.slice(0, 4), [
      ["read", "field33d8"], ["call", "getScriptStoragePointer", 0x33d4],
      ["read", "field33d8"], ["call", "getScriptStoragePointer", 0x33d4],
    ]);
  });
  await test("unload: vector callbacks may change the action-copy gate before its native load", () => {
    for (const [before, after] of [[0, 2], [2, 0]]) {
      const f = fixture({ field339c: before, field3080: null });
      f.world.clearScriptWordVector = () => { f.raw.field339c = after; };
      f.api.unloadDownloadedScripts();
      equal(calls(f.events).some(e => e[1] === "copyScriptActions"), after > 0);
    }
  });
  await test("unload: action copy captures count then source then destination across callbacks", () => {
    const f = fixture({ field3080: null });
    const source = [{ x: 1 }], destination = [];
    f.world.resizeScriptActionVector = (actor, base, count) => {
      equal([base, count], [0x33a0, 2]);
      f.raw.field33a4 = 1;
    };
    const original = f.world.getScriptStoragePointer;
    f.world.getScriptStoragePointer = (actor, base) => {
      if (base === 0x33b8) { f.raw.field33a4 = 7; return source; }
      if (base === 0x33a0) { f.raw.field33a4 = 8; return destination; }
      return original.call(f.world, actor, base);
    };
    f.api.unloadDownloadedScripts();
    equal(destination, source);
    equal(calls(f.events).find(e => e[1] === "copyScriptActions"),
      ["call", "copyScriptActions", destination, source, 1]);
  });
  await test("unload: null storage remains null when zero counts make native memory access empty", () => {
    const f = fixture({ field3080: null, field33bc: 0 });
    f.world.getScriptStoragePointer = () => null;
    f.api.unloadDownloadedScripts();
    equal(calls(f.events).find(e => e[1] === "zeroScriptWords"), ["call", "zeroScriptWords", null, 0]);
    equal(calls(f.events).find(e => e[1] === "copyScriptActions"), ["call", "copyScriptActions", null, null, 0]);
    equal(f.raw.field33b0, 0);
  });
  for (const resource of [0, null]) {
    await test(`unload: null Ballz ${resource} skips download and both frame reads`, () => {
      const f = fixture({ field3080: resource });
      delete f.world.destroyDownloadedFrameData;
      delete f.world.resolveFrameData;
      delete f.raw.field3084;
      delete f.raw.field31b8;
      f.api.unloadDownloadedScripts();
      assert(!f.events.some(e => e[0] === "read" && ["field3084", "field31b8"].includes(e[1])));
    });
  }
  for (const pointer of [null, 0]) {
    await test(`unload: null field17c ${pointer} skips destructor but repairs both frames`, () => {
      const f = fixture({ field3080: { field17c: pointer } });
      delete f.world.destroyDownloadedFrameData;
      f.world.resolveFrameData = () => null;
      f.api.unloadDownloadedScripts();
      equal([f.raw.field3084, f.raw.field31b8], [0, 0]);
      equal(f.raw.field3080.field17c, pointer);
    });
  }
  for (const currentFound of [false, true]) {
    for (const referenceFound of [false, true]) {
      await test(`unload: frame repair current=${currentFound}, reference=${referenceFound}`, () => {
        const f = fixture();
        f.world.resolveFrameData = (actor, resource, frame, flag) => {
          equal(resource.field17c, 0);
          equal(flag, false);
          return (frame === 4 ? currentFound : referenceFound) ? "base" : null;
        };
        f.api.unloadDownloadedScripts();
        const current = currentFound ? 4 : 0;
        equal([f.raw.field3084, f.raw.field31b8], [current, referenceFound ? 5 : current]);
      });
    }
  }
  await test("unload: destruction clears captured Ballz; repairs reread receivers and current fallback", () => {
    const f = fixture();
    const first = f.raw.field3080, second = { field17c: "new" }, third = { field17c: 0 };
    f.world.destroyDownloadedFrameData = (actor, key, flag) => {
      equal([key, flag], ["download", 1]);
      f.raw.field3080 = second;
      first.field17c = "callback";
      f.raw.field3084 = 44;
    };
    const seen = [];
    f.world.resolveFrameData = (actor, resource, frame) => {
      equal(first.field17c, 0);
      seen.push([resource, frame]);
      if (seen.length === 1) {
        f.raw.field3080 = third;
        f.raw.field31b8 = 55;
        return null;
      }
      f.raw.field3084 = 77;
      return null;
    };
    f.api.unloadDownloadedScripts();
    equal(seen, [[second, 44], [third, 55]]);
    equal(second.field17c, "new");
    equal([f.raw.field3084, f.raw.field31b8], [77, 77]);
  });
  await test("unload: frame resolver failure preserves completed destruction and first frame repair", () => {
    const f = fixture();
    let n = 0;
    f.world.resolveFrameData = () => {
      if (++n === 1) return null;
      throw new Error("second repair failed");
    };
    throws(() => f.api.unloadDownloadedScripts(), "second repair failed");
    equal(f.raw.field3080.field17c, 0);
    equal([f.raw.field3084, f.raw.field31b8], [0, 5]);
  });
  await test("unload: copy failure leaves previous scalar/vector mutations, skips special clear/delete", () => {
    const f = fixture();
    f.world.copyScriptActions = () => {
      f.actor.stackReset.normalActions[0] = { partial: true };
      throw new Error("copy failed");
    };
    throws(() => f.api.unloadDownloadedScripts(), "copy failed");
    equal(f.raw.field33a4, 2);
    equal(f.raw.field33b0, 1);
    equal(f.raw.field33f0, 0);
    equal(f.raw.field3022, 0);
    equal(f.actor.stackReset.normalActions[0], { partial: true });
    equal(f.raw.field3080.field17c, "download");
  });
  await test("unload: repeat calls repeat vectors and repair but do not destroy null pointer", () => {
    const f = fixture();
    f.api.unloadDownloadedScripts();
    f.api.unloadDownloadedScripts();
    equal(calls(f.events).filter(e => e[1] === "destroyDownloadedFrameData").length, 1);
    equal(calls(f.events).filter(e => e[1] === "resizeScriptWordVector").length, 4);
    equal(calls(f.events).filter(e => e[1] === "resolveFrameData").length, 4);
  });
  for (const missing of ["resizeScriptWordVector", "getScriptStoragePointer", "zeroScriptWords",
    "clearScriptWordVector", "resizeScriptActionVector", "copyScriptActions", "clearScriptVectorLength",
    "destroyDownloadedFrameData", "resolveFrameData"]) {
    await test(`unload: reached missing ${missing} fails explicitly with earlier stores retained`, () => {
      const f = fixture();
      delete f.world[missing];
      throws(() => f.api.unloadDownloadedScripts(), missing);
      equal([f.raw.flag3389, f.raw.field338c, f.raw.field3394], [0, 0, 0]);
      if (missing === "resolveFrameData") equal(f.raw.field3080.field17c, 0);
      else equal(f.raw.field3080.field17c, "download");
      equal(f.raw.field3030, 0);
    });
  }
  await test("unload: destructor throws after mutation; no finally clear or frame repair", () => {
    const f = fixture();
    f.world.destroyDownloadedFrameData = (actor, key) => {
      f.raw.field3080.field17c = "partially-destroyed";
      throw new Error("destructor failed");
    };
    throws(() => f.api.unloadDownloadedScripts(), "destructor failed");
    equal(f.raw.field3080.field17c, "partially-destroyed");
    equal(f.raw.field33b0, 0);
    equal([f.raw.field3084, f.raw.field31b8], [4, 5]);
    assert(!calls(f.events).some(e => e[1] === "resolveFrameData"));
  });
  await test("unload: post-destructor null replacement is invalid receiver, not a skipped repair", () => {
    const f = fixture();
    const captured = f.raw.field3080;
    f.world.destroyDownloadedFrameData = () => { f.raw.field3080 = null; };
    throws(() => f.api.unloadDownloadedScripts(), "field3080 Ballz");
    equal(captured.field17c, 0);
    equal(f.raw.field3084, 4);
  });
  for (const value of [undefined, null, 0, [], false]) {
    await test(`residency: missing/non-object Ballz ${String(value)} never means eligible`, () => {
      const f = fixture({ field3080: value });
      throws(() => f.api.completeActionResidency(), "field3080 Ballz");
      equal(f.raw.flag3388, 0);
      equal(writes(f.events), []);
    });
  }
  for (const value of [undefined, "", {}, false, 1]) {
    await test(`residency: invalid native node token ${String(value)} rejected`, () => {
      const f = fixture({ field3080: { field17c: value } });
      throws(() => f.api.completeActionResidency(), "field17c");
      const g = fixture();
      g.world.resolveFrameData = () => value;
      throws(() => g.api.completeActionResidency(), "resolved frame node");
    });
  }
  await test("residency: invalid reached scalar/record observations fail without inferred defaults", () => {
    for (const [key, value] of [["field3030", undefined], ["field339c", null],
      ["field33a4", NaN], ["field3084", undefined], ["field31b8", 1.5], ["flag3388", 256],
      ["field2d64", undefined]]) {
      const f = fixture({ flag3388: 1, [key]: value });
      throws(() => f.api.completeActionResidency(), key);
      equal(writes(f.events), []);
    }
    for (const value of [undefined, 32768, -32769, 1.5]) {
      const f = fixture();
      f.actor.stackReset.normalActions[0].field1a = value;
      throws(() => f.api.completeActionResidency(), "field1a");
    }
    for (const key of ["field90", "field98"]) {
      const f = fixture({ flag3388: 1 });
      delete f.actor.stackReset.stacks.main[key];
      throws(() => f.api.completeActionResidency(), `stack.${key}`);
    }
  });
  await test("unload: invalid bound preserves prior stores but stops before field3022 write", () => {
    const f = fixture({ field339c: undefined });
    throws(() => f.api.unloadDownloadedScripts(), "field339c");
    equal(f.raw.field33f0, 0);
    equal(f.raw.field3022, 6);
  });
  await test("unload: invalid storage cannot be substituted with an empty allocation", () => {
    for (const value of [undefined, 0, {}, false]) {
      const f = fixture();
      f.world.getScriptStoragePointer = () => value;
      throws(() => f.api.unloadDownloadedScripts(), "storage array or null");
      equal(f.raw.field33f0, 7);
    }
  });
  await test("residency: synchronous hooks reject thenables without rollback", () => {
    const f = fixture();
    f.world.resolveFrameData = () => ({ then() {} });
    throws(() => f.api.completeActionResidency(), "synchronous resolveFrameData");
    equal(f.raw.flag3388, 0);
    const g = fixture();
    g.world.destroyDownloadedFrameData = () => ({ then() {} });
    throws(() => g.api.unloadDownloadedScripts(), "synchronous destroyDownloadedFrameData");
    equal(g.raw.field3080.field17c, "download");
    equal(g.raw.field33f0, 0);
  });
}
