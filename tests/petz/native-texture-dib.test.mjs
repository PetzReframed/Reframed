import test from "node:test";
import assert from "node:assert/strict";
import { createNativeTextureDib, nativeDibPaletteSize } from "../../web/petz/native-texture-dib.js";
import { createNativeTextureBitmap, createNativeTextureBitmapStorage } from "../../web/petz/native-texture-bitmap.js";

function fixture() {
  const events = [], dib = { field0: 91, field4: 92, field8: 93, fieldc: null };
  const world = {
    allocateNativePetConstruction(size) {
      assert.equal(this, world);
      const bytes = new Uint8Array(size).fill(0xcc);
      events.push(["allocate", size, bytes]); return bytes;
    },
    freeNativePetConstruction(value) { assert.equal(this, world); events.push(["free", value]); },
  };
  return { events, dib, world, api: createNativeTextureDib(world) };
}
function bmp(bits, width, height, rows, used = 0) {
  const paletteSize = bits === 8 ? (used || 256) * 4 : 0;
  const stride = Math.ceil((bits * width >>> 3) / 4) * 4;
  const bytes = new Uint8Array(54 + paletteSize + stride * Math.abs(height)).fill(0xee);
  const view = new DataView(bytes.buffer);
  view.setUint16(0, 0x4d42, true); view.setUint32(10, 0x76543210, true);
  view.setUint32(14, 40, true); view.setInt32(18, width, true); view.setInt32(22, height, true);
  view.setUint16(26, 37, true); view.setUint16(28, bits, true);
  view.setUint32(30, 999, true); view.setUint32(46, used, true);
  for (let i = 0; i < paletteSize / 4; i++) bytes.set([i, (i + 1) & 255, (i + 2) & 255, 77], 54 + i * 4);
  rows.forEach((row, y) => bytes.set(row, 54 + paletteSize + y * stride));
  return bytes;
}
const palette = () => {
  const value = new Uint8Array(1024); value.set([12, 13, 14, 77], 253 * 4); return value;
};

