import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync,readFileSync} from 'node:fs';
import {createOddballzBrain} from '../../web/oddballz/brain.js';
import {stepOddballzSprayReaction} from '../../web/oddballz/sprayed.js';
import {tryOddballzIdlePetting,updateOddballzPettingCoat,updateOddballzCursorMotion} from '../../web/oddballz/cat-petting-input.js';
import {createOddballzScriptSprite,pushOddballzScript,readOddballzScripts,ODDBALLZ_OPCODES as OP} from '../../web/oddballz/script.js';
import {readOddballzBallzHeader,readOddballzBallzFrames} from '../../web/oddballz/ballz.js';
import {createOddballzScriptFudgers} from '../../web/oddballz/fudger.js';
import {createOddballzCursor,playOddballzCursor,resetOddballzCursor} from '../../web/oddballz/cursor.js';
import {createOddballzSprite} from '../../web/oddballz/egg.js';
import {pointOddballzPhysicalToy} from '../../web/oddballz/grub-jar.js';
import {pointOddballzCreature} from '../../web/oddballz/pointer.js';
import {createOddballzCreatureView} from '../../web/oddballz/units.js';
import {presentOddballzLocopop} from '../../web/oddballz/suckling.js';
import {createOddballzPointer,createOddballzShell,sampleOddballzShell} from '../../web/oddballz/input.js';
import {checkOddballzCreaturePickup,createOddballzStateMachine,setOddballzGlobal,tickOddballzCat} from '../../web/oddballz/states.js';
import {attachOddballzCatTarget,trackOddballzCatTarget} from '../../web/oddballz/cat-attachment.js';
import {stepOddballzBeginPetting,stepOddballzActivePetting,oddballzPettingContactBroken,oddballzPettingDistance} from '../../web/oddballz/petting.js';

function fixture(){
 const order=Int16Array.from({length:67},(_,i)=>i),pose={bounds:{left:0,top:0},positions:new Int16Array(67*3),radii:new Int16Array(67).fill(1)};
 for(let i=0;i<67;i++)pose.positions[i*3]=i*2;
 const changes=[],cat={field7e53:1,middle:{x:3,y:3},z:0,gs:{state:5},sm:{state:21},field9737:2,field9739:3,field973b:4,field973d:5,
  sliders:Array.from({length:15},(_,i)=>({center:i===0?49:50,add(amount){changes.push([i,amount]);}})),
  being:{sprite:createOddballzScriptSprite({next:()=>1}),body:{ballCount:67,defaultGlue:0},rect:{left:0,top:0,right:134,bottom:4},
   model:{extraFuzz:new Int16Array(100),drawOmitted:new Uint8Array(67),omitted:new Uint8Array(67)},ballz:{balls:67,added:0},drawState:{order},poseOf:()=>pose}};
 const w={cat,list:[{field5b:0,held:1},cat],held:1,shell:{left:[1,1],x:[0,0],y:[0,0]},
  resolveSprite(type){assert.equal(type,1);return{rect:{left:3,top:3,right:10,bottom:10}};}};
 return {w,cat,changes};
}
function motionFixture(){
 const {w,cat}=fixture(),middle={x:0,y:0},events=[];
 Object.assign(cat,{field93ab:0,cursorDirections:new Int16Array(20),field93d5:0,field93d7:0,field93d9:0,field917b:0,type:8});
 let reads=0;
 w.resolveSprite=type=>{assert.equal(type,5);reads++;return {middle};};
 const tick=()=>updateOddballzCursorMotion(w,(owner,id)=>{assert.equal(owner,cat);events.push(id);},
  (world,id)=>{assert.equal(world,w);events.push(['expire',id]);});
 return {w,cat,middle,events,tick,reads:()=>reads};
}
test('cursor motion takes twenty signed quadrant samples then classifies on a separate tick',()=>{
 const f=motionFixture();f.w.shell.left.fill(0);
 for(const [x,y] of [[-1,-1],[0,-2],[-1,0],[-1,0]]){Object.assign(f.middle,{x,y});f.tick();}
 assert.deepEqual([...f.cat.cursorDirections.slice(0,4)],[0,1,2,3]);
 assert.deepEqual([f.cat.field93ab,f.cat.field93d5,f.cat.field93d7,f.cat.field93d9],[4,-1,0,1]);
 for(let i=4;i<21;i++)f.tick();
 assert.deepEqual([f.reads(),f.cat.field93ab,f.cat.field917b,f.cat.field93d9],[20,0,0,17]);
 for(let i=0;i<21;i++)f.tick();
 assert.deepEqual([f.reads(),f.cat.field917b,f.events],[40,1,[]]);
 f.cat.field93d9=2519;f.tick();assert.deepEqual(f.events,[0x15]);
 f.cat.field93d9=32767;f.tick();assert.equal(f.cat.field93d9,-32768);assert.deepEqual(f.events,[0x15]);
});
test('cursor motion requires ten short-run changes and the first eligible held owner determines the event',()=>{
 for(const [changes,type,expected] of [[9,0,[]],[10,0,[0x10]],[19,9,[0x17]],[19,24,[0x33]],[19,15,[]]]){
  const f=motionFixture();
  f.w.list.unshift({type:19,field5b:0,held:1},{type,field5b:1,held:Number(type!==0)},{type:16,field5b:1,held:Number(type!==0)});
  for(let i=0;i<20;i++){f.middle.x+=Math.min(i,changes)%2?-1:1;f.tick();}
  f.tick();assert.deepEqual(f.events,expected);assert.equal(f.cat.field917b,0);
 }
});
test('cursor motion vetoes shake responses during petting and prioritizes held Cat full-strength effects',()=>{
 for(const [global,local,reason,expected] of [[6,21,0,[]],[5,0x36,0,[]],[5,0x4f,0x5b,[]],[5,21,0,[['expire',0x25]]]]){
  const f=motionFixture();f.cat.gs.state=global;f.cat.sm.state=local;f.cat.field9273=reason;f.cat.field5b=1;f.cat.held=1;
  f.cat.being.sprite.fudgers=createOddballzScriptFudgers();f.cat.being.sprite.fudgers[50].value=100;f.cat.being.sprite.fudgers[51].value=100;
  for(let i=0;i<20;i++){f.middle.x=i%2?-1:0;f.tick();}f.tick();
  assert.deepEqual(f.events,expected);assert.equal(f.cat.field94df,expected.length?1:undefined);
 }
});
test('a press on overlapping coats rewards only the front creature until the hand releases',()=>{
 const a=fixture(),b=fixture(),cats=[a.cat,b.cat],shell=createOddballzShell({width:400,height:300}),pointer=createOddballzPointer();
 const shelf={rect:{left:200,top:200,right:300,bottom:250}},limbo={type:4};
 const world={shell,held:0,list:cats,resolveSprite:type=>type===1?shelf:limbo};
 const units=world.units=cats.map((cat,i)=>{
  Object.assign(cat,{type:8,held:0,field5b:1,field7e53:0,timedEmotions:new Int16Array(20).fill(-1),learningCooldown:0,emotionCooldown:0});
  cat.being.publishedRect=cat.being.rect;
  return createOddballzCreatureView(world,i,view=>{view.cat=cat;});
 });
 const stroked=[];
 function update(front){
  sampleOddballzShell(shell,pointer);
  pointOddballzCreature(units[front]);pointOddballzCreature(units[1-front]);
  if(shell.left[0])for(const unit of units)tryOddballzIdlePetting(unit,(w,id)=>{assert.equal(id,6);stroked.push(w.unit);});
 }
 pointer.moveTo(0,0);pointer.leftDown();update(1);
 assert.deepEqual(cats.map(cat=>cat.field7e53),[0,1]);assert.deepEqual(stroked,[1]);
 assert.deepEqual([a.changes.length,b.changes.length],[0,6]);
 pointer.leftUp();update(1);assert.equal(world.held,0);
 pointer.leftDown();update(0);
 assert.deepEqual(cats.map(cat=>cat.field7e53),[1,0]);assert.deepEqual(stroked,[1,0]);
 assert.deepEqual([a.changes.length,b.changes.length],[6,6]);
});

