import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import test from "node:test";
import assert from "node:assert/strict";
import { createNativeMemoryLoading } from "../../web/petz/native-memory-loading.js";
import { createNativeRawMemory, NATIVE_RAW_MEMORY_VTABLE } from "../../web/petz/native-raw-memory.js";
import { createNativeBallzHeader } from "../../web/petz/native-ballz-header.js";
import { createNativeResourceModuleRegistry, registerNativeResourceModules } from "../../web/petz/native-texture-resources.js";

function fixture(input = [65, 13, 10, 66, 13, 67]) {
  const bytes = Uint8Array.from(input), events = [], base = {}, own = {}, sound = {}, extra = {};
  const globals = { flag18: 0, field38: "Game\\", field518: base,
    field528: [sound], field52c: 1, field51c: [extra], field520: 1 };
  const state = { parameter: "", code: 0, previousCode: -1 };
  const memory = { field0: NATIVE_RAW_MEMORY_VTABLE, field4: null, field8: 0, fieldc: 0,
    field18: null, field1c: null };
  const resources = new Map([[base, bytes]]), files = new Map();
  const world = {
    getShlGlobals() { assert.equal(this, world); return globals; },
    updateInitGasGuage() {},
    getRawMemoryErrorState() { return state; },
    reportRawMemoryDiagnostic(...args) { events.push(["diagnostic", ...args]); },
    getLastError() { events.push(["last-error"]); return 0; },
    getRawMemoryLibraryHandles(lib) { assert.equal(lib, own); return [own, null]; },
    findResource(module, name, type) {
      assert.equal(this, world); events.push(["find", module, name, type]);
      return resources.has(module) ? { bytes: resources.get(module) } : null;
    },
    sizeofResource(module, resource) { events.push(["size", module]); return resource.bytes.length; },
    loadResource(module, resource) { events.push(["resource-load", module]); return resource; },
    lockResource(handle) { events.push(["resource-lock"]); return handle.bytes; },
    freeResource(handle) { events.push(["resource-free", handle]); },
    globalAlloc(flags, size) {
      assert.equal(this, world); events.push(["allocate", flags, size]);
      return { bytes: new Uint8Array(size).fill(0x7f) };
    },
    globalLock(handle) { events.push(["memory-lock"]); return handle.bytes; },
    globalUnlock(handle) { events.push(["memory-unlock", handle]); },
    globalFree(handle) { events.push(["memory-free", handle]); },
    fopen(path, mode) {
      assert.equal(this, world); events.push(["open", path, mode]);
      return files.has(path) ? { bytes: files.get(path), position: 0, flagc: 0 } : null;
    },
    fseek(file, offset, origin) {
      events.push(["seek", offset, origin]);
      file.position = (origin === 2 ? file.bytes.length : 0) + offset;
      return 0;
    },
    ftell(file) { events.push(["tell"]); return file.position; },
    fread(destination, size, count, file) {
      events.push(["read", size, count]);
      assert.equal(size, 1);
      const length = Math.min(count, file.bytes.length - file.position);
      destination.set(file.bytes.subarray(file.position, file.position + length));
      file.position += length;
      return length;
    },
    fclose(file) { events.push(["close", file]); return 0; },
  };
  return { bytes, events, base, own, sound, extra, globals, state, memory, resources, files, world,
    api: createNativeMemoryLoading(world) };
}
const loaded = f => [...f.memory.field18.bytes];
const labels = f => f.events.map(e => e[0]);
const nativeError = code => Object.assign(new Error("native"), { nativeCode: code });

// A Dachshund's struggle sound (its sound list's rows 400-405, dh/sounds/dh_struggle01.wav and on) asked of the game's
// resource modules as the original asks: the name after the last backslash is the whole path. No module holds such a
// name, so the library search misses, the file is not found either, and the load answers 14 for the sound player to
// report, as the original does, instead of stopping the game.
test("a sound path with forward slashes is a miss in every module and on disk, not a failure", () => {
  const f = fixture(), registry = createNativeResourceModuleRegistry(), host = registry.hostServices;
  const module = { container: "Dogz 5 Snd.dll", size: 1, sha256: "sounds" };
  registerNativeResourceModules(registry, [{ module, resources: [{ metadata: { container: module.container, type: "WAV",
    name: "DH_STRUGGLE01", size: 1, offset: 0, language: "1033", sha256: "0" }, bytes: Uint8Array.of(1) }] }]);
  Object.assign(f.globals, { field518: module, field528: [module], field52c: 1, field51c: [], field520: 0 });
  f.world.findResource = (...args) => { f.events.push(["find", ...args.slice(1)]); return host.findResource(...args); };
  assert.equal(f.api.load(f.memory, "dh/sounds/dh_struggle01.wav", "rb", 4, 0), 14);
  assert.deepEqual(f.events.filter(e => e[0] === "find").map(e => e[1]), ["dh/sounds/dh_struggle01", "dh/sounds/dh_struggle01"]);
  assert.ok(f.events.some(e => e[0] === "open" && e[1] === "Game\\dh/sounds/dh_struggle01.wav"));
  assert.throws(() => f.api.load(f.memory, "dh/sounds/dh_struggle01.wav", "rb", 4, 1), error => error.nativeCode === 14);
});

