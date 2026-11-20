// XScrSprt::Clear, 1068:3c8d: keep the unread action through its next safe boundary.
// Tiny synthetic stacks; no original assets or browser.
import test from 'node:test';
import assert from 'node:assert/strict';
import {createOddballzScriptSprite,clearOddballzScript,stepOddballzScript,ODDBALLZ_OPCODES as OP} from '../../web/oddballz/script.js';
import * as scripts from '../../web/oddballz/script.js';

function fixture(words,{level=0,action=0,transition=0,interruptible=0,frameCount=4,pos=0}={}){
 let draws=0;const sprite=createOddballzScriptSprite({next(){draws++;return 7;}});draws=0;
 sprite.library={actions:[{start:2,end:3,glue:6,transition}]};
 Object.assign(sprite,{level,action,current:2,planned:9,frameCount,interruptible,quiet:1,loopDepth:3,alignGoal:17});
 sprite.alignBall={set:1,ball:36,x:10,y:20};
 const stack=sprite.levels[level];stack.words.set(words);stack.pos=pos;stack.top=stack.most=words.length;
 const body={state:new Int16Array(0x5cc),ballCount:67,defaultGlue:6,stage:{width:640,height:480},
  alignedFrame(frame){this.state[0]=frame;},endOfUpdate(){},frameFlags:()=>0};
 return{sprite,stack,body,draws:()=>draws};
}
const unread=stack=>Array.from(stack.words.subarray(stack.pos,stack.top));
const tail=[OP.disableFudgeAim,0,OP.alignScripts];

for(const boundary of [OP.actionDone,OP.interruptionsEnable])test(`script interruption preserves frames through boundary ${boundary} and drops queued work`,()=>{
 const f=fixture([91,92,10,OP.cueCode,4,11,boundary,99,OP.actionDone],{pos:2});
 const before=f.sprite.alignBall;clearOddballzScript(f.sprite,0,f.body);
 assert.deepEqual(unread(f.stack),[10,OP.cueCode,4,11,boundary,...tail]);
 assert.deepEqual([f.stack.pos,f.stack.top,f.stack.most],[0,8,9]);
 assert.deepEqual([f.sprite.loopDepth,f.sprite.planned,f.sprite.current,f.sprite.action],[0,3,2,0]);
 assert.equal(f.sprite.quiet,1);assert.equal(f.sprite.alignGoal,17);assert.equal(f.sprite.alignBall,before);
 assert.equal(f.draws(),0);
 stepOddballzScript(f.sprite,f.body);assert.equal(f.body.state[0],10);
 stepOddballzScript(f.sprite,f.body);assert.equal(f.body.state[0],11);assert.equal(f.sprite.cues,16);
 stepOddballzScript(f.sprite,f.body);assert.equal(f.body.state[0],11,'discarded frame 99 never runs');
 assert.equal(f.sprite.align,1);
});

test('script interruption skips rand operands without drawing but evaluates a rand word at the read position',()=>{
 const f=fixture([OP.cueCode,OP.rand,OP.actionDone,OP.actionDone,OP.rand,11,11,OP.actionDone,99]);
 clearOddballzScript(f.sprite,0,f.body);
 assert.deepEqual(unread(f.stack),[OP.cueCode,OP.rand,OP.actionDone,OP.actionDone,OP.rand,11,11,OP.actionDone,...tail]);
 assert.equal(f.draws(),1,'operand skipping is not operand evaluation');
});

test('script interruption promotes the active nested stack and abandons parent continuation',()=>{
 const f=fixture([5,6,OP.actionDone,99],{level:2,pos:1}),base=f.sprite.levels[0],other=f.sprite.levels[1];
 base.words.set([80,81]);base.top=2;other.words[0]=70;other.top=1;
 clearOddballzScript(f.sprite,0,f.body);
 assert.equal(f.sprite.level,0);assert.equal(f.sprite.levels[0],f.stack);assert.equal(f.sprite.levels[2],base);assert.equal(f.sprite.levels[1],other);
 assert.deepEqual(unread(f.sprite.levels[0]),[6,OP.actionDone,...tail]);assert.deepEqual(unread(base),[80,81]);
 stepOddballzScript(f.sprite,f.body);assert.equal(f.body.state[0],6);
 stepOddballzScript(f.sprite,f.body);assert.equal(f.body.state[0],6);assert.equal(f.sprite.current,3);assert.equal(f.sprite.action,-1);
});

