import test from 'node:test';
import assert from 'node:assert/strict';
import {createOddballzCat} from '../../web/oddballz/states.js';
import {createOddballzCatSliderBank} from '../../web/oddballz/cat-sliders.js';
import {createOddballzScriptFudgers} from '../../web/oddballz/fudger.js';
import {emptyOddballzLnzModel} from '../../web/oddballz/lnz.js';
import {stepOddballzGlobalPetting} from '../../web/oddballz/petting.js';
import * as petting from '../../web/oddballz/petting.js';
import {createOddballzScriptSprite,pushOddballzScript,ODDBALLZ_OPCODES as OP} from '../../web/oddballz/script.js';

test('global petting entry publishes trait, tip, slider and history before beginning local petting',()=>{
 const cat=createOddballzCat(),observed=[];
 cat.sliders=createOddballzCatSliderBank(()=>0);cat.pettingHistory=new Int16Array(40).fill(7);cat.field94e3=99;
 const w={cat,resolveSprite(type){assert.equal(type,30);return{showTip(id){observed.push([id,cat.field9739,cat.sliders[11].value]);}};}};
 stepOddballzGlobalPetting(w,1,0,state=>observed.push([state,cat.sliders[11].value,cat.field94e3]));
 assert.deepEqual(observed,[[0x2358,15,50],[0x2f,70,0]]);
 assert.deepEqual(cat.pettingHistory,new Int16Array(40));
 stepOddballzGlobalPetting({},0,0);
});

test('global petting leave restores cursor, clears base fur and resets eyes and look',()=>{
 const cat=createOddballzCat(),calls=[],model=emptyOddballzLnzModel(),fudgers=createOddballzScriptFudgers();
 model.extraFuzz.fill(5);const movement={},sprite={fudgers,targetSprite:movement,lookSprite:{},acuteness:1,acutenessDefault:13};
 cat.being={sprite,model,body:{state:new Int16Array(0x5cc)}};
 const w={cat,cursorReset(keep){calls.push(['reset',keep]);},cursorGo(base){calls.push(['go',base]);}};
 stepOddballzGlobalPetting(w,0,1);
 assert.deepEqual(calls,[['reset',0],['go',0]]);assert.deepEqual([...model.extraFuzz.slice(0,67)],Array(67).fill(0));
 assert.equal(model.extraFuzz[67],5);assert.equal(sprite.targetSprite,movement);assert.equal(sprite.lookSprite,0);assert.equal(sprite.acuteness,13);
 assert.deepEqual(fudgers.slice(6,10).map(f=>f.target),[20,20,0,0]);
});

function contactFixture(){
 const cat=createOddballzCat(),random={next:()=>99},sprite=createOddballzScriptSprite(random);
 const row={start:sprite.any,end:sprite.any,count:1,offset:0};sprite.trace=[];
 sprite.library={actions:Array(900).fill(row),pool:[4,30000,0,30064]};
 cat.sm.state=0x2f;cat.field9457=0;cat.pettingHistory=new Int16Array(40);
 cat.sliders=createOddballzCatSliderBank(()=>0);
 cat.being={sprite,model:{extraSounds:0},body:{ballCount:67,defaultGlue:0,state:new Int16Array(0x5cc)}};
 const w={cat,random,retail:true},changes=[];
 return{w,cat,sprite,changes,respond:region=>petting.respondOddballzPettingRegion(w,region,state=>changes.push(state))};
}

test('petting contact begins local 48 from the normal regions and shifts the original forty-word history',()=>{
 for(const region of [3,4,8,9]){
  const {cat,sprite,changes,respond}=contactFixture();
  cat.pettingHistory[0]=6;cat.pettingHistory[39]=8;sprite.current=0xa9;
  assert.equal(respond(region),1);assert.deepEqual(changes,[0x30]);
  assert.deepEqual([...cat.pettingHistory.slice(0,2)],[2,6]);assert.equal(cat.pettingHistory[39],0);
  assert.equal(sprite.history[0],0xf3);
 }
 const {w,cat,sprite,changes,respond}=contactFixture();cat.field9457=1;w.retail=false;
 assert.equal(respond(6),1);assert.deepEqual(changes,[0x30]);assert.equal(cat.pettingHistory[0],3);
 assert.equal(cat.field9457,0);assert.equal(sprite.tableIndex,0);
 cat.sm.state=0x30;assert.equal(respond(8),0);assert.deepEqual(changes,[0x30]);
});

