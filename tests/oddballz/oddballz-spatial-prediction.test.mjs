//1068:3b24/3b9d,813d and805d: exact snapshot ownership and spatial correction.
//Real one-ball body/three tiny animations; no public wall branch or assets.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as script from '../../web/oddballz/script.js';
import {createOddballzCreature,oddballzCreatureBallPoint,publishOddballzCreatureRect} from '../../web/oddballz/creature.js';
import {createOddballzBallz} from '../../web/oddballz/ballz.js';
import {emptyOddballzLnzModel} from '../../web/oddballz/lnz.js';
import {createOddballzScriptFudgers} from '../../web/oddballz/fudger.js';
import {createOddballzSoundOwner,createOddballzSoundSharedState} from '../../web/oddballz/sound-queue.js';
const OP=script.ODDBALLZ_OPCODES;
function fixture(){
 let calls=0;const random={next(){calls++;return 100;}},model=emptyOddballzLnzModel();
 const animation=new Uint8Array(29),v=new DataView(animation.buffer);v.setUint32(0,29,true);v.setUint16(4,11,true);
 const header={balls:1,frames:3,sizes:Int16Array.of(20),animations:[0,1,2].map(first=>({first,count:1})),offsets:Uint32Array.of(7,7,7)};
 const library={states:2,start:1,any:0,actions:[{count:1,start:1,end:1,glue:0,transition:0,offset:0}],pool:Int16Array.of(4,OP.startPos,0,OP.endPos)};
 const c=createOddballzCreature({model,ballz:createOddballzBallz(header,model),header,animations:()=>animation,library,random,stage:{width:640,height:480},frame:0,scene:null});
 c.sprite.fudgers=createOddballzScriptFudgers();for(const bank of c.sprite.fudgers)bank.stop();c.body.endOfUpdate(-1);c.sprite.trace=[];
 calls=0;return{c,sprite:c.sprite,banks:c.sprite.fudgers,calls:()=>calls};
}
function words(f,list){const stack=f.sprite.levels[0];stack.words.set(list);stack.pos=0;stack.top=list.length;return stack;}
function arm(f,{ball=0,dx=5,dy=-5,tail=[1,2,OP.alignBallToPtStop]}={}){
 const p=oddballzCreatureBallPoint(f.c,0);
 const stack=words(f,[OP.alignBallToPtSetup,ball,p.x+dx,p.y+dy,OP.alignBallToPtGo,0,...tail]);return{stack,p};
}
const step=f=>script.stepOddballzScript(f.sprite,f.c.body);

