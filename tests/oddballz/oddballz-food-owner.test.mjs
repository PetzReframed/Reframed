//1108:0178/0719 construction; secondary1(1100:0000) -> primary1(002f).
//Tiny decoded resources and real inherited/body/controller/sound owners only.
//Borrowed Shelf/ShelfLimbo interfaces do not claim their full world setup.
import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {existsSync} from 'node:fs';
import {stockSharedWaveBundle} from './oddballz-stock-wave-fixture.mjs';
import {emptyOddballzLnzModel} from '../../web/oddballz/lnz.js';
import {createOddballzSprite} from '../../web/oddballz/egg.js';
import {createOddballzCat} from '../../web/oddballz/states.js';
import {createOddballzSoundOwner,createOddballzSoundSharedState} from '../../web/oddballz/sound-queue.js';
import {createOddballzScriptSprite,pushOddballzScript,ODDBALLZ_OPCODES as OP,ODDBALLZ_SCRIPT_TEXT} from '../../web/oddballz/script.js';
import {createOddballzScriptFudgers} from '../../web/oddballz/fudger.js';
import {stepOddballzReturnEye} from '../../web/oddballz/attacking.js';
import {selectOddballzFoodTarget} from '../../web/oddballz/food-targets.js';
const api=()=>import('../../web/oddballz/food.js');
const long=(words,i)=>(words[i]&65535)|(words[i+1]<<16);
function scriptBytes(actionCount=1){
 const pool=[4,30000,0,30064],bytes=new Uint8Array(ODDBALLZ_SCRIPT_TEXT.length+1+8+16*actionCount+4+2*pool.length),v=new DataView(bytes.buffer);
 let at=0;for(const c of ODDBALLZ_SCRIPT_TEXT)bytes[at++]=c.charCodeAt(0);at++;
 const word=n=>{v.setInt16(at,n,true);at+=2;};
 for(const n of [2,1,0,actionCount])word(n);
 for(let i=0;i<actionCount;i++){
  for(const n of [1,1,1,0,0,0])word(n);
  v.setUint32(at,0,true);at+=4;
 }
 v.setUint32(at,pool.length,true);at+=4;for(const n of pool)word(n);
 return bytes;
}
function fixture(balls=1){
 const events=[],model=emptyOddballzLnzModel();model.keyBalls.chest=0;
 model.eyelidColourBackup=4; //the parsed1513 backup, required by real7756
 model.textures[0]=0;model.textureList[0]={name:'tiny.bmp',flag:1};
 for(let i=0;i<4;i++)model.defaultFactors[i].set([50,0,0,0,0]);
 const header={balls,frames:1,sizes:new Int16Array(balls).fill(20),animations:[{first:0,count:1}],offsets:Uint32Array.of(7)};
 const animation=new Uint8Array(23+6*balls),v=new DataView(animation.buffer);v.setUint32(0,animation.length,true);v.setUint16(4,11,true);
 v.setInt16(21,20,true);v.setInt16(23,-10,true);v.setInt16(25,5,true);
 const pixels=new Uint8Array(8192).fill(25),sounds=new TextEncoder().encode('Sounds root path=SOUNDS\none\n\n');
 let draws=0,reads=0,textureHook=null,resolveHook=null,stopHook=null;
 const random={next(){events.push('random');return ++draws;}};
 const entries=new Map(Array.from({length:5},(_,i)=>[i+9,{type:i+9,model,scripts:scriptBytes(),sounds,textures(n){
  assert.equal(n,0);events.push('material');textureHook?.();return pixels;
 }}]));
 const resources={foods:entries,header,animations(n){assert.equal(n,0);events.push('animation');reads++;return animation;},
  stateNames:Array.from({length:13},(_,i)=>`primary${i}`),behaviorStateNames:Array.from({length:7},(_,i)=>`secondary${i}`)};
 const shelf=createOddballzSprite(1),shelfLimbo=createOddballzSprite(3),owners=new Map([[1,shelf],[3,shelfLimbo]]);
 const shared=createOddballzSoundSharedState({resetCallbackCount(){}});
 const context={random,stage:{width:640,height:480},stageRoot:'ROOT',
  readTicks(){assert.fail('construct/start must not update slider clocks or drain sound');},
  readProfileInt(key,value){events.push(['profile',key,value]);return value;},
  resolveSprite(type){events.push(['resolve',type]);resolveHook?.(type);return owners.get(type)??assert.fail(`missing actual borrowed owner ${type}`);},
  soundContext:{shared,readTicks(){assert.fail('construct/start must not read sound clock');},play(){assert.fail('no playback');},onOverflow(){assert.fail('no overflow');},
   stopBackend(){events.push('stop');stopHook?.(this);}}};
 return{model,resources,context,events,pixels,shared,shelf,shelfLimbo,owners,draws:()=>draws,reads:()=>reads,
  onTexture(fn){textureHook=fn;},onResolve(fn){resolveHook=fn;},onStop(fn){stopHook=fn;}};
}
const make=(m,f,type=9)=>m.createOddballzFoodOwner(type,f.resources,f.context);

test('returning an eye uses the left eye primary state, its own sound and layer, then returns to navigation',async()=>{
 const m=await api();
 for(const returned of [12,13]){
  const f=fixture(),cat=createOddballzCat(),sprite=createOddballzScriptSprite(f.context.random);
  f.context.readTicks=f.context.soundContext.readTicks=()=>0;
  const w={...f.context,cat,shell:{field214:0},shapePercentages:new Int16Array(87).fill(90),afterScript(){}};
  for(const type of [12,13]){
   f.resources.foods.get(type).scripts=scriptBytes(38);
   const eye=make(m,f,type);f.owners.set(type,eye);
   if(type===12&&returned===13)m.startOddballzFood(eye);
   else{eye.holder=null;eye.shown=1;}
   eye.sprite.trace=[];
  }
  cat.targetType=13;cat.sm.state=80;
  cat.sound=createOddballzSoundOwner(f.shared,{...f.context.soundContext,random:f.context.random});
  sprite.fudgers=createOddballzScriptFudgers();sprite.planned=sprite.current=24;sprite.any=0;
  sprite.library={actions:Array(716).fill({count:1,start:24,end:24,offset:0,glue:0}),
   pool:[7,OP.startPos,31,OP.cueCode,0,32,OP.endPos]};
  cat.being={sprite,model:f.model,body:{state:new Int16Array(0x5cc),defaultGlue:0,endOfUpdate(){}}};
  const sounds=[],eye=f.owners.get(returned),other=f.owners.get(25-returned),states=[];
  for(const actor of [cat,eye]){
   const admit=actor.sound.admit;
   actor.sound.admit=(request,shell)=>{sounds.push([actor.type,request.id,cat.attachedType]);return admit(request,shell);};
  }
  const step=(enter,leave)=>stepOddballzReturnEye(w,enter,leave,n=>states.push(n));
  step(1,0);assert.deepEqual([sprite.history[0],cat.attachedType,cat.attachedBall,cat.trackAttachment],[715,13,66,1]);
  step(0,0);assert.deepEqual(sounds,[[8,95,0],[returned,67,0]]);
  assert.deepEqual([eye.holder,eye.shown,eye.behavior.state,eye.sm.state],[f.shelfLimbo,0,1,1]);
  assert.deepEqual([w.shapePercentages[70],w.shapePercentages[72]],returned===12?[0,90]:[90,0]);
  assert.ok(eye.sprite.trace.some(([kind,layer,id])=>kind==='layer play'&&layer===0&&id===37));
  assert.ok(!other.sprite.trace.some(([kind])=>kind==='layer play'));
  step(0,0);assert.deepEqual(states,[7]);assert.deepEqual([cat.approach.target,cat.approach.action,cat.approach.mode],[5,147,1]);
  step(0,1);assert.equal(cat.attachedType,0);
 }
});

test('hidden food periodic counts nineteen quiet ticks then moves to GrubJar and resumes the script',async()=>{
 const m=await api(),f=fixture(),jar=createOddballzSprite(15);
 jar.middle={x:100,y:80};f.owners.set(15,jar);f.shelf.field7f73=0;
 let clockReads=0;f.context.readTicks=()=>{clockReads++;return 0;};
 const food=make(m,f);m.startOddballzFood(food);
 const world={shell:{field438:1},screenSaver:false};f.events.length=0;
 for(let i=1;i<20;i++)m.tickOddballzFood(food,world);
 assert.equal(food.field8245,20);assert.equal(clockReads,0);
 assert.equal(food.sprite.updates,1);assert.deepEqual(f.events,[]);
 const slider=food.sliders[0].value;
 m.tickOddballzFood(food,world);
 assert.deepEqual(food.middle,jar.middle);assert.equal(food.sliders[0].value,Math.min(slider+5,100));
 assert.deepEqual([food.sm.state,food.behavior.state,food.field8245,food.field8259,food.sprite.updates],[1,1,0,1,2]);
 assert.equal(clockReads,4);assert.deepEqual(f.events.filter(e=>e[0]==='resolve'),[['resolve',15],['resolve',1]]);
});

