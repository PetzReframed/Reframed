import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync,readFileSync} from 'node:fs';
import {createOddballzCat,enterOddballzMagnetContact,setOddballzGlobal,stepOddballzMagnetReaction} from '../../web/oddballz/states.js';
import {createOddballzSprite,moveOddballzSprite,setOddballzSpriteRect,updateOddballzSprite} from '../../web/oddballz/egg.js';
import {pointOddballzPhysicalToy} from '../../web/oddballz/grub-jar.js';
import {createOddballzPointer,createOddballzShell,sampleOddballzShell} from '../../web/oddballz/input.js';
import {createOddballzUnitLookup} from '../../web/oddballz/units.js';
import {createOddballzCatSliderBank} from '../../web/oddballz/cat-sliders.js';
import {createOddballzScriptSprite,playOddballzAction,pushOddballzScript,stepOddballzScript,ODDBALLZ_OPCODES as OP} from '../../web/oddballz/script.js';
import {createOddballzScriptFudgers} from '../../web/oddballz/fudger.js';
import {stepOddballzGlobalPlaying} from '../../web/oddballz/playing.js';
import {stepOddballzTripAndSkid} from '../../web/oddballz/locomotion.js';
import {emptyOddballzLnzModel,readOddballzLnzModel} from '../../web/oddballz/lnz.js';
import {reconstructOddballzAgeModel} from '../../web/oddballz/model.js';
import {createOddballzLightSwitch} from '../../web/oddballz/physical-owner.js';
import {createOddballzShelfSound} from '../../web/oddballz/shelf-sound.js';
import {stepOddballzSwallowedMagnetLocal} from '../../web/oddballz/magnet-reaction.js';
import {pcmWave} from './oddballz-local-files-fixture.mjs';

function fixture(type,draws){
 const cat=createOddballzCat(),owners=new Map([1,3,4,type].map(id=>[id,createOddballzSprite(id)]));
 const sprite=createOddballzScriptSprite({next:()=>99});
 sprite.fudgers=createOddballzScriptFudgers();
 const row={start:sprite.any,end:sprite.any,count:1,offset:0};
 sprite.library={actions:Array(900).fill(row),pool:[4,30000,0,30064]};
 cat.gs.state=15;cat.targetType=type;cat.sliders=createOddballzCatSliderBank(()=>0);
 cat.being={sprite,model:{extraSounds:0},body:{state:new Int16Array(0x5cc),ballCount:67,defaultGlue:0}};
 const transitions=[],lookups=[],w={cat,retail:true,
  resolveSprite(id){lookups.push(id);return owners.get(id);},
  random:{next(){assert.ok(draws.length,'unexpected playing RNG');return draws.shift();}}};
 const step=(enter,leave)=>stepOddballzGlobalPlaying(w,enter,leave,id=>transitions.push(['local',id]),id=>transitions.push(['global',id]));
 return {cat,sprite,owners,step,transitions,lookups,w};
}

function magnetReactionFixture(draws){
 const f=fixture(18,draws),{w,cat,sprite}=f,{body}=cat.being,calls=[];
 sprite.library.actions[959]={...sprite.library.actions[0],glue:0};
 sprite.library.pool=[5,30000,17,18,30064];
 Object.assign(body,{endOfUpdate(){},alignedFrame(){}});
 cat.sound={requestDefaults:{field3a:0,field3c:0,field40:100,field44:100},
  admit:r=>calls.push(['play',r.id]),clear:()=>calls.push(['clear']),stop:()=>calls.push(['stop']),
  enqueueIndexed:r=>calls.push(['queue',r.id])};
 cat.sliders[10].setValue(0);w.afterScript=()=>{};
 return {...f,calls,body};
}

test('MakeAMess and EatEverything walking contacts choose pickup, eating alignment, or reject a held target',async()=>{
 const {stepOddballzLocomotion}=await import('../../web/oddballz/locomotion.js');
 for(const [state,held,stored,expected] of [[31,0,false,['local',70]],[31,0,true,['global',5]],[32,0,false,['local',39]],[32,1,false,['global',5]]]){
  const {cat,sprite,owners,w}=fixture(17,[99,99]),toy=owners.get(17),body=cat.being.body;
  Object.assign(cat,{baseSize:{width:20,height:16},field94b5:17,field94a1:0,field94b9:1,field93e7:25});
  cat.gs.state=state;cat.middle={x:100,y:100};cat.rect={left:90,top:92,right:110,bottom:108};
  toy.held=held;toy.holder=stored?owners.get(1):null;toy.middle={...cat.middle};toy.rect={...cat.rect};
  owners.set(8,cat);w.stage={width:320,height:200};w.afterScript=()=>{};
  Object.assign(body,{endOfUpdate(){},lookPoint:()=>cat.middle,aimAtTarget(){},targetRectangle:()=>cat.rect,resolveSprite:id=>w.resolveSprite(id)});
  pushOddballzScript(sprite,[OP.targetSprite,17,20,16,4],body);
  const choices=[];
  stepOddballzLocomotion(w,0,0,id=>choices.push(['local',id]),id=>choices.push(['global',id]));
  assert.deepEqual(choices,[expected]);assert.equal(cat.field93e7,26);
 }
});

for(const [breed,toyName,pickup,code,type,expectedRow] of [
 ['Skorch','Locopop','floor','PF',25,'90,25,209,100,100,198,20,100,200,20,100'],
 ['Dynaroo','Atomic Ball','shelf','DI',19,'99,80,200,50,100,-1,25,100,-1,25,100'],
 ['Zott','Gravitron','shelf','AN',18,'77,80,195,50,100,200,50,100,198,50,100'],
]){
const rdb=new URL('../../resources/oddballz/eggs/'+breed.toUpperCase()+'/odx/text/'+code+'.rdb',import.meta.url);
test(breed+' can finish greeting the '+toyName+' after its authored '+pickup+'-pickup response 200',
 {skip:!existsSync(rdb)&&'Original '+breed+' response table unavailable'},async()=>{
 const rows=readFileSync(rdb,'latin1').split(/\r?\n/).map(line=>line.trim().split(/\s+/).map(Number));
 assert.ok(rows.some(row=>row.join(',')===expectedRow));
 const {stepOddballzLocomotion}=await import('../../web/oddballz/locomotion.js');
 const {stepOddballzFavoriteGrub}=await import('../../web/oddballz/food-reaction-globals.js');
 // Response 200 has set GS14 and its source to the toy. Complete the
 // second walking contact with the actual source still held by the hand.
 const {w,cat,owners,sprite}=fixture(type,[99,99]),body=cat.being.body,toy=owners.get(type);
 cat.gs.state=14;cat.baseSize={width:20,height:16};cat.middle={x:100,y:100};
 cat.rect={left:90,top:92,right:110,bottom:108};cat.field94b5=type;cat.field94b9=1;cat.field94df=1;
 toy.held=1;toy.middle={...cat.middle};toy.rect={...cat.rect};owners.set(8,cat);
 w.stage={width:320,height:200};w.afterScript=()=>{};
 Object.assign(body,{endOfUpdate(){},alignedFrame(){},lookPoint:()=>cat.middle,aimAtTarget(){},targetRectangle:()=>cat.rect,resolveSprite:w.resolveSprite});
 pushOddballzScript(sprite,[OP.targetSprite,type,20,16,3],body);
 const locals=[],globals=[];
 stepOddballzLocomotion(w,0,0,id=>locals.push(id),assert.fail);
 assert.deepEqual([locals,cat.field94df],[[53],0]);
 sprite.library.actions[925]={start:sprite.any,end:sprite.any,count:2,offset:0};
 sprite.library.pool=[4,OP.startPos,8,OP.endPos,4,OP.startPos,20,OP.endPos];
 stepOddballzFavoriteGrub(w,1,0,assert.fail,id=>globals.push(id),()=>33);
 assert.equal(sprite.history[0],925);assert.equal(sprite.lookSprite,toy);
 for(let i=0;i<4&&!globals.length;i++)stepOddballzFavoriteGrub(w,0,0,assert.fail,id=>globals.push(id),()=>33);
 assert.deepEqual([globals,toy.held],[[15],1]);
});
}

for(const [type,name] of [[9,'first Grub'],[10,'second Grub'],[11,'third Grub'],[17,'Seismo Ball'],[22,'Fire'],[23,'Flavorizer'],[24,'Slime Tube'],[25,'Lollipop']])
test('reaching a Utility waypoint with the '+name+' in the mouth returns carrying to local nine',async()=>{
 const {stepOddballzLocomotion}=await import('../../web/oddballz/locomotion.js');
 const {cat,sprite,owners,w}=fixture(type,[99]),body=cat.being.body;
 Object.assign(cat,{targetType:type,attachedType:type,attachedBall:7,trackAttachment:1,baseSize:{width:20,height:16},field94b5:6,field94a1:0,field94b9:1,field93e7:1});
 cat.gs.state=2;cat.middle={x:100,y:100};cat.rect={left:90,top:92,right:110,bottom:108};
 const utility=createOddballzSprite(6);utility.middle={...cat.middle};utility.rect={...cat.rect};
 owners.set(6,utility);owners.set(8,cat);w.stage={width:320,height:200};w.afterScript=()=>{};
 Object.assign(body,{endOfUpdate(){},lookPoint:()=>cat.middle,aimAtTarget(){},targetRectangle:()=>utility.rect,resolveSprite:id=>w.resolveSprite(id)});
 pushOddballzScript(sprite,[OP.targetSprite,6,20,16,4],body);
 const changes=[];stepOddballzLocomotion(w,0,0,id=>changes.push(id),assert.fail);
 assert.deepEqual(changes,[9]);assert.deepEqual([cat.attachedType,cat.attachedBall,cat.trackAttachment],[type,7,1]);
});

test('Gathering walks from the decision to pickup and from pickup to the meeting point, reconsidering a newly shelved toy',async()=>{
 const {stepOddballzLocomotion}=await import('../../web/oddballz/locomotion.js');
 for(const [target,origin,stored,expected,goal=24] of [[17,69,false,70],[0,70,false,71],[17,69,true,69],[16,0,false,70,42],[9,70,false,71,42]]){
  const type=target||6,{cat,sprite,owners,w}=fixture(type,[99]),owner=owners.get(type),body=cat.being.body;
  Object.assign(cat,{targetType:target,baseSize:{width:20,height:16},field94f9:origin,field94b5:type,field94a1:0,field94b9:1,field93e7:59});
  cat.gs.state=goal;cat.middle={x:100,y:100};cat.rect={left:90,top:92,right:110,bottom:108};
  owner.holder=stored?owners.get(1):null;owner.middle={...cat.middle};owner.rect={...cat.rect};
  owners.set(8,cat);w.stage={width:320,height:200};w.afterScript=()=>{};
  Object.assign(body,{endOfUpdate(){},lookPoint:()=>cat.middle,aimAtTarget(){},targetRectangle:()=>cat.rect,resolveSprite:id=>w.resolveSprite(id)});
  body.state[9]=128;
  pushOddballzScript(sprite,[OP.targetSprite,type,20,16,4],body);
  const choices=[];stepOddballzLocomotion(w,0,0,id=>choices.push(id),assert.fail);
  assert.deepEqual(choices,[expected]);assert.equal(cat.field93e7,60);
 }
});

function swallowedLocalFixture(state,draws=[]){
 const f=magnetReactionFixture(draws),{cat,body,w,owners}=f;
 for(const type of [6,16,17,20,21,24,25])owners.set(type,createOddballzSprite(type));
 cat.sm.state=state;w.stage={width:320,height:240};
 cat.being.state=body.state;body.state[0x15]=256;
 cat.being.model.sizeDiffs=[0,0,0];cat.being.ballz={balls:3,added:0,sizes:[0,0,20]};
 const positions=new Int16Array(9);
 cat.being.poseOf=()=>({positions,bounds:{left:0,top:0}});
 const step=(enter=0)=>stepOddballzSwallowedMagnetLocal(w,state,enter,0,
  next=>f.transitions.push(['local',next]),next=>f.transitions.push(['global',next]));
 return {...f,step};
}

test('swallowed Gravitron chase selects Slime Food and increments its counter after re-entering global 33',()=>{
 const {w,cat,sprite,step,transitions}=swallowedLocalFixture(87);
 cat.field94f7=0;step(1);
 assert.deepEqual([cat.targetType,cat.field94b5,cat.field94f9,transitions],[24,24,87,[['local',24]]]);
 cat.field94f7=3;cat.sliders[1].value=0;
 stepOddballzSwallowedMagnetLocal(w,87,0,0,assert.fail,id=>{assert.equal(id,33);cat.field94f7=0;});
 assert.equal(cat.field94f7,1);assert.equal(sprite.fudgers[6].target,20);
});

test('swallowed Gravitron sweep reads the next saved POINT and draws Y then X for the final walk',()=>{
 const draws=[50,100],{cat,step,owners,transitions}=swallowedLocalFixture(88,draws);
 for(const type of [16,17,20,21,25])owners.get(type).holder=owners.get(1);
 cat.field94f7=0;cat.field963d=1;Object.assign(cat.magneticToyPoints[1],{x:29,y:37});
 step(1);
 assert.deepEqual([owners.get(6).middle,cat.field94b5,cat.field94f9,cat.field94f7],[{x:29,y:37},6,88,1]);
 step();
 assert.deepEqual([owners.get(6).middle,cat.field94f7,draws],[{x:210,y:220},2,[]]);
 step();assert.deepEqual(transitions,[['local',24],['local',24],['global',33]]);
});

test('swallowed Gravitron grooming selects among nearby toys and applies the cue-directed velocity',()=>{
 const draws=[1],{cat,step,sprite,owners}=swallowedLocalFixture(89,draws);
 for(const type of [20,21,25])owners.get(type).holder=owners.get(3);
 owners.get(17).middle={x:0,y:9};cat.field963b=2;cat.sliders[5].value=40;
 sprite.library.pool=[7,OP.startPos,OP.cueCode,3,0,1,OP.endPos];
 step(1);
 assert.deepEqual([cat.field9725,cat.field963b,cat.field9727,cat.field9723,sprite.history[0],draws],[4,2,17,1,542,[]]);
 owners.get(17).fraction.x=.25;
 step();
 assert.equal(sprite.cues&8,8);
 assert.deepEqual([owners.get(17).speed,owners.get(17).angle,owners.get(17).fraction.x],[50,Math.PI/2,.25]);
});

test('swallowed Gravitron ejection releases the same magnet from ball seven and resumes idle',()=>{
 const {cat,step,body,sprite,owners,transitions}=swallowedLocalFixture(90),magnet=owners.get(18);
 sprite.library.pool=[7,OP.startPos,OP.cueCode,3,0,1,OP.endPos];
 magnet.holder=cat;magnet.shown=0;
 body.predictionPoint=ball=>{assert.equal(ball,7);return {x:47,y:83};};
 step(1);
 assert.deepEqual([sprite.history[0],magnet.holder,magnet.shown,magnet.middle],[574,null,1,{x:47,y:83}]);
 assert.equal(magnet.speed,40);assert.equal(magnet.angle,Math.PI/2);
 for(let i=0;i<5&&!transitions.length;i++)step();
 assert.deepEqual(transitions,[['global',5]]);
});

