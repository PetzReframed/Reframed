// Native suckedIntoFunnel25,10e0:6ecd: actual scripts, crate return and fudgers.
// Explicit synthetic species bounds and shared adjustment slots; no assets,
// browser pickup, sound output or claimed per-frame body-bank application.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as states from '../../web/oddballz/states.js';
import * as scripts from '../../web/oddballz/script.js';
import * as eggs from '../../web/oddballz/egg.js';
import {publishOddballzCreatureRect} from '../../web/oddballz/creature.js';
import {createOddballzFudger,createOddballzScriptFudgers} from '../../web/oddballz/fudger.js';
const OP=scripts.ODDBALLZ_OPCODES;
function fixture(){
 let answers=[],calls=0;const random={next(){calls++;return answers.length?answers.shift():100;}};
 const trace=[],stage={width:640,height:480},cat=states.createOddballzCat(),sprite=scripts.createOddballzScriptSprite(random),state=new Int16Array(0x5cc);
 const body={state,ballCount:67,defaultGlue:0,stage,frameFlags:()=>0,alignedFrame(f){state[0]=f;},endOfUpdate(){trace.push(['body update',state[0]]);}};
 const library={states:3,start:1,any:0,actions:Array.from({length:0x408},()=>({count:1,start:2,end:2,glue:0,transition:0,offset:0})),pool:Int16Array.from([6,OP.startPos,10,11,12,OP.endPos])};
 scripts.loadOddballzScripts(sprite,library,body);sprite.planned=sprite.current=2;sprite.trace=trace;sprite.fudgers=createOddballzScriptFudgers();
 sprite.fudgers[17]=createOddballzFudger({defaultTarget:0});sprite.fudgers[18]=createOddballzFudger({defaultTarget:0});
 const shelf={left:0,top:0,right:400,bottom:80,width:400,height:80},small={left:0,top:0,right:8,bottom:8,width:8,height:8};
 const crate=eggs.createOddballzCrate({named:name=>name==='ShlfA'?shelf:small},[{tray:2,slot:4,code:'WA'}]);
 crate.funnel=1;crate.out=[{tray:2,slot:3},{tray:1,slot:4}];
 const egg=eggs.createOddballzEgg();egg.holder='shelf';
 Object.assign(cat,{inEgg:0,shown:1,holder:null,being:{sprite,body,state,scriptBounds:{left:0,top:0,right:40,bottom:40},model:{extraSounds:0,ballScale:130,scale:100},rect:{left:200,top:100,right:240,bottom:140}},trace,
  scaleBounds:{ball:[40,250],model:[30,200]}});
 cat.being.model.scaleBounds=cat.scaleBounds;
 cat.gs.state=5;cat.sm.state=0x25;
 const w={cat,random,stage,crate,egg,funnel:eggs.createOddballzSprite(2),place:{x:0,y:300},shell:{eggTray:2,eggSlot:3},
  shapePercentages:new Int16Array(87).fill(50),screenSaver:false,retail:true,releaseCatContents(){trace.push(['release contents']);},note(...event){trace.push(event);},afterScript(){trace.push(['after script']);}};
 calls=0;return{w,cat,sprite,state,trace,setRandom(...values){answers=values;calls=0;},calls:()=>calls,
  done(){const stack=sprite.levels[sprite.level];stack.pos=stack.top=0;sprite.action=-1;},plays(){return trace.filter(e=>e[0]==='play').map(e=>e[1]);}};
}
const step=(f,enter=0,leave=0)=>states.stepOddballzSuckedIntoFunnel(f.w,enter,leave);

test('funnel entry selects the tray, exact emotion/drift draws and five137 actions, then shrinks through real scale banks',()=>{
 const f=fixture();f.setRandom(4,100,49,9);step(f,1);
 assert.equal(f.w.crate.tray,2);assert.equal(f.w.crate.funnelBusy,1);assert.deepEqual(f.plays(),[137,137,137,137,137]);
 assert.equal(f.calls(),4);assert.ok(f.trace.some(e=>e[0]==='emotion'&&e[1]===38));
 assert.equal(f.sprite.fudgers[0].drift,19);assert.equal(f.sprite.fudgers[0].aimDisabled,false);
 assert.deepEqual([17,18].map(i=>[f.sprite.fudgers[i].mode,f.sprite.fudgers[i].target,f.sprite.fudgers[i].maxSpeed]),[[1,-90,10],[1,-70,10]]);
 assert.equal(f.cat.z,-10400);assert.equal(f.cat.out,0);assert.equal(f.cat.funnelFall,1.25);
 assert.deepEqual(f.cat.being.rect,{left:197,top:101,right:237,bottom:141});assert.equal(f.state[0],10);
});

test('the50-percent boundary chooses negative spin and each emotion selection precedes its Extra Sounds draw',()=>{
 for(const [draw,emotion] of [41,22,26,18,38,15].entries()){
  const f=fixture();f.setRandom(draw,100,50,0);step(f,1);assert.equal(f.sprite.fudgers[0].drift,-10);assert.equal(f.calls(),4);
  assert.ok(f.trace.some(e=>e[0]==='emotion'&&e[1]===emotion));
 }
});

