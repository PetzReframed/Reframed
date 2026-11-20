// 1068:4283 load reset and813d fudger-only alignment continuation. Actual
// interpreter and full bank, tiny synthetic stacks, no assets or processes.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as scripts from '../../web/oddballz/script.js';
import {createOddballzScriptFudgers} from '../../web/oddballz/fudger.js';
const OP=scripts.ODDBALLZ_OPCODES;
function fixture(words=[]){
 let draws=0;const sprite=scripts.createOddballzScriptSprite({next(){draws++;return 7;}});draws=0;
 sprite.library={states:2,start:1,any:0,actions:[{end:1}]};sprite.current=sprite.planned=1;sprite.any=0;
 const bank=sprite.fudgers=createOddballzScriptFudgers(),stack=sprite.levels[0];stack.words.set(words);stack.top=stack.most=words.length;
 const body={state:new Int16Array(0x5cc),ballCount:67,defaultGlue:6,stage:{width:640,height:480},alignedFrame(frame){this.state[0]=frame;},endOfUpdate(){}};
 return{sprite,bank,stack,body,draws:()=>draws,run:()=>scripts.stepOddballzScript(sprite,body)};
}
const setup=[OP.alignFudgeBallToPtSetup,14,10,OP.alignBallToPtGo];
const library=()=>({states:2,start:1,any:0,actions:[],pool:new Int16Array()});

test('library load resets all76 existing controllers after clearing look/stack state and before final flags',()=>{
 const f=fixture(),calls=[],identities=f.bank.slice();f.sprite.acutenessDefault=9;f.sprite.acuteness=2;f.sprite.interruptible=0;
 f.sprite.alignGoal=1;f.sprite.alignBall.set=1;f.bank[6].setNow(45);f.bank[6].velocity=7;f.bank[6].disableAim();f.bank[12].setDrift(12);
 f.bank.forEach((bank,i)=>{const reset=bank.reset;bank.reset=function(){
  calls.push(i);assert.deepEqual([f.stack.pos,f.stack.top,f.sprite.alignGoal,f.sprite.alignBall.set,f.body.state[0x2f],f.body.state[0x20]],[0,0,0,0,1,0]);
  assert.equal(f.sprite.acuteness,9);assert.equal(f.sprite.interruptible,0);return reset.call(this);
 };});
 scripts.loadOddballzScripts(f.sprite,library(),f.body);
 assert.deepEqual(calls,Array.from({length:76},(_,i)=>i));assert.deepEqual(f.bank,identities);assert.equal(f.draws(),1);
 assert.deepEqual([f.bank[6].target,f.bank[6].value,f.bank[6].velocity,f.bank[6].once,f.bank[6].aimDisabled],[30,45,7,true,true]);
 assert.deepEqual([f.bank[12].mode,f.bank[12].drift,f.sprite.acuteness,f.sprite.interruptible],[0,12,4,1]);
});

test('ordinary script clear does not reset the supplied bank',()=>{
 const f=fixture([10]);f.bank[6].setNow(45);f.bank[12].setDrift(12);
 scripts.clearOddballzScript(f.sprite,2,f.body);
 assert.deepEqual([f.bank[6].target,f.bank[6].once,f.bank[12].mode,f.bank[12].drift],[45,true,2,12]);
});

test('library load rejects a partial supplied bank instead of skipping missing controllers',()=>{
 const f=fixture();delete f.bank[75];assert.throws(()=>scripts.loadOddballzScripts(f.sprite,library(),f.body),/fudger 75/i);
});

test('alignment scans remaining frames once, restores the read position, then starts all banks after publication and before throw',()=>{
 const words=[...setup,OP.throwMe,10,OP.rand,11,11,OP.cueCode,OP.rand,1,1,12,OP.alignBallToPtStop,99],f=fixture(words),events=[];
 f.bank[14].setNow(20);f.bank[14].update(0);f.bank[14].stop();
 f.body.endOfUpdate=()=>events.push('publish');f.body.throwMotion={begin(){events.push('throw begin');},finish(){events.push('throw finish');}};
 f.bank.forEach((bank,i)=>{const start=bank.startAlignment;bank.startAlignment=function(count){
  events.push(i);assert.equal(count,2);assert.equal(f.stack.pos,6);assert.equal(f.draws(),1);assert.deepEqual(f.stack.saved,[]);return start.call(this,count);
 };});
 f.run();
 assert.deepEqual(events,['throw begin','publish',...Array.from({length:76},(_,i)=>i),'throw finish']);
 assert.deepEqual([f.stack.pos,f.stack.top,f.draws(),f.body.state[0],f.bank[14].mode,f.bank[14].alignmentFrames,f.bank[14].alignmentStep],[6,words.length,1,10,3,2,5]);
 assert.equal(f.bank[15].mode,1,'unarmed bank remains unchanged');assert.equal(f.sprite.alignBall.set,0);
});

