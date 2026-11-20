import {
  createNativeMemoryDestruction,
  NATIVE_MEMORY_DESTRUCTION_EVIDENCE as evidence,
} from "/petz/native-memory-destruction.js";
import { createNativeRawMemory, NATIVE_RAW_MEMORY_VTABLE } from "/petz/native-raw-memory.js";

function fixture() {
  const handle = {}, scratch = new Uint8Array([0xa5, 0xcc]), library = {};
  const memory = { field0: "derived", field4: scratch, field8: 954, fieldc: 1,
    field10: 0x55, field11: 0xaa, field14: 17, field18: handle, field1c: null };
  const events = [];
  const world = {
    globalUnlock(value) {
      events.push(["unlock", value, memory.field4, memory.fieldc]);
      return false;
    },
    globalFree(value) {
      events.push(["free", value, memory.field18, memory.field8, memory.fieldc]);
      return value;
    },
    deleteRawMemoryLibrary(value, flags) {
      events.push(["library", value, flags, memory.field18, memory.field1c]);
    },
  };
  return { handle, scratch, library, memory, events, world, api: createNativeMemoryDestruction(world) };
}

export default async function runNativeMemoryDestructionTests(test, equal, assert) {
  const same = (a, b) => equal(JSON.stringify(a), JSON.stringify(b));
  const throws = (work, text) => {
    let error;
    try { work(); } catch (caught) { error = caught; }
    assert(error instanceof Error);
    if (text) assert(error.message.includes(text));
    return error;
  };

  await test("Memory destruction: scratch unlock/free are ordered and return values ignored", () => {
    const f = fixture(), writes = [];
    const memory = new Proxy(f.memory, {
      set(target, key, value) { writes.push([key, value]); target[key] = value; return true; },
    });
    equal(f.api.destroy(memory), undefined);
    same(f.events, [["unlock", f.handle, null, 0], ["free", f.handle, f.handle, 954, 0]]);
    same(writes, [["field0", NATIVE_RAW_MEMORY_VTABLE], ["fieldc", 0],
      ["field4", null], ["field18", null], ["field8", 0], ["fieldc", 0]]);
    same([f.memory.field10, f.memory.field11, f.memory.field14], [0x55, 0xaa, 17]);
    same([...f.scratch], [0xa5, 0xcc]);
  });

  await test("Memory destruction: native allocation and lock compose with real browser-owned release hooks", () => {
    const f = fixture(), owned = new Set();
    f.world.getShlGlobals = () => null;
    f.world.globalAlloc = (flags, bytes) => {
      same([flags, bytes], [0x2002, 954]); owned.add(f.handle); return f.handle;
    };
    f.world.globalLock = handle => {
      assert(owned.has(handle)); return f.scratch;
    };
    f.world.globalFree = handle => {
      assert(handle === f.handle); assert(owned.delete(handle)); f.events.push(["release"]);
    };
    const raw = createNativeRawMemory(f.world);
    raw.construct(f.memory);
    raw.allocate(f.memory, 954, 0);
    assert(raw.lock(f.memory, 0, 1) === f.scratch);
    f.api.destroy(f.memory);
    equal(owned.size, 0);
    f.api.destroy(f.memory);
    same(f.events, [["unlock", f.handle, null, 0], ["release"]]);
  });

  await test("Memory destruction: nested locks drain individually but unlock once", () => {
    const f = fixture(), counts = [];
    f.memory.fieldc = 4;
    const memory = new Proxy(f.memory, {
      set(target, key, value) {
        if (key === "fieldc") counts.push(value);
        target[key] = value; return true;
      },
    });
    f.api.destroy(memory);
    same(counts, [3, 2, 1, 0, 0]);
    same(f.events.map(event => event[0]), ["unlock", "free"]);
  });

  await test("Memory destruction: nonpositive locks free without clearing stale field4", () => {
    for (const count of [0, -1, -0x80000000]) {
      const f = fixture();
      f.memory.fieldc = count;
      delete f.world.globalUnlock;
      f.api.destroy(f.memory);
      assert(f.memory.field4 === f.scratch);
      same(f.events, [["free", f.handle, f.handle, 954, count]]);
      equal(f.memory.fieldc, 0);
    }
  });

  await test("Memory destruction: null handle skips all handle fields but still deletes library", () => {
    for (const nil of [null, 0]) {
      const f = fixture();
      f.memory.field18 = nil; f.memory.fieldc = 9; f.memory.field1c = f.library;
      delete f.world.globalUnlock; delete f.world.globalFree;
      f.api.destroy(f.memory);
      same(f.events, [["library", f.library, 1, nil, f.library]]);
      equal(f.memory.field18, nil); equal(f.memory.fieldc, 9); equal(f.memory.field8, 954);
      assert(f.memory.field4 === f.scratch); equal(f.memory.field1c, null);
    }
  });

  await test("Memory destruction: library virtual deleting call follows free and sees live ownership", () => {
    const f = fixture();
    f.memory.field1c = f.library;
    f.world.deleteRawMemoryLibrary = function (library, flags) {
      assert(this === f.world); assert(library === f.library); equal(flags, 1);
      equal(f.memory.field18, null); equal(f.memory.field8, 0);
      assert(f.memory.field1c === f.library);
      f.memory.field1c = {};
    };
    f.api.destroy(f.memory);
    equal(f.memory.field1c, null);
  });

  await test("Memory destruction: unlock may replace handle and hooks before free", () => {
    const f = fixture(), replacement = {}, library = {};
    f.world.globalUnlock = function (handle) {
      assert(this === f.world); assert(handle === f.handle);
      f.memory.field18 = replacement;
      this.globalFree = function (handle) {
        assert(this === f.world); assert(handle === replacement);
        f.memory.field1c = library;
      };
    };
    f.api.destroy(f.memory);
    same(f.events, [["library", library, 1, null, library]]);
  });

  await test("Memory destruction: live re-lock during unlock drains again before freeing", () => {
    const f = fixture();
    let calls = 0;
    f.world.globalUnlock = () => {
      if (++calls === 1) f.memory.fieldc = 2;
    };
    f.api.destroy(f.memory);
    equal(calls, 2); equal(f.memory.fieldc, 0);
    same(f.events.map(event => event[0]), ["free"]);
  });

  await test("Memory destruction: unlock can null handle, suppressing GlobalFree but not resets", () => {
    const f = fixture();
    f.world.globalUnlock = () => { f.memory.field18 = null; };
    delete f.world.globalFree;
    f.api.destroy(f.memory);
    equal(f.memory.field8, 0); equal(f.memory.fieldc, 0); same(f.events, []);
  });

  await test("Memory destruction: XUnlock signed no-op and decrement branches", () => {
    for (const count of [-0x80000000, -1, 0, 2, 0x7fffffff]) {
      const f = fixture();
      f.memory.fieldc = count;
      delete f.world.globalUnlock;
      equal(f.api.unlock(f.memory), undefined);
      equal(f.memory.fieldc, count > 0 ? count - 1 : count);
      assert(f.memory.field4 === f.scratch); assert(f.memory.field18 === f.handle);
      equal(f.memory.field8, 954); equal(f.memory.field0, "derived"); same(f.events, []);
    }
  });

  await test("Memory destruction: XUnlock final decrement calls even with NULL handle", () => {
    for (const handle of [null, 0, {}]) {
      const f = fixture();
      f.memory.field18 = handle;
      f.api.unlock(f.memory);
      same(f.events, [["unlock", handle, null, 0]]);
      equal(f.memory.field18, handle); equal(f.memory.field8, 954);
      f.api.unlock(f.memory);
      equal(f.events.length, 1);
    }
  });

  await test("Memory destruction: callback failures preserve each exact prefix without compensation", () => {
    for (const name of ["globalUnlock", "globalFree", "deleteRawMemoryLibrary"]) {
      const f = fixture(), error = new Error(name);
      f.memory.field1c = f.library;
      f.world[name] = () => { throw error; };
      assert(throws(() => f.api.destroy(f.memory)) === error);
      equal(f.memory.field0, NATIVE_RAW_MEMORY_VTABLE);
      equal(f.memory.field4, null); equal(f.memory.fieldc, 0);
      assert(f.memory.field1c === f.library);
      if (name === "deleteRawMemoryLibrary") {
        equal(f.memory.field18, null); equal(f.memory.field8, 0);
      } else {
        assert(f.memory.field18 === f.handle); equal(f.memory.field8, 954);
      }
      same(f.events.map(event => event[0]), name === "globalUnlock" ? [] :
        name === "globalFree" ? ["unlock"] : ["unlock", "free"]);
    }
  });

  await test("Memory destruction: missing and asynchronous hooks fail only when reached", () => {
    for (const name of ["globalUnlock", "globalFree", "deleteRawMemoryLibrary"]) {
      for (const async of [false, true]) {
        const f = fixture();
        f.memory.field1c = f.library;
        if (async) f.world[name] = () => Promise.resolve();
        else delete f.world[name];
        throws(() => f.api.destroy(f.memory), async ? `synchronous ${name}` : name);
      }
    }
    const f = fixture();
    f.memory.field18 = 0; f.memory.field1c = 0;
    createNativeMemoryDestruction({}).destroy(f.memory);
    equal(f.memory.field1c, 0);
  });

  await test("Memory destruction: invalid records/counts/pointers fail without fabricated fields", () => {
    const api = createNativeMemoryDestruction({});
    for (const value of [null, undefined, [], 1]) {
      throws(() => api.destroy(value), "receiver"); throws(() => api.unlock(value), "receiver");
    }
    for (const count of [undefined, 1.5, 0x80000000, -0x80000001]) {
      throws(() => api.unlock({ fieldc: count }), "signed DWORD");
    }
    const memory = { field18: undefined };
    throws(() => api.destroy(memory), "explicit pointer");
    equal(memory.field0, NATIVE_RAW_MEMORY_VTABLE);
  });

  await test("Memory destruction: native deleting wrapper tests only bit zero and returns receiver", () => {
    for (const flags of [0, 1, 2, 3, 0xfffffffe, 0xffffffff]) {
      const f = fixture();
      f.memory.field1c = f.library;
      f.world.freeRawMemoryObject = function (memory) {
        assert(this === f.world); assert(memory === f.memory);
        equal(memory.field18, null); equal(memory.field1c, null);
        f.events.push(["objectFree"]);
      };
      assert(f.api.deleteMemory(f.memory, flags) === f.memory);
      same(f.events.map(event => event[0]),
        flags & 1 ? ["unlock", "free", "library", "objectFree"] : ["unlock", "free", "library"]);
    }
  });

  await test("Memory destruction: explicit cache unlock then deleting wrapper releases each owner once", () => {
    const f = fixture(), ownedObjects = new Set([f.memory]), ownedHandles = new Set([f.handle]);
    let unlocks = 0;
    f.world.globalUnlock = handle => { assert(handle === f.handle); unlocks++; };
    f.world.globalFree = handle => { assert(ownedHandles.delete(handle)); };
    f.world.freeRawMemoryObject = memory => { assert(ownedObjects.delete(memory)); };
    f.api.unlock(f.memory);
    f.api.deleteMemory(f.memory, 1);
    equal(unlocks, 1); equal(ownedObjects.size, 0); equal(ownedHandles.size, 0);
    same([...f.scratch], [0xa5, 0xcc]);
  });

  await test("Memory destruction: deleting wrapper never compensates failed destructor or object free", () => {
    const f = fixture(), error = new Error("object free");
    let frees = 0;
    f.world.freeRawMemoryObject = () => { frees++; throw error; };
    const original = f.world.globalFree;
    f.world.globalFree = () => { throw error; };
    assert(throws(() => f.api.deleteMemory(f.memory, 1)) === error);
    equal(frees, 0);
    f.world.globalFree = original;
    assert(throws(() => f.api.deleteMemory(f.memory, 1)) === error);
    equal(frees, 1); equal(f.memory.field18, null);
  });

  await test("Memory destruction: deleting wrapper requires reached object-free hook and unsigned flags", () => {
    const f = fixture();
    throws(() => f.api.deleteMemory(f.memory, -1), "unsigned flags");
    same(f.events, []);
    throws(() => f.api.deleteMemory(f.memory, 1), "freeRawMemoryObject");
    equal(f.memory.field18, null);
    f.world.freeRawMemoryObject = () => Promise.resolve();
    throws(() => f.api.deleteMemory(f.memory, 1), "synchronous freeRawMemoryObject");
    delete f.world.freeRawMemoryObject;
    assert(f.api.deleteMemory(f.memory, 2) === f.memory);
  });

  if (typeof process !== "undefined" && process.env?.PETZ5_NATIVE_EXE) {
    await test("Memory destruction: original executable hashes, instruction pins and actual Win32 imports", async () => {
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
      const imports = new Map();
      const directory = imageBase + bytes.readUInt32LE(optional + 104);
      for (let offset = 0; ; offset += 20) {
        const entry = at(directory + offset, 20);
        const names = entry.readUInt32LE(0), dll = entry.readUInt32LE(12);
        if (!dll) break;
        const module = at(imageBase + dll, 64).toString("ascii").split("\0")[0];
        const slots = entry.readUInt32LE(16);
        for (let i = 0; ; i += 4) {
          const name = at(imageBase + names + i, 4).readUInt32LE(0);
          if (!name) break;
          if (!(name & 0x80000000)) {
            imports.set(imageBase + slots + i,
              `${module}:${at(imageBase + name + 2, 80).toString("ascii").split("\0")[0]}`);
          }
        }
      }
      equal(imports.get(0x5a71ac), "KERNEL32.dll:GlobalUnlock");
      equal(imports.get(0x5a71d0), "KERNEL32.dll:GlobalFree");
      equal(imports.get(0x5a73f0), "MSVCRT.dll:free");
      equal(0x441a50 + at(0x441a4c, 4).readInt32LE(0), 0x463fe0);
      // The deleting wrapper's inlined destruction body matches the separately
      // exported destructor through the library-pointer clear, before its epilogue.
      equal(at(0x4419e0, 0x63).toString("hex"), at(0x441a60, 0x63).toString("hex"));
    });
  }
}
