import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeAdoptionStarterToyConstruction,nativeStarterToyKind} from '../../web/petz/native-adoption-starter-toy-construction.js';
import {createNativeAutoRollingBall,nativeAxisRotation,nativeRotationTimes,nativeRotationTransposeTimes,nativeOrthogonalize,nativeRotationFudgers,isNativeAutoRollingBallTable} from '../../web/petz/native-auto-rolling-ball.js';

const module={container:'Toyz/Auto-Rolling Ball.toy',sha256:'6a20731506cbcf6009b419d76918a159bf1fc8fe7f5ca40e1f4eb0cf1f116516'};
function fixture(randoms=[]){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(0xa5)}),world={...heap.hostServices,nextUnixTime:()=>1,nextRandom:()=>randoms.shift()??0,getNativeNullSprite:()=>null};
 const actor=createNativeAdoptionStarterToyConstruction(world).construct(world.allocateNativePetConstruction(0x3d1c),'autoroll',module);
 const bytes=heap.bytes(actor),data=new DataView(bytes.buffer,bytes.byteOffset,bytes.length);
 return{heap,world,actor,s:actor.execution,data};
}
const naive=(x,y)=>Array.from({length:9},(_,n)=>{const i=Math.floor(n/3),j=n%3;return x[i*3]*y[j]+x[i*3+1]*y[3+j]+x[i*3+2]*y[6+j];});

// 10001110: 0x3d1c bytes, module tables only, head 3d10, flags, one rand for the heading and identity orientation.
test('Auto-Rolling Ball constructs the module tail with one heading draw',()=>{
 const f=fixture([4*5]);
 assert.equal(nativeStarterToyKind(f.s.field0),'autoroll');assert.ok(isNativeAutoRollingBallTable(f.s.field0));
 assert.deepEqual([f.s.field0.rva,f.s.field3430.field0.rva,f.s.field364c.field0.rva,f.s.field3d10.field0.rva],[0x4530,0x44fc,0x44ec,0x44dc]);
 assert.deepEqual([f.s.field130.field4,f.s.field3434.field4],[0x3be0,0x8dc]);
 assert.equal(f.data.getFloat64(0x3bd8,true),2,'heading is rand%6 - 3');
 assert.deepEqual(Array.from({length:9},(_,i)=>f.data.getFloat64(0x3cb8+i*8,true)),[1,0,0,0,1,0,0,0,1]);
 assert.deepEqual([f.s.field3c68,f.s.field3c6c,f.s.field366c,f.s.flag366a,f.s.field3c74,f.s.field3ca4],[0,0,5,1,1000,1]);
 for(const o of [0x3d00,0x3d04,0x3d08])assert.equal(f.data.getInt32(o,true),0);assert.equal(f.data.getUint8(0x3d0c),0);
 assert.throws(()=>createNativeAdoptionStarterToyConstruction(f.world).construct(f.world.allocateNativePetConstruction(0x3d1c),'autoroll'),/module-only/);
});
test('AxisRotate/AsRotation build the rotation about the normalised axis and fall back to identity',()=>{
 const m=nativeAxisRotation([0,0,2],Math.PI/2);
 [0,1,0,-1,0,0,0,0,1].forEach((x,i)=>assert.ok(Math.abs(m[i]-x)<1e-15,`m${i}`));
 assert.deepEqual(nativeAxisRotation([0,0,1],0.00005),[1,0,0,0,1,0,0,0,1]);assert.deepEqual(nativeAxisRotation([0,0.00001,0],1),[1,0,0,0,1,0,0,0,1]);
});
test('4762c0 and 4763e0 products match the plain products for exact values',()=>{
 const a=[1,2,3,4,5,6,7,8,9],b=[9,8,7,6,5,4,3,2,1],t=[1,4,7,2,5,8,3,6,9];
 assert.deepEqual(nativeRotationTimes(a,b),naive(a,b));assert.deepEqual(nativeRotationTransposeTimes(a,b),naive(t,b));
});
test('Orthogonalize keeps identity and pulls a skewed rotation back towards orthonormal',()=>{
 assert.deepEqual(nativeOrthogonalize([1,0,0,0,1,0,0,0,1],2),[1,0,0,0,1,0,0,0,1]);
 const skew=nativeAxisRotation([1,1,0],0.7).map((x,i)=>x*(i<3?1.01:1)),error=m=>Math.abs(Math.hypot(m[0],m[1],m[2])-1);
 assert.ok(error(nativeOrthogonalize(skew,2))<error(skew)/10);
});
test('ConvertTo turns an orientation into the three signed fudger bytes',()=>{
 assert.deepEqual(nativeRotationFudgers([1,0,0,0,1,0,0,0,1]),[0,0,0]);
 // A quarter turn about y: M02 = sin, M00 = cos gives C = pi/2, so p6 = round(-A*K) = 0, p7 = -round(-C*K) = 64.
 const m=nativeAxisRotation([0,1,0],-Math.PI/2);assert.deepEqual(nativeRotationFudgers(m),[0,64,0]);
 assert.deepEqual(nativeRotationFudgers(nativeAxisRotation([1,0,0],Math.PI)),[-128,0,0]);
});
test('+19c picks a new heading only when stopped, and clears the ramp, drift and sound countdown',()=>{
 const f=fixture([0,4*4]);f.data.setFloat64(0x3ca8,3,true);f.data.setFloat64(0x3cb0,0.1,true);f.data.setInt32(0x3d08,7,true);
 const calls=[];const api=createNativeAutoRollingBall(f.world,(a,t,slot,...args)=>{calls.push(slot);if(slot===0x27c)return 0;if(slot===0x18c)return 0;});
 f.world.notifyNativeToyPickup=()=>{};f.world.global66a338={};f.data.setFloat64(0x3bd0,0,true);
 api.release(f.actor,0,0);
 assert.equal(f.data.getFloat64(0x3bd8,true),1,'rand%6 - 3');assert.equal(f.data.getFloat64(0x3ca8,true),0);assert.equal(f.data.getFloat64(0x3cb0,true),0);assert.equal(f.data.getInt32(0x3d08,true),0);
 assert.ok(calls.includes(0x110),'EdibleSprite release ran first');
});
