import test from 'node:test';
import assert from 'node:assert/strict';
import {enterOddballzScary,stepOddballzScary} from '../../web/oddballz/scary.js';
import {createOddballzScriptSprite,ODDBALLZ_OPCODES as OP} from '../../web/oddballz/script.js';

function fixture(phase,draws){
 const sprite=createOddballzScriptSprite({next:()=>0});
 sprite.trace=[];
 const row={count:1,start:sprite.any,end:sprite.any,offset:0};
 sprite.library={actions:Array(839).fill(row),pool:[4,9,10,OP.endPos]};
 const alignedFrames=[];
 const body={state:new Int16Array(0x5cc),endOfUpdate(){},frameFlags:()=>0,
  alignedFrame(frame){this.state[0]=frame;alignedFrames.push(frame);}};
 const cat={field94f7:phase,baseSize:{width:24,height:32},sliders:[{value:51},{value:61}],
  being:{sprite,body,publishedRect:{left:-10,top:0,right:1,bottom:3}}};
 const changes=[],w={cat,retail:true,stage:{width:320,height:200},afterScript(){},
  centreCat(x,y){changes.push(['point',x,y]);},random:{next(){assert.ok(draws.length);return draws.shift();}}};
 const local=id=>changes.push(['local',id]),global=id=>changes.push(['global',id]);
 return {w,cat,body,changes,alignedFrames,enter:()=>enterOddballzScary(w,local,global),step:id=>stepOddballzScary(w,id,false,false,local,global),
  plays:()=>sprite.trace.filter(([verb])=>verb==='play').map(row=>row[1])};
}

test('Scary chooses either retail local, with both scary-stuff actions and the signed half-slider threshold',()=>{
 for(const [choice,expected] of [[0,93],[1,94]]){
  const f=fixture(22,[choice]);f.enter();
  assert.deepEqual([f.cat.field94f7,f.cat.field94f9,f.changes],[0,0,[['local',expected]]]);
 }
 for(const [draw,action] of [[49,834],[50,833]]){
  const f=fixture(0,[draw]);f.step(94);assert.deepEqual(f.plays(),[action]);
 }
 for(const [draw,global] of [[24,37],[25,7]]){
  const f=fixture(0,[49,draw]);f.step(94);
  assert.deepEqual(f.plays(),[834]);
  f.step(94);
  assert.deepEqual([f.alignedFrames,f.body.state[0],f.changes],[[9],10,[]]);
  f.step(94);
  assert.deepEqual(f.changes,[['global',global]]);
 }
});

test('Scary Edges repeats only while its published rectangle intersects the stage and repositions on either side',()=>{
 for(const [phase,action] of [[1,532],[3,35]]){
  const f=fixture(phase,[]);f.step(93);assert.deepEqual(f.plays(),[action]);assert.equal(f.cat.field94f7,phase);
  const outside=fixture(phase,[]);outside.cat.being.publishedRect.right=0;outside.step(93);
  assert.deepEqual(outside.plays(),[]);assert.equal(outside.cat.field94f7,phase+1);
 }
 for(const [side,decision,x,yaw,action,next] of [[0,49,-24,-64,836,3],[1,50,344,64,835,5]]){
  const f=fixture(2,[17,decision]);f.cat.field9735=side;f.step(93);
  assert.deepEqual(f.changes,[['point',x,67]]);
  assert.deepEqual([f.body.state[9],f.plays(),f.cat.field94f7],[yaw,[action],next]);
 }
 const f=fixture(5,[]);f.step(93);assert.deepEqual(f.changes,[['local',94]]);assert.equal(f.cat.field94f7,0);
});
