// Stops closed after the gap analysis of 2026-11-21, each read in decompiled.c:
//  - the special receiver +588 (1110:1af4, switch 1110:1e34): responses 199, 205, 218, 245, 246 and 301;
//  - the emotional state: global 26 (1110:29c4) and the table of local 79 (1110:2b10) with its default;
//  - the swat contact (1170:06cc to 0f73) for every sprite type.
// Component fixtures only: no game files, browser or server. The fixtures follow oddballz-emotion-expiry.test.mjs and
// oddballz-playing.test.mjs.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as states from '../../web/oddballz/states.js';
import {applyOddballzSpecialResponse,processOddballzCatEvents} from '../../web/oddballz/cat-events.js';
import {createOddballzScriptFudgers} from '../../web/oddballz/fudger.js';
import {createOddballzCatSliderBank} from '../../web/oddballz/cat-sliders.js';
import {createOddballzScriptSprite,ODDBALLZ_OPCODES as OP,playOddballzAction,pushOddballzScript} from '../../web/oddballz/script.js';
import {createOddballzSprite} from '../../web/oddballz/egg.js';

// An awake creature on the stage with real controller banks and a one-script library, in the middle of action 147.
function emotional(){
 let calls=0,answer=100;
 const cat=states.createOddballzCat(),banks=createOddballzScriptFudgers(),reads=[];
 cat.sm.state=0x15;cat.field946d=0;cat.field9273=-1;cat.sliders=createOddballzCatSliderBank(()=>0);cat.sliders[14].setValue(0);
 cat.scaleBounds={ball:[100,400],model:[20,200]};cat.emotionCooldown=0;cat.learningCooldown=0;
 const sprite=createOddballzScriptSprite({next:()=>0}),row={start:sprite.any,end:sprite.any,count:1,offset:0};
 sprite.library={actions:Array(1100).fill(row),pool:[8,30000,10,11,12,13,14,30064]};sprite.fudgers=banks;
 const body={state:new Int16Array(0x5cc),ballCount:67,defaultGlue:0,lookPoint:()=>({x:40,y:40}),endOfUpdate(){},alignedFrame(){}};
 cat.being={sprite,body,scriptBounds:cat.rect,model:{ballScale:256,scale:100}};
 const tools=new Map([[12,{sm:{state:1}}],[13,{sm:{state:1}}]]);
 const w={cat,shapePercentages:new Int16Array(179).fill(55),afterScript(){},list:[],secondarySprites:[],
  random:{next(){calls++;return answer;}},resolveSprite(type){reads.push(type);return tools.get(type);}};
 playOddballzAction(sprite,147,-1,body);
 return{w,cat,sprite,body,tools,reads,calls:()=>calls,setRandom(value){answer=value;calls=0;}};
}
// Event 13 is the Flavorizer's (source type 23), as in the stock favourite-flavour rows.
function respond(f,id){
 f.cat.events.fill(-1);f.cat.events[0]=13;
 f.w.brain={pendingCount:0,chooseEvent:n=>[0,n,id,-1,-1,25,0]};
 processOddballzCatEvents(f.w);
}

for(const [id,action] of [[245,1006],[246,910],[301,1003]])
test('special response '+id+' is an emotional reaction: local 79 plays action '+action+' without a look or a variant roll',()=>{
 const f=emotional(),{cat,sprite}=f;f.setRandom(0);
 const previous=sprite.tableIndex;
 respond(f,id);
 assert.deepEqual([cat.targetType,cat.gs.state,cat.sm.state,sprite.history[0]],[23,26,79,action]);
 assert.deepEqual([cat.field9273,cat.emotionCooldown],[id,112]);
 assert.equal(f.calls(),0);assert.equal(sprite.tableIndex-previous,1);assert.equal(sprite.lookSprite,0);
});

test('special response 205 looks at its source, rolls the age for the script variant and plays action 931',()=>{
 for(const [roll,lookups] of [[0,0],[99,0],[100,1]]){
  const f=emotional(),{cat,sprite,w}=f,toy=createOddballzSprite(23);
  w.list=[toy,createOddballzSprite(12)];f.setRandom(roll);
  const previous=sprite.tableIndex;
  respond(f,205);
  assert.deepEqual([cat.targetType,cat.gs.state,cat.sm.state,sprite.history[0]],[23,26,79,931]);
  assert.equal(sprite.lookSprite,toy);
  assert.equal(f.calls(),1);assert.equal(sprite.tableIndex-previous,lookups);
 }
});

test('special response 199 finishes the script and ignores its source: global 11, inspection local 67, action 698',()=>{
 const f=emotional(),{cat,sprite}=f;
 respond(f,199);
 assert.deepEqual([cat.targetType,cat.gs.state,cat.sm.state,sprite.history[0],cat.field9739],[23,11,67,698,15]);
 assert.deepEqual([cat.field9273,cat.emotionCooldown,f.calls()],[199,112,0]);
});

test('special response 218 finishes the script and goes blind: global 27, local 81, with its one entry roll',()=>{
 for(const [roll,action] of [[99,147],[0,713]]){
  const f=emotional(),{cat,sprite}=f;f.setRandom(roll);
  respond(f,218);
  assert.deepEqual([cat.targetType,cat.gs.state,cat.sm.state,sprite.history[0]],[23,27,81,action]);
  assert.deepEqual([cat.field9273,cat.emotionCooldown,f.calls()],[218,112,1]);
 }
});

