import test from 'node:test';
import assert from 'node:assert/strict';
import { allocateNativeAutomaticBytes, createNativeRuntimeMemory } from '../../web/shared/native-runtime-memory.js';
import { createNativeHeapRecordViews } from '../../web/petz/native-actor-storage.js';
import { createNativeRegionAdd } from '../../web/petz/native-region-add.js';

function fixture(capacity = 4) {
  const memory = createNativeRuntimeMemory({ allocateBytes: n => new Uint8Array(n).fill(0xa5) });
  const world = { ...memory.hostServices, getNativeRegionAddStackBytes: n => new Uint8Array(n).fill(0xcc) };
  const alloc = n => { const raw = world.allocateNativePetConstruction(n); memory.bytes(raw).fill(0); return raw; };
  const views = createNativeHeapRecordViews(memory, alloc(0x34)); views.pointers.add(0); views.pointers.add(12);
  const target = views.record(0, 0x34);
  target.field0 = alloc(capacity * 16); target.fieldc = alloc(capacity * 4);
  target.field8 = target.field14 = capacity;
  const shell = { field288: 0, field28c: 0, field290: 1000, field294: 1000 };
  let shellReads = 0; world.getShell = () => { shellReads++; return shell; };
  const api = createNativeRegionAdd(world);
  const rect = coords => {
    const r = createNativeHeapRecordViews(memory, alloc(16)).record(0, 16);
    [r.field0, r.field4, r.field8, r.fieldc] = coords; return r;
  };
  const rows = () => Array.from({ length: target.field4 }, (_, i) => {
    const raw = memory.bytes(target.field0), d = new DataView(raw.buffer, raw.byteOffset, raw.byteLength);
    return [0, 4, 8, 12].map(o => d.getInt32(i * 16 + o, true));
  });
  return { memory, world, target, api, rect, rows, shell, reads: () => shellReads,
    add: coords => { const r = rect(coords); assert.equal(api.add(target, r), r); return r; } };
}

