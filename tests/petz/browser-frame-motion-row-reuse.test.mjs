import test from 'node:test';
import assert from 'node:assert/strict';
import {fixture,variants} from './bench_motion_capture_rows.mjs';
import {nativeWasmKernels} from '../../web/petz/native-wasm-kernels.js';

const [baseline,reuse]=await variants(true);
const clips=[{rect:[2,1,22,12],z:2},{rect:[8,4,26,14],z:3}];
function compare(topDown,change,expected){
 const reference=fixture(baseline,29,16,topDown,change),candidate=fixture(reuse,29,16,topDown,change);
 globalThis.motionTestRows=0;
 for(let tick=0;tick<3;tick++){
  const actual=candidate(clips,tick).patch,old=reference(clips,tick).patch;
  assert.deepEqual(actual,old);
  if(tick===1){
   assert.equal(actual.layers.length,2);
   assert.ok(actual.owner.includes(2));
   // Both outputs detach here. Subsequent captures still read the original DIB.
   for(const patch of [actual,old]){
    const buffers=new Set([patch.owner.buffer,...patch.layers.flatMap(l=>[l.mask.buffer,l.under.buffer,l.color.buffer])]);
    structuredClone(patch,{transfer:[...buffers]});
   }
  }
 }
 assert.equal(globalThis.motionTestRows,expected);
}
test('ordinary padded, offset DIB rows see new paint in both orientations',()=>{
 for(const topDown of [true,false])compare(topDown,null,63);
});
test('fresh equivalent DIB wrappers can reuse the same live range',()=>{
 compare(false,(info,p)=>({info,pixels:new Uint8Array(p.buffer,p.byteOffset,p.length)}),63);
});
test('changed descriptors, backing, offsets and delegated row readers preserve independent uploads',()=>{
 for(const change of [
  (info,pixels)=>({info:Object.freeze({...info}),pixels}),
  (info,pixels)=>({info,pixels:pixels.slice()}),
  (info,pixels,size)=>({info,pixels:new Uint8Array(pixels.buffer,pixels.byteOffset===3?4:3,size)}),
  (info,pixels,size)=>({info,pixels:new Uint8Array(pixels.buffer,3,pixels.length===size?size-1:size)}),
  (info,pixels)=>{pixels.subarray=function(a,b){return Uint8Array.prototype.subarray.call(this,a,b);};return {info,pixels};},
 ])compare(true,change,0);
});
test('changing the inherited typed-array species during paint delegates the upload',()=>{
 const typed=Object.getPrototypeOf(Uint8Array),descriptor=Object.getOwnPropertyDescriptor(typed,Symbol.species);
 const draw=fixture(reuse,29,16,true,(info,pixels)=>{
  Object.defineProperty(typed,Symbol.species,{...descriptor,get(){return this;}});
  return {info,pixels};
 });
 try{
  globalThis.motionTestRows=0;
  draw(clips,0);
  assert.equal(globalThis.motionTestRows,0);
 }finally{Object.defineProperty(typed,Symbol.species,descriptor);}
});
test('a proxy of the frozen native geometry observes all the same scanline reads',()=>{
 const logs=[[],[]],runs=[baseline,reuse].map((v,i)=>fixture(v,29,16,false,null,info=>new Proxy(info,{
  get(target,key){logs[i].push(key);return Reflect.get(target,key);},
 })));
 globalThis.motionTestRows=0;
 for(let t=0;t<2;t++)assert.deepEqual(runs[1](clips,t).patch,runs[0](clips,t).patch);
 assert.equal(globalThis.motionTestRows,0);
 assert.deepEqual(logs[1],logs[0]);
 assert.ok(logs[1].filter(k=>k==='stride').length>=84);
});
test('an inherited row-reader getter installed during paint sees every baseline read',()=>{
 const proto=Uint8Array.prototype,subarray=proto.subarray;
 function run(version){
  let reads=0;
  const draw=fixture(version,29,16,true,(info,pixels)=>{
   Object.defineProperty(proto,'subarray',{configurable:true,get(){reads++;return subarray;}});
   return {info,pixels};
  });
  try{draw([clips[0]],0);return reads;}
  finally{delete proto.subarray;}
 }
 const expected=run(baseline);
 assert.ok(expected>=11);
 assert.equal(run(reuse),expected);
});
test('interleaved delegated owner uploads can replace the source row reader',()=>{
 function run(version){
  const words=nativeWasmKernels.reserve(8192).u16,original=words.set;
  let reads=0,current;
  const draw=fixture(version,29,16,true,(info,pixels)=>{current=pixels;return {info,pixels};});
  words.set=function(source,offset){
   current.subarray=function(...args){reads++;return Uint8Array.prototype.subarray.apply(this,args);};
   return original.call(this,source,offset);
  };
  try{const patch=draw(clips,0).patch;return {patch,reads};}
  finally{delete words.set;}
 }
 const expected=run(baseline);
 assert.ok(expected.reads>0);
 assert.deepEqual(run(reuse),expected);
});