test('fall uses stored double acceleration, three-times horizontal movement and no overshoot in either direction',()=>{
 for(const [left,right,x] of [[90,130,110],[91,131,110],[70,110,102]]){
  const f=fixture();step(f,1);publishOddballzCreatureRect(f.cat.being,{left,top:100,right,bottom:140});f.cat.funnelFall=3.2;f.setRandom();step(f);
  assert.equal(f.cat.funnelFall,4);assert.equal(f.cat.being.middle.x,x);assert.equal(f.cat.being.rect.top,104);assert.equal(f.calls(),0);
 }
});

test('funnel fall steers from the published Cat point and positions the current pose around it',()=>{
 const f=fixture();step(f,1);const being=f.cat.being;
 assert.deepEqual(being.middle,{x:217,y:121});
 // A working pose has different bounds before the physical move publishes them.
 Object.assign(being.rect,{left:400,top:160,right:460,bottom:192});step(f);
 assert.deepEqual(being.middle,{x:213,y:122});
 assert.deepEqual(being.rect,{left:183,top:106,right:243,bottom:138});
});
test('funnel geometry retains signed-word sums and does not clamp the creature into the stage',()=>{
 const f=fixture();step(f,1);publishOddballzCreatureRect(f.cat.being,{left:32760,top:100,right:32766,bottom:140});f.cat.funnelFall=1;step(f);
 assert.deepEqual(f.cat.being.rect,{left:32763,top:101,right:-32767,bottom:141});
 assert.equal(f.cat.being.middle.x,-2);assert.equal(f.cat.being.offStage,1);
});

test('passing strictly below shelf top+50 returns only the active slot and enters hidden inEgg through real leave',()=>{
 const f=fixture();step(f,1);publishOddballzCreatureRect(f.cat.being,{left:90,top:349,right:130,bottom:389});f.cat.funnelFall=1;step(f);
 assert.equal(f.cat.inEgg,0,'top350 is still at the boundary');assert.equal(f.w.crate.out.length,2);
 f.setRandom(100);step(f);assert.equal(f.cat.sm.state,0x54);assert.equal(f.cat.gs.state,0x1c);
 assert.equal(f.cat.inEgg,1);assert.equal(f.cat.shown,0);assert.equal(f.cat.holder,'egg');assert.deepEqual([f.cat.tray,f.cat.slot],[2,3]);
 assert.deepEqual(f.w.crate.out,[{tray:1,slot:4}]);assert.equal(f.w.crate.funnel,0);assert.equal(f.w.crate.funnelBusy,0);
 assert.equal(f.cat.z,0);assert.equal(f.sprite.fudgers[0].drift,0);assert.equal(f.sprite.fudgers[0].aimDisabled,true);
 assert.equal(f.calls(),2,'funnel close consumes the 1018:1f02 epoch draw in addition to the state transition draw');
});

test('an early closed funnel queues44 and restores selectors9 then7 to zero through configured scale banks',()=>{
 const f=fixture();step(f,1);f.w.crate.funnel=0;step(f);
 assert.equal(f.cat.out,1);assert.equal(f.cat.z,0);assert.deepEqual(f.plays(),[137,137,137,137,137,44]);
 assert.deepEqual([17,18].map(i=>[f.sprite.fudgers[i].target,f.sprite.fudgers[i].steps,f.sprite.fudgers[i].damping,f.sprite.fudgers[i].lookahead]),[[0,1,.9,0],[0,1,.9,0]]);
 assert.equal(f.w.shapePercentages[9],0);assert.equal(f.w.shapePercentages[7],0);assert.equal(f.w.shapePercentages[8],50);
 const r={...f.cat.being.rect};step(f);assert.deepEqual(f.cat.being.rect,r,'recovery no longer falls');
 f.done();step(f);assert.equal(f.cat.sm.state,0x15);assert.equal(f.cat.z,0);assert.equal(f.sprite.fudgers[0].aimDisabled,true);
});

test('a returning egg closes the shared funnel while another creature recovers from an interrupted return',()=>{
 const f=fixture(),w=f.w;
 const other={...w,cat:states.createOddballzCat(),egg:eggs.createOddballzEgg(),shell:{eggTray:1,eggSlot:4}};
 w.units=other.units=[w,other];
 step(f,1);
 eggs.openOddballzFunnel(w,0);step(f);
 assert.deepEqual([f.cat.sm.state,f.cat.out,f.cat.z],[0x25,1,0]);
 eggs.openOddballzFunnel(other,1);w.crate.funnelBusy=1;
 const egg=other.egg;
 Object.assign(egg,{holder:null,shown:1,falling:1,fall:1});
 eggs.setOddballzSpriteRect(egg,{left:100,top:351,right:120,bottom:371},w.stage);
 eggs.updateOddballzEgg(egg,other);
 assert.equal(egg.falling,0);assert.equal(egg.holder,'shelf');
 assert.deepEqual(w.crate.out,[{tray:2,slot:3}]);
 assert.deepEqual([w.crate.funnel,w.crate.funnelBusy],[0,0]);
 // The first creature finishes its recovery after the other egg is already put away.
 f.done();step(f);
 assert.deepEqual([f.cat.sm.state,f.cat.inEgg,f.cat.z],[0x15,0,0]);
 assert.deepEqual(w.crate.out,[{tray:2,slot:3}]);
 assert.deepEqual([egg.holder,w.crate.funnel,w.crate.funnelBusy],['shelf',0,0]);
});

