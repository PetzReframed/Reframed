import test from "node:test";
import assert from "node:assert/strict";
import { createNativeTextureDrawing } from "../../web/petz/native-texture-drawing.js";
import { createNativeTextureStorage, NATIVE_TEXTURE_VTABLE } from "../../web/petz/native-texture-ownership.js";
import { createNativeRawMemory } from "../../web/petz/native-raw-memory.js";

const rect = (left, top, right, bottom) => ({ field0: left, field4: top, field8: right, fieldc: bottom });
function fixture(width = 6, height = 4, stride = 8) {
  const events = [], bytes = new Uint8Array(stride * height).fill(0xee);
  const world = {
    getShlGlobals: () => null,
    globalLock(handle) { events.push("lock"); return handle.bytes; },
    globalUnlock() { events.push("unlock"); },
  };
  const surface = createNativeTextureStorage(new Uint8Array(0x144));
  Object.assign(surface, { field0: NATIVE_TEXTURE_VTABLE, field8: 0, fieldc: width,
    field10: height, field14: stride, field138: 0, field13c: -1, field140: -1 });
  const memory = createNativeRawMemory(world).construct({}, null);
  memory.field18 = { bytes }; memory.field8 = bytes.length;
  surface.field134 = { field134: memory };
  const dib = { field20: 1, field8: 8, field0: 2, field4: 3, fieldc: Uint8Array.of(1,2,3,4,5,6) };
  const bitmap = { fieldc: 2, field11c: dib };
  return { world, surface, memory, bytes, events, dib, bitmap, api: createNativeTextureDrawing(world) };
}

test("known texture rectangle, zero origin and stride use native live storage", () => {
  const f = fixture();
  const out = {};
  assert.equal(f.api.rectangle(f.surface, out), out);
  assert.deepEqual(out, rect(0, 0, 6, 4));
  assert.deepEqual(f.api.origin(f.surface, {}), { field0: 0, field4: 0 });
  f.surface.field14 = 12; assert.equal(f.api.stride(f.surface), 12);
});

test("indexed blitter copies bottom-up into destination and intentionally retains the pixel lock", () => {
  const f = fixture();
  assert.equal(f.api.blitIndexed(f.dib, f.surface, rect(1, 0, 4, 2), null), true);
  assert.deepEqual([...f.bytes.subarray(25, 28)], [1,2,3]);
  assert.deepEqual([...f.bytes.subarray(17, 20)], [4,5,6]);
  assert.equal(f.bytes[24], 0xee); assert.equal(f.bytes[28], 0xee);
  assert.equal(f.memory.fieldc, 1); assert.deepEqual(f.events, ["lock"]);
});

test("indexed fast path copies the entire DIB row even when the supplied rectangle is narrower", () => {
  const f = fixture();
  f.api.blitIndexed(f.dib, f.surface, rect(1, 0, 2, 2), null);
  assert.deepEqual([...f.bytes.subarray(25, 28)], [1,2,3]);
  assert.deepEqual([...f.bytes.subarray(17, 20)], [4,5,6]);
});

test("source point shifts destination placement, not the source pixel pointer", () => {
  const f = fixture();
  f.api.blitIndexed(f.dib, f.surface, rect(2, 1, 5, 3), { field0: 1, field4: 1 });
  assert.deepEqual([...f.bytes.subarray(25, 28)], [1,2,3]);
  assert.deepEqual([...f.bytes.subarray(17, 20)], [4,5,6]);
});

test("row count uses unsigned minimum and leaves uncopied rows intact", () => {
  const f = fixture();
  f.api.blitIndexed(f.dib, f.surface, rect(0, 0, 3, 1), null);
  assert.deepEqual([...f.bytes.subarray(24, 27)], [1,2,3]);
  assert.deepEqual([...f.bytes.subarray(16, 19)], [0xee,0xee,0xee]);
});

test("ready flag and indexed format reject early without touching destination", () => {
  const f = fixture(); f.dib.field20 = 0;
  assert.equal(f.api.blitIndexed(f.dib, null, null, null), false);
  f.dib.field20 = 1; f.dib.field8 = 32;
  assert.equal(f.api.blitIndexed(f.dib, null, null, null), false);
  assert.deepEqual(f.events, []);
});

test("zero rows still acquire pixels but never dereference source or destination data", () => {
  const f = fixture(); f.dib.field0 = 0; f.dib.fieldc = null;
  f.world.lockNativeTexturePixels = () => null;
  assert.equal(f.api.blitIndexed(f.dib, f.surface, rect(0, 0, 3, 2), null), true);
});

