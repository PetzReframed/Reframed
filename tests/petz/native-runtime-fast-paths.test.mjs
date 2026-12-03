import test from "node:test";
import assert from "node:assert/strict";
import { createNativeRuntimeMemory, nativeByteDataView, nativeRuntimeByteDataView, nativeRuntimePointerWordsAreDirect } from "../../web/shared/native-runtime-memory.js";
import { createNativeActorStorage, createNativeHeapRecordViews, nativeActorHasFudgerAlias, nativeHeapRecordHasDirectFields } from "../../web/petz/native-actor-storage.js";

// Differential checks for the update-cost fast paths: each path must give the
// same values, bytes and error messages as the mechanism it replaces.
const pattern = n => Uint8Array.from({ length: n }, (_, i) => (i * 37 + 11) & 255);
const heap = () => createNativeRuntimeMemory({ allocateBytes: n => pattern(n) });
const outcome = run => { try { return { value: run() }; } catch (error) { return { error: `${error.constructor.name}: ${error.message}` }; } };
function random(seed) { return () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2 ** 32; }
const FUDGER_BYTES = [4, 0x34, 0x70, 0x7c];
const fudgerNames = () => {
  const names = [];
  for (let index = 0; index < 59; index++) for (let relative = 0; relative < 0xb8; relative += 4) {
    names.push([`${FUDGER_BYTES.includes(relative) ? "flag" : "field"}${(0x1e0 + index * 0xb8 + relative).toString(16)}`, index, `field${relative.toString(16)}`]);
  }
  return names;
};

// The former construction: one own accessor per name, closing over the
// actor's Fudger record, on the execution record.
function referenceActor(memory, raw) {
  const views = createNativeHeapRecordViews(memory, raw);
  const unsigned = [0x28, 0x2c, 0x38, 0x3c, 0x40, 0x44, 0x48, 0x4c, 0x50, 0x54, 0x58, 0x5c, 0x60, 0x64, 0x88, 0x8c, 0x90, 0x94, 0xa0, 0xa4, 0xb0, 0xb4];
  const execution = views.record(0, 0x3c6c), fudgers = [];
  for (let i = 0; i < 59; i++) fudgers.push(views.record(0x1e0 + i * 0xb8, 0xb8, { bytes: FUDGER_BYTES, unsigned }));
  for (const [name, index, target] of fudgerNames()) Object.defineProperty(execution, name, {
    configurable: true, enumerable: true, get: () => fudgers[index][target], set: value => { fudgers[index][target] = value; },
  });
  return { execution, fudgers };
}

test("shared Fudger aliases read and write exactly as the former per-actor closures", () => {
  const sides = [heap(), heap()].map(memory => ({ memory, raw: memory.hostServices.allocateNativePetConstruction(0x3c6c) }));
  const [old, next] = sides;
  const reference = referenceActor(old.memory, old.raw), actor = createNativeActorStorage(next.memory, next.raw, "alpo");
  const names = fudgerNames(), rand = random(7);
  const values = [0, 1, -1, 255, 256, 0x7fffffff, -0x80000000, 0x9999999a, 0xfffffffe, "12", NaN, null];
  for (let step = 0; step < 6000; step++) {
    const [name] = names[Math.floor(rand() * names.length)];
    if (rand() < 0.5) {
      const value = values[Math.floor(rand() * values.length)];
      assert.deepEqual(outcome(() => { actor.execution[name] = value; }), outcome(() => { reference.execution[name] = value; }), `write ${name}`);
    }
    assert.deepEqual(outcome(() => actor.execution[name]), outcome(() => reference.execution[name]), `read ${name}`);
  }
  assert.deepEqual(next.memory.bytes(next.raw), old.memory.bytes(old.raw));
  for (const [name, index, target] of names) {
    assert.equal(actor.execution[name], actor.fudgers[`0x${(0x1e0 + index * 0xb8).toString(16)}`][target], name);
    assert.ok(name in actor.execution, name);
  }
  // Receivers that inherit from the execution record reach the same Fudgers.
  const inherited = Object.create(actor.execution);
  assert.equal(inherited.field1e8, actor.execution.field1e8);
  // Freed storage fails through the Fudger record's own lifetime check.
  next.memory.hostServices.freeNativePetConstruction(next.raw);
  old.memory.hostServices.freeNativePetConstruction(old.raw);
  for (const [name] of names.slice(0, 50)) assert.deepEqual(outcome(() => actor.execution[name]), outcome(() => reference.execution[name]), `freed ${name}`);
});