test('spitting out a swallowed Gravitron leaves the Gravitron in the player’s hand alone',()=>{
 const {w,cat,step,body,sprite,owners}=swallowedLocalFixture(90),swallowed=owners.get(18);
 const offered=createOddballzSprite(18),pointer=createOddballzPointer();
 const room={copiedToys:1,toys:new Map([[18,[swallowed,offered]]]),resolveSprite:w.resolveSprite};
 const {stage}=w;
 w.resolveSprite=createOddballzUnitLookup(room,w);
 w.shelf=owners.get(1);w.shell=createOddballzShell(stage);
 Object.assign(cat.middle,{x:100,y:100});
 moveOddballzSprite(swallowed,280,180,stage);swallowed.holder=cat;swallowed.shown=0;
 setOddballzSpriteRect(offered,{left:189,top:89,right:211,bottom:111},stage);
 offered.holder=w.shelf;offered.shown=0;
 const input=()=>{
  sampleOddballzShell(w.shell,pointer);pointOddballzPhysicalToy(offered,w);
  updateOddballzSprite(offered,w.shell,stage,w.random);
 };
 pointer.moveTo(200,100);input();pointer.leftDown();input();
 pointer.moveTo(120,100);input();
 assert.deepEqual([w.held,offered.held,offered.middle,w.resolveSprite(18)===swallowed],[1,1,{x:120,y:100},true]);

 sprite.library.pool=[7,OP.startPos,OP.cueCode,3,0,1,OP.endPos];
 body.predictionPoint=ball=>{assert.equal(ball,7);return {x:47,y:83};};
 step(1);
 assert.deepEqual([swallowed.holder,swallowed.shown,swallowed.middle,swallowed.speed],
  [null,1,{x:47,y:83},40]);
 assert.deepEqual([w.held,offered.held,offered.holder,offered.middle,offered.speed],
  [1,1,null,{x:120,y:100},0]);
 pointer.moveTo(135,103);pointer.leftUp();input();
 assert.deepEqual([w.held,offered.held,offered.holder],[0,0,null]);
 assert.ok(offered.speed>0,'the held toy moves when the player lets it go');
});

test('Magnet contact enters local 96, plays its two cues and aligns tilt and roll after the first script sample',()=>{
 const draws=[128,2,100,0],{w,cat,sprite,body,calls}=magnetReactionFixture(draws);
 cat.fraction.y=.3;
 w.afterScript=()=>{body.state[10]=7;body.state[11]=-11;sprite.swing=cat;};
 enterOddballzMagnetContact(w);
 assert.deepEqual([cat.sm.state,cat.friction,cat.speed,cat.angle,cat.fraction.x,cat.fraction.y],[96,1,50,-.1,0,.3]);
 assert.deepEqual([calls,sprite.history[0],sprite.swing,draws],[[['play',97],['play',296]],959,0,[]]);
 assert.deepEqual([sprite.fudgers[1].min,sprite.fudgers[1].max],[-128,128]);
 for(const bank of [2,1])assert.deepEqual([sprite.fudgers[bank].mode,sprite.fudgers[bank].alignmentFrames],[3,5]);
});
test('Magnet contact repeats the authored action with queued audio, then restores friction and enters idle at ten repeats',()=>{
 for(const [count,next] of [[9,[]],[10,[5]]]){
  const draws=[100,1,89],{w,cat,sprite,calls}=magnetReactionFixture(draws),globals=[];
  Object.assign(cat,{field93e7:count,field94e5:.35,angle:3,friction:1});
  stepOddballzMagnetReaction(w,0,0,id=>globals.push(id));
  assert.deepEqual([cat.field94e5,sprite.fudgers[1].value,globals,draws],[.39269908169872375,117,next,[]]);
  if(!next.length)assert.deepEqual([cat.field93e7,sprite.history[0],calls],[10,959,[['clear'],['queue',296]]]);
  else assert.deepEqual([cat.friction,calls],[.85,[['stop'],['clear']]]);
  stepOddballzMagnetReaction(w,0,1,assert.fail);
  assert.deepEqual([sprite.fudgers[1].min,sprite.fudgers[1].max],[-70,70]);
 }
});

test('look at objects builds the ordered retail list, tracks the first duplicate and advances the script on entry',async()=>{
 const {stepOddballzLookAtObjects}=await import('../../web/oddballz/look-objects.js');
 const draws=[...Array(5).fill(99),0,...Array(12).fill(99),99,17,69,12,99];
 const {w,cat,sprite,owners}=fixture(9,draws);
 for(const type of [16,17,19,20,24,25])owners.set(type,createOddballzSprite(type));
 owners.get(16).speed=1;owners.get(19).speed=1;owners.get(19).holder=owners.get(1);
 owners.get(24).speed=-1;owners.get(25).speed=1;owners.get(25).holder=owners.get(3);
 const retained=cat.lookObjects=new Int16Array(100).fill(32);
 const body=cat.being.body;Object.assign(body,{endOfUpdate(){},alignedFrame(){},lookPoint:()=>({x:0,y:0})});
 let updates=0;w.afterScript=()=>updates++;sprite.current=0x77;
 const global=id=>assert.fail('unexpected look-at-objects global '+id);
 stepOddballzLookAtObjects(w,1,0,global);
 assert.equal(cat.lookObjects,retained);assert.deepEqual([...retained.subarray(0,5)],[20,20,16,24,5]);
 assert.ok(retained.subarray(5).every(id=>id===0));
 assert.deepEqual([cat.field93f9,cat.field93e7,cat.field93e9,sprite.fudgers[5].target],[0,1,26,2]);
 assert.equal(sprite.lookSprite,owners.get(20));assert.deepEqual([updates,sprite.history[0],draws],[2,12,[]]);
 draws.push(99);stepOddballzLookAtObjects(w,0,0,global);
 assert.deepEqual([cat.field93e7,cat.field93e9,draws],[1,25,[]]);
 stepOddballzLookAtObjects(w,0,1,global);assert.equal(cat.field93e9,25);
});

test('look at objects can prefer the authored favorite or evaluate all five predicates for the previous target',async()=>{
 const {stepOddballzLookAtObjects}=await import('../../web/oddballz/look-objects.js');
 for(const [type,decs,next] of [[5,[99,9],15],[9,[99,10,19,...Array(14).fill(99)],42],
  [26,[99,10,19,...Array(14).fill(99),39],36],[25,[99,10,19,...Array(14).fill(99),25,25],4]]){
  const draws=decs.slice(),{w,cat}=fixture(type,draws),globals=[];
  cat.field93e7=1;cat.field93e9=0;cat.field9221=22;cat.lookObjects=Int16Array.of(type,0);
  for(const slider of cat.sliders)slider.value=0;cat.sliders[7].value=100;
  stepOddballzLookAtObjects(w,0,0,id=>globals.push(id));
  assert.deepEqual([globals,cat.targetType,draws],[[next],decs.length===2?22:type,[]]);
 }
});

test('lazy watch after Grub release uses the selected action and steps it on the same tick',async()=>{
 const {stepOddballzGlobalLazy,stepOddballzLazyWatch}=await import('../../web/oddballz/resting.js');
 for(const [mode,action] of [[1,147],[2,12],[3,16],[4,565],[5,140]]){
  const draws=[10],{cat,sprite,w,owners}=fixture(9,draws),changes=[];
  let ticks=0;w.afterScript=()=>ticks++;
  const body=cat.being.body;Object.assign(body,{endOfUpdate(){},alignedFrame(){},lookPoint:()=>cat.middle});
  cat.field94c7=mode;cat.sliders[14].value=1;cat.ageTicks=27;
  stepOddballzGlobalLazy(w,1,0,id=>changes.push(id));
  assert.deepEqual([cat.field9737,changes],[15,[32]]);
  stepOddballzLazyWatch(w,1,0,()=>assert.fail('unexpected lazy exit'));
  assert.deepEqual([ticks,sprite.history[0],sprite.lookSprite,draws],[2,action,owners.get(9),[]]);
  stepOddballzLazyWatch(w,0,1);
  assert.equal(sprite.lookSprite,0);
 }
});

test('lazy watch keeps the newborn hand target and checks age ticks before its completion roll',async()=>{
 const {stepOddballzLazyWatch}=await import('../../web/oddballz/resting.js');
 for(const [age,ticks,draw,looks] of [[1,27,9,0],[1,28,9,1],[2,0,9,1],[1,27,10,1]]){
  const {cat,w,lookups}=fixture(5,[draw]),changes=[];
  cat.sliders[14].value=age;cat.ageTicks=ticks;cat.field94c7=0;
  Object.assign(cat.being.body,{endOfUpdate(){},alignedFrame(){},lookPoint:()=>cat.middle});
  w.afterScript=()=>{};
  stepOddballzLazyWatch(w,1,0,id=>changes.push(id));
  assert.deepEqual(changes,[5]);assert.deepEqual(lookups,Array(looks).fill(5));
 }
});

test('fear checks the signed inherited JumpToCeiling word before playing its ordinary entry emotion',async()=>{
 const {stepOddballzFear}=await import('../../web/oddballz/fear.js');
 const parse=(s,m)=>readOddballzLnzModel(new TextEncoder().encode(s+'\0'),m);
 const master=emptyOddballzLnzModel();assert.equal(master.jumpToCeiling,0);
 parse('[JumpToCeiling]\n65535',master);parse('[JumpToCeiling]\nbad',master);
 const little=parse('[JumpToCeiling]\n0'),active=emptyOddballzLnzModel();
 reconstructOddballzAgeModel(active,master,little,0,{next:()=>0});assert.equal(active.jumpToCeiling,-1);
 const draws=[24],{cat,sprite,w}=fixture(9,draws);cat.sliders[7].value=50;cat.being.model=active;
 pushOddballzScript(sprite,[OP.actionDone],cat.being.body);
 const states=[];stepOddballzFear(w,1,0,next=>states.push(next));
 assert.deepEqual(states,[60]);assert.deepEqual(draws,[]);assert.equal(sprite.layers[0].top,0);
});

test('fear keeps both early rolls on a Grub and tests strictly positive Shelf overlap before fleeing',async()=>{
 const {stepOddballzFear}=await import('../../web/oddballz/fear.js');
 for(const [left,next] of [[99,56],[100,24]]){
  const draws=[0,0,49],{cat,sprite,w,owners}=fixture(9,draws),states=[];
  cat.being.model.jumpToCeiling=0;cat.sliders[7].value=50;
  Object.assign(cat.rect,{left:0,top:0,right:100,bottom:100});
  Object.assign(owners.get(1).rect,{left,top:0,right:150,bottom:50});
  // A busy emotion layer declines +414(15) in this local.
  sprite.layers[0].words[0]=10;sprite.layers[0].top=1;
  pushOddballzScript(sprite,[OP.actionDone],cat.being.body);
  stepOddballzFear(w,1,0,id=>states.push(id));
  assert.deepEqual(states,[next]);assert.deepEqual(draws,[]);
  if(next===24)assert.deepEqual([cat.targetType,cat.field94b5,cat.field94bb,cat.z],[1,1,1,-20000]);
  else assert.equal(cat.targetType,9);
  cat.field94f5=2;stepOddballzFear(w,0,0);assert.equal(cat.field94f5,2);
  stepOddballzFear(w,0,1);assert.equal(cat.field94f5,0);
 }
});

test('fleeing local 56 selects the corner opposite the Grub when its action completes',async()=>{
 const {stepOddballzStartFleeing}=await import('../../web/oddballz/fear.js');
 const draws=[49],{cat,sprite,w,owners}=fixture(9,draws),states=[];
 w.stage={width:400,height:300};w.afterScript=()=>{};
 Object.assign(cat.being.body,{endOfUpdate(){},alignedFrame(){}});cat.baseSize={width:21,height:17};
 Object.assign(owners.get(9).middle,{x:80,y:200});
 stepOddballzStartFleeing(w,0,0,id=>states.push(id));
 assert.deepEqual([cat.field93a5,cat.field93a7,cat.field94bf,cat.field929f],[390,16,2,0]);
 assert.deepEqual([cat.targetType,cat.field94b5,cat.field94b1,cat.field94bb,states],[9,0,1,1,[24]]);
 assert.deepEqual(draws,[]);stepOddballzStartFleeing(w,0,1);
 assert.equal(sprite.lookSprite,0);
});

test('fear walking rechecks the Grub distance and confirms both corner and Shelf arrivals without a timeout',async()=>{
 const {stepOddballzLocomotion}=await import('../../web/oddballz/locomotion.js');
 for(const [target,distance,expected] of [[9,41,56],[9,42,57],[1,0,58]]){
  const draws=expected===56?[99]:[99,99],{cat,sprite,w,owners}=fixture(target,draws),states=[];
  cat.gs.state=17;cat.baseSize={width:21,height:15};cat.field94b1=target===1?0:1;
  cat.field94b5=target===1?1:6;cat.field94f5=0;cat.field93e7=25;cat.field94b9=0;
  Object.assign(cat.middle,{x:100,y:100});Object.assign(cat.rect,{left:90,top:90,right:110,bottom:110});
  owners.set(8,cat);owners.set(6,createOddballzSprite(6));
  Object.assign(owners.get(cat.field94b5).middle,cat.middle);Object.assign(owners.get(cat.field94b5).rect,cat.rect);
  if(target===9)owners.get(9).middle.x=100+distance;
  if(target===9)owners.get(9).middle.y=100;
  w.stage={width:320,height:200};w.afterScript=()=>{};
  const body=cat.being.body;body.state[9]=128;
  Object.assign(body,{endOfUpdate(){},lookPoint:()=>cat.middle,aimAtTarget(){},targetRectangle:()=>cat.rect,resolveSprite:id=>w.resolveSprite(id)});
  pushOddballzScript(sprite,[OP.targetSprite,cat.field94b5,42,30,target===1?4:5],body);
  stepOddballzLocomotion(w,0,0,id=>states.push(id));
  if(expected!==56){assert.equal(cat.field94b9,1);stepOddballzLocomotion(w,0,0,id=>states.push(id));}
  assert.deepEqual(states,[expected]);assert.equal(cat.field93e7,expected===56?26:27);assert.deepEqual(draws,[]);
 }
});