test('recovery clamps zero against actual species bounds instead of assuming it is always allowed',()=>{
 const f=fixture();f.cat.scaleBounds={ball:[150,250],model:[20,80]};step(f,1);f.w.crate.funnel=0;step(f);
 assert.equal(f.sprite.fudgers[17].target,20);assert.equal(f.sprite.fudgers[18].target,-20);
});

test('a completion observed before queuing recovery44 causes the original same-update idling transition',()=>{
 const f=fixture();step(f,1);f.done();f.w.crate.funnel=0;step(f);
 assert.equal(f.cat.sm.state,0x15);assert.deepEqual(f.plays(),[137,137,137,137,137,44]);assert.equal(f.cat.z,0);
});

test('leaving closes an open funnel and stops pan without resetting the scale controllers or stepping scripts',()=>{
 const f=fixture();step(f,1);const updates=f.sprite.updates,targets=[17,18].map(i=>f.sprite.fudgers[i].target);f.setRandom();step(f,0,1);
 assert.equal(f.sprite.updates,updates);assert.equal(f.calls(),1,'closing the open funnel invokes 1018:1f02 once');
 assert.equal(f.w.crate.funnel,0);assert.equal(f.w.funnel.holder,'shelf');
 assert.deepEqual([17,18].map(i=>f.sprite.fudgers[i].target),targets);assert.equal(f.sprite.fudgers[0].drift,0);assert.equal(f.cat.z,0);
});

test('missing native bounds, scale banks or shared recovery percentages fail explicitly',()=>{
 const f=fixture();delete f.cat.scaleBounds;assert.throws(()=>step(f,1),/scale bounds.*not ported/i);
 const g=fixture();delete g.sprite.fudgers[18];assert.throws(()=>step(g,1),/fudger 18.*not ported/i);
 const h=fixture();step(h,1);h.w.crate.funnel=0;delete h.w.shapePercentages;assert.throws(()=>step(h),/shape percentages.*not ported/i);
});

test('funnel recovery applies raw negative requests in9 then7 order and captures actual Cat bounds before configure',()=>{
 const f=fixture();step(f,1);f.w.crate.funnel=0;const events=[];
 f.cat.scaleBounds={ball:[150,250],model:[20,80]};
 assert.notEqual(f.cat.scaleBounds,f.cat.being.model.scaleBounds);
 f.w.shapePercentages=new Proxy(Array(87).fill(50),{set(target,key,value){events.push(['percentage',Number(key),value]);target[key]=value;return true;}});
 for(const [i,kind] of [[17,'ball'],[18,'model']]){
  const bank=f.sprite.fudgers[i],configure=bank.configure,setTarget=bank.setTarget;
  bank.configure=function(...args){events.push(['configure',i,...args]);f.cat.scaleBounds[kind]=[300,400];return configure.apply(this,args);};
  bank.setTarget=function(value){events.push(['target',i,value]);return setTarget.call(this,value);};
 }
 step(f);
 assert.deepEqual(events,[['percentage',9,-75],['percentage',9,0],['configure',17,1000,1,90,0],['target',17,20],['percentage',7,-75],['percentage',7,0],['configure',18,1000,1,90,0],['target',18,-20]]);
 assert.equal(f.cat.z,0);assert.equal(f.cat.out,1);assert.equal(f.plays().at(-1),44);assert.equal(f.w.shapePercentages[8],50);
});

test('funnel recovery failure preserves the first effect and raw second request but does not clear z',()=>{
 const f=fixture();step(f,1);f.w.crate.funnel=0;const writes=[],failure=Error('second recovery configure');
 f.cat.scaleBounds={ball:[150,250],model:[20,80]};
 const before=f.sprite.fudgers[18].target;
 f.w.shapePercentages=new Proxy(Array(87).fill(50),{set(target,key,value){writes.push([Number(key),value]);target[key]=value;return true;}});
 f.sprite.fudgers[18].configure=()=>{throw failure;};
 assert.throws(()=>step(f),error=>error===failure);
 assert.deepEqual(writes,[[9,-75],[9,0],[7,-75],[7,0]]);
 assert.equal(f.sprite.fudgers[17].target,20);assert.equal(f.sprite.fudgers[18].target,before);
 assert.equal(f.cat.out,1);assert.equal(f.cat.z,-10400);assert.equal(f.plays().at(-1),44);assert.equal(f.cat.sm.state,0x25);
});
