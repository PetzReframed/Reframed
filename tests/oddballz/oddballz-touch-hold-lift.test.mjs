// Port addition (phone touch): one finger held still on a creature becomes the right button, which lifts it
// (10e0:5b93). The page's actual pointer binding (app.js), the original button sampling (input.js), the Cat's pointer
// dispatcher (10c0:25eb, pointer.js) and the real pickup into state 0x23 (states.js) run here on a creature made by
// port code with a tiny synthetic pose. No bundle, original resource, drawing loop, browser or real timer is used.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as page from '../../web/oddballz/app.js';
import * as states from '../../web/oddballz/states.js';
import {createOddballzPointer,createOddballzShell,sampleOddballzShell} from '../../web/oddballz/input.js';
import {pointOddballzCreature,oddballzTouchHoldLifts} from '../../web/oddballz/pointer.js';
import {createOddballzScriptSprite,loadOddballzScripts,ODDBALLZ_OPCODES as OP} from '../../web/oddballz/script.js';
import {createOddballzScriptFudgers} from '../../web/oddballz/fudger.js';
import {createOddballzSprite} from '../../web/oddballz/egg.js';

const HOLD=page.ODDBALLZ_TOUCH_HOLD_MS,DANGLING=states.ODDBALLZ_STATE.dangling,LOOSE=states.ODDBALLZ_STATE.passTheTime;
function target(){
 const listeners=new Map();return{addEventListener(type,fn){const list=listeners.get(type)??[];list.push(fn);listeners.set(type,list);},
  removeEventListener(type,fn){const list=listeners.get(type)??[],index=list.indexOf(fn);if(index>=0)list.splice(index,1);},
  emit(type,values={}){const event={type,clientX:107,clientY:103,button:0,detail:1,timeStamp:1000,preventDefault(){this.prevented=true;},...values};for(const fn of listeners.get(type)??[])fn(event);return event;}};
}
// The page's timers, run by hand: nothing fires until run(ms) passes its time.
function timers(){
 let now=0;const due=[];
 return{setTimeout(fn,ms){due.push({at:now+ms,fn});},
  run(ms){now+=ms;for(const timer of due.splice(0).sort((a,b)=>a.at-b.at)){if(timer.at<=now)timer.fn();else due.push(timer);}},pending:()=>due.length};
}
// A hatched creature out on the floor: its rectangle is (100,100)-(140,140), ball 36 (the pickup square's middle) is
// at (107,103) and ball 0 at (130,130), each five pixels in radius; every other ball is at the corner (100,100).
function fixture({withTimers=true,documentHooks}={}){
 const random={next:()=>100},stage={width:640,height:480};
 const cat=states.createOddballzCat(),sprite=createOddballzScriptSprite(random),state=new Int16Array(0x5cc);
 state[7]=100;state[21]=256;
 const cursor={type:5,middle:{x:107,y:103}};
 const body={state,ballCount:67,defaultGlue:0,stage,frameFlags:()=>0,alignedFrame(f){state[0]=f;},endOfUpdate(){},resolveSprite(type){assert.equal(type,5);return cursor;}};
 const actions=Array.from({length:0x408},(_,id)=>({count:1,start:1,end:1,glue:0,transition:0,offset:id===0x3ff?4:0}));
 const pool=Int16Array.from([4,OP.startPos,10,OP.endPos,7,OP.startPos,10,11,12,13,OP.endPos]);
 loadOddballzScripts(sprite,{states:2,start:1,any:0,actions,pool},body);
 const trace=[];sprite.trace=trace;sprite.fudgers=createOddballzScriptFudgers();
 const sizes=new Int16Array(67);sizes[36]=20;
 const positions=new Int16Array(67*3);positions[108]=7;positions[109]=3;positions[0]=30;positions[1]=30;
 const pose={positions,radii:new Int16Array(67).fill(5),bounds:{left:0,top:0,right:40,bottom:40}};
 const rect={left:100,top:100,right:140,bottom:140};
 const being={sprite,body,state,scriptBounds:{left:0,top:0,right:40,bottom:40},ballz:{balls:67,added:0,sizes},
  drawState:{order:Int16Array.from({length:67},(_,i)=>i)},
  model:{extraSounds:0,scale:100,ballScale:256,sizeDiffs:new Int16Array(67),omitted:new Uint8Array(67),drawOmitted:new Uint8Array(67)},
  rect:{...rect},publishedRect:{...rect},middle:{x:120,y:120},poseOf:()=>pose};
 Object.assign(cat,{being,inEgg:0,held:0,holder:null,field7e53:0,field9273:-1,active:0,out:1,trace,sliders:new Int16Array(15)});
 cat.gs.state=states.ODDBALLZ_GLOBAL.idling;cat.sm.state=states.ODDBALLZ_STATE.passTheTime;
 const shelf={type:1,rect:{left:0,top:300,right:400,bottom:400}},limbo=createOddballzSprite(4);
 const foods=[9,10,11].map(type=>({type,holder:null,field8235:0,sm:{state:0}}));
 const shell=createOddballzShell(stage),pointer=createOddballzPointer();
 const w={cat,stage,random,held:0,list:[shelf,...foods],crate:{funnel:0},shell,retail:true,shapePercentages:new Int16Array(179),
  resolveSprite(type){assert.ok(type===1||type===4,`sprite ${type}`);return type===1?shelf:limbo;},cursor(){},cursorGo(){},afterScript(){}};
 // The canvas shows the stage at one CSS pixel a stage pixel, at the page's corner.
 const captures=new Set(),clock=timers();
 const canvas=Object.assign(target(),{dataset:{},getBoundingClientRect:()=>({left:0,top:0,width:stage.width,height:stage.height})});
 canvas.setPointerCapture=id=>captures.add(id);canvas.hasPointerCapture=id=>captures.has(id);
 canvas.releasePointerCapture=id=>{assert.ok(captures.delete(id),'only a held capture is released');canvas.emit('lostpointercapture',{pointerType:'touch',pointerId:id});};
 const win=withTimers?Object.assign(target(),{setTimeout:clock.setTimeout}):target();
 const doc=Object.assign(target(),{getElementById:()=>null},documentHooks);
 page.bindOddballzPlaypenPointer({canvas,playpen:{pointer,world:w},doc,win});
 const touch=(type,values={})=>canvas.emit(type,{pointerType:'touch',pointerId:1,...values});
 // One update of the game's input: the buttons are sampled, then the Cat's pointer dispatcher runs.
 const update=(times=1)=>{for(let i=0;i<times;i++){sampleOddballzShell(shell,pointer);pointOddballzCreature(w);}};
 return{w,cat,state,shell,pointer,canvas,win,captures,clock,touch,update,
  buttons:()=>[pointer.left,pointer.right],lifted:()=>cat.sm.state===DANGLING&&cat.held===1&&w.held===1};
}
// A finger down on the creature, sampled: the creature has taken the left press (it is being petted, not lifted).
function pressed(options){
 const f=fixture(options);f.touch('pointerdown');f.update(3);
 assert.deepEqual([f.w.held,f.cat.field7e53,f.cat.sm.state,f.cat.held],[1,1,LOOSE,0],'the left press is the creature\'s and lifts nothing');
 return f;
}

