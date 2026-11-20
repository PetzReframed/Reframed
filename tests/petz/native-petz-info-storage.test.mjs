import test from "node:test";
import assert from "node:assert/strict";
import { createNativeRuntimeMemory } from "../../web/shared/native-runtime-memory.js";
import { createNativeActorStorage } from "../../web/petz/native-actor-storage.js";
import { createNativePetConstruction } from "../../web/petz/native-pet-construction.js";
import { constructNativePetzInfo } from "../../web/petz/native-petz-info-construction.js";
import { createNativeLnzConstruction } from "../../web/petz/native-lnz-construction.js";
import { nativePetzInfoTraits } from "../../web/petz/native-petz-info-storage.js";
import { createNativePetLnzGeometry } from "../../web/petz/native-pet-lnz-geometry.js";
import { createNativeLnzAverage } from "../../web/petz/native-lnz-average.js";

function fixture() {
  const allocations = [];
  const memory = createNativeRuntimeMemory({ allocateBytes(size) {
    const raw = new Uint8Array(size).fill(0xa5); allocations.push(raw); return raw;
  } });
  const world = { ...memory.hostServices, nextUnixTime: () => 123, nextRandom: () => 20,
    getNativeNullSprite: () => null };
  return { memory, world, allocations };
}

test("actual PetSprite constructs raw PetzInfo and three LnZ members without size-dispatch allocation", () => {
  const f = fixture(), raw = f.world.allocateNativePetConstruction(0x4be4);
  const actor = createNativeActorStorage(f.memory, raw, "pet");
  assert.equal(createNativePetConstruction(actor, f.world).construct(1), actor);
  const info = actor.execution.field4b64, root = info.field1414;
  assert.ok(info instanceof Uint8Array); assert.equal(f.memory.owner(info), info);
  assert.equal(info.length, 0x5bc88); assert.equal(info.field0.address, 0x5b9d90);
  assert.equal(info.field1408.field4, actor.execution.field4b58);
  assert.equal(info.field1408.field8, actor.execution.field4b58);
  assert.equal(f.memory.readPointer(raw, 0x4b64), info);
  for (const offset of [0x5bb80,0x5bb84,0x5bb88,0x5bc84]) {
    const owner=f.world.allocateNativePetConstruction(24);
    const name=`field${offset.toString(16)}`, previous=info[name];
    f.memory.writePointer(info,offset,owner);
    assert.equal(info[name],owner,'genome and attitudes read live pointer bytes');
    info[name]=previous;f.world.freeNativePetConstruction(owner);
  }
  const traitRows = nativePetzInfoTraits(info.field9b0.field0);
  assert.deepEqual(traitRows.map(row => row.field4), [50, 50, 50, 0, 0, 0, 10, 0, 0]);
  assert.equal(traitRows[8].field0.address, 0x5a95bc);
  assert.equal(f.memory.owner(traitRows[8]).byteLength, 0x18c);
  const tokens = new Set();
  for (const [lnz, offset] of [[root, 0x1414], [root.field1e274, 0x1f688], [root.field3c4e8, 0x3d8fc]]) {
    assert.equal(lnz.backing.buffer, info.buffer); assert.equal(lnz.backing.byteOffset, info.byteOffset + offset);
    assert.equal(lnz.field8, -1); assert.equal(lnz.field118fc, 100); assert.equal(lnz.field11900, 130);
    assert.equal(lnz.field3218, null); assert.equal(lnz.field30dc.fielda0, -2);
    const token = lnz.field30dc.fielde4, retained = f.memory.resolvePointer(token); tokens.add(token);
    assert.equal(f.memory.owner(retained).length, 0x1c); assert.equal(retained.fieldc.fieldc, null);
    assert.equal(lnz.field8dc.length, 512); assert.equal(lnz.field8dc[511].field0, -1);
    assert.equal(lnz.field8dc[511].field8.field0.length, 0);
    assert.equal(lnz.field15110.length, 445 * 14, "inline capacity ends at1b268");
    assert.equal(lnz.field12908[0], 0xa5a5a5a5 | 0, "unwritten Linez remain allocator bytes");
    assert.equal(info[offset + 5], 0xa5, "header byte store preserves padding");
  }
  assert.equal(tokens.size, 3);
  assert.equal(root.field5a760.byteLength, 0xdd8);
  assert.ok(root.field5a760.backing.subarray(0, 18 * 0xc4).every(byte => byte === 0));
  assert.equal(root.field5a760.fielddcc.field0.byteLength, 16);
  assert.equal(root.field5a760.fielddcc.field8, 2);
  assert.equal(info.field12d14, 130);
  assert.deepEqual(f.memory.diagnostics(), { heapAllocations: 1589, globalAllocations: 0, globalLocks: 0, allocatedBytes: 403800 });
});

