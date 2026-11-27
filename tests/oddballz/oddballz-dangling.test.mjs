// Native dangling10e0:5e5d, retained full operands in local dangling-*.asm.
// Real script/fudger components with synthetic poses/foods, no assets or browser.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as states from '../../web/oddballz/states.js';
import {stepOddballzCarrying} from '../../web/oddballz/attacking.js';
import {createOddballzCatSliderBank} from '../../web/oddballz/cat-sliders.js';
import {createOddballzSoundOwner,createOddballzSoundSharedState} from '../../web/oddballz/sound-queue.js';
import {createOddballzScriptSprite,loadOddballzScripts,ODDBALLZ_OPCODES as OP} from '../../web/oddballz/script.js';
import {createOddballzScriptFudgers} from '../../web/oddballz/fudger.js';

function fixture(){
 let answers=[],calls=0;const random={next(){calls++;return answers.length?answers.shift():100;}};
 const trace=[],stage={width:640,height:480},cat=states.createOddballzCat(),sprite=createOddballzScriptSprite(random),state=new Int16Array(0x5cc);
 const body={state,ballCount:67,defaultGlue:0,stage,frameFlags:()=>0,alignedFrame(f){state[0]=f;},endOfUpdate(){trace.push(['frame',state[0]]);}};
 // Stable synthetic stage dependency only; this body does not apply tether physics.
 const cursorTarget={type:5,middle:{x:100,y:110}};body.resolveSprite=type=>{assert.equal(type,5);return cursorTarget;};
 const library={states:2,start:1,any:0,actions:Array.from({length:0x408},()=>({count:1,start:1,end:1,glue:0,transition:0,offset:0})),pool:Int16Array.from([4,OP.startPos,10,OP.endPos])};
 loadOddballzScripts(sprite,library,body);sprite.trace=trace;sprite.fudgers=createOddballzScriptFudgers();
 const sizes=new Int16Array(67);sizes[36]=20;state[21]=256;
 const positions=new Int16Array(67*3);positions[108]=7;positions[109]=3;
 const being={sprite,body,state,scriptBounds:{left:0,top:0,right:40,bottom:40},ballz:{balls:67,added:0,sizes},model:{extraSounds:0,sizeDiffs:new Int16Array(67)},rect:{left:10,top:20,right:50,bottom:60},poseOf:()=>({positions,bounds:{left:0,top:0,right:40,bottom:40}})};
 Object.assign(cat,{being,trace,inEgg:0,held:1,sliders:new Int16Array(15),shaken:0,shakeTicks:0});cat.sm.state=states.ODDBALLZ_STATE.dangling;
 const foods=[9,10,11].map(type=>({type,holder:null,field8235:0,sm:{state:0}}));
 const w={cat,random,stage,held:1,list:foods,crate:{funnel:0},shell:{x:[100,90],y:[110,100],right:[1,0]},retail:true,
  cursor(base,reset){trace.push(['cursor',base,reset]);},cursorGo(base){trace.push(['cursor go',base]);},afterScript(){trace.push(['after script']);}};
 calls=0;return{w,cat,sprite,body,trace,foods,cursorTarget,setRandom(...values){answers=values;calls=0;},calls:()=>calls,
  done(){const stack=sprite.levels[sprite.level];stack.pos=stack.top=0;sprite.action=-1;},
  plays(){return trace.filter(e=>e[0]==='play').map(e=>e[1]);}};
}
const step=(f,enter=0,leave=0)=>states.stepOddballzDangling(f.w,enter,leave);

