// PostDangling24,10e0:6852, with the real script/throw-motion/fudger components.
// Tiny synthetic library and body. This proves native setup/choices, not renderer
// application, predictive geometry or public pickup.
import test from 'node:test';
import {createOddballzCatSliderBank} from '../../web/oddballz/cat-sliders.js';
import assert from 'node:assert/strict';
import * as states from '../../web/oddballz/states.js';
import * as scripts from '../../web/oddballz/script.js';
import {createOddballzFudger,createOddballzScriptFudgers} from '../../web/oddballz/fudger.js';
const OP=scripts.ODDBALLZ_OPCODES;
function fixture(){
 let answers=[],calls=0;const random={next(){calls++;return answers.length?answers.shift():100;}};
 const trace=[],stage={width:640,height:480},cat=states.createOddballzCat(),sprite=scripts.createOddballzScriptSprite(random),state=new Int16Array(0x5cc);
 const body={state,ballCount:67,defaultGlue:0,stage,frameFlags:()=>0,alignedFrame(f){state[0]=f;},endOfUpdate(){trace.push(['body update',state[0]]);}};
 const library={states:134,start:1,any:0,actions:Array.from({length:0x408},()=>({count:1,start:2,end:2,glue:0,transition:0,offset:0})),pool:Int16Array.from([6,OP.startPos,10,11,12,OP.endPos])};
 library.actions[5]={count:1,start:2,end:133,glue:0,transition:1,offset:0};
 scripts.loadOddballzScripts(sprite,library,body);
 // Native transitionTo bypasses transitions while in the library start state.
 // Model an already-playing creature in ordinary state2, with2→133 action5.
 sprite.planned=sprite.current=2;sprite.trace=trace;sprite.fudgers=createOddballzScriptFudgers();
 // These translation objects are explicit fixture dependencies, not guessed
 // production bank constructors (the original repeated-bank9 writes stay intact).
 sprite.fudgers[12]=createOddballzFudger();sprite.fudgers[13]=createOddballzFudger();
 const physicalPointer={x:Int16Array.from([100,92,88]),y:Int16Array.from([110,114,122])};
 body.throwMotion=scripts.createOddballzThrowMotion(sprite,physicalPointer);
 Object.assign(cat,{being:{sprite,body,state,model:{extraSounds:0},scriptBounds:{left:0,top:0,right:40,bottom:40},middle:{x:120,y:120},rect:{left:100,top:100,right:140,bottom:140}},trace,baseSize:{width:40,height:40},sliders:new Int16Array(15).fill(50)});
 cat.gs.state=5;cat.sm.state=0x24;
 const w={cat,random,stage,physicalPointer,retail:true,afterScript(){trace.push(['after script']);}};
 calls=0;return{w,cat,sprite,state,body,trace,setRandom(...values){answers=values;calls=0;},calls:()=>calls,
  done(){const stack=sprite.levels[sprite.level];stack.pos=stack.top=0;sprite.action=-1;},plays(){return trace.filter(e=>e[0]==='play').map(e=>e[1]);}};
}
const step=(f,enter=0,leave=0)=>states.stepOddballzPostDangling(f.w,enter,leave);

test('ordinary release requests transition133 and configures real alignment/deceleration after the body update',()=>{
 const f=fixture();f.sprite.fudgers[0].setDrift(2);f.sprite.fudgers[0].enableAim();f.sprite.swing=5;f.setRandom(50);step(f,1);
 assert.deepEqual(f.plays(),[5]);assert.equal(f.calls(),1);assert.equal(f.sprite.fudgers[0].drift,0);assert.equal(f.sprite.fudgers[0].aimDisabled,true);
 assert.equal(f.sprite.swing,0);assert.deepEqual([1,2].map(i=>f.sprite.fudgers[i].mode),[3,3]);
 assert.deepEqual([12,13].map(i=>[f.sprite.fudgers[i].mode,f.sprite.fudgers[i].velocity,f.sprite.fudgers[i].drift]),[[4,7,0],[4,-5,20]]);
 assert.equal(f.state[0],10);assert.equal(f.cat.sm.state,0x24);
 assert.ok(f.trace.some(e=>e[0]==='verb'&&e[1]==='throwMe0'));
});

test('the Starter Kit plays44 without the retail throw or random choices',()=>{
 const f=fixture();f.w.retail=false;f.setRandom();step(f,1);
 assert.deepEqual(f.plays(),[44]);assert.equal(f.calls(),0);assert.equal(f.sprite.fudgers[12].mode,0);
});

test('a high drop with positive roll difference strictly greater than14 takes529 only below75 percent',()=>{
 const f=fixture();f.sprite.fudgers[1].value=15;f.sprite.fudgers[1].reference=0;f.setRandom(74,2);step(f,1);
 assert.deepEqual(f.plays(),[529]);assert.equal(f.calls(),3);assert.ok(f.trace.some(e=>e[0]==='emotion'&&e[1]===1));
 const g=fixture();g.sprite.fudgers[1].value=14;g.setRandom(50);step(g,1);assert.deepEqual(g.plays(),[5]);assert.equal(g.calls(),1);
});

test('a low-energy high drop uses538 with its own20-percent draw and no unconditional emotion',()=>{
 const f=fixture();f.cat.sliders[0]=9;f.setRandom(19);step(f,1);
 assert.deepEqual(f.plays(),[538]);assert.equal(f.calls(),1);assert.equal(f.trace.some(e=>e[0]==='emotion'),false);
});

