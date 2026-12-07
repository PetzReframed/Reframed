import {nativeEditorAreaTables} from '../../web/petz/native-editor-area-construction.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { createNativeRuntimeMemory } from '../../web/shared/native-runtime-memory.js';
import { createNativeHeapRecordViews } from '../../web/petz/native-actor-storage.js';
import { createNativeWorldFrameDrawing } from '../../web/petz/native-world-frame-drawing.js';

const rect = (l, t, r, b) => ({ field0: l, field4: t, field8: r, fieldc: b });
const tuple = r => [r.field0, r.field4, r.field8, r.fieldc];
function fixture() {
  const memory = createNativeRuntimeMemory({ allocateBytes: n => new Uint8Array(n) });
  const world = { ...memory.hostServices, getNativeFrameDrawingStackBytes: n => new Uint8Array(n).fill(0xcc) };
  const raw = world.allocateNativePetConstruction(0xbc), views = createNativeHeapRecordViews(memory, raw);
  for (const n of [0, 4, 8, 12]) views.pointers.add(n);
  const state = views.record(0, 0xbc), background = { field0: {} }, buffer = { field0: {} }, destination = { field0: {} };
  state.field4 = background; state.field8 = buffer;
  const shell = { field2bc: 2, field2c0: 3 }, calls = [], blits = [];
  world.getShell = () => shell;
  world.invokeNativeFramePublicationVirtual = (receiver, table, slot, output) => {
    assert.equal(table, receiver.field0); assert.equal(slot, 12); calls.push(receiver);
    Object.assign(output, receiver === buffer ? rect(0, 0, 100, 80) : rect(0, 0, 10, 8)); return output;
  };
  world.blitNativeFramePublicationSurface = (source, target, from, to, flags) => {
    blits.push({ source, target, from: tuple(from), to: tuple(to), flags, fromPointer: from, toPointer: to });
  };
  return { memory, world, raw, state, background, buffer, destination, shell, calls, blits, api: createNativeWorldFrameDrawing(world) };
}

test('background tiles clip through shared stack rectangles without temporary field lists', () => {
  const f = fixture(), dirty = rect(3, 2, 15, 12);
  const virtual = f.world.invokeNativeFramePublicationVirtual;
  const order = [];
  f.world.invokeNativeFramePublicationVirtual = (...args) => {
    const bounds = virtual(...args);
    return {
      get field0() { order.push('left'); return bounds.field0; },
      get field4() { order.push('top'); return bounds.field4; },
      get field8() { order.push('right'); return bounds.field8; },
      get fieldc() { order.push('bottom'); return bounds.fieldc; },
    };
  };
  const iterator = Array.prototype[Symbol.iterator];
  let fieldLists = 0, result;
  try {
    Array.prototype[Symbol.iterator] = function () {
      if (this.length === 4 && this[0] === 'field0' && this[1] === 'field8' && this[2] === 'field4' && this[3] === 'fieldc') fieldLists++;
      return iterator.call(this);
    };
    result = f.api.background(f.raw, f.destination, dirty);
  } finally {
    Array.prototype[Symbol.iterator] = iterator;
  }
  assert.equal(fieldLists, 0);
  assert.equal(result, dirty);
  assert.deepEqual(order, Array(7).fill(['left', 'right', 'top', 'bottom']).flat());
  assert.deepEqual(f.blits.map(b => [b.from, b.to]), [
    [[5, 5, 10, 8], [3, 2, 8, 5]], [[0, 5, 7, 8], [8, 2, 15, 5]],
    [[5, 0, 10, 7], [3, 5, 8, 12]], [[0, 0, 7, 7], [8, 5, 15, 12]],
  ]);
  assert.deepEqual(f.calls, [f.background, f.background, f.buffer, f.background, f.background, f.background, f.background]);
  for (const blit of f.blits) {
    assert.equal(blit.source, f.background); assert.equal(blit.target, f.destination); assert.equal(blit.flags, 0);
    assert.equal(blit.fromPointer, f.blits[0].fromPointer); assert.equal(blit.toPointer, f.blits[0].toPointer);
  }
  assert.equal(f.memory.stackDiagnostics().frames, 0);
});

