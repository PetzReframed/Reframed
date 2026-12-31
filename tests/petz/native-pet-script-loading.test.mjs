import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createHash } from "node:crypto";
import { createNativeRuntimeMemory } from "../../web/shared/native-runtime-memory.js";
import { createNativeActorStorage } from "../../web/petz/native-actor-storage.js";
import { createNativePetConstruction } from "../../web/petz/native-pet-construction.js";
import { createNativePetScriptLoading } from "../../web/petz/native-pet-script-loading.js";
import { createNativeRawMemory } from "../../web/petz/native-raw-memory.js";
import { nativeStackWords } from "../../web/petz/native-stack-storage.js";
import { nativeBallzDwords } from "../../web/petz/native-ballz-storage.js";
const digest = value => createHash("sha256").update(value).digest("hex");
function fixture() {
  const heap = createNativeRuntimeMemory({ allocateBytes: size => new Uint8Array(size).fill(0xa5) });
  const diagnostics = [], calls = [], error = { parameter: "", code: 0 };
  const world = { ...heap.hostServices, nextUnixTime: () => 123, nextRandom: () => 20,
    getShlGlobals: () => null,
    getNativeNullSprite: () => null, getRawMemoryErrorState: () => error,
    reportRawMemoryDiagnostic: (...args) => diagnostics.push(args),
    resolveReferenceLinkHead: (actor, offset) => actor.execution[`field${offset.toString(16)}`],
    setAction: (actor, ...args) => calls.push(["setAction", ...args]),
    resetScriptInitialization: () => calls.push(["reset"]),
  };
  const actor = createNativeActorStorage(heap, world.allocateNativePetConstruction(0x4be4), "pet");
  createNativePetConstruction(actor, world).construct(1);
  return { heap, world, actor, diagnostics, calls, error, load: createNativePetScriptLoading(actor, world).load };
}
const signature = Uint8Array.from([..."PFM_[V2.001] (c) 1997 PF. Magic, Inc. Lets not talk about me.\0"].map(c => c.charCodeAt(0)));
function scp(rows, pool = []) {
  const result = new Uint8Array(148 + rows.length * 32 + pool.length * 4), v = new DataView(result.buffer);
  result.set(signature); result.set(signature, result.length - 62);
  v.setInt32(62, 2, true); v.setInt32(66, 1, true); v.setInt32(78, rows.length, true);
  rows.forEach((row, i) => row.forEach((n, j) => v.setInt32(82 + i * 32 + j * 4, n, true)));
  v.setInt32(82 + rows.length * 32, pool.length, true);
  pool.forEach((n, i) => v.setInt32(86 + rows.length * 32 + i * 4, n, true)); return result;
}
test("binary SCP overlay replaces IDs, appends new actions, rebases pools and preserves first transitions", () => {
  const f = fixture(), main = scp([[0,0,0,0,0,0,0,0], [1,1,0,1,0,1,0,0]], [2,0x40000000]);
  const extra = scp([[1,1,1,0,0,1,0,0], [2,1,1,0,0,1,0,0]], [2,0x40000000]);
  const raw = createNativeRawMemory(f.world);
  f.world.loadRawMemoryFile = (memory, path, mode, flags, required) => {
    assert.deepEqual([mode, flags, required], ["rb", 0, path === "base" ? 1 : 0]);
    const data = path === "base" ? main : extra; raw.allocate(memory, data.length, 0);
    raw.lock(memory, 0, 0).set(data); raw.unlock(memory); return 0;
  };
  f.load("base", "overlay");
  const s = f.actor.execution;
  assert.equal(s.field339c, 3); assert.equal(s.field33a4, 4); assert.equal(s.field33bc, 4);
  assert.equal(s.field2dc0, 5); assert.equal(s.field301a, 1);
  assert.equal(f.actor.stackReset.normalActions[1].field1c, 2);
  assert.equal(f.actor.stackReset.normalActions[2].field1c, 2);
  assert.deepEqual(f.actor.stackReset.transitions.slice(0, 4), [0,0,1,0]);
  assert.deepEqual(nativeBallzDwords(s.field33c4), [2,0x40000000,2,0x40000000]);
  assert.deepEqual(nativeBallzDwords(s.field33fc), [-1,-1,-1]);
  assert.deepEqual(f.calls, [["setAction",2,5],["reset"]]);
  assert.ok(f.diagnostics.some(row => row[0] === 0x6437b8 && row[1] === 2));
  assert.equal(f.heap.diagnostics().globalAllocations, 0);
  assert.equal(f.heap.readPointer(s.backing, 0x33b8), f.actor.stackReset.baseActions);
});
test("script loading keeps command words packed until an array is requested", () => {
  const f = fixture(), words = Array.from({length: 257}, (_, i) => i === 0 ? 2 : i === 1 ? 0x40000000 : -i);
  const input = scp([[0,1,0,0,0,0,0,0]], words);
  let cells = 0;
  const define = Object.defineProperty;
  try {
    Object.defineProperty = (target, index, descriptor) => {
      if (Array.isArray(target) && target.length === words.length && typeof index === "number") cells++;
      return define(target, index, descriptor);
    };
    f.load("base", null, input, input.length);
  } finally { Object.defineProperty = define; }
  assert.equal(cells, 0);
  const raw = f.actor.execution.field33c4, playback = nativeStackWords(raw);
  assert.deepEqual(playback, words);
  playback[256] = -123;
  const exposed = nativeBallzDwords(raw);
  assert.equal(exposed[256], -123);
  assert.equal(nativeBallzDwords(raw), exposed);
  assert.ok(Object.hasOwn(exposed, 0));
  exposed[2] = 0x7fffffff;
  assert.equal(playback[2], 0x7fffffff);
  f.world.freeNativePetConstruction(raw);
  assert.throws(() => exposed[0], /freed/);
});

