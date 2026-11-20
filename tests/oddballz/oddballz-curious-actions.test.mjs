import test from 'node:test';
import assert from 'node:assert/strict';
import {createOddballzSprite} from '../../web/oddballz/egg.js';
import {createOddballzScriptFudgers} from '../../web/oddballz/fudger.js';
import {createOddballzScriptSprite,ODDBALLZ_OPCODES as OP} from '../../web/oddballz/script.js';
import {redirectOddballzCuriousTarget,stepOddballzCuriousAction} from '../../web/oddballz/curious-actions.js';

function fixture(state,phase,draws){
 const sprite=createOddballzScriptSprite({next:()=>0});
 sprite.fudgers=createOddballzScriptFudgers();sprite.trace=[];
 const action={count:1,start:sprite.any,end:sprite.any,offset:0};
 sprite.library={actions:Array(802).fill(action),pool:[3,10,OP.endPos]};
 const body={state:new Int16Array(0x5cc),frameFlags:()=>0,endOfUpdate(){}};
 const cat={gs:{state:30},sm:{state},field94f7:phase,field9503:21,targetType:21,
  sliders:Array.from({length:8},()=>({value:50})),being:{sprite,body}};
 const hand=createOddballzSprite(5),toy=createOddballzSprite(21),changes=[];
 toy.middle={x:64,y:73};
 const w={cat,afterScript(){},resolveSprite:type=>type===21?toy:hand,
  random:{next(){assert.ok(draws.length,'unexpected Curious random draw');return draws.shift();}}};
 const local=id=>changes.push(['local',id]),global=id=>changes.push(['global',id]);
 return {cat,toy,hand,sprite,changes,plays:()=>sprite.trace.filter(row=>row[0]==='play').map(row=>row[1]),
  step:(leave=false)=>stepOddballzCuriousAction(w,state,leave,local,global),
  redirect:()=>redirectOddballzCuriousTarget(w,local,global)};
}

test('Curious stare and poke save the walking target before local 24, drawing only for stare',()=>{
 for(const state of [76,77]){
  const draws=state===76?[17]:[],f=fixture(state,0,draws);
  f.step(true);assert.equal(f.sprite.updates,0);
  f.step();assert.deepEqual(f.changes,[['local',24]]);
  assert.deepEqual([f.cat.field94f7,f.cat.field94f9,f.cat.field94b5,f.cat.targetType],[1,state,21,21]);
  assert.equal(f.cat.field9733,state===76?3:undefined);assert.deepEqual(draws,[]);
 }
});

test('Curious stare aligns to the toy and switches head tilt and gaze at the 80 boundary',()=>{
 for(const draw of [79,80]){
  const f=fixture(76,1,[draw]);f.step();
  assert.deepEqual(f.plays(),[404,146,216]);
  const words=Array.from(f.sprite.levels[0].words),start=words.indexOf(OP.alignBallToPtSetup);
  assert.ok(start>=0);assert.deepEqual(words.slice(start,start+4),[OP.alignBallToPtSetup,66,64,73]);
  assert.equal(f.sprite.lookSprite,draw===79?f.toy:f.hand);
  assert.equal(f.sprite.fudgers[5].target,draw===79?10:0);
  assert.equal(f.cat.field94f7,draw===79?2:1);
 }
});

test('Curious poke chooses the slider variant, repeats the interruption and exits through the native globals',()=>{
 for(const [draws,expected,counter] of [[[79,49],[404,797,798],2],[[79,50],[404,797,799],2],[[80],[404,797,800,450,797],1]]){
  const f=fixture(77,1,draws);f.step();assert.deepEqual(f.plays(),expected);
  assert.equal(f.cat.field94f7,counter);assert.deepEqual(draws,[]);
 }
 for(const [state,draws,action,exit] of [[77,[49,49],801,36],[77,[50,50],800,7],[76,[49],148,36]]){
  const f=fixture(state,3,draws);f.step();assert.deepEqual(f.plays(),[action]);
  assert.deepEqual(f.changes,[['global',exit]]);assert.equal(f.cat.targetType,exit===36?0:21);
 }
});

test('Curious target check consumes movement and distinguishes held toys and global retry cases',()=>{
 for(const gs of [30,31,32,36,42]){
  const retry=gs!==32,draws=retry?[49]:[],f=fixture(76,1,draws);
  f.cat.gs.state=gs;f.toy.field7e67=1;f.step();
  assert.equal(f.toy.field7e67,0);assert.deepEqual(f.plays(),[]);
  assert.deepEqual(f.changes,[['local',retry?24:69]]);assert.deepEqual(draws,[]);
 }
 const f=fixture(77,1,[50]);assert.equal(f.redirect(),false);
 f.toy.holder=f.hand;assert.equal(f.redirect(),true);assert.deepEqual(f.changes,[['global',7]]);
});
