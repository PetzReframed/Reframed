import test from 'node:test';
import assert from 'node:assert/strict';
import { createNativeRuntimeMemory } from '../web/native-runtime-memory.js';
import { createNativeHeapRecordViews } from '../web/native-actor-storage.js';
import { createNativeWorldFrameActorDrawing } from '../web/native-world-frame-actor-drawing.js';

function fixture(rectangles = []) {
  const memory = createNativeRuntimeMemory({ allocateBytes: n => new Uint8Array(n) });
  const world = { ...memory.hostServices, getNativeFrameActorDrawingStackBytes: n => new Uint8Array(n).fill(0xcc) };
  const alloc = (size, pointers = []) => {
    const raw = world.allocateNativePetConstruction(size), views = createNativeHeapRecordViews(memory, raw);
    for (const offset of pointers) views.pointers.add(offset);
    return { raw, views, state: views.record(0, size) };
  };
  const actor = alloc(0x1c8, [0]), region = alloc(0x34, [0, 0x2c]), destination = {}, log = [];
  actor.state.field0 = { address: 0x5b7e28 };
  const coords = r => [r.field0, r.field4, r.field8, r.fieldc];
  const put = (r, c) => { [r.field0, r.field4, r.field8, r.fieldc] = c; };
  const bounds = actor.views.record(0x140, 16), dirty = actor.views.record(0x17c, 16);
  put(bounds, [10, 10, 30, 30]);
  const rows = alloc(rectangles.length * 16); region.state.field0 = rows.raw; region.state.field4 = rectangles.length;
  rectangles.forEach((c, i) => put(rows.views.record(i * 16, 16), c));
  world.invokeNativeFramePublicationVirtual = (receiver, table, slot, ...args) => {
    assert.equal(receiver, actor.raw); assert.equal(table, actor.state.field0);
    if (slot === 0x74) {
      assert.equal(args[1].backing.byteOffset, bounds.backing.byteOffset);
      assert.equal(args[2], destination); assert.equal(args[3], 0);
      log.push(['draw', coords(args[0]), coords(args[1])]);
    } else { assert.equal(slot, 0x50); assert.deepEqual(args, []); log.push(['finish']); }
  };
  const api = createNativeWorldFrameActorDrawing(world);
  return { memory, world, actor, region, bounds, dirty, destination, log, coords, put, alloc, api,
    draw: () => api.draw(null, actor.raw, destination, region.state) };
}

test('clips each intersecting region, ignores touching edges, and completes with original draw bounds', () => {
  const f = fixture([[0, 0, 20, 20], [20, 20, 40, 40], [30, 0, 40, 10]]);
  f.draw(); assert.deepEqual(f.log, [
    ['draw', [10, 10, 20, 20], [10, 10, 30, 30]],
    ['draw', [20, 20, 30, 30], [10, 10, 30, 30]], ['finish'],
  ]);
  assert.equal(f.memory.stackDiagnostics().frames, 0);
});
test('force flag uses union bounds without reading region, and reloads virtual table for completion', () => {
  const f = fixture(); f.actor.state.flag13c = 1; f.put(f.dirty, [0, 15, 20, 40]);
  const original = f.world.invokeNativeFramePublicationVirtual;
  const second = { address: 0x5b88c0 };
  f.world.invokeNativeFramePublicationVirtual = (receiver, table, slot, ...args) => {
    if (slot === 0x50) assert.equal(table, second);
    const result = original(receiver, table, slot, ...args);
    if (slot === 0x74) f.actor.state.field0 = second;
    return result;
  };
  f.api.draw(null, f.actor.raw, f.destination, null);
  assert.deepEqual(f.log, [['draw', [0, 10, 30, 40], [10, 10, 30, 30]], ['finish']]);
});
test('full coverage or field138 draws complete union once; no intersections still complete', () => {
  for (const dirty of [0, 1]) {
    const f = fixture(dirty ? [[15, 15, 20, 20], [20, 20, 25, 25]] : [[0, 0, 40, 40], [20, 20, 25, 25]]);
    f.actor.state.field138 = dirty; f.draw();
    assert.deepEqual(f.log, [['draw', [10, 10, 30, 30], [10, 10, 30, 30]], ['finish']]);
  }
  const f = fixture([[0, 0, 5, 5]]); f.draw(); assert.deepEqual(f.log, [['finish']]);
});
test('delegated region virtuals ignore index and reload live count after each clipped draw', () => {
  const f = fixture(), delegate = { field0: {} }, calls = [], r = f.alloc(16).state;
  f.put(r, [10, 10, 15, 15]); f.region.state.field2c = delegate; f.region.state.field30 = 37;
  const original = f.world.invokeNativeFramePublicationVirtual;
  f.world.invokeNativeFramePublicationVirtual = (receiver, table, slot, ...args) => {
    if (receiver === delegate) { calls.push([slot, ...args]); return slot === 8 ? 2 : r; }
    original(receiver, table, slot, ...args);
    if (slot === 0x74) { f.region.state.field2c = null; f.region.state.field4 = 1; }
  };
  f.draw(); assert.deepEqual(calls, [[8, 37], [16, 37]]);
  assert.deepEqual(f.log, [['draw', [10, 10, 15, 15], [10, 10, 30, 30]], ['finish']]);
});
test('native and host draw failures skip completion; only native unwind retires scratch', () => {
  for (const native of [false, true]) {
    const f = fixture([[0, 0, 40, 40]]), error = new Error('actor draw'); if (native) error.nativeCode = 9;
    f.world.invokeNativeFramePublicationVirtual = (_receiver, _table, slot) => { assert.equal(slot, 0x74); throw error; };
    assert.throws(f.draw, e => e === error); assert.equal(f.memory.stackDiagnostics().frames, native ? 0 : 1);
  }
});
