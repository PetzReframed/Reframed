// XFUDGER.CPP 1050:1393, modes 0/1/2/3 and lifecycle. Fixed, independent
// arithmetic/state fixtures; no assets, script playback, browser or timers.
import test from 'node:test';
import assert from 'node:assert/strict';
import {createOddballzFudger,createOddballzPrimaryFudgers} from '../../web/oddballz/fudger.js';

test('the original first five fudgers have their exact names, angular kinds, limits and reset targets',()=>{
 const bank=createOddballzPrimaryFudgers();
 assert.deepEqual(bank.map(f=>[f.name,f.type,f.min,f.max,f.defaultTarget,f.aimDisabled,f.mode]),[
  ['rotation',1,-99999,99999,0x55555555,true,0],['roll',1,-70,70,0,false,1],['tilt',1,-70,70,0,false,1],
  ['head rotation',2,-80,80,0,false,1],['head tilt',1,-75,75,0,false,1],
 ]);
 for(const f of bank)assert.deepEqual([f.maxSpeed,f.acceleration,f.damping,f.steps,f.lookahead,f.velocity,f.value,f.reference],[10,10/3,0.9,3,0,0,0,0]);
 bank[0].setDrift(2);assert.equal(bank[1].mode,1,'bank states are independent');
});

test('idle passes a signed long unchanged and bypasses active limits and one-pixel snapping',()=>{
 const f=createOddballzFudger({min:-5,max:5});
 assert.equal(f.update(70000),70000);assert.equal(f.value,70000);
 assert.equal(f.update(0xffffffff),-1);assert.equal(f.update(1),1);assert.equal(f.direction,0);
});

test('drift adds signed longs then wraps only angular kinds, preserving both half-turn endpoints',()=>{
 const plain=createOddballzFudger();plain.setDrift(10);assert.equal(plain.update(12),22);
 plain.setLimits(-2147483648,2147483647);plain.setDrift(1);
 // 1090:187b negates a long without saturating INT_MIN; 1050:08cc uses
 // signed jge2, so this overflow plus the preceding positive direction snaps0.
 assert.equal(plain.update(2147483647),0);assert.equal(plain.direction,0);
 const overflow=createOddballzFudger({min:-2147483648,max:2147483647});overflow.setDrift(1);
 assert.equal(overflow.update(2147483647),-2147483648,'without a direction change the same wrapped sum remains');
 for(const type of [1,2]){
  const f=createOddballzFudger({type});f.setDrift(2);assert.equal(f.update(127),-127);
  f.setDrift(-2);assert.equal(f.update(-127),127);
  f.setDrift(0);assert.equal(f.update(128),128);assert.equal(f.update(-128),-128);
 }
});

for(const sign of [-1,1])test(`target acceleration, braking and arrival have the native fixed trace (${sign})`,()=>{
 const f=createOddballzFudger({rate:400,steps:2,damping:100});f.setTarget(sign*10);
 let input=0;const values=[],speeds=[];
 for(let i=0;i<5;i++){input=f.update(input);values.push(input);speeds.push(f.velocity);}
 assert.deepEqual(values,[2,6,8,10,10].map(n=>sign*n));
 assert.deepEqual(speeds,[2,4,2,0,0].map(n=>n===0?0:sign*n));assert.equal(f.mode,1);
});

test('damping applies after the output and clipping zeroes velocity at either limit',()=>{
 const f=createOddballzFudger({rate:400,steps:2,damping:50});f.setTarget(10);
 let input=0;const trace=[];for(let i=0;i<4;i++){input=f.update(input);trace.push([input,f.velocity]);}
 assert.deepEqual(trace,[[2,1],[5,1.5],[8,1.75],[10,0]]);
 for(const sign of [-1,1]){
  const limited=createOddballzFudger({rate:400,steps:2,damping:100,min:-5,max:5});limited.setTarget(sign*50);
  assert.equal(limited.update(0),sign*2);assert.equal(limited.update(sign*2),sign*5);assert.equal(limited.velocity,0);
 }
});

