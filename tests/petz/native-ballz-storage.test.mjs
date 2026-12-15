import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createHash } from "node:crypto";
import { createNativeRuntimeMemory } from "../../web/shared/native-runtime-memory.js";
import { createNativeActorStorage } from "../../web/petz/native-actor-storage.js";
import { createNativePetConstruction } from "../../web/petz/native-pet-construction.js";
import { createNativeAlpoInitialization } from "../../web/petz/native-alpo-initialization.js";
import { createNativeBallzInitialization } from "../../web/petz/native-ballz-initialization.js";
import { prepareNativeBallzStorage, nativeBallzDwords, nativeBallzFrameStorage,
  nativeBallzCartesianStorage } from "../../web/petz/native-ballz-storage.js";

function fixture(header) {
  const allocations = [], events = [];
  const memory = createNativeRuntimeMemory({ allocateBytes(size) {
    const raw = new Uint8Array(size).fill(0xa5); allocations.push(raw); return raw;
  } });
  const module = {}, globals = { flag18: 0, field518: module, field520: 0, field52c: 0 };
  const world = { ...memory.hostServices, nextUnixTime: () => 123, nextRandom: () => 20,
    getNativeNullSprite: () => null, getShlGlobals: () => globals, updateInitGasGuage() {},
    findResource(mod, name, type) {
      assert.equal(mod, module); assert.equal(name, "CAT"); assert.equal(type.toUpperCase(), "BHD");
      events.push("find"); return header;
    },
    sizeofResource: (_module, resource) => resource.length,
    loadResource: (_module, resource) => resource,
    lockResource: resource => resource,
    freeResource(resource) { assert.equal(resource, header); events.push("release-resource"); },
    getGlobalBallGroupMaster: () => module,
  };
  return { allocations, events, memory, world };
}
function packedHeader() {
  const bytes = new Uint8Array(0xc66), data = new DataView(bytes.buffer);
  for (const [offset, value] of [[0, 0xc66], [2, 14], [4, 15], [6, 2],
    [0xac, 1], [0xae, 3], [0x26, -23], [0x28, 100]]) data.setInt16(offset, value, true);
  data.setInt32(12, 3, true); return bytes;
}
function actor(f) {
  const value = createNativeActorStorage(f.memory, f.world.allocateNativePetConstruction(0x4be4), "pet");
  createNativePetConstruction(value, f.world).construct(1); return value;
}

test("Ballz constructor decorates its exact raw receiver with byte aliases and preserves untouched padding", () => {
  const f = fixture(), raw = f.world.allocateNativePetConstruction(0xb220), before = raw.slice();
  assert.equal(prepareNativeBallzStorage(f.memory, raw), raw);
  assert.deepEqual([...raw], [...before], "projection performs no native stores");
  const body = createNativeBallzInitialization({}, f.world);
  assert.equal(body.construct(raw, null), raw);
  assert.equal(raw.fieldc, raw); assert.equal(raw.field4, raw); assert.equal(raw.field8, raw);
  assert.equal(f.memory.readPointer(raw, 0xc), raw);
  assert.equal(f.memory.readPointer(raw, 0x16c), raw.field168);
  assert.equal(raw.field174, 0); raw.field168.fieldc = 3;
  assert.equal(new DataView(raw.buffer).getInt32(0x174, true), 3);
  assert.equal(raw.field188[0], 0xa5a5a5a5 | 0);
  assert.equal(raw.field9218[511], 0xa5a5a5a5 | 0);
  assert.equal(raw.field7b38[444][2], 0xa5a5a5a5 | 0);
  assert.equal(raw[0x15], 0xa5); assert.equal(raw[0x7ae9], 0xa5);
  assert.deepEqual([...raw.slice(0x9c8, 0x9cc)], [0, 0xa5, 0xa5, 0xa5], "9c8 is a byte store");
  assert.equal(raw.field10e8[511].field28[2], 256);
  raw.field10e8[1].field10[2] = -91;
  assert.equal(new DataView(raw.buffer).getInt32(0x10e8 + 0x34 + 0x18, true), -91);
  assert.deepEqual(f.allocations.map(a => a.length), [0xb220, 0, 0, 0]);
  assert.ok(raw.field138 instanceof Uint8Array); assert.equal(f.memory.owner(raw), raw);
});