test('hidden food periodic moves each eye to the egg or Cat and short-circuits the blocked shelf',async()=>{
 const m=await api();
 for(const [type,state,target] of [[12,0x54,14],[13,0x23,8]]){
  const f=fixture();f.context.readTicks=()=>0;
  const cat=createOddballzCat(),egg=createOddballzSprite(14);
  cat.sm.state=state;cat.middle={x:90,y:75};egg.middle={x:40,y:120};
  f.owners.set(8,cat);f.owners.set(14,egg);
  const food=make(m,f,type);m.startOddballzFood(food);food.field8245=20;f.events.length=0;
  m.tickOddballzFood(food,{cat,shell:{field438:0,field436:1},screenSaver:false});
  assert.deepEqual(food.middle,f.owners.get(target).middle);
  assert.deepEqual(f.events.filter(e=>e[0]==='resolve'),[['resolve',target]]);
 }
});

test('hidden food periodic keeps completed physics and selector prefixes when an actual target is missing',async()=>{
 const m=await api(),f=fixture();f.context.readTicks=()=>0;
 const food=make(m,f);m.startOddballzFood(food);food.field8245=20;
 const before={...food.middle},slider=food.sliders[0].value;
 assert.throws(()=>m.tickOddballzFood(food,{shell:{},screenSaver:false}),/missing actual borrowed owner 15/);
 assert.equal(food.field8245,0);assert.equal(food.sprite.updates,1);assert.deepEqual(food.middle,before);
 assert.equal(food.sliders[0].value,slider);assert.deepEqual(food.places[0],before);
});

test('hidden food periodic with an open shelf continues when both target draws fail',async()=>{
 const m=await api(),f=fixture();f.context.readTicks=()=>0;
 const jar=createOddballzSprite(15),toy=createOddballzSprite(24);
 f.owners.set(15,jar);f.owners.set(24,toy);jar.middle={x:80,y:90};toy.middle={x:80,y:90};
 f.shelf.field7f73=1;
 const food=make(m,f);m.startOddballzFood(food);food.field8245=20;
 food.sliders[1].setValue(60);food.sliders[2].setValue(60);food.sliders[3].setValue(60);
 const draws=[100,100];f.context.random.next=()=>{assert.ok(draws.length);return draws.shift();};
 m.tickOddballzFood(food,{shell:{field438:1},screenSaver:false});
 assert.deepEqual(draws,[]);assert.deepEqual([food.sliders[1].value,food.sliders[2].value],[50,55]);
 assert.deepEqual([food.field8239,food.field8245,food.sprite.updates],[0,0,2]);
});

async function slimeTarget(type=9,actionCount=1,balls=1){
 const m=await api(),f=fixture(balls),cat=createOddballzCat(),jar=createOddballzSprite(15),tube=createOddballzSprite(24);
 f.context.readTicks=()=>0;f.shelf.field7f73=1;
 for(const actor of [cat,jar,tube])f.owners.set(actor.type,actor);
 jar.middle={x:100,y:100};tube.middle={x:300,y:100};cat.middle={x:200,y:100};
 cat.sm.state=0x23;cat.gs.state=0;cat.sliders=Array.from({length:15},()=>({value:30}));cat.baseSize={width:100,height:0};
 f.resources.foods.get(type).scripts=scriptBytes(actionCount);
 const food=make(m,f,type);m.startOddballzFood(food);food.field8245=20;
 food.sliders[1].setValue(49);food.sliders[2].setValue(0);
 const world={cat,shelf:f.shelf,shell:{field438:1},screenSaver:false,crate:{out:[]}};
 f.events.length=0;
 const tick=(...draws)=>{
  f.context.random.next=()=>{assert.ok(draws.length,'unexpected random draw');return draws.shift();};
  m.tickOddballzFood(food,world);assert.deepEqual(draws,[]);
 };
 return{food,cat,world,f,tick};
}

test('selected Slime Food target holds a grub at its jar and raises its slider for a nearby adult Cat',async()=>{
 const {food,cat,f,tick}=await slimeTarget();
 // Native comparisons include distance 100, age 30 and dimension 100.
 cat.baseSize={width:99,height:100};tick(0,49);
 assert.deepEqual([food.field8239,food.sliders[1].value,food.sm.state,food.sprite.updates],[24,99,1,2]);
 assert.deepEqual(f.events.filter(e=>e[0]==='resolve'),[['resolve',15],['resolve',1],['resolve',24],['resolve',8]]);
});

test('selected Slime Food target consults the first egg out after the Cat age, size and state checks',async()=>{
 for(const change of ['distance','age','width and height','state8','state9','eye']){
  const {food,cat,world,f,tick}=await slimeTarget(change==='eye'?12:9);
  if(change==='distance')cat.middle.x=201;
  if(change==='age')cat.sliders[14].value=29;
  if(change==='width and height')cat.baseSize={width:99,height:99};
  if(change==='state8')cat.gs.state=8;
  if(change==='state9')cat.gs.state=9;
  world.crate.out=[{slot:1,tray:1}];tick(0,98);
  assert.deepEqual([food.field8239,food.sliders[1].value,food.sm.state],[24,49,1],change);
  assert.deepEqual(f.events.filter(e=>e[0]==='resolve').slice(-2),[['resolve',8],['resolve',1]],change);
 }
});

test('selected Slime Food target checks the Cat and Cursor proximity before testing sibling states',async()=>{
 const {food,cat,f,tick}=await slimeTarget();
 cat.middle.x=400;cat.field917b=0;const cursor=createOddballzSprite(5);
 f.owners.set(5,cursor);cursor.middle={x:100,y:223};tick(0);
 // distance 123 is inside 100 + trunc(49 / 2).
 assert.equal(food.sm.state,1);assert.equal(food.sprite.updates,2);
 assert.deepEqual(f.events.filter(e=>e[0]==='resolve').slice(-2),[['resolve',8],['resolve',5]]);
});

async function presentedGrub(balls=1,completeFoodGroup=false){
 const scene=await slimeTarget(9,40,balls),{food,cat,f,tick}=scene;
 cat.middle.x=400;cat.field917b=1;cat.field917f=77;
 const m=await api();f.owners.set(9,food);
 for(const type of completeFoodGroup?[10,11,12,13]:[10,11]){
  const owner=make(m,f,type);f.owners.set(type,owner);
  if(completeFoodGroup)m.startOddballzFood(owner);
 }
 tick(0,0,0);
 return scene;
}

test('Food primary state 2 presents a selected grub at the jar and follows its next position',async()=>{
 const {food,cat,f,tick}=await presentedGrub();
 assert.deepEqual([food.sm.state,food.behavior.state,food.shown,food.holder,food.z,cat.field917f],[2,1,1,null,-1000,0]);
 assert.deepEqual([food.field8245,food.field8247,food.field8243,food.field8259],[1,20,0,0]);
 assert.deepEqual(Array.from(food.sprite.history.slice(0,2)),[22,23]);
 const jar=f.owners.get(15);jar.middle={x:130,y:82};tick();
 assert.deepEqual(food.middle,jar.middle);assert.equal(food.field8245,2);
});

test('the Cat notices its favorite Grub when it presents at the Jar',async()=>{
 const {food,cat,world,f,tick}=await presentedGrub(1,true);
 Object.assign(cat,{field921d:1,targetType:5});cat.gs.state=5;
 Object.assign(world,{stage:f.context.stage,resolveSprite:f.context.resolveSprite});
 const reactions=[],poll=()=>selectOddballzFoodTarget(world,next=>reactions.push([next,cat.targetType]));

 assert.deepEqual([food.sm.state,food.behavior.state,food.shown],[2,1,1]);
 assert.equal(poll(),0);assert.deepEqual(reactions,[[14,food.type]]);

 food.field8245=20;cat.middle.x=100;tick(0,1234);
 assert.deepEqual([food.sm.state,food.behavior.state,food.shown],[1,1,0]);
 assert.equal(f.shared.epoch,1234,'hiding the Grub consumes its sound-stop draw');
 assert.equal(poll(),0);assert.deepEqual(reactions,[[14,food.type]]);
});

test('Food presented timer renews from slider 1 and gates layer action 21 using slider 3',async()=>{
 for(const roll of [49,50]){
  const {food,tick}=await presentedGrub();food.field8245=20;food.sliders[3].setValue(50);
  tick(80,72,roll);
  assert.deepEqual([food.sm.state,food.field8245,food.field8247],[2,0,13]);
  assert.equal(food.sprite.layerAction[0]===21,roll===49);
 }
});

