import test from "node:test";
import assert from "node:assert/strict";
import { createNativeRuntimeMemory, nativeRuntimeMemoryFor, nativeRuntimeSpan } from "../../web/shared/native-runtime-memory.js";
import { createNativeActorStorage } from "../../web/petz/native-actor-storage.js";
import { nativeStackWords, nativeStackWordsSpan } from "../../web/petz/native-stack-storage.js";
import { nativeScriptActionRecords } from "../../web/petz/native-script-action-storage.js";
import { createNativeActionTransitions } from "../../web/petz/native-action-transitions.js";
import { createNativeSoundBufferPool } from "../../web/petz/native-sound-mixer.js";
import { nativeSoundCacheStorage } from "../../web/petz/native-sound-cache-storage.js";
import { createNativeSoundCache } from "../../web/petz/native-sound-cache.js";
import { createNativeSoundWavePlayback } from "../../web/petz/native-sound-wave-playback.js";
import { createNativeWaveConversion } from "../../web/petz/native-wave-conversion.js";

// Differential checks for the update-spike fast paths (2026-10-30): each must
// give the same values, identities, bytes and error messages as the code it
// replaces, which is kept here as the reference where it is not still in use.
function random(seed) { return () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2 ** 32; }
const outcome = run => { try { return { value: run() }; } catch (error) { return { error: `${error.constructor.name}: ${error.message}` }; } };
const heap = fill => createNativeRuntimeMemory({ allocateBytes: n => new Uint8Array(n).fill(fill) });

// The former nativeStackWords: every call repeats the owner, freed and
// alignment checks before returning the cached view.
const referenceViews = new WeakMap();
function referenceStackWords(allocation) {
  const memory = nativeRuntimeMemoryFor(allocation);
  if (!memory) return allocation;
  const bytes = memory.bytes(allocation);
  if (bytes.byteLength % 4 || bytes.byteOffset % 4) throw new Error("Native stack storage requires aligned DWORD backing.");
  if (referenceViews.has(allocation)) return referenceViews.get(allocation);
  const view = new Array(bytes.byteLength / 4);
  const span = nativeRuntimeSpan(bytes), base = span !== null && span.bytes === bytes ? span : null;
  Object.defineProperty(view, "backing", { value: bytes });
  for (let i = 0; i < view.length; i++) Object.defineProperty(view, i, {
    enumerable: true,
    get: () => { if (base?.direct()) { base.access(); return base.data.getInt32(i * 4, true); } const raw = memory.bytes(bytes, i * 4, 4); return new DataView(raw.buffer, raw.byteOffset, 4).getInt32(0, true); },
    set: value => { if (base?.direct()) { base.access(); base.data.setInt32(i * 4, value, true); return; } const raw = memory.bytes(bytes, i * 4, 4); new DataView(raw.buffer, raw.byteOffset, 4).setInt32(0, value, true); },
  });
  memory.bindView(view, memory.owner(allocation)); referenceViews.set(allocation, view);
  return view;
}

