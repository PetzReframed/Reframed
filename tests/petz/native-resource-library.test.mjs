import test from "node:test";
import assert from "node:assert/strict";
import { createHash, webcrypto } from "node:crypto";
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import { createNativeResourceLibrary, createBorrowedNativeResourceLibrary,
  createNativeResourceLibraryStorage, createNativeResourceLibraryPointerStorage,
  NATIVE_RESOURCE_LIBRARY_BASE_VTABLE, NATIVE_RESOURCE_LIBRARY_LARGE_VTABLE } from "../../web/petz/native-resource-library.js";
import { createNativeTextureResourcesFromPayload } from "../../web/petz/native-texture-resources.js";
import { createNativeTextureOwnership, createNativeTextureStorage } from "../../web/petz/native-texture-ownership.js";
import { createNativeTextureDataStorage } from "../../web/petz/native-texture-images.js";
import { createNativeTextureCacheStorage } from "../../web/petz/native-texture-sources.js";
import { createNativeTextureBitmapStorage } from "../../web/petz/native-texture-bitmap.js";
import { createNativeBitmapPaletteTables } from "../../web/petz/native-texture-codec.js";

if (!globalThis.crypto) globalThis.crypto = webcrypto;
function fixture() {
  const events = [], objects = new Set(), pointers = new Set(), queued = [];
  const world = {
    allocateNativeResourceLibraryObject(bytes) {
      assert.equal(this, world); events.push(["object", bytes]);
      const value = createNativeResourceLibraryStorage(new Uint8Array(bytes).fill(0xa5));
      objects.add(value); return value;
    },
    allocateNativeResourceLibraryPointers(bytes) {
      events.push(["pointers", bytes]);
      const value = createNativeResourceLibraryPointerStorage(new Uint8Array(bytes).fill(0xa5));
      pointers.add(value); return value;
    },
    freeNativeResourceLibraryObject(value) {
      events.push(["free-object", value]); assert.ok(objects.delete(value));
    },
    freeNativeResourceLibraryPointers(value) {
      events.push(["free-pointers", value]); assert.ok(pointers.delete(value));
    },
    queueNativeResourceLibraryModule(value) { queued.push(value); },
  };
  return { world, events, objects, pointers, queued, api: createNativeResourceLibrary(world) };
}

test("Large clones exact handle count including terminator, owns arrays not module bytes", () => {
  const f = fixture(), modules = [{ bytes: Uint8Array.of(17) }, {}, {}];
  const source = createBorrowedNativeResourceLibrary(modules);
  const a = f.api.clone(source), b = f.api.clone(a);
  assert.deepEqual(f.events, [["object", 28], ["pointers", 0], ["pointers", 16],
    ["object", 28], ["pointers", 0], ["pointers", 16]]);
  assert.equal(a.field0, NATIVE_RESOURCE_LIBRARY_LARGE_VTABLE);
  assert.deepEqual([a.field8, a.fieldc, a.field14, a.field18], [0, 0, 4, 4]);
  assert.notEqual(a.field10, source.field10); assert.notEqual(a.field10, b.field10);
  assert.equal(f.api.handles(a), a.field10);
  assert.deepEqual(a.field10, [...modules, null]);
  assert.equal(a.field10[0].bytes, modules[0].bytes);
  a.field10[0] = null;
  assert.equal(b.field10[0], modules[0]);
  const handles = b.field10, children = b.field4;
  assert.equal(f.api.deleteLibrary(b, 1), b);
  assert.deepEqual(f.events.slice(-3), [["free-pointers", handles], ["free-pointers", children], ["free-object", b]]);
  assert.equal(b.field0, NATIVE_RESOURCE_LIBRARY_BASE_VTABLE);
  assert.equal(b.field10, null); assert.equal(b.field4, null);
  assert.equal(modules[0].bytes[0], 17); assert.deepEqual(f.queued, []);
  f.api.deleteLibrary(a, 1);
  assert.equal(f.objects.size, 0); assert.equal(f.pointers.size, 0);
});