test('cornered local 57 interrupts an unfinished frame only within two widths, while local 58 restores depth outside the Shelf',async()=>{
 const {stepOddballzCornered,stepOddballzBehindShelf}=await import('../../web/oddballz/fear.js');
 const {cat,w,sprite,owners}=fixture(9,[]),states=[];
 cat.baseSize={width:20,height:16};cat.middle={x:60,y:60};cat.field93e7=0;
 const grub=owners.get(9);grub.middle={x:100,y:60};
 w.afterScript=()=>{};Object.assign(cat.being.body,{endOfUpdate(){},alignedFrame(){}});
 pushOddballzScript(sprite,[1,2,3,4],cat.being.body);
 stepOddballzCornered(w,0,0,id=>states.push(id));assert.deepEqual(states,[]);
 grub.middle.x=99;stepOddballzCornered(w,0,0,id=>states.push(id));assert.deepEqual(states,[56]);
 Object.assign(owners.get(1).rect,{left:50,top:50,right:100,bottom:100});
 Object.assign(cat.rect,{left:40,top:40,right:60,bottom:60});cat.z=-20000;
 pushOddballzScript(sprite,[1,2,3,4],cat.being.body);
 stepOddballzBehindShelf(w,0,0,()=>assert.fail('unfinished Shelf action'));assert.equal(cat.z,-20000);
 cat.rect.right=50;stepOddballzBehindShelf(w,0,0,()=>assert.fail('unfinished Shelf action'));assert.equal(cat.z,0);
});

test('fear walking across the stage changes edges on a roll of 25 and retains the published y coordinate',async()=>{
 const {finishOddballzFearWalk,stepOddballzCrossStage}=await import('../../web/oddballz/fear.js');
 for(const [before,x,yaw] of [[1,520,-64],[2,-200,64]]){
  const draws=[25],{w,cat}=fixture(16,draws),states=[];
  cat.middle={x:110,y:77};cat.field94f5=1;cat.field94b7=before;w.stage={width:320,height:200};
  finishOddballzFearWalk(w,id=>states.push(id));
  stepOddballzCrossStage(w,1,0,id=>states.push(id));
  assert.deepEqual(states,[59,24]);
  assert.deepEqual([cat.field93a5,cat.field93a7,cat.being.body.state[9],cat.field94b5,cat.field94bb,draws],[x,77,yaw,0,1,[]]);
 }
});

test('ceiling jump queues pan and ball 22 alignments using the published x before the jump action',async()=>{
 const {stepOddballzCeilingJump}=await import('../../web/oddballz/fear.js');
 for(const [yaw,expected] of [[0,-64],[1,64]]){
  const {w,cat,sprite,owners}=fixture(9,[]),body=cat.being.body;
  body.state[9]=yaw;cat.middle={x:123,y:80};cat.field93e7=14;
  Object.assign(body,{endOfUpdate(){},alignedFrame(){},lookPoint:()=>cat.middle});w.afterScript=()=>{};
  stepOddballzCeilingJump(w,1,0);assert.equal(cat.field93e7,0);assert.equal(cat.field93a9,expected);
  assert.deepEqual([...sprite.history.slice(0,2)],[471,221]);assert.equal(sprite.lookSprite,owners.get(9));
  const stack=sprite.levels[0],remaining=Array.from(stack.words.slice(stack.pos,stack.top));
  const start=remaining.indexOf(OP.alignFudgeBallToPtSetup);
  assert.deepEqual(remaining.slice(start,start+7),[OP.alignFudgeBallToPtSetup,0,expected,OP.alignBallToPtSetup,22,123,0]);
  sprite.reverseTrack=1;stepOddballzCeilingJump(w,0,1);
  assert.deepEqual([sprite.reverseTrack,sprite.lookSprite],[0,0]);
 }
});

test('ceiling jump repeats on the same tick with the retail 20 percent branch restricted to pan 64',async()=>{
 const {stepOddballzCeilingJump}=await import('../../web/oddballz/fear.js');
 for(const [retail,yaw,count,draws,id] of [[true,64,0,[30,19],663],[true,64,3,[20,30,20],697],[true,-64,1,[30],697],[false,64,2,[30],473]]){
  const {w,cat,sprite}=fixture(9,draws),body=cat.being.body;let ticks=0;
  w.retail=retail;w.afterScript=()=>ticks++;cat.field93e7=count;body.state[9]=yaw;
  Object.assign(body,{endOfUpdate(){},alignedFrame(){}});
  stepOddballzCeilingJump(w,0,0,()=>assert.fail('unexpected departure from the ceiling'));
  assert.deepEqual([cat.field93e7,sprite.history[0],ticks,draws],[count+1,id,2,[]]);
 }
});

test('Swat Type inherits its signed authored word through age reconstruction',()=>{
 const primary=emptyOddballzLnzModel(),little=emptyOddballzLnzModel(),active=emptyOddballzLnzModel();
 assert.equal(primary.swatType,0);
 const overlay=value=>readOddballzLnzModel(new TextEncoder().encode('[Swat Type]\n'+value+'\0'),primary);
 overlay('65535');overlay('absent');assert.equal(primary.swatType,-1);
 overlay('1');readOddballzLnzModel(new TextEncoder().encode('[Swat Type]\n0\0'),little);
 reconstructOddballzAgeModel(active,primary,little,50,{next:()=>0});
 assert.equal(active.swatType,1);
});

test('Walret swats the LightSwitch from its actual ball 49 and retains the authored handedness choice',async()=>{
 const {stepOddballzSwatting}=await import('../../web/oddballz/playing.js');
 const draws=[99,99,99,99,99,99,99],{w,cat,sprite,owners}=fixture(26,draws);
 const target=owners.get(26);Object.assign(target.middle,{x:15,y:25});
 cat.baseSize={width:40,height:50};cat.sliders[1].value=80;
 const c=cat.being,positions=new Int16Array(67*3);
 positions[49*3]=15;positions[49*3+1]=37;
 Object.assign(c,{ballz:{balls:67,added:0},rect:cat.rect,state:c.body.state,
  poseOf:()=>({positions,bounds:{left:0,top:0}})});
 c.model.swatType=1;
 Object.assign(c.body,{lookPoint:()=>target.middle,endOfUpdate(){}});w.afterScript=()=>{};
 stepOddballzSwatting(w,1,0,()=>assert.fail('unexpected local transition'));
 assert.deepEqual([sprite.history[0],cat.field9497,cat.field9499,cat.field949b,cat.field949f],[0x35c,1,1,0,1]);
 assert.deepEqual([cat.field93a5,cat.field93a7,cat.field93e7,cat.field949d],[15,25,1,6]);
 assert.equal(sprite.lookSprite,target);assert.deepEqual(draws,[]);
});

test('a second missed swat cue compares Walret’s striking ball to the live target and enters local 55',async()=>{
 const {stepOddballzSwatting}=await import('../../web/oddballz/playing.js');
 const draws=[],{w,cat,sprite,owners}=fixture(26,draws),states=[];
 const target=owners.get(26);Object.assign(target.middle,{x:50,y:80});
 const c=cat.being,positions=new Int16Array(67*3);
 positions[35*3]=-130;positions[35*3+1]=80;
 Object.assign(c,{ballz:{balls:67,added:0},rect:cat.rect,state:c.body.state,
  poseOf:()=>({positions,bounds:{left:0,top:0}})});
 c.model.swatType=1;cat.field9497=1;cat.field949b=1;
 Object.assign(c.body,{endOfUpdate(){},lookPoint:()=>target.middle});w.afterScript=()=>{};
 pushOddballzScript(sprite,[OP.cueCode,5,0,1],c.body);
 stepOddballzSwatting(w,0,0,id=>states.push(id));
 assert.deepEqual(states,[55]);assert.deepEqual([cat.field93a5,cat.field93a7],[50,80]);
 assert.equal(sprite.lookSprite,target);assert.deepEqual(draws,[]);
});

test('a cue-five hit pushes a released Grub, BigMetalBall or Slime tube and selects its native continuation',async()=>{
 const {stepOddballzSwatting}=await import('../../web/oddballz/playing.js');
 // Types 8 (the creature's own), 12 and 13 (the eyes) take the same inherited +184 (1130:0b58).
 for(const [type,active] of [[5,true],[5,false],[8,true],[9,true],[10,true],[11,true],[12,true],[13,true],[17,true],[21,true],[23,true],[24,true],[25,true]]){
  const draws=[0,type===11?75:74],{w,cat,sprite,owners}=fixture(type,draws),target=owners.get(type);
  const c=cat.being,states=[];
  Object.assign(c,{ballz:{balls:67,added:0},rect:cat.rect,state:c.body.state,
   poseOf:()=>({positions:new Int16Array(67*3),bounds:{left:0,top:0}})});
  c.model.swatType=0;c.body.state[9]=64;cat.field9497=0;
  if(type===5){
   w.shell={active};w.pointer={...target.middle,moveTo(x,y){this.x=x;this.y=y;}};
  }
  Object.assign(c.body,{endOfUpdate(){},lookPoint:()=>target.middle});w.afterScript=()=>{};
  pushOddballzScript(sprite,[OP.cueCode,5,0,1],c.body);
  stepOddballzSwatting(w,0,0,id=>states.push(['local',id]),id=>states.push(['global',id]));
  if(type===5)assert.deepEqual([w.pointer.x,w.pointer.y,cat.field94bb],[target.middle.x-(active?50:0),target.middle.y,1]);
  else assert.deepEqual([target.speed,Math.cos(target.angle),target.field7e39,target.field7e3b],[100,-1,1,0]);
  assert.deepEqual(states,[type===11?['global',15]:['local',24]]);assert.deepEqual(draws,[]);
 }
});

for(const [type,name] of [[22,'Fire'],[16,'Transformer'],[15,'Grub Jar']])test('a '+name+' swat pushes the toy and checks the shelf knock-off cutoff',async()=>{
 const {stepOddballzSwatting}=await import('../../web/oddballz/playing.js');
 for(const [where,draw,hit] of [['loose',0,true],['hand',0,true],['shelf',49,true],['shelf',50,false]]){
  if(type===15&&where==='hand')continue; // A Jar pickup hands a Grub to the pointer immediately.
  const shelved=where==='shelf',draws=shelved?[0,draw,74]:[0,74],{w,cat,owners,sprite}=fixture(type,draws);
  const toy=owners.get(type),shelf=owners.get(1),creature=cat.being,heard=[],states=[];
  Object.assign(creature,{ballz:{balls:67,added:0},rect:cat.rect,state:creature.body.state,
   poseOf:()=>({positions:new Int16Array(67*3),bounds:{left:0,top:0}})});
  creature.model.swatType=0;creature.body.state[9]=64;cat.field9497=0;
  Object.assign(creature.body,{endOfUpdate(){},lookPoint:()=>toy.middle});
  Object.assign(toy,{holder:shelved?shelf:null,held:Number(where==='hand')});shelf.field7f73=1;
  w.afterScript=()=>{};w.shell={};cat.sound={requestDefaults:{field3a:0,field3c:0,field40:100,field44:100},admit:r=>heard.push(r.id)};
  pushOddballzScript(sprite,[OP.cueCode,5,0,1],creature.body);
  stepOddballzSwatting(w,0,0,id=>states.push(id),assert.fail);
  assert.deepEqual([toy.speed,toy.field7e39,toy.field7e3b,toy.held],[hit?100:0,Number(!shelved),Number(shelved&&hit),Number(where==='hand')]);
  assert.deepEqual([shelf.speed,heard,states,draws],[shelved?25:0,shelved?[136]:[],[24],[]]);
 }
});

test('a swat at a detached eye on the open Shelf ends in idling before the Shelf is struck (1170:0c3e)',async()=>{
 const {stepOddballzSwatting}=await import('../../web/oddballz/playing.js');
 for(const type of [12,13]){
  const draws=[0],{w,cat,owners,sprite}=fixture(type,draws);
  const eye=owners.get(type),shelf=owners.get(1),creature=cat.being,states=[];
  Object.assign(creature,{ballz:{balls:67,added:0},rect:cat.rect,state:creature.body.state,
   poseOf:()=>({positions:new Int16Array(67*3),bounds:{left:0,top:0}})});
  creature.model.swatType=0;creature.body.state[9]=64;cat.field9497=0;cat.field94bb=0;
  Object.assign(creature.body,{endOfUpdate(){},lookPoint:()=>eye.middle});
  eye.holder=shelf;shelf.field7f73=1;w.afterScript=()=>{};w.shell={};
  cat.sound={requestDefaults:{field3a:0,field3c:0,field40:100,field44:100},admit:()=>assert.fail('the Shelf is not struck')};
  pushOddballzScript(sprite,[OP.cueCode,5,0,1],creature.body);
  stepOddballzSwatting(w,0,0,id=>states.push(['local',id]),id=>states.push(['global',id]));
  assert.deepEqual([eye.speed,eye.field7e39,eye.field7e3b,shelf.speed,shelf.field7e39,cat.field94bb],[0,0,0,0,0,0]);
  assert.deepEqual([states,draws],[[['global',5]],[]]);
 }
});

test('a direct Shelf swat uses the full impulse and only sounds when the Shelf is closed',async()=>{
 const {stepOddballzSwatting}=await import('../../web/oddballz/playing.js');
 for(const open of [0,1]){
  const draws=[0,74],{w,cat,owners,sprite}=fixture(1,draws);
  const shelf=owners.get(1),creature=cat.being,heard=[],states=[];
  Object.assign(creature,{ballz:{balls:67,added:0},rect:cat.rect,state:creature.body.state,
   poseOf:()=>({positions:new Int16Array(67*3),bounds:{left:0,top:0}})});
  creature.model.swatType=0;creature.body.state[9]=64;cat.field9497=0;
  Object.assign(creature.body,{endOfUpdate(){},lookPoint:()=>shelf.middle});
  shelf.field7f73=open;w.afterScript=()=>{};w.shell={};
  cat.sound={requestDefaults:{field3a:0,field3c:0,field40:100,field44:100},admit:r=>heard.push(r.id)};
  pushOddballzScript(sprite,[OP.cueCode,5,0,1],creature.body);
  stepOddballzSwatting(w,0,0,id=>states.push(id),assert.fail);
  assert.deepEqual([shelf.speed,shelf.field7e39,shelf.field7e3b],[100,1-open,open]);
  assert.deepEqual([heard,states,draws],[open?[]:[136],[24],[]]);
 }
});

