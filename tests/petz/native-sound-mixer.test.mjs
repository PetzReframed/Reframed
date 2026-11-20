import test from 'node:test';
import assert from 'node:assert/strict';
import { createNativeRuntimeMemory } from '../../web/shared/native-runtime-memory.js';
import { createNativeSoundMixer, createNativeSoundMixerStorage, createNativeSoundBufferPool } from '../../web/petz/native-sound-mixer.js';
import { createNativeSoundStartup } from '../../web/petz/native-sound-startup.js';

function fixture() {
  const heap = createNativeRuntimeMemory({ allocateBytes: n => new Uint8Array(n).fill(0xa5) });
  const pool = createNativeSoundBufferPool(heap.registerStaticStorage(new Uint8Array(80 * 0x15c)));
  const g = { field662060: 0, field65b390: 0, field6620b0: null, field662058: null,
    field662070: {}, field65b4c0: pool }, events = [];
  const world = { ...heap.hostServices, getNativeSoundMixerGlobals: () => g,
    enterCriticalSection: value => { assert.equal(value, g.field662070); events.push(['enter']); },
    leaveCriticalSection: value => { assert.equal(value, g.field662070); events.push(['leave']); },
    deleteCriticalSection: value => { assert.equal(value, g.field662070); events.push(['deleteCritical']); },
    setEvent: value => { events.push(['set', value]); return true; },
    waitForMultipleObjects(count, handles, all, timeout) {
      assert.deepEqual([count, handles.length, all, timeout], [64, 64, true, 2000]);
      events.push(['wait']); return 0;
    },
    closeHandle: value => { events.push(['close', value]); return false; },
    terminateThread: (thread, code) => { events.push(['terminate', thread, code]); return false; },
    invokeNativeSoundBuffer(buffer, table, offset) {
      assert.equal(table, buffer.field0); events.push(['com', buffer, offset]); return 0;
    },
    coUninitialize: () => { events.push(['uninitialize']); },
  };
  const actor = { execution: { field24: null, field20: null, field28: null } };
  const startup = createNativeSoundStartup(actor, world);
  const construct = () => startup.constructMixer(world.allocateNativePetConstruction(0x29c));
  return { heap, pool, g, events, world, actor, startup, construct, api: createNativeSoundMixer(world) };
}

test('raw constructor preserves sparse bytes, handle arrays and stale view checks', () => {
  const f = fixture(), raw = f.world.allocateNativePetConstruction(0x29c);
  assert.equal(createNativeSoundMixerStorage(raw), raw);
  assert.ok(raw.every(value => value === 0xa5), 'projection has no constructor stores');
  f.startup.constructMixer(raw);
  assert.equal(raw.field64, 1); assert.equal(raw.field6a, 0); assert.equal(raw[0x69], 0xa5);
  assert.equal(raw.field90, -1515870811); assert.equal(raw.field94, -1515870811);
  assert.equal(new DataView(raw.buffer).getInt32(4, true), 96);
  assert.ok(raw.field98.every(value => value === null)); assert.ok(raw.field198.every(value => value === null));
  const event = {}; raw.field198[63] = event; assert.equal(f.heap.readPointer(raw, 0x294), event);
  raw.field6a = 0xff80; assert.equal(raw.field6a, 0xff80);
  f.api.deleteMixer(raw, 1);
  assert.deepEqual(f.events, [['uninitialize']]); assert.equal(f.g.field662060, 0);
  assert.equal(f.heap.diagnostics().heapAllocations, 0);
  assert.throws(() => raw.field6a, /freed/); assert.throws(() => raw.field98, /freed/);
});

