import test from 'node:test';
import assert from 'node:assert/strict';
import {changeOddballzGlobalMachine,createOddballzCat,setOddballzGlobal,tickOddballzCat} from '../../web/oddballz/states.js';
import {createOddballzSprite} from '../../web/oddballz/egg.js';
import {createOddballzUnitLookup} from '../../web/oddballz/units.js';
import {createOddballzLollipop} from '../../web/oddballz/lollipop.js';
import {createOddballzBigMetalBall,createOddballzDropper,createOddballzFire,createOddballzSlimeFood,putOddballzPhysicalInShelf} from '../../web/oddballz/physical-owner.js';
import {createOddballzSoundSharedState} from '../../web/oddballz/sound-queue.js';
import {lollipopFixture} from './oddballz-lollipop-fixture.mjs';
import {attachOddballzCatTarget,detachOddballzCatTarget,trackOddballzCatTarget,updateOddballzCatAttachment} from '../../web/oddballz/cat-attachment.js';
import {createOddballzScriptSprite,ODDBALLZ_OPCODES as OP,pushOddballzScript} from '../../web/oddballz/script.js';
import {createOddballzScriptFudgers} from '../../web/oddballz/fudger.js';
import {processOddballzCatEvents} from '../../web/oddballz/cat-events.js';
import {stepOddballzReleasedTube} from '../../web/oddballz/food-reaction-globals.js';
import {stepOddballzCarrying,stepOddballzCarryToPoint,stepOddballzChasing,stepOddballzCatchMagnet,stepOddballzGrubJarInteraction} from '../../web/oddballz/attacking.js';
import {oddballzAttackPredicate,oddballzPounceContact,selectOddballzStalkingPoint,stepOddballzGlobalAttacking,stepOddballzGrubEating,stepOddballzHangFromTarget,stepOddballzHoldFood,stepOddballzPouncing,stepOddballzSnagPounce,stepOddballzStalking,stepOddballzThrowMagnet,stepOddballzWrestleMagnet} from '../../web/oddballz/attacking.js';

test('an attached Grub follows the published Cat ball until released, preserving linked bounds and Shelf ownership',()=>{
 const cat=createOddballzCat(),shelf=createOddballzSprite(1),grub=createOddballzSprite(9),linked=createOddballzSprite(10);
 const owners=new Map([[1,shelf],[3,createOddballzSprite(3)],[9,grub],[10,linked]]);
 const w={cat,stage:{width:640,height:480},held:1,resolveSprite:type=>owners.get(type)};
 cat.being={rect:{left:30,top:50},ballz:{balls:1,added:0},poseOf:()=>({positions:[4,-6,0],bounds:{left:-4,top:-6}})};
 grub.rect={left:5,top:7,right:15,bottom:17};linked.rect={left:14,top:3,right:20,bottom:19};
 grub.field61=10;grub.held=1;
 grub.holder=shelf;attachOddballzCatTarget(w,9,0);
 assert.deepEqual([cat.attachedType,grub.field5f,grub.held,w.held],[0,0,1,1]);
 grub.holder=null;attachOddballzCatTarget(w,9,0);
 assert.deepEqual([cat.attachedType,cat.attachedBall,grub.field5f,linked.field5f,grub.held,w.held],[9,0,1,1,0,0]);
 assert.deepEqual(cat.attachmentBounds,{left:5,top:3,right:20,bottom:19});
 trackOddballzCatTarget(w,1);updateOddballzCatAttachment(w);
 assert.deepEqual(grub.middle,{x:38,y:50});
 assert.deepEqual(cat.attachmentBounds,{left:14,top:3,right:43,bottom:55});
 linked.shown=0;updateOddballzCatAttachment(w);assert.deepEqual(cat.attachmentBounds,grub.rect);
 detachOddballzCatTarget(w);cat.being.rect.left=45;updateOddballzCatAttachment(w);
 assert.deepEqual([cat.attachedType,cat.attachedBall,cat.trackAttachment,grub.field5f,linked.field5f],[0,-1,0,0,0]);
 assert.deepEqual(grub.middle,{x:38,y:50});
});

function attacking(type=9){
 const cat=createOddballzCat(),sprite=createOddballzScriptSprite({next:()=>0});
 sprite.fudgers=createOddballzScriptFudgers();
 cat.being={sprite,body:{state:new Int16Array(0x5cc)}};
 cat.targetType=type;cat.middle={x:100,y:200};
 cat.sliders=Array.from({length:15},()=>({value:50}));
 const owners=new Map([1,3,4,5,9,10,11,12,13,15,16,18,19,20,21,22,23,24].map(id=>[id,createOddballzSprite(id)]));
 if(type===17||type===22||type===23||type===24){
  const context={retail:true,shelf:owners.get(1),resolveSprite:id=>owners.get(id),stageRoot:'ODD',
   soundContext:{shared:createOddballzSoundSharedState(),readTicks:assert.fail,play:assert.fail,onOverflow:assert.fail}};
  const resources={defaultSounds:new TextEncoder().encode('Sounds root path=Sounds\none.wav\n\n'),
   filmstrips:new Map([['\\art\\flmstrps\\'+({17:'Ball',22:'Fire',23:'Drop',24:'Food'})[type]+'.flm',{frames:[{name:'GrabbedA',flags:4}]}]])};
  const create={17:createOddballzBigMetalBall,22:createOddballzFire,23:createOddballzDropper,24:createOddballzSlimeFood};
  const toy=create[type](resources,context);
  putOddballzPhysicalInShelf(toy,0,context);owners.set(type,toy);
 }
 if(type===25){
  const {context,resources,shelf,limbo}=lollipopFixture(true);
  const lollipop=createOddballzLollipop(resources,context);
  putOddballzPhysicalInShelf(lollipop,0,context);
  owners.set(1,shelf);owners.set(4,limbo);owners.set(25,lollipop);
 }
 const target=owners.get(type);target.middle={x:699,y:200};target.holder=null;
 const transitions=[],rolls=[],w={cat,resolveSprite:id=>owners.get(id),
  random:{next(){assert.ok(rolls.length,'unexpected draw');return rolls.shift();}}};
 const step=(enter,leave)=>stepOddballzGlobalAttacking(w,enter,leave,
  id=>transitions.push(['local',id]),id=>transitions.push(['global',id]));
 return{cat,target,owners,w,step,rolls,transitions};
}

for(const [type,name] of [[12,'the left eye'],[13,'the right eye'],[16,'the Transformer'],[17,'the Seismo-Ball'],[18,'the Gravitron'],[19,'the Atomic Ball'],[20,'the Pop Box'],[21,'Robo Pogo'],[22,'Fire'],[23,'the Flavorizer'],[24,'the Slime Tube'],[25,'the Lollipop']])test('chasing '+name+' redirects stored owners and acquires a loose toy at the authored attack cue',()=>{
 const {w,cat,owners,target,rolls,transitions}=attacking(type),{sprite,body}=cat.being;
 const local=n=>transitions.push(['local',n]),global=n=>transitions.push(['global',n]);
 for(const holder of [4,1,3,null]){
  target.holder=owners.get(holder)??null;stepOddballzChasing(w,1,local,global);
 }
 assert.deepEqual(transitions,[['global',5],['global',15],['global',15],['local',24]]);
 assert.deepEqual([cat.field9737,cat.field9739,cat.field973b,cat.field94b5,cat.field94bb],[15,15,15,type,1]);
 cat.being.model={swatType:0};cat.rect={left:650,top:180,right:750,bottom:260};
 cat.being.poseOf=()=>({positions:new Int16Array(3*67),bounds:{left:0,top:0}});
 target.rect={left:679,top:181,right:719,bottom:219};
 const eye=type===12||type===13;
 if(eye){target.state=new Int16Array(10);target.sm={state:3};}
 w.retail=true;w.afterScript=()=>{};
 sprite.current=sprite.planned=24;sprite.table.fill(1);sprite.tableIndex=0;
 sprite.library={actions:Array(611).fill({count:1,start:24,end:24,offset:0,glue:0}),
  pool:[7,OP.startPos,OP.cueCode,2,31,32,OP.endPos]};
 Object.assign(body,{ballCount:67,defaultGlue:0,stage:{width:800,height:600},endOfUpdate(){}});
 rolls.push(50,19,49,100,100);
 stepOddballzCatchMagnet(w,1,0,local,global);
 assert.deepEqual(sprite.alignBall,{set:1,ball:66,x:699,y:eye?250:200});
 assert.equal(sprite.history[0],610);assert.deepEqual(rolls,[]);
 for(let i=0;i<10&&transitions.length===4;i++)stepOddballzCatchMagnet(w,0,0,local,global);
 assert.deepEqual([cat.attachedType,cat.attachedBall,cat.trackAttachment],[type,66,1]);
 assert.deepEqual(transitions.at(-1),['local',5]);
});

