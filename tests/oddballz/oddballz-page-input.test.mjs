// Browser touch ownership only; the original button latches and histories remain input.js's.
// No bundle, original resource, drawing loop or browser is started by these fixtures.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as page from '../../web/oddballz/app.js';
import {createOddballzPointer,createOddballzShell,sampleOddballzShell} from '../../web/oddballz/input.js';
import {createOddballzSprite,pointOddballzEgg} from '../../web/oddballz/egg.js';

function target(){
 const listeners=new Map();return{addEventListener(type,fn){const list=listeners.get(type)??[];list.push(fn);listeners.set(type,list);},
  removeEventListener(type,fn){const list=listeners.get(type)??[],index=list.indexOf(fn);if(index>=0)list.splice(index,1);},
  count(){return [...listeners.values()].reduce((sum,list)=>sum+list.length,0);},
  emit(type,values={}){const event={type,clientX:30,clientY:40,button:0,detail:1,timeStamp:1000,preventDefault(){this.prevented=true;},...values};for(const fn of listeners.get(type)??[])fn(event);return event;}};
}
// An event over a dialog's window. No Oddballz dialog is modal (no menu or window stops the
// game): a dialog owns what happens over it while it is open, and the playpen beside it plays on.
const over=dialog=>({target:{closest:selector=>dialog.open&&selector.includes('dialog[open]')?dialog:null}});

test('phone view changes cancel captured gameplay and retain projection through zoom and scroll',()=>{
 const f=fixture();
 f.canvas.getBoundingClientRect=()=>({left:-100,top:-50,width:800,height:600});
 f.touch('pointerdown',1,{clientX:100,clientY:100});f.sample();
 assert.equal(f.pointer.x,100);assert.equal(f.pointer.y,75);assert.equal(f.shell.left[0],1);
 f.displaced.cancelGesture();f.sample();assert.equal(f.shell.left[0],0);assert.equal(f.captures.size,0);
 f.touch('pointermove',1,{clientX:300,clientY:200});f.sample();assert.equal(f.shell.left[0],0);
 f.touch('pointerdown',2,{clientX:300,clientY:200});f.sample();assert.equal(f.pointer.x,200);assert.equal(f.pointer.y,125);assert.equal(f.shell.left[0],1);
});
// The Help's layer (web/oddballz/help.js: the viewer both games share, no dialog) as the page finds it while it is open.
const helpLayer=help=>({querySelector:selector=>help.open&&selector.includes('[data-help-viewer][data-help-open="true"]')?help:null});
function fixture(onPhysicalMove,eggInfoDialog,eggNameDialog,dialogs={},documentState={},signal){
 assert.equal(typeof page.bindOddballzPlaypenPointer,'function','the mounted page exposes its actual pointer binding');
 const canvas=Object.assign(target(),{dataset:{},getBoundingClientRect:()=>({left:10,top:20,width:200,height:150})}),win=target(),doc=Object.assign(target(),documentState),captures=new Set(),released=[];
 doc.getElementById=id=>dialogs[id]??null;
 canvas.setPointerCapture=id=>captures.add(id);canvas.hasPointerCapture=id=>captures.has(id);
 canvas.releasePointerCapture=id=>{assert.ok(captures.delete(id),'only a currently held capture is released');released.push(id);canvas.emit('lostpointercapture',{pointerType:'touch',pointerId:id,clientX:0,clientY:0});};
 const pointer=createOddballzPointer(),stage={width:400,height:300},playpen={pointer,world:{stage}},shell=createOddballzShell(stage);
 const displaced=page.bindOddballzPlaypenPointer({canvas,playpen,doc,win,onPhysicalMove,eggInfoDialog,eggNameDialog,signal});
 const touch=(type,id,values={})=>canvas.emit(type,{pointerType:'touch',pointerId:id,...values});
 return{canvas,win,doc,captures,released,pointer,stage,shell,world:playpen.world,touch,displaced,sample(){sampleOddballzShell(shell,pointer);return[shell.left[0],shell.right[0],shell.leftDouble[0]];}};
}

test('playpen opened in an unfocused window and restored from history samples actual activation',()=>{
 let focused=false;
 const f=fixture(undefined,undefined,undefined,{}, {visibilityState:'visible',hasFocus:()=>focused});
 f.sample();assert.equal(f.shell.active,false,'a visible background window can finish loading');
 f.win.emit('mousemove',{shiftKey:true});
 f.sample();assert.equal(f.shell.shift,false);
 focused=true;f.win.emit('focus');f.canvas.emit('mousedown',{shiftKey:true});
 assert.deepEqual(f.sample(),[1,0,0]);assert.equal(f.shell.shift,true);
 f.win.emit('pagehide',{persisted:true});f.sample();
 assert.equal(f.shell.active,false,'pagehide can arrive before visibilitychange');
 focused=false;f.win.emit('pageshow',{persisted:true});f.sample();
 assert.equal(f.shell.active,false);
 focused=true;f.win.emit('focus');assert.deepEqual(f.sample(),[0,0,0]);
});

test('either hardware mouse button interrupts a touch double tap while touch-generated mouse events preserve it',()=>{
 for(const button of [0,2])for(const emulated of [false,true]){
  const f=fixture(),mouse={button,sourceCapabilities:{firesTouchEvents:emulated},clientX:150,clientY:130};
  f.touch('pointerdown',1);f.sample();f.touch('pointerup',1);f.sample();
  f.win.emit('mousemove',mouse);f.canvas.emit('mousedown',mouse);
  assert.deepEqual(f.sample(),emulated?[0,0,0]:button===0?[1,0,0]:[0,1,0]);
  f.win.emit('mouseup',mouse);f.sample();
  f.touch('pointerdown',2,{timeStamp:1200});
  assert.deepEqual(f.sample(),emulated?[0,0,1]:[1,0,0]);
 }
});

test('page pointer keeps mouse button/double-click latches, global movement and scaled coordinates',()=>{
 const f=fixture();assert.equal(f.canvas.emit('mousedown').prevented,true);assert.deepEqual(f.sample(),[1,0,0]);assert.deepEqual([f.pointer.x,f.pointer.y],[40,40]);
 f.win.emit('mousemove',{clientX:0,clientY:200});assert.deepEqual([f.pointer.x,f.pointer.y],[-20,360]);
 f.win.emit('mouseup');f.canvas.emit('mousedown',{detail:2});assert.deepEqual(f.sample(),[0,0,1]);
 f.win.emit('mouseup');f.canvas.emit('mousedown',{detail:3});assert.deepEqual(f.sample(),[1,0,0]);
 f.canvas.emit('mousedown',{button:2});f.win.emit('blur');assert.deepEqual(f.sample(),[0,0,0]);
 f.win.emit('focus');assert.deepEqual(f.sample(),[0,0,0],'keyboard focus alone reports no physical buttons');
 f.win.emit('mousemove',{buttons:3});assert.deepEqual(f.sample(),[1,1,0],'both stage-owned buttons resume when the browser confirms both are still held');
 f.win.emit('mouseup',{button:0});f.win.emit('mouseup',{button:2});assert.deepEqual(f.sample(),[0,0,0]);
 f.stage.width=800;f.win.emit('mousemove');assert.equal(f.pointer.x,80,'mapping reads the current stage size');
});

test('stage abort releases playpen input listeners and both touch captures without repainting the hand',()=>{
 const controller=new AbortController(),dialog=target();let moves=0;
 const f=fixture(()=>moves++,dialog,undefined,{}, {},controller.signal);
 f.win.emit('pagehide',{persisted:true});f.win.emit('pageshow',{persisted:true});
 f.touch('pointerdown',7);f.touch('pointerdown',8);assert.deepEqual([...f.captures],[7,8]);
 const before=moves,x=f.pointer.x,y=f.pointer.y;
 controller.abort();
 assert.deepEqual(f.released,[7,8]);assert.equal(f.captures.size,0);
 assert.deepEqual([f.canvas,f.doc,f.win,dialog].map(node=>node.count()),[0,0,0,0]);
 f.win.emit('mousemove',{clientX:150});f.win.emit('mouseup');f.win.emit('keydown',{shiftKey:true});f.win.emit('focus');
 f.touch('pointerdown',9);f.win.emit('scroll');f.displaced.sampleWindowMove();f.displaced.sampleLayout();
 assert.deepEqual([f.pointer.active,f.pointer.x,f.pointer.y,f.pointer.left,f.pointer.right,f.pointer.shift,moves],[false,x,y,0,0,false,before]);
 assert.equal(f.displaced(),false);
 const next=fixture(undefined,undefined,undefined,{}, {},controller.signal);
 assert.deepEqual([next.canvas,next.win,next.doc].map(node=>node.count()),[0,0,0]);
});

test('opening the naming dialog after a two-finger release frees the first touch at the funnel',()=>{
 const dialog=target(),f=fixture(undefined,undefined,dialog);
 f.touch('pointerdown',1);f.touch('pointerdown',2);f.touch('pointermove',1,{clientX:70,clientY:60});
 f.touch('pointerup',2);
 const {x,y}=f.pointer;assert.deepEqual([...f.captures],[1]);
 dialog.open=true;dialog.emit('focusin');assert.equal(f.captures.size,0);
 f.touch('pointermove',1,{clientX:170,clientY:140});f.touch('pointerup',1,{clientX:170,clientY:140});
 assert.equal(f.captures.size,0);assert.deepEqual([f.pointer.x,f.pointer.y],[x,y]);
 // The prompt is still open and is not modal: a new finger on the playpen beside it plays on.
 f.touch('pointerdown',4,{timeStamp:1100});assert.equal(f.captures.size,1);assert.deepEqual(f.sample(),[1,0,0]);
});