test("only an untouched inherited Fudger alias counts as already defined", () => {
  const memory = heap(), raw = memory.hostServices.allocateNativePetConstruction(0x3c6c);
  const actor = createNativeActorStorage(memory, raw, "alpo"), fudger = actor.fudgers["0x1e0"];
  assert.equal(nativeActorHasFudgerAlias(actor.execution, "field1e8", fudger, "field8"), true);
  assert.equal(nativeActorHasFudgerAlias(actor.execution, "flag1e4", fudger, "field4"), true);
  assert.equal(nativeActorHasFudgerAlias(actor.execution, "field1e8", fudger, "fieldc"), false);
  assert.equal(nativeActorHasFudgerAlias(actor.execution, "field1e8", actor.fudgers["0x298"], "field8"), false);
  assert.equal(nativeActorHasFudgerAlias(actor.execution, "field3d04", fudger, "field8"), false);
  assert.equal(nativeActorHasFudgerAlias({ field1e8: 0 }, "field1e8", fudger, "field8"), false);
  Object.defineProperty(actor.execution, "field1e8", { configurable: true, enumerable: true, value: 3, writable: true });
  assert.equal(nativeActorHasFudgerAlias(actor.execution, "field1e8", fudger, "field8"), false);
  // Alias names stay excluded from the direct-field fast paths; others stay direct.
  assert.equal(nativeHeapRecordHasDirectFields(actor.execution, ["field1ec"]), false);
  assert.equal(nativeHeapRecordHasDirectFields(actor.execution, ["field140", "field144"]), true);
});

test("records keep fast accessors past one thousand distinct field names", () => {
  const memory = heap(), raw = memory.hostServices.allocateNativePetConstruction(0x4000);
  const record = createNativeHeapRecordViews(memory, raw).record(0, 0x4000, { bytes: [8], words: [0x20], unsigned: [0x40] });
  const data = new DataView(raw.buffer, raw.byteOffset, raw.byteLength);
  for (let offset = 0; offset < 0x4000 - 4; offset += 3) {
    const name = `field${offset.toString(16)}`, expected = offset === 8 ? data.getUint8(8) : offset === 0x20 ? data.getInt16(0x20, true) : offset === 0x40 ? data.getUint32(0x40, true) : data.getInt32(offset, true);
    assert.equal(record[name], expected, name);
  }
  assert.equal(record.constructor, Object);
  assert.equal(record.toString, Object.prototype.toString);
  assert.equal(Object.keys(record).join(), "backing");
});

test("record byte views equal the views of their checked bytes", () => {
  const memory = heap(), raw = memory.hostServices.allocateNativePetConstruction(0x80);
  const views = createNativeHeapRecordViews(memory, raw), record = views.record(0x10, 0x20);
  const view = nativeRuntimeByteDataView(record);
  assert.equal(view, nativeByteDataView(memory.bytes(record)));
  assert.equal(view.byteOffset, raw.byteOffset + 0x10);
  const custom = views.record(0x40, 0x10);
  Object.defineProperty(custom, "backing", { configurable: true, enumerable: true, writable: true, value: new Int32Array(raw.buffer, raw.byteOffset + 0x40, 4) });
  const customView = nativeRuntimeByteDataView(custom);
  assert.deepEqual([customView.byteOffset, customView.byteLength], [raw.byteOffset + 0x40, 16]);
  Object.defineProperty(custom, "backing", { value: new Uint8Array(32) });
  assert.deepEqual(outcome(() => nativeRuntimeByteDataView(custom)), outcome(() => memory.bytes(custom)));
  memory.hostServices.freeNativePetConstruction(raw);
  assert.deepEqual(outcome(() => nativeRuntimeByteDataView(record)), outcome(() => memory.bytes(record)));
});

