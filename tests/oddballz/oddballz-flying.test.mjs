import test from 'node:test';
import assert from 'node:assert/strict';
import {processOddballzCatEvents} from '../../web/oddballz/cat-events.js';
import {enterOddballzFlying,stepOddballzDrifting,stepOddballzFlying} from '../../web/oddballz/flying.js';
import {createOddballzCat,queueOddballzEvent} from '../../web/oddballz/states.js';
import {stepOddballzEatingObject} from '../../web/oddballz/eating-object.js';
import {createOddballzSprite} from '../../web/oddballz/egg.js';
import {createOddballzSlider} from '../../web/oddballz/slider.js';
import {createOddballzScriptFudgers} from '../../web/oddballz/fudger.js';
import {createOddballzScriptSprite,ODDBALLZ_OPCODES as OP,pushOddballzScript} from '../../web/oddballz/script.js';

function scene(draws){
 const cat=createOddballzCat(),sprite=createOddballzScriptSprite({next:()=>0});
 const body={state:new Int16Array(0x5cc),endOfUpdate(){},frameFlags:()=>0};
 cat.being={sprite,body,scriptBounds:cat.rect};
 return {cat,retail:true,stage:{width:320,height:240},afterScript(){},
  random:{next(){assert.ok(draws.length,'unexpected flight draw');return draws.shift();}}};
}

test('Dropper response 237 clears the script continuation and starts retail flight on its retained frame',()=>{
 const w=scene([]),{cat}=w,{sprite,body}=cat.being;
 cat.inEgg=0;cat.field9273=-1;cat.events[0]=151;cat.field94df=1;
 w.brain={pendingCount:0,chooseEvent:id=>[0,id,237,-1,-1,80,0]};
 pushOddballzScript(sprite,[11,12,OP.actionDone,97],body);
 processOddballzCatEvents(w);
 assert.deepEqual([cat.gs.state,cat.sm.state,cat.targetType,cat.field94df,body.state[0]],[39,97,23,0,11]);
 assert.deepEqual([cat.field9273,cat.learningPacket[0],cat.emotionCooldown],[237,23,112]);
 const stack=sprite.levels[0];
 assert.ok(!stack.words.slice(stack.pos,stack.top).includes(97));
});

test('swallowing the Transformer records event 62 and its selected response 236 starts action 882',()=>{
 // The eating cue is still live when 150c enters, so it pushes with
 // magnitude three before stepping the first frame of action 882.
 const draws=[20,20,20,128,49,50,49,100],w=scene(draws),{cat}=w,{sprite,body}=cat.being;
 const gun=createOddballzSprite(16),shelf=createOddballzSprite(1),recorded=[];
 cat.inEgg=0;cat.field9273=-1;cat.targetType=16;cat.attachedType=16;
 cat.sliders=Array.from({length:15},()=>createOddballzSlider(()=>0));
 sprite.fudgers=createOddballzScriptFudgers();
 sprite.library={actions:Array(883).fill({offset:0,count:1,start:sprite.any,end:sprite.any}),pool:Int16Array.of(4,101,102,OP.endPos)};
 Object.assign(body,{defaultGlue:0,alignedFrame(){}});
 w.resolveSprite=id=>({1:shelf,8:cat,16:gun})[id];
 w.event=id=>queueOddballzEvent(cat,id);
 w.brain={pendingCount:0,recordEvent:(id,detail)=>recorded.push([id,detail]),chooseEvent:id=>[0,id,236,-1,-1,80,0]};
 pushOddballzScript(sprite,[OP.cueCode,0,OP.cueCode,4,31,32],body);
 stepOddballzEatingObject(w,0,0,assert.fail,assert.fail);
 assert.ok(gun.holder===cat);assert.deepEqual([gun.shown,cat.attachedType],[0,0]);
 assert.deepEqual(recorded,[[62,-1]]);
 processOddballzCatEvents(w);
 assert.deepEqual(cat.responsePacket.slice(0,3),[16,62,236]);
 assert.deepEqual([cat.gs.state,cat.sm.state,sprite.history[0],cat.sliders[11].value],[38,95,882,15]);
 assert.deepEqual([cat.friction,cat.speed],[1,3]);assert.deepEqual(draws,[]);
 stepOddballzDrifting(w,0,1,assert.fail,assert.fail,assert.fail);
 assert.equal(cat.friction,.85);
 assert.deepEqual([0,2,1].map(i=>[sprite.fudgers[i].aimDisabled,sprite.fudgers[i].drift]),[[true,0],[true,0],[true,0]]);
});

test('global 40 keeps the prior leg on retail entry and falls back to Idling on the other edition',()=>{
 for(const retail of [true,false]){
  const draws=retail?[9]:[],w=scene(draws),calls=[];
  w.retail=retail;w.cat.field94df=1;
  const local=id=>calls.push(['local',id]),global=id=>calls.push(['global',id]);
  enterOddballzFlying(w,40,local,global);
  assert.deepEqual(calls,retail?[['local',98]]:[['global',5]]);
  assert.equal(w.cat.field94df,1);
  if(retail){
   stepOddballzFlying(w,false,local,global);
   assert.deepEqual(calls,[['local',98],['global',5]]);
  }
  assert.deepEqual(draws,[]);
 }
});

test('Flight local 97 chooses a corner on the first completion and tests navigation before each later leg',()=>{
 for(const [prior,decision,takesOff] of [[0,9,true],[1,10,true],[1,9,false]]){
  const draws=takesOff?[decision,49,50,70]:[decision];
  const w=scene(draws),{cat}=w,calls=[];
  cat.field94df=prior;cat.field94bb=8;cat.field94b5=23;cat.targetType=23;
  cat.baseSize={width:20,height:22};
  const local=id=>calls.push(['local',id]),global=id=>calls.push(['global',id]);
  stepOddballzFlying(w,true,local,global);
  assert.deepEqual(calls,[]);
  stepOddballzFlying(w,false,local,global);
  assert.deepEqual(draws,[]);
  assert.deepEqual(calls,[takesOff?['local',24]:['global',5]]);
  if(takesOff){
   assert.deepEqual([cat.field94bb,cat.field94df,cat.field94b5,cat.targetType],[prior,1,0,0]);
   assert.deepEqual([cat.field93a5,cat.field93a7,cat.field94bf,cat.field929f],[310,22,2,64]);
  }else assert.deepEqual([cat.field94bb,cat.field94b5,cat.targetType],[8,23,23]);
 }
});

test('local95 completes ten repeats before its roll can send the creature to local96 or idle',()=>{
 for(const [repeats,decision,branch,destination] of [[10,0,null,null],[11,2,null,null],[11,1,49,96],[11,1,50,5]]){
  const draws=branch===null?[100,decision]:[100,decision,branch],w=scene(draws),{cat}=w;
  const {sprite}=cat.being;
  cat.sliders=Array.from({length:15},()=>createOddballzSlider(()=>0));cat.field93e7=repeats;
  sprite.library={actions:Array(883).fill({offset:0,count:1,start:sprite.any,end:sprite.any}),pool:Int16Array.of(3,101,OP.endPos)};
  const calls=[];
  stepOddballzDrifting(w,0,0,id=>calls.push(['local',id]),id=>calls.push(['global',id]),assert.fail);
  assert.deepEqual(draws,[]);
  if(destination===null){
   assert.deepEqual(calls,[]);assert.deepEqual([cat.field93e7,sprite.history[0]],[repeats+1,882]);
  }else{
   assert.deepEqual(calls,[[destination===96?'local':'global',destination]]);
   assert.equal(cat.field93e7,repeats);
  }
 }
});