for(const id of ['oddballz-photos']){
 test(id+' owns the mouse over its window and takes the touch it opens under; the playpen beside it plays on',()=>{
  const dialog=target(),f=fixture(()=>{},undefined,undefined,{[id]:dialog});
  f.touch('pointerdown',1);const {x,y}=f.pointer;
  dialog.open=true;dialog.emit('focusin');
  assert.equal(f.captures.size,0);
  f.canvas.emit('mouseleave',{clientX:160,clientY:40,relatedTarget:over(dialog).target});
  f.win.emit('mousemove',{clientX:125,clientY:30,...over(dialog)});f.win.emit('mouseup',{clientX:125,clientY:30,...over(dialog)});
  assert.deepEqual([f.pointer.x,f.pointer.y],[x,y]);assert.equal(f.captures.size,0);
  // Still open: a finger that lands on the playpen (the canvas is its target) is the playpen's.
  f.touch('pointerdown',3,{timeStamp:1100});
  assert.equal(f.captures.size,1);assert.deepEqual(f.sample(),[1,0,0]);
 });
}

test('moving the desktop window while the photo album is open moves the playpen pointer as without it',()=>{
 const album=target(),f=fixture(undefined,undefined,undefined,{'oddballz-photos':album});
 Object.assign(f.win,{screenX:20,screenY:30});f.win.emit('mousemove');
 const {x,y}=f.pointer;
 // The playpen runs on under the album, so its timer sample sees the window move: 30 pixels are 60 of this stage.
 album.open=true;f.win.screenX+=30;f.displaced.sampleWindowMove();
 assert.deepEqual([f.pointer.x,f.pointer.y,f.pointer.windowMoved],[x-60,y,true]);
 f.win.emit('mousemove',{clientX:53,clientY:60});
 assert.deepEqual([f.pointer.x,f.pointer.y],[86,80]);
});

test('hovering and releasing over an open playpen menu keeps its coordinates out of the game',()=>{
 const f=fixture(()=>{}),menuButton={closest:selector=>selector.includes('#oddballz-menubar')?{}:null};
 f.canvas.emit('mousedown');assert.deepEqual(f.sample(),[1,0,0]);
 const menuHit={target:menuButton,clientX:125,clientY:55,buttons:1};
 f.canvas.emit('mouseleave',{...menuHit,relatedTarget:menuButton});
 f.win.emit('mousemove',menuHit);f.win.emit('mouseup',menuHit);
 assert.deepEqual([f.pointer.x,f.pointer.y,...f.sample()],[40,40,0,0,0]);
 f.win.emit('mousemove',{target:f.canvas,clientX:53,clientY:60});
 assert.deepEqual([f.pointer.x,f.pointer.y],[86,80]);
});

for(const second of [false,true])test('a captured '+(second?'two-finger':'one-finger')+' egg drag releases at the last stage point over an open control',()=>{
 const overlay={open:false,get children(){return this.open?[{getAttribute:()=>'menu'}]:[];}},f=fixture(undefined,undefined,undefined,second?{}:{'oddballz-menubar':overlay},second?helpLayer(overlay):{}),egg=createOddballzSprite(14);
 egg.rect={left:30,top:30,right:60,bottom:60};
 Object.assign(f.world,{shell:f.shell,held:0,shelf:{field7f73:0}});
 const control={closest:s=>s.includes(second?'[data-help-viewer]':'#oddballz-menubar')?control:null};
 let hitTests=0;
 f.doc.elementFromPoint=x=>{hitTests++;return overlay.open&&x>=100?control:f.canvas;};
 const tick=()=>{f.sample();pointOddballzEgg(egg,f.world);};
 f.touch('pointerdown',1);if(second)f.touch('pointerdown',2,{clientX:60});
 tick();assert.equal(egg.held,1);
 f.touch('pointermove',1,{clientX:55});tick();
 assert.deepEqual([f.shell.x[0],f.shell.y[0]],[90,40]);
 assert.equal(hitTests,0,'ordinary motion within the stage needs no extra browser hit test');
 overlay.open=true;
 // Browser pointer capture leaves the event target on the canvas even as
 // the contact crosses the visible menu or the modeless Help article.
 f.touch('pointermove',1,{target:f.canvas,clientX:125});tick();
 assert.deepEqual([f.shell.x[0],f.shell.y[0],egg.held],[90,40,1]);
 f.touch('pointermove',1,{clientX:65});tick();
 assert.deepEqual([f.shell.x[0],f.shell.y[0],egg.held],[110,40,1]);
 f.touch('pointermove',1,{target:f.canvas,clientX:125});tick();
 f.touch('pointerup',second?2:1,{target:f.canvas,clientX:130});tick();
 assert.deepEqual([f.shell.x[0],f.shell.y[0],egg.held,egg.speed],[110,40,0,0]);
 if(second){f.touch('pointermove',1,{clientX:70});tick();assert.equal(f.shell.x[0],120);f.touch('pointerup',1);}
 assert.deepEqual([...f.captures],[]);
});

test('an out-of-stage captured touch still hit-tests the closed menu heading',()=>{
 const f=fixture(),heading={closest:()=>heading};
 let hits=0;f.doc.elementFromPoint=()=>{hits++;return heading;};
 f.touch('pointerdown',1);f.sample();
 f.touch('pointermove',1,{clientY:10});f.sample();
 assert.equal(hits,1);assert.deepEqual([f.shell.x[0],f.shell.y[0]],[40,40]);
 f.touch('pointerup',1,{clientY:10});assert.deepEqual(f.sample(),[0,0,0]);
});

test('a second finger cannot right-click the last stage target while the first finger is over Help',()=>{
 const help={open:true},article={closest:()=>help};
 const f=fixture(undefined,undefined,undefined,{},helpLayer(help));
 f.doc.elementFromPoint=(x,y)=>x>=120&&x<140&&y>=60&&y<80?article:f.canvas;
 f.touch('pointerdown',1);assert.deepEqual(f.sample(),[1,0,0]);
 f.touch('pointermove',1,{clientX:125,clientY:65});
 f.touch('pointerdown',2,{clientX:65});
 assert.deepEqual(f.sample(),[1,0,0],'the anchored drag keeps its left grip');
 assert.deepEqual([...f.captures],[1]);assert.equal(f.shell.x[0],40);
 f.touch('pointerup',2,{clientX:65});
 f.touch('pointermove',1,{clientX:55});f.sample();
 f.touch('pointerdown',3,{clientX:65,timeStamp:1200});
 assert.deepEqual(f.sample(),[0,1,0]);assert.equal(f.shell.x[0],90);
});

test('closing Help above a stationary first finger restores its current right-click target',()=>{
 const help={open:false},article={closest:()=>help};
 const f=fixture(undefined,undefined,undefined,{},helpLayer(help));
 f.doc.elementFromPoint=(x,y)=>help.open&&x>=120&&x<140&&y>=60&&y<80?article:f.canvas;
 f.touch('pointerdown',1);f.sample();help.open=true;
 f.touch('pointermove',1,{clientX:125,clientY:65});f.sample();assert.deepEqual([f.shell.x[0],f.shell.y[0]],[40,40]);
 help.open=false;
 f.touch('pointerdown',2,{clientX:65});assert.deepEqual(f.sample(),[0,1,0]);
 assert.deepEqual([f.shell.x[0],f.shell.y[0]],[230,90],'right input follows the uncovered first finger');
});

test('modeless Oddballz Help isolates mouse input over its article and leaves the stage interactive',()=>{
 const help={open:true},article={closest:selector=>selector.includes('[data-help-viewer]')?help:null};
 const f=fixture(undefined,undefined,undefined,{},helpLayer(help));
 f.canvas.emit('mousedown');assert.deepEqual(f.sample(),[1,0,0]);
 f.win.emit('mousemove',{target:article,clientX:125,clientY:55,buttons:1});
 f.win.emit('mouseup',{target:article,clientX:125,clientY:55});
 assert.deepEqual([f.pointer.x,f.pointer.y,...f.sample()],[40,40,0,0,0]);
 f.win.emit('mousemove',{target:f.canvas,clientX:53,clientY:60});
 assert.deepEqual([f.pointer.x,f.pointer.y],[86,80]);
 f.touch('pointerdown',1);assert.deepEqual(f.sample(),[1,0,0]);
});

test('controls in the photo preview and Toy Options own their mouse coordinates',()=>{
 for(const id of ['odd-photo-dialog','oddballz-toy-dialog']){
  const panel={open:true},button={closest:selector=>selector.includes('dialog[open]')?panel:null};
  const f=fixture(undefined,undefined,undefined,{[id]:panel});
  f.canvas.emit('mousedown',{button:2});f.sample();
  f.win.emit('mousemove',{buttons:2,target:button,clientX:121,clientY:115});
  f.win.emit('mouseup',{button:2,target:button,clientX:121,clientY:115});
  assert.deepEqual([f.pointer.x,f.pointer.y,...f.sample()],[40,40,0,0,0],id);
  f.win.emit('mousemove',{target:f.canvas,clientX:55,clientY:50});
  assert.deepEqual([f.pointer.x,f.pointer.y],[90,60],id);
 }
});

