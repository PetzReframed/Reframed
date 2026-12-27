import test from 'node:test';
import assert from 'node:assert/strict';
import * as fast from '../../web/shared/texture-orientation.js';
import * as reference from './texture-orientation-reference.js';

// Differential gate for the allocation-free rotation helpers: every export
// must give the same values (Object.is, so -0 counts) or the same error as the
// reference copy, over exhaustive single-angle sweeps and seeded mixed inputs.
function rng(seed){let s=seed>>>0;return()=>{s=(Math.imul(s,1664525)+1013904223)>>>0;return s/2**32;};}
const same=(name,...args)=>{
 const run=m=>{try{return{value:m[name](...structuredClone(args))};}catch(error){return{error:error.message};}};
 assert.deepStrictEqual(run(fast),run(reference),`${name}(${JSON.stringify(args)})`);
};
test('trig table equals trig for every angle',()=>{
 for(let a=-200;a<=200;a++)same('nativeAngleTrig',a);
 for(const a of[0.5,-127.5,1e-9,NaN])same('nativeAngleTrig',a);
});
test('raw, offset and added rotations match over angle sweeps',()=>{
 const points=[[0,0,0],[100,-37,5],[-32768,32767,-1],[255,255,-255],[1,-1,1]];
 for(const p of points)for(let a=-128;a<=127;a++)for(const r of[[a,0,0],[0,a,0],[0,0,a],[a,-a,a>>1]]){same('rotateRawPoint',p,r);same('rotateRawOffset',p,r);same('rotateNativeAddedOffset',p,r);}
});
test('head, actor and transform rotations match over seeded inputs',()=>{
 const random=rng(11),int=(lo,hi)=>lo+Math.floor(random()*(hi-lo+1)),pick=a=>a[Math.floor(random()*a.length)];
 const coord=()=>pick([()=>int(-32768,32767),()=>int(-0x80000000,0x7fffffff),()=>0,()=>int(-300,300)])();
 const angle=()=>pick([()=>int(-128,128),()=>0,()=>int(-130,130),()=>int(-128,128)])();
 const actor=()=>({yaw:angle(),pitch:angle(),roll:angle(),tilt:angle()});
 for(let i=0;i<40000;i++){
  const p=[coord(),coord(),coord()],r=[angle(),angle(),angle()];
  same('rotateHeadPoint',p,r,random()<0.5?null:[int(-32768,32767),int(-300,300),int(-40000,40000)]);
  same('rotateNativeActorPoint',p,actor());
  same('rotateRawPoint',p,r);
  same('transformNativeActorPoint',[int(-32768,32767),int(-32768,32767),int(-32768,32767)],int(-512,512),random()<0.5?null:{scaleOffsets:[int(-64,64),int(-64,64),int(-64,64)],auxiliaryRotation:actor()},random()<0.5?null:actor());
  same('nativeActorTilt',int(-1000,1000),int(-300,300),random()<0.3?null:[angle(),angle(),angle()]);
  if(i%40===0)same('rotationBasis',r,random()<0.5?null:[angle(),angle(),angle()],random()<0.5?null:actor());
 }
});
test('invalid inputs fail with the same messages',()=>{
 for(const bad of[null,[1,2],[1,2,3,4],[1.5,0,0],['1',0,0],[0,0,40000],{0:1,1:2,2:3,length:3}]){
  same('rotateRawPoint',bad,[0,0,0]);same('rotateRawPoint',[0,0,0],bad);same('rotateHeadPoint',bad,[0,0,0]);same('rotateHeadPoint',[0,0,0],[0,0,0],bad);
  same('rotateNativeActorPoint',bad,{yaw:0,pitch:0,roll:0,tilt:0});same('rotateRawOffset',bad,[0,0,0]);same('rotateNativeAddedOffset',[0,0,0],bad);
 }
 same('rotateNativeActorPoint',[0,0,0],{yaw:0,pitch:0,roll:129,tilt:0});
 same('rotateHeadPoint',[0,0,0],[0,129,0]);
});
test('a half turn with zero relative Y still turns the texture vertically',()=>{
 const turns=[[0,-128,0],[0,-128,0]];
 same('rawOrientationTrace',turns,64,64,24);
 const [back,still]=fast.rawOrientationTrace(turns,64,64,24);
 assert.equal(back.deltaY,128);
 assert.equal(still.deltaY,0);
});
test('orientation traces match',()=>{
 const random=rng(5),a=()=>Math.floor(random()*256)-128;
 for(let n=0;n<30;n++){const k=1+Math.floor(random()*6),rot=Array.from({length:k},()=>[a(),a(),a()]);
  same('rawOrientationTrace',rot,64,64,24);
  same('rawOrientationTrace',rot,64,32,rot.map(()=>Math.floor(random()*40)),rot.map(()=>[a(),a(),a()]),rot.map(()=>random()<0.8),rot.map(()=>({yaw:a(),pitch:a(),roll:a(),tilt:a()})));
 }
});
