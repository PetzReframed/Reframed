import { createNativePetScriptLoading } from "../../web/petz/native-pet-script-loading.js";
import { createNativeScriptQueue } from "../../web/petz/native-script-queue.js";
import { createNativeFudgerSetup } from "../../web/petz/native-fudger-setup.js";
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createHash } from "node:crypto";
import { createNativeRuntimeMemory } from "../../web/shared/native-runtime-memory.js";
import { createNativeActorStorage } from "../../web/petz/native-actor-storage.js";
import { createNativePetConstruction } from "../../web/petz/native-pet-construction.js";
import { createNativePetStartup } from "../../web/petz/native-pet-startup.js";
import { constructNativeGlobalPetStateMachine } from "../../web/petz/native-pet-state.js";
import { createNativePetLnzCleanup } from "../../web/petz/native-pet-lnz-cleanup.js";
import { createNativePetLnzClothing } from "../../web/petz/native-pet-lnz-clothing.js";
import { createNativePetLnzLibraries } from "../../web/petz/native-pet-lnz-libraries.js";
import { createNativePetLnzLoading } from "../../web/petz/native-pet-lnz-loading.js";
import { loadNativeStateNameResources } from "../../web/petz/native-state-name-resources.js";

function fixture() {
  const allocations = [];
  const heap = createNativeRuntimeMemory({ allocateBytes(size) {
    const value = new Uint8Array(size).fill(0xa5); allocations.push(value); return value;
  } });
  const world = { ...heap.hostServices, nextUnixTime: () => 123, nextRandom: () => 20,
    getNativeNullSprite: () => null,
    resolveReferenceLinkHead: (actor, offset) => actor.execution[`field${offset.toString(16)}`] };
  const actor = createNativeActorStorage(heap, world.allocateNativePetConstruction(0x4be4), "pet");
  createNativePetConstruction(actor, world).construct(1);
  return { heap, allocations, world, actor, info: actor.execution.field4b64 };
}

test("embedded and global StateMachine token fields preserve unsigned high-bit DWORDs", () => {
  const f = fixture(), global = f.world.allocateNativePetConstruction(0x54);
  assert.equal(constructNativeGlobalPetStateMachine(global), global);
  for (const machine of [f.actor.stateMachine, global]) {
    const data = new DataView(machine.backing.buffer, machine.backing.byteOffset, machine.backing.byteLength);
    data.setUint32(0x38, 0xfedcba98, true); data.setUint32(0x3c, 0x87654321, true);
    assert.equal(machine.field38, 0xfedcba98); assert.equal(machine.field3c, 0x87654321);
    machine.field38 = 0xffffffff; assert.equal(data.getUint32(0x38, true), 0xffffffff);
  }
  assert.equal(f.actor.execution.field3d38, 0xffffffff);
  assert.equal(f.actor.execution.field3d3c, 0x87654321);
  assert.equal(f.heap.readPointer(global, 0x48), global.field44);
  assert.equal(global.field44.fieldc, null); assert.equal(global.field0.address, 0x5b87d4);
  assert.deepEqual([...global.slice(0x40, 0x44)], [0, 0, 0xa5, 0xa5]);
  assert.equal(new DataView(global.buffer).getUint32(8, true), 0xa5a5a5a5);
  assert.equal(new DataView(global.buffer).getUint32(0x34, true), 0xa5a5a5a5);
});

