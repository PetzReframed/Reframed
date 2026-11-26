import test from 'node:test';
import assert from 'node:assert/strict';
import {applyOddballzSucklingCue,stepOddballzSucklingSelf,stepOddballzSucklingUser} from '../../web/oddballz/suckling.js';
import {createOddballzScriptSprite,ODDBALLZ_OPCODES as OP,ODDBALLZ_VERBS,pushOddballzScript} from '../../web/oddballz/script.js';
import {createOddballzCatSliderBank} from '../../web/oddballz/cat-sliders.js';
import {createOddballzScriptFudgers} from '../../web/oddballz/fudger.js';
import {applyOddballzBite,stepOddballzAlignToEat,stepOddballzBegForTube,stepOddballzBlind,stepOddballzEatFromBowl,stepOddballzEating,stepOddballzFavoriteGrub,stepOddballzGlobalFoodReaction,stepOddballzHideToEat,stepOddballzLollipopEating,stepOddballzReleasedTube,stepOddballzStartSnubbing} from '../../web/oddballz/food-reaction-globals.js';
import {attachOddballzCatTarget} from '../../web/oddballz/cat-attachment.js';
import {oddballzMindToy,oddballzToyFor} from '../../web/oddballz/toy-copies.js';
import {stepOddballzEatingObject} from '../../web/oddballz/eating-object.js';
import {stepOddballzEatingTarget} from '../../web/oddballz/attacking.js';

function fixture(){
 const sprite=createOddballzScriptSprite({next:()=>0});
 sprite.fudgers=createOddballzScriptFudgers();sprite.targetSprite=9;sprite.quiet=1;
 const body={state:new Int16Array(0x5cc),ballCount:67,defaultGlue:0};
 const cat={being:{sprite,body},targetType:11,field94b5:6,field94bb:0,field9739:0,
  rect:{left:350,top:80,right:400,bottom:120},middle:{x:375,y:100},baseSize:{width:50,height:40}};
 return {cat,stage:{width:320,height:240},shell:{},debugWord:0};
}

test('held Lollipop cue 5 crosses nutrition 75 before first and tenth flavour records',()=>{
 const rolls=[24,5,25,99,25,99],recorded=[],sliders=createOddballzCatSliderBank(()=>0);
 sliders[9].setValue(74);
 const cat={sliders,field94e1:0,events:Array(10).fill(-1),heard:[]};
 const owner={field7f71:8};
 const w={cat,random:{next:()=>rolls.shift()},resolveSprite:type=>{assert.equal(type,25);return owner;},
  brain:{recordEvent:(...args)=>recorded.push(args)}};
 applyOddballzSucklingCue(w);
 assert.deepEqual(cat.events.slice(0,2),[173,95]);assert.equal(sliders[9].value,75);
 applyOddballzSucklingCue(w);assert.equal(cat.field94e1,2);
 cat.field94e1=10;owner.field7f71=12;applyOddballzSucklingCue(w);
 assert.deepEqual(cat.events.slice(0,4),[173,95,96,-1]);
 assert.deepEqual(recorded,[[95,8],[96,12]]);assert.deepEqual(rolls,[]);
});

test('user suckling takes the paint snapshot before the release enters local 44 and restores it on leave',()=>{
 const {w,cat,owners}=eatingFixture([99]),toy=owners.get(25),changes=[];
 const pose={bounds:{left:0,top:0},positions:new Int16Array(66*3)};
 Object.assign(cat.being,{ballz:{balls:66,added:0},poseOf:()=>pose});
 Object.assign(toy,{rect:{...cat.rect},ballz:{balls:9,added:0},poseOf:()=>pose,held:0,
  sprite:{fudgers:createOddballzScriptFudgers()},model:{drawOmitted:new Uint8Array(10)}});
 cat.sm.state=43;cat.heard=[];cat.events=[-1];w.saveCatPaint=()=>changes.push('save');
 w.restoreCatPaint=()=>changes.push('restore');cat.attachedType=0;
 stepOddballzSucklingUser(w,true,false,id=>{changes.push(id);cat.sm.next=id;},assert.fail);
 // Cat +d4 (1068:4b28) only asks; this fixture's body has no 437d to make the attachment.
 assert.deepEqual(changes,['save',44]);assert.deepEqual([cat.attachRequest,cat.attachRequestBall,cat.attachedType],[25,65,0]);
 assert.deepEqual([...toy.model.drawOmitted],[0,0,1,1,1,1,1,1,1,0]);
 stepOddballzSucklingUser(w,false,true,assert.fail,assert.fail);
 assert.deepEqual(changes,['save',44,'restore']);assert.deepEqual([cat.attachRequest,cat.attachedType],[0,0]);
 assert.deepEqual([...toy.model.drawOmitted],Array(10).fill(0));assert.deepEqual(cat.events,[-1]);
});

