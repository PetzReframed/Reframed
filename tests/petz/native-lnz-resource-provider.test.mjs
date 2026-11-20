import test from "node:test";
import assert from "node:assert/strict";
import { createHash, webcrypto } from "node:crypto";
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { spawnSync } from "node:child_process";
import {
  createNativeLnzResourcesFromPayload, createNativeTextureResourcesFromPayload, loadNativeLnzResources,
} from "../../web/petz/native-texture-resources.js";
import { createNativeLnzResource, createNativeLnzResourceStorage } from "../../web/petz/native-lnz-resource.js";
import { createNativeLnzParser } from "../../web/petz/native-lnz-parser.js";
import {
  createNativeResourceLibraryStorage, createNativeResourceLibraryPointerStorage,
  NATIVE_RESOURCE_LIBRARY_LARGE_VTABLE,
} from "../../web/petz/native-resource-library.js";
import { NativeRandom } from "../../web/petz/goal-selection.js";

if (!globalThis.crypto) globalThis.crypto = webcrypto;
const hash = bytes => createHash("sha256").update(bytes).digest("hex");
const breedId = `cat-${hash("test.cat").slice(0, 16)}`;
const cstring = text => Uint8Array.from(Buffer.from(text + "\0", "ascii"));
const text = bytes => Buffer.from(bytes.subarray(0, bytes.indexOf(0))).toString("ascii");
function resource(name, source) {
  const bytes = Buffer.from(source, "ascii");
  return { type: "LNZ", name, language: "1033", offset: 6, size: bytes.length,
    sha256: hash(bytes), encoded: bytes.toString("base64") };
}
function fixture() {
  return { version: 1, scope: "breed-lnz-resources", breedId, species: "cat", textures: [],
    lnz: { entry: "ADULT.lnz" },
    modules: [
      ["Catz/Test.cat", [resource("ADULT", "[Default Linez File]\r\n\\ptzfiles\\cat\\master.lnz\r\n\r\n[Ballz Info]\r\n1\r\n")]],
      ["Catz 5 Rez.dll", [resource("MASTER", "[Species]\r\n1\r\n")]],
      ["Petz 5 Rez.dll", []],
    ].map(([container, resources]) => ({ container, size: 4096, sha256: hash(container), resources })) };
}
const create = payload => createNativeLnzResourcesFromPayload({ payload, breedId });

function readingWorld(provider, capacity = 8) {
  const heap = new Map(), libraryAllocations = new Set(), parserAllocations = new Set(), events = [];
  const state = { code: 0, parameter: "", previousCode: 0 }, random = new NativeRandom(1);
  const globals = { flag18: 0, field518: provider.modules[2], field520: 0, field51c: [], field38: "" };
  const world = {
    ...provider.hostServices,
    getShlGlobals: () => globals,
    updateInitGasGuage(value) { assert.equal(value, globals); events.push("gauge"); },
    getRawMemoryErrorState: () => state,
    reportRawMemoryDiagnostic: (...args) => events.push(["memoryDiagnostic", ...args]),
    reportNativeLnzSectionsDiagnostic: (...args) => events.push(["sectionDiagnostic", ...args]),
    getLastError: () => 0,
    globalAlloc(flags, size) {
      const handle = {};
      heap.set(handle, { bytes: new Uint8Array(size), locks: 0, flags });
      return handle;
    },
    globalLock(handle) {
      const allocation = heap.get(handle);
      assert.ok(allocation); allocation.locks++;
      return allocation.bytes;
    },
    globalUnlock(handle) {
      const allocation = heap.get(handle);
      assert.ok(allocation?.locks > 0); allocation.locks--;
    },
    globalFree(handle) {
      assert.equal(heap.get(handle)?.locks, 0);
      assert.equal(heap.delete(handle), true);
    },
    allocateNativeResourceLibraryObject(size) {
      const value = createNativeResourceLibraryStorage(new Uint8Array(size));
      libraryAllocations.add(value); return value;
    },
    allocateNativeResourceLibraryPointers(size) {
      const value = createNativeResourceLibraryPointerStorage(new Uint8Array(size));
      libraryAllocations.add(value); return value;
    },
    freeNativeResourceLibraryObject(value) { assert.equal(libraryAllocations.delete(value), true); },
    freeNativeResourceLibraryPointers(value) { assert.equal(libraryAllocations.delete(value), true); },
    allocateNativePetConstruction(size) {
      const value = new Array(size / 4);
      Object.defineProperty(value, "backing", { value: new Uint8Array(size) });
      parserAllocations.add(value); return value;
    },
    freeNativePetConstruction(value) { assert.equal(parserAllocations.delete(value), true); },
    getNativeLnzParserLocale: () => "C",
    seedNativeLnzSectionRandom: seed => random.reseed(seed),
    nextNativeLnzSectionRandom: () => random.next(),
    reportNativeLnzParserWarning: (...args) => events.push(["parserWarning", ...args]),
  };
  random.reseed(2);
  const letters = new Int32Array(26);
  for (let i = 25; i >= 0; i--) letters[i] = random.next() >> 2;
  // Caller-owned, explicit capacity avoids native434380's destructive shallow
  // copy during growth. It is not an alternative resource allocator/provider.
  const section = {
    field170: { field0: createNativeLnzResourceStorage(new Uint8Array(capacity * 32)), field4: 0, field8: capacity },
    field104: 1, field108: letters, field194: 0,
    field198: { field0: null, field4: 0, field8: 0 },
    field17c: { field0: null, field4: 0, field8: 0, fieldc: 0, field10: null, field14: -1 },
  };
  const reader = createNativeLnzResource(world), parser = createNativeLnzParser(world);
  function destroy() {
    for (const memory of section.field170.field0.slice(0, section.field170.field4)) {
      reader.reset(memory); reader.destroy(memory, 0);
    }
    for (const entry of (section.field17c.field0 ?? []).slice(0, section.field17c.field4)) {
      world.freeNativePetConstruction(entry.field4);
    }
    for (const vector of [section.field17c, section.field198]) {
      if (vector.field0 !== null) world.freeNativePetConstruction(vector.field0);
    }
    assert.equal(heap.size, 0); assert.equal(libraryAllocations.size, 0); assert.equal(parserAllocations.size, 0);
  }
  return { world, section, reader, parser, heap, events, state, destroy };
}