test("PetzInfo allocation order and independently recreated LnZ reset retain exact raw owners", () => {
  const f = fixture(), info = f.world.allocateNativePetConstruction(0x5bc88);
  assert.equal(constructNativePetzInfo(info, f.world), info);
  const oneLnz = [...Array(513).fill(0), 0x1c, 0, 0x1a4, 0x80, 0xa0, 0];
  assert.deepEqual(f.allocations.map(raw => raw.length), [0x5bc88, 0x18c,
    ...oneLnz, ...oneLnz, ...oneLnz, 0xdd8, 0x10, 0, 0, 0, 0]);
  const root = info.field1414, before = f.allocations.length, token = root.field30dc.fielde4;
  root.fieldd7d4[4] = 17; root.field118fc = 900; root.field12908[0] = 22;
  createNativeLnzConstruction(f.world).reset(root);
  assert.equal(root.fieldd7d4[4], 248); assert.equal(root.field118fc, 100);
  assert.equal(root.field12908[0], 22); assert.equal(root.field30dc.fielde4, token);
  assert.equal(f.allocations.length, before);
  const view = new DataView(info.buffer);
  root.field37d4[9] = -30; assert.equal(view.getInt32(0x1414 + 0x37d4 + 36, true), -30);
  info.flag9c0 = 1; assert.equal(info.field9c0.field0, 1);
  info.field9c0.field1 = 3; assert.equal(info.flag9c1, 3);
});

test("geometry startup reads the actual age trait behind a raw pointer allocation", () => {
  const f = fixture(), actor = createNativeActorStorage(f.memory, f.world.allocateNativePetConstruction(0x4be4), "pet");
  createNativePetConstruction(actor, f.world).construct(1);
  const info = actor.execution.field4b64, trait = nativePetzInfoTraits(info.field9b0.field0)[8], events = [];
  trait.field4 = 56;
  Object.assign(f.world, {
    averagePetLnz(owner, root, adult, young, weight) {
      assert.equal(owner, actor); assert.equal(root, info.field1414);
      assert.equal(adult, root.field1e274); assert.equal(young, root.field3c4e8);
      assert.equal(weight, 50); events.push("average");
    },
    reloadPetBallzGeometry: () => events.push("geometry"),
    adjustPetLnzGeometry(owner, ballz, overrides) { assert.equal(overrides, info.field9c0); events.push("appearance"); },
  });
  createNativePetLnzGeometry(actor, f.world).reload();
  assert.deepEqual(events, ["average", "geometry", "appearance"]);
  assert.equal(actor.execution.field31cc, 100); assert.equal(actor.execution.field31f4, 130);
});

test("continuous LnZ bytes compose with actual473100 owned copy and473500 numeric blending", () => {
  const f = fixture(), info = f.world.allocateNativePetConstruction(0x5bc88);
  constructNativePetzInfo(info, f.world);
  Object.assign(f.world, {
    getBallStateRetained: token => f.memory.resolvePointer(token),
    getNativeLnzCopyBacking: (lnz, offset, length) => f.memory.bytes(lnz, offset, length),
  });
  const root = info.field1414, adult = root.field1e274, young = root.field3c4e8;
  const token = root.field30dc.fielde4, allocated = f.memory.diagnostics().heapAllocations;
  adult.field118fc = 120; young.field118fc = 80;
  adult.field11904[4] = 25; young.field11904[4] = 9;
  adult.field37d4[13] = 987;
  createNativeLnzAverage(f.world).average(root, adult, young, 25);
  assert.equal(root.field118fc, 110); assert.equal(root.field11904[4], 21);
  assert.equal(root.field37d4[13], 987);
  assert.equal(root.field30dc.fielde4, token);
  assert.equal(f.memory.diagnostics().heapAllocations, allocated);
  assert.equal(new DataView(info.buffer).getInt32(0x1414 + 0x118fc, true), 110);
});

test("null trait allocation preserves native base stores and does not reach LnZ construction", () => {
  const f = fixture(), info = f.world.allocateNativePetConstruction(0x5bc88);
  f.world.allocateNativePetConstruction = () => null;
  assert.throws(() => constructNativePetzInfo(info, f.world), /trait allocation/);
  assert.equal(info.field0.address, 0x5b9d70);
  assert.equal(info.field9b0.field0, null); assert.equal(info.field9b0.field8, 9);
  assert.equal(info.flag4, 1);
  assert.equal(new DataView(info.buffer).getUint32(0x1414, true), 0xa5a5a5a5);
  assert.equal(f.allocations.length, 1);
});
