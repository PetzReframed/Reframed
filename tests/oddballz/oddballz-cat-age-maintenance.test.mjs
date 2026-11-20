//10c0:299b..2ab1 after the15 slider updates. Explicit Cat inline words and
//real XSlider owners; refresh is the synchronous380d boundary, not world load.
import test from 'node:test';
import assert from 'node:assert/strict';
import {createOddballzCatSliderBank,updateOddballzCatSliderBank} from '../../web/oddballz/cat-sliders.js';
const api=()=>import('../../web/oddballz/cat-sliders.js');
function fixture(age,ticks=0,lastAge=age){
 const bank=createOddballzCatSliderBank(()=>assert.fail('age mode1 must not read a clock'));
 bank[14].configure(1,14);bank[14].setValue(age);
 return{owner:{ageTicks:ticks,lastAge},bank};
}

test('age1 advances at50400 updates and all other ages at1209600, with exact boundary behavior',async()=>{
 const {maintainOddballzCatAge:maintain}=await api();
 for(const [age,threshold]of [[1,50400],[0,1209600],[2,1209600]]){
  const {owner,bank}=fixture(age,threshold-2),seen=[];
  const refresh=(actual,owners)=>{assert.equal(actual,owner);assert.equal(owners,bank);seen.push([owner.ageTicks,owner.lastAge,bank[14].value]);};
  maintain(owner,bank,refresh);assert.equal(owner.ageTicks,threshold-1);assert.equal(bank[14].value,age);assert.deepEqual(seen,[]);
  maintain(owner,bank,refresh);assert.equal(owner.ageTicks,0);assert.equal(bank[14].value,age+6);assert.deepEqual(seen,[[0,age+6,age+6]]);
 }
});

test('the inline LONG increment wraps signed before threshold comparison',async()=>{
 const {maintainOddballzCatAge:maintain}=await api();
 for(const [before,after]of [[2147483647,-2147483648],[-1,0],[-2147483648,-2147483647]]){
  const {owner,bank}=fixture(1,before);maintain(owner,bank,()=>assert.fail('no changed age'));
  assert.equal(owner.ageTicks,after);assert.equal(owner.lastAge,1);assert.equal(bank[14].value,1);
 }
});

test('saturated real age still resets timer but unchanged100 does not refresh',async()=>{
 const {maintainOddballzCatAge:maintain}=await api(),{owner,bank}=fixture(100,1209599);
 maintain(owner,bank,()=>assert.fail('clamped age is unchanged'));
 assert.deepEqual(owner,{ageTicks:0,lastAge:100});assert.equal(bank[14].value,100);
});

test('exitEgg lastAge minus1 forces one refresh without resetting the live timer',async()=>{
 const {maintainOddballzCatAge:maintain}=await api(),{owner,bank}=fixture(50,17,-1),seen=[];
 const refresh=()=>seen.push([owner.ageTicks,owner.lastAge]);
 maintain(owner,bank,refresh);maintain(owner,bank,refresh);
 assert.deepEqual(seen,[[18,50]]);assert.deepEqual(owner,{ageTicks:19,lastAge:50});
});

test('threshold, comparison and lastAge store each read the current age before refresh reads it again',async()=>{
 const {maintainOddballzCatAge:maintain}=await api(),{owner,bank}=fixture(1,0,8),events=[];
 const values=[1,9,10,11];let reads=0;
 Object.defineProperty(bank[14],'value',{get(){events.push(['read',owner.ageTicks,owner.lastAge]);return values[reads++];}});
 maintain(owner,bank,(actual,owners)=>{events.push(['refresh',actual.lastAge,owners[14].value]);});
 assert.equal(reads,4);assert.deepEqual(events,[['read',1,8],['read',1,8],['read',1,8],['read',1,10],['refresh',10,11]]);
 assert.deepEqual(owner,{ageTicks:1,lastAge:10});
});

test('timer zero is visible to real add setter, and a throwing setter preserves that prefix',async()=>{
 const {maintainOddballzCatAge:maintain}=await api(),{owner,bank}=fixture(1,50399),failure=Error('setter'),seen=[];
 bank[14].setValue=function(value){seen.push([this===bank[14],owner.ageTicks,owner.lastAge,value]);throw failure;};
 assert.throws(()=>maintain(owner,bank,()=>assert.fail('refresh after failed add')),error=>error===failure);
 assert.deepEqual(seen,[[true,0,1,7]]);assert.deepEqual(owner,{ageTicks:0,lastAge:1});assert.equal(bank[14].value,1);
});

test('failed reconstruction preserves new lastAge and completed add without automatic retry',async()=>{
 const {maintainOddballzCatAge:maintain}=await api(),{owner,bank}=fixture(1,50399),failure=Error('380d');let calls=0;
 assert.throws(()=>maintain(owner,bank,()=>{calls++;assert.deepEqual(owner,{ageTicks:0,lastAge:7});throw failure;}),error=>error===failure);
 maintain(owner,bank,()=>{calls++;});assert.equal(calls,1);assert.deepEqual(owner,{ageTicks:1,lastAge:7});assert.equal(bank[14].value,7);
});

test('ordered bank updates remain a separate caller step and maintenance uses their resulting age',async()=>{
 const {maintainOddballzCatAge:maintain}=await api(),{owner,bank}=fixture(1,0,1),events=[];
 for(let i=0;i<15;i++){const update=bank[i].update;bank[i].update=function(){events.push(i);update.call(this);if(i===14)this.setValue(9);};}
 updateOddballzCatSliderBank(bank);maintain(owner,bank,()=>events.push(['refresh',owner.lastAge]));
 assert.deepEqual(events,[...Array.from({length:15},(_,i)=>i),['refresh',9]]);assert.deepEqual(owner,{ageTicks:1,lastAge:9});
});

test('missing inline age state or refresh dependency has no fabricated default',async()=>{
 const {maintainOddballzCatAge:maintain}=await api(),{bank}=fixture(1);
 for(const owner of [{lastAge:1},{ageTicks:0}])assert.throws(()=>maintain(owner,bank,()=>{}),error=>error.name==='Error'&&/age/i.test(error.message));
 const owner={ageTicks:0,lastAge:1};assert.throws(()=>maintain(owner,bank),error=>error.name==='Error'&&/refresh/i.test(error.message));
 assert.deepEqual(owner,{ageTicks:0,lastAge:1});assert.equal(bank[14].value,1);
});