test('favorite Grub global publishes the love and movement fields before local 24 and resets the body before clearing look on leave',()=>{
 const w=fixture(),{cat}=w,{sprite}=cat.being,log=[];
 const step=(enter,leave)=>stepOddballzGlobalFoodReaction(w,14,enter,leave,n=>log.push([n,cat.field9739,cat.field94b5,cat.field94bb]),
  ()=>assert.fail('global love has no offstage redirect'),banks=>{
   assert.equal(banks,sprite.fudgers);log.push(['body',sprite.targetSprite]);
  });
 step(true,false);step(false,false);step(false,true);
 assert.deepEqual(log,[[24,15,11,0],['body',9]]);
 assert.equal(sprite.targetSprite,9);assert.equal(sprite.lookSprite,0);
});

test('self suckling queues the rolled run of action 123 then 127 and gives a regrab back to local 43',()=>{
 const {w,cat,sprite,owners}=eatingFixture([39]),toy=owners.get(25),changes=[];
 cat.type=8;cat.holder=null;cat.events=[-1];cat.heard=[];owners.set(8,cat);cat.attachedType=0;
 cat.being.ballz={};sprite.trace=[];
 Object.assign(toy,{held:1,sprite:{fudgers:createOddballzScriptFudgers()},model:{drawOmitted:new Uint8Array(10)}});
 w.saveCatPaint=()=>changes.push('save');w.restoreCatPaint=()=>changes.push('restore');
 stepOddballzSucklingSelf(w,true,false,id=>changes.push(id),assert.fail);
 assert.deepEqual(sprite.trace.filter(row=>row[0]==='play').map(row=>row[1]),[...Array(59).fill(123),127]);
 assert.deepEqual(changes,['save',43]);assert.equal(cat.field94cd,1);
 stepOddballzSucklingSelf(w,false,true,assert.fail,assert.fail);
 assert.deepEqual(changes,['save',43,'restore']);assert.deepEqual(cat.events,[97]);assert.equal(cat.attachedType,0);
});

test('blind and training food globals publish their different entry states and use the offstage check only on a steady update',()=>{
 for(const state of [27,41]){
  const w=fixture(),{cat}=w,{sprite}=cat.being,log=[];
  const step=(enter,leave)=>stepOddballzGlobalFoodReaction(w,state,enter,leave,
   local=>log.push([local,sprite.quiet,cat.field94b5,cat.field94bb]),global=>log.push(global),()=>assert.fail('unexpected reset'));
  step(true,false);step(false,true);step(false,false);
  assert.deepEqual(log,state===27?[[81,1,6,0],7]:[[24,0,11,1],7]);
 }
});

function blindFixture(states,draws){
 const w=fixture(),{cat}=w,{sprite,body}=cat.being;
 const eyes=states.map((state,i)=>({type:i+12,sm:{state}}));
 sprite.targetSprite=0;
 sprite.library={actions:Array(714).fill({start:sprite.any,end:sprite.any,count:1,offset:0}),pool:[4,30000,0,30064]};
 body.endOfUpdate=()=>{};
 cat.sliders=createOddballzCatSliderBank(()=>0);
 w.random={next(){assert.ok(draws.length,'unexpected blind-state roll');return draws.shift();}};
 w.resolveSprite=id=>eyes[id-12];w.afterScript=()=>{};
 return {w,cat,sprite,eyes};
}

function eatingFixture(draws){
 const {w,cat,sprite}=blindFixture([],draws);
 const owners=new Map([1,3,4,24,25].map(id=>[id,{type:id,holder:null}]));
 Object.assign(cat,{gs:{state:3},sm:{state:54},field94ed:0,field94f1:0,field93e5:0,targetType:24});
 cat.sliders[7].value=100;sprite.reverseTrack=1;w.retail=true;w.resolveSprite=id=>owners.get(id);
 const next=[],step=(enter,leave)=>stepOddballzEating(w,enter,leave,id=>next.push(['local',id]),id=>next.push(['global',id]));
 return {w,cat,sprite,owners,step,next};
}