test('an idle held-left hit with no pointer movement reinforces and clears the script before global six',()=>{
 const {w,cat,changes}=fixture();let called=0;
 tryOddballzIdlePetting(w,(world,id)=>{
  assert.equal(world,w);assert.equal(id,6);called++;
  assert.deepEqual([...cat.petBalls],[-1,-1,-1]);assert.deepEqual([...cat.petStrengths],[0,0,0]);
  assert.deepEqual(changes,[[0,-2],[2,3],[3,4],[5,5],[7,-15],[11,15]]);assert.ok(cat.being.sprite.levels[0].top>0);
  assert.equal(cat.field9457,0);
 });
 assert.equal(called,1);
});
test('idle petting rewards the active learning packet before clearing its ID and adjusting traits',()=>{
 const {w,cat,changes}=fixture();
 const packet=[9,25,252,-1,-1,99,1];
 cat.learningPacket=packet;cat.learningCooldown=1;cat.being.model.learningRate=5;
 Object.defineProperty(cat,'field9295',{get:()=>packet[2],set:value=>{packet[2]=value;}});
 let rewards=0;
 w.brain={reinforceResponse(active,rate){
  assert.equal(active,packet);assert.equal(active[2],252);assert.equal(rate,5);
  assert.deepEqual(changes,[]);rewards++;
 }};
 for(let i=0;i<2;i++)tryOddballzIdlePetting(w,()=>{
  assert.equal(cat.field9295,-1);assert.equal(changes.length,6*(i+1));
 });
 assert.equal(rewards,1);assert.equal(cat.learningCooldown,1);
});
for(const global of [5,3])test('backmost Shelf bounds, a held physical owner, and an excluded ball veto '+(global===3?'feeding':'idle')+' entry',()=>{
 for(const variant of ['shelf','owner','ball','left']){
  const {w,cat,changes}=fixture();
  cat.gs.state=global;
  if(global===3){cat.sm.state=25;cat.targetType=24;}
  if(variant==='shelf')cat.z=-20000;
  if(variant==='owner')w.list.push({type:9,field5b:1,held:1});
  if(variant==='ball')w.shell.x[0]=130;
  if(variant==='left')w.shell.left[0]=0;
  tryOddballzIdlePetting(w,()=>assert.fail(variant));
  assert.deepEqual(changes,[]);assert.equal(cat.petBalls,undefined);
 }
});
test('a free coat stroke can interrupt the walk to the funnel until the jump begins',()=>{
 for(const local of [24,25,85])for(const occupied of [false,true]){
  const {w,cat}=fixture(),transitions=[];
  cat.gs.state=28;cat.sm.state=local;cat.targetType=1;
  if(occupied)w.list.push({field5b:1,held:1});
  tryOddballzIdlePetting(w,(_,next)=>transitions.push(next));
  assert.deepEqual(transitions,local===85||occupied?[]:[6],`local ${local}, hand occupied ${occupied}`);
 }
});
test('attacking uses the same free-hand coat gate across its phases',()=>{
 // The caller checks live Grubs before it reaches this receiver.
 const phases=[[1,16],[2,16],[3,16],[5,19],[6,16],[7,9],[7,19],[8,16],[10,5],[11,24],[12,24],[13,15],
  [24,15],[25,15],[26,16],[36,5],[80,12]];
 for(const [local,target] of phases)for(const occupied of [false,true]){
  const {w,cat}=fixture();cat.gs.state=1;cat.sm.state=local;cat.targetType=target;
  if(occupied)w.list.push({type:16,field5b:1,held:1});
  const transitions=[];tryOddballzIdlePetting(w,(_,next)=>transitions.push(next));
  assert.deepEqual(transitions,occupied?[]:[6],`local ${local}, target ${target}`);
 }
});
test('a free coat stroke interrupts a bare-hand snag',()=>{
 for(const occupied of [false,true]){
  const {w,cat}=fixture(),transitions=[];
  cat.gs.state=1;cat.sm.state=11;cat.targetType=5;
  if(occupied)w.list.push({type:16,field5b:1,held:1});
  tryOddballzIdlePetting(w,(_,next)=>transitions.push(next));
  assert.deepEqual(transitions,occupied?[]:[6]);
 }
});
test('the five object-collection activities admit a free coat stroke and retain the occupied-hand veto',()=>{
 for(const global of [24,30,31,32,42])for(const occupied of [false,true]){
  const {w,cat}=fixture();cat.gs.state=global;cat.sm.state=25;
  if(occupied)w.list.push({field5b:1,held:1});
  const transitions=[];tryOddballzIdlePetting(w,(_,next)=>transitions.push(next));
  assert.deepEqual(transitions,occupied?[]:[6],String(global));
 }
});