test('petting contact queues the upset action before entering local 51',()=>{
 for(const [region,action] of [[1,0xd7],[2,0xf1],[5,0x252],[6,0x138]]){
  const {cat,sprite,changes,respond}=contactFixture();
  assert.equal(respond(region),1);assert.deepEqual(changes,[0x33]);
  assert.equal(cat.pettingHistory[0],1);assert.equal(sprite.history[0],action);
 }
});

test('petting contact region seven respects the personality roll and its independent random override',()=>{
 for(const [fear,trait,draws,actions] of [
  [70,50,[99,1],[0xdd,0xb9]],[20,50,[99],[0x6d]],[20,0,[10,99,99],[0xd8]],
  [70,50,[0,1],[0x6d]],
 ]){
  const {w,cat,sprite,changes,respond}=contactFixture();
  cat.sliders[7].setValue(fear);cat.sliders[2].setValue(trait);
  w.random.next=()=>{assert.ok(draws.length);return draws.shift();};
  assert.equal(respond(7),1);assert.deepEqual(draws,[]);assert.deepEqual(changes,[0x33]);
  assert.deepEqual(sprite.trace.filter(row=>row[0]==='play').map(row=>row[1]),actions);
  if(actions.includes(0xd8))assert.ok(sprite.trace.some(row=>row[0]==='layer play'));
 }
});

test('upset petting plays the queued contact animation and returns to idle only after its final frame',()=>{
 const {w,cat,sprite,respond}=contactFixture(),transitions=[];
 const {body}=cat.being;body.endOfUpdate=()=>{};body.alignedFrame=()=>{};w.afterScript=()=>{};
 respond(6);cat.sm.state=0x33;
 const step=enter=>petting.stepOddballzUpsetPetting(w,enter,0,assert.fail,state=>transitions.push(state));
 step(1);assert.equal(sprite.history[0],0x138);assert.equal(sprite.updates,1);assert.deepEqual(transitions,[]);
 step(0);assert.deepEqual(transitions,[5]);
});

test('upset petting history three resumes local petting and leaving resets the eyelids without another script tick',()=>{
 const {w,cat,sprite}=contactFixture(),changes=[];cat.sm.state=0x33;cat.pettingHistory[0]=3;
 cat.being.body.endOfUpdate=()=>{};w.afterScript=()=>{};sprite.fudgers=createOddballzScriptFudgers();
 petting.stepOddballzUpsetPetting(w,0,0,state=>changes.push(state),assert.fail);
 assert.deepEqual(changes,[0x30]);const updates=sprite.updates;
 for(const bank of sprite.fudgers.slice(6,10))bank.setTarget(17);
 petting.stepOddballzUpsetPetting(w,0,1,assert.fail,assert.fail);
 assert.deepEqual(sprite.fudgers.slice(6,10).map(f=>f.target),[20,20,0,0]);assert.equal(sprite.updates,updates);
});

function releaseFixture(){
 const f=contactFixture(),{cat,sprite,w}=f,{body}=cat.being;
 const cursor={type:5,middle:{x:100,y:70}};
 w.resolveSprite=id=>{assert.equal(id,5);return cursor;};w.shell={left:[0]};
 w.afterScript=()=>{};body.endOfUpdate=()=>{};body.alignedFrame=()=>{};body.lookPoint=()=>({x:50,y:60});
 sprite.fudgers=createOddballzScriptFudgers();
 for(const i of [3,4])sprite.fudgers[i].configure(1000,3,90,0);
 cat.field93fd=cat.field93ff=-1;
 return {...f,body,cursor};
}