test("raw PetzInfo descriptors pass actual aggregate cleanup and saved-clothing rebuild", () => {
  const f = fixture(), root = f.info.field1414, descriptor = root.field5a760;
  root.field118fc = 321; root.field1e274.field118fc = 654;
  createNativePetLnzCleanup(f.actor, f.world).clear(root);
  assert.equal(root.field5a760, descriptor); assert.equal(root.field118fc, 100);
  assert.equal(root.field1e274.field118fc, 100);
  assert.equal(createNativePetLnzClothing(f.actor, f.world).rebuild(root), 1);
  assert.equal(root.field1e274.field3218.field4, 0);
  assert.equal(root.field3c4e8.field3218.field4, 0);
  assert.notEqual(root.field1e274.field3218, root.field3c4e8.field3218);
  assert.throws(() => createNativePetLnzLibraries(f.actor, f.world).prepare(descriptor, null), /getShlGlobals/);
  assert.ok(descriptor.fielddc8 instanceof Uint8Array);
  assert.equal(f.heap.readPointer(descriptor.fielddc8, 0x10), descriptor.fielddc8.field10);
  assert.throws(() => createNativePetLnzLoading(f.actor, f.world).load("Cat.lnz"), /getScriptCallbackGlobals/);
  assert.throws(() => createNativePetLnzCleanup(f.actor, f.world).clear(new Uint8Array(32)), /shared aggregate/);
});