test('the special receiver stores a packet and changes no state when the packet has no source',()=>{
 for(const id of [199,205,218,245,246,301]){
  const f=emotional(),{cat,w}=f;cat.gs.state=5;
  applyOddballzSpecialResponse(w,[0,8,id,30,-1,100,0]);
  assert.deepEqual([cat.field9273,cat.emotionCooldown,cat.gs.state,cat.sm.state],[id,112,5,0x15]);
 }
});

test('global 26 enters local 79 whatever the stored reason; a reason without a case plays and looks at nothing',()=>{
 for(const [id,action] of [[187,147],[-1,147],[194,147],[183,1021]]){
  const f=emotional(),{cat,sprite,w}=f;f.setRandom(0);
  cat.responsePacket[0]=5;cat.field9273=id;w.list=[createOddballzSprite(5),createOddballzSprite(12)];
  states.setOddballzGlobal(w,26);
  assert.deepEqual([cat.gs.state,cat.sm.state,sprite.history[0]],[26,79,action]);
  assert.equal(sprite.lookSprite,0);assert.equal(f.calls(),0);
 }
});

// The swat fixture of oddballz-playing.test.mjs: a posed striking ball at the target's middle, one contact cue.
function swat(type,draws,present=type){
 const cat=states.createOddballzCat(),owners=new Map([1,3,4,12,present].map(id=>[id,createOddballzSprite(id)]));
 const sprite=createOddballzScriptSprite({next:()=>99});
 sprite.fudgers=createOddballzScriptFudgers();
 const row={start:sprite.any,end:sprite.any,count:1,offset:0};
 sprite.library={actions:Array(900).fill(row),pool:[4,30000,0,30064]};
 cat.gs.state=15;cat.targetType=type;cat.sliders=createOddballzCatSliderBank(()=>0);
 const body={state:new Int16Array(0x5cc),ballCount:67,defaultGlue:0,endOfUpdate(){}};
 cat.being={sprite,model:{extraSounds:0,swatType:0},body,ballz:{balls:67,added:0},rect:cat.rect,state:body.state,
  poseOf:()=>({positions:new Int16Array(67*3),bounds:{left:0,top:0}})};
 body.state[9]=64;cat.field9497=0;cat.field94bb=0;
 const heard=[],changes=[];
 // 1080:17dc: a type with no sprite resolves to the left eye.
 const w={cat,retail:true,shell:{},afterScript(){},resolveSprite:id=>owners.get(id)??owners.get(12),
  random:{next(){assert.ok(draws.length,'unexpected swat RNG');return draws.shift();}}};
 body.lookPoint=()=>w.resolveSprite(type).middle;
 cat.sound={requestDefaults:{field3a:0,field3c:0,field40:100,field44:100},admit:r=>heard.push(r.id)};
 owners.get(1).field7f73=1;
 pushOddballzScript(sprite,[OP.cueCode,5,0,1],body);
 return{w,cat,owners,sprite,heard,changes};
}

for(const type of [2,3,4,6,7,14,27,28,29,30,31,32,37])
test('a swat at loose sprite type '+type+' marks it hit and pushes it through the shared +184',async()=>{
 const {stepOddballzSwatting}=await import('../../web/oddballz/playing.js');
 const draws=[0,74],{w,cat,owners,heard,changes}=swat(type,draws),target=owners.get(type);
 stepOddballzSwatting(w,0,0,id=>changes.push(['local',id]),id=>changes.push(['global',id]));
 assert.deepEqual([target.speed,target.field7e39,target.field7e3b,cat.field94bb],[100,1,0,1]);
 assert.deepEqual([changes,heard,draws],[[['local',24]],[],[]]);
});

test('a swat at a type with no sprite strikes the left eye the stage search falls back to',async()=>{
 const {stepOddballzSwatting}=await import('../../web/oddballz/playing.js');
 for(const type of [33,36]){
  const draws=[0,74],{w,owners,changes}=swat(type,draws,12),eye=owners.get(12);
  stepOddballzSwatting(w,0,0,id=>changes.push(['local',id]),id=>changes.push(['global',id]));
  assert.deepEqual([eye.speed,eye.field7e39,eye.field7e3b],[100,1,0]);
  assert.deepEqual([changes,draws],[[['local',24]],[]]);
 }
});

test('a swat at a toy type from 27 upward held by the open Shelf strikes the Shelf, then knocks the toy loose on a roll under 50',async()=>{
 const {stepOddballzSwatting}=await import('../../web/oddballz/playing.js');
 for(const [draw,hit] of [[49,true],[50,false]]){
  const draws=[0,draw,74],{w,owners,heard,changes}=swat(29,draws),toy=owners.get(29),shelf=owners.get(1);
  toy.holder=shelf;
  stepOddballzSwatting(w,0,0,id=>changes.push(['local',id]),id=>changes.push(['global',id]));
  assert.deepEqual([toy.speed,toy.field7e39,toy.field7e3b],[hit?100:0,0,Number(hit)]);
  assert.deepEqual([shelf.speed,heard,changes,draws],[25,[136],[['local',24]],[]]);
 }
});