test("script validation still sees extended slots on a command array exposed during cleanup", () => {
  const f = fixture(), input = scp([[0,1,0,0,0,0,0,0]], [2]);
  const free = f.world.freeNativePetConstruction;
  f.world.freeNativePetConstruction = value => {
    const pool = f.actor.execution.field33c4;
    if (pool) nativeBallzDwords(pool)[1] = 0x40000000;
    return free(value);
  };
  f.load("base", null, input, input.length);
  assert.deepEqual(nativeBallzDwords(f.actor.execution.field33c4), [2,0x40000000]);
});

test("bad trailing sentinel retains published actions/pool, destroys only native temporaries", () => {
  const f = fixture(), input = scp([[0,0,0,0,0,0,0,0]]); input[input.length - 2] ^= 1;
  assert.throws(() => f.load("bad", null, input, input.length), e => e.nativeCode === 10);
  assert.equal(f.actor.execution.field339c, 1); assert.notEqual(f.actor.execution.field33c4, null);
  assert.equal(f.heap.diagnostics().globalAllocations, 0); assert.deepEqual(f.calls, []);
  assert.equal(f.diagnostics.at(-1)[2], 0x4b8);
});
test("host faults preserve the reached prefix and do not simulate native unwind", () => {
  const f = fixture(), input = scp([]); delete f.world.globalLock;
  assert.throws(() => f.load("host", null, input, input.length), /globalLock/);
  assert.equal(f.actor.execution.field138, 1); assert.equal(f.actor.execution.field2dc0, 5);
  assert.equal(f.heap.diagnostics().globalAllocations, 1);
});
test("original CAT SCP loads all mutable actions and transitions on one shared heap", { skip: !process.env.PETZ_GAME_DIR }, () => {
  const dll = readFileSync(join(process.env.PETZ_GAME_DIR, "Resource", "Catz 5 Rez.dll"));
  const input = dll.subarray(11326552, 11326552 + 236088);
  assert.equal(digest(input), "8ce755c0ccc7a1fbe9b5e4e56345174a1cfc1d43551c768a0f36f48ed66f0f70");
  const f = fixture(), source = new DataView(input.buffer, input.byteOffset, input.byteLength);
  const module = {}, resource = {}, leases = new Set(), requests = [];
  const globals = { field518: module, field51c: [], field520: 0, field52c: 0, flag18: 0 };
  Object.assign(f.world, {
    getShlGlobals: () => globals, updateInitGasGuage() {},
    findResource(owner, name, type) {
      assert.equal(owner, module); requests.push([name, type]);
      assert.equal(name, "CAT"); assert.equal(type, "scp"); return resource;
    },
    sizeofResource: (owner, item) => { assert.equal(item, resource); return input.length; },
    loadResource: () => { const lease = input.slice(); leases.add(lease); return lease; },
    lockResource: lease => { assert.ok(leases.has(lease)); return lease; },
    freeResource: lease => { assert.ok(leases.delete(lease)); },
  });
  f.load("CAT.scp", null);
  assert.deepEqual(requests, [["CAT", "scp"]]); assert.equal(leases.size, 0);
  const s = f.actor.execution, count = source.getInt32(78,true);
  assert.equal(s.field339c, count); assert.equal(s.field33bc, count);
  for (let i = 0; i < count; i++) {
    const row = f.actor.stackReset.normalActions[i];
    assert.equal(row.field0, source.getInt32(82+i*32,true));
    assert.equal(row.field1a, 0); assert.equal(row.field1c, source.getInt32(110+i*32,true));
    assert.deepEqual({...f.actor.stackReset.baseActions[i]}, {...row});
  }
  assert.equal(f.heap.diagnostics().globalAllocations, 0);
  assert.equal(s.field3028, source.getInt32(66,true));
  assert.equal(s.field302c, s.field3028);
});