test('native snapshot restores inline owners and pointer slots but preserves external stack/table/cache/RNG effects',()=>{
 const f=fixture(),{c,sprite,banks}=f,stack=words(f,[0,1,2]);stack.pos=1;
 const owners={state:c.state,drawn:c.drawn,rect:c.rect,middle:c.middle,published:c.publishedRect,bounds:c.scriptBounds,levels:sprite.levels.slice(),banks:banks.slice()},state=c.state.slice(),drawn=c.drawn.slice(),rect={...c.rect},middle={...c.middle},bounds={...c.scriptBounds};
 const layer=sprite.layers[0];layer.words.set([0,1,2]);layer.top=3;sprite.layerFirst[0]=0;sprite.layerRepeat[0]=2;
 const tableIndex=sprite.tableIndex,trace=sprite.trace,updates=sprite.updates;
 const target={type:26,middle:{x:15,y:21}};
 Object.assign(sprite,{targetSprite:target,targetWidth:21,targetHeight:17,targetDivisor:3});
 script.saveOddballzScriptPrediction(sprite,c.body);
 try{
  assert.equal(script.isOddballzScriptPredicting(),true);
  c.state[9]=64;c.drawn[9]=-64;c.rect.left+=7;c.middle.x+=8;c.publishedRect.left+=9;c.scriptBounds={left:1,top:2,right:3,bottom:4};
  banks[0].setNow(23);banks[12].setDrift(7);sprite.table[0]=123;sprite.tableIndex=42;sprite.random.next();
  sprite.levels[0]=owners.levels[1];sprite.levels[1]=stack;sprite.level=1;
  stack.top=2;stack.words[1]=7;stack.pos=2;layer.pos=2;sprite.layerFirst[0]=2;sprite.layerRepeat[0]=8;
  sprite.history[0]=77;sprite.loopCounts[1]=9;sprite.lookSprite={type:5};sprite.alignBall={set:1,ball:9,x:11,y:12};
  Object.assign(sprite,{targetSprite:null,targetWidth:99,targetHeight:98,targetDivisor:4});
  target.middle.x=20;
  sprite.library.actions[0].glue=5;c.ballz.groups[3]=44;c.frames.frame(1);sprite.updates+=5;c.updates++;trace.push(['external diagnostic']);
 }finally{script.restoreOddballzScriptPrediction(sprite,c.body);}
 assert.equal(sprite.targetSprite,target);assert.equal(sprite.targetSprite.middle.x,20);
 assert.deepEqual([sprite.targetWidth,sprite.targetHeight,sprite.targetDivisor],[21,17,3]);
 assert.equal(script.isOddballzScriptPredicting(),false);assert.equal(c.state,owners.state);assert.equal(c.drawn,owners.drawn);assert.deepEqual(c.state,state);assert.deepEqual(c.drawn,drawn);
 assert.equal(c.rect,owners.rect);assert.equal(c.middle,owners.middle);assert.equal(c.publishedRect,owners.published);assert.deepEqual(c.rect,rect);assert.deepEqual(c.middle,middle);assert.equal(c.scriptBounds,owners.bounds);assert.deepEqual(c.scriptBounds,bounds);
 assert.deepEqual(sprite.levels,owners.levels);assert.equal(sprite.level,0);assert.equal(stack.pos,1);assert.equal(stack.top,2);assert.equal(stack.words[1],7);assert.equal(layer.pos,2);
 assert.equal(sprite.layerFirst[0],0);assert.equal(sprite.layerRepeat[0],2);assert.equal(sprite.history[0],0);assert.equal(sprite.loopCounts[1],0);assert.equal(sprite.lookSprite,0);assert.deepEqual(sprite.alignBall,{set:0,ball:0,x:0,y:0});
 assert.equal(sprite.tableIndex,tableIndex);assert.equal(sprite.table[0],123);assert.equal(f.calls(),1);assert.equal(sprite.library.actions[0].glue,5);assert.equal(c.ballz.groups[3],44);assert.ok(c.frames.loaded[1]);
 banks.forEach((bank,i)=>assert.equal(bank,owners.banks[i]));assert.deepEqual([banks[0].mode,banks[0].once,banks[0].value,banks[12].mode,banks[12].drift],[0,false,0,0,0]);
 assert.equal(sprite.updates,updates+5);assert.equal(c.updates,1);assert.equal(sprite.trace,trace);assert.deepEqual(trace,[['external diagnostic']]);
});

test('prediction restores the inline script sound request in place while queued sound, default pitch and RNG remain live',()=>{
 const {sprite,c,calls}=fixture(),shared=createOddballzSoundSharedState(),played=[];
 const sound=createOddballzSoundOwner(shared,{readTicks:()=>0,play:bytes=>played.push(new DataView(bytes.buffer,bytes.byteOffset).getInt16(14,true)),
  onOverflow:()=>assert.fail('unexpected queue overflow')});
 sound.primaryId=4;
 const initial={loop:1,pan:-23,pitch:106,volume:87,id:12,filenameFlag:0};
 const request={...initial},actor={soundRequest:request,sound};sprite.soundActor=actor;
 script.saveOddballzScriptPrediction(sprite,c.body);
 try{
  Object.assign(request,{loop:0,pan:34,pitch:91,volume:72,id:29,filenameFlag:1});
  const bytes=new Uint8Array(0x110);new DataView(bytes.buffer).setInt16(14,29,true);
  sound.enqueue(bytes);sound.requestDefaults.field40=91;sprite.random.next();
 }finally{script.restoreOddballzScriptPrediction(sprite,c.body);}
 assert.equal(sprite.soundActor,actor);assert.equal(actor.soundRequest,request);assert.deepEqual(request,initial);
 assert.equal(actor.sound,sound);assert.equal(sound.requestDefaults.field40,91);assert.equal(calls(),1);
 assert.equal(sound.count,1);sound.primaryId=-1;sound.drain();assert.deepEqual(played,[29]);
});

test('the shared native snapshot guard ignores a second save and a restore without an active snapshot',()=>{
 const f=fixture(),stack=words(f,[0,1]);stack.pos=1;
 script.saveOddballzScriptPrediction(f.sprite,f.c.body);
 try{f.c.state[9]=12;script.saveOddballzScriptPrediction(f.sprite,f.c.body);f.c.state[9]=24;assert.equal(stack.saved.length,1);}
 finally{script.restoreOddballzScriptPrediction(f.sprite,f.c.body);}
 assert.equal(f.c.state[9],0);assert.equal(stack.saved.length,0);assert.equal(stack.pos,1);
 f.c.state[9]=37;script.restoreOddballzScriptPrediction(f.sprite,f.c.body);assert.equal(f.c.state[9],37);
});