test("Small copies join a ring; last destructor queues nonnull handles in native order", () => {
  const f = fixture(), first = {}, second = {};
  const root = f.api.constructSmall({}, first, second), a = f.api.clone(root), b = f.api.clone(a);
  assert.deepEqual(f.events.map(e => e.slice(0, 2)), [["object", 28], ["object", 28]]);
  assert.equal(root.field4.field4, a.field4);
  assert.equal(a.field4.field4, b.field4);
  assert.equal(b.field4.field4, root.field4);
  const handles = f.api.handles(root);
  assert.equal(handles, f.api.handles(root));
  root.field10 = second; assert.equal(handles[0], second);
  handles[0] = first; assert.equal(root.field10, first);
  assert.deepEqual([...handles], [first, second, null]);
  f.api.destroy(root); f.api.deleteLibrary(a, 1);
  assert.deepEqual(f.queued, []);
  f.api.deleteLibrary(b, 1);
  assert.deepEqual(f.queued, [first, second]);
  assert.equal(f.objects.size, 0);
});

test("Large recursively clones nonnull children, compresses holes, deletes in forward order", () => {
  const f = fixture(), moduleA = {}, moduleB = {};
  const a = f.api.constructSmall({}, moduleA, null), b = f.api.constructSmall({}, moduleB, 0);
  const source = createBorrowedNativeResourceLibrary([moduleA, moduleB]);
  source.field4 = [a, null, b]; source.field8 = 3; source.fieldc = 7;
  const copy = f.api.clone(source);
  assert.deepEqual([copy.field8, copy.fieldc, copy.field14, copy.field18], [2, 3, 3, 3]);
  assert.equal(copy.field4.length, 3); assert.equal(2 in copy.field4, false);
  assert.deepEqual(f.events.filter(e => e[0] === "pointers"), [["pointers", 12], ["pointers", 12]]);
  f.api.destroy(a); f.api.destroy(b);
  const [copyA, copyB] = copy.field4;
  f.api.deleteLibrary(copy, 1);
  assert.deepEqual(f.queued, [moduleA, moduleB]);
  assert.deepEqual(f.events.filter(e => e[0] === "free-object").map(e => e[1]), [copyA, copyB, copy]);
});

test("no-copy allocation failure, missing/async services and unknown virtuals stay explicit", () => {
  const f = fixture(), source = createBorrowedNativeResourceLibrary([{}]);
  f.world.allocateNativeResourceLibraryObject = () => 0;
  assert.equal(f.api.clone(source), null); assert.deepEqual(f.events, []);
  assert.throws(() => createNativeResourceLibrary({}).clone(source), /allocateNativeResourceLibraryObject/);
  assert.throws(() => createNativeResourceLibrary({
    allocateNativeResourceLibraryObject: () => Promise.resolve({}),
  }).clone(source), /synchronous/);
  assert.throws(() => f.api.clone({ field0: 123 }), /cloneNativeResourceLibraryVirtual/);
  assert.throws(() => f.api.handles({ field0: 123 }), /getNativeResourceLibraryHandlesVirtual/);
  assert.throws(() => f.api.deleteLibrary({ field0: 123 }, 1), /deleteNativeResourceLibraryVirtual/);
  f.world.cloneNativeResourceLibraryVirtual = value => value;
  const unknown = { field0: 123 };
  assert.equal(f.api.clone(unknown), unknown);
});

