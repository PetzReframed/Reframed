// ScriptSprite1068:10d0 configured banks; separate assertions label the port's
// deterministic zero defaults for native-unwritten fields. No assets/processes.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as fudgers from '../../web/oddballz/fudger.js';
const create=()=>fudgers.createOddballzScriptFudgers();
const NO_TARGET=0x55555555;

test('script sprites own independently mutable controller fields and methods',()=>{
 const first=create(),other=create();
 for(let i=0;i<76;i++){
  assert.notEqual(first[i],other[i]);
  assert.deepEqual(Object.keys(first[i]),Object.keys(other[i]));
  for(const [key,value] of Object.entries(first[i])){
   assert.ok(value===null||typeof value!=='object','no shared mutable default '+key);
   assert.ok(Object.is(value,other[i][key]),key);
  }
 }
 first[1].setTarget(29);
 first[1].setTarget=()=>{throw Error('replaced on first sprite');};
 other[1].setTarget(-23);
 const later=create();
 assert.equal(first[1].target,29);assert.equal(other[1].target,-23);assert.equal(later[1].target,0);
 assert.equal(later[1].setTarget,other[1].setTarget);assert.notEqual(later[1].setTarget,first[1].setTarget);
});

test('all76 script fudgers preserve native configured names, types, limits and targets',()=>{
 const b=create();assert.equal(b.length,76);assert.equal(new Set(b).size,76);
 assert.deepEqual(b.slice(0,6).map(f=>[f.name,f.type,f.min,f.max,f.defaultTarget,f.aimDisabled,f.mode]),[
  ['rotation',1,-99999,99999,NO_TARGET,true,0],['roll',1,-70,70,0,false,1],['tilt',1,-70,70,0,false,1],
  ['head rotation',2,-80,80,0,false,1],['head tilt',1,-75,75,0,false,1],['head cock',1,-70,70,0,false,1],
 ]);
 const shapeNames=['Body Extend','Front Leg Extend','hind Leg Extend','Face Extend','Head Enlarge','Head Enlarge Balance','Ear Extend','Foot Enlarge','Foot Enlarge Balance'];
 assert.deepEqual(b.slice(30,39).map(f=>f.name),shapeNames);
 for(let i=14;i<30;i++)assert.equal(b[i].name,`sizeDiff${i}`);
 for(let i=39;i<75;i++)assert.equal(b[i].name,`addBallz${i}`);
 for(const i of [...Array.from({length:6},(_,n)=>n),...Array.from({length:61},(_,n)=>n+14)]){
  assert.deepEqual([b[i].maxSpeed,b[i].acceleration,b[i].damping,b[i].steps,b[i].lookahead],[10,10/3,0.9,3,0]);
  if(i!==0)assert.deepEqual([b[i].defaultTarget,b[i].target,b[i].mode],[0,0,1]);
 }
});

test('native eyelid/look configuration retains bank9 YTrans overwrite and the faster height response',()=>{
 const b=create();
 assert.deepEqual(b.slice(6,12).map(f=>[f.name,f.type,f.maxSpeed,f.steps,f.defaultTarget]),[
  ['rEyelid height',0,50,3,30],['lEyelid height',0,50,3,30],['rEyelid tilt',0,10,3,0],
  ['YTrans',0,10,3,0],['eyeTargetX',0,10,1,0],['eyeTargetY',0,10,1,0],
 ]);
 assert.equal(b[6].update(0),16);assert.equal(b[6].update(16),30);assert.equal(b[7].value,0,'opposite eyelid is independent');
 assert.equal(b[10].acceleration,10);assert.equal(b[11].acceleration,10);
});

test('port zero defaults make raw translation and Morph banks deterministic without inventing configured rates',()=>{
 const b=create();
 for(const i of [12,13,75]){
  const f=b[i];assert.equal(f.name,i===75?'Morph':'*');
  assert.deepEqual([f.type,f.steps,f.maxSpeed,f.acceleration,f.damping,f.savedSpeed,f.savedAcceleration,f.savedDamping],[0,0,0,0,0,0,0,0]);
  assert.deepEqual([f.target,f.value,f.reference,f.direction,f.oldDirection,f.velocity,f.drift,f.swingDirection],[0,0,0,0,0,0,0,0]);
  assert.deepEqual([f.defaultTarget,f.mode,f.lookahead,f.min,f.max],[NO_TARGET,0,-1,-99999,99999],'preserve native-written sentinel, lookahead and limits');
  assert.equal(f.update(70000),70000,'native idle bypass remains exact');f.reset();assert.equal(f.update(0),0);
  assert.throws(()=>f.setRate(1000),/zero acceleration divisor/,'unconfigured steps are not silently replaced with3');
 }
});

test('port scalar translation defaults use explicit release drift and decay without angular wrapping',()=>{
 const b=create(),x=b[12],y=b[13];x.setDrift(0);x.startDeceleration(9,3);y.setDrift(20);y.startDeceleration(-6,3);
 assert.deepEqual([x.update(0),x.update(0),x.update(0),x.update(0)],[9,6,3,0]);
 assert.deepEqual([y.update(0),y.update(0),y.update(0),y.update(0)],[14,17,20,0]);
 x.setDrift(200);assert.equal(x.update(0),200);assert.deepEqual([x.maxSpeed,x.acceleration,x.damping],[0,0,0]);
});

test('all-bank reset restores native configured targets and retains override, velocity and aim state',()=>{
 const b=create();b[0].setDrift(7);b[6].setNow(45);b[12].setDrift(200);b[75].setDrift(2);b[1].velocity=4;b[1].disableAim();
 for(const f of b)f.reset();
 assert.deepEqual([b[0].mode,b[12].mode,b[75].mode],[0,0,0]);assert.equal(b[0].aimDisabled,true);
 assert.deepEqual([b[6].mode,b[6].target,b[6].once],[1,30,true]);assert.equal(b[6].update(0),30);
 assert.deepEqual([b[1].velocity,b[1].aimDisabled,b[1].target],[4,true,0]);assert.equal(b[39].target,0);assert.equal(b[74].target,0);
 const another=create();assert.equal(another[1].velocity,0);assert.equal(another[12].drift,0);
});

test('existing configured factory and primary bank API retain their established defaults and explicit guards',()=>{
 const f=fudgers.createOddballzFudger({steps:-1,damping:-1,lookahead:-1});
 assert.deepEqual([f.name,f.type,f.steps,f.lookahead,f.maxSpeed,f.acceleration,f.damping],['',0,3,0,10,10/3,0]);
 assert.equal(f.drift,undefined);assert.equal(f.swingDirection,undefined);assert.throws(()=>f.startDeceleration(1,1),/prior drift/);
 const primary=fudgers.createOddballzPrimaryFudgers();assert.equal(primary.length,5);assert.equal(primary[0].aimDisabled,true);assert.equal(primary[4].max,75);
});