test('a free coat stroke interrupts a mouth carry and drops the Transformer where it was carried',()=>{
 const {w,cat}=fixture(),{sprite,body}=cat.being;
 const gun=createOddballzSprite(16),shelf=w.resolveSprite(1),tips=[];
 const owners=new Map([[1,shelf],[3,createOddballzSprite(3)],[16,gun],[30,{showTip:id=>tips.push(id)}]]);
 w.resolveSprite=id=>owners.get(id);w.retail=true;w.afterScript=()=>{};
 cat.gs=createOddballzStateMachine();cat.gs.state=2;
 cat.sm=createOddballzStateMachine();cat.sm.state=9;cat.targetType=16;cat.attachmentBounds={};
 cat.being.scriptBounds=cat.being.rect;body.state=new Int16Array(0x5cc);body.endOfUpdate=()=>{};
 gun.holder=null;gun.rect={left:76,top:20,right:88,bottom:32};
 attachOddballzCatTarget(w,16,7);trackOddballzCatTarget(w,1);
 // The uninterruptible carry action still has frames to publish as petting begins.
 sprite.interruptible=0;sprite.frameCount=2;pushOddballzScript(sprite,[30,31,32,OP.interruptionsEnable],body);
 const occupied=createOddballzSprite(17);occupied.held=1;w.list.push(occupied);
 tryOddballzIdlePetting(w,setOddballzGlobal);
 assert.deepEqual([cat.gs.state,cat.attachedType,cat.attachedBall],[2,16,7]);
 occupied.held=0;tryOddballzIdlePetting(w,setOddballzGlobal);
 assert.deepEqual([cat.gs.state,cat.sm.state,cat.attachedType,cat.attachedBall,cat.trackAttachment],[6,47,0,-1,0]);
 assert.deepEqual([gun.field5f,gun.field7e37,gun.held,gun.holder],[0,1,0,null]);
 assert.deepEqual(gun.rect,{left:76,top:20,right:88,bottom:32});assert.deepEqual(tips,[0x2358]);
});

test('a free coat stroke interrupts swallowed Gravitron play and keeps the toy inside',()=>{
 const {w,cat}=fixture(),{sprite,body}=cat.being;
 const shelf=w.resolveSprite(1),magnet=createOddballzSprite(18),heldToy=createOddballzSprite(17);
 const pointer=createOddballzPointer(),stage={width:600,height:300},tips=[];
 const hand={middle:{x:0,y:0}};
 const owners=new Map([[1,shelf],[5,hand],[17,heldToy],[18,magnet],[30,{showTip:id=>tips.push(id)}]]);
 Object.assign(w,{stage,shell:createOddballzShell(stage),magnet,retail:true,foodOwners:[],grabWait:0,
  resolveSprite:id=>owners.get(id),afterScript(){},cursorGo(){}});
 Object.assign(cat,{active:1,events:new Int16Array(10).fill(-1),cursorDirections:new Int16Array(20),
  field93ab:0,field93d5:0,field93d7:0,field93d9:0,targetType:18,rect:cat.being.rect});
 cat.gs=createOddballzStateMachine();cat.gs.state=33;
 cat.sm=createOddballzStateMachine();cat.sm.state=89;
 body.state=new Int16Array(0x5cc);body.state[0x15]=256;body.endOfUpdate=()=>{};
 Object.assign(cat.being,{state:body.state,scriptBounds:cat.being.rect});
 cat.being.ballz.sizes=new Int16Array(67).fill(20);cat.being.model.sizeDiffs=new Int16Array(67);
 magnet.holder=cat;magnet.shown=0;heldToy.held=1;heldToy.middle={x:520,y:100};w.list.push(heldToy,magnet);
 sprite.interruptible=0;sprite.frameCount=8;
 pushOddballzScript(sprite,[30,31,32,33,34,35,36,37,OP.interruptionsEnable],body);
 const tick=()=>{sampleOddballzShell(w.shell,pointer);tickOddballzCat(w);};

 pointer.moveTo(0,0);pointer.leftDown();tick();
 assert.deepEqual([cat.gs.state,cat.sm.state,magnet.holder===cat,magnet.shown],[33,89,true,0]);
 heldToy.held=0;pointer.leftUp();tick();
 pointer.leftDown();tick();
 assert.deepEqual([cat.gs.state,cat.sm.history[0],magnet.holder===cat,magnet.shown],[6,47,true,0]);
 assert.deepEqual(tips,[0x2358]);
});

