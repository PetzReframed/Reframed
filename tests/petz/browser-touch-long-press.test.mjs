import test from 'node:test';import assert from 'node:assert/strict';
import {createBrowserApplicationClientInput} from '../../web/petz/browser-application-client-input.js';
import {createBrowserApplicationInputPlatform} from '../../web/petz/browser-application-input-platform.js';
import {createBrowserMessagePlatform} from '../../web/petz/browser-message-platform.js';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
// Port addition: a left touch held still for half a second becomes the right button where the game answers that the
// right button lifts a pet there and the left press started nothing (longPress, browser-touch-long-press.js). The
// left press reaches the game at once, as before; at the switch the right press is posted first and then the left
// release, both at the finger's place, and the touch keeps the right button until it ends. This file covers the touch
// adapter's side with a stand-in answer; tests/petz/browser-touch-long-press-original.test.mjs covers the game's answer.
function setup(answer=()=>true){const doc=new EventTarget();doc.defaultView=new EventTarget();const container={ownerDocument:doc,clientWidth:500,clientHeight:300,getBoundingClientRect:()=>({left:10,top:20,width:1000,height:600}),attributes:new Map(),getAttribute(n){return this.attributes.get(n)??null;}},input=createBrowserApplicationInputPlatform({container}),jobs=[],received=[],asked=[],
 heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),messages=createBrowserMessagePlatform(heap,{getCursorPosition:()=>input.cursorPosition()??{x:0,y:0},schedule:fn=>{jobs.push(fn);return fn;},cancel:()=>{},now:()=>10});
 const captures=new Set(),client=new EventTarget();Object.assign(client,{style:{touchAction:'auto'},clientWidth:200,clientHeight:100,getBoundingClientRect:()=>({left:50,top:80,width:400,height:200}),contains:t=>t===client,focus:()=>{doc.activeElement=client;},setPointerCapture:id=>captures.add(id),releasePointerCapture:id=>captures.delete(id),hasPointerCapture:id=>captures.has(id)});
 const hwnd=messages.createWindow(m=>received.push(m)),bridge=createBrowserApplicationClientInput({container,inputPlatform:input,messagePlatform:messages,sendMessage:()=>0,longPress:h=>{asked.push(h);return answer();}});bridge.bindWindow(hwnd,{client,classStyle:11});
 const event=(type,values={},target=client)=>{const e=new Event(type,{cancelable:true});Object.assign(e,{clientX:70,clientY:100,buttons:0,button:0,detail:1,shiftKey:false,ctrlKey:false,pointerType:'touch',pointerId:3,isPrimary:true,...values});Object.defineProperty(e,'target',{value:target});doc.dispatchEvent(e);return e;};
 const take=()=>{while(jobs.length)jobs.shift()();const m=received.map(m=>[m.message,m.wParam,m.lParam]);received.length=0;return m;};
 return{input,bridge,client,captures,hwnd,event,take,asked,container};}
// Client point (10,10): page (70,100) on a client at (50,80) shown at twice its size.
const AT=(10<<16)|10;

test('a Petz touch sample reads each game container extent once per bounds lookup',()=>{
 const f=setup();let bounds=0,widths=0,heights=0;
 const measure=f.container.getBoundingClientRect;
 f.container.getBoundingClientRect=()=>{bounds++;return measure();};
 Object.defineProperties(f.container,{
  clientWidth:{get(){widths++;return 500;}},clientHeight:{get(){heights++;return 300;}}
 });
 try{
  f.event('pointerdown');f.take();bounds=widths=heights=0;
  f.event('pointermove',{clientX:90,clientY:110});
  assert.deepEqual(f.take(),[[0x200,1,(15<<16)|20]]);
  assert.deepEqual(f.input.cursorPosition(),{x:40,y:45});
  assert.ok(bounds>0);assert.deepEqual([widths,heights],[bounds,bounds]);
  widths=heights=0;f.container.getBoundingClientRect=()=>({left:10,top:20,width:0,height:0});
  f.event('pointermove',{clientX:90,clientY:110});
  assert.deepEqual(f.input.cursorPosition(),{x:80,y:90});
  assert.deepEqual([widths,heights],[0,0]);
 }finally{f.event('pointerup');f.bridge.dispose();f.input.dispose();}
});

test('a finger held still where the game answers yes becomes the right button there: right press, then left release, and the right button until the finger lifts',t=>{
 t.mock.timers.enable({apis:['setTimeout']});const f=setup();
 f.event('pointerdown');assert.deepEqual(f.take(),[[0x201,1,AT]],'the left press reaches the game at once');
 t.mock.timers.tick(499);assert.deepEqual(f.asked,[],'not asked before half a second');assert.deepEqual(f.take(),[]);
 t.mock.timers.tick(1);assert.deepEqual(f.asked,[f.hwnd],'asked once, for the window under the finger');
 assert.deepEqual(f.take(),[[0x204,3,AT],[0x202,2,AT]],'right press with both buttons held, then the left release, at the finger');
 assert.equal(f.input.buttonDown(2),true);assert.equal(f.input.buttonDown(1),false);assert.ok(f.captures.has(3),'the touch keeps its pointer capture');
 f.event('pointermove',{clientX:90,clientY:110});assert.deepEqual(f.take(),[[0x200,2,(15<<16)|20]],'a carry moves with the right button held');
 f.event('pointerup',{clientX:90,clientY:110});assert.deepEqual(f.take(),[[0x205,0,(15<<16)|20]],'the finger lifting releases the right button');
 assert.equal(f.input.buttonDown(2),false);assert.equal(f.captures.size,0);
 // The switch is no tap: a tap right after it is a single click, not the second half of a double click.
 f.event('pointerdown');f.event('pointerup');assert.deepEqual(f.take(),[[0x201,1,AT],[0x202,0,AT]]);t.mock.timers.tick(500);assert.equal(f.asked.length,1,'a tap is never asked about');
 f.bridge.dispose();f.input.dispose();
});