test('swatting the Pop Box rolls separately for the spring impulse and continuing a loose-box swat',async()=>{
 const {stepOddballzSwatting}=await import('../../web/oddballz/playing.js');
 for(const shelved of [false,true])for(const draw of [89,90])for(const repeat of [89,90]){
  const continues=!shelved&&repeat===89;
  const draws=[0,...(shelved?[49]:[]),draw,repeat,...(continues?[]:[74])];
  const {w,cat,owners,sprite}=fixture(20,draws),box=owners.get(20),shelf=owners.get(1);
  const creature=cat.being;
  Object.assign(creature,{ballz:{balls:67,added:0},rect:cat.rect,state:creature.body.state,
   poseOf:()=>({positions:new Int16Array(67*3),bounds:{left:0,top:0}})});
  creature.model.swatType=0;creature.body.state[9]=64;cat.field9497=0;cat.field94bb=0;
  Object.assign(creature.body,{endOfUpdate(){},lookPoint:()=>box.middle});
  Object.assign(box,{holder:shelved?shelf:null,field7f91:3,field7f99:7});
  shelf.field7f73=1;w.afterScript=()=>{};w.shell={};
  cat.sound={requestDefaults:{field3a:0,field3c:0,field40:100,field44:100},admit:request=>assert.equal(request.id,136)};
  pushOddballzScript(sprite,[OP.cueCode,5,0,1],creature.body);
  const states=[];stepOddballzSwatting(w,0,0,id=>states.push(id),assert.fail);
  assert.deepEqual([box.field7e39,box.field7e3b],[Number(!shelved),Number(shelved)]);
  assert.deepEqual([box.speed,box.field7f99,box.field7f91],draw===89?[0,50,shelved?-64:64]:[100,7,3]);
  assert.equal(shelf.speed,shelved?25:0);assert.deepEqual(draws,[]);
  assert.equal(cat.field94bb,continues?0:1);assert.deepEqual(states,continues?[]:[24]);
 }
});

test('local 54 keeps swatting a presented Grub and waits when the Grub returns inside the jar',async()=>{
 const {stepOddballzSwatting}=await import('../../web/oddballz/playing.js');
 for(const primary of [2,1]){
  const draws=Array(7).fill(99),{w,cat,sprite,owners}=fixture(9,draws),target=owners.get(9);
  target.sm={state:primary};target.behavior={state:1};
  target.middle={x:15,y:25};cat.baseSize={width:40,height:50};cat.sliders[1].value=80;
  const c=cat.being,positions=new Int16Array(67*3);
  positions[49*3]=15;positions[49*3+1]=37;
  Object.assign(c,{ballz:{balls:67,added:0},rect:cat.rect,state:c.body.state,
   poseOf:()=>({positions,bounds:{left:0,top:0}})});
  c.model.swatType=1;Object.assign(c.body,{lookPoint:()=>target.middle,endOfUpdate(){}});
  w.afterScript=()=>{};
  const states=[];stepOddballzSwatting(w,1,0,id=>states.push(id),assert.fail);
  assert.equal(sprite.history[0],0x35c);assert.deepEqual(draws,[]);
  assert.deepEqual(states,primary===1?[55]:[]);
 }
});

test('local 55 resumes swatting a presented Grub and waits while it is hidden in the jar',async()=>{
 const {stepOddballzMayEndSwatting}=await import('../../web/oddballz/playing.js');
 for(const type of [9,10,11])for(const primary of [1,2]){
  const {w,cat,sprite,owners}=fixture(type,[]),target=owners.get(type),states=[];
  // Emerging at the jar changes only the primary state. The Cat was previously out of reach.
  target.behavior={state:1};target.sm={state:primary};cat.field93a3=0;
  const c=cat.being;
  Object.assign(c,{ballz:{balls:67,added:0},rect:cat.rect,state:c.body.state,
   poseOf:()=>({positions:new Int16Array(67*3),bounds:{left:0,top:0}})});
  c.model.swatType=0;Object.assign(c.body,{endOfUpdate(){}});w.afterScript=()=>{};
  pushOddballzScript(sprite,[0,1],c.body);
  stepOddballzMayEndSwatting(w,0,0,id=>states.push(id),assert.fail);
  assert.deepEqual(states,primary===1?[]:[54]);
  assert.equal(sprite.lookSprite,primary===1?0:target);
 }
});

test('swatting shelved Slime Food strikes the Shelf first and checks the open tube cover before releasing the tube',async()=>{
 const {stepOddballzSwatting}=await import('../../web/oddballz/playing.js');
 for(const [type,cover,draws,shelfSpeed,tubeSpeed,next] of [
  [24,0,[0,74],100,0,['local',24]], [24,1,[0,50,74],25,0,['local',24]], [24,1,[0,49],25,100,['global',3]],
  [25,0,[0,49],25,100,['global',3]],
  [21,0,[0,49,74],25,100,['local',24]], [21,0,[0,50,74],25,0,['local',24]]
 ]){
  const {w,cat,sprite,owners}=fixture(type,draws),tube=owners.get(type),shelf=owners.get(1),events=[];
  const c=cat.being;Object.assign(c,{ballz:{balls:67,added:0},rect:cat.rect,state:c.body.state,
   poseOf:()=>({positions:new Int16Array(67*3),bounds:{left:0,top:0}})});
  c.model.swatType=0;c.body.state[9]=64;cat.field9497=0;tube.holder=shelf;shelf.field7f73=1;
  Object.assign(c.body,{endOfUpdate(){},lookPoint:()=>tube.middle});
  cat.sound={requestDefaults:{field3a:0,field3c:0,field40:100,field44:100},admit:r=>events.push(['cue',r.id])};
  w.afterScript=()=>{};w.shell={field43c:cover};
  pushOddballzScript(sprite,[OP.cueCode,5,0,1],c.body);
  stepOddballzSwatting(w,0,0,id=>events.push(['local',id]),id=>events.push(['global',id]));
  assert.deepEqual(events,[['cue',136],next]);assert.deepEqual(draws,[]);
  assert.deepEqual([shelf.speed,Math.cos(shelf.angle),shelf.field7e39,tube.speed,tube.field7e3b],
   [shelfSpeed,1,1,tubeSpeed,Number(tubeSpeed!==0)]);
 }
});

test('an authored swat cue strikes the named LightSwitch and turns out the playpen lights',async()=>{
 const {stepOddballzSwatting}=await import('../../web/oddballz/playing.js');
 const draws=[13],{w,cat,sprite,owners}=fixture(26,draws),shelf=owners.get(1);
 const names=[...Array(65).fill('unused.wav'),'LS_OFF1.WAV','LS_ON1.WAV'];
 const table=new TextEncoder().encode(['Sounds root path=Sounds',...names,'',''].join('\r\n'));
 const off=pcmWave({bits:8,frames:2,level:41}),on=pcmWave({bits:8,frames:2,level:-19}),heard=[];
 const sound=createOddballzShelfSound({table,bytes:new Map([['LS_OFF1.WAV',off],['LS_ON1.WAV',on]])},
  {running:true,playWave(bytes){if(bytes)heard.push(bytes.slice());return 1;}},w.random,()=>500);
 shelf.field7f73=1;w.shell=sound.bindShell({active:true});w.lightsOn=true;
 const target=createOddballzLightSwitch({defaultSounds:table},
  {resolveSprite:w.resolveSprite,random:w.random,shelf,stageRoot:'',soundContext:sound.soundContext});
 target.field7f75=2400;
 owners.set(26,target);
 cat.field920d=2;cat.field920f=33;cat.sliders[11].value=10;
 cat.field9497=0;const c=cat.being;
 Object.assign(c,{ballz:{balls:67,added:0},rect:cat.rect,state:c.body.state,
  poseOf:()=>({positions:new Int16Array(67*3),bounds:{left:0,top:0}})});
 c.model.swatType=1;c.body.state[9]=100;
 Object.assign(c.body,{endOfUpdate(){},lookPoint:()=>target.middle});w.afterScript=()=>{};
 pushOddballzScript(sprite,[OP.cueCode,5,0,1],c.body);
 stepOddballzSwatting(w,0,0,()=>assert.fail('unexpected local transition'));
 assert.deepEqual([w.lightsOn,target.field7f73,target.field7f75,cat.field920f,target.soundRequest.id],[false,0,0,0,65]);
 assert.deepEqual(heard,[off]);
 assert.deepEqual(draws,[]);
});

test('ending a swat at a distant LightSwitch plays the retail waiting action and returns to idle',async()=>{
 const {stepOddballzMayEndSwatting}=await import('../../web/oddballz/playing.js');
 const {w,cat,sprite,owners}=fixture(26,[]),states=[];
 const target=owners.get(26);Object.assign(target.middle,{x:200,y:10});
 const c=cat.being;
 Object.assign(c,{ballz:{balls:67,added:0},rect:cat.rect,state:c.body.state,
  poseOf:()=>({positions:new Int16Array(67*3),bounds:{left:0,top:0}})});
 c.model.swatType=1;cat.field949d=2;cat.field949f=1;cat.field9497=0;cat.sliders[1].value=20;
 let published=0;Object.assign(c.body,{endOfUpdate(){},alignedFrame(){},lookPoint:()=>target.middle});w.afterScript=()=>published++;
 const step=enter=>stepOddballzMayEndSwatting(w,enter,0,id=>states.push(['local',id]),id=>states.push(['global',id]));
 step(1);assert.deepEqual([cat.field93a3,cat.field93e7,sprite.history[0],published],[0,1,0x129,2]);
 for(let i=0;i<5&&states.length===0;i++)step(0);
 assert.deepEqual(states,[['global',5]]);assert.equal(cat.field93e7,2);
});

test('tripping consumes its cue, skids, recovers and resumes navigation on the second completion',()=>{
 const draws=[7,1],{cat,sprite,w}=fixture(26,draws),globals=[];
 const body=cat.being.body,rotation=sprite.fudgers[0];
 body.endOfUpdate=()=>{};body.alignedFrame=()=>{};w.afterScript=()=>{};
 // A separate authored script for action 345 emits cue 4 before its first frame.
 sprite.library.pool=[4,OP.startPos,0,OP.endPos,6,OP.startPos,OP.cueCode,4,0,OP.endPos];
 sprite.library.actions[0x159]={...sprite.library.actions[0],offset:4};
 cat.sliders[0].value=49;
 const step=(enter=0,leave=0)=>stepOddballzTripAndSkid(w,enter,leave,id=>globals.push(id));
 step(1);
 assert.equal(sprite.history[0],345);assert.equal(cat.field93a3,0);
 assert.equal(rotation.drift,3);assert.equal(rotation.aimDisabled,false);
 for(let i=0;i<4&&cat.field93a3===0;i++)step();
 assert.equal(cat.field93a3,1);assert.equal(sprite.history[0],234);
 assert.equal(rotation.drift,0);assert.equal(rotation.aimDisabled,true);
 for(let i=0;i<6&&!globals.length;i++)step();
 assert.deepEqual(globals,[7]);assert.deepEqual(cat.approach,{target:5,action:147,repeats:2,mode:1});
 assert.deepEqual(draws,[]);
});

test('tripping redirects a starter game immediately and leave disables rotation without stepping the script',()=>{
 const {w,sprite}=fixture(26,[]),globals=[],rotation=sprite.fudgers[0];w.retail=false;
 stepOddballzTripAndSkid(w,1,0,id=>globals.push(id));assert.deepEqual(globals,[5]);
 rotation.enableAim();rotation.setDrift(3);
 stepOddballzTripAndSkid(w,0,1,id=>globals.push(id));
 assert.deepEqual([rotation.drift,rotation.aimDisabled,sprite.updates],[0,true,0]);
});

test('playing enters locomotion with the LightSwitch as its gaze and queues the two center-stage actions',()=>{
 const draws=[99,0,99],{cat,sprite,owners,w}=fixture(26,draws);
 cat.gs.state=0;cat.field94b1=0;cat.field94bb=0;cat.sliders[7].value=50;
 const target=owners.get(26);owners.set(8,cat);cat.middle={x:100,y:100};
 cat.being.scriptBounds={left:90,top:90,right:110,bottom:110};
 w.stage={width:320,height:200};let published=0;w.afterScript=()=>published++;
 Object.assign(cat.being.body,{endOfUpdate(){},alignedFrame(){},lookPoint:()=>cat.middle});
 setOddballzGlobal(w,15);
 assert.deepEqual([cat.gs.state,cat.sm.state,cat.field94b5],[15,24,26]);
 assert.equal(sprite.lookSprite,target);
 assert.deepEqual(Array.from(sprite.history.slice(0,2)),[0xd8,0xdd]);
 assert.equal(published,1);assert.deepEqual(draws,[]);
});

test('walking projects a moving toy and selects jumpOnAndRide only within twice the Cat width',async()=>{
 const {stepOddballzLocomotion}=await import('../../web/oddballz/locomotion.js');
 for(const [type,moved,width,jump] of [[26,1,13,true],[26,1,12,false],[26,0,13,false],[17,0,13,true],[21,0,13,true]]){
  const draws=jump?[]:[99],{w,cat,sprite,owners}=fixture(type,draws),toy=owners.get(type);
  w.stage={width:320,height:200};w.afterScript=()=>{};
  Object.assign(cat,{field94b5:type,field94a1:1,field94a3:101,field94a5:100,baseSize:{width,height:21}});
  Object.assign(cat.middle,{x:115,y:100});Object.assign(toy.middle,{x:100,y:100});toy.field7e67=moved;
  Object.assign(cat.being.body,{endOfUpdate(){},alignedFrame(){},lookPoint:()=>cat.middle});
  pushOddballzScript(sprite,[2,3,4],cat.being.body);
  const globals=[];stepOddballzLocomotion(w,0,0,id=>assert.fail('unexpected local '+id),id=>globals.push(id));
  assert.deepEqual(globals,jump?[23]:[]);assert.equal(cat.field94a3,jump?91:101);
  assert.deepEqual([cat.field94a1,toy.field7e67,draws],[0,0,[]]);
 }
});

test('playing with Robo Pogo arms the walk prediction and mounts it on the following step',async()=>{
 const {stepOddballzLocomotion,stepOddballzJumpOnAndRide}=await import('../../web/oddballz/locomotion.js');
 // 10f0:35cf..364b: playing with Robo Pogo takes gait 5 at rate 500 before
 // any indoor roll, so the walk draws only the navigation and contact rolls.
 // (This test used to feed two more draws to the grooming-walk roll of 0x21e,
 // which the original never reaches for target type 21 in global 15.)
 const draws=[99,99],{cat,sprite,w,owners}=fixture(21,draws),pogo=owners.get(21);
 Object.assign(cat,{baseSize:{width:21,height:15},field94b1:0,field94b5:21});
 cat.rect={left:105,top:93,right:126,bottom:108};cat.middle={x:115,y:100};
 cat.sliders[6].value=100;sprite.current=0xa9;
 owners.set(8,cat);Object.assign(pogo.middle,{x:101,y:100});
 Object.assign(pogo.rect,{left:96,top:95,right:106,bottom:105});
 w.stage={width:320,height:200};w.afterScript=()=>{};
 Object.assign(cat.being.body,{endOfUpdate(){},alignedFrame(){},lookPoint:()=>pogo.middle,
  aimAtTarget(){},targetRectangle:()=>cat.rect,resolveSprite:w.resolveSprite});
 const states=[],local=id=>states.push(id),global=id=>{
  states.push(id);assert.equal(id,23);stepOddballzJumpOnAndRide(w,1,0,local,global);
 };
 stepOddballzLocomotion(w,1,0,local,global);
 assert.deepEqual([cat.field94a1,cat.field94a3,cat.field94a5,pogo.field7e67,states],[1,101,100,0,[]]);
 assert.deepEqual([cat.field94bd,sprite.history[0],draws],[5,5,[]]);
 pogo.middle.x=100;pogo.rect.left--;pogo.rect.right--;
 stepOddballzLocomotion(w,0,0,local,global);
 assert.deepEqual([cat.field94a1,cat.field94a3,cat.field94a5,cat.field973b,states,draws],[0,91,100,15,[23,68],[]]);
});