test('Food presented timer retreats through primary 12 when the Cat reaches the jar',async()=>{
 const {food,cat,f,tick}=await presentedGrub();food.field8245=20;cat.middle.x=100;
 tick(0,1234);
 assert.deepEqual(Array.from(food.sm.history.slice(0,3)),[1,12,2]);assert.equal(food.z,0);
 assert.equal(f.shared.epoch,1234);
 assert.deepEqual([food.sm.state,food.shown,food.holder.type],[1,0,3]);
});

test('Food presented timer tests the held Slime Food through its physical flag independently of takeable',async()=>{
 for(const flag of [0,1]){
  const {food,cat,f,tick}=await presentedGrub();cat.field917b=0;food.field8245=20;
  const cursor=createOddballzSprite(5);cursor.middle={...food.middle};f.owners.set(5,cursor);
  const tube=f.owners.get(24);assert.equal(tube.field5b,1);
  tube.field5b=flag;tube.takeable=1-flag;tube.held=1;f.events.length=0;
  if(flag)tick(80,0,100);else{tick(1234);assert.equal(f.shared.epoch,1234);}
  assert.equal(food.sm.state,flag?2:1);
  assert.equal(f.events.filter(e=>e[0]==='resolve'&&e[1]===24).length,flag?2:1);
 }
});

test('Food walking toward Slime Food queues its Cat event and steers before the ball 9 contact query',async()=>{
 const {food,cat,f}=await presentedGrub();food.field8245=20;food.field8243=1;
 // Three draws select the transition, choose action 1 and bypass the layer.
 const draws=[0,99,99];f.context.random.next=()=>{assert.ok(draws.length);return draws.shift();};
 const m=await api();assert.throws(()=>m.tickOddballzFood(food,{cat,shell:{field438:1},screenSaver:false}),/no ball 9/);
 assert.deepEqual(draws,[]);assert.equal(cat.events[0],22);
 assert.deepEqual([food.behavior.state,food.sm.state,food.field8245,food.sprite.fudgers[0].target],[2,3,0,-64]);
});

test('Food walking toward Slime Food continues its walking action when the contacted tube is on the Shelf',async()=>{
 const {food,cat,f,tick}=await presentedGrub(10);food.field8245=20;food.field8243=1;
 const tube=f.owners.get(24);tube.holder=f.shelf;tube.rect={left:0,top:0,right:600,bottom:460};
 const slider=food.sliders[0].value;tick(0,99,99);
 assert.deepEqual([cat.events[0],food.behavior.state,food.sm.state,food.field8245],[22,2,3,1]);
 assert.equal(food.sprite.history[0],1);assert.equal(food.sliders[0].value,slider-1);
 tick(99,99);
 assert.deepEqual([food.behavior.state,food.sm.state,food.field8245,food.sliders[0].value],[2,3,2,slider-2]);
});

test('Food walking toward Slime Food keeps moving across the stage on distant-target roll 20',async()=>{
 const {food,cat,f,tick}=await presentedGrub(10);food.field8245=20;food.field8243=1;
 const tube=f.owners.get(24);tube.rect={left:290,top:90,right:310,bottom:110};
 tick(0,99,99,20);
 assert.deepEqual([cat.events[0],food.behavior.state,food.sm.state,food.field8245,food.sprite.history[0]],[22,2,3,1,1]);
});

test('Food contact with floor Slime Food plays the feeding action and raises slider 2 only on its layer roll',async()=>{
 const m=await api();
 for(const roll of [49,50]){
  const {food,f,world}=await presentedGrub(10);food.field8245=20;food.field8243=1;
  const tube=f.owners.get(24);tube.rect={left:0,top:0,right:600,bottom:460};
  const draws=[0,99,99,roll,0];f.context.random.next=()=>{assert.ok(draws.length,'unexpected feeding draw');return draws.shift();};
  for(let i=0;i<3&&draws.length;i++)m.tickOddballzFood(food,world);
  assert.deepEqual(draws,[]);assert.deepEqual([food.behavior.state,food.sm.state,food.field8239],[2,4,24]);
  assert.equal(food.sprite.history[0],7);assert.equal(food.sprite.layerAction[0]===31,roll===49);
  assert.equal(food.sliders[2].value,roll===49?10:0);
 }
});

test('Food contact with floor Slime Food rejects a shelved candidate and departs at the exact satiety threshold',async()=>{
 const m=await api(),{food,f,world}=await presentedGrub(10);food.field8245=20;food.field8243=1;
 const tube=f.owners.get(24);tube.rect={left:0,top:0,right:600,bottom:460};
 const metalBall=createOddballzSprite(17);metalBall.holder=f.shelf;f.owners.set(17,metalBall);
 food.sliders[2].setValue(60);f.events.length=0;
 const draws=[0,99,99,49,0,1,14];let departureDraws=0;
 f.context.random.next=()=>{if(draws.length)return draws.shift();assert.equal(food.sm.state,5);departureDraws++;return 0;};
 for(let i=0;i<3&&food.sm.state!==5;i++)m.tickOddballzFood(food,world);
 assert.deepEqual(draws,[]);assert.ok(departureDraws<=1);
 assert.deepEqual([food.sm.state,food.field8239,food.sliders[2].value],[5,24,70]);
 assert.ok(food.sprite.history.includes(29));assert.deepEqual(f.events.filter(e=>e[0]==='resolve'&&e[1]===17),[['resolve',17],['resolve',17]]);
});

test('Food returns to GrubJar through its walking secondary state and retreats when the Shelf is open',async()=>{
 const m=await api(),{food,cat,f,world,tick}=await presentedGrub(10);food.field8245=20;food.field8243=1;
 const tube=f.owners.get(24);tube.holder=f.shelf;tube.rect={left:0,top:0,right:600,bottom:460};
 tick(0,99,99);assert.equal(food.sm.state,3);
 food.sliders[0].setValue(9);cat.sliders[14].value=0;
 f.context.random.next=()=>99;
 for(let i=0;i<4&&food.sm.state!==1;i++)m.tickOddballzFood(food,world);
 assert.equal(food.field8239,15);assert.equal(food.sliders[1].value,100);
 assert.deepEqual([food.behavior.state,food.sm.state,food.shown,food.holder?.type],[1,1,0,3]);
 assert.ok(food.sm.history.includes(12));assert.ok(food.sprite.history.includes(28));
});

async function manualJar(){
 const m=await api(),f=fixture(48),{createOddballzGrubJar}=await import('../../web/oddballz/physical-owner.js');
 f.context.shelf=f.shelf;f.context.readTicks=()=>0;f.shelf.field7f79=0;
 f.context.soundContext.readTicks=()=>0;
 const jar=createOddballzGrubJar({defaultSounds:f.resources.foods.get(9).sounds},f.context);
 jar.clampRect={left:40,top:60,right:70,bottom:90};f.owners.set(15,jar);
 f.owners.set(4,createOddballzSprite(4));f.owners.set(5,createOddballzSprite(5));
 const cat=createOddballzCat();cat.sm.state=0x23;cat.baseSize={width:100,height:100};f.owners.set(8,cat);
 const foods=[];for(const type of [9,10,11]){
  f.resources.foods.get(type).scripts=scriptBytes(48);const food=make(m,f,type);m.startOddballzFood(food);foods.push(food);f.owners.set(type,food);
 }
 const shell={x:[70,70],y:[90,90],left:[1,0],right:[0,0]};
 const tips=[],cursors=[];f.owners.set(30,{type:30,showTip(id){tips.push(id);}});
 const world={...f.context,cat,shell,screenSaver:false,physicalPointer:{x:[70,70,70],y:[90,90,90]},crate:{funnel:0},held:0,grabWait:0,
  cursor(base,reset){cursors.push([base,reset]);},cursorGo(base){cursors.push([base]);}};
 f.events.length=0;
 const {pointOddballzGrubJar}=await import('../../web/oddballz/grub-jar.js');
 return{jar,world,f,foods,tips,cursors,point:()=>pointOddballzGrubJar(jar,world)};
}