test("null input resets/free pixels but preserves dimensional fields", () => {
  const f = fixture(), old = new Uint8Array(8); f.dib.fieldc = old;
  assert.equal(f.api.load(f.dib, null), false);
  assert.deepEqual(f.events, [["free", old]]);
  assert.deepEqual([f.dib.field0, f.dib.field4, f.dib.field8, f.dib.fieldc], [91, 92, 93, null]);
  for (const field of ["field24", "field14", "field10", "field1c", "field18", "field20", "field21"]) assert.equal(f.dib[field], 0);
});
test("8-bit expands BGR palette, makes only253 transparent, strips padding and flips bottom-up", () => {
  const f = fixture(), input = bmp(8, 3, 2, [[1, 253, 255], [0, 2, 3]]);
  input[0] = 0; input[1] = 0;
  assert.equal(f.api.load(f.dib, input, 0, 0), true);
  assert.deepEqual([...f.dib.fieldc], [0, 1, 2, 255, 2, 3, 4, 255, 3, 4, 5, 255, 1, 2, 3, 255, 253, 254, 255, 0, 255, 0, 1, 255]);
  assert.deepEqual([f.dib.field0, f.dib.field4, f.dib.field8, f.dib.field24, f.dib.field20, f.dib.field21], [2, 3, 32, 8, 1, 0]);
  assert.deepEqual(f.events.map(e => e.slice(0, e[0] === "allocate" ? 2 : 1)), [
    ["allocate", 6], ["allocate", 24], ["free"], ["allocate", 12], ["free"],
  ]);
  assert.equal(f.dib.fieldc, f.events[1][2]);
});
for (const [height, noFlip] of [[2, 1], [-2, 0], [-2, 1]]) {
  test(`source row order retained height=${height} thirdFlag=${noFlip}`, () => {
    const f = fixture();
    f.api.load(f.dib, bmp(8, 1, height, [[1], [2]]), noFlip, 1);
    assert.deepEqual([...f.dib.fieldc], [1, 2, 3, 2, 3, 4]);
    assert.deepEqual(f.events.filter(e => e[0] === "allocate").map(e => e[1]), [2, 6]);
    assert.equal(f.dib.field8, 24);
  });
}
test("biClrUsed controls pixel offset while bfOffBits and palette alpha are ignored", () => {
  const f = fixture();
  f.api.load(f.dib, bmp(8, 2, -1, [[1, 0]], 2), 0, 0);
  assert.deepEqual([...f.dib.fieldc], [1, 2, 3, 255, 0, 1, 2, 255]);
});
test("loader masks computed palette bytes to WORD", () => {
  const f = fixture(), input = bmp(8, 1, -1, [[9]], 1), view = new DataView(input.buffer);
  view.setUint32(46, 16385, true);
  input[58] = 0;
  f.api.load(f.dib, input, 0, 1);
  assert.deepEqual([...f.dib.fieldc], [0, 1, 2]);
});
test("palette helper uses core header triples, default counts, and truncated explicit counts", () => {
  const header = new Uint8Array(40), view = new DataView(header.buffer);
  for (const [size, bits, expected] of [[12, 1, 6], [12, 4, 48], [12, 8, 768], [40, 1, 8], [40, 4, 64], [40, 8, 1024], [40, 24, 0]]) {
    view.setUint32(0, size, true); view.setUint16(size === 12 ? 10 : 14, bits, true);
    assert.equal(nativeDibPaletteSize(header), expected);
  }
  view.setUint32(32, 0x10002, true); assert.equal(nativeDibPaletteSize(header), 8);
  view.setUint32(32, 0x10000, true); assert.equal(nativeDibPaletteSize(header), 0);
});
for (const secondFlag of [0, 1]) {
  test(`16bit uses RGB555 shifts not RGB565, secondFlag=${secondFlag}`, () => {
    const f = fixture(); f.api.load(f.dib, bmp(16, 2, -1, [[0xff, 0xff, 0xe0, 3]]), 0, secondFlag);
    assert.deepEqual([...f.dib.fieldc], secondFlag ? [248, 248, 248, 0, 248, 0] : [248, 248, 248, 255, 0, 248, 0, 255]);
  });
}
test("24bit native palette key and black are transparent, palette read is once", () => {
  const f = fixture(); let calls = 0;
  f.world.getNativeBitmapDibPalette = function () { assert.equal(this, f.world); calls++; return palette(); };
  f.api.load(f.dib, bmp(24, 4, -1, [[12, 13, 14, 0, 0, 0, 12, 13, 15, 1, 2, 3]]), 0, 0);
  assert.deepEqual([...f.dib.fieldc], [12, 13, 14, 0, 0, 0, 0, 0, 12, 13, 15, 255, 1, 2, 3, 255]);
  assert.equal(calls, 1);
});
for(const bits of [24,32])test(`RGB555 converts to ${bits}-bit pixels without per-pixel views`,()=>{
 const width=9,height=5,input=new Uint8Array(width*height*2+2).subarray(1,-1);
 const words=new DataView(input.buffer,input.byteOffset,input.byteLength),expected=[];
 for(let i=0;i<width*height;i++){
  const value=(i*0x42f9)&65535;words.setUint16(2*i,value,true);
  expected.push((value&31)*8,(value>>>5&31)*8,(value>>>10&31)*8);
  if(bits===32)expected.push(255);
 }
 const store=new Uint8Array(expected.length+4).fill(197),out=store.subarray(2,-2),f=fixture();
 f.world.allocateNativePetConstruction=size=>{assert.equal(size,out.length);return out;};
 Object.assign(f.dib,{field0:height,field4:width,field8:16,fieldc:input});
 const View=globalThis.DataView;let reads=0;
 try{
  globalThis.DataView=new Proxy(View,{construct(type,args,ctor){
   if(args[0]===input.buffer)reads++;return Reflect.construct(type,args,ctor);
  }});
  assert.equal(f.api['convert'+bits](f.dib,null),true);
 }finally{globalThis.DataView=View;}
 assert.deepEqual([...store],[197,197,...expected,197,197]);assert.equal(f.dib.fieldc,out);
 assert.deepEqual(f.events,[['free',input]]);assert.equal(reads,0);
});
test('short RGB555 input preserves the completed pixel and original owner',()=>{
 const f=fixture(),input=Uint8Array.of(31,0,16);
 Object.assign(f.dib,{field0:1,field4:2,field8:16,fieldc:input});
 assert.throws(()=>f.api.convert32(f.dib,null),/in-bounds/);
 assert.deepEqual([...f.events[0][2]],[248,0,0,255,204,204,204,204]);
 assert.equal(f.events.length,1);assert.equal(f.dib.fieldc,input);assert.equal(f.dib.field8,16);
});
test('overlapping RGB555 input reads each word after the previous output pixel',()=>{
 const f=fixture(),bytes=Uint8Array.of(31,0,255,127,99,99,99,99);
 const input=bytes.subarray(0,4),out=bytes.subarray(2);
 f.world.allocateNativePetConstruction=()=>out;
 Object.assign(f.dib,{field0:1,field4:2,field8:16,fieldc:input});
 assert.equal(f.api.convert24(f.dib,null),true);
 assert.deepEqual([...out],[248,0,0,192,56,0]);assert.deepEqual(f.events,[['free',input]]);
});
test("24bit requested24 preserves BGR with copy/free ownership and no palette service", () => {
  const f = fixture(); f.api.load(f.dib, bmp(24, 1, -1, [[9, 8, 7]]), 0, 1);
  assert.deepEqual([...f.dib.fieldc], [9, 8, 7]);
  assert.deepEqual(f.events.filter(e => e[0] === "allocate").map(e => e[1]), [3, 3]);
  assert.equal(f.events[2][1], f.events[0][2]);
});
test("32bit ordinary conversion preserves pointer and alpha, marks field21", () => {
  const f = fixture(); f.api.load(f.dib, bmp(32, 1, -1, [[1, 2, 3, 17]]), 0, 0);
  assert.deepEqual([...f.dib.fieldc], [1, 2, 3, 17]);
  assert.equal(f.dib.fieldc, f.events[0][2]); assert.equal(f.dib.field21, 1);
  assert.equal(f.dib.field24, 32); assert.equal(f.events.length, 1);
});
test("32bit requested24 removes alpha rather than copying extra bytes", () => {
  const f = fixture(); f.api.load(f.dib, bmp(32, 2, -1, [[1, 2, 3, 17, 4, 5, 6, 18]]), 0, 1);
  assert.deepEqual([...f.dib.fieldc], [1, 2, 3, 4, 5, 6]);
  assert.equal(f.dib.field21, 0);
});
test("32-bit texture conversion strips alpha without per-pixel views",()=>{
 const width=11,height=7,raw=new Uint8Array(width*height*4+2).fill(222),input=raw.subarray(1,-1);
 const expected=[];for(let i=0;i<input.length;i++){input[i]=(13*i+5)&255;if(i%4!==3)expected.push(input[i]);}
 const backing=new Uint8Array(expected.length+8).fill(199),output=backing.subarray(3,-5),released=[];
 const api=createNativeTextureDib({allocateNativePetConstruction:size=>{assert.equal(size,output.length);return output;},
  freeNativePetConstruction:p=>released.push(p)});
 const record={field0:height,field4:width,field8:32,fieldc:input};
 const View=globalThis.DataView;let pixelReads=0;
 try{
  globalThis.DataView=new Proxy(View,{construct(type,args,ctor){
   if(args[0]===raw.buffer)pixelReads++;return Reflect.construct(type,args,ctor);
  }});
  assert.equal(api.convert24(record,null),true);
 }finally{globalThis.DataView=View;}
 assert.deepEqual([...backing],[199,199,199,...expected,199,199,199,199,199]);
 assert.deepEqual(released,[input]);assert.equal(record.fieldc,output);assert.equal(record.field8,24);
 assert.equal(pixelReads,0);
});
test("32-bit texture conversion keeps overlapping channel writes and delegated source reads",()=>{
 const bytes=Uint8Array.of(1,2,3,4,5,6,7,8,9),input=bytes.subarray(0,8),output=bytes.subarray(2,8);
 const api=createNativeTextureDib({allocateNativePetConstruction:()=>output,freeNativePetConstruction(){}});
 api.convert24({field0:1,field4:2,field8:32,fieldc:input},null);
 assert.deepEqual([...output],[1,2,1,1,1,1]); // Each subsequent read sees preceding writes.
 const source=Uint8Array.of(1,2,3,99),reads=[];
 source.subarray=function(start,end){reads.push([start,end]);return Uint8Array.of(30+start);};
 api.convert24({field0:1,field4:1,field8:32,fieldc:source},null);
 assert.deepEqual(reads,[[0,1],[1,2],[2,3]]);assert.deepEqual([...output.subarray(0,3)],[30,31,32]);
});
test("short 32-bit texture conversion keeps completed channels and the source owner",()=>{
 const f=fixture(),input=Uint8Array.of(1,2,3,245,4);
 Object.assign(f.dib,{field0:1,field4:2,field8:32,fieldc:input});
 assert.throws(()=>f.api.convert24(f.dib,null),/in-bounds/);
 assert.equal(f.dib.fieldc,input);assert.equal(f.dib.field8,32);
 assert.equal(f.events.length,1);assert.deepEqual([...f.events[0][2]],[1,2,3,4,204,204]);
});
test("32-bit texture conversion does not call a backing object's resizable getter",()=>{
 const f=fixture(),input=Uint8Array.of(2,3,4,77);
 Object.defineProperty(input.buffer,'resizable',{get(){throw Error('unrelated backing property');}});
 Object.assign(f.dib,{field0:1,field4:1,field8:32,fieldc:input});
 assert.equal(f.api.convert24(f.dib,null),true);assert.deepEqual([...f.dib.fieldc],[2,3,4]);
});
test("one-row positive image still allocates and frees flip scratch", () => {
  const f = fixture(); f.api.load(f.dib, bmp(32, 1, 1, [[1, 2, 3, 4]]), 0, 0);
  assert.deepEqual(f.events.filter(e => e[0] === "allocate").map(e => e[1]), [4, 4]);
  assert.equal(f.events[2][1], f.events[1][2]);
});
test("vertical reversal uses packed bytes and retains pointer including odd middle row", () => {
  const f = fixture(), pixels = Uint8Array.from([1, 2, 3, 4, 5, 6, 7, 8, 9]);
  Object.assign(f.dib, { field0: 3, field4: 1, field8: 24, fieldc: pixels });
  f.api.flip(f.dib);
  assert.equal(f.dib.fieldc, pixels); assert.deepEqual([...pixels], [7, 8, 9, 4, 5, 6, 1, 2, 3]);
});
test("DIB row flip retains offset-backed pixels and the final saved scratch row", () => {
  const f = fixture(), backing = new Uint8Array(22).fill(0xcc);
  const pixels = backing.subarray(2, 17), scratch = backing.subarray(18, 22);
  pixels.set([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15]);
  f.world.allocateNativePetConstruction = size => { assert.equal(size, 3); return scratch; };
  Object.assign(f.dib, { field0: 5, field4: 1, field8: 24, fieldc: pixels });

  f.api.flip(f.dib);

  assert.equal(f.dib.fieldc, pixels);
  assert.deepEqual([...backing], [204, 204, 13, 14, 15, 10, 11, 12, 7, 8, 9, 4, 5, 6, 1, 2, 3, 204, 4, 5, 6, 204]);
  assert.equal(f.events.length, 1);
  assert.equal(f.events[0][0], "free");
  assert.equal(f.events[0][1], scratch);
});
test("DIB row flip retains forward copy order with overlapping scratch", () => {
  const f = fixture(), pixels = Uint8Array.of(1, 2, 3, 4, 5, 6), scratch = pixels.subarray(1, 4);
  f.world.allocateNativePetConstruction = () => scratch;
  Object.assign(f.dib, { field0: 2, field4: 1, field8: 24, fieldc: pixels });

  f.api.flip(f.dib);

  assert.deepEqual([...pixels], [1, 5, 6, 5, 6, 5]);
  assert.equal(f.dib.fieldc, pixels);
  assert.deepEqual(f.events, [["free", scratch]]);
});
test("DIB row flip leaves the copied scratch prefix on a truncated bottom row", () => {
  const f = fixture(), pixels = Uint8Array.of(1, 2, 3, 4, 5);
  Object.assign(f.dib, { field0: 2, field4: 1, field8: 24, fieldc: pixels });

  assert.throws(() => f.api.flip(f.dib), /in-bounds/);

  assert.deepEqual([...pixels], [1, 2, 3, 4, 5]);
  assert.equal(f.dib.fieldc, pixels);
  assert.deepEqual(f.events, [["allocate", 3, Uint8Array.of(1, 2, 3)]]);
});
test("DIB row flip preserves delegated row spans", () => {
  const f = fixture(), pixels = Uint8Array.of(1, 2, 3, 4, 5, 6), spans = [];
  pixels.subarray = function (start, end) {
    spans.push([start, end]);
    return Uint8Array.prototype.subarray.call(this, start, end);
  };
  Object.assign(f.dib, { field0: 2, field4: 1, field8: 24, fieldc: pixels });

  f.api.flip(f.dib);

  assert.deepEqual([...pixels], [4, 5, 6, 1, 2, 3]);
  assert.deepEqual(spans, [[0, 3], [0, 3], [3, 6], [3, 6]]);
});
test("nonzero input view offset remains relative to the pointer", () => {
  const f = fixture(), input = bmp(32, 1, -1, [[1, 2, 3, 4]]), backing = new Uint8Array(input.length + 30);
  backing.set(input, 17); f.api.load(f.dib, backing.subarray(17, 17 + input.length), 0, 0);
  assert.deepEqual([...f.dib.fieldc], [1, 2, 3, 4]);
});
test("missing palette service throws after allocations and copies without fabricated cleanup", () => {
  const f = fixture();
  assert.throws(() => f.api.load(f.dib, bmp(24, 1, -1, [[1, 2, 3]]), 0, 0), /getNativeBitmapDibPalette/);
  assert.equal(f.dib.field20, 0); assert.equal(f.dib.field24, 24);
  assert.equal(f.dib.fieldc, f.events[0][2]); assert.equal(f.events.length, 2);
});
test("unsupported loader bit depths expose uninitialized native source state after allocation", () => {
  const f = fixture();
  assert.throws(() => f.api.load(f.dib, bmp(4, 2, -1, [[1]]), 0, 0), /native stack\/source-pointer/);
  assert.equal(f.events[0][1], 1); assert.equal(f.dib.field20, 0);
});
test("truncated source errors without silently zero extending or publishing ready", () => {
  const f = fixture(), input = bmp(32, 1, -1, [[1, 2, 3, 4]]);
  assert.throws(() => f.api.load(f.dib, input.subarray(0, 57), 0, 0), /in-bounds/);
  assert.equal(f.events.length, 1); assert.equal(f.dib.field20, 0);
});
test("null allocation is retained and faults at native copy rather than being invented as success", () => {
  const f = fixture(); f.world.allocateNativePetConstruction = () => null;
  assert.throws(() => f.api.load(f.dib, bmp(8, 1, -1, [[1]]), 0, 0), /in-bounds/);
  assert.equal(f.dib.fieldc, null); assert.equal(f.dib.field20, 0);
});
test("zero-height null allocation reaches ready because converter returns true for null pixels", () => {
  const f = fixture(); f.world.allocateNativePetConstruction = () => null;
  assert.equal(f.api.load(f.dib, bmp(32, 1, 0, []), 0, 0), true);
  assert.equal(f.dib.fieldc, null); assert.equal(f.dib.field24, 0); assert.equal(f.dib.field20, 1);
});
for (const method of ["convert24", "convert32"]) {
  test(`${method} null palette failure leaks new allocation and preserves old pixels`, () => {
    const f = fixture(), pixels = Uint8Array.of(1);
    Object.assign(f.dib, { fieldc: pixels, field4: 1, field0: 1, field8: 8 });
    assert.equal(f.api[method](f.dib, null), false);
    assert.equal(f.dib.fieldc, pixels); assert.equal(f.events.length, 1); assert.equal(f.dib.field24, 8);
  });
}
test("standalone unsupported converter publishes uninitialized allocation just like native", () => {
  const f = fixture(); Object.assign(f.dib, { fieldc: Uint8Array.of(1), field4: 1, field0: 1, field8: 4 });
  assert.equal(f.api.convert32(f.dib, null), true);
  assert.deepEqual([...f.dib.fieldc], [204, 204, 204, 204]); assert.equal(f.dib.field8, 32);
});
test("bitmap reset owns published DIB pixels and does not double-free old conversion allocation", () => {
  const f = fixture(), bitmap = createNativeTextureBitmapStorage(new Uint8Array(0x150));
  const api = createNativeTextureBitmap(f.world);
  api.construct(bitmap, null);
  f.api.load(bitmap.field11c, bmp(8, 1, -1, [[1]]), 0, 0);
  const pixels = bitmap.field11c.fieldc;
  api.reset(bitmap);
  assert.equal(bitmap.field11c.fieldc, null);
  assert.equal(f.events.filter(e => e[0] === "free" && e[1] === pixels).length, 1);
});
test("asynchronous allocator is rejected synchronously", () => {
  const f = fixture(); f.world.allocateNativePetConstruction = () => Promise.resolve(new Uint8Array(4));
  assert.throws(() => f.api.load(f.dib, bmp(32, 1, -1, [[1, 2, 3, 4]]), 0, 0), /synchronous allocate/);
});