test("copy is forward DWORDs then tail bytes, preserving aliasing instead of memmove", () => {
  const f = fixture(8, 1, 8);
  f.bytes.set([1,2,3,4,5,6,7,8]);
  Object.assign(f.dib, { field4: 5, field0: 1, fieldc: f.bytes });
  f.api.blitIndexed(f.dib, f.surface, rect(1, 0, 6, 1), null);
  assert.deepEqual([...f.bytes], [1,1,2,3,4,4,7,8]);
});

test("pixel lock callback can change live row advance without changing captured copy width or source", () => {
  const f = fixture();
  f.world.lockNativeTexturePixels = () => {
    f.dib.field4 = 2; f.dib.fieldc = new Uint8Array(20).fill(99); return f.bytes;
  };
  f.api.blitIndexed(f.dib, f.surface, rect(0, 0, 3, 2), null);
  assert.deepEqual([...f.bytes.subarray(24, 27)], [1,2,3]);
  assert.deepEqual([...f.bytes.subarray(16, 19)], [3,4,5]);
});

test("truncated destination fails after completed writes and does not silently clip or unlock", () => {
  const f = fixture(2, 1, 2); f.dib.field0 = 1;
  assert.throws(() => f.api.blitIndexed(f.dib, f.surface, rect(0, 0, 2, 1), null), /in-bounds pixel/);
  assert.deepEqual([...f.bytes], [1,2]);
  assert.equal(f.memory.fieldc, 1); assert.deepEqual(f.events, ["lock"]);
});