for(const [type,name] of [[16,'Transformer'],[18,'Gravitron'],[19,'Atomic Ball'],[20,'Pop Box'],[22,'Fire']])test('carrying the '+name+' retains the mouth attachment while choosing a walking point and detaches on global exit',()=>{
 const {w,cat,target,rolls,transitions}=attacking(type);
 w.stage={width:800,height:600};cat.baseSize={width:80,height:101};
 cat.being.body.endOfUpdate=()=>{};const order=[];w.afterScript=()=>order.push('frame');
 attachOddballzCatTarget(w,type,7);trackOddballzCatTarget(w,1);
 const local=id=>transitions.push(['local',id]),global=id=>transitions.push(['global',id]);
 stepOddballzCarrying(w,1,0,local,global);
 assert.deepEqual(transitions,[['global',5]]);
 w.retail=true;stepOddballzCarrying(w,1,0,local,global);
 assert.equal(cat.attachedBall,7);assert.equal(cat.trackAttachment,1);
 rolls.push(0,99,0);cat.field94b5=type;
 stepOddballzCarryToPoint(w,1,0,local,global);
 assert.deepEqual(order,['frame']);assert.deepEqual(rolls,[]);
 assert.deepEqual([cat.field93a5,cat.field93a7,cat.field94bf,cat.field929f,cat.field94b5],[760,100,2,0,0]);
 assert.deepEqual(transitions,[['global',5],['local',9],['local',24]]);
 stepOddballzCarryToPoint(w,0,1,assert.fail,assert.fail);
 assert.equal(cat.attachedType,type);assert.equal(order.length,1);
 stepOddballzCarrying(w,0,1,assert.fail,assert.fail);
 assert.deepEqual([cat.attachedType,cat.trackAttachment,target.field7e37],[0,0,1]);
 assert.equal(target.field8235,undefined);
});

for(const carrying of [false,true])test(carrying?'folding the Shelf with response 285 interrupts the carry animation and releases the Transformer from the mouth':'folding the Shelf with response 285 interrupts the catch cue and releases the toy from the paw',()=>{
 const {w,cat,target,rolls}=attacking(16),{sprite,body}=cat.being;
 // Directed just after the catch cue, or during the subsequent mouth carry.
 w.retail=true;w.afterScript=()=>{};cat.gs.state=carrying?2:16;cat.sm.state=carrying?9:4;
 cat.being.model={};cat.being.scriptBounds={left:0,top:0,right:80,bottom:100};
 body.defaultGlue=0;body.endOfUpdate=()=>{};
 sprite.current=sprite.planned=24;sprite.table.fill(1);sprite.tableIndex=0;
 sprite.library={actions:[],pool:[5,OP.startPos,31,32,OP.endPos]};
 sprite.library.actions[987]={count:1,start:24,end:24,offset:0,glue:0};
 // The interrupted action still has frames on the stack.
 pushOddballzScript(sprite,[32,OP.endPos,OP.actionDone],body);
 const ball=carrying?7:66;
 attachOddballzCatTarget(w,16,ball);trackOddballzCatTarget(w,1);
 assert.deepEqual([cat.attachedType,cat.attachedBall,target.field5f],[16,ball,1]);
 // The stock Shelf fold event can select 285. The receiver changes target
 // to the Shelf before changing the local state, while the linked toy is 16.
 cat.events[0]=5;w.brain={pendingCount:0,chooseEvent:id=>[0,id,285,-1,-1,80,112]};
 cat.sliders[0].value=0;if(!carrying)rolls.push(100,100);
 processOddballzCatEvents(w);
 assert.deepEqual(cat.responsePacket.slice(0,3),[1,5,285]);
 assert.deepEqual([cat.gs.state,cat.sm.state,cat.targetType,sprite.history[0]],[26,79,1,987]);
 assert.deepEqual([cat.attachedType,cat.attachedBall,cat.trackAttachment,target.field5f,target.field7e37,target.speed],[0,-1,0,0,1,0]);
 assert.deepEqual(rolls,[]);
});

test('a missed eye catch retries its walking target after the ordinary escape rolls fail',()=>{
 for(const type of [12,13]){
  const {w,cat,target,rolls,transitions}=attacking(type),{sprite,body}=cat.being;
  w.retail=true;w.afterScript=()=>{};cat.being.model={swatType:1};target.field8235=5;
  Object.assign(body,{endOfUpdate(){},defaultGlue:0,ballCount:67});
  sprite.library={actions:Array(611).fill({count:1,start:sprite.any,end:sprite.any,offset:0,glue:0}),
   pool:[5,OP.startPos,31,32,OP.endPos]};
  rolls.push(99,99,0,49,100,100); // Eyes skip action 133 even for swat type 1.
  const step=enter=>stepOddballzCatchMagnet(w,enter,0,n=>transitions.push(n),assert.fail);
  step(1);assert.equal(sprite.history[0],110);assert.equal(sprite.alignBall.y,target.middle.y);
  rolls.push(100,100);
  for(let tick=0;tick<10&&!transitions.length;tick++)step(0);
  assert.deepEqual([transitions,cat.field94b5,cat.attachedType,rolls],[[24],type,0,[]]);
 }
});

test('Starter Kit chases a held Grub with action 505 and leaves it in the hand at the catch cue',()=>{
 const {w,cat,target,rolls,transitions}=attacking(11),{sprite,body}=cat.being;
 w.retail=false;w.held=1;w.afterScript=()=>{};target.held=1;target.field8235=5;
 cat.being.model={swatType:0};
 Object.assign(body,{endOfUpdate(){},defaultGlue:0,ballCount:67});
 sprite.library={actions:Array(611).fill({count:1,start:sprite.any,end:sprite.any,offset:0,glue:0}),
  pool:[7,OP.startPos,OP.cueCode,2,31,32,OP.endPos]};
 // Decline the prelude, draw the attack roll, then pay the two activity costs.
 rolls.push(99,99,100,100);
 const step=enter=>stepOddballzCatchMagnet(w,enter,0,n=>transitions.push(n),assert.fail);
 step(1);
 assert.deepEqual([sprite.history[0],sprite.alignBall.x,sprite.alignBall.y,rolls],[505,target.middle.x,target.middle.y,[]]);
 rolls.push(0); // The energy roll on completion opts for another approach.
 let sawCue=Boolean(sprite.cues&4);
 for(let tick=0;tick<10&&!transitions.length;tick++){step(0);sawCue||=Boolean(sprite.cues&4);}
 assert.deepEqual([sawCue,target.held,w.held,cat.attachedType,cat.field94b5,transitions,rolls],[true,1,1,0,11,[24],[]]);
});

test('a successful chase catch detaches the empty hand and selects its next approach',()=>{
 const {w,cat,target,owners,rolls,transitions}=attacking(5),{sprite,body}=cat.being;
 Object.assign(w,{retail:true,stage:{width:800,height:600},afterScript(){}});
 owners.set(8,cat);cat.baseSize={width:50,height:40};cat.sliders[7].value=0;cat.sliders[0].value=0;
 body.endOfUpdate=()=>{};body.state[0]=1;
 attachOddballzCatTarget(w,5,66);trackOddballzCatTarget(w,1);
 rolls.push(1); // +3ec(5,147,1) chooses two repeats; no slider overrides.
 stepOddballzCatchMagnet(w,0,0,n=>transitions.push(['local',n]),n=>transitions.push(['global',n]));
 assert.deepEqual(transitions,[['global',7]]);
 assert.deepEqual([cat.attachedType,cat.attachedBall,target.field5f,cat.trackAttachment],[0,-1,0,0]);
 assert.deepEqual([cat.approach.target,cat.approach.action,cat.approach.repeats,cat.approach.mode,rolls],[5,147,2,3,[]]);
});

