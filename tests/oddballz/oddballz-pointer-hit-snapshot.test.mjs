//Raw Ballz+74 snapshots its point before pose and accepts the caller's rect.
import test from 'node:test';
import assert from 'node:assert/strict';
import {oddballzCreatureHitBall} from '../../web/oddballz/creature.js';
function fixture(){
 const pose={positions:Int16Array.of(2,2,0),radii:Int16Array.of(5),bounds:{left:0,top:0}},point={x:92,y:92};
 const c={state:new Int16Array(0x5cc),rect:{left:500,top:500},ballz:{balls:1,added:0},drawState:{order:Int16Array.of(0)},model:{omitted:Uint8Array.of(0),drawOmitted:Uint8Array.of(0)},poseOf(){return pose;}};
 return{c,point,rect:{left:90,top:90}};
}
test('raw hit uses the explicit caller rectangle without mutating the live creature rectangle',()=>{
 const {c,point,rect}=fixture();assert.equal(oddballzCreatureHitBall(c,point,0,0,rect),0);assert.deepEqual(c.rect,{left:500,top:500});
});
test('raw hit captures both point words before pose computation can modify the caller point',()=>{
 const {c,point}=fixture();c.rect={left:90,top:90};const original=c.poseOf,reads=[];
 let x=92,y=92;Object.defineProperties(point,{x:{get(){reads.push('x');return x;}},y:{get(){reads.push('y');return y;}}});
 c.poseOf=()=>{reads.push('pose');x=y=999;return original();};
 assert.equal(oddballzCreatureHitBall(c,point),0);assert.deepEqual(reads,['x','y','pose']);
});
test('default raw hit retains existing live rectangle behavior',()=>{
 const {c,point}=fixture();c.rect={left:90,top:90};assert.equal(oddballzCreatureHitBall(c,point),0);c.rect.left=500;assert.equal(oddballzCreatureHitBall(c,point),-1);
});
