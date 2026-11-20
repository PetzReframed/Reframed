import test from 'node:test';
import assert from 'node:assert/strict';
import {alignOddballzLollipop,oddballzLollipopDistance,poseOddballzSucklingLollipop} from '../../web/oddballz/lollipop-geometry.js';
import {createOddballzScriptFudgers} from '../../web/oddballz/fudger.js';

function poseOwner(count,rect,bounds){
 const positions=new Int16Array(count*3),state=new Int16Array(1);
 return {positions,state,rect,ballz:{balls:count,added:0},poseOf(words){
  assert.equal(words,state);return {positions,bounds};
 }};
}

test('suckling Lollipop turns from the current Cat pose and keeps its angles for a purely horizontal displacement',()=>{
 const being=poseOwner(67),toy={sprite:{fudgers:createOddballzScriptFudgers()}};
 const w={cat:{being},resolveSprite(id){assert.equal(id,25);return toy;}};
 being.positions.set([-32768,-3,4],3*55);being.positions.set([32763,0,0],3*66);
 poseOddballzSucklingLollipop(w);
 const [,yaw,pitch]=toy.sprite.fudgers;
 // The wrapped horizontal difference is five; the YZ triangle has radius five.
 assert.deepEqual([yaw.mode,yaw.target,pitch.mode,pitch.target],[1,-33,1,37]);
 yaw.setNow(13);pitch.setNow(17);
 being.positions.set([32760,0,0],3*55);
 poseOddballzSucklingLollipop(w);
 assert.deepEqual([yaw.mode,yaw.target,pitch.mode,pitch.target],[0,13,0,17]);
});

test('Lollipop alignment publishes the translated toy rectangle and closes the distance between the working anchors',()=>{
 const being=poseOwner(67,{left:80,top:90,right:101,bottom:119},{left:20,top:20});
 const toy=poseOwner(9,{left:10,top:15,right:30,bottom:45},{left:3,top:5});
 being.positions.set([7,8,900],3*55);toy.positions.set([4,8,-900],3*7);
 const w={cat:{being,rect:being.rect},resolveSprite(id){assert.equal(id,25);return toy;}};
 assert.equal(oddballzLollipopDistance(w),82);
 alignOddballzLollipop(w,55);
 assert.deepEqual(toy.rect,{left:66,top:75,right:86,bottom:105});
 assert.deepEqual(toy.middle,{x:76,y:90});assert.deepEqual(toy.publishedRect,toy.rect);
 assert.equal(oddballzLollipopDistance(w),0);
});