test('holding a captured Food attaches ball 66, routes each Grub or eye, and throws the saved target on exit',()=>{
 for(const type of [9,10,11,12,13]){
  const {cat,w,target,rolls,transitions}=attacking(type);
  w.retail=true;w.stage={width:800,height:600};w.afterScript=()=>{};
  cat.rect={left:25,top:30,right:60,bottom:80};cat.being.model={swatType:1};cat.field921d=0;
  cat.being.body.endOfUpdate=()=>{};
  target.sliders=[null,{setValue(n){this.value=n;}}];
  rolls.push(100,89);if(type<=11)rolls.push(89);
  stepOddballzHoldFood(w,1,0,n=>transitions.push(n),assert.fail);
  assert.deepEqual(transitions,[type<=11?7:80]);
  assert.deepEqual([cat.attachedType,cat.attachedBall,cat.trackAttachment,target.sliders[1].value,
   cat.field94d1,cat.field93a3,cat.field94cf],[type,66,1,100,type,1,0]);
  cat.sm.next=transitions[0];target.fraction={x:0.25,y:0.5};rolls.push(128);
  stepOddballzHoldFood(w,0,1,assert.fail,assert.fail);
  assert.equal(cat.attachedType,0);assert.equal(target.speed,100);assert.equal(target.angle,Math.PI/2);
  assert.deepEqual(target.fraction,{x:0,y:0.5});assert.deepEqual(rolls,[]);
 }
});

for(const [state,enter] of [[5,stepOddballzHoldFood],[6,stepOddballzWrestleMagnet]])test('leaving local '+state+' after retargeting throws the saved Transformer or Grub and preserves the incoming target',()=>{
 for(const type of [16,9]){
  const {w,cat,target,owners,rolls}=attacking(type),{sprite,body}=cat.being;
  w.retail=true;w.stage={width:800,height:600};w.afterScript=()=>{};
  cat.gs.state=16;cat.sm.state=state;cat.baseSize={width:40,height:40};
  cat.being.scriptBounds={left:-20,top:-20,right:20,bottom:20};
  cat.being.model={swatType:1};body.endOfUpdate=()=>{};
  if(type===9)target.sliders=[null,{setValue(n){this.value=n;}}];
  pushOddballzScript(sprite,[31,32],body);rolls.push(100);
  enter(w,1,0,assert.fail,assert.fail);
  assert.deepEqual([cat.attachedType,cat.attachedBall,cat.trackAttachment,cat.field94d1],[type,66,1,type]);
  const incoming=owners.get(5);cat.targetType=5;
  // Unlike local 5, wrestling throws even with the prior carry flag set.
  if(state===6)cat.field94cf=1;
  // The new global's two entry draws select local 22. Leaving the old
  // local then draws the throw direction and releases its own saved actor.
  rolls.push(100,100,128);changeOddballzGlobalMachine(w,20);
  assert.deepEqual([cat.gs.state,cat.sm.state,cat.targetType,cat.attachedType,cat.attachedBall,cat.trackAttachment],[20,22,5,0,-1,0]);
  assert.deepEqual([target.field5f,target.speed,target.angle,incoming.field5f,incoming.speed,rolls],[0,100,Math.PI/2,0,0,[]]);
 }
});

test('holding a captured Gravitron selects its native toy follow-up at both roll boundaries',()=>{
 for(const [draws,next] of [[[9],7],[[10,24],6]]){
  const {cat,w,rolls,transitions}=attacking(18);
  w.retail=true;w.stage={width:800,height:600};w.afterScript=()=>{};
  cat.rect={left:25,top:30,right:60,bottom:80};cat.being.model={swatType:1};
  cat.being.body.endOfUpdate=()=>{};
  rolls.push(100,89,...draws);
  stepOddballzHoldFood(w,1,0,n=>transitions.push(n),assert.fail);
  assert.deepEqual(transitions,[next]);assert.equal(cat.attachedType,18);
  assert.equal(cat.attachedBall,66);assert.deepEqual(rolls,[]);
 }
});

for(const [type,name] of [[19,'Atomic Ball'],[22,'Fire']])test('holding the '+name+' consumes its authored eating and wrestling draws before playing its hold action',()=>{
 for(const [pose,draws,next] of [[84,[9],7],[84,[10,25],type===19?6:500],[83,[10,24],6],[83,[10,25],type===19?503:500]]){
  const {w,cat,rolls,transitions}=attacking(type),{sprite,body}=cat.being;
  Object.assign(w,{retail:true,stage:{width:800,height:600},afterScript(){}});
  cat.rect={left:25,top:30,right:60,bottom:80};cat.being.model={swatType:1};
  Object.assign(body,{endOfUpdate(){},alignedFrame(){},defaultGlue:0,ballCount:67});
  sprite.current=sprite.planned=pose;
  sprite.library={actions:Array(504).fill({count:1,start:pose,end:pose,offset:0,glue:0}),
   pool:[5,OP.startPos,31,32,OP.endPos]};
  rolls.push(100,89,...draws);
  stepOddballzHoldFood(w,1,0,id=>transitions.push(id),assert.fail);
  assert.deepEqual(transitions,next>=500?[]:[next]);
  if(next>=500)assert.equal(sprite.history[0],next);
  assert.deepEqual([cat.attachedType,cat.attachedBall,rolls],[type,66,[]]);
 }
});

test('holding the Seismo Ball samples its two physical contact sounds only when cue seven is admitted',()=>{
 for(const [gate,pick,expected] of [[74,0,2],[74,1,3],[74,0xffff,2],[75,null,null]]){
  const {w,cat,target,rolls}=attacking(17),{sprite,body}=cat.being,heard=[];
  Object.assign(w,{retail:true,stage:{width:800,height:600},afterScript(){}});
  cat.being.model={swatType:1};body.endOfUpdate=()=>{};
  cat.sliders[10].value=0;
  target.sound.admit=request=>heard.push(request.id);
  pushOddballzScript(sprite,[OP.cueCode,7,31,32],body);
  rolls.push(gate);if(pick!==null)rolls.push(pick);rolls.push(100);
  stepOddballzHoldFood(w,1,0,assert.fail,assert.fail);
  assert.deepEqual([cat.attachedType,cat.attachedBall,heard,rolls],[17,66,expected===null?[]:[expected],[]]);
 }
});

test('holding the Flavorizer chooses one of its three original contact sounds below the cue threshold',()=>{
 for(const [gate,pick,id] of [[74,0,24],[74,1,25],[74,2,26],[74,0xffff,24],[75,null,null]]){
  const {w,cat,target,rolls}=attacking(23),{sprite,body}=cat.being,heard=[];
  Object.assign(w,{retail:true,stage:{width:800,height:600},afterScript(){}});
  cat.being.model={swatType:1};body.endOfUpdate=()=>{};
  target.sound={requestDefaults:{field3a:0,field3c:0,field40:100,field44:100},admit:r=>heard.push(r.id)};
  pushOddballzScript(sprite,[OP.cueCode,7,31,32],body);
  rolls.push(gate);if(pick!==null)rolls.push(pick);rolls.push(100);
  stepOddballzHoldFood(w,1,0,assert.fail,assert.fail);
  assert.deepEqual([cat.attachedType,cat.attachedBall,heard,rolls],[23,66,id===null?[]:[id],[]]);
 }
});

for(const [type,title,id] of [[22,'holding Fire plays its own spray sound',49],[25,'holding the Lollipop plays its own physical sound',95]])
test(title+' at cue seven only below the native contact threshold',()=>{
 for(const roll of [74,75]){
  const {w,cat,target,rolls}=attacking(type),{sprite,body}=cat.being,heard=[];
  Object.assign(w,{retail:true,stage:{width:800,height:600},afterScript(){}});
  cat.being.model={swatType:1};body.endOfUpdate=()=>{};
  target.sound={requestDefaults:{field3a:0,field3c:0,field40:100,field44:100},admit:r=>heard.push(r.id)};
  pushOddballzScript(sprite,[OP.cueCode,7,31,32],body);rolls.push(roll,100);
  stepOddballzHoldFood(w,1,0,assert.fail,assert.fail);
  assert.deepEqual([cat.attachedType,cat.attachedBall,heard,rolls],[type,66,roll===74?[id]:[],[]]);
 }
});