test('jumpOnAndRide selects its real holder branch and jumpOnSprite follows the landing cue',async()=>{
 const {stepOddballzJumpOnAndRide,stepOddballzJumpOnSprite}=await import('../../web/oddballz/locomotion.js');
 const draws=[99],{w,cat,sprite,owners}=fixture(26,draws),target=owners.get(26),states=[];
 const local=id=>states.push(['local',id]),global=id=>states.push(['global',id]);
 target.holder=owners.get(4);stepOddballzJumpOnAndRide(w,1,0,local,global);
 target.holder=null;stepOddballzJumpOnAndRide(w,1,0,local,global);
 assert.equal(cat.field973b,15);assert.deepEqual(states,[['global',5],['local',68]]);
 const c=cat.being,positions=new Int16Array(67*3);positions[198]=12;positions[199]=18;
 Object.assign(c,{ballz:{balls:67,added:0},rect:cat.rect,state:c.body.state,poseOf:()=>({positions,bounds:{left:0,top:0}})});
 Object.assign(c.body,{endOfUpdate(){},alignedFrame(){},lookPoint:()=>cat.middle});w.afterScript=()=>{};
 Object.assign(cat.middle,{x:50,y:60});Object.assign(target.middle,{x:100,y:110});owners.set(5,createOddballzSprite(5));
 const centers=[];w.centreCat=(x,y)=>centers.push([x,y]);cat.field94a3=97;cat.field94a5=102;
 sprite.library.pool=[7,OP.startPos,1,OP.cueCode,0,2,OP.endPos];
 stepOddballzJumpOnSprite(w,1,0,global);
 assert.deepEqual([cat.z,sprite.history[0],sprite.fudgers[0].aimDisabled],[5000,702,false]);
 draws.push(99);stepOddballzJumpOnSprite(w,0,0,global);
 assert.deepEqual(centers,[[138,152]]);assert.equal(sprite.lookSprite,owners.get(5));
 stepOddballzJumpOnSprite(w,0,1,global);assert.deepEqual([cat.z,sprite.fudgers[0].aimDisabled,draws],[0,true,[]]);
});

test('jumpOnSprite gives stationary Pogo its own continuation roll and exits a returned toy',async()=>{
 const {stepOddballzJumpOnSprite}=await import('../../web/oddballz/locomotion.js');
 const draws=[99,0,97,99,99,9],{w,cat,sprite,owners}=fixture(21,draws),globals=[];
 Object.assign(cat.being.body,{endOfUpdate(){},alignedFrame(){}});w.afterScript=()=>{};cat.field94e1=4;
 stepOddballzJumpOnSprite(w,0,0,id=>globals.push(id));
 assert.deepEqual([globals,sprite.history[0],cat.field94e1,sprite.fudgers[0].drift,draws],[[],612,5,5,[]]);
 const returned=fixture(21,[99,49]);returned.owners.get(21).holder=returned.owners.get(3);
 Object.assign(returned.cat.being.body,{endOfUpdate(){},alignedFrame(){}});returned.w.afterScript=()=>{};
 stepOddballzJumpOnSprite(returned.w,0,0,id=>globals.push(id));assert.deepEqual(globals,[15]);
});

test('jumpOnSprite rolls the stationary BigMetalBall and queues its authored loop only when idle',async()=>{
 const {stepOddballzJumpOnSprite}=await import('../../web/oddballz/locomotion.js');
 const {createOddballzFilmstripPlayer}=await import('../../web/oddballz/egg.js');
 const draws=[99,0,4,2,1,50],{cat,w,sprite,owners}=fixture(17,draws),ball=owners.get(17);
 w.stage={width:300,height:200};w.afterScript=()=>{};
 Object.assign(cat.being.body,{endOfUpdate(){},alignedFrame(){}});
 ball.player=createOddballzFilmstripPlayer({frames:[{name:'PlayLoopA',flags:4},{name:'PlayLoopD',flags:4}]});
 Object.assign(ball.rect,{left:90,top:70,right:110,bottom:90});Object.assign(ball.middle,{x:100,y:80});
 sprite.current=84;pushOddballzScript(sprite,[1,2,3],cat.being.body);
 const global=id=>assert.fail('unexpected ride exit '+id);
 stepOddballzJumpOnSprite(w,0,0,global);
 assert.deepEqual([ball.middle,cat.field94d3,cat.field94d5,ball.player.words,draws],[{x:101,y:78},2,-2,[1],[]]);
 draws.push(99,0,0);stepOddballzJumpOnSprite(w,0,0,global);
 assert.deepEqual([ball.middle,ball.player.words,draws],[{x:104,y:77},[1],[]]);
});

test('walking tracks the LightSwitch while its script runs and moves the Utility when the switch is offstage',async()=>{
 const {stepOddballzLocomotion}=await import('../../web/oddballz/locomotion.js');
 const draws=[99,99],{cat,sprite,owners,w}=fixture(26,draws),target=owners.get(26);
 const utility=createOddballzSprite(6);owners.set(6,utility);
 cat.baseSize={width:25,height:31};cat.field94b5=26;cat.field94b1=0;
 target.middle.x=340;target.middle.y=100;Object.assign(target.rect,{left:330,right:350,top:90,bottom:110});
 w.stage={width:320,height:200};let published=0;w.afterScript=()=>published++;
 Object.assign(cat.being.body,{endOfUpdate(){},alignedFrame(){},lookPoint:()=>target.middle});
 pushOddballzScript(sprite,[2,3,4],cat.being.body);
 stepOddballzLocomotion(w,1,0);stepOddballzLocomotion(w,0,0);
 assert.deepEqual([cat.field94a7,cat.field94a9,cat.field94ab,cat.field94ad],[12,15,308,170]);
 assert.deepEqual([cat.field93a3,cat.field93e7,cat.field94b5,cat.field94bd],[0,0,26,-1]);
 assert.deepEqual(utility.middle,{x:320,y:100});assert.equal(sprite.lookSprite,target);
 assert.deepEqual([published,cat.being.body.state[0]],[2,3]);assert.deepEqual(draws,[]);
});

test('playing toward the LightSwitch publishes its locomotion target after the optional emotion and action',()=>{
 const draws=[0,0,0],f=fixture(26,draws);f.owners.get(26).holder=f.owners.get(1);
 f.step(1,0);
 assert.deepEqual(f.lookups,[26,26,4]);assert.deepEqual(draws,[]);
 assert.deepEqual([f.cat.field973b,f.cat.field94b5,f.sprite.history[0]],[15,26,0xf2]);
 assert.deepEqual(f.transitions,[['local',24]]);
 f.step(0,0);assert.equal(f.transitions.length,1);
});

test('walking leave clears an unread frame on layer one and releases gaze before movement',async()=>{
 const {stepOddballzLocomotion}=await import('../../web/oddballz/locomotion.js');
 const {w,cat,sprite,owners}=fixture(26,[]);
 const layer=sprite.layers[1];layer.words[0]=12;layer.top=1;sprite.layerFirst[1]=12;
 sprite.layerRepeat[1]=3;cat.field94b1=1;sprite.lookSprite=owners.get(26);sprite.targetSprite=owners.get(26);
 sprite.fudgers[0].setTarget(22);sprite.fudgers[7].setTarget(90);
 stepOddballzLocomotion(w,0,1);
 assert.deepEqual([layer.pos,layer.top,sprite.layerRepeat[1],sprite.layerFirst[1]],[0,0,0,-1]);
 assert.deepEqual([cat.field94b1,sprite.lookSprite],[0,0]);assert.equal(sprite.targetSprite,owners.get(26));
 assert.deepEqual([sprite.fudgers[0].mode,sprite.fudgers[7].target],[0,20]);
});

test('walking back onstage aims at the LightSwitch and queues authored action 532 after setting target dimensions',async()=>{
 const {stepOddballzLocomotion}=await import('../../web/oddballz/locomotion.js');
 const draws=[99,99],{w,cat,sprite,owners}=fixture(26,draws);
 owners.set(8,cat);cat.baseSize={width:21,height:15};cat.field94b1=0;cat.field94b5=26;
 cat.middle={x:-15,y:70};Object.assign(cat.rect,{left:-25,top:60,right:-5,bottom:80});
 const target=owners.get(26);Object.assign(target.rect,{left:15,top:60,right:35,bottom:80});Object.assign(target.middle,{x:25,y:70});
 cat.sliders[0].value=10;w.stage={width:320,height:200};w.afterScript=()=>{};
 Object.assign(cat.being.body,{endOfUpdate(){},alignedFrame(){},lookPoint:()=>cat.middle});
 stepOddballzLocomotion(w,1,0);
 assert.deepEqual([cat.field93a3,cat.field93e7,cat.field94bd,sprite.history[0]],[1,1,532,532]);
 assert.equal(cat.being.body.state[9],127);
 const stack=sprite.levels[0];assert.ok(Array.from(stack.words.slice(stack.pos,stack.top)).join(',').includes('30062,26,31,22,3'));
 assert.deepEqual(draws,[]);
});

test('walking toward a nearby LightSwitch selects Walret’s authored walking gait from slider twelve',async()=>{
 const {stepOddballzLocomotion}=await import('../../web/oddballz/locomotion.js');
 const draws=Array(6).fill(99),{w,cat,sprite,owners}=fixture(26,draws);
 owners.set(8,cat);cat.baseSize={width:21,height:15};cat.field94b1=0;cat.field94b5=26;
 Object.assign(cat.middle,{x:100,y:100});Object.assign(cat.rect,{left:90,top:93,right:111,bottom:108});
 const target=owners.get(26);Object.assign(target.rect,{left:110,top:90,right:130,bottom:110});Object.assign(target.middle,{x:120,y:100});
 for(const slider of cat.sliders)slider.value=10;cat.sliders[12].value=80;
 w.stage={width:320,height:200};w.afterScript=()=>{};
 Object.assign(cat.being.body,{endOfUpdate(){},alignedFrame(){},lookPoint:()=>cat.middle});
 stepOddballzLocomotion(w,1,0);
 assert.deepEqual([cat.field93e7,cat.field94bd,sprite.history[0]],[1,0xb7,0xb7]);assert.deepEqual(draws,[]);
});

test('walking toward a distant LightSwitch uses Walret’s running gait and adjusts two live sliders',async()=>{
 const {stepOddballzLocomotion}=await import('../../web/oddballz/locomotion.js');
 const draws=[99,99,99,99,99,99,99,0,0],{w,cat,sprite,owners}=fixture(26,draws);
 owners.set(8,cat);cat.baseSize={width:21,height:15};cat.field94b1=0;cat.field94b5=26;cat.field9227=0;
 Object.assign(cat.middle,{x:50,y:100});Object.assign(cat.rect,{left:40,top:93,right:61,bottom:108});
 const target=owners.get(26);Object.assign(target.rect,{left:190,top:90,right:210,bottom:110});Object.assign(target.middle,{x:200,y:100});
 for(const slider of cat.sliders)slider.value=10;cat.sliders[1].value=50;cat.sliders[13].value=88;
 w.stage={width:320,height:200};w.afterScript=()=>{};
 Object.assign(cat.being.body,{endOfUpdate(){},alignedFrame(){},lookPoint:()=>cat.middle});
 stepOddballzLocomotion(w,1,0);
 assert.deepEqual([cat.field93e7,cat.field94bd,sprite.history[0]],[1,10,10]);
 assert.deepEqual([cat.sliders[1].value,cat.sliders[4].value],[49,9]);assert.deepEqual(draws,[]);
});

function magnetWalk(destination,yaw,magnetY,draws,globalState=33){
 const {w,cat,sprite,owners}=fixture(18,draws),{body}=cat.being;
 cat.gs.state=globalState;cat.field94f9=destination;cat.baseSize={width:21,height:15};
 cat.field94b1=0;cat.field94b5=6;
 owners.set(8,cat);owners.set(6,createOddballzSprite(6));
 Object.assign(cat.middle,{x:100,y:100});Object.assign(cat.rect,{left:90,top:90,right:110,bottom:110});
 Object.assign(owners.get(6).middle,cat.middle);Object.assign(owners.get(6).rect,cat.rect);
 owners.get(18).middle.y=magnetY;
 for(const slider of cat.sliders)slider.value=10;
 w.stage={width:320,height:200};w.afterScript=()=>{body.state[9]=yaw;};
 Object.assign(body,{endOfUpdate(){},alignedFrame(){},lookPoint:()=>cat.middle,aimAtTarget(){},
  targetRectangle:()=>cat.rect,resolveSprite:id=>w.resolveSprite(id)});
 return {w,cat,sprite,body,owners};
}

test('swallowed Gravitron walking confirms two contacts before returning to the selected local 87 or 88',async()=>{
 const {stepOddballzLocomotion}=await import('../../web/oddballz/locomotion.js');
 for(const [destination,yaw,magnetY] of [[87,32,100],[87,-96,101],[88,128,101]]){
  const draws=[99,99],{w,cat,sprite,body}=magnetWalk(destination,yaw,magnetY,draws),states=[];
  pushOddballzScript(sprite,[OP.targetSprite,6,21,15,4],body);
  stepOddballzLocomotion(w,1,0,id=>states.push(id));
  assert.deepEqual([cat.field94b9,states],[1,[]]);
  stepOddballzLocomotion(w,0,0,id=>states.push(id));
  assert.deepEqual([cat.field94b9,states,draws],[0,[destination],[]]);
 }
});

test('window event selects local 22 and looks at a new utility point with action 216',async()=>{
 const {changeOddballzGlobalMachine,tickOddballzCat}=await import('../../web/oddballz/states.js');
 const draws=[99,99,0,100,0],{w,cat,owners,sprite}=magnetWalk(0,0,100,draws,0);
 cat.being.scriptBounds={left:-10,top:-7,right:11,bottom:8};
 Object.assign(w,{shell:{leftDouble:[0],left:[0],right:[0]},cursorGo(){}});
 sprite.trace=[];cat.sliders[1].setValue(0);cat.field93a3=1;
 changeOddballzGlobalMachine(w,20);
 assert.deepEqual([cat.gs.state,cat.sm.state,cat.field93a3],[20,22,0]);
 assert.deepEqual([cat.field9737,cat.field9739,cat.field973b],[15,15,15]);
 tickOddballzCat(w);
 assert.deepEqual([cat.field93a3,cat.field94b5,cat.field93a5,cat.field93a7],[1,6,310,14]);
 assert.deepEqual(owners.get(6).middle,{x:310,y:14});
 assert.equal(sprite.lookSprite,owners.get(6));
 assert.ok(sprite.trace.some(([op,id])=>op==='play'&&id===216));
 assert.deepEqual(draws,[]);
});

