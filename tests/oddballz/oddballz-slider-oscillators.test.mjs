//Source-derived oscillator component fixtures; no Cat/profile/pointer wiring.
//1038:0105/02cc, retained food-slider/slider.asm and static-slider-constants.
//Fixed integer outputs avoid transcendental truncation edges; these fixtures
//do not establish bit-identical Borland sin/asin/pow for arbitrary inputs.
import test from 'node:test';
import assert from 'node:assert/strict';
import {createOddballzSlider} from '../../web/oddballz/slider.js';

function oscillator(mode,readTicks,period=1,shape=50){
 const s=createOddballzSlider(readTicks);s.configure(mode,2);s.setPeriod(period);s.setShape(shape);return s;
}

test('mode3 applies the sine power curve with one clock read per update',()=>{
 let now=0,calls=0;const s=oscillator(3,()=>{calls++;return now;});
 //At 60ticks/period these are0,60,120,240,300 degrees. Nonzero
 //samples are deliberately away from integer output boundaries.
 for(const [tick,value]of [[0,50],[10,93],[20,93],[40,6],[50,6]]){
  now=tick;s.update();assert.equal(s.value,value);
 }
 assert.equal(calls,5);assert.equal(s.previous,93);assert.equal(s.difference(),-87);
});

test('mode3 uses reciprocal shape exponent and DWORD phase addition',()=>{
 let now=0;const s=oscillator(3,()=>now,1,25);
 s.update();assert.equal(s.value,25);assert.equal(s.previous,50);
 s.setShape(100);s.update();assert.equal(s.value,70);assert.equal(s.previous,25);
 s.setShape(50);s.phase=1;now=0xffffffff;s.update();assert.equal(s.value,50);
 assert.equal(s.phase,1);assert.equal(s.previous,70);
});

test('mode3 setter publishes phase before current and preserves previous',()=>{
 let s;const observed=[];s=oscillator(3,()=>{observed.push([s.value,s.previous,s.phase]);s.value=1;return 7;});
 s.value=80;s.previous=12;s.setValue(50);
 //asin(2*.5-1)=0, so the native signed LONG result is exactly-7.
 assert.deepEqual(observed,[[80,12,0]]);
 assert.deepEqual([s.value,s.previous,s.phase],[50,12,-7]);
});

test('mode3 update captures old value before clock and reads oscillator fields afterward',()=>{
 let s;s=oscillator(3,()=>{s.value=1;s.phase=0;s.setShape(25);return 0;});
 s.value=80;s.update();assert.deepEqual([s.value,s.previous,s.phase],[25,80,0]);
});

test('mode4 duty threshold is strict and previous changes only with current',()=>{
 let now=0,calls=0;const s=oscillator(4,()=>{calls++;return now;});
 for(const [tick,value,previous]of [[0,100,50],[29,100,50],[30,0,100],[59,0,100],[60,100,0]]){
  now=tick;s.update();assert.deepEqual([s.value,s.previous],[value,previous]);
 }
 assert.equal(calls,5);
});

test('mode4 narrows clock plus phase and period product to signed WORDs',()=>{
 let now=65535;const s=oscillator(4,()=>now);
 s.update();assert.equal(s.value,100); //-1 remainder60 is-1, not59.
 now=65536;s.update();assert.equal(s.value,100);
 s.phase=65566;s.update();assert.equal(s.value,0); //lowWORDphase30.
 s.phase=0;s.setPeriod(1093); //65580 narrows to44, threshold22.
 now=21;s.update();assert.equal(s.value,100);now=22;s.update();assert.equal(s.value,0);
 s.setPeriod(-1);now=65500;s.update();assert.equal(s.value,100); //-36<-30.
 now=0;s.update();assert.equal(s.value,0);
});

test('mode4 setter does not realign phase or read clock',()=>{
 let calls=0;const s=oscillator(4,()=>{calls++;return 0;});s.phase=37;
 s.setValue(65535);assert.deepEqual([s.value,s.previous,s.phase,calls],[0,50,37,0]);
 s.add(50);assert.deepEqual([s.value,s.previous,s.phase,calls],[50,50,37,0]);
});

test('oscillator updates leave deadline and rate untouched',()=>{
 for(const mode of [3,4]){
  const s=oscillator(mode,()=>0);s.deadline=123;s.setRate(-2);s.update();
  assert.deepEqual([s.deadline,s.rate],[123,-2]);
 }
});

test('unknown slider modes remain explicit instead of acquiring oscillator behavior',()=>{
 const s=createOddballzSlider(()=>assert.fail('unsupported configuration must not read clock'));
 for(const mode of [5,-1])assert.throws(()=>s.configure(mode,0),/mode|ported/i);
});

test('oscillator updates reject unwritten and zero divisors without inventing defaults',()=>{
 for(const mode of [3,4]){
  let calls=0;const s=createOddballzSlider(()=>{calls++;return 0;});s.configure(mode,0);
  assert.throws(()=>s.update(),/configured period/i);assert.equal(calls,1);
  s.setPeriod(0);assert.throws(()=>s.update(),/nonzero.*period/i);assert.equal(calls,2);
  assert.deepEqual([s.value,s.previous,s.phase],[50,50,0]);
 }
 const s=oscillator(4,()=>0,16384);
 assert.throws(()=>s.update(),/narrowed period divisor/i); //16384*60 has lowWORD0.
});

test('mode3 permits the finite zero-period setter but rejects singular update shape',()=>{
 let calls=0;const s=oscillator(3,()=>{calls++;return 123;},0);
 s.setValue(50);assert.deepEqual([s.value,s.previous,s.phase,calls],[50,50,-123,1]);
 s.setPeriod(1);s.setShape(0);assert.throws(()=>s.update(),/nonzero shape/i);
 assert.deepEqual([s.value,s.previous,s.phase,calls],[50,50,-123,2]);
 const unset=createOddballzSlider(()=>assert.fail('setter checks period before reading clock'));unset.configure(3,0);
 assert.throws(()=>unset.setValue(50),/configured period/i);
});

test('finite negative shape and period retain source behavior rather than clamping',()=>{
 const s=oscillator(3,()=>0,-1,-50);s.update();
 //pow(.5,-1)*100 is200; update stores AX directly, unlike setValue's clamp.
 assert.deepEqual([s.value,s.previous],[200,50]);
 let now=0;const square=oscillator(4,()=>now,1,0);square.update();assert.equal(square.value,0);
 now=65535;square.update();assert.equal(square.value,100); //signed remainder-1 <threshold0.
});

test('mode3 rejects nonfinite and unrepresentable LONG results explicitly',()=>{
 const domain=oscillator(3,()=>assert.fail('asin domain failure precedes clock'),1,-50);
 assert.throws(()=>domain.setValue(50),/nonfinite/i);assert.equal(domain.value,50);
 const overflow=oscillator(3,()=>0xffffffff);assert.throws(()=>overflow.setValue(50),/LONG overflow/i);
 assert.deepEqual([overflow.value,overflow.previous,overflow.phase],[50,50,0]);
});
