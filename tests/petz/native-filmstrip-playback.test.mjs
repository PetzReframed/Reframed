import test from 'node:test';import assert from 'node:assert/strict';
import {createNativeFilmstripPlayback} from '../../web/petz/native-filmstrip-playback.js';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeTextureBitmapStorage} from '../../web/petz/native-texture-bitmap.js';
import {createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';
import {nativeStackStorage} from '../../web/petz/native-stack-storage.js';
function fixture(){const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),world={...heap.hostServices},alloc=world.allocateNativePetConstruction,film=createNativeTextureBitmapStorage(alloc(0x150)),stack=nativeStackStorage(alloc(0xa4));stack.words=alloc(32);film.field114=stack;film.field112=-1;
 const shared={field84:alloc(8),field88:2};const sprites=[['RestingA',0,2],['GrabbedA',2,3]].map(([name,start,count])=>{const v=createNativeHeapRecordViews(heap,alloc(32));v.pointers.add(16);const row=v.record(0,32);row.field10=heap.registerStaticStorage(new TextEncoder().encode(name+'\0'));row.field14=start;row.field1c=count;return row;});heap.pointerWords(shared.field84).forEach((_,i)=>{heap.pointerWords(shared.field84)[i]=sprites[i];});film.field148=shared;
 return {heap,world,film,stack,sprites,api:createNativeFilmstripPlayback(world)};}
test('reset clears logical queue/cursor then stores low byte without changing queue bytes or current frame',()=>{
 const f=fixture();f.stack.field90=4;f.stack.field98=2;f.stack.words[0]=51;f.film.field112=7;f.api.reset(f.film,0x102);assert.deepEqual([f.stack.field90,f.stack.field98,f.film.field118,f.film.field112,f.stack.words[0]],[0,0,2,7,51]);
});
test('named sequence compacts unread shared words, appends actual sequence, initializes only unset current frame',()=>{
 const f=fixture();[99,98,77,88,66,55].forEach((n,i)=>{f.stack.words[i]=n;});f.stack.field90=4;f.stack.field98=2;f.stack.field94=123;f.api.selectNamed(f.film,new TextEncoder().encode('grabbedA\0'));assert.deepEqual(f.stack.words.slice(0,6),[77,88,2,3,4,55]);assert.deepEqual([f.stack.field90,f.stack.field98,f.stack.field94,f.film.field112],[5,0,123,2]);
 f.api.selectNamed(f.film,'RestingA');assert.deepEqual(f.stack.words.slice(5,7),[0,1]);assert.equal(f.film.field112,2);
});
test('null, missing and negative signed-WORD names do not compact or change current frame',()=>{
 const f=fixture();f.stack.field90=4;f.stack.field98=2;f.api.selectNamed(f.film,null);f.api.selectNamed(f.film,'absent');f.sprites[0].field14=0x8000;f.api.selectNamed(f.film,'RestingA');assert.deepEqual([f.stack.field90,f.stack.field98,f.film.field112],[4,2,65535]);
});

function addFrameBytes(f){
 f.film.fieldc=1;
 for(const sprite of f.sprites){const bytes=f.world.allocateNativePetConstruction(sprite.field1c*24),view=new DataView(bytes.buffer,bytes.byteOffset,bytes.length);sprite.field18=bytes;
  for(let i=0;i<sprite.field1c;i++){view.setInt16(i*24,10+i*2,true);view.setInt16(i*24+2,-3+i,true);view.setUint16(i*24+8,8+i*2,true);view.setUint16(i*24+10,6+i*2,true);}}
}
test('step centers first frame, then preserves origin movement and updates actual shared name/current WORD',()=>{
 const f=fixture();addFrameBytes(f);f.api.selectNamed(f.film,'GrabbedA');const rect={field0:100,field4:200,field8:120,fieldc:220};
 assert.equal(f.api.step(f.film,rect),true);assert.deepEqual(rect,{field0:107,field4:206,field8:113,fieldc:214});assert.equal(f.film.field112,2);assert.equal(f.stack.field98,1);assert.equal(new TextDecoder().decode(f.film.field10.subarray(0,8)),'GrabbedA');
 assert.equal(f.api.step(f.film,rect),true);assert.deepEqual(rect,{field0:109,field4:207,field8:117,fieldc:217});assert.equal(f.film.field112,3);assert.equal(new TextDecoder().decode(f.film.field10.subarray(0,8)),'GrabbedA');
});
test('step resolves actual rand2 stack operands once and empty queue only enables subsequent origin tracking',()=>{
 const f=fixture();addFrameBytes(f);let draws=0;f.world.nextRandom=()=>{draws++;return 4;};f.stack.words[0]=0x4000002f;f.stack.words[1]=2;f.stack.words[2]=4;f.stack.field90=3;const rect={field0:-10,field4:-10,field8:0,fieldc:0};
 assert.equal(f.api.step(f.film,rect),true);assert.equal(f.film.field112,3);assert.equal(f.stack.field98,3);assert.equal(draws,1);assert.equal(f.film.field10[0],0);
 const before={...rect};f.film.field118=0;assert.equal(f.api.step(f.film,rect),false);assert.equal(f.film.field118,1);assert.deepEqual(rect,before);assert.equal(draws,1);
});
test('step mode2 uses embedded DIB dimensions and consumes frame before unsupported-mode scratch failure',()=>{
 const f=fixture();f.film.fieldc=2;f.film.field11c.field0=9;f.film.field11c.field4=7;f.stack.words[0]=0;f.stack.field90=1;const rect={field0:0,field4:0,field8:20,fieldc:20};
 assert.equal(f.api.step(f.film,rect),true);assert.deepEqual(rect,{field0:7,field4:6,field8:14,fieldc:15});
 f.film.fieldc=0;f.stack.field98=0;assert.throws(()=>f.api.step(f.film,rect),/original 0x158 stack/);assert.equal(f.stack.field98,1);
});

test('reverse named sequence retains unread words and native one-past-end initial frame',()=>{
 const f=fixture();f.stack.words[0]=99;f.stack.words[1]=77;f.stack.field90=2;f.stack.field98=1;
 f.api.selectReverse(f.film,'GrabbedA');assert.deepEqual(f.stack.words.slice(0,4),[77,4,3,2]);assert.equal(f.stack.field90,4);assert.equal(f.stack.field98,0);assert.equal(f.film.field112,5);
 f.api.selectReverse(f.film,null);assert.equal(f.stack.field90,4);f.api.selectReverse(f.film,'RestingA');assert.deepEqual(f.stack.words.slice(4,6),[1,0]);assert.equal(f.film.field112,5);
});

test('empty and intermediate frames read the initial name WORD before consuming queue entries',()=>{
 const f=fixture();addFrameBytes(f);
 const rect={field0:0,field4:0,field8:20,fieldc:20},cursorReads=[];
 f.world.global662140={valueOf(){cursorReads.push(f.stack.field98);return cursorReads.length%2?0x41:0x4200;}};
 assert.equal(f.api.step(f.film,rect),false);
 f.stack.words[0]=1;f.stack.field90=1;f.film.field112=0;
 assert.equal(f.api.step(f.film,rect),true);
 assert.deepEqual(cursorReads,[0,0,0,0]);
 assert.deepEqual([...f.film.field10.subarray(0,3)],[0x41,0x42,0]);
 f.stack.words[1]=3;f.stack.field90=2;f.world.global662140=0x4200;
 f.film.field10.fill(0x58);
 assert.equal(f.api.step(f.film,rect),true);
 assert.deepEqual([...f.film.field10.subarray(0,3)],[0x58,0x58,0x58]);
});