test("destructor errors retain precise child/array mutation prefix, flags zero does not free receiver", () => {
  const f = fixture(), copy = f.api.clone(createBorrowedNativeResourceLibrary([{}]));
  const handles = copy.field10, children = copy.field4;
  f.world.freeNativeResourceLibraryPointers = value => {
    if (value === children) throw new Error("children release");
    assert.ok(f.pointers.delete(value));
  };
  assert.throws(() => f.api.deleteLibrary(copy, 1), /children release/);
  assert.equal(copy.field10, null); assert.equal(copy.field4, children);
  assert.equal(copy.field0, NATIVE_RESOURCE_LIBRARY_LARGE_VTABLE);
  assert.equal(f.objects.has(copy), true); assert.equal(f.pointers.has(handles), false);
  f.world.freeNativeResourceLibraryPointers = value => assert.ok(f.pointers.delete(value));
  f.api.deleteLibrary(copy, 0);
  assert.equal(f.objects.has(copy), true);
  assert.equal(copy.field0, NATIVE_RESOURCE_LIBRARY_BASE_VTABLE);
  f.api.deleteLibrary(copy, 1); assert.equal(f.objects.size, 0);
});

test("native constructor exceptions unwind completed vectors and receiver, not cloned child pointees", () => {
  for (const allocation of [1, 2]) {
    const f = fixture(), allocate = f.world.allocateNativeResourceLibraryPointers;
    let count = 0;
    const error = Object.assign(new Error("native allocation"), { nativeCode: 1 });
    f.world.allocateNativeResourceLibraryPointers = function (size) {
      if (++count === allocation) throw error;
      return allocate.call(this, size);
    };
    assert.throws(() => f.api.clone(createBorrowedNativeResourceLibrary([{}])), value => value === error);
    assert.equal(f.objects.size, 0); assert.equal(f.pointers.size, 0);
    assert.equal(f.events.at(-1)[0], "free-object");
  }
  const f = fixture(), source = createBorrowedNativeResourceLibrary([{}]);
  const child = f.api.constructSmall({}, {}, null), unknown = { field0: 1 };
  source.field4 = [child, unknown]; source.field8 = 2; source.fieldc = 2;
  f.world.cloneNativeResourceLibraryVirtual = () => {
    throw Object.assign(new Error("native child"), { nativeCode: 3 });
  };
  assert.throws(() => f.api.clone(source), /native child/);
  assert.equal(f.objects.size, 1);
  assert.equal(f.pointers.size, 0);
  // The original raw-pointer vector unwind does not delete the completed child.
  const copiedChild = [...f.objects][0];
  f.api.destroy(child); f.api.deleteLibrary(copiedChild, 1);
  assert.equal(f.objects.size, 0);
});

test("native destructor exceptions unwind vectors/base without deleting subsequent children or receiver", () => {
  const f = fixture(), copy = f.api.clone(createBorrowedNativeResourceLibrary([{}]));
  const oldChildren = copy.field4;
  f.world.freeNativeResourceLibraryPointers(oldChildren);
  const children = f.world.allocateNativeResourceLibraryPointers(8), first = { field0: 1 }, second = { field0: 2 };
  children[0] = first; children[1] = second; copy.field4 = children; copy.field8 = 2; copy.fieldc = 2;
  const deleted = [], error = Object.assign(new Error("native destructor"), { nativeCode: 7 });
  f.world.deleteNativeResourceLibraryVirtual = child => { deleted.push(child); throw error; };
  assert.throws(() => f.api.deleteLibrary(copy, 1), value => value === error);
  assert.deepEqual(deleted, [first]);
  assert.equal(copy.field0, NATIVE_RESOURCE_LIBRARY_BASE_VTABLE);
  assert.equal(copy.field4, null); assert.equal(copy.field10, null);
  assert.equal(f.objects.has(copy), true); assert.equal(f.pointers.size, 0);
  f.api.deleteLibrary(copy, 1);

  const small = f.api.constructSmall({}, {}, {});
  f.world.queueNativeResourceLibraryModule = () => { throw error; };
  assert.throws(() => f.api.destroy(small), value => value === error);
  assert.equal(small.field0, NATIVE_RESOURCE_LIBRARY_BASE_VTABLE);
  assert.equal(small.field4.field0, 0x5a76ac);
});

