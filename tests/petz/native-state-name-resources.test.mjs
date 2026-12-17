import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { createHash } from "node:crypto";
import { loadNativeStateNameResources } from "../../web/petz/native-state-name-resources.js";
import { createNativePetStateNames } from "../../web/petz/native-pet-state-names.js";
import { NATIVE_APPLICATION_STRING_INVENTORY } from '../../web/petz/native-application-string-inventory.js';
import {NATIVE_MOUSE_STATE_NAME_INVENTORY} from '../../web/petz/native-mouse-state-name-inventory.js';
import { fileURLToPath } from "node:url";

const sourceSha256 = "908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab";
const digest = bytes => createHash("sha256").update(bytes).digest("hex");
const assets = process.env.PETZ_ASSETS_DIR || fileURLToPath(new URL("../../build/resources/petz", import.meta.url));
const bundle = join(assets, "native-application");
const original = { skip: !process.env.PETZ_GAME_DIR && !existsSync(join(bundle, "manifest.json")) &&
  "Build the Petz assets or set PETZ_GAME_DIR." };

// Read only the application packet and its shared strings. Compare every
// resource with the recorded executable offsets and hashes below.
function loadSource() {
  if (process.env.PETZ_GAME_DIR) {
    const exe = readFileSync(join(process.env.PETZ_GAME_DIR, "Petz 5.exe"));
    assert.equal(digest(exe), sourceSha256);
    return row => exe.subarray(row.offset, row.offset + row.size);
  }
  const read = file => JSON.parse(readFileSync(join(bundle, file), "utf8"));
  const manifest = read("manifest.json");
  const { resources, sourceSha256: source } = read(manifest.entries.find(row => row.key === "application").file);
  assert.equal(source, sourceSha256);
  const strings = read(manifest.strings.file);
  const rows = new Map(resources.map(({ offset, encoded }) =>
    [offset, Buffer.from(typeof encoded === "string" ? encoded : strings[encoded.$nativeString], "base64")]));
  const expected = [...packet().resources, ...NATIVE_APPLICATION_STRING_INVENTORY, ...NATIVE_MOUSE_STATE_NAME_INVENTORY];
  assert.equal(resources.length, expected.length);
  for (const row of expected) assert.equal(digest(rows.get(row.offset)), row.sha256, row.name);
  return row => rows.get(row.offset);
}
let readSource;
const sourceBytes = row => (readSource ??= loadSource())(row);
const encodedRow = row => ({ ...row, encoded: sourceBytes(row).toString("base64") });

function packet(original = false) {
  return {
    format: "petz-native-state-names-v1", source: "Petz 5.exe", sourceSha256,
    resources: [
      { kind: "STBL", name: "1000", language: "1033", offset: 2487392, size: 2249,
        sha256: "e223d20f75f8a62943ae24d4e8bbb40e3e2ad394dedf3f263fbe131eb0ed6511" },
      { kind: "STBL", name: "3000", language: "1033", offset: 2490096, size: 1125,
        sha256: "482f76d4ad375bfe7759eb227f867af4523aed17c50d62e326ae0a28fda3ad91" },
    ].map(original ? encodedRow : row => ({ ...row, encoded: Buffer.alloc(row.size).toString("base64") })),
  };
}
const fetchPacket = value => async () => ({ ok: true, json: async () => value });
function applicationPacket(){
  const value=packet(true);
  value.format='petz-native-state-names-v2';
  value.resources.push(...NATIVE_APPLICATION_STRING_INVENTORY.map(encodedRow));
  return value;
}