test('publication region captures reentrant edges in order and computes an appended area once', () => {
  const f=fixture(8), reads=[];
  const source={
    get field0(){reads.push('left');return 8;},
    get field8(){reads.push('right');f.add([20,20,21,21]);return 1;},
    get field4(){reads.push('top');return 11;},
    get fieldc(){reads.push('bottom');return 2;},
  };
  let areaCalls=0;
  const multiply=Math.imul;
  try{
    Math.imul=(a,b)=>{if(a===7&&b===9)areaCalls++;return multiply(a,b);};
    assert.equal(f.api.add(f.target,source),source);
  }finally{Math.imul=multiply;}
  assert.deepEqual(reads,['left','right','top','bottom']);
  assert.deepEqual(f.rows(),[[20,20,21,21],[1,2,8,11]]);
  assert.equal(areaCalls,1);
  assert.equal(new DataView(f.memory.bytes(f.target.fieldc).buffer).getInt32(4,true),63);
});
test('normalizes borrowed input without mutation, rejects zero area, grows both zero-capacity vectors', () => {
  const f = fixture(0), old = f.target.field0, oldAreas = f.target.fieldc;
  f.add([10, 10, 10, 20]); assert.equal(f.target.field4, 0); assert.equal(f.reads(), 0);
  const input = f.add([20, 30, -10, -20]);
  assert.equal(input.field0, 20); assert.equal(input.fieldc, -20);
  assert.deepEqual(f.rows(), [[-10, -20, 20, 30]]);
  assert.equal(f.target.field8, 1); assert.equal(f.target.field14, 1);
  assert.equal(new DataView(f.memory.bytes(f.target.fieldc).buffer).getInt32(0, true), 1500);
  assert.throws(() => f.memory.bytes(old), /freed/); assert.throws(() => f.memory.bytes(oldAreas), /freed/);
  assert.deepEqual([f.target.field1c, f.target.field20, f.target.field24, f.target.field28], [-10, -20, 20, 30]);
  assert.equal(f.memory.stackDiagnostics().frames, 0);
});
test('contained rectangles return unchanged; enclosing rectangles remove both vectors without shrinking storage', () => {
  const f = fixture(); f.add([0, 0, 10, 10]); f.add([30, 0, 40, 10]);
  const ptr = f.target.field0, areaPtr = f.target.fieldc;
  f.add([1, 1, 9, 9]); assert.deepEqual(f.rows(), [[0, 0, 10, 10], [30, 0, 40, 10]]);
  f.add([-1, -1, 41, 11]); assert.deepEqual(f.rows(), [[-1, -1, 41, 11]]);
  assert.equal(f.target.field10, 1); assert.equal(f.target.field0, ptr); assert.equal(f.target.fieldc, areaPtr);
  assert.equal(f.target.field8, 4); assert.equal(f.target.field14, 4);
});
test('disjoint rectangles remain separate with spare capacity, but full capacity or positive cost threshold merges', () => {
  for (const [capacity, threshold, expected] of [
    [4, 0, [[0, 0, 10, 10], [20, 0, 30, 10]]],
    [1, 0, [[0, 0, 30, 10]]], [4, 101, [[0, 0, 30, 10]]],
    [4, 100, [[0, 0, 10, 10], [20, 0, 30, 10]]],
  ]) {
    const f = fixture(capacity); f.target.field18 = threshold;
    f.add([0, 0, 10, 10]); f.add([20, 0, 30, 10]); assert.deepEqual(f.rows(), expected);
    assert.equal(f.memory.stackDiagnostics().frames, 0);
  }
});
test('overlap forces recursive union; touching edges retain separate regions with threshold zero', () => {
  const f = fixture(); f.add([0, 0, 10, 10]); f.add([5, 5, 15, 15]);
  assert.deepEqual(f.rows(), [[0, 0, 15, 15]]); assert.equal(f.reads(), 4);
  f.add([15, 0, 20, 15]); assert.deepEqual(f.rows(), [[0, 0, 15, 15], [15, 0, 20, 15]]);
});
test('ordinary publication regions merge without allocating unread automatic bytes', () => {
  for (const custom of [false, true]) {
    const f = fixture(), provided = [];
    f.world.getNativeRegionAddStackBytes = custom ? function(size) {
      assert.equal(this, f.world);
      provided.push(f.memory.stackDiagnostics().frames);
      return allocateNativeAutomaticBytes(size);
    } : allocateNativeAutomaticBytes;
    const Bytes = Uint8Array;
    let automatic = 0;
    globalThis.Uint8Array = new Proxy(Bytes, { construct(target, args) {
      if (args.length === 1 && args[0] === 0x54) automatic++;
      return Reflect.construct(target, args);
    } });
    try {
      f.add([0, 0, 10, 10]); f.add([5, 5, 15, 15]);
    } finally { globalThis.Uint8Array = Bytes; }
    assert.deepEqual(f.rows(), [[0, 0, 15, 15]]);
    assert.equal(f.reads(), 4);
    assert.equal(f.memory.stackDiagnostics().frames, 0);
    assert.deepEqual(provided, custom ? [0, 0, 0] : []);
    assert.equal(automatic, custom ? 3 : 0);
  }
});
test('ordinary publication region retains its 84-byte frame only for a host exception', () => {
  for (const native of [false, true]) {
    const f = fixture(0), rect = f.rect([0, 0, 10, 10]), error = new Error('region allocator');
    if (native) error.nativeCode = 6;
    f.world.getNativeRegionAddStackBytes = allocateNativeAutomaticBytes;
    f.world.allocateNativePetConstruction = () => { assert.equal(f.memory.stackDiagnostics().frames, 0); throw error; };
    assert.throws(() => f.api.add(f.target, rect), caught => caught === error);
    const {frames,bytes} = f.memory.stackDiagnostics();
    assert.deepEqual([frames, bytes], native ? [0, 0] : [1, 84]);
  }
});
test('two live shell area reads gate independent candidates, and wrapped rectangle areas remain signed', () => {
  const f = fixture(); f.add([0, 0, 10, 10]); let calls = 0;
  f.world.getShell = () => ++calls === 1 ? { field288: 0, field28c: 0, field290: 0, field294: 0 } : f.shell;
  f.add([5, 5, 15, 15]); assert.equal(calls, 2); assert.equal(f.target.field4, 2);
  const g = fixture(); g.add([-100000, -100000, 100000, 100000]);
  const raw = g.memory.bytes(g.target.fieldc);
  assert.equal(new DataView(raw.buffer, raw.byteOffset, raw.byteLength).getInt32(0, true), Math.imul(200000, 200000));
});
test('screen area can reject every candidate even at capacity, so native vectors double and free old storage', () => {
  const f = fixture(1); f.shell.field290 = f.shell.field294 = 10;
  f.add([0, 0, 1, 1]); const old = f.target.field0, oldAreas = f.target.fieldc;
  f.add([100, 100, 101, 101]);
  assert.deepEqual(f.rows(), [[0, 0, 1, 1], [100, 100, 101, 101]]);
  assert.equal(f.target.field8, 2); assert.equal(f.target.field14, 2);
  assert.throws(() => f.memory.bytes(old), /freed/); assert.throws(() => f.memory.bytes(oldAreas), /freed/);
});
test('allocation failure preserves published capacity and existing pointer; native exceptions retire automatic storage', () => {
  const f = fixture(0), pointer = f.target.field0, input = f.rect([0, 0, 5, 5]);
  const error = Object.assign(new Error('native allocation'), { nativeCode: 6 });
  f.world.allocateNativePetConstruction = () => { throw error; };
  assert.throws(() => f.api.add(f.target, input), e => e === error);
  assert.equal(f.target.field8, 1); assert.equal(f.target.field0, pointer); assert.equal(f.target.field4, 0);
  assert.equal(f.memory.stackDiagnostics().frames, 0);
  f.world.allocateNativePetConstruction = () => { throw new Error('host allocator'); };
  f.target.field8 = 0;
  assert.throws(() => f.api.add(f.target, input), /host allocator/);
  assert.equal(f.memory.stackDiagnostics().frames, 1);
});
