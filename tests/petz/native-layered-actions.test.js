import { createNativeLayeredActions } from "/petz/native-layered-actions.js";
import { createNativeScriptQueue } from "/petz/native-script-queue.js";
import { createNativeSecondaryPlayback } from "/petz/native-secondary-playback.js";

export default async function(test, equal, assert) {
  const END = 0x40000063, REF = 0x4000003e, RANGE = 0x40000033, RAND = 0x4000002f;
  const same = (actual, expected) => equal(JSON.stringify(actual), JSON.stringify(expected));
  const fails = (run, text) => {
    let error;
    try { run(); } catch (failure) { error = failure; }
    assert(error instanceof Error, `Expected ${text}`);
    assert(error.message.includes(text), error.message);
  };
  const logical = stack => stack.words.slice(0, stack.field90);
  const key = (base, slot) => `field${(base + slot * 4).toString(16)}`;
  function fixture() {
    const stack = initial => ({ field84: -1, field88: 12, field8c: 13,
      field90: initial.length, field94: 64, field98: 0,
      words: [...initial, ...Array(64 - initial.length).fill(-99)], savedPositions: [17] });
    const own = [777, 4, 10, 11, END, 3, 20, END, "inert"];
    const reference = [888, 3, 30, END, 3, 40, END, "inert"];
    const main = stack([91]), layers = Array.from({ length: 5 }, () => stack([]));
    const execution = { field33c4: 100, field3390: 200, field33a4: 1,
      field2dc0: 0, field2d64: 2, field2d54: 1, field2db8: 0x12345678, flag2dbc: 255 };
    for (let i = 0; i < 5; i++) {
      execution[key(0x2d68, i)] = -1;
      execution[key(0x2d7c, i)] = -1;
      execution[key(0x2d90, i)] = 0;
      execution[key(0x2da4, i)] = 71;
      execution[key(0x326c, i)] = 72;
      execution[key(0x3280, i)] = 73;
    }
    const records = { activeStack: "main", secondaryStacks: layers.map((_, i) => `s${i}`),
      stacks: { main, ...Object.fromEntries(layers.map((value, i) => [`s${i}`, value])) },
      normalActions: [{ field4: 2, field1a: 0, field1c: 1 }],
      specialActions: [{ field4: 2, field1a: 1, field1c: 1 }],
      selectorValues: Array(150).fill(0) };
    const actor = { execution, stackReset: records }, events = [];
    const world = {
      getLayeredActionWords(pet, source) {
        assert(pet === actor); assert(this === world);
        events.push(["source", source]);
        if (source === 100) return own;
        if (source === 200) return reference;
        throw new Error("unobserved source pointer");
      },
    };
    return { actor, execution, records, main, layers, own, reference, world, events,
      api: createNativeLayeredActions(actor, world) };
  }
  await test("layered: explicit own script installs real words, preserving all native backing identities", () => {
    const f = fixture(), s = f.layers[0], words = s.words, saved = s.savedPositions;
    const main = JSON.stringify(f.main);
    equal(f.api.pushLayeredAction(0, 0, 3, 0, 8), undefined);
    same(logical(s), [REF, 8, 0, 10, 11]);
    assert(s.words === words); assert(s.savedPositions === saved);
    same([s.field84, s.field88, s.field8c, s.field94, s.field98], [-1, 12, 13, 64, 0]);
    same(s.words.slice(5), Array(59).fill(-99));
    same([f.execution.field2d90, f.execution.field2d7c, f.execution.field2d68], [3, 0, 0]);
    same([f.execution.field2da4, f.execution.field326c, f.execution.field3280], [71, 72, 73]);
    same([f.records.activeStack, f.execution.field2d64, f.execution.field2db8], ["main", 2, 0x12345678]);
    equal(JSON.stringify(f.main), main); same(f.events, [["source", 100]]);
  });
  await test("layered: special action uses signed short reference source and walks nonzero header offset", () => {
    const f = fixture();
    f.records.specialActions[0].field1a = -32768;
    f.execution.field2d78 = 82;
    f.api.pushLayeredAction(100000, 3, -2, 4, -1);
    same(logical(f.layers[4]), [REF, -1, 4, 40]);
    same([f.execution.field2da0, f.execution.field2d8c, f.execution.field2d78], [-2, 100000, 82]);
    equal(f.execution.flag2dbc, 255); same(f.events, [["source", 200]]);
  });
  await test("layered: source choice depends on field1a, not ordinary versus special table", () => {
    const f = fixture();
    f.records.normalActions[0].field1a = 32767;
    f.records.specialActions[0].field1a = 0;
    f.api.pushLayeredAction(0, 1, 1, 0, 0);
    f.api.pushLayeredAction(100000, 1, 1, 1, 0);
    same(logical(f.layers[0]), [REF, 0, 0, 40]);
    same(logical(f.layers[1]), [REF, 0, 1, 20]);
  });
  await test("layered: repeat restart consumes next selector and compacts exhausted queue in place", () => {
    const f = fixture(), words = f.layers[0].words;
    f.api.pushLayeredAction(0, 0, 3, 0, 8);
    const playback = createNativeSecondaryPlayback(f.actor, {
      restartSecondaryStack(pet, ...args) {
        assert(pet === f.actor); same(args, [0, -1, 2, 0, -1]);
        f.api.pushLayeredAction(...args);
      },
    });
    playback.stepCommands();
    same([f.execution.field326c, f.execution.field3280], [8, 10]);
    playback.stepCommands();
    same([f.execution.field326c, f.execution.field3280], [8, 11]);
    f.records.selectorValues[0] = 1;
    playback.stepCommands();
    same(logical(f.layers[0]), [REF, -1, 0, 20]);
    same([f.layers[0].field98, f.execution.field2d90, f.execution.field2dc0], [0, 2, 1]);
    equal(f.execution.field2d68, 8); assert(f.layers[0].words === words);
    playback.stepCommands();
    same([f.execution.field2d68, f.execution.field326c, f.execution.field3280], [20, 20, 20]);
  });
  await test("layered: forever repeat 999 is preserved by the real secondary restart path", () => {
    const f = fixture();
    f.api.pushLayeredAction(0, 0, 999, 0, 3);
    f.layers[0].field98 = f.layers[0].field90;
    const playback = createNativeSecondaryPlayback(f.actor, {
      restartSecondaryStack(pet, ...args) {
        assert(pet === f.actor); same(args, [0, -1, 999, 0, -1]); f.api.pushLayeredAction(...args);
      },
    });
    playback.stepCommands();
    same(logical(f.layers[0]), [REF, -1, 0, 10, 11]);
    equal(f.execution.field2d90, 999);
  });
  await test("layered: source disabled or zero repeats validates no unreachable arguments or queues", () => {
    for (const source of [0, null]) {
      const actor = { execution: { field33c4: source } };
      equal(createNativeLayeredActions(actor, {}).pushLayeredAction(), undefined);
      same(actor, { execution: { field33c4: source } });
    }
    const actor = { execution: { field33c4: 100 } };
    equal(createNativeLayeredActions(actor, {}).pushLayeredAction("bad", "bad", 0, 88, {}), undefined);
    same(actor, { execution: { field33c4: 100 } });
  });
  await test("layered: out-of-range slots fail only when reached, without fabricated stack allocation", () => {
    const f = fixture(), before = JSON.stringify(f.actor);
    for (const slot of [-1, 5]) fails(() => f.api.pushLayeredAction(0, 0, 1, slot, 0), "backed slot");
    equal(JSON.stringify(f.actor), before);
    f.records.secondaryStacks[0] = null;
    fails(() => f.api.pushLayeredAction(0, 0, 4, 0, 9), "allocated activeStack");
    same([f.execution.field2d90, f.execution.field2d7c, f.execution.field2d68], [4, 0, -1]);
    equal(f.records.activeStack, null);
    equal(Object.keys(f.records.stacks).length, 6);
  });
  await test("layered: reached action errors preserve preceding repeat and action stores", () => {
    const f = fixture();
    fails(() => f.api.pushLayeredAction(1, 0, 6, 0, 0), "action table index");
    same([f.execution.field2d90, f.execution.field2d7c], [6, 1]);
    f.records.normalActions[0].field1a = 65535;
    fails(() => f.api.pushLayeredAction(0, 0, 7, 0, 0), "action.field1a");
    equal(f.execution.field2d90, 7); same(f.events, []);
    f.records.normalActions[0].field1a = 0;
    delete f.world.getLayeredActionWords;
    fails(() => f.api.pushLayeredAction(0, 0, 8, 0, 0), "getLayeredActionWords");
    equal(f.execution.field2d90, 8);
  });
  await test("layered: random variant and range endpoints share selector table in exact order", () => {
    const f = fixture();
    f.records.normalActions[0] = { field1a: 0, field4: 1, field1c: 0 };
    f.own.splice(0, f.own.length, "unread header", RANGE, RAND, 10, 12, RAND, 20, 22, END, "inert");
    f.execution.field2dc0 = 150;
    f.records.selectorValues[0] = 37;
    f.records.selectorValues[1] = 1;
    f.records.selectorValues[2] = 0;
    f.records.selectorValues[3] = "unread";
    f.api.pushLayeredAction(0, -1, 1, 0, 4);
    same(logical(f.layers[0]), [REF, 4, 0, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20]);
    equal(f.execution.field2dc0, 3);
  });
  await test("layered: selector149 increments to150; explicit variants do not touch selector state", () => {
    const f = fixture();
    f.execution.field2dc0 = 149; f.records.selectorValues[149] = 1;
    f.api.pushLayeredAction(0, -1, 1, 0, 0);
    equal(f.execution.field2dc0, 150);
    delete f.execution.field2dc0; delete f.records.selectorValues;
    f.api.pushLayeredAction(0, 1, 1, 1, 0);
    same(logical(f.layers[1]), [REF, 0, 1, 20]);
  });
  await test("layered: negative signed remainders do not walk; negative count retains signed division", () => {
    for (const [base, count, expected] of [[-2, 3, [10, 11]], [3, -2, [20]], [-3, -2, [10, 11]]]) {
      const f = fixture();
      f.records.normalActions[0].field4 = count;
      f.api.pushLayeredAction(0, base, 1, 0, 0);
      same(logical(f.layers[0]), [REF, 0, 0, ...expected]);
    }
  });
  await test("layered: division faults retain selector consumption and scalar stores", () => {
    const f = fixture();
    f.records.normalActions[0].field4 = 0;
    fails(() => f.api.pushLayeredAction(0, -1, 7, 0, 0), "signed division");
    same([f.execution.field2dc0, f.execution.field2d90, f.execution.field2d7c], [1, 7, 0]);
    same(f.events, []); equal(f.records.activeStack, "main");
    f.records.normalActions[0].field4 = -1;
    fails(() => f.api.pushLayeredAction(0, -2147483648, 8, 0, 0), "signed division");
    equal(f.execution.field2d90, 8);
  });
  await test("layered: malformed selector/prefix bounds fail reached-only and preserve prior stores", () => {
    const f = fixture();
    f.execution.field2dc0 = -1;
    fails(() => f.api.pushLayeredAction(0, -1, 2, 0, 0), "selector index");
    equal(f.execution.field2dc0, -1);
    f.execution.field2dc0 = 200; f.records.selectorValues[0] = "bad";
    fails(() => f.api.pushLayeredAction(0, -1, 3, 0, 0), "selector word");
    equal(f.execution.field2dc0, 0);
    f.own[1] = "bad";
    fails(() => f.api.pushLayeredAction(0, 1, 4, 0, 0), "variant prefix");
    f.api.pushLayeredAction(0, 0, 5, 0, 0);
    same(logical(f.layers[0]), [REF, 0, 0, 10, 11]);
  });
  await test("layered: pointer prefix walk permits negative hops, zero hops and wrapped DWORD scaling", () => {
    const f = fixture();
    f.records.normalActions[0] = { field1a: 0, field4: 3, field1c: 0x40000005 };
    f.own[5] = -4;
    f.api.pushLayeredAction(0, 1, 1, 0, 0);
    same(logical(f.layers[0]), [REF, 0, 0, 10, 11]);
    f.own[5] = 0;
    f.api.pushLayeredAction(0, 2, 1, 1, 0);
    same(logical(f.layers[1]), [REF, 0, 1, 20]);
  });
  await test("layered: bounded variant walk rejects hostile loops before active-pointer redirection", () => {
    const f = fixture();
    f.records.normalActions[0].field4 = 5000; f.own[1] = 0;
    fails(() => f.api.pushLayeredAction(0, 4097, 1, 0, 0), "bounded variant walk");
    equal(f.records.activeStack, "main"); equal(f.layers[0].field90, 0);
  });
  await test("layered: virtual prefix mutations retain captured source and reload destination after restore", () => {
    const f = fixture(), other = { field98: 0, field90: 0, words: Array(20).fill(-8) };
    const queue = createNativeScriptQueue(f.actor, {});
    f.records.stacks.replacement = other;
    f.world.queueStackWords = function(pet, words) {
      assert(this === f.world); assert(pet === f.actor);
      same(words, [REF, 9, 0, END]); equal(f.records.activeStack, "s0");
      queue.queueStackWords(words);
      f.records.secondaryStacks[0] = "replacement";
      f.records.activeStack = "callback"; f.execution.field2d64 = 55;
      f.execution.field33c4 = 900; f.records.normalActions[0].field1c = 999;
      f.own[2] = 66;
    };
    f.world.pushLayeredScript = function(pet, words, offset, length, destination) {
      assert(this === f.world); assert(pet === f.actor); assert(words === f.own); assert(destination === other);
      same([offset, length, f.records.activeStack, f.execution.field2d64], [2, 0, "main", 2]);
      queue.pushScript(words, length, destination, offset);
      f.execution.field2d68 = 44;
    };
    f.api.pushLayeredAction(0, 0, 1, 0, 9);
    same(logical(f.layers[0]), [REF, 9, 0]); same(logical(other), [66, 11]);
    equal(f.execution.field2d68, 44);
  });
  await test("layered: default push reads original source mutations after virtual prefix, not a snapshot", () => {
    const f = fixture(), queue = createNativeScriptQueue(f.actor, {});
    f.world.queueStackWords = (pet, words) => {
      assert(pet === f.actor); queue.queueStackWords(words);
      f.own[2] = 77; f.own[3] = END;
    };
    f.api.pushLayeredAction(0, 0, 1, 0, 3);
    same(logical(f.layers[0]), [REF, 3, 0, 77]);
  });
  await test("layered: native compression precedes source reads even when source aliases destination", () => {
    const f = fixture(), s = f.layers[0], words = s.words;
    words.splice(0, 10, -5, -6, -7, REF, 5, 0, 60, END, -8, -9);
    s.field90 = 8; s.field98 = 3;
    f.records.normalActions[0].field1c = 2;
    f.world.getLayeredActionWords = () => words;
    f.api.pushLayeredAction(0, 0, 1, 0, 9);
    // Prefix compression moves words[6]=60 to captured source words[3].
    same(logical(s), [REF, 5, 0, 60, END, REF, 9, 0, 60]);
    assert(s.words === words);
  });
  await test("layered: allocation is only possible through explicit virtual queue implementation", () => {
    const f = fixture(), queue = createNativeScriptQueue(f.actor, {});
    f.records.secondaryStacks[0] = null;
    f.world.queueStackWords = function(pet, words) {
      assert(pet === f.actor); equal(f.records.activeStack, null);
      f.records.stacks.allocated = { field90: 0, field98: 0, words: Array(20).fill(-9) };
      f.records.secondaryStacks[0] = "allocated"; f.records.activeStack = "allocated";
      queue.queueStackWords(words);
    };
    f.api.pushLayeredAction(0, 1, 1, 0, 6);
    same(logical(f.records.stacks.allocated), [REF, 6, 0, 20]);
    equal(f.records.activeStack, "main");
  });
  await test("layered: queue failure does not restore active pointer/depth or undo stores", () => {
    const f = fixture();
    f.world.queueStackWords = () => {
      f.execution.field2d64 = 71; f.layers[0].field90 = 1;
      throw new Error("queue failure");
    };
    fails(() => f.api.pushLayeredAction(0, 0, 4, 0, 8), "queue failure");
    same([f.records.activeStack, f.execution.field2d64, f.execution.field2d90, f.layers[0].field90],
      ["s0", 71, 4, 1]);
    equal(f.execution.field2d68, -1);
  });
  await test("layered: PushScript failure retains prefix but runs after pointer/depth restoration", () => {
    const f = fixture();
    f.own[2] = "bad";
    fails(() => f.api.pushLayeredAction(0, 0, 1, 0, 8), "signed word");
    same(logical(f.layers[0]), [REF, 8, 0]);
    same([f.records.activeStack, f.execution.field2d64, f.execution.field2d68], ["main", 2, -1]);
  });
  await test("layered: each reached callback rejects promises and retains prior native stores", () => {
    for (const name of ["getLayeredActionWords", "queueStackWords", "pushLayeredScript"]) {
      const f = fixture(); f.world[name] = () => Promise.resolve([]);
      fails(() => f.api.pushLayeredAction(0, 0, 1, 0, 8), `synchronous ${name}`);
      equal(f.execution.field2d90, 1); equal(f.execution.field2d68, -1);
      equal(f.records.activeStack, name === "queueStackWords" ? "s0" : "main");
    }
    const f = fixture(); f.world.resetLayeredAction = () => Promise.resolve();
    fails(() => f.api.resetAllLayeredActions(), "synchronous resetLayeredAction");
  });
  await test("layered: default frame expansion uses actual Ballz pointer and snapshots flags before release", () => {
    const f = fixture(), first = { id: 1 }, next = { id: 2 }, calls = [];
    f.execution.field3080 = first; f.records.resources = { wrong: true };
    f.own.splice(0, f.own.length, 0, 0x40000034, 9, END);
    f.records.normalActions[0].field1c = 0;
    const raw = { fieldc: 0 };
    f.world.getStackRawFrame = function(pet, resource, frame) {
      assert(this === f.world); assert(pet === f.actor);
      assert(resource === (frame === 9 ? first : next));
      calls.push(["get", resource.id, frame]); raw.fieldc = frame === 10 ? 2 : 0;
      f.execution.field3080 = next; return raw;
    };
    f.world.releaseStackRawFrame = function(pet, resource, frame) {
      assert(this === f.world); assert(pet === f.actor);
      assert(resource === (frame === 9 ? first : next));
      calls.push(["release", resource.id, frame]); raw.fieldc = 2;
    };
    f.api.pushLayeredAction(0, 0, 1, 0, 3);
    same(logical(f.layers[0]), [REF, 3, 0, 9, 10]);
    same(calls, [["get", 1, 9], ["release", 1, 9], ["get", 2, 10], ["release", 2, 10]]);
  });
  await test("layered: resource callbacks/unsigned shorts are required only after reached frame append", () => {
    for (const mode of ["missing", "promise", "flags", "release"]) {
      const f = fixture();
      f.execution.field3080 = {};
      f.own.splice(0, f.own.length, 0, 0x40000035, 9, END);
      f.records.normalActions[0].field1c = 0;
      if (mode !== "missing") f.world.getStackRawFrame = () =>
        mode === "promise" ? Promise.resolve({ fieldc: 1 }) : { fieldc: mode === "flags" ? -1 : 1 };
      if (mode === "release") f.world.releaseStackRawFrame = () => Promise.resolve();
      fails(() => f.api.pushLayeredAction(0, 0, 1, 0, 3),
        mode === "flags" ? "raw frame.fieldc" : mode === "release" ? "synchronous releaseStackRawFrame" : "getStackRawFrame");
      same(logical(f.layers[0]), [REF, 3, 0, 9]);
      equal(f.execution.field2d68, -1);
    }
  });
  await test("layered: bug fix, a full layer is reset as by 480650 and the action queued alone (481020 has no capacity check)", () => {
    for (const used of [62, 59]) {
      const f = fixture(), s = f.layers[0], words = s.words;
      s.words.fill(7, 0, used); s.field90 = used;
      f.execution.field2d68 = 30; f.execution.field326c = 5;
      f.own.splice(0, f.own.length, 6, RANGE, RAND, 5, 6, 7, END);
      f.records.normalActions[0] = { field4: 1, field1a: 0, field1c: 0 };
      f.api.pushLayeredAction(0, 0, 3, 0, 8);
      same(logical(s), [REF, 8, 0, 5, 6, 7]); assert(s.words === words);
      same([s.field98, f.execution.field2dc0, f.execution.field2d68, f.execution.field326c], [0, 1, 0, -1]);
      same([f.execution.field2d90, f.execution.field2d7c, f.execution.field2db8], [3, 0, 0x12345600]);
      same([f.records.activeStack, f.execution.field2d64], ["main", 2]);
    }
    const f = fixture();
    f.layers[0].field90 = 64;
    f.own.splice(0, f.own.length, 3, RANGE, 0, 100, END);
    f.records.normalActions[0] = { field4: 1, field1a: 0, field1c: 0 };
    fails(() => f.api.pushLayeredAction(0, 0, 1, 0, 8), "backing capacity");
  });
  await test("layered: reset clears only native fields and one enable byte, retaining backing and stale words", () => {
    for (let slot = 0; slot < 5; slot++) {
      const f = fixture(), s = f.layers[slot], words = s.words, saved = s.savedPositions;
      f.api.pushLayeredAction(0, 0, 3, slot, 8);
      s.field98 = 2;
      const beforeWords = [...words], before = { ...f.execution };
      equal(f.api.resetLayeredAction(slot), undefined);
      same([s.field98, s.field90], [0, 0]); same(words, beforeWords);
      assert(s.words === words); assert(s.savedPositions === saved);
      before[key(0x2d68, slot)] = -1; before[key(0x326c, slot)] = -1;
      before[key(0x2d90, slot)] = 0;
      if (slot === 4) before.flag2dbc = 0;
      else before.field2db8 &= ~(255 << (slot * 8));
      same(f.execution, before); equal(f.records.activeStack, "main");
      same([s.field84, s.field88, s.field8c, s.field94], [-1, 12, 13, 64]);
    }
  });
  await test("layered: reset missing stack has no writes; malformed packed flags fail after native clears", () => {
    const f = fixture(); f.records.secondaryStacks[0] = null;
    const before = JSON.stringify(f.actor);
    fails(() => f.api.resetLayeredAction(0), "allocated secondary stack");
    equal(JSON.stringify(f.actor), before);
    f.records.secondaryStacks[0] = "s0"; f.execution.field2db8 = "bad";
    f.layers[0].field98 = 3; f.layers[0].field90 = 8;
    fails(() => f.api.resetLayeredAction(0), "field2db8");
    same([f.layers[0].field98, f.layers[0].field90, f.execution.field2d68,
      f.execution.field326c, f.execution.field2d90], [0, 0, -1, -1, 0]);
    f.api.resetLayeredAction(4); equal(f.execution.flag2dbc, 0);
  });
  await test("layered: reset-all reloads native count after each virtual reset, with synchronous receiver", () => {
    const f = fixture(), calls = [];
    f.execution.field2d54 = 4;
    f.world.resetLayeredAction = function(pet, slot) {
      assert(this === f.world); assert(pet === f.actor); calls.push(slot);
      f.api.resetLayeredAction(slot);
      if (slot === 0) f.execution.field2d54 = 2;
    };
    equal(f.api.resetAllLayeredActions(), undefined); same(calls, [0, 1]);
    equal(f.execution.field3274, 72);
    f.execution.field2d54 = 0; f.world.resetLayeredAction = "unreachable";
    f.api.resetAllLayeredActions();
    f.execution.field2d54 = -1; f.api.resetAllLayeredActions();
  });
  await test("layered: reset-all defaults to actual resets and enforces backing only when reached", () => {
    const f = fixture(); f.execution.field2d54 = 5;
    f.api.resetAllLayeredActions();
    same([f.execution.field2db8, f.execution.flag2dbc], [0, 0]);
    f.execution.field2d54 = 6;
    fails(() => f.api.resetAllLayeredActions(), "backed slot");
    for (let i = 0; i < 5; i++) equal(f.execution[key(0x326c, i)], -1);
    const actor = { execution: { field2d54: -1 } };
    createNativeLayeredActions(actor, {}).resetAllLayeredActions();
  });
}
