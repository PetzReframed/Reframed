import { createNativeSoundNames, NativeSoundNameError } from "/petz/native-sound-names.js";

export default async function(test, equal, assert) {
  function fixture(lines = ["header\n", "bark.wav\n", "purr.wav\n"], fields = {}) {
    const events = [], buffers = [];
    const memory = { cursor: 0 };
    const actor = { execution: { field1c: 2, field20: memory, field2c: "Sounds", ...fields } };
    const shared = { value: "old" };
    const world = {
      rewindSoundList(a, m) {
        assert(a === actor && this === world);
        events.push(["rewind", m]);
        m.cursor = 0;
      },
      lockSoundList(a, m, first, second) {
        assert(a === actor && this === world);
        events.push(["lock", m, first, second]);
        m.locked = true;
      },
      readSoundListLine(a, m, buffer, size) {
        assert(a === actor && this === world);
        events.push(["read", m, size, buffer.value]);
        buffers.push(buffer);
        if (m.cursor < lines.length) buffer.value = lines[m.cursor++];
        return null;
      },
      unlockSoundList(a, m) {
        assert(a === actor && this === world);
        events.push(["unlock", m]);
        m.locked = false;
      },
      getSoundNameBuffer(a) {
        assert(a === actor && this === world);
        events.push(["shared"]);
        return shared;
      },
    };
    return { actor, memory, shared, world, events, buffers, api: createNativeSoundNames(actor, world) };
  }
  function throws(work, text) {
    let error;
    try { work(); } catch (caught) { error = caught; }
    assert(error instanceof Error, `Expected ${text}`);
    assert(error.message.includes(text), error.message);
    return error;
  }
  await test("native sound names: header plus id+1 reads, rewind/lock/unlock order", () => {
    const f = fixture();
    assert(f.api.getSoundName(1) === f.shared);
    equal(f.shared.value, "Sounds\\purr.wav");
    equal(f.events.map(e => e[0]), ["rewind", "lock", "read", "read", "read", "unlock", "shared"]);
    equal(f.events[1].slice(2), [false, false]);
    equal(f.events.filter(e => e[0] === "read").map(e => e.slice(2)),
      [[260, undefined], [260, "header\n"], [260, "bark.wav\n"]]);
    assert(f.buffers.every(buffer => buffer === f.buffers[0]));
    equal(f.memory.cursor, 3);
    equal(f.memory.locked, false);
    f.api.getSoundName(0);
    equal(f.shared.value, "Sounds\\bark.wav");
    equal(f.memory.cursor, 2);
  });
  await test("native sound names: C byte strings, literal separator and LF-only truncation", () => {
    for (const [prefix, line, result] of [
      ["", "a", "\\a"],
      [" Sounds ", " bark.wav \r\n", " Sounds \\ bark.wav \r"],
      ["Sounds\\", "a\r", "Sounds\\\\a\r"],
      ["dir\nignored", "name\n", "dir"],
      ["dir\0\u1000", "name\0\u1000", "dir\\name"],
      ["\xff", "\x80\t ", "\xff\\\x80\t "],
      ["dir", "\n", "dir\\"],
      ["dir", "\r", "dir\\\r"],
    ]) {
      const f = fixture(["header", line], { field2c: prefix });
      equal(f.api.getSoundName(0).value, result);
    }
  });
  await test("native sound names: aliases remain shared across actors, APIs and caller writes", () => {
    const f = fixture();
    const first = f.api.getSoundName(0);
    first.value = "caller changed";
    equal(f.shared.value, "caller changed");
    const other = { execution: { field1c: 1, field20: { cursor: 0 }, field2c: "Other" } };
    const world = {
      rewindSoundList(a, m) { m.cursor = 0; },
      lockSoundList() {},
      readSoundListLine(a, m, buffer) { buffer.value = m.cursor++ ? "second" : "header"; },
      unlockSoundList() {},
      getSoundNameBuffer() { return f.shared; },
    };
    const second = createNativeSoundNames(other, world).getSoundName(0);
    assert(first === second);
    equal(first.value, "Other\\second");
    assert(createNativeSoundNames(f.actor, f.world).getSoundName(1) === first);
    equal(second.value, "Sounds\\purr.wav");
  });
  await test("native sound names: each native pointer read sees callback replacement", () => {
    const f = fixture(), pointers = [{}, {}, {}, {}], seen = [];
    f.world.rewindSoundList = (a, m) => {
      assert(m === f.memory);
      a.execution.field20 = pointers[0];
    };
    f.world.lockSoundList = (a, m, x, y) => {
      seen.push(m);
      equal([x, y], [false, false]);
      a.execution.field20 = pointers[1];
    };
    let read = 0;
    f.world.readSoundListLine = (a, m, buffer) => {
      seen.push(m);
      buffer.value = read ? "name" : "header";
      a.execution.field20 = pointers[++read + 1];
    };
    f.world.unlockSoundList = (a, m) => {
      seen.push(m);
      a.execution.field2c = "changed";
    };
    equal(f.api.getSoundName(0).value, "changed\\name");
    assert(seen.every((m, i) => m === pointers[i]));
  });
  await test("native sound names: unsigned count and id with native error precedence", () => {
    for (const absent of [null, 0]) {
      const f = fixture([], { field20: absent, field1c: "bad" });
      throws(() => f.api.getSoundName(-1), "Sound list not initialized?!");
      equal(f.events, []);
    }
    for (const id of [-1, 0x100000000, 1.5, NaN, "0", undefined]) {
      const f = fixture();
      throws(() => f.api.getSoundName(id), "unsigned soundId");
      equal(f.events, []);
    }
    for (const count of [-1, 0x100000000, 1.5, undefined]) {
      const f = fixture([], { field1c: count });
      throws(() => f.api.getSoundName(0), "unsigned field1c");
    }
    for (const [count, id] of [[0, 0], [2, 2], [2, 0x80000000], [0xffffffff, 0xffffffff]]) {
      const f = fixture([], { field1c: count });
      throws(() => f.api.getSoundName(id), "Bad sound number?!");
      equal(f.events, []);
    }
    const high = fixture(undefined, { field1c: 0xffffffff });
    equal(high.api.getSoundName(0).value, "Sounds\\bark.wav");
    const highId = fixture([], { field1c: 0xffffffff });
    highId.world.rewindSoundList = () => { throw new Error("accepted high unsigned id"); };
    throws(() => highId.api.getSoundName(0xfffffffe), "accepted high unsigned id");
  });
  await test("native sound names: ignored read returns, uninitialized buffer and retained writes", () => {
    const f = fixture(["header only"]);
    equal(f.api.getSoundName(0).value, "Sounds\\header only");
    const uninitialized = fixture([]);
    throws(() => uninitialized.api.getSoundName(0), "initialized line buffer");
    equal(uninitialized.memory.locked, true);
    const ignored = fixture();
    ignored.world.readSoundListLine = () => "not a buffer write";
    throws(() => ignored.api.getSoundName(0), "initialized line buffer");
    const overwritten = fixture([undefined, "valid"]);
    equal(overwritten.api.getSoundName(0).value, "Sounds\\valid");
    for (const line of ["", "\0not reached"]) {
      const empty = fixture(["header", line]);
      throws(() => empty.api.getSoundName(0), "szBuffer is zero length");
      equal(empty.memory.locked, true);
      equal(empty.shared.value, "old");
      equal(empty.events.map(e => e[0]), ["rewind", "lock", "read", "read"]);
    }
  });
  await test("native sound names: reached domains and proven local capacity, without global guess", () => {
    for (const line of [null, 5, {}, "\u1000", "x".repeat(260)]) {
      const f = fixture(["header", line]);
      throws(() => f.api.getSoundName(0), typeof line === "string" && line.length === 260
        ? "260-byte projection buffer" : "byte-string");
      equal(f.memory.locked, true);
    }
    const boundary = fixture(["header", "x".repeat(259) + "\0ignored"], { field2c: "p".repeat(1024) });
    equal(boundary.api.getSoundName(0).value, "p".repeat(1024) + "\\" + "x".repeat(259));
    for (const prefix of [undefined, 7, "\u1000"]) {
      const f = fixture(undefined, { field2c: prefix });
      throws(() => f.api.getSoundName(0), "field2c byte-string");
      equal(f.memory.locked, false);
      equal(f.shared.value, "old");
    }
    const f = fixture();
    f.shared.value = undefined;
    equal(f.api.getSoundName(0).value, "Sounds\\bark.wav");
  });
  await test("native sound names: callbacks stay lazy, synchronous and failure-preserving", () => {
    for (const name of ["rewindSoundList", "lockSoundList", "readSoundListLine", "unlockSoundList", "getSoundNameBuffer"]) {
      for (const behavior of ["missing", "throw", "async"]) {
        const f = fixture();
        if (behavior === "missing") f.world[name] = null;
        else f.world[name] = () => {
          f.actor.changed = true;
          if (behavior === "throw") throw new Error(`failure ${name}`);
          return Promise.resolve();
        };
        throws(() => f.api.getSoundName(0), name);
        if (behavior !== "missing") equal(f.actor.changed, true);
        equal(f.shared.value, "old");
        if (name === "readSoundListLine" || name === "unlockSoundList") equal(f.memory.locked, true);
      }
    }
    const invalid = fixture();
    invalid.world.getSoundNameBuffer = () => null;
    throws(() => invalid.api.getSoundName(0), "shared sound-name buffer");
    equal(invalid.memory.locked, false);
  });
  await test("native sound names: post-unlock buffer mutation and partial shared writes survive", () => {
    const f = fixture();
    f.world.unlockSoundList = () => { f.buffers[0].value = "\u1000"; };
    throws(() => f.api.getSoundName(0), "line buffer byte-string");
    equal(f.shared.value, "Sounds\\");
    const changed = fixture();
    changed.world.unlockSoundList = () => { changed.buffers[0].value = "new\r\n"; };
    equal(changed.api.getSoundName(0).value, "Sounds\\new\r");
    const writes = fixture(), seen = [];
    let value = "old";
    Object.defineProperty(writes.shared, "value", {
      get: () => value,
      set(next) {
        seen.push(next);
        if (seen.length === 3) throw new Error("caller write failure");
        value = next;
      },
    });
    throws(() => writes.api.getSoundName(0), "caller write failure");
    equal(seen, ["Sounds", "Sounds\\", "Sounds\\bark.wav\n"]);
    equal(writes.shared.value, "Sounds\\");
  });
  await test("native sound names: only native Exceptf branches throw the exported error type", () => {
    for (const [f, id, message] of [
      [fixture([], { field20: null }), 0, "Sound list not initialized?!"],
      [fixture(), 2, "Bad sound number?!: 2 (2 nsounds)"],
      [fixture(["header", ""]), 0, "szBuffer is zero length"],
    ]) {
      const error = throws(() => f.api.getSoundName(id), message);
      assert(error instanceof NativeSoundNameError);
      equal(error.message, `Native sound names ${message}.`);
    }
    for (const [f, id, message] of [
      [fixture(), -1, "unsigned soundId"],
      [fixture([], { field1c: -1 }), 0, "unsigned field1c"],
      [fixture([]), 0, "initialized line buffer"],
      [fixture(["header", "\u1000"]), 0, "byte-string"],
      [fixture(["header", "x".repeat(260)]), 0, "projection buffer"],
    ]) {
      const error = throws(() => f.api.getSoundName(id), message);
      assert(!(error instanceof NativeSoundNameError));
    }
    const f = fixture();
    const original = new Error("callback observation failure");
    f.world.readSoundListLine = () => { throw original; };
    assert(throws(() => f.api.getSoundName(0), original.message) === original);
    assert(!(original instanceof NativeSoundNameError));
    equal(f.memory.locked, true);
  });
}
