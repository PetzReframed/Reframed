import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeLoadStringA} from '../../web/petz/native-load-string.js';

function fixture(text){
  const block=new Uint8Array(32+text.length*2),data=new DataView(block.buffer);data.setUint16(0,text.length,true);
  for(let i=0;i<text.length;i++)data.setUint16(2+i*2,text.charCodeAt(i),true);
  let leases=0;const world={findResource:()=>block,loadResource(){leases++;return block;},lockResource:()=>block,freeResource(){leases--;}};
  return {world,api:createNativeLoadStringA(world),get leases(){return leases;}};
}
test('ANSI string truncation terminates without changing trailing bytes; missing blocks clear only byte zero',()=>{
  const f=fixture('abcdef'),out=new Uint8Array(10).fill(0xa5);
  assert.equal(f.api.loadStringA({},0,out,4),3);assert.deepEqual([...out],[97,98,99,0,165,165,165,165,165,165]);
  f.world.findResource=()=>null;assert.equal(f.api.loadStringA({},0,out,4),0);assert.equal(out[0],0);assert.equal(out[1],98);assert.equal(f.leases,0);
});
test('non-ASCII uses explicit code-page encoding and malformed blocks release source leases',()=>{
  const f=fixture('\u20ac'),out=new Uint8Array(8);
  assert.throws(()=>f.api.loadStringA({},0,out,8),/encodeNativeLoadStringAnsi/);assert.equal(f.leases,0);
  f.world.encodeNativeLoadStringAnsi=value=>{assert.equal(value,'\u20ac');return new Uint8Array([128]);};
  assert.equal(f.api.loadStringA({},0,out,8),1);assert.deepEqual([...out.subarray(0,2)],[128,0]);
  f.world.lockResource=()=>new Uint8Array([255,255]);assert.throws(()=>f.api.loadStringA({},0,out,8),/bounded RT_STRING/);assert.equal(f.leases,0);
});