test('a modeless photo preview leaves the playpen mouse active',()=>{
 const preview=Object.assign(target(),{open:true});
 const f=fixture(undefined,undefined,undefined,{'odd-photo-dialog':preview});
 f.win.emit('mousemove',{clientX:53,clientY:60});assert.deepEqual([f.pointer.x,f.pointer.y],[86,80]);
});

test('touching the playpen after reading modeless Help restores the stage Space command',()=>{
 const help={open:true},article={},f=fixture(undefined,undefined,undefined,{},helpLayer(help));
 const {doc,canvas}=f;doc.activeElement=article;doc.querySelector=()=>null;
 canvas.focus=options=>{assert.equal(options.preventScroll,true);doc.activeElement=canvas;};
 let photos=0;
 const tick=page.bindOddballzCameraKey(doc,canvas,{crate:{out:[]}},()=>photos++);
 const space=()=>{doc.emit('keydown',{key:' ',target:doc.activeElement});tick();};
 space();assert.equal(photos,0,'the reader owns Space before the player returns to the stage');
 const press=f.touch('pointerdown',1);assert.equal(press.prevented,true);
 assert.deepEqual(f.sample(),[1,0,0]);f.touch('pointerup',1);f.sample();
 space();assert.equal(photos,1,'a stage touch gives the keyboard back to the playpen');
 assert.equal(help.open,true);
});

test('mouse movement and release over the open Egg Info leave the playpen hand at the Info button',()=>{
 const dialog={open:false},f=fixture(undefined,dialog);
 f.win.emit('mousemove');assert.deepEqual([f.pointer.x,f.pointer.y],[40,40]);
 dialog.open=true;
 f.win.emit('mousemove',{clientX:110,clientY:75,...over(dialog)});f.win.emit('mouseup',{clientX:110,clientY:75,...over(dialog)});
 assert.deepEqual([f.pointer.x,f.pointer.y],[40,40]);
 dialog.open=false;f.win.emit('mousemove',{clientX:110,clientY:75});
 assert.deepEqual([f.pointer.x,f.pointer.y],[200,110]);
});

test('a mouseup over a dialog releases the stage-owned button without moving the hand into the dialog',()=>{
 for(const button of [0,2]){
  const dialog=target(),f=fixture(undefined,dialog);
  f.canvas.emit('mousedown',{button});
  assert.deepEqual(f.sample(),button===0?[1,0,0]:[0,1,0]);
  dialog.open=true;dialog.emit('focusin');
  const release={clientX:110,clientY:75,...over(dialog)};
  f.win.emit('mouseup',{...release,button:button===0?2:0});
  assert.deepEqual(f.sample(),button===0?[1,0,0]:[0,1,0]);
  f.win.emit('mouseup',{...release,button});dialog.open=false;
  assert.deepEqual(f.sample(),[0,0,0]);
  assert.deepEqual([f.pointer.x,f.pointer.y],[40,40]);
  f.canvas.emit('mousedown',{button});f.sample();
  assert.deepEqual(Array.from(f.shell[button===0?'left':'right'].slice(0,2)),[1,0]);
 }
});

test('a mouseup in the naming dialog reconciles a missed release of the other stage button',()=>{
 for(const heldButton of [0,2]){
  const dialog=Object.assign(target(),{open:false}),f=fixture(null,null,dialog);
  const heldBit=heldButton===0?1:2,dialogButton=heldButton===0?2:0;
  f.canvas.emit('mousedown',{button:heldButton,buttons:heldBit});f.sample();
  dialog.open=true;dialog.emit('focusin');
  const release={button:dialogButton,clientX:112,clientY:82,...over(dialog)};
  f.win.emit('mouseup',{...release,buttons:heldBit});
  assert.deepEqual(f.sample(),heldButton===0?[1,0,0]:[0,1,0]);
  // The stage button was lifted outside the page. No mousemove or window
  // blur arrives before the dialog's next mouseup, which reports both up.
  f.win.emit('mouseup',{...release,buttons:0});dialog.open=false;
  assert.deepEqual(f.sample(),[0,0,0]);assert.deepEqual([f.pointer.x,f.pointer.y],[40,40]);
  f.canvas.emit('mousedown',{button:heldButton,buttons:heldBit});f.sample();
  assert.deepEqual(Array.from(f.shell[heldButton===0?'left':'right'].slice(0,2)),[1,0]);
 }
});

test('a naming dialog with both stage buttons down releases only the buttons reported up',()=>{
 for(const remaining of [0,2]){
  const dialog=Object.assign(target(),{open:false}),f=fixture(null,null,dialog);
  f.canvas.emit('mousedown',{button:0,buttons:1});f.canvas.emit('mousedown',{button:2,buttons:3});
  assert.deepEqual(f.sample(),[1,1,0]);
  dialog.open=true;dialog.emit('focusin');
  const released=remaining===0?2:0;
  // Without a physical mask only the named button is known to have gone up.
  f.win.emit('mouseup',{button:released,clientX:112,clientY:82,...over(dialog)});
  assert.deepEqual(f.sample(),remaining===0?[1,0,0]:[0,1,0]);
  f.win.emit('mouseup',{button:1,buttons:0,clientX:112,clientY:82,...over(dialog)});dialog.open=false;
  assert.deepEqual(f.sample(),[0,0,0]);assert.deepEqual([f.pointer.x,f.pointer.y],[40,40]);
 }
});

test('page touch normal release keeps completed double taps and ignores stale capture loss',()=>{
 const f=fixture();f.touch('pointerdown',1);assert.deepEqual(f.sample(),[1,0,0]);f.touch('pointerup',1);assert.deepEqual(f.sample(),[0,0,0]);
 f.touch('lostpointercapture',1);f.touch('pointerdown',2,{timeStamp:1200});f.touch('lostpointercapture',1);
 assert.deepEqual(f.sample(),[0,0,1]);assert.ok(f.captures.has(2));f.touch('pointerup',2);
 f.touch('pointerdown',3,{timeStamp:1300});assert.deepEqual(f.sample(),[1,0,0],'the third press begins a new double-tap pair');
});

test('quick touch presses on separate targets stay single and a nearby pair double clicks',()=>{
 const f=fixture();
 f.touch('pointerdown',1);f.touch('pointerup',1);
 f.touch('pointerdown',2,{clientX:55,timeStamp:1100});assert.deepEqual(f.sample(),[1,0,0]);
 f.touch('pointerup',2,{clientX:56,timeStamp:1130});
 f.touch('pointerdown',3,{clientX:79,timeStamp:1200});assert.deepEqual(f.sample(),[0,0,1]);
});

test('a second distinct touch after a sampled press delivers the release and a new press on separate updates',()=>{
 const f=fixture();
 f.touch('pointerdown',1);assert.deepEqual(f.sample(),[1,0,0]);
 f.touch('pointerup',1,{clientX:31,timeStamp:1030});
 f.touch('pointerdown',2,{clientX:90,timeStamp:1045});
 f.touch('pointerup',2,{clientX:90,timeStamp:1050});
 assert.deepEqual(f.sample(),[0,0,0],'release the first target before pressing the next');
 assert.equal(f.shell.x[0],42);
 assert.deepEqual(f.sample(),[1,0,0]);assert.equal(f.shell.x[0],160);
 assert.deepEqual(f.sample(),[0,0,0]);
});

test('cancellation and teardown discard a distinct pending touch while preserving the first release',()=>{
 for(const stop of ['pointercancel','abort']){
  const controller=new AbortController(),f=fixture(undefined,undefined,undefined,{}, {},controller.signal);
  f.touch('pointerdown',1);f.sample();f.touch('pointerup',1,{clientX:31,timeStamp:1030});
  f.touch('pointerdown',2,{clientX:90,timeStamp:1045});
  if(stop==='pointercancel')f.touch('pointercancel',2,{clientX:90,timeStamp:1048});
  else controller.abort();
  assert.deepEqual(f.sample(),[0,0,0]);assert.equal(f.shell.x[0],42);
  assert.deepEqual(f.sample(),[0,0,0]);assert.equal(f.captures.size,0);
 }
});

test('a hardware right press after a completed touch uses its own location on the next update',()=>{
 for(const moved of [false,true]){
  const f=fixture();f.touch('pointerdown',1);f.sample();f.touch('pointerup',1);
  if(moved)f.win.emit('mousemove',{clientX:64,buttons:0});
  f.canvas.emit('mousedown',{button:2,buttons:2,clientX:90});
  assert.deepEqual(f.sample(),[0,1,0]);assert.equal(f.shell.x[0],160);
 }
});

test('a touch drag and a distant final lift cannot start a double tap',()=>{
 for(const withMove of [true,false]){
  const f=fixture();f.touch('pointerdown',1);
  if(withMove)f.touch('pointermove',1,{clientY:55});
  f.touch('pointerup',1,{clientY:withMove?40:55,timeStamp:1050});
  f.touch('pointerdown',2,{timeStamp:1100});assert.deepEqual(f.sample(),[1,0,0]);
 }
});

test('Shift paint follows keyboard changes while the mouse stays still and resets on focus loss',()=>{
 const f=fixture();
 f.win.emit('mousemove',{clientX:60,clientY:45,shiftKey:true});f.sample();
 assert.equal(f.shell.shift,true);
 f.win.emit('keyup',{key:'Shift',shiftKey:false});f.sample();assert.equal(f.shell.shift,false);
 f.win.emit('keydown',{key:'Shift',shiftKey:true});f.sample();assert.equal(f.shell.shift,true);
 f.win.emit('blur');f.win.emit('focus');f.sample();assert.equal(f.shell.shift,false);
});