function observeIndexedRowViews(f,draw){
 const original=Uint8Array.prototype.subarray,buffers=new Set([f.bytes.buffer,f.dib.fieldc.buffer]);let views=0;
 Uint8Array.prototype.subarray=function(...args){if(buffers.has(this.buffer))views++;return original.apply(this,args);};
 try{draw();return views;}finally{Uint8Array.prototype.subarray=original;}
}
for(const width of [3,48,49,64])test(`indexed row allocations: two ${width}-byte rows preserve pixels with fewer temporary views`,{concurrency:false},()=>{
 const stride=width+4,f=fixture(width,2,stride),storage=new Uint8Array(stride*2+11).fill(0xa5),sourceStorage=new Uint8Array(width*2+13).fill(0x7e);
 const destination=new Uint8Array(storage.buffer,5,stride*2),source=new Uint8Array(sourceStorage.buffer,7,width*2);destination.fill(0xee);
 for(let i=0;i<source.length;i++)source[i]=(i*7+3)&255;
 f.bytes=destination;f.memory.field18.bytes=destination;Object.assign(f.dib,{field4:width,field0:2,fieldc:source});
 const expected=storage.slice();expected.set(source.subarray(0,width),5+stride);expected.set(source.subarray(width),5);
 const views=observeIndexedRowViews(f,()=>assert.equal(f.api.blitIndexed(f.dib,f.surface,rect(0,0,width,2),null),true));
 assert.deepEqual(storage,expected);assert.equal(f.memory.fieldc,1);assert.deepEqual(f.events,['lock']);
 assert.equal(views,width<=48?0:2,'old row copy creates destination tail, source tail, and source-copy subview for each row');
});
test('indexed row allocations: same-buffer disjoint rows keep exact bytes without tail views',{concurrency:false},()=>{
 const f=fixture(3,2,8),storage=Uint8Array.from({length:32},(_,i)=>i+1),source=new Uint8Array(storage.buffer,0,6),destination=new Uint8Array(storage.buffer,12,16),expected=storage.slice();
 f.bytes=destination;f.memory.field18.bytes=destination;f.dib.fieldc=source;
 expected.set([1,2,3],20);expected.set([4,5,6],12);
 const views=observeIndexedRowViews(f,()=>f.api.blitIndexed(f.dib,f.surface,rect(0,0,3,2),null));
 assert.deepEqual(storage,expected);assert.equal(views,0);assert.equal(f.memory.fieldc,1);
});
test('indexed row allocations: overlapping rows preserve forward DWORD and tail order in both directions',()=>{
 for(const [target,sourceOffset,expected]of [[1,0,[1,1,2,3,4,4,7,8]],[0,1,[2,3,4,5,6,6,7,8]]]){
  const f=fixture(8,1,8);f.bytes.set([1,2,3,4,5,6,7,8]);Object.assign(f.dib,{field4:5,field0:1,fieldc:f.bytes.subarray(sourceOffset)});
  f.api.blitIndexed(f.dib,f.surface,rect(target,0,target+5,1),null);assert.deepEqual([...f.bytes],expected);assert.equal(f.memory.fieldc,1);assert.deepEqual(f.events,['lock']);
 }
});
test('indexed row allocations: truncated source and destination retain exact partial writes and failure',()=>{
 for(const [width,sourceLength,destinationLength,written]of [[4,3,8,0],[6,5,8,5],[4,4,3,3],[6,6,5,5]]){
  const f=fixture(8,1,destinationLength),source=Uint8Array.from({length:sourceLength},(_,i)=>i+1);Object.assign(f.dib,{field4:width,field0:1,fieldc:source});
  assert.throws(()=>f.api.blitIndexed(f.dib,f.surface,rect(0,0,width,1),null),{message:'Native texture images requires in-bounds pixel access.'});
  assert.deepEqual([...f.bytes],Array.from({length:destinationLength},(_,i)=>i<written?i+1:0xee));assert.equal(f.memory.fieldc,1);assert.deepEqual(f.events,['lock']);
 }
});
test('indexed row allocations: custom view callbacks retain the original path and live row advance',()=>{
 const f=fixture();let tails=0;const source=f.dib.fieldc;
 source.subarray=function(...args){tails++;f.dib.field4=2;return Uint8Array.prototype.subarray.apply(this,args);};
 f.bytes.set=()=>assert.fail('the old path copies into a tail view, not the customized destination');
 f.api.blitIndexed(f.dib,f.surface,rect(0,0,3,2),null);
 assert.equal(tails,2);assert.deepEqual([...f.bytes.subarray(24,27)],[1,2,3]);assert.deepEqual([...f.bytes.subarray(16,19)],[3,4,5]);assert.equal(f.memory.fieldc,1);
});
test('indexed row allocations: shared backing keeps the original copy path',{concurrency:false},()=>{
 const f=fixture(),source=new Uint8Array(new SharedArrayBuffer(6));source.set([1,2,3,4,5,6]);f.dib.fieldc=source;
 const views=observeIndexedRowViews(f,()=>f.api.blitIndexed(f.dib,f.surface,rect(0,0,3,2),null));
 assert.equal(views,6,'shared storage still makes the original three views per row');assert.deepEqual([...f.bytes.subarray(24,27)],[1,2,3]);assert.deepEqual([...f.bytes.subarray(16,19)],[4,5,6]);assert.equal(f.memory.fieldc,1);
});
for(const kind of ['constructor','subclass'])test(`indexed row allocations: custom ${kind} keeps its original view callbacks`,()=>{
 const f=fixture();let calls=0;
 if(kind==='constructor')Object.defineProperty(f.dib.fieldc,'constructor',{get(){calls++;return Uint8Array;}});
 else{class CustomBytes extends Uint8Array{subarray(...args){calls++;return super.subarray(...args);}}f.dib.fieldc=new CustomBytes(f.dib.fieldc);}
 f.api.blitIndexed(f.dib,f.surface,rect(0,0,3,2),null);
 assert.equal(calls,kind==='constructor'?2:4);assert.deepEqual([...f.bytes.subarray(24,27)],[1,2,3]);assert.deepEqual([...f.bytes.subarray(16,19)],[4,5,6]);
});
test('indexed row allocations: live row advance may customize the next row source',()=>{
 const f=fixture(),source=f.dib.fieldc;let widthReads=0,tails=0;
 Object.defineProperty(f.dib,'field4',{get(){if(++widthReads===2)source.subarray=function(...args){tails++;return Uint8Array.prototype.subarray.apply(this,args);};return 3;}});
 f.api.blitIndexed(f.dib,f.surface,rect(0,0,3,2),null);
 assert.equal(widthReads,3);assert.equal(tails,1,'the second row takes the newly customized view path');assert.deepEqual([...f.bytes.subarray(24,27)],[1,2,3]);assert.deepEqual([...f.bytes.subarray(16,19)],[4,5,6]);
});
test('indexed row allocations: a shadowed buffer getter is not read by the new guard',()=>{
 const f=fixture();Object.defineProperty(f.dib.fieldc,'buffer',{get(){assert.fail('native subarray reads its internal backing, not this property');}});
 f.api.blitIndexed(f.dib,f.surface,rect(0,0,3,2),null);
 assert.deepEqual([...f.bytes.subarray(24,27)],[1,2,3]);assert.deepEqual([...f.bytes.subarray(16,19)],[4,5,6]);
});

test("indexed default draw writes pixels without any drawing service", () => {
  const f = fixture();
  assert.equal(f.api.draw(f.bitmap, 0, f.surface, rect(1, 0, 4, 2), null, -1), undefined);
  assert.deepEqual([...f.bytes.subarray(25, 28)], [1,2,3]);
  assert.equal(f.memory.fieldc, 1);
});