for(const transition of [0,1])test(`script interruption mode1 defers unsafe running action (transition=${transition})`,()=>{
 const f=fixture([12,13,OP.actionDone,99],{transition,interruptible:transition?1:0});
 clearOddballzScript(f.sprite,1,f.body);assert.deepEqual(unread(f.stack),[12,13,OP.actionDone,...tail]);
 assert.equal(f.sprite.current,2);assert.equal(f.sprite.planned,3);
});

test('script interruption mode1 can drop a one-frame action, while mode2 always drops it',()=>{
 for(const [mode,frameCount] of [[1,1],[2,4]]){
  const f=fixture([12,13,OP.actionDone,99],{frameCount});clearOddballzScript(f.sprite,mode,f.body);
  assert.deepEqual(unread(f.stack),[OP.actionDone,OP.disableFudgeAim,0,OP.glueScriptsBall,6]);
  assert.equal(f.sprite.current,frameCount<2?2:3);assert.equal(f.sprite.quiet,0);assert.equal(f.sprite.alignGoal,0);assert.equal(f.sprite.alignBall.set,0);
 }
});

test('script interruption without an active action keeps current state and stops at the stack end',()=>{
 const f=fixture([9,10],{action:-1});clearOddballzScript(f.sprite,0,f.body);
 assert.deepEqual(unread(f.stack),[9,10,...tail]);assert.equal(f.sprite.planned,2);assert.equal(f.stack.most,5);
});

test('script interruption refuses an empty stack instead of reading stale words indefinitely',()=>{
 const f=fixture([]);assert.throws(()=>clearOddballzScript(f.sprite,0,f.body),/empty script stack/);
});

test('script interruption refuses truncated operands without walking beyond the active stack',()=>{
 for(const words of [[OP.cueCode],[OP.cueCode,OP.rand,1],[OP.rand,1]]){
  const f=fixture(words);assert.throws(()=>clearOddballzScript(f.sprite,0,f.body),/truncated script operand/);
 }
});

test('script layer clear removes its pending cues and first frame while preserving neighboring layers',()=>{
 const f=fixture([10]),{sprite,body}=f,layer=sprite.layers[2],neighbor=sprite.layers[3];
 layer.words.set([OP.cueCode,4,21]);layer.pos=0;layer.top=layer.most=3;layer.saved.push(1);
 sprite.layerFirst[2]=20;sprite.layerAction[2]=8;sprite.layerRepeat[2]=999;
 body.state[0x43]=20;body.state[0x48]=19;
 neighbor.words.set([OP.cueCode,5,31]);neighbor.top=3;sprite.layerFirst[3]=30;sprite.layerRepeat[3]=2;
 scripts.clearOddballzScriptLayer(sprite,2,body);
 assert.deepEqual([layer.pos,layer.top,layer.most],[0,0,3]);assert.deepEqual(layer.saved,[1]);
 assert.deepEqual([sprite.layerFirst[2],sprite.layerRepeat[2],sprite.layerAction[2],body.state[0x43],body.state[0x48]],[-1,0,8,-1,19]);
 stepOddballzScript(sprite,body);assert.equal(sprite.layerCues,32,'cleared layer cannot emit cue4; its neighbor still emits cue5');
 assert.equal(body.state[0x49],31);assert.equal(f.draws(),0);
});

test('script layer clear refuses an invalid layer before mutating body state',()=>{
 const f=fixture([10]),before=f.body.state.slice();
 for(const layer of [-1,5,0.5])assert.throws(()=>scripts.clearOddballzScriptLayer(f.sprite,layer,f.body),/no layer/);
 assert.deepEqual(f.body.state,before);
});

test('script state entry pushes compacted native words and preserves transition gates',()=>{
 const f=fixture([99,10],{pos:1}),{sprite,body,stack}=f;
 scripts.pushOddballzScript(sprite,[OP.cueCode,2,11],body);
 assert.deepEqual(unread(stack),[10,OP.cueCode,2,11]);assert.equal(stack.pos,0);
 sprite.start=1;sprite.any=0;sprite.quiet=0;sprite.planned=2;
 scripts.transitionOddballzScript(sprite,1,body);assert.equal(sprite.planned,1);assert.deepEqual(unread(stack),[10,OP.cueCode,2,11]);
 sprite.quiet=1;scripts.transitionOddballzScript(sprite,2,body);assert.equal(sprite.planned,1);
 stepOddballzScript(sprite,body);assert.equal(body.state[0],10);
 stepOddballzScript(sprite,body);assert.equal(body.state[0],11);assert.equal(sprite.cues,4);assert.equal(f.draws(),0);
});
