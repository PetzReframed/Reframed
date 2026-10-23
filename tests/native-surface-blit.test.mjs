import test from 'node:test';
import assert from 'node:assert/strict';
import { createNativeRuntimeMemory } from '../web/native-runtime-memory.js';
import { createNativeHeapRecordViews } from '../web/native-actor-storage.js';
import { createNativeSurfaceBlit } from '../web/native-surface-blit.js';

function fixture(sourceFlag = 0, destinationFlag = 0) {
  const memory = createNativeRuntimeMemory({ allocateBytes: n => new Uint8Array(n) }), log = [];
  const world = { ...memory.hostServices, global6626b0: {}, global6626b4: {}, global6626b8: {},
    getNativeSurfaceBlitStackBytes: n => new Uint8Array(n).fill(0xcc) };
  function surface(flag) {
    const raw = world.allocateNativePetConstruction(0xac), views = createNativeHeapRecordViews(memory, raw);
    views.pointers.add(0x9c); const state = views.record(0, 0xac);
    state.flag4 = flag; state.field14 = 100; state.field18 = 80; state.field9c = {};
    return state;
  }
  const source = surface(sourceFlag), destination = surface(destinationFlag), temporaryDC = {}, selected = new Map();
  world.getDC = window => { assert.equal(window, null); log.push(['get']); return temporaryDC; };
  world.releaseDC = (window, dc) => { assert.equal(window, null); log.push(['release', dc]); return 0; };
  world.selectObject = (dc, object) => { log.push(['select', dc, object]); const prior = selected.get(dc) ?? null; selected.set(dc, object); return prior; };
  world.stretchBlt = (...args) => { log.push(['stretch', ...args]); return 0; };
  const api = createNativeSurfaceBlit(world);
  const rect = ([field0, field4, field8, fieldc]) => ({ field0, field4, field8, fieldc });
  return { world, memory, source, destination, temporaryDC, selected, log, rect, api,
    blit: (from = [0, 0, 30, 20], to = from, ignored = 0) => api.blit(source, destination, rect(from), rect(to), ignored) };
}

test('all native DC modes select source then destination, restore in reverse and release only acquired DC', () => {
  for (const [source, destination] of [[0, 0], [0, 1], [1, 0], [1, 1]]) {
    const f = fixture(source, destination); f.blit();
    const sourceDC = source ? destination ? f.world.global6626b0 : f.temporaryDC : f.world.global6626b4;
    const destDC = destination ? f.world.global6626b0 : source ? f.world.global6626b4 : f.world.global6626b8;
    const selections = f.log.filter(row => row[0] === 'select');
    assert.deepEqual(selections.slice(0, 2), [['select', sourceDC, f.source.field9c], ['select', destDC, f.destination.field9c]]);
    assert.deepEqual(selections.slice(2), [['select', destDC, sourceDC === destDC ? f.source.field9c : null], ['select', sourceDC, null]]);
    assert.deepEqual(f.log.find(row => row[0] === 'stretch'), ['stretch', destDC, 0, 0, 30, 20, sourceDC, 0, 0, 30, 20, 0xcc0020]);
    assert.equal(f.log.filter(row => row[0] === 'get').length, source && !destination ? 1 : 0);
    assert.equal(f.log.filter(row => row[0] === 'release').length, source && !destination ? 1 : 0);
    assert.equal(f.memory.stackDiagnostics().frames, 0);
  }
});
test('clips translated source and destination together while preserving original caller rectangles', () => {
  const f = fixture(); f.source.fieldc = -5; f.source.field10 = -3;
  f.destination.fieldc = -2; f.destination.field10 = -1; f.destination.field14 = 20; f.destination.field18 = 15;
  const from = f.rect([0, 0, 40, 30]), to = f.rect([0, 0, 40, 30]);
  f.api.blit(f.source, f.destination, from, to, 12345);
  assert.deepEqual(f.log.find(row => row[0] === 'stretch').slice(2), [3, 2, 17, 13, f.world.global6626b4, 0, 0, 17, 13, 0xcc0020]);
  assert.deepEqual(from, f.rect([0, 0, 40, 30])); assert.deepEqual(to, from);
});
test('native StretchBlt keeps unequal sizes and ignores the final flag, including zero API result', () => {
  const f = fixture(); f.blit([5, 6, 15, 16], [20, 30, 50, 60], 0xdeadbeef);
  assert.deepEqual(f.log.find(row => row[0] === 'stretch').slice(2), [20, 30, 30, 30, f.world.global6626b4, 5, 6, 10, 10, 0xcc0020]);
  assert.equal(f.log.filter(row => row[0] === 'select').length, 4);
});
test('empty clipped rectangles never reach platform or DC globals', () => {
  for (const from of [[0, 0, 0, 5], [500, 0, 600, 5]]) {
    const f = fixture();
    delete f.world.selectObject; delete f.world.global6626b4; delete f.world.stretchBlt;
    f.blit(from); assert.deepEqual(f.log, []); assert.equal(f.memory.stackDiagnostics().frames, 0);
  }
});
test('signed overflow preserves the native clipping order even when wrap makes the final source exceed its extent', () => {
  const f = fixture(); f.source.fieldc = 20;
  f.blit([2147483640, 0, 2147483647, 10]);
  assert.deepEqual(f.log.find(row => row[0] === 'stretch').slice(2), [0, 0, 100, 10, f.world.global6626b4, 20, 0, 100, 10, 0xcc0020]);
});
test('GetDC and first selection mutations reload native flags and destination handle at their reached points', () => {
  const f = fixture(1, 0), replacement = {};
  f.world.getDC = () => { f.destination.flag4 = 1; return f.temporaryDC; };
  const select = f.world.selectObject;
  f.world.selectObject = (dc, object) => { const previous = select(dc, object); if (f.log.length === 1) f.destination.field9c = replacement; return previous; };
  f.blit();
  assert.deepEqual(f.log[1], ['select', f.world.global6626b0, replacement]);
  assert.deepEqual(f.log.at(-1), ['release', f.temporaryDC]);
});
test('SelectObject import remains captured across all four calls while DC globals are each read once', () => {
  const f = fixture(1, 1), select = f.world.selectObject, dc = {}; let reads = 0;
  Object.defineProperty(f.world, 'global6626b0', { get: () => { reads++; return dc; } });
  f.world.selectObject = (...args) => {
    f.world.selectObject = () => { throw new Error('reloaded import'); };
    return select(...args);
  };
  f.blit(); assert.equal(reads, 2); assert.equal(f.log.filter(row => row[0] === 'select').length, 4);
});
test('platform failures preserve completed selections; native exceptions retire scratch without fabricated restore', () => {
  for (const native of [false, true]) {
    const f = fixture(), error = new Error('GDI boundary'); if (native) error.nativeCode = 2;
    f.world.stretchBlt = () => { throw error; };
    assert.throws(() => f.blit(), e => e === error);
    assert.equal(f.log.length, 2); assert.equal(f.memory.stackDiagnostics().frames, native ? 0 : 1);
  }
});