test('negative tile alignment uses IDIV truncation and still performs both preliminary bounds calls', () => {
  const f = fixture(); f.shell.field2bc = 0; f.shell.field2c0 = 0;
  const dirty = rect(-8, -6, -1, -1);
  f.api.background(f.raw, f.destination, dirty);
  assert.deepEqual(f.blits, []); assert.deepEqual(f.calls, [f.background, f.background, f.buffer]);
});

test('background pointer is reloaded between tile callbacks while tile steps retain original dimensions', () => {
  const f = fixture(), replacement = { field0: {} }, blit = f.world.blitNativeFramePublicationSurface;
  f.world.blitNativeFramePublicationSurface = (...args) => { blit(...args); f.state.field4 = replacement; };
  f.api.background(f.raw, f.destination, rect(3, 2, 15, 12));
  assert.deepEqual(f.blits.map(b => b.source), [f.background, replacement, replacement, replacement]);
  assert.equal(f.calls[4], replacement);
});

test('buffer copy uses original source receiver and returns the caller rectangle in both modes', () => {
  const f = fixture(), dirty = rect(1, 2, 3, 4);
  assert.equal(f.api.bufferCopy(f.raw, f.destination, dirty), dirty);
  assert.equal(f.blits[0].source, f.buffer); assert.equal(f.blits[0].target, f.destination);
  assert.equal(f.blits[0].fromPointer, dirty); assert.equal(f.blits[0].toPointer, dirty);
  f.state.flagb4 = 1; f.state.fieldb0 = 0x1234;
  f.world.invokeNativeFramePublicationVirtual = (...args) => assert.deepEqual(args, [f.destination, f.destination.field0, 24, dirty, 0x1234]);
  assert.equal(f.api.bufferCopy(f.raw, f.destination, dirty), dirty); assert.equal(f.blits.length, 1);
});

test('pixel consumer failure stops at the blit and retains reached stack state', () => {
  const f = fixture(); f.world.blitNativeFramePublicationSurface = () => { throw new Error('pixel consumer failed'); };
  assert.throws(() => f.api.background(f.raw, f.destination, rect(3, 2, 15, 12)), /pixel consumer failed/);
  assert.equal(f.calls.length, 4); assert.equal(f.memory.stackDiagnostics().frames, 1);
});

test('background publication resolves live canonical Editor surface table from its actual raw shared pointer',()=>{const f=fixture(),table=nativeEditorAreaTables({container:'Area/Editor.env',sha256:'7b0584743d79996b72d035d32c6709caa25522cc533efd23267b2387a0c7c7ba'}).drawPort;function surface(width,height){const raw=f.world.allocateNativePetConstruction(0xac),v=createNativeHeapRecordViews(f.memory,raw);v.pointers.add(0);const s=v.record(0,0xac);s.field0=table;s.field14=width;s.field18=height;return raw;}f.state.field4=surface(10,8);f.state.field8=surface(100,80);delete f.world.invokeNativeFramePublicationVirtual;const dirty=rect(3,2,15,12);assert.equal(f.api.background(f.raw,f.destination,dirty),dirty);assert.deepEqual(f.blits.map(b=>[b.from,b.to]),[[[5,5,10,8],[3,2,8,5]],[[0,5,7,8],[8,2,15,5]],[[5,0,10,7],[3,5,8,12]],[[0,0,7,7],[8,5,15,12]]]);assert.equal(f.memory.stackDiagnostics().frames,0);f.memory.writePointer(f.state.field4,0,{...table});assert.throws(()=>f.api.background(f.raw,f.destination,dirty),/implementation for table/);});

test('dirty regions straddling either widescreen seam sample the matching backdrop columns',()=>{
 const f=fixture(),wide={};f.world.wideRoomBackground=()=>wide;
 for(const [x,y] of [[-448,30],[-3,30],[1021,30],[1467,30],[443,765],[1120,1062]]){
  const dirty=rect(x,y,x+5,y+18);f.api.background(f.raw,f.destination,dirty);
  const {source,from,to}=f.blits.at(-1);
  assert.equal(source,wide);assert.deepEqual(from,[x+448,y,x+453,y+18]);assert.deepEqual(to,[x,y,x+5,y+18]);
 }
});
