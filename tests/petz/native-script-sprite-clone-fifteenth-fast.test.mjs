// Fifteenth speed pass: copy()'s 0xba9-DWORD raw block (REP MOVSD) is one
// block copy when both values are live, read through their heaps' own byte
// access, hold the whole block and do not overlap. Each seeded case runs the
// same clone, restore and copy operations against the former module
// (native-script-sprite-clone-fifteenth-reference.js) and the current one on
// identical heaps and requires identical bytes, results and failures. Cases
// include overlapping and shifted (unaligned) ranges in one allocation, the
// same value as both ends, short and freed storage, and a heap whose bytes()
// is replaced by a logging wrapper.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as NEW from '../../web/petz/native-script-sprite-clone.js';
import * as OLD from './native-script-sprite-clone-fifteenth-reference.js';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeActorStorage, createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';
import {createNativeScriptSpriteConstruction} from '../../web/petz/native-script-sprite-construction.js';
import {createNativeAlpoInitialization} from '../../web/petz/native-alpo-initialization.js';

function rng(seed) { return () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const hash = bytes => { let h = 2166136261; for (let i = 0; i < bytes.length; i++) h = Math.imul(h ^ bytes[i], 16777619); return h >>> 0; };
const END = 0x1cc + 0xba9 * 4;

function fixture(module, random) {
  const heap = createNativeRuntimeMemory({allocateBytes: size => new Uint8Array(size).fill(0xa5)});
  const world = {...heap.hostServices}, allocations = [];
  const allocate = size => { const raw = world.allocateNativePetConstruction(size); allocations.push(raw); return raw; };
  const source = createNativeActorStorage(heap, allocate(0x343c), 'script');
  createNativeScriptSpriteConstruction(source, world).construct(1);
  const init = createNativeAlpoInitialization(source, world);
  for (let i = 0; i < 11; i++) {
    const stack = init.constructStack(allocate(0xa4));
    init.initStack(stack, 4); stack.field90 = 3; stack.field98 = i + 1; stack.words[0] = i * 10;
    source.execution[`field${(i < 6 ? 0x3400 + i * 4 : 0x341c + (i - 6) * 4).toString(16)}`] = stack;
    if (i === 3) source.execution.field3418 = stack;
  }
  const raw = heap.bytes(source);
  for (let i = 0x1cc; i < END; i++) raw[i] = Math.floor(random() * 256);
  return {heap, world, source, allocate, allocations, api: module.createNativeScriptSpriteClone(world)};
}

function runCase(module, seed) {
  const random = rng(seed), int = n => Math.floor(random() * n), out = [];
  const f = fixture(module, random), {heap, world, source, api} = f;
  const run = (label, work) => { try { out.push([label, work()]); } catch (error) { out.push([label, `ERR:${error?.constructor?.name}:${error?.message}`]); } };
  const digest = () => f.allocations.map(raw => { try { return hash(heap.bytes(raw)); } catch (error) { return `freed`; } });
  let snapshot = null;
  run('clone', () => { snapshot = api.clone(source, int(2)); return hash(heap.bytes(snapshot)); });
  if (snapshot) {
    f.allocations.push(heap.owner(snapshot));
    const sourceBytes = heap.bytes(source), snapshotBytes = heap.bytes(snapshot);
    run('cloned block', () => hash(snapshotBytes.subarray(0x1cc, END)) === hash(sourceBytes.subarray(0x1cc, END)));
    for (let i = 0x1cc; i < END; i += 1 + int(64)) sourceBytes[i] = int(256);
    // Values with their own byte range: a record projection that carries the
    // actor's execution, so copy() reads that range as the actor's bytes.
    const pseudo = (allocation, offset, length, actor) => {
      const views = createNativeHeapRecordViews(heap, allocation), record = views.record(offset, length);
      Object.defineProperty(record, 'execution', {value: actor.execution});
      return record;
    };
    const kind = int(9);
    if (kind === 0) {
      source.execution.field32ec = snapshot;
      run('restore', () => { api.restore(source, snapshot); return hash(heap.bytes(source)); });
    } else if (kind === 1) {
      // One allocation holding both ranges, overlapping or shifted by any byte count.
      const shared = f.allocate(END * 2 + 64), a = int(END), b = Math.max(0, Math.min(END + 63, a + int(64) - 32));
      for (let i = 0; i < END * 2 + 64; i += 1 + int(16)) heap.bytes(shared)[i] = int(256);
      run('overlap', () => { api.copy(pseudo(shared, a, END, snapshot), pseudo(shared, b, END, source)); return hash(heap.bytes(shared)); });
    } else if (kind === 2) {
      const shared = f.allocate(END + 64), a = int(64);
      run('same', () => { const value = pseudo(shared, a, END, snapshot); api.copy(value, value); return hash(heap.bytes(shared)); });
    } else if (kind === 3) {
      // Too short at either end: the loop fails part way.
      const length = END - 4 * (1 + int(8)) + (random() < 0.3 ? int(4) : 0), to = f.allocate(END), from = f.allocate(END);
      heap.bytes(from).set(sourceBytes.subarray(0, END));
      const shortDestination = random() < 0.5;
      run('short', () => { api.copy(pseudo(to, 0, shortDestination ? length : END, snapshot), pseudo(from, 0, shortDestination ? END : length, source)); return hash(heap.bytes(to)); });
    } else if (kind === 4) {
      const to = f.allocate(END), from = f.allocate(END), destination = pseudo(to, 0, END, snapshot), origin = pseudo(from, 0, END, source);
      world.freeNativePetConstruction(random() < 0.5 ? to : from);
      run('freed', () => { api.copy(destination, origin); return 'copied'; });
    } else if (kind === 5) {
      // A replaced bytes(): every read goes through the wrapper, and a few
      // calls into it free storage.
      const to = f.allocate(END), from = f.allocate(END), destination = pseudo(to, 0, END, snapshot), origin = pseudo(from, 0, END, source), bytes = heap.bytes, calls = [];
      heap.bytes(from).set(sourceBytes.subarray(0, END));
      const freeAt = random() < 0.3 ? 200 + int(4000) : -1;
      heap.bytes = function (...args) { calls.push(args.length); if (calls.length === freeAt) world.freeNativePetConstruction(from); return bytes.apply(this, args); };
      run('wrapped', () => { api.copy(destination, origin); return hash(bytes.call(heap, to)); });
      heap.bytes = bytes;
      out.push(['wrapped calls', calls.length, hash(Uint8Array.from(calls))]);
    } else if (kind === 6) {
      // One end on a second heap whose bytes() is a logging wrapper.
      const other = createNativeRuntimeMemory({allocateBytes: size => new Uint8Array(size).fill(0x3c)}), raw = other.hostServices.allocateNativePetConstruction(END), local = f.allocate(END), bytes = other.bytes, calls = [];
      other.bytes = function (...args) { calls.push(args.length); return bytes.apply(this, args); };
      const otherFirst = random() < 0.5, away = createNativeHeapRecordViews(other, raw).record(0, END);
      Object.defineProperty(away, 'execution', {value: (otherFirst ? snapshot : source).execution});
      heap.bytes(local).set(sourceBytes.subarray(0, END));
      run('other heap', () => { if (otherFirst) api.copy(away, pseudo(local, 0, END, source)); else api.copy(pseudo(local, 0, END, snapshot), away); return [hash(bytes.call(other, raw)), hash(heap.bytes(local))].join(); });
      out.push(['other heap calls', calls.length]);
    } else {
      const to = f.allocate(END + 8), from = f.allocate(END + 8), a = int(8), b = int(8);
      heap.bytes(from).set(sourceBytes.subarray(0, END), b);
      run('separate', () => { api.copy(pseudo(to, a, END, snapshot), pseudo(from, b, END, source)); return hash(heap.bytes(to)); });
    }
  }
  out.push(['heap', digest()]);
  return out;
}

test('copy() block matches the former DWORD loop on 600 seeded cases, including overlapping, short, freed and wrapped storage', () => {
  const kinds = new Map();
  for (let seed = 1; seed <= 600; seed++) {
    const before = runCase(OLD, seed), after = runCase(NEW, seed);
    assert.deepEqual(after, before, `seed ${seed}`);
    const label = before[2]?.[0] ?? before[0][0], failed = before.some(row => typeof row[1] === 'string' && row[1].startsWith('ERR'));
    kinds.set(`${label}:${failed ? 'fail' : 'ok'}`, (kinds.get(`${label}:${failed ? 'fail' : 'ok'}`) ?? 0) + 1);
  }
  // Coverage: every kind ran, and the short, freed and overlapping kinds reached both outcomes or their failure.
  for (const label of ['restore:ok', 'overlap:ok', 'same:ok', 'short:fail', 'freed:fail', 'wrapped:ok', 'other heap:ok', 'separate:ok']) assert.ok((kinds.get(label) ?? 0) >= 20, `${label} ${JSON.stringify([...kinds])}`);
});