test('may end petting tracks the cursor and drains contact history before setting up actual navigation',()=>{
 const {cat,w,sprite,cursor,changes}=releaseFixture();
 cat.sm.state=0x31;cat.pettingHistory[0]=3;
 const step=enter=>petting.stepOddballzMayEndPetting(w,enter,0,assert.fail,id=>changes.push(id));
 step(1);
 assert.equal(sprite.lookSprite,cursor);assert.equal(sprite.fudgers[3].maxSpeed,30);assert.equal(sprite.fudgers[4].maxSpeed,30);
 assert.equal(cat.field9451,3);assert.deepEqual([...cat.pettingHistory.slice(0,2)],[2,3]);
 assert.equal(sprite.history[0],0x70);
 for(let i=0;i<9&&!changes.length;i++)step(0);
 assert.deepEqual(changes,[7]);assert.deepEqual(cat.approach,{target:5,action:0x93,repeats:1,mode:1});
 const before=sprite.updates;petting.stepOddballzMayEndPetting(w,0,1,assert.fail,assert.fail);
 assert.equal(sprite.updates,before);assert.equal(sprite.lookSprite,0);
});

test('may end petting publishes the emotional packet before routing a high mood to global 26',()=>{
 const {cat,w,changes}=releaseFixture();cat.sm.state=0x31;cat.sliders[11].setValue(70);
 const draws=[99,19];w.random.next=()=>{assert.ok(draws.length);return draws.shift();};
 petting.stepOddballzMayEndPetting(w,1,0,assert.fail,id=>changes.push(id));
 assert.deepEqual(changes,[26]);assert.deepEqual(draws,[]);assert.equal(cat.field9273,0xf8);assert.equal(cat.field9295,-1);
});

test('may end petting rechecks moved contact and can either resume stroking or start the upset action',()=>{
 for(const [ball,state,history] of [[7,0x30,2],[0,0x33,1]]){
  const {w,cat,body,changes}=releaseFixture(),being=cat.being;
  cat.sm.state=0x31;cat.pettingHistory[0]=1;cat.field93fd=95;cat.field93ff=70;
  Object.assign(w.shell,{left:[1],x:[100],y:[70]});
  const positions=new Int16Array(24).fill(-100);positions[ball*3]=100;positions[ball*3+1]=70;
  const rect={left:0,top:0,right:180,bottom:150};
  Object.assign(being,{state:body.state,rect,ballz:{balls:8,added:0},drawState:{order:[0,1,2,3,4,5,6,7]},
   poseOf:()=>({positions,radii:new Int16Array(8).fill(5),bounds:rect})});
  Object.assign(being.model,{omitted:new Uint8Array(8),drawOmitted:new Uint8Array(8)});
  petting.stepOddballzMayEndPetting(w,1,0,id=>changes.push(id),assert.fail);
  assert.deepEqual(changes,[state]);assert.equal(cat.pettingHistory[0],history);
 }
});

test('after petting preserves the mode-zero interruption and each authored global destination',()=>{
 for(const [retail,mood,draws,destination] of [[true,50,[49],8],[false,50,[0,99,49],13],[true,50,[50,99,50],5],[true,70,[50,19],26]]){
  const {cat,w,sprite,body,changes}=releaseFixture();w.retail=retail;cat.sm.state=0x32;cat.sliders[11].setValue(mood);
  pushOddballzScript(sprite,[OP.interruptionsEnable],body);
  w.random.next=()=>{assert.ok(draws.length);return draws.shift();};
  for(let i=0;i<5&&!changes.length;i++)petting.stepOddballzAfterPetting(w,i===0,0,assert.fail,id=>changes.push(id));
  assert.deepEqual(changes,[destination]);assert.deepEqual(draws,[]);
  if(destination===8){assert.equal(cat.field9455,1);assert.equal(sprite.updates,0);}
  else assert.equal(sprite.history[0],0xd9);
 }
});