test('805d uses float32 cumulative fractions, signed WORD edges and exact duration without forcing an endpoint',()=>{
 const f=fixture();f.sprite.alignGoal=1;f.sprite.spatialAlignment={rateX:Math.fround(.6),rateY:Math.fround(-.6),totalX:0,totalY:0,ticks:0,frames:3};
 const r={left:32767,top:-32768,right:32767,bottom:-32768},seen=[];
 for(let i=0;i<3;i++){script.applyOddballzSpatialAlignment(f.sprite,r);seen.push([r.left,r.top,f.sprite.spatialAlignment.totalX,f.sprite.alignGoal]);}
 assert.deepEqual(seen,[[32767,-32768,0.6000000238418579,1],[-32768,32767,1.2000000476837158,1],[-32768,32767,1.8000000715255737,0]]);
 const final={...r};script.applyOddballzSpatialAlignment(f.sprite,r);assert.deepEqual(r,final);
});

test('813d predicts real frames, restores current geometry and controllers, then reaches its anchor over later real updates',()=>{
 const f=fixture(),{stack,p}=arm(f),state=f.c.state.slice(),drawn=f.c.drawn.slice(),rect={...f.c.rect};
 step(f);
 assert.equal(stack.pos,6);assert.deepEqual(f.c.state,state);assert.deepEqual(f.c.drawn,drawn);assert.deepEqual(f.c.rect,rect);assert.equal(f.sprite.frameCount,1);
 assert.equal(f.sprite.updates,3,'diagnostics count the two actual predictive steps');assert.equal(f.sprite.alignGoal,1);
 assert.deepEqual(f.sprite.spatialAlignment,{rateX:2.5,rateY:-2.5,totalX:0,totalY:0,ticks:0,frames:2});assert.ok(f.c.frames.loaded[1]);assert.ok(f.c.frames.loaded[2]);assert.equal(f.calls(),0);
 step(f);assert.deepEqual(oddballzCreatureBallPoint(f.c,0),{x:p.x+2,y:p.y-2});assert.equal(f.sprite.alignGoal,1);
 step(f);assert.deepEqual(oddballzCreatureBallPoint(f.c,0),{x:p.x+5,y:p.y-5});assert.equal(f.sprite.alignGoal,0);
});

test('prediction retains live RNG and external layer-stack progress while restoring layer words and controller state',()=>{
 const f=fixture(),layer=f.sprite.layers[0];layer.words.set([0,1,2,0]);layer.top=4;f.sprite.layerFirst[0]=0;f.sprite.layerRepeat[0]=2;
 arm(f,{tail:[OP.setFudgerNow,0,OP.rand,1,2,1,2,OP.alignBallToPtStop]});step(f);
 assert.equal(f.calls(),1,'scan skips random operands, predictive interpreter consumes them');assert.equal(layer.pos,3,'outer layer step plus both predictive layer steps remain external');
 assert.equal(f.c.state[0x46],0);assert.equal(f.sprite.layerFirst[0],0);assert.equal(f.sprite.layerRepeat[0],2);assert.equal(f.banks[0].once,false);assert.equal(f.banks[0].value,0);
 assert.equal(f.sprite.levels[0].pos,6);assert.equal(script.isOddballzScriptPredicting(),false);
});

test('the real prediction body skips stage clamping but the next ordinary update still clamps',()=>{
 const f=fixture();publishOddballzCreatureRect(f.c,{left:-40,top:100,right:-30,bottom:110});
 script.saveOddballzScriptPrediction(f.sprite,f.c.body);
 try{f.c.body.endOfUpdate(-1);assert.equal(f.c.rect.right,-30);}
 finally{script.restoreOddballzScriptPrediction(f.sprite,f.c.body);}
 f.c.body.endOfUpdate(-1);assert.equal(f.c.rect.right,0);
});

test('unsupported negative prediction anchor restores native state before reporting the missing geometry',()=>{
 const f=fixture(),{stack}=arm(f,{ball:-2});const before={...f.c.rect};
 assert.throws(()=>step(f),/prediction.*anchor|anchor.*not ported/i);assert.equal(script.isOddballzScriptPredicting(),false);assert.equal(stack.pos,6);assert.deepEqual(f.c.rect,before);
});

test('an immediate alignment-stop has zero future frames and keeps the existing no-prediction control',()=>{
 const f=fixture();arm(f,{tail:[OP.alignBallToPtStop]});step(f);assert.equal(f.sprite.alignGoal,0);assert.equal(f.sprite.updates,1);assert.equal(f.c.frames.loaded[1],null);
});