test('right pickup stops the active Wave before the Cat emotion and invalidates the shared playback epoch',()=>{
 const f=fixture(),shared=createOddballzSoundSharedState(),stops=[];
 shared.field0d92=1;
 const owner=createOddballzSoundOwner(shared,{random:f.w.random,readTicks:()=>0,
  play:()=>assert.fail('pickup must not drain the queue'),onOverflow:()=>assert.fail('unexpected overflow'),
  platform:{playWave(sample,flags){stops.push([sample,flags,f.calls(),f.trace.some(row=>row[0]==='emotion')]);}}});
 owner.table={};owner.primaryId=8;f.cat.sound=owner;
 f.setRandom(777,100,49,1);step(f,1);
 assert.deepEqual(stops,[[null,0,0,false]]);
 assert.equal(shared.epoch,777);assert.equal(f.calls(),4);
 assert.equal(owner.primaryId,8);owner.expire();assert.equal(owner.primaryId,-1);
});

for(const [gate,second,drift] of [[49,0,1],[49,1,2],[50,0,-3],[50,1,-2]])test(`dangling enter consumes sound-stop RNG before drift ${drift}, clears the native food selector and follows ball36`,()=>{
 const f=fixture();f.foods[0].holder='cat';f.foods[0].field8235=8;f.foods[1].holder='shelf';f.foods[1].field8235=5;f.setRandom(777,100,gate,second);
 f.sprite.targetSprite=f.foods[0];f.sprite.lookSprite=f.cursorTarget;
 const cursor=f.w.cursor;f.w.cursor=(...args)=>{
  assert.equal(f.sprite.targetSprite,0);assert.equal(f.sprite.lookSprite,f.cursorTarget);cursor(...args);
 };
 f.body.endOfUpdate=()=>{f.body.state[21]=512;};step(f,1);
 assert.equal(f.calls(),4);assert.equal(f.sprite.fudgers[0].drift,drift);assert.equal(f.sprite.fudgers[0].mode,2);assert.equal(f.sprite.fudgers[0].aimDisabled,true,'clear2 queued disableAim0, interpreted after entry enabled aim');
 assert.deepEqual(f.plays(),[0x2a]);assert.deepEqual(f.foods.map(s=>s.holder),['cat','shelf',null]);
 assert.deepEqual(f.cat.being.rect,{left:93,top:117,right:133,bottom:157},'uses diameter20 captured before script changes scale, then current pose');
 assert.equal(f.cat.z,5000);assert.equal(f.cat.ticks,0);assert.equal(f.sprite.lookSprite,0);assert.equal(f.sprite.targetSprite,0);
 assert.ok(f.trace.some(e=>e[0]==='cursor'&&e[1]===1&&e[2]===1));
 assert.equal(f.sprite.swing,0,'action42 first frame returns before the appended enableSwing opcode');
 step(f);assert.equal(f.sprite.swing,f.cursorTarget,'the next real interpreter step consumes appended enableSwing');
 assert.ok(f.trace.some(e=>e[0]==='verb'&&e[1]==='enableSwing1'));
});

test('picking up a creature leaves the other creature’s Grub in its mouth',()=>{
 const {w,cat,foods}=fixture(),[loose,carried,hand]=foods;
 const other=states.createOddballzCat();
 other.attachedType=carried.type;other.attachedSprite=carried;
 loose.field8235=8;carried.field8235=8;hand.field8235=5;
 w.units=[w,{cat:other}];w.held=0;cat.held=0;cat.sm.state=0;
 cat.being.model.scale=100;cat.being.state[7]=100;cat.being.middle={x:20,y:30};
 const shelf={rect:{left:300,top:200,right:600,bottom:400}};
 w.resolveSprite=type=>type===1?shelf:foods.find(food=>food.type===type);
 w.shell.x[0]=17;w.shell.y[0]=23;
 states.checkOddballzCreaturePickup(w);
 assert.deepEqual([cat.held,cat.sm.state],[1,states.ODDBALLZ_STATE.dangling]);
 assert.deepEqual(foods.map(food=>food.field8235),[0,8,5]);
 // A former carrier can also leave its activity after the new carrier has claimed the same Grub.
 cat.targetType=carried.type;stepOddballzCarrying(w,0,1,assert.fail,assert.fail);
 assert.equal(carried.field8235,8);assert.equal(other.attachedSprite,carried);
 other.attachedType=0;other.attachedSprite=null;
 stepOddballzCarrying(w,0,1,assert.fail,assert.fail);assert.equal(carried.field8235,0);
});

