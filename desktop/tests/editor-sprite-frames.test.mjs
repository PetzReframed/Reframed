import test from 'node:test';
import assert from 'node:assert/strict';
import {editToySprite,inspectToySprite,validateToySprite} from '../src/editor-sprites.js';

// A single named SPR sequence with a 24-byte descriptor per frame.
function sprite(frames,bits=32){
 const payload=19+frames.length*24+4;
 const bytes=new Uint8Array(payload+frames.reduce((n,f)=>n+4+f.runs.length,0));
 const view=new DataView(bytes.buffer),put=(at,n)=>view.setUint32(at,n,true);
 put(0,1);bytes.set([1,65,0],8);put(11,bits);put(15,frames.length);
 put(payload-4,bytes.length-payload);
 let pos=payload;
 for(const [i,{width,height=1,encoding=2,runs}] of frames.entries()){
  const at=19+24*i;
  view.setUint16(at+8,height,true);view.setUint16(at+10,width,true);
  put(at+12,pos-payload);put(at+20,encoding);
  put(pos,4+runs.length);bytes.set(runs,pos+4);pos+=4+runs.length;
 }
 return bytes;
}
const frame={sequence:'A',frame:0};
const encode=rgba=>Buffer.from(rgba).toString('base64');

test('a 32-bit sequence can mix opaque and blended BGR frames without changing their encoding',()=>{
 const bytes=sprite([{width:2,runs:[129,1,3,2,1]},{width:2,encoding:3,runs:[65,6,5,4,129,9,8,7]}]);
 const original=bytes.slice(),[group]=inspectToySprite(bytes,{}).sequences;
 assert.equal(group.format,'rgba');
 assert.deepEqual(group.frames.map(f=>f.encoding),[2,3]);
 const opaque=inspectToySprite(bytes,frame);
 assert.equal(opaque.encoding,2);
 assert.equal(opaque.pixels,encode([0,0,0,0,1,2,3,255]));
 const blended={...frame,frame:1};
 assert.deepEqual([...inspectToySprite(bytes,blended,null,true).rgba],[4,5,6,85,7,8,9,170]);
 const pixels=encode([10,20,30,255,0,0,0,0]);
 editToySprite(bytes,[{...opaque,pixels}]);
 validateToySprite(original,bytes);
 assert.equal(inspectToySprite(bytes,frame).pixels,pixels);
 assert.deepEqual([...bytes.slice(75,80)],[1,30,20,10,129]);
 assert.deepEqual(bytes.slice(80),original.slice(80));
 for(const alpha of [85,170]){
  const before=bytes.slice();
  assert.throws(()=>editToySprite(bytes,[{...opaque,pixels:encode([0,0,0,0,1,2,3,alpha])}]),/alpha/);
  assert.deepEqual(bytes,before);
 }
});

test('mode 2 handles maximum-length skips and literals at row edges',()=>{
 const rgb=Array(128).fill([3,2,1]).flat();
 const bytes=sprite([{width:129,height:2,runs:[0,...rgb,129,128,1,6,5,4]}]),original=bytes.slice();
 const row=inspectToySprite(bytes,frame);
 assert.equal(row.pixels,encode([...Array(128).fill([1,2,3,255]).flat(),...Array(129*4).fill(0),4,5,6,255]));
 editToySprite(bytes,[row]);
 assert.deepEqual(bytes,original);
 assert.throws(()=>inspectToySprite(sprite([{width:64,height:2,runs:[0,...rgb]}]),frame),/Invalid toy sprite/);
 assert.throws(()=>inspectToySprite(sprite([{width:1,runs:[1,3,2]}]),frame),/Invalid toy sprite/);
 assert.throws(()=>inspectToySprite(sprite([{width:1,runs:[1,3,2,1]}],8),frame),/encoding/);
});

test('the sprite budget counts all frames while base64 and dimension limits apply per picture',()=>{
 const sparse=height=>({width:512,height,runs:Array(height).fill([1,3,2,1,255,128,128,128]).flat()});
 const pictures=Array(64).fill(sparse(256)),bytes=sprite(pictures);
 assert.equal(inspectToySprite(bytes,{}).sequences[0].frames.length,64);
 assert.throws(()=>inspectToySprite(sprite([...pictures,sparse(1)]),{}),/Too many/);
 const wide=inspectToySprite(sprite([sparse(329)]),frame);
 assert.equal(wide.width,512);
 assert.throws(()=>inspectToySprite(sprite([sparse(330)]),frame),/900000/);
 assert.throws(()=>editToySprite(bytes,[wide]),/Too many/);
 assert.throws(()=>editToySprite(bytes,[{...wide,height:330}]),/900000/);
 assert.throws(()=>editToySprite(bytes,[{...wide,width:513}]),/512/);
 const tall=sprite([{width:1,height:512,runs:Array(512).fill([1,3,2,1]).flat()}]);
 const result=inspectToySprite(tall,frame);
 assert.equal(result.height,512);
 editToySprite(tall,[result]);
 assert.throws(()=>editToySprite(tall,[{...result,height:513}]),/512/);
});
