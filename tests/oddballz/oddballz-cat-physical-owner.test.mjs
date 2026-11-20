//Cat10c0:53d5 has the same0541/0739 physical virtuals as1130:2d89.
//Real one-ball hidden body and public world; no original assets or scripts.
import test from 'node:test';
import {stockPlaypenClock} from './oddballz-stock-clock-fixture.mjs';
import assert from 'node:assert/strict';
import {createOddballzCat,initializeOddballzCatFudgers,resetOddballzBaseEffects,resetOddballzEggScaleFudgers} from '../../web/oddballz/states.js';
import {createOddballzSprite,setOddballzSpriteRect} from '../../web/oddballz/egg.js';
import {createUnloadedOddballzCreature,publishOddballzCreatureRect} from '../../web/oddballz/creature.js';
import {createOddballzBallz} from '../../web/oddballz/ballz.js';
import {emptyOddballzLnzModel} from '../../web/oddballz/lnz.js';
import {createOddballzScriptSprite,clearOddballzScript,stepOddballzScript} from '../../web/oddballz/script.js';
import {createOddballzScriptFudgers} from '../../web/oddballz/fudger.js';
import {createOddballzWorld,updateOddballzWorld} from '../../web/oddballz/world.js';
import {createOddballzPointer} from '../../web/oddballz/input.js';
const stage={width:640,height:480},zero=()=>({left:0,top:0,right:0,bottom:0});
function resources(){
 const header={balls:1,frames:1,sizes:Int16Array.of(20),animations:[{first:0,count:1}],offsets:Uint32Array.of(7)},animation=new Uint8Array(29),d=new DataView(animation.buffer);
 d.setUint32(0,29,true);d.setUint16(4,11,true);d.setInt16(21,20,true);d.setInt16(23,-10,true);d.setInt16(25,5,true);
 return{header,animation};
}
function fixture(){
 const cat=createOddballzCat();
 //Separate constructor assertion below. Seed old Cat storage here so RED
 //isolates the ignored physicalOwner argument instead of dereferencing it.
 if(!cat.rect)Object.assign(cat,createOddballzSprite(8),{holder:'egg',shown:0});
 setOddballzSpriteRect(cat,{left:100,top:120,right:120,bottom:140},stage);
 let draws=0,reads=0;const random={next(){draws++;return 100;}},sprite=createOddballzScriptSprite(random);sprite.fudgers=createOddballzScriptFudgers();draws=0;
 const {header,animation}=resources(),model=emptyOddballzLnzModel();
 const args={physicalOwner:cat,model,ballz:createOddballzBallz(header,model),header,animations:n=>{assert.equal(n,0);reads++;return animation;},random,sprite,stage,scene:null};
 return{cat,args,reads:()=>reads,draws:()=>draws};
}
function start(f,c){
 initializeOddballzCatFudgers(c.sprite,c.model);clearOddballzScript(c.sprite,2,c.body);
 const percentages=new Int16Array(179),timed=new Int16Array(20);
 resetOddballzBaseEffects(c.sprite,c.model,0x54,percentages,timed);resetOddballzEggScaleFudgers(c.sprite,c.model,0x54,percentages);
 return stepOddballzScript(c.sprite,c.body);
}

test('Cat constructor owns full inherited physics independently of its state machines',()=>{
 const a=createOddballzCat(),b=createOddballzCat();
 assert.deepEqual(a.rect,zero());assert.deepEqual(a.middle,{x:0,y:0});assert.deepEqual(a.clampRect,zero());
 assert.deepEqual(a.push,{active:0,speed:0,angle:0});assert.deepEqual(a.jump,{active:0,velocity:0,offset:0});
 assert.notEqual(a.rect,b.rect);assert.notEqual(a.push,b.push);assert.notEqual(a.gs,b.gs);assert.notEqual(a.sm,b.sm);
 assert.equal(a.type,8);assert.equal(a.holder,'egg');assert.equal(a.shown,0);assert.equal(a.being,null);
});

test('Cat left-input source word aliases the inherited held-follow latch in both directions',()=>{
 const cat=createOddballzCat();assert.equal(cat.field7e53,cat.hold.started);
 cat.field7e53=1;assert.equal(cat.hold.started,1);cat.hold.started=0;assert.equal(cat.field7e53,0);
 cat.field7e53=65535;assert.equal(cat.hold.started,-1);
});

test('unloaded Cat body uses the real physical owner and preserves inline geometry and state-machine identities',()=>{
 const f=fixture(),cat=f.cat,r=cat.rect,p=cat.middle,clamp=cat.clampRect,gs=cat.gs,sm=cat.sm,push=cat.push;
 const c=createUnloadedOddballzCreature(f.args);
 assert.ok(c===cat,'Cat body is the actual inherited Sprite owner');assert.equal(c.rect,r);assert.equal(c.middle,p);assert.equal(c.clampRect,clamp);
 assert.equal(c.gs,gs);assert.equal(c.sm,sm);assert.equal(c.push,push);assert.equal(c.bodyMode,2);assert.equal(c.holder,'egg');
 assert.deepEqual(r,{left:100,top:120,right:120,bottom:140});assert.deepEqual(p,{x:110,y:130});assert.deepEqual(c.publishedRect,r);assert.notEqual(c.publishedRect,r);
 assert.equal(f.draws(),0);assert.equal(f.reads(),0);assert.equal(c.library,null);assert.ok(c.drawn.every(word=>word===0));
});

