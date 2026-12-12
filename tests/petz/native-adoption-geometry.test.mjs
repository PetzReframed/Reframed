import test from 'node:test';
import assert from 'node:assert/strict';
import { createNativeRuntimeMemory } from '../../web/shared/native-runtime-memory.js';
import { constructNativeAdoptionSprite } from '../../web/petz/native-adoption-sprite-construction.js';
import { createNativeAdoptionDoor } from '../../web/petz/native-adoption-door.js';
import { createNativeAdoptionGeometry } from '../../web/petz/native-adoption-geometry.js';

function fixture() {
  const heap = createNativeRuntimeMemory({ allocateBytes: n => new Uint8Array(n).fill(0xa5) });
  const world = { ...heap.hostServices }, allocate = world.allocateNativePetConstruction;
  const actor = constructNativeAdoptionSprite(heap, allocate(0x3d2c), world), s = actor.execution;
  const strip = rows => {
    let start = 0;
    return { field8: { address: 0x5a8a54 }, fieldc: 1, field112: 0, field148: {
      field88: rows.length, field84: rows.map(([name, x, y, width, height, count = 1]) => {
        const raw = allocate(count * 24), data = new DataView(raw.buffer);
        for (let i = 0; i < count; i++) {
          data.setInt16(i * 24, x + i, true); data.setInt16(i * 24 + 2, y, true);
          data.setUint16(i * 24 + 8, height, true); data.setUint16(i * 24 + 10, width, true);
        }
        const row = { field10: new TextEncoder().encode(`${name}\0`), field14: start, field1c: count, field18: raw };
        start += count; return row;
      }),
    } };
  };
  s.field3c24 = strip([['ButtA',10,20,30,40,2], ['ButtB',50,60,10,20],
    ['ButtC',70,80,11,12], ['ButtD',90,100,13,14], ['IconA',110,120,50,60], ['IconB',210,220,70,80]]);
  s.field3d08 = strip([['CatF',-10,-20,15,25,2]]); s.field3d08.field112 = 1;
  s.field3d0c = { forbidden: true }; //Both outputs must use CatF, never CatM.
  const door = createNativeAdoptionDoor(world).construct(allocate(0x3ca4));
  door.execution.field3c24 = strip([['DoorA',30,40,50,60,2], ['LockA',35,45,6,7]]);
  door.execution.field3c24.field112 = 1; s.field3d1c = door;
  return { heap, world, actor, s, door, strip, api: createNativeAdoptionGeometry(world) };
}
const rect = (state, offset) => [0,4,8,12].map(i => state[`field${(offset + i).toString(16)}`]);

test('button low-WORD offsets, shared CatF icon dimensions and real Door geometry compose', () => {
  const f = fixture(); f.s.field3cb0 = 0x10001;
  const before = f.heap.diagnostics().heapAllocations;
  f.api.update(f.actor, 0);
  assert.equal(f.s.flag3bcc, 0);
  assert.deepEqual(rect(f.s, 0x3c60), [11,20,41,60]);
  assert.deepEqual(rect(f.s, 0x3c90), [90,100,103,114]);
  assert.deepEqual(rect(f.s, 0x3cc4), [115,125,130,150]);
  assert.deepEqual(rect(f.s, 0x3cd4), [215,225,230,250]);
  assert.deepEqual(rect(f.door.execution, 0x140), [31,40,81,100]);
  assert.deepEqual(rect(f.door.execution, 0x3c68), [30,40,80,100]);
  assert.equal(f.heap.diagnostics().heapAllocations, before);
});

test('restored pet icons use the authored inset inside both Pick A Pet buttons', () => {
  const { world, s, strip, api, actor } = fixture();
  world.restoredRoomSet = { 'Adoption Center': {} };
  s.field3c24 = strip([['ButtA',182,228,98,21,2], ['ButtB',182,250,98,21,2],
    ['ButtC',449,228,98,21], ['ButtD',449,250,98,21], ['IconA',186,230,19,18], ['IconB',186,252,19,18]]);
  s.field3d08 = strip([['CatF',135,122,19,18,2]]);
  for (const pressed of [0, 1]) {
    s.field3cb0 = s.field3cb4 = pressed;
    api.update(actor, 1);
    assert.deepEqual(rect(s, 0x3cc4), [186,230,205,248]);
    assert.deepEqual(rect(s, 0x3cd4), [186,252,205,270]);
  }
});

test('clean geometry is a no-op and only low-byte force enables recomputation', () => {
  const f = fixture(); f.s.flag3bcc = 0; f.s.field3c24 = null;
  f.api.update(f.actor, 0x100);
  assert.deepEqual(rect(f.s, 0x3c60), [0,0,0,0]);
  assert.throws(() => f.api.update(f.actor, 1));
  assert.equal(f.s.flag3bcc, 0);
});

test('icon callback replacement and four live offset reads retain native sequencing', () => {
  const f = fixture(), reads = [], calls = [];
  Object.defineProperty(f.world, 'global64a3e0', { get() { reads.push('x'); return 3; } });
  Object.defineProperty(f.world, 'global64a3e4', { get() { reads.push('y'); return -2; } });
  f.world.getNativeAdoptionIconBounds = (strip, table, output) => {
    calls.push(strip); assert.equal(table, strip.field8);
    if (calls.length === 1) f.s.field3d08 = { field8: { address: 123 } };
    return Object.assign(output, { field0: 50, field4: 60, field8: 65, fieldc: 85 });
  };
  f.api.update(f.actor, 0);
  assert.notEqual(calls[0], calls[1]);
  assert.deepEqual(reads, ['x','y','x','y','x','y','x','y']);
  assert.deepEqual(rect(f.s, 0x3cc4), [113,118,128,143]);
});

test('foreign icon virtual fails after button writes; type2 uses actual DIB dimensions', () => {
  const f = fixture(); f.s.field3d08.field8 = { address: 123 };
  assert.throws(() => f.api.update(f.actor, 0), /captured XBitmap/);
  assert.equal(f.s.flag3bcc, 0); assert.equal(f.s.field3c60, 10);
  f.s.field3d08 = { field8: { address: 0x5a8a54 }, fieldc: 2, field11c: { field4: 17, field0: 19 } };
  f.api.update(f.actor, 1);
  assert.deepEqual(rect(f.s, 0x3cc4), [115,125,132,144]);
});

test('global callbacks preserve captured right/bottom and load left after first X global',()=>{
 const f=fixture();let x=0,y=0;
 Object.defineProperty(f.world,'global64a3e0',{get(){if(++x===1){f.s.field3cc4=1000;f.s.field3ccc=2000;}else if(x===2)f.s.field3cd0=3000;return 3;}});
 Object.defineProperty(f.world,'global64a3e4',{get(){if(++y===1)f.s.field3ccc=9000;else if(y===2)f.s.field3cd0=9000;return -2;}});
 f.api.update(f.actor,0);assert.deepEqual(rect(f.s,0x3cc4),[1003,118,2003,2998]);assert.equal(x,4);assert.equal(y,4);
});
