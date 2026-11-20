// Per-pose shape, ODDBALLZ.WAD 1030:4e80 -> 1028:1f47/03f9/245a/282c/297b/2a93.
// Fixed arithmetic fixtures; no original assets, frame loading or process launch.
import test from 'node:test';
import assert from 'node:assert/strict';
import {createOddballzBallz,poseOddballzFrame} from '../../web/oddballz/ballz.js';
import {shapeOddballzFrames} from '../../web/oddballz/shape.js';
import {emptyOddballzLnzModel} from '../../web/oddballz/lnz.js';

function fixture(){
 const model=emptyOddballzLnzModel();model.eyes=[-1,-1];model.irises=[-1,-1];
 model.added=[{base:3,x:7,y:0,z:0,size:20,group:0,area:8,colour:45,outline:244,speckle:-1,fuzz:0,extraFuzz:0,outlineType:1,texture:-1}];
 model.limbs[8][7]=model.limbs[8][9]=1;
 const ballz=createOddballzBallz({balls:67,sizes:new Int16Array(67).fill(20)},model);ballz.tilt=0;
 const frame={positions:new Int16Array(201),sizeChanges:[]};
 const set=(ball,x,y=0,z=0)=>frame.positions.set([x,y,z],3*ball);
 const pose=(shape,extra={})=>poseOddballzFrame(frame,ballz,model,{scale:256,ballScale:256,shape,...extra});
 return {model,ballz,frame,set,pose};
}
const point=(pose,ball)=>[...pose.positions.subarray(3*ball,3*ball+3)];

test('pose shape zero is inert through both module entrypoints and leaves cached frames and sizes intact',()=>{
 const f=fixture();assert.equal(typeof shapeOddballzFrames,'function');
 f.set(3,2,3,4);f.set(6,12,3,4);
 const positions=f.frame.positions.slice(),sizes=f.ballz.sizes.slice(),before=f.pose(undefined);
 assert.deepEqual(f.pose(new Int16Array(9)),before);
 assert.deepEqual(f.frame.positions,positions);assert.deepEqual(f.ballz.sizes,sizes);
});

test('pose body extension moves fixed rear balls and half the belly before placing added balls',()=>{
 const f=fixture();f.set(6,10);
 const p=f.pose([5,0,0,0,0,0,0,0,0]);
 assert.deepEqual(point(p,3),[-5,0,0]);assert.deepEqual(point(p,2),[-2,0,0]);
 assert.deepEqual(point(p,6),[10,0,0]);assert.deepEqual(point(p,67),[2,0,0]);
 assert.deepEqual(point(p,65),[0,0,0]);
});

test('pose front and hind extension rebuild three-link legs and move each native body list',()=>{
 const f=fixture();
 for(const ids of [[42,1,33,26],[41,0,32,25],[42,64,13,39],[41,63,12,38]])ids.forEach((ball,k)=>f.set(ball,0,10*k));
 const p=f.pose([0,10,5,0,0,0,0,0,0]);
 assert.deepEqual(point(p,1),[0,11,0]);assert.deepEqual(point(p,33),[0,26,0]);assert.deepEqual(point(p,26),[0,41,0]);
 assert.deepEqual(point(p,64),[0,12,0]);assert.deepEqual(point(p,13),[0,32,0]);assert.deepEqual(point(p,39),[0,52,0]);
 assert.deepEqual(point(p,3),[0,11,0]);assert.deepEqual(point(p,6),[0,22,0]);assert.deepEqual(point(p,2),[0,16,0]);
 assert.deepEqual(point(p,65),[0,44,0],'native fore list visits ball65 twice');
});

test('pose face extension retains the repeated ball65 visit and zero-length control',()=>{
 const f=fixture();f.set(29,10);
 const p=f.pose([0,0,0,3,0,0,0,0,0]);
 assert.deepEqual(point(p,37),[-3,0,0]);assert.deepEqual(point(p,65),[-6,0,0]);assert.deepEqual(point(p,29),[10,0,0]);
 f.set(29,0);assert.deepEqual(f.pose([0,0,0,3,0,0,0,0,0]),f.pose(undefined));
});

test('pose head then ears project in native order while adding only base-head radius offsets',()=>{
 const f=fixture();f.set(24,10);f.set(7,110);f.set(9,60);f.set(11,-90);
 const positions=f.frame.positions.slice(),sizes=f.ballz.sizes.slice();
 const p=f.pose([0,0,0,0,16,1,50,0,0]);
 assert.deepEqual(point(p,7),[118,0,0]);assert.deepEqual(point(p,9),[91,0,0]);assert.deepEqual(point(p,11),[-140,0,0]);
 assert.deepEqual([p.radii[7],p.radii[9],p.radii[11],p.radii[67]],[13,13,10,10]);
 assert.deepEqual(f.frame.positions,positions);assert.deepEqual(f.ballz.sizes,sizes);
 assert.deepEqual(f.pose([0,0,0,0,16,1,50,0,0]),p,'repeated presentation does not accumulate shaping');
});

test('pose feet enlargement changes fixed toe positions without changing foot radii or persistent sizes',()=>{
 const f=fixture();f.set(23,10);f.set(19,110);f.set(42,-10);f.set(52,-110);
 const p=f.pose([0,0,0,0,0,0,0,25,5]);
 assert.deepEqual(point(p,19),[130,0,0]);assert.deepEqual(point(p,52),[-130,0,0]);
 assert.deepEqual([p.radii[19],p.radii[52],f.ballz.sizes[19],f.ballz.sizes[52]],[10,10,20,20]);
});

test('pose head signed division and percentage products retain native word truncation',()=>{
 const f=fixture();f.set(24,10);f.set(7,110);
 let p=f.pose([0,0,0,0,-15,2,0,0,0]);
 assert.deepEqual(point(p,7),[86,0,0]);assert.equal(p.radii[7],11,'-15/8 truncates toward zero');
 f.set(7,310);p=f.pose([0,0,0,0,104,0,0,0,0]);
 assert.deepEqual(point(p,7),[-33,0,0],'300*204 wraps to -4336 before /100');assert.equal(p.radii[7],23);
 f.set(9,12);f.set(23,10);f.set(19,12);p=f.pose([0,0,0,0,0,0,32767,32767,-1]);
 assert.deepEqual(point(p,9),[11,0,0]);assert.deepEqual(point(p,19),[12,0,0]);
});

test('pose head radius offset precedes base scaling and animated radius override',()=>{
 const f=fixture();f.set(24,10);f.set(7,110);f.frame.sizeChanges=[[9,4]];
 const p=f.pose([0,0,0,0,16,1,0,0,0],{scale:512,ballScale:512});
 assert.deepEqual(point(p,7),[236,0,0]);
 assert.deepEqual([p.radii[7],p.radii[9]],[23,24],'offset is not scaled; animation sizeChanges replaces the accumulated radius');
});