test('Lollipop eating raises the toy before approaching and reveals only balls two through eight on exit',async()=>{
 const {stepOddballzLollipopEating}=await import('../../web/oddballz/food-reaction-globals.js');
 for(const retail of [true,false]){
  const {w,cat,owners}=eatingFixture([]),toy=owners.get(25),events=[];
  w.retail=retail;cat.being.ballz={field14ea:0};cat.field94e1=9;
  toy.z=17;toy.model={drawOmitted:new Uint8Array(11).fill(1)};
  const step=(enter,leave)=>stepOddballzLollipopEating(w,enter,leave,id=>events.push(['local',id,toy.z,cat.field94e1]),id=>events.push(['global',id]));
  step(true,false);step(false,false);
  assert.deepEqual([cat.field94b5,cat.targetType,cat.field9737,cat.field9739,cat.field973b],[25,25,15,15,15]);
  assert.deepEqual(events,retail?[['local',45,5000,0]]:[['global',5]]);
  step(false,true);
  assert.deepEqual([toy.z,cat.being.ballz.field14ea],retail?[0,1]:[17,0]);
  assert.deepEqual([...toy.model.drawOmitted],retail?[1,1,0,0,0,0,0,0,0,1,1]:Array(11).fill(1));
 }
});

function locopopLickers(copies){
 const rooms=[eatingFixture([99,0,99]),eatingFixture([99])],units=rooms.map(({w})=>w);
 const toys=rooms.slice(0,copies?2:1).map(({owners})=>owners.get(25));
 for(const toy of toys){
  Object.assign(toy,{rect:{left:350,top:80,right:380,bottom:120},ballz:{balls:9,added:0},
   poseOf:()=>({bounds:{left:0,top:0},positions:new Int16Array(27)}),held:0,
   sprite:{fudgers:createOddballzScriptFudgers()},model:{drawOmitted:new Uint8Array(10)}});
 }
 return rooms.map(({w,cat,owners},index)=>{
  const toy=toys[copies?index:0],changes=[];
  w.units=units;w.saveCatPaint=()=>{};w.restoreCatPaint=()=>{};
  w.resolveSprite=type=>type===25?oddballzToyFor(cat,toys,units):owners.get(type);
  cat.type=8;cat.holder=null;cat.sm.state=45;cat.attachedType=0;cat.heard=[];cat.events=Array(10).fill(-1);
  owners.set(8,cat);
  Object.assign(cat.being,{ballz:{balls:66,added:0},poseOf:()=>({bounds:{left:0,top:0},positions:new Int16Array(198)})});
  oddballzMindToy(cat,toy);
  const enterLocal=id=>{changes.push(id);};
  const global=(enter,leave)=>stepOddballzLollipopEating(w,enter,leave,enterLocal,assert.fail);
  const lick=(local,enter,leave)=>{
   const step=local===43?stepOddballzSucklingUser:stepOddballzSucklingSelf;
   cat.sm.state=local;step(w,enter,leave,enterLocal,assert.fail);
  };
  return {w,cat,toy,changes,global,lick};
 });
}

test('Locopop approaches can share a target while one licker keeps the same copy through the handoff',()=>{
 const [first,second]=locopopLickers(false),{toy}=first;
 first.global(true,false);second.global(true,false);
 assert.deepEqual([first.changes.at(-1),second.changes.at(-1),toy.z],[45,45,5000]);
 first.lick(43,true,false);
 assert.equal(first.changes.at(-1),44);
 assert.equal(first.cat.lickingLocopop,toy);
 assert.ok(toy.model.drawOmitted.slice(2,9).every(value=>value===1));

 second.lick(43,true,false);
 assert.equal(second.changes.at(-1),45,'the contender can keep approaching the occupied copy');
 assert.equal(second.cat.lickingLocopop,undefined);
 attachOddballzCatTarget(second.w,25,66);
 assert.equal(second.cat.attachedType,0,'a paw cannot take the copy during a live lick');
 second.global(false,true);
 assert.deepEqual([toy.z,...toy.model.drawOmitted.slice(2,9)],[5000,1,1,1,1,1,1,1]);

 first.cat.sm.next=44;first.lick(43,false,true);
 assert.equal(first.cat.lickingLocopop,toy,'dropping the pop keeps the same feeding claim');
 // The player has picked it up again by the time self-suckling checks held.
 toy.held=1;first.lick(44,true,false);
 assert.equal(first.changes.at(-1),43);
 first.cat.sm.next=43;first.lick(44,false,true);
 assert.equal(first.cat.lickingLocopop,toy,'taking the pop back keeps that claim');

 toy.held=0;first.lick(43,true,false);
 first.global(false,true);first.cat.sm.next=21;first.lick(43,false,true);
 assert.equal(first.cat.lickingLocopop,null);
 assert.deepEqual([first.cat.attachRequest,toy.z,...toy.model.drawOmitted.slice(2,9)],[0,0,0,0,0,0,0,0,0]);
 second.global(true,false);second.lick(43,true,false);
 assert.equal(second.cat.lickingLocopop,toy,'the waiting creature can use the same copy after release');
});

