import test from 'node:test';
import assert from 'node:assert/strict';
import {createOddballzSprite,setOddballzSpriteRect} from '../../web/oddballz/egg.js';
import {createOddballzCat} from '../../web/oddballz/states.js';
import {applyOddballzBallDrop,applyOddballzFastBallContacts} from '../../web/oddballz/metal-ball-contacts.js';

function fixture(){
 const stage={width:200,height:100},cat=createOddballzCat(),calls=[],map=new Map();
 for(const type of [9,10,11,12,13,14,16,17,18,19,20,21,22,23,24,25,30])map.set(type,createOddballzSprite(type));
 const ball=map.get(17);
 ball.sound={requestDefaults:{field3a:0,field3c:0,field40:100,field44:100},admit:r=>calls.push(['sound',r.id])};
 map.get(30).showTip=id=>calls.push(['tip',id]);
 const w={stage,cat,shell:{ballJumpStrength:3},event:id=>calls.push(['event',id]),
  brain:{recordEvent:(id,value)=>calls.push(['brain',id,value])},resolveSprite:type=>map.get(type)};
 const rect=(owner,left,top,right,bottom)=>setOddballzSpriteRect(owner,{left,top,right,bottom},stage);
 return {ball,w,cat,calls,map,rect};
}

test('BigMetalBall drop compares the unclamped centre, jumps loose toys and activates their own switches',()=>{
 const {ball,w,cat,calls,map,rect}=fixture();
 rect(ball,90,70,110,90);rect(cat,100,125,125,150);
 const held=map.get(25);held.holder=map.get(12);held.jump={active:1,velocity:17,offset:-15};
 assert.equal(applyOddballzBallDrop(ball,w),true);
 assert.deepEqual(ball.middle,{x:100,y:90});
 assert.deepEqual(calls,[['sound',5],['event',74],['brain',74,-1],['tip',0x2394]]);
 assert.deepEqual(cat.jump,{active:0,velocity:0,offset:0});
 assert.deepEqual(map.get(14).jump,{active:1,velocity:-6,offset:0});
 assert.deepEqual(held.jump,{active:0,velocity:17,offset:0});
 assert.deepEqual([map.get(16).field7e39,map.get(21).field7f73,map.get(18).field7f77,map.get(22).field7e39],[1,60,1,1]);
});

test('a compact Seismo-Ball bounces a loose eye without crushing it or activating absent toys',()=>{
 const {ball,w,map,rect,calls}=fixture(),eye=map.get(12),fire=map.get(22);
 w.legacyCreatureStage=true;
 for(const type of [9,10,11,13,16,18,21])map.delete(type);
 w.resolveSprite=type=>map.get(type)??eye;
 rect(ball,30,30,50,50);rect(eye,35,35,45,45);
 ball.speed=20;applyOddballzFastBallContacts(ball,w);
 applyOddballzBallDrop(ball,w);
 assert.deepEqual(eye.jump,{active:1,velocity:-6,offset:0});
 assert.deepEqual([eye.field7e39,eye.field7f73,eye.field7f77],[0,undefined,undefined]);
 assert.equal(fire.field7e39,1);
 assert.deepEqual(calls,[['sound',5]]);
});

test('BigMetalBall fast Cat contact requires speed above 75, positive area and two clear event slots',()=>{
 const {ball,w,cat,calls,rect}=fixture();
 rect(ball,10,10,20,20);rect(cat,20,10,30,20);
 ball.speed=76;applyOddballzFastBallContacts(ball,w);
 rect(cat,19,10,30,20);ball.speed=75;applyOddballzFastBallContacts(ball,w);
 ball.speed=76;cat.responsePacket[1]=74;applyOddballzFastBallContacts(ball,w);
 cat.responsePacket[1]=0;cat.transformationPacket=[0,74];applyOddballzFastBallContacts(ball,w);
 assert.deepEqual(calls,[]);
 cat.transformationPacket[1]=0;applyOddballzFastBallContacts(ball,w);
 assert.deepEqual(calls,[['event',74],['brain',74,-1]]);
});
