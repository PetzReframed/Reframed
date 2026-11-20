//1110:02fc (+57c): direct +560 for IDs0..86, then +590 IDs-only reset.
//Real76 controllers, tiny explicit owners; no world, assets or expiry wrapper.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as states from '../../web/oddballz/states.js';
import {createOddballzScriptFudgers} from '../../web/oddballz/fudger.js';
import {emptyOddballzLnzModel} from '../../web/oddballz/lnz.js';

//Native12e5 selectors expanded through79fa's ascending selected-bank slots.
const SELECTED=[
 [14],[14],[15],[15],[16],[16],[18],[18],[17],[17],[19,20],[19,20],
 [34],[31],[32],[36],[37],[33],[30],[34],[31],[32],[36],[37],[33],[30],
 [39],[40],[41],[42],[43],[44],[45],[46],[47],[48],[49],[50],[51],[52],[53],[54],[55],[56],
 [57],[58],[59],[60],[61],[62],[63],[64],[65],[66],[67],[68],[69],[70],[71],[72],[73],[74],
 [0],[1],[2],[3],[4],[5],[10],[11],[20],[20],[19],[19],
 [21,22],[21,22],[23,24],[23,24],[25,26],[25,26],[27,28],[27,28],[29],[29],
 [21,22,23,24],[21,22,23,24],[25,26,27,28],
];
function fixture(){
 const banks=createOddballzScriptFudgers(),sprite={fudgers:banks},model=emptyOddballzLnzModel();
 model.scaleBounds={model:[0,300],ball:[0,400]};
 const percentages=new Int16Array(179).fill(55),timed=new Int16Array(20);
 for(let i=0;i<10;i++){timed[2*i]=i;timed[2*i+1]=100+i;}
 for(const bank of banks)bank.setTarget(77);
 return{banks,sprite,model,percentages,timed,localState:0x54};
}
const reset=f=>states.resetOddballzBaseEffects(f.sprite,f.model,f.localState,f.percentages,f.timed);

test('base reset writes87 percentages and exactly106 configure/target pairs in original order',()=>{
 const f=fixture(),events=[],timedBefore=Array.from(f.timed);
 f.percentages=new Proxy(Array(179).fill(55),{set(target,key,value){events.push(['percentage',Number(key),value]);target[key]=value;return true;}});
 for(const [i,bank]of f.banks.entries())for(const method of ['configure','setTarget']){
  const original=bank[method];bank[method]=function(...args){assert.deepEqual(Array.from(f.timed),timedBefore,'timed IDs reset only after all effects');events.push([method,i,...args]);return original.apply(this,args);};
 }
 reset(f);
 const expected=SELECTED.flatMap((indices,id)=>[['percentage',id,0],...indices.flatMap(i=>[['configure',i,2000,1,90,0],['setTarget',i,0]])]);
 assert.equal(SELECTED.length,87);assert.equal(SELECTED.flat().length,106);assert.deepEqual(events,expected);
 assert.ok(f.percentages.slice(87).every(v=>v===55));assert.deepEqual(Array.from(f.timed).filter((_,i)=>i%2===0),Array(10).fill(-1));
 assert.deepEqual(Array.from(f.timed).filter((_,i)=>i%2===1),Array.from({length:10},(_,i)=>100+i));
});

test('direct reset has no CatOut, food-owner, age or RNG gates and keeps unrelated bank owners',()=>{
 const f=fixture(),owners=f.banks.slice(),untouched=[6,7,8,9,12,13,35,38,75],before=untouched.map(i=>({...f.banks[i]}));
 for(const name of ['random','resolveSprite','being','age'])Object.defineProperty(f.sprite,name,{get(){assert.fail(`direct reset accessed ${name}`);}});
 reset(f);f.banks.forEach((bank,i)=>assert.equal(bank,owners[i]));
 untouched.forEach((i,n)=>assert.deepEqual(f.banks[i],before[n]));
 assert.ok(f.percentages.slice(0,87).every(v=>v===0));assert.equal(f.banks[40].target,0,'age-sensitive expiry ID27 still applies directly');
 assert.equal(f.banks[19].target,0);assert.equal(f.banks[20].target,0,'eye selectors do not require tool12/13');
 assert.equal(f.banks[14].maxSpeed,20);assert.equal(f.banks[14].acceleration,20);assert.equal(f.banks[14].steps,1);
});

test('reset uses actual model bounds and native state5c upper-only exception for scale selectors',()=>{
 for(const [localState,modelBounds,expected]of [[0x54,[20,80],-20],[0x5c,[20,80],0],[0x5c,[120,80],20]]){
  const f=fixture();f.localState=localState;f.model.scaleBounds={model:modelBounds,ball:[150,250]};reset(f);
  assert.equal(f.banks[18].target,expected);assert.equal(f.banks[17].target,20);assert.equal(f.percentages[6],0);assert.equal(f.percentages[9],0);
 }
});

test('direct reset configures and targets without updating or consuming existing one-shots',()=>{
 const f=fixture();f.banks[17].setNow(23);f.banks[18].setNow(29);
 for(const bank of f.banks)bank.update=()=>assert.fail('effect reset advanced a controller');
 reset(f);assert.deepEqual([17,18].map(i=>[f.banks[i].once,f.banks[i].value,f.banks[i].target]),[[true,23,0],[true,29,0]]);
});

test('mid-loop configure failure preserves prior effects and the current percentage but skips final ID reset',()=>{
 const f=fixture(),error=Error('bank34 configure failure'),before=Array.from(f.timed);
 f.banks[34].configure=()=>{throw error;};assert.throws(()=>reset(f),e=>e===error);
 assert.ok(f.percentages.slice(0,13).every(v=>v===0));assert.ok(f.percentages.slice(13).every(v=>v===55));
 assert.equal(f.banks[19].target,0);assert.equal(f.banks[20].target,0);assert.equal(f.banks[34].target,77);assert.equal(f.banks[31].target,77);
 assert.deepEqual(Array.from(f.timed),before);
});

test('group target failure keeps its configured prefix without applying the next selected bank or later effects',()=>{
 const f=fixture(),error=Error('bank19 target failure'),before=Array.from(f.timed);
 f.banks[19].setTarget=()=>{throw error;};assert.throws(()=>reset(f),e=>e===error);
 assert.ok(f.percentages.slice(0,11).every(v=>v===0));assert.ok(f.percentages.slice(11).every(v=>v===55));
 assert.equal(f.banks[19].maxSpeed,20);assert.equal(f.banks[19].target,77);assert.equal(f.banks[20].maxSpeed,10);assert.equal(f.banks[20].target,77);
 assert.deepEqual(Array.from(f.timed),before);
});