test('holding a Food rejects a Grub already returned to Limbo before advancing the script',()=>{
 const {w,target,owners,cat,transitions}=attacking();
 w.retail=true;target.holder=owners.get(4);
 stepOddballzHoldFood(w,1,0,assert.fail,n=>transitions.push(n));
 assert.deepEqual(transitions,[5]);assert.equal(cat.being.sprite.updates,0);assert.equal(cat.attachedType,0);
});

test('holding a favorite Grub selects wrestling through group seventeen',()=>{
 const {w,cat,target,rolls,transitions}=attacking(9);
 Object.assign(w,{retail:true,stage:{width:800,height:600},afterScript(){}});
 cat.rect={left:25,top:30,right:60,bottom:80};cat.being.model={swatType:1};cat.being.body.endOfUpdate=()=>{};
 cat.field93e5=0; // Calendar update outside the authored fasting schedule.
 cat.field921d=1;cat.sliders[0].value=40;cat.sliders[2].value=20;cat.sliders[7].value=20;
 target.sliders=[null,{setValue(n){this.value=n;}}];rolls.push(100,89,89,0,0,99,0);
 stepOddballzHoldFood(w,1,0,n=>transitions.push(n),assert.fail);
 assert.deepEqual([transitions,cat.attachedType,rolls],[[6],9,[]]);
});

for(const [type,name] of [[17,'Seismo Ball'],[22,'Fire'],[23,'Flavorizer'],[24,'Slime Tube'],[25,'Lollipop']])test('Cat tick dispatches held '+name+' from local five into wrestling on its native 24 roll',()=>{
 const {w,cat,target,rolls}=attacking(type),{sprite,body}=cat.being;
 Object.assign(w,{retail:true,stage:{width:800,height:600},shell:{leftDouble:[0],left:[0],right:[0]},cursorGo(){},afterScript(){}});
 cat.gs.state=1;cat.sm.state=5;cat.sm.entering=1;
 cat.rect={left:25,top:30,right:60,bottom:80};cat.being.model={swatType:1};cat.field93e5=0;
 Object.assign(body,{endOfUpdate(){},alignedFrame(){},defaultGlue:0,ballCount:67});
 sprite.library={actions:Array(582).fill({count:1,start:sprite.any,end:sprite.any,offset:0,glue:0}),pool:[5,OP.startPos,31,32,OP.endPos]};
 // Local 5 declines eating then wrestles. Its leave throws the saved toy
 // before local 6 reattaches the same owner and starts action 540.
 rolls.push(99,89,10,24,128,99,89,99,99,99);
 tickOddballzCat(w);
 assert.deepEqual([cat.gs.state,cat.sm.state,cat.sm.history[0],cat.attachedType,cat.attachedBall],[1,6,6,type,66]);
 assert.deepEqual([cat.field94d1,target.speed,sprite.history[0],rolls],[type,100,540,[]]);
});

for(const [type,name] of [[9,'first Grub'],[10,'second Grub'],[11,'third Grub'],[17,'Seismo Ball'],[22,'Fire'],[23,'Flavorizer'],[24,'Slime Tube'],[25,'Lollipop']])
test('Cat tick carries the held '+name+' in its mouth when the local five carry animation finishes',()=>{
 const {w,cat,target,rolls}=attacking(type),{sprite,body}=cat.being;
 Object.assign(w,{retail:true,stage:{width:800,height:600},shell:{leftDouble:[0],left:[0],right:[0]},cursorGo(){},afterScript(){}});
 cat.gs.state=1;cat.sm.state=5;cat.field94cf=1;cat.field94d1=type;
 cat.being.scriptBounds=cat.rect={left:25,top:30,right:60,bottom:80};cat.being.model={swatType:1};
 Object.assign(body,{endOfUpdate(){},alignedFrame(){},defaultGlue:0,ballCount:67});
 sprite.library={actions:Array(542).fill({count:1,start:sprite.any,end:sprite.any,offset:0,glue:0}),pool:[6,OP.startPos,31,32,33,OP.endPos]};
 attachOddballzCatTarget(w,type,66);trackOddballzCatTarget(w,1);
 rolls.push(99);
 tickOddballzCat(w);
 assert.deepEqual([cat.gs.state,cat.sm.state,cat.attachedType,cat.attachedBall,cat.trackAttachment],[2,9,type,7,1]);
 assert.equal(sprite.history[0],541);
 if(type>=9&&type<=11){
  assert.equal(target.field8235,8);
  // The exit clears the mouth's carry flag only while the Food still owns it.
  if(type===10)target.field8235=5;
  setOddballzGlobal(w,0);
  assert.deepEqual([cat.attachedType,cat.attachedBall,cat.trackAttachment,target.field5f,target.field8235],
   [0,-1,0,0,type===10?5:0]);
 }
});

for(const type of [9,10,11,12,13,22])test('wrestling Food and Fire picks the native action when group nine declines, target '+type,()=>{
 const {w,cat,target,rolls}=attacking(type),{sprite,body}=cat.being;
 Object.assign(w,{retail:true,stage:{width:800,height:600},afterScript(){}});
 cat.rect={left:25,top:30,right:60,bottom:80};cat.being.model={swatType:1};
 Object.assign(body,{endOfUpdate(){},alignedFrame(){},defaultGlue:0,ballCount:67});
 target.sliders=[null,{value:17,setValue(n){this.value=n;}}];
 sprite.library={actions:Array(582).fill({count:1,start:sprite.any,end:sprite.any,offset:0,glue:0}),pool:[5,OP.startPos,31,32,OP.endPos]};
 rolls.push(99,89,99,99,99);
 stepOddballzWrestleMagnet(w,1,0,assert.fail,assert.fail);
 assert.deepEqual([cat.attachedType,cat.attachedBall,cat.field94d1,rolls],[type,66,type,[]]);
 assert.deepEqual([target.sliders[1].value,sprite.history[0]],type===22?[17,540]:[100,581]);
});

for(const [type,name,draw,sound] of [[16,'the Transformer',null,103],[18,'the Gravitron',4,67],[19,'the Atomic Ball on draw zero',0,78],[19,'the Atomic Ball on draw one',1,80],[19,'the Atomic Ball on draw two',2,77],[19,'the Atomic Ball on draw three',3,79],[20,'the Pop Box on an odd draw',1,57],[20,'the Pop Box on an even draw',2,56],[21,'Robo Pogo',3,145]])test('wrestling '+name+' attaches at ball 66, sounds cue seven, and releases the saved target on leave',()=>{
 const {w,cat,target,owners,rolls}=attacking(type),{sprite,body}=cat.being,heard=[];
 if(type===20){target.field61=37;owners.set(37,createOddballzSprite(37));}
 Object.assign(w,{retail:true,stage:{width:800,height:600},afterScript(){}});
 body.endOfUpdate=()=>{};cat.being.model={swatType:0};
 target.sound={requestDefaults:{field3a:0,field3c:0,field40:100,field44:100},admit:r=>heard.push(r.id)};
 pushOddballzScript(sprite,[OP.cueCode,7,31,32],body);rolls.push(74,...(draw===null?[]:[draw]),99);
 stepOddballzWrestleMagnet(w,1,0,assert.fail,assert.fail);
 assert.deepEqual([cat.attachedType,cat.attachedBall,cat.field94d1,heard,rolls],[type,66,type,[sound],[]]);
 if(type===20)assert.equal(owners.get(37).field5f,1);
 cat.sm.next=5;rolls.push(128);
 stepOddballzWrestleMagnet(w,0,1,assert.fail,assert.fail);
 assert.deepEqual([cat.attachedType,target.speed,target.angle,rolls],[0,100,Math.PI/2,[]]);
 if(type===20)assert.equal(owners.get(37).field5f,0);
});