test('last destructor releases all80 buffers and device; earlier owner only decrements count', () => {
  const f = fixture(), a = f.construct(), b = f.construct();
  const sound = { field0: {} }, last = { field0: {} }, device = { field0: {} };
  f.pool[0].field0 = sound; f.pool[79].field0 = last; f.g.field6620b0 = device; f.g.field662058 = {};
  f.api.deleteMixer(a); assert.deepEqual(f.events, []); assert.equal(f.g.field662060, 1);
  f.api.deleteMixer(b);
  assert.deepEqual(f.events, [['com', sound, 8], ['com', last, 8], ['com', device, 8], ['uninitialize']]);
  assert.equal(f.pool[0].field0, sound, 'original does not clear pool pointers after Release');
  assert.equal(f.g.field6620b0, 0); assert.equal(f.g.field662058, 0); assert.equal(f.g.field662060, 0);
  assert.equal(f.heap.diagnostics().heapAllocations, 0);
});

test('stop timeout terminates live threads, closes every event, stops only owned buffers', () => {
  const f = fixture(), m = f.construct(), stopEvent = {}, thread = {}, buffer = { field0: {} };
  m.flag68 = 1; m.field88 = stopEvent; m.field98[3] = thread;
  for (let i = 0; i < 64; i++) m.field198[i] = { index: i };
  f.g.field65b390 = 2; f.pool[0].field28 = m; f.pool[0].field0 = buffer;
  f.pool[0].flag30 = 1; f.pool[0].field14 = 88; f.pool[1].field28 = {}; f.pool[1].flag30 = 1;
  f.world.waitForMultipleObjects = () => { f.events.push(['wait']); return 0x102; };
  f.api.stop(m);
  assert.deepEqual(f.events.slice(0, 5), [['enter'], ['set', stopEvent], ['leave'], ['wait'], ['terminate', thread, -3]]);
  assert.equal(f.events.filter(e => e[0] === 'close').length, 65);
  assert.deepEqual(f.events.slice(-3), [['enter'], ['com', buffer, 0x48], ['leave']]);
  assert.equal(m.field88, null); assert.ok(m.field198.every(value => value === null));
  assert.equal(m.field98[3], thread, 'thread slots retain native values');
  assert.equal(f.pool[0].flag30, 0); assert.equal(f.pool[0].field14, -1); assert.equal(f.pool[1].flag30, 1);
  f.api.deleteMixer(m); assert.equal(f.events.at(-1)[0], 'deleteCritical');
});

test('stop reloads active count after COM callbacks and preserves duplicate flag stores', () => {
  const f = fixture(), m = f.construct(), target = { field0: {} }, writes = [];
  const row = { field0: target, field28: m, field14: 4 };
  Object.defineProperty(row, 'flag30', { set: value => writes.push(value) });
  f.g.field65b4c0 = [row]; f.g.field65b390 = 4;
  f.world.invokeNativeSoundBuffer = () => { f.g.field65b390 = 0; };
  f.api.stop(m); assert.deepEqual(writes, [0, 0]); assert.equal(row.field14, -1);
  f.g.field65b4c0 = f.pool; f.api.deleteMixer(m);
});

test('CloseHandle failure by exception retains completed slots and event pointer', () => {
  const f = fixture(), m = f.construct(), event = {}, error = new Error('platform');
  m.field88 = event; const handles = m.field198; handles[0] = {}; handles[1] = {};
  let calls = 0; f.world.closeHandle = () => { if (++calls === 2) throw error; };
  assert.throws(() => f.api.stop(m), e => e === error);
  assert.equal(handles[0], null); assert.notEqual(handles[1], null); assert.equal(m.field88, event);
  assert.equal(f.g.field662060, 1);
});

test('destructor reloads active flag and count after platform callbacks, without rollback', () => {
  const f = fixture(), m = f.construct();
  f.world.coUninitialize = () => { m.flag68 = 1; f.g.field662060 = 7; };
  f.api.destroy(m); assert.deepEqual(f.events, [['deleteCritical']]);
  assert.equal(m.flag68, 0); assert.equal(f.g.field662060, 6); assert.equal(f.heap.diagnostics().heapAllocations, 1);
  const g = fixture(), other = g.construct(), error = new Error('COM');
  g.pool[0].field0 = { field0: {} }; g.world.invokeNativeSoundBuffer = () => { throw error; };
  assert.throws(() => g.api.deleteMixer(other), e => e === error);
  assert.equal(other.field0, 0x5a8a1c); assert.equal(g.g.field662060, 1); assert.equal(g.heap.diagnostics().heapAllocations, 1);
});