test("direct pointer slots read and write as pointerWords elements", () => {
  for (const size of [0, 4, 30, 64]) {
    const sides = [heap(), heap()].map(memory => ({ memory, raw: memory.hostServices.allocateNativePetConstruction(size) }));
    const [old, next] = sides, items = [null, { address: 0x5aa34c }, { label: "a" }, 7];
    assert.equal(nativeRuntimePointerWordsAreDirect(next.memory), true);
    const rand = random(size + 3);
    for (let step = 0; step < 200; step++) {
      const index = Math.floor(rand() * (size / 4 + 2)) - 1, item = items[Math.floor(rand() * items.length)];
      const direct = () => {
        const count = next.memory.pointerWordCount(next.raw);
        if (!Number.isInteger(index) || index < 0 || index >= count) throw new Error("slot");
        return index * 4;
      };
      const viaArray = () => {
        const words = old.memory.pointerWords(old.raw);
        if (index < 0 || index >= words.length) throw new Error("slot");
        return index;
      };
      if (rand() < 0.5) assert.deepEqual(outcome(() => { next.memory.writePointer(next.raw, direct(), item); }), outcome(() => { old.memory.pointerWords(old.raw)[viaArray()] = item; }));
      const a = outcome(() => next.memory.readPointer(next.raw, direct())), b = outcome(() => old.memory.pointerWords(old.raw)[viaArray()]);
      assert.deepEqual(a, b);
    }
    assert.deepEqual(next.memory.bytes(next.raw), old.memory.bytes(old.raw));
    for (const side of sides) side.memory.hostServices.freeNativePetConstruction(side.raw);
    assert.deepEqual(outcome(() => next.memory.pointerWordCount(next.raw)), outcome(() => old.memory.pointerWords(old.raw)));
  }
  const replaced = heap();
  replaced.pointerWords = () => [];
  assert.equal(nativeRuntimePointerWordsAreDirect(replaced), false);
});

// createByteAccess on a projection whose own owner is a heap allocation keeps
// that owner instead of locating it on every call. Each call must still return
// exactly what bytes(projection) returns, or fail as it does.
test("projection byte access repeats bytes(projection) for each backing and failure", () => {
  const memory = heap(), raw = memory.hostServices.allocateNativePetConstruction(64), other = memory.hostServices.allocateNativePetConstruction(16);
  const record = createNativeHeapRecordViews(memory, raw).record(8, 16);
  const access = memory.createByteAccess(record);
  const same = () => { assert.deepEqual(outcome(access), outcome(() => memory.bytes(record))); };
  const original = record.backing;
  record.backing = null;
  same(); assert.equal(access(), raw, "a new projection access with absent backing uses the owner");
  record.backing = original;
  same(); assert.equal(access(), original, "a Uint8Array backing is returned itself");
  record.backing = new Int32Array(raw.buffer, raw.byteOffset + 4, 3);
  const view = access(); same();
  assert.ok(view instanceof Uint8Array && view.byteOffset === raw.byteOffset + 4 && view.length === 12);
  assert.notEqual(access(), view, "a fresh registered byte view per call, as bytes() makes");
  assert.equal(memory.owner(view), raw);
  record.backing = "not a view"; same(); assert.equal(access(), raw);
  record.backing = other; same(); assert.match(outcome(access).error, /view within owned allocation/);
  record.backing = raw.subarray(60); same();
  // A projection reached only through its backing keeps the located path.
  const plain = { backing: raw.subarray(4, 12) }, located = memory.createByteAccess(plain);
  assert.deepEqual(outcome(located), outcome(() => memory.bytes(plain)));
  memory.hostServices.freeNativePetConstruction(raw);
  same(); assert.match(outcome(access).error, /allocation that has not been freed/);
});

