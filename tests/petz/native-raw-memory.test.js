import {
  createNativeRawMemory, NATIVE_RAW_MEMORY_VTABLE,
  NATIVE_RAW_MEMORY_EVIDENCE as evidence,
} from "/petz/native-raw-memory.js";

function fixture() {
  const memory = { field0: "stale", field4: "oldPointer", field8: 77, fieldc: 0,
    field10: 0xcc, field11: 0xcc, field12: 0xcc, field13: 0xcc,
    field14: 88, field18: null, field1c: "oldLibrary" };
  const events = [], state = {}, handle = {}, scratch = { bytes: new Uint8Array([0xa5, 0xcc]) };
  const world = {
    getShlGlobals() { events.push(["globals"]); return null; },
    updateInitGasGuage(globals) { events.push(["gauge", globals]); },
    getRawMemoryLibrary(libraries) { events.push(["library", libraries]); return "library"; },
    freeRawMemory(receiver) { events.push(["free", receiver.field18]); receiver.field18 = null; },
    globalAlloc(flags, bytes) { events.push(["alloc", flags, bytes]); return handle; },
    getLastError() { events.push(["lastError", memory.field18, memory.field8]); return 5; },
    globalLock(value) { events.push(["lock", value, memory.fieldc]); return scratch; },
    getRawMemoryErrorState() { events.push(["errorState"]); return state; },
    reportRawMemoryDiagnostic(...args) { events.push(["diagnostic", ...args]); },
  };
  return { memory, events, state, handle, scratch, world, api: createNativeRawMemory(world) };
}

