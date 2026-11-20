import test from 'node:test';import assert from 'node:assert/strict';
import {createBrowserApplicationClientInput} from '../../web/petz/browser-application-client-input.js';
import {createBrowserApplicationInputPlatform} from '../../web/petz/browser-application-input-platform.js';
import {createBrowserMessagePlatform} from '../../web/petz/browser-message-platform.js';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
// PetzApp::DoWndProc 403590 releases the capture on a button-up only when the other button's flag is clear, and the
// original popup loops (the Paint Can colours, a picture frame) eat WM_RBUTTONUP, so after such a popup a left drag
// leaves the game window holding the capture. A press on the page's own controls (File > Save Petz) is then a fresh
// click in another window: Windows does not give it to the capturing window, and a native SetCapture during it must
// not take the pointer from the page control (it had, and the menu item never saw its click).
function setup(){const doc=new EventTarget();doc.defaultView=new EventTarget();const container={ownerDocument:doc,clientWidth:500,clientHeight:300,getBoundingClientRect:()=>({left:10,top:20,width:1000,height:600})},input=createBrowserApplicationInputPlatform({container}),jobs=[],received=[],sent=[],
 heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),messages=createBrowserMessagePlatform(heap,{getCursorPosition:()=>input.cursorPosition()??{x:0,y:0},schedule:fn=>{jobs.push(fn);return fn;},cancel:()=>{},now:()=>10});
 const captures=new Set(),client=new EventTarget();Object.assign(client,{style:{touchAction:'auto'},clientWidth:200,clientHeight:100,getBoundingClientRect:()=>({left:50,top:80,width:400,height:200}),contains:t=>t===client,focus:()=>{doc.activeElement=client;},setPointerCapture:id=>captures.add(id),releasePointerCapture:id=>captures.delete(id),hasPointerCapture:id=>captures.has(id)});
 const hwnd=messages.createWindow(m=>received.push(m)),bridge=createBrowserApplicationClientInput({container,inputPlatform:input,messagePlatform:messages,sendMessage:(...a)=>{sent.push(a);return 0;}});bridge.bindWindow(hwnd,{client,classStyle:11});
 const event=(type,values={},target=client)=>{const e=new Event(type,{cancelable:true});Object.assign(e,{clientX:70,clientY:100,buttons:0,button:0,detail:1,shiftKey:false,ctrlKey:false,...values});Object.defineProperty(e,'target',{value:target});doc.dispatchEvent(e);return e;};
 const flush=()=>{while(jobs.length)jobs.shift()();};return{input,bridge,received,client,captures,hwnd,event,flush};}
// A left drag in the game whose release leaves the capture held, as 403590 does after a popup ate WM_RBUTTONUP.
function staleCapture(f){f.event('pointerdown',{pointerType:'mouse',pointerId:7,buttons:1});f.event('mousedown',{buttons:1});f.bridge.hostServices.setCapture(f.hwnd);assert.ok(f.captures.has(7));
 f.event('pointerup',{pointerType:'mouse',pointerId:7});f.event('mouseup');f.captures.delete(7); //the browser drops a pointer capture after pointerup
 f.flush();assert.deepEqual(f.received.map(m=>m.message),[513,514]);assert.equal(f.bridge.hostServices.getCapture(),f.hwnd);f.received.length=0;}

test('a fresh press on a page control is not given to a window holding a stale capture, and SetCapture during it keeps the pointer on the control',()=>{
 const f=setup(),item={};staleCapture(f);
 f.event('pointerdown',{pointerType:'mouse',pointerId:8,buttons:1},item);const down=f.event('mousedown',{buttons:1,clientX:5,clientY:5},item);
 // Native code that runs while the button is down may release and set the capture again (403590's missed-release path).
 f.bridge.hostServices.releaseCapture();f.bridge.hostServices.setCapture(f.hwnd);assert.equal(f.captures.has(8),false,'the page control keeps the pointer');
 f.event('mousemove',{buttons:1,clientX:6,clientY:6},item);f.event('pointerup',{pointerType:'mouse',pointerId:8},item);const up=f.event('mouseup',{clientX:6,clientY:6},item);f.flush();
 assert.deepEqual(f.received.map(m=>m.message),[],'no client message for the page press');assert.equal(down.defaultPrevented,false);assert.equal(up.defaultPrevented,false);
 // The capture itself is the game's: later movement still goes to it, and a press in the game is the game's.
 f.event('mousemove',{clientX:30,clientY:60},{});f.event('pointerdown',{pointerType:'mouse',pointerId:9,buttons:1});f.event('mousedown',{buttons:1});f.flush();
 assert.deepEqual(f.received.map(m=>m.message),[512,513]);assert.equal(f.bridge.hostServices.getCapture(),f.hwnd);f.bridge.dispose();f.input.dispose();
});

test('a press that began in the game keeps the capture over page controls, and another button pressed there goes to the game',()=>{
 const f=setup(),item={};f.event('pointerdown',{pointerType:'mouse',pointerId:7,buttons:1});f.event('mousedown',{buttons:1});f.bridge.hostServices.setCapture(f.hwnd);
 f.event('mousemove',{buttons:1,clientX:5,clientY:5},item);f.event('mousedown',{buttons:3,button:2,clientX:5,clientY:5},item);f.event('mouseup',{buttons:1,button:2,clientX:5,clientY:5},item);f.event('mouseup',{buttons:0,clientX:5,clientY:5},item);f.flush();
 assert.deepEqual(f.received.map(m=>m.message),[513,512,516,517,514]);f.bridge.dispose();f.input.dispose();
});