const jester=new URL('../../resources/oddballz/eggs/JESTER/odd/',import.meta.url);
test('stroking a sprayed creature clears the visible fuzz and settles two Snow contacts',()=>{
 const {w,cat}=fixture(),{sprite,body,model}=cat.being;
 const shelf=w.resolveSprite(1),snow={field7fc5:2},gun=createOddballzSprite(22),events=[];
 w.resolveSprite=id=>id===1?shelf:id===29?snow:{showTip:id=>events.push(['tip',id])};
 w.event=id=>events.push(['event',id]);w.brain={recordEvent:(id,value)=>events.push(['brain',id,value])};
 w.retail=true;w.afterScript=()=>{};
 cat.gs=createOddballzStateMachine();cat.gs.state=18;
 cat.sm=createOddballzStateMachine();cat.sm.state=61;
 cat.field93e7=3;cat.field9273=214;cat.emotionCooldown=42;cat.targetType=22;
 cat.being.scriptBounds=cat.being.rect;body.state=new Int16Array(0x5cc);body.endOfUpdate=()=>{};
 sprite.interruptible=0;sprite.frameCount=4;pushOddballzScript(sprite,[30,31,32,33,34,35,OP.interruptionsEnable],body);
 model.extraFuzz[67]=19;stepOddballzSprayReaction(w,0,0,assert.fail);
 gun.held=1;w.list.push(gun);tryOddballzIdlePetting(w,setOddballzGlobal);
 assert.deepEqual([cat.gs.state,cat.sm.state,snow.field7fc5,cat.emotionCooldown],[18,61,2,42]);
 assert.ok(model.extraFuzz.subarray(0,67).every(value=>value===10));assert.deepEqual(events,[]);
 gun.held=0;tryOddballzIdlePetting(w,setOddballzGlobal);
 assert.deepEqual([cat.gs.state,cat.sm.state,snow.field7fc5,cat.emotionCooldown],[6,47,0,0]);
 assert.ok(model.extraFuzz.subarray(0,67).every(value=>value===0));assert.equal(model.extraFuzz[67],19);
 assert.deepEqual(events,[['tip',0x2358],['event',149],['brain',149,-1]]);
});

test('a free coat stroke releases a physical toy from the attacking creature’s paw',()=>{
 for(const type of [16,23]){
  const {w,cat}=fixture(),{sprite,body}=cat.being;
  const shelf=w.resolveSprite(1),toy=createOddballzSprite(type),tips=[],draws=[];
  w.resolveSprite=id=>id===1?shelf:id===type?toy:{showTip:id=>tips.push(id)};
  w.afterScript=()=>{};w.retail=true;w.random={next(){draws.push(128);return 128;}};
  cat.gs=createOddballzStateMachine();cat.gs.state=1;
  cat.sm=createOddballzStateMachine();cat.sm.state=5;
  cat.targetType=type;cat.field94d1=type;cat.field94cf=0;cat.attachmentBounds={};
  cat.being.scriptBounds=cat.being.rect;body.state=new Int16Array(0x5cc);body.endOfUpdate=()=>{};
  sprite.fudgers=createOddballzScriptFudgers();sprite.interruptible=0;sprite.frameCount=2;
  pushOddballzScript(sprite,[30,31,32,OP.interruptionsEnable],body);
  toy.rect={left:76,top:20,right:88,bottom:32};
  attachOddballzCatTarget(w,type,66);trackOddballzCatTarget(w,1);
  const occupied=createOddballzSprite(17);occupied.held=1;w.list.push(occupied,toy);
  tryOddballzIdlePetting(w,setOddballzGlobal);
  assert.deepEqual([cat.gs.state,cat.sm.state,cat.attachedType,toy.speed,draws.length],[1,5,type,0,0]);
  occupied.held=0;tryOddballzIdlePetting(w,setOddballzGlobal);
  assert.deepEqual([cat.gs.state,cat.sm.state,cat.attachedType,cat.attachedBall,cat.trackAttachment],[6,47,0,-1,0]);
  assert.deepEqual([toy.field5f,toy.field7e37,toy.held,toy.holder,toy.speed,toy.angle],[0,1,0,null,100,Math.PI/2]);
  assert.deepEqual(draws,[128]);assert.deepEqual(tips,[0x2358]);
 }
});

test('a presented Jar Grub delays coat input until all Grubs hide',()=>{
 const {w,cat,changes}=fixture(),{sprite,body}=cat.being;
 const shelf=w.resolveSprite(1),tips=[],grubs=[9,10,11].map(type=>{
  const grub=createOddballzSprite(type);
  return Object.assign(grub,{sm:{state:1},behavior:{state:1},shown:0});
 });
 const pointer=createOddballzPointer(),stage={width:600,height:300},hand={middle:{x:0,y:0}};
 const owners=new Map([[1,shelf],[5,hand],[30,{showTip:id=>tips.push(id)}],...grubs.map(grub=>[grub.type,grub])]);
 Object.assign(w,{stage,shell:createOddballzShell(stage),retail:true,foodOwners:grubs,grabWait:0,
  resolveSprite:id=>owners.get(id),afterScript(){},cursorGo(){}});
 Object.assign(cat,{active:1,targetType:9,rect:cat.being.rect,
  events:new Int16Array(10).fill(-1),cursorDirections:new Int16Array(20),field93ab:0,field93d5:0,field93d7:0,field93d9:0});
 cat.gs=createOddballzStateMachine();cat.gs.state=1;
 // Continue the attack's chewing script after the target was swallowed.
 cat.sm=createOddballzStateMachine();cat.sm.state=7;
 Object.assign(body,{state:new Int16Array(0x5cc),alignedFrame(){},endOfUpdate(){}});
 cat.being.scriptBounds=cat.being.rect;
 sprite.fudgers=createOddballzScriptFudgers();sprite.frameCount=8;
 pushOddballzScript(sprite,[30,31,32,33,34,35,36,37,OP.interruptionsEnable],body);
 w.list.push(...grubs);
 const tick=()=>{sampleOddballzShell(w.shell,pointer);tickOddballzCat(w);};
 const presented=grubs[1];
 presented.sm.state=2;presented.shown=1;

 pointer.moveTo(0,0);pointer.leftDown();tick();
 assert.deepEqual([cat.gs.state,cat.sm.state,cat.field93ab],[1,7,0]);
 assert.deepEqual(changes,[]);assert.deepEqual(tips,[]);
 pointer.leftUp();tick();
 presented.sm.state=1;presented.shown=0;
 pointer.leftDown();tick();
 assert.deepEqual([cat.gs.state,cat.sm.history[0],cat.field93ab],[6,47,1]);
 assert.deepEqual(tips,[0x2358]);
});