test('Mouse state-name resources extend the same executable owner with complete original bytes',original,async()=>{
 const value=applicationPacket();
 value.format='petz-native-state-names-v3';
 value.resources.push(...NATIVE_MOUSE_STATE_NAME_INVENTORY.map(encodedRow));
 const runtime=await loadNativeStateNameResources({fetchImpl:fetchPacket(value)}),s=runtime.hostServices;
 assert.equal(runtime.resources.length,101);assert.equal(runtime.diagnostics().sourceBytes,124989);
 for(const row of NATIVE_MOUSE_STATE_NAME_INVENTORY){
  const handle=s.findResource(runtime.module,Number(row.name),'STBL'),lease=s.loadResource(runtime.module,handle);
  assert.deepEqual(Buffer.from(s.lockResource(lease)),sourceBytes(row));s.freeResource(lease);
 }
 assert.equal(runtime.diagnostics().outstandingLoads,0);
 const changed=structuredClone(value);changed.resources.at(-1).encoded=Buffer.alloc(195).toString('base64');
 await assert.rejects(loadNativeStateNameResources({fetchImpl:fetchPacket(changed)}),/SHA-256/);
});

test('all executable string blocks retain canonical module ownership and exact bounded metadata',original,async()=>{
  const value=applicationPacket(),runtime=await loadNativeStateNameResources({fetchImpl:fetchPacket(value)}),services=runtime.hostServices;
  assert.equal(runtime.resources.length,99);assert.equal(runtime.diagnostics().sourceBytes,124346);
  let exercised=0;
  for(const row of value.resources.filter(row=>row.kind==='6')){
    const resource=services.findResource(runtime.module,Number(row.name),6),lease=services.loadResource(runtime.module,resource),bytes=services.lockResource(lease);
    assert.equal(digest(bytes),row.sha256);const data=new DataView(bytes.buffer,bytes.byteOffset,bytes.length);let offset=0;
    for(let index=0;index<16;index++){
      const count=data.getUint16(offset,true);offset+=2;
      const chars=Array.from({length:count},(_,i)=>data.getUint16(offset+i*2,true));offset+=count*2;
      if(chars.some(char=>char>=128))continue;
      const destination=new Uint8Array(2048).fill(0xa5),length=services.loadStringA(runtime.module,(Number(row.name)-1)*16+index,destination,destination.length);
      assert.equal(length,Math.min(count,2047));
      if(count){assert.deepEqual([...destination.subarray(0,length)],chars.slice(0,length));assert.equal(destination[length],0);exercised++;}
      else {assert.equal(destination[0],0);assert.equal(destination[1],0xa5);}
    }
    assert.equal(offset,bytes.length);services.freeResource(lease);
  }
  assert.ok(exercised>100);assert.equal(runtime.diagnostics().outstandingLoads,0);
  for(const mutate of [p=>p.resources.pop(),p=>p.resources[2].offset++,p=>p.resources[2].size++,p=>p.resources[2].name='9999',p=>p.resources[3]={...p.resources[2]}]){
    const changed=applicationPacket();mutate(changed);await assert.rejects(loadNativeStateNameResources({fetchImpl:fetchPacket(changed)}),/Native state-name resources/);
  }
});

test("request endpoint, JSON Accept and signal are explicit; HTTP and network failures propagate", async () => {
  const controller = new AbortController();
  await assert.rejects(loadNativeStateNameResources({
    signal: controller.signal,
    fetchImpl: async (url, options) => {
      assert.equal(url, "/api/native-state-name-sources"); assert.equal(options.signal, controller.signal);
      assert.deepEqual(options.headers, { Accept: "application/json" }); return { ok: false, status: 404 };
    },
  }), /404/);
  await assert.rejects(loadNativeStateNameResources({ fetchImpl: async () => { throw new Error("network"); } }), /network/);
  await assert.rejects(loadNativeStateNameResources({ fetchImpl: null }), /fetch implementation/);
});

test("abort before fetch and after JSON parsing never publishes a provider", async () => {
  const before = new AbortController(); before.abort();
  await assert.rejects(loadNativeStateNameResources({ signal: before.signal, fetchImpl: () => assert.fail("must not fetch") }), { name: "AbortError" });
  const after = new AbortController();
  await assert.rejects(loadNativeStateNameResources({ signal: after.signal, fetchImpl: async () => ({
    ok: true, json: async () => { after.abort(); return packet(); },
  }) }), { name: "AbortError" });
});