test('scrolling the playpen under a two-finger carry preserves the grip and updates the drop point',()=>{
 const f=fixture();f.touch('pointerdown',1,{clientX:60,clientY:65});f.touch('pointerdown',2);
 assert.deepEqual(f.sample(),[0,1,0]);assert.deepEqual([f.pointer.x,f.pointer.y],[100,90]);
 f.canvas.getBoundingClientRect=()=>({left:0,top:5,width:200,height:150});
 f.win.emit('scroll');
 assert.deepEqual([f.pointer.x,f.pointer.y,f.pointer.windowMoved],[120,120,false]);
 assert.deepEqual(f.sample(),[0,1,0]);assert.deepEqual([...f.captures],[1,2]);
 f.touch('pointerup',2);assert.deepEqual(f.sample(),[0,0,0]);
 assert.deepEqual([f.shell.x[0],f.shell.y[0]],[120,120]);
 f.touch('pointerup',1,{clientX:60,clientY:65});f.stage.width=800;f.win.emit('scroll');
 assert.deepEqual([f.pointer.x,f.pointer.y],[120,120],'a released touch does not move the hand');
});

test('a two-finger pickup after rotation uses the toy now under the stationary first finger',()=>{
 const f=fixture();
 f.touch('pointerdown',1,{clientX:60,clientY:65});f.sample();
 assert.deepEqual([f.shell.x[0],f.shell.y[0]],[100,90]);
 f.canvas.getBoundingClientRect=()=>({left:0,top:5,width:300,height:200});
 f.touch('pointerdown',2,{clientX:170,clientY:95});
 assert.deepEqual(f.sample(),[0,1,0]);assert.deepEqual([f.shell.x[0],f.shell.y[0]],[80,90]);
 assert.deepEqual([...f.captures],[1,2]);
});

test('a secondary lift uses the first finger after rotation even before the resize notification',()=>{
 const f=fixture();f.touch('pointerdown',1,{clientX:60,clientY:65});f.touch('pointerdown',2);f.sample();
 f.canvas.getBoundingClientRect=()=>({left:0,top:5,width:300,height:200});
 f.touch('pointerup',2,{clientX:170,clientY:95});
 assert.deepEqual(f.sample(),[0,0,0]);assert.deepEqual([f.shell.x[0],f.shell.y[0]],[80,90]);
 assert.deepEqual([...f.captures],[1]);
});

test('resizing a playpen keeps a swatted mouse hotspot at the same screen point until the mouse moves',()=>{
 const f=fixture(()=>{});f.win.emit('mousemove',{clientX:30,clientY:40});
 f.pointer.moveTo(12,20);assert.ok(f.displaced());
 f.canvas.getBoundingClientRect=()=>({left:0,top:0,width:400,height:300});
 f.displaced.sampleLayout();f.canvas.emit('mousedown',{clientX:30,clientY:40});f.sample();
 assert.deepEqual([f.shell.x[0],f.shell.y[0],f.shell.left[0],f.displaced()],[16,30,1,true]);
 f.win.emit('mousemove',{clientX:31,clientY:40});
 assert.deepEqual([f.pointer.x,f.pointer.y,f.displaced()],[31,40,false]);
});

test('a click after the playpen changes size uses the point under the stationary mouse',()=>{
 const f=fixture();f.win.emit('mousemove');f.stage.width=800;
 f.canvas.emit('mousedown');
 assert.deepEqual([f.pointer.x,f.pointer.y,f.pointer.left],[80,40,1]);
});

test('desktop window move resamples a stationary mouse in scaled stage coordinates',()=>{
 const f=fixture();Object.assign(f.win,{screenX:100,screenY:80});
 f.win.emit('mousemove',{clientX:70,clientY:60});f.displaced.sampleWindowMove();
 assert.deepEqual([f.pointer.x,f.pointer.y,f.pointer.windowMoved],[120,80,false]);
 f.win.screenX+=12;f.win.screenY-=4;f.displaced.sampleWindowMove();
 assert.deepEqual([f.pointer.x,f.pointer.y,f.pointer.windowMoved],[96,88,true]);
 f.pointer.windowMoved=false;f.displaced.sampleWindowMove();assert.equal(f.pointer.windowMoved,false);
 f.stage.width=800;f.win.emit('resize');f.win.emit('mousemove',{clientX:72,clientY:70});
 f.displaced.sampleWindowMove();assert.deepEqual([f.pointer.x,f.pointer.y,f.pointer.windowMoved],[248,100,false]);
 // An event already in the moved window's coordinate system must not be shifted twice.
 f.win.screenY+=3;f.win.emit('mousemove',{clientX:72,clientY:67});f.displaced.sampleWindowMove();
 assert.deepEqual([f.pointer.x,f.pointer.y,f.pointer.windowMoved],[248,94,true]);
 f.pointer.windowMoved=false;f.touch('pointerdown',1);f.win.screenX+=12;f.displaced.sampleWindowMove();
 assert.deepEqual([f.pointer.x,f.pointer.y,f.pointer.windowMoved],[80,40,false]);
});

test('the first contact controls the playpen until its mouse or touch drag ends',()=>{
 const f=fixture(()=>{}),at={clientX:65,clientY:55},elsewhere={clientX:12,clientY:26};
 f.touch('pointerdown',1,at);
 f.canvas.emit('mousedown',{...elsewhere,button:2});
 f.win.emit('mousemove',{...elsewhere,buttons:2});
 f.canvas.emit('mouseleave',elsewhere);
 f.win.emit('mouseup',elsewhere);
 assert.deepEqual(f.sample(),[1,0,0]);assert.deepEqual([f.pointer.x,f.pointer.y],[110,70]);
 f.touch('pointerup',1,at);assert.deepEqual(f.sample(),[0,0,0]);
 f.canvas.emit('mousedown',{...elsewhere,button:2});assert.deepEqual(f.sample(),[0,1,0]);
 f.touch('pointerdown',2,at);f.touch('pointerup',2,at);
 assert.deepEqual(f.sample(),[0,1,0]);assert.deepEqual([f.pointer.x,f.pointer.y],[4,12]);
 f.win.emit('mouseup',{...elsewhere,button:2});assert.deepEqual(f.sample(),[0,0,0]);

 // A press suspended by blur is no longer a confirmed mouse drag.
 f.canvas.emit('mousedown',{...elsewhere,button:2});f.win.emit('blur');f.win.emit('focus');
 f.touch('pointerdown',3,{...at,timeStamp:2400});assert.deepEqual(f.sample(),[1,0,0]);
 f.touch('pointerup',3,at);f.win.emit('mousemove',{...elsewhere,buttons:0});
 assert.deepEqual(f.sample(),[0,0,0]);
});

test('the displaced mouse hand retains its hit point through a click until physical motion, touch or exit',()=>{
 let clears=0;const f=fixture(()=>{clears++;});
 const swat=()=>{f.win.emit('mousemove');f.pointer.moveTo(12,19);assert.ok(f.displaced());};
 swat();f.canvas.emit('mousedown');f.sample();
 assert.deepEqual([f.shell.x[0],f.shell.y[0],f.shell.left[0]],[12,19,1]);
 f.win.emit('mouseup');assert.ok(f.displaced());
 for(const end of [()=>f.win.emit('mousemove'),()=>f.canvas.emit('mouseleave',{clientX:250}),()=>f.win.emit('pagehide'),()=>f.win.emit('blur')]){
  swat();const previous=clears;end();assert.equal(f.displaced(),false);assert.ok(clears>previous);
  f.win.emit('pageshow',{persisted:true});f.win.emit('focus');
 }
 f.win.emit('focus');swat();f.touch('pointerdown',1);f.pointer.moveTo(12,19);assert.equal(f.displaced(),false);
});

test('the virtual hand applies monochrome CUR planes at the hotspot and clips and restores the last stage image',()=>{
 class Pixels{constructor(data,width,height){Object.assign(this,{data,width,height});}}
 const puts=[],canvas={dataset:{},style:{cursor:'hand'},getBoundingClientRect:()=>({width:4,height:4}),
  getContext:()=>({putImageData:(...args)=>puts.push(args)})};
 const image=new Pixels(new Uint8ClampedArray(64).fill(33),4,4),bytes=new Uint8Array(326);
 bytes[6]=bytes[7]=32;bytes[36]=1;bytes[10]=1;
 // After clipping the first column, show white, invert the scene, keep it, and show black.
 bytes[70+31*4]=0x60;bytes[70+128+31*4]=0x30;
 const hand=page.createOddballzDisplacedHand(canvas,Pixels);hand.draw(image,bytes,{x:0,y:0},'hand');
 const [[tile,left,top]]=puts;
 assert.deepEqual([left,top,tile.width,tile.height,canvas.style.cursor,canvas.dataset.pointer],[0,0,4,4,'none','0,0']);
 assert.deepEqual([tile.data[0],tile.data[4],tile.data[8],tile.data[12]],[255,222,33,0]);
 hand.clear();assert.equal(canvas.style.cursor,'hand');assert.deepEqual(puts[1],[image,0,0,0,0,4,4]);
 hand.draw(image,bytes,{x:-80,y:0},'hand');hand.clear();assert.equal(puts.length,2);
});

