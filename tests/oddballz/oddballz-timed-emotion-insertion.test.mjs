//1110:0164/+598 uses actual Cat timed records and an explicit synchronous +56c
//boundary. No public consumer, fake expiry, original assets, or real timers.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as states from '../../web/oddballz/states.js';
const insert=(...args)=>states.insertOddballzTimedEmotion(...args);
function fixture(full=false){
 const cat=states.createOddballzCat(),rows=cat.timedEmotions;
 for(let i=0;i<10;i++){rows[2*i]=full?10+i:-1;rows[2*i+1]=100+i;}
 cat.events[0]=84;cat.emotionCooldown=7;cat.learningCooldown=9;
 return{cat,rows};
}
const random=(value=0)=>({calls:0,next(){this.calls++;return value;}});
const words=rows=>Array.from(rows);
const ordinaryError=error=>error?.name==='Error'&&/dispatch|synchronous|response/i.test(error.message);

test('empty insertion needs no dispatcher and uses native timer remainder plus AX quotient',()=>{
 for(const [draw,timer,quotient]of [[0,140,0],[34,616,0],[35,140,1],[32767,238,936]]){
  const {cat,rows}=fixture(),rng=random(draw),events=cat.events;
  assert.equal(insert(cat,65538,rng),quotient);
  assert.deepEqual(words(rows.slice(0,6)),[2,timer,-1,100,-1,101]);
  assert.equal(rng.calls,1);assert.equal(cat.events===events,true);assert.equal(cat.events[0],84);
  assert.equal(cat.emotionCooldown,7);assert.equal(cat.learningCooldown,9);
 }
});

test('only the first duplicate is removed before insertion and the historical final timer is retained',()=>{
 const {cat,rows}=fixture();rows.set([2,10,3,20,2,30]);rows[19]=777;
 const rng=random(0);insert(cat,2,rng);
 assert.deepEqual(words(rows),[2,140,3,20,2,30,-1,103,-1,104,-1,105,-1,106,-1,107,-1,108,-1,777]);
 assert.equal(rng.calls,1);
});

test('a duplicate in a full queue creates room without requiring or invoking a dispatcher',()=>{
 const {cat,rows}=fixture(true),rng=random(0);
 insert(cat,14,rng,()=>assert.fail('duplicate removal must make the final ID inactive'));
 assert.deepEqual(words(rows),[14,140,10,100,11,101,12,102,13,103,15,105,16,106,17,107,18,108,19,109]);
 assert.equal(rng.calls,1);
});

test('full insertion dispatches the exact seven initialized eviction words before shifting and RNG',()=>{
 const {cat,rows}=fixture(true),seen=[],before=words(rows),rng={next(){seen.push('rng');assert.equal(rows[0],77);return 35;}};
 let captured;
 assert.equal(insert(cat,77,rng,(owner,packet)=>{
  assert.equal(owner===cat,true);assert.deepEqual(words(rows),before);
  assert.deepEqual(packet,[5,-1,19,-100,-1,-1,0]);assert.equal(Object.keys(packet).length,7);
  captured=packet;seen.push('dispatch');
 }),1);
 assert.deepEqual(seen,['dispatch','rng']);
 assert.deepEqual(words(rows),[77,140,10,100,11,101,12,102,13,103,14,104,15,105,16,106,17,107,18,108]);
 assert.deepEqual(captured,[5,-1,19,-100,-1,-1,0]);
});

test('dispatch mutations remain live for the subsequent ID then timer shifts',()=>{
 const {cat,rows}=fixture(true);
 insert(cat,77,random(0),()=>{rows[0]=44;rows[1]=55;rows[16]=88;rows[17]=99;});
 assert.deepEqual(words(rows.slice(0,4)),[77,140,44,55]);
 assert.deepEqual(words(rows.slice(18)),[88,99]);
});

test('reentrant insertion completes before the outer live shift and second RNG draw',()=>{
 const {cat,rows}=fixture(true),seen=[],rng={next(){seen.push('rng');return seen.filter(x=>x==='rng').length;}};
 insert(cat,77,rng,()=>{
  seen.push('dispatch');rows[18]=-1;
  insert(cat,88,rng);seen.push('returned');
 });
 assert.deepEqual(seen,['dispatch','rng','returned','rng']);
 assert.deepEqual(words(rows.slice(0,6)),[77,168,88,154,10,100]);
 assert.deepEqual(words(rows.slice(18)),[17,107]);
});

test('a throwing response dispatcher preserves its own writes and stops before shift or RNG',()=>{
 const {cat,rows}=fixture(true),rng=random(),failure=Error('dispatch failure'),before=words(rows);
 assert.throws(()=>insert(cat,77,rng,()=>{rows[1]=555;throw failure;}),error=>error===failure);
 before[1]=555;assert.deepEqual(words(rows),before);assert.equal(rng.calls,0);
});

test('a throwing RNG retains duplicate removal, all shifts and the new ID but not a timer assignment',()=>{
 const {cat,rows}=fixture(true),failure=Error('rng failure');
 assert.throws(()=>insert(cat,14,{next(){assert.equal(rows[0],14);throw failure;}}),error=>error===failure);
 assert.deepEqual(words(rows),[14,100,10,100,11,101,12,102,13,103,15,105,16,106,17,107,18,108,19,109]);
});

test('indexed stores preserve descending ID-before-timer order followed by ID, RNG, timer',()=>{
 const {cat,rows}=fixture(),seen=[];
 cat.timedEmotions=new Proxy(rows,{get:(target,key)=>Reflect.get(target,key,target),set(target,key,value){seen.push([Number(key),value]);return Reflect.set(target,key,value,target);}});
 insert(cat,77,{next(){seen.push('rng');return 0;}});
 const expected=[];for(let i=9;i>0;i--){expected.push([2*i,-1],[2*i+1,99+i]);}
 expected.push([0,77],'rng',[1,140]);assert.deepEqual(seen,expected);
});

test('a missing dispatcher is rejected only on actual eviction before shift or RNG',()=>{
 const {cat,rows}=fixture(true),before=words(rows),rng=random();
 assert.throws(()=>insert(cat,77,rng),ordinaryError);
 assert.deepEqual(words(rows),before);assert.equal(rng.calls,0);
});

test('an asynchronous dispatcher result is rejected before shifting or drawing RNG',()=>{
 const {cat,rows}=fixture(true),rng=random(),before=words(rows);
 assert.throws(()=>insert(cat,77,rng,async()=>{rows[1]=555;}),ordinaryError);
 before[1]=555;assert.deepEqual(words(rows),before);assert.equal(rng.calls,0);
});

test('an unused asynchronous dispatcher is not invoked or required for an inactive final slot',()=>{
 const {cat,rows}=fixture(),rng=random();
 assert.equal(insert(cat,77,rng,async()=>assert.fail('no eviction')),0);
 assert.equal(rows[0],77);assert.equal(rows[1],140);assert.equal(rng.calls,1);
});
