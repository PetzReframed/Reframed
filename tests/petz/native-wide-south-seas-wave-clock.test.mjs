import test from 'node:test';
import assert from 'node:assert/strict';
import {createWideSouthSeasWaveClock} from '../../web/petz/native-wide-south-seas-water.js';

function randomSequence(values){
 let calls=0;
 return{next(){assert.ok(calls<values.length,'Rendering or an extra update must not consume a random draw.');return values[calls++];},get calls(){return calls;}};
}

test('South Seas initial wave uses the native five-to-fourteen-second draw and strict twentieth-tick polling',()=>{
 for(const [draw,due,start]of [[0,100,120],[39,280,300]]){
  const clock=createWideSouthSeasWaveClock(),random=randomSequence([draw,100,0]);
  assert.equal(clock.phase(0),31,'an uninitialized clock is dry');
  clock.update(0,random.next);clock.update(0,random.next);assert.equal(random.calls,1);
  for(let tick=1;tick<start;tick++){
   clock.update(tick,random.next);assert.equal(clock.phase(tick),31);
  }
  assert.equal(clock.phase(due),31,'equality with the scheduled deadline does not start the wave');
  assert.equal(random.calls,1);
  clock.update(start,random.next);assert.equal(clock.phase(start),0);assert.equal(random.calls,3);
 }
});

test('South Seas entry between poll ticks still waits for the first poll strictly after its deadline',()=>{
 const clock=createWideSouthSeasWaveClock(),random=randomSequence([0,100,0]);
 clock.update(7,random.next);
 for(const tick of [100,107,108,119]){clock.update(tick,random.next);assert.equal(clock.phase(tick),31);}
 clock.update(120,random.next);assert.equal(clock.phase(120),0);assert.equal(random.calls,3);
});

test('South Seas uses the native twenty-five-percent branch and inclusive short and long delay ranges',()=>{
 const cases=[
  {branch:24,offset:0,seconds:10},
  {branch:24,offset:19,seconds:29},
  {branch:25,offset:0,seconds:20},
  {branch:25,offset:19,seconds:39},
 ];
 for(const {branch,offset,seconds}of cases){
  // Low two bits are discarded by the native random helper. Values beyond
  // each modulus exercise the same draw without changing its selected delay.
  const random=randomSequence([0,(branch+100)*4+3,(offset+20)*4+3,100,0]);
  const clock=createWideSouthSeasWaveClock();clock.update(0,random.next);clock.update(120,random.next);
  const due=120+seconds*20;
  clock.update(due,random.next);assert.equal(clock.phase(due),seconds*20);assert.equal(random.calls,3);
  clock.update(due+19,random.next);assert.equal(clock.phase(due+19),seconds*20+19);assert.equal(random.calls,3);
  clock.update(due+20,random.next);assert.equal(clock.phase(due+20),0);assert.equal(random.calls,5);
 }
});

test('South Seas schedules the next wave from its start rather than from animation completion',()=>{
 const clock=createWideSouthSeasWaveClock(),random=randomSequence([0,0,0,100,0]);
 clock.update(0,random.next);clock.update(120,random.next);
 for(let tick=121;tick<=339;tick++)clock.update(tick,random.next);
 assert.equal(clock.phase(151),31,'the complete native animation occupies thirty-one game ticks');
 assert.equal(clock.phase(339),219);assert.equal(random.calls,3);
 clock.update(340,random.next);
 assert.equal(clock.phase(340),0,'the strict poll after start+200 occurs before a finish-based deadline');
 assert.equal(random.calls,5);
});

test('South Seas fractional presentation reads never advance the clock or consume randomness',()=>{
 const clock=createWideSouthSeasWaveClock(),random=randomSequence([0,100,0]);
 clock.update(0,random.next);clock.update(120,random.next);
 for(const fps of [20,40,60]){
  const phases=Array.from({length:fps/20},(_,index)=>index/(fps/20));
  for(let tick=120;tick<151;tick++){
   clock.update(tick,random.next);clock.update(tick,random.next);
   for(const fraction of phases){
    const when=tick+fraction,value=clock.phase(when);
    assert.ok(Math.abs(value-(when-120))<1e-12);assert.ok(value<31);
   }
  }
  assert.equal(clock.phase(151),31);
  assert.equal(clock.phase(1000000),999880,'reading a later presentation time does not schedule activity');
  assert.equal(clock.phase(120),0,'reads do not alter the start time');
 }
 assert.equal(random.calls,3);
});

test('South Seas skips missed polls without producing a catch-up burst after a long tick gap',()=>{
 const clock=createWideSouthSeasWaveClock(),random=randomSequence([0,100,0,0,0]);
 clock.update(0,random.next);
 clock.update(100001,random.next);assert.equal(clock.phase(100001),31);assert.equal(random.calls,1);
 clock.update(100020,random.next);assert.equal(clock.phase(100020),0);assert.equal(random.calls,3);
 for(let repeat=0;repeat<4;repeat++)clock.update(100020,random.next);
 clock.update(100420,random.next);assert.equal(clock.phase(100420),400);assert.equal(random.calls,3);
 clock.update(100440,random.next);assert.equal(clock.phase(100440),0);assert.equal(random.calls,5);
});

test('wave starts notify once and disabling cancels water and reschedules a full initial delay',()=>{
 const clock=createWideSouthSeasWaveClock(),random=randomSequence([0,100,0,0,100,0]);
 assert.equal(clock.update(0,random.next),false);
 assert.equal(clock.update(120,random.next),true);assert.equal(clock.update(120,random.next),false);
 assert.equal(clock.phase(121),1);
 assert.equal(clock.update(121,random.next,true),false);assert.equal(clock.phase(121),31);
 for(let tick=122;tick<200;tick++)assert.equal(clock.update(tick,random.next,true),false);
 assert.equal(random.calls,3);
 assert.equal(clock.update(200,random.next),false);assert.equal(clock.phase(200),31);
 assert.equal(clock.update(300,random.next),false);
 assert.equal(clock.update(320,random.next),true);assert.equal(clock.phase(320),0);
});
