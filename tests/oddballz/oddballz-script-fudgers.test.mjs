// Native 1068:79fa selection and 1070:0052 verbs, through the real interpreter.
// Supplied scalar controllers isolate dispatch; this does not construct a Cat bank.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as scripts from '../../web/oddballz/script.js';
import {createOddballzFudger} from '../../web/oddballz/fudger.js';
const OP=scripts.ODDBALLZ_OPCODES;
function fixture(){
 let draws=0;const sprite=scripts.createOddballzScriptSprite({next(){draws++;return 7;}});draws=0;
 sprite.library={actions:[{end:2}]};sprite.action=0;sprite.any=0;sprite.current=1;
 const bank=sprite.fudgers=Array.from({length:76},()=>createOddballzFudger());
 const trace=[];sprite.trace=trace;
 const body={state:new Int16Array(0x5cc),ballCount:67,defaultGlue:6,stage:{width:640,height:480},
  alignedFrame(frame){this.state[0]=frame;},endOfUpdate(){}};
 const run=words=>{const stack=sprite.levels[0];sprite.level=0;stack.pos=0;stack.top=stack.most=words.length+1;
  stack.words.set([...words,10]);return scripts.stepOddballzScript(sprite,body);};
 return{sprite,bank,body,trace,run,draws:()=>draws};
}

test('single controller selectors include both ends of the native 76-bank table',()=>{
 for(const index of [0,1,12,39,75]){const f=fixture();f.run([OP.setFudgerNow,index,-123]);
  assert.deepEqual(f.bank.flatMap((b,i)=>b.once?[i]:[]),[index]);assert.equal(f.bank[index].update(99),-123);assert.equal(f.draws(),0);}
});

test('group selectors preserve native member order and the unusual selector82 mapping',()=>{
 const groups=[[6,7],[8,9],[19,20],[21,22],[23,24],[21,23],[21,24],[21,22,23,24],
  [25,26],[27,28],[25,27],[26,28],[25,26,27,28],Array.from({length:76},(_,i)=>i)];
 groups.forEach((expected,n)=>{const f=fixture(),calls=[];for(let i=0;i<76;i++){
  const original=f.bank[i].setDrift;f.bank[i].setDrift=function(value){calls.push(i);original.call(this,value);};}
  f.run([OP.setFudgerDrift,76+n,-4]);assert.deepEqual(calls,expected,`selector ${76+n}`);
  assert.deepEqual(f.bank.flatMap((b,i)=>b.mode===2?[i]:[]),expected);for(const i of expected)assert.equal(f.bank[i].update(20),16);
 });
});

test('random selector and value are each evaluated once before dispatching an entire group',()=>{
 const f=fixture(),calls=[];for(let i=0;i<76;i++){const original=f.bank[i].setTarget;
  f.bank[i].setTarget=function(value){calls.push([i,f.draws()]);original.call(this,value);};}
 f.run([OP.setFudgerTarget,OP.rand,89,89,OP.rand,-20,-20]);
 assert.equal(f.draws(),2);assert.deepEqual(calls,Array.from({length:76},(_,i)=>[i,2]));
 assert.equal(f.bank.every(b=>b.mode===1&&b.target===-20),true);
});

test('configure consumes five operands, preserves negative optional values, and saves reset defaults',()=>{
 const f=fixture();f.run([OP.setFudgeAimDefaults,6,250,2,50,4]);const b=f.bank[6];
 assert.deepEqual([b.maxSpeed,b.acceleration,b.damping,b.steps,b.lookahead],[2.5,1.25,.5,2,4]);
 f.run([OP.setFudgeAimDefaults,6,400,-1,-1,-1]);assert.deepEqual([b.maxSpeed,b.acceleration,b.damping,b.steps,b.lookahead],[4,2,.5,2,4]);
 f.run([OP.setFudgerRate,6,900]);assert.equal(b.maxSpeed,9);assert.equal(b.savedSpeed,4);
 f.run([OP.resetFudger,6]);assert.equal(b.maxSpeed,4);assert.equal(b.mode,0);
});