test('startup mixer rejection uses actual raw constructor and default deleting destructor', () => {
  const f = fixture(), flags = { flag668d78: 0, flag668d79: 0 };
  Object.assign(f.world, { getShlGlobals: () => ({ field544: {} }), getNativeSoundStartupGlobals: () => flags,
    initializeNativeSoundMixer: () => 0, reportNativeSoundDeviceWarning() {} });
  assert.equal(f.startup.load(null), false);
  assert.equal(f.actor.execution.flag18, 0); assert.equal(f.actor.execution.field28, 0);
  assert.equal(f.g.field662060, 0); assert.equal(f.heap.diagnostics().heapAllocations, 0);
  assert.deepEqual(f.events, [['uninitialize']]);
});

test('native no-op diagnostics still precede fresh thread and Release receiver loads', () => {
  const f = fixture(), a = {}, b = {}, events = Array(64).fill(null), threads = Array(64).fill(null);
  let reads = 0;
  Object.defineProperty(threads, 0, { get: () => ++reads === 1 ? a : b });
  const m = { field88: {}, field98: threads, field198: events };
  f.world.waitForMultipleObjects = () => 0x102;
  f.api.stop(m);
  assert.deepEqual(f.events.find(e => e[0] === 'terminate'), ['terminate', b, -3]);
  const raw = f.construct(), old = { field0: {} }, replacement = { field0: {} };
  let releases = 0;
  const row = {};
  Object.defineProperty(row, 'field0', { get: () => ++releases === 1 ? old : replacement });
  f.g.field65b4c0 = [row, ...Array.from({ length: 79 }, () => ({ field0: null }))];
  f.api.deleteMixer(raw);
  assert.deepEqual(f.events.find(e => e[0] === 'com'), ['com', replacement, 8]);
});
function initializationBackend(f, flags = 8) {
  const device = { field0: {} }, primary = { field0: {} }, calls = [], liveEvents = [];
  let capsCalls = 0;
  Object.assign(f.world, {
    initializeCriticalSection: value => { assert.equal(value, f.g.field662070); calls.push('critical'); },
    createEvent(security, manual, signaled, name) {
      assert.deepEqual([security, manual, name], [null, true, null]);
      assert.equal(signaled, liveEvents.length < 64);
      const value = {}; liveEvents.push(value); return value;
    },
    coInitialize: value => { assert.equal(value, null); calls.push('coInitialize'); return 1; },
    coCreateInstance(clsid, outer, context, iid, output) {
      assert.equal(Buffer.from(clsid).toString('hex'), '46d9d447e862cf1193bc444553540000');
      assert.equal(Buffer.from(iid).toString('hex'), '83fa9a278149ce11a5210020af0be560');
      assert.deepEqual([outer, context], [null, 1]); output.value = device;
      assert.equal(f.g.field6620b0, device); calls.push('createDevice'); return 0;
    },
    getNativeSoundMixerCapsScratch: () => new Uint8Array(96).fill(0xa5),
    invokeNativeSoundBuffer(receiver, table, offset, ...args) {
      assert.equal(table, receiver.field0); calls.push(offset);
      if (offset === 0x10) {
        const data = new DataView(args[0].buffer, args[0].byteOffset, args[0].byteLength);
        assert.equal(data.getUint32(0, true), 96);
        assert.equal(data.getUint32(4, true), capsCalls++ ? 0xa5a5a5a5 : 0);
        data.setUint32(4, flags, true);
      } else if (offset === 0xc) {
        assert.equal(receiver, device);
        assert.deepEqual([...args[0]], [20,0,0,0,129,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0]);
        assert.equal(args[2], null); args[1].value = primary;
        assert.equal(f.g.field662058, primary);
      } else if (offset === 0x38) {
        assert.equal(receiver, primary);
        const data = new DataView(args[0].buffer, args[0].byteOffset, args[0].byteLength), bits = flags & 8 ? 16 : 8;
        assert.equal(data.byteLength, 18); assert.equal(data.getUint16(0,true), 1);
        assert.equal(data.getUint16(2,true), 2); assert.equal(data.getUint32(4,true), 22050);
        assert.equal(data.getUint32(8,true), 22050 * bits / 4); assert.equal(data.getUint16(12,true), bits / 4);
        assert.equal(data.getUint16(14,true), bits); assert.equal(data.getUint16(16,true), 0);
      } else if (offset === 0x30) assert.deepEqual(args, [0,0,1]);
      return 0;
    },
  });
  return { calls, liveEvents, device, primary };
}
for (const flags of [0,8]) test(`initialize actual event/device sequence and ${flags ? 16 : 8}-bit wave format`, () => {
  const f = fixture(), m = f.construct(), b = initializationBackend(f, flags), window = {};
  assert.equal(f.api.initialize(m, window, 2), true);
  assert.equal(m.flag68, 1); assert.equal(m.field6a, flags ? 16 : 8);
  assert.equal(b.liveEvents.length, 65); assert.equal(m.field198[63], b.liveEvents[63]);
  assert.equal(m.field88, b.liveEvents[64]);
  assert.deepEqual(b.calls, ['critical','coInitialize','createDevice',0x28,0x10,0x10,0x18,0xc,0x38,0x30]);
  assert.deepEqual(f.heap.stackDiagnostics(), { frames: 0, bytes: 0 });
});
test('event allocation failure retains published partial handles without inferred cleanup', () => {
  const f = fixture(), m = f.construct(), b = initializationBackend(f);
  f.world.createEvent = () => b.liveEvents.length === 3 ? null : (b.liveEvents.push({}), b.liveEvents.at(-1));
  assert.equal(f.api.initialize(m, {}, 2), false); assert.equal(m.flag68, 0);
  assert.equal(m.field198[2], b.liveEvents[2]); assert.equal(m.field198[3], null);
  assert.equal(m.field88, null); assert.deepEqual(b.calls, ['critical']);
  assert.deepEqual(f.events, []);
});
test('existing device skips COM and caps work while still allocating65 events', () => {
  const f = fixture(), m = f.construct(), b = initializationBackend(f);
  f.g.field6620b0 = b.device; m.field6a = 77;
  assert.equal(f.api.initialize(m, {}, 2), true);
  assert.deepEqual(b.calls, []); assert.equal(b.liveEvents.length, 65); assert.equal(m.field6a, 77);
});
test('GetCaps diagnostic failure returns false and preserves device/events while ending scratch lifetime', () => {
  const f = fixture(), m = f.construct(), b = initializationBackend(f), invoke = f.world.invokeNativeSoundBuffer;
  let caps = 0;
  f.world.invokeNativeSoundBuffer = (receiver, table, offset, ...args) => offset === 0x10 && ++caps === 2 ? 1 : invoke(receiver, table, offset, ...args);
  assert.equal(f.api.initialize(m, {}, 2), false);
  assert.equal(m.flag68, 0); assert.equal(f.g.field6620b0, b.device); assert.equal(b.liveEvents.length, 65);
  assert.equal(m.field6a, 0); assert.deepEqual(f.heap.stackDiagnostics(), { frames: 0, bytes: 0 });
  assert.deepEqual(f.events, []);
});
test('host faults and ErrorType are not caught as Exceptf and preserve prior active byte', () => {
  for (const error of [new Error('platform failure'), Object.assign(new Error('native integer'), { nativeCode: 7 })]) {
    const f = fixture(), m = f.construct(); initializationBackend(f); m.flag68 = 0x7e;
    f.world.coInitialize = () => { throw error; };
    assert.throws(() => f.api.initialize(m, {}, 2), cause => cause === error);
    assert.equal(m.flag68, 0x7e); assert.notEqual(m.field88, null);
  }
});
test('buffer pool projects interior DirectSound members within full static record backing', () => {
  const heap = createNativeRuntimeMemory({ allocateBytes: size => new Uint8Array(size) });
  const raw = heap.registerStaticStorage(new Uint8Array(80 * 0x15c).fill(0xa5));
  const pool = createNativeSoundBufferPool(raw), owner = {}, sound = {};
  pool[0].field0 = sound; pool[79].field28 = owner; pool[79].flag30 = 1;
  assert.equal(heap.readPointer(raw, 0x128), sound);
  assert.equal(heap.readPointer(raw, 79 * 0x15c + 0x150), owner);
  assert.equal(raw.at(-4), 1); assert.equal(raw.at(-3), 0xa5);
  assert.equal(pool[0].backing.length, 0x34); assert.equal(pool[79].backing.byteOffset + 0x34, raw.byteOffset + raw.length);
  assert.ok(raw.subarray(0, 0x128).every(value => value === 0xa5));
  assert.throws(() => pool[79].field34, /allocated field34 backing/);
});
test('each HRESULT failure keeps its native device, format and primary-buffer publication prefix', () => {
  for (const stage of ['coInitialize', 'coCreateInstance', 0x28, 'caps', 0x18, 0xc, 0x38, 0x30]) {
    const f = fixture(), m = f.construct(), b = initializationBackend(f), invoke = f.world.invokeNativeSoundBuffer;
    if (stage === 'coInitialize') f.world.coInitialize = () => 0x80004005;
    else if (stage === 'coCreateInstance') f.world.coCreateInstance = (_c,_o,_x,_i,out) => { out.value = b.device; return 1; };
    else f.world.invokeNativeSoundBuffer = (receiver, table, offset, ...args) => {
      if (offset === (stage === 'caps' ? 0x10 : stage)) {
        if (offset === 0xc) args[1].value = b.primary;
        return 1;
      }
      return invoke(receiver, table, offset, ...args);
    };
    assert.equal(f.api.initialize(m, {}, 2), false, String(stage));
    assert.equal(m.flag68, 0); assert.equal(b.liveEvents.length, 65);
    assert.equal(f.g.field6620b0, stage === 'coInitialize' ? null : b.device);
    assert.equal(f.g.field662058, [0xc,0x38,0x30].includes(stage) ? b.primary : null);
    assert.equal(m.field6a, [0xc,0x38,0x30].includes(stage) ? 16 : 0);
    assert.deepEqual(f.events, [], 'initializer never closes the partial handles');
    assert.deepEqual(f.heap.stackDiagnostics(), { frames: 0, bytes: 0 });
  }
});
test('missing diagnostic scratch is a host boundary after device publication, not disabled-success', () => {
  const f = fixture(), m = f.construct(), b = initializationBackend(f); m.flag68 = 0x7f;
  delete f.world.getNativeSoundMixerCapsScratch;
  assert.throws(() => f.api.initialize(m, {}, 2), /getNativeSoundMixerCapsScratch/);
  assert.equal(m.flag68, 0x7f); assert.equal(f.g.field6620b0, b.device);
  assert.equal(b.liveEvents.length, 65); assert.deepEqual(f.events, []);
});

test('stop compares retained mixer addresses without dereferencing a freed previous mixer',()=>{const f=fixture(),old=f.construct(),live=f.construct();f.pool[0].field28=old;f.pool[0].flag30=1;f.g.field65b390=1;f.world.freeNativePetConstruction(old);assert.throws(()=>f.pool[0].field28,/freed/);f.api.stop(live);assert.equal(f.pool[0].flag30,1);assert.ok(!f.events.some(e=>e[0]==='com'));});
