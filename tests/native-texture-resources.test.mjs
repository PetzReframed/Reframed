import test from "node:test";
import assert from "node:assert/strict";
import { createHash, webcrypto } from "node:crypto";
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { createNativeTextureResourcesFromPayload, loadNativeTextureResources } from "../web/native-texture-resources.js";
import { createNativeMemoryLoading } from "../web/native-memory-loading.js";
import { NATIVE_RAW_MEMORY_VTABLE } from "../web/native-raw-memory.js";

if (!globalThis.crypto) globalThis.crypto = webcrypto;
const hash = bytes => createHash("sha256").update(bytes).digest("hex");
const breedId = `cat-${hash("test.cat").slice(0, 16)}`;
function bitmap(pixel = 4) {
  const bytes = new Uint8Array(1086), view = new DataView(bytes.buffer);
  bytes.set([66, 77]);
  for (const [offset, value] of [[2, 1086], [10, 1078], [14, 40], [18, 3], [22, 2], [34, 8], [46, 256]]) {
    view.setUint32(offset, value, true);
  }
  view.setUint16(26, 1, true); view.setUint16(28, 8, true);
  for (let i = 0; i < 256; i++) bytes.set([i, i, i, 0], 54 + i * 4);
  bytes.set([pixel, 5, 6, 0, 1, 2, 3, 0], 1078);
  return bytes;
}
function fixture() {
  const bytes = bitmap();
  const resource = { type: "BMP", name: "COAT", language: "1033", offset: 6,
    size: bytes.length, sha256: hash(bytes), encoded: Buffer.from(bytes).toString("base64") };
  const payload = { version: 1, scope: "breed-texture-list", breedId, species: "cat",
    textures: [{ index: 0, name: "COAT", type: "BMP", mode: 1 }],
    modules: ["Catz/Test.cat", "Catz 5 Rez.dll", "Petz 5 Rez.dll"].map((container, index) => ({
      container, size: bytes.length + 6, sha256: hash(Buffer.concat([Buffer.from("prefix"), bytes])),
      resources: index ? [] : [resource],
    })) };
  return { payload, resource, bytes };
}
const create = payload => createNativeTextureResourcesFromPayload({ payload, breedId });

function loadingWorld(provider) {
  const allocations = new Map(), diagnostics = [], state = { code: 0, parameter: "", previousCode: 0 };
  const world = {
    ...provider.hostServices,
    getShlGlobals: () => ({ flag18: 0, field518: provider.modules[2], field51c: [], field520: 0 }),
    getRawMemoryErrorState: () => state,
    reportRawMemoryDiagnostic: (...args) => diagnostics.push(args),
    getLastError: () => 0,
    globalAlloc(flags, size) {
      const handle = Object.freeze({});
      allocations.set(handle, { bytes: new Uint8Array(size), locks: 0, flags });
      return handle;
    },
    globalLock(handle) {
      const record = allocations.get(handle);
      assert.ok(record); record.locks++;
      return record.bytes;
    },
    globalUnlock(handle) {
      const record = allocations.get(handle);
      assert.ok(record?.locks > 0); record.locks--;
    },
    globalFree(handle) {
      assert.equal(allocations.get(handle)?.locks, 0);
      assert.equal(allocations.delete(handle), true);
    },
  };
  const memory = { field0: NATIVE_RAW_MEMORY_VTABLE, field4: null, field8: 0, fieldc: 0,
    field18: null, field1c: provider.library };
  return { world, memory, allocations, state, diagnostics, loader: createNativeMemoryLoading(world) };
}