test('a finger held still on a creature lifts it after the hold time, with no pointer move at all',()=>{
 const f=pressed();
 f.clock.run(HOLD-1);f.update();
 assert.deepEqual(f.buttons(),[1,0]);assert.equal(f.lifted(),false,'not before the hold time');
 f.clock.run(1);
 assert.deepEqual(f.buttons(),[0,1],'the finger is now the right button');
 f.update();
 assert.deepEqual([f.shell.left[0],f.shell.right[0],f.w.held,f.cat.field7e53],[0,0,0,0],'the left claim is released on its own update first');
 assert.equal(f.lifted(),false);
 f.update();
 assert.deepEqual([f.shell.left[0],f.shell.right[0]],[0,1]);assert.equal(f.lifted(),true,'the fresh right press lifts the creature');
 // The lifted creature is carried by the same finger and let go when it lifts.
 f.touch('pointermove',{clientX:60,clientY:50,timeStamp:1700});f.update();
 assert.deepEqual([f.shell.x[0],f.shell.y[0],f.shell.right[0]],[60,50,1]);
 f.touch('pointerup',{clientX:60,clientY:50,timeStamp:1800});
 assert.deepEqual(f.buttons(),[0,0]);assert.equal(f.captures.size,0);
 f.update();assert.deepEqual([f.shell.left[0],f.shell.right[0],f.shell.x[0],f.shell.y[0]],[0,0,60,50],'the right button is released where the finger lifted');
 f.touch('pointerdown',{pointerId:2,clientX:400,clientY:200,timeStamp:1900});
 assert.deepEqual(f.buttons(),[1,0],'the next touch is an ordinary left press');
});

