import {nativeEditorAreaTables} from '../../web/petz/native-editor-area-construction.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { createNativeAlpoDrawPoint } from '../../web/petz/native-alpo-draw-point.js';
import { NATIVE_AREA_TABLES } from '../../web/petz/native-area-construction.js';
import { createNativeRuntimeMemory } from '../../web/shared/native-runtime-memory.js';
import { createNativeActorStorage } from '../../web/petz/native-actor-storage.js';
import { constructNativeAdoptionSprite } from '../../web/petz/native-adoption-sprite-construction.js';
import {nativeFamilyRoomTables,NATIVE_FAMILY_ROOM_MODULE_SHA256} from '../../web/petz/native-family-room-construction.js';
function fixture(rect = [0, 0, 20, 10]) {
  const s = { field0: { address: 0x5b7e28 }, field3b64: null, flag13c: 0, flag137: 0, flag3665: 0,
    field3bb0: 0, field3bb4: 0, field3bb8: 0, field3bbc: 0 };
  [s.field140, s.field144, s.field148, s.field14c] = rect;
  const actor = { execution: s }, world = {}, ops = createNativeAlpoDrawPoint(actor, world);
  return { s, actor, world, ops };
}
const rect = s => [s.field140, s.field144, s.field148, s.field14c];
test('SetDrawPt translates real rectangle, clears auxiliary rectangle and uses dirty/clip defaults', () => {
  const { s, ops } = fixture(); s.field3bb0 = 55;
  const output = {};
  assert.equal(ops.setDrawPoint(output, 100, -10000), output);
  assert.deepEqual(output, { field0: 100, field4: -10000 });
  assert.deepEqual(rect(s), [90, -10005, 110, -9995]);
  assert.deepEqual([s.flag3bcc, s.flag13c, s.flag137, s.field3bb0], [1, 1, 1, 0]);
});

test('SetDrawRect reads aliased input after clearing auxiliary bounds and returns live clipped geometry', () => {
  const { s, world, ops } = fixture(), reads = [], source = {};
  for (const [field, offset] of [['field0', 'field3bb0'], ['field8', 'field3bb8'], ['field4', 'field3bb4'], ['fieldc', 'field3bbc']]) {
    s[offset] = 99;
    Object.defineProperty(source, field, { get() { reads.push(field); return s[offset]; } });
  }
  const calls = [];
  world.dispatchNativeAlpoDrawPoint = (_actor, _table, slot) => {
    calls.push(slot);
    if (slot === 0x208) s.field148 = 80;
  };
  const result = ops.setDrawRect(source);
  assert.deepEqual(reads, ['field0', 'field8', 'field4', 'fieldc']);
  assert.deepEqual(calls, [0x4c, 0x208]);
  assert.deepEqual(rect(s), [0, 0, 80, 0]);
  s.field140 = 20;
  assert.equal(result.field0, 20);
});
test('midpoint wraps DWORD addition before signed rounding toward zero', () => {
  const { s, ops } = fixture([2147483647, -2, 2147483647, -1]);
  ops.setDrawPoint({}, 0, 0);
  assert.deepEqual(rect(s), [-2147483648, -1, -2147483648, 0]);
});
test('SetDrawPt calls dirty then clipping and rereads final geometry after callbacks', () => {
  const { s, actor, world, ops } = fixture(), calls = [];
  world.dispatchNativeAlpoDrawPoint = (receiver, table, slot, ...args) => {
    assert.equal(receiver, actor); calls.push([table, slot, ...args]);
    if (slot === 0x4c) { s.field0 = { changed: true }; s.field140 = 3; }
    else { assert.equal(slot, 0x208); s.field148 = 10; s.field144 = -5; s.field14c = 0; }
  };
  const output = ops.setDrawPoint({}, 0, 0);
  assert.deepEqual(output, { field0: 6, field4: -2 });
  assert.equal(calls[0][1], 0x4c); assert.equal(calls[1][0], s.field0);
});
test('dirty propagation reloads attachment and captures parent vtable before obtaining child rectangle', () => {
  const { s, world, ops } = fixture(), firstHost = {}, secondHost = {}, first = { execution: { field0: {} } }, second = { execution: { field0: {} } };
  s.field3b64 = firstHost; s.flag13c = 1;
  const oldTable = first.execution.field0, calls = [];
  world.castNativeDrawPointAlpo = host => { calls.push(['cast', host]); return host === firstHost ? first : second; };
  world.dispatchNativeAlpoDrawPoint = (_actor, _table, slot) => { assert.equal(slot, 0x28); first.execution.field0 = {}; return { rect: true }; };
  world.invokeNativeDrawPointVirtual = (receiver, table, slot, value, flags) => {
    calls.push([slot, receiver, table, flags]);
    if (slot === 0x48) { assert.equal(table, oldTable); assert.equal(value.rect, true); s.field3b64 = secondHost; }
    else { assert.equal(slot, 0x44); assert.equal(receiver, second); value.field4 = 123; }
  };
  assert.equal(ops.dirty(257), 1);
  assert.deepEqual(calls.map(c => c[0]), ['cast', 'cast', 0x48, 'cast', 0x44]);
  assert.equal(s.field164, 123); assert.equal(s.flag137, 0);
});
function clipped(initial) {
  const f = fixture(initial); f.s.flag3665 = 1;
  f.s.field3b64 = { field0: NATIVE_AREA_TABLES.root };
  f.world.global66a820 = null;
  f.world.getScriptCallbackGlobals = () => ({ field2ac: { left: 0, top: 0, right: 100, bottom: 100 } });
  return f;
}