test("binary library load copies exact bytes, strips zero-init flag, ignores append-NUL flag", () => {
  const f = fixture();
  assert.equal(f.api.load(f.memory, "Resource\\DOG.bhd", "rb", 5, true), 0);
  assert.deepEqual(loaded(f), [...f.bytes]);
  assert.equal(f.memory.field8, 6); assert.equal(f.memory.field4, null); assert.equal(f.memory.fieldc, 0);
  assert.deepEqual(f.events.find(e => e[0] === "allocate"), ["allocate", 0x2002, 6]);
  assert.deepEqual(f.events.find(e => e[0] === "find").slice(2), ["DOG", "bhd"]);
  assert.equal(labels(f).includes("open"), false);
  assert.ok(labels(f).indexOf("resource-free") < labels(f).indexOf("memory-unlock"));
});

test("library text strips every CR, preserves LF and embedded NUL, and appends one NUL", () => {
  const f = fixture([13, 65, 13, 10, 0, 66, 13]);
  assert.equal(f.api.loadLibrary(f.memory, "DATA.LNZ", "rt", 0), 0);
  assert.deepEqual(loaded(f), [65, 10, 0, 66, 0]);
  assert.equal(f.memory.field8, 5);
});

test("mode uses literal second byte, not inferred binary extension or case-folded B", () => {
  for (const mode of ["r", "rB", "r+b"]) {
    const f = fixture(); f.api.loadLibrary(f.memory, "DATA.BHD", mode, 0);
    assert.deepEqual(loaded(f), [65, 10, 66, 67, 0]);
  }
});

test("disk-first load uses actual file and append flag, no resource lookup", () => {
  const f = fixture();
  f.globals.flag18 = 1; f.files.set("Game\\DOG.bhd", f.bytes);
  assert.equal(f.api.load(f.memory, "DOG.bhd", "rb", 5, 1), 0);
  assert.deepEqual(loaded(f), [...f.bytes, 0]);
  assert.deepEqual(labels(f).slice(0, 6), ["open", "seek", "tell", "seek", "allocate", "memory-lock"]);
  assert.equal(labels(f).includes("find"), false);
});

test("library-first disk fallback emits only the native fallback diagnostic", () => {
  const f = fixture(); f.resources.clear(); f.files.set("Game\\DOG.bhd", f.bytes);
  assert.equal(f.api.load(f.memory, "DOG.bhd", "rb", 0, 1), 0);
  assert.deepEqual(f.events.filter(e => e[0] === "diagnostic").at(-1),
    ["diagnostic", 4, 0x63e6c4, "DOG.bhd"]);
  assert.equal(f.state.previousCode, 4); assert.equal(f.state.code, 0);
});

test("disk-first fallback uses library without external-file diagnostic", () => {
  const f = fixture(); f.globals.flag18 = 1;
  assert.equal(f.api.load(f.memory, "DOG.bhd", "rb", 0, 0), 0);
  assert.equal(labels(f)[0], "open");
  assert.equal(labels(f).includes("diagnostic"), false);
});

test("all failures return14 or throw14, never return last backend error", () => {
  for (const throwing of [0, 1]) {
    const f = fixture(); f.resources.clear();
    const work = () => f.api.load(f.memory, "missing.bhd", "rb", 0, throwing);
    if (throwing) {
      assert.throws(work, e => e.nativeCode === 14 && e.parameter === "missing.bhd");
      assert.equal(f.state.code, 14);
    } else {
      assert.equal(work(), 14); assert.equal(f.state.code, 0);
    }
    assert.equal(f.state.previousCode, 4);
  }
});