export default async function runNativeRawMemoryTests(test, equal, assert) {
  const same = (a, b) => equal(JSON.stringify(a), JSON.stringify(b));
  const throws = (work, text) => {
    let error;
    try { work(); } catch (caught) { error = caught; }
    assert(error instanceof Error);
    if (text) assert(error.message.includes(text));
    return error;
  };

  await test("Raw memory: constructor exact field ordering and byte-only +10", () => {
    const f = fixture(), writes = [];
    const memory = new Proxy(f.memory, {
      set(target, name, value) { writes.push([name, value]); target[name] = value; return true; },
    });
    assert(f.api.construct(memory, null) === memory);
    same(writes, [["field0", NATIVE_RAW_MEMORY_VTABLE], ["field4", null], ["field8", 0],
      ["fieldc", 0], ["field14", 0], ["field10", 0], ["field18", null], ["field1c", null]]);
    same([memory.field11, memory.field12, memory.field13], [0xcc, 0xcc, 0xcc]);
    same(f.events, [["globals"]]);
  });

  await test("Raw memory: globals reloaded before gauge, library published last", () => {
    const f = fixture(), first = {}, second = {}, library = {};
    let count = 0;
    f.world.getShlGlobals = function () {
      assert(this === f.world);
      equal(f.memory.field1c, "oldLibrary");
      return ++count === 1 ? first : second;
    };
    f.world.updateInitGasGuage = function (globals) {
      assert(this === f.world); assert(globals === second);
      equal(f.memory.field0, NATIVE_RAW_MEMORY_VTABLE);
      f.world.getRawMemoryLibrary = value => {
        assert(value === library); equal(f.memory.field1c, "oldLibrary"); return "newLibrary";
      };
    };
    f.api.construct(f.memory, library);
    equal(count, 2); equal(f.memory.field1c, "newLibrary");
  });

  await test("Raw memory: second globals NULL still reaches gauge boundary", () => {
    const f = fixture();
    let count = 0;
    f.world.getShlGlobals = () => ++count === 1 ? {} : null;
    f.api.construct(f.memory, 0);
    same(f.events, [["gauge", null]]);
    equal(f.memory.field1c, null);
  });

  await test("Raw memory: constructor callback failures preserve initialization prefix", () => {
    for (const where of ["getShlGlobals", "updateInitGasGuage", "getRawMemoryLibrary"]) {
      const f = fixture(), error = new Error(where);
      f.world.getShlGlobals = () => ({});
      f.world[where] = () => { throw error; };
      assert(throws(() => f.api.construct(f.memory, {})) === error);
      equal(f.memory.field18, null); equal(f.memory.field8, 0);
      equal(f.memory.field1c, "oldLibrary");
    }
  });

  await test("Raw memory: scratch sequence allocates 954 with flags 2002 then locks without zeroing", () => {
    const f = fixture();
    f.api.construct(f.memory);
    equal(f.api.allocate(f.memory, 0x3ba, 0), undefined);
    assert(f.api.lock(f.memory, 0, 1) === f.scratch);
    equal(f.memory.field8, 954); equal(f.memory.fieldc, 1);
    assert(f.memory.field18 === f.handle); assert(f.memory.field4 === f.scratch);
    same(f.scratch.bytes, new Uint8Array([0xa5, 0xcc]));
    same(f.events, [["globals"], ["alloc", 0x2002, 954], ["lock", f.handle, 1]]);
  });

  await test("Raw memory: allocation flag bits and signed minimum do not change recorded size", () => {
    for (const flags of [0, 1, 2, 3, 0xfffffffc, 0xffffffff]) {
      for (const size of [-0x80000000, -1, 0, 1, 2, 0x7fffffff]) {
        const f = fixture();
        f.api.allocate(f.memory, size, flags);
        same(f.events, [["alloc", 0x2002 | ((flags & 1) ? 0x40 : 0) |
          ((flags & 2) ? 0x100 : 0), Math.max(1, size)]]);
        equal(f.memory.field8, size);
        equal(f.memory.field4, "oldPointer");
      }
    }
  });

  await test("Raw memory: existing handle virtual free precedes allocation and observes live world", () => {
    const f = fixture(), old = {};
    f.memory.field18 = old;
    f.world.freeRawMemory = function (memory) {
      assert(this === f.world); assert(memory === f.memory);
      assert(memory.field18 === old);
      memory.field8 = 123; memory.field4 = null;
      this.globalAlloc = (flags, bytes) => {
        equal(memory.field8, 123); assert(memory.field18 === old);
        same([flags, bytes], [0x2002, 954]); return f.handle;
      };
    };
    f.api.allocate(f.memory, 954, 0);
    assert(f.memory.field18 === f.handle); equal(f.memory.field8, 954);
  });

  await test("Raw memory: free and OS allocation errors retain distinct prefixes", () => {
    for (const where of ["freeRawMemory", "globalAlloc"]) {
      const f = fixture(), error = new Error(where), old = {};
      f.memory.field18 = old;
      f.world[where] = () => { throw error; };
      assert(throws(() => f.api.allocate(f.memory, 954, 0)) === error);
      equal(f.memory.field8, 77);
      assert(f.memory.field18 === (where === "freeRawMemory" ? old : null));
    }
  });

  await test("Raw memory: null allocation publishes handle before GetLastError and error globals", () => {
    for (const nil of [null, 0]) {
      const f = fixture();
      f.world.globalAlloc = () => nil;
      const error = throws(() => f.api.allocate(f.memory, -9, 0));
      same(f.events, [["lastError", nil, 77], ["errorState"],
        ["diagnostic", 0x63ac58, 0x63e678, 0x141, 1]]);
      same(f.state, { parameter: "-9", code: 1 });
      same([error.nativeCode, error.code, error.parameter], [1, 1, "-9"]);
      equal(f.memory.field18, nil); equal(f.memory.field8, 77);
    }
  });

  await test("Raw memory: GetLastError can change live handle before failure retest", () => {
    const f = fixture();
    f.world.globalAlloc = () => null;
    f.world.getLastError = () => { f.memory.field18 = f.handle; };
    f.api.allocate(f.memory, 954, 0);
    equal(f.memory.field8, 954); same(f.state, {});
  });

  await test("Raw memory: allocation diagnostics precede reloading thrown native code", () => {
    const f = fixture();
    f.world.globalAlloc = () => null;
    f.world.reportRawMemoryDiagnostic = () => {
      same(f.state, { parameter: "954", code: 1 }); f.state.code = 23;
    };
    equal(throws(() => f.api.allocate(f.memory, 954, 0)).nativeCode, 23);
    equal(f.memory.field8, 77);
  });

  await test("Raw memory: failing allocation error callbacks do not roll back handle/global writes", () => {
    for (const where of ["getLastError", "getRawMemoryErrorState", "reportRawMemoryDiagnostic"]) {
      const f = fixture(), error = new Error(where);
      f.world.globalAlloc = () => null;
      f.world[where] = () => { throw error; };
      assert(throws(() => f.api.allocate(f.memory, 954, 0)) === error);
      equal(f.memory.field18, null); equal(f.memory.field8, 77);
      same(f.state, where === "reportRawMemoryDiagnostic" ? { parameter: "954", code: 1 } : {});
    }
  });

  await test("Raw memory: null handle lock returns without touching pointer/count or callbacks", () => {
    for (const nil of [null, 0]) {
      const memory = { field18: nil };
      Object.defineProperty(memory, "fieldc", { get() { throw new Error("unreachable"); } });
      equal(createNativeRawMemory({}).lock(memory, 0, 1), nil);
    }
  });

  await test("Raw memory: repeated lock increments count without relocking; bool arguments unused", () => {
    const f = fixture();
    f.memory.field18 = f.handle; f.memory.fieldc = 1; f.memory.field4 = f.scratch;
    delete f.world.globalLock;
    assert(f.api.lock(f.memory, {}, {}) === f.scratch);
    equal(f.memory.fieldc, 2); same(f.events, []);
  });

  await test("Raw memory: lock count comparison is signed after DWORD wrapping", () => {
    for (const [before, after, osCalls] of [[-2, -1, 1], [-1, 0, 1], [0, 1, 1],
      [1, 2, 0], [0x7ffffffe, 0x7fffffff, 0], [0x7fffffff, -0x80000000, 1]]) {
      const f = fixture();
      f.memory.field18 = f.handle; f.memory.fieldc = before;
      f.api.lock(f.memory, false, true);
      equal(f.memory.fieldc, after); equal(f.events.length, osCalls);
    }
  });

  await test("Raw memory: lock captures handle before count publication then returns live pointer", () => {
    const f = fixture();
    f.memory.field18 = f.handle;
    let count = 0;
    Object.defineProperty(f.memory, "fieldc", {
      get: () => count, set(value) { count = value; f.memory.field18 = "changed"; },
    });
    f.world.globalLock = handle => { assert(handle === f.handle); return f.scratch; };
    assert(f.api.lock(f.memory) === f.scratch);
    equal(f.memory.field18, "changed");
  });

  await test("Raw memory: null lock reports live size before decrementing live count", () => {
    const f = fixture();
    f.memory.field18 = f.handle;
    f.world.globalLock = () => { f.memory.field8 = 99; return null; };
    f.world.reportRawMemoryDiagnostic = (...args) => {
      same(args, [0x63e6a0, 99]);
      equal(f.memory.field4, null); equal(f.memory.fieldc, 1);
      f.memory.fieldc = -0x80000000; f.memory.field4 = "callbackPointer";
    };
    equal(f.api.lock(f.memory), "callbackPointer");
    equal(f.memory.fieldc, 0x7fffffff);
  });

  await test("Raw memory: ordinary null lock returns null with restored count, no last-error/throw", () => {
    for (const nil of [null, 0]) {
      const f = fixture();
      f.memory.field18 = f.handle; f.world.globalLock = () => nil;
      equal(f.api.lock(f.memory), nil); equal(f.memory.fieldc, 0);
      same(f.events, [["diagnostic", 0x63e6a0, 77]]);
    }
  });

  await test("Raw memory: lock failures preserve increment and only publish completed OS result", () => {
    for (const where of ["globalLock", "reportRawMemoryDiagnostic"]) {
      const f = fixture(), error = new Error(where);
      f.memory.field18 = f.handle; f.world.globalLock = () => null;
      f.world[where] = () => { throw error; };
      assert(throws(() => f.api.lock(f.memory)) === error);
      equal(f.memory.fieldc, 1);
      equal(f.memory.field4, where === "globalLock" ? "oldPointer" : null);
    }
  });

  await test("Raw memory: missing and asynchronous callbacks fail only when reached", () => {
    const f = fixture();
    delete f.world.getShlGlobals;
    throws(() => f.api.construct(f.memory), "getShlGlobals");
    equal(f.memory.field1c, "oldLibrary"); equal(f.memory.field18, null);
    f.world.globalAlloc = () => Promise.resolve(f.handle);
    throws(() => f.api.allocate(f.memory, 954, 0), "synchronous globalAlloc");
    equal(f.memory.field18, null);
    f.memory.field18 = f.handle;
    f.world.globalLock = () => Promise.resolve(f.scratch);
    throws(() => f.api.lock(f.memory), "synchronous globalLock");
    equal(f.memory.fieldc, 1); equal(f.memory.field4, null);
  });

  await test("Raw memory: null receivers and invalid native scalar inputs are rejected", () => {
    const f = fixture();
    throws(() => f.api.construct(null), "receiver");
    throws(() => f.api.allocate(null, 954, 0), "receiver");
    throws(() => f.api.lock(null), "receiver");
    for (const size of [undefined, 1.5, 0x80000000]) {
      throws(() => f.api.allocate(f.memory, size, 0), "signed DWORD");
    }
    throws(() => f.api.allocate(f.memory, 954, -1), "unsigned flags");
    f.memory.field18 = f.handle; f.memory.fieldc = undefined;
    throws(() => f.api.lock(f.memory), "signed DWORD");
    same(f.events, []);
  });

  if (typeof process !== "undefined" && process.env?.PETZ5_NATIVE_EXE) {
    await test("Raw memory: original executable range hashes, vtable and instruction pins", async () => {
      const { readFile } = await import("node:fs/promises");
      const { createHash } = await import("node:crypto");
      const bytes = await readFile(process.env.PETZ5_NATIVE_EXE);
      const hash = data => createHash("sha256").update(data).digest("hex");
      equal(hash(bytes), evidence.executableSha256);
      const pe = bytes.readUInt32LE(0x3c), optional = pe + 24;
      const imageBase = bytes.readUInt32LE(optional + 28);
      const sections = optional + bytes.readUInt16LE(pe + 20);
      const at = (address, length) => {
        const rva = address - imageBase;
        for (let i = 0; i < bytes.readUInt16LE(pe + 6); i++) {
          const section = sections + i * 40;
          const start = bytes.readUInt32LE(section + 12), size = bytes.readUInt32LE(section + 16);
          if (rva >= start && rva + length <= start + size) {
            const offset = bytes.readUInt32LE(section + 20) + rva - start;
            return bytes.subarray(offset, offset + length);
          }
        }
        throw new Error(`No PE section for ${address.toString(16)}`);
      };
      for (const [start, end, sha256] of evidence.ranges) equal(hash(at(start, end - start)), sha256);
      for (const [address, hex] of evidence.pins) equal(at(address, hex.length / 2).toString("hex"), hex);
    });
  }
}
