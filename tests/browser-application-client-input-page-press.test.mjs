import test from 'node:test';import assert from 'node:assert/strict';
import {createBrowserApplicationClientInput} from '../web/browser-application-client-input.js';
import {createBrowserApplicationInputPlatform} from '../web/browser-application-input-platform.js';
import {createBrowserMessagePlatform} from '../web/browser-message-platform.js';
import {createNativeRuntimeMemory} from '../web/native-runtime-memory.js';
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