test('BigMetalBall crossing a regular Grub plays action 38 once then sends its own completion event and hides it',async()=>{
 const {applyOddballzFastBallContacts}=await import('../../web/oddballz/metal-ball-contacts.js');
 const m=await api(),{world,f,foods}=await manualJar(),ball=createOddballzSprite(17),events=[];
 world.event=id=>events.push(id);world.shell.left=[0,0];f.context.random.next=()=>99;
 ball.rect={left:0,top:0,right:20,bottom:20};
 for(const grub of foods)grub.rect={left:10,top:10,right:30,bottom:30};
 const [hidden,edge,hit]=foods;
 edge.rect.left=20;edge.behavior.state=0;hit.behavior.state=0;
 ball.speed=10;applyOddballzFastBallContacts(ball,world);
 assert.equal(hit.behavior.state,0);
 ball.speed=11;applyOddballzFastBallContacts(ball,world);
 assert.deepEqual([hidden.behavior.state,edge.behavior.state,hit.behavior.state,hit.sm.state],[1,0,4,10]);
 assert.deepEqual([hit.sprite.history[0],hit.sliders[1].value,hit.model.field7881],[38,100,1]);
 const updates=hit.sprite.updates;applyOddballzFastBallContacts(ball,world);assert.equal(hit.sprite.updates,updates);
 for(let tick=0;tick<4&&hit.sm.state===10;tick++)m.tickOddballzFood(hit,world);
 assert.deepEqual(events,[36]);assert.deepEqual([hit.holder,hit.shown,hit.sm.state,hit.behavior.state,hit.model.field7881],[f.shelfLimbo,0,1,1,0]);
});

async function looseEyeWalk(type){
 const m=await api(),{world,f}=await manualJar();
 for(const id of [12,13]){
  f.resources.foods.get(id).scripts=scriptBytes(48);f.owners.set(id,make(m,f,id));
 }
 const eye=f.owners.get(type),other=f.owners.get(25-type),utility=createOddballzSprite(7);
 f.owners.set(7,utility);
 const tube=createOddballzSprite(24);tube.middle={x:160,y:220};f.owners.set(24,tube);
 world.shell.left=[0,0];world.shell.field214=0;world.debugWord=0;world.crate.out=[{tray:1,slot:0}];
 world.cat.middle={x:520,y:320};
 const positions=new Int16Array(48);positions.set([41,43,0,65,67,0],42);
 world.cat.being={sprite:{fudgers:createOddballzScriptFudgers()},model:f.model,ballz:{balls:16,added:0},
  rect:{left:400,top:200},poseOf:()=>({bounds:{left:0,top:0},positions})};
 world.shapePercentages=new Int16Array(179).fill(100);
 Object.assign(eye,{field8259:0,field825b:0,field8239:8,field823d:0,field8245:2,holder:null});
 eye.sm.state=3;eye.behavior.state=2;other.sm.state=3;other.field8239=8;
 f.context.random.next=()=>99;
 return {m,world,f,eye,other,utility};
}
test('ejected eyes keep the Oddball as their target on either creature roll and can still choose a toy',async()=>{
 for(const type of [12,13])for(const roll of [18,19,17]){
  const {m,world,f,eye}=await looseEyeWalk(type);
  m.startOddballzFood(eye);
  world.cat.being.state=new Int16Array(0x17);
  world.cat.being.state[0x15]=100;
  f.context.random.next=()=>80+roll; // Same choice modulo 20, above the chance to change course.
  m.ejectOddballzEye(eye,world,type+2);
  const target=roll===17?f.owners.get(24):world.cat;
  assert.equal(eye.field8239,target.type,`eye ${type}, roll ${roll}`);
 }
});
test('walking eyes publish the left and right Ballz points and respect the other eye on the early roll',async()=>{
 for(const [type,pending,timer] of [[12,false,280],[13,true,281],[12,true,280]]){
  const {m,world,f,eye,other,utility}=await looseEyeWalk(type);
  eye.field823d=timer;other.field8239=pending?7:8;f.context.random.next=()=>0;
  for(let i=0;i<3&&eye.field8239!==7;i++)m.tickOddballzFood(eye,world);
  if(pending&&timer===280){assert.equal(eye.field8239,8);continue;}
  assert.equal(eye.field8239,7);
  m.tickOddballzFood(eye,world);
  assert.deepEqual(utility.middle,type===12?{x:441,y:243}:{x:465,y:267});
 }
});
test('a loose eye disappears through its return animation when the Cat is in its egg',async()=>{
 const {m,world,eye,utility}=await looseEyeWalk(13);
 world.cat.sm.state=84;
 const anchor={...utility.middle};
 for(let i=0;i<8&&eye.behavior.state!==1;i++)m.tickOddballzFood(eye,world);
 assert.deepEqual([eye.behavior.state,eye.sm.state,eye.shown,eye.soundRequest.id],[1,1,0,67]);
 assert.equal(world.shapePercentages[72],0);assert.deepEqual(utility.middle,anchor);
});
test('ejected eye walking holds its original ball point for two ticks and returns to the Cat when the egg leaves',async()=>{
 const {m,world,f,eye}=await looseEyeWalk(12);
 Object.assign(eye,{field8259:0,field825b:2,field825d:90,field825f:70,field8239:8,field823d:0x3139,holder:null});
 eye.sm.state=3;eye.behavior.state=2;eye.sliders[0].setValue(0);f.context.random.next=()=>99;
 for(const remaining of [1,0]){
  let anchored;
  // +260 looks up the Cat immediately after the secondary reposition;
  // primary 3 subsequently projects its new walking frame and rectangle.
  f.onResolve(type=>{if(type===8&&anchored===undefined)anchored={...eye.middle};});
  m.tickOddballzFood(eye,world);
  assert.deepEqual([eye.behavior.state,eye.field825b,anchored],[2,remaining,{x:90,y:70}]);
 }
 f.onResolve(null);
 world.crate.out.length=0;
 for(let tick=0;tick<5&&eye.behavior.state!==1;tick++)m.tickOddballzFood(eye,world);
 assert.deepEqual([eye.holder,eye.shown,eye.behavior.state,eye.sm.state],[f.shelfLimbo,0,1,1]);
 assert.deepEqual([world.shapePercentages[70],world.shapePercentages[72]],[0,100]);
 assert.ok(eye.sprite.history.includes(38));assert.equal(eye.soundRequest.id,67);
});

test('releasing either dangling eye inside the upper Cat margin restores it without throwing',async()=>{
 const m=await api();
 for(const type of [12,13]){
  const {world,f,cursors}=await manualJar(),cat=world.cat;
  for(const eyeType of [12,13]){
   f.resources.foods.get(eyeType).scripts=scriptBytes(48);
   const eye=make(m,f,eyeType);m.startOddballzFood(eye);f.owners.set(eyeType,eye);
  }
  const eye=f.owners.get(type),sprite=createOddballzScriptSprite(f.context.random);
  sprite.fudgers=createOddballzScriptFudgers();
  sprite.library={actions:Array(714).fill({start:sprite.any,end:sprite.any,count:1,offset:0}),pool:[4,30000,0,30064]};
  cat.sm.state=0;
  cat.being={sprite,model:f.model,body:{state:new Int16Array(0x5cc),defaultGlue:0,ballCount:48,endOfUpdate(){}},scriptBounds:{...cat.rect}};
  if(type===12){
   const other=f.owners.get(13);other.sm.state=3;other.behavior.state=2;
   world.random={next:()=>29};world.afterScript=()=>{};
  }
  world.shapePercentages=new Int16Array(179).fill(100);world.shell.field214=0;
  Object.assign(eye,{field8259:0,shown:1,holder:null});
  eye.behavior.state=0;eye.sm.state=3;eye.rect={left:60,top:60,right:70,bottom:90};
  const button=type===12?'left':'right';
  world.shell.left=[0,0];world.shell[button]=[1,0];
  m.pointOddballzFood(eye,world);
  assert.deepEqual([world.held,eye.held,eye.field8235,eye.sm.state,eye.field823d],[1,1,5,6,1]);
  cat.rect={left:eye.rect.left,top:eye.rect.bottom+49,right:eye.rect.right,bottom:eye.rect.bottom+100};
  world.shell[button]=[0,1];
  m.tickOddballzFood(eye,world);
  assert.deepEqual(cursors,[[4,true],[0]]);
  assert.deepEqual([world.held,eye.held,eye.holder,eye.shown,eye.behavior.state,eye.sm.state],[0,0,f.shelfLimbo,0,1,1]);
  assert.equal(cat.gs.state,type===12?27:5);assert.equal(eye.soundRequest.id,67);
  if(type===12)assert.equal(sprite.history[0],713);
  assert.equal(world.shapePercentages[type===12?70:72],0);
  assert.equal(eye.body.throwMotion,undefined);
 }
});

