// XFUDGER.CPP 1050:0201 and 10a9. Arithmetic only: no sprite lookup,
// tether physics, script playback, assets, browser or timers.
import test from 'node:test';
import assert from 'node:assert/strict';
import {createOddballzFudger} from '../../web/oddballz/fudger.js';
const near=(actual,expected)=>assert.ok(Math.abs(actual-expected)<1e-10,`${actual} != ${expected}`);

test('swing setter retains signed-long target history and resets only on entry',()=>{
 const f=createOddballzFudger({type:1});f.setSwing(70000);
 assert.deepEqual([f.mode,f.target,f.swingPrevious,f.swingOlder,f.swingEnergy,f.swingDelta,f.swingUnused],[5,70000,70000,70000,0,0,0]);
 assert.equal(f.swingDirection,undefined,'the native constructor and setter do not initialize +11e');
 f.update(0);f.swingEnergy=30;f.swingDelta=4;f.swingUnused=9;
 f.setSwing(70001);f.setSwing(70002);
 assert.deepEqual([f.target,f.swingPrevious,f.swingOlder,f.swingEnergy,f.swingDelta,f.swingUnused],[70002,70001,70000,30,4,9]);
 f.stop();f.setSwing(-70000);
 assert.deepEqual([f.target,f.swingPrevious,f.swingOlder,f.swingEnergy,f.swingDelta,f.swingUnused,f.swingDirection],[-70000,-70000,-70000,0,0,0,-1]);
});

test('the normal first setter/update resolves the retained unknown direction without guessing zero',()=>{
 const f=createOddballzFudger();f.setSwing(123);
 assert.equal(f.swingDirection,undefined);assert.equal(f.update(0),0);
 assert.deepEqual([f.swingDirection,f.swingEnergy,f.swingDelta,f.mode],[-1,0,0,5]);
 f.setSwing(118);assert.equal(f.update(0),-5);
 assert.deepEqual([f.swingEnergy,f.swingDelta,f.swingDirection],[12.5,-5,-1]);
 f.setSwing(113);assert.equal(f.update(0),-3);
 assert.deepEqual([f.swingEnergy,f.swingDelta],[6.25,-5]);
});

test('a changed target before the first update cannot invent an uninitialized direction',()=>{
 const f=createOddballzFudger();f.setSwing(0);f.setSwing(5);
 assert.throws(()=>f.update(0),/swing requires a known direction/);
 assert.deepEqual([f.swingDirection,f.swingEnergy,f.swingDelta],[undefined,0,0]);
 f.stop();f.setSwing(5);assert.equal(f.update(0),0);assert.equal(f.swingDirection,-1);
});

test('swing work uses the native equality against the direction boolean, not a sign comparison',()=>{
 const f=createOddballzFudger();f.setSwing(0);f.swingDirection=1;f.swingEnergy=20;
 f.setSwing(1);assert.equal(f.update(0),4);
 assert.deepEqual([f.swingEnergy,f.swingDirection,f.swingDelta],[7.5,1,1]);
 const other=createOddballzFudger();other.setSwing(0);other.swingDirection=1;other.swingEnergy=20;
 other.setSwing(2);assert.equal(other.update(0),6);
 assert.deepEqual([other.swingEnergy,other.swingDirection,other.swingDelta],[15,1,2]);
});

test('negative work energy reverses direction before calculating output and friction',()=>{
 const f=createOddballzFudger();f.setSwing(0);f.swingDirection=1;
 f.setSwing(1);assert.equal(f.update(0),-2);
 assert.deepEqual([f.swingEnergy,f.swingDirection,f.swingDelta],[2.5,-1,1]);
});

test('target movement and previous movement retain the original signed-word wrapping',()=>{
 const f=createOddballzFudger();f.setSwing(32767);f.update(0);
 f.setSwing(-32768);assert.equal(f.update(0),2);
 assert.deepEqual([f.swingDelta,f.swingDirection,f.swingEnergy],[1,1,2.5]);
 f.setSwing(32767);f.swingEnergy=20;f.swingDelta=32767;
 // -1 - 32767 is an extended subtraction, not another signed-word store.
 assert.equal(f.update(0),-445);assert.equal(f.swingEnergy,81910);assert.equal(f.swingDelta,-1);
});

for(const sign of [-1,1])test(`turning point uses the original two square roots (${sign})`,()=>{
 const f=createOddballzFudger();f.setSwing(0);
 assert.equal(f.update(sign*64),sign*59);
 assert.equal(f.swingDirection,-sign);near(f.swingEnergy,248);
 // Native cos receives the stored-double angle; the port retains its existing
 // Math.cos precision boundary. These fixed integer outputs are insensitive to it.
});

test('swing does not wrap angular outputs and reverses at input limits, not output limits',()=>{
 const f=createOddballzFudger({type:1});f.setSwing(0);f.swingDirection=1;f.swingEnergy=10000;
 assert.equal(f.update(0),110);assert.equal(f.swingDirection,1);
 f.swingEnergy=100000;assert.ok(f.update(200)>128,'mode5 does not call the angular wrapper');
 for(const sign of [-1,1]){
  const limited=createOddballzFudger({min:-2,max:2});limited.setSwing(0);limited.swingDirection=sign;limited.swingEnergy=10000;
  assert.equal(limited.update(0),sign*2);assert.equal(limited.swingDirection,sign,'outer clipping alone does not reverse swing');
  limited.swingEnergy=10000;limited.update(sign*3);assert.equal(limited.swingDirection,-sign);
 }
});

test('suspend and one-shot override retain swing state without advancing its arithmetic',()=>{
 const f=createOddballzFudger();f.setSwing(0);f.update(0);f.setSwing(-5);f.update(0);
 f.suspend();assert.equal(f.update(10),10);assert.deepEqual([f.swingEnergy,f.swingDelta,f.swingDirection],[12.5,-5,-1]);
 f.resume();assert.equal(f.mode,5);
 f.setNow(12);f.setSwing(8);assert.equal(f.update(0),8);
 assert.deepEqual([f.swingEnergy,f.swingDelta,f.swingDirection,f.once],[0,0,-1,false]);
 assert.equal(f.update(0),0);assert.equal(f.mode,5);
});