// Port addition: an alternate press on a bound page element inside the game client (the zone over the Case's camera
// button, browser-camera-options.js) opens that element's menu and never reaches the game; every other press on it
// is the game's, as if the element were not there.
function zoned(){const f=setup(),zone={},opened=[];f.client.contains=t=>t===f.client||t===zone;f.bridge.alternatePress(zone,()=>opened.push(f.received.length));
 const messages=()=>{f.flush();const m=f.received.map(m=>m.message);f.received.length=0;return m;};return{...f,zone,opened,messages};}
test('the primary button on a bound element is the game\'s press, at once and at its place; the secondary button and Alt+primary are the element\'s and run its handler on release',()=>{
 const f=zoned();
 f.event('mousedown',{buttons:1},f.zone);f.event('mouseup',{},f.zone);f.flush();
 assert.deepEqual(f.received.map(m=>[m.message,m.lParam]),[[513,(10<<16)|10],[514,(10<<16)|10]],'client coordinates of the press');assert.deepEqual(f.opened,[]);f.received.length=0;
 const down=f.event('mousedown',{buttons:2,button:2},f.zone);assert.deepEqual(f.opened,[],'not on the press');assert.equal(f.input.buttonDown(2),false,'the game does not see the button held either');
 f.event('mouseup',{button:2},f.zone);assert.deepEqual(f.messages(),[]);assert.deepEqual(f.opened,[0]);assert.equal(down.defaultPrevented,false);
 f.event('mousedown',{buttons:1,altKey:true},f.zone);f.event('mouseup',{altKey:true},f.zone);assert.deepEqual(f.messages(),[]);assert.equal(f.opened.length,2);
 // Released somewhere else: nothing opens, and the game still hears neither half.
 f.event('mousedown',{buttons:2,button:2},f.zone);f.event('mouseup',{button:2});assert.deepEqual(f.messages(),[]);assert.equal(f.opened.length,2);
 // Beside the element the same buttons are the game's, and so is a press on it while a game window holds the capture.
 f.event('mousedown',{buttons:2,button:2});f.event('mouseup',{button:2});assert.deepEqual(f.messages(),[516,517]);
 f.event('mousedown',{buttons:1,altKey:true});f.event('mouseup',{altKey:true});assert.deepEqual(f.messages(),[513,514]);
 f.event('mousedown',{buttons:1});f.bridge.hostServices.setCapture(f.hwnd);f.event('mousedown',{buttons:3,button:2},f.zone);f.event('mouseup',{buttons:1,button:2},f.zone);f.event('mouseup',{});
 assert.deepEqual(f.messages(),[513,516,517,514]);assert.equal(f.opened.length,2);
 assert.throws(()=>f.bridge.alternatePress(f.zone,()=>{}),/distinct element/);f.bridge.dispose();f.input.dispose();
});
test('Alt held for an Alt+primary press on a bound element is no longer Alt alone: its release is WM_KEYUP, which opens no menu',()=>{
 const f=zoned(),alt=(type,altKey)=>f.event(type,{code:'AltLeft',key:'Alt',keyCode:18,altKey,repeat:false,isComposing:false});
 f.client.focus();alt('keydown',true);assert.deepEqual(f.messages(),[0x104]);
 f.event('mousedown',{buttons:1,altKey:true},f.zone);f.event('mouseup',{altKey:true},f.zone);assert.equal(f.opened.length,1);
 alt('keyup',false);assert.deepEqual(f.messages(),[0x101],'not WM_SYSKEYUP');f.bridge.dispose();f.input.dispose();
});
test('a finger held still on a bound element for half a second is the alternate press: the native press it began is abandoned and the handler runs; a tap or a moving finger stays the game\'s',t=>{
 t.mock.timers.enable({apis:['setTimeout']});const f=zoned(),touch=(type,values={})=>f.event(type,{pointerType:'touch',pointerId:3,isPrimary:true,...values},f.zone);
 const cancels=[],cancel=f.input.cancelApplicationPointers;f.input.cancelApplicationPointers=(...a)=>{cancels.push(a[0]===true);return cancel(...a);};
 touch('pointerdown');assert.deepEqual(f.messages(),[513],'the press reaches the game at once');t.mock.timers.tick(499);assert.deepEqual(f.opened,[]);
 t.mock.timers.tick(1);assert.equal(f.opened.length,1);assert.deepEqual(f.messages(),[0x1f],'cancelled, no button-up message');
 // An abandoned cancellation: the game lets that press come up without acting on what lies under it (native-application-update.js).
 assert.deepEqual(cancels,[true]);assert.equal(f.captures.size,0);
 touch('pointerup');assert.deepEqual(f.messages(),[]);
 touch('pointerdown');touch('pointermove',{clientX:90,clientY:100,buttons:1});t.mock.timers.tick(500);touch('pointerup',{clientX:90});assert.deepEqual(f.messages(),[513,512,514]);assert.equal(f.opened.length,1,'a finger that moved');
 touch('pointerdown');t.mock.timers.tick(200);touch('pointerup');t.mock.timers.tick(500);assert.deepEqual(f.messages(),[513,514]);assert.equal(f.opened.length,1,'a tap');
 touch('pointerdown');touch('pointercancel');t.mock.timers.tick(500);assert.equal(f.opened.length,1,'a touch the browser took');assert.deepEqual(cancels,[true,false]);f.bridge.dispose();f.input.dispose();
});