test('two Locopop lickers keep separate physical copies when the preferred targets change',()=>{
 const [first,second]=locopopLickers(true);
 for(const unit of [first,second]){unit.global(true,false);unit.lick(43,true,false);}
 assert.ok(first.toy!==second.toy);
 assert.equal(first.cat.lickingLocopop,first.toy);
 assert.equal(second.cat.lickingLocopop,second.toy);
 oddballzMindToy(first.cat,second.toy);oddballzMindToy(second.cat,first.toy);
 assert.equal(first.w.resolveSprite(25),first.toy);
 assert.equal(second.w.resolveSprite(25),second.toy);
 first.global(false,true);first.cat.sm.next=21;first.lick(43,false,true);
 assert.deepEqual([first.toy.z,...first.toy.model.drawOmitted.slice(2,9)],[0,0,0,0,0,0,0,0]);
 assert.deepEqual([second.toy.z,...second.toy.model.drawOmitted.slice(2,9)],[5000,1,1,1,1,1,1,1]);
});

test('Lollipop begging notices a released toy before its animation completes',()=>{
 const {w,cat,sprite,owners}=eatingFixture([]),toy=owners.get(25),changes=[];
 cat.targetType=25;toy.held=0;toy.middle={x:100,y:50};cat.being.body.lookPoint=()=>toy.middle;
 const stack=sprite.levels[0];stack.words.set([7,8]);stack.top=2;
 stepOddballzBegForTube(w,true,false,assert.fail,id=>changes.push(id));
 assert.deepEqual(changes,[46]);assert.equal(sprite.updates,1);
});

test('released tube waits for the transition to finish, detaches, then publishes the bowl command for type 24',()=>{
 for(const type of [24,9]){
  const {w,cat,sprite,owners}=eatingFixture([]),target=owners.get(24),changes=[];
  Object.assign(cat,{attachedType:24,attachedBall:66,trackAttachment:1,targetType:type});
  target.field5f=1;
  const stack=sprite.levels[0];stack.words.set([7,8]);stack.top=2;
  const step=(enter,leave)=>stepOddballzReleasedTube(w,enter,leave,id=>changes.push([id,cat.attachedType,cat.field94ed]));
  step(true,false);step(false,true);
  assert.deepEqual([cat.attachedType,cat.field94ed,stack.pos,changes],[24,0,1,[]]);
  step(false,false);
  assert.deepEqual([cat.attachedType,target.field5f,target.field7e37],[0,0,1]);
  assert.deepEqual(changes,type===24?[[3,0,1]]:[]);
 }
 const {w,sprite}=eatingFixture([]);w.retail=false;
 const changes=[];stepOddballzReleasedTube(w,true,false,id=>changes.push(id));
 assert.deepEqual([changes,sprite.updates],[[5],0]);
});

test('begging for Slime chooses its retail action then returns to eating below the age threshold or idle at the threshold',()=>{
 for(const [energy,traits,fullness,draws,action,next] of [[14,false,17,[29,29],324,3],
  [15,false,18,[29,29],323,5],[80,true,18,[0,89,29],405,5],[80,true,18,[0,90,29],323,5]]){
  const {w,cat,sprite,owners}=eatingFixture(draws),tube=owners.get(24),states=[];
  tube.middle={x:80,y:60};cat.being.body.lookPoint=()=>tube.middle;cat.being.body.alignedFrame=()=>{};
  cat.sliders[1].value=energy;cat.sliders[4].value=fullness;
  if(traits){cat.sliders[0].value=49;cat.sliders[7].value=49;}
  const step=(enter,leave)=>stepOddballzBegForTube(w,enter,leave,id=>states.push(id));
  step(true,false);
  assert.deepEqual([sprite.history[0],cat.field93a3,sprite.lookSprite],[action,1,tube]);
  step(false,true);
  for(let i=0;i<3&&!states.length;i++)step(false,false);
  assert.deepEqual(states,[next]);assert.deepEqual(draws,[]);
 }
});