for(const [type,name] of [[18,'Gravitron'],[9,'first Grub'],[10,'second Grub'],[11,'third Grub'],[22,'Fire']])
test(`throwing the ${name} at cue five uses the current yaw, retains the saved look target and finishes in idle`,()=>{
 const {w,cat,target,rolls}=attacking(type),{sprite,body}=cat.being,globals=[];
 Object.assign(w,{retail:true,afterScript(){}});body.endOfUpdate=()=>{};body.alignedFrame=()=>{};
 body.lookPoint=()=>target.middle;body.ballCount=67;body.defaultGlue=0;body.state[9]=64;
 const row={start:sprite.any,end:sprite.any,count:1,glue:0,offset:0};
 sprite.library={actions:Array(815).fill(row),pool:[4,OP.startPos,31,OP.endPos,6,OP.startPos,OP.cueCode,5,32,OP.endPos]};
 sprite.library.actions[814]={...row,offset:4};
 let first;
 w.afterScript=()=>{first??=[cat.attachedBall,cat.attachedType,cat.trackAttachment];cat.targetType=5;};
 stepOddballzThrowMagnet(w,1,0,n=>globals.push(n));
 assert.deepEqual(first,[23,type,1]);assert.deepEqual([...sprite.history.slice(0,3)],[147,147,814]);
 assert.deepEqual([cat.attachedType,target.speed,Math.cos(target.angle),sprite.lookSprite===target],[0,100,-1,true]);
 for(let tick=0;tick<8&&!globals.length;tick++)stepOddballzThrowMagnet(w,0,0,n=>globals.push(n));
 assert.deepEqual(globals,[5]);stepOddballzThrowMagnet(w,0,1,assert.fail);assert.deepEqual(rolls,[]);
});

test('a throw cue and an interrupted wrestle leave a reclaimed Gravitron and its spare at rest',()=>{
 for(const interrupted of [false,true]){
  const {w,cat,target,rolls}=attacking(18),{body,sprite}=cat.being;
  const spare=createOddballzSprite(18);spare.middle.x=1500;
  const other=createOddballzCat();other.middle={...target.middle};
  const second={cat:other},units=[w,second],room={...w,copiedToys:1,toys:new Map([[18,[target,spare]]]),units};
  for(const unit of units)Object.assign(unit,{units,toys:room.toys,copiedToys:1,resolveSprite:createOddballzUnitLookup(room,unit)});
  Object.assign(w,{retail:true,stage:{width:2000,height:600},afterScript(){}});
  Object.assign(body,{endOfUpdate(){},alignedFrame(){},lookPoint:()=>target.middle,ballCount:67,defaultGlue:0});
  cat.being.model={swatType:0};
  function reclaim(){
   assert.equal(cat.attachedSprite,target);
   detachOddballzCatTarget(w);attachOddballzCatTarget(second,18,7);
   assert.equal(second.cat.attachedSprite,target);
   assert.equal(w.resolveSprite(18),spare,'a fresh type lookup now chooses the free copy');
  }
  if(interrupted){
   pushOddballzScript(sprite,[31,32],body);rolls.push(99);
   stepOddballzWrestleMagnet(w,1,0,assert.fail,assert.fail);
   reclaim();cat.sm.next=5;
   stepOddballzWrestleMagnet(w,0,1,assert.fail,assert.fail);
  }else{
   const row={start:sprite.any,end:sprite.any,count:1,glue:0,offset:0};
   sprite.library={actions:Array(815).fill(row),pool:[4,OP.startPos,31,OP.endPos,6,OP.startPos,OP.cueCode,5,32,OP.endPos]};
   sprite.library.actions[814]={...row,offset:4};
   const globals=[];w.afterScript=reclaim;
   stepOddballzThrowMagnet(w,1,0,n=>globals.push(n));
   assert.deepEqual(globals,[5]);
  }
  assert.deepEqual([target.speed,spare.speed,target.field5f,other.attachedSprite===target,rolls],[0,0,1,true,[]]);
 }
});

test('snag pouncing aligns to the Cursor and follows the held Grub only if the Cursor moves',()=>{
 for(const moved of [false,true]){
  const {cat,w,owners,target,transitions,rolls}=attacking();
  const {sprite,body}=cat.being,cursor=createOddballzSprite(5);
  cursor.middle={x:-14,y:327};owners.set(5,cursor);target.held=1;w.retail=true;
  Object.assign(body,{ballCount:67,defaultGlue:0,endOfUpdate(){}});
  sprite.planned=sprite.current=24;sprite.any=0;sprite.table.fill(1);
  sprite.library={actions:Array(341).fill({count:1,start:24,end:24,offset:0,glue:0}),pool:[4,OP.startPos,31,OP.endPos]};
  w.afterScript=()=>{};rolls.push(100,100);
  const step=(enter,leave)=>stepOddballzSnagPounce(w,enter,leave,n=>transitions.push(n),assert.fail);
  step(1,0);
  assert.deepEqual(sprite.alignBall,{set:1,ball:66,x:-14,y:327});
  assert.equal(sprite.history[0],340);assert.deepEqual(transitions,[]);
  if(moved)cursor.middle.y++;
  step(0,0);assert.deepEqual(transitions,[moved?24:11]);
  if(moved)assert.deepEqual([cat.field94b5,cat.field94bb],[target.type,1]);
  assert.equal(target.held,1);assert.deepEqual(rolls,[]);
 }
});
// LP.rdb event 88 can select 196 while the Lollipop remains in the hand.
// Local 10 enters 11 when the hand stays at the point where the Cat aimed.
// QP.rdb rows 140 and 142 both offer response 196 (weight 40) on Fire pickup.
for(const [type,name,cue,contactDraws,contested] of [[22,'Fire',49,[]],[23,'Flavorizer',26,[2]],
 [25,'Lollipop',95,[]],[25,'Lollipop',95,[],true]])