test("backend flag exclusions occur before any path, memory or IO access beyond receiver", () => {
  const api = createNativeMemoryLoading({});
  assert.equal(api.loadFile({}, undefined, undefined, 0x10), 6);
  assert.equal(api.loadLibrary({}, undefined, undefined, 8), 14);
  assert.equal(api.loadLibrary({}, null, undefined, 0), 14);
  assert.equal(api.loadLibrary({}, "", undefined, 0), 14);
  for (const flags of [0, 0x18]) {
    const f = fixture();
    assert.equal(f.api.loadLibrary(f.memory, "DOG.bhd", "rb", flags), 0);
  }
});

test("XLoad frees an old handle before reading search preference and preserves library", () => {
  const f = fixture(), old = { bytes: new Uint8Array(3) };
  Object.assign(f.memory, { field18: old, field4: old.bytes, fieldc: 2, field8: 3, field1c: f.own });
  f.resources.set(f.own, f.bytes);
  f.api.load(f.memory, "DOG.bhd", "rb", 0, 0);
  assert.deepEqual(labels(f).slice(0, 3), ["memory-unlock", "memory-free", "find"]);
  assert.equal(f.memory.field1c, f.own);
});

test("file short read closes then zero-fills through live allocation size, without error", () => {
  const f = fixture(); f.files.set("Game\\A", f.bytes);
  f.world.fread = destination => { destination.set([1, 2]); return 2; };
  f.api.loadFile(f.memory, "A", "rb", 0);
  assert.deepEqual(loaded(f), [1, 2, 0, 0, 0, 0]);
  assert.ok(labels(f).indexOf("close") < labels(f).indexOf("memory-unlock"));
});

test("file error bit catches live ErrorType, clears code, closes/unlocks/frees in order", () => {
  const f = fixture(); f.files.set("Game\\A", f.bytes);
  const read = f.world.fread;
  f.world.fread = (...args) => { const result = read(...args); args[3].flagc = 0x20; return result; };
  assert.equal(f.api.loadFile(f.memory, "A", "rb", 0), 8);
  assert.equal(f.state.code, 0); assert.equal(f.state.previousCode, 8);
  assert.equal(f.state.parameter, "A"); assert.equal(f.memory.field18, null);
  assert.deepEqual(labels(f).slice(-4), ["diagnostic", "close", "memory-unlock", "memory-free"]);
});

test("file allocation native error still closes and calls XFree, without unlocking nonexistent handle", () => {
  const f = fixture(); f.files.set("Game\\A", f.bytes);
  f.world.globalAlloc = () => null;
  assert.equal(f.api.loadFile(f.memory, "A", "rb", 0), 1);
  assert.equal(f.memory.field18, null); assert.equal(f.memory.field8, 0);
  assert.equal(labels(f).includes("close"), true); assert.equal(labels(f).includes("memory-unlock"), false);
});

test("pre-allocation seek/tell exceptions lie outside the file catch", () => {
  const f = fixture(); f.files.set("Game\\A", f.bytes);
  f.world.ftell = () => { f.state.code = 8; throw nativeError(8); };
  assert.throws(() => f.api.loadFile(f.memory, "A", "rb", 0), e => e.nativeCode === 8);
  assert.equal(labels(f).includes("close"), false); assert.equal(f.state.code, 8);
});

test("ordinary provider errors never masquerade as recoverable file/library misses", () => {
  for (const backend of ["loadFile", "loadLibrary"]) {
    const f = fixture(), error = new Error("host bug");
    f.files.set("Game\\A", f.bytes);
    f.world.globalAlloc = () => { throw error; };
    assert.throws(() => f.api[backend](f.memory, "A", "rb", 0), e => e === error);
    assert.equal(labels(f).includes("close"), false);
    assert.equal(f.state.previousCode, -1);
  }
});

test("library resource failure records error5 and deliberately does no cleanup", () => {
  for (const cause of ["empty", "null"]) {
    const f = fixture();
    if (cause === "empty") f.resources.set(f.base, new Uint8Array());
    else f.world.loadResource = () => null;
    assert.equal(f.api.loadLibrary(f.memory, "A.bhd", "rb", 0), 5);
    assert.equal(f.state.parameter, "-1"); assert.equal(f.state.previousCode, 5);
    assert.equal(labels(f).includes("resource-free"), false);
  }
});