test('the 2x playpen preserves single CSS pixel hand strokes against the enlarged stage and reuses its clipped overlay',()=>{
 class Pixels{constructor(data,width,height){Object.assign(this,{data,width,height});}}
 const puts=[],overlay={style:{},setAttribute(){},getContext:()=>({putImageData:(...args)=>puts.push(args)})};
 let added=0;
 const canvas={dataset:{},style:{left:'3.5px',top:'4px',cursor:'hand'},getBoundingClientRect:()=>({width:8,height:8}),
  ownerDocument:{createElement:()=>overlay},after(node){assert.equal(node,overlay);added++;}};
 const image=new Pixels(new Uint8ClampedArray(64),4,4),bytes=new Uint8Array(326);
 for(let i=0;i<16;i++)image.data.fill(20+i,i*4,i*4+3);
 bytes[6]=bytes[7]=32;bytes[36]=1;bytes[10]=1;
 bytes[70+31*4]=0x40;bytes[70+128+31*4]=0xff;
 const hand=page.createOddballzDisplacedHand(canvas,Pixels);hand.draw(image,bytes,{x:1,y:0},'hand');
 const tile=puts[0][0];
 assert.deepEqual([tile.width,tile.height,overlay.style.left,overlay.style.top,overlay.style.pointerEvents],[7,8,'4.5px','4px','none']);
 assert.deepEqual([tile.data[0],tile.data[4],tile.data[8]],[20,234,21]);
 hand.draw(image,bytes,{x:1,y:0},'hand');assert.equal(puts[1][0],tile);assert.equal(added,1);
 hand.draw(image,bytes,{x:3,y:3},'hand');assert.deepEqual([overlay.width,overlay.height],[3,2]);
 hand.clear();assert.equal(overlay.hidden,true);assert.equal(canvas.style.cursor,'hand');
});

test('a short single-finger tap gets one native press and release between display frames',()=>{
 const f=fixture();f.touch('pointerdown',1);f.touch('pointerup',1,{timeStamp:1010});
 assert.deepEqual(f.sample(),[1,0,0]);assert.deepEqual(f.sample(),[0,0,0]);assert.deepEqual(f.sample(),[0,0,0]);
});

test('a new touch before the next tick supersedes an undelivered tap at its own location',()=>{
 for(const [nextX,expected] of [[33,[0,0,1]],[110,[1,0,0]]]){
  const f=fixture();
  f.touch('pointerdown',1);f.touch('pointerup',1,{timeStamp:1008});
  f.touch('pointerdown',2,{timeStamp:1012,clientX:nextX});f.touch('pointerup',2,{timeStamp:1020,clientX:nextX});
  assert.deepEqual(f.sample(),expected);assert.equal(f.shell.x[0],(nextX-10)*2);
  assert.deepEqual(f.sample(),[0,0,0]);
 }
});

test('a dialog taking the keyboard cancels a completed short tap before it can act on the playpen',()=>{
 const dialog=target(),f=fixture(undefined,dialog);
 f.touch('pointerdown',1);f.touch('pointerup',1,{timeStamp:1010});
 dialog.open=true;dialog.emit('focusin');dialog.open=false;
 assert.deepEqual(f.sample(),[0,0,0]);
});

test('a cancelled, dragged or interrupted quick tap cannot press the playpen later',()=>{
 for(const cause of ['cancel','drag','blur','mouse','pagehide']){
  const f=fixture();f.touch('pointerdown',1);
  if(cause==='cancel')f.touch('pointercancel',1);
  else if(cause==='drag')f.touch('pointerup',1,{clientX:80,timeStamp:1010});
  else{
   f.touch('pointerup',1,{timeStamp:1010});
   if(cause==='mouse')f.win.emit('mousemove',{clientX:130});
   else{f.win.emit(cause);f.win.emit('focus');}
  }
  assert.deepEqual(f.sample(),[0,0,0],cause);
 }
});

test('page touch cancellation preserves the last position and starts a fresh tap',()=>{
 const f=fixture();f.touch('pointerdown',1);assert.deepEqual(f.sample(),[1,0,0]);
 f.touch('pointercancel',1,{clientX:0,clientY:0});assert.deepEqual(f.sample(),[0,0,0]);assert.deepEqual([f.pointer.x,f.pointer.y],[40,40]);assert.equal(f.canvas.dataset.pointer,'40,40');
 f.touch('pointerdown',2,{timeStamp:1200});assert.deepEqual(f.sample(),[1,0,0],'a cancelled contact is not the first tap of a double click');
});

test('a hardware mouse taking over a sampled touch drag releases it at the finger lift',()=>{
 for(const press of [false,true]){
  const f=fixture();
  f.touch('pointerdown',1);assert.deepEqual(f.sample(),[1,0,0]);
  f.touch('pointermove',1,{clientX:50,clientY:60});f.sample();
  f.touch('pointerup',1,{clientX:55,clientY:65,timeStamp:1100});
  const event={clientX:140,clientY:90,buttons:press?1:0};
  if(press)f.canvas.emit('mousedown',event);else f.win.emit('mousemove',event);
  assert.deepEqual(f.sample(),[0,0,0],'the completed touch releases on its own update');
  assert.deepEqual([f.shell.x[0],f.shell.y[0]],[90,90]);
  assert.deepEqual(f.sample(),[Number(press),0,0]);
  assert.deepEqual([f.shell.x[0],f.shell.y[0]],[260,140]);
 }
});

test('a replacement finger arriving before the next tick cannot inherit a cancelled playpen drag',()=>{
 for(const interruption of ['pointercancel','lostpointercapture','blur']){
  const f=fixture();
  f.touch('pointerdown',1);f.sample();f.world.held=1;
  f.touch('pointermove',1,{clientX:55,clientY:65});f.sample();
  if(interruption==='blur'){f.win.emit('blur');f.win.emit('focus');}
  else f.touch(interruption,1,{clientX:0,clientY:0});
  f.touch('pointerdown',2,{clientX:140,clientY:90,timeStamp:1100});
  assert.deepEqual(f.sample(),[0,0,0],interruption);
  assert.deepEqual([f.shell.x[0],f.shell.y[0]],[90,90]);
  assert.deepEqual(f.sample(),[1,0,0]);
  assert.deepEqual([f.shell.x[0],f.shell.y[0]],[260,140]);
 }
});

test('a two-finger right press cancels a pending double tap and starts a fresh tap pair on release',()=>{
 for(const priorTap of [false,true]){
  const f=fixture();
  if(priorTap){f.touch('pointerdown',1,{timeStamp:900});f.touch('pointerup',1,{timeStamp:950});}
  f.touch('pointerdown',2,{timeStamp:1000});
  f.touch('pointerdown',3,{timeStamp:1050});
  assert.deepEqual(f.sample(),[0,1,0]);
  f.touch('pointerup',3,{timeStamp:1100});f.touch('pointerup',2,{timeStamp:1110});
  f.touch('pointerdown',4,{timeStamp:1200});assert.deepEqual(f.sample(),[1,0,0]);
 }
});

test('a loose egg uses only anchor movement before the secondary finger lifts for its right-hand throw',()=>{
 for(const displacement of [0,12])for(const liftedAt of [1050,1600]){
  const f=fixture(),egg=createOddballzSprite(14);
  egg.rect={left:30,top:30,right:60,bottom:60};
  Object.assign(f.world,{shell:f.shell,held:0,shelf:{field7f73:0}});
  const tick=()=>{f.sample();pointOddballzEgg(egg,f.world);};
  f.touch('pointerdown',1);f.touch('pointerdown',2,{clientX:130});tick();
  assert.equal(egg.held,1);
  f.touch('pointermove',1,{clientX:30+displacement});
  f.touch('pointerup',2,{clientX:130,timeStamp:liftedAt});
  f.touch('pointermove',1,{clientX:150,timeStamp:liftedAt+10});tick();
  assert.equal(egg.held,0);assert.equal(egg.speed,displacement*2);
  assert.equal(f.shell.x[0],40+displacement*2);
  tick();assert.equal(f.shell.right[0],0,'an already sampled pickup cannot become a second right tap');
  assert.equal(f.shell.x[0],280,'the remaining finger controls the hand on the following update');
 }
});

for(const cancel of [false,true])test('a replacement secondary tap '+(cancel?'cancelled':'completed')+' before a carried egg release is sampled',()=>{
 const f=fixture();
 f.touch('pointerdown',1);f.touch('pointerdown',2,{clientX:80});f.sample();
 assert.equal(f.shell.right[0],1);f.world.held=1;
 f.touch('pointerup',2,{clientX:80,timeStamp:1100});
 f.touch('pointermove',1,{clientX:90,timeStamp:1104});
 f.touch('pointerdown',3,{clientX:160,timeStamp:1108});
 f.touch(cancel?'pointercancel':'pointerup',3,{clientX:160,timeStamp:1112});
 f.sample();assert.deepEqual([f.shell.right[0],f.shell.x[0]],[0,40],'first release stays at A');
 f.world.held=0;
 f.sample();assert.deepEqual([f.shell.right[0],f.shell.x[0]],[Number(!cancel),160],'only a completed fresh tap presses B');
 f.sample();assert.deepEqual([f.shell.right[0],f.shell.x[0]],[0,160]);
});