test(contested?'a hanging Cat leaves the released Locopop with its current licker':
 'Cat tick hangs from the '+name+' after a completed snag and transfers the released toy to its paw',()=>{
 const {cat,w,target,rolls}=attacking(type),c=cat.being,{body,sprite}=c;
 c.state=body.state;c.ballz={balls:67,added:0,sizes:new Int16Array(67)};
 c.model={sizeDiffs:new Int16Array(67)};c.rect=cat.rect={left:95,top:195,right:105,bottom:205};
 cat.baseSize={width:10,height:10};w.stage={width:800,height:600};
 c.poseOf=()=>({positions:new Int16Array(67*3),bounds:{left:0,top:0}});
 target.held=1;w.retail=true;w.shell={x:[100],y:[200],leftDouble:[0],left:[1],right:[0]};
 w.cursorGo=()=>{};w.afterScript=()=>{};
 Object.assign(body,{endOfUpdate(){},defaultGlue:0,resolveSprite:w.resolveSprite});
 const sounds=[];target.sound.admit=request=>sounds.push(request.id);
 cat.gs.state=1;cat.sm.state=11;cat.sm.entering=1;
 pushOddballzScript(sprite,[10,11,12],body);rolls.push(...contactDraws);
 tickOddballzCat(w);
 assert.deepEqual([cat.sm.state,target.held,sounds,sprite.fudgers[0].aimDisabled,rolls],[11,1,[cue],false,[]]);
 // Keep the standing pose valid across native 11 leave and 5 enter. A
 // middle-range roll holds the toy in action 500 instead of eating or wrestling.
 target.held=0;cat.sm.entering=0;w.shell.left[0]=0;
 cat.field93e5=0;c.model.swatType=1;
 Object.assign(body,{ballCount:67,alignedFrame(){}});
 sprite.library={actions:Array(501).fill({count:1,start:sprite.any,end:sprite.any,offset:0,glue:0}),pool:[7,OP.startPos,31,32,33,34,OP.endPos]};
 w.random={next:()=>50};
 if(contested){
  const owner=createOddballzCat();owner.lickingLocopop=target;
  w.units=[w,{cat:owner}];
  c.scriptBounds={...c.rect};
  const point={...target.middle};
  tickOddballzCat(w);
  assert.deepEqual([cat.gs.state,cat.sm.state,cat.attachedType,cat.trackAttachment,target.field5f],[5,21,0,0,0]);
  assert.equal(sprite.fudgers[0].aimDisabled,true);
  assert.deepEqual([owner.lickingLocopop===target,target.speed,target.middle],[true,0,point]);
  return;
 }
 tickOddballzCat(w);
 assert.deepEqual([cat.sm.state,cat.attachedType,cat.attachedBall,cat.trackAttachment],[5,type,66,1]);
 const before=sprite.updates;tickOddballzCat(w);
 assert.ok(sprite.updates>before);
 assert.deepEqual([cat.sm.state,cat.attachedType,target.held],[5,type,0]);
});
for(const type of [12,13])test('Cat tick snags held eye '+type+' at the stationary hand and takes it back on release',()=>{
 const {cat,w,target,owners}=attacking(type),c=cat.being,{body,sprite}=c;
 c.state=body.state;c.ballz={balls:67,added:0,sizes:new Int16Array(67)};
 c.model={sizeDiffs:new Int16Array(67)};c.rect=cat.rect={left:95,top:195,right:105,bottom:205};
 c.poseOf=()=>({positions:new Int16Array(201),bounds:{left:0,top:0}});
 cat.baseSize={width:10,height:10};w.stage={width:800,height:600};
 Object.assign(body,{defaultGlue:0,endOfUpdate(){},resolveSprite:w.resolveSprite,ballCount:67,alignedFrame(){}});
 sprite.library={actions:Array(716).fill({count:1,start:sprite.any,end:sprite.any,offset:0,glue:0}),
  pool:[7,OP.startPos,31,32,33,34,OP.endPos]};
 w.retail=true;w.shell={x:[100],y:[200],leftDouble:[0],left:[1],right:[0]};
 w.cursorGo=()=>{};w.afterScript=()=>{};w.random={next:()=>50};
 const fear={setValue(value){this.value=value;}};
 target.sliders=[null,fear];target.held=1;
 owners.get(5).middle={x:100,y:200};
 // Directed end of action 340: the aim stored by local 10 still matches the cursor.
 cat.gs.state=1;cat.sm.state=10;cat.sm.entering=0;cat.field93a5=100;cat.field93a7=200;
 tickOddballzCat(w);
 assert.deepEqual([cat.sm.state,target.held,cat.attachedType,sprite.swing===target],[11,1,0,true]);
 target.held=0;w.shell.left[0]=0;
 tickOddballzCat(w);
 assert.ok(cat.sm.history.includes(5));
 assert.deepEqual([cat.attachedType,cat.attachedBall,cat.trackAttachment,fear.value],[type,66,1,100]);
});
test('a Cat snagging the bare hand follows its next position without taking a toy into its paw',()=>{
 const {cat,w,owners,rolls}=attacking(),c=cat.being,{body,sprite}=c;
 const hand=createOddballzSprite(5);owners.set(5,hand);
 c.state=body.state;c.state[0x15]=256;
 c.ballz={balls:67,added:0,sizes:new Int16Array(67)};c.ballz.sizes[22]=21;
 c.model={sizeDiffs:new Int16Array(67)};c.rect=cat.rect={left:10,top:20,right:60,bottom:70};
 const positions=new Int16Array(67*3);positions[66]=3;positions[67]=7;
 c.poseOf=()=>({positions,bounds:{left:0,top:0}});
 w.retail=true;w.stage={width:800,height:600};w.afterScript=()=>{};w.cursorGo=()=>{};
 w.shell={x:[110],y:[120],leftDouble:[0],left:[0],right:[0]};
 Object.assign(body,{defaultGlue:0,endOfUpdate(){},resolveSprite:w.resolveSprite,ballCount:67,alignedFrame(){}});
 // Local 2 explicitly considers the cursor held. Once the aimed-at hand
 // stays still for action 340, 10b0:1289 enters local 11 with target 5.
 cat.targetType=5;cat.gs.state=1;cat.sm.state=11;cat.sm.entering=1;
 // The snag action has finished. The bare-hand hang consumes its normal
 // continuation and drift rolls, then plays action 342.
 sprite.library={actions:Array(343).fill({count:1,start:sprite.any,end:sprite.any,offset:0,glue:0}),
  pool:[7,OP.startPos,31,32,33,34,OP.endPos]};
 rolls.push(50,4);
 hand.middle={x:110,y:120};tickOddballzCat(w);
 assert.deepEqual(c.publishedRect,{left:107,top:123,right:157,bottom:173});
 assert.equal(sprite.swing,hand);assert.equal(sprite.history[0],342);
 cat.sm.entering=0;
 w.shell.x[0]=143;w.shell.y[0]=101;hand.middle={x:143,y:101};
 tickOddballzCat(w);
 assert.deepEqual(c.publishedRect,{left:140,top:104,right:190,bottom:154});
 assert.deepEqual([cat.sm.state,cat.attachedType,rolls],[11,0,[]]);
});
test('hanging from the Slime tube plays its four-way physical sound once on entry',()=>{
 for(const [draw,id] of [[0,111],[1,112],[2,113],[3,114],[-1,111]]){
  const {cat,w,target,rolls}=attacking(24),c=cat.being,{body,sprite}=c;
  c.state=body.state;c.ballz={balls:67,added:0,sizes:new Int16Array(67)};
  c.model={sizeDiffs:new Int16Array(67)};c.rect={left:0,top:0,right:10,bottom:10};
  c.poseOf=()=>({positions:new Int16Array(67*3),bounds:{left:0,top:0}});
  target.held=1;w.retail=true;w.shell={x:[10],y:[20]};w.afterScript=()=>{};
  body.endOfUpdate=()=>{};body.defaultGlue=0;body.resolveSprite=w.resolveSprite;
  const sounds=[];
  target.sound={requestDefaults:{},admit(request,shell){assert.equal(shell,w.shell);sounds.push(request.id);}};
  pushOddballzScript(sprite,[10,11,12],body);
  rolls.push(draw);
  stepOddballzHangFromTarget(w,1,0,assert.fail,assert.fail);
  stepOddballzHangFromTarget(w,0,0,assert.fail,assert.fail);
  assert.deepEqual(sounds,[id]);assert.deepEqual(rolls,[]);
  if(draw===0){
   // 10b0:1480 routes a released Tube to hold rather than feeding on the Cat's fasting schedule.
   cat.field93e5=1;target.held=0;
   const next=[];stepOddballzHangFromTarget(w,0,0,n=>next.push(n),assert.fail);
   assert.deepEqual([next,cat.attachedType,cat.attachedBall,target.field7f73],[[5],24,66,100]);
  }
 }
});

test('releasing the Slime Tube from a hanging Cat keeps it on ball 66 until the feeding transition finishes',()=>{
 const {cat,w,target}=attacking(24),c=cat.being,{sprite,body}=c;
 c.state=body.state;c.ballz={balls:67,added:0,sizes:new Int16Array(67)};c.model={sizeDiffs:new Int16Array(67)};
 w.retail=true;w.afterScript=()=>{};body.endOfUpdate=()=>{};body.defaultGlue=0;
 cat.field93e5=0;target.held=0;
 const changes=[];stepOddballzHangFromTarget(w,false,false,next=>changes.push(next),assert.fail);
 assert.deepEqual([changes,cat.attachedType,cat.attachedBall],[[12],24,66]);
 cat.sm.next=12;
 // Supply two pose frames for the transition before local 11 queues throwMe on exit.
 pushOddballzScript(sprite,[7,8],body);
 stepOddballzHangFromTarget(w,false,true,assert.fail,assert.fail);
 const ownership=()=>[cat.attachedType,cat.attachedBall,cat.trackAttachment,target.field5f];
 assert.deepEqual(ownership(),[24,66,1,1]);
 stepOddballzReleasedTube(w,true,false,next=>changes.push(next));
 assert.deepEqual(ownership(),[24,66,1,1]);
 for(let tick=0;tick<3&&changes.length===1;tick++)stepOddballzReleasedTube(w,false,false,next=>changes.push(next));
 assert.deepEqual([changes,cat.field94ed,ownership()],[[12,3],1,[0,-1,0,0]]);
});

