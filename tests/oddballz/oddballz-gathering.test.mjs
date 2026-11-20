import test from 'node:test';
import assert from 'node:assert/strict';
import {createOddballzGatheringMemory,stepOddballzGathering,stepOddballzGatheringDecide,stepOddballzMakeAMessOrEatEverything} from '../../web/oddballz/gathering.js';
import {createOddballzSprite} from '../../web/oddballz/egg.js';
import {createOddballzScriptSprite,ODDBALLZ_OPCODES as OP} from '../../web/oddballz/script.js';

function fixture(state,draws=[]){
 const sprite=createOddballzScriptSprite({next:()=>0});
 const body={state:new Int16Array(0x5cc),endOfUpdate(){},frameFlags:()=>0};
 sprite.library={actions:{450:{offset:0,count:1,start:sprite.any,end:sprite.any}},pool:Int16Array.of(3,100,OP.endPos)};
 const cat={...createOddballzGatheringMemory(),gs:{state},sm:{state:69},being:{sprite,body}};
 const owners=Array.from({length:27},(_,type)=>createOddballzSprite(type));
 for(const owner of owners)owner.holder=owners[1];
 const changes=[],w={cat,afterScript(){},resolveSprite:type=>owners[type],random:{next(){
  assert.ok(draws.length,'unexpected selection draw');return draws.shift();
 }}};
 const local=id=>changes.push(['local',id]),global=id=>changes.push(['global',id]);
 return {cat,owners,changes,sprite,enter:()=>stepOddballzMakeAMessOrEatEverything(w,1,0,local),
  exit:()=>stepOddballzMakeAMessOrEatEverything(w,0,1,local),decide:(enter=0,leave=0)=>stepOddballzGatheringDecide(w,enter,leave,local,global)};
}

test('MakeAMess and EatEverything clear the two type banks, preserve the gathering cap and coordinates, and detach on exit',()=>{
 for(const state of [31,32]){
  const {cat,owners,changes,enter,exit}=fixture(state);
  cat.field94fd=5;cat.field94fb=3;cat.field9503=18;
  cat.field9551.set([100,120]);cat.field9505[0]=18;cat.field95e9[0]=1;
  enter();
  assert.deepEqual([cat.field94fd,cat.field94fb,cat.field9503,cat.field9505[0],cat.field95e9[0]],[5,0,0,0,0]);
  assert.deepEqual([...cat.field9551.slice(0,3)],[100,120,-1]);
  assert.deepEqual(changes,[['local',69]]);
  cat.attachedType=18;cat.attachedBall=7;cat.trackAttachment=1;owners[18].field5f=1;
  exit();assert.deepEqual([cat.attachedType,cat.attachedBall,cat.trackAttachment,owners[18].field5f],[0,-1,0,0]);
 }
});

test('Gathering entry rolls the vertical meeting point first and keeps the count limit for the next idle activity',()=>{
 for(const [values,expectedCap] of [[[-5],3],[[25,20],4]]){
  const cat=createOddballzGatheringMemory(),draws=[0xfff9,107],changes=[];
  cat.field9551.fill(101);cat.field9505[3]=25;cat.field95e9[3]=1;
  cat.field9503=25;cat.field94fb=3;cat.field94f7=6;cat.field94f9=70;
  cat.sliders=Array(6);cat.sliders[5]={get value(){assert.ok(values.length);return values.shift();}};
  const w={cat,stage:{width:203,height:83},random:{next(){assert.ok(draws.length);return draws.shift();}}};
  stepOddballzGathering(w,1,0,id=>changes.push(id));
  assert.deepEqual([cat.field94ff,cat.field9501],[57,14]);
  assert.deepEqual([cat.field94fb,cat.field9503,cat.field94f7,cat.field94f9],[0,0,0,0]);
  assert.ok(cat.field9551.every(n=>n===-1));assert.ok(cat.field9505.every(n=>n===0));assert.equal(cat.field95e9[3],1);
  stepOddballzMakeAMessOrEatEverything(w,1,0,id=>changes.push(id));
  assert.deepEqual([cat.field94fd,cat.field94ff,cat.field9501,cat.field95e9[3]],[expectedCap,57,14,0]);
  assert.deepEqual([changes,draws,values],[[69,69],[],[]]);
 }
});

test('GatheringDecide uses fresh cap zero after action 450 and only increments when an eligible toy exists',()=>{
 for(const loose of [false,true]){
  const f=fixture(32);
  if(loose)f.owners[21].holder=null;
  f.decide(0,1);assert.equal(f.sprite.updates,0);
  f.decide(1);assert.equal(f.sprite.history[0],450);assert.equal(f.cat.field94fb,Number(loose));
  assert.deepEqual(f.changes,[['global',7]]);
 }
});

test('GatheringDecide preserves candidate order, excludes stored and visited toys and saves the walking origin',()=>{
 const draws=[1],f=fixture(31,draws),{cat,owners}=f;
 cat.field94fd=3;cat.field9505.set([17,19]);cat.field95e9.set([1,0]);
 owners[16].holder=owners[3];owners[17].holder=null;owners[18].holder=owners[4];
 owners[19].holder=null;owners[20].holder=owners[8];owners[26].holder=null;
 f.decide();assert.deepEqual(draws,[]);
 assert.deepEqual([cat.field9503,cat.targetType,cat.field94b5,cat.field94f9,cat.field94fb],[20,20,20,69,1]);
 assert.deepEqual(f.changes,[['local',24]]);
});

test('GatheringDecide forgets a toy exactly 64 pixels away even when shelved and checks later records of the same toy',()=>{
 const f=fixture(24,[0]),{cat,owners}=f;
 cat.field94fd=4;cat.field9505.set([17,17,18]);cat.field95e9.set([1,1,1]);
 cat.field9551.set([0,0,1,0,-64,0]);owners[17].middle={x:64,y:0};
 owners[17].holder=null;owners[25].holder=null;
 f.decide();assert.deepEqual([...cat.field9505.slice(0,3)],[0,17,0]);
 assert.deepEqual([...cat.field9551.slice(0,6)],[-1,-1,1,0,-1,-1]);
 assert.deepEqual([...cat.field95e9.slice(0,3)],[1,1,1]);assert.equal(cat.targetType,25);
});