test("fixed envelope and metadata reject wrong identity, missing rows, and substitutions", async () => {
  for (const mutate of [
    p => p.format = "other", p => p.source = "breed.cat", p => p.sourceSha256 = "0".repeat(64),
    p => p.extra = true, p => p.resources.pop(), p => p.resources.push(p.resources[0]),
    p => p.resources[0].kind = "STRING", p => p.resources[0].name = 1000,
    p => p.resources[0].name = "1001", p => p.resources[0].language = 1033,
    p => p.resources[0].offset++, p => p.resources[0].size++,
    p => p.resources[0].sha256 = "0".repeat(64), p => p.resources[0].extra = true,
  ]) {
    const value = packet(); mutate(value);
    await assert.rejects(loadNativeStateNameResources({ fetchImpl: fetchPacket(value) }), /Native state-name resources/);
  }
});

test("bounded canonical base64 and actual hashes are required", async () => {
  for (const encoded of ["", "!!!!", "A".repeat(100000), packet().resources[0].encoded + "\n"]) {
    const value = packet(); value.resources[0].encoded = encoded;
    await assert.rejects(loadNativeStateNameResources({ fetchImpl: fetchPacket(value) }), /base64|byte length/);
  }
  await assert.rejects(loadNativeStateNameResources({ fetchImpl: fetchPacket(packet()) }), /bytes SHA-256 mismatch/);
});

test("verified resources own separate mutable leases over private immutable original bytes", original, async () => {
  const value = packet(true); value.resources.reverse();
  const runtime = await loadNativeStateNameResources({ fetchImpl: fetchPacket(value) });
  assert.equal(runtime.source, "Petz 5.exe"); assert.equal(runtime.sourceSha256, sourceSha256);
  assert.ok(Object.isFrozen(runtime)); assert.ok(Object.isFrozen(runtime.module));
  assert.ok(Object.isFrozen(runtime.resources)); assert.ok(runtime.resources.every(Object.isFrozen));
  const services = runtime.hostServices;
  for (const row of value.resources) {
    const resource = services.findResource(runtime.module, Number(row.name), "STBL");
    assert.equal(services.findResource(runtime.module, Number(row.name), "stbl"), resource);
    assert.equal(services.sizeofResource(runtime.module, resource), row.size);
    const first = services.loadResource(runtime.module, resource), second = services.loadResource(runtime.module, resource);
    assert.notEqual(first, second);
    const firstBytes = services.lockResource(first), secondBytes = services.lockResource(second);
    assert.equal(services.lockResource(first), firstBytes);
    assert.equal(digest(firstBytes), row.sha256); assert.equal(digest(secondBytes), row.sha256);
    firstBytes.fill(0); assert.equal(digest(secondBytes), row.sha256);
    assert.equal(services.freeResource(first), true);
    assert.throws(() => services.lockResource(first), /released/);
    assert.throws(() => services.freeResource(first), /released/);
    const third = services.loadResource(runtime.module, resource);
    assert.equal(digest(services.lockResource(third)), row.sha256);
    services.freeResource(second); services.freeResource(third);
  }
  assert.deepEqual(runtime.diagnostics(), { sourceBytes: 3374, resources: 2, loads: 6, releases: 6, outstandingLoads: 0 });
  const view = runtime.diagnostics(); view.loads = 0; assert.equal(runtime.diagnostics().loads, 6);
});