test('a Cat hanging from a held Grub aligns ball 22 to the pointer with its pre-step diameter',()=>{
 const {cat,w,target}=attacking(),c=cat.being,{body,sprite}=c;
 c.state=body.state;c.state[0x15]=256;
 c.ballz={balls:67,added:0,sizes:new Int16Array(67)};c.ballz.sizes[22]=21;
 c.model={sizeDiffs:new Int16Array(67)};
 c.rect={left:10,top:20,right:60,bottom:70};
 const positions=new Int16Array(67*3);positions[66]=3;positions[67]=7;
 c.poseOf=()=>({positions,bounds:{left:0,top:0}});
 target.held=1;w.retail=true;w.shell={x:[110],y:[120]};
 w.afterScript=()=>{c.ballz.sizes[22]=100;};body.endOfUpdate=()=>{};body.defaultGlue=0;
 pushOddballzScript(sprite,[10,11,12],body);
 stepOddballzHangFromTarget(w,0,0,assert.fail,assert.fail);
 assert.deepEqual(c.publishedRect,{left:107,top:123,right:157,bottom:173});
 assert.equal(target.held,1);
 target.held=0;
 const next=[];stepOddballzHangFromTarget(w,0,0,n=>next.push(n),assert.fail);
 assert.deepEqual([cat.attachedType,cat.attachedBall,cat.trackAttachment,next],[9,66,1,[5]]);
 cat.sm.next=5;stepOddballzHangFromTarget(w,0,1,assert.fail,assert.fail);
 assert.equal(cat.attachedType,9);
});
test('pouncing redirects the wrong pose before RNG and predicts the loose Grub from its heading',()=>{
 const f=attacking(),{cat,target,w}=f,{sprite,body}=cat.being;
 const step=()=>stepOddballzPouncing(w,1,0,assert.fail,n=>f.transitions.push(n));
 cat.being.model={swatType:1};sprite.current=1;step();
 assert.deepEqual(f.transitions,[5]);
 sprite.planned=sprite.current=24;sprite.any=0;sprite.trace=[];sprite.table.fill(1);sprite.tableIndex=0;
 sprite.library={actions:Array(800).fill({count:1,start:24,end:24,offset:0,glue:0}),pool:[4,OP.startPos,31,OP.endPos]};
 Object.assign(body,{ballCount:67,defaultGlue:0,stage:{width:800,height:600},endOfUpdate(){}});
 target.state=new Int16Array(10);target.field8235=0;target.state[9]=64;w.afterScript=()=>{};
 f.rolls.push(50,100,100);step();
 assert.deepEqual([cat.field93a5,cat.field93a7],[649,200]);
 assert.deepEqual(sprite.alignBall,{set:1,ball:7,x:649,y:200});
 assert.deepEqual(f.rolls,[]);
});
test('pounce contact snapshots the Cat rectangle, rejects an empty intersection and skips an inactive Grub',()=>{
 const {cat,target,w}=attacking();
 cat.rect={left:100,top:100,right:200,bottom:200};cat.being.model={swatType:0};
 const positions=new Int16Array(3*67);positions[3*23]=10;positions[3*23+1]=20;
 let poses=0;cat.being.poseOf=()=>{poses++;cat.rect.left=500;return {positions,bounds:{left:0,top:0}};};
 target.sm={state:1};assert.equal(oddballzPounceContact(w),false);assert.equal(poses,0);
 target.sm.state=0;target.rect={left:179,top:159,right:200,bottom:200};
 assert.equal(oddballzPounceContact(w),true);assert.equal(poses,2);
 cat.rect.left=100;target.rect.left=180;assert.equal(oddballzPounceContact(w),false);
 cat.rect.left=100;target.rect.left=target.rect.right=120;assert.equal(oddballzPounceContact(w),false);
});
test('eating a Grub records its authored bite cue on the following tick before advancing the Cat script',()=>{
 const {cat,w,target}=attacking(),{sprite,body}=cat.being,log=[];
 Object.assign(body,{ballCount:67,stage:{width:800,height:600},endOfUpdate(){}});
 cat.field9223=target.field7f71=42;cat.sliders[9].value=70;
 for(const index of [4,11,9])cat.sliders[index].add=function(n){log.push([index,n]);this.value+=n;};
 w.event=n=>log.push(['event',n]);w.brain={recordEvent:(id,detail)=>log.push(['brain',id,detail])};
 w.afterScript=()=>log.push('frame');
 pushOddballzScript(sprite,[OP.cueCode,4,31,32,33],body);
 stepOddballzGrubEating(w,0,0,assert.fail);assert.deepEqual(log,['frame']);
 stepOddballzGrubEating(w,0,0,assert.fail);
 assert.deepEqual(log,['frame',['event',24],['brain',24,42],[4,5],[11,5],[9,7],'frame']);
 assert.ok(cat.events.includes(173));
 sprite.reverseTrack=1;stepOddballzGrubEating(w,0,1,assert.fail);assert.equal(sprite.reverseTrack,0);
});
test('a second creature cannot bite a Grub another creature caught before its eating cue',()=>{
 for(const type of [9,10,11]){
  const {cat,w,target,owners}=attacking(type),{sprite,body}=cat.being;
  const carrier=createOddballzCat(),other={cat:carrier,resolveSprite:w.resolveSprite};
  other.units=w.units=[other,w];attachOddballzCatTarget(other,type,7);
  target.field8235=8;const globals=[];
  const step=enter=>stepOddballzGrubEating(w,enter,0,n=>globals.push(n));
  step(1);
  sprite.cues=4;step(0); // Paw-to-mouth transfer.
  sprite.cues=1|16;step(0); // Swallow and record the bite.
  assert.deepEqual(globals,[5,5,5]);assert.equal(sprite.updates,0);
  assert.equal(carrier.attachedSprite,target);assert.equal(cat.attachedType,0);
  assert.deepEqual([target.shown,target.holder,target.field5f,target.field8235],[1,null,1,8]);
  // After the carrier releases it, the same transfer cue can take the Grub.
  detachOddballzCatTarget(other);sprite.cues=4;w.afterScript=()=>{};
  Object.assign(body,{ballCount:67,stage:{width:800,height:600},endOfUpdate(){}});
  pushOddballzScript(sprite,[31,32],body);step(0);
  assert.equal(cat.attachedSprite,target);assert.equal(cat.attachedBall,7);
  // If it already returned to the Jar before a delayed swallow, there is no second bite.
  detachOddballzCatTarget(w);target.holder=owners.get(4);sprite.cues=1|16;step(0);
  assert.equal(globals.at(-1),5);assert.equal(target.holder,owners.get(4));
 }
});

test('eating rejects a returned Grub before scheduling the mouth animation',()=>{
 const {cat,w,target,owners,transitions}=attacking();target.holder=owners.get(4);
 stepOddballzGrubEating(w,1,0,n=>transitions.push(n));
 assert.deepEqual(transitions,[5]);assert.equal(cat.being.sprite.updates,0);
});

