import test from 'node:test';
import assert from 'node:assert/strict';
import { createNativeRuntimeMemory } from '../../web/shared/native-runtime-memory.js';
import { createNativeDownloadAreaConstruction } from '../../web/petz/native-download-area-construction.js';
import { createNativeDownloadAreaInitialization } from '../../web/petz/native-download-area-initialization.js';

function fixture() {
  const heap = createNativeRuntimeMemory({ allocateBytes: n => new Uint8Array(n).fill(0xa5) });
  const events = [], module = {}, rect = { field0: 0, field4: 0, field8: 0, fieldc: 0 };
  const world = { ...heap.hostServices, getNativeAreaConstructionScratch: () => new Uint8Array(0x34),
    getScriptCallbackGlobals: () => ({ field4fc: 3 }), global663324: [module], global66a0c8: rect };
  const area = createNativeDownloadAreaConstruction(world).construct(world.allocateNativePetConstruction(0xc78));
  const scratch = heap.registerStackStorage(new Uint8Array(0x20c).fill(0xcc));
  const path = bytes => String.fromCharCode(...bytes.subarray(0, bytes.indexOf(0)));
  Object.assign(world, {
    getNativeDownloadAreaInitializationScratch: (owner, size) => { assert.equal(owner, area); assert.equal(size, 0x20c); return scratch; },
    loadNativeDownloadAreaString: (owner, id, bytes, size) => { assert.equal(owner, module); assert.equal(id, 1002); assert.equal(size, 256); bytes.set([65,100,112,116,0]); return 4; },
    loadNativeDownloadAreaSounds: (owner, bytes) => { assert.equal(owner.execution, area.fieldae8); events.push(path(bytes)); },
    loadNativeDownloadAreaBanner: (owner, member, table, bytes, output) => { assert.equal(owner, area); assert.equal(member, area.fieldc18); events.push(path(bytes)); assert.equal(output.field4, 0); },
    constructNativeDownloadAreaSurfaceMap: (raw, bytes, library) => { assert.equal(library, null); events.push(path(bytes)); assert.deepEqual([...raw], new Array(32).fill(0)); return raw; },
    invokeNativeDownloadAreaVirtual: (owner, table, slot, ...args) => { events.push(slot); if (slot === 0x4c) { assert.equal(args[0].field0, 0x7fffffff); args[0].field0 = 640; args[1].field0 = 480; } },
    registerNativeDownloadArea: owner => { assert.equal(owner, area); events.push('register'); },
    initializeNativeDownloadAreaHost: owner => { assert.equal(owner, area); events.push('host'); }
  });
  return { heap, world, area, events, rect, api: createNativeDownloadAreaInitialization(world) };
}

test('initialization releases its automatic buffer on success/native failure and preserves supplied frames',()=>{for(const outcome of ['ok','native','host']){const f=fixture(),before=f.heap.stackDiagnostics().frames,error=Object.assign(Error(outcome),outcome==='native'?{nativeCode:4}:{});f.world.getNativeDownloadAreaInitializationScratch=()=>new Uint8Array(0x20c).fill(0xcc);if(outcome!=='ok')f.world.loadNativeDownloadAreaSounds=()=>{throw error;};if(outcome==='ok')f.api.initialize(f.area);else assert.throws(()=>f.api.initialize(f.area),e=>e===error);assert.equal(f.heap.stackDiagnostics().frames,before+(outcome==='host'?1:0));}const f=fixture(),before=f.heap.stackDiagnostics().frames;f.api.initialize(f.area);assert.equal(f.heap.stackDiagnostics().frames,before);});

test('DownloadArea loads named resources then publishes map, rectangle, membership and live virtual callbacks in native order', () => {
  const f = fixture(); f.api.initialize(f.area);
  assert.deepEqual(f.events, ['\\Art\\Sprites\\Area\\Adpt\\Sounds_Area_Adpt.txt', '\\Art\\Sprites\\Area\\Adpt\\BEvent_Adpt.txt', '\\Art\\Sprites\\Area\\Adpt\\Adpt.srf', 0x4c, 0x34, 'register', 'host', 0xf4, 0xc]);
  assert.deepEqual(f.rect, { field0: 0, field4: 0, field8: 640, fieldc: 480 });
  assert.equal(f.heap.bytes(f.area.fieldc28).length, 32);
});

test('existing global rectangle skips dimension callbacks and each trailing virtual reloads its table', () => {
  const f = fixture(), changed = {}; f.rect.field8 = 10; f.rect.fieldc = 20;
  f.world.invokeNativeDownloadAreaVirtual = (owner, table, slot) => { f.events.push(slot); if (slot === 0xf4) owner.field0 = changed; else assert.equal(table, changed); };
  f.api.initialize(f.area); assert.deepEqual(f.events.slice(3), ['register', 'host', 0xf4, 0xc]);
});

test('SurfaceMap native exception frees only its unconstructed allocation and never publishes it', () => {
  const f = fixture(), before = f.heap.diagnostics().heapAllocations;
  const error = Object.assign(new Error('native load error'), { nativeCode: 9 });
  f.world.constructNativeDownloadAreaSurfaceMap = () => { throw error; };
  assert.throws(() => f.api.initialize(f.area), e => e === error);
  assert.equal(f.area.fieldc28, null); assert.equal(f.heap.diagnostics().heapAllocations, before);
  assert.equal(f.events.length, 2);
});