test("cached stack word views keep every check, identity and failure of the former lookup", () => {
  for (let seed = 1; seed <= 40; seed++) {
    const rand = random(seed), sides = [{ words: referenceStackWords }, { words: nativeStackWords }].map(side => ({ ...side, memory: heap(seed), live: [], log: [], bytesCalls: 0 }));
    const plan = [];
    for (let step = 0; step < 300; step++) plan.push([Math.floor(rand() * 9), rand(), Math.floor(rand() * 2 ** 32) | 0]);
    for (const side of sides) {
      const { memory, live, log } = side, original = memory.bytes;
      const at = r => live.length ? live[Math.floor(r * live.length)] : null;
      for (const [op, r, value] of plan) {
        const target = at(r);
        if (op === 0 || live.length === 0) {
          const size = [0, 4, 6, 8, 16, 40, 0x150][Math.floor(r * 7)];
          const raw = memory.hostServices.allocateNativePetConstruction(size); live.push(raw); log.push(["alloc", size]);
        } else if (op === 1) log.push(["view", outcome(() => { const v = side.words(target); return [v.length, v === side.words(target), v.backing === target]; })]);
        else if (op === 2) log.push(["read", outcome(() => { const v = side.words(target); return v.length ? v[Math.floor(r * v.length)] : v.length; })]);
        else if (op === 3) log.push(["write", outcome(() => { const v = side.words(target); if (v.length) v[Math.floor(r * v.length)] = value; return Array.from(memory.bytes(target)); })]);
        else if (op === 4) log.push(["free", outcome(() => memory.hostServices.freeNativePetConstruction(target))]);
        else if (op === 5) log.push(["interior", outcome(() => { const v = side.words(memory.bytes(target, 4, 4)); return [v.length, v[0]]; })]);
        else if (op === 6) {
          // Replacing a heap method disables the fast path; calls are counted.
          memory.bytes = (...args) => { side.bytesCalls++; return original.apply(memory, args); };
          log.push(["patched view", outcome(() => side.words(target)[0]), side.bytesCalls]);
          memory.bytes = original;
        } else if (op === 7) log.push(["plain", outcome(() => side.words(value))]);
        else log.push(["owner", outcome(() => { const v = side.words(target); return memory.owner(v) === target; })]);
      }
    }
    assert.deepEqual(sides[1].log, sides[0].log, `seed ${seed}`);
  }
});

test("a stack word view's span reads each cell as the view's accessor does", () => {
  const rand = random(11), memory = heap(0);
  for (let n = 0; n < 50; n++) {
    const raw = memory.hostServices.allocateNativePetConstruction(4 * (1 + Math.floor(rand() * 40))), view = nativeStackWords(raw), span = nativeStackWordsSpan(view);
    for (let i = 0; i < view.length; i++) view[i] = (rand() * 2 ** 32) | 0;
    assert.ok(span !== null && span.direct());
    for (let i = 0; i < view.length; i++) { span.access(); assert.equal(span.data.getInt32(i * 4, true), view[i]); }
    assert.equal(nativeStackWordsSpan(nativeStackWords(memory.bytes(raw, 4))), null);
    assert.equal(nativeStackWordsSpan([1, 2]), null);
    memory.hostServices.freeNativePetConstruction(raw);
    assert.throws(() => span.access(), /allocation that has not been freed/);
  }
});

// A heap-backed actor and a plain fixture actor with the same graph and
// actions: the fixture path does not use runtime words, so it is the reference
// for the cached heap lookup.
function transitionActors(rand) {
  const count = 2 + Math.floor(rand() * 4), special = Math.floor(rand() * 3);
  const words = n => Array.from({ length: n }, () => (rand() < 0.45 ? Math.floor(rand() * (count + special)) : 0));
  const graph = { normalWords: words(count * count), normalToSpecialWords: words(count * special), specialWords: words(special * (count + special)) };
  const action = () => ({ field8: Math.floor(rand() * 3), fieldc: Math.floor(rand() * 3) });
  const normal = Array.from({ length: count + special }, action), specialActions = Array.from({ length: special + 1 }, action);
  const fields = { field3016: count, field3022: special, field3028: Math.floor(rand() * count), field301e: -2, field301a: -3, flag3015: 0, field33a4: count + special, field33ec: count, field33f0: special };
  const memory = heap(0), allocate = memory.hostServices.allocateNativePetConstruction;
  const actor = createNativeActorStorage(memory, allocate(0x4be4), "pet"), s = actor.execution;
  Object.assign(s, fields);
  const rows = (field, list) => { s[field] = allocate(Math.max(32, list.length * 32)); const records = nativeScriptActionRecords(s[field]); list.forEach((row, i) => Object.assign(records[i], row)); };
  rows("field33a0", normal); rows("field33ac", specialActions);
  for (const [field, name] of [["field33c8", "normalWords"], ["field33d4", "normalToSpecialWords"], ["field33e0", "specialWords"]]) {
    s[field] = allocate(Math.max(4, graph[name].length * 4)); nativeStackWords(s[field]).splice(0, graph[name].length, ...graph[name]);
  }
  const plain = { execution: { ...fields }, stackReset: { normalActions: normal.map(row => ({ ...row })), specialActions: specialActions.map(row => ({ ...row })), neutralGraph: graph } };
  return { actor, plain, count, special, memory };
}

