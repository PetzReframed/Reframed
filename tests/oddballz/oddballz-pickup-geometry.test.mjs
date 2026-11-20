// Native pickup geometry only: 10e0:5b93 and 5e5d tail6712, Ballz1030:2e0f.
// No pointer/state hookup, assets, canvas, timers, or runtime process.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as creature from '../../web/oddballz/creature.js';
const setLong=(w,i,value)=>{w[i]=value;w[i+1]=value>>16;};
function fixture(){
 const state=new Int16Array(0x5cc),pose={count:67,bounds:{left:-10,top:-20,right:30,bottom:40},positions:new Int16Array(201),radii:new Int16Array(67).fill(999)};
 pose.positions[108]=7;pose.positions[109]=-3;let calls=0;
 const c={state,drawn:state.slice(),ballz:{balls:67,added:0,sizes:new Int16Array(67)},model:{scale:100,sizeDiffs:new Int16Array(67)},
  rect:{left:90,top:180,right:130,bottom:240},stage:{width:640,height:480},poseOf(words){assert.equal(words,state);calls++;return pose;}};
 setLong(state,7,100);setLong(state,0x15,256);c.ballz.sizes[36]=101;c.model.sizeDiffs[36]=2;
 return{c,pose,calls:()=>calls};
}
test('pickup rectangle uses ball36 and the stored float32 scale ratio before truncating its 200-unit square',()=>{
 const f=fixture(),{c}=f;setLong(c.state,7,7);c.model.scale=10;
 assert.deepEqual(creature.oddballzCreaturePickupRect(c),{left:38,top:128,right:177,bottom:267},'f32(7/10)*200 truncates to139, not140');
 assert.equal(f.calls(),1);assert.deepEqual(c.rect,{left:90,top:180,right:130,bottom:240});
 setLong(c.state,7,-7);assert.deepEqual(creature.oddballzCreaturePickupRect(c),{left:176,top:266,right:37,bottom:127},'negative dimensions are not normalized');
});
test('pickup rectangle captures scale before pose work and keeps native signed-word edges',()=>{
 const f=fixture(),{c,pose}=f;c.model.scale=1;setLong(c.state,7,1);c.rect.left=32767;pose.bounds.left=0;pose.positions[108]=0;
 const original=c.poseOf;c.poseOf=words=>{setLong(words,7,2);return original(words);};
 assert.deepEqual(creature.oddballzCreaturePickupRect(c),{left:32667,top:97,right:-32669,bottom:297});assert.equal(f.calls(),1);
});
test('nominal pickup diameter uses size differences and the full DWORD ball scale, independent of posed radius',()=>{
 const f=fixture(),{c}=f;
 assert.equal(creature.oddballzCreaturePickupDiameter(c),103);assert.equal(f.calls(),0);
 c.ballz.sizes[36]=32767;c.model.sizeDiffs[36]=1;
 assert.equal(creature.oddballzCreaturePickupDiameter(c),-32768,'native size addition wraps before signed multiplication');
 c.model.sizeDiffs[36]=0;setLong(c.state,0x15,65536);
 assert.equal(creature.oddballzCreaturePickupDiameter(c),-256,'DWORD scale and low-word shifted result are retained');assert.equal(f.calls(),0);
});
test('dangling alignment follows ball36 with half the captured nominal diameter and does not clamp to the stage',()=>{
 const f=fixture(),{c}=f,rect=c.rect,words=c.state.slice(),drawn=c.drawn.slice();
 creature.alignOddballzCreaturePickup(c,{x:10,y:20},103);
 assert.strictEqual(c.rect,rect);assert.deepEqual(rect,{left:-7,top:54,right:33,bottom:114});assert.equal(f.calls(),1);
 assert.deepEqual(c.middle,{x:13,y:84});assert.deepEqual(c.publishedRect,rect);
 assert.deepEqual(c.state,words);assert.deepEqual(c.drawn,drawn);assert.deepEqual(creature.oddballzCreatureBallPoint(c,36),{x:10,y:71});
});
test('dangling alignment keeps the diameter captured before an interpreter scale change',()=>{
 const f=fixture(),{c,pose}=f,diameter=creature.oddballzCreaturePickupDiameter(c);
 setLong(c.state,0x15,0);pose.radii[36]=0;c.ballz.sizes[36]=0;c.model.sizeDiffs[36]=0;
 creature.alignOddballzCreaturePickup(c,{x:10,y:20},diameter);
 assert.deepEqual(c.rect,{left:-7,top:54,right:33,bottom:114});assert.equal(f.calls(),1);
});
test('dangling alignment truncates negative half-diameter and wraps each rectangle addition',()=>{
 const f=fixture(),{c,pose}=f;c.rect.left=32760;c.rect.right=32764;pose.bounds.left=0;pose.positions[108]=2;
 creature.alignOddballzCreaturePickup(c,{x:-32767,y:20},-103);
 assert.deepEqual(c.rect,{left:32767,top:-48,right:-32765,bottom:12});assert.equal(f.calls(),1);
 assert.deepEqual(c.middle,{x:1,y:-18});
 assert.deepEqual(creature.oddballzCreatureBallPoint(c,36),{x:-32767,y:-31});
});
test('zero default scale remains explicitly unsupported before querying a pose',()=>{
 const f=fixture();f.c.model.scale=0;
 assert.throws(()=>creature.oddballzCreaturePickupRect(f.c),/zero default scale is not ported/);assert.equal(f.calls(),0);
});