test('stock eye return requests the absent EY_SND cue 67 while the Magnet plays its own Wave at 67',{
 skip:!existsSync(new URL('../../resources/oddballz/sounds/retail/module.json',import.meta.url))
},async()=>{
 const {createOddballzShelfSound,loadOddballzShelfWaves}=await import('../../web/oddballz/shelf-sound.js');
 const {playOddballzPhysicalSound}=await import('../../web/oddballz/physical-owner.js');
 const {read,bundle,hashes}=stockSharedWaveBundle([
  'MA_CRAK1','MA_FDOT1','MA_FDOT2','MA_HIT3','MA_NUET1','MA_ON1','MA_PICK1','MA_STUK1',
  'MUTATE17','MUTATE3','MUTATE7','MUTATE5'
 ],['MUTATE18']);
 for(const edition of ['base','retail']){
  const {entries}=JSON.parse(read('sounds/'+edition+'/module.json'));
  assert.equal(entries.some(row=>row.type==='WAV'&&row.name.toUpperCase()==='BOGUS'),false);
 }
 const resources=await loadOddballzShelfWaves(bundle),played=[],opened=[],f=fixture(),m=await api();
 const host=createOddballzShelfSound(resources,{running:true,playWave(bytes){
  if(bytes)played.push(createHash('sha256').update(bytes).digest('hex'));return 1;
 }},f.context.random,()=>100);
 const context=host.soundContext,open=context.platform.openFile;
 context.platform.openFile=(path,...args)=>{opened.push(path);return open(path,...args);};
 f.context.soundContext=context;f.context.stageRoot='';
 const shell=host.bindShell({active:true}),cat=createOddballzCat();
 cat.being={sprite:{fudgers:createOddballzScriptFudgers()},model:f.model};
 for(const type of [12,13]){
  const input=f.resources.foods.get(type);
  input.sounds=read('common/base/text/EY_SND.txt');input.scripts=scriptBytes(38);
  const eye=make(m,f,type);
  assert.equal(eye.sound.table.names[67],'BOGUS.WAV');
  m.returnOddballzEye(eye,{cat,shell,shapePercentages:new Int16Array(87)});
 }
 assert.deepEqual(opened,Array(4).fill('\\Sounds\\BOGUS.WAV'));assert.deepEqual(played,[]);
 const magnet={type:18,sound:createOddballzSoundOwner(context.shared,{...context,random:f.context.random})};
 magnet.sound.setup(resources.table,'');playOddballzPhysicalSound(magnet,67,shell);
 assert.deepEqual(played,[hashes.get('MA_CRAK1')]);
});

test('a Cat-caught Grub enters secondary 3, swings from the Cat and advances to its captured action',async()=>{
 const m=await api(),{world,f,foods,cursors,tips}=await manualJar(),food=foods[0];
 world.shell.left=[0,0];world.cat.attachedType=food.type;world.cat.middle={x:320,y:220};
 food.behavior.state=2;food.sm.state=0;food.field8259=0;food.field8235=8;
 food.sliders[1].setValue(100);f.context.random.next=()=>99;food.sprite.trace=[];
 m.tickOddballzFood(food,world);
 assert.deepEqual([food.behavior.state,food.sm.state,food.field8235,food.z],[3,6,8,5000]);
 assert.equal(food.sprite.swing,world.cat);assert.deepEqual(tips,[0x2346]);assert.deepEqual(cursors,[]);
 assert.ok(food.sprite.trace.some(([kind,layer,id])=>kind==='layer play'&&layer===0&&id===41));
 for(let tick=0;tick<18&&food.sm.state!==9;tick++)m.tickOddballzFood(food,world);
 assert.equal(food.sm.state,9);assert.equal(food.sprite.swing,0);
 assert.ok(food.sprite.history.includes(33));
});
test('manual GrubJar press checks each actual grub once when all three are busy',async()=>{
 const {jar,world,f,foods,point}=await manualJar();for(const food of foods)food.sm.state=3;
 let draws=0;f.context.random.next=()=>{draws++;return 2;};point();
 assert.equal(draws,1);assert.deepEqual([jar.holder,jar.shown,jar.held,world.held,world.grabWait],[f.shelf,0,0,0,3]);
 assert.deepEqual(f.events.filter(e=>e[0]==='resolve'&&[9,10,11].includes(e[1])),[['resolve',11],['resolve',9],['resolve',10]]);
});

test('manual GrubJar ignores a held pointer and a press outside its absolute override rectangle',async()=>{
 const {world,f,point}=await manualJar();f.context.random.next=()=>assert.fail('no grub selection');
 world.held=1;point();world.held=0;world.shell.x[0]=71;point();
 assert.equal(world.grabWait,0);assert.equal(world.held,0);
});

test('manual GrubJar transfers a left press to the first hidden grub and aligns its grab ball to the pointer',async()=>{
 const {jar,world,f,foods,tips,cursors,point}=await manualJar(),[food,,busy]=foods;
 busy.sm.state=2;const draws=[2,18,20,30,40,1,2];f.context.random.next=()=>draws.length?draws.shift():99;
 point();assert.deepEqual(draws,[]);
 assert.deepEqual([jar.held,jar.holder,jar.shown,world.held,world.grabWait],[0,f.shelf,0,1,3]);
 assert.deepEqual([food.held,food.shown,food.holder,food.z,food.behavior.state,food.sm.state,food.field8235,food.field8239],[1,1,null,5000,6,6,5,8]);
 assert.deepEqual([food.sliders[2].value,food.sliders[3].value,food.sliders[0].value],[20,30,40]);
 assert.deepEqual([world.cat.events[0],world.cat.field917f],[22,0]);assert.deepEqual(tips,[0x2346]);assert.deepEqual(cursors,[[4,true]]);
 const {oddballzCreatureBallPoint}=await import('../../web/oddballz/creature.js');
 assert.deepEqual(oddballzCreatureBallPoint(food,14),{x:70,y:90});
 assert.deepEqual(f.events.filter(e=>e[0]==='resolve'&&[9,10,11].includes(e[1])),[['resolve',11],['resolve',9],['resolve',9],['resolve',9]]);
});

test('manual GrubJar button release restores the hand and returns the actual grub to exploration',async()=>{
 const {world,f,foods,cursors,point}=await manualJar(),food=foods[0];
 const tube=createOddballzSprite(24);tube.holder=null;tube.middle={x:300,y:100};tube.rect={left:290,top:90,right:310,bottom:110};f.owners.set(24,tube);
 world.cat.rect={left:450,top:380,right:500,bottom:440};world.cat.middle={x:475,y:410};world.cat.field917b=1;
 const draws=[0,14,20,30,40,1,2];f.context.random.next=()=>draws.length?draws.shift():99;
 point();world.shell.left=[0,1];
 const m=await api();for(let i=0;i<4&&food.behavior.state!==2;i++)m.tickOddballzFood(food,world);
 assert.deepEqual([world.held,food.held,food.z,food.field8235,food.behavior.state],[0,0,0,0,2]);
 assert.deepEqual(cursors,[[4,true],[0]]);assert.ok(food.sm.history.includes(7));
});

test('releasing a Jar Grub rewards an eligible hatchling beside a closer creature in an excluded state',async()=>{
 const {world,f,foods,point}=await manualJar(),food=foods[0],cat=world.cat;
 const {createOddballzCatSliderBank}=await import('../../web/oddballz/cat-sliders.js');
 const tube=createOddballzSprite(24);tube.middle={x:300,y:100};f.owners.set(24,tube);
 const hatched={shown:1,inEgg:0,out:1,holder:null};
 Object.assign(cat,hatched,{sliders:createOddballzCatSliderBank(()=>0),field9737:3,field9739:4,field973b:5,field973d:6,field917b:1,
  rect:{left:50,top:80,right:100,bottom:130},middle:{x:75,y:105}});
 const {createOddballzBrain}=await import('../../web/oddballz/brain.js');
 const events=new Uint8Array(3960),row=new DataView(events.buffer,25*20,20);
 row.setInt16(2,252,true);row.setInt16(4,65,true);
 world.brain=createOddballzBrain({events,responses:new Uint8Array(716),groups:new Uint8Array(600)},f.context.random);
 cat.being={model:{learningRate:5}};cat.learningPacket=[9,25,252,-1,-1,99,28];
 for(const [i,center] of [[0,49],[2,50],[3,80],[5,10]])cat.sliders[i].setCenter(center);
 const draws=[0,14,20,30,40,1,2];f.context.random.next=()=>draws.length?draws.shift():99;
 point();assert.equal(food.held,1);
 const nearer=Object.assign(createOddballzCat(),hatched,{middle:{...food.middle},rect:{...food.rect},baseSize:cat.baseSize,field917b:1,
  sliders:createOddballzCatSliderBank(()=>0)});
 nearer.sm.state=0x63;
 world.units=[world,{cat:nearer}];
 world.shell.left=[0,1];const m=await api();m.tickOddballzFood(food,world);
 assert.equal(world.held,0);assert.ok(food.sm.history.includes(7));
 assert.deepEqual([0,2,3,5,7,11].map(i=>cat.sliders[i].value),[47,54,55,44,35,65]);
 assert.equal(world.brain.selectHatchResponse(),252);
 assert.deepEqual([nearer.sliders[7].value,nearer.sliders[11].value],[50,50]);
});