test('a quick secondary touch tap reaches the anchored target between game ticks',()=>{
 for(const hadLeftClaim of [false,true])for(const liftAnchor of [false,true]){
  const f=fixture();
  f.touch('pointerdown',1,{clientX:50});
  if(hadLeftClaim){f.sample();f.world.held=1;}
  f.touch('pointerdown',2,{clientX:130,timeStamp:1010});
  f.touch('pointerup',2,{clientX:130,timeStamp:1020});
  if(liftAnchor)f.touch('pointerup',1,{clientX:50,timeStamp:1021});
  else f.touch('pointermove',1,{clientX:100,timeStamp:1021});
  if(hadLeftClaim){assert.deepEqual(f.sample(),[0,0,0]);assert.equal(f.shell.x[0],80);f.world.held=0;}
  assert.deepEqual(f.sample(),[0,1,0],'one right press survives the gap between updates');
  assert.equal(f.shell.x[0],80,'the target is the primary finger position at the tap');
  assert.deepEqual(f.sample(),[0,0,0]);
  assert.equal(f.shell.x[0],liftAnchor?80:180);
 }
});

test('a quick two-finger tap reaches its anchored target when the first finger lifts first',()=>{
 for(const leftClaim of [false,true]){
  const f=fixture();
  f.touch('pointerdown',1,{clientX:50});
  if(leftClaim){f.sample();f.world.held=1;}
  f.touch('pointerdown',2,{clientX:130,timeStamp:1010});
  f.touch('pointerup',1,{clientX:51,timeStamp:1020});
  f.touch('pointerup',2,{clientX:130,timeStamp:1021});
  if(leftClaim){assert.deepEqual(f.sample(),[0,0,0]);f.world.held=0;}
  assert.deepEqual(f.sample(),[0,1,0]);assert.equal(f.shell.x[0],82);
  assert.deepEqual(f.sample(),[0,0,0]);assert.equal(f.captures.size,0);
 }
});

test('an unconsumed secondary tap is cleared on focus loss, cancellation or a new primary press',()=>{
 for(const interrupt of ['blur','modal','cancel','new press']){
  const modal=target(),f=fixture(undefined,modal);
  f.touch('pointerdown',1);f.touch('pointerdown',2);f.touch('pointerup',2);
  if(interrupt==='blur'){f.win.emit('blur');f.win.emit('focus');}
  if(interrupt==='modal'){modal.emit('focusin');}
  if(interrupt==='cancel')f.touch('pointercancel',1);
  if(interrupt==='new press'){f.touch('pointerup',1);f.touch('pointerdown',3,{clientX:100});}
  assert.equal(f.sample()[1],0,interrupt);
 }
});

test('two nearby secondary taps double-click the anchored target with the right button',()=>{
 const f=fixture();
 f.touch('pointerdown',1,{clientX:50,timeStamp:1000});
 f.touch('pointerdown',2,{clientX:130,timeStamp:1010});assert.deepEqual(f.sample(),[0,1,0]);
 f.touch('pointerup',2,{clientX:130,timeStamp:1040});f.sample();
 f.touch('pointerdown',3,{clientX:126,timeStamp:1160});
 f.touch('pointerup',3,{clientX:126,timeStamp:1190});
 assert.deepEqual(f.sample(),[0,0,0]);assert.equal(f.shell.rightDouble[0],1);
 assert.equal(f.shell.x[0],80);f.sample();assert.equal(f.shell.rightDouble[0],0);
 f.touch('pointerdown',4,{clientX:125,timeStamp:1290});assert.deepEqual(f.sample(),[0,1,0]);
});

test('a completed Toy Options double tap keeps its target when the anchor moves before the next update',()=>{
 const f=fixture();
 f.touch('pointerdown',1,{clientX:50});
 f.touch('pointerdown',2,{clientX:130,timeStamp:1010});f.sample();
 f.touch('pointerup',2,{clientX:130,timeStamp:1040});f.sample();
 f.touch('pointerdown',3,{clientX:128,timeStamp:1150});
 f.touch('pointerup',3,{clientX:128,timeStamp:1160});
 f.touch('pointermove',1,{clientX:90,timeStamp:1165});
 f.sample();assert.deepEqual([f.shell.rightDouble[0],f.shell.x[0]],[1,80]);
 f.sample();assert.deepEqual([f.shell.rightDouble[0],f.shell.x[0]],[0,160]);
});

test('an interrupted or moved secondary tap cannot open options on another target',()=>{
 for(const reason of ['drag primary','drag second','different location','timeout','third contact','cancel']){
  const f=fixture();f.touch('pointerdown',1);
  f.touch('pointerdown',2,{clientX:130,timeStamp:1010});
  if(reason==='drag primary')f.touch('pointermove',1,{clientX:60});
  if(reason==='drag second')f.touch('pointermove',2,{clientX:180});
  if(reason==='third contact'){f.touch('pointerdown',9);f.touch('pointerup',9);}
  f.touch(reason==='cancel'?'pointercancel':'pointerup',2,{clientX:130,timeStamp:1040});
  f.touch('pointerdown',3,{clientX:reason==='different location'?180:130,timeStamp:reason==='timeout'?1600:1120});
  assert.deepEqual(f.sample(),[0,1,0],reason);assert.equal(f.shell.rightDouble[0],0,reason);
 }
});

test('a resting third finger cannot keep a carried creature in the hand after the second finger releases',()=>{
 for(const ending of ['pointerup','pointercancel']){
  const f=fixture();
  f.touch('pointerdown',1);
  f.touch('pointerdown',2);
  assert.deepEqual(f.sample(),[0,1,0]);
  f.touch('pointerdown',3);
  f.touch('pointermove',1,{clientX:65,clientY:60});
  const drop=[f.pointer.x,f.pointer.y];
  f.touch(ending,2);
  assert.deepEqual(f.sample(),[0,0,0],ending);
  f.touch('pointermove',3,{clientX:140,clientY:100});
  assert.deepEqual([f.pointer.x,f.pointer.y],drop);
  f.touch('pointerup',3);
  f.touch('pointerup',1);
  assert.equal(f.captures.size,0);
 }
});

test('two fingers release a sampled left claim before right pickup, and cancellation drops that pending press',()=>{
 for(const cancel of [false,true]){
  const f=fixture();f.touch('pointerdown',1);assert.deepEqual(f.sample(),[1,0,0]);
  f.world.held=1;f.touch('pointerdown',2);assert.deepEqual(f.sample(),[0,0,0]);
  f.world.held=0;if(cancel)f.touch('pointercancel',2);
  assert.deepEqual(f.sample(),[0,cancel?0:1,0]);
 }
});
test('page touch lost capture clears its held gesture without using capture-event coordinates',()=>{
 const f=fixture();f.touch('pointerdown',1);f.touch('pointerdown',2,{clientX:150,clientY:100});assert.deepEqual(f.sample(),[0,1,0]);
 f.captures.delete(1);f.touch('lostpointercapture',1,{clientX:0,clientY:0});assert.deepEqual(f.sample(),[0,0,0]);assert.deepEqual([f.pointer.x,f.pointer.y],[40,40]);
 assert.deepEqual(f.released,[2]);assert.equal(f.captures.size,0);f.touch('pointermove',2,{clientX:180,clientY:140});assert.deepEqual([f.pointer.x,f.pointer.y],[40,40]);
 f.touch('pointerdown',3,{timeStamp:1200});assert.deepEqual(f.sample(),[1,0,0]);
});

test('page touch secondary cancellation leaves the primary contact tracked and clears right only',()=>{
 const f=fixture();f.touch('pointerdown',1);f.touch('pointerdown',2);assert.deepEqual(f.sample(),[0,1,0]);
 f.touch('pointercancel',2,{clientX:0,clientY:0});assert.deepEqual(f.sample(),[0,0,0]);assert.ok(f.captures.has(1));assert.ok(!f.captures.has(2));
 f.touch('pointermove',1,{clientX:50,clientY:60});assert.deepEqual([f.pointer.x,f.pointer.y],[80,80]);
 f.touch('pointerup',1,{clientX:60,clientY:70});assert.deepEqual([f.pointer.x,f.pointer.y],[100,100]);assert.equal(f.captures.size,0);
});

test('returning to the playpen after a mouse release outside the page cannot repeat a grab or whistle',()=>{
 for(const leave of ['blur','pagehide'])for(const button of [0,2]){
  const f=fixture();
  f.canvas.emit('mousedown',{button,shiftKey:true});
  assert.equal(f.sample()[button===0?0:1],1);
  f.canvas.emit('mousedown',{button,detail:2,shiftKey:true});
  f.win.emit(leave,{persisted:true});
  f.doc.hasFocus=()=>true;
  if(leave==='blur'){f.win.emit('focus');f.win.emit('mousemove',{buttons:0});}
  else f.win.emit('pageshow',{persisted:true});
  assert.deepEqual(f.sample(),[0,0,0]);
  assert.equal(f.shell.rightDouble[0],0);assert.equal(f.shell.shift,false);
  f.canvas.emit('mousedown',{button});
  assert.equal(f.sample()[button===0?0:1],1,'a new physical press is accepted');
 }
});

test('canceling a hardware mouse releases its stage grip before another move or focus change',()=>{
 const f=fixture();
 f.canvas.emit('mousedown',{button:0,buttons:1});f.canvas.emit('mousedown',{button:2,buttons:3});
 assert.deepEqual(f.sample(),[1,1,0]);
 f.win.emit('pointercancel',{pointerType:'touch'});
 assert.deepEqual(f.sample(),[1,1,0]);
 const point=[f.pointer.x,f.pointer.y];
 f.win.emit('pointercancel',{pointerType:'mouse',clientX:0,clientY:0});
 assert.deepEqual(f.sample(),[0,0,0]);
 assert.deepEqual([f.pointer.x,f.pointer.y],point);
 f.win.emit('mousemove',{buttons:0});f.canvas.emit('mousedown',{button:2,buttons:2});
 assert.deepEqual(f.sample(),[0,1,0]);
});

