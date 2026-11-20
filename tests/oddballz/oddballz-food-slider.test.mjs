//XSlider1038:0000..0532; food1108:0d47 configures all four as mode2.
//Independent integer/deadline fixtures, no food stand-in or wall clock.
import test from 'node:test';
import assert from 'node:assert/strict';
//New module: dynamic import keeps a missing implementation an individual test
//failure rather than preventing the test harness from collecting its cases.
const slider=async readTicks=>(await import('../../web/oddballz/slider.js')).createOddballzSlider(readTicks);

test('slider constructor preserves native written defaults and unwritten setup fields',async()=>{
 const s=await slider(()=>assert.fail('constructor must not read clock'));
 assert.deepEqual([s.value,s.previous,s.shape,s.rate,s.mode,s.deadline,s.phase],[50,50,50,0,0,0,0]);
 assert.equal(s.center,undefined);assert.equal(s.period,undefined);assert.equal(s.id,undefined);assert.equal(s.difference(),0);
});

test('slider setters narrow WORDs before clamping and add/subtract wrap before setter dispatch',async()=>{
 const s=await slider();
 s.setValue(65535);assert.equal(s.value,0);s.setValue(70000);assert.equal(s.value,100);
 s.add(32767);assert.equal(s.value,0);s.setValue(50);s.subtract(-32768);assert.equal(s.value,0);
 s.setValue(50);s.add(65535);assert.equal(s.value,49);s.subtract(65535);assert.equal(s.value,50);
 s.setCenter(65535);assert.equal(s.center,0);s.setCenter(32767);assert.equal(s.center,100);
 s.setRate(65535);s.setPeriod(32768);s.setShape(70000);assert.deepEqual([s.rate,s.period,s.shape],[-1,-32768,4464]);
 const calls=[],set=s.setValue;s.setValue=function(value){calls.push(value);return set.call(this,value);};
 s.add(32767);s.subtract(32768);assert.deepEqual(calls,[-32719,-32768]);
});

test('configuration stores mode and index without resetting current values or deadlines',async()=>{
 const s=await slider();s.setValue(70);s.setCenter(80);s.setRate(3);s.deadline=99;
 s.configure(2,65535);assert.deepEqual([s.mode,s.id,s.value,s.previous,s.center,s.rate,s.deadline],[2,-1,70,50,80,3,99]);
 s.configure(0,4);assert.deepEqual([s.mode,s.id,s.value,s.center,s.deadline],[0,4,70,80,99]);
});

test('modes0 and1 preserve prior difference and never read the clock',async()=>{
 const s=await slider(()=>assert.fail('idle mode must not read clock'));s.setValue(61);
 for(const mode of [0,1]){s.configure(mode,0);s.update();assert.equal(s.value,61);assert.equal(s.previous,50);assert.equal(s.difference(),11);}
});

test('mode2 uses strict deadline admission and a second clock read after stepping',async()=>{
 const seen=[],ticks=[0,1,7,127,128,140];let s;
 s=await slider(()=>{seen.push([s.value,s.previous,s.deadline]);return ticks.shift();});
 s.configure(2,0);s.setCenter(53);s.setRate(2);
 s.update();assert.deepEqual([s.value,s.previous,s.deadline],[50,50,0]);
 s.update();assert.deepEqual([s.value,s.previous,s.deadline],[51,50,127]);
 s.update();assert.equal(s.value,51);s.update();assert.deepEqual([s.value,s.previous,s.deadline],[52,51,260]);
 assert.deepEqual(seen,[[50,50,0],[50,50,0],[51,50,0],[51,50,127],[51,50,127],[52,50,127]]);
});

test('mode2 moves one unit down without catch-up and reschedules unchanged centers',async()=>{
 let tick=10000,calls=0;const s=await slider(()=>{calls++;return tick;});s.configure(2,1);s.setCenter(49);s.setRate(1);
 s.update();assert.deepEqual([s.value,s.previous,s.deadline],[49,50,10060]);
 tick=20000;s.update();assert.deepEqual([s.value,s.previous,s.deadline],[49,50,20060]);assert.equal(calls,4);
});

test('mode2 retains unsigned deadline comparisons, negative rates and DWORD overflow',async()=>{
 let tick=0xfffffff0;const s=await slider(()=>tick);s.configure(2,2);s.setCenter(60);s.setRate(2);
 s.update();assert.deepEqual([s.value,s.deadline],[51,104]);
 tick=5;s.update();assert.equal(s.value,51);tick=105;s.update();assert.deepEqual([s.value,s.deadline],[52,225]);
 s.deadline=0;s.setRate(-1);tick=20;s.update();assert.deepEqual([s.value,s.deadline],[53,4294967256]);
 tick=21;s.update();assert.equal(s.value,53);
});

test('mode2 snapshots old value before clock callbacks and publishes previous only at the end',async()=>{
 let s,calls=0;const trace=[];s=await slider(()=>{
  trace.push([s.value,s.previous,s.deadline]);if(calls++===0)s.setValue(60);return calls;
 });
 s.configure(2,3);s.setCenter(62);s.setRate(0);s.update();
 assert.deepEqual(trace,[[50,50,0],[61,50,0]]);assert.deepEqual([s.value,s.previous,s.deadline,s.difference()],[61,50,2,11]);
});

test('food-mode missing center and unknown slider modes are explicit boundaries',async()=>{
 const s=await slider(()=>1);s.configure(2,0);assert.throws(()=>s.update(),/center/i);
 for(const mode of [5,-1])assert.throws(()=>s.configure(mode,0),/mode|ported/i);
 const noClock=await slider();noClock.configure(2,0);noClock.setCenter(70);assert.throws(()=>noClock.update(),/clock|tick/i);
});