test('manual GrubJar drop on the Cat reinforces six real slider channels before exploration',async()=>{
 const {world,f,foods,point}=await manualJar(),food=foods[0],cat=world.cat;
 const {createOddballzCatSliderBank}=await import('../../web/oddballz/cat-sliders.js');
 cat.sliders=createOddballzCatSliderBank(()=>0);
 const {createOddballzBrain}=await import('../../web/oddballz/brain.js');
 const events=new Uint8Array(3960),row=new DataView(events.buffer,25*20,20);
 row.setInt16(2,252,true);row.setInt16(4,65,true);
 world.brain=createOddballzBrain({events,responses:new Uint8Array(716),groups:new Uint8Array(600)},f.context.random);
 cat.being={model:{learningRate:5}};
 cat.learningPacket=[9,25,252,-1,-1,99,28];
 for(const [i,center] of [[0,49],[2,50],[3,80],[5,10]])cat.sliders[i].setCenter(center);
 Object.assign(cat,{field9737:3,field9739:4,field973b:5,field973d:6,field917b:1,rect:{left:50,top:80,right:100,bottom:130},middle:{x:75,y:105}});
 const tube=createOddballzSprite(24);tube.middle={x:300,y:100};f.owners.set(24,tube);
 const draws=[0,14,20,30,40,1,2];f.context.random.next=()=>draws.length?draws.shift():99;
 point();world.shell.left=[0,1];const m=await api();m.tickOddballzFood(food,world);
 assert.deepEqual([0,2,3,5,7,11].map(i=>cat.sliders[i].value),[47,54,55,44,35,65]);
 assert.equal(world.brain.selectHatchResponse(),252);
 assert.deepEqual(cat.learningPacket,[9,25,-1,-1,-1,99,28]);
 assert.equal(world.held,0);assert.ok(food.sm.history.includes(7));
});

async function dropGrubIntoFunnel({eggReturning=false,keepHeld=false}={}){
 const {world,f,foods,point,cursors}=await manualJar(),food=foods[0];
 const {createOddballzEgg,updateOddballzFunnel}=await import('../../web/oddballz/egg.js');
 const tube=createOddballzSprite(24);tube.middle={x:300,y:100};f.owners.set(24,tube);
 world.cat.rect={left:450,top:380,right:500,bottom:440};world.cat.middle={x:475,y:410};world.cat.field917b=1;
 const shelf={left:0,top:180,right:450,bottom:260};Object.assign(f.shelf.rect,shelf);
 world.crate.strip={named:name=>name==='ShlfA'?shelf:{left:90,top:180,right:150,bottom:205}};
 world.place={x:0,y:180};world.funnel=createOddballzSprite(2);world.note=()=>{};
 const draws=[0,14,20,30,40,1,2];f.context.random.next=()=>draws.length?draws.shift():99;
 world.egg=createOddballzEgg(f.shelf);world.cat.sm.state=1;world.foodOwners=foods;
 point();updateOddballzFunnel(world);assert.equal(world.crate.funnel,1,'dangling registered grub opens the shelf funnel');
 world.shell.field214=0;
 const m=await api(),tick=()=>m.tickOddballzFood(food,world);
 if(eggReturning){
  const egg=createOddballzEgg(f.shelf);egg.falling=1;
  world.units=[world,{cat:createOddballzCat(),egg}];world.crate.funnelBusy=1;
  world.shell.x=[550,70];world.shell.y=[100,90];tick();
  world.shell.x=[550,550];world.shell.y=[100,100];tick();
  assert.ok(food.middle.x>shelf.right);updateOddballzFunnel(world);
 }
 if(!keepHeld){world.shell.left=[0,1];tick();}
 return{world,f,food,cursors,tick};
}

test('a Grub held across the room from a returning egg resumes its funnel action only when carried back',async()=>{
 const {world,f,food,tick}=await dropGrubIntoFunnel({eggReturning:true,keepHeld:true});
 f.context.random.next=()=>0;
 const admissions=[];
 food.sound.admit=request=>admissions.push(request.id);
 const advance=()=>{for(let i=0;i<5;i++)tick();};
 advance();
 assert.equal(food.sm.state,6);assert.equal(food.sprite.history[0],4);
 assert.deepEqual(admissions,[]);
 world.shell.x=[70,550];tick();world.shell.x=[70,70];advance();
 assert.equal(food.sprite.history[0],40);assert.ok(admissions.includes(147));
 assert.equal(world.units[1].egg.falling,1);assert.equal(world.crate.funnelBusy,1);
});

test('a returning egg keeps the shared funnel open without taking a Grub released across the room',async()=>{
 const {world,food}=await dropGrubIntoFunnel({eggReturning:true});
 assert.equal(world.held,0);assert.equal(food.held,0);
 assert.ok(food.sm.history.includes(7));assert.ok(!food.sm.history.includes(8));
 assert.equal(food.holder,null);assert.equal(food.shown,1);
 assert.deepEqual([world.units[1].egg.falling,world.crate.funnel,world.crate.funnelBusy],[1,1,1]);
});

test('manual GrubJar funnel release accelerates the grub into the shelf and restores hidden ownership',async()=>{
 const {world,f,food,cursors,tick}=await dropGrubIntoFunnel();
 assert.deepEqual([world.held,food.held,world.crate.funnelBusy,food.field8235,food.sm.state,food.z],[0,0,1,0,8,-10400]);
 assert.deepEqual(cursors,[[4,true],[0]]);assert.equal(food.soundRequest.id,150);
 assert.deepEqual(Array.from(food.sprite.history.slice(0,5)),[40,40,40,40,40]);
 assert.deepEqual([food.field824f,food.field8257],[1.5,1]);
 tick();assert.deepEqual([food.field824f,food.field8257],[2.25,2]);
 for(let i=0;i<20&&food.sm.state===8;i++)tick();
 assert.deepEqual([food.sm.state,food.behavior.state,food.z,food.shown],[1,1,0,0]);
 assert.equal(food.holder,f.shelfLimbo);assert.deepEqual([world.crate.funnel,world.crate.funnelBusy],[0,0]);
});

test('the shared Incubator stays open until both the released Grub and the returning egg land',async()=>{
 const {openOddballzFunnel}=await import('../../web/oddballz/egg.js');
 for(const eggFirst of [false,true]){
  const {world,f,food,tick}=await dropGrubIntoFunnel();
  const other={cat:createOddballzCat(),egg:createOddballzSprite(14)};
  world.units=[world,other];other.egg.falling=1;
  function landEgg(){
   other.egg.falling=0;openOddballzFunnel(world,0,other.egg);
  }
  const state=()=>[world.crate.funnel,world.crate.funnelBusy];
  if(eggFirst){landEgg();assert.deepEqual(state(),[1,1]);}
  for(let n=0;n<20&&food.sm.state===8;n++)tick();
  assert.equal(food.sm.state,1);assert.equal(food.holder,f.shelfLimbo);
  if(!eggFirst){assert.deepEqual(state(),[1,1]);landEgg();}
  assert.deepEqual(state(),[0,0]);
 }
});

test('a held egg keeps its reopened funnel when a Grub finishes recovering on the floor',async()=>{
 const {world,food,tick}=await dropGrubIntoFunnel();
 const {openOddballzFunnel,updateOddballzFunnel,createOddballzEgg}=await import('../../web/oddballz/egg.js');
 const other={cat:createOddballzCat(),egg:createOddballzEgg(world.shelf)};
 world.units=[world,other];
 // The fixture has one pose. Keep it playing across the interruption so that 1108:1ef6
 // samples an unfinished script before it clears the fall and starts recovery.
 pushOddballzScript(food.sprite,[0,0,0],food.body);
 openOddballzFunnel(world,0);tick();
 assert.equal(food.field8243,1);assert.equal(food.sm.state,8);
 Object.assign(other.egg,{held:1,holder:null,middle:{x:100,y:160}});
 updateOddballzFunnel(world);assert.equal(world.crate.funnel,1);
 for(let i=0;i<8&&food.behavior.state!==2;i++)tick();
 assert.deepEqual([food.behavior.state,food.sm.state,food.shown,food.holder],[2,3,1,null]);
 assert.equal(world.crate.funnel,1);assert.equal(world.crate.funnelBusy,0);
 other.egg.held=0;updateOddballzFunnel(world);assert.equal(world.crate.funnel,0);
});

test('manual GrubJar funnel release recovers to exploration when the funnel closes above the shelf',async()=>{
 const {world,food,tick}=await dropGrubIntoFunnel();
 world.crate.funnel=0;world.crate.funnelBusy=0;tick();assert.equal(food.field8243,1);assert.equal(food.z,0);
 for(let i=0;i<8&&food.behavior.state!==2;i++)tick();
 assert.deepEqual([food.behavior.state,food.sm.state,food.shown,food.holder],[2,3,1,null]);
 assert.equal(food.field824f,2.25);
});

