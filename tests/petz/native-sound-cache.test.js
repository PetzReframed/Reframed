import { createNativeSoundCache } from "/petz/native-sound-cache.js";

export default async function(test, equal, assert) {
  const empty = [0, 0, 0, 0, 0];
  function fixture() {
    const actor = {};
    const mixer = {};
    const name = { value: "Bark" };
    const fx = { field0: -100, field4: 22050, field8: -400, flagc: 255 };
    const slot = (id, fields = {}) => ({
      field0: "Bark", field120: {}, field124: -100, field128: 22050,
      field12c: -400, field134: 7, handle: [id, -33, -1985229313, -7, -99],
      field14c: 0, flag150: 211, ...fields,
    });
    const cache = { count: 1, slots: [slot(0)] };
    const events = [];
    const world = {
      enterSoundCache(a) { assert(a === actor); events.push("enter"); },
      getSoundCache(a) { assert(a === actor); events.push("cache"); return cache; },
      leaveSoundCache(a) { assert(a === actor); events.push("leave"); },
      playSoundBuffer(a, buffer, reserved1, reserved2, loop) {
        assert(a === actor);
        assert(buffer === cache.slots[0].field120);
        equal([reserved1, reserved2, loop], [0, 0, 255]);
        events.push("play");
        return 0;
      },
      reportSoundError(a, result) { assert(a === actor); events.push(["error", result]); },
    };
    const api = createNativeSoundCache(actor, world);
    return { actor, mixer, name, fx, slot, cache, events, world, api,
      play: () => api.playCachedSound(mixer, name, fx, -7) };
  }
  function throws(work, text) {
    let error;
    try { work(); } catch (caught) { error = caught; }
    assert(error && error.message.includes(text), `Expected ${text}, got ${error?.message}`);
  }
  await test("cached sound: null name skips every observation; zero count skips FX", () => {
    equal(createNativeSoundCache(null, {}).playCachedSound(null, null, null, undefined), empty);
    const f = fixture();
    f.cache.count = 0;
    equal(f.api.playCachedSound(null, {}, null, undefined), empty);
    equal(f.events, ["enter", "cache", "leave"]);
  });
  await test("cached sound: copies actual five DWORDs without manufacturing validity", () => {
    const f = fixture();
    const result = f.play();
    equal(result, f.cache.slots[0].handle);
    assert(result !== f.cache.slots[0].handle);
    equal(f.events, ["enter", "cache", "play", "leave"]);
    equal(f.cache.slots[0].field134, 0);
    equal(f.cache.slots[0].flag150, 0);
    f.cache.slots[0].handle[2] = -1985229568;
    equal(f.play()[2], -1985229568);
  });
  for (const [field, mismatch] of [
    ["field124", 10], ["field128", 10], ["field12c", 10],
    ["field14c", -2147483648], ["field0", "bark"],
  ]) {
    await test(`cached sound: ${field} mismatch does not play or age`, () => {
      const f = fixture();
      f.cache.slots[0][field] = mismatch;
      equal(f.play(), empty);
      equal(f.events, ["enter", "cache", "leave"]);
      equal(f.cache.slots[0].field134, 7);
      equal(f.cache.slots[0].flag150, 211);
    });
  }
  await test("cached sound: owner mismatch short-circuits absent FX/name fields", () => {
    const f = fixture();
    f.cache.slots[0].handle[3] = 7;
    equal(f.api.playCachedSound(null, {}, null, -7), empty);
    equal(f.events, ["enter", "cache", "leave"]);
  });
  await test("cached sound: C strings are case-sensitive bytes, not JS string equality", () => {
    const f = fixture();
    f.name.value = "\xffA\0ignored\u1000";
    f.cache.slots[0].field0 = "\xffA\0different";
    equal(f.play(), f.cache.slots[0].handle);
    f.name.value = "";
    f.cache.slots[0].field0 = "\0junk";
    equal(f.play(), f.cache.slots[0].handle);
    f.name.value = "\u1000";
    throws(f.play, "byte-string");
  });
  await test("cached sound: shared name remains live during byte comparison", () => {
    const f = fixture();
    f.name.value = "Axx";
    Object.defineProperty(f.cache.slots[0], "field0", {
      get() { f.name.value = "Abc"; return "Abc"; },
    });
    equal(f.play(), f.cache.slots[0].handle);
  });
  await test("cached sound: native owner, FX, busy, name read ordering", () => {
    const f = fixture();
    const reads = [];
    f.cache.slots[0].handle = new Proxy(f.cache.slots[0].handle, {
      get(target, key) {
        if (key === "3") reads.push("owner");
        return target[key];
      },
    });
    for (const [object, key, label] of [
      [f.cache.slots[0], "field124", "volume"], [f.fx, "field0", "fxvolume"],
      [f.cache.slots[0], "field128", "frequency"], [f.fx, "field4", "fxfrequency"],
      [f.cache.slots[0], "field12c", "pan"], [f.fx, "field8", "fxpan"],
      [f.cache.slots[0], "field14c", "busy"], [f.name, "value", "name"],
      [f.cache.slots[0], "field0", "cachedname"],
    ]) {
      const value = object[key];
      Object.defineProperty(object, key, { get() { reads.push(label); return value; } });
    }
    f.play();
    equal(reads.slice(0, 10), [
      "owner", "volume", "fxvolume", "frequency", "fxfrequency", "pan", "fxpan",
      "busy", "name", "cachedname",
    ]);
  });
  await test("cached sound: scan count is live, age count captured after the match", () => {
    const f = fixture();
    f.cache.slots = [f.slot(0, { field0: "miss" }), f.slot(1), f.slot(2), f.slot(3)];
    const bounds = [1, 2, 3];
    Object.defineProperty(f.cache, "count", {
      get() {
        assert(bounds.length > 0, "Age pass must not reload count");
        return bounds.shift();
      },
    });
    f.world.playSoundBuffer = () => 0;
    f.play();
    equal(bounds, []);
    equal(f.cache.slots.map(slot => slot.field134), [8, 0, 8, 7]);
  });
  await test("cached sound: signed ages increment modulo DWORD except -1", () => {
    const f = fixture();
    f.cache.slots = [f.slot(0), ...[-1, -2, -2147483648, 2147483647, 0]
      .map((age, index) => f.slot(index + 1, { field134: age }))];
    f.cache.count = f.cache.slots.length;
    f.play();
    equal(f.cache.slots.map(slot => slot.field134), [0, -1, -1, -2147483647, -2147483648, 1]);
  });
  await test("cached sound: Play observes reset age and live loop; post-call backing wins", () => {
    const f = fixture();
    Object.defineProperty(f.fx, "flagc", {
      get() { equal(f.cache.slots[0].field134, 0); return 128; },
    });
    f.world.playSoundBuffer = (actor, buffer, a, b, loop) => {
      equal(loop, 128);
      equal(f.cache.slots[0].flag150, 211);
      f.cache.slots[0] = f.slot(0, { handle: [0, 5, -2147483647, -8, -9] });
      return 0;
    };
    equal(f.play(), [0, 5, -2147483647, -8, -9]);
    equal(f.cache.slots[0].flag150, 0);
  });
  for (const hresult of [-2147467259, -1, 1]) {
    await test(`cached sound: HRESULT ${hresult} clears flag, reports, catches, leaves`, () => {
      const f = fixture();
      f.world.playSoundBuffer = () => hresult;
      f.world.reportSoundError = (actor, result) => {
        assert(actor === f.actor);
        equal(f.cache.slots[0].flag150, 0);
        f.events.push(["error", result]);
      };
      equal(f.play(), empty);
      equal(f.events, ["enter", "cache", ["error", hresult], "leave"]);
    });
  }
  for (const buffer of [null, 0]) {
    await test(`cached sound: null buffer ${buffer} is E_FAIL without Play or age reset`, () => {
      const f = fixture();
      f.cache.slots[0].field120 = buffer;
      delete f.fx.flagc;
      delete f.world.playSoundBuffer;
      equal(f.play(), empty);
      equal(f.cache.slots[0].field134, 8);
      equal(f.events, ["enter", "cache", ["error", -2147467259], "leave"]);
    });
  }
  await test("cached sound: arbitrary callback errors do not invent SEH cleanup", () => {
    const f = fixture();
    f.world.playSoundBuffer = () => { throw new Error("backend failure"); };
    throws(f.play, "backend failure");
    equal(f.events, ["enter", "cache"]);
    equal(f.cache.slots[0].flag150, 211);
    f.world.playSoundBuffer = () => -1;
    f.world.reportSoundError = () => { throw new Error("report failure"); };
    throws(f.play, "report failure");
    equal(f.events, ["enter", "cache", "enter", "cache"]);
    equal(f.cache.slots[0].flag150, 0);
  });
  await test("cached sound: missing observations fail explicitly only when reached", () => {
    for (const callback of ["enterSoundCache", "getSoundCache", "playSoundBuffer", "leaveSoundCache"]) {
      const f = fixture();
      delete f.world[callback];
      throws(f.play, callback);
    }
    const f = fixture();
    delete f.cache.slots[0].field120;
    throws(f.play, "field120");
    f.cache.slots[0].field120 = null;
    delete f.world.reportSoundError;
    throws(f.play, "reportSoundError");
    f.cache.count = -1;
    throws(f.play, "unsigned cache count");
    f.cache.count = 1;
    f.cache.slots = [];
    throws(f.play, "cache slot 0");
  });
  await test("IsValid: already-invalid skips slot/index observations and returns native byte", () => {
    const api = createNativeSoundCache(null, {});
    equal(api.isValid([undefined, undefined, -2147483648, undefined, undefined]), 0);
    const f = fixture();
    const handle = f.cache.slots[0].handle.slice();
    equal(f.api.isValid(handle), 255);
    equal(f.events, ["cache"]);
    handle[3] = 12345;
    equal(f.api.isValid(handle), 255);
  });
  for (const [index, value] of [[0, 1], [1, 8], [4, 9], [2, -2147483648]]) {
    await test(`IsValid: cache word ${index} mismatch clears only handle byte8`, () => {
      const f = fixture();
      const handle = f.cache.slots[0].handle.slice();
      const before = handle.slice();
      f.cache.slots[0].handle[index] = value;
      equal(f.api.isValid(handle), 0);
      equal(handle, [before[0], before[1], before[2] & -256, before[3], before[4]]);
      equal(f.api.isValid(handle), 0);
      equal(f.events, ["cache"]);
    });
  }
  await test("IsValid: ignores cache count and shares the copied handle's real backing", () => {
    const f = fixture();
    const handle = f.play();
    f.cache.count = 0;
    equal(f.api.isValid(handle), 255);
    f.cache.slots[0].handle[2] &= -256;
    equal(f.api.isValid(handle), 0);
    const own = f.cache.slots[0].handle;
    own[2] = 0x1234567e;
    equal(f.api.isValid(own), 126);
    equal(own[2], 0x1234567e);
  });
  await test("IsValid: slot then handle read order and first mismatch short-circuit", () => {
    const f = fixture();
    const reads = [];
    const observe = (array, label) => new Proxy(array, {
      get(target, key) {
        if (/^[0-4]$/.test(String(key))) reads.push(`${label}${key}`);
        return target[key];
      },
    });
    const handle = observe(f.cache.slots[0].handle.slice(), "h");
    f.cache.slots[0].handle = observe(f.cache.slots[0].handle, "s");
    equal(f.api.isValid(handle), 255);
    equal(reads, ["h2", "h0", "s0", "s1", "h1", "s4", "h4", "s2", "h2"]);
    f.cache.slots[0].handle[0] = 42;
    reads.length = 0;
    equal(f.api.isValid(handle), 0);
    equal(reads, ["h2", "h0", "s0", "h2", "h2"]);
  });
  await test("IsValid: absent cache records are errors, not fabricated invalidation", () => {
    const f = fixture();
    const handle = [99, 1, -1, 0, 0];
    throws(() => f.api.isValid(handle), "cache slot 99");
    equal(handle[2], -1);
    throws(() => f.api.isValid([0, 0, 4294967295, 0, 0]), "signed handle[2]");
  });
}