test("library ErrorType after lock retains memory and resource without invented finally", () => {
  const f = fixture();
  f.world.lockResource = () => { f.state.code = 8; throw nativeError(8); };
  assert.equal(f.api.loadLibrary(f.memory, "A.bhd", "rb", 0), 8);
  assert.equal(f.memory.fieldc, 1); assert.equal(f.memory.field4, f.memory.field18.bytes);
  assert.equal(labels(f).includes("memory-unlock"), false);
  assert.equal(labels(f).includes("resource-free"), false);
});

test("file and library catches retain their different error-global store order", () => {
  for (const backend of ["loadFile", "loadLibrary"]) {
    const f = fixture(), stores = [];
    f.files.set("Game\\A", f.bytes);
    f.world.getRawMemoryErrorState = () => new Proxy(f.state, {
      set(target, name, value) { stores.push([name, value]); target[name] = value; return true; },
    });
    f.world.globalAlloc = () => { f.state.code = 12; throw nativeError(99); };
    assert.equal(f.api[backend](f.memory, "A", "rb", 0), 12);
    assert.deepEqual(stores, backend === "loadFile"
      ? [["previousCode", 12], ["code", 0]] : [["code", 0], ["previousCode", 12]]);
  }
});

test("native diagnostic side effects change the thrown/returned code, not the captured exception payload", () => {
  const f = fixture(); f.resources.clear();
  f.world.reportRawMemoryDiagnostic = () => { f.state.code = 19; };
  assert.equal(f.api.loadLibrary(f.memory, "A", "rb", 0), 19);
  assert.equal(f.state.previousCode, 19); assert.equal(f.state.code, 0);
});

test("library text source remains live across allocation (no source cloning)", () => {
  const f = fixture([65, 13, 66]);
  const allocate = f.world.globalAlloc;
  f.world.globalAlloc = function (...args) { f.bytes[0] = 67; return allocate.apply(this, args); };
  f.api.loadLibrary(f.memory, "A.lnz", "rt", 0);
  assert.deepEqual(loaded(f), [67, 66, 0]);
});

