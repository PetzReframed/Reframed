import { createNativeStoredActions } from "/petz/native-stored-actions.js";
import { createNativeScriptQueue } from "/petz/native-script-queue.js";

export default async function(test, equal, assert) {
  const END = 0x40000063, START = 0x40000002, ALIGN = 0x40000003, DONE = 0x40000001;
  const RANGE = 0x40000033, RAND = 0x4000002f;
  const same = (a, b) => equal(JSON.stringify(a), JSON.stringify(b));
  const logical = stack => stack.words.slice(0, stack.field90);
  const fails = (run, text) => {
    let error;
    try { run(); } catch (failure) { error = failure; }
    assert(error instanceof Error, `Expected ${text}`);
    assert(error.message.includes(text), error.message);
  };
  function fixture() {
    const stack = () => ({ words: Array(64).fill(-99), field90: 0, field98: 0,
      field94: 64, field84: -1, savedPositions: [17] });
    const own = [777, 4, 10, 11, END, 3, 20, END, "inert"];
    const reference = [888, 3, 30, END, 3, 40, END, "inert"];
    const main = stack(), other = stack();
    const execution = { field33c4: 100, field3390: 200, field33a4: 1,
      field2dc0: 0, field301e: 7, flag3015: 1, field3028: 91 };
    const records = { activeStack: "main", stacks: { main, other },
      normalActions: [{ field4: 2, field8: 6, fieldc: 8, field18: 3, field1a: 0, field1c: 1 }],
      specialActions: [{ field4: 2, field8: 9, fieldc: 7, field18: -2, field1a: -1, field1c: 1 }],
      selectorValues: Array(150).fill(0) };
    const actor = { execution, stackReset: records }, events = [];
    const queue = createNativeScriptQueue(actor, {});
    const world = {
      getPrimaryActionWords(pet, source) {
        assert(pet === actor); assert(this === world);
        events.push(["source", source]);
        if (source === 100) return own;
        if (source === 200) return reference;
        throw new Error("unbacked source");
      },
      pushTransitionToNeutralPos(pet, state) {
        assert(pet === actor); assert(this === world);
        events.push(["transition", state]);
        queue.queueStackWords([70, END]);
        return false;
      },
    };
    return { actor, execution, records, own, reference, main, other, world, events, queue,
      api: createNativeStoredActions(actor, world) };
  }
  await test("stored: exact transition/start/body/align/done order preserves backing", () => {
    const f = fixture(), words = f.main.words, positions = f.main.savedPositions;
    equal(f.api.pushStoredAction(0, 0, {}), 0);
    same(logical(f.main), [70, START, 0, 10, 11, ALIGN, DONE]);
    same(f.events, [["source", 100], ["transition", 6]]);
    same([f.execution.flag3015, f.execution.field3028, f.execution.field2dc0], [0, 8, 0]);
    assert(!Object.hasOwn(f.execution, "field3015"));
    assert(f.main.words === words); assert(f.main.savedPositions === positions);
    same([f.main.field84, f.main.field94, f.main.field98], [-1, 64, 0]);
    same(f.main.words.slice(7), Array(57).fill(-99));
  });
  await test("stored: special table signed reference and matching exit preserve suppression", () => {
    const f = fixture();
    f.records.specialActions[0].field1a = -32768;
    equal(f.api.pushStoredAction(100000, 3, true), 1);
    same(logical(f.main), [70, START, 100000, 40, ALIGN, DONE]);
    same([f.execution.flag3015, f.execution.field3028], [1, 91]);
    same(f.events, [["source", 200], ["transition", 9]]);
  });
  await test("stored: table class does not determine source, negative remainder does not walk", () => {
    const f = fixture();
    f.records.normalActions[0].field1a = 32767;
    equal(f.api.pushStoredAction(0, -3, false), -1);
    same(logical(f.main), [70, START, 0, 30, ALIGN, DONE]);
    f.main.field98 = f.main.field90;
    f.records.specialActions[0].field1a = 0;
    f.records.specialActions[0].field4 = -2;
    equal(f.api.pushStoredAction(100000, 3), 1);
    same(logical(f.main), [70, START, 100000, 20, ALIGN, DONE]);
  });
  await test("stored: null own source bypasses every other argument and state", () => {
    for (const field33c4 of [0, null]) {
      const actor = { execution: { field33c4 } };
      equal(createNativeStoredActions(actor, {}).pushStoredAction(), -1);
      same(actor, { execution: { field33c4 } });
    }
  });
  await test("stored: dialog signed shorts need no source, queue or unrelated fields", () => {
    const actor = { execution: { field33a4: 1 }, stackReset: {
      normalActions: [{ field18: -32768 }], specialActions: [{ field18: 32767 }] } };
    const api = createNativeStoredActions(actor, {});
    equal(api.getNumDialogElements(0), -32768);
    equal(api.getNumDialogElements(100000), 32767);
    actor.stackReset.normalActions[0].field18 = 65535;
    fails(() => api.getNumDialogElements(0), "action.field18");
    fails(() => api.getNumDialogElements(-1), "action table index");
    fails(() => api.getNumDialogElements(1), "action table index");
    const minimal = { execution: {} };
    equal(createNativeStoredActions(minimal).suppressNextAutoTransition(), undefined);
    same(minimal, { execution: { flag3015: 1 } });
  });
  await test("stored: selection wraps at 150 and shares live selectors with body RAND", () => {
    const f = fixture();
    f.execution.field2dc0 = 150;
    f.records.selectorValues = [1, 2, 1, "inert"];
    f.own.splice(0, f.own.length, 777, 3, 99, END, 10,
      RANGE, RAND, 10, 12, RAND, 13, 14, END, "inert");
    equal(f.api.pushStoredAction(0, -1), 1);
    same(logical(f.main), [70, START, 0, 12, 13, 14, ALIGN, DONE]);
    equal(f.execution.field2dc0, 3);
  });
  await test("stored: selector failures preserve only reached native mutations", () => {
    const f = fixture();
    f.execution.field2dc0 = 999;
    delete f.records.selectorValues;
    fails(() => f.api.pushStoredAction(0, -1), "selectorValues");
    equal(f.execution.field2dc0, 0);
    f.records.selectorValues = ["bad"];
    fails(() => f.api.pushStoredAction(0, -1), "selector word");
    equal(f.execution.field2dc0, 0);
    f.records.selectorValues = [1];
    f.records.normalActions[0].field4 = 0;
    fails(() => f.api.pushStoredAction(0, -1), "signed division");
    equal(f.execution.field2dc0, 1);
    f.execution.field2dc0 = -1;
    fails(() => f.api.pushStoredAction(0, -1), "selector index");
    same(f.events, []);
  });
  await test("stored: signed IDIV faults independently, before source callback", () => {
    for (const [base, count] of [[0, 0], [-2147483648, -1]]) {
      const f = fixture();
      f.records.normalActions[0].field4 = count;
      fails(() => f.api.pushStoredAction(0, base), "signed division");
      same(f.events, []); equal(f.main.field90, 0);
    }
    const f = fixture();
    equal(f.api.pushStoredAction(0, -2), 0);
    assert(!Object.is(f.api.pushStoredAction(0, -2), -0));
  });
  await test("stored: own source captured before field1a read, offset before source callback", () => {
    const f = fixture();
    Object.defineProperty(f.records.normalActions[0], "field1a", { get() {
      f.execution.field33c4 = 200; return 0;
    } });
    const original = f.world.getPrimaryActionWords;
    f.world.getPrimaryActionWords = function(...args) {
      equal(args.length, 2);
      const words = original.apply(this, args);
      f.records.normalActions[0].field1c = 900;
      f.records.normalActions[0].field8 = 12;
      return words;
    };
    f.world.getPrimaryActionWords.call = () => { throw Error('shadowed method'); };
    equal(f.api.pushStoredAction(0, 1), 1);
    same(f.events, [["source", 100], ["transition", 12]]);
    same(logical(f.main), [70, START, 0, 20, ALIGN, DONE]);
  });
  await test("stored: transition/start/body/tail mutations reload destination and exit only", () => {
    const f = fixture(), source = f.own, events = [];
    f.world.pushTransitionToNeutralPos = function(pet, entry) {
      assert(this === f.world); assert(pet === f.actor); events.push(["transition", entry]);
      f.execution.field33c4 = 200;
      f.records.normalActions[0] = { fieldc: 10 };
      source[6] = 21;
      return true;
    };
    f.world.queueStackWords = function(pet, words) {
      assert(this === f.world); assert(pet === f.actor); events.push(words);
      if (words[0] === START) {
        f.records.activeStack = "other";
        source[6] = 22;
      } else {
        f.records.normalActions[0] = { fieldc: 13 };
        f.execution.field301e = 12;
      }
      f.queue.queueStackWords(words);
    };
    f.world.pushPrimaryScript = function(pet, words, offset, length, stack) {
      assert(this === f.world); assert(pet === f.actor); assert(words === source);
      assert(stack === f.other); same([offset, length], [6, 0]); events.push(["body"]);
      f.queue.pushScript(words, length, stack, offset);
      f.records.activeStack = "main";
    };
    equal(f.api.pushStoredAction(0, 1), 1);
    same(events, [["transition", 6], [START, 0, END], ["body"], [ALIGN, DONE, END]]);
    same(logical(f.other), [START, 0, 22]); same(logical(f.main), [ALIGN, DONE]);
    same([f.execution.flag3015, f.execution.field3028], [0, 13]);
  });
  await test("stored: source can alias destination and start overwrites body before it is read", () => {
    const f = fixture();
    f.main.words[0] = 3; f.main.words[1] = 99; f.main.words[2] = END;
    f.records.normalActions[0].field1c = 0;
    f.world.getPrimaryActionWords = () => f.main.words;
    f.world.pushTransitionToNeutralPos = () => false;
    f.world.queueStackWords = (pet, words) => {
      if (words[0] === START) {
        f.main.words[1] = 27;
        f.main.field90 = 3;
      } else f.queue.queueStackWords(words);
    };
    equal(f.api.pushStoredAction(0, 0), 0);
    same(logical(f.main), [3, 27, END, 27, ALIGN, DONE]);
  });
  await test("stored: wrapped field1c skips unvalidated header and trailing source", () => {
    const f = fixture();
    f.records.normalActions[0].field1c = 0x40000001;
    f.own[1] = "unread header";
    equal(f.api.pushStoredAction(0, 0), 0);
    same(logical(f.main), [70, START, 0, 10, 11, ALIGN, DONE]);
  });
  await test("stored: bad prefixes and bounded walks fail before transition", () => {
    for (const prefix of ["bad", 999]) {
      const f = fixture();
      f.own[1] = prefix;
      if (prefix === "bad") fails(() => f.api.pushStoredAction(0, 1), "variant prefix");
      else {
        f.records.normalActions[0].field4 = 3;
        fails(() => f.api.pushStoredAction(0, 2), "variant prefix index");
      }
      same(f.events, [["source", 100]]);
    }
    const f = fixture();
    f.own[1] = 0; f.records.normalActions[0].field4 = 5000;
    fails(() => f.api.pushStoredAction(0, 4999), "bounded variant walk");
    same(f.events, [["source", 100]]);
  });
  await test("stored: missing callbacks and malformed sources do not invent resources", () => {
    const f = fixture();
    delete f.world.getPrimaryActionWords;
    fails(() => f.api.pushStoredAction(0, 0), "getPrimaryActionWords");
    f.world.getPrimaryActionWords = () => null;
    fails(() => f.api.pushStoredAction(0, 0), "source DWORD array");
    f.world.getPrimaryActionWords = () => f.own;
    delete f.world.pushTransitionToNeutralPos;
    fails(() => f.api.pushStoredAction(0, 0), "pushTransitionToNeutralPos");
    equal(f.main.field90, 0);
    f.records.normalActions[0].field1a = 65535;
    fails(() => f.api.pushStoredAction(0, 0), "action.field1a");
  });
  await test("stored: callback failures retain prefix, start, body and tail independently", () => {
    for (const stage of ["transition", "start", "body", "tail"]) {
      const f = fixture();
      f.world.pushTransitionToNeutralPos = () => {
        f.queue.queueStackWords([70, END]);
        if (stage === "transition") throw new Error("boundary");
      };
      f.world.queueStackWords = (pet, words) => {
        f.queue.queueStackWords(words);
        if (stage === (words[0] === START ? "start" : "tail")) throw new Error("boundary");
      };
      f.world.pushPrimaryScript = (pet, words, offset, length, stack) => {
        f.queue.pushScript(words, length, stack, offset);
        if (stage === "body") throw new Error("boundary");
      };
      fails(() => f.api.pushStoredAction(0, 0), "boundary");
      same(logical(f.main), ({ transition: [70], start: [70, START, 0],
        body: [70, START, 0, 10, 11], tail: [70, START, 0, 10, 11, ALIGN, DONE] })[stage]);
      same([f.execution.flag3015, f.execution.field3028], [1, 91]);
    }
  });
  await test("stored: promise callbacks fail synchronously at their boundary", () => {
    for (const name of ["getPrimaryActionWords", "pushTransitionToNeutralPos", "queueStackWords", "pushPrimaryScript"]) {
      const f = fixture();
      f.world[name] = () => Promise.resolve(false);
      fails(() => f.api.pushStoredAction(0, 0), `synchronous ${name}`);
      equal(f.execution.field3028, 91);
    }
  });
  await test("stored: unallocated destination fails after virtual start, without allocation", () => {
    const f = fixture(), events = [];
    f.world.pushTransitionToNeutralPos = () => false;
    f.world.queueStackWords = (pet, words) => {
      events.push(words); f.records.activeStack = null;
    };
    fails(() => f.api.pushStoredAction(0, 0), "allocated activeStack");
    same(events, [[START, 0, END]]);
    same(Object.keys(f.records.stacks), ["main", "other"]);
  });
  await test("stored: queue capacity and body read failures retain native earlier writes", () => {
    const f = fixture();
    f.main.words.length = 4;
    fails(() => f.api.pushStoredAction(0, 0), "backing capacity");
    same(logical(f.main), [70, START, 0, 10]);
    const g = fixture();
    g.own[3] = "bad";
    fails(() => g.api.pushStoredAction(0, 0), "signed word");
    same(logical(g.main), [70, START, 0, 10]);
    equal(g.execution.field3028, 91);
  });
  await test("stored: final fieldc read happens after clearing suppression and may fail", () => {
    const f = fixture();
    Object.defineProperty(f.records.normalActions[0], "fieldc", { get() {
      return f.execution.flag3015 === 1 ? 8 : "bad reload";
    } });
    fails(() => f.api.pushStoredAction(0, 0), "action.fieldc");
    same(logical(f.main), [70, START, 0, 10, 11, ALIGN, DONE]);
    same([f.execution.flag3015, f.execution.field3028], [0, 91]);
  });
  await test("stored: default sequence expansion captures Ballz and flags before release", () => {
    const f = fixture(), resource = {}, raw = { fieldc: 2 }, events = [];
    f.execution.field3080 = resource;
    f.records.resources = { wrong: true };
    f.own.splice(0, f.own.length, 777, 4, 0x40000034, 10, END);
    f.world.getStackRawFrame = function(pet, received, frame) {
      assert(this === f.world); assert(pet === f.actor); assert(received === resource);
      events.push(["get", frame]); f.execution.field3080 = {}; return raw;
    };
    f.world.releaseStackRawFrame = function(pet, received, frame) {
      assert(this === f.world); assert(pet === f.actor); assert(received === resource);
      events.push(["release", frame]); raw.fieldc = 0;
    };
    equal(f.api.pushStoredAction(0, 0), 0);
    same(logical(f.main), [70, START, 0, 10, ALIGN, DONE]);
    same(events, [["get", 10], ["release", 10]]);
  });
}