test('begging cue six chooses whether to look at the held tube before script completion',()=>{
 for(const [look,expected] of [[79,true],[80,false]]){
  const draws=[50,look],{w,cat,sprite,owners}=eatingFixture(draws),tube=owners.get(24);
  tube.held=1;tube.middle={x:0,y:0};cat.being.body.lookPoint=()=>tube.middle;
  const stack=sprite.levels[0];stack.words.set([OP.cueCode,6,7,8]);stack.top=4;
  stepOddballzBegForTube(w,true,false,()=>assert.fail());
  assert.equal(sprite.lookSprite,expected?tube:0);assert.deepEqual(draws,[]);
 }
});

test('hiding to eat plays action 462 once and resumes eating on completion',()=>{
 const {w,sprite}=eatingFixture([]),states=[];
 const step=(enter,leave)=>stepOddballzHideToEat(w,enter,leave,id=>states.push(id));
 step(true,false);assert.equal(sprite.history[0],462);assert.deepEqual(states,[]);
 step(false,true);step(false,false);assert.deepEqual(states,[3]);
});

test('a bite increases fullness, rewards favorite flavor and records the first crossing of 75 for a Grub or tube',()=>{
 for(const [type,initial,draws,expected,favorite] of [[9,70,[],77,true],[24,74,[19],76,false],[24,74,[20],74,false]]){
  const {w,cat,owners}=eatingFixture(draws);cat.targetType=type;cat.field9223=7;
  owners.set(type,{field7f71:favorite?7:11});cat.sliders[9].value=initial;cat.events=[-1];cat.heard=[];
  applyOddballzBite(w);
  assert.deepEqual([cat.sliders[4].value,cat.sliders[11].value,cat.sliders[9].value],[55,favorite?55:50,expected]);
  assert.deepEqual(cat.events,[expected>=75?173:-1]);assert.deepEqual(draws,[]);
 }
});

test('aligning to Slime goes through local 39 into local 41 and its first eating cue consumes five units',()=>{
 const draws=[99],{w,cat,sprite,owners}=eatingFixture(draws),tube=owners.get(24),log=[];
 Object.assign(tube,{middle:{x:100,y:80},field7e67:1,field7f71:11,field7f73:30});
 Object.assign(cat,{field94b5:24,field9225:3,field9223:7,events:[-1],heard:[]});
 cat.being.model={alignToFoodOffset:[13,30]};cat.baseSize={width:21,height:40};
 const body=cat.being.body;Object.assign(body,{lookPoint:()=>tube.middle,alignedFrame(){}});
 sprite.trace=[];owners.set(30,{showTip:id=>log.push(['tip',id])});w.brain={recordEvent:(id,flavor)=>log.push(['event',id,flavor])};
 // Script alignment can consume the first frame. Retain another before the bite cue.
 sprite.library.actions[400]={...sprite.library.actions[400],offset:4};
 sprite.library.pool.push(8,30000,11,12,OP.cueCode,5,13,30064);
 const bowl=enter=>stepOddballzEatFromBowl(w,enter,false,()=>assert.fail('unexpected global change'),()=>assert.fail());
 let state=39;
 const align=enter=>stepOddballzAlignToEat(w,enter,false,id=>{state=id;assert.equal(id,41);bowl(true);},()=>assert.fail());
 align(true);
 assert.deepEqual([cat.field93a9,cat.field93a5,cat.field93a7,tube.field7e67],[35,100,80,0]);
 const stack=sprite.levels[0],queued=Array.from(stack.words.slice(stack.pos,stack.top)).join(',');
 assert.ok(queued.includes([OP.alignBallToPtSetup,6,137,68].join(',')));
 for(let tick=0;state===39&&tick<12;tick++)align(false);
 assert.equal(state,41);assert.equal(sprite.history[0],400);
 for(let tick=0;!log.length&&tick<8;tick++)bowl(false);
 assert.deepEqual([tube.field7f73,tube.field7f75,cat.sliders[4].value,cat.events[0],cat.z],[25,1,55,53,5000]);
 assert.deepEqual(log,[['tip',0x2396],['event',53,11]]);assert.deepEqual(draws,[]);
 stepOddballzEatFromBowl(w,false,true);assert.equal(cat.z,0);
});