test("copied pointer bytes resolve before constructor writes and released aliases reject access", () => {
  const f = fixture(), raw = f.world.allocateNativePetConstruction(0xb220), target = {};
  f.memory.writePointer(raw, 0x184, target);
  prepareNativeBallzStorage(f.memory, raw);
  assert.equal(raw.field184, target);
  f.world.freeNativePetConstruction(raw);
  assert.throws(() => raw.field184, /has not been freed/);
});

test("Ballz model and frame pointers follow raw copies and replaced readers without masking embedded links", () => {
  const f = fixture(), memory = f.memory, allocate = f.world.allocateNativePetConstruction;
  const ballz = prepareNativeBallzStorage(memory, allocate(0xb220)), frame = nativeBallzFrameStorage(allocate(0x550));
  const model = {}, other = {};
  ballz.field184 = model;
  ballz.fieldc = other;
  frame.field544 = model;
  assert.equal(ballz.field184, model);
  assert.equal(frame.field544, model);
  ballz.copyWithin(0x184, 0xc, 0x10);
  frame.set(ballz.subarray(0xc, 0x10), 0x544);
  assert.equal(ballz.field184, other);
  assert.equal(frame.field544, other);
  const read = memory.readPointer, calls = [];
  memory.readPointer = function (raw, offset) {
    assert.equal(this, memory);
    calls.push([raw === ballz ? "model" : raw === frame ? "frame" : "other", offset]);
    return read(raw, offset);
  };
  assert.equal(ballz.fieldc, other);
  assert.equal(ballz.field184, other);
  assert.equal(frame.field544, other);
  const link = ballz.field168;
  assert.deepEqual(calls, [["model", 0xc], ["model", 0x184], ["frame", 0x544]]);
  memory.readPointer = read;
  memory.writePointer(ballz, 0x168, model);
  assert.equal(ballz.field168, link);
  assert.equal(link.field0, model);
});

test("released frame and Cartesian records cannot expose cached fields or mutate reused bytes", () => {
  const f = fixture(), frame = nativeBallzFrameStorage(f.world.allocateNativePetConstruction(0x550));
  const cartesian = nativeBallzCartesianStorage(f.world.allocateNativePetConstruction(20));
  frame.field10 = 12; cartesian.points[0][1] = -32;
  const frameBytes = frame.slice(), cartesianBytes = cartesian.slice();
  f.world.freeNativePetConstruction(frame); f.world.freeNativePetConstruction(cartesian);
  assert.throws(() => frame.field10, /has not been freed/);
  assert.throws(() => { frame.field10 = 99; }, /has not been freed/);
  assert.throws(() => frame.state, /has not been freed/);
  assert.throws(() => cartesian.points, /has not been freed/);
  assert.throws(() => cartesian.bytes, /has not been freed/);
  assert.deepEqual([...frame], [...frameBytes]); assert.deepEqual([...cartesian], [...cartesianBytes]);
});