for(const [type,name,event] of [[16,'Transformer',62],[18,'Magnet',83],[19,'Atomic Ball',106],[20,'Pop Box',115]])test('local 7 hands the hidden '+name+' to the Cat and records event '+event+' at the authored bite cue',()=>{
 const {w,cat,owners}=attacking(),toy=createOddballzSprite(type),{body,sprite}=cat.being;
 cat.targetType=type;owners.set(8,cat);owners.set(type,toy);
 Object.assign(body,{ballCount:67,stage:{width:800,height:600},endOfUpdate(){}});
 const log=[],before=cat.sliders.map(s=>s.value);
 w.brain={recordEvent:(id,detail)=>log.push([id,detail])};
 w.event=id=>{assert.equal(toy.shown,0);assert.equal(toy.holder,cat);log.push(id);};
 w.afterScript=()=>log.push('frame');
 pushOddballzScript(sprite,[OP.cueCode,2,30,OP.cueCode,0,OP.cueCode,4,31,32,33],body);
 for(let i=0;i<2;i++)stepOddballzGrubEating(w,0,0,assert.fail);
 assert.deepEqual([cat.attachedType,cat.attachedBall,toy.field5f],[type,7,1]);
 stepOddballzGrubEating(w,0,0,assert.fail);
 assert.deepEqual(log,['frame','frame',event,[event,-1],'frame']);
 assert.deepEqual([cat.attachedType,cat.attachedBall,toy.field5f],[0,-1,0]);
 assert.deepEqual(cat.sliders.map(s=>s.value),before);
});
test('attacking a nearby loose Grub enters stalking below 600 pixels without consuming it',()=>{
 const f=attacking();f.cat.field94b1=7;f.cat.field94b5=11;
 f.step(1,0);f.step(0,0);
 assert.deepEqual([f.cat.field9737,f.cat.field9739,f.cat.field973b],[15,15,15]);
 assert.deepEqual(f.transitions,[['local',2]]);
 assert.deepEqual([f.cat.field94b1,f.cat.field94b5,f.target.holder],[7,11,null]);
});
test('the retail stalking prelude keeps its animation at 600 pixels and interrupts when the player moves Robo Pogo closer',()=>{
 const {w,cat,target}=attacking(21),{sprite,body}=cat.being;
 Object.assign(w,{retail:true,stage:{width:1280,height:757},shell:{leftDouble:[0],left:[0],right:[0]},cursorGo(){},afterScript(){}});
 Object.assign(body,{endOfUpdate(){},alignedFrame(){},defaultGlue:0,ballCount:67,stage:w.stage,lookPoint:()=>target.middle});
 cat.being.model={headLimits:{tilt:[-16,30]}};cat.gs.state=1;cat.sm.state=1;
 sprite.current=sprite.planned=24;target.held=1;target.middle.x=700;
 // Interruptions are disabled at entry. +70(1) finishes the active
 // segment up to its next interruptionsEnable before discarding later poses.
 pushOddballzScript(sprite,[40,41,42,OP.interruptionsEnable,43,44,45],body);
 const remaining=()=>Array.from(sprite.levels[0].words.subarray(sprite.levels[0].pos,sprite.levels[0].top));
 tickOddballzCat(w);
 assert.deepEqual([cat.sm.state,body.state[0]],[1,40]);
 assert.ok(remaining().includes(43));
 target.middle.x--;tickOddballzCat(w);
 assert.deepEqual([cat.sm.state,body.state[0]],[1,41]);
 assert.deepEqual(remaining().slice(0,2),[42,OP.interruptionsEnable]);
 assert.ok(!remaining().includes(43));
});
test('attacking redirects Limbo and shelved targets before any distance check',()=>{
 for(const [type,holder,global] of [[9,4,5],[9,1,15],[9,3,15],[1,null,15]]){
  const f=attacking(type);
  if(holder!==null)f.target.holder=f.owners.get(holder);
  f.step(1,0);assert.deepEqual(f.transitions,[['global',global]]);
 }
});
test('attacking at 600 pixels chooses movement while the GrubJar bypasses prediction',()=>{
 const f=attacking();f.target.middle.x=700;f.rolls.push(50);f.step(1,0);
 assert.deepEqual([f.cat.field94b1,f.cat.field94bb,f.cat.field94b5],[0,1,9]);
 assert.deepEqual(f.transitions,[['local',24]]);assert.deepEqual(f.rolls,[]);
 const jar=attacking(15);jar.cat.field94bb=0;jar.step(1,0);
 assert.deepEqual([jar.cat.field94b1,jar.cat.field94bb,jar.cat.field94b5],[0,0,15]);
 assert.deepEqual(jar.transitions,[['local',24]]);
});
test('a Cat at the loose Grub Jar aligns its action or watches according to the real Shelf and Grub option',()=>{
 for(const [open,manualSetting,roll,aligned] of [[1,0,49,true],[1,0,50,false],[0,0,null,false],[1,1,null,false]]){
  const {w,cat,target,owners,rolls,transitions}=attacking(15),{sprite,body}=cat.being;
  Object.assign(w,{retail:true,shell:{field436:manualSetting},afterScript(){}});
  owners.get(1).field7f73=open;
  cat.baseSize={width:100,height:80};
  Object.assign(body,{endOfUpdate(){},alignedFrame(){},defaultGlue:0,ballCount:67,
   stage:{width:800,height:600},lookPoint:()=>cat.middle});
  sprite.trace=[];sprite.library={actions:Array(606).fill({count:1,start:sprite.any,end:sprite.any,offset:0,glue:0}),
   pool:[6,OP.startPos,31,32,33,OP.endPos]};
  if(roll!==null)rolls.push(roll);
  const tick=enter=>stepOddballzGrubJarInteraction(w,enter,false,id=>transitions.push(id));
  tick(true);
  assert.deepEqual(sprite.trace.filter(([verb])=>verb==='play').map(([,id])=>id),aligned?[292,404,294,605]:[586]);
  assert.equal(sprite.lookSprite,target);assert.equal(body.state[0],31);
  assert.deepEqual([cat.field93a3,rolls,transitions],[Number(aligned),[],[]]);
  if(aligned)assert.deepEqual([cat.field93a5,cat.field93a7,cat.field93a9,cat.field94d3,cat.field94d5],[724,220,64,699,200]);
  target.middle.x++;rolls.push(0);
  tick(false);
  if(!aligned){
   assert.deepEqual(transitions,[],'watching finishes its action even if the Jar moves');
   for(let i=0;i<8&&!transitions.length;i++)tick(false);
  }
  assert.deepEqual([transitions,cat.approach,rolls],[[7],{target:5,action:147,repeats:1,mode:1},[]]);
 }
});
test('attack predicate one completes the random draws for predicate eight even when their answers differ',()=>{
 for(const [id,expected] of [[1,false],[8,true]]){
  const f=attacking();f.cat.sliders[0].value=49;
  f.rolls.push(10,49,24);
  assert.equal(oddballzAttackPredicate(f.w,id),expected);
  assert.deepEqual(f.rolls,[]);
 }
});
test('stalking chooses the opposite stage corner from the live target or two random axes',()=>{
 for(const [x,y,corner,angle] of [[399,299,4,64],[400,299,3,-64],[399,300,2,64],[400,300,1,-64]]){
  const f=attacking();f.cat.baseSize={width:75,height:55};f.w.stage={width:800,height:600};
  f.target.middle={x,y};f.rolls.push(50);selectOddballzStalkingPoint(f.w,9);
  assert.deepEqual([f.cat.field93a5,f.cat.field93a7,f.cat.field94bf,f.cat.field929f],
   [x<400?763:37,y<300?546:54,corner,angle]);
 }
 const f=attacking();f.cat.baseSize={width:75,height:55};f.w.stage={width:800,height:600};f.rolls.push(50,49,49);
 selectOddballzStalkingPoint(f.w,0);assert.deepEqual([f.cat.field94bf,f.cat.field929f,f.rolls],[3,128,[]]);
});
test('stalking a nearby released Grub advances to pouncing, and a held one can enter snag pouncing',()=>{
 for(const [held,state] of [[0,3],[1,10]]){
  const f=attacking(),{cat}=f,{sprite,body}=cat.being;
  cat.baseSize={width:60,height:60};f.w.stage={width:800,height:600};
  f.target.middle={x:50,y:200};f.target.held=held;
  cat.sliders[7].value=0;cat.sliders[0].value=0;cat.sliders[14].value=100;
  sprite.planned=sprite.current=24;
  Object.assign(body,{stage:f.w.stage,lookPoint:()=>cat.middle,endOfUpdate(){}});
  f.w.afterScript=()=>{};cat.being.model={headLimits:{tilt:[-16,30]}};
  f.rolls.push(10,100);if(held)f.rolls.push(74);
  stepOddballzStalking(f.w,1,0,n=>f.transitions.push(n),assert.fail);
  assert.deepEqual([cat.field94c9,sprite.fudgers[4].min,sprite.updates,f.transitions,f.rolls],[-1,0,1,[state],[]]);
  stepOddballzStalking(f.w,0,1,assert.fail,assert.fail);assert.equal(sprite.fudgers[4].min,-16);
 }
});