test('a free coat stroke interrupts alignment to a loose Lollipop before the first lick',()=>{
 const {w,cat}=fixture(),{sprite,body,ballz}=cat.being;
 const shelf=w.resolveSprite(1),lollipop=createOddballzSprite(25),tips=[];
 const pointer=createOddballzPointer(),stage={width:600,height:300},hand={middle:{x:0,y:0}};
 const owners=new Map([[1,shelf],[5,hand],[25,lollipop],[30,{showTip:id=>tips.push(id)}]]);
 Object.assign(w,{stage,shell:createOddballzShell(stage),retail:true,foodOwners:[],grabWait:0,
  resolveSprite:id=>owners.get(id),afterScript(){},cursorGo(){}});
 Object.assign(cat,{active:1,targetType:25,attachedType:0,field94e1:0,rect:cat.being.rect,
  events:new Int16Array(10).fill(-1),cursorDirections:new Int16Array(20),field93ab:0,field93d5:0,field93d7:0,field93d9:0});
 cat.gs=createOddballzStateMachine();cat.gs.state=4;
 cat.sm=createOddballzStateMachine();cat.sm.state=46;
 Object.assign(body,{state:new Int16Array(0x5cc),alignedFrame(){},endOfUpdate(){}});
 cat.being.scriptBounds=cat.being.rect;
 ballz.field14ea=1;
 sprite.fudgers=createOddballzScriptFudgers();sprite.interruptible=0;sprite.frameCount=8;
 pushOddballzScript(sprite,[30,31,32,33,34,35,36,37,OP.interruptionsEnable],body);
 Object.assign(lollipop,{model:{drawOmitted:new Uint8Array(9)},held:1,rect:{left:76,top:20,right:88,bottom:32}});
 presentOddballzLocopop(w,lollipop);
 w.list.push(lollipop);
 const tick=()=>{sampleOddballzShell(w.shell,pointer);tickOddballzCat(w);};

 pointer.moveTo(0,0);pointer.leftDown();tick();
 assert.deepEqual([cat.gs.state,cat.sm.state,cat.field94e1,lollipop.z],[4,46,0,5000]);
 lollipop.held=0;pointer.leftUp();tick();
 pointer.leftDown();tick();
 assert.deepEqual([cat.gs.state,cat.sm.history[0],cat.attachedType,cat.field94e1],[6,47,0,0]);
 assert.deepEqual([lollipop.held,lollipop.holder,lollipop.z,ballz.field14ea],[0,null,0,1]);
 assert.deepEqual(lollipop.rect,{left:76,top:20,right:88,bottom:32});
 assert.deepEqual(tips,[0x2358]);
});

test('a free coat stroke interrupts a creature recovering its captured eye',()=>{
 for(const type of [12,13])for(const local of [5,80]){
  const {w,cat}=fixture(),{sprite,body}=cat.being;
  const shelf=w.resolveSprite(1),eye=createOddballzSprite(type),toy=createOddballzSprite(17),tips=[];
  const pointer=createOddballzPointer(),stage={width:600,height:300},hand={middle:{x:0,y:0}};
  const owners=new Map([[1,shelf],[5,hand],[type,eye],[30,{showTip:id=>tips.push(id)}]]);
  Object.assign(w,{stage,shell:createOddballzShell(stage),retail:true,foodOwners:[],grabWait:0,
   resolveSprite:id=>owners.get(id),afterScript(){},cursorGo(){},random:{next:()=>128}});
  Object.assign(cat,{active:1,targetType:type,rect:cat.being.rect,attachmentBounds:{},field94d1:type,field94cf:0,
   events:new Int16Array(10).fill(-1),cursorDirections:new Int16Array(20),field93ab:0,field93d5:0,field93d7:0,field93d9:0});
  cat.gs=createOddballzStateMachine();cat.gs.state=1;
  cat.sm=createOddballzStateMachine();cat.sm.state=local;
  cat.sliders[10].value=0;
  Object.assign(body,{state:new Int16Array(0x5cc),alignedFrame(){},endOfUpdate(){}});
  cat.being.scriptBounds=cat.being.rect;
  sprite.fudgers=createOddballzScriptFudgers();sprite.interruptible=0;sprite.frameCount=8;
  pushOddballzScript(sprite,[30,31,32,33,34,35,36,37,OP.interruptionsEnable],body);
  eye.rect={left:76,top:20,right:88,bottom:32};toy.held=1;w.list.push(eye,toy);
  // Start after the catch or at the beginning of the return action,
  // before it has played the cue that restores the eye.
  attachOddballzCatTarget(w,type,66);trackOddballzCatTarget(w,1);
  const tick=()=>{sampleOddballzShell(w.shell,pointer);tickOddballzCat(w);};

  pointer.moveTo(0,0);pointer.leftDown();tick();
  assert.deepEqual([cat.gs.state,cat.sm.state,cat.attachedType,eye.field5f,eye.speed],[1,local,type,1,0]);
  toy.held=0;pointer.leftUp();tick();
  pointer.leftDown();tick();
  assert.deepEqual([cat.gs.state,cat.sm.history[0],cat.attachedType,cat.attachedBall,cat.trackAttachment],[6,47,0,-1,0]);
  assert.deepEqual([eye.field5f,eye.held,eye.shown,eye.holder,eye.speed],[0,0,1,null,local===5?100:0]);
  assert.deepEqual(eye.rect,{left:76,top:20,right:88,bottom:32});
  assert.deepEqual(tips,[0x2358]);
 }
});