// nativeStackWords over a base allocation reads and writes its DWORDs through
// the owner's span while the heap's methods are its own; a replaced bytes
// method, interior storage and freed owners keep the former subview path.
test("stack word arrays match the checked subview path", async () => {
  const { nativeStackWords } = await import("../../web/petz/native-stack-storage.js");
  const run = wrap => {
    const memory = heap(), raw = memory.hostServices.allocateNativePetConstruction(40), calls = [];
    if (wrap) { const bytes = memory.bytes; memory.bytes = function (...args) { calls.push(args.length); return bytes.apply(this, args); }; }
    const words = nativeStackWords(raw), interior = nativeStackWords(raw.subarray(8, 24)), log = [];
    for (let i = 0; i < 10; i++) { words[i] = i % 3 ? 0x7fffffff - i : -i; log.push(words[i]); }
    for (let i = 0; i < 4; i++) { interior[i] = i * 1000 - 1; log.push(interior[i], words[i + 2]); }
    words[3] = 1.9; words[4] = "12"; words[5] = NaN; log.push(words[3], words[4], words[5]);
    log.push([...memory.bytes(raw)]);
    memory.hostServices.freeNativePetConstruction(raw);
    log.push(outcome(() => words[0]), outcome(() => { words[1] = 1; }), outcome(() => interior[0]));
    return { log, calls: calls.length };
  };
  const fast = run(false), checked = run(true);
  assert.deepEqual(fast.log, checked.log);
  assert.ok(checked.calls > 30, "the wrapped heap is consulted per access");
});

// Record fields over a heap base and the draw-span helpers call the owner's
// pure access only once its lifetime flag is set. They must read, write and
// fail exactly as the checked byte access does, for heap and stack owners,
// for records and spans made before and after other owners are freed.
test("lifetime flags give the same values and failures as the checked access", async () => {
  const { nativeRuntimeSpan } = await import("../../web/shared/native-runtime-memory.js");
  const { spanInt, spanSetInt, spanByte, spanPointer } = await import("../../web/petz/native-draw-spans.js");
  for (const kind of ["heap", "stack"]) {
    const memory = heap(), host = memory.hostServices;
    const make = n => kind === "heap" ? host.allocateNativePetConstruction(n) : memory.registerStackStorage(pattern(n));
    const free = raw => kind === "heap" ? host.freeNativePetConstruction(raw) : memory.releaseStackStorage(raw);
    const raws = [make(32), make(32), make(32)], log = [];
    const views = raws.map(raw => createNativeHeapRecordViews(memory, raw)), records = views.map(v => v.record(4, 24));
    views[0].pointers.add(8); records[0].field4 = raws[1];
    const spans = raws.map(raw => nativeRuntimeSpan(raw.subarray(4, 28)));
    const probe = i => [
      outcome(() => records[i].field0), outcome(() => records[i].field4 === raws[1]), outcome(() => { records[i].fieldc = 7 - i; }),
      outcome(() => spanInt(spans[i], 8)), outcome(() => spanByte(spans[i], 0)), outcome(() => { spanSetInt(spans[i], 12, i); }),
      outcome(() => spanPointer(spans[i], 4) === raws[1]), outcome(() => memory.bytes(raws[i]).length)];
    for (let i = 0; i < 3; i++) log.push(probe(i));
    free(raws[1]); const late = createNativeHeapRecordViews(memory, raws[2]).record(0, 8);
    for (let i = 0; i < 3; i++) log.push(probe(i));
    free(raws[0]); free(raws[2]);
    for (let i = 0; i < 3; i++) log.push(probe(i));
    log.push([outcome(() => late.field0), outcome(() => { late.field4 = 1; })]);
    // Every access to a freed owner fails: rows after its release.
    for (const row of [4, 6, 7, 8, 9]) assert.ok(log[row].every(item => item.error), `${kind}: row ${row} fails`);
    assert.ok(log.slice(0, 4).concat([log[3], log[5]]).every(row => row.slice(3, 6).every(item => !item.error)), `${kind}: live spans read`);
    for (const row of log) for (const item of row) if (item.error) assert.match(item.error, /^Error: Native runtime memory requires (pointer to an )?allocation that has not been freed\.$/);
    // The same record work through the access closure on every field
    // (createByteAccess wrapped, so records get no heap base view).
    const reference = heap(), rHost = reference.hostServices, wrapped = reference.createByteAccess;
    let accesses = 0; reference.createByteAccess = function (...a) { const access = wrapped.apply(this, a); return () => { accesses++; return access(); }; };
    const rMake = n => kind === "heap" ? rHost.allocateNativePetConstruction(n) : reference.registerStackStorage(pattern(n));
    const rFree = raw => kind === "heap" ? rHost.freeNativePetConstruction(raw) : reference.releaseStackStorage(raw);
    const rRaws = [rMake(32), rMake(32), rMake(32)], rViews = rRaws.map(raw => createNativeHeapRecordViews(reference, raw)), rRecords = rViews.map(v => v.record(4, 24));
    rViews[0].pointers.add(8); rRecords[0].field4 = rRaws[1];
    const rProbe = i => [outcome(() => rRecords[i].field0), outcome(() => rRecords[i].field4 === rRaws[1]), outcome(() => { rRecords[i].fieldc = 7 - i; })];
    const rLog = [];
    for (let i = 0; i < 3; i++) rLog.push(rProbe(i));
    rFree(rRaws[1]); for (let i = 0; i < 3; i++) rLog.push(rProbe(i));
    rFree(rRaws[0]); rFree(rRaws[2]); for (let i = 0; i < 3; i++) rLog.push(rProbe(i));
    assert.deepEqual(log.slice(0, 9).map(row => row.slice(0, 3)), rLog, `${kind}: record fields match the checked access`);
    assert.ok(accesses >= 27, `${kind}: the reference calls its access per field`);
  }
});

