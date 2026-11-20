// Original Ballz 1030:3aef/3b9f/7887 and left-hand query 1160:19c8.
// Tiny posed data only: no asset tree, drawing surface, browser, or timer.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as creature from '../../web/oddballz/creature.js';

test('drawing carries each signed eyelid tilt from BallState without swapping the eye selectors',()=>{
 const state=new Int16Array(0x5cc);state[0x1a]=-21;state[0x1b]=37;state[0x1e]=40;state[0x1f]=70;
 const words=creature.oddballzDrawWords(state);
 assert.deepEqual(words.eyelidTilts,[-21,37]);assert.deepEqual(words.eyelids,[40,70]);
 words.eyelidTilts[0]=99;assert.equal(state[0x1a],-21);
});

test('pose state carries all nine independent signed dynamic shape words without aliasing the script state',()=>{
 const state=new Int16Array(0x5cc),values=[7,-8,9,-10,17,-3,25,-40,2];state.set(values,0xc);
 const pose=creature.oddballzPoseState(state);assert.deepEqual([...pose.shape],values);
 pose.shape[0]=99;assert.equal(state[0xc],7);
});

function fixture(balls=3,added=1){
 const count=balls+added,state=new Int16Array(0x5cc),pose={count,positions:new Int16Array(count*3),radii:new Int16Array(count).fill(5),bounds:{left:-10,top:-20,right:30,bottom:40}};
 const order=Int16Array.from({length:count},(_,i)=>i),model={omitted:new Uint8Array(count),drawOmitted:new Uint8Array(count)};let calls=0;
 const c={state,pose:{get positions(){assert.fail('queries must ask poseOf for current words');}},ballz:{balls,added},model,drawState:{order,full:true},rect:{left:90,top:180,right:130,bottom:240},
  poseOf(words){assert.equal(words,state);calls++;return pose;}};
 return{c,pose,order,model,calls:()=>calls};
}
test('ball-point translation uses the current pose and native signed-word additions',()=>{
 const f=fixture(),{c,pose}=f;pose.positions.set([7,-3,99]);
 assert.deepEqual(creature.oddballzCreatureBallPoint(c,0),{x:107,y:197});assert.equal(f.calls(),1);
 c.rect.left=32767;c.rect.top=-32768;pose.bounds.left=-2;pose.bounds.top=2;pose.positions.set([2,-2,0]);
 assert.deepEqual(creature.oddballzCreatureBallPoint(c,0),{x:-32765,y:32764});assert.equal(f.calls(),2);
 assert.equal(c.state.every(w=>w===0),true);
});
test('hit query reverses the retained drawing order without sorting or changing pose state',()=>{
 const f=fixture(),{c,pose,order}=f;order.set([2,0,3,1]);pose.positions[2]=300;pose.positions[5]=-300;
 const before=order.slice(),state=c.state.slice();
 assert.equal(creature.oddballzCreatureHitBall(c,{x:100,y:200}),1);assert.equal(f.calls(),1);
 assert.deepEqual(order,before);assert.deepEqual(c.state,state);assert.equal(c.drawState.full,true);
 order.set([1,0,3,2]);assert.equal(creature.oddballzCreatureHitBall(c,{x:100,y:200}),2);
});
test('hit rectangles have strict edges, accept square corners, and reject zero-radius balls',()=>{
 const{c,pose}=fixture(1,0);
 for(const point of [{x:95,y:200},{x:105,y:200},{x:100,y:195},{x:100,y:205}])assert.equal(creature.oddballzCreatureHitBall(c,point),-1);
 assert.equal(creature.oddballzCreatureHitBall(c,{x:104,y:204}),0,'native hit uses a rectangle, not a circular distance');
 pose.radii[0]=0;assert.equal(creature.oddballzCreatureHitBall(c,{x:100,y:200}),-1);
});
test('hit query skips added balls and each omission array independently',()=>{
 const{c,model}=fixture();model.drawOmitted[2]=1;model.omitted[1]=1;
 assert.equal(creature.oddballzCreatureHitBall(c,{x:100,y:200}),0);
 model.omitted[0]=1;assert.equal(creature.oddballzCreatureHitBall(c,{x:100,y:200}),-1,'added frontmost ball is never a hit');
 model.omitted[1]=0;assert.equal(creature.oddballzCreatureHitBall(c,{x:100,y:200}),1);
 model.drawOmitted[2]=0;assert.equal(creature.oddballzCreatureHitBall(c,{x:100,y:200}),2);
});
test('padding halves truncate toward zero and width/height stay independent',()=>{
 const{c}=fixture(1,0);
 assert.equal(creature.oddballzCreatureHitBall(c,{x:106,y:204},3,0),-1);
 assert.equal(creature.oddballzCreatureHitBall(c,{x:106,y:204},5,0),0);
 assert.equal(creature.oddballzCreatureHitBall(c,{x:104,y:206},0,5),0);
 assert.equal(creature.oddballzCreatureHitBall(c,{x:104,y:200},-3,0),-1);
 assert.equal(creature.oddballzCreatureHitBall(c,{x:103,y:200},-3,0),0);
});
test('hit centers, radius expansion, and each edge wrap as signed 16-bit native arithmetic',()=>{
 const{c,pose}=fixture(1,0);c.rect.left=32767;pose.bounds.left=0;pose.positions[0]=2;
 assert.equal(creature.oddballzCreatureHitBall(c,{x:-32767,y:200}),-1,'wrapped lower edge exceeds upper edge');
 c.rect.left=32760;assert.equal(creature.oddballzCreatureHitBall(c,{x:32762,y:200}),0);
 pose.radii[0]=32767;assert.equal(creature.oddballzCreatureHitBall(c,{x:32762,y:200},2,0),-1,'radius plus half-padding wraps before edge arithmetic');
});
test('left-hand query gates pose work and rejects a frontmost iris or non-body hit without trying the ball behind',()=>{
 const f=fixture(68,1),{c,pose,order}=f;pose.positions.fill(10000);for(const b of [1,65,66,67,68]){pose.positions[3*b]=0;pose.positions[3*b+1]=0;}
 const shell={left:Int16Array.of(0),x:Int16Array.of(100),y:Int16Array.of(200)};
 assert.equal(creature.oddballzCreaturePetBall(c,shell),-1);assert.equal(f.calls(),0);shell.left[0]=1;
 for(const front of [65,66,67]){order.set(Array.from({length:69},(_,i)=>i));[order[front],order[67]]=[order[67],order[front]];
  assert.equal(creature.oddballzCreaturePetBall(c,shell),-1,`frontmost ${front} blocks a body ball behind`);}
 order.set(Array.from({length:69},(_,i)=>i));[order[1],order[67]]=[order[67],order[1]];
 assert.equal(creature.oddballzCreaturePetBall(c,shell),1);assert.equal(f.calls(),4);
});

test('petting region reads the original ball hit and classifies all 65 body balls',()=>{
 const {c,model}=fixture(67,0),shell={left:[1],x:[100],y:[200]};
 const groups=[
  [3,[7,8,9,10,11,14,15,24,27,28,29,37,40,55,56,57,58,59,60,61,62]],
  [4,[4,5,30,31,36]],[5,[16,17,18,19,20,21,22,23,34,35,63,64]],
  [6,[0,1,41,42,49,50,51,52,53,54]],[7,[43,44,45,46,47,48]],
  [8,[2,6,12,13,32,33,38,39]],[9,[3,25,26]],[0,[65,66]],
 ];
 model.omitted.fill(1);
 for(const [region,balls] of groups)for(const ball of balls){
  model.omitted[ball]=0;
  assert.equal(creature.oddballzCreaturePetRegion(c,shell),region,`ball ${ball}`);
  model.omitted[ball]=1;
 }
 shell.left[0]=0;assert.equal(creature.oddballzCreaturePetRegion(c,shell),0);
});