test('a free coat stroke rewards Jester’s Pop Box song and interrupts the singing action',
 {skip:!existsSync(new URL('text/JE.sdb',jester))&&'Original Jester resources unavailable'},()=>{
 const {w,cat}=fixture(),{sprite,body,model}=cat.being;
 const table=readFileSync(new URL('text/JE.sdb',jester),'latin1');
 const row=table.split(/\r?\n/).find(line=>/^\s*117\s/.test(line)).trim().split(/\s+/).map(Number);
 const events=new Uint8Array(3960),offset=117*20;
 row.slice(1).forEach((value,i)=>new DataView(events.buffer).setInt16(offset+2*i,value,true));
 const draws=[50,0];w.brain=createOddballzBrain({events,responses:new Uint8Array(716),groups:new Uint8Array(600)},{next:()=>draws.shift()});
 const packet=w.brain.chooseEvent(117);packet[0]=20;
 assert.deepEqual(packet.slice(0,6),[20,117,251,-1,-1,80]);
 const words=new DataView(w.brain.events.buffer),weights=()=>[words.getInt16(offset+4,true),words.getInt16(offset+10,true)];
 model.learningRate=Number(/\[Learning Rate\]\s+(\d+)/i.exec(readFileSync(new URL('lnz/JE.lnz',jester),'latin1'))[1]);
 cat.gs=createOddballzStateMachine();cat.gs.state=29;
 cat.sm=createOddballzStateMachine();cat.sm.state=86;
 cat.targetType=20;cat.learningPacket=packet;cat.learningCooldown=112;
 Object.defineProperty(cat,'field9295',{get:()=>packet[2],set:value=>{packet[2]=value;}});
 cat.being.scriptBounds=cat.being.rect;body.state=new Int16Array(0x5cc);body.endOfUpdate=()=>{};
 sprite.interruptible=0;sprite.frameCount=2;pushOddballzScript(sprite,[30,31,32,OP.interruptionsEnable],body);
 const shelf=w.resolveSprite(1),tips=[];w.resolveSprite=id=>id===1?shelf:{showTip:n=>tips.push(n)};w.afterScript=()=>{};
 const box=createOddballzSprite(20);box.held=1;w.list.push(box);
 tryOddballzIdlePetting(w,setOddballzGlobal);
 assert.deepEqual([cat.gs.state,cat.sm.state,weights()],[29,86,[50,50]]);
 box.held=0;tryOddballzIdlePetting(w,setOddballzGlobal);
 assert.deepEqual([cat.gs.state,cat.sm.state,weights(),cat.field9295],[6,47,[50,75],-1]);
 assert.deepEqual(tips,[0x2358]);
});

test('coat contact interrupts wrestling a captured Food or physical toy only while the hand is free',()=>{
 const targets=Array.from({length:17},(_,index)=>[index+9,index+9]);
 for(const [type,attached] of [...targets,[23,0],[22,23]]){
  const {w,cat}=fixture(),changes=[];
  cat.gs.state=1;cat.sm.state=6;cat.targetType=type;cat.attachedType=attached;
  const handToy={field5b:1,held:1};w.list.push(handToy);
  const contact=()=>tryOddballzIdlePetting(w,(_,state)=>changes.push(state));
  contact();assert.deepEqual(changes,[],String(type));
  handToy.held=0;contact();assert.deepEqual(changes,[6],String(type));
 }
});

test('a resting Cat touched with no retained coat contact enters petting with its resting origin',()=>{
 const {w,cat}=fixture();cat.gs.state=8;cat.sm.state=30;cat.field9455=0;
 const changes=[];tryOddballzIdlePetting(w,(world,id)=>changes.push([id,world.cat.field9457]));
 assert.deepEqual(changes,[[6,1]]);
});
test('ordinary emotional actions admit coat contact but the five protected responses keep playing',()=>{
 for(const response of [294,214,91,95,92,93]){
  const {w,cat,changes}=fixture();cat.gs.state=26;cat.sm.state=79;cat.field9273=response;
  const transitions=[];tryOddballzIdlePetting(w,(_,id)=>transitions.push(id));
  assert.deepEqual(transitions,response===294?[6]:[],String(response));
  if(response!==294)assert.deepEqual(changes,[]);
 }
});
test('GS38 coat contact pushes the creature with three independent drifts and ignores contact during local96',()=>{
 const {w,cat,changes}=fixture(),draws=[2,128,49,50,49];
 cat.gs.state=38;cat.sm.state=95;cat.fraction={x:1,y:0};
 cat.being.sprite.fudgers=createOddballzScriptFudgers();
 w.random={next(){assert.ok(draws.length);return draws.shift();}};
 w.list.push({field5b:1,held:1});
 tryOddballzIdlePetting(w,assert.fail);
 assert.deepEqual([cat.friction,cat.speed,cat.fraction.x],[1,5,0]);
 const banks=cat.being.sprite.fudgers;
 assert.deepEqual([banks[0],banks[2],banks[1]].map(f=>[f.aimDisabled,f.drift]),[[false,2],[false,-2],[false,2]]);
 assert.deepEqual(draws,[]);assert.deepEqual(changes,[]);
 cat.sm.state=96;
 tryOddballzIdlePetting(w,assert.fail);
 cat.sm.state=95;draws.push(1);
 let entered=0;
 tryOddballzIdlePetting(w,assert.fail,world=>{assert.equal(world,w);entered++;});
 assert.equal(entered,1);assert.deepEqual(draws,[]);
});