test("binary copy preserves forward DWORD overlap rather than typed-array memmove", () => {
  const backing = Uint8Array.from([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
  const f = fixture();
  f.resources.set(f.base, backing.subarray(0, 8));
  f.world.globalAlloc = () => ({ bytes: backing.subarray(2) });
  f.api.loadLibrary(f.memory, "A.bhd", "rb", 0);
  assert.deepEqual([...backing], [1, 2, 1, 2, 3, 4, 3, 4, 7, 8]);
});

test("owner module success bypasses all global lookup and retains module identity", () => {
  const f = fixture(), moduleOut = {}, resourceOut = {};
  f.resources.set(f.own, f.bytes);
  f.world.getShlGlobals = () => assert.fail("global lookup");
  f.api.findResource("C:\\pets\\DOG.bhd", moduleOut, resourceOut, [f.own, null]);
  assert.equal(moduleOut.value, f.own); assert.deepEqual(resourceOut.value.bytes, f.bytes);
  assert.equal(labels(f).includes("last-error"), false);
});

test("WAV search overrides even successful base result and then falls through to general modules", () => {
  const f = fixture(), moduleOut = {}, resourceOut = {};
  f.resources.set(f.extra, Uint8Array.of(9));
  f.api.findResource("BARK.wav", moduleOut, resourceOut, null);
  assert.deepEqual(f.events.filter(e => e[0] === "find").map(e => e[1]), [f.base, f.sound, f.extra]);
  assert.equal(moduleOut.value, f.extra);
});

test("no WAV modules preserves successful base result and non-WAV skips WAV list", () => {
  for (const path of ["BARK.WAV", "DOG.bhd"]) {
    const f = fixture(); f.globals.field52c = 0;
    f.api.findResource(path, {}, {}, null);
    assert.equal(f.events.filter(e => e[0] === "find").length, 1);
  }
});

test("module lists and counts reload live after a miss", () => {
  const f = fixture(), result = {};
  f.resources.clear(); f.resources.set(f.own, f.bytes);
  const find = f.world.findResource;
  f.world.findResource = function (...args) {
    const found = find.apply(this, args);
    if (args[0] === f.extra) {
      f.globals.field51c = [f.extra, f.own]; f.globals.field520 = 2;
    }
    return found;
  };
  f.api.findResource("A.bhd", {}, result, null);
  assert.equal(result.value.bytes, f.bytes);
});

test("resource names use last backslash and last dot only, preserving native odd paths", () => {
  for (const [path, name, type] of [
    ["C:\\a.b\\dog.tar.bhd", "dog.tar", "bhd"],
    ["a/b.dog.bhd", "a/b.dog", "bhd"],
    ["a.b\\", "a", "b\\"],
    ["DOG", "DOG", ""],
  ]) {
    const f = fixture(); f.api.findResource(path, {}, {}, null);
    assert.deepEqual(f.events[0].slice(2), [name, type]);
  }
});

test("fopen prefixes relative and single-root paths verbatim but preserves drive/UNC paths", () => {
  for (const [path, expected] of [
    ["DOG.bhd", "Game\\DOG.bhd"], ["\\DOG.bhd", "Game\\\\DOG.bhd"],
    ["C:DOG.bhd", "C:DOG.bhd"], ["\\\\host\\DOG.bhd", "\\\\host\\DOG.bhd"],
  ]) {
    const f = fixture(); assert.equal(f.api.loadFile(f.memory, path, "rb", 0), 6);
    assert.deepEqual(f.events[0], ["open", expected, "rb"]);
  }
});

test("unknown allocation/free vtables require explicit dispatch; overrides retain world binding", () => {
  const f = fixture(); f.memory.field0 = { address: 0x5a94b4 };
  assert.throws(() => f.api.loadLibrary(f.memory, "A.bhd", "rb", 0), /allocateRawMemory/);
  f.world.allocateRawMemory = function (memory, size, flags) {
    assert.equal(this, f.world); assert.equal(memory, f.memory);
    createNativeRawMemory(f.world).allocate(memory, size, flags);
  };
  assert.equal(f.api.loadLibrary(f.memory, "A.bhd", "rb", 0), 0);
  assert.throws(() => f.api.load(f.memory, "A.bhd", "rb", 0, 0), /freeRawMemory/);
});

test("async/missing platform services fail explicitly without fictional resources", () => {
  for (const value of [null, undefined, () => Promise.resolve(null)]) {
    const f = fixture(); f.world.findResource = value;
    assert.throws(() => f.api.loadLibrary(f.memory, "A.bhd", "rb", 0), /findResource/);
    assert.equal(f.state.previousCode, -1);
  }
});

test("BHD default now performs real lookup, resource copy, header validation and map construction", () => {
  const f = fixture(), header = new Uint8Array(0xc66), view = new DataView(header.buffer);
  for (const [offset, value] of [[0, 0xc66], [2, 14], [4, 15], [6, 67], [0xac, 1], [0xae, 3]]) {
    view.setInt16(offset, value, true);
  }
  view.setInt32(12, 3, true);
  f.resources.set(f.base, header);
  Object.assign(f.world, {
    allocateNativePetConstruction: size => size === 32 ? {} : new Array(size / 4),
    freeNativePetConstruction() {},
  });
  const node = { field164: null, field10: null, field14: "Resource\\", field118: "DOG",
    field138: [], field13c: 0, field140: 0, field144: [], field148: 0, field14c: 0 };
  createNativeBallzHeader({}, f.world).load(node);
  assert.deepEqual(node.field138, [0, 0, 0]); assert.deepEqual(node.field144, [9998, 9998, 9998]);
  assert.equal(node.field164.fieldc, 0);
  assert.notEqual(node.field164.field18.bytes, header);
  assert.equal(labels(f).includes("resource-free"), true);
});

test('WAV fallback reads live shared Shell module pointer vector and reloads it after lookup',()=>{
 const f=fixture(),heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),first=heap.hostServices.allocateNativePetConstruction(8),second=heap.hostServices.allocateNativePetConstruction(8),next={};
 heap.writePointer(first,0,f.sound);heap.writePointer(first,4,f.extra);heap.writePointer(second,0,f.sound);heap.writePointer(second,4,next);f.globals.field528=first;f.globals.field52c=2;const seen=[],resource={};
 f.world.findResource=(module,name,type)=>{seen.push(module);assert.equal(name,'KPLAY1');assert.equal(type,'WAV');if(module===f.sound)f.globals.field528=second;return module===next?resource:null;};
 const module={},out={};f.api.findResource('\\ptzfiles\\cat\\kplay1.WAV'.replace('kplay1','KPLAY1'),module,out,null);assert.deepEqual(seen,[f.base,f.sound,next]);assert.equal(module.value,next);assert.equal(out.value,resource);
});