test("synchronous identity lookup and real per-load ownership preserve original bytes", async () => {
  const { payload, bytes } = fixture(), provider = await create(payload), host = provider.hostServices;
  const module = provider.modules[0], resource = host.findResource(module, "coat", "bmp");
  assert.equal(resource, host.findResource(module, "COAT", "BMP"));
  assert.equal(host.findResource(provider.modules[1], "COAT", "BMP"), null);
  assert.equal(host.findResource(module, "COAT", "SPR"), null);
  assert.equal(host.sizeofResource(module, resource), bytes.length);
  const handles = host.getRawMemoryLibraryHandles(provider.library);
  assert.deepEqual(handles, [...provider.modules, null]);
  handles[0] = null;
  assert.equal(host.getRawMemoryLibraryHandles(provider.library)[0], module);
  const a = host.loadResource(module, resource), b = host.loadResource(module, resource);
  assert.notEqual(a, b);
  assert.equal(host.lockResource(a), host.lockResource(a));
  host.lockResource(a)[0] = 0;
  assert.deepEqual(host.lockResource(b), bytes);
  assert.equal(host.freeResource(a), true);
  assert.throws(() => host.lockResource(a), /released/);
  assert.throws(() => host.freeResource(a), /released/);
  assert.equal(host.freeResource(b), true);
  assert.deepEqual(provider.diagnostics(), { sourceBytes: 1086, resources: 1, loads: 2, releases: 2, outstandingLoads: 0,
    libraryClones: 0, libraryDeletes: 0, outstandingLibraries: 0 });
  for (const method of ["getShlGlobals", "globalAlloc", "fopen"]) {
    assert.equal(host[method], undefined);
  }
  assert.equal(typeof host.getRawMemoryLibrary, "function");
  assert.equal(typeof host.deleteRawMemoryLibrary, "function");
});

test("foreign handles and module/name/type identities cannot be substituted", async () => {
  const provider = await create(fixture().payload), other = await create(fixture().payload), host = provider.hostServices;
  const resource = host.findResource(provider.modules[0], "COAT", "BMP");
  assert.throws(() => host.findResource(other.modules[0], "COAT", "BMP"), /foreign module/);
  assert.throws(() => host.getRawMemoryLibraryHandles(other.library), /foreign resource library/);
  assert.throws(() => host.sizeofResource(provider.modules[1], resource), /foreign module\/resource/);
  assert.throws(() => host.loadResource(provider.modules[0], { ...resource }), /foreign/);
  assert.throws(() => host.lockResource({}), /foreign/);
});

test("native XLoad copies resource bytes into actual owned memory and frees resource lease", async () => {
  const { payload, bytes } = fixture(), provider = await create(payload), f = loadingWorld(provider);
  assert.equal(f.loader.load(f.memory, "art\\textures\\coat.bmp", "rb", 0x10, 1), 0);
  assert.deepEqual(f.allocations.get(f.memory.field18).bytes, bytes);
  assert.equal(f.allocations.get(f.memory.field18).locks, 0);
  assert.equal(f.memory.fieldc, 0);
  assert.equal(provider.diagnostics().outstandingLoads, 0);
  f.allocations.get(f.memory.field18).bytes[0] = 0;
  assert.equal(f.loader.load(f.memory, "COAT.BMP", "rb", 0x10, 1), 0);
  assert.equal(f.allocations.size, 1);
  assert.deepEqual(f.allocations.get(f.memory.field18).bytes, bytes);
  assert.equal(f.loader.load(f.memory, "missing.BMP", "rb", 0x10, 0), 14);
  assert.equal(f.state.previousCode, 4);
});

test("module precedence is preserved, without merging distinct module resources", async () => {
  const { payload } = fixture(), different = bitmap(99);
  payload.modules[1].resources.push({ ...payload.modules[0].resources[0],
    sha256: hash(different), encoded: Buffer.from(different).toString("base64") });
  const provider = await create(payload), f = loadingWorld(provider);
  assert.equal(f.loader.load(f.memory, "coat.bmp", "rb", 0x10, 1), 0);
  assert.equal(f.allocations.get(f.memory.field18).bytes[1078], 4);
  const host = provider.hostServices, resource = host.findResource(provider.modules[1], "coat", "bmp");
  const handle = host.loadResource(provider.modules[1], resource);
  assert.equal(host.lockResource(handle)[1078], 99);
  host.freeResource(handle);
});