test("heap-backed neutral graph search matches the plain-array graph path", () => {
  for (let seed = 1; seed <= 300; seed++) {
    const rand = random(seed), { actor, plain, count, special, memory } = transitionActors(rand);
    const ids = [...Array(count).keys(), ...Array.from({ length: special }, (_, i) => 20000 + i)];
    for (let trial = 0; trial < 6; trial++) {
      const from = ids[Math.floor(rand() * ids.length)], to = ids[Math.floor(rand() * ids.length)];
      const run = subject => { const out = [-1, -1, -1, -1, -1]; const pushed = []; const r = outcome(() => createNativeActionTransitions(subject, { virtualPushStoredAction: (_a, id) => { pushed.push(id); return 0; } }).buildTransition(out, from, to)); return { r, out, pushed }; };
      assert.deepEqual(run(actor), run(plain), `seed ${seed} ${from}->${to}`);
    }
    // A freed graph allocation fails at its first lookup, as before.
    memory.hostServices.freeNativePetConstruction(actor.execution.field33c8);
    assert.match(outcome(() => createNativeActionTransitions(actor, {}).buildTransition([-1, -1, -1, -1, -1], 0, 1)).error, /allocation that has not been freed/);
  }
});

test("graph cells keep the checked heap path and the cell failure message", () => {
  const { actor, plain, count } = transitionActors(random(5)), calls = [], memory = nativeRuntimeMemoryFor(actor), original = memory.bytes;
  // Replaced heap methods: every cell read goes through heap.bytes(view backing, 4 * index, 4), as the view accessor does.
  memory.bytes = (...args) => { calls.push(args.length); return original.apply(memory, args); };
  try { createNativeActionTransitions(actor, {}).buildTransition([-1, -1, -1, -1, -1], 0, count - 1); } finally { memory.bytes = original; }
  assert.ok(calls.filter(n => n === 3).length > 0, "cell reads use heap.bytes(backing, offset, 4)");
  plain.stackReset.neutralGraph.normalWords[count - 1] = "7";
  assert.equal(outcome(() => createNativeActionTransitions(plain, {}).buildTransition([-1, -1, -1, -1, -1], 0, count - 1)).error,
    `Error: Native action transitions require signed neutral graph[${count - 1}].`);
});

// The former strcmp loop re-read both names for every byte.
function referenceScan(cache, name, fx, owner) {
  const byteAt = (value, index) => { if (typeof value !== "string") throw new Error("Native sound cache requires a byte-string name."); const byte = index < value.length ? value.charCodeAt(index) : 0; if (byte > 255) throw new Error("Native sound cache requires a byte-string name."); return byte; };
  const same = slot => { for (let index = 0; ; index++) { const byte = byteAt(name.value, index); if (byte !== byteAt(slot.field0, index)) return false; if (byte === 0) return true; } };
  for (let index = 0; index < cache.count; index++) {
    const slot = cache.slots[index];
    if (owner === slot.handle[3] && slot.field124 === fx.field0 && slot.field128 === fx.field4 && slot.field12c === fx.field8 && slot.field14c === 0 && same(slot)) return index;
  }
  return -1;
}