test('a quiet completion chooses action43 without extra random draws and queues after the actual interpreter',()=>{
 const f=fixture();f.done();f.setRandom();step(f);
 assert.deepEqual(f.plays(),[0x2b]);assert.equal(f.calls(),0);assert.equal(f.cat.ticks,1);
 assert.ok(f.trace.findIndex(e=>e[0]==='after script')<f.trace.findIndex(e=>e[0]==='play'));
});

test('fear and slider gates retain short-circuit random order and the strict90 threshold',()=>{
 const f=fixture();f.cat.fear=50;f.cat.sliders[2]=50;f.cat.ticks=10;f.done();f.setRandom(90,89,29);step(f);
 assert.deepEqual(f.plays(),[0xe0,0x88]);assert.equal(f.calls(),4);assert.equal(f.cat.ticks,11);
 assert.ok(f.trace.some(e=>e[0]==='emotion'&&e[1]===0x25));
 const g=fixture();g.cat.fear=50;g.done();g.setRandom(89,49);step(g);
 assert.deepEqual(g.plays(),[0xdd,0x89]);assert.equal(g.calls(),3);
});

test('holding reads the initialized creature slider after the fear check',()=>{
 const f=fixture();f.cat.sliders=createOddballzCatSliderBank(()=>0);
 f.cat.fear=50;f.cat.ticks=10;f.done();f.setRandom(90,89,29);step(f);
 assert.deepEqual(f.plays(),[0xe0,0x88]);assert.equal(f.calls(),4);
});

test('food in state6 selects the struggle branch even with calm sliders',()=>{
 const f=fixture();f.foods[1].sm.state=6;f.done();f.setRandom(50);step(f);
 assert.deepEqual(f.plays(),[0xdd,0x89]);assert.equal(f.calls(),1);assert.equal(f.cat.ticks,1);
});

for(const [fear,gate,choice,emotion,action] of [[0,null,3,1,0xe0],[50,90,2,0xf,0xdd]])test(`funnel held after five choices keeps exact fear${fear} action/emotion and RNG`,()=>{
 const f=fixture();f.cat.fear=fear;f.cat.ticks=5;f.w.crate.funnel=1;f.done();f.setRandom(...(gate===null?[choice]:[gate,choice]));step(f);
 assert.deepEqual(f.plays(),[action,0x89]);assert.equal(f.calls(),gate===null?2:3);assert.equal(f.cat.ticks,6);
 assert.ok(f.trace.some(e=>e[0]==='emotion'&&e[1]===emotion));
});

test('a held hatchling responds to the shared funnel only within its own approach area',()=>{
 for(const [x,actions,draws] of [[214,[0x2b],0],[213,[0xe0,0x89],2]]){
  const f=fixture();f.cat.ticks=5;f.cat.being.middle={x,y:100};
  f.w.shelf={rect:{left:0,right:400,top:100,bottom:180}};
  const other={egg:{falling:1}};
  f.w.units=[f.w,other];f.w.crate.funnel=1;f.w.crate.funnelBusy=1;
  f.done();f.setRandom(3,100);step(f);
  assert.deepEqual(f.plays(),actions);assert.equal(f.calls(),draws);
  assert.equal(f.w.crate.funnel,1);assert.equal(other.egg.falling,1);
 }
});

test('release waits for both button samples, then leaves to the exact drop/funnel successor with required dependencies',()=>{
 for(const funnel of [0,1]){
  const f=fixture();f.w.crate.funnel=funnel;f.w.shell.right=[0,1];f.done();step(f);assert.equal(f.cat.sm.state,0x23);
  f.sprite.fudgers[0].setDrift(2);f.w.shell.right=[0,0];
  if(funnel){
   // Local37 starts spinning and sets its depth before requesting ball scale.
   f.setRandom(0,100,49,3);f.sprite.fudgers[17]=null;
  }
  assert.throws(()=>step(f),funnel?/fudger 17 is not ported/:/throw motion is not ported/);
  assert.equal(f.cat.sm.state,funnel?0x25:0x24);assert.equal(f.cat.held,0);assert.equal(f.w.held,0);
  assert.deepEqual([f.cat.z,f.sprite.fudgers[0].drift],funnel?[-10400,13]:[0,2]);
  assert.deepEqual([6,7,8,9].map(i=>f.sprite.fudgers[i].target),[20,20,0,0]);
 }
});

