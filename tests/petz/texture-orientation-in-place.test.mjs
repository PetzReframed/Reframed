import test from 'node:test';
import assert from 'node:assert/strict';
import {rotateNativeAddedOffset,rotateHeadPoint,rotateNativeActorPoint,rotateNativeAddedOffsetInPlace,rotateHeadPointInPlace,rotateNativeActorPointInPlace} from '../../web/shared/texture-orientation.js';

// The Ballz pen and paint kernels rotate their points in place (native-ballz-draw-kernel.js). Each in-place form must
// give the array form's result for every signed 32-bit point it can be given, and fail where the array form fails.
const rng=seed=>()=>((seed=Math.imul(seed^(seed>>>15),0x2c1b3c6d)+0x6d2b79f5|0)>>>0)/4294967296;
const r=rng(1114),int32=()=>r()<0.25?((r()*65536)|0)-32768:(r()*4294967296)|0,byte=()=>((r()*256)|0)-128;
// Angles: mostly valid, sometimes 128 (valid for head and actor), sometimes out of range or not integers.
const angle=()=>{const k=r();return k<0.8?((r()*257)|0)-128:k<0.85?128:k<0.9?0:k<0.95?129+((r()*1000)|0):-129-((r()*1000)|0);};
const outcome=f=>{try{return{value:Array.from(f())};}catch(error){return{error:error.message};}};

test('the in-place rotations give the array forms\' points and failures',()=>{
 const xyz=new Int32Array(3);
 for(let i=0;i<200000;i++){
  const p=[int32(),int32(),int32()],o=[byte(),byte(),byte()],h=[angle(),angle(),angle()],a={yaw:angle(),pitch:angle(),roll:angle(),tilt:angle()};
  if(i%997===0)h[(r()*3)|0]=0.5;
  xyz.set(p);rotateNativeAddedOffsetInPlace(xyz,o[0],o[1],o[2]);const added=rotateNativeAddedOffset(p,o);assert.deepEqual(Array.from(xyz),added);
  assert.deepEqual(outcome(()=>{xyz.set(added);rotateHeadPointInPlace(xyz,h[0],h[1],h[2]);return xyz;}),outcome(()=>rotateHeadPoint(added,h)));
  assert.deepEqual(outcome(()=>{xyz.set(added);rotateNativeActorPointInPlace(xyz,a.yaw,a.pitch,a.roll,a.tilt);return xyz;}),outcome(()=>rotateNativeActorPoint(added,a)));
 }
});