for(const [pick,action] of [[49,490],[50,389]])test(`a rolled high drop selects${action} then the exact three-way emotion`,()=>{
 const f=fixture();f.state[11]=20;f.sprite.fudgers[1].value=2;f.setRandom(pick,1);step(f,1);
 assert.deepEqual(f.plays(),[action]);assert.equal(f.calls(),3);assert.ok(f.trace.some(e=>e[0]==='emotion'&&e[1]===37));
});

test('near-floor detection uses captured height and signed words, independent of the current rectangle height',()=>{
 const f=fixture();f.cat.being.rect={left:100,top:350,right:140,bottom:390};f.cat.being.middle={x:120,y:370};f.state[11]=20;f.sprite.fudgers[1].value=2;f.setRandom(50);step(f,1);
 assert.deepEqual(f.plays(),[5]);assert.equal(f.calls(),1,'near floor skips the rolled-drop random choice');
});

test('wall detection queues native actions with a synthetic SCP that does not request prediction',()=>{
 const f=fixture();f.state[9]=64;f.cat.being.rect={left:45,top:100,right:85,bottom:140};f.cat.being.middle={x:65,y:120};f.w.physicalPointer.x.set([20,50,80]);f.w.physicalPointer.y.set([0,0,0]);
 step(f,1);assert.deepEqual(f.plays(),[530,308,5]);assert.equal(f.calls(),1);
 assert.equal(f.sprite.alignBall.ball,49);assert.equal(f.sprite.alignBall.x,4);assert.equal(f.sprite.alignGoal,0,'this synthetic SCP has no Go opcode');
 assert.equal(f.trace.some(e=>e[0]==='verb'&&e[1]==='throwMe0'),false);
});

test('completed backward-facing drops choose native side/slider turn actions, then run an extra interpreter step',()=>{
 for(const [left,slider,action] of [[true,50,284],[false,50,128],[true,49,135],[false,49,134]]){
  const f=fixture();f.cat.being.rect=left?{left:100,top:100,right:140,bottom:140}:{left:500,top:100,right:540,bottom:140};f.cat.being.middle={x:left?120:520,y:120};f.cat.sliders[1]=slider;f.state[9]=97;f.done();step(f);
  assert.deepEqual(f.plays(),[action,334]);assert.equal(f.calls(),0);assert.equal(f.sprite.updates,2);assert.equal(f.cat.sm.state,0x24);
 }
});

test('a backward-facing drop reads the turning slider from the live creature bank',()=>{
 const f=fixture();f.cat.sliders=createOddballzCatSliderBank(()=>0);
 f.state[9]=97;f.done();step(f);
 assert.deepEqual(f.plays(),[284,334]);assert.equal(f.calls(),0);
});

test('ordinary completion retains the native idling stand-in and action551 only on its exact branch',()=>{
 const f=fixture();f.done();f.setRandom(24);step(f);assert.deepEqual(f.plays(),[551]);assert.equal(f.cat.gs.state,5);assert.equal(f.cat.sm.state,0x15);assert.equal(f.calls(),1);
 const g=fixture();g.done();g.setRandom(25,9);step(g);assert.deepEqual(g.plays(),[]);assert.equal(g.cat.sm.state,0x15);assert.equal(g.calls(),2);
});

test('a fearful floor release can enter fleeing from the hand when the post-dangling action ends',()=>{
 const f=fixture(),hand={type:5,middle:{x:300,y:200}};
 f.cat.gs.state=f.cat.gs.next=9;f.cat.fear=50;f.cat.sliders=createOddballzCatSliderBank(()=>100);
 f.cat.sliders[7].setValue(50);f.cat.being.model.jumpToCeiling=0;
 f.body.lookPoint=()=>({x:120,y:110});
 f.w.resolveSprite=type=>{assert.equal(type,5);return hand;};
 f.done();f.setRandom(79);step(f);
 assert.deepEqual([f.cat.targetType,f.cat.gs.state,f.cat.sm.state],[5,17,56]);
 assert.equal(f.sprite.lookSprite,hand);
 assert.deepEqual(f.plays(),[0xdd,0x214]);
});
test('approach after release requires the shell navigation rectangle',()=>{
 const g=fixture();g.done();g.setRandom(25,10,2);assert.throws(()=>step(g),/post-dangling global state 7.*not ported/i);
 assert.equal(g.calls(),3);assert.deepEqual(g.cat.approach,{target:5,action:147,repeats:3,mode:1});
});

test('missing captured geometry, physical samples or real throw support fail clearly; leave never steps',()=>{
 const f=fixture();delete f.cat.baseSize;assert.throws(()=>step(f,1),/captured size.*not ported/);
 const g=fixture();delete g.w.physicalPointer;assert.throws(()=>step(g,1),/physical pointer.*not ported/);
 const h=fixture();delete h.body.throwMotion;assert.throws(()=>step(h,1),/throw motion.*not ported/);
 const j=fixture();step(j,0,1);assert.equal(j.calls(),0);assert.equal(j.sprite.updates,0);assert.deepEqual(j.plays(),[]);
});

test('approach completion stores the live target/action before its repeat RNG can fail',()=>{
 const f=fixture(),failure=Error('approach repeat failed'),owner={target:9,action:8,repeats:7,mode:6};
 f.cat.approach=owner;f.done();let draws=0;f.w.random={next(){draws++;if(draws===3)throw failure;return draws===1?25:10;}};
 assert.throws(()=>step(f),error=>error===failure);assert.equal(draws,3);assert.equal(f.cat.approach,owner);
 assert.deepEqual(owner,{target:5,action:147,repeats:7,mode:6});assert.equal(f.cat.gs.state,5);
});