test('bowl entry rechecks a moved tube and rejects a poisonous flavor before taking any bite',()=>{
 for(const [moved,held,expected,draws] of [[1,0,3,[]],[0,1,3,[]],[0,0,5,[1,0,31]]]){
  const {w,cat,sprite,owners}=eatingFixture(draws),tube=owners.get(24),globals=[];
  Object.assign(tube,{field5b:1,held,field7e67:moved,field7f71:11,field7f73:50});
  Object.assign(cat,{field94b5:24,field9225:11,field9223:7});
  sprite.library.actions[1017]=sprite.library.actions[1];
  stepOddballzEatFromBowl(w,true,false,id=>globals.push(id),()=>32);
  assert.deepEqual([globals,tube.field7e67,tube.field7f73,sprite.updates],[[expected],0,50,0]);
  if(expected===5)assert.deepEqual(Array.from(sprite.history.slice(0,3)),[1017,401,224]);
  assert.deepEqual(draws,[]);
 }
});

function tubeFeeders(copies){
 const rooms=[eatingFixture([]),eatingFixture([])],units=rooms.map(({w})=>w);
 const tubes=rooms.slice(0,copies?2:1).map(({owners},i)=>Object.assign(owners.get(24),{
  middle:{x:100+i*90,y:80},field7e67:0,field7f71:11+i,field7f73:40+i*20,field7f75:0,shown:1,held:0
 }));
 return rooms.map(({w,cat,sprite,owners},i)=>{
  const tube=tubes[copies?i:0],events=[],globals=[],{body}=cat.being;
  Object.assign(cat,{field94b5:24,field9225:3,field9223:7,events:Array(10).fill(-1),heard:[],attachedType:0,feedingTube:null});
  Object.assign(body,{alignedFrame(){}});
  sprite.library.actions[400]={...sprite.library.actions[400],offset:4};
  sprite.library.pool.push(8,OP.startPos,11,12,OP.cueCode,5,13,OP.endPos);
  owners.set(30,{showTip(){}});
  w.units=units;w.random={next:()=>99};w.brain={recordEvent:(...event)=>events.push(event)};
  w.resolveSprite=type=>type===24?oddballzToyFor(cat,tubes,units):owners.get(type);
  oddballzMindToy(cat,tube);
  const bowl=(enter=false,leave=false)=>stepOddballzEatFromBowl(w,enter,leave,id=>globals.push(id),assert.fail);
  const bite=()=>{
   const before=tube.field7f73;
   for(let tick=0;tick<10&&tube.field7f73===before;tick++)bowl();
   assert.equal(tube.field7f73,before-5);
  };
  return {w,cat,sprite,body,tube,events,globals,bowl,bite};
 });
}

test('one creature takes recurring bites from a shared Liqui-Food tube until it releases the tube',()=>{
 const [first,second]=tubeFeeders(false),{tube}=first;
 first.bowl(true);second.bowl(true);
 assert.equal(first.cat.feedingTube,tube);
 assert.equal(second.cat.feedingTube,null);
 assert.deepEqual(second.globals,[3],'the other creature stays in food approach');
 first.bite();first.bite();
 assert.deepEqual([tube.field7f73,first.cat.sliders[4].value,second.cat.sliders[4].value],[30,60,50]);
 assert.deepEqual([first.events,second.events],[[[53,11]],[]]);

 first.bowl(false,true);
 assert.equal(first.cat.feedingTube,null);
 second.bowl(true);second.bite();
 assert.deepEqual([tube.field7f73,second.cat.sliders[4].value,second.events],[25,55,[[53,11]]]);
});

test('two creatures take recurring bites from their own Liqui-Food copies after a target change',()=>{
 const [first,second]=tubeFeeders(true);
 first.bowl(true);second.bowl(true);
 oddballzMindToy(first.cat,second.tube);oddballzMindToy(second.cat,first.tube);
 for(const eater of [first,second]){eater.bite();eater.bite();}
 assert.deepEqual([first.tube.field7f73,second.tube.field7f73],[30,50]);
 assert.deepEqual([first.events,second.events],[[[53,11]],[[53,12]]]);
 first.bowl(false,true);
 assert.deepEqual([first.cat.feedingTube===null,second.cat.feedingTube===second.tube],[true,true]);
 second.bite();assert.deepEqual([first.tube.field7f73,second.tube.field7f73],[30,45]);
});