test('real hidden Cat interpretation dispatches0541 and retires the actual optional rectangle',()=>{
 const f=fixture(),c=createUnloadedOddballzCreature(f.args);assert.ok(c===f.cat,'actual Cat owner');
 const r=c.rect,p=c.middle,clamp=c.clampRect;Object.assign(clamp,{left:1,top:2,right:3,bottom:4});c.offStage=1;
 assert.equal(start(f,c)&1,1);assert.equal(c.rect,r);assert.equal(c.middle,p);assert.equal(c.clampRect,clamp);
 assert.deepEqual(clamp,zero());assert.equal(c.offStage,0);assert.deepEqual(c.publishedRect,r);assert.deepEqual(c.drawn,c.state);
 assert.equal(f.reads(),1);assert.equal(f.draws(),0);
});

test('direct Cat publication uses the same0541 alias and clear-before-copy contract',()=>{
 const f=fixture(),c=createUnloadedOddballzCreature(f.args);assert.ok(c===f.cat,'actual Cat owner');
 const r=c.rect,p=c.middle,clamp=c.clampRect;Object.assign(clamp,{left:4,top:5,right:14,bottom:15});
 publishOddballzCreatureRect(c,clamp);
 assert.equal(c.rect,r);assert.equal(c.middle,p);assert.deepEqual(r,zero());assert.deepEqual(clamp,zero());assert.deepEqual(p,{x:0,y:0});assert.equal(c.offStage,1);assert.deepEqual(c.publishedRect,zero());
});

test('direct Cat publication failure keeps the0541 prefix but does not publish the comparison snapshot',()=>{
 const f=fixture(),c=createUnloadedOddballzCreature(f.args);assert.ok(c===f.cat,'actual Cat owner');
 const before={...c.publishedRect},point={...c.middle},error=Error('input right');Object.assign(c.clampRect,{left:1,top:2,right:3,bottom:4});
 assert.throws(()=>publishOddballzCreatureRect(c,{left:7,get right(){throw error;},top:10,bottom:20}),failure=>failure===error);
 assert.deepEqual(c.clampRect,zero());assert.equal(c.rect.left,7);assert.equal(c.rect.right,120);assert.deepEqual(c.middle,point);assert.deepEqual(c.publishedRect,before);
});

test('Cat prediction restores inherited clamp identity without rolling back live external frame loading',()=>{
 const f=fixture(),c=createUnloadedOddballzCreature(f.args);assert.ok(c===f.cat,'actual Cat owner');start(f,c);
 const clamp=c.clampRect,r=c.rect,p=c.middle,frame=c.frames.loaded[0];Object.assign(clamp,{left:1,top:2,right:3,bottom:4});c.offStage=1;
 const saved=c.body.capturePrediction();publishOddballzCreatureRect(c,{left:20,top:30,right:40,bottom:50});c.clampRect={left:8,top:8,right:8,bottom:8};c.body.restorePrediction(saved);
 assert.equal(c.clampRect,clamp);assert.equal(c.rect,r);assert.equal(c.middle,p);assert.deepEqual(clamp,{left:1,top:2,right:3,bottom:4});assert.equal(c.offStage,1);assert.ok(c.frames.loaded[0]===frame,'frame cache remains external');
});

test('incomplete supplied Cat storage fails before attaching a body or resetting its real controllers',()=>{
 for(const field of ['rect','middle','clampRect']){
  const f=fixture();delete f.cat[field];f.args.sprite.fudgers[17].setNow(23);
  assert.throws(()=>createUnloadedOddballzCreature(f.args),error=>error.name==='Error'&&/physical|rectangle|owner/i.test(error.message));
  assert.equal(f.cat.body,undefined);assert.equal(f.cat[field],undefined);assert.equal(f.args.sprite.fudgers[17].target,23);assert.equal(f.draws(),0);assert.equal(f.reads(),0);
 }
});

test('public startup and later hidden updates retain one actual Cat owner, with direct world movement using0541',()=>{
 const {header,animation}=resources(),base={left:0,top:0,right:200,bottom:100,width:200,height:100},small={left:0,top:0,right:8,bottom:8,width:8,height:8};
 let draws=0;const random={next(){draws++;return 100;}},scene={shelf:{named:name=>name==='ShlfA'?base:small},eggs:[],header,animations:()=>animation,drawing:{},creatures:new Map()};
 const w=createOddballzWorld(scene,stage,random,{readLocalTime:stockPlaypenClock}),cat=w.cat;assert.ok(cat.being===cat,'world installs the body on its actual Cat owner');assert.ok(w.list.includes(cat));
 const r=cat.rect,p=cat.middle,clamp=cat.clampRect,banks=cat.sprite.fudgers.slice();
 assert.equal(draws,163,'150 script draws, 12 model-factor draws, then in-egg entry');
 Object.assign(clamp,{left:1,top:2,right:3,bottom:4});w.centreCat(100,100);assert.deepEqual(clamp,zero());assert.deepEqual(p,{x:100,y:100});assert.deepEqual(cat.publishedRect,r);
 updateOddballzWorld(w,createOddballzPointer());assert.ok(cat.being===cat,'world retains one Cat owner');assert.equal(cat.rect,r);assert.equal(cat.middle,p);assert.equal(cat.clampRect,clamp);banks.forEach((bank,i)=>assert.equal(cat.sprite.fudgers[i],bank));
});
