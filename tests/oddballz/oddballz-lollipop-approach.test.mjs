import test from 'node:test';
import assert from 'node:assert/strict';
import {stepOddballzLollipopAlignment,stepOddballzLollipopApproach} from '../../web/oddballz/lollipop-approach.js';
import {createOddballzScriptSprite,pushOddballzScript} from '../../web/oddballz/script.js';
import {createOddballzScriptFudgers} from '../../web/oddballz/fudger.js';

function fixture(){
 const sprite=createOddballzScriptSprite({next:()=>0});
 sprite.fudgers=createOddballzScriptFudgers();
 sprite.library={actions:Array(936).fill({start:sprite.any,end:sprite.any,count:1,offset:0}),pool:[4,30000,0,30064]};
 const rect={left:0,top:0,right:20,bottom:20};
 function poseOwner(){
  const positions=new Int16Array(201),pose={positions,bounds:rect};
  return {rect,ballz:{balls:67,added:0},poseOf:()=>pose,positions};
 }
 const being=poseOwner(),toy={...poseOwner(),type:25,middle:{x:0,y:0},field7f71:1,holder:null};
 const owners=new Map([[25,toy],[1,{type:1}],[3,{type:3}]]);
 const cat={being,middle:{x:0,y:0},rect,baseSize:{width:10,height:10},field9225:9};
 const changes=[],rolls=[],reach=[];
 const w={cat,resolveSprite:type=>owners.get(type),afterScript(){},
  random:{next(){assert.ok(rolls.length,'unexpected flavor roll');return rolls.shift();}}};
 const body={state:new Int16Array(0x5cc),ballCount:67,defaultGlue:0,resolveSprite:w.resolveSprite,
  lookPoint:()=>toy.middle,aimAtTarget(){},endOfUpdate(){},targetRectangle(width,height,divisor,point){
   if(point)reach.push([width,height,divisor,point]);
   return {left:-5,top:-5,right:5,bottom:5};
  }};
 Object.assign(being,{sprite,body});
 const step=(enter=false,leave=false)=>stepOddballzLollipopApproach(w,enter,leave,
  id=>changes.push(['local',id]),id=>changes.push(['global',id]),()=>40);
 return {w,sprite,body,toy,owners,changes,rolls,reach,step};
}

test('Lollipop alignment takes one tip snapshot and finishes all three actions before local 44',()=>{
 for(const [yaw,angle] of [[-90,-79],[-58,-58],[0,-49],[1,49],[79,79],[100,79]]){
  const {w,sprite,body,toy}=fixture(),changes=[];
  body.state[9]=yaw;body.alignedFrame=()=>{};sprite.trace=[];sprite.targetSprite=toy;
  toy.rect={left:4,top:8,right:20,bottom:20};
  toy.positions[21]=12;toy.positions[22]=3;
  const step=(enter,leave)=>stepOddballzLollipopAlignment(w,enter,leave,id=>changes.push(id));
  step(true,false);
  assert.deepEqual(Array.from(sprite.history.slice(0,3)),[294,404,292]);
  assert.equal(sprite.tableIndex,3);assert.equal(sprite.targetSprite,0);assert.deepEqual(changes,[]);
  const updates=sprite.updates;step(false,true);assert.equal(sprite.updates,updates);
  toy.positions[21]=999;
  for(let i=0;i<8&&!changes.length;i++)step(false,false);
  assert.deepEqual(changes,[44]);
  assert.ok(sprite.trace.some(e=>e[1]==='alignFudgeBallToPtSetup2'&&e[2]===0&&e[3]===angle));
  assert.ok(sprite.trace.some(e=>e[1]==='alignBallToPtSetup3'&&e[2]===55&&e[3]===16&&e[4]===11));
 }
});

test('Lollipop approach targets the toy and resumes walking only beyond twice the Cat width',()=>{
 for(const x of [20,21]){
  const {sprite,toy,changes,reach,step}=fixture();
  toy.middle.x=x;step(true);
  assert.equal(sprite.targetSprite,toy);assert.equal(sprite.lookSprite,toy);
  assert.deepEqual([sprite.targetWidth,sprite.targetHeight,sprite.targetDivisor],[200,200,4]);
  assert.deepEqual(changes,x===21?[['local',24]]:[]);
  assert.equal(sprite.history[0],x===21?0:3);
  assert.equal(reach.length,x===21?0:1);
  const updates=sprite.updates;step(false,true);assert.equal(sprite.updates,updates);
 }
});

test('Lollipop approach recognizes poison during a running script before testing mouth distance or shelf ownership',()=>{
 for(const roll of [39,40]){
  const {sprite,body,toy,owners,changes,rolls,reach,step}=fixture();
  pushOddballzScript(sprite,[1,2,3],body);
  toy.field7f71=9;toy.holder=owners.get(1);toy.positions[3*7]=200;rolls.push(roll);
  step();
  assert.deepEqual(reach,[[20,20,8,{x:0,y:0}]]);
  assert.deepEqual(changes,[['global',5]]);assert.equal(sprite.lookSprite,toy);
  assert.equal(sprite.history[0],935);assert.equal(sprite.tableIndex,roll===39?0:1);
  assert.deepEqual(rolls,[]);
 }
});

test('Lollipop approach enters local 43 within 100 pixels unless the shelf or crate holds the toy',()=>{
 for(const [distance,holder,expected] of [[99,null,true],[100,null,false],[99,1,false],[99,3,false],[99,4,true]]){
  const {sprite,body,toy,owners,changes,step}=fixture();
  pushOddballzScript(sprite,[1,2,3],body);
  toy.positions[3*7]=distance;toy.holder=holder===null?null:owners.get(holder)??{type:holder};
  step();
  assert.deepEqual(changes,expected?[['local',43]]:[]);
 }
});