test('canceling the pen that owns the stage grip releases the native button at its last playpen point',()=>{
 const f=fixture();
 for(const button of [0,2]){
  const buttons=button===0?1:2,held=button===0?[1,0,0]:[0,1,0];
  f.canvas.emit('pointerdown',{pointerType:'pen',isPrimary:true,pointerId:7,button,buttons});
  f.canvas.emit('mousedown',{button,buttons});
  assert.deepEqual(f.sample(),held);
  const point=[f.pointer.x,f.pointer.y];
  f.win.emit('pointercancel',{pointerType:'mouse',pointerId:1});
  assert.deepEqual(f.sample(),held);
  f.win.emit('pointercancel',{pointerType:'pen',pointerId:8});
  assert.deepEqual(f.sample(),held);
  f.win.emit('pointercancel',{pointerType:'pen',pointerId:7,clientX:0,clientY:0});
  assert.deepEqual(f.sample(),[0,0,0]);
  assert.deepEqual([f.pointer.x,f.pointer.y],point);
 }
 f.canvas.emit('pointerdown',{pointerType:'mouse',pointerId:1});
 f.canvas.emit('mousedown',{button:0,buttons:1});
 f.win.emit('pointercancel',{pointerType:'pen',pointerId:7});
 assert.deepEqual(f.sample(),[1,0,0]);
});

test('returning with only one mouse button held releases the other without starting a new grip',()=>{
 const f=fixture();f.canvas.emit('mousedown');f.canvas.emit('mousedown',{button:2});
 f.win.emit('blur');f.win.emit('focus');f.win.emit('mousemove',{buttons:2});
 assert.deepEqual(f.sample(),[0,1,0]);
 f.win.emit('mousemove',{buttons:3});assert.deepEqual(f.sample(),[0,1,0]);
 f.win.emit('mouseup',{button:2});assert.deepEqual(f.sample(),[0,0,0]);
});

test('keyboard refocus waits for physical evidence of each captured mouse button',()=>{
 for(const hide of [false,true]){
  const f=fixture();f.canvas.emit('mousedown');f.canvas.emit('mousedown',{button:2});f.sample();
  if(hide){f.doc.visibilityState='hidden';f.doc.emit('visibilitychange');}
  else f.win.emit('blur');
  assert.deepEqual(f.sample(),[0,0,0]);
  if(hide){f.doc.visibilityState='visible';f.doc.emit('visibilitychange');}
  else f.win.emit('focus');
  assert.deepEqual(f.sample(),[0,0,0]);
  f.win.emit('mousemove',{buttons:1});assert.deepEqual(f.sample(),[1,0,0]);
  f.win.emit('mousemove',{buttons:3});assert.deepEqual(f.sample(),[1,0,0]);
 }
});

test('a new physical press or opening Egg Info retires an unconfirmed pre-blur mouse grip',()=>{
 for(const viaDialog of [true,false]){
  const dialog=Object.assign(target(),{open:false}),f=fixture(null,dialog);
  f.canvas.emit('mousedown',{button:2,buttons:2});f.sample();f.win.emit('blur');f.win.emit('focus');
  if(viaDialog){
   dialog.open=true;dialog.emit('focusin');f.win.emit('mousemove',{buttons:2});dialog.open=false;
   f.win.emit('mousemove',{buttons:2});assert.deepEqual(f.sample(),[0,0,0]);
  }
  f.canvas.emit('mousedown',{button:0,buttons:1});
  f.win.emit('mousemove',{buttons:3});assert.deepEqual(f.sample(),[1,0,0]);
 }
});

test('hiding the playpen clears its touch claim and unsampled tap even without a window blur',()=>{
 for(const completed of [false,true]){
  const f=fixture();f.doc.hasFocus=()=>true;
  f.touch('pointerdown',1);if(completed)f.touch('pointerup',1);
  f.doc.visibilityState='hidden';f.doc.emit('visibilitychange');
  assert.equal(f.captures.size,0);assert.deepEqual(f.sample(),[0,0,0]);
  f.win.emit('focus');assert.equal(f.pointer.active,false);
  f.doc.visibilityState='visible';f.doc.emit('visibilitychange');
  assert.equal(f.pointer.active,true);assert.deepEqual(f.sample(),[0,0,0]);
  f.touch('pointerdown',2,{timeStamp:1100});assert.deepEqual(f.sample(),[1,0,0]);
 }
});

test('page touch blur clears owned captures and pending double taps before focus returns',()=>{
 const f=fixture();f.touch('pointerdown',1);f.touch('pointerup',1);f.touch('pointerdown',2,{timeStamp:1200});assert.equal(f.pointer.leftDouble,1);
 f.win.emit('blur');f.win.emit('focus');assert.deepEqual(f.sample(),[0,0,0]);assert.equal(f.captures.size,0);
 f.touch('pointerdown',3,{timeStamp:1300});assert.deepEqual(f.sample(),[1,0,0]);f.touch('pointerdown',4);assert.deepEqual(f.sample(),[0,1,0]);
 f.win.emit('blur');assert.equal(f.pointer.active,false);assert.equal(f.captures.size,0);f.win.emit('focus');assert.deepEqual(f.sample(),[0,0,0]);
 f.touch('pointerdown',5,{timeStamp:1400});assert.deepEqual(f.sample(),[1,0,0]);
});

test('restoring the cached playpen releases the two-finger claim and accepts the next primary touch',()=>{
 const f=fixture();
 f.touch('pointerdown',1);assert.deepEqual(f.sample(),[1,0,0]);
 f.world.held=1;f.touch('pointerdown',2);assert.ok(f.pointer.releaseBeforeTouchRight);
 f.win.emit('pagehide',{persisted:true});
 assert.deepEqual(f.released,[1,2]);assert.equal(f.pointer.releaseBeforeTouchRight,false);
 f.doc.hasFocus=()=>true;f.win.emit('pageshow',{persisted:true});
 assert.deepEqual(f.sample(),[0,0,0]);
 f.touch('pointerdown',3,{timeStamp:1100});assert.deepEqual(f.sample(),[1,0,0]);
 f.touch('pointerup',3);f.touch('pointerdown',4,{timeStamp:1200});f.touch('pointerup',4);
 assert.equal(f.pointer.leftDouble,1,'the completed double tap has not yet been sampled');
 f.win.emit('pagehide',{persisted:true});f.win.emit('blur');f.win.emit('pageshow',{persisted:true});
 assert.equal(f.pointer.active,true);assert.deepEqual(f.sample(),[0,0,0]);
});

// The dialogs as windows over a running game, which none of them stops: none is
// modal, so what a modal dialog had from the browser is the page's own.
test('the dialog manager puts the dialog opened or pressed last on top, sends Escape as a cancel request and closes nothing at a press outside',()=>{
 const observers=[];
 class MutationObserver{constructor(report){this.report=report;this.watched=[];observers.push(this);}observe(node,options){assert.deepEqual(options.attributeFilter,['open','data-help-open']);this.watched.push(node);}}
 class Event{constructor(type,init={}){this.type=type;this.cancelable=Boolean(init.cancelable);}}
 const dialog=name=>{
  const node=target(),style=new Map();
  return Object.assign(node,{name,open:false,closes:0,layer:()=>style.get('--odd-layer'),
   style:{setProperty:(key,value)=>style.set(key,value),removeProperty:key=>style.delete(key)},
   show(){node.open=true;observers[0].report([{target:node}]);},
   close(){node.open=false;node.closes++;observers[0].report([{target:node}]);},
   dispatchEvent(event){assert.equal(event.type,'cancel');assert.equal(event.cancelable,true);return !node.emit('cancel').prevented;}});
 };
 const general=dialog('general'),help=dialog('help'),name=dialog('name'),all=[general,help,name],bar={children:[]};
 const doc=Object.assign(target(),{defaultView:{MutationObserver,Event},querySelectorAll:selector=>{assert.equal(selector,'dialog');return all;},getElementById:id=>id==='oddballz-menubar'?bar:null});
 assert.equal(page.manageOddballzDialogs({defaultView:{}}),null,'a page double without observers is left alone');
 const manager=page.manageOddballzDialogs(doc);
 assert.deepEqual(observers[0].watched,all);assert.deepEqual(manager.order(),[]);
 general.show();help.show();name.show();
 assert.deepEqual(all.map(node=>node.layer()),['2','3','4'],'under the drop-downs of the menu bar, which are at 10');
 general.emit('pointerdown');
 assert.deepEqual(manager.order().map(node=>node.name),['help','name','general']);assert.deepEqual(all.map(node=>node.layer()),['4','2','3']);
 // A press on the playpen or anywhere outside a dialog closes none of them and changes no order.
 doc.emit('pointerdown');doc.emit('click');
 assert.deepEqual(all.map(node=>[node.open,node.closes]),[[true,0],[true,0],[true,0]]);
 // Escape typed in a dialog is that dialog's, wherever it stands in the order; one without a cancel listener closes.
 const typedIn=node=>({key:'Escape',target:{closest:selector=>{assert.equal(selector,'dialog[open]');return node;}}});
 assert.equal(doc.emit('keydown',typedIn(help)).prevented,true);
 assert.deepEqual([help.open,help.closes,help.layer()],[false,1,undefined]);assert.deepEqual([general.layer(),name.layer()],['3','2']);
 // Escape typed on the stage goes to the top dialog. Its own cancel listener answers: here it refuses (it is saving).
 let asked=0;general.addEventListener('cancel',event=>{asked++;event.preventDefault();});
 assert.equal(doc.emit('keydown',typedIn(null)).prevented,true);assert.deepEqual([asked,general.open,name.open],[1,true,true]);
 // Not a key of the manager: one a dialog handled itself, a held key, another key, or Escape of an open menu.
 for(const values of [{defaultPrevented:true},{repeat:true},{key:'Enter'},{isComposing:true}])doc.emit('keydown',{...typedIn(name),...values});
 bar.children=[{getAttribute:()=>'menu'}];doc.emit('keydown',typedIn(name));bar.children=[];
 assert.deepEqual([asked,name.open,name.closes],[1,true,0]);
 doc.emit('keydown',typedIn(name));assert.deepEqual([name.open,name.closes],[false,1]);
 assert.deepEqual(manager.order(),[general]);
 // The Help's layer (help.js) is no dialog: it joins once it exists (watch), it is open while its data-help-open is
 // "true", and Escape typed on the stage asks it to cancel, which its own listener answers by closing the help.
 const viewer=Object.assign(dialog('viewer'),{dataset:{helpOpen:'true'}});delete viewer.open;
 manager.watch(viewer);assert.deepEqual([manager.order().map(node=>node.name),viewer.layer()],[['general','viewer'],'3']);
 viewer.addEventListener('cancel',event=>{event.preventDefault();viewer.dataset.helpOpen='false';observers[0].report([{target:viewer}]);});
 assert.equal(doc.emit('keydown',typedIn(null)).prevented,true);
 assert.deepEqual([viewer.closes,viewer.layer(),manager.order()],[0,undefined,[general]]);
 // More dialogs than layers: the top one is still under the drop-downs and above all the others.
 const many=Array.from({length:11},(_,i)=>dialog('extra'+i));all.push(...many);
 for(const node of many){observers[0].report([{target:Object.assign(node,{open:true})}]);}
 assert.deepEqual(manager.order().map(node=>node.layer()),['2','2','2','2','2','3','4','5','6','7','8','9']);
});