test('a frozen Cat only accepts a left-hand thaw after contact with a posed ball',()=>{
 const {w,cat,changes}=fixture(),transitions=[];
 cat.gs.state=43;cat.sm.state=101;
 const change=(_,id)=>transitions.push(id);
 w.shell.x[0]=300;tryOddballzIdlePetting(w,change);
 assert.deepEqual(transitions,[]);
 w.shell.x[0]=0;tryOddballzIdlePetting(w,change);
 assert.deepEqual(transitions,[26]);
 assert.deepEqual(cat.responsePacket,[5,undefined,95,100,-1,100,undefined]);
 assert.deepEqual(changes,[]);
});
test('a held toy blocks the frozen right press but left coat contact still requests thaw',()=>{
 const {w,cat}=fixture(),toy=createOddballzSprite(17);
 w.held=0;w.list=[toy,cat];w.shelf=createOddballzSprite(1);
 const owners=new Map([w.shelf,createOddballzSprite(3),createOddballzSprite(4)].map(owner=>[owner.type,owner]));
 w.resolveSprite=id=>owners.get(id);
 toy.rect={left:10,top:10,right:20,bottom:20};
 Object.assign(w.shell,{left:[1,0],right:[0,0],x:[15,15],y:[15,15]});
 pointOddballzPhysicalToy(toy,w);
 assert.deepEqual([toy.held,w.held],[1,1]);
 cat.sm.state=101;cat.gs.state=43;cat.field7e53=0;
 const before=cat.responsePacket=[22,150,94,100,-1,100,112];
 Object.assign(w.shell,{left:[1,1],right:[1,0],x:[0,15],y:[0,15]});
 checkOddballzCreaturePickup(w);
 assert.equal(cat.responsePacket,before);assert.deepEqual([cat.gs.state,cat.sm.state,toy.held,w.held],[43,101,1,1]);
 const transitions=[];tryOddballzIdlePetting(w,(_,id)=>transitions.push(id));
 assert.deepEqual(transitions,[26]);assert.deepEqual(cat.responsePacket,[5,undefined,95,100,-1,100,undefined]);
 assert.deepEqual([toy.held,w.held],[1,1]);
});
test('petting coat shifts changed contacts and decays their weights while preserving added-ball fuzz',()=>{
 const {w,cat}=fixture();const fuzz=cat.being.model.extraFuzz;fuzz.fill(12);
 cat.petBalls=Int16Array.of(1,2,3);cat.petStrengths=Int16Array.of(8,5,1);
 w.shell.x[0]=8;updateOddballzPettingCoat(cat,w.shell);
 assert.deepEqual([...cat.petBalls],[4,1,2]);assert.deepEqual([...cat.petStrengths],[7,7,4]);
 assert.deepEqual([fuzz[1],fuzz[2],fuzz[3],fuzz[4],fuzz[66],fuzz[67]],[7,4,0,7,0,12]);
 w.shell.x[0]=28;updateOddballzPettingCoat(cat,w.shell);
 assert.deepEqual([...cat.petBalls],[4,1,2]);assert.deepEqual([...cat.petStrengths],[8,6,3]);
 w.shell.left[0]=0;updateOddballzPettingCoat(cat,w.shell);
 assert.deepEqual([...cat.petBalls],[-1,4,1]);assert.deepEqual([...cat.petStrengths],[7,7,5]);
});

test('petting snapshots both rectangles before posing and retains reset contact history on failed reinforcement',()=>{
 const {w,cat,changes}=fixture(),poseOf=cat.being.poseOf;
 cat.learningCooldown=1;cat.field9295=3;
 const shelf={rect:{left:20,top:20,right:90,bottom:90}};
 w.resolveSprite=()=>shelf;cat.z=-20000;
 cat.being.poseOf=words=>{cat.being.rect.left=900;shelf.rect.left=0;shelf.rect.top=0;return poseOf(words);};
 assert.throws(()=>tryOddballzIdlePetting(w,()=>assert.fail('premature transition')),/active learned response/);
 assert.deepEqual([...cat.petBalls],[-1,-1,-1]);assert.deepEqual([...cat.petStrengths],[0,0,0]);assert.deepEqual(changes,[]);
 assert.equal(cat.being.sprite.levels[0].top,0);
});

test('begin petting steps frames on enter and tick, then observes release after the final body update',()=>{
 const {w,cat}=fixture(),{sprite,body}=cat.being,events=[];
 body.state=new Int16Array(0x5cc);
 body.endOfUpdate=()=>events.push(body.state[0]);
 sprite.interruptible=1;
 pushOddballzScript(sprite,[12,13],body);
 w.afterScript=()=>{events.push('publish');if(body.state[0]===13)w.shell.left[0]=0;};
 w.random={next(){events.push('draw');return 5;}};
 const changeGlobal=id=>{events.push(['global',id]);assert.deepEqual(cat.approach,{target:5,action:0x93,repeats:3,mode:1});};
 stepOddballzBeginPetting(w,1,0,assert.fail,changeGlobal);
 assert.deepEqual(events,[12,'publish']);assert.equal(cat.approach,undefined);
 stepOddballzBeginPetting(w,0,0,assert.fail,changeGlobal);
 assert.deepEqual(events,[12,'publish',13,'publish','draw',['global',7]]);
 stepOddballzBeginPetting(w,0,1,assert.fail,assert.fail);
 assert.equal(sprite.updates,2);
});

test('begin petting preserves target setup before a failed repeat draw and never enters navigation early',()=>{
 const {w,cat}=fixture(),{body}=cat.being;
 body.state=new Int16Array(0x5cc);body.endOfUpdate=()=>{};
 w.afterScript=()=>{};w.shell.left[0]=0;
 w.random={next(){throw Error('repeat draw failed');}};
 assert.throws(()=>stepOddballzBeginPetting(w,1,0,assert.fail,assert.fail),/repeat draw failed/);
 assert.deepEqual(cat.approach,{target:5,action:0x93});
});

test('begin petting on held ball 7 records the region response before requesting local 0x30',()=>{
 const {w,cat}=fixture(),{body}=cat.being;
 body.state=new Int16Array(0x5cc);body.endOfUpdate=()=>{};
 w.afterScript=()=>{};w.retail=true;w.shell.x[0]=14;
 cat.sm.state=0x2f;cat.field9457=1;cat.pettingHistory=new Int16Array(40);
 const next=[];
 stepOddballzBeginPetting(w,1,0,id=>next.push([id,cat.field9457,cat.pettingHistory[0]]),assert.fail);
 assert.deepEqual(next,[[0x30,0,3]]);assert.equal(cat.approach,undefined);
});