test('Food primary state 2 preserves presentation when the first authored action is missing',async()=>{
 const {food,cat,f,tick}=await slimeTarget();cat.middle.x=400;cat.field917b=1;cat.field917f=77;
 const m=await api();f.owners.set(9,food);
 for(const type of [10,11])f.owners.set(type,make(m,f,type));
 assert.throws(()=>tick(0,0,0),/no action 23/);
 assert.deepEqual([food.sm.state,food.shown,food.holder,food.z,cat.field917f],[2,1,null,-1000,77]);
 assert.deepEqual([food.field8245,food.field8247,food.field8243,food.field8259],[0,20,0,0]);
});

test('food startup registers each completed owner in native order before either machine starts',async()=>{
 const m=await api(),f=fixture(),list=[f.shelfLimbo,f.shelf],observed=[];
 const get=f.resources.foods.get.bind(f.resources.foods);
 f.resources.foods.get=type=>{observed.push([type,...list.map(s=>s.type)]);return get(type);};
 m.registerOddballzFoodOwners(list,f.resources,f.context);
 assert.deepEqual(observed,[[9,3,1],[10,9,3,1],[11,10,9,3,1],[12,11,10,9,3,1],[13,12,11,10,9,3,1]]);
 assert.deepEqual(list.map(s=>s.type),[13,12,11,10,9,3,1]);
 const foods=list.slice(0,5);assert.equal(new Set(foods.map(s=>s.model)).size,5);
 for(const food of foods){
  assert.equal(food.holder,f.shelfLimbo);
  assert.deepEqual([food.sm.state,food.behavior.state,food.field8235,food.fieldb3,food.fieldb1],[0,0,0,1,1]);
 }
});

test('failed type11 setup leaves only types9 and10 in the food registration prefix',async()=>{
 const m=await api(),f=fixture(),list=[f.shelfLimbo,f.shelf];f.resources.foods.delete(11);
 assert.throws(()=>m.registerOddballzFoodOwners(list,f.resources,f.context),/no type11/);
 assert.deepEqual(list.map(s=>s.type),[10,9,3,1]);
 assert.equal(list[0].sm.state,0);assert.equal(list[1].behavior.state,0);
});

test('food construction assembles real mode1, physical, slider, sound and two machine owners without entering them',async()=>{
 const m=await api(),f=fixture(),c=make(m,f);
 assert.equal(c.type,9);assert.equal(c.bodyMode,1);assert.ok(c.body.state===c.state&&c.sprite.fudgers.length===76);
 assert.equal(c.sprite.levels.length,2);assert.equal(c.sprite.layers.length,2);assert.equal(c.sprite.levels[0].words.length,5000);
 assert.equal(c.sm.state,0);assert.equal(c.behavior.state,0);assert.ok(c.sm!==c.behavior);assert.equal(c.sprite.updates,0);
 assert.equal(c.sliders.length,4);assert.deepEqual(c.sliders.map(s=>[s.id,s.mode,s.center,s.value]),[[0,2,50,50],[1,2,50,57],[2,2,50,50],[3,2,50,50]]);
 assert.deepEqual([c.sliders[0].period,c.sliders[0].shape],[100,50]);assert.equal(c.sound.nameCount,1);assert.ok(c.sound.random===f.context.random);
 assert.equal(c.sprite.throwDeceleration,3);assert.deepEqual([c.takeable,c.friction,c.spread,c.field7f71,c.field8235,c.field8237],[0,.65,0,7,0,0]);
 assert.equal(c.field7f45,.7999999999999999,'stored-double .7 plus extended1/10');
 assert.ok(c.holder===f.shelfLimbo);assert.equal(c.shown,0);assert.deepEqual([c.fieldb1,c.fieldb3],[1,1]);
 assert.deepEqual(c.sm.names,f.resources.stateNames);assert.deepEqual(c.behavior.names,f.resources.behaviorStateNames);
 assert.ok(c.sm.names!==f.resources.stateNames&&c.behavior.names!==f.resources.behaviorStateNames);
 //+58 normalizes extents then subtracts the posed chest, rather than
 //centering the box. Even this zero-scale query publishes bounds to drawn.
 assert.deepEqual(c.rect,{left:320,top:170,right:330,bottom:180});assert.deepEqual(c.middle,{x:325,y:175});
 assert.deepEqual(Array.from(c.drawn.slice(0x3a,0x3e)),[-5,-5,5,5]);
 assert.ok(c.drawn.every((x,i)=>i>=0x3a&&i<0x3e||x===0));assert.deepEqual([long(c.state,7),long(c.state,0x15)],[0,0]);
 assert.deepEqual([c.sprite.fudgers[18].target,c.sprite.fudgers[17].target],[100,130]);assert.ok(c.sprite.fudgers[17].once&&c.sprite.fudgers[18].once);
 assert.deepEqual([c.sprite.fudgers[1].min,c.sprite.fudgers[1].max,c.sprite.fudgers[2].min,c.sprite.fudgers[2].max],[-40,40,-50,50]);
 assert.equal(c.sprite.fudgers[0].maxSpeed,50);assert.equal(c.sprite.fudgers[1].maxSpeed,30);
 assert.equal(f.draws(),157,'only this no-AUTO tiny SCP: coefficient1 + table150 + load index1 + settings5');assert.equal(f.reads(),1);
});

test('type9 through13 select their real resource entry and native7f71 values, parsing fresh script owners',async()=>{
 const m=await api();for(const [type,field]of [[9,7],[10,11],[11,5],[12,0],[13,0]]){
  const f=fixture(),first=make(m,f,type);assert.equal(first.type,type);assert.equal(first.field7f71,field);
  const second=make(m,f,type);assert.ok(first.sprite.library!==second.sprite.library&&first.sound!==second.sound&&first.sm!==second.sm);
  first.sprite.library.actions[0].start=9;assert.equal(second.sprite.library.actions[0].start,1);
 }
});

test('each food owns its live model and nested backups while decoded texture pixels remain shared',async()=>{
 const m=await api(),f=fixture(),a=make(m,f,12),b=make(m,f,13);
 assert.ok(a.model!==b.model&&a.model!==f.model&&b.model!==f.model);
 assert.ok(a.model.colours!==b.model.colours&&a.model.coloursBackup!==b.model.coloursBackup);
 assert.ok(a.model.textureList[0]!==b.model.textureList[0]&&a.model.defaultFactors[0]!==b.model.defaultFactors[0]);
 a.model.colours[0]=77;a.model.coloursBackup[0]=45;a.model.textureList[0].flag=0;a.model.defaultFactors[0][0]=9;
 assert.deepEqual([b.model.colours[0],b.model.coloursBackup[0],b.model.textureList[0].flag,b.model.defaultFactors[0][0]],[248,248,1,50]);
 assert.deepEqual([f.model.colours[0],f.model.coloursBackup[0],f.model.textureList[0].flag,f.model.defaultFactors[0][0]],[248,248,1,50]);
 m.startOddballzFood(a);assert.equal(a.model.colours[0],45);assert.equal(b.model.colours[0],248);assert.equal(a.ballz.textureFlags[0],0);
 assert.ok(a.ballz.materialTextures[0].pixels===f.pixels&&b.ballz.materialTextures[0].pixels===f.pixels);
});

test('food constructor orders coefficient, material/sound/table, profile/sound settings and drawn geometry',async()=>{
 const m=await api(),f=fixture();let flag=5;
 Object.defineProperty(f.shared,'field6a5c',{get:()=>flag,set(value){f.events.push('sound');assert.equal(f.draws(),1);flag=value;},configurable:true});
 f.onTexture(()=>assert.equal(f.draws(),1));const c=make(m,f);
 assert.deepEqual(f.events.slice(0,4),['random','material','sound','random']);
 assert.deepEqual(f.events.filter(Array.isArray).filter(e=>e[0]==='profile'),[["profile",21,50],["profile",22,50],["profile",23,50],["profile",24,50]]);
 assert.equal(f.events.filter(e=>e==='material').length,1);assert.ok(f.events.findIndex(e=>e==='animation')>f.events.findIndex(e=>Array.isArray(e)&&e[0]==='resolve'));
 assert.ok(c.ballz.materialTextures[0].pixels===f.pixels);assert.equal(f.shared.epoch,0);
});

