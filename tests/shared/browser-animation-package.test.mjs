import test from 'node:test';import assert from 'node:assert/strict';
import {BROWSER_ANIMATION_PACKAGE_VERSION,packBrowserAnimation,unpackBrowserAnimation} from '../../web/shared/browser-animation-package.js';
// Animation packages on BDT files built here (no game file): the size, the version, a signature text, then frames of
// 14 bytes, five (v14/v15) or three (v11) 16-bit values a ball, a count of size changes and four bytes each.
let seed=2024;const random=n=>{seed=Math.imul(seed,1103515245)+12345>>>0;return(seed>>>8)%n;};
const u16=x=>[x&255,x>>>8&255];
function animation(balls,frames,{version=15,fields=version===11?3:5,text='PFM_[V4.015] (c) test',rows=()=>0}={}){
 const body=[...Buffer.from(text),0];let values=Array.from({length:balls*fields},()=>random(65536));
 for(let f=0;f<frames;f++){
  values=values.map(x=>x+random(7)-3&65535); //small steps, wrapping at both ends now and then
  const n=rows(f);
  body.push(...Array.from({length:14},()=>random(256)),...values.flatMap(u16),...u16(n),...Array.from({length:n*4},()=>random(256)));
 }
 const size=6+body.length;return Uint8Array.from([size&255,size>>>8&255,size>>>16&255,size>>>24,...u16(version),...body]);
}
test('version 14 and version 15 animations pack into PZAN v1 and rebuild byte for byte',()=>{
 assert.equal(BROWSER_ANIMATION_PACKAGE_VERSION,1);
 for(const version of[15,14])for(const [balls,frames,rows] of[[67,9,f=>f%3],[120,4,f=>f%2],[3,1,()=>3],[1,40,()=>0],[256,2,f=>f*200]]){
  const bytes=animation(balls,frames,{version,rows}),packed=packBrowserAnimation(bytes,balls);
  assert.ok(packed,`v${version} ${balls} balls`);assert.equal(packed[4],BROWSER_ANIMATION_PACKAGE_VERSION);assert.equal(packed.length,56+bytes.length);
  const rebuilt=unpackBrowserAnimation(packed);
  assert.equal(rebuilt[4],version);assert.deepEqual(rebuilt,bytes);assert.deepEqual(unpackBrowserAnimation(packed,{verify:false}),bytes);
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
test('a version 11 animation packs into PZAN v2 with six delta planes and up to 350 balls',()=>{
 for(const [balls,frames,rows] of[[67,8,f=>f%3],[16,5,()=>1],[1,12,()=>0],[350,2,f=>f*100]]){
  const bytes=animation(balls,frames,{version:11,text:'PFM_[V1.011] (c) test',rows}),packed=packBrowserAnimation(bytes,balls);
  assert.ok(packed,`v11 ${balls} balls`);assert.equal(packed[4],2);assert.equal(packed.length,56+bytes.length);
  const rebuilt=unpackBrowserAnimation(packed);
  assert.equal(rebuilt[4],11);assert.deepEqual(rebuilt,bytes);assert.deepEqual(unpackBrowserAnimation(packed,{verify:false}),bytes);
 }
 // six planes of 4*6 = 24 bytes each (144 bytes total), so unchanged frames 1..5 leave at most frame 0's 24 bytes nonzero
 const text='PFM_[V1.011] (c) test',first=6+text.length+1,frameLen=14+4*6+2;
 const still=animation(4,6,{version:11,text});for(let f=1;f<6;f++)still.copyWithin(first+f*frameLen+14,first+14,first+14+24);
 const packed=packBrowserAnimation(still,4);
 assert.equal(packed[4],2);assert.deepEqual(unpackBrowserAnimation(packed),still);
 assert.ok(packed.subarray(packed.length-144).filter(x=>x).length<=24);
 // unaligned view into a larger buffer
 const bytes=animation(9,3,{version:11}),wide=new Uint8Array(bytes.length+7);wide.set(bytes,3);
 const inner=new Uint8Array(56+bytes.length+5);inner.set(packBrowserAnimation(bytes,9),1);
 assert.deepEqual(packBrowserAnimation(wide.subarray(3,3+bytes.length),9),inner.subarray(1,inner.length-4));
 assert.deepEqual(unpackBrowserAnimation(inner.subarray(1,inner.length-4)),bytes);
 // exact delta-plane layout for a 1-ball, 2-frame v11 BDT: frame 0 [0x0102, 0x0304, 0xfffe], frame 1 [0x0105, 0x0300, 0x0001]
 const smallV11=Uint8Array.from([
  6+3+22+22,0,0,0, 11,0, 111,100,0,
  0,0,0,0,0,0,0,0,0,0,0,0, 1,0, 0x02,0x01, 0x04,0x03, 0xfe,0xff, 0,0,
  0,0,0,0,0,0,0,0,0,0,0,0, 2,0, 0x05,0x01, 0x00,0x03, 0x01,0x00, 0,0,
 ]);
 const packedSmall=packBrowserAnimation(smallV11,1),headerView=new DataView(packedSmall.buffer);
 assert.deepEqual([...packedSmall.subarray(0,8)],[0x50,0x5a,0x41,0x4e,2,0,0,0]);
 assert.deepEqual([8,12,16,20].map(at=>headerView.getUint32(at,true)),[53,9,1,2]);
 // 6 planes * 2 frames = 12 bytes at the end: [xLo0, xLo1, xHi0, xHi1, yLo0, yLo1, yHi0, yHi1, zLo0, zLo1, zHi0, zHi1]
 // deltas are x (+0x0102, +0x0003), y (+0x0304, 0xfffc) and z (+0xfffe, +0x0003)
 assert.deepEqual([...packedSmall.subarray(packedSmall.length-12)],[
  0x02,0x03, 0x01,0x00,
  0x04,0xfc, 0x03,0xff,
  0xfe,0x03, 0xff,0x00,
 ]);
 assert.deepEqual(unpackBrowserAnimation(packedSmall),smallV11);
});
test('what the frame walk does not tile is not packed',()=>{
 const bytes=animation(67,5),v14=animation(120,3,{version:14}),v11=animation(67,5,{version:11});
 for(const badVersion of[0,10,12,13,16])assert.equal(packBrowserAnimation(animation(67,5,{version:badVersion,fields:5}),67),null);
 assert.equal(packBrowserAnimation(bytes.subarray(0,bytes.length-1),67),null); //the size field is not the length
 for(const balls of[0,257,1.5,undefined])assert.equal(packBrowserAnimation(bytes,balls),null);
 for(const balls of[0,257,350])assert.equal(packBrowserAnimation(v14,balls),null);
 for(const balls of[0,351,1.5,undefined])assert.equal(packBrowserAnimation(v11,balls),null);
 assert.equal(packBrowserAnimation(new Uint8Array(5),67),null);assert.equal(packBrowserAnimation([...bytes],67),null);
 // a zero-frame BDT (header and signature only) has no frames to delta-pack
 const emptyText=[...Buffer.from('empty'),0],emptySize=6+emptyText.length;
 const emptyBdt=Uint8Array.from([emptySize,0,0,0,11,0,...emptyText]);
 assert.equal(packBrowserAnimation(emptyBdt,16),null);
 // every candidate count of size changes is negative: no offset tiles
 const filled=Uint8Array.from({length:6+30+900},(_,i)=>i<6?[168,3,0,0,15,0][i]:i<36?65:255);
 assert.equal(new DataView(filled.buffer).getUint32(0,true),filled.length);assert.equal(packBrowserAnimation(filled,67),null);
});
test('a damaged package is refused, never rebuilt wrong',()=>{
 const reason=error=>typeof error.reason==='string';
 for(const [version,balls] of[[15,6],[14,8],[11,7]]){
  const bytes=animation(balls,5,{version,rows:f=>f%2}),packed=packBrowserAnimation(bytes,balls);
  for(let length=0;length<packed.length;length++)assert.throws(()=>unpackBrowserAnimation(packed.subarray(0,length)),reason,`v${version} cut at ${length}`);
  assert.throws(()=>unpackBrowserAnimation(Uint8Array.from([...packed,0])),{reason:'corrupt'});
  for(let i=0;i<packed.length;i++){
   const bad=packed.slice();bad[i]^=1<<i%8;let out;
   try{out=unpackBrowserAnimation(bad);}catch(error){assert.ok(reason(error),`v${version} byte ${i}: ${error.stack}`);continue;}
   assert.deepEqual(out,bytes,`v${version} byte ${i}`);
  }
  for(const badVer of[0,3,15,255]){
   const ver=packed.slice();ver[4]=badVer;assert.throws(()=>unpackBrowserAnimation(ver),{reason:'version'});
  }
  // swapping package version 1 <-> 2 must refuse (corrupt or checksum), never rebuild wrong bytes
  const swapped=packed.slice();swapped[4]=packed[4]===1?2:1;
  assert.throws(()=>unpackBrowserAnimation(swapped),e=>e.reason==='corrupt'||e.reason==='checksum');
  const overBalls=packed.slice();
  new DataView(overBalls.buffer).setUint32(16,packed[4]===1?257:351,true);
  assert.throws(()=>unpackBrowserAnimation(overBalls),{reason:'corrupt'});
  const digest=packed.slice();digest[30]^=255;assert.throws(()=>unpackBrowserAnimation(digest),{reason:'checksum'});
  assert.deepEqual(unpackBrowserAnimation(digest,{verify:false}),bytes);
  const plane=packed.slice();plane[plane.length-1]^=255;assert.throws(()=>unpackBrowserAnimation(plane),{reason:'checksum'});
  assert.throws(()=>unpackBrowserAnimation(bytes),{reason:'corrupt'});
 }
 assert.throws(()=>unpackBrowserAnimation(undefined),{reason:'corrupt'});
});