test('a stationary hold after layout changes lifts only a creature still within reach',()=>{
 // Ball 36 is at x=107. At this scale the 200-pixel pickup square includes x=207.
 for(const [left,withinReach] of [[-100,true],[-101,false]]){
  const f=pressed();
  f.clock.run(HOLD-1);
  f.canvas.getBoundingClientRect=()=>({left,top:0,width:640,height:480});
  f.clock.run(1);f.update(2);
  assert.deepEqual([f.shell.x[0],f.shell.y[0]],[107-left,103]);
  assert.equal(f.lifted(),withinReach);
  assert.deepEqual(f.buttons(),withinReach?[0,1]:[1,0]);
 }
});

test('a stationary hold cannot lift the creature through modeless Help',()=>{
 let helpOpen=false,covered=true;
 const article={closest:selector=>selector.includes('[data-help-viewer]')?article:null};
 const f=pressed({documentHooks:{
  querySelector:selector=>helpOpen&&selector.includes('[data-help-viewer]')?article:null,
  elementFromPoint:(x,y)=>helpOpen&&covered&&x===107&&y===103?article:null
 }});
 f.clock.run(HOLD-1);
 helpOpen=true;
 f.clock.run(1);f.update(2);
 assert.deepEqual([f.shell.left[0],f.shell.right[0],f.cat.field7e53,f.cat.held],[1,0,1,0]);
 f.touch('pointerup',{timeStamp:1600});f.update();
 assert.deepEqual([f.w.held,f.cat.field7e53],[0,0]);

 covered=false;
 f.touch('pointerdown',{pointerId:2,timeStamp:1800});f.update();
 f.clock.run(HOLD);f.update(2);
 assert.equal(f.lifted(),true,'modeless Help leaves an exposed part of the playpen interactive');
});

test('a few pixels of finger jitter and a contextmenu event during the hold still lift the creature',()=>{
 const f=pressed();
 f.touch('pointermove',{clientX:110,clientY:105,timeStamp:1100});f.update();
 f.touch('pointermove',{clientX:104,clientY:101,timeStamp:1250});f.update();
 // Android's long press: the page refuses the menu and the touch goes on.
 assert.equal(f.canvas.emit('contextmenu',{timeStamp:1400}).prevented,true);
 f.touch('pointermove',{clientX:108,clientY:104,timeStamp:1450});
 f.clock.run(HOLD);
 assert.deepEqual(f.buttons(),[0,1]);
 f.update(2);assert.equal(f.lifted(),true);
});

test('a stroke stays petting: a finger that went past the tap slop is never made the right button, even if it comes back',()=>{
 const f=pressed();
 f.touch('pointermove',{clientX:119,clientY:103,timeStamp:1100});f.update();
 f.touch('pointermove',{clientX:107,clientY:103,timeStamp:1200});f.update();
 f.clock.run(HOLD*2);f.update(2);
 assert.deepEqual(f.buttons(),[1,0]);assert.equal(f.lifted(),false);
 assert.deepEqual([f.w.held,f.cat.field7e53],[1,1],'the creature keeps the left press');
});

test('a cancelled touch releases cleanly and is not turned into a lift afterwards',()=>{
 const f=pressed();
 f.clock.run(300);
 f.touch('pointercancel',{timeStamp:1300});
 assert.deepEqual(f.buttons(),[0,0]);assert.equal(f.captures.size,0);
 f.clock.run(HOLD);
 assert.deepEqual(f.buttons(),[0,0],'the hold timer of a cancelled touch does nothing');
 f.update(2);
 assert.deepEqual([f.w.held,f.cat.field7e53,f.cat.sm.state,f.cat.held],[0,0,LOOSE,0]);
 // The same contact number pressed again within the old timer's time starts its own hold.
 const g=pressed();
 g.clock.run(300);g.touch('pointercancel',{timeStamp:1300});g.update(2);
 g.touch('pointerdown',{clientX:300,clientY:103,timeStamp:1350});g.update();
 g.clock.run(HOLD-150);
 assert.deepEqual(g.buttons(),[1,0],'the first touch\'s timer does not act on the second touch');
});

