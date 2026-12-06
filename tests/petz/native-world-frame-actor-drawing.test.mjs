import test from 'node:test';
import assert from 'node:assert/strict';
import { createNativeRuntimeMemory } from '../../web/shared/native-runtime-memory.js';
import { createNativeHeapRecordViews } from '../../web/petz/native-actor-storage.js';
import { createNativeWorldFrameActorDrawing } from '../../web/petz/native-world-frame-actor-drawing.js';
import { createBrowserFrameMotionCapture } from '../../web/petz/browser-frame-motion.js';
import {createNativeWeatherParticles} from '../../web/petz/native-weather-particles.js';
import {createNativeWeatherParticleDrawing} from '../../web/petz/native-weather-particle-drawing.js';
import {registerOutdoorWeatherParticle,fitOutdoorWeatherParticle} from '../../web/petz/native-wide-weather.js';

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

for(const kind of ['rain','snow'])test(`native ${kind} draws across both wings below the classic floor, with a single AfterDraw`,()=>{
  const f=fixture([[-448,0,1472,1080]]),positions=[];
  const actor=createNativeWeatherParticles(f.world).construct(f.world.allocateNativePetConstruction(0x3c84),kind);
  const s=actor.execution;
  Object.assign(s,{field3c64:1024,field3c68:768,field3c24:{fieldc:1,field112:3},flag3c75:1,
    field140:610,field144:990,field148:614,field14c:996});
  f.world.wideRoomActive=()=>true;
  registerOutdoorWeatherParticle(actor,0,1024,768);fitOutdoorWeatherParticle(actor,f.world);
  const draws=createNativeWeatherParticleDrawing(f.world);
  let finishes=0;
  f.world.invokeNativeFramePublicationVirtual=(value,table,slot,...args)=>{
    if(slot===0x50){finishes++;return;}
    return draws.invoke(value,table,slot,...args);
  };
  f.world.drawNativeBitmap=(_film,frame,destination,bounds)=>{
    assert.equal(frame,3);assert.equal(destination,f.destination);positions.push(f.coords(bounds));
  };
  const paint=()=>f.api.draw(null,actor,f.destination,f.region.state);
  paint();
  assert.deepEqual(positions,[[610,990,614,996],[1110,990,1114,996],[-250,990,-246,996]]);
  s.flag3c75=0;paint();
  assert.equal(positions.length,3);assert.equal(finishes,2);
});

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
function captureDrawing(f) {
  const pixels = new Uint8Array(40 * 40 * 3), canvas = {};
  const motion = createBrowserFrameMotionCapture({wasm:null, surface:{
    bitmapForSurface: () => f.destination, bitmapPixels: () => pixels,
    describeBitmap: () => ({bitsPerPixel:24,topDown:true,stride:120,width:40,height:40}),
    bitmapOriginForSurface: () => ({x:0,y:0}),
  }});
  f.world.nativeFrameMotion = motion;
  motion.display(canvas, {source:f.destination,x:0,y:0,sourceX:0,sourceY:0});
  return {motion,pixels,canvas};
}
test('disjoint native dirty region keeps actor motion anchor without copying untouched bitmap rows', () => {
  const f = fixture([[0, 0, 5, 5]]);
  const {motion,pixels,canvas} = captureDrawing(f);
  let copied = 0;
  const typedArray = Object.getPrototypeOf(Uint8Array.prototype), originalSet = typedArray.set;
  try {
    typedArray.set = function(source, ...rest) {
      if (source.buffer === pixels.buffer) copied += source.byteLength;
      return originalSet.call(this, source, ...rest);
    };
    f.draw();
  } finally { typedArray.set = originalSet; }
  assert.deepEqual(f.log, [['finish']]);
  assert.equal(motion.take(canvas), null);
  f.put(f.bounds, [12,10,32,30]);
  f.actor.state.flag13c = 1;
  const virtual = f.world.invokeNativeFramePublicationVirtual;
  f.world.invokeNativeFramePublicationVirtual = (receiver, table, slot, ...args) => {
    if (slot === 0x74) pixels[(12 + 10 * 40) * 3] = 71;
    return virtual(receiver, table, slot, ...args);
  };
  f.draw();
  const [layer] = motion.take(canvas).layers;
  assert.deepEqual([layer.dx,layer.dy,layer.z,layer.color[0],layer.under[0]], [-2,0,1,71,0]);
  assert.equal(copied, 0);
});
test('delegated region pixel writes precede the first intersecting paint and stay in the actor layer', () => {
  const f = fixture([[0,0,5,5]]);
  const {motion,pixels,canvas} = captureDrawing(f);
  f.draw();
  motion.take(canvas);
  f.put(f.bounds,[12,10,32,30]);
  const delegate = {field0:{}}, clip = f.alloc(16).state;
  f.put(clip,[12,10,15,12]);
  f.region.state.field2c=delegate;
  const virtual=f.world.invokeNativeFramePublicationVirtual, at=(12+10*40)*3;
  let counts=0;
  f.world.invokeNativeFramePublicationVirtual=(receiver,table,slot,...args)=>{
    if(receiver===delegate) {
      if(slot===8) { pixels[at]=61; return counts++===0?1:0; }
      assert.equal(slot,0x10);
      pixels[at+1]=62;
      return clip;
    }
    if(slot===0x74)pixels[at+2]=63;
    return virtual(receiver,table,slot,...args);
  };
  f.draw();
  const [layer]=motion.take(canvas).layers;
  assert.deepEqual([...layer.under.subarray(0,3)],[0,0,0]);
  assert.deepEqual([...layer.color.subarray(0,3)],[61,62,63]);
  assert.deepEqual([layer.mask[0],layer.z,layer.dx],[1,1,-2]);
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

test('wing-only damage reaches the wide fridge at its existing scene slot',()=>{
  const f=fixture([[-20,6,-18,9]]);
  f.put(f.bounds,[0,0,236,366]);
  f.world.wideKitchenDoorFor=actor=>actor===f.actor.raw?{left:25}:null;
  const painted=[];
  f.world.invokeNativeFramePublicationVirtual=(_actor,_table,slot,...args)=>{
    if(slot===0x74)painted.push([f.coords(args[0]),f.coords(args[1])]);
  };
  f.draw();
  assert.deepEqual(painted,[[[-20,6,-18,9],[-25,0,236,366]]]);
  assert.deepEqual(f.coords(f.bounds),[0,0,236,366]);
  f.world.wideKitchenDoorFor=()=>null;
  f.draw();assert.equal(painted.length,1);
});

test('the restored fridge repaints only the 14 wing columns its own door reaches',()=>{
  const f=fixture([[-20,6,-18,9],[-12,6,-10,9]]);
  f.put(f.bounds,[0,0,222,397]);
  f.world.wideKitchenDoorFor=actor=>actor===f.actor.raw?{left:14}:null;
  const painted=[];
  f.world.invokeNativeFramePublicationVirtual=(_actor,_table,slot,...args)=>{
    if(slot===0x74)painted.push([f.coords(args[0]),f.coords(args[1])]);
  };
  f.draw();
  assert.deepEqual(painted,[[[-12,6,-10,9],[-14,0,222,397]]]);
  assert.deepEqual(f.coords(f.bounds),[0,0,222,397]);
});
