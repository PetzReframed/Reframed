import { saveNativeStackState, restoreNativeStackState } from "/petz/native-stack-state.js";

export default async function(test, equal, assert) {
  function fixture() {
    return { field4: 0, savedStates: [], savedWords: [],
      field58: -2147483648, savedPositions: [0, 1, 2, 3, 4, 5, 6, 7, 8, 2147483647],
      field84: -1, field88: -23, field8c: 42, field90: 3, field94: 99, field98: 2,
      words: [10, -2147483648, 2147483647, "inert tail"], keep: "untouched" };
  }
  const snapshot = stack => [stack.field58, ...stack.savedPositions.slice(0, 10),
    stack.field84, stack.field88, stack.field8c, stack.field90, stack.field94, stack.field98, stack.words];
  function throws(work, part) {
    let failure;
    try { work(); } catch (error) { failure = error; }
    assert(failure instanceof Error, `Expected ${part}`);
    assert(failure.message.includes("malformed memory"), failure.message);
    assert(failure.message.includes(part), failure.message);
  }
  await test("stack state: saves the entire 18-DWORD header and live words, not just a cursor", () => {
    const stack = fixture(), header = snapshot(stack), words = stack.words;
    const positions = stack.savedPositions, states = stack.savedStates, data = stack.savedWords;
    equal(saveNativeStackState(stack), undefined);
    equal(stack.field4, 1);
    equal(stack.savedStates, [header]);
    equal(stack.savedWords, [[10, -2147483648, 2147483647]]);
    equal(snapshot(stack), header);
    assert(stack.words === words && stack.savedPositions === positions);
    assert(stack.savedStates === states && stack.savedWords === data);
    assert(stack.savedWords[0] !== words);
    assert(stack.savedStates[0][17] === words);
    stack.words[0] = 30;
    stack.savedPositions[9] = -9;
    equal(stack.savedWords[0][0], 10);
    equal(stack.savedStates[0][10], 2147483647);
  });
  await test("stack state: restores header first, retains all arrays, backing tail and unrelated data", () => {
    const stack = fixture(), header = snapshot(stack);
    const words = stack.words, positions = stack.savedPositions;
    const states = stack.savedStates, data = stack.savedWords;
    saveNativeStackState(stack);
    const savedHeader = states[0], savedData = data[0];
    stack.words.fill(55);
    stack.savedPositions.fill(66);
    for (const name of ["field58", "field84", "field88", "field8c", "field90", "field94", "field98"]) {
      stack[name] = -777;
    }
    equal(restoreNativeStackState(stack), undefined);
    equal(snapshot(stack), header);
    equal(stack.words, [10, -2147483648, 2147483647, 55]);
    equal([stack.field4, stack.keep], [0, "untouched"]);
    equal([states, data], [[null], [null]]);
    assert(stack.words === words && stack.savedPositions === positions);
    assert(stack.savedStates === states && stack.savedWords === data);
    equal(savedHeader, header);
    equal(savedData, [10, -2147483648, 2147483647]);
  });
  await test("stack state: 18th header DWORD restores the original +9c pointer before data", () => {
    const stack = fixture(), oldWords = stack.words;
    saveNativeStackState(stack);
    const replacement = [80, 81, 82, 83, 84];
    stack.words = replacement;
    oldWords[0] = 75;
    restoreNativeStackState(stack);
    assert(stack.words === oldWords);
    equal(replacement, [80, 81, 82, 83, 84]);
    equal(oldWords, [10, -2147483648, 2147483647, "inert tail"]);
  });
  await test("stack state: ten nested snapshots use +4, independently of cursor depth +84", () => {
    const stack = fixture();
    for (let i = 0; i < 10; i++) {
      stack.field84 = i - 1;
      stack.words[0] = i;
      saveNativeStackState(stack);
    }
    equal([stack.field4, stack.field84], [10, 8]);
    throws(() => saveNativeStackState(stack), "depth");
    equal(stack.field4, 10);
    for (let i = 9; i >= 0; i--) {
      restoreNativeStackState(stack);
      equal([stack.field4, stack.field84, stack.words[0]], [i, i - 1, i]);
    }
    equal(stack.savedStates, Array(10).fill(null));
    equal(stack.savedWords, Array(10).fill(null));
  });
  await test("stack state: depth-zero underflow is written before the invalid slot fails", () => {
    const stack = fixture(), header = snapshot(stack);
    throws(() => restoreNativeStackState(stack), "depth");
    equal(stack.field4, -1);
    equal(snapshot(stack), header);
    stack.field4 = -2147483648;
    throws(() => restoreNativeStackState(stack), "depth");
    equal(stack.field4, 2147483647);
  });
  await test("stack state: empty and wrapped zero lengths never dereference word allocations", () => {
    for (const end of [0, 0x40000000, -2147483648, -1073741824]) {
      const stack = fixture();
      stack.field90 = end;
      stack.words = null;
      saveNativeStackState(stack);
      equal(stack.savedWords, [[]]);
      stack.field90 = 99;
      restoreNativeStackState(stack);
      equal(stack.field90, end);
      equal(stack.words, null);
    }
  });
  await test("stack state: signed field90 uses the low 30 bits for both copy lengths", () => {
    for (const end of [0x40000003, -2147483645, -1073741821]) {
      const stack = fixture();
      stack.field90 = end;
      saveNativeStackState(stack);
      equal(stack.savedWords[0], [10, -2147483648, 2147483647]);
      stack.words[0] = 77;
      restoreNativeStackState(stack);
      equal([stack.field90, stack.words[0]], [end, 10]);
    }
  });
  await test("stack state: save malformed reached cells preserve allocations and copied prefixes", () => {
    const stack = fixture();
    stack.words[1] = 2147483648;
    throws(() => saveNativeStackState(stack), "signed DWORD");
    equal(stack.field4, 0);
    equal(stack.savedStates[0], snapshot(stack));
    equal(stack.savedWords[0].length, 3);
    equal(stack.savedWords[0][0], 10);
    assert(!(1 in stack.savedWords[0]));
    stack.savedPositions = [1, 2];
    throws(() => saveNativeStackState(stack), "savedPositions[2]");
    equal(stack.savedStates[0].slice(0, 3), [-2147483648, 1, 2]);
    equal(stack.field4, 0);
  });
  await test("stack state: restore fails in order after depth/header/free and partial word copy", () => {
    const stack = fixture(), header = snapshot(stack);
    saveNativeStackState(stack);
    stack.words.length = 2;
    stack.words.fill(88);
    stack.field90 = 0;
    throws(() => restoreNativeStackState(stack), "destination words[2]");
    equal(stack.field4, 0);
    equal(snapshot(stack), header);
    equal(stack.savedStates, [null]);
    equal(stack.savedWords[0], [10, -2147483648, 2147483647]);
    equal(stack.words, [10, -2147483648]);
  });
  await test("stack state: restore bounds header reads and retains prior header stores", () => {
    const stack = fixture();
    stack.field4 = 1;
    stack.savedStates = [[100, 101, 102]];
    const header = stack.savedStates[0];
    throws(() => restoreNativeStackState(stack), "saved header[3]");
    equal(stack.field4, 0);
    equal(stack.field58, 100);
    equal(stack.savedPositions.slice(0, 4), [101, 102, 2, 3]);
    assert(stack.savedStates[0] === header);
  });
  await test("stack state: positive huge masked counts are bounded after the header copy", () => {
    const stack = fixture();
    stack.field90 = -1;
    throws(() => saveNativeStackState(stack), "1048576-word budget");
    equal(stack.field4, 0);
    equal(stack.savedStates[0], snapshot(stack));
    equal(stack.savedWords, []);
    stack.field4 = 1;
    throws(() => restoreNativeStackState(stack), "1048576-word budget");
    equal(stack.field4, 0);
    equal(stack.savedStates, [null]);
  });
  await test("stack state: aliased header, cursor cells and data copy forward without cloning", () => {
    const stack = fixture(), header = snapshot(stack);
    stack.field4 = 1;
    stack.savedStates = [header];
    stack.savedWords = [header];
    stack.savedPositions = header;
    stack.words = header;
    header[17] = header;
    restoreNativeStackState(stack);
    assert(stack.savedPositions === header && stack.words === header);
    // Inline +5c..+80 writes overlap header[0..9], and the subsequent data
    // copy sees those writes. A detached pre-copy would give different data.
    equal(header.slice(0, 10), [0, 1, 2, 3, 4, 5, 6, 7, 8, 2147483647]);
    equal(stack.field58, -2147483648);
    equal([stack.savedStates, stack.savedWords], [[null], [null]]);
  });
  await test("stack state: aliased live words/cursor storage sees restored cursor cells before data", () => {
    const stack = fixture();
    stack.words = stack.savedPositions;
    saveNativeStackState(stack);
    stack.savedPositions.fill(42);
    stack.savedWords[0][1] = 75;
    restoreNativeStackState(stack);
    assert(stack.words === stack.savedPositions);
    equal(stack.savedPositions, [0, 75, 2, 3, 4, 5, 6, 7, 8, 2147483647]);
  });
  await test("stack state: malformed records and missing required fields are explicit errors", () => {
    for (const bad of [null, [], 7]) throws(() => saveNativeStackState(bad), "stack record");
    const stack = fixture();
    delete stack.field58;
    throws(() => saveNativeStackState(stack), "field58");
    equal(stack.savedStates[0].length, 18);
    equal(stack.field4, 0);
    stack.field4 = 1.5;
    throws(() => restoreNativeStackState(stack), "signed DWORD");
  });
  await test("stack state: native restore order writes depth, header, frees header, data, frees data", () => {
    const events = [], raw = fixture();
    raw.words = new Proxy(raw.words, {
      set(target, key, value) {
        events.push(["word", Number(key), value]);
        target[key] = value; return true;
      },
    });
    for (const name of ["savedStates", "savedWords"]) {
      raw[name] = new Proxy(raw[name], {
        set(target, key, value) {
          events.push([name, Number(key), value === null ? null : "allocation"]);
          target[key] = value; return true;
        },
      });
    }
    const stack = new Proxy(raw, {
      set(target, key, value) {
        events.push([key, key === "words" ? "pointer" : value]);
        target[key] = value; return true;
      },
    });
    saveNativeStackState(stack);
    equal(events, [["savedStates", 0, "allocation"], ["savedWords", 0, "allocation"], ["field4", 1]]);
    events.length = 0;
    restoreNativeStackState(stack);
    equal(events, [
      ["field4", 0], ["field58", -2147483648], ["field84", -1],
      ["field88", -23], ["field8c", 42], ["field90", 3], ["field94", 99],
      ["field98", 2], ["words", "pointer"], ["savedStates", 0, null],
      ["word", 0, 10], ["word", 1, -2147483648], ["word", 2, 2147483647],
      ["savedWords", 0, null],
    ]);
  });
  await test("stack state: save reloads field90 after allocation without growing that allocation", () => {
    const stack = fixture();
    stack.field90 = 1;
    stack.savedWords = new Proxy([], {
      set(target, key, value) {
        target[key] = value;
        stack.field90 = 2;
        return true;
      },
    });
    throws(() => saveNativeStackState(stack), "destination words[1]");
    equal(stack.savedStates[0][14], 1);
    equal(stack.savedWords[0], [10]);
    equal(stack.field4, 0);
  });
  await test("stack state: each data copy captures its pointers and observes subsequent source reads", () => {
    const stack = fixture();
    saveNativeStackState(stack);
    const backing = stack.words, source = stack.savedWords[0], replacement = [90, 91, 92];
    stack.savedStates[0][17] = new Proxy(backing, {
      set(target, key, value) {
        target[key] = value;
        if (key === "0") {
          source[1] = -55;
          stack.words = replacement;
        }
        return true;
      },
    });
    restoreNativeStackState(stack);
    equal(backing, [10, -55, 2147483647, "inert tail"]);
    assert(stack.words === replacement);
    equal(replacement, [90, 91, 92]);
  });
  await test("stack state: pointer is validated only after all 17 scalar header writes", () => {
    const stack = fixture();
    saveNativeStackState(stack);
    stack.savedStates[0][17] = 17;
    stack.field58 = 99;
    throws(() => restoreNativeStackState(stack), "words pointer");
    equal([stack.field4, stack.field58], [0, -2147483648]);
    assert(stack.savedStates[0] !== null);
    const missing = fixture();
    missing.field4 = 1;
    missing.savedStates = [snapshot(missing).slice(0, 17)];
    throws(() => restoreNativeStackState(missing), "saved header[17]");
  });
}