function bitmapFixture() {
  const f = fixture(), module = {}, state = { code: 0, parameter: "", previousCode: 0 };
  const input = bmp(8, 1, -1, [[1]]), handles = [];
  Object.assign(f.world, {
    getShlGlobals: () => ({ flag18: 0, field518: module, field52c: 0, field520: 0 }),
    updateInitGasGuage: () => f.events.push(["progress"]),
    getRawMemoryErrorState: () => state, getLastError: () => 0,
    reportRawMemoryDiagnostic: (...args) => f.events.push(["diagnostic", ...args]),
    findResource: () => input, sizeofResource: () => input.length,
    loadResource: () => input, lockResource: value => value, freeResource: () => {},
    globalAlloc: (_flags, size) => {
      const handle = { bytes: new Uint8Array(size), locks: 0 }; handles.push(handle); return handle;
    },
    globalLock: handle => { handle.locks++; return handle.bytes; },
    globalUnlock: handle => { handle.locks--; },
    globalFree: handle => { assert.equal(handle.locks, 0); handle.freed = true; },
  });
  const api = createNativeTextureBitmap(f.world), bitmap = api.construct(createNativeTextureBitmapStorage(new Uint8Array(0x150)), null);
  const path = Uint8Array.from([...Buffer.from("Coat.bmp"), 0]);
  return { ...f, api, bitmap, path, input, handles };
}
test("bitmap.load uses reconstructed DIB default, unlocks input and retains pixels through destroy", () => {
  const f = bitmapFixture();
  assert.equal(f.api.load(f.bitmap, f.path, 0, 0, 0), true);
  const pixels = f.bitmap.field11c.fieldc;
  assert.deepEqual([...pixels], [1, 2, 3, 255]);
  assert.deepEqual([f.bitmap.fieldc, f.bitmap.field110], [2, 1]);
  assert.ok(f.handles.length > 0); assert.ok(f.handles.every(handle => handle.freed));
  f.api.destroy(f.bitmap, 0);
  assert.equal(f.events.filter(e => e[0] === "free" && e[1] === pixels).length, 1);
});
test("bitmap.load override retains receiver and original reversed flag contract", () => {
  const f = bitmapFixture();
  f.world.loadNativeBitmapDib = function (dib, bytes, third, second) {
    assert.equal(this, f.world); assert.equal(dib, f.bitmap.field11c);
    assert.deepEqual(bytes, f.input); assert.deepEqual([third, second], [4, 3]); return false;
  };
  assert.equal(f.api.load(f.bitmap, f.path, 0, 3, 4), false);
  assert.equal(f.events.filter(e => e[0] === "allocate").length, 0);
  assert.equal(f.bitmap.field110, 0);
});
test("source codec rejects invalid planes rather than substituting direct DIB decoding", () => {
  const f = bitmapFixture();
  assert.throws(() => f.api.load(f.bitmap, f.path, 1, 0, 0), error => error.nativeCode === 9);
  assert.equal(f.bitmap.field11c.fieldc, null);
});