test("actual XLoad, BHD maps, sizing and four frame caches share one size-agnostic heap", () => {
  const header = packedHeader(), f = fixture(header), pet = actor(f), lnz = pet.execution.field4b64.field1414;
  const raw = f.world.allocateNativePetConstruction(0xb220), body = createNativeBallzInitialization(pet, f.world);
  body.construct(raw, null); body.init(raw, "Resource\\", lnz, "CAT");
  assert.equal(raw.fieldc, raw); assert.equal(lnz.field8c8, raw); assert.equal(raw.field174, 1);
  assert.deepEqual(f.events, ["find", "release-resource"]);
  assert.equal(raw.field150, 2); assert.equal(raw.field154, 3);
  assert.deepEqual(nativeBallzDwords(raw.field138), [0, 0, 0]);
  assert.deepEqual(nativeBallzDwords(raw.field144), [9998, 9998, 9998]);
  assert.equal(f.memory.readPointer(raw, 0x138), raw.field138);
  assert.deepEqual([...raw.field188.slice(0, 2)], [-23, 100]);
  assert.equal(raw.field9214, 50); assert.equal(raw.field10e0, 2);
  for (let i = 0; i < 4; i++) {
    const frame = raw.field10cc[i];
    assert.ok(frame instanceof Uint8Array); assert.equal(frame.length, 0x550);
    assert.equal(f.memory.readPointer(raw, 0x10cc + i * 4), frame);
    assert.equal(frame.field548, 447); assert.equal(frame.field54c, 447);
    assert.equal(frame.field10, -1); assert.equal(frame.fieldb0, -2);
    assert.equal(frame.field544.length, 4470);
    assert.equal(f.memory.readPointer(frame, 0x544), frame.field544);
    assert.ok(frame.field544.every(byte => byte === 0));
    assert.equal(f.memory.owner(f.memory.resolvePointer(frame.fieldf4)).length, 0x1c);
    assert.equal(frame[0xc], 0xa5); assert.equal(frame[0x144], 0xa5);
  }
  assert.equal(raw.field164.fieldc, 0); assert.equal(raw.field7b30.fieldc, 1);
  assert.equal(raw.field7b34.length, 954); assert.ok(raw.field7b34.every(byte => byte === 0xa5));
  assert.ok(header.slice(0x496, 0x49a).every(byte => byte === 0), "source resource was already zero");
});

test("actual ScriptSprite publishes the same Ballz before reaching missing resource service", () => {
  const f = fixture(), pet = actor(f), lnz = pet.execution.field4b64.field1414;
  delete f.world.findResource;
  assert.throws(() => createNativeAlpoInitialization(pet, f.world).initScriptSprite("Resource\\", lnz, "CAT", null, 0), /findResource/);
  const raw = pet.execution.field3080;
  assert.ok(raw instanceof Uint8Array); assert.equal(raw.length, 0xb220);
  assert.equal(raw.fieldc, raw); assert.equal(raw.field184, lnz); assert.equal(raw.field174, 1);
  assert.equal(f.memory.readPointer(pet.execution.backing, 0x3080), raw);
  assert.equal(raw.field168.field4, pet.execution.field3074);
  assert.equal(raw.field164.field0, 0x5a8bac);
  assert.equal(raw.field150, 0); assert.deepEqual(raw.field10cc, [null, null, null, null]);
});

test("original CAT BHD completes actual ScriptSprite initialization and Ballz caches on raw heap", {
  skip: !process.env.PETZ_GAME_DIR,
}, () => {
  const source = readFileSync(join(process.env.PETZ_GAME_DIR, "Resource", "Catz 5 Rez.dll"));
  const digest = bytes => createHash("sha256").update(bytes).digest("hex");
  assert.equal(digest(source), "8a130c7d8ee5c0ec530d7a27d89312dbec31adbc1803f39a4d9f846648871869");
  const header = source.subarray(11241920, 11241920 + 67334);
  assert.equal(digest(header), "59425249ccc52aec792bfd83725dff541cc9f5279250b8f9262e45b39bcc4a67");
  const f = fixture(header), pet = actor(f), lnz = pet.execution.field4b64.field1414;
  createNativeAlpoInitialization(pet, f.world).initScriptSprite("Resource\\", lnz, "CAT", null, 0);
  const raw = pet.execution.field3080;
  const data = new DataView(header.buffer, header.byteOffset, header.byteLength);
  assert.equal(raw.field150, 67); assert.equal(raw.field154, 16040);
  assert.equal(raw.field15c, data.getInt16(0xac, true));
  for (let i = 0; i < 67; i++) assert.equal(raw.field188[i], data.getInt16(0x26 + i * 2, true));
  const groups = nativeBallzDwords(raw.field138); let first = 0;
  for (let group = 0; group < raw.field15c; group++) {
    const last = data.getInt16(0xae + group * 2, true);
    for (; first < last; first++) assert.equal(groups[first], group);
  }
  assert.equal(first, 16040); assert.ok(nativeBallzDwords(raw.field144).every(value => value === 9998));
  assert.equal(raw.field10cc[3].field548, 512); assert.equal(raw.field10e0, 67);
  assert.equal(digest(header), "59425249ccc52aec792bfd83725dff541cc9f5279250b8f9262e45b39bcc4a67", "immutable resource source");
  assert.equal(raw.field174, 2, "actor and LnZ own the same raw Ballz");
  assert.equal(pet.execution.field33f8.fieldc, 1);
  assert.equal(pet.execution.field33f4.length, 600);
  assert.equal(pet.stackReset.stackSlots.length, 6); assert.equal(pet.stackReset.secondaryStacks.length, 5);
  assert.equal(f.memory.diagnostics().globalLocks, 2, "frame scratch and ScriptSprite selector stay locked");
});

