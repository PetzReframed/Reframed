import { compressNativeStack } from "/petz/native-stack-compress.js";

export default async function(test, equal, assert) {
  function fixture(cursor = 2, end = 5, words = [10, 20, 30, 40, 50, 60]) {
    return { words: [...words], savedPositions: [0, 2, 5, -17],
      field84: 2, field90: end, field94: 93, field98: cursor, keep: "untouched" };
  }
  function throws(work, part) {
    let failure;
    try { work(); } catch (error) { failure = error; }
    assert(failure instanceof Error, `Expected ${part}`);
    assert(failure.message.includes(part), failure.message);
  }
  function preservation(stack, work) {
    const words = stack.words, saved = stack.savedPositions;
    const length = words.length;
    const unrelated = [stack.field84, stack.field94, stack.keep, [...saved]];
    work();
    assert(stack.words === words, "Backing allocation identity changed");
    assert(stack.savedPositions === saved, "Saved cursor allocation identity changed");
    equal(stack.words.length, length);
    equal([stack.field84, stack.field94, stack.keep, [...saved]], unrelated);
  }
  await test("stack compress: zero cursor is a true no-op, even with no other fields", () => {
    const reads = [], stack = new Proxy({ field98: 0 }, {
      get(target, key) {
        reads.push(key);
        if (key !== "field98") throw new Error("Unexpected memory read");
        return target[key];
      },
      set() { throw new Error("Unexpected memory write"); },
    });
    equal(compressNativeStack(stack), undefined);
    equal(reads, ["field98"]);
  });
  await test("stack compress: empty and wholly unconsumed stacks preserve all backing memory", () => {
    for (const stack of [fixture(0, 0, []), fixture(0, 0), fixture(0, 6)]) {
      const before = JSON.stringify(stack);
      preservation(stack, () => compressNativeStack(stack));
      equal(JSON.stringify(stack), before);
    }
  });
  await test("stack compress: partial consumption copies forward into overlapping storage", () => {
    const stack = fixture();
    preservation(stack, () => equal(compressNativeStack(stack), undefined));
    equal(stack.words, [30, 40, 50, 40, 50, 60]);
    equal([stack.field98, stack.field90], [0, 3]);
  });
  await test("stack compress: long overlap must not reverse the copy direction", () => {
    const stack = fixture(1, 6);
    preservation(stack, () => compressNativeStack(stack));
    equal(stack.words, [20, 30, 40, 50, 60, 60]);
    equal([stack.field98, stack.field90], [0, 5]);
  });
  await test("stack compress: nonoverlapping suffix copy keeps stale words and capacity", () => {
    const stack = fixture(4, 6);
    preservation(stack, () => compressNativeStack(stack));
    equal(stack.words, [50, 60, 30, 40, 50, 60]);
    equal([stack.field98, stack.field90], [0, 2]);
  });
  await test("stack compress: fully consumed stacks retain words and saved cursor indices", () => {
    const stack = fixture(6, 6);
    preservation(stack, () => compressNativeStack(stack));
    equal(stack.words, [10, 20, 30, 40, 50, 60]);
    equal([stack.field98, stack.field90], [0, 0]);
    equal(stack.savedPositions[stack.field84], 5);
  });
  await test("stack compress: negative remaining count skips all word dereferences", () => {
    const stack = fixture(6, 3);
    delete stack.words;
    compressNativeStack(stack);
    equal([stack.field98, stack.field90], [0, -3]);
    assert(!Object.hasOwn(stack, "words"));
  });
  await test("stack compress: no normalization or validation of unrelated raw fields", () => {
    const stack = { field98: 1, field90: 2, words: [0, 12] };
    for (const name of ["field84", "field94", "savedPositions"]) {
      Object.defineProperty(stack, name, {
        get() { throw new Error(`Unexpected read of ${name}`); },
        set() { throw new Error(`Unexpected write of ${name}`); },
      });
    }
    compressNativeStack(stack);
    equal(stack.words, [12, 12]);
    equal([stack.field98, stack.field90], [0, 1]);
  });
  await test("stack compress: reads each source before its store, then reloads and writes cursors", () => {
    const events = [], raw = fixture(1, 4, [10, 20, 30, 40]);
    raw.words = new Proxy(raw.words, {
      get(target, key) {
        if (/^\d+$/.test(String(key))) events.push(["read word", Number(key)]);
        return target[key];
      },
      set(target, key, value) {
        events.push(["write word", Number(key), value]);
        target[key] = value; return true;
      },
    });
    const stack = new Proxy(raw, {
      get(target, key) { events.push(["read", key]); return target[key]; },
      set(target, key, value) {
        events.push(["write", key, value]); target[key] = value; return true;
      },
    });
    compressNativeStack(stack);
    equal(events, [
      ["read", "field98"], ["read", "field90"], ["read", "words"],
      ["read word", 1], ["write word", 0, 20],
      ["read word", 2], ["write word", 1, 30],
      ["read word", 3], ["write word", 2, 40],
      ["read", "field98"], ["read", "field90"],
      ["write", "field98", 0], ["write", "field90", 3],
    ]);
  });
  await test("stack compress: copy uses captured pointers/count but final scalars are reloaded", () => {
    const stack = fixture(1, 3, [10, 20, 30, 40]);
    const oldWords = stack.words;
    stack.words = new Proxy(oldWords, {
      set(target, key, value) {
        target[key] = value;
        if (key === "0") {
          stack.field98 = 8;
          stack.field90 = 11;
          stack.words = [999];
        }
        return true;
      },
    });
    compressNativeStack(stack);
    equal(oldWords, [20, 30, 30, 40]);
    equal(stack.words, [999]);
    equal([stack.field98, stack.field90], [0, 3]);
  });
  await test("stack compress: final length is computed before writing the zero cursor", () => {
    const raw = fixture(2, 2, []);
    const stack = new Proxy(raw, {
      set(target, key, value) {
        target[key] = value;
        if (key === "field98") target.field90 = 999;
        return true;
      },
    });
    compressNativeStack(stack);
    equal([raw.field98, raw.field90], [0, 0]);
  });
  await test("stack compress: signed subtraction overflow can suppress a copy without memory access", () => {
    for (const [cursor, end, remaining] of [
      [-2147483648, 2147483647, -1],
      [1, -2147483648, 2147483647],
      [2147483647, -2147483648, 1],
    ]) {
      const stack = { field98: cursor, field90: end };
      if (remaining > 1048576) {
        throws(() => compressNativeStack(stack), "budget");
        equal([stack.field98, stack.field90], [cursor, end]);
      } else if (remaining > 0) {
        throws(() => compressNativeStack(stack), "words allocation");
        equal([stack.field98, stack.field90], [cursor, end]);
      } else {
        compressNativeStack(stack);
        equal([stack.field98, stack.field90], [0, remaining]);
      }
    }
  });
  await test("stack compress: scaled source address wraps at 32 bits, not at JS integer width", () => {
    for (const cursor of [-2147483648, -1073741824, 1073741824]) {
      const stack = fixture(cursor, cursor + 2, [-2147483648, 2147483647, 33]);
      preservation(stack, () => compressNativeStack(stack));
      equal(stack.words, [-2147483648, 2147483647, 33]);
      equal([stack.field98, stack.field90], [0, 2]);
    }
  });
  await test("stack compress: negative cursor does not become a JS negative array property", () => {
    const stack = fixture(-1, 0);
    stack.words[-1] = 777;
    throws(() => compressNativeStack(stack), "source words[1073741823]");
    equal([stack.field98, stack.field90], [-1, 0]);
    equal(stack.words[-1], 777);
  });
  await test("stack compress: final subtraction independently wraps signed DWORDs", () => {
    const stack = fixture(1, 2, [10, 20]);
    stack.words = new Proxy(stack.words, {
      set(target, key, value) {
        target[key] = value; stack.field90 = -2147483648; return true;
      },
    });
    compressNativeStack(stack);
    equal([stack.field98, stack.field90], [0, 2147483647]);
  });
  await test("stack compress: malformed late source preserves earlier native writes, without cursor writes", () => {
    for (const words of [[10, 20, 30], [10, 20, 30, undefined], [10, 20, 30, 1.5]]) {
      const stack = fixture(1, 4, words);
      throws(() => preservation(stack, () => compressNativeStack(stack)), "malformed memory");
      equal(stack.words.slice(0, 3), [20, 30, 30]);
      equal([stack.field98, stack.field90], [1, 4]);
      equal(stack.savedPositions, [0, 2, 5, -17]);
    }
  });
  await test("stack compress: backing memory beyond logical end is never inspected", () => {
    const stack = fixture(1, 2, [undefined, -17, NaN, "stale"]);
    preservation(stack, () => compressNativeStack(stack));
    equal(stack.words[0], -17);
    assert(Number.isNaN(stack.words[2]));
    equal(stack.words[3], "stale");
  });
  await test("stack compress: explicit malformed record, DWORD and allocation failures", () => {
    for (const stack of [null, undefined, [], 3, {}, { field98: NaN },
      { field98: 1.5 }, { field98: 2147483648 }, { field98: -2147483649 },
      { field98: 1 }, { field98: 1, field90: 4294967295 },
      { field98: 1, field90: 2, words: {} },
      { field98: 1, field90: 2, words: [] },
      { field98: 1, field90: 2, words: [0, 4294967295] }]) {
      throws(() => compressNativeStack(stack), "malformed memory");
    }
  });
  await test("stack compress: copy budget fails before any word or cursor write", () => {
    const stack = fixture(1, 1048578);
    const before = JSON.stringify(stack);
    throws(() => compressNativeStack(stack), "1048576-word budget");
    equal(JSON.stringify(stack), before);
  });
  await test("stack compress: exhaustive small valid stacks match native forward stores", () => {
    let cases = 0;
    for (let allocation = 0; allocation <= 12; allocation++) {
      for (let end = 0; end <= allocation; end++) {
        for (let cursor = 0; cursor <= end; cursor++) {
          const words = Array.from({ length: allocation }, (_, i) => (i + 1) * 101);
          const expected = [...words];
          if (cursor !== 0) {
            for (let i = 0; i < end - cursor; i++) expected[i] = expected[cursor + i];
          }
          const stack = fixture(cursor, end, words);
          preservation(stack, () => compressNativeStack(stack));
          equal(stack.words, expected);
          equal([stack.field98, stack.field90], [0, end - cursor]);
          cases++;
        }
      }
    }
    equal(cases, 455);
  });
}
