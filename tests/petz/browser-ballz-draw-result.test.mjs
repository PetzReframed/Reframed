import test from 'node:test';
import assert from 'node:assert/strict';
import {prepareDrawResult} from '../../web/petz/browser-ballz-draw-result.js';

function fixture(topDown=false){
 const slot=new SharedArrayBuffer(160),words=new Int32Array(slot),bytes=new Uint8Array(slot);
 const raw=new Uint8Array(16),scan=new Uint8Array(20);
 const nodes=new Map([[1,{raw}],[2,{raw:scan}]]);
 const layout=Int32Array.of(1,0,3,10,2,10,2,16);
 const globals={global663488:{node:2,offset:2},global66348c:2};
 const area={left:-1,top:0,width:5,height:2};
 const pixels=new Uint8Array(104).fill(13).subarray(3,99);
 const info={bitsPerPixel:24,width:7,height:4,stride:24,topDown};
 const mapping={pixels,info,ox:2,oy:1,row:(x,y)=>(topDown?y+1:2-y)*24+(x+2)*3};
 // Two lines touched, one left in the scanline count. The first change
 // has two bytes of alignment padding before the scanline record.
 words.set([0,-1,0,5,2,2,1,0,0,1,0,132]);
 bytes.set([1,1,1,1,0,0,1,0,0,1],48);
 for(let i=0;i<30;i++)bytes[58+i]=i+1;
 words.set([0,3,2],22);
 bytes.set([41,42],100);
 words.set([4,0,16],26);
 bytes.fill(77,116,132);
 Atomics.store(words,0,5);
 const pen={},tokens=[],world={global665620:17},heap={token:value=>tokens.push(value)};
 let live=true;
 const job={slot,sequence:5,layout,nodes,globals,area,mapping,valid:()=>live};
 return {job,words,bytes,raw,scan,pixels,world,tokens,pen,expire(){live=false;},
  commit:packet=>packet.commit(world,heap,pen)};
}

function untouched(f){
 assert.deepEqual(f.tokens,[]);
 assert.equal(f.world.global665620,17);
 assert.deepEqual(f.raw,new Uint8Array(16));
 assert.deepEqual(f.scan,new Uint8Array(20));
 assert.deepEqual(new Uint8Array(f.pixels.buffer),new Uint8Array(104).fill(13));
}

for(const topDown of [true,false])test('one pen token and ordered changes on a padded '+(topDown?'top-down':'bottom-up')+' bitmap',()=>{
 const f=fixture(topDown),packet=prepareDrawResult(f.job);
 const expected=new Uint8Array(104).fill(13);
 expected.set([1,2,3,4,5,6,7,8,9,10,11,12],3+(topDown?24:48)+3);
 expected.set([19,20,21],3+(topDown?48:24)+6);
 expected.set([28,29,30],3+(topDown?48:24)+15);
 const preview=f.pixels.slice();
 packet.paint(preview);
 assert.deepEqual(preview,expected.subarray(3,99));
 const changes=packet.changes;
 assert.deepEqual(changes.map(change=>change.packed),[3,10]);
 changes[0].value.fill(0);
 untouched(f);
 assert.equal(f.commit(packet),true);
 assert.equal(f.commit(packet),false);
 assert.equal(f.tokens.length,1);
 assert.equal(f.tokens[0],f.pen);
 assert.equal(f.world.global665620,1);
 const raw=new Uint8Array(16);
 raw.set([41,42],6);
 assert.deepEqual(f.raw,raw);
 assert.deepEqual(f.scan,new Uint8Array(20).fill(77,2,18));
 assert.deepEqual(new Uint8Array(f.pixels.buffer),expected);
});

test('incomplete, late or malformed draws cannot apply even a valid first change',()=>{
 for(const [index,value] of [
  [0,0],[0,-5],[0,4],[1,1],[3,6],[5,0],[5,3],[6,3],[6,-1],[7,-1],[7,17],[7,1],[8,1],[9,2],[10,1],
  [11,84],[11,104],[11,112],[11,131],[11,128],[11,164],
  [22,-4],[22,1],[23,-1],[24,0],[24,8],[26,0],[26,8],[27,1],[28,15]
 ]){
  const f=fixture();
  f.words[index]=value;
  assert.equal(prepareDrawResult(f.job),null,'word '+index+' = '+value);
  untouched(f);
 }
});

test('reject malformed masks, mapping, scanline storage and trailing records before touching native state',()=>{
 for(const change of [
  f=>{f.bytes[51]=2;},f=>{f.bytes[57]=128;},
  f=>{f.job.slot=new SharedArrayBuffer(44);},
  f=>{f.job.mapping.info.stride=20;},f=>{f.job.mapping.oy=0.5;},
  f=>{f.job.mapping.ox=1;},f=>{f.job.mapping.ox=3;},
  f=>{f.job.layout[6]=-1;},f=>{f.job.globals.global663488.offset=1;},
  f=>{f.job.nodes.get(2).raw=new Uint8Array(17);},
  f=>{f.words[11]=148;f.words.set([0,0,1],33);}
 ]){
  const f=fixture();
  change(f);
  assert.equal(prepareDrawResult(f.job),null);
  untouched(f);
 }
});

test('a changed scene, sequence, bitmap or final allocation cancels the entire prepared draw',()=>{
 for(const change of [
  f=>f.expire(),f=>Atomics.store(f.words,0,6),
  f=>{f.job.mapping.pixels=f.pixels.slice();},f=>{f.job.mapping.info.height++;},
  f=>{f.job.mapping.info.topDown=true;},f=>{f.job.mapping.ox++;},
  f=>{f.job.nodes.get(2).raw=f.scan.slice();}
 ]){
  const f=fixture(),packet=prepareDrawResult(f.job);
  change(f);
  assert.equal(f.commit(packet),false);
  untouched(f);
 }
});