test('settled target retains the original value, limits, direction history and signed zeros',()=>{
 const cases=[
  // input, target, type, min, max, reference, previous direction, output, next direction
  [0,-0,0,-10,10,-4,0,-0,1],[-0,-0,1,-10,10,-4,0,0,1],
  [128,128,2,-200,200,0,0,128,1],[-128,-128,1,-200,200,0,1,-128,0],
  [129,129,1,-200,200,0,1,-127,0],[7,7,0,-3,7,0,0,7,1],
  [-4,-4,0,-3,7,0,1,-3,0],[1,1,0,-3,7,0,0,0,1],
 ];
 for(const [input,target,type,min,max,reference,direction,value,next] of cases){
  const f=createOddballzFudger({type,min,max});
  Object.assign(f,{mode:1,target,reference,direction,oldDirection:42,velocity:-0});
  const expected={...f,value,velocity:0,oldDirection:direction,direction:next};
  assert.ok(Object.is(f.update(input),value));assert.deepEqual({...f},expected);
 }
 const invalid=createOddballzFudger();invalid.setTarget(0);invalid.lookahead=65535;invalid.velocity=-0;
 assert.throws(()=>invalid.update(0),/zero braking divisor/);assert.ok(Object.is(invalid.velocity,-0));
});

test('target kinds distinguish signed-word displacement, shortest angle and direct signed-long displacement',()=>{
 const plain=createOddballzFudger({rate:400,steps:2,damping:100});plain.setTarget(40000);
 assert.equal(plain.update(0),-2,'type zero subtracts the low signed words before extending');
 const short=createOddballzFudger({type:1,rate:400,steps:2,damping:100}),direct=createOddballzFudger({type:2,rate:400,steps:2,damping:100});
 short.setTarget(-120);direct.setTarget(-120);
 assert.equal(short.update(120),122);assert.equal(direct.update(120),118);
 short.setTarget(384);assert.equal(short.target,128);direct.setTarget(-384);assert.equal(direct.target,-128);
});

test('target output truncates the extended sum before storing the signed long',()=>{
 const f=createOddballzFudger({rate:100,steps:1,damping:100});f.maxSpeed=1-2**-53;f.setTarget(200);
 // The exact sum is just below101; a binary64 addition rounds to101 first.
 assert.equal(100+f.maxSpeed,101);assert.equal(f.update(100),100);
 assert.equal(f.velocity,1-2**-53);
});

test('a rejected controller kind and a later edit of the kind keep the original behavior',()=>{
 assert.throws(()=>createOddballzFudger({type:3}),/type 3 is not ported/);
 const f=createOddballzFudger({rate:400,steps:2,damping:100});
 Object.assign(f,{mode:1,type:3,target:40000});
 assert.equal(f.update(0),2,'a mutated kind takes the signed-long displacement branch');
 Object.assign(f,{target:-0,velocity:-0});
 assert.ok(Object.is(f.update(0),0));assert.ok(Object.is(f.velocity,0));
});

test('immediate value overrides exactly one update, and active near-reference direction flips snap',()=>{
 const f=createOddballzFudger({min:-5,max:5});f.setNow(9);
 assert.deepEqual([f.mode,f.value,f.target,f.once],[0,9,9,true]);assert.equal(f.update(-30),5);assert.equal(f.once,false);
 assert.equal(f.update(-30),-30,'the next idle update bypasses limits');
 const snap=createOddballzFudger();snap.setDrift(0);
 assert.equal(snap.update(1),0);assert.equal(snap.direction,1);assert.equal(snap.update(1),1);
 assert.equal(snap.update(0),0);assert.equal(snap.direction,0);assert.equal(snap.reference,0,'dispatch does not advance the comparison reference');
});

test('aim disable affects targets only; suspended modes preserve their setup and resume once',()=>{
 const f=createOddballzFudger({rate:400,steps:2,damping:100,min:-5,max:5});f.setTarget(50);f.disableAim();
 assert.equal(f.update(40),5);assert.equal(f.velocity,0);f.enableAim();assert.equal(f.update(0),2);
 f.suspend();f.suspend();assert.equal(f.mode,6);assert.equal(f.update(-40),-5);assert.equal(f.velocity,2);
 f.resume();f.resume();assert.equal(f.mode,1);assert.equal(f.update(2),5);
 f.setDrift(2);f.disableAim();assert.equal(f.update(0),2,'aim-disable does not suppress drift');
});