// Allocations over a buffer are found through a private field on the buffer,
// or a WeakMap entry when the buffer is not extensible. The same seeded
// registrations, interior views, overlaps and releases over shared buffers
// must give the same owners, bytes and failures either way.
test("buffer allocation lists give the same owners for extensible and fixed buffers", () => {
  const run = fixed => {
    const memory = heap(), next = random(17), results = [], frames = [];
    const buffers = Array.from({ length: 3 }, () => { const buffer = new ArrayBuffer(96); if (fixed) Object.preventExtensions(buffer); return buffer; });
    for (let step = 0; step < 160; step++) {
      const buffer = buffers[Math.floor(next() * buffers.length)], start = Math.floor(next() * 80), length = 1 + Math.floor(next() * 24);
      const choice = next();
      if (choice < 0.35) results.push(outcome(() => { const raw = memory.registerStackStorage(new Uint8Array(buffer, start, Math.min(length, 96 - start))); frames.push(raw); return [start, raw.length]; }));
      else if (choice < 0.55 && frames.length) results.push(outcome(() => { const raw = frames.splice(Math.floor(next() * frames.length), 1)[0]; memory.releaseStackStorage(raw); return raw.byteOffset; }));
      else {
        // Half of the views lie inside a registered frame (live or released).
        const frame = frames.length && next() < 0.5 ? frames[Math.floor(next() * frames.length)] : null;
        const view = frame ? frame.subarray(Math.floor(next() * frame.length)) : new Uint8Array(buffer, start, Math.min(length, 96 - start)), offset = Math.floor(next() * 3);
        results.push(outcome(() => { const bytes = memory.bytes(view, offset); return [bytes.byteOffset, bytes.length, memory.owner(view).byteOffset]; }));
        results.push(outcome(() => { const data = nativeRuntimeByteDataView(view); return data && [data.byteOffset, data.byteLength]; }));
      }
    }
    return results;
  };
  const stamped = run(false);
  assert.deepEqual(run(true), stamped);
  const errors = new Set(stamped.filter(r => r.error).map(r => r.error));
  for (const expected of ["Error: Native runtime memory requires nonoverlapping live storage.", "Error: Native runtime memory requires owned allocation."]) assert.ok(errors.has(expected), expected);
  assert.ok(stamped.filter(r => r.value && Array.isArray(r.value) && r.value.length === 3).length > 10);
});