test("metadata is snapshotted before the first asynchronous verification", async () => {
  const { payload, resource, bytes } = fixture(), pending = create(payload);
  resource.encoded = ""; resource.name = "EVIL"; resource.offset = -1;
  payload.modules[0].container = "Other"; payload.textures[0].name = "EVIL";
  const provider = await pending, f = loadingWorld(provider);
  assert.equal(provider.modules[0].container, "Catz/Test.cat");
  assert.equal(f.loader.load(f.memory, "coat.bmp", "rb", 0x10, 1), 0);
  assert.deepEqual(f.allocations.get(f.memory.field18).bytes, bytes);
});

test("rejects malformed identity, provenance, duplicates, encoding and bounds", async () => {
  const mutations = [
    p => { p.version = true; }, p => { p.breedId = "dog-0000000000000000"; },
    p => { p.species = "dog"; }, p => { p.scope = "anything"; },
    p => { p.modules.reverse(); }, p => { p.modules[0].container = "Catz/Other.cat"; },
    p => { p.modules[0].container = "../Test.cat"; }, p => { p.modules.pop(); },
    p => { p.modules[0].size = 0; }, p => { p.modules[0].sha256 = "0"; },
    p => { p.textures[0].mode = 2; }, p => { p.textures[0].index = 1; },
    p => { p.textures[0].name = "A\0"; }, p => { p.textures = new Array(257).fill(p.textures[0]); },
    p => { p.modules[0].resources = []; },
    p => { p.modules[0].resources.push({ ...p.modules[0].resources[0], name: "coat", language: "0" }); },
    p => { p.modules[0].resources[0].type = "SPR"; },
    p => { p.modules[0].resources[0].language = "65536"; },
    p => { p.modules[0].resources[0].offset = -1; },
    p => { p.modules[0].resources[0].offset = 999; },
    p => { p.modules[0].resources[0].size = 4 * 1024 * 1024 + 1; },
    p => { p.modules[0].resources[0].size = false; },
    p => { p.modules[0].resources[0].encoded = "!".repeat(1448); },
    p => { p.modules[0].resources[0].encoded += " "; },
    p => { p.modules[0].resources[0].sha256 = "0".repeat(64); },
  ];
  for (const mutate of mutations) {
    const { payload } = fixture(); mutate(payload);
    await assert.rejects(create(payload), /Native texture resources/);
  }
});

test("bitmap bytes are validated after a matching checksum; DIB bytes are not reencoded", async () => {
  for (const [offset, value] of [[18, 0], [22, 0], [14, 41], [10, 54], [30, 1], [46, 257]]) {
    const { payload, resource, bytes } = fixture();
    new DataView(bytes.buffer).setUint32(offset, value, true);
    resource.encoded = Buffer.from(bytes).toString("base64"); resource.sha256 = hash(bytes);
    await assert.rejects(create(payload), /bitmap|palette/);
  }
  const { payload, resource, bytes } = fixture(), dib = bytes.slice(14);
  resource.encoded = Buffer.from(dib).toString("base64"); resource.sha256 = hash(dib); resource.size = dib.length;
  const provider = await create(payload), host = provider.hostServices;
  const handle = host.loadResource(provider.modules[0], host.findResource(provider.modules[0], "COAT", "BMP"));
  assert.deepEqual(host.lockResource(handle), dib);
  host.freeResource(handle);
});

test("packet budget is checked before decoding large byte strings", async () => {
  const { payload } = fixture(), encoded = "AAAA".repeat(Math.ceil(4 * 1024 * 1024 / 3));
  payload.modules[0].size = 128 * 1024 * 1024;
  payload.textures = Array.from({ length: 5 }, (_, index) => ({ index, name: `COAT${index}`, type: "BMP", mode: 1 }));
  payload.modules[0].resources = payload.textures.map(row => ({ ...payload.modules[0].resources[0],
    name: row.name, size: 4 * 1024 * 1024, encoded }));
  await assert.rejects(create(payload), /budget/);
});