test('reset restores saved speed, acceleration and damping, uses the default target, and keeps velocity',()=>{
 const f=createOddballzFudger({rate:400,steps:2,damping:50});f.setDefaultTarget(20);f.setTarget(10);assert.equal(f.update(0),2);
 f.setRate(900);assert.deepEqual([f.maxSpeed,f.acceleration],[9,4.5]);f.damping=0.25;f.reset();
 assert.deepEqual([f.maxSpeed,f.acceleration,f.damping,f.target,f.mode,f.velocity],[4,2,0.5,20,1,1]);
 f.setDefaultTarget(0x55555555);f.reset();assert.equal(f.mode,0);assert.equal(f.velocity,1);
 f.setRate(1);assert.equal(f.acceleration,1,'the native rate setter has a minimum acceleration of one');
 f.configure(800,-1,-1,-1);assert.deepEqual([f.steps,f.damping,f.lookahead,f.maxSpeed,f.acceleration],[2,0.5,0,8,4]);
 f.setRate(200);f.reset();assert.equal(f.maxSpeed,8,'configure replaces the saved defaults');
});

test('stop preserves target and velocity, while unported update modes fail explicitly',()=>{
 const f=createOddballzFudger({rate:400,steps:2,damping:100});f.setTarget(10);f.update(0);f.stop();
 assert.deepEqual([f.update(30),f.target,f.velocity],[30,10,2]);
 for(const mode of [7]){f.mode=mode;assert.throws(()=>f.update(0),new RegExp(`mode ${mode}.*not ported`));}
});

for(const sign of [-1,1])test(`alignment applies the changing input plus truncated cumulative increments (${sign})`,()=>{
 const f=createOddballzFudger();f.update(sign*10);f.saveAlignment(0);f.startAlignment(3);
 assert.equal(f.alignmentPending,false);assert.equal(f.mode,3);
 assert.deepEqual([f.update(100),f.update(200),f.update(300)],[100+sign*3,200+sign*3,300+sign*4]);
 assert.deepEqual([f.mode,f.alignmentTicks,f.alignmentTotal],[0,3,sign*10]);
 assert.equal(f.update(400),400,'completion returns to the idle input path');
});

test('alignment preserves its fractional double tail instead of snapping to the saved endpoint',()=>{
 const f=createOddballzFudger();f.update(1);f.saveAlignment(0);f.startAlignment(10);
 assert.deepEqual(Array.from({length:10},()=>f.update(100)),Array(10).fill(100));
 assert.equal(f.alignmentTotal,0.9999999999999999);assert.equal(f.mode,0);assert.equal(f.update(100),100);
});

test('alignment type one uses the shortest saved-minus-current angle; other kinds use current-minus-saved words',()=>{
 const short=createOddballzFudger({type:1}),direct=createOddballzFudger({type:2});
 for(const f of [short,direct]){f.update(120);f.saveAlignment(-120);f.startAlignment(2);}
 assert.deepEqual([short.alignmentStep,direct.alignmentStep],[8,120]);
 assert.deepEqual([short.update(120),direct.update(120)],[128,-16]);
 assert.deepEqual([short.update(128),direct.update(-16)],[-120,104]);
 const scalar=createOddballzFudger();scalar.update(40000);scalar.saveAlignment(0);scalar.startAlignment(2);
 assert.equal(scalar.alignmentStep,-12768);assert.equal(scalar.update(0),-12768,'the displacement wraps before division');
});