test("module, resource, and lease handles cannot cross acquisitions or impersonate each other", original, async () => {
  const first = await loadNativeStateNameResources({ fetchImpl: fetchPacket(packet(true)) });
  const second = await loadNativeStateNameResources({ fetchImpl: fetchPacket(packet(true)) });
  const services = first.hostServices, resource = services.findResource(first.module, 1000, "STBL");
  const foreign = second.hostServices.findResource(second.module, 1000, "STBL");
  assert.equal(services.findResource(first.module, 1001, "STBL"), null);
  assert.equal(services.findResource(first.module, 1000, "OTHER"), null);
  for (const id of ["1000", -1, 65536, 1.5]) assert.throws(() => services.findResource(first.module, id, "STBL"), /WORD/);
  assert.equal(services.findResource(first.module, 1000, 6), null);
  assert.throws(() => services.findResource({ ...first.module }, 1000, "STBL"), /foreign module/);
  assert.throws(() => services.sizeofResource(second.module, resource), /foreign module/);
  assert.throws(() => services.loadResource(first.module, foreign), /foreign resource/);
  assert.throws(() => services.lockResource(resource), /foreign/);
  assert.throws(() => services.freeResource(resource), /foreign/);
});

test("valid first resource cannot mask duplicate, wrong identity, or corrupted second resource", original, async () => {
  for (const mutate of [
    p => p.resources[1] = p.resources[0],
    p => p.resources[1].name = "3001",
    p => { const bytes = Buffer.from(p.resources[1].encoded, "base64"); bytes[9] ^= 1; p.resources[1].encoded = bytes.toString("base64"); },
  ]) {
    const value = packet(true); mutate(value);
    await assert.rejects(loadNativeStateNameResources({ fetchImpl: fetchPacket(value) }), /duplicate|mismatch/);
  }
});

test("original STBL bytes load through numeric resource and state-name bodies with caller-owned memory", original, async () => {
  const runtime = await loadNativeStateNameResources({ fetchImpl: fetchPacket(packet(true)) });
  let token = 100;
  const allocations = new Map(), handles = new Set();
  const world = {
    ...runtime.hostServices,
    getShlGlobals: () => ({ field518: runtime.module }),
    updateInitGasGuage() {},
    allocateNativePetConstruction(size) {
      assert.equal(size, 32); const value = { pointerToken: ++token }; allocations.set(token, value); return value;
    },
    resolveRawMemoryPointer: value => allocations.get(value),
    globalAlloc(flags, size) { const handle = { flags, bytes: new Uint8Array(size) }; handles.add(handle); return handle; },
    getLastError() { return 0; },
    globalLock(handle) { assert.ok(handles.has(handle)); return handle.bytes; },
    globalUnlock(handle) { assert.ok(handles.has(handle)); },
  };
  for (const [id, count, first, last] of [
    [1000, 86, "eCatState_NOTASTATE", "eCatState_jumpInFunnel"],
    [3000, 2, "++++++++++eCatGS_NOTASTATE", "++++++++++eCatGS_attacking"],
  ]) {
    const machine = { field38: 0, field3c: 0 };
    createNativePetStateNames({}, world).load(machine, id, count);
    const names = allocations.get(machine.field38), index = allocations.get(machine.field3c);
    const bytes = names.field18.bytes, offsets = new DataView(index.field18.bytes.buffer);
    const name = position => {
      const start = offsets.getUint32(position * 4, true), end = bytes.indexOf(0, start);
      return String.fromCharCode(...bytes.subarray(start, end));
    };
    assert.equal(name(0), first); assert.equal(name(count - 1), last);
    assert.equal(names.fieldc, 0); assert.equal(index.fieldc, 0);
    assert.equal(digest(bytes), runtime.resources.find(row => row.name === String(id)).sha256);
  }
  assert.equal(runtime.diagnostics().outstandingLoads, 0);
  assert.equal(runtime.diagnostics().releases, 2);
});

test('unsupported named resource types return absent before numeric string-table validation', original, async()=>{
 const source=await loadNativeStateNameResources({fetchImpl:fetchPacket(packet(true))});
 assert.equal(source.hostServices.findResource(source.module,'SOUNDLIST','TXT'),null);
 assert.throws(()=>source.hostServices.findResource(source.module,'not-a-number','STBL'),/numeric WORD/);
});
