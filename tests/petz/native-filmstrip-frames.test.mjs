import {registerHooks} from 'node:module';
import test from 'node:test';
import assert from 'node:assert/strict';
import { createNativeRuntimeMemory } from '../../web/shared/native-runtime-memory.js';
import { createNativeFilmstripFrames } from '../../web/petz/native-filmstrip-frames.js';
import { createNativeTextureBitmapStorage } from '../../web/petz/native-texture-bitmap-storage.js';
function fixture() {
  const memory = createNativeRuntimeMemory({ allocateBytes: n => new Uint8Array(n) });
  const sprite = (name, start, count, x, y, width, height) => {
    const raw = memory.hostServices.allocateNativePetConstruction(count * 24), data = new DataView(raw.buffer);
    for (let i = 0; i < count; i++) {
      data.setInt16(i * 24, x + i, true); data.setInt16(i * 24 + 2, y, true);
      data.setUint16(i * 24 + 8, height, true); data.setUint16(i * 24 + 10, width, true);
    }
    return { field10: new TextEncoder().encode(`${name}\0`), field14: start, field1c: count, field18: raw };
  };
  const shared = { field88: 2, field84: [sprite('SizeA', 0, 3, -12, -30, 40000, 50000), sprite('DoorA', 3, 1, 40, 50, 60, 70)] };
  const strip = { fieldc: 1, field148: shared, field114: { field98: 9, field90: 8 } };
  return { memory, shared, strip, api: createNativeFilmstripFrames({}) };
}
test('warm XSprite animation rectangles reuse frame table views while reading live native geometry',()=>{
 const f=fixture(),one=f.shared.field84[0].field18,two=f.shared.field84[1].field18;
 const edit=new DataView(one.buffer,one.byteOffset,one.byteLength),out={};
 f.api.rectangle(f.strip,out,0);f.api.rectangle(f.strip,out,3);
 const Original=globalThis.DataView,seen=[];
 try{
  globalThis.DataView=new Proxy(Original,{construct(target,args){
   if(args[0]===one.buffer||args[0]===two.buffer)seen.push(args[0]);
   return Reflect.construct(target,args);
  }});
  for(let pass=0;pass<6;pass++){
   const index=pass%3;
   edit.setInt16(index*24,-200-pass,true);
   f.api.rectangle(f.strip,out,index);
   assert.deepEqual(out,{field0:-200-pass,field4:-30,field8:39800-pass,fieldc:49970});
   f.api.namedRectangle(f.strip,out,'DoorA');
   assert.deepEqual(out,{field0:40,field4:50,field8:100,fieldc:120});
  }
 }finally{globalThis.DataView=Original;}
 f.memory.hostServices.freeNativePetConstruction(one);
 assert.throws(()=>f.api.rectangle(f.strip,out,0),/freed/);
 assert.equal(seen.length,0);
});
test('XSprite frame rows are fully read before RECT setters and truncated rows leave the output alone',()=>{
 const f=fixture(),sprite=f.shared.field84[0],raw=sprite.field18;
 const edit=new DataView(raw.buffer,raw.byteOffset,raw.byteLength),writes=[];
 const output=new Proxy({}, {set(target,key,value){
  if(key==='field0')edit.setUint16(8,7,true);
  writes.push([key,value]);
  return Reflect.set(target,key,value);
 }});
 f.api.rectangle(f.strip,output,0);
 assert.deepEqual(writes,[['field0',-12],['field4',-30],['field8',39988],['fieldc',49970]]);
 writes.length=0;sprite.field18=new Uint8Array(11);
 assert.throws(()=>f.api.rectangle(f.strip,output,0),RangeError);
 assert.deepEqual(writes,[]);
});
test('name lookup is ASCII case-insensitive, returns signed WORD, and reloads after comparator callbacks', () => {
  const f = fixture();
  assert.equal(f.api.find(f.strip, 'sizea'), 0); assert.equal(f.api.find(f.strip, 'DoorA'), 3);
  assert.equal(f.api.find(f.strip, null), -1); assert.equal(f.api.find(f.strip, 'missing'), -1);
  const api = createNativeFilmstripFrames({ compareNativeFilmstripFrameNames() {
    f.shared.field84[0] = { field14: 0x8123 }; return 0;
  } });
  assert.equal(api.find(f.strip, 'SizeA'), -32477);
});
test('filmstrip names validate the ANSI prefix up to the first terminator',()=>{
 const f=fixture();
 assert.equal(f.api.find(f.strip,'dOoRa\0\u2603'),3);
 assert.throws(()=>f.api.find(f.strip,'DoorA\u2603\0'),/ANSI name/);
 assert.throws(()=>f.api.find(f.strip,'DoorA\u{1f400}'),/ANSI name/);
 f.shared.field84[0].field10='\0unused';
 assert.equal(f.api.find(f.strip,''),0);
});
test('rectangle uses signed origins, unsigned dimensions, native frame strides and zero for past end', () => {
  const f = fixture(), out = {};
  assert.equal(f.api.rectangle(f.strip, out, 1), out);
  assert.deepEqual(out, { field0: -11, field4: -30, field8: 39989, fieldc: 49970 });
  f.api.rectangle(f.strip, out, -1); assert.equal(out.field0, -12);
  f.api.namedRectangle(f.strip, out, 'doora');
  assert.deepEqual(out, { field0: 40, field4: 50, field8: 100, fieldc: 120 });
  f.api.rectangle(f.strip, out, 4);
  assert.deepEqual(out, { field0: 0, field4: 0, field8: 0, fieldc: 0 });
});
test('select resets actual Stack fields and count retains unsigned native negative-index behavior', () => {
  const f = fixture();
  f.api.select(f.strip, 0x10003);
  assert.equal(f.strip.field112, 3); assert.equal(f.strip.field114.field90, 0); assert.equal(f.strip.field114.field98, 0);
  assert.equal(f.api.count(f.strip, 1), 2); assert.equal(f.api.count(f.strip, 3), 1);
  assert.equal(f.api.count(f.strip, -1), 1);
});
test('bitmap mode preserves width/height order and unknown modes consume explicit stack bytes', () => {
  const out = {}, strip = { fieldc: 2, field120: 17, field11c: 19 };
  createNativeFilmstripFrames({}).rectangle(strip, out, 0);
  assert.deepEqual(out, { field0: 0, field4: 0, field8: 17, fieldc: 19 });
  strip.fieldc = 0;
  assert.throws(() => createNativeFilmstripFrames({}).rectangle(strip, out, 0), /getNativeFilmstripFrameStackBytes/);
  createNativeFilmstripFrames({ getNativeFilmstripFrameStackBytes(n) { return new Uint8Array(n).fill(0x12); } }).rectangle(strip, out, 0);
  assert.equal(out.field0, 0x12121212);
});
test('both stack rectangle layouts read all signed fields before writing to a caller',()=>{
 for(const named of [false,true]){
  const length=named?0x18:0x24,offset=named?8:4,bytes=new Uint8Array(length);
  const coordinates=[-9,12,417,308],data=new DataView(bytes.buffer);
  coordinates.forEach((value,i)=>data.setInt32(offset+4*i,value,true));
  const api=createNativeFilmstripFrames({getNativeFilmstripFrameStackBytes(n){assert.equal(n,length);return bytes;}});
  const strip={fieldc:0},output={set field0(value){assert.equal(value,-9);bytes.fill(0);}};
  if(named)api.namedRectangle(strip,output,null);
  else api.rectangle(strip,output,0);
  assert.deepEqual([output.field4,output.field8,output.fieldc],coordinates.slice(1));
 }
});
test('heap bitmap dimensions read embedded DIB scalars without mistaking its projection for a pointer', () => {
  const memory = createNativeRuntimeMemory({ allocateBytes: n => new Uint8Array(n) });
  const bitmap = createNativeTextureBitmapStorage(memory.hostServices.allocateNativePetConstruction(0x150));
  bitmap.fieldc = 2; bitmap.field11c.field0 = 241; bitmap.field11c.field4 = 320;
  const api = createNativeFilmstripFrames({}), output = {};
  api.rectangle(bitmap, output, 0);
  assert.deepEqual(output, { field0: 0, field4: 0, field8: 320, fieldc: 241 });
  bitmap.field11c.field4 = 640; api.rectangle(bitmap, output, 1); assert.equal(output.field8, 640);
});

test('filmstrip geometry loads without the bitmap decoder and gameplay modules',async()=>{
  const guard=registerHooks({resolve(name,context,next){
    if(name.endsWith('/native-texture-bitmap.js'))throw Error('Bitmap decoder loaded for frame geometry');
    return next(name,context);
  }});
  try{
    const {createNativeFilmstripFrames}=await import('../../web/petz/native-filmstrip-frames.js?geometry');
    const api=createNativeFilmstripFrames({});
    assert.equal(typeof api.rectangle,'function');
  }finally{guard.deregister();}
});
