import test from 'node:test';import assert from 'node:assert/strict';
import {BROWSER_ANIMATION_PACKAGE_VERSION,packBrowserAnimation,unpackBrowserAnimation} from '../../web/shared/browser-animation-package.js';
// Animation packages on BDT files built here (no game file): the size, the version, a signature text, then frames of
// 14 bytes, five 16-bit values a ball, a count of size changes and four bytes each.
let seed=2024;const random=n=>{seed=Math.imul(seed,1103515245)+12345>>>0;return(seed>>>8)%n;};
const u16=x=>[x&255,x>>>8&255];
function animation(balls,frames,{version=15,text='PFM_[V4.015] (c) test',rows=()=>0}={}){
 const body=[...Buffer.from(text),0];let values=Array.from({length:balls*5},()=>random(65536));
 for(let f=0;f<frames;f++){
  values=values.map(x=>x+random(7)-3&65535); //small steps, wrapping at both ends now and then
  const n=rows(f);
  body.push(...Array.from({length:14},()=>random(256)),...values.flatMap(u16),...u16(n),...Array.from({length:n*4},()=>random(256)));
 }
 const size=6+body.length;return Uint8Array.from([size&255,size>>>8&255,size>>>16&255,size>>>24,...u16(version),...body]);
}
test('a version 15 animation packs and rebuilds byte for byte',()=>{
 for(const [balls,frames,rows] of[[67,9,f=>f%3],[3,1,()=>3],[1,40,()=>0],[256,2,f=>f*200]]){
  const bytes=animation(balls,frames,{rows}),packed=packBrowserAnimation(bytes,balls);
  assert.ok(packed,`${balls} balls`);assert.equal(packed[4],BROWSER_ANIMATION_PACKAGE_VERSION);assert.equal(packed.length,56+bytes.length);
  assert.deepEqual(unpackBrowserAnimation(packed),bytes);assert.deepEqual(unpackBrowserAnimation(packed,{verify:false}),bytes);
 }
 // the differences of values that do not move are zero: nine of the ten planes of a still animation are empty
 const still=animation(4,6);for(let f=1;f<6;f++)still.copyWithin(28+f*56+14,28+14,28+14+40);
 const sized=new DataView(still.buffer).getUint32(0,true),packed=packBrowserAnimation(still,4);
 assert.equal(sized,still.length);assert.deepEqual(unpackBrowserAnimation(packed),still);
 assert.ok(packed.subarray(packed.length-240).filter(x=>x).length<=40);
 // a view into a larger buffer packs and unpacks the same
 const bytes=animation(5,4),wide=new Uint8Array(bytes.length+11);wide.set(bytes,6);
 const inner=new Uint8Array(56+bytes.length+3);inner.set(packBrowserAnimation(bytes,5),2);
 assert.deepEqual(packBrowserAnimation(wide.subarray(6,6+bytes.length),5),inner.subarray(2,inner.length-1));
 assert.deepEqual(unpackBrowserAnimation(inner.subarray(2,inner.length-1)),bytes);
});
test('what the frame walk does not tile is not packed',()=>{
 const bytes=animation(67,5);
 assert.equal(packBrowserAnimation(animation(67,5,{version:11}),67),null);
 assert.equal(packBrowserAnimation(bytes.subarray(0,bytes.length-1),67),null); //the size field is not the length
 for(const balls of[0,257,1.5,undefined])assert.equal(packBrowserAnimation(bytes,balls),null);
 assert.equal(packBrowserAnimation(new Uint8Array(5),67),null);assert.equal(packBrowserAnimation([...bytes],67),null);
 // every candidate count of size changes is negative: no offset tiles
 const filled=Uint8Array.from({length:6+30+900},(_,i)=>i<6?[168,3,0,0,15,0][i]:i<36?65:255);
 assert.equal(new DataView(filled.buffer).getUint32(0,true),filled.length);assert.equal(packBrowserAnimation(filled,67),null);
});
test('a damaged package is refused, never rebuilt wrong',()=>{
 const bytes=animation(6,5,{rows:f=>f%2}),packed=packBrowserAnimation(bytes,6),reason=error=>typeof error.reason==='string';
 for(let length=0;length<packed.length;length++)assert.throws(()=>unpackBrowserAnimation(packed.subarray(0,length)),reason,`cut at ${length}`);
 assert.throws(()=>unpackBrowserAnimation(Uint8Array.from([...packed,0])),{reason:'corrupt'});
 for(let i=0;i<packed.length;i++){
  const bad=packed.slice();bad[i]^=1<<i%8;let out;
  try{out=unpackBrowserAnimation(bad);}catch(error){assert.ok(reason(error),`byte ${i}: ${error.stack}`);continue;}
  assert.deepEqual(out,bytes,`byte ${i}`);
 }
 const version=packed.slice();version[4]=2;assert.throws(()=>unpackBrowserAnimation(version),{reason:'version'});
 const digest=packed.slice();digest[30]^=255;assert.throws(()=>unpackBrowserAnimation(digest),{reason:'checksum'});
 assert.deepEqual(unpackBrowserAnimation(digest,{verify:false}),bytes);
 const plane=packed.slice();plane[plane.length-1]^=255;assert.throws(()=>unpackBrowserAnimation(plane),{reason:'checksum'});
 assert.throws(()=>unpackBrowserAnimation(bytes),{reason:'corrupt'});assert.throws(()=>unpackBrowserAnimation(undefined),{reason:'corrupt'});
});