test('aim, suspend, resume, stop and reset change the selected live controller only',()=>{
 const f=fixture(),b=f.bank[3];b.setDefaultTarget(8);b.setTarget(30);
 f.run([OP.disableFudgeAim,3]);assert.equal(b.aimDisabled,true);assert.equal(b.update(2),2);
 f.run([OP.enableFudgeAim,3]);assert.equal(b.aimDisabled,false);
 f.run([OP.suspendFudging,3]);assert.equal(b.mode,6);assert.equal(b.update(2),2);
 f.run([OP.resumeFudging,3]);assert.equal(b.mode,1);
 f.run([OP.stopFudging,3]);assert.equal(b.mode,0);
 f.run([OP.resetFudger,3]);assert.deepEqual([b.mode,b.target],[1,8]);
 assert.equal(f.bank.filter((_,i)=>i!==3).every(x=>x.mode===0&&!x.aimDisabled),true);
});

test('fudge-ball alignment saves one signed target on each selected controller and the ball-count sentinel',()=>{
 const f=fixture();f.run([OP.alignFudgeBallToPtSetup,76,-35]);
 assert.deepEqual([f.sprite.alignBall.set,f.sprite.alignBall.ball],[1,67]);
 for(const i of [6,7])assert.deepEqual([f.bank[i].alignmentPending,f.bank[i].alignmentValue],[true,-35]);
 assert.equal(f.bank[8].alignmentPending,false);
});

test('unknown high selectors do nothing but consume their operands and random draws',()=>{
 const f=fixture();f.run([OP.setFudgerNow,90,OP.rand,5,5]);assert.equal(f.draws(),1);
 assert.equal(f.bank.every(b=>!b.once&&b.mode===0),true);assert.equal(f.body.state[0],10);
});

test('alignment marks its ball-count sentinel before either random operand is evaluated',()=>{
 const f=fixture(),seen=[];f.sprite.random.next=()=>{seen.push([f.sprite.alignBall.set,f.sprite.alignBall.ball]);return 7;};
 f.run([OP.alignFudgeBallToPtSetup,OP.rand,6,6,OP.rand,8,8]);
 assert.deepEqual(seen,[[1,67],[1,67]]);assert.equal(f.bank[6].alignmentValue,8);
});

test('negative native selectors and absent selected controllers remain explicit unsupported inputs',()=>{
 const f=fixture();assert.throws(()=>f.run([OP.setFudgerNow,-1,5]),/negative.*fudger selector/i);
 delete f.bank[75];assert.throws(()=>f.run([OP.setFudgerNow,75,5]),/fudger 75/i);
});

test('trace-only script bodies still read the same operands and RNG without constructing controllers',()=>{
 const f=fixture();delete f.sprite.fudgers;f.run([OP.setFudgerNow,OP.rand,6,6,OP.rand,8,8]);
 assert.equal(f.draws(),2);assert.equal(f.body.state[0],10);assert.equal(f.bank.every(b=>!b.once),true);
});

test('enableSwing resolves one stable stage owner for supplied banks; disable clears only the reference',()=>{
 const f=fixture(),target={type:5,middle:{x:10,y:20}},calls=[];
 f.body.resolveSprite=type=>{calls.push(type);return target;};f.run([OP.enableSwing,5]);
 assert.deepEqual(calls,[5]);assert.equal(f.sprite.swing,target);
 f.bank[1].setSwing(-10);f.run([OP.disableSwing]);assert.equal(f.sprite.swing,0);assert.equal(f.bank[1].mode,5);
});

test('effectful swing reports missing resolver/fallback while trace-only bodies never resolve targets',()=>{
 const f=fixture();assert.throws(()=>f.run([OP.enableSwing,5]),/swing.*resolver/i);
 f.body.resolveSprite=()=>{throw Error('unrecovered fallback');};assert.throws(()=>f.run([OP.enableSwing,17]),/unrecovered fallback/);
 delete f.sprite.fudgers;f.run([OP.enableSwing,5]);assert.equal(f.sprite.swing,0);
});
