import test from 'node:test';import assert from 'node:assert/strict';
import {BROWSER_SPRITE_PACKAGE_VERSION,packBrowserSprite,unpackBrowserSprite} from '../../web/shared/browser-sprite-package.js';
// Sprite packages on sprites built here (no game file): the layout is the one the walk reads (a table of sequence
// offsets; a sequence's name, frame records and payload; a frame's length, commands and literal pixels).
const u32=x=>[x&255,x>>>8&255,x>>>16&255,x>>>24&255];
let seed=12345;const random=n=>{seed=Math.imul(seed,1103515245)+12345>>>0;return(seed>>>8)%n;};
// A frame's bytes from its pixels (null: transparent; a palette index; or [b, g, r]), in runs of at most `most`.
function frame(enc,w,h,pixels,most=enc===3?63:127){
 assert.equal(pixels.length,w*h);const out=[];
 for(let i=0;i<pixels.length;){
  const clear=pixels[i]===null;let n=1;while(i+n<pixels.length&&n<most&&(pixels[i+n]===null)===clear)n++;
  if(enc===3)out.push(n&63|(clear?0:(i%3+1)<<6));else out.push(n&127|(clear?0x80:0));
  if(!clear)for(let k=0;k<n;k++)out.push(...[pixels[i+k]].flat());
  i+=n;
 }
 return{enc,w,h,data:[...u32(out.length+4),...out]};
}
function sprite(sequences){
 const blobs=sequences.map(({name='',frames})=>{
  const records=[],payload=[];
  for(const {enc,w,h,data=[]} of frames){
   const record=new Uint8Array(24),view=new DataView(record.buffer);
   view.setUint16(8,h,true);view.setUint16(10,w,true);view.setUint32(12,payload.length,true);view.setUint32(20,enc,true);
   records.push(...record);payload.push(...data);
  }
  return[...(name?[name.length,...Buffer.from(name),0]:[0]),0,0,0,0,...u32(frames.length),...records,...u32(payload.length),...payload];
 });
 const starts=[];let at=0;for(const blob of blobs){starts.push(at);at+=blob.length;}
 return Uint8Array.from([...u32(blobs.length),...starts.flatMap(u32),...blobs.flat()]);
}
const holes=(w,h,colour)=>Array.from({length:w*h},(_,i)=>i%w<2||random(5)===0?null:colour(i));
// G noise with B and R fixed (predictor 0 wins), B and R following G (predictor 1), and a frame equal to the one
// before (predictor 2); an 8-bit frame between colour frames; coding 3 frames; records that are not frames.
function mixed(){
 const w=13,h=9,plain=(a=w,b=h)=>holes(a,b,()=>[40,random(256),200]),green=holes(w,h,()=>{const g=random(200);return[g+17,g,g+50];}),again=plain(),third=plain();
 return sprite([
  {name:'WALK',frames:[frame(2,w,h,plain()),frame(2,w,h,green),{enc:5,w:3,h:3},frame(2,w,h,again),frame(2,w,h,again),frame(2,5,4,plain(5,4))]},
  {frames:[frame(1,w,h,holes(w,h,()=>random(256))),{enc:2,w:0,h:7},frame(3,w,h,third),frame(3,w,h,third)]},
 ]);
}
const predictors=packed=>{const view=new DataView(packed.buffer),at=60+view.getUint32(12,true)+view.getUint32(16,true);return[...packed.subarray(at,at+view.getUint32(20,true))];};
test('a sprite with 24-bit frames packs and rebuilds byte for byte, each predictor in use',()=>{
 const bytes=mixed(),packed=packBrowserSprite(bytes);
 assert.ok(packed);assert.equal(packed[4],BROWSER_SPRITE_PACKAGE_VERSION);
 assert.deepEqual(predictors(packed),[0,1,0,2,0,0,2]);
 assert.deepEqual(unpackBrowserSprite(packed),bytes);
 assert.deepEqual(unpackBrowserSprite(packed,{verify:false}),bytes);
 // a view into a larger buffer packs and unpacks the same
 const wide=new Uint8Array(bytes.length+7);wide.set(bytes,3);const inner=new Uint8Array(packed.length+9);inner.set(packed,5);
 assert.deepEqual(packBrowserSprite(wide.subarray(3,3+bytes.length)),packed);
 assert.deepEqual(unpackBrowserSprite(inner.subarray(5,5+packed.length)),bytes);
});
test('the longest runs of each coding rebuild',()=>{
 const w=300,h=3,row=colour=>Array.from({length:w*h},(_,i)=>i%w<130?colour(i):null);
 const bytes=sprite([{name:'A',frames:[frame(2,w,h,row(i=>[i&255,i>>1&255,i>>2&255]),128),frame(3,w,h,row(i=>[random(256),i&255,7]),64),frame(1,w,h,row(i=>i&255),128)]}]);
 const packed=packBrowserSprite(bytes);assert.ok(packed);assert.deepEqual(unpackBrowserSprite(packed),bytes);
});
test('what the walk does not cover, and a sprite without 24-bit pixels, is not packed',()=>{
 const w=6,h=4,eight=sprite([{name:'P',frames:[frame(1,w,h,holes(w,h,()=>random(256)))]}]),bytes=mixed();
 assert.equal(packBrowserSprite(eight),null);
 assert.equal(packBrowserSprite(sprite([{frames:[frame(2,w,h,Array(w*h).fill(null))]}])),null); //colour frames, no literal pixel
 assert.equal(packBrowserSprite(new Uint8Array(0)),null);assert.equal(packBrowserSprite(Uint8Array.from({length:300},()=>random(256))),null);
 assert.equal(packBrowserSprite(bytes.subarray(0,bytes.length-1)),null);assert.equal(packBrowserSprite('sprite'),null);
 const short=sprite([{frames:[{...frame(2,w,h,holes(w,h,i=>[i,i,i])),h:h+1}]}]);assert.equal(packBrowserSprite(short),null); //the frame ends before its area
 const fourth=sprite([{frames:[{...frame(2,w,h,holes(w,h,i=>[i,i,i])),enc:4}]}]);assert.equal(packBrowserSprite(fourth),null);
 const twice=sprite([{frames:[frame(2,w,h,holes(w,h,i=>[i,i,i]))]},{frames:[frame(2,w,h,holes(w,h,i=>[i,i,i]))]}]);
 new DataView(twice.buffer).setUint32(8,0,true);assert.equal(packBrowserSprite(twice),null); //two sequences at one offset
});
test('a damaged package is refused, never rebuilt wrong',()=>{
 const bytes=mixed(),packed=packBrowserSprite(bytes),reason=error=>typeof error.reason==='string';
 for(let length=0;length<packed.length;length++)assert.throws(()=>unpackBrowserSprite(packed.subarray(0,length)),reason,`cut at ${length}`);
 assert.throws(()=>unpackBrowserSprite(Uint8Array.from([...packed,0])),{reason:'corrupt'});
 for(let i=0;i<packed.length;i++){
  const bad=packed.slice();bad[i]^=1<<i%8;let out;
  try{out=unpackBrowserSprite(bad);}catch(error){assert.ok(reason(error),`byte ${i}: ${error.stack}`);continue;}
  assert.deepEqual(out,bytes,`byte ${i}`);
 }
 const version=packed.slice();version[4]=2;assert.throws(()=>unpackBrowserSprite(version),{reason:'version'});
 const digest=packed.slice();digest[30]^=255;assert.throws(()=>unpackBrowserSprite(digest),{reason:'checksum'});
 assert.deepEqual(unpackBrowserSprite(digest,{verify:false}),bytes);
 const plane=packed.slice();plane[plane.length-1]^=255;assert.throws(()=>unpackBrowserSprite(plane),{reason:'checksum'});
 assert.throws(()=>unpackBrowserSprite(bytes),{reason:'corrupt'});assert.throws(()=>unpackBrowserSprite(null),{reason:'corrupt'});
});