function activeFixture(draws){
 const {w,cat}=fixture(),{sprite,body}=cat.being,frames=[];
 cat.sm.state=0x30;cat.field94e3=0;cat.pettingHistory=new Int16Array(40);cat.pettingHistory[0]=2;
 for(const s of cat.sliders)s.value=50;
 body.state=new Int16Array(0x5cc);body.endOfUpdate=()=>{};body.alignedFrame=f=>{body.state[0]=f;};
 sprite.trace=[];sprite.fudgers=createOddballzScriptFudgers();
 sprite.library={actions:[],pool:Int16Array.of(6,OP.startPos,31,32,33,OP.endPos)};
 sprite.library.actions[0x10e]={count:1,start:1,end:1,glue:0,transition:0,offset:0};
 sprite.current=sprite.planned=sprite.start=1;
 w.shell.x[0]=14;w.shell.left=Int16Array.of(1,1,1,1,0);w.retail=true;
 const pointer={middle:{x:14,y:0}};w.resolveSprite=id=>{assert.equal(id,5);return pointer;};
 w.hand=createOddballzCursor();w.cursorRun=(id,hold)=>playOddballzCursor(w.hand,id,hold,w.shell);
 w.cursorReset=keep=>resetOddballzCursor(w.hand,keep);
 w.afterScript=()=>frames.push(body.state[0]);
 w.random={next(){assert.ok(draws.length,'unexpected native RNG draw');return draws.shift();}};
 return {w,cat,sprite,draws,frames,pointer};
}

test('active petting starts the region 3 action on a stationary held Cursor, publishes its next frame and animates the hand',()=>{
 const f=activeFixture([100,100,100,0,100,0]);
 stepOddballzActivePetting(f.w,1,0,assert.fail,assert.fail);
 assert.deepEqual(f.draws,[]);assert.deepEqual(f.frames,[0,32]);
 assert.deepEqual(f.sprite.trace.filter(e=>e[0]==='play'),[['play',0x10e,0]]);
 assert.deepEqual([f.cat.field9453,f.cat.field93a3,f.cat.field93e7,f.cat.field94e1,f.cat.field94e3],[8,1,1,1,1]);
 assert.deepEqual([f.sprite.fudgers[7].target,f.sprite.fudgers[8].target],[50,8]);
 assert.equal(f.cat.field973f,12);assert.equal(f.w.hand.hold,1);assert.ok(f.w.hand.top>f.w.hand.pos);
});

test('active petting with all four samples released admits local 0x31 at roll 19',()=>{
 const f=activeFixture([100,100,0,100,19]),next=[];
 f.w.shell.left.fill(0);
 stepOddballzActivePetting(f.w,1,0,state=>next.push(state),assert.fail);
 assert.deepEqual([f.draws,next,f.frames],[[],[0x31],[0]]);
 assert.equal(f.cat.field93e7,0);assert.equal(f.w.hand.top,0);
 stepOddballzActivePetting(f.w,0,1,assert.fail,assert.fail);assert.equal(f.sprite.updates,1);
});

test('saved cursor distance uses signed WORD deltas, the padded rectangle is inclusive and only four left samples count',()=>{
 const {w,cat,pointer}=activeFixture([]);
 cat.field93fd=-1;w.shell.left.set([0,0,0,1,0]);pointer.middle={x:144,y:14};
 assert.equal(oddballzPettingDistance(w),1);assert.equal(oddballzPettingContactBroken(w),false);
 pointer.middle.x++;assert.equal(oddballzPettingContactBroken(w),true);
 pointer.middle.x--;w.shell.left.set([0,0,0,0,1]);assert.equal(oddballzPettingContactBroken(w),true);
 w.shell.left[0]=1;cat.field93fd=144;cat.field93ff=14;
 assert.equal(oddballzPettingContactBroken(w),true);
 cat.field93fd=-32768;cat.field93ff=10;pointer.middle.x=32765;
 assert.equal(oddballzPettingDistance(w),5);
});

const tree=new URL('../../resources/oddballz/',import.meta.url),walretScript=new URL('eggs/WALRET/odd/scripts/WA.json',tree);
test('Walret active petting advances the authored region 3 script through original BDT poses', {skip:!existsSync(walretScript)&&'Original Walret resources unavailable'},()=>{
 const f=activeFixture([100,100,100,0,100,0,100,100,0]),{w,cat,sprite}=f;
 sprite.library=readOddballzScripts(readFileSync(walretScript));
 // WA action 270 is a single sequence2(6816,6827), starting and ending
 // in state 92. The pending alignScripts left by the completed stack consumes 6816.
 sprite.current=sprite.planned=92;sprite.start=sprite.library.start;sprite.any=sprite.library.any;
 const header=readOddballzBallzHeader(readFileSync(new URL('common/base/animations/ODD.bhd',tree)));
 const n=header.animations.findIndex(({first,count})=>first<=6816&&6816<first+count);
 const base=new URL('common/base/animations/ODD'+n+'.bdt',tree);
 const rows=readOddballzBallzFrames(readFileSync(existsSync(base)?base:new URL('common/retail/animations/ODD'+n+'.bdt',tree)),header,n);
 const first=header.animations[n].first,poses=[];
 w.afterScript=()=>{const frame=cat.being.body.state[0];if(frame>=first&&frame<first+rows.length)poses.push([frame,rows[frame-first].positions]);};
 stepOddballzActivePetting(w,1,0,assert.fail,assert.fail);
 stepOddballzActivePetting(w,0,0,assert.fail,assert.fail);
 assert.deepEqual(poses.map(([frame])=>frame),[6817,6818]);
 assert.notDeepEqual(poses[0][1],poses[1][1]);assert.deepEqual(f.draws,[]);
});