for(const stop of [OP.alignBallToPtStop,OP.actionDone,OP.actionStart])test(`alignment scanner stops before native delimiter ${stop} and its operands`,()=>{
 const f=fixture([...setup,10,11,stop,OP.rand,12,12,13]);f.run();
 assert.deepEqual([f.bank[14].alignmentFrames,f.stack.pos,f.draws()],[1,5,0]);
});

test('zero remaining alignment frames retain the armed target and observe the done alignment tail before throw',()=>{
 const f=fixture([...setup,OP.throwMe,OP.actionDone]),events=[];
 f.body.endOfUpdate=()=>events.push(['publish',f.stack.pos,f.stack.top]);
 f.body.throwMotion={begin(){},finish(){events.push(['throw',...f.stack.words.subarray(f.stack.pos,f.stack.top)]);}};
 assert.equal(f.run(),1);assert.deepEqual(events,[['publish',6,6],['throw',OP.alignScripts]]);
 assert.equal(f.bank[14].alignmentPending,true);assert.equal(f.bank[14].mode,1);assert.equal(f.stack.pos,0);
});

test('alignment restores the active stack position on truncated operands and rejects missing banks',()=>{
 const truncated=fixture([...setup,10,OP.cueCode]);assert.throws(()=>truncated.run(),/alignment.*truncated|truncated.*alignment/i);assert.equal(truncated.stack.pos,5);assert.deepEqual(truncated.stack.saved,[]);
 const missing=fixture([...setup,10,11,OP.alignBallToPtStop]);delete missing.bank[75];assert.throws(()=>missing.run(),/fudger 75/i);assert.equal(missing.stack.pos,5);
});

test('supplied-bank spatial alignment rejects a body without prediction geometry',()=>{
 const f=fixture([OP.alignBallToPtSetup,0,10,20,OP.alignBallToPtGo,10,11,OP.alignBallToPtStop]);
 assert.throws(()=>f.run(),/spatial prediction anchor geometry/i);assert.equal(f.stack.pos,6);
});

test('trace-only bodies retain load behavior and do not scan or consume alignment look-ahead RNG',()=>{
 const f=fixture([...setup,10,OP.rand,11,11,OP.alignBallToPtStop]);delete f.sprite.fudgers;f.run();
 assert.equal(f.draws(),0);assert.equal(f.stack.pos,5);assert.equal(f.body.state[0],10);
 f.sprite.acutenessDefault=9;scripts.loadOddballzScripts(f.sprite,library(),f.body);
 assert.equal(f.sprite.acuteness,9);assert.equal(f.sprite.fudgers,undefined);assert.equal(f.draws(),1);
});

test('swing preparation precedes layer sound observations and layer-frame publication',()=>{
 const f=fixture([10]),events=[],layer=f.sprite.layers[0];f.sprite.layerFirst[0]=20;
 layer.words.set([OP.soundSetVolume,77,21]);layer.top=layer.most=3;
 f.body.prepareSwing=()=>{events.push(['prepare',f.body.state[0],f.body.state[0x46]]);f.bank[1].setSwing(-30);f.bank[2].setSwing(40);};
 f.sprite.trace={push(event){if(event[0]==='sound')events.push(['sound',event[1],event[2],f.bank[1].mode,f.bank[1].target,f.bank[2].target]);}};
 f.body.endOfUpdate=()=>events.push(['body',f.body.state[0x41],f.body.state[0x46],f.bank[1].mode]);
 f.run();
 assert.deepEqual(events,[['prepare',10,0],['sound','soundSetVolume1',77,5,-30,40],['body',20,21,5]]);
 assert.equal(f.draws(),0);
});
