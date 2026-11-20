// ODDBALLZ.WAD 1030:2ac7, with 1058:3418 group count. Small synthetic inputs only.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as balls from '../../web/oddballz/ballz.js';
import {readOddballzLnzModel,emptyOddballzLnzModel} from '../../web/oddballz/lnz.js';
import {createOddballzDrawState,orderOddballzBalls} from '../../web/oddballz/draw.js';
const text=s=>new TextEncoder().encode(s+'\n\0');
const row=(group,{base=0,x=100,y=-100,z=7,size=200}={})=>[base,x,y,z,45,244,-1,0,0,1,size,8,group,-1].join(', ');
function fixture(rows){
 const model=readOddballzLnzModel(text('[Add Ball]\n'+rows.join('\n')+'\n'));model.eyes=[-1,-1];model.irises=[-1,-1];
 const ballz=balls.createOddballzBallz({balls:2,sizes:Int16Array.of(20,20)},model);ballz.tilt=0;
 const draw=createOddballzDrawState(),set=(group,value,force=false)=>balls.setOddballzAddedGroup(ballz,model,draw,group,value,force);
 return {model,ballz,draw,set};
}

test('added group count retains inherited rows, resets for present empty sections and starts absent at zero',()=>{
 const model=emptyOddballzLnzModel();assert.equal(model.groupCount,0);
 readOddballzLnzModel(text('[Add Ball]\n'+row(35)+'\n'),model);assert.equal(model.groupCount,36);
 const prior=model.added;readOddballzLnzModel(text('[Default Glue Ball]\n2\n'),model);assert.equal(model.groupCount,36);assert.equal(model.added,prior);
 readOddballzLnzModel(text('[Add Ball]\n; empty\n-1\n'),model);assert.equal(model.groupCount,1);assert.deepEqual(model.added,[]);
});

test('added group constructor masks distinguish absent and empty sections without changing minimum added count',()=>{
 for(const [model,mask]of [[emptyOddballzLnzModel(),[0,0]],[readOddballzLnzModel(text('[Add Ball]\n-1\n')),[1,0]]]){
  const ballz=balls.createOddballzBallz({balls:2,sizes:Int16Array.of(20,20)},model);
  assert.deepEqual([...ballz.groupMask],mask);assert.equal(ballz.added,1);assert.equal(ballz.groups[0],100);
 }
});

test('added group scaling uses double-stored unsigned percentage and extended signed-field products',()=>{
 const f=fixture([row(1)]),materials=f.model.colours.slice();f.set(1,29);
 // Double 0.29 lies below the rational29/100. Extended products truncate
 // 100*0.29 to28 and 200*0.29 to57, rather than rounding those products to double first.
 assert.deepEqual([...f.ballz.offsets],[28,-28,2]);assert.equal(f.ballz.sizes[2],57);
 assert.equal(f.ballz.shown[0],29);assert.deepEqual([...f.ballz.groupMask],[3,0]);
 assert.deepEqual(f.model.colours,materials);assert.equal(f.model.added[0].x,100);
});

test('added group same-value and absent-group no-ops differ from forced recomputation',()=>{
 const f=fixture([row(1)]);f.set(1,50);f.draw.full=false;f.model.added[0].x=40;
 f.set(1,50);assert.equal(f.ballz.offsets[0],50);assert.equal(f.draw.full,false);
 f.set(1,50,true);assert.equal(f.ballz.offsets[0],20);assert.equal(f.draw.full,false,'unchanged visibility mask does not request a full sort');
 const sizes=f.ballz.sizes.slice(),shown=f.ballz.shown.slice();f.set(17,100,true);
 assert.equal(f.ballz.groups[17],-1);assert.deepEqual(f.ballz.sizes,sizes);assert.deepEqual(f.ballz.shown,shown);
});

test('negative added percentages retain unsigned scaling but signed visibility and minus-one sentinel',()=>{
 const f=fixture([row(1,{x:100,y:-100,z:0,size:100})]);f.set(1,-1);
 assert.deepEqual([...f.ballz.offsets],[-1,1,0]);assert.equal(f.ballz.sizes[2],-1);assert.equal(f.ballz.shown[0],-1);
 assert.deepEqual([...f.ballz.groupMask],[1,0]);assert.equal(f.ballz.added,1);
 f.set(1,100,true);assert.equal(f.ballz.groups[1],-1,'the native absent-group sentinel also prevents later forced writes');
});

test('added group two-word visibility masks retain native high-group shift aliases',()=>{
 const f=fixture([row(0),row(31),row(32),row(63),row(64),row(96)]);
 for(const group of [31,32,63,64,96])f.set(group,100);
 assert.deepEqual([...f.ballz.groupMask],[0x80000001,0x80000001]);assert.equal(f.ballz.added,6);
 f.draw.full=false;f.set(32,0);assert.equal(f.draw.full,false,'64 and96 still contribute the same high-word bit0');
 f.set(64,0);assert.equal(f.draw.full,false);f.set(96,0);assert.equal(f.draw.full,true);assert.deepEqual([...f.ballz.groupMask],[0x80000001,0x80000000]);
});

test('added group visibility shrink repairs only invalid order-prefix entries and requests exact full sorting',()=>{
 const f=fixture([row(1),row(2),row(3)]);f.set(3,100);f.draw.order.set([4,1,3,0,2]);f.draw.full=false;
 f.set(3,50);assert.equal(f.draw.full,false);assert.deepEqual([...f.draw.order.subarray(0,5)],[4,1,3,0,2]);
 f.set(3,0);assert.equal(f.ballz.added,1);assert.equal(f.draw.full,true);assert.deepEqual([...f.draw.order.subarray(0,5)],[0,1,2,4,3]);
 const pose={positions:Int16Array.of(0,0,0,0,0,1,0,0,2),zRange:0};
 assert.deepEqual([...orderOddballzBalls(f.draw,pose,f.ballz,f.model)],[2,1,0],'the next draw uses threshold0, not the usual4');
 assert.equal(f.draw.full,false);
});

test('added group mutation refreshes every shown row and pose bypasses a hidden added base',()=>{
 const f=fixture([row(1,{base:0,x:7,y:0,z:0,size:10}),row(2,{base:2,x:11,y:0,z:0,size:10})]);f.set(2,100);
 const frame={positions:Int16Array.of(10,0,0,20,0,0),sizeChanges:[]};
 let p=balls.poseOddballzFrame(frame,f.ballz,f.model,{scale:256,ballScale:256});assert.equal(p.positions[9],21);
 assert.deepEqual([...f.ballz.shown],[0,100]);f.set(1,100);
 p=balls.poseOddballzFrame(frame,f.ballz,f.model,{scale:256,ballScale:256});assert.equal(p.positions[9],28);assert.deepEqual([...f.ballz.shown],[100,100]);
 assert.deepEqual([...frame.positions],[10,0,0,20,0,0]);
});