test('window event walking confirms contact and selects another original waypoint on a low roll',async()=>{
 const {stepOddballzLocomotion}=await import('../../web/oddballz/locomotion.js');
 const draws=[99,99,49,0,100,0],{w,cat,sprite,body}=magnetWalk(0,0,100,draws,20),states=[];
 pushOddballzScript(sprite,[OP.targetSprite,6,42,30,4],body);
 stepOddballzLocomotion(w,1,0,id=>states.push(id));
 assert.deepEqual([cat.field94b9,states],[1,[]]);
 stepOddballzLocomotion(w,0,0,id=>states.push(id));
 assert.deepEqual([states,cat.field94b5,cat.field93a5,cat.field93a7,draws],[[24],0,310,14,[]]);
});

test('swallowed Gravitron walking toward local 88 uses the lateral gait through both heading limits',async()=>{
 const {stepOddballzLocomotion}=await import('../../web/oddballz/locomotion.js');
 for(const [yaw,gait,rate] of [[-97,5,500],[-96,0,200],[-32,0,200],[-31,5,500],[32,0,200],[96,0,200],[97,5,500]]){
  const draws=[99,99],{w,cat,sprite}=magnetWalk(88,yaw,100,draws),rates=[];
  const bank=sprite.fudgers[0],setRate=bank.setRate.bind(bank);
  bank.setRate=value=>{rates.push(value);setRate(value);};
  stepOddballzLocomotion(w,1,0,assert.fail);
  assert.deepEqual([cat.field94bd,sprite.history[0],rates.at(-1),draws],[gait,gait,rate,[]]);
 }
});

test('Curious walking checks the source toy holder before approaching the working point',async()=>{
 const {stepOddballzLocomotion}=await import('../../web/oddballz/locomotion.js');
 for(const source of [1,3,18]){
  const draws=[99],{w,cat,sprite,body,owners}=magnetWalk(76,0,100,draws,36),globals=[];
  if(source===1)cat.targetType=1;
  else owners.get(18).holder=owners.get(source===3?3:1);
  pushOddballzScript(sprite,[OP.targetSprite,6,21,15,4],body);
  stepOddballzLocomotion(w,1,0,assert.fail,id=>globals.push(id));
  assert.deepEqual([globals,cat.field94b9,draws],[[5],0,[]]);
 }
});

test('Curious walking confirms loose targets for locals 76 and 77 but keeps walking toward local 75',async()=>{
 const {stepOddballzLocomotion}=await import('../../web/oddballz/locomotion.js');
 for(const [destination,yaw,arrives] of [[75,128,false],[76,-96,true],[76,-97,false],[77,96,true],[77,97,false]]){
  const draws=arrives?[99,99]:[99],{w,cat,sprite,body}=magnetWalk(destination,yaw,100,draws,36),locals=[];
  pushOddballzScript(sprite,[OP.targetSprite,6,21,15,4],body);
  const tick=enter=>stepOddballzLocomotion(w,enter,0,id=>locals.push(id),assert.fail);
  tick(1);
  if(arrives){
   assert.equal(cat.field94b9,1);
   cat.field93e7=60;tick(0);
   assert.deepEqual([locals,cat.field93e7],[[destination],61]);
  }else assert.deepEqual([locals,cat.field94bd],[[],0x214]);
  assert.deepEqual([cat.field94b9,draws],[0,[]]);
 }
});

test('Curious walking uses the stage centre after sixty completed walks and restores the remembered local on contact',async()=>{
 const {stepOddballzLocomotion}=await import('../../web/oddballz/locomotion.js');
 const draws=[99,99],{w,cat,sprite,body,owners}=magnetWalk(76,0,100,draws,36),locals=[];
 pushOddballzScript(sprite,[OP.targetSprite,6,21,15,4],body);
 const tick=enter=>stepOddballzLocomotion(w,enter,0,id=>locals.push(id),assert.fail);
 tick(1);assert.equal(cat.field94b9,1);
 cat.field93e7=61;cat.field94f9=75;tick(0);
 assert.deepEqual([owners.get(6).middle,cat.field94b9,locals,draws],[{x:160,y:100},0,[75],[]]);
});

test('walking confirms two consecutive LightSwitch contacts before entering local 54',async()=>{
 const {stepOddballzLocomotion}=await import('../../web/oddballz/locomotion.js');
 const draws=[99,99],{w,cat,sprite,owners}=fixture(26,draws),states=[];
 cat.baseSize={width:21,height:15};cat.field94b1=0;cat.field94b5=26;
 owners.set(8,cat);Object.assign(cat.middle,{x:100,y:100});Object.assign(cat.rect,{left:90,top:90,right:110,bottom:110});
 const target=owners.get(26);Object.assign(target.middle,cat.middle);Object.assign(target.rect,cat.rect);
 w.stage={width:320,height:200};w.afterScript=()=>{};
 Object.assign(cat.being.body,{endOfUpdate(){},lookPoint:()=>cat.middle,aimAtTarget(){},
  targetRectangle:()=>cat.rect,resolveSprite:type=>w.resolveSprite(type)});
 pushOddballzScript(sprite,[OP.targetSprite,26,31,22,3],cat.being.body);
 stepOddballzLocomotion(w,1,0,id=>states.push(id));
 assert.deepEqual([cat.field94b9,cat.field93e7,states.length],[1,1,0]);
 stepOddballzLocomotion(w,0,0,id=>states.push(id));
 assert.deepEqual([cat.field94b9,cat.field93e7,states],[0,2,[54]]);
 assert.deepEqual(draws,[]);
});

test('playing compares the real limbo owner before RNG and only chases eligible toys off the Shelf',()=>{
 const limbo=fixture(26,[]);limbo.owners.get(26).holder=limbo.owners.get(4);limbo.step(1,0);
 assert.deepEqual(limbo.transitions,[['global',5]]);assert.equal(limbo.cat.field94b5,undefined);
 for(const [type,draw,expected] of [[15,null,0],[16,15,16],[16,16,0],[21,4,16],[21,5,0],[22,null,0],[26,null,0]]){
  const draws=draw===null?[99]:[99,draw],f=fixture(type,draws);
  f.step(1,0);assert.deepEqual(draws,[]);assert.deepEqual(f.transitions,[expected?['global',expected]:['local',24]]);
 }
});

for(const retail of [true,false])test((retail?'':'Starter Kit ')+
 'playing enters the chase receiver for a held Grub when the original chase roll succeeds',()=>{
 const draws=[99,0],{cat,w,owners}=fixture(11,draws);
 w.retail=retail;
 cat.gs.state=0;cat.field94b1=0;cat.sliders[7].value=50;cat.sliders[1].value=90;
 // HK.lnz and HK_SMALL.lnz inherit Clumsiness 0 from MASTER.lnz.
 cat.being.model.clumsiness=0;cat.field9227=cat.being.model.clumsiness;
 owners.get(11).held=1;owners.set(8,cat);w.held=1;
 cat.middle={x:100,y:100};cat.being.scriptBounds={left:90,top:90,right:110,bottom:110};
 w.stage={width:320,height:200};w.afterScript=()=>{};
 Object.assign(cat.being.body,{endOfUpdate(){},alignedFrame(){},lookPoint:()=>cat.middle});
 // First decline the entry emotion, then take the roll below slider 1 / 3.
 // Later draws belong to the walking scripts, beyond the chase decision.
 const original=w.random.next;
 w.random.next=()=>draws.length?original():99;
 setOddballzGlobal(w,15);
 assert.deepEqual(Array.from(cat.gs.history.slice(0,2)),[16,15]);
 assert.deepEqual(Array.from(cat.sm.history.slice(0,2)),[25,24]);
 assert.deepEqual([cat.field94b5,owners.get(11).held],[11,1]);
 assert.deepEqual(draws,[]);
});

test('blind eye recovery enters a chase walk for the loose eye on either side',async()=>{
 const {stepOddballzBlind}=await import('../../web/oddballz/food-reaction-globals.js');
 for(const type of [12,13]){
  const {cat,w,owners}=fixture(type,[]);
  const loose=owners.get(type),other=createOddballzSprite(type===12?13:12);
  loose.sm={state:3};loose.behavior={state:2};other.sm={state:1};other.behavior={state:1};
  owners.set(other.type,other);owners.set(8,cat);
  cat.gs.state=27;cat.sm.state=81;cat.field94b1=0;cat.sliders[3].value=49;
  cat.middle={x:100,y:100};cat.being.scriptBounds={left:90,top:90,right:110,bottom:110};
  cat.field9227=0;w.stage={width:320,height:200};w.random.next=()=>99;w.afterScript=()=>{};
  Object.assign(cat.being.body,{endOfUpdate(){},alignedFrame(){},lookPoint:()=>cat.middle});
  stepOddballzBlind(w,0,0,next=>setOddballzGlobal(w,next));
  assert.deepEqual(Array.from(cat.gs.history.slice(0,1)),[16]);
  assert.deepEqual(Array.from(cat.sm.history.slice(0,2)),[25,24]);
  assert.deepEqual([cat.targetType,cat.field94b5],[type,type]);
 }
});

test('a nearby dropped Grub uses the running gait in global 1 when the Cat has enough energy',async()=>{
 const {stepOddballzLocomotion}=await import('../../web/oddballz/locomotion.js');
 const draws=[99,99,99,99,99,99,99,0,0],{w,cat,sprite,owners}=fixture(9,draws);
 cat.gs.state=1;cat.baseSize={width:21,height:15};cat.field94b1=0;cat.field94b5=9;cat.field9227=0;
 owners.set(8,cat);Object.assign(cat.middle,{x:100,y:100});Object.assign(cat.rect,{left:90,top:93,right:111,bottom:108});
 const grub=owners.get(9);Object.assign(grub.middle,{x:120,y:100});Object.assign(grub.rect,{left:110,top:90,right:130,bottom:110});
 for(const slider of cat.sliders)slider.value=10;cat.sliders[1].value=50;cat.sliders[13].value=88;
 w.stage={width:320,height:200};w.afterScript=()=>{};
 Object.assign(cat.being.body,{endOfUpdate(){},alignedFrame(){},lookPoint:()=>cat.middle});
 stepOddballzLocomotion(w,1,0);
 assert.deepEqual([cat.field94bd,sprite.history[0],cat.sliders[1].value,cat.sliders[4].value],[10,10,49,9]);
 assert.deepEqual(draws,[]);
});

test('Lollipop eating walk enters global four on the second loose contact and begs at either shelf holder',async()=>{
 const {stepOddballzLocomotion}=await import('../../web/oddballz/locomotion.js');
 for(const [state,holder] of [[3,null],[3,1],[3,3],[4,null]]){
  const draws=[99,99],{w,cat,sprite,owners}=fixture(25,draws),events=[],toy=owners.get(25);
  cat.gs.state=state;cat.baseSize={width:21,height:15};cat.field94b1=0;cat.field94b5=25;
  cat.middle={x:100,y:100};cat.rect={left:90,top:93,right:111,bottom:108};
  toy.middle={...cat.middle};toy.rect={...cat.rect};toy.holder=holder===null?null:owners.get(holder);
  owners.set(8,cat);owners.set(30,{showTip:id=>events.push(['tip',id])});
  w.stage={width:320,height:200};w.afterScript=()=>{};
  const body=cat.being.body;body.state[9]=holder===null?0:96;
  Object.assign(body,{endOfUpdate(){},lookPoint:()=>cat.middle,aimAtTarget(){},targetRectangle:()=>cat.rect,resolveSprite:id=>w.resolveSprite(id)});
  pushOddballzScript(sprite,[OP.targetSprite,25,1,1,1],body);
  const step=enter=>stepOddballzLocomotion(w,enter,0,id=>events.push(['local',id]),id=>events.push(['global',id]));
  step(1);assert.equal(cat.field94b9,1);assert.deepEqual(events,[]);
  step(0);assert.equal(cat.field94b9,0);
  assert.deepEqual(events,state===4?[['local',45]]:holder===null?[['global',4]]:[['tip',0x2392],['local',38]]);
  assert.deepEqual(draws,[]);
 }
});

test('snubbing walks to the Utility with the full Cat rectangle and enters global 12 only after two inside contacts',async()=>{
 const {stepOddballzLocomotion}=await import('../../web/oddballz/locomotion.js');
 for(const [x,yaw,arrives] of [[100,96,true],[0,96,false],[100,97,false]]){
  const draws=arrives?[99,99]:[99],{w,cat,sprite,owners}=fixture(9,draws),globals=[];
  cat.gs.state=10;cat.baseSize={width:21,height:15};cat.field94b1=1;cat.field94b5=6;
  owners.set(8,cat);owners.set(6,createOddballzSprite(6));
  Object.assign(cat.middle,{x,y:100});Object.assign(cat.rect,{left:x-10,top:93,right:x+11,bottom:108});
  Object.assign(owners.get(6).middle,cat.middle);Object.assign(owners.get(6).rect,cat.rect);
  w.stage={width:320,height:200};w.afterScript=()=>{};
  const body=cat.being.body;body.state[9]=yaw;
  Object.assign(body,{endOfUpdate(){},lookPoint:()=>cat.middle,aimAtTarget(){},targetRectangle:()=>cat.rect,resolveSprite:id=>w.resolveSprite(id)});
  pushOddballzScript(sprite,[OP.targetSprite,6,1,1,1],body);
  const step=enter=>stepOddballzLocomotion(w,enter,0,id=>assert.fail('unexpected local '+id),id=>globals.push(id));
  step(1);assert.equal(cat.field94b9,Number(arrives));assert.deepEqual(globals,[]);
  const stack=sprite.levels[0],words=Array.from(stack.words.slice(stack.pos,stack.top));
  assert.ok(words.join(',').includes([OP.targetSprite,6,21,15,4].join(',')));
  if(arrives){step(0);assert.deepEqual(globals,[12]);assert.equal(cat.field94b9,0);}
  else assert.equal(cat.field94bd,532);
  assert.deepEqual(draws,[]);
 }
});