test("cached sound name compare selects the same slot, or fails the same way, as the per-byte reads", () => {
  const names = ["", "a", "tone", "tone2", "Tone", "footstep01", "footstep011", "x".repeat(0x11f), "café", "ā"];
  for (let seed = 1; seed <= 200; seed++) {
    const rand = random(seed), memory = heap(0), world = { ...memory.hostServices }, raw = memory.registerStaticStorage(new Uint8Array(80 * 0x15c));
    const globals = { field65b390: 1 + Math.floor(rand() * 80), field65b4c0: createNativeSoundBufferPool(raw), field662070: {} };
    world.getNativeSoundMixerGlobals = () => globals; world.enterCriticalSection = () => {}; world.leaveCriticalSection = () => {};
    const played = []; world.invokeNativeSoundBuffer = buffer => { played.push(buffer); return 0; };
    const cache = nativeSoundCacheStorage(globals), bytes = memory.bytes(raw);
    for (let i = 0; i < 80; i++) {
      const text = names[Math.floor(rand() * 8)], offset = i * 0x15c + 8;
      for (let n = 0; n < 0x120; n++) bytes[offset + n] = n < text.length ? text.charCodeAt(n) : 0;
      if (rand() < 0.03) bytes.fill(0x41, offset, offset + 0x120); // unterminated
      globals.field65b4c0[i].field0 = { id: i };
      Object.assign(cache.slots[i], { field124: Math.floor(rand() * 2), field128: 0, field12c: 0, field134: 0, field14c: rand() < 0.1 ? 1 : 0 });
      cache.slots[i].handle[3] = Math.floor(rand() * 2);
    }
    const fx = { field0: Math.floor(rand() * 2), field4: 0, field8: 0, flagc: 0 }, owner = Math.floor(rand() * 2);
    const name = { value: rand() < 0.05 ? 7 : names[Math.floor(rand() * names.length)] };
    const actor = createNativeActorStorage(memory, world.allocateNativePetConstruction(0x4be4), "pet");
    const expected = outcome(() => referenceScan(cache, name, fx, owner));
    const actual = outcome(() => { createNativeSoundCache(actor, world).playCachedSound({}, name, fx, owner); return played.length ? played[0].id : -1; });
    assert.deepEqual(actual, expected, `seed ${seed}`);
  }
});

test("wave conversion copies the converted samples and format exactly", () => {
  for (let seed = 1; seed <= 60; seed++) {
    const rand = random(seed), memory = heap(0xa5), world = { ...memory.hostServices, getNativeWaveConversionStackBytes: n => new Uint8Array(n).fill(0xa5) }, allocate = world.allocateNativePetConstruction;
    const wave = createNativeSoundWavePlayback(world).construct(allocate(0x128)), source = 1 + Math.floor(rand() * 64);
    wave.field0 = allocate(20); wave.field118 = allocate(source); wave.field11c = source;
    new DataView(wave.field0.buffer, wave.field0.byteOffset, 20).setUint16(0, 17, true);
    const size = Math.floor(rand() * 4099), written = Math.floor(rand() * (size + 1)), samples = Array.from({ length: written }, () => Math.floor(rand() * 256));
    const pcm = rand() < 0.5, extra = Math.floor(rand() * 3);
    let format;
    Object.assign(world, {
      acmMetrics: (_d, _i, out) => { out.field0 = 18 + extra * 2; return 0; },
      acmFormatSuggest: (_d, _s, destination) => { const v = new DataView(destination.buffer, destination.byteOffset, destination.length); v.setUint16(0, pcm ? 1 : 2, true); v.setUint16(16, extra, true); for (let i = 2; i < destination.length; i++) if (i !== 14 && i !== 15 && i !== 16 && i !== 17) destination[i] = (i * 7 + seed) & 255; format = Array.from(destination); return 0; },
      acmStreamOpen: (out) => { out.field0 = {}; return 0; },
      acmStreamSize: (_h, _n, out) => { out.field0 = size; return 0; },
      acmStreamPrepareHeader: (_h, header) => { header.field4 = 0x20000; return 0; },
      acmStreamConvert: (_h, header) => { memory.bytes(header.field1c).set(samples); return 0; },
      acmStreamUnprepareHeader: () => 0, acmStreamClose: () => 0,
    });
    assert.equal(createNativeWaveConversion(world).convert(wave), 1);
    const expected = [...samples, ...new Array(size - written).fill(0)];
    assert.deepEqual(Array.from(memory.bytes(wave.field118)), size ? expected : [0], `seed ${seed} samples`);
    const formatSize = pcm ? 16 : extra + 18;
    assert.deepEqual(Array.from(memory.bytes(wave.field0)).slice(0, formatSize), format.slice(0, formatSize), `seed ${seed} format`);
    assert.equal(wave.field11c, size);
  }
});