test('missing profile and geometry dependencies retain native completed prefixes without starting machines',async()=>{
 const m=await api(),f=fixture(),error=Error('global profile unavailable');f.context.readProfileInt=()=>{throw error;};
 assert.throws(()=>make(m,f),e=>e===error);assert.equal(f.draws(),153);assert.equal(f.reads(),0);assert.equal(f.events.filter(e=>e==='material').length,1);
 const g=fixture(),missing=Error('ShelfLimbo unavailable');g.onResolve(type=>{if(type===3)throw missing;});
 assert.throws(()=>make(m,g),e=>e===missing);assert.equal(g.draws(),157);assert.equal(g.reads(),0);assert.equal(g.events.includes('stop'),false);
});

test('primary names load follows real drawn rectangle query and secondary names precede it',async()=>{
 const m=await api(),f=fixture(),error=Error('primary names unavailable');
 Object.defineProperty(f.resources,'stateNames',{get(){assert.equal(f.draws(),157);assert.equal(f.reads(),1);throw error;}});
 assert.throws(()=>make(m,f),e=>e===error);assert.equal(f.events.includes('stop'),false);
 const g=fixture();Object.defineProperty(g.resources,'behaviorStateNames',{get(){assert.equal(g.draws(),157);assert.equal(g.reads(),0);throw error;}});
 assert.throws(()=>make(m,g),e=>e===error);
});

test('separate food start enters both actual machines, resets paint and executes the first common body tail',async()=>{
 const m=await api(),f=fixture(),c=make(m,f),material=c.ballz.materialTextures[0],rect=c.rect,middle=c.middle,clamp=c.clampRect;
 c.field8245=12;c.field823b=7;c.field823d=9;c.field825b=6;c.sound.count=2;c.sound.epoch=33;
 c.model.colours[0]=77;c.ballz.paintFlags[0]=1;c.sprite.fudgers[6].setNow(19);
 const bankCalls=[];for(const [i,b]of c.sprite.fudgers.entries()){const update=b.update;b.update=function(value){bankCalls.push(i);return update.call(this,value);};}
 f.events.length=0;f.onStop(sound=>{assert.ok(sound===c.sound);assert.equal(sound.count,0);assert.deepEqual([c.field8245,c.field823b,c.field823d,c.field825b],[0,0,0,0]);assert.equal(c.sprite.updates,0);});
 m.startOddballzFood(c);
 assert.deepEqual(f.events.slice(0,4),['stop','random',['resolve',3],['resolve',1]]);
 assert.deepEqual([c.sm.state,c.behavior.state,c.sm.history[0],c.behavior.history[0],c.sm.entering,c.behavior.entering],[1,1,1,1,0,0]);
 assert.equal(c.field8245,1);assert.equal(c.field8259,1);assert.equal(c.sprite.updates,1);assert.equal(c.sound.epoch,33);assert.equal(f.shared.epoch,158);
 assert.deepEqual(bankCalls,[0,1,2,17,18,13,12]);assert.equal(c.sprite.fudgers[6].once,true);
 assert.deepEqual([long(c.state,0x15),long(c.state,7)],[260,200],'synthetic direct setup/empty-body path, not a claim about later real-food pose');
 assert.equal(c.ballz.paintFlags[0],0);assert.equal(c.model.colours[0],c.model.coloursBackup[0]);
 assert.ok(c.ballz.materialTextures[0]!==material&&c.ballz.materialTextures[0].pixels===f.pixels);
 assert.ok(c.rect===rect&&c.middle===middle&&c.clampRect===clamp);assert.ok(c.holder===f.shelfLimbo);assert.equal(c.shown,0);
 assert.deepEqual(c.drawn,c.state);assert.equal(f.draws(),158);
});

test('native holder setup dirties the actual Shelf owner when leaving it before publishing ShelfLimbo',async()=>{
 const m=await api(),f=fixture(),c=make(m,f);c.holder=f.shelf;f.shelf.fieldb1=f.shelf.fieldb3=0;
 f.events.length=0;m.startOddballzFood(c);
 assert.deepEqual(f.events.filter(e=>Array.isArray(e)&&e[0]==='resolve'),[['resolve',3],['resolve',1],['resolve',1]]);
 assert.deepEqual([f.shelf.fieldb1,f.shelf.fieldb3],[1,1]);assert.ok(c.holder===f.shelfLimbo);
});

test('post-entry alignment reads actual updated tilt/roll and runs after the primary body',async()=>{
 const m=await api(),f=fixture(),c=make(m,f),events=[];
 c.sprite.fudgers[2].setNow(20);c.sprite.fudgers[1].setNow(-15);
 for(const i of [2,1]){const b=c.sprite.fudgers[i],save=b.saveAlignment,start=b.startAlignment;
  b.saveAlignment=function(value){events.push([i,'save',value,c.sprite.updates]);return save.call(this,value);};
  b.startAlignment=function(value){events.push([i,'start',value,c.sprite.updates]);return start.call(this,value);};}
 m.startOddballzFood(c);assert.deepEqual(events,[[2,'save',0,1],[2,'start',5,1],[1,'save',0,1],[1,'start',5,1]]);
 assert.deepEqual([c.state[10],c.state[11]],[20,-15]);assert.equal(c.sprite.fudgers[2].mode,3);assert.equal(c.sprite.fudgers[1].mode,3);
});

test('loaded sound stop failure retains machine/clear prefix and prevents random, holder, paint and body work',async()=>{
 const m=await api(),f=fixture(),c=make(m,f),error=Error('stop failed'),material=c.ballz.materialTextures[0];
 c.sound.count=2;c.field8245=9;c.field823b=7;c.field823d=8;c.field825b=6;c.shown=1;c.holder=null;
 f.events.length=0;f.onStop(()=>{throw error;});assert.throws(()=>m.startOddballzFood(c),e=>e===error);
 assert.deepEqual(f.events,['stop']);assert.equal(f.draws(),157);assert.equal(c.sound.count,0);
 assert.deepEqual([c.field8245,c.field823b,c.field823d,c.field825b],[0,0,0,0]);assert.equal(c.sprite.updates,0);
 assert.deepEqual([c.behavior.state,c.sm.state,c.behavior.entering,c.sm.entering],[1,1,1,1]);
 assert.ok(c.ballz.materialTextures[0]===material);assert.equal(c.shown,1);assert.equal(c.holder,null);
});

test('missing start holder and failed paint input stop at their actual late boundaries',async()=>{
 const m=await api(),f=fixture(),c=make(m,f),error=Error('owner vanished');f.onResolve(type=>{if(type===3)throw error;});
 const material=c.ballz.materialTextures[0];assert.throws(()=>m.startOddballzFood(c),e=>e===error);
 assert.equal(f.draws(),158);assert.equal(c.sprite.updates,0);assert.ok(c.ballz.materialTextures[0]===material);
 const g=fixture(),d=make(m,g),paintError=Error('decoded image unavailable');d.holder=null;d.shown=1;g.onTexture(()=>{throw paintError;});
 assert.throws(()=>m.startOddballzFood(d),e=>e===paintError);assert.ok(d.holder===g.shelfLimbo);assert.equal(d.shown,0);
 assert.equal(d.field8245,0);assert.equal(d.sprite.updates,0);assert.equal(d.ballz.materialTextures[0],null);assert.equal(g.draws(),158);
});

test('actual food constructor and start preserve a real ShelfLimbo owner when native Shelf lookup explicitly returns null',async()=>{
 const m=await api(),physical=await import('../../web/oddballz/physical-owner.js'),f=fixture();
 const limbo=createOddballzSprite(4);f.owners.set(4,limbo);f.owners.delete(1);
 f.resources.defaultSounds=new TextEncoder().encode('Sounds root path=Sounds\ndefault\n\n');
 const originalResolve=f.context.resolveSprite;
 f.context.resolveSprite=function(type){
  if(type===1){f.events.push(['resolve',1]);return null;}
  return originalResolve.call(this,type);
 };
 const shelfLimbo=physical.createOddballzShelfLimbo(f.resources,f.context);f.owners.set(3,shelfLimbo);
 assert.equal(f.draws(),0);assert.ok(shelfLimbo.holder===limbo);assert.equal(shelfLimbo.shown,0);
 assert.deepEqual(shelfLimbo.sound.table.names,['default']);f.events.length=0;
 const food=make(m,f);assert.ok(food.holder===shelfLimbo);assert.equal(f.draws(),157);
 m.startOddballzFood(food);
 assert.ok(food.holder===shelfLimbo&&shelfLimbo.holder===limbo);assert.ok(food.sound!==shelfLimbo.sound);
 assert.equal(food.shown,0);assert.equal(food.sm.state,1);assert.equal(food.behavior.state,1);assert.equal(food.sprite.updates,1);
 assert.equal(f.draws(),158);assert.equal(f.shelf.fieldb1,undefined,'no substitute Shelf is silently dirtied');
 assert.deepEqual(f.events.filter(e=>Array.isArray(e)&&e[0]==='resolve'),[['resolve',3],['resolve',1],['resolve',3],['resolve',1]]);
});