test('the background ticker gives turns from a worker while started, falls back to the page timer and leaves nothing running when stopped',()=>{
 const made=[],timers=new Map();let turns=0,serial=0;
 class Worker{constructor(url){this.url=String(url);made.push(this);}postMessage(period){this.period=period;}terminate(){this.ended=true;}}
 const win={setInterval(fn,ms){timers.set(++serial,[fn,ms]);return serial;},clearInterval(id){timers.delete(id);}};
 let period=30;
 const ticker=page.createOddballzBackgroundTicker(win,()=>turns++,{Worker,period:()=>period});
 assert.equal(made.length,0);assert.equal(ticker.running,false);
 ticker.start();ticker.start();
 assert.equal(made.length,1);assert.match(made[0].url,/\/web\/oddballz\/background-ticker-worker\.js$/);
 assert.equal(made[0].period,30,'one turn every update period');assert.equal(timers.size,0);
 made[0].onmessage({data:0});made[0].onmessage({data:0});assert.equal(turns,2);
 ticker.stop();assert.equal(made[0].ended,true);assert.equal(ticker.running,false);
 made[0].onmessage({data:0});assert.equal(turns,2,'a late message of an ended worker is no turn');
 // A worker the browser refuses: the page's own timer, at the same period.
 ticker.start();made[1].onerror({});
 assert.equal(made[1].ended,true);assert.deepEqual([...timers.values()].map(([,ms])=>ms),[30]);
 // The period is the game speed's when the ticker starts (General Options > Game Speed).
 ticker.stop();period=55;ticker.start();assert.equal(made[2].period,55);made[2].onerror({});
 assert.deepEqual([...timers.values()].map(([,ms])=>ms),[55]);
 [...timers.values()][0][0]();assert.equal(turns,3);
 ticker.stop();assert.equal(timers.size,0);
 // No workers at all, and a constructor that throws.
 for(const Refused of [null,class{constructor(){throw Error('refused');}}]){
  const own=page.createOddballzBackgroundTicker(win,()=>turns++,{Worker:Refused,period:()=>period});
  own.start();assert.equal(timers.size,1);own.stop();assert.equal(timers.size,0);
 }
 // The worker itself: one empty message a period until the page ends it; it runs nothing of the game.
 const source=readFileSync(new URL('../../web/oddballz/background-ticker-worker.js',import.meta.url),'utf8');
 assert.doesNotMatch(source,/^\s*import\b/m);
 const posted=[],intervals=[],self={postMessage:value=>posted.push(value)};
 new Function('self','setInterval','clearInterval',source)(self,(fn,ms)=>{intervals.push([fn,ms]);return intervals.length;},id=>{intervals[id-1]=null;});
 self.onmessage({data:30});assert.equal(intervals[0][1],30);intervals[0][0]();intervals[0][0]();assert.deepEqual(posted,[0,0]);
 self.onmessage({data:0});assert.deepEqual(intervals,[null]);
});

test('while the page is hidden every profile write is immediate and the checkpoint is repeated only when asked',async()=>{
 const win=target(),doc=Object.assign(target(),{visibilityState:'visible'}),writes=[],checkpoints=[];
 const storage={close(){},readCreatureProfiles:async()=>({integers:new Map(),toyOptions:new Map()}),
  writeCreatureProfile:async(delta,options)=>{writes.push(['creature',options.immediate]);},
  writeToyOptions:async(changes,guard,options)=>{writes.push(['options',options.immediate]);}};
 const scene={};
 const release=await page.bindOddballzCreatureProfiles(scene,{win,doc,openStorage:async()=>storage,
  onFailure:(key,error)=>assert.fail(error??key),checkpoint:options=>checkpoints.push(options)});
 const write=async()=>{await scene.writeCreatureProfile({tray:1,slot:0,values:[[20,1]]});await scene.writeToyOptions(new Map([[47,1]]));};
 await write();release.checkpointHidden();assert.deepEqual(checkpoints,[],'a shown page has no hidden checkpoint');
 doc.visibilityState='hidden';doc.emit('visibilitychange');
 assert.deepEqual(checkpoints,[{continuing:true}],'the leave-time checkpoint');
 // The game runs on in the hidden page, which may be discarded without another event.
 await write();assert.equal(checkpoints.length,1,'no write of its own at an update');
 release.checkpointHidden();assert.deepEqual(checkpoints,[{continuing:true},{continuing:true}]);
 doc.visibilityState='visible';doc.emit('visibilitychange');await write();
 release.checkpointHidden();assert.equal(checkpoints.length,2);
 assert.deepEqual(writes,[['creature',false],['options',false],['creature',true],['options',true],['creature',false],['options',false]]);
 release();
});

test('the game timer remaps a held pointer after a position-only canvas reflow without a second press',()=>{
 for(const contact of ['mouse','touch']){
  const f=fixture(),egg=createOddballzSprite(14);
  egg.rect={left:110,top:70,right:130,bottom:90};
  Object.assign(f.world,{shell:f.shell,held:0,shelf:{field7f73:0}});
  if(contact==='mouse'){
   Object.assign(f.win,{screenX:40,screenY:30});
   f.canvas.emit('mousedown',{button:0,buttons:1,clientX:70,clientY:60});
  }else f.touch('pointerdown',1,{clientX:70,clientY:60});
  assert.deepEqual(f.sample(),[1,0,0]);
  pointOddballzEgg(egg,f.world);assert.equal(egg.held,1);
  assert.deepEqual([f.shell.x[0],f.shell.y[0]],[120,80]);
  f.canvas.getBoundingClientRect=()=>({left:25,top:12,width:200,height:150});
  f.displaced.sampleWindowMove();f.sample();
  assert.deepEqual([...f.shell.left.slice(0,2)],[1,1]);
  assert.deepEqual([f.shell.x[0],f.shell.y[0],f.pointer.windowMoved],[90,96,false]);
  assert.deepEqual([f.shell.x[1],f.shell.y[1]],[120,80]);
  pointOddballzEgg(egg,f.world);assert.equal(egg.held,1);
  const release={clientX:70,clientY:60,buttons:0};
  if(contact==='mouse')f.win.emit('mouseup',release);else f.touch('pointerup',1,release);
  f.sample();pointOddballzEgg(egg,f.world);
  assert.deepEqual([f.shell.x[0],f.shell.y[0],egg.held,f.world.held,egg.speed],[90,96,0,0,0]);
 }
});

test('hardware hover between updates preserves a completed loose egg tap and its actual release point',()=>{
 const f=fixture(),egg=createOddballzSprite(14);
 egg.rect={left:30,top:30,right:60,bottom:60};
 Object.assign(f.world,{egg,shell:f.shell,held:0,shelf:{field7f73:0}});
 const tick=()=>{f.sample();pointOddballzEgg(egg,f.world);};
 f.touch('pointerdown',1,{clientX:30,clientY:40,timeStamp:1000});
 f.touch('pointerup',1,{clientX:32,clientY:40,timeStamp:1030});
 for(const x of [95,100])f.win.emit('mousemove',{clientX:x,clientY:70,buttons:0});
 tick();
 assert.deepEqual([f.shell.left[0],f.shell.x[0],egg.held],[1,40,1]);
 tick();
 assert.deepEqual([f.shell.left[0],f.shell.x[0],egg.held,egg.speed],[0,44,0,4]);
 tick();assert.deepEqual([f.shell.x[0],f.shell.y[0]],[180,100]);
});
