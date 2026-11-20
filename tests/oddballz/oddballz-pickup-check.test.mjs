//10e0:5b93 pickup gate, with real state23/script/controllers and tiny synthetic poses.
//Public1110:007e/10c0:25eb dispatch is deliberately not installed by this fixture.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as states from '../../web/oddballz/states.js';
import {createOddballzScriptSprite,loadOddballzScripts,lookAtPoint,ODDBALLZ_OPCODES as OP} from '../../web/oddballz/script.js';
import {createOddballzScriptFudgers} from '../../web/oddballz/fudger.js';
import {createOddballzSprite} from '../../web/oddballz/egg.js';
function fixture(){
 let calls=0,poses=0;const random={next(){calls++;return 100;}},trace=[],stage={width:640,height:480};
 const cat=states.createOddballzCat(),sprite=createOddballzScriptSprite(random),state=new Int16Array(0x5cc);
 state[7]=100;state[21]=256;
 const cursor={type:5,middle:{x:107,y:103}};
 const body={state,ballCount:67,defaultGlue:0,stage,frameFlags:()=>0,alignedFrame(f){state[0]=f;},endOfUpdate(){trace.push(['frame',state[0]]);},resolveSprite(type){assert.equal(type,5);return cursor;}};
 // The thaw reaction (1023) must still have frames left after its entry update.
 const actions=Array.from({length:0x408},(_,id)=>({count:1,start:1,end:1,glue:0,transition:0,offset:id===0x3ff?4:0}));
 const pool=Int16Array.from([4,OP.startPos,10,OP.endPos,7,OP.startPos,10,11,12,13,OP.endPos]);
 loadOddballzScripts(sprite,{states:2,start:1,any:0,actions,pool},body);
 sprite.trace=trace;sprite.fudgers=createOddballzScriptFudgers();
 const sizes=new Int16Array(67);sizes[36]=20;const positions=new Int16Array(67*3);positions[108]=7;positions[109]=3;
 const being={sprite,body,state,scriptBounds:{left:0,top:0,right:40,bottom:40},ballz:{balls:67,added:0,sizes},model:{extraSounds:0,scale:100,ballScale:256,sizeDiffs:new Int16Array(67)},rect:{left:100,top:100,right:140,bottom:140},middle:{x:120,y:120},poseOf(){poses++;trace.push(['pose']);return{positions,bounds:{left:0,top:0,right:40,bottom:40}};}};
 Object.assign(cat,{being,inEgg:0,held:0,trace,sliders:new Int16Array(15)});cat.gs.state=states.ODDBALLZ_GLOBAL.idling;cat.sm.state=states.ODDBALLZ_STATE.passTheTime;
 const shelf={type:1,rect:{left:0,top:300,right:400,bottom:400}},foods=[9,10,11].map(type=>({type,holder:null,field8235:0,sm:{state:0}}));
 const w={cat,stage,random,held:0,list:[shelf,...foods],crate:{funnel:0},shell:{x:[107,107],y:[103,103],right:[1,0]},retail:true,
 resolveSprite(type){trace.push(['resolve',type]);assert.equal(type,1);return shelf;},cursor(...args){trace.push(['cursor',...args]);},cursorGo(){},afterScript(){trace.push(['after script']);}};
 calls=0;return{w,cat,sprite,being,shelf,foods,trace,calls:()=>calls,poses:()=>poses};
}
const check=f=>states.checkOddballzCreaturePickup(f.w);
test('pickup fresh right press enters real state23, preserves global state, clears the native food selector and follows ball36',()=>{
 const f=fixture();f.foods[0].holder='cat';f.foods[0].field8235=8;f.foods[1].holder='shelf';f.foods[1].field8235=5;check(f);
 assert.equal(f.cat.sm.state,0x23);assert.equal(f.cat.gs.state,5);assert.equal(f.cat.held,1);assert.equal(f.w.held,1);
 assert.equal(f.cat.z,5000);assert.equal(f.sprite.action,42);assert.equal(f.calls(),4);assert.equal(f.poses(),2);
 assert.deepEqual(f.foods.map(s=>s.holder),['cat','shelf',null]);assert.deepEqual(f.being.rect,{left:100,top:110,right:140,bottom:150});
 assert.deepEqual(f.trace.filter(e=>e[0]==='resolve'),[['resolve',1]]);
 assert.ok(f.trace.findIndex(e=>e[0]==='pose')<f.trace.findIndex(e=>e[0]==='resolve'));
});
test('released, repeated and globally owned presses do not query pose, shelf or RNG',()=>{
 for(const [right,held] of [[[0,0],0],[[1,1],0],[[1,0],1]]){
  const f=fixture();f.w.shell.right=right;f.w.held=held;check(f);
  assert.equal(f.poses(),0);assert.equal(f.calls(),0);assert.deepEqual(f.trace,[]);assert.equal(f.cat.sm.state,0x15);
 }
});
test('pickup square includes all four boundaries and rejects each adjacent outside point before shelf lookup',()=>{
 for(const [x,y] of [[7,103],[207,103],[107,3],[107,203]]){const f=fixture();f.w.shell.x[0]=x;f.w.shell.y[0]=y;check(f);assert.equal(f.cat.sm.state,0x23);}
 for(const [x,y] of [[6,103],[208,103],[107,2],[107,204]]){const f=fixture();f.w.shell.x[0]=x;f.w.shell.y[0]=y;check(f);assert.equal(f.cat.sm.state,0x15);assert.equal(f.poses(),1);assert.equal(f.calls(),0);assert.deepEqual(f.trace,[['pose']]);}
});
test('shelf exclusion reads the stored middle rather than the live rectangle or pointer and only at z minus20000',()=>{
 for(const [z,point,picked] of [[-20000,{x:0,y:300},false],[-20000,{x:400,y:400},false],[-20000,{x:401,y:400},true],[0,{x:0,y:300},true]]){
  const f=fixture();f.cat.z=z;f.being.middle=point;check(f);assert.equal(f.cat.sm.state,picked?0x23:0x15);
  if(!picked){assert.equal(f.cat.held,0);assert.equal(f.w.held,0);assert.equal(f.calls(),0);assert.equal(f.poses(),1);}
 }
});
test('shelf rectangle is read before stored point even when the z exclusion does not apply',()=>{
 const f=fixture(),reads=[];Object.defineProperty(f.shelf,'rect',{get(){reads.push('shelf');return{left:0,top:300,right:400,bottom:400};}});
 let middle={x:120,y:120};Object.defineProperty(f.being,'middle',{get(){reads.push('point');return middle;},set(value){middle=value;}});
 check(f);assert.deepEqual(reads.slice(0,2),['shelf','point']);
});
test('native held setter updates global held only when the local flag changes',()=>{
 const f=fixture();f.cat.held=1;check(f);assert.equal(f.cat.sm.state,0x23);assert.equal(f.cat.held,1);assert.equal(f.w.held,0);
});
test('a fresh right press while frozen restores paint and plays the Fire cue before taking any pickup geometry',()=>{
 const f=fixture(),{w,cat,sprite}=f,fire=createOddballzSprite(22),eye=createOddballzSprite(12),effects=[];
 cat.gs.state=43;cat.sm.state=0x65;cat.field94df=0;
 fire.sound={requestDefaults:{field3a:0,field3c:0,field40:100,field44:100},
  admit(request,shell){assert.equal(shell,w.shell);effects.push(['fire',request.id]);}};
 w.restoreCatPaint=()=>effects.push(['restore paint']);
 w.list.push(fire);w.secondarySprites=[eye];
 w.resolveSprite=type=>{assert.ok(type===22||type===12);return type===22?fire:eye;};
 w.shell.x[0]=-200;w.shell.y[0]=-200;
 check(f);
 assert.deepEqual(effects,[['fire',295],['restore paint']]);
 assert.deepEqual([cat.gs.state,cat.sm.state,cat.field9273,sprite.action,sprite.layerAction[2]],[26,79,95,0x3ff,567]);
 assert.deepEqual([cat.held,w.held,f.poses()],[0,0,0]);
});
test('pickup refuses missing shelf geometry or creature stored point before taking ownership',()=>{
 const b=fixture();b.w.resolveSprite=()=>null;assert.throws(()=>check(b),/pickup.*shelf/i);assert.equal(b.cat.held,0);
 const c=fixture();delete c.being.middle;assert.throws(()=>check(c),/pickup.*stored point/i);assert.equal(c.cat.held,0);assert.equal(c.calls(),0);
});

test('right pickup releases the previous head and eye tracking before the first dangling frame',()=>{
 const f=fixture(),{body}=f.being,{sprite}=f;
 body.lookPoint=()=>({x:100,y:100});
 sprite.acuteness=2;
 lookAtPoint(sprite,body,{x:180,y:140});
 const targets=()=>[3,4,10,11].map(i=>sprite.fudgers[i].target);
 assert.deepEqual(targets().slice(2),[8,4]);
 let firstFrame;
 body.endOfUpdate=()=>{firstFrame??={targets:targets(),acuteness:sprite.acuteness};};
 check(f);
 assert.deepEqual([f.cat.held,f.cat.sm.state,sprite.action],[1,35,42]);
 assert.deepEqual(firstFrame,{targets:[0,0,0,0],acuteness:sprite.acutenessDefault});
});