test("original resource leases, native library clones, rt XLoad and parser follow virtual include names", async () => {
  const payload = fixture(), provider = await create(payload), f = readingWorld(provider);
  assert.equal(provider.hostServices.fopen, undefined);
  assert.equal(provider.hostServices.globalAlloc, undefined);
  let name = cstring(provider.lnz.entry), count = 0;
  do {
    const loaded = f.reader.read(f.section, name, provider.library, null);
    const sourceName = text(name).split("\\").at(-1).slice(0, -4).toUpperCase();
    const source = payload.modules.flatMap(m => m.resources).find(r => r.name === sourceName);
    const original = Buffer.from(source.encoded, "base64");
    assert.equal(hash(original), source.sha256);
    assert.deepEqual(loaded, Uint8Array.from([...original].filter(byte => byte !== 13).concat(0)));
    const memory = f.section.field170.field0[count++];
    assert.equal(memory.field1c.field0, NATIVE_RESOURCE_LIBRARY_LARGE_VTABLE);
    assert.equal(memory.fieldc, 1);
    name = f.parser.parse(f.section, loaded);
  } while (name !== null);
  assert.equal(count, 2);
  assert.deepEqual(f.section.field17c.field0.slice(0, 2).map(row => text(row.field0)), ["[Ballz Info]", "[Species]"]);
  const host = provider.hostServices, ref = host.findResource(provider.modules[0], "adult", "lnz");
  const lease = host.loadResource(provider.modules[0], ref);
  assert.equal(hash(host.lockResource(lease)), payload.modules[0].resources[0].sha256);
  host.freeResource(lease);
  assert.equal(provider.diagnostics().outstandingLoads, 0);
  f.destroy();
  assert.equal(provider.diagnostics().outstandingLibraries, 0);
});

test("BMP scope remains gated; LnZ metadata is snapshotted before asynchronous hashing", async () => {
  const payload = fixture();
  await assert.rejects(createNativeTextureResourcesFromPayload({ payload, breedId }), /identity\/version/);
  const pending = create(payload);
  payload.lnz.entry = "evil.lnz";
  payload.modules[0].resources[0].name = "EVIL";
  payload.modules[0].resources[0].encoded = "";
  const provider = await pending;
  assert.equal(provider.lnz.entry, "ADULT.lnz");
  assert.ok(provider.hostServices.findResource(provider.modules[0], "ADULT", "LNZ"));
  assert.equal(provider.hostServices.findResource(provider.modules[0], "ADULT", "BMP"), null);
});

test("rejects wrong entry, omitted includes, unreachable additions, ambiguous identities and bad provenance", async () => {
  const mutations = [
    p => { p.version = 2; },
    p => { p.lnz.entry = "missing.lnz"; },
    p => { p.lnz.entry = "../ADULT.lnz"; },
    p => { p.modules[1].resources = []; },
    p => { p.modules[2].resources.push(resource("UNUSED", "[Other]\n1\n")); },
    p => { p.modules[0].resources.push(resource("OTHER", "[Ballz Info]\n1\n")); },
    p => { p.modules[0].resources.push({ ...p.modules[0].resources[0], language: "0" }); },
    p => { p.modules[0].resources[0].language = "65536"; },
    p => { p.modules[0].resources[0].type = "TXT"; },
    p => { p.modules[0].resources[0].offset = -1; },
    p => { p.modules[0].resources[0].size = 4 * 1024 * 1024 + 1; },
    p => { p.modules[0].size = 512 * 1024 * 1024 + 1; },
    p => { p.modules[0].resources[0].sha256 = "0".repeat(64); },
    p => { p.modules[0].resources[0].encoded = "%".repeat(p.modules[0].resources[0].encoded.length); },
    p => { p.modules[0].container = "Catz/Else.cat"; },
    p => { p.modules[1].resources[0] = resource("MASTER", "[Default Linez File]\nadult.lnz\n"); },
    p => { p.modules[1].resources[0] = resource("MASTER", "[Species]\n1\0"); },
    p => { p.modules[1].resources[0] = resource("MASTER", "[Default Linez File]\n#2\nadult.lnz\n"); },
    p => { p.modules[1].resources[0] = resource("MASTER", "[Default Linez File]\nadult.lnz ;comment\n"); },
    p => { p.modules[1].resources[0] = resource("MASTER", "[Little one]\nadult.lnz \n"); },
  ];
  for (const mutate of mutations) {
    const payload = fixture(); mutate(payload);
    await assert.rejects(create(payload), /Native texture resources:/);
  }
});

