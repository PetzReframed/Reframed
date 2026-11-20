import test from 'node:test';
import assert from 'node:assert/strict';
import {createOddballzSprite} from '../../web/oddballz/egg.js';
import {createOddballzCat} from '../../web/oddballz/states.js';
import {createOddballzScriptSprite,ODDBALLZ_OPCODES as OP} from '../../web/oddballz/script.js';
import {stepOddballzCurious,stepOddballzCuriousCircle} from '../../web/oddballz/curious.js';

function fixture(draws){
 const cat=createOddballzCat(),sprite=createOddballzScriptSprite({next:()=>0});
 const body={state:new Int16Array(0x5cc),endOfUpdate(){},frameFlags:()=>0};
 const owners=Array.from({length:27},(_,type)=>createOddballzSprite(type)),changes=[];
 cat.being={body,sprite};cat.sliders=Array.from({length:15},()=>({value:50}));
 const w={cat,resolveSprite:type=>owners[type],afterScript(){},
  random:{next(){assert.ok(draws.length,'unexpected draw');return draws.shift();}}};
 const local=id=>changes.push(['local',id]),global=id=>changes.push(['global',id]);
 return {cat,sprite,owners,changes,entry:(age=assert.fail)=>stepOddballzCurious(w,1,0,local,global,age,assert.fail),
  leave:reset=>stepOddballzCurious(w,0,1,local,global,assert.fail,reset),
  circle:()=>stepOddballzCuriousCircle(w,0,0,local,global)};
}

test('Curious keeps a supplied cursor target and weights circle, stare and poke one to two to three',()=>{
 for(const [choice,expected] of [75,76,76,77,77,77].entries()){
  const draws=[20,123,choice],f=fixture(draws);f.cat.targetType=5;f.owners[5].field7e67=1;
  f.entry();
  assert.deepEqual([f.cat.field9503,f.cat.targetType,f.owners[5].field7e67,f.cat.field94f7,f.cat.field94f9],[5,5,0,0,0]);
  assert.deepEqual(f.changes,[['local',expected]]);assert.deepEqual(draws,[]);
 }
});

test('Curious scans resting toys in type order and returns to navigation if every toy is moving or stored',()=>{
 const draws=[99,3,0],f=fixture(draws);f.cat.targetType=0;
 for(let id=16;id<=26;id++)f.owners[id].holder=f.owners[[1,3,4][id%3]];
 f.owners[17].holder=null;f.owners[19].holder=null;f.owners[19].speed=2;f.owners[26].holder=null;
 f.entry();assert.equal(f.cat.targetType,26);assert.deepEqual(f.changes,[['local',75]]);
 f.cat.targetType=0;f.owners[17].speed=-1;f.owners[26].holder=f.owners[4];draws.push(99);
 f.entry();assert.deepEqual(f.changes.at(-1),['global',7]);assert.deepEqual(draws,[]);
});

test('Curious action 927 uses the age gate before the target draw and resets controllers on departure',()=>{
 for(const ageRoll of [49,50]){
  const draws=[19,ageRoll,20,5],f=fixture(draws),{sprite,cat}=f;
  cat.targetType=5;sprite.trace=[];sprite.table[0]=1;sprite.fudgers=[];
  sprite.library={actions:{927:{offset:0,count:2,start:sprite.any,end:sprite.any}},
   pool:Int16Array.from([3,100,OP.endPos,3,101,OP.endPos])};
  f.entry(owner=>{assert.equal(owner,cat);assert.deepEqual(draws,[20,5]);return 50;});
  assert.deepEqual(sprite.trace.find(row=>row[0]==='play'),['play',927,Number(ageRoll>=50)]);
  assert.equal(sprite.tableIndex,Number(ageRoll>=50));
  let resets=0;f.leave(banks=>{assert.equal(banks,sprite.fudgers);resets++;});
  assert.equal(resets,1);assert.deepEqual(draws,[]);
 }
});

test('Curious Circle samples the current hand at every waypoint and keeps the chosen direction across walks',()=>{
 for(const [direction,dx,exit] of [[0,-150,49],[1,150,50]]){
  const draws=[direction],f=fixture(draws),{cat}=f;
  cat.sm.state=75;cat.field94f7=0;cat.field9503=5;cat.sliders[1].value=0;
  f.owners[5].middle={x:100,y:200};f.circle();
  assert.deepEqual([cat.field93a5,cat.field93a7,cat.field94f9,cat.field94b1,cat.field94b5],[100,50,75,1,0]);
  f.owners[5].middle={x:320,y:220};f.circle();
  assert.deepEqual([cat.field93a5,cat.field93a7],[320+dx,220]);
  f.circle();f.circle();assert.equal(cat.field94f7,4);
  draws.push(exit);f.circle();
  assert.deepEqual(f.changes,[['local',24],['local',24],['local',24],['local',24],['global',exit<50?36:7]]);
  assert.equal(cat.targetType,exit<50?0:5);assert.deepEqual(draws,[]);
 }
});