test('live Area and Crib use native expanded shell bounds without an injected scene virtual', () => {
  for (const table of [NATIVE_AREA_TABLES.root, NATIVE_AREA_TABLES.crib]) {
    const { s, world, ops } = clipped([-300, -300, -290, -290]);
    world.global66a820 = { field0: table }; world.global66ab54 = null;
    ops.clip();
    assert.deepEqual(rect(s), [-200, -200, -190, -190]);
    assert.deepEqual([s.field3bb0, s.field3bb4, s.field3bb8, s.field3bbc], [-200, -200, -190, -190]);
  }
});

test('canonical Family Room attachment dirties locally and clips to inherited Area bounds',()=>{
 const table=nativeFamilyRoomTables({container:'Area/Family Room.env',sha256:NATIVE_FAMILY_ROOM_MODULE_SHA256}).root,f=clipped([-300,-300,-290,-290]);f.s.field3b64={field0:table};f.world.global66a820=f.s.field3b64;f.world.global66ab54=null;
 f.ops.dirty(1);assert.equal(f.s.flag137,1);assert.equal(f.s.flag13c,1);f.ops.clip();assert.deepEqual(rect(f.s),[-200,-200,-190,-190]);
 f.s.field3b64={field0:{...table}};assert.throws(()=>f.ops.dirty(1),/castNativeDrawPointAlpo/);
});
test('clip shifts right/bottom then left/top and translates auxiliary geometry', () => {
  const { s, ops } = clipped([95, 90, 115, 110]);
  s.field3bb0 = 90; s.field3bb4 = 85; s.field3bb8 = 120; s.field3bbc = 115;
  ops.clip();
  assert.deepEqual(rect(s), [80, 80, 100, 100]);
  assert.deepEqual([s.field3bb0, s.field3bb4, s.field3bb8, s.field3bbc], [75, 75, 105, 105]);
  const large = clipped([-20, -20, 120, 120]); large.ops.clip();
  assert.deepEqual(rect(large.s), [0, 0, 140, 140]); // native ordering, no resize-to-fit
});
test('zero auxiliary rectangle uses original draw rectangle before clipping', () => {
  const { s, ops } = clipped([95, 90, 115, 110]); ops.clip();
  assert.deepEqual([s.field3bb0, s.field3bb4, s.field3bb8, s.field3bbc], [80, 80, 100, 100]);
});
test('current scene bounds are obtained by actual f0 dispatch and temporary case ownership balances', () => {
  const { s, world, ops } = clipped([95, 90, 115, 110]), scene = { field0: {} };
  world.global66a820 = scene; world.global66ab54 = null;
  world.invokeNativeDrawPointVirtual = (receiver, table, slot, output) => {
    assert.equal(receiver, scene); assert.equal(table, scene.field0); assert.equal(slot, 0xf0);
    Object.assign(output, { field0: 10, field4: 20, field8: 80, fieldc: 70 });
  };
  ops.clip(); assert.deepEqual(rect(s), [60, 50, 80, 70]);
});
test('unrecovered parent services fail after completed SetDrawPt stores', () => {
  const { s, ops } = fixture(); s.field3b64 = { field0: {} };
  assert.throws(() => ops.setDrawPoint({}, 100, 200), /castNativeDrawPointAlpo/);
  assert.deepEqual(rect(s), [90, 195, 110, 205]);
});
test('position and auxiliary stores write the actual native actor allocation', () => {
  const heap = createNativeRuntimeMemory({ allocateBytes: size => new Uint8Array(size) }), raw = heap.hostServices.allocateNativePetConstruction(0x4be4);
  const actor = createNativeActorStorage(heap, raw, 'pet'), s = actor.execution;
  Object.assign(s, { field0: { address: 0x5b7e28 }, field3b64: null, field140: -5,
    field144: -10, field148: 5, field14c: 10, flag3665: 0, flag13c: 0 });
  createNativeAlpoDrawPoint(actor, {}).setDrawPoint({}, 20, 40);
  const view = new DataView(raw.buffer, raw.byteOffset);
  assert.deepEqual([0x140, 0x144, 0x148, 0x14c].map(offset => view.getInt32(offset, true)), [15, 30, 25, 50]);
  assert.equal(raw[0x3bcc], 1); assert.equal(raw[0x13c], 1); assert.equal(raw[0x137], 1);
});
test('actual child Host RTTI propagates dirty rectangle and owned region into canonical parent storage', () => {
  const heap = createNativeRuntimeMemory({ allocateBytes: n => new Uint8Array(n) });
  const world = { ...heap.hostServices, nextUnixTime: () => 1, nextRandom: () => 0, getNativeNullSprite: () => null,
    getNativeRegionAddStackBytes: n => new Uint8Array(n), getShell: () => ({ field288: 0, field28c: 0, field290: 480, field294: 640 }) };
  const parent = constructNativeAdoptionSprite(heap, world.allocateNativePetConstruction(0x3d2c), world);
  const child = constructNativeAdoptionSprite(heap, world.allocateNativePetConstruction(0x3d2c), world);
  Object.assign(child.execution, { field3b64: parent.execution.field3430, flag13c: 1,
    field140: 10, field144: 20, field148: 30, field14c: 40 });
  assert.equal(createNativeAlpoDrawPoint(child, world).dirty(1), 1);
  assert.equal(parent.execution.flag137, 1); assert.equal(parent.execution.field164, 1);
  const bytes = heap.bytes(parent.execution.field160), data = new DataView(bytes.buffer, bytes.byteOffset);
  assert.deepEqual([0,4,8,12].map(n => data.getInt32(n, true)), [10,20,30,40]);
  assert.equal(heap.stackDiagnostics().frames, 0);
});
test('physical canonical Case Host receives child dirty rectangle without a cast override',async()=>{const {createNativeCaseConstruction}=await import('../../web/petz/native-case-construction.js');const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),world={...heap.hostServices,nextRandom:()=>0,getNativeRegionAddStackBytes:n=>new Uint8Array(n),getShell:()=>({field288:0,field28c:0,field290:480,field294:640})},parent=createNativeCaseConstruction(world).construct(world.allocateNativePetConstruction(0x43bc)),child=constructNativeAdoptionSprite(heap,world.allocateNativePetConstruction(0x3d2c),world);Object.assign(child.execution,{field3b64:parent.execution.field3430,flag13c:1,field140:10,field144:20,field148:30,field14c:40});assert.equal(createNativeAlpoDrawPoint(child,world).dirty(1),1);assert.equal(parent.execution.flag137,1);assert.equal(parent.execution.field164,1);assert.equal(heap.stackDiagnostics().frames,0);});

test('canonical Editor attachment has no Alpo parent and its bounds retain native top extension',()=>{
 const table=nativeEditorAreaTables({container:'Area/Editor.env',sha256:'7b0584743d79996b72d035d32c6709caa25522cc533efd23267b2387a0c7c7ba'}).root,f=clipped([-300,-1300,-290,-1290]);f.s.field3b64={field0:table};f.world.global66a820=f.s.field3b64;f.world.global66ab54=null;
 f.ops.dirty(1);assert.equal(f.s.flag137,1);assert.equal(f.s.flag13c,1);f.ops.clip();assert.deepEqual(rect(f.s),[-200,-1200,-190,-1190]);
 f.s.field3b64={field0:{...table}};assert.throws(()=>f.ops.dirty(1),/castNativeDrawPointAlpo/);
});
