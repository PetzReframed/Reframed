import { createNativeSoundPlayback } from "/petz/native-sound-playback.js";
import { createNativeSoundNames, NativeSoundNameError } from "/petz/native-sound-names.js";
import { createNativeSoundCache } from "/petz/native-sound-cache.js";

export default async function(test, equal, assert) {
  const ZERO = [0, 0, 0, 0, 0], MISS = [4, -3, 0x12345600, -8, 7];
  const HIT = [9, 8, -2147483647, -2, 6];
  const throws = (work, text) => {
    let caught;
    try { work(); } catch (error) { caught = error; }
    assert(caught instanceof Error && caught.message.includes(text), `Expected ${text}: ${caught?.message}`);
    return caught;
  };
  const poison = () => new Proxy({}, { get() { throw new Error("unreached"); } });
  function fixture() {
    const memory = { field8: 123 }, mixer = {}, name = { value: "Sounds\\Bark.wav" }, data = {};
    const actor = { execution: {
      flag18: 1, field24: memory, field28: mixer, field8: 90, fieldc: 100, field10: -2, flag14: 2,
    } };
    const shl = { flag2b: 0, flag2e: 0, flag3ec: 1, flag3ee: 0, flag28: 1, field274: 0 };
    const ssv = { flag8: 1 }, events = [], conversions = [], result = Array(5).fill(777);
    const world = {
      getSoundShlGlobals(a) { assert(a === actor); events.push("shl"); return shl; },
      getSoundSSvGlobals(a) { assert(a === actor); events.push("ssv"); return ssv; },
      getSoundName(a, id) { assert(a === actor); equal(id, 17); events.push("name"); return name; },
      playCachedSound(a, m, n, fx, owner) {
        assert(a === actor && m === mixer && n === name);
        equal(owner, -12); events.push("cached"); conversions.push(fx); return [...HIT];
      },
      isSoundHandleValid(a, handle) {
        assert(a === actor); events.push("valid"); return !!(handle[2] & 255);
      },
      loadSoundFile(a, m, n, mode, kind, flag) {
        assert(a === actor && m === memory && n === name);
        equal([mode, kind, flag], ["rb", 4, false]); events.push("load"); return 0;
      },
      lockSoundMemory(a, m, first, second) {
        assert(a === actor && m === memory); equal([first, second], [false, false]);
        events.push("lock"); return data;
      },
      cacheAndPlaySound(a, m, n, d, size, fx, owner) {
        assert(a === actor && m === mixer && n === name && d === data);
        equal([size, owner], [123, -12]); conversions.push(fx); events.push("cold"); return [...HIT];
      },
      unlockSoundMemory(a, m) { assert(a === actor && m === memory); events.push("unlock"); },
      reportSoundPlaybackError(a, code, detail) {
        assert(a === actor && detail.name === name); events.push([code, detail]);
      },
    };
    const api = createNativeSoundPlayback(actor, world);
    const run = () => api.play(result, 17, actor.execution, -12);
    const miss = () => {
      world.playCachedSound = (a, m, n, fx, owner) => {
        assert(a === actor && m === mixer && n === name); equal(owner, -12);
        conversions.push(fx); events.push("cached"); return [...MISS];
      };
    };
    return { actor, memory, mixer, name, data, shl, ssv, events, conversions, result, world, api, run, miss };
  }
  const tail = f => f.events.filter(event => event !== "shl" && event !== "ssv");
  const observeReads = (target, events) => new Proxy(target, {
    get(object, key) { events.push(key); return object[key]; },
  });

  await test("sound playback: lazy construction and disabled output is five real zero DWORDs", () => {
    createNativeSoundPlayback(poison(), poison());
    const actor = { execution: { flag18: 0 } }, result = [1, 2, 3, 4, 5, 6];
    const returned = createNativeSoundPlayback(actor, poison()).play(result, poison(), poison(), poison());
    assert(returned === result); equal(result, [...ZERO, 6]);
  });
  await test("sound playback: normal global gate rereads and cache-hit ordering", () => {
    const f = fixture();
    assert(f.run() === f.result);
    equal(f.events, [...Array(8).fill("shl"), "name", "cached", "valid"]);
    equal(f.result, HIT);
    equal(f.conversions[0], { field0: -1000, field4: 10000, field8: -20, flagc: 1 });
  });
  await test("sound playback: SSv selection uses two fresh calls and skips ordinary flags", () => {
    const f = fixture(); f.shl.flag2b = 1;
    delete f.shl.flag2e; delete f.shl.flag3ec;
    f.run();
    equal(f.events, ["shl", "shl", "ssv", "ssv", "shl", "shl", "name", "cached", "valid"]);
  });
  await test("sound playback: disabled SSv byte prevents later globals, name and FX reads", () => {
    const f = fixture(); f.shl.flag2b = 255; f.ssv.flag8 = false;
    f.actor.execution.field24 = poison(); f.actor.execution.field28 = poison();
    equal(f.api.play(f.result, undefined, poison(), undefined), ZERO);
    equal(f.events, ["shl", "shl", "ssv", "ssv"]);
  });
  await test("sound playback: missing SSv falls through instead of disabling", () => {
    const f = fixture(); f.shl.flag2b = 1;
    f.world.getSoundSSvGlobals = () => { f.events.push("ssv"); return null; };
    f.run();
    equal(f.events, ["shl", "shl", "ssv", "shl", "shl", "name", "cached", "valid"]);
  });
  await test("sound playback: flag2e bypasses all remaining gates", () => {
    const f = fixture(); f.shl = { flag2b: 0, flag2e: 17 };
    f.world.getSoundShlGlobals = () => { f.events.push("shl"); return f.shl; };
    f.run();
    equal(f.events, ["shl", "shl", "shl", "shl", "name", "cached", "valid"]);
  });
  await test("sound playback: flag3ec disabled stops after six Shl calls", () => {
    const f = fixture(); f.shl.flag3ec = 0;
    f.api.play(f.result, undefined, poison());
    equal(f.result, ZERO); equal(f.events, Array(6).fill("shl"));
  });
  await test("sound playback: null Shl at every presence check stops only at final gate", () => {
    const f = fixture();
    f.world.getSoundShlGlobals = () => { f.events.push("shl"); return null; };
    f.run(); equal(f.result, ZERO); equal(f.events, Array(4).fill("shl"));
  });
  await test("sound playback: foreground gate exact short circuits and field274 comparison", () => {
    for (const [active, mode, count, plays] of [[0, undefined, 9, false],
      [1, 5, 10, false], [1, 4, 10, true], [1, -1, 10, true]]) {
      const f = fixture(); Object.assign(f.shl, { flag3ee: 1, flag28: active, field274: mode });
      f.run();
      equal(f.events.filter(e => e === "shl").length, count);
      equal(f.result, plays ? HIT : ZERO);
    }
  });
  await test("sound playback: global presence return is not the later dereferenced record", () => {
    const f = fixture(), sequence = [{}, { flag2b: 0 }, {}, { flag2e: 0 },
      {}, { flag3ec: 1 }, {}, { flag3ee: 1 }, { flag28: 1 }, { field274: 4 }];
    f.world.getSoundShlGlobals = () => { f.events.push("shl"); return sequence.shift(); };
    f.run(); equal(sequence.length, 0); equal(f.result, HIT);
  });
  await test("sound playback: null second globals access fails rather than reusing first", () => {
    for (const source of ["shl", "ssv"]) {
      const f = fixture(); let count = 0;
      if (source === "shl") f.world.getSoundShlGlobals = () => count++ ? null : {};
      else {
        f.shl.flag2b = 1;
        f.world.getSoundSSvGlobals = () => count++ ? null : {};
      }
      throws(f.run, "requires native globals"); equal(f.result, Array(5).fill(777));
    }
  });
  await test("sound playback: diagnostic pitch and volume reads precede pointer checks", () => {
    const f = fixture(), reads = [];
    const raw = f.actor.execution;
    f.actor.execution = observeReads(raw, reads);
    f.run();
    equal(reads, ["flag18", "fieldc", "field8", "field28", "field24",
      "flag14", "field10", "fieldc", "field8"]);
  });
  await test("sound playback: name callback mutates original FX before first diagnostic reads", () => {
    const f = fixture(), original = f.actor.execution;
    f.world.getSoundName = () => {
      Object.assign(original, { field8: 101, fieldc: -100, field10: 17, flag14: 0 });
      f.actor.execution = poison(); return f.name;
    };
    f.api.play(f.result, 17, original, -12);
    equal(f.conversions[0], { field0: 100, field4: -10000, field8: 170, flagc: 0 });
    equal(f.result, HIT);
  });
  await test("sound playback: raw this and separate FX pointer remain independently stable", () => {
    const f = fixture(), fx = { field8: 72, fieldc: 10, field10: 2, flag14: false };
    f.api.play(f.result, 17, fx, -12);
    equal(f.conversions[0], { field0: -2800, field4: 10, field8: 20, flagc: 0 });
  });
  await test("sound playback: every FX integer operation wraps before signed truncating division", () => {
    const values = [-2147483648, -2147483647, -1291, -100, -1, 0, 1, 1291, 65535, 2147483647];
    for (const v of values) {
      const f = fixture();
      Object.assign(f.actor.execution, { field8: v, fieldc: v, field10: v });
      f.run();
      const wrap = value => BigInt.asIntN(32, value);
      const b = BigInt(v);
      equal(f.conversions[0], { field0: Number(wrap(wrap(b - 100n) * 100n)),
        field4: Number(wrap(wrap(b * b) * b) / 100n),
        field8: Number(wrap(b * 10n)), flagc: 1 });
      assert(!Object.is(f.conversions[0].field4, -0));
    }
  });
  await test("sound playback: unsigned sound ID is forwarded without a signed coercion", () => {
    const f = fixture(); let seen;
    f.world.getSoundName = (_, id) => { seen = id; return f.name; };
    f.api.play(f.result, 4294967295, f.actor.execution, -12);
    equal(seen, 4294967295);
    throws(() => f.api.play(f.result, -1, f.actor.execution, -12), "unsigned DWORD soundId");
  });
  await test("sound playback: cached handle is copied before validity and output is a second copy", () => {
    const f = fixture(), returned = [...HIT]; let local;
    f.world.playCachedSound = () => returned;
    f.world.isSoundHandleValid = (_, handle) => {
      local = handle; assert(handle !== returned && handle !== f.result);
      returned[0] = 222; handle[1] = 55; return 255;
    };
    f.run(); equal(f.result, [9, 55, HIT[2], -2, 6]);
    local[3] = 42; equal(f.result[3], -2);
  });
  await test("sound playback: result aliases backend handle without losing copy isolation", () => {
    const f = fixture(); f.result.splice(0, 5, ...HIT);
    f.world.playCachedSound = () => f.result;
    f.world.isSoundHandleValid = (_, local) => { f.result[4] = 1000; local[0] = -9; return true; };
    f.run(); equal(f.result, [-9, 8, HIT[2], -2, 6]);
  });
  await test("sound playback: miss loads rb mode then locks, caches, copies, unlocks and returns", () => {
    const f = fixture(); f.miss(); f.run();
    equal(tail(f), ["name", "cached", "valid", "load", "lock", "cold", "unlock"]);
    equal(f.result, HIT); assert(f.conversions[0] === f.conversions[1]);
  });
  await test("sound playback: rebuilt cold FX rereads flag, pan, pitch, volume after load", () => {
    const f = fixture(), reads = []; f.miss();
    f.world.loadSoundFile = () => {
      Object.assign(f.actor.execution, { field8: -7, fieldc: 31, field10: 9, flag14: 0 });
      reads.length = 0; return 0;
    };
    f.actor.execution = observeReads(f.actor.execution, reads);
    f.run();
    equal(reads, ["flag14", "field10", "fieldc", "field8", "field24", "field28", "field24"]);
    assert(f.conversions[0] === f.conversions[1]);
    equal(f.conversions[1], { field0: -10700, field4: 297, field8: 90, flagc: 0 });
  });
  await test("sound playback: shared mutable name identity survives cached, load and lock changes", () => {
    const f = fixture(); f.miss();
    const originalCached = f.world.playCachedSound;
    f.world.playCachedSound = (...args) => {
      const result = originalCached(...args); f.name.value = "load.wav"; return result;
    };
    f.world.loadSoundFile = (_, memory, name) => {
      assert(name === f.name); equal(name.value, "load.wav"); name.value = "lock.wav"; return 0;
    };
    f.world.lockSoundMemory = () => { f.name.value = "cold.wav"; return f.data; };
    f.world.cacheAndPlaySound = (_, mixer, name) => {
      assert(name === f.name); equal(name.value, "cold.wav"); return [...HIT];
    };
    f.run(); equal(f.result, HIT);
  });
  await test("sound playback: memory rereads at load, lock and unlock, mixer rereads after lock", () => {
    const f = fixture(), first = {}, second = { field8: 400 }, third = {}, nextMixer = {};
    f.world.playCachedSound = (_, mixer) => {
      assert(mixer === f.mixer); f.actor.execution.field24 = first; return [...MISS];
    };
    f.world.loadSoundFile = (_, memory) => {
      assert(memory === first); f.actor.execution.field24 = second; return 0;
    };
    f.world.lockSoundMemory = (_, memory) => {
      assert(memory === second); second.field8 = 999;
      f.actor.execution.field24 = third; f.actor.execution.field28 = nextMixer; return null;
    };
    f.world.cacheAndPlaySound = (_, mixer, name, data, size) => {
      assert(mixer === nextMixer); equal(data, null); equal(size, 400); return [...HIT];
    };
    f.world.unlockSoundMemory = (_, memory) => { assert(memory === third); };
    f.run(); equal(f.result, HIT);
  });
  await test("sound playback: initial mixer is captured before first FX conversion", () => {
    const f = fixture();
    Object.defineProperty(f.actor.execution, "flag14", {
      get() { f.actor.execution.field28 = poison(); return 1; },
    });
    f.run(); equal(f.result, HIT);
  });
  await test("sound playback: unlock occurs after internal copy but before caller copy", () => {
    const f = fixture(), cold = [...HIT]; f.miss();
    f.world.cacheAndPlaySound = () => cold;
    f.world.unlockSoundMemory = () => {
      equal(f.result, Array(5).fill(777)); cold.fill(99);
    };
    f.run(); equal(f.result, HIT);
  });
  await test("sound playback: cold return is never validity checked a second time", () => {
    const f = fixture(); f.miss();
    f.world.cacheAndPlaySound = () => [-1, -2, -256, -4, -5];
    f.run(); equal(f.result, [-1, -2, -256, -4, -5]);
    equal(f.events.filter(e => e === "valid").length, 1);
  });
  await test("sound playback: file errors 6,14 and unknown report typed failure then clear one byte", () => {
    for (const error of [6, 14, 1, -1, -2147483648, 2147483647]) {
      const f = fixture(), miss = [-1, -2, -1430532899, -4, -5];
      f.world.playCachedSound = () => [...miss];
      f.world.isSoundHandleValid = () => false;
      f.world.loadSoundFile = () => { f.name.value = "missing.wav\0ignored"; return error; };
      f.run();
      equal(f.result, [miss[0], miss[1], miss[2] & ~255, miss[3], miss[4]]);
      const report = f.events.find(Array.isArray);
      equal(report[0], error === 6 || error === 14 ? "sound-file-not-found" : "unknown-sound-file-error");
      equal(report[1].filename, "missing.wav"); equal(report[1].error, error);
      equal(report[1].line, error === 6 || error === 14 ? 0xf7 : 0xf9);
      assert(!f.events.includes("lock") && !f.events.includes("unlock"));
    }
  });
  await test("sound playback: null mixer or memory report native failure after diagnostic reads", () => {
    for (const field of ["field28", "field24"]) {
      const f = fixture(); f.actor.execution[field] = null;
      if (field === "field28") delete f.actor.execution.field24;
      f.run(); equal(f.result, ZERO);
      equal(tail(f)[0], "name");
      const report = f.events.find(Array.isArray);
      equal(report[0], "null-pointers"); equal(report[1].line, 0xeb); equal(report[1].soundId, 17);
      assert(!f.events.includes("cached"));
    }
  });
  await test("sound playback: native failure requires explicit reporting, no fabricated success", () => {
    const f = fixture(); f.miss(); f.world.loadSoundFile = () => 6;
    delete f.world.reportSoundPlaybackError;
    throws(f.run, "requires reportSoundPlaybackError");
    equal(f.result, Array(5).fill(777));
  });
  await test("sound playback: missing FX diagnostic argument fails before null pointer reporting", () => {
    const f = fixture(); f.actor.execution.field28 = null; delete f.actor.execution.fieldc;
    throws(f.run, "FX.fieldc");
    assert(!f.events.some(Array.isArray)); equal(tail(f), ["name"]);
  });
  await test("sound playback: callback exceptions preserve observed effects without synthetic cleanup", () => {
    for (const stage of ["getSoundName", "playCachedSound", "isSoundHandleValid", "loadSoundFile",
      "lockSoundMemory", "cacheAndPlaySound", "unlockSoundMemory"]) {
      const f = fixture(); f.miss();
      f.world[stage] = () => { f.events.push(stage); throw new Error(`failed ${stage}`); };
      throws(f.run, `failed ${stage}`); equal(f.result, Array(5).fill(777));
      assert(!f.events.includes("unlock")); assert(!f.events.some(Array.isArray));
    }
  });
  await test("sound playback: invalid cold handle fails while locked without finally unlock", () => {
    const f = fixture(); f.miss(); f.world.cacheAndPlaySound = () => [1, 2, 3, 4];
    throws(f.run, "signed DWORD handle[4]");
    assert(f.events.includes("lock")); assert(!f.events.includes("unlock"));
    equal(f.result, Array(5).fill(777));
  });
  await test("sound playback: missing callbacks and asynchronous results fail only when reached", () => {
    for (const stage of ["getSoundShlGlobals", "getSoundName", "playCachedSound",
      "isSoundHandleValid", "loadSoundFile", "lockSoundMemory", "cacheAndPlaySound", "unlockSoundMemory"]) {
      for (const asyncResult of [false, true]) {
        const f = fixture(); f.miss();
        if (asyncResult) f.world[stage] = () => Promise.resolve(0);
        else delete f.world[stage];
        throws(f.run, asyncResult ? `synchronous ${stage}` : `requires ${stage}`);
        equal(f.result, Array(5).fill(777));
      }
    }
  });
  await test("sound playback: missing raw fields do not manufacture globals, FX or memory", () => {
    for (const field of ["flag18", "field24", "field28", "field8", "fieldc", "field10", "flag14"]) {
      const f = fixture(); delete f.actor.execution[field];
      throws(f.run, field); equal(f.result, Array(5).fill(777));
    }
    for (const field of ["flag2b", "flag2e", "flag3ec", "flag3ee"]) {
      const f = fixture(); delete f.shl[field]; throws(f.run, field);
    }
    const f = fixture(); f.miss(); delete f.memory.field8;
    throws(f.run, "memory.field8"); assert(!f.events.includes("lock"));
  });
  await test("sound playback: validity and load results require explicit native widths", () => {
    for (const bad of [undefined, null, -1, 256, 1.5, "1"]) {
      const f = fixture(); f.world.isSoundHandleValid = () => bad;
      throws(f.run, "sound handle validity");
    }
    for (const bad of [undefined, null, true, 2147483648, -2147483649, 0.5, "0"]) {
      const f = fixture(); f.miss(); f.world.loadSoundFile = () => bad;
      throws(f.run, "signed DWORD file error"); assert(!f.events.includes("lock"));
    }
  });
  await test("sound playback: output validation occurs at final forward copy with partial writes", () => {
    const f = fixture(), short = [777, 777];
    throws(() => f.api.play(short, 17, f.actor.execution, -12), "result[2] outside physical capacity");
    equal(short, HIT.slice(0, 2)); equal(tail(f), ["name", "cached", "valid"]);
    f.actor.execution.flag18 = 0;
    throws(() => f.api.play(null, undefined, poison()), "requires result array");
  });
  await test("sound playback: name value is not copied or dereferenced on a successful cache hit", () => {
    const f = fixture();
    Object.defineProperty(f.name, "value", { get() { throw new Error("unreached name read"); } });
    f.run(); equal(f.result, HIT);
  });
  await test("sound playback: failure reporting throw leaves output unchanged and no lock", () => {
    const f = fixture(); f.miss(); f.world.loadSoundFile = () => 14;
    f.world.reportSoundPlaybackError = () => { throw new Error("report failed"); };
    throws(f.run, "report failed"); equal(f.result, Array(5).fill(777));
    assert(!f.events.includes("lock"));
  });
  await test("sound playback: typed sound-name Exceptf is caught before diagnostic FX reads", () => {
    const f = fixture(), error = new NativeSoundNameError("native name failure");
    f.world.getSoundName = () => { f.events.push("name"); throw error; };
    f.world.reportSoundPlaybackError = (a, code, detail) => {
      assert(a === f.actor); equal(code, "sound-name-error"); equal(detail, { message: error.message });
      f.events.push("report"); equal(f.result, Array(5).fill(777));
    };
    assert(f.api.play(f.result, 17, poison(), -12) === f.result);
    equal(f.result, ZERO); equal(tail(f), ["name", "report"]);
  });
  await test("sound playback: ordinary name errors with identical message or name still propagate", () => {
    for (const spoofName of [false, true]) {
      const f = fixture(), error = new Error("Native sound names Sound list not initialized?!.");
      if (spoofName) error.name = "NativeSoundNameError";
      f.world.getSoundName = () => { throw error; };
      assert(throws(f.run, error.message) === error);
      equal(f.result, Array(5).fill(777)); assert(!f.events.some(Array.isArray));
    }
  });
  await test("sound playback: typed name reporting remains mandatory and reporting errors propagate", () => {
    for (const reportingThrows of [false, true]) {
      const f = fixture();
      f.world.getSoundName = () => { throw new NativeSoundNameError("bad name"); };
      if (reportingThrows) {
        f.world.reportSoundPlaybackError = () => { throw new NativeSoundNameError("report failed"); };
      } else delete f.world.reportSoundPlaybackError;
      throws(f.run, reportingThrows ? "report failed" : "requires reportSoundPlaybackError");
      equal(f.result, Array(5).fill(777)); assert(!f.events.includes("lock"));
    }
  });
  await test("sound playback: native catch starts after globals and preserves partial handle on later Exceptf", () => {
    const f = fixture(), error = new NativeSoundNameError("native name failure");
    f.world.getSoundShlGlobals = () => { throw error; };
    assert(throws(f.run, error.message) === error);
    equal(f.result, Array(5).fill(777)); assert(!f.events.some(Array.isArray));
    const cold = fixture(), partial = [-1, -2, -1430532899, -4, -5];
    cold.world.playCachedSound = () => [...partial];
    cold.world.isSoundHandleValid = () => false;
    cold.world.cacheAndPlaySound = () => { throw error; };
    cold.world.reportSoundPlaybackError = (_, code, detail) => {
      equal(code, "sound-name-error"); equal(detail, { message: error.message });
    };
    cold.run(); equal(cold.result, [-1, -2, partial[2] & ~255, -4, -5]);
    assert(cold.events.includes("lock")); assert(!cold.events.includes("unlock"));
  });
  await test("sound playback: all three real GetSoundName Exceptf branches integrate with native catch", () => {
    for (const branch of ["missing-list", "range", "empty-line"]) {
      const f = fixture(), list = {}, messages = {
        "missing-list": "Sound list not initialized?!",
        range: "Bad sound number?!",
        "empty-line": "szBuffer is zero length",
      };
      Object.assign(f.actor.execution, { field20: branch === "missing-list" ? null : list,
        field1c: branch === "range" ? 17 : 18 });
      f.world.rewindSoundList = () => { f.events.push("rewind-list"); };
      f.world.lockSoundList = () => { f.events.push("lock-list"); };
      f.world.readSoundListLine = (_, memory, buffer) => {
        assert(memory === list); buffer.value = ""; f.events.push("read-list");
      };
      f.world.unlockSoundList = () => { f.events.push("unlock-list"); };
      const names = createNativeSoundNames(f.actor, f.world);
      f.world.getSoundName = (_, id) => names.getSoundName(id);
      f.world.reportSoundPlaybackError = (_, code, detail) => {
        equal(code, "sound-name-error"); assert(detail.message.includes(messages[branch]));
        f.events.push("report");
      };
      f.run(); equal(f.result, ZERO); assert(f.events.includes("report"));
      assert(!f.events.includes("unlock-list") && !f.events.includes("cached"));
      equal(f.events.filter(event => event === "read-list").length, branch === "empty-line" ? 19 : 0);
    }
  });
  await test("sound playback: GetSoundName projection validation is not a native Exceptf", () => {
    const f = fixture(), names = createNativeSoundNames(f.actor, f.world);
    f.actor.execution.field20 = {};
    f.world.getSoundName = (_, id) => names.getSoundName(id);
    const error = throws(f.run, "requires unsigned field1c");
    assert(!(error instanceof NativeSoundNameError));
    equal(f.result, Array(5).fill(777)); assert(!f.events.some(Array.isArray));
  });
  await test("sound playback: SETNE canonicalizes every loop input to integer byte zero or one", () => {
    for (const input of [false, true, ...Array.from({ length: 256 }, (_, i) => i)]) {
      const f = fixture(); f.actor.execution.flag14 = input;
      f.run();
      const loop = f.conversions[0].flagc;
      equal(loop, Number(input !== 0 && input !== false));
      assert(typeof loop === "number" && Number.isInteger(loop));
    }
  });
  await test("sound playback: converted loop byte interoperates directly with native sound cache", () => {
    for (const input of [0, 1, 128, 255]) {
      const f = fixture(), slot = {
        field0: f.name.value, field120: {}, field124: -1000, field128: 10000,
        field12c: -20, field134: 1, handle: [0, 8, HIT[2], -12, 6], field14c: 0, flag150: 1,
      };
      const cache = createNativeSoundCache(f.actor, f.world);
      Object.assign(f.world, {
        getSoundCache: () => ({ count: 1, slots: [slot] }),
        enterSoundCache: () => f.events.push("enter-cache"),
        leaveSoundCache: () => f.events.push("leave-cache"),
        playSoundBuffer(a, buffer, first, second, loop) {
          assert(a === f.actor && buffer === slot.field120);
          equal([first, second, loop], [0, 0, Number(input !== 0)]);
          assert(typeof loop === "number"); f.events.push("buffer-play"); return 0;
        },
        playCachedSound: (_, mixer, name, fx, owner) => cache.playCachedSound(mixer, name, fx, owner),
        isSoundHandleValid: (_, handle) => cache.isValid(handle),
      });
      f.actor.execution.flag14 = input;
      f.run(); equal(f.result, slot.handle);
      equal(tail(f), ["name", "enter-cache", "buffer-play", "leave-cache"]);
    }
  });
}