test('both whole-tube swallow cues leave an occupied Liqui-Food copy with its feeder',()=>{
 const [eater,contender]=tubeFeeders(false),{tube}=eater,{w,cat,sprite,body,globals}=contender;
 eater.bowl(true);
 const global=id=>globals.push(id);
 stepOddballzEatingObject(w,true,false,assert.fail,global);
 stepOddballzEatingTarget(w,true,false,global);
 assert.deepEqual(globals.splice(0),[3,5]);
 // A bite cue already queued before another creature arrived also checks the live tube.
 pushOddballzScript(sprite,[OP.cueCode,0,31],body);
 stepOddballzEatingObject(w,false,false,assert.fail,global);
 sprite.cues=1;stepOddballzEatingTarget(w,false,false,global);
 assert.deepEqual(globals,[3,5]);
 assert.deepEqual([tube.field7f73,tube.field7f75,tube.shown,cat.attachedType],[40,0,1,0]);
 eater.bite();assert.equal(tube.field7f73,35);
});

test('eating a struck Slime tube enters local 24 unless shelved food wins the switch back to playing',()=>{
 for(const shelved of [false,true]){
  const draws=shelved?[99,2,39]:[99,2,99,99],{cat,sprite,owners,step,next}=eatingFixture(draws);
  if(shelved){owners.get(24).holder=owners.get(1);cat.sliders[2].value=40;}
  step(false,true);step(false,false);assert.deepEqual(next,[]);
  step(true,false);
  assert.deepEqual([cat.field9737,cat.field9739,cat.field973b,sprite.reverseTrack],[15,15,15,0]);
  assert.deepEqual(next,[shelved?['global',15]:['local',24]]);
  if(!shelved)assert.deepEqual([cat.field94b5,cat.field94b1],[24,0]);
  assert.deepEqual(draws,[]);
 }
});

test('eating preserves the pending command while fasting and distinguishes the immediate and approach Slime commands',()=>{
 for(const [fast,command,held,expected] of [[1,3,false,['global',5]],[0,3,false,['local',24]],
  [0,1,false,['local',41]],[0,1,true,['global',5]],[0,2,false,null]]){
  const draws=[99,0],{cat,sprite,owners,step,next}=eatingFixture(draws);
  cat.field93e5=fast;cat.field94ed=command;cat.targetType=9;
  if(held)owners.get(24).holder=owners.get(4);
  step(true,false);assert.deepEqual(next,expected?[expected]:[]);assert.deepEqual(draws,[]);
  assert.equal(cat.field94ed,fast?command:0);assert.equal(sprite.reverseTrack,fast?1:0);
  if(!fast&&command!==2)assert.deepEqual([cat.targetType,cat.field94b5],[24,24]);
 }
});

test('eating with no target selects an accessible Lollipop for a young Cat or the Slime tube for an older Cat',()=>{
 for(const [age,draws,expected] of [[20,[99,0,79,99,99],25],[50,[99,0,99,99,99],24]]){
  const {cat,step,next}=eatingFixture(draws);cat.targetType=0;cat.sliders[14].value=age;
  step(true,false);
  assert.deepEqual([cat.targetType,cat.field94b5,next],[expected,expected,[['local',24]]]);assert.deepEqual(draws,[]);
 }
});

test('eating checks the paired swat predicate and queues its emotion and action before testing fasting',()=>{
 const draws=[99,2,49],{cat,sprite,step,next}=eatingFixture(draws);
 cat.field94f1=4;cat.field93e5=1;
 // A preexisting emotion layer keeps its own pose when emotion 1 arrives.
 sprite.layers[0].words[0]=10;sprite.layers[0].top=1;
 step(true,false);
 assert.deepEqual([sprite.history[0],next],[224,[['global',5]]]);assert.deepEqual(draws,[]);
});