test("provider validates its opaque root and clones and does not fabricate allocation success", async () => {
  const breedId = `cat-${createHash("sha256").update("test.cat").digest("hex").slice(0, 16)}`;
  const payload = { version: 1, scope: "breed-texture-list", species: "cat", breedId, textures: [],
    modules: ["Catz/Test.cat", "Catz 5 Rez.dll", "Petz 5 Rez.dll"].map(container => ({
      container, size: 1, sha256: "0".repeat(64), resources: [],
    })) };
  const provider = await createNativeTextureResourcesFromPayload({ payload, breedId });
  const other = await createNativeTextureResourcesFromPayload({ payload, breedId });
  const f = fixture();
  Object.assign(f.world, provider.hostServices);
  assert.throws(() => provider.hostServices.getRawMemoryLibrary(provider.library), /allocateNativeResourceLibraryObject/);
  assert.throws(() => f.world.getRawMemoryLibrary(other.library), /foreign/);
  const copy = f.world.getRawMemoryLibrary(provider.library);
  // Known native aggregates can cross the library dispatch boundary; resource
  // access still requires the originating provider's actual module identity.
  const handles = other.hostServices.getRawMemoryLibraryHandles(copy);
  assert.deepEqual(handles, [...provider.modules, null]);
  assert.throws(() => other.hostServices.findResource(handles[0], "TEST", "BMP"), /foreign module/);
  f.world.deleteRawMemoryLibrary(copy, 0);
  assert.equal(f.objects.size, 1); assert.equal(f.pointers.size, 0);
  assert.equal(provider.diagnostics().outstandingLibraries, 1);
  f.world.deleteRawMemoryLibrary(copy, 1);
  assert.equal(provider.diagnostics().outstandingLibraries, 0);
  assert.throws(() => f.world.deleteRawMemoryLibrary(copy, 1), /foreign/);
  f.world.allocateNativeResourceLibraryObject = () => null;
  assert.equal(f.world.getRawMemoryLibrary(provider.library), null);
  assert.equal(provider.diagnostics().libraryClones, 1);
});