test('where the game answers no (a toy in the hand, a tug, no pet under the finger), the held touch stays the left button',t=>{
 t.mock.timers.enable({apis:['setTimeout']});const f=setup(()=>false);
 f.event('pointerdown');t.mock.timers.tick(500);assert.deepEqual(f.asked,[f.hwnd]);assert.deepEqual(f.take(),[[0x201,1,AT]],'nothing is posted at the question');
 t.mock.timers.tick(2000);assert.equal(f.asked.length,1,'asked once per touch');
 f.event('pointermove',{clientX:72,clientY:101});f.event('pointerup',{clientX:72,clientY:101});assert.deepEqual(f.take(),[[0x200,1,AT+1],[0x202,0,AT+1]],'the hold ends as a left release');
 assert.equal(f.input.buttonDown(1),false);assert.equal(f.input.buttonDown(2),false);f.bridge.dispose();f.input.dispose();
});

test('a tap, a finger that moved, a touch the browser took, a second finger and the two-finger view are never asked about',t=>{
 t.mock.timers.enable({apis:['setTimeout']});const f=setup();
 f.event('pointerdown');t.mock.timers.tick(300);f.event('pointerup');t.mock.timers.tick(500);assert.deepEqual(f.take(),[[0x201,1,AT],[0x202,0,AT]],'a tap is a left click');
 // Moved more than 10 CSS pixels: a drag, even when it stops again before half a second (begun more than 24 pixels
 // from the tap, so it is not the second half of a double click).
 const away={clientX:130};f.event('pointerdown',away);f.event('pointermove',{clientX:141});f.event('pointermove',away);t.mock.timers.tick(500);f.event('pointerup',away);
 assert.deepEqual(f.take().map(m=>m[0]),[0x201,0x200,0x200,0x202]);
 // Within the tap's 10 pixels the finger is still.
 f.event('pointerdown');f.event('pointermove',{clientX:79,clientY:100});t.mock.timers.tick(500);assert.equal(f.asked.length,1,'a finger within 10 pixels is still');f.event('pointerup');f.take();
 f.event('pointerdown');f.event('pointercancel');t.mock.timers.tick(500);assert.equal(f.asked.length,1,'a cancelled touch');
 // A second finger is not a touch of its own, and the touch it joins is still asked about.
 f.event('pointerdown');f.event('pointerdown',{pointerId:4,isPrimary:false,clientX:150});t.mock.timers.tick(500);assert.equal(f.asked.length,2);f.event('pointerup');f.take();
 // The phone page's two-finger view takes the touch (browser-mobile-layout.js): no question afterwards.
 f.event('pointerdown');f.event('pointercancel',{viewGesture:true});t.mock.timers.tick(500);assert.equal(f.asked.length,2,'the view gesture took it');
 f.event('pointerdown');f.event('pointerup');t.mock.timers.tick(500);f.bridge.dispose();f.input.dispose();
 const g=setup();g.event('pointerdown');g.bridge.dispose();t.mock.timers.tick(500);assert.deepEqual(g.asked,[],'not after disposal');g.input.dispose();
});

test('with Lift armed the touch is the right button from the start, and a camera-zone hold is the zone\'s, so neither is asked about',t=>{
 t.mock.timers.enable({apis:['setTimeout']});const f=setup();
 f.container.attributes.set('data-touch-mode','lift');f.event('pointerdown');t.mock.timers.tick(500);f.event('pointerup');assert.deepEqual(f.take(),[[0x204,2,AT],[0x205,0,AT]]);assert.deepEqual(f.asked,[]);
 f.container.attributes.set('data-touch-mode','interact');const zone={},opened=[];f.client.contains=x=>x===f.client||x===zone;f.bridge.alternatePress(zone,()=>opened.push(true));
 f.event('pointerdown',{},zone);t.mock.timers.tick(500);assert.deepEqual(opened,[true]);assert.deepEqual(f.asked,[]);f.event('pointerup',{},zone);
 f.bridge.dispose();f.input.dispose();
});

test('a mouse is unchanged: a held left button is never asked about',t=>{
 t.mock.timers.enable({apis:['setTimeout']});const f=setup();
 f.event('pointerdown',{pointerType:'mouse',pointerId:1,buttons:1});f.event('mousedown',{pointerType:undefined,buttons:1});t.mock.timers.tick(2000);f.event('mouseup',{pointerType:undefined});
 assert.deepEqual(f.take().map(m=>m[0]),[0x201,0x202]);assert.deepEqual(f.asked,[]);f.bridge.dispose();f.input.dispose();
});