test("SetStateMachine completes original STBL, aggregate cleanup and CAT ScriptSprite initialization on one raw heap", {
  skip: !process.env.PETZ_GAME_DIR,
}, async () => {
  const digest = value => createHash("sha256").update(value).digest("hex");
  const exe = readFileSync(join(process.env.PETZ_GAME_DIR, "Petz 5.exe"));
  const sourceSha256 = "908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab";
  assert.equal(digest(exe), sourceSha256);
  const packet = { format: "petz-native-state-names-v1", source: "Petz 5.exe", sourceSha256,
    resources: [
      { kind: "STBL", name: "1000", language: "1033", offset: 2487392, size: 2249,
        sha256: "e223d20f75f8a62943ae24d4e8bbb40e3e2ad394dedf3f263fbe131eb0ed6511" },
      { kind: "STBL", name: "3000", language: "1033", offset: 2490096, size: 1125,
        sha256: "482f76d4ad375bfe7759eb227f867af4523aed17c50d62e326ae0a28fda3ad91" },
    ].map(row => ({ ...row, encoded: exe.subarray(row.offset, row.offset + row.size).toString("base64") })) };
  const names = await loadNativeStateNameResources({ fetchImpl: async () => ({ ok: true, json: async () => packet }) });
  const catDll = readFileSync(join(process.env.PETZ_GAME_DIR, "Resource", "Catz 5 Rez.dll"));
  assert.equal(digest(catDll), "8a130c7d8ee5c0ec530d7a27d89312dbec31adbc1803f39a4d9f846648871869");
  const bhd = catDll.subarray(11241920, 11241920 + 67334), catModule = {}, resource = {}, leases = new Set();
  assert.equal(digest(bhd), "59425249ccc52aec792bfd83725dff541cc9f5279250b8f9262e45b39bcc4a67");
  const f = fixture(), globals = { field518: names.module, field51c: [catModule], field520: 1, field52c: 0, flag18: 0 };
  const requests = [];
  Object.assign(f.world, {
    getShlGlobals: () => globals, updateInitGasGuage() {}, getGlobalBallGroupMaster: () => catModule,
    findResource(module, name, type) {
      requests.push([name, type]);
      if (module === names.module) return type.toUpperCase() === "STBL"
        ? names.hostServices.findResource(module, name, type) : null;
      assert.equal(module, catModule); assert.equal(name.toUpperCase(), "CAT");
      assert.equal(type.toUpperCase(), "BHD"); return resource;
    },
    sizeofResource: (module, item) => module === names.module ? names.hostServices.sizeofResource(module, item) : bhd.length,
    loadResource(module, item) {
      if (module === names.module) return names.hostServices.loadResource(module, item);
      assert.equal(item, resource); const lease = bhd.slice(); leases.add(lease); return lease;
    },
    lockResource: handle => leases.has(handle) ? handle : names.hostServices.lockResource(handle),
    freeResource: handle => leases.has(handle) ? leases.delete(handle) : names.hostServices.freeResource(handle),
  });
  const root = f.info.field1414, descriptor = root.field5a760;
  root.field118fc = 234; root.field1e274.field118fc = 345;
  assert.equal(createNativePetStartup(f.actor, f.world).setStateMachine(0), undefined);
  const global = f.actor.execution.field3d48, ballz = f.actor.execution.field3080;
  assert.ok(global instanceof Uint8Array); assert.equal(global.length, 0x54);
  assert.equal(global.field44.fieldc, f.actor); assert.equal(f.heap.readPointer(global, 0x50), f.actor);
  assert.equal(global.field44.field8, f.actor.execution.field4bd8);
  assert.equal(root.field118fc, 100); assert.equal(root.field1e274.field118fc, 100);
  assert.equal(root.field5a760, descriptor);
  assert.deepEqual(requests, [[3000, "STBL"], [1000, "STBL"], ["Cat", "bhd"], ["Cat", "bhd"]]);
  for (const [machine, id, count] of [[global, "3000", 2], [f.actor.stateMachine, "1000", 86]]) {
    const resourceRow = packet.resources.find(row => row.name === id);
    const source = f.heap.resolvePointer(machine.field38), index = f.heap.resolvePointer(machine.field3c);
    assert.ok(source instanceof Uint8Array); assert.ok(index instanceof Uint8Array);
    assert.equal(source.fieldc, 0); assert.equal(index.fieldc, 0); assert.equal(index.field8, count * 4);
    const nameBytes = f.world.globalLock(source.field18), indexBytes = f.world.globalLock(index.field18);
    assert.equal(digest(nameBytes), resourceRow.sha256);
    const offsets = new DataView(indexBytes.buffer, indexBytes.byteOffset, indexBytes.byteLength);
    let offset = 0;
    for (let i = 0; i < count; i++) {
      assert.equal(offsets.getUint32(i * 4, true), offset);
      while (nameBytes[offset++] !== 0) assert.ok(offset < nameBytes.length);
    }
    f.world.globalUnlock(source.field18); f.world.globalUnlock(index.field18);
  }
  assert.equal(ballz.fieldc, ballz); assert.equal(ballz.field150, 67); assert.equal(ballz.field154, 16040);
  assert.equal(ballz.field174, 2); assert.equal(ballz.field10cc[3].field548, 512);
  assert.equal(f.actor.stackReset.stackSlots.length, 6); assert.equal(f.actor.stackReset.secondaryStacks.length, 5);
  assert.equal(names.diagnostics().outstandingLoads, 0); assert.equal(leases.size, 0);
  assert.equal(f.heap.diagnostics().globalLocks, 2);
  // Continue the constructed actor through real47d910 and both pet virtuals.
  const script = catDll.subarray(11326552, 11326552 + 236088);
  assert.equal(digest(script), "8ce755c0ccc7a1fbe9b5e4e56345174a1cfc1d43551c768a0f36f48ed66f0f70");
  const queue = createNativeScriptQueue(f.actor, f.world);
  f.world.resetStackFudger = (_actor, offset) => createNativeFudgerSetup(f.actor, f.world).resetStackFudger(offset);
  f.world.queueStackWords = (_actor, words) => queue.queueStackWords(words);
  f.actor.stackReset.resources = {
    get field150() { return f.actor.execution.field3080.field150; },
    get field322c() { return f.actor.execution.field322c; },
  };
  createNativePetScriptLoading(f.actor, f.world).load("CAT.scp", null, script, script.length);
  assert.equal(f.actor.execution.field339c, new DataView(script.buffer, script.byteOffset).getInt32(78, true));
  assert.equal(f.actor.execution.field33bc, f.actor.execution.field33a4);
  assert.equal(f.actor.execution.field3030, -1);
  assert.equal(f.actor.execution.flag3014, 1);
  assert.equal(f.actor.stackReset.stackSlots[0].field90, 0);
  assert.equal(f.heap.diagnostics().globalLocks, 2);
});