test('snubbing can enter global 12 on the indoor gait decision before contact',async()=>{
 const {stepOddballzLocomotion}=await import('../../web/oddballz/locomotion.js');
 const draws=[99,99,0,49],{w,cat,sprite,owners}=fixture(9,draws),globals=[];
 cat.gs.state=10;cat.baseSize={width:21,height:15};cat.field94b1=1;cat.field94b5=6;
 owners.set(8,cat);owners.set(6,createOddballzSprite(6));
 cat.middle={x:100,y:100};cat.rect={left:90,top:93,right:111,bottom:108};
 owners.get(6).middle={x:140,y:100};cat.sliders[6].value=100;sprite.current=0xa9;
 w.stage={width:320,height:200};w.afterScript=()=>{};
 Object.assign(cat.being.body,{endOfUpdate(){},lookPoint:()=>cat.middle});
 stepOddballzLocomotion(w,1,0,id=>assert.fail('unexpected local '+id),id=>globals.push(id));
 assert.deepEqual([globals,cat.field94bd,cat.field94b9,draws],[[12],-1,0,[]]);
});

test('grooming chooses the authored stage or shelf site and resets its selected mode on exit',async()=>{
 const {stepOddballzGlobalGrooming}=await import('../../web/oddballz/resting.js');
 for(const [roll,site,x,y] of [[0,1,15,120],[1,2,304,120],[2,5,80,14],[3,8,84,65],[4,9,165,65]]){
  const draws=[50,roll],{w,cat,owners}=fixture(9,draws),locals=[];
  w.stage={width:320,height:200};cat.baseSize={width:21,height:15};cat.middle={x:80,y:120};cat.sliders[6].value=90;
  owners.get(1).rect={left:100,right:150,top:50,bottom:81};cat.field94b5=9;
  stepOddballzGlobalGrooming(w,1,0,id=>locals.push(id));
  assert.deepEqual([cat.field973d,cat.field94b7,cat.field94b5,cat.field93a5,cat.field93a7,locals,draws],[15,site,0,x,y,[24],[]]);
  stepOddballzGlobalGrooming(w,0,1);assert.equal(cat.field94b7,0);
 }
});

const modvarkBrain=new URL('../../resources/oddballz/eggs/MODVARK/odx/text/AE.rdb',import.meta.url);
const zottBrain=new URL('../../resources/oddballz/eggs/ZOTT/odx/text/AN.rdb',import.meta.url);
const lipsFlavorBrain=new URL('../../resources/oddballz/eggs/LIPS/odx/text/LP.rdb',import.meta.url);
const dynarooIdleBrain=new URL('../../resources/oddballz/eggs/DYNAROO/odx/text/DI.rdb',import.meta.url);
const honkerGrubBrain=new URL('../../resources/oddballz/eggs/HONKER/odx/text/HK.rdb',import.meta.url);
for(const [title,brain,source,event,response,choice,action,expected,ageDraw] of [
 ['stock Zott Magnet return response 206 sets both mood sliders and plays action 932 without a source look',zottBrain,18,78,206,100,932,[20,20,60]],
 ['stock Lips favorite Flavorizer response 190 plays action 709 without a source look',lipsFlavorBrain,23,159,190,0,709,[70,80,35]],
 ['stock Dynaroo stationary hand response 242 plays action 941 without a source look',dynarooIdleBrain,5,21,242,30,941,[90,80,35]],
 ['stock Honker lost Grub response 208 selects variant zero below its age threshold',honkerGrubBrain,9,26,208,100,930,[20,20,60],99],
 ['stock Honker lost Grub response 208 uses its script table at the age threshold',honkerGrubBrain,11,36,208,100,930,[20,20,60],100],
])test(title,{skip:!existsSync(brain)},async()=>{
 const {createOddballzBrain,readOddballzSpeciesBrain}=await import('../../web/oddballz/brain.js');
 const {processOddballzCatEvents}=await import('../../web/oddballz/cat-events.js');
 const bytes=readFileSync(new URL('../../resources/oddballz/program/native/brain-defaults.bin',import.meta.url));
 const banks=readOddballzSpeciesBrain(readFileSync(brain),{events:bytes.subarray(0,3960),responses:bytes.subarray(3960,4676),groups:bytes.subarray(4676)});
 const draws=ageDraw===undefined?[]:[ageDraw];
 const {w,cat,sprite}=fixture(source,draws),body=cat.being.body,picks=[choice,0];
 w.brain=createOddballzBrain(banks,{next:()=>picks.shift()});w.afterScript=()=>{};
 cat.gs.state=0;cat.sm.state=21;cat.field9273=-1;cat.being.scriptBounds={left:-8,top:-9,right:8,bottom:9};
 cat.sliders[11].setValue(85);cat.sliders[1].setValue(80);cat.sliders[7].setValue(60);
 cat.sliders[14].setValue(0);
 sprite.library.actions[action]=sprite.library.actions[0];sprite.library.pool=[8,30000,10,11,12,13,14,30064];
 Object.assign(body,{alignedFrame(){},endOfUpdate(){}});playOddballzAction(sprite,147,0,body);stepOddballzScript(sprite,body);
 const lookBefore=sprite.lookSprite,indexBefore=sprite.tableIndex;
 cat.events.fill(-1);cat.events[0]=event;processOddballzCatEvents(w);
 assert.deepEqual(cat.responsePacket.slice(0,3),[source,event,response]);assert.deepEqual(picks,[]);
 assert.deepEqual([cat.gs.state,cat.sm.state,sprite.history[0]],[26,79,action]);
 assert.deepEqual([11,1,7].map(index=>cat.sliders[index].value),expected);
 assert.equal(sprite.lookSprite,lookBefore);
 assert.deepEqual(draws,[]);
 if(ageDraw!==undefined)assert.equal(sprite.tableIndex-indexBefore,Number(ageDraw===100));
});
test('retail Modvark neutral Flavorizer paint selects 211 and starts grooming at the Dropper',{skip:!existsSync(modvarkBrain)},async()=>{
 const {createOddballzBrain,readOddballzSpeciesBrain}=await import('../../web/oddballz/brain.js');
 const {processOddballzCatEvents}=await import('../../web/oddballz/cat-events.js');
 const bytes=readFileSync(new URL('../../resources/oddballz/program/native/brain-defaults.bin',import.meta.url));
 const banks=readOddballzSpeciesBrain(readFileSync(modvarkBrain),{events:bytes.subarray(0,3960),responses:bytes.subarray(3960,4676),groups:bytes.subarray(4676)});
 const draws=[99,99],{cat,w,sprite,owners}=fixture(23,draws),pick=[0,0];
 w.brain=createOddballzBrain(banks,{next:()=>pick.shift()});w.stage={width:320,height:200};
 cat.gs.state=0;cat.sm.state=21;cat.field9273=-1;cat.targetType=5;cat.sliders[6].value=90;
 cat.middle={x:80,y:120};owners.set(8,cat);
 const body=cat.being.body;cat.being.state=body.state;
 body.state.set([-10,-7,11,8],0x3a);
 Object.assign(body,{endOfUpdate(){
  const [left,top,right,bottom]=body.state.subarray(0x3a,0x3e);
  cat.being.scriptBounds={left,top,right,bottom};
 },alignedFrame(){},lookPoint:()=>cat.middle});w.afterScript=()=>{};
 // Deliver the paint event while the previous action is playing, as on the stock stage.
 sprite.library.pool=[8,30000,10,11,12,13,14,30064];
 playOddballzAction(sprite,147,0,body);stepOddballzScript(sprite,body);
 assert.deepEqual([sprite.action,sprite.interruptible],[147,1]);
 cat.events.fill(-1);cat.events[0]=158;processOddballzCatEvents(w);
 assert.deepEqual(cat.responsePacket,[23,158,211,-1,-1,50,112]);
 assert.deepEqual(cat.baseSize,{width:21,height:15});
 assert.deepEqual([cat.targetType,cat.gs.state,cat.sm.state,sprite.history[0]],[23,12,33,295]);
 assert.equal(cat.field973d,15);assert.deepEqual(draws,[]);assert.deepEqual(pick,[]);
});

test('grooming directly selects its regular, extra and high-slider actions and advances on entry',async()=>{
 const {stepOddballzGlobalGrooming,stepOddballzGroomingLocal}=await import('../../web/oddballz/resting.js');
 for(const [level,draws,action,previous] of [[90,[49,10],0x127,null],[90,[49,9],0x222,0x127],[91,[99],0x21f,null]]){
  const {cat,w,sprite,owners}=fixture(9,draws),locals=[];
  w.stage={width:320,height:200};cat.baseSize={width:21,height:15};cat.middle={x:80,y:120};owners.set(8,cat);
  const body=cat.being.body;cat.being.state=body.state;cat.sliders[6].value=level;
  Object.assign(body,{endOfUpdate(){},alignedFrame(){},lookPoint:()=>cat.middle});let ticks=0;w.afterScript=()=>ticks++;
  stepOddballzGlobalGrooming(w,1,0,id=>locals.push(id));assert.deepEqual(locals,[33]);
  stepOddballzGroomingLocal(w,33,1,0,()=>{});assert.equal(ticks,1);assert.equal(cat.field94b7,0);
  assert.equal(sprite.history[0],action);if(previous!==null)assert.equal(sprite.history[1],previous);
  assert.deepEqual(draws,[]);
 }
});

test('grooming alignment accepts a five-pixel error on both axes and completes through local 34',async()=>{
 const {stepOddballzAlignWalk}=await import('../../web/oddballz/locomotion.js');
 const {stepOddballzGroomingLocal}=await import('../../web/oddballz/resting.js');
 const {w,cat,sprite,owners}=fixture(6,[]),locals=[],globals=[];
 cat.gs.state=12;cat.field94b5=6;cat.field93a9=129;
 owners.get(6).middle={x:15,y:25};const body=cat.being.body;
 Object.assign(body,{predictionPoint:ball=>{assert.equal(ball,7);return{x:10,y:30};},endOfUpdate(){},alignedFrame(){}});
 let ticks=0;w.afterScript=()=>ticks++;
 stepOddballzAlignWalk(w,1,0,id=>locals.push(id),id=>globals.push(id));
 assert.deepEqual([cat.field93a5,cat.field93a7,locals,ticks],[10,30,[34],1]);
 stepOddballzGroomingLocal(w,34,1,0,id=>globals.push(id));
 assert.equal(sprite.history[0],0x140);assert.equal(ticks,2);
 if(!globals.length)stepOddballzGroomingLocal(w,34,0,0,id=>globals.push(id));
 assert.deepEqual(globals,[5]);
});

test('ordinary navigation with a toy target confirms two contacts and reschedules cursor action 147',async()=>{
 const {stepOddballzLocomotion}=await import('../../web/oddballz/locomotion.js');
 const draws=[99,19,99,2],{w,cat,sprite,owners}=fixture(18,draws),{body}=cat.being,globals=[];
 cat.gs.state=7;cat.field94b1=0;cat.field94b5=6;cat.baseSize={width:21,height:15};
 cat.middle={x:100,y:100};cat.rect={left:90,top:90,right:110,bottom:110};
 owners.set(8,cat);owners.set(6,createOddballzSprite(6));
 const point=owners.get(6);point.middle={...cat.middle};point.rect={...cat.rect};
 Object.assign(body,{endOfUpdate(){},alignedFrame(){},aimAtTarget(){},lookPoint:()=>cat.middle,
  targetRectangle:()=>cat.rect,resolveSprite:w.resolveSprite});
 w.stage={width:320,height:200};w.afterScript=()=>{};
 const tick=enter=>stepOddballzLocomotion(w,enter,0,assert.fail,id=>globals.push(id));
 tick(1);assert.equal(cat.field94b9,1);assert.deepEqual(globals,[]);
 tick(0);assert.deepEqual(globals,[7]);assert.equal(cat.field94b9,0);
 assert.deepEqual(cat.approach,{target:5,action:147,repeats:3,mode:1});
 assert.deepEqual(draws,[]);
});

for(const [type,name] of [[9,'First Grub'],[10,'Second Grub'],[11,'Third Grub'],[16,'Transformer'],[18,'Gravitron'],[19,'Atomic Ball'],[20,'Pop Box'],[21,'Robo Pogo']])test(name+' chase uses its first walking contact inside the native distance and facing limits',async()=>{
 const {stepOddballzLocomotion}=await import('../../web/oddballz/locomotion.js');
 for(const [distance,yaw,catches] of [[199,100,true],[200,40,false],[599,39,true],[599,-39,true],[600,0,false]]){
  const draws=[99],{w,cat,sprite,owners}=fixture(type,draws),locals=[];
  cat.gs.state=16;cat.field94b5=type;cat.field94b1=0;cat.baseSize={width:21,height:15};
  cat.middle={x:700,y:100};cat.rect={left:690,top:92,right:711,bottom:108};
  const target=owners.get(type);target.middle={x:700-distance,y:100};target.rect={left:target.middle.x-10,top:92,right:target.middle.x+11,bottom:108};
  owners.set(8,cat);cat.sliders[0].value=50;
  w.stage={width:1000,height:600};w.afterScript=()=>{};
  const body=cat.being.body;body.state[9]=yaw;
  Object.assign(body,{endOfUpdate(){},lookPoint:()=>target.middle,aimAtTarget(){},targetRectangle:()=>target.rect,resolveSprite:w.resolveSprite});
  pushOddballzScript(sprite,[OP.targetSprite,type,1,1,1],body);
  stepOddballzLocomotion(w,1,0,id=>locals.push(id),assert.fail);
  assert.deepEqual(locals,catches?[4]:[]);assert.equal(cat.field94b9,0);
  if(!catches)assert.equal(cat.field94bd,532);
  const stack=sprite.levels[0];
  assert.ok(Array.from(stack.words.slice(stack.pos,stack.top)).join(',').includes([OP.targetSprite,type,42,30,1].join(',')));
  assert.deepEqual(draws,[]);
 }
});

test('grooming walk halves its contact width and aligns ball seven only inside the open facing interval',async()=>{
 const {stepOddballzLocomotion,stepOddballzAlignWalk}=await import('../../web/oddballz/locomotion.js');
 for(const [site,yaw,next] of [[1,34,33],[1,35,26],[1,94,33],[5,9,34],[5,10,33]]){
  const {cat,w,sprite,owners}=fixture(9,[99,99]),locals=[];
  cat.gs.state=12;cat.baseSize={width:21,height:15};cat.field94b1=0;cat.field94b5=6;cat.field94b7=site;cat.field93a7=100;
  owners.set(8,cat);owners.set(6,createOddballzSprite(6));const target=owners.get(6);
  cat.middle={x:100,y:100};cat.rect={left:90,top:93,right:111,bottom:108};target.middle={...cat.middle};target.rect={...cat.rect};
  w.stage={width:320,height:200};w.afterScript=()=>{};const body=cat.being.body;body.state[9]=yaw;
  Object.assign(body,{endOfUpdate(){},alignedFrame(){},lookPoint:()=>cat.middle,aimAtTarget(){},targetRectangle:()=>cat.rect,resolveSprite:id=>w.resolveSprite(id)});
  pushOddballzScript(sprite,[OP.targetSprite,6,1,1,1],body);const local=id=>locals.push(id);
  stepOddballzLocomotion(w,1,0,local);assert.equal(cat.field94b9,1);
  const stack=sprite.levels[0];
  assert.ok(Array.from(stack.words.slice(stack.pos,stack.top)).join(',').includes([OP.targetSprite,6,10,15,10].join(',')));
  stepOddballzLocomotion(w,0,0,local);assert.deepEqual(locals,[next]);
  if(next===26){
   assert.deepEqual([cat.field93a5,cat.field93a9,target.middle.x],[11,64,11]);
   body.predictionPoint=ball=>{assert.equal(ball,7);return{x:0,y:96};};
   stepOddballzAlignWalk(w,1,0,local);assert.equal(sprite.history[0],0x23);
   assert.deepEqual([cat.field93a5,cat.field93a7],[11,96]);
  }
 }
});

