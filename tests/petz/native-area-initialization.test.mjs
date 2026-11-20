import test from 'node:test';
import assert from 'node:assert/strict';
import { createNativeRuntimeMemory } from '../../web/shared/native-runtime-memory.js';
import { createNativeHeapRecordViews } from '../../web/petz/native-actor-storage.js';
import { createNativeAreaConstruction } from '../../web/petz/native-area-construction.js';
import { createNativeAreaInitialization } from '../../web/petz/native-area-initialization.js';

function fixture() {
  const heap = createNativeRuntimeMemory({ allocateBytes: n => new Uint8Array(n) }), calls = [];
  const host = { field4fc: 0, field29c: 0, field2a0: 0, field2a4: 1600, field2a8: 1200 };
  const world = { ...heap.hostServices, getScriptCallbackGlobals: () => host,
    getNativeAreaConstructionScratch: () => new Uint8Array(0x34),
    getNativeAreaSystemMetric: index => { calls.push(index); return ({32:8,33:8,15:20,4:24})[index]; },
    getNativeAreaInitializationScratch: () => heap.registerStackStorage(new Uint8Array(28).fill(0xa5)),
    loadNativeAreaSavedRectangle: (...args) => { calls.push(args.slice(1)); return 0; } };
  const area = createNativeAreaConstruction(world).construct(world.allocateNativePetConstruction(0xaf4), 1);
  const rect = createNativeHeapRecordViews(heap, heap.registerStaticStorage(new Uint8Array(20))).record(0,20);
  return { heap, world, host, area, rect, calls, api: createNativeAreaInitialization(world) };
}

test('rectangle automatic lifetime covers early return and native failure while caller-owned storage survives',()=>{for(const outcome of ['ok','native','host']){const f=fixture(),error=Object.assign(Error(outcome),outcome==='native'?{nativeCode:2}:{});f.world.getNativeAreaInitializationScratch=()=>new Uint8Array(28).fill(0xa5);if(outcome!=='ok')f.world.loadNativeAreaSavedRectangle=()=>{throw error;};if(outcome==='ok')assert.equal(f.api.rectangle(f.area,'AreaRect',f.rect),f.rect);else assert.throws(()=>f.api.rectangle(f.area,'AreaRect',f.rect),e=>e===error);assert.equal(f.heap.stackDiagnostics().frames,outcome==='host'?1:0);}const f=fixture();f.api.rectangle(f.area,'AreaRect',f.rect);assert.equal(f.heap.stackDiagnostics().frames,1);});

test('maximum dimensions preserve metric order and reload shell after width publication', () => {
  const f = fixture(), width = {field0:2147483647}, height = {field0:2147483647};
  f.world.getNativeAreaSystemMetric = index => { f.calls.push(index); if(index === 32) f.host.field2a8 = 600; return 8; };
  f.api.maximum(f.area,width,height);
  assert.equal(width.field0,1040); assert.equal(height.field0,600); assert.deepEqual(f.calls,[32,33,15,4]);
});

test('missing saved rectangle centers original size and clears only the two native flags', () => {
  const f = fixture(); Object.assign(f.rect,{field0:0,field4:0,field8:640,fieldc:480,flag10:3,flag11:4,flag12:5});
  assert.equal(f.api.rectangle(f.area,'AreaRect',f.rect),f.rect);
  assert.deepEqual([f.rect.field0,f.rect.field4,f.rect.field8,f.rect.fieldc],[480,360,1120,840]);
  assert.deepEqual([f.rect.flag10,f.rect.flag11,f.rect.flag12],[0,0,5]);
  assert.deepEqual(f.calls.at(-1),['AreaRect',f.rect,20,3,0]);
});

test('loaded rectangle clamps min/max sizes before recentering and preserves flags', () => {
  const f = fixture(); f.world.loadNativeAreaSavedRectangle = () => 1;
  Object.assign(f.rect,{field0:-100,field4:-100,field8:0,fieldc:1900,flag10:7,flag11:8});
  f.api.rectangle(f.area,'AreaRect',f.rect);
  assert.equal(f.rect.field8-f.rect.field0,560); assert.equal(f.rect.fieldc-f.rect.field4,828);
  assert.equal(f.rect.field0,520); assert.equal(f.rect.field4,186);
  assert.equal(f.rect.flag10,7); assert.equal(f.rect.flag11,8);
});

test('captured dimensions dispatch reloads the root after callbacks and registry errors preserve prefix', () => {
  const f=fixture(), changed={}; let step=0;
  f.world.invokeNativeAreaInitializationVirtual=(owner,table,slot,w,h)=>{
    if(step++===0){assert.equal(slot,0x4c);owner.field0=changed;w.field0=10;h.field0=20;}
    else {assert.equal(table,changed);assert.equal(slot,0x48);w.field0=1;h.field0=2;}
  };
  f.world.loadNativeAreaSavedRectangle=()=>{throw new Error('platform unavailable');};
  assert.throws(()=>f.api.rectangle(f.area,'AreaRect',f.rect),/platform unavailable/);
  assert.equal(f.area.field0,changed); assert.equal(step,2);
});

 test('maximum position centers with strict spare-space gate and clamps oversized origin with live reads',()=>{
  const f=fixture(),x={field0:19},y={field0:23};let reads=0;f.world.getScriptCallbackGlobals=()=>{reads++;return f.host;};
  f.api.maximumPosition(f.area,x,y,1024,768);assert.deepEqual([x.field0,y.field0,reads],[288,216,8]);
  reads=0;f.host.field2a4=100;f.host.field2a8=80;f.api.maximumPosition(f.area,x,y,101,81);assert.deepEqual([x.field0,y.field0,reads],[0,0,12]);
  reads=0;x.field0=0;y.field0=0;f.api.maximumPosition(f.area,x,y,99,79);assert.deepEqual([x.field0,y.field0,reads],[0,0,4]);
 });
 test('maximum position captures span before next Shell callback and publishes x before vertical queries',()=>{
  const f=fixture(),x={field0:0},y={field0:0};let n=0;f.world.getScriptCallbackGlobals=()=>{n++;if(n===3){f.host.field2a4=2000;f.host.field29c=10;}if(n===5)assert.equal(x.field0,298);return f.host;};f.api.maximumPosition(f.area,x,y,1024,768);assert.equal(x.field0,298);assert.equal(y.field0,216);
 });
