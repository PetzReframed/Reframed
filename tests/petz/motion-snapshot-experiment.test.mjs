import assert from 'node:assert/strict';
import test from 'node:test';
import {snapshotVariants} from './bench_motion_snapshot.mjs';

test('snapshot candidates preserve BGR bytes for unaligned native rows, padding and loan reuse',()=>{
 const variants=snapshotVariants();
 for(const topDown of [false,true])for(let w=8;w<=27;w++){
  const info={width:37,height:12,stride:112,topDown};
  const backing=new Uint8Array(12*112+7);
  for(let i=0;i<backing.length;i++)backing[i]=(i^(i>>>7))&255;
  const pixels=backing.subarray(3,3+12*112),rect=[5,3,5+w,11];
  const expected=[];
  for(let y=3;y<11;y++)for(let x=15;x<(5+w)*3;x++)expected.push(pixels[(topDown?y:11-y)*112+x]);
  for(const snap of Object.values(variants)){
   const storage=new Uint8Array(expected.length+11).fill(197),loan=storage.subarray(5,5+expected.length);
   assert.equal(snap(info,pixels,rect,loan),loan);
   assert.deepEqual([...loan],expected);
   assert.equal(storage[4],197);assert.equal(storage.at(-6),197);
  }
 }
});

test('short native storage and delegated row readers preserve stock results and observations',()=>{
 for(const kind of ['short','delegated','metadata','alias','byteOffset']){
  const results=[];
  for(const snap of Object.values(snapshotVariants())){
   const stride=80,height=9,rect=[3,2,24,8],log=[];
   const pixels=new Uint8Array(kind==='short'?399:stride*height);
   for(let i=0;i<pixels.length;i++)pixels[i]=(i*31)&255;
   if(kind==='delegated')pixels.subarray=function(a,b){log.push([a,b]);return Uint8Array.prototype.subarray.call(this,a,b);};
   if(kind==='byteOffset')Object.defineProperty(pixels,'byteOffset',{get(){throw Error('Unexpected offset observation');}});
   const info={width:26,stride,height,topDown:true};
   if(kind==='metadata')Object.defineProperty(info,'stride',{get(){log.push('stride');return stride;}});
   const loan=kind==='alias'?pixels.subarray(30,30+21*6*3):new Uint8Array(21*6*3).fill(192);
   const output=snap(info,pixels,rect,loan);
   results.push({bytes:[...output],log});
  }
  for(const result of results.slice(1))assert.deepEqual(result,results[0],kind);
 }
});