test('stock Lips can select an attack on its Lollipop after either a gentle drop or a throw',async t=>{
 const path=new URL('../../resources/oddballz/eggs/LIPS/odx/text/LP.rdb',import.meta.url);
 if(!existsSync(path)){t.skip('original Lips RDB unavailable');return;}
 const {createOddballzBrain,readOddballzSpeciesBrain}=await import('../../web/oddballz/brain.js');
 const {selectOddballzCatEvent}=await import('../../web/oddballz/cat-events.js');
 const raw=readFileSync(new URL('../../resources/oddballz/program/native/brain-defaults.bin',import.meta.url));
 const tables=readOddballzSpeciesBrain(readFileSync(path),{events:raw.subarray(0,3960),responses:raw.subarray(3960,4676),groups:raw.subarray(4676)});
 for(const [event,priority] of [[91,25],[92,99]]){
  const rolls=[0,0],brain=createOddballzBrain(tables,{next:()=>rolls.shift()});
  const cat=createOddballzCat();cat.events.fill(-1);cat.events[0]=event;
  const packet=selectOddballzCatEvent(cat,brain);
  assert.deepEqual([packet[0],packet[1],packet[2],packet[5]],[25,event,196,priority]);
  assert.deepEqual(rolls,[]);
 }
});

test('Grub walking confirms two contacts before queuing the held-food trick or entering the attack local, also used for Fire and retail physical pickups',async()=>{
 const {stepOddballzLocomotion}=await import('../../web/oddballz/locomotion.js');
 for(const [gs,type,mode,yaw,size,expected] of [
  [41,9,0,128,[21,15,4],25],[41,10,0,-128,[21,15,4],30],[41,11,0,120,[21,15,4],35],
  [14,11,0,96,[21,15,3],53],[1,9,0,127,[42,30,4],2],[1,10,1,-127,[42,30,4],1],
  // Quadrapus RDB shelf pickup rows 56,67,77,99,109,121,140,151,45.
  ...[16,17,18,19,20,21,22,23,24].flatMap(type=>[
   [1,type,0,128,[42,30,4],2],[1,type,1,-128,[42,30,4],1]
  ]),
  // Dropping or throwing Lips' Lollipop can select attack 196 without a stalking leg.
  [1,25,0,128,[42,30,4],2]
 ]){
  const draws=[99,99],{w,cat,sprite,owners}=fixture(type,draws),states=[];
  cat.gs.state=gs;cat.baseSize={width:21,height:15};cat.field94b1=mode;cat.field94b5=type;cat.field94df=43;
  owners.set(8,cat);Object.assign(cat.middle,{x:100,y:100});Object.assign(cat.rect,{left:90,top:90,right:110,bottom:110});
  const grub=owners.get(type);Object.assign(grub.middle,cat.middle);Object.assign(grub.rect,cat.rect);grub.field823b=7;grub.held=Number(gs===41);
  w.stage={width:320,height:200};w.afterScript=()=>{};
  const body=cat.being.body;body.state[9]=yaw;
  Object.assign(body,{endOfUpdate(){},lookPoint:()=>cat.middle,aimAtTarget(){},targetRectangle:()=>cat.rect,resolveSprite:id=>w.resolveSprite(id)});
  pushOddballzScript(sprite,[OP.targetSprite,type,...size],body);
  stepOddballzLocomotion(w,1,0,id=>states.push(id));
  assert.deepEqual([cat.field94b9,grub.field823b,cat.events[0],states.length],[1,7,-1,0]);
  const stack=sprite.levels[0];
  assert.ok(Array.from(stack.words.slice(stack.pos,stack.top)).join(',').includes([OP.targetSprite,type,...size].join(',')));
  stepOddballzLocomotion(w,0,0,id=>states.push(id));
  assert.equal(cat.field94b9,0);
  if(gs===41)assert.deepEqual([grub.field823b,cat.events[0],states],[100,expected,[]]);
  else assert.deepEqual([grub.field823b,cat.events[0],cat.field94df,states],[7,-1,gs===14?0:43,[expected]]);
  assert.deepEqual(draws,[]);
 }
});

test('playing approaches the Slime Tube or Atomic Ball with the wider swat rectangle and checks shelf facing before arrival',async()=>{
 const {stepOddballzLocomotion}=await import('../../web/oddballz/locomotion.js');
 for(const [type,holder,yaw,arrives] of [[24,null,0,true],[24,1,64,true],[24,3,-64,true],[24,1,32,false],
                                        [19,null,32,true],[19,1,-64,true],[20,null,0,true],[20,1,64,true],[21,null,0,true],[21,1,64,true],[23,null,0,true],[23,1,-64,true],
                                        [22,null,0,true],[22,1,-64,true],[22,1,32,false],[25,null,0,true],[25,1,-64,true],
                                        [16,null,0,true],[16,1,-64,true],[16,1,32,false],
                                        [15,null,0,true],[15,1,-64,true],[15,1,32,false],
                                        [1,null,64,true],[1,null,-64,true],[1,null,63,false],[1,null,-63,false]]){
  const draws=arrives?[99,99]:[99],{w,cat,sprite,owners}=fixture(type,draws),locals=[];
  Object.assign(cat,{baseSize:{width:21,height:15},field94b1:0,field94b5:type});
  owners.set(8,cat);cat.sliders[0].value=50;
  cat.middle={x:100,y:100};cat.rect={left:90,top:93,right:111,bottom:108};
  const toy=owners.get(type);toy.middle={...cat.middle};toy.rect={...cat.rect};toy.holder=owners.get(holder)??null;
  w.stage={width:320,height:200};w.afterScript=()=>{};
  const body=cat.being.body;body.state[9]=yaw;
  Object.assign(body,{endOfUpdate(){},lookPoint:()=>cat.middle,aimAtTarget(){},targetRectangle:()=>cat.rect,resolveSprite:w.resolveSprite});
  pushOddballzScript(sprite,[OP.targetSprite,type,1,1,1],body);
  const step=enter=>stepOddballzLocomotion(w,enter,0,id=>locals.push(id),assert.fail);
  step(1);assert.equal(cat.field94b9,Number(arrives));assert.deepEqual(locals,[]);
  if(arrives){
   const stack=sprite.levels[0];
   assert.ok(Array.from(stack.words.slice(stack.pos,stack.top)).join(',').includes([OP.targetSprite,type,31,22,3].join(',')));
   step(0);assert.deepEqual(locals,[54]);assert.equal(cat.field94b9,0);
  }else assert.equal(cat.field94bd,532);
  assert.deepEqual(draws,[]);
 }
});

for(const [name,type,cases,stock] of [
 ['eating approaches Slime with a doubled contact rectangle, then aligns to the free tube or begs for an empty one',24,[[95,0,0,[39]],[0,0,0,[0x2392,38]],[95,1,0,[38]]]],
 ['eating approaches the actual Atomic Ball and distinguishes a loose, held or shelved target',19,[[0,0,0,[39]],[0,1,0,[38]],[0,0,1,[0x2392,38]]]],
 ['retail Walret Gravitron drop response 194 walks to its own loose target',18,[[0,0,0,[39]],[0,1,0,[38]]],['WALRET','WA',80,50]],
 ['retail Jester Dropper drop response 194 walks to its own loose target',23,[[0,0,0,[39]],[0,0,1,[0x2392,38]]],['JESTER','JE',154,0]],
])test(name,async t=>{
 const {stepOddballzLocomotion}=await import('../../web/oddballz/locomotion.js');
 if(stock){
  const [folder,code,event,pick]=stock,{existsSync,readFileSync}=await import('node:fs');
  const path=new URL('../../resources/oddballz/eggs/'+folder+'/odx/text/'+code+'.rdb',import.meta.url);
  if(!existsSync(path)){t.skip('original species RDB unavailable');return;}
  const {createOddballzBrain,readOddballzSpeciesBrain}=await import('../../web/oddballz/brain.js');
  const {selectOddballzCatEvent}=await import('../../web/oddballz/cat-events.js');
  const raw=readFileSync(new URL('../../resources/oddballz/program/native/brain-defaults.bin',import.meta.url));
  const tables=readOddballzSpeciesBrain(readFileSync(path),{events:raw.subarray(0,3960),responses:raw.subarray(3960,4676),groups:raw.subarray(4676)});
  const rolls=[pick,0],brain=createOddballzBrain(tables,{next:()=>rolls.shift()});
  const cat=createOddballzCat();cat.events.fill(-1);cat.events[0]=event;
  assert.deepEqual(selectOddballzCatEvent(cat,brain).slice(0,3),[type,event,194]);assert.deepEqual(rolls,[]);
 }
 for(const [quantity,held,holder,expected] of cases){
  const draws=[99,99],{w,cat,sprite,owners}=fixture(type,draws),states=[];
  cat.gs.state=3;cat.baseSize={width:21,height:15};cat.field94b1=0;cat.field94b5=type;
  owners.set(8,cat);owners.set(30,{showTip:id=>states.push(id)});
  Object.assign(cat.middle,{x:100,y:100});Object.assign(cat.rect,{left:90,top:90,right:110,bottom:110});
  const target=owners.get(type);Object.assign(target.middle,{x:104,y:103});Object.assign(target.rect,cat.rect);
  target.field7f73=quantity;target.held=held;target.holder=owners.get(holder)??null;
  w.stage={width:320,height:200};w.afterScript=()=>{};const body=cat.being.body;
  body.state[9]=holder?64:0;
  Object.assign(body,{endOfUpdate(){},lookPoint:()=>cat.middle,aimAtTarget(){},targetRectangle:()=>cat.rect,resolveSprite:w.resolveSprite});
  pushOddballzScript(sprite,[OP.targetSprite,type,42,30,4],body);
  stepOddballzLocomotion(w,1,0,id=>states.push(id));
  const stack=sprite.levels[0];
  assert.ok(Array.from(stack.words.slice(stack.pos,stack.top)).join(',').includes([OP.targetSprite,type,42,30,4].join(',')));
  assert.equal(cat.field94b9,1);stepOddballzLocomotion(w,0,0,id=>states.push(id));
  assert.deepEqual(states,expected);assert.deepEqual(draws,[]);
  if(expected[0]===39)assert.deepEqual([cat.field94d3,cat.field94d5],[104,103]);
 }
});

test('flight retains its pose at the first waypoint contact and resumes local 97 at the second',async()=>{
 const {stepOddballzLocomotion}=await import('../../web/oddballz/locomotion.js');
 const draws=[99,99],{w,cat,sprite,owners}=fixture(6,draws),locals=[];
 cat.gs.state=39;cat.targetType=0;cat.field94b1=0;cat.field94b5=6;
 cat.baseSize={width:21,height:15};cat.sliders[0].value=50;
 owners.set(8,cat);cat.middle={x:100,y:100};cat.rect={left:90,top:93,right:111,bottom:108};
 const waypoint=owners.get(6);waypoint.middle={...cat.middle};waypoint.rect={...cat.rect};
 w.stage={width:320,height:200};w.afterScript=()=>{};
 const body=cat.being.body;body.state[9]=120;
 Object.assign(body,{endOfUpdate(){},lookPoint:()=>cat.middle,aimAtTarget(){},targetRectangle:()=>cat.rect,resolveSprite:w.resolveSprite});
 pushOddballzScript(sprite,[OP.targetSprite,6,1,1,1],body);
 const pose=sprite.planned;
 const step=()=>stepOddballzLocomotion(w,0,0,id=>locals.push(id),assert.fail);
 cat.field93e7=199;cat.field94b9=0;
 step();
 assert.deepEqual([sprite.planned,cat.field94b9,cat.field93e7,locals],[pose,1,200,[]]);
 const stack=sprite.levels[0],queued=Array.from(stack.words.slice(stack.pos,stack.top));
 assert.ok(queued.join(',').includes([OP.targetSprite,6,21,15,3].join(',')));
 step();
 assert.deepEqual([cat.field94b9,cat.field93e7,locals,draws],[0,201,[97],[]]);
});

test('Fetch walking clears a loose toy movement latch or uses the hand arrival rolls for drop and keep-away',async()=>{
 const {stepOddballzLocomotion}=await import('../../web/oddballz/locomotion.js');
 for(const [type,choice,expected] of [[20,[],70],[5,[49],71],[5,[50,29],71],[5,[50,30],73]]){
  const draws=[99,99,...choice],{w,cat,sprite,owners}=fixture(type,draws),locals=[];
  Object.assign(cat,{targetType:type,field94b5:type,field94b1:0,baseSize:{width:21,height:15}});
  cat.gs.state=30;cat.sliders[3].setValue(50);
  cat.middle={x:100,y:100};cat.rect={left:90,top:93,right:111,bottom:108};owners.set(8,cat);
  const target=owners.get(type);target.middle={...cat.middle};target.rect={...cat.rect};target.field7e67=1;
  w.stage={width:320,height:200};w.afterScript=()=>{};
  const body=cat.being.body;body.state[9]=120;
  Object.assign(body,{endOfUpdate(){},lookPoint:()=>cat.middle,aimAtTarget(){},targetRectangle:()=>cat.rect,resolveSprite:w.resolveSprite});
  pushOddballzScript(sprite,[OP.targetSprite,type,1,1,1],body);
  const step=enter=>stepOddballzLocomotion(w,enter,0,id=>locals.push(id),assert.fail);
  step(1);assert.equal(cat.field94b9,1);assert.deepEqual(locals,[]);
  step(0);
  assert.deepEqual([locals,target.field7e67,draws],[[expected],type===5?1:0,[]]);
 }
});

test('playing leave runs grouped predicate three then clears the real tracking owner',()=>{
 for(const selected of [false,true]){
  const draws=[selected?0:99,99],f=fixture(26,draws),banks=f.sprite.fudgers;
  f.sprite.lookSprite=f.owners.get(26);f.sprite.targetSprite=f.owners.get(1);
  banks[6].setTarget(30);f.step(0,1);
  assert.deepEqual(draws,[]);assert.equal(f.sprite.lookSprite,0);assert.equal(f.sprite.targetSprite,f.owners.get(1));
  if(selected)assert.equal(f.sprite.history[0],0x142);
  assert.equal(banks[6].target,selected?30:20);
 }
});