test('alignment arming, suspension and the pending immediate override retain native ordering',()=>{
 const f=createOddballzFudger();f.update(10);f.setDrift(3);f.saveAlignment(0);
 assert.equal(f.mode,2);assert.equal(f.update(20),23);f.startAlignment(2);assert.equal(f.alignmentStep,11.5);
 f.suspend();assert.equal(f.update(100),100);assert.deepEqual([f.alignmentTicks,f.alignmentTotal],[0,0]);f.resume();
 assert.equal(f.update(100),111);assert.equal(f.alignmentTicks,1);
 f.setNow(50);f.saveAlignment(0);f.startAlignment(5);
 assert.equal(f.update(0),50);assert.deepEqual([f.mode,f.alignmentTicks,f.alignmentTotal],[3,0,0]);
 assert.equal(f.update(100),110);assert.equal(f.alignmentTicks,1);
});

test('alignment start without an armed value is inert and invalid signed frame counts remain explicit',()=>{
 const f=createOddballzFudger();f.setDrift(3);f.startAlignment(0);assert.equal(f.mode,2);
 f.saveAlignment(7);
 for(const count of [0,-1,32768,65536])assert.throws(()=>f.startAlignment(count),/positive signed-word frame count/);
 assert.equal(f.alignmentPending,true);f.startAlignment(1);assert.equal(f.alignmentPending,false);
 const step=f.alignmentStep;f.startAlignment(20);assert.equal(f.alignmentStep,step,'a consumed request cannot restart');
});

test('the normal-drop delta query subtracts the comparison reference as a signed long',()=>{
 const f=createOddballzFudger();f.update(70000);f.reference=1;f.velocity=9;
 assert.equal(f.difference(),69999);f.update(-2147483648);assert.equal(f.difference(),2147483647);
 assert.equal(f.velocity,9,'the query neither reads nor changes target velocity');
});

for(const sign of [-1,1])test(`release deceleration uses the old velocity and the sign-dependent zero endpoint (${sign})`,()=>{
 const f=createOddballzFudger();f.setDrift(0);f.startDeceleration(sign*9,3);
 const trace=[];for(let i=1;i<=4;i++)trace.push([f.update(i*100),f.velocity,f.mode]);
 assert.deepEqual(trace,sign>0?[[109,6,4],[206,3,4],[303,0,0],[400,0,0]]:[[91,-6,4],[194,-3,4],[297,0,4],[400,3,0]]);
});

test('release deceleration adds translation drift after angular wrapping',()=>{
 const f=createOddballzFudger({type:1});f.setDrift(5);f.startDeceleration(1,1);
 assert.equal(f.update(127),133,'the drift is not included in the angular wrap');assert.equal(f.mode,0);
 const y=createOddballzFudger();y.setDrift(20);y.startDeceleration(-6,3);
 assert.deepEqual([y.update(100),y.update(200),y.update(300)],[114,217,320]);assert.equal(y.mode,0);
});

test('release deceleration compares the old velocity as a signed word and negates deceleration as a signed long',()=>{
 const f=createOddballzFudger();f.setDrift(0);f.startDeceleration(32769,1);
 assert.equal(f.update(100),32869);assert.equal(f.velocity,32768);assert.equal(f.mode,0,'old low signed word is negative');
 f.startDeceleration(3,-2147483648);assert.equal(f.update(100),103);assert.equal(f.velocity,-2147483645);assert.equal(f.mode,0);
});

test('release deceleration preserves fractional extended sums, then applies the normal limits',()=>{
 const f=createOddballzFudger();f.setDrift(0);f.startDeceleration(1,1);f.velocity=1-2**-53;
 assert.equal(f.update(100),100,'__ftol runs before rounding to binary64');
 const limited=createOddballzFudger({min:-5,max:5});limited.setDrift(0);limited.startDeceleration(10,2);
 assert.equal(limited.update(4),5);assert.equal(limited.velocity,8,'outer clipping does not zero mode4 velocity');
});

test('release deceleration waits through suspend and a pending one-update override',()=>{
 const f=createOddballzFudger();f.setNow(30);f.setDrift(0);f.startDeceleration(9,3);
 assert.equal(f.update(100),30);assert.equal(f.velocity,9);assert.equal(f.mode,4);
 f.suspend();assert.equal(f.update(100),100);assert.equal(f.velocity,9);f.resume();
 assert.equal(f.update(100),109);assert.equal(f.velocity,6);
});
