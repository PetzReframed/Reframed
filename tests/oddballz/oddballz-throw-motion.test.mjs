// 1070:0052 throwMe ordering and 1068:7d03 preparation, with real XFudgers.
// No browser/pose application claim: the fixture observes the exact release setup.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as scripts from '../../web/oddballz/script.js';
import {createOddballzFudger} from '../../web/oddballz/fudger.js';
import {createOddballzEgg,pointOddballzEgg} from '../../web/oddballz/egg.js';

test('egg release uses signed pointer deltas for either mouse button',()=>{
 const frame={left:0,top:0,right:10,bottom:10};
 for(const button of ['left','right']){
  const egg=createOddballzEgg();
  egg.holder=null;
  egg.held=1;
  const shell={x:[32767,-32768],y:[-32768,32767],left:[0,0],right:[0,0]};
  shell[button]=[0,1];
  const world={shell,held:1,place:{x:0,y:0},crate:{strip:{named:()=>frame}}};
  pointOddballzEgg(egg,world);
  assert.equal(egg.held,0);
  assert.equal(egg.speed,Math.sqrt(2));
  assert.equal(egg.angle,Math.atan2(1,-1));
 }
});
const OP=scripts.ODDBALLZ_OPCODES;
function fixture(words){
 let draws=0;const sprite=scripts.createOddballzScriptSprite({next(){draws++;return 7;}});draws=0;
 sprite.library={actions:[{end:2}]};sprite.action=0;sprite.any=0;sprite.current=1;sprite.swing=12;
 const stack=sprite.levels[0];stack.words.set(words);stack.top=stack.most=words.length;
 const bank=sprite.fudgers=[];
 for(const i of [1,2,12,13])bank[i]=createOddballzFudger(i<3?{type:1,defaultTarget:0}:{});
 bank[1].setNow(12);bank[1].update(0);bank[1].setDrift(3);
 bank[2].setNow(8);bank[2].update(0);bank[2].setDrift(2);
 const pointer={x:[40,20,12],y:[10,18,22]},trace=[];
 const body={state:new Int16Array(0x5cc),ballCount:67,defaultGlue:6,stage:{width:640,height:480},
  alignedFrame(frame){this.state[0]=frame;},endOfUpdate(){trace.push(['body',bank[2].mode,bank[1].mode,stack.pos,stack.top]);}};
 return{sprite,stack,bank,pointer,body,trace,draws:()=>draws};
}
test('throw motion stops tilt then roll at the verb and prepares real alignment/translation after the body update',()=>{
 const f=fixture([OP.throwMe,10,11,12,13,OP.actionDone]),{sprite,bank,body,trace}=f;
 for(const i of [2,1]){const stop=bank[i].stop;bank[i].stop=function(){trace.push(['stop',i]);return stop.call(this);};}
 body.throwMotion=scripts.createOddballzThrowMotion(sprite,f.pointer);
 scripts.stepOddballzScript(sprite,body);
 assert.deepEqual(trace,[['stop',2],['stop',1],['body',0,0,2,6]]);
 assert.equal(body.state[0],10);assert.equal(sprite.swing,0);assert.equal(f.stack.pos,2);assert.equal(f.draws(),0);
 assert.deepEqual([bank[2].mode,bank[2].alignmentFrames,bank[2].alignmentStep,bank[1].alignmentStep],[3,2,-4,-6]);
 assert.deepEqual([bank[12].mode,bank[12].drift,bank[12].velocity,bank[12].deceleration],[4,0,17,6]);
 assert.deepEqual([bank[13].mode,bank[13].drift,bank[13].velocity,bank[13].deceleration],[4,20,-7,6]);
 assert.equal(bank[12].update(0),17);assert.equal(bank[13].update(0),13);
});

test('throw motion finishes after the interpreter has pushed its done alignment tail',()=>{
 const f=fixture([OP.throwMe,OP.actionDone]),motion=scripts.createOddballzThrowMotion(f.sprite,f.pointer),trace=f.trace;
 f.body.throwMotion={begin:()=>motion.begin(),finish(){trace.push(['finish',...f.stack.words.subarray(f.stack.pos,f.stack.top)]);motion.finish();}};
 assert.equal(scripts.stepOddballzScript(f.sprite,f.body),1);
 assert.deepEqual(trace,[['body',0,0,2,2],['finish',OP.alignScripts]]);
 assert.equal(f.bank[2].mode,1);assert.equal(f.bank[1].mode,1);assert.equal(f.bank[12].mode,0);
 assert.equal(f.stack.pos,0,'look-ahead restores the compacted read position');
});

test('throw motion with fewer than two remaining frames returns before accessing translation banks',()=>{
 const f=fixture([10,OP.actionDone]);delete f.bank[12];delete f.bank[13];
 scripts.createOddballzThrowMotion(f.sprite,f.pointer).finish();
 assert.equal(f.bank[2].mode,1);assert.equal(f.bank[1].mode,1);assert.equal(f.stack.pos,0);
});

test('throw motion look-ahead consumes standalone random words, skips random operands, and restores the stack',()=>{
 const f=fixture([OP.rand,10,10,OP.cueCode,OP.rand,0,0,11,12,OP.actionDone,99]);
 scripts.createOddballzThrowMotion(f.sprite,f.pointer).finish();
 assert.equal(f.draws(),1);assert.equal(f.stack.pos,0);assert.equal(f.stack.top,11);
 assert.equal(f.bank[2].alignmentFrames,2);assert.equal(f.bank[12].velocity,17);
});

test('throw motion pointer weights truncate each signed step and clamp each axis to125',()=>{
 const f=fixture([10,11,OP.actionDone]);f.pointer.x=[-2,1,0];f.pointer.y=[1000,0,0];
 scripts.createOddballzThrowMotion(f.sprite,f.pointer).finish();
 assert.equal(f.bank[12].velocity,-1,'truncate -2.25 to -2, then -1.75 to -1');assert.equal(f.bank[13].velocity,125);
 f.pointer.x=[32767,-32768,-32768];f.pointer.y=[-1000,0,0];
 scripts.createOddballzThrowMotion(f.sprite,f.pointer).finish();
 assert.equal(f.bank[12].velocity,0,'signed-word current-minus-previous is -1');assert.equal(f.bank[13].velocity,-125);
});

test('throw motion rejects missing banks or physical history and bounds malformed look-ahead',()=>{
 const f=fixture([OP.cueCode]);
 assert.throws(()=>scripts.createOddballzThrowMotion(f.sprite,{x:[],y:[]}),/physical pointer history/);
 const motion=scripts.createOddballzThrowMotion(f.sprite,f.pointer);
 assert.throws(()=>motion.finish(),/truncated script operand/);assert.equal(f.stack.pos,0);
 delete f.sprite.fudgers[2];assert.throws(()=>motion.begin(),/fudger 2/);
});

test('trace-only script bodies retain their explicit no-motion interface',()=>{
 const f=fixture([OP.throwMe,10]);scripts.stepOddballzScript(f.sprite,f.body);
 assert.equal(f.body.state[0],10);assert.equal(f.bank[1].mode,2);assert.equal(f.bank[12].mode,0);
});
