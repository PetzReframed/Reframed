import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeBallzMorphology} from '../../web/petz/native-ballz-morphology.js';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {prepareNativeBallzStorage} from '../../web/petz/native-ballz-storage.js';
import {createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';
function fixture(){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)});
 const alloc=n=>heap.hostServices.allocateNativePetConstruction(n);
 const ballz=prepareNativeBallzStorage(heap,alloc(0xb220));
 const raw=alloc(0x1b268), views=createNativeHeapRecordViews(heap,raw), model=views.record(0,0x1b268);
 views.embed(model,'field15110',new Int32Array(raw.buffer,raw.byteOffset+0x15110,445*14));
 views.embed(model,'field74',new Int32Array(raw.buffer,raw.byteOffset+0x74,512));
 model.field8=1;model.fieldc=3;model.field1510c=2;
 ballz.field184=model;ballz.fieldc=ballz;ballz.field150=1;ballz.field988.set([100,0]);
 ballz.field10c4=1;ballz.field10c8=0;ballz.field9a20.set([3,2,0,1]);
 for(let i=0;i<3;i++){
  const a=model.field15110,o=i*14;a[o+1]=3;a[o+2]=-3;a[o+3]=1;a[o+9]=5;a[o+11]=1;a[o+13]=-1;
 }
 return {heap,ballz,model,morph:createNativeBallzMorphology({}).morphAddedBallz};
}
test('shared morphology scales matching rows, preserves linked size and publishes live activity/masks',()=>{
 const {ballz:b,model:m,morph}=fixture();m.field15110[14+13]=2;m.field15110[28+11]=0;b.field188[2]=77;
 morph({},b,1,50,false);
 assert.deepEqual([...b.field7b38[0]],[2,-2,1]);assert.deepEqual([...b.field7b38[1]],[2,-2,1]);
 assert.deepEqual([...b.field7b38[2]],[0,0,0]);assert.equal(b.field188[1],3);assert.equal(b.field188[2],77);
 assert.deepEqual([...b.field9cc.slice(0,3)],[50,50,100]);assert.equal(b.field10c0,3);assert.equal(b.field10c4,3);assert.equal(b.field78e8,1);
 const bytes=new DataView(b.buffer,b.byteOffset,b.byteLength);assert.equal(bytes.getInt32(0x98c,true),50);assert.equal(bytes.getInt32(0x7b38,true),2);
});
test('mask transition reorders prefix with tail swaps and head category retains inactive end',()=>{
 const {ballz:b,model:m,morph}=fixture();b.field988[1]=100;b.field10c4=3;m.field74[2]=8;
 morph({},b,1,0,false);
 assert.equal(b.field10c0,2);assert.deepEqual([...b.field9a20.slice(0,4)],[1,2,0,3]);
 assert.deepEqual([...b.field9cc.slice(0,3)],[0,0,0]);assert.equal(b.field10c4,1);
});
test('disabled and unchanged groups return before touching absent model; force recomputes unchanged geometry without dirtying mask',()=>{
 const morph=createNativeBallzMorphology({}).morphAddedBallz;
 morph({}, {field988:[-1]},0,20,true);morph({}, {field988:[30]},0,30,false);
 const f=fixture();f.ballz.field988[1]=50;f.ballz.field10c4=3;
 f.morph({},f.ballz,1,50,true);assert.equal(f.ballz.field7b38[0][0],2);assert.equal(f.ballz.field78e8,0);
});
test('negative DWORD scale is zero extended; native rounding retains low DWORD with signed residual comparison',()=>{
 const {ballz:b,model:m,morph}=fixture();m.fieldc=1;m.field15110[1]=1;m.field15110[2]=-1;
 morph({},b,1,-2,false);
 assert.deepEqual([...b.field7b38[0]],[42949673,-42949673,42949673]);assert.equal(b.field988[1],-2);assert.equal(b.field10c0,0);
});
test('unavailable reached definition preserves group update and earlier geometry without fabricated completion',()=>{
 const {ballz:b,model:m,morph}=fixture();m.field15110=new Int32Array(m.field15110.slice(0,14));
 assert.throws(()=>morph({},b,1,50,false),/field15110/);
 assert.equal(b.field988[1],50);assert.equal(b.field10c0,1);assert.equal(b.field7b38[0][0],2);assert.equal(b.field10c4,1);
});
test('coordinate alias mutation preserves captured Y and rereads definition group after geometry stores',()=>{
 const {ballz:b,model:m,morph}=fixture();m.fieldc=1;
 const row=b.field7b38[0],alias=Array.from(row);let stores=0;
 Object.defineProperty(alias,0,{get:()=>row[0],set(value){row[0]=value;if(++stores===2){alias[1]=999;m.field15110[11]=0;}}});
 b.field7b38[0]=alias;
 morph({},b,1,50,false);
 assert.deepEqual(Array.from(alias),[2,-2,1]);assert.equal(b.field9cc[0],100);assert.equal(b.field10c0,1);
});