test("native missing-resource fallback has no fabricated disk service and retains the host-error prefix", async () => {
  const provider = await create(fixture()), f = readingWorld(provider);
  assert.throws(() => f.reader.read(f.section, cstring("absent.lnz"), provider.library), /requires fopen/);
  assert.equal(f.state.previousCode, 4);
  assert.equal(f.section.field170.field4, 1);
  f.destroy();
  assert.equal(provider.diagnostics().outstandingLibraries, 0);
});

test("fetch route and cancellation are separate from the synchronous host", async () => {
  const payload = fixture(), controller = new AbortController();
  const provider = await loadNativeLnzResources({ breedId, signal: controller.signal,
    fetchImpl: async (url, options) => {
      assert.equal(url, `/api/native-lnz-resources/${breedId}`);
      assert.equal(options.signal, controller.signal);
      return { ok: true, json: async () => payload };
    } });
  assert.equal(provider.lnz.entry, "ADULT.lnz");
  await assert.rejects(loadNativeLnzResources({ breedId,
    fetchImpl: async () => ({ ok: false, status: 404 }) }), /HTTP 404/);
  controller.abort();
  await assert.rejects(loadNativeLnzResources({ breedId, signal: controller.signal,
    fetchImpl: () => assert.fail("aborted") }), { name: "AbortError" });
});

test("real imported Alley Cat and Bulldog bytes reach 433120 and the native parser without text regeneration", async context => {
  const root = fileURLToPath(new URL("../..", import.meta.url));
  const python = process.env.PETZ_TEST_PYTHON ?? path.join(root, ".venv", "Scripts", "python.exe");
  if (!existsSync(path.join(root, "resources", "petz", "index.json")) || !existsSync(python)) {
    context.skip("Imported resources or project Python unavailable"); return;
  }
  const result = spawnSync(python, ["-c",
    "import json; from server.petz.import_assets import load_project_assets; from server.petz.native_texture_resources import native_lnz_resource_packet; a=load_project_assets(); print(json.dumps([native_lnz_resource_packet(a,k) for k in ('cat-767cdc04a0d124a6','dog-64e67c6150fb4a17')]))"],
  { cwd: root, encoding: "utf8", maxBuffer: 24 * 1024 * 1024 });
  assert.equal(result.status, 0, result.stderr);
  for (const payload of JSON.parse(result.stdout)) {
    const provider = await createNativeLnzResourcesFromPayload({ payload, breedId: payload.breedId });
    const f = readingWorld(provider), hashes = [], names = [];
    let next = cstring(provider.lnz.entry);
    do {
      names.push(text(next));
      const originalName = text(next).split("\\").at(-1).slice(0, -4).toUpperCase();
      const source = payload.modules.flatMap(m => m.resources).find(r => r.type === "LNZ" && r.name === originalName);
      hashes.push(source.sha256);
      const raw = Buffer.from(source.encoded, "base64");
      const loaded = f.reader.read(f.section, next, provider.library, null);
      assert.deepEqual(loaded, Uint8Array.from([...raw].filter(byte => byte !== 13).concat(0)));
      next = f.parser.parse(f.section, loaded);
    } while (next !== null);
    assert.deepEqual(names, payload.species === "cat"
      ? ["AC.lnz", "\\ptzfiles\\cat\\catmaster.lnz"] : ["BD.lnz", "\\ptzfiles\\dog\\dogmaster.lnz"]);
    assert.equal(hashes[0], payload.species === "cat"
      ? "119bb136506406652cd79715f8ac4d70ffbb11133dd6952d374421e476567f6b"
      : "8bc48c882452663ac8a027ce851de3f0365b0773c670d884aa4f3a0d1f42bf53");
    const headers = f.section.field17c.field0.slice(0, f.section.field17c.field4);
    assert.ok(headers.some(entry => text(entry.field0) === "[Texture List]"));
    assert.ok(headers.some(entry => text(entry.field0) === "[Species]"));
    assert.equal(provider.diagnostics().libraryClones, 2);
    assert.equal(provider.diagnostics().loads, 2);
    assert.equal(provider.diagnostics().outstandingLoads, 0);
    f.destroy();
    assert.equal(provider.diagnostics().outstandingLibraries, 0);
  }
});
