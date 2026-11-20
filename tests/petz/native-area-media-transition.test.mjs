import test from 'node:test';import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {updateNativeAreaMediaTransition} from '../../web/petz/native-area-media-transition.js';
function fixture(){const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),area=heap.hostServices.allocateNativePetConstruction(0xaf4),renderer=heap.hostServices.allocateNativePetConstruction(0xbc),d=new DataView(heap.bytes(area).buffer),r=new DataView(heap.bytes(renderer).buffer),world={global668e30:renderer};return{heap,area,renderer,d,r,world,run:()=>updateNativeAreaMediaTransition(area,world)};}
test('inactive request and unsupported transition mode leave renderer untouched',()=>{
 const f=fixture();f.r.setFloat32(0xb8,.8,true);f.run();assert.equal(f.r.getFloat32(0xb8,true),Math.fround(.8));
 f.d.setInt32(0x9c0,1,true);f.d.setInt32(0x9c4,2,true);f.run();assert.equal(f.d.getInt32(0x9c4,true),2);
});
test('fade-out changes media only below zero; fade-in completes only above one',()=>{
 const f=fixture();f.d.setInt32(0x9c4,2,true);f.d.setUint8(0x9c8,1);f.d.setFloat32(0x9d0,.5,true);f.d.setFloat32(0x9cc,.5,true);
 f.run();assert.equal(f.d.getUint8(0x9c8),1);assert.equal(f.r.getFloat32(0xb8,true),0);
 f.run();assert.equal(f.d.getInt32(0x6a4,true),1);assert.equal(f.d.getUint8(0x220),1);assert.equal(f.d.getUint8(0x9c9),1);
 f.run();f.run();assert.equal(f.d.getInt32(0x9c4,true),2);assert.equal(f.r.getFloat32(0xb8,true),1);
 f.run();assert.equal(f.d.getInt32(0x9c4,true),0);assert.equal(f.d.getUint8(0x9c9),0);
});
test('mode two applies even invalid request and reloads state after backdrop callback; mode four clears itself',()=>{
 const f=fixture(),source={};f.heap.writePointer(f.area,0x69c,source);f.d.setInt32(0x9c0,2,true);f.d.setInt32(0x9c4,2,true);
 f.world.setNativeAreaMediaBackdrop48df40=(renderer,bitmap)=>{assert.equal(renderer,f.renderer);assert.equal(bitmap,source);f.d.setInt32(0x6a4,0,true);};
 f.run();assert.equal(f.d.getUint8(0x220),0);assert.equal(f.d.getInt32(0x9c0,true),2);assert.equal(f.d.getInt32(0x9c4,true),0);
 f.d.setInt32(0x9c0,4,true);f.run();assert.equal(f.d.getInt32(0x9c0,true),0);
});
test('nonnull backdrop with missing platform dependencies retains native state writes and pending request',()=>{
 const f=fixture();f.heap.writePointer(f.area,0x698,{});f.d.setInt32(0x9c0,4,true);f.d.setInt32(0x9c4,1,true);f.d.setFloat32(0x9cc,.7,true);
 assert.throws(f.run,/getNativeFilmstripFrameStackBytes/);assert.equal(f.d.getInt32(0x6a4,true),0);assert.equal(f.d.getFloat32(0x9cc,true),0);assert.equal(f.d.getInt32(0x9c4,true),1);assert.equal(f.d.getInt32(0x9c0,true),4);
});
test('unordered x87 fade-out selects requested state and stores binary32 after each arithmetic step',()=>{
 const f=fixture();f.d.setInt32(0x9c4,3,true);f.d.setUint8(0x9c8,1);f.d.setFloat32(0x9cc,NaN,true);f.run();assert.equal(f.d.getInt32(0x6a4,true),2);assert.equal(f.r.getFloat32(0xb8,true),0);
 f.d.setUint8(0x9c8,1);f.d.setUint8(0x9c9,1);f.d.setFloat32(0x9cc,.1,true);f.d.setFloat32(0x9d0,.3,true);
 const value=Math.fround(Math.fround(.3)+Math.fround(Math.fround(.1)-Math.fround(.3)));f.run();assert.equal(f.r.getFloat32(0xb8,true),value);
});

test('completed cloud request leaves area fade zero but preserves renderer one through idle updates',()=>{for(const mode of[2,4]){const f=fixture();f.d.setInt32(0x9c0,mode,true);f.d.setInt32(0x9c4,3,true);f.d.setFloat32(0x9cc,.75,true);f.d.setUint8(0x9c9,1);f.r.setFloat32(0xb8,1,true);f.run();assert.equal(f.d.getInt32(0x6a4,true),2);assert.equal(f.d.getFloat32(0x9cc,true),0);assert.equal(f.d.getInt32(0x9c4,true),0);assert.equal(f.d.getUint8(0x9c9),0);assert.equal(f.r.getFloat32(0xb8,true),1);if(mode===4){assert.equal(f.d.getInt32(0x9c0,true),0);f.run();assert.equal(f.d.getFloat32(0x9cc,true),0);assert.equal(f.r.getFloat32(0xb8,true),1);}}});