test("maximum resource bytes decode without recursive regex and live storage stays bounded", async () => {
  const { payload, resource, bytes } = fixture(), large = new Uint8Array(4 * 1024 * 1024);
  large.set(bytes);
  payload.modules[0].size = large.length + 6;
  resource.size = large.length;
  resource.encoded = Buffer.from(large).toString("base64");
  resource.sha256 = hash(large);
  const provider = await create(payload), host = provider.hostServices;
  const ref = host.findResource(provider.modules[0], "COAT", "BMP");
  const handles = Array.from({ length: 4 }, () => host.loadResource(provider.modules[0], ref));
  assert.equal(host.lockResource(handles[0]).length, large.length);
  assert.throws(() => host.loadResource(provider.modules[0], ref), /budget/);
  for (const handle of handles) host.freeResource(handle);
  host.freeResource(host.loadResource(provider.modules[0], ref));
  assert.equal(provider.diagnostics().outstandingLoads, 0);
});

test("live resource handle count is bounded even for small resources", async () => {
  const provider = await create(fixture().payload), host = provider.hostServices;
  const ref = host.findResource(provider.modules[0], "COAT", "BMP");
  const handles = Array.from({ length: 768 }, () => host.loadResource(provider.modules[0], ref));
  assert.throws(() => host.loadResource(provider.modules[0], ref), /budget/);
  for (const handle of handles) host.freeResource(handle);
  assert.equal(provider.diagnostics().outstandingLoads, 0);
});

test("fetch and cancellation complete before synchronous services are published", async () => {
  const { payload } = fixture(), events = [], controller = new AbortController();
  const provider = await loadNativeTextureResources({ breedId, signal: controller.signal,
    fetchImpl: async (url, options) => {
      events.push(url); assert.equal(options.signal, controller.signal);
      return { ok: true, json: async () => { events.push("json"); return payload; } };
    } });
  assert.deepEqual(events, [`/api/native-texture-resources/${breedId}`, "json"]);
  assert.equal(typeof provider.hostServices.findResource, "function");
  await assert.rejects(loadNativeTextureResources({ breedId,
    fetchImpl: async () => ({ ok: false, status: 404 }) }), /HTTP 404/);
  controller.abort();
  await assert.rejects(loadNativeTextureResources({ breedId, signal: controller.signal,
    fetchImpl: () => assert.fail("aborted requests must not fetch") }), { name: "AbortError" });
  await assert.rejects(loadNativeTextureResources({ breedId: "../outside",
    fetchImpl: () => assert.fail("invalid IDs must not fetch") }), /breedId/);
});

test("actual imported Python packet feeds synchronous native XLoad unchanged", async context => {
  const root = fileURLToPath(new URL("..", import.meta.url));
  const python = process.env.PETZ_TEST_PYTHON ?? path.join(root, ".venv", "Scripts", "python.exe");
  if (!existsSync(path.join(root, "assets", "source", "manifest.json")) || !existsSync(python)) {
    context.skip("Imported resources or project Python interpreter unavailable"); return;
  }
  const result = spawnSync(python, ["-c",
    "import json; from petz.import_assets import load_project_assets; from petz.native_texture_resources import native_texture_resource_packet; s=load_project_assets(); print(json.dumps(native_texture_resource_packet(s,next(iter(s.breeds)))))"],
  { cwd: root, encoding: "utf8", maxBuffer: 24 * 1024 * 1024 });
  assert.equal(result.status, 0, result.stderr);
  const payload = JSON.parse(result.stdout);
  const provider = await createNativeTextureResourcesFromPayload({ payload, breedId: payload.breedId });
  const f = loadingWorld(provider);
  for (const texture of payload.textures) {
    const source = payload.modules.flatMap(module => module.resources).find(r => r.name.toUpperCase() === texture.name);
    assert.equal(f.loader.load(f.memory, `art\\textures\\${texture.name}.bmp`, "rb", 0x10, 1), 0);
    const loaded = f.allocations.get(f.memory.field18).bytes;
    assert.deepEqual(loaded, Uint8Array.from(Buffer.from(source.encoded, "base64")));
    assert.equal(hash(loaded), source.sha256);
  }
  assert.equal(provider.diagnostics().outstandingLoads, 0);
});