test('snubbing enters local 66, runs action 457 and turns head tracking away only when it leaves for local 24',()=>{
 const draws=[49],{w,cat,sprite,eyes}=blindFixture([2,2],draws);
 w.retail=true;cat.targetType=12;eyes[0].middle={x:80,y:30};
 cat.being.body.lookPoint=()=>({x:80,y:30});
 const log=[],goLocal=id=>log.push([id,sprite.reverseTrack]),goGlobal=()=>assert.fail('unexpected retail redirect');
 const global=(enter,leave)=>stepOddballzGlobalFoodReaction(w,10,enter,leave,goLocal,goGlobal);
 const local=(enter,leave)=>stepOddballzStartSnubbing(w,enter,leave,goLocal,goGlobal);
 global(true,false);local(true,false);
 assert.deepEqual([cat.field9739,sprite.lookSprite,sprite.history[0],sprite.updates],[15,eyes[0],457,0]);
 local(false,true);assert.equal(sprite.updates,0);
 local(false,false);assert.deepEqual(log,[[66,0]]);
 local(false,false);
 assert.deepEqual(log,[[66,0],[24,1]]);
 assert.deepEqual([cat.field93a5,cat.field93a7,cat.field94b5,cat.field94bb,cat.field94b1],[295,200,0,1,1]);
 assert.deepEqual(draws,[]);global(false,false);assert.equal(sprite.reverseTrack,1);
 global(false,true);assert.equal(sprite.reverseTrack,0);
});

test('favorite Grub local 53 greets a presented Grub and chooses both variations of action 925',()=>{
 for(const [value,frame,moving] of [[32,8,0],[33,20,1]]){
  const draws=[value],{w,cat,sprite}=blindFixture([],draws),states=[];
  const target={type:11,sm:{state:2},behavior:{state:1},middle:{x:75,y:40}};
  w.resolveSprite=type=>{assert.equal(type,11);return target;};
  cat.being.body.lookPoint=()=>target.middle;cat.targetType=11;cat.field94df=moving;
  sprite.library.actions[925]={start:sprite.any,end:sprite.any,count:2,offset:0};
  sprite.library.pool=[4,30000,8,30064,4,30000,20,30064];
  const step=(enter,leave)=>stepOddballzFavoriteGrub(w,enter,leave,id=>states.push(['local',id]),id=>states.push(['global',id]),
   owner=>{assert.equal(owner,cat);assert.deepEqual(draws,[]);return 33;});
  step(true,false);
  assert.deepEqual([sprite.history[0],cat.being.body.state[0],sprite.lookSprite],[925,frame,target]);
  step(false,true);assert.equal(sprite.updates,1);step(false,false);
  assert.deepEqual(states,[moving?['local',52]:['global',15]]);
 }
});

test('favorite Grub local 53 advances a hidden Grub without an entry action or random draw',()=>{
 const {w,cat,sprite}=blindFixture([],[]);cat.targetType=10;cat.field94df=0;
 w.resolveSprite=()=>({sm:{state:1},behavior:{state:1}});
 const globals=[];
 stepOddballzFavoriteGrub(w,true,false,()=>assert.fail(),id=>globals.push(id),()=>assert.fail());
 assert.deepEqual([sprite.history[0],sprite.lookSprite,sprite.updates,globals],[0,0,1,[15]]);
});

test('blind local 81 reads both eyes for its entry action and repeats the blind action while both are out',()=>{
 for(const [eyes,action] of [[[2,2],712],[[1,2],713],[[2,1],713]]){
  const draws=[29],{w,sprite}=blindFixture(eyes,draws);
  stepOddballzBlind(w,true,false,()=>assert.fail('entry action is still running'));
  assert.equal(sprite.history[0],action);assert.deepEqual(draws,[]);
 }
 const {w,sprite}=blindFixture([2,2],[30]);
 stepOddballzBlind(w,true,false,()=>assert.fail('both eyes are out'));
 assert.equal(sprite.history[0],712);assert.equal(sprite.history[1],0);
});

test('blind local 81 uses script cue zero and publishes the selected eye before deciding global 1 or 16',()=>{
 for(const [states,value,draws,expected,target] of [
  [[2,1],49,[],16,12],[[1,2],50,[74],1,13],[[1,1],50,[75],16,13]
 ]){
  const {w,cat,sprite,eyes}=blindFixture(states,draws),log=[];
  cat.sliders[3].setValue(value);
  const stack=sprite.levels[0],cue=30000+ODDBALLZ_VERBS.findIndex(v=>v.name==='cueCode1');
  stack.words.set([cue,0,4]);stack.top=3;
  stepOddballzBlind(w,false,true,()=>assert.fail('unexpected exit work'));
  assert.equal(stack.pos,0);
  stepOddballzBlind(w,false,false,g=>log.push([g,cat.targetType,cat.field94b5,sprite.lookSprite]));
  assert.deepEqual(log,[[expected,target,target,eyes[target-12]]]);assert.deepEqual(draws,[]);
 }
});