test("real imported provider -> source construction -> pixel lock -> destruction owns five real library clones", async context => {
  const root = fileURLToPath(new URL("../..", import.meta.url));
  const python = process.env.PETZ_TEST_PYTHON ?? join(root, ".venv", "Scripts", "python.exe");
  if (!existsSync(join(root, "resources", "petz", "index.json")) || !existsSync(python)) {
    context.skip("Imported resources or project interpreter unavailable"); return;
  }
  const result = spawnSync(python, ["-c",
    "import json; from server.petz.import_assets import load_project_assets; from server.petz.native_texture_resources import native_texture_resource_packet; s=load_project_assets(); print(json.dumps(native_texture_resource_packet(s,next(iter(s.breeds)))))"],
  { cwd: root, encoding: "utf8", maxBuffer: 24 * 1024 * 1024 });
  assert.equal(result.status, 0, result.stderr);
  const payload = JSON.parse(result.stdout);
  const provider = await createNativeTextureResourcesFromPayload({ payload, breedId: payload.breedId });
  const declared = payload.textures.find(item => item.name === "HAIR6");
  assert.ok(declared);
  const resource = payload.modules.flatMap(item => item.resources).find(item => item.name.toUpperCase() === "HAIR6");
  const original = Uint8Array.from(Buffer.from(resource.encoded, "base64"));
  const header = new DataView(original.buffer);
  assert.deepEqual([header.getInt32(18, true), header.getInt32(22, true)], [128, 128]);
  const palette = original.slice(54, 1078), tables = createNativeBitmapPaletteTables(palette);
  const f = fixture(), heap = new Set(), handles = new Set();
  const cache = { field0: null, field4: 0, field8: 0 }, world = f.world;
  Object.assign(world, provider.hostServices, {
    getShlGlobals: () => ({ flag18: 0, field518: provider.modules[2], field52c: 0, field520: 0 }),
    updateInitGasGuage() {},
    getLastError: () => 0,
    getRawMemoryErrorState: () => ({ code: 0, parameter: "", previousCode: 0 }),
    reportRawMemoryDiagnostic() {},
    getNativeTextureCache: () => cache,
    allocateNativeTextureCache: bytes => createNativeTextureCacheStorage(new Uint8Array(bytes)),
    getNativeBitmapDibPalette: () => palette,
    getNativeBitmapPaletteLookup: () => tables.lookup,
    getNativeBitmapColorMap: () => tables.colorMap,
    allocateNativePetConstruction(size) {
      const bytes = new Uint8Array(size);
      const value = size === 0x150 ? createNativeTextureBitmapStorage(bytes)
        : size === 0x184 ? createNativeTextureDataStorage(bytes) : bytes;
      heap.add(value); return value;
    },
    freeNativePetConstruction(value) { assert.ok(heap.delete(value)); },
    globalAlloc(_flags, size) {
      const handle = { bytes: new Uint8Array(size), locks: 0 }; handles.add(handle); return handle;
    },
    globalLock(handle) { handle.locks++; return handle.bytes; },
    globalUnlock(handle) { handle.locks--; },
    globalFree(handle) { assert.equal(handle.locks, 0); assert.ok(handles.delete(handle)); },
  });
  assert.throws(() => world.getRawMemoryLibrary({ ...provider.library }), /foreign/);
  assert.throws(() => world.deleteRawMemoryLibrary(provider.library, 1), /borrowed/);
  const owners = createNativeTextureOwnership(world);
  const texture = createNativeTextureStorage(new Uint8Array(0x144)); heap.add(texture);
  owners.constructSource(texture, provider.library, new TextEncoder().encode("art\\textures\\HAIR6.bmp\0"),
    128, 128, 1, -1);
  assert.equal(provider.diagnostics().libraryClones, 2);
  assert.notEqual(texture.field124, texture.field134.field150);
  const pixels = owners.lockPixels(texture);
  const expected = new Uint8Array(128 * 128), start = header.getUint32(10, true);
  for (let y = 0; y < 128; y++) for (let x = 0; x < 128; x++) {
    const index = original[start + (127 - y) * 128 + x];
    expected[y * 128 + x] = index === 0 ? 245 : index === 255 ? 247 : index;
  }
  assert.deepEqual(pixels, expected);
  assert.equal(provider.diagnostics().libraryClones, 5);
  assert.equal(provider.diagnostics().libraryDeletes, 3);
  assert.equal(provider.diagnostics().outstandingLibraries, 2);
  owners.unlockPixels(texture); owners.destroy(texture);
  assert.equal(provider.diagnostics().libraryDeletes, 5);
  assert.equal(provider.diagnostics().outstandingLibraries, 0);
  assert.equal(provider.diagnostics().outstandingLoads, 0);
  assert.equal(provider.diagnostics().loads, provider.diagnostics().releases);
  assert.equal(f.objects.size, 0); assert.equal(f.pointers.size, 0);
  assert.deepEqual(f.events.filter(item => item[0] === "pointers").map(item => item[1]),
    [0, 16, 0, 16, 0, 16, 0, 16, 0, 16]);
  assert.equal(heap.size, 0); assert.equal(handles.size, 0);
  assert.equal(cache.field0[0].fieldc, null);
  assert.deepEqual(f.queued, []);
  const ref = world.findResource(provider.modules[0], "HAIR6", "BMP") ??
    world.findResource(provider.modules[1], "HAIR6", "BMP") ?? world.findResource(provider.modules[2], "HAIR6", "BMP");
  assert.ok(ref);
  assert.equal(createHash("sha256").update(original).digest("hex"), resource.sha256);
});
