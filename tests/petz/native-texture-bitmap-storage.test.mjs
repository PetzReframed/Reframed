import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeTextureBitmapStorage} from '../../web/petz/native-texture-bitmap-storage.js';

test('bitmap and DIB scalar access share one view while the heap range stays fixed', () => {
  const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)});
  const bitmap=createNativeTextureBitmapStorage(heap.hostServices.allocateNativePetConstruction(0x150));
  const View=globalThis.DataView;
  let views=0;
  try {
    globalThis.DataView=new Proxy(View,{construct(target,args){
      if(args[0]===bitmap.buffer)views++;
      return Reflect.construct(target,args);
    }});
    bitmap.fieldc=2;
    bitmap.field11c.field4=17;
    bitmap.field110=3;
    bitmap.field112=0x1234;
    bitmap.field118=1;
    bitmap[0x112]=0x56;
    assert.equal(bitmap.field112,0x1256);
    assert.equal(bitmap.field11c.field4,17);
    assert.equal(bitmap.fieldc,2);
    assert.equal(bitmap.field110,3);
    assert.equal(bitmap.field118,1);
  } finally { globalThis.DataView=View; }
  assert.equal(views,1);
});

test('bitmap and embedded DIB scalars use the current heap buffer, offset and length', () => {
  const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)});
  const bitmap=createNativeTextureBitmapStorage(heap.hostServices.allocateNativePetConstruction(0x150));
  bitmap.field118=0x102;
  bitmap.field11c.field20=0xff;
  const allocateBytes=heap.bytes, alternate=new Uint8Array(0x150+4);
  const called=[];
  let current=alternate.subarray(4);
  heap.bytes=raw=>{assert.equal(raw,bitmap);called.push(current);return current;};
  assert.equal(bitmap.field118,0);
  bitmap.field112=-1;
  bitmap.field11c.field20=0x83;
  assert.deepEqual([...alternate.subarray(4+0x112,4+0x114)],[255,255]);
  assert.equal(alternate[4+0x13c],0x83);
  current=alternate.subarray(0,0x150);
  assert.equal(bitmap.field112,0);
  current=alternate.subarray(0,0x20);
  assert.throws(()=>bitmap.field118,RangeError);
  assert.equal(called.length,5);
  heap.bytes=allocateBytes;
  assert.equal(bitmap.field118,2);
  assert.equal(bitmap.field11c.field20,255);
  heap.hostServices.freeNativePetConstruction(bitmap);
  assert.throws(()=>bitmap.field118,/freed/);
});

test('DIB scalar reloads each DataView argument, including numeric coercion of a replacement offset', () => {
  const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)});
  const bitmap=createNativeTextureBitmapStorage(heap.hostServices.allocateNativePetConstruction(0x150));
  bitmap.field11c.field20=9;
  const args=[],buffer=bitmap.buffer;
  heap.bytes=()=>({
    get buffer(){args.push('buffer');return buffer;},
    get byteOffset(){args.push('offset');return {valueOf(){args.push('coerce');return 0;}};},
    get byteLength(){args.push('length');return 0x150;},
  });
  assert.equal(bitmap.field11c.field20,9);
  assert.equal(bitmap.field11c.field20,9);
  assert.deepEqual(args,['buffer','offset','length','coerce','buffer','offset','length','coerce']);
});