for (const [name, requested, clip, origin, expected, point] of [
  ["negative placement", [-2,-1,4,3], null, [0,0], [0,0,2,2], [2,1]],
  ["explicit clip", [0,0,4,3], [1,1,3,2], [0,0], [1,1,3,2], [1,1]],
  ["negative origin", [0,0,4,3], null, [-1,-2], [1,2,4,3], [1,2]],
  ["positive origin", [0,0,4,3], null, [2,1], [0,0,2,3], [0,0]],
  ["source extent cap", [1,1,9,9], null, [0,0], [1,1,4,4], [0,0]],
]) {
  test(`bitmap clip: ${name}`, () => {
    const f = fixture(4, 4, 4);
    Object.assign(f.dib, { field4: 4, field0: 3, field8: 32 });
    f.world.getNativeTextureOrigin = (_surface, out) => Object.assign(out, { field0: origin[0], field4: origin[1] });
    let calls = 0;
    f.world.blitNativeBitmapDib = (dib, surface, area, sourcePoint) => {
      assert.equal(dib, f.dib); assert.equal(surface, f.surface);
      assert.deepEqual(area, rect(...expected));
      assert.deepEqual(sourcePoint, { field0: point[0], field4: point[1] }); calls++;
    };
    const input = rect(...requested);
    f.api.draw(f.bitmap, 0, f.surface, input, clip && rect(...clip), -1);
    assert.equal(calls, 1); assert.deepEqual(input, rect(...requested));
  });
}

test("disjoint clipping rejects before invoking any destination surface virtual", () => {
  const f = fixture();
  f.world.getNativeTextureOrigin = () => assert.fail("surface should not be read");
  f.api.draw(f.bitmap, 0, f.surface, rect(0,0,3,2), rect(4,4,6,6), -1);
  assert.deepEqual(f.events, []);
});

test("offscreen and zero-size bitmaps do not acquire pixel locks", () => {
  const f = fixture();
  f.api.draw(f.bitmap, 0, f.surface, rect(6,0,9,2), null, -1);
  f.api.draw(f.bitmap, 0, f.surface, rect(0,4,3,6), null, -1);
  f.dib.field4 = 0;
  f.api.draw(f.bitmap, 0, null, rect(0,0,1,1), null, -1);
  assert.deepEqual(f.events, []);
});

test("equal clip values or the same rectangle retain zero source offset", () => {
  const f = fixture(); f.dib.field8 = 32;
  const input = rect(1,1,4,3);
  f.world.blitNativeBitmapDib = (_dib, _surface, area, point) => {
    assert.deepEqual(area, input); assert.deepEqual(point, { field0: 0, field4: 0 });
  };
  f.api.draw(f.bitmap, 0, f.surface, input, input, -1);
  f.api.draw(f.bitmap, 0, f.surface, input, { ...input }, -1);
});

test("truncated nonindexed pixels, unknown surfaces and sprite modes fail explicitly", () => {
  const f = fixture(); f.dib.field8 = 32;
  assert.throws(() => f.api.draw(f.bitmap, 0, f.surface, rect(0,0,3,2), null, -1), /in-bounds pixel/);
  f.dib.field8 = 8; f.surface.field0 = {};
  assert.throws(() => f.api.blitIndexed(f.dib, f.surface, rect(0,0,3,2), null), /getNativeTextureOrigin/);
  f.bitmap.fieldc = 1;
  assert.throws(() => f.api.draw(f.bitmap, 0, f.surface, rect(0,0,3,2), null, -1), /live record/);
});

test("reentrant mode change dispatches the sprite tail with already-clipped coordinates", () => {
  const f = fixture(); let called = false;
  f.world.getNativeTextureOrigin = (_surface, output) => {
    f.bitmap.fieldc = 1; return Object.assign(output, { field0: 0, field4: 0 });
  };
  f.world.drawNativeBitmapSpriteClipped = (bitmap, frame, surface, area, point) => {
    assert.equal(bitmap, f.bitmap); assert.equal(surface, f.surface); assert.equal(frame, 7);
    assert.deepEqual(area, rect(0,0,3,2)); assert.deepEqual(point, { field0: 0, field4: 0 }); called = true;
  };
  f.api.draw(f.bitmap, 7, f.surface, rect(0,0,3,2), null, -1);
  assert.equal(called, true);
});

test("asynchronous surface services fail after synchronous effects, without pixel cleanup", () => {
  const f = fixture();
  f.world.lockNativeTexturePixels = () => { f.events.push("effect"); return Promise.resolve(f.bytes); };
  assert.throws(() => f.api.blitIndexed(f.dib, f.surface, rect(0,0,3,2), null), /synchronous lockNativeTexturePixels/);
  assert.deepEqual(f.events, ["effect"]);
});