test('an unrelated leave restores pan aim and eye targets without stepping scripts or drawing random numbers',()=>{
 const f=fixture();f.cat.sm.next=0x15;f.sprite.fudgers[0].setDrift(2);f.sprite.fudgers[0].enableAim();f.sprite.fudgers[1].setDrift(7);f.sprite.fudgers[2].setDrift(8);
 step(f,0,1);assert.equal(f.calls(),0);assert.equal(f.sprite.updates,0);assert.equal(f.sprite.fudgers[0].drift,0);assert.equal(f.sprite.fudgers[0].aimDisabled,true);
 assert.deepEqual([1,2].map(i=>f.sprite.fudgers[i].target),[0,0]);assert.deepEqual([6,7,8,9].map(i=>f.sprite.fudgers[i].target),[20,20,0,0]);
});

test('dangling entry requires its food and fudger owners',()=>{
 const a=fixture();a.sprite.fudgers[0]=null;assert.throws(()=>step(a,1),/fudger 0.*not ported/);
 const b=fixture();b.w.list=[];assert.throws(()=>step(b,1),/food 9.*not ported/);
});

test('shaking an empty-handed Cat queues event 18 and leaves the ejection counter idle',()=>{
 const f=fixture(),eye={type:12,holder:null};
 f.w.list.push(eye);f.w.secondarySprites=[];f.w.resolveSprite=type=>{assert.equal(type,12);return eye;};
 f.cat.shaken=1;step(f);
 assert.deepEqual([f.cat.shaken,f.cat.shakeTicks],[0,0]);
 assert.ok(f.cat.heard.some(e=>e[0]==='event'&&e[1]===18));
});
test('the early funnel struggle draws its extra fear gate and four-way emotion only when reached',()=>{
 const f=fixture();f.cat.fear=50;f.cat.ticks=4;f.w.crate.funnel=1;f.done();f.setRandom(90,50,49,1);step(f);
 assert.deepEqual(f.plays(),[0xdd,0x89]);assert.equal(f.calls(),5);assert.equal(f.cat.ticks,5);
 assert.ok(f.trace.some(e=>e[0]==='emotion'&&e[1]===0x26));
 const g=fixture();g.cat.fear=50;g.w.crate.funnel=1;g.done();g.setRandom(90,49);step(g);
 assert.equal(g.calls(),3,'a direct emotion25 skips both fear draws but retains its Extra Sounds draw');
});

test('the native held-choice counter wraps a signed word',()=>{
 const f=fixture();f.cat.ticks=32767;f.done();f.setRandom(30);step(f);
 assert.equal(f.cat.ticks,-32768);assert.deepEqual(f.plays(),[0xe0,0x88]);assert.equal(f.calls(),1);
});
test('dangling clears only native food field8235 selector8 and preserves each actual Sprite holder',()=>{
 for(const selector of [8,5,0,7]){
  const f=fixture();for(const food of f.foods){food.field8235=selector;food.holder='cat';}
  step(f,1);assert.deepEqual(f.foods.map(food=>food.field8235),Array(3).fill(selector===8?0:selector));
  assert.deepEqual(f.foods.map(food=>food.holder),['cat','cat','cat'],'native writes food+8235, not inherited Sprite holder');
 }
});

test('dangling requires the explicit food selector instead of substituting a missing field',()=>{
 const f=fixture();delete f.foods[1].field8235;assert.throws(()=>step(f,1),/food 10.*field8235.*not ported/);
});
