import test from 'node:test';
import assert from 'node:assert/strict';
import { createNativeRuntimeMemory } from '../../web/shared/native-runtime-memory.js';
import { createNativeHeapRecordViews } from '../../web/petz/native-actor-storage.js';
import { createNativeSurfaceFill } from '../../web/petz/native-surface-fill.js';

function fixture(screen = false, depth = 24) {
  const memory = createNativeRuntimeMemory({ allocateBytes: n => new Uint8Array(n) }), world = { ...memory.hostServices }, calls = [];
  const raw = world.allocateNativePetConstruction(0xac), views = createNativeHeapRecordViews(memory, raw);
  for (const n of [0x9c, 0xa0, 0xa8]) views.pointers.add(n);
  const s = views.record(0, 0xac); s.flag4 = Number(screen); s.fieldc = -2; s.field10 = 3; s.field9c = {};
  world.global662cb0 = memory.registerStaticStorage(new Uint8Array(1064));
  world.global662cb0.set([0x22, 0x33, 0x44, 0], 40 + 7 * 4);
  world.global6626b0 = {}; world.global6626b8 = {};
  const brush = {}, pen = {}, old = [];
  world.getNativeSurfaceFillStackBytes = n => new Uint8Array(n).fill(0xcc);
  world.getShell = () => ({ field298: depth });
  world.createSolidBrush = color => { calls.push(['brush', color]); return brush; };
  world.selectObject = (dc, object) => { const previous = {}; old.push(previous); calls.push(['select', dc, object]); return previous; };
  world.getStockObject = index => { calls.push(['stock', index]); return pen; };
  world.rectangle = (...args) => { calls.push(['rectangle', ...args]); return 0; };
  world.deleteObject = value => { calls.push(['delete', value]); return 0; };
  const rectangle = { field0: 10, field4: 20, field8: 30, fieldc: 40 }, api = createNativeSurfaceFill(world);
  return { memory, world, s, calls, brush, pen, old, rectangle, api, fill: () => api.fill(s, rectangle, 7) };
}
test('screen fill preserves palette color, +1 far edges, object restoration and native ignored GDI returns', () => {
  for (const depth of [8, 24]) {
    const f = fixture(true, depth); f.fill();
    assert.deepEqual(f.calls, [
      ['brush', depth === 8 ? 0x02223344 : 0x223344],
      ['select', f.world.global6626b0, f.brush], ['stock', 8], ['select', f.world.global6626b0, f.pen],
      ['rectangle', f.world.global6626b0, 8, 23, 29, 44],
      ['select', f.world.global6626b0, f.old[1]], ['select', f.world.global6626b0, f.old[0]], ['delete', f.brush],
    ]);
    assert.equal(f.memory.stackDiagnostics().frames, 0);
  }
});
test('offscreen fill selects and restores each bitmap only when both secondary gates are live', () => {
  for (const secondaryEnabled of [false, true]) {
    const f = fixture(), secondary = {}; f.s.fielda0 = secondary; f.s.fielda8 = secondaryEnabled ? {} : null;
    f.fill();
    const selections = f.calls.filter(row => row[0] === 'select').map(row => row[2]);
    assert.deepEqual(selections.slice(0, 6), [f.s.field9c, f.brush, f.pen, f.old[2], f.old[1], f.old[0]]);
    if (secondaryEnabled) assert.deepEqual(selections.slice(6), [secondary, f.brush, f.pen, f.old[8], f.old[7], f.old[6]]);
    assert.equal(f.calls.filter(row => row[0] === 'rectangle').length, secondaryEnabled ? 2 : 1);
    assert.deepEqual(f.calls.at(-1), ['delete', f.brush]);
  }
});
test('captured SelectObject survives callback replacement while each DC read and secondary gate remain live', () => {
  const f = fixture(), initial = f.world.global6626b8, replacement = {}, select = f.world.selectObject;
  f.s.fielda0 = {}; f.s.fielda8 = {};
  f.world.selectObject = (dc, object) => {
    f.world.selectObject = () => { throw new Error('reloaded SelectObject'); };
    const previous = select(dc, object); f.world.global6626b8 = replacement; return previous;
  };
  const draw = f.world.rectangle;
  f.world.rectangle = (...args) => { f.s.fielda8 = null; return draw(...args); };
  f.fill();
  assert.equal(f.calls[1][1], initial);
  for (const row of f.calls.slice(2)) if (row[0] === 'select' || row[0] === 'rectangle') assert.equal(row[1], replacement);
  assert.equal(f.calls.filter(row => row[0] === 'rectangle').length, 1);
});
test('brush failure records original error and unwinds scratch before any object selection', () => {
  const f = fixture(), state = {};
  f.world.createSolidBrush = () => null; f.world.getRawMemoryErrorState = () => state;
  f.world.reportRawMemoryDiagnostic = (...args) => { assert.deepEqual(args, [0x63ac58, 0x63e49c, 0x4ca, 2]); state.code = 7; };
  assert.throws(f.fill, error => error.nativeCode === 7 && error.parameter === 'CreateSolidBrush');
  assert.deepEqual(f.calls, []); assert.equal(f.memory.stackDiagnostics().frames, 0);
});
test('host drawing failure leaves completed selection prefix without fabricated GDI restoration', () => {
  const f = fixture(true); f.world.rectangle = () => { throw new Error('platform draw'); };
  assert.throws(f.fill, /platform draw/);
  assert.deepEqual(f.calls.map(row => row[0]), ['brush', 'select', 'stock', 'select']);
  assert.equal(f.memory.stackDiagnostics().frames, 1);
});
