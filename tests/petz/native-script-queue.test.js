import { createNativeScriptQueue, NATIVE_STACK_QUEUE_WORD_LIMIT } from "/petz/native-script-queue.js";
import { createNativeStackReset } from "/petz/native-stack-reset.js";

export default async function(test, equal, assert) {
  const END = 0x40000063, RAND = 0x4000002f, RANGE = 0x40000033;
  const TO_END = 0x40000034, TO_START = 0x40000035;
  function fixture(initial = [10, 20, 30], capacity = 64) {
    const words = [...initial, ...Array(capacity - initial.length).fill(-99)];
    const main = { field84: -1, field88: 11, field8c: 12, field90: initial.length,
      field94: capacity, field98: 0, savedPositions: [7], words };
    const extra = { field90: 2, field98: 1, field94: 3, words: [80, 81, 82] };
    const records = { activeStack: "main", stackSlots: ["main", "extra", null],
      stacks: { main, extra }, normalActions: [], specialActions: [],
      resources: { field8: 10, field322c: 2, field150: 10 },
      capturedValues: [91], selectorValues: Array(150).fill(0) };
    const actor = { execution: { field2dc0: 0, field2d64: 0, field3030: 9 }, stackReset: records };
    const events = [], world = {
      getStackRawFrame(pet, resource, frame) {
        assert(pet === actor); assert(resource === records.resources);
        events.push(["get", frame]); return { fieldc: 3 };
      },
      releaseStackRawFrame(pet, resource, frame) {
        assert(pet === actor); assert(resource === records.resources); events.push(["release", frame]);
      },
    };
    const api = createNativeScriptQueue(actor, world);
    return { actor, records, main, extra, words, world, api, events };
  }
  const logical = stack => stack.words.slice(0, stack.field90);
  const throws = (work, fragment) => {
    let error;
    try { work(); } catch (failure) { error = failure; }
    assert(error instanceof Error, `Expected ${fragment}`);
    assert(error.message.includes(fragment), error.message);
  };
  await test("script queue: interior source pointers ignore headers without copying mutable source words", () => {
    const f = fixture([]);
    f.api.pushScript(["unread header", 7, 8, END], 0, f.main, 1);
    equal(logical(f.main), [7, 8]);
    const g = fixture([99, 10, 20, END]);
    g.main.field98 = 1;
    g.api.pushScript(g.words, 0, g.main, 1);
    equal(logical(g.main), [10, 20, END, 20]);
    assert(g.main.words === g.words);
  });
  await test("script queue: invalid interior offsets fail after native destination compression", () => {
    const f = fixture([10, 20]); f.main.field98 = 1;
    throws(() => f.api.pushScript([END], 0, f.main, -1), "word index");
    equal(logical(f.main), [20]); equal(f.main.field98, 0);
  });
  await test("script queue: actual Ballz override is retained through release and reloaded for the next frame", () => {
    const f = fixture([]), first = {}, second = {}, seen = [];
    f.actor.execution.field3080 = first;
    f.world.getStackQueueResources = actor => actor.execution.field3080;
    f.world.getStackRawFrame = (actor, resource, frame) => {
      seen.push(resource); actor.execution.field3080 = second;
      return { fieldc: frame === 8 ? 2 : 0 };
    };
    f.world.releaseStackRawFrame = (actor, resource, frame) => {
      assert(resource === (frame === 7 ? first : second));
    };
    f.api.pushScript([TO_END, 7, END], 0);
    assert(seen[0] === first && seen[1] === second);
    equal(logical(f.main), [7, 8]);
  });
  await test("script queue: copies, compacts and appends actual words without changing inactive identities", () => {
    const f = fixture(), unchanged = JSON.stringify(f.extra), slots = [...f.records.stackSlots];
    f.main.field98 = 1; f.main.field94 = 1;
    const saved = f.main.savedPositions, inputs = [0x4000000b, 0, RANGE - 1, -1, 0x40000003, END, "inert"];
    equal(f.api.queueStackWords(inputs), undefined);
    equal(logical(f.main), [20, 30, 0x4000000b, 0, RANGE - 1, -1, 0x40000003]);
    equal(f.main.words.slice(7), Array(57).fill(-99));
    assert(f.main.words === f.words); equal(f.words.length, 64);
    equal(f.main.field98, 0); equal(f.main.field94, 1);
    equal(f.main.field84, -1); assert(f.main.savedPositions === saved);
    equal(f.records.activeStack, "main"); equal(f.records.stackSlots, slots);
    equal(JSON.stringify(f.extra), unchanged); equal(f.actor.execution.field2d64, 0);
    equal(f.records.capturedValues, [91]); equal(f.actor.execution.field3030, 9);
  });
  await test("script queue: compression retains stale tail, high watermark and zero-cursor no-op", () => {
    const f = fixture([10, 20, 30, 40], 6);
    f.main.field98 = 3;
    f.api.compressStack(f.main);
    equal(f.words, [40, 20, 30, 40, -99, -99]); equal(f.main.field90, 1);
    equal(f.main.field94, 6);
    f.api.compressStack({ field98: 0 });
    f.main.field98 = 1; f.api.compressStack(f.main);
    equal(f.main.field90, 0); equal(f.words.length, 6);
  });
  await test("script queue: bounded varargs copy includes first plus at most thirty following words", () => {
    equal(NATIVE_STACK_QUEUE_WORD_LIMIT, 31);
    const f = fixture([], 40), input = Array.from({ length: 35 }, (_, i) => i);
    input[31] = "not read";
    f.api.queueStackWords(input);
    equal(logical(f.main), Array.from({ length: 31 }, (_, i) => i));
    const g = fixture([], 40);
    g.api.queueStackWords([...Array(30).fill(5), END, "not read"]);
    equal(logical(g.main), Array(30).fill(5));
  });
  await test("script queue: first terminator still requires second argument; later unreachable words remain inert", () => {
    const f = fixture();
    throws(() => f.api.queueStackWords([END]), "word index");
    equal(logical(f.main), [10, 20, 30]);
    throws(() => f.api.queueStackWords([END, "bad"]), "signed word");
    f.main.field98 = 1;
    f.api.queueStackWords([END, END, "bad"]);
    equal(logical(f.main), [20, 30]);
    throws(() => f.api.queueStackWords([1, 2]), "word index");
    equal(logical(f.main), [20, 30]);
  });
  await test("script queue: explicit lengths count commands rather than consumed operands", () => {
    const f = fixture([]);
    f.api.pushScript([RANGE, 4, 6, 9, "unreachable"], 2);
    equal(logical(f.main), [4, 5, 6, 9]);
    f.api.pushScript([RANGE, 3, 1, "unreachable"], 1);
    f.api.pushScript([RANGE, -3, -3], 1);
    equal(logical(f.main), [4, 5, 6, 9, 3, 2, 1, -3]);
    f.api.pushScript([END, "bad"], 10);
    equal(f.main.field90, 8);
  });
  for (const length of [0, -1, -2147483648]) {
    await test(`script queue: do/while signed length ${length} terminates on END`, () => {
      const f = fixture([]);
      f.api.pushScript([7, END], length);
      equal(logical(f.main), [7]);
    });
  }
  await test("script queue: top-level random and unrelated opcodes are raw words, not operands", () => {
    const f = fixture([]);
    delete f.records.selectorValues; delete f.actor.execution.field2dc0;
    f.api.pushScript([RAND, -2147483648, 2147483647, 0x40000036, -1], 5);
    equal(logical(f.main), [RAND, -2147483648, 2147483647, 0x40000036, -1]);
  });
  await test("script queue: random endpoints use signed remainder, wrapping and the shared cursor", () => {
    const f = fixture([]);
    f.actor.execution.field2dc0 = 149;
    f.records.selectorValues[149] = -5; f.records.selectorValues[0] = 5;
    f.records.selectorValues[1] = "unreached";
    const table = f.records.selectorValues;
    f.api.pushScript([RANGE, RAND, 10, 12, RAND, 3, 6], 1);
    equal(logical(f.main), [8, 7, 6, 5, 4]);
    equal(f.actor.execution.field2dc0, 1); assert(f.records.selectorValues === table);
  });
  for (const [low, high] of [[7, 2], [-2147483648, 2147483647], [2147483647, -2147483648]]) {
    await test(`script queue: random signed span clamp ${low}..${high}`, () => {
      const f = fixture([]);
      f.actor.execution.field2dc0 = 2147483647; f.records.selectorValues[0] = 0;
      f.api.pushScript([TO_END, RAND, low, high], 1);
      equal(logical(f.main), [low]); equal(f.actor.execution.field2dc0, 1);
    });
  }
  for (const [opcode, start, stop, mask] of [[TO_END, 3, 5, 2], [TO_START, 3, 1, 1]]) {
    await test(`script queue: boundary sequence ${opcode.toString(16)} pairs acquire/release`, () => {
      const f = fixture([]);
      f.world.getStackRawFrame = (pet, resource, frame) => {
        assert(pet === f.actor); assert(resource === f.records.resources);
        equal(f.main.words[f.main.field90 - 1], frame);
        f.events.push(["get", frame]); return { fieldc: frame === stop ? mask : mask ^ 3 };
      };
      f.api.pushScript([opcode, start, 77, END], 2);
      const frames = opcode === TO_END ? [3, 4, 5] : [3, 2, 1];
      equal(logical(f.main), [...frames, 77]);
      equal(f.events, frames.flatMap(frame => [["get", frame], ["release", frame]]));
    });
  }
  await test("script queue: raw resource, flags, stack pointer and subsequent reads survive callback mutations", () => {
    const f = fixture([]), original = f.records.resources, replacement = { changed: true };
    const input = [TO_END, 3, 99, END], raw = { fieldc: 2 }, slots = f.records.stackSlots;
    f.world.getStackRawFrame = (pet, resource, frame) => {
      assert(resource === original); equal(frame, 3);
      f.records.resources = replacement; f.records.activeStack = "extra";
      f.actor.execution.field2d64 = 1; f.records.stackSlots[0] = "extra";
      f.main.field90 = 2; f.words[1] = 66;
      input[2] = 88;
      return raw;
    };
    f.world.releaseStackRawFrame = (pet, resource, frame) => {
      assert(resource === original); equal(frame, 3);
      raw.fieldc = 0; f.main.field98 = 1;
    };
    f.api.pushScript(input, 2);
    equal(logical(f.main), [3, 66, 88]); equal(f.main.field98, 1);
    equal(f.records.activeStack, "extra"); equal(f.actor.execution.field2d64, 1);
    assert(f.records.stackSlots === slots); assert(f.records.resources === replacement);
    equal(logical(f.extra), [80, 81]);
  });
  await test("script queue: varargs scratch copy is isolated from callback changes to original input", () => {
    const f = fixture([]), input = [TO_START, 4, 9, END];
    f.world.getStackRawFrame = () => { input[2] = 88; return { fieldc: 1 }; };
    f.api.queueStackWords(input);
    equal(logical(f.main), [4, 9]);
  });
  await test("script queue: next boundary iteration re-reads the resource identity", () => {
    const f = fixture([]), first = f.records.resources, second = {};
    f.world.getStackRawFrame = (pet, resource, frame) => {
      assert(resource === (frame === 1 ? first : second));
      return { fieldc: frame === 2 ? 2 : 0 };
    };
    f.world.releaseStackRawFrame = (pet, resource, frame) => {
      assert(resource === (frame === 1 ? first : second)); f.records.resources = second;
    };
    f.api.pushScript([TO_END, 1], 1);
    equal(logical(f.main), [1, 2]);
  });
  await test("script queue: backward random boundary and forward frame increment wrap as signed DWORDs", () => {
    const f = fixture([]);
    f.records.selectorValues[0] = 3;
    f.api.pushScript([TO_START, RAND, 8, 10], 1);
    equal(logical(f.main), [8]); equal(f.actor.execution.field2dc0, 1);
    f.world.getStackRawFrame = (pet, resource, frame) => ({ fieldc: frame < 0 ? 2 : 0 });
    f.api.pushScript([TO_END, 2147483647], 1);
    equal(logical(f.main), [8, 2147483647, -2147483648]);
  });
  await test("script queue: callback-supplied backing replacement is read by the next append", () => {
    const f = fixture([]);
    const replacement = Array(64).fill(-5);
    f.world.releaseStackRawFrame = () => { f.main.words = replacement; };
    f.api.pushScript([TO_END, 4, 9], 2);
    equal(f.words[0], 4); equal(replacement.slice(0, 3), [-5, 9, -5]);
    assert(f.main.words === replacement);
  });
  for (const position of [0, 1, 3]) {
    await test(`script queue: InsertElement position ${position} memmoves only live tail`, () => {
      const f = fixture([10, 20, 30], 6), expected = [...f.words], saved = f.main.savedPositions;
      for (let i = 3; i > position; i--) expected[i] = expected[i - 1];
      expected[position] = -2147483648; f.main.field98 = 2; f.main.field94 = 0;
      f.api.insertElement(f.main, -2147483648, position);
      equal(f.words, expected); assert(f.main.words === f.words); equal(f.words.length, 6);
      equal(f.main.field90, 4); equal(f.main.field98, 2); equal(f.main.field94, 0);
      assert(f.main.savedPositions === saved); equal(f.records.activeStack, "main");
    });
  }
  await test("script queue: backing allocation must exist; no fabricated slots or allocator callbacks", () => {
    const f = fixture();
    let allocations = 0;
    f.world.allocateStack = () => { allocations++; };
    f.records.activeStack = null;
    throws(() => f.api.queueStackWords([1, END]), "allocated activeStack");
    f.records.activeStack = "absent";
    throws(() => f.api.queueStackWords([1, END]), "allocated active stack record");
    equal(allocations, 0); equal(f.records.stackSlots, ["main", "extra", null]);
    f.api.pushScript([7], 1, f.extra);
    equal(logical(f.extra), [81, 7]); equal(logical(f.main), [10, 20, 30]);
    equal(f.records.activeStack, "absent");
  });
  await test("script queue: capacity failure retains completed appends without automatic growth", () => {
    const f = fixture([], 3);
    throws(() => f.api.pushScript([RANGE, 1, 5], 1), "backing capacity");
    equal(logical(f.main), [1, 2, 3]); equal(f.words.length, 3); equal(f.main.field94, 3);
    throws(() => f.api.insertElement(f.main, 7, 0), "backing capacity");
    equal(logical(f.main), [1, 2, 3]);
    f.main.field90 = 0;
    throws(() => f.api.insertElement(f.main, 7, -1), "insertion position");
    throws(() => f.api.insertElement(f.main, 7, 1), "insertion position");
  });
  await test("script queue: input failure occurs after native compression and preceding dispatch writes", () => {
    const f = fixture();
    f.main.field98 = 1;
    throws(() => f.api.pushScript([7, RANGE, 1], 2), "word index");
    equal(logical(f.main), [20, 30, 7]); equal(f.main.field98, 0);
    throws(() => f.api.pushScript([NaN], 1), "signed word");
    throws(() => f.api.pushScript([], 1.5), "script length");
    f.main.field98 = 4;
    f.api.compressStack(f.main);
    equal(f.main.field98, 0); equal(f.main.field90, -1);
    f.api.pushScript([END], 1);
    throws(() => f.api.pushScript([7], 1), "stack.field90");
  });
  await test("script queue: selector failures do not consume invalid cells; native wrap precedes read", () => {
    const f = fixture([]);
    f.actor.execution.field2dc0 = 150; f.records.selectorValues = [];
    throws(() => f.api.pushScript([RANGE, RAND, 0, 1, 1], 1), "word index");
    equal(f.actor.execution.field2dc0, 0); equal(f.main.field90, 0);
    f.actor.execution.field2dc0 = -1;
    throws(() => f.api.pushScript([RANGE, RAND, 0, 1, 1], 1), "selector index");
  });
  for (const name of ["getStackRawFrame", "releaseStackRawFrame"]) {
    await test(`script queue: required synchronous ${name} failure preserves emitted word`, () => {
      const f = fixture([]);
      delete f.world[name];
      throws(() => f.api.pushScript([TO_START, 4], 1), name);
      equal(logical(f.main), [4]);
      f.world[name] = () => Promise.resolve({ fieldc: 1 });
      throws(() => f.api.pushScript([TO_START, 5], 1), `synchronous ${name}`);
      equal(logical(f.main), [4, 5]);
    });
  }
  await test("script queue: boundary callback exceptions and invalid flags are not swallowed", () => {
    const f = fixture([]);
    f.world.getStackRawFrame = () => { throw new Error("resource failure"); };
    throws(() => f.api.pushScript([TO_END, 1], 1), "resource failure");
    f.world.getStackRawFrame = () => ({ fieldc: 65536 });
    throws(() => f.api.pushScript([TO_END, 2], 1), "raw frame.fieldc");
    equal(logical(f.main), [1, 2]); equal(f.events, []);
  });
  await test("script queue: bounded expansion stops wrapped sequence and missing frame boundaries", () => {
    for (const opcode of [RANGE, TO_END, TO_START]) {
      const f = fixture([], 4100);
      f.world.getStackRawFrame = () => ({ fieldc: 0 });
      const input = opcode === RANGE ? [RANGE, 2147483647, 2147483647] : [opcode, 0];
      throws(() => f.api.pushScript(input, 1), "bounded expansion");
      equal(f.main.field90, 4096);
      equal(f.words[0], opcode === RANGE ? 2147483647 : 0);
      if (opcode === RANGE) equal(f.words[1], -2147483648);
    }
    const f = fixture([], 4100);
    throws(() => f.api.pushScript(Array(4097).fill(7), 0), "bounded dispatch");
    equal(f.main.field90, 4096);
  });
  await test("script queue: insertion retains its budget while shared compression allows larger movement", () => {
    const f = fixture(Array(4098).fill(1), 4100);
    throws(() => f.api.insertElement(f.main, 2, 0), "bounded insertion");
    equal(f.main.field90, 4098);
    f.main.field98 = 1;
    f.api.compressStack(f.main);
    equal(f.main.field98, 0); equal(f.main.field90, 4097);
    equal(f.words.length, 4100); assert(f.main.words === f.words);
    throws(() => f.api.compressStack({ field98: 1, field90: 1048578 }),
      "1048576-word budget");
  });
  await test("script queue: shared compression exposes native wrapped source offsets before appending", () => {
    const f = fixture([10, 20], 2);
    f.main.field98 = 0x40000001; f.main.field90 = 0x40000002;
    f.api.pushScript([9], 1);
    equal(f.words, [20, 9]); equal(f.main.field98, 0); equal(f.main.field90, 2);
  });
  await test("script queue: repeated type-zero reset composes truncation, compression and queueing", () => {
    const f = fixture([10, 20, 0x40000001, 30]);
    Object.assign(f.actor.execution, { field3030: -1, field302c: 70 });
    f.main.field98 = 1;
    f.world.queueStackWords = (pet, words) => f.api.queueStackWords(words);
    f.world.compressStack = (pet, stack) => f.api.compressStack(stack);
    const reset = createNativeStackReset(f.actor, f.world);
    for (let iteration = 0; iteration < 3; iteration++) {
      reset.resetScriptStack(0, 0);
      equal(logical(f.main), [20, 0x40000001, 0x4000000b, 0, 0x40000032, -1, 0x40000003]);
      equal(f.main.field98, 0); equal(f.main.field94, 64); equal(f.main.field84, -1);
      assert(f.main.words === f.words); equal(f.words.length, 64);
    }
  });
  await test("script queue: repeated reset and queue compose against stable allocated backing", () => {
    const f = fixture();
    Object.assign(f.actor.execution, { field3030: -1, field302c: 70, field2f94: 1, flag3014: 0 });
    f.world.queueStackWords = (pet, words) => { assert(pet === f.actor); f.api.queueStackWords(words); };
    f.world.compressStack = (pet, stack) => f.api.compressStack(stack);
    const reset = createNativeStackReset(f.actor, f.world);
    for (let iteration = 0; iteration < 3; iteration++) {
      reset.resetScriptStack(1, 0);
      f.api.queueStackWords([7, END]);
      equal(logical(f.main), [0x4000000b, 0, 0x40000014, 2, 7]);
      equal(f.main.field98, 0); equal(f.main.field94, 64);
      assert(f.main.words === f.words); equal(f.words.length, 64);
      equal(f.records.activeStack, "main"); equal(f.records.stackSlots, ["main", "extra", null]);
    }
  });
}