// Typed-array push (Ballz drawing): a decorated Ballz, frame or Cartesian accessor and a
// DWORD vector cell check their allocation's lifetime through its span while
// the heap's bytes() is its own, instead of calling bytes(). Seeded reads and
// writes, frees and a replaced bytes() must give the former module's values,
// bytes, failures and bytes() calls.
test("decorated accessors and DWORD cells equal the former module's, through frees and a replaced bytes()", async () => {
  const OLD = await import("./native-ballz-storage-typed-push-reference.js");
  const NEW = { prepareNativeBallzStorage, nativeBallzDwords, nativeBallzFrameStorage, nativeBallzCartesianStorage };
  const run = (api, seed) => {
    let s = seed; const random = () => { s = (Math.imul(s, 1103515245) + 12345) | 0; return (s >>> 8) / 16777216; };
    const int = (a, b) => a + Math.floor(random() * (b - a + 1)), log = [];
    const memory = createNativeRuntimeMemory({ allocateBytes: n => new Uint8Array(n).fill(int(0, 255)) }), alloc = memory.hostServices.allocateNativePetConstruction;
    const ballz = api.prepareNativeBallzStorage(memory, alloc(0xb220)), frame = api.nativeBallzFrameStorage(alloc(0x550)), cartesian = api.nativeBallzCartesianStorage(alloc(20));
    const vector = alloc(64), words = api.nativeBallzDwords(vector), names = ["field150", "field10c0", "field9c8", "field78e8", "field184"];
    const read = f => { try { const v = f(); return typeof v === "object" && v !== null ? (ArrayBuffer.isView(v) ? `view${v.length}` : "object") : v; } catch (error) { return error.message; } };
    for (let step = 0; step < 300; step++) {
      const r = random();
      if (r < 0.02 && !memory.bytes.wrapped) { const bytes = memory.bytes; memory.bytes = (...a) => { log.push("bytes"); return bytes(...a); }; memory.bytes.wrapped = true; }
      else if (r < 0.03) for (const v of [ballz, frame, vector][int(0, 2)] === ballz ? [ballz] : [frame, vector]) { try { memory.hostServices.freeNativePetConstruction(v); log.push("free"); } catch (error) { log.push(error.message); } }
      else if (r < 0.35) log.push(read(() => ballz[names[int(0, 3)]]));
      else if (r < 0.5) log.push(read(() => { ballz[names[int(0, 2)]] = int(-5, 5); return ballz.field150; }));
      else if (r < 0.6) log.push(read(() => ballz.field9a20[int(0, 20)]));
      else if (r < 0.7) log.push(read(() => frame.field10), read(() => frame.state));
      else if (r < 0.75) log.push(read(() => { frame.field10 = int(0, 99); return frame.field10; }));
      else if (r < 0.8) log.push(read(() => cartesian.points), read(() => cartesian.bytes));
      else if (r < 0.9) log.push(read(() => words[int(0, 15)]));
      else log.push(read(() => { words[int(0, 15)] = int(-9, 9); return words[3]; }));
    }
    return [log, [...ballz.slice(0, 0x200)], [...frame], [...vector]];
  };
  for (let seed = 1; seed <= 200; seed++) assert.deepEqual(run(NEW, seed), run(OLD, seed), `seed ${seed}`);
});