test('cancelling after the lift lets the right button go and frees the capture',()=>{
 const f=pressed();
 f.clock.run(HOLD);f.update(2);assert.equal(f.lifted(),true);
 f.touch('pointercancel',{timeStamp:1700});
 assert.deepEqual(f.buttons(),[0,0]);assert.equal(f.captures.size,0);
 f.update();assert.deepEqual([f.shell.left[0],f.shell.right[0]],[0,0]);
});

test('a short tap, a double tap and a second finger keep their meaning',()=>{
 const tap=pressed();
 tap.touch('pointerup',{timeStamp:1100});tap.update(2);tap.clock.run(HOLD);tap.update(2);
 assert.deepEqual(tap.buttons(),[0,0]);assert.equal(tap.lifted(),false);
 // The second tap of a pair is the double click (the call), not a press: nothing is held for it.
 tap.touch('pointerdown',{pointerId:2,timeStamp:1200});
 assert.equal(tap.pointer.leftDouble,1);
 tap.clock.run(HOLD*2);assert.deepEqual(tap.buttons(),[0,0]);
 // A second finger makes the right button at once, as before; the first finger's timer adds nothing.
 const two=pressed();
 two.canvas.emit('pointerdown',{pointerType:'touch',pointerId:2,clientX:127,clientY:103,timeStamp:1100});
 assert.deepEqual(two.buttons(),[0,1]);
 two.update(2);assert.equal(two.lifted(),true);
 two.clock.run(HOLD);assert.deepEqual(two.buttons(),[0,1]);
 two.canvas.emit('pointerup',{pointerType:'touch',pointerId:2,clientX:127,clientY:103,timeStamp:1900});
 assert.deepEqual(two.buttons(),[0,0],'lifting the second finger still lets go');
});

test('a hold lifts only where the right button would: not beside the creature, outside its pickup square or while frozen',()=>{
 // Beside the creature: no claim, an ordinary held left button.
 const beside=fixture();
 beside.touch('pointerdown',{clientX:300,clientY:250});beside.update(3);
 assert.equal(beside.w.held,0);
 beside.clock.run(HOLD);beside.update(2);
 assert.deepEqual(beside.buttons(),[1,0]);assert.equal(beside.lifted(),false);
 // On the coat (ball 0) but outside a small pickup square around ball 36: the right button would lift nothing there.
 const coat=fixture();coat.state[7]=5;
 coat.touch('pointerdown',{clientX:130,clientY:130});coat.update(3);
 assert.deepEqual([coat.w.held,coat.cat.field7e53],[1,1]);
 assert.equal(oddballzTouchHoldLifts(coat.w,130,130),false);assert.equal(oddballzTouchHoldLifts(coat.w,107,103),true);
 coat.clock.run(HOLD);coat.update(2);
 assert.deepEqual(coat.buttons(),[1,0]);assert.equal(coat.lifted(),false);
 // Frozen (local 0x65): a right press thaws and lifts nothing, so the finger stays the left button.
 const frozen=pressed();frozen.cat.sm.state=0x65;
 frozen.clock.run(HOLD);
 assert.deepEqual(frozen.buttons(),[1,0]);
});

test('a press the game has not sampled yet is not converted',()=>{
 const f=fixture();
 // An older claim is still standing and no update ran since the finger came down.
 f.touch('pointerdown');f.update(3);f.touch('pointerup',{timeStamp:1900});
 f.touch('pointerdown',{pointerId:2,timeStamp:2600});
 assert.equal(f.pointer.unsampledTouchPress,true);
 f.clock.run(HOLD);
 assert.deepEqual(f.buttons(),[1,0]);
});

test('a mouse button held on the creature is never changed, and a page without timers keeps one finger as the left button',()=>{
 const f=fixture();
 f.canvas.emit('mousedown',{pointerType:'mouse'});f.update(3);
 assert.deepEqual([f.w.held,f.cat.field7e53],[1,1]);
 assert.equal(f.clock.pending(),0,'a mouse press starts no hold timer');
 f.clock.run(HOLD*2);f.update(2);
 assert.deepEqual(f.buttons(),[1,0]);assert.equal(f.lifted(),false);
 const bare=pressed({withTimers:false});
 bare.update(20);
 assert.deepEqual(bare.buttons(),[1,0]);assert.equal(bare.lifted(),false);
});
