import test from 'node:test';import assert from 'node:assert/strict';
import {createBrowserApplicationClientInput} from '../../web/petz/browser-application-client-input.js';
import {createBrowserApplicationInputPlatform} from '../../web/petz/browser-application-input-platform.js';
import {createBrowserNativeSaveBoundary} from '../../web/petz/browser-native-save-boundary.js';
import {createBrowserMessagePlatform} from '../../web/petz/browser-message-platform.js';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
// A save boundary (a pet autosave, every minute by default, starts as soon as a dialog's command has ended) keeps the
// game's container inert while storage answers. The browser then gives a click on a dialog's button or close box to
// an ancestor of the container and takes the keyboard focus from the game client. Three presses of
// check_browser_native_photo_formats.py were lost that way on 2026-11-22: Browse For Picture and the Petz Photo close
// box (clicks), and the Space bar that takes a photo (a key). Here the page is a fake with that inertness: the element
// under the pointer is the page behind the container while the container is inert.
function setup({keybinds=null}={}){
 const doc=new EventTarget(),page={contains:t=>t===container||inside.has(t)},inside=new Set();doc.defaultView=new EventTarget();doc.body={};
 const container={ownerDocument:doc,inert:false,clientWidth:500,clientHeight:300,getBoundingClientRect:()=>({left:10,top:20,width:1000,height:600}),contains:t=>t===container||inside.has(t)};
 let under=null;doc.elementFromPoint=()=>container.inert?page:under;
 const input=createBrowserApplicationInputPlatform({container}),jobs=[],received=[],heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)});
 const messages=createBrowserMessagePlatform(heap,{getCursorPosition:()=>input.cursorPosition()??{x:0,y:0},schedule:fn=>{jobs.push(fn);return fn;},cancel:fn=>{const at=jobs.indexOf(fn);if(at>=0)jobs.splice(at,1);},now:()=>10});
 const client=new EventTarget();Object.assign(client,{isConnected:true,style:{touchAction:'auto'},clientWidth:200,clientHeight:100,getBoundingClientRect:()=>({left:50,top:80,width:400,height:200}),contains:t=>t===client,focus:()=>{if(!container.inert)doc.activeElement=client;},setPointerCapture(){},releasePointerCapture(){},hasPointerCapture:()=>false});inside.add(client);
 const hwnd=messages.createWindow(m=>received.push([m.message,m.wParam])),bridge=createBrowserApplicationClientInput({container,inputPlatform:input,messagePlatform:messages,sendMessage:()=>0,keybinds});bridge.bindWindow(hwnd,{client,classStyle:11});
 let running=true;const boundary=createBrowserNativeSaveBoundary({container,messages,input:bridge,isRunning:()=>running,start:()=>running=true,stop:()=>running=false});
 const event=(type,target,values={})=>{const e=new Event(type,{cancelable:true});Object.assign(e,{clientX:70,clientY:100,buttons:0,button:0,detail:1,shiftKey:false,ctrlKey:false,...values});Object.defineProperty(e,'target',{value:target});doc.dispatchEvent(e);return e;};
 // A dialog control inside the container: its click listener counts.
 const control=()=>{const c={isConnected:true,clicks:0,click(){this.clicks++;}};inside.add(c);return c;};
 // The storage answer with a controllable delay: begin() starts the boundary, the returned end() lets storage answer.
 // The browser takes the focus from the inert client (focus fixup), with or without a focusout.
 const begin=({focusout=true}={})=>{let done;const run=boundary.run(()=>new Promise(resolve=>done=resolve));assert.equal(container.inert,true);
  if(doc.activeElement===client){doc.activeElement=doc.body;if(focusout)event('focusout',client,{relatedTarget:null});}
  return async()=>{done();await run;assert.equal(container.inert,false);};};
 const flush=()=>{while(jobs.length)jobs.shift()();const m=received.splice(0);return m;},later=()=>new Promise(resolve=>setTimeout(resolve,5));
 const press=(target,at=null)=>{under=at??target;event('mousedown',container.inert?page:target,{buttons:1});},release=(target,at=null)=>{under=at??target;const t=container.inert?page:target;event('mouseup',t);return t;};
 const end=()=>{bridge.dispose();input.dispose();messages.dispose();};
 return{doc,page,container,client,bridge,boundary,event,control,begin,flush,later,press,release,end,point:t=>{under=t;}};
}

test('a click on a dialog control while a save boundary keeps the container inert is the control\'s once the boundary has ended, exactly once',async()=>{
 const f=setup(),browse=f.control(),finish=f.begin();
 f.press(browse);const target=f.release(browse);assert.equal(target,f.page,'the browser gives the press to the page behind the container');f.event('click',f.page);
 assert.equal(browse.clicks,0,'not inside the boundary: the game is busy');await f.later();assert.equal(browse.clicks,0,'nor while storage has not answered');
 await finish();assert.equal(browse.clicks,0,'not in the boundary\'s own task, which still holds the messages');await f.later();assert.equal(browse.clicks,1);
 await f.later();const again=f.begin();await again();await f.later();assert.equal(browse.clicks,1,'once');
 // Without a boundary the browser clicks the control itself; nothing is added.
 f.press(browse);f.release(browse);f.event('click',browse);await f.later();assert.equal(browse.clicks,1,'the control\'s own click is the browser\'s');f.end();
});

test('a press that began before the boundary or ended after it is still the control\'s click, once',async()=>{
 const f=setup(),close=f.control();
 // The close box: pressed, then the autosave begins, then released over the same place.
 f.press(close);const finish=f.begin();f.release(close);f.event('click',f.page);assert.equal(close.clicks,0);await finish();await f.later();assert.equal(close.clicks,1);
 // Pressed inside the boundary, released after it: the browser's click goes to the common ancestor, at once.
 const other=f.begin();f.press(close);await other();await f.later();assert.equal(close.clicks,1);f.release(close);f.event('click',f.page);assert.equal(close.clicks,2);await f.later();assert.equal(close.clicks,2);f.end();
});

test('only the control under both halves of the press is clicked: no drag from the page, no other control, no game window, no removed control',async()=>{
 const f=setup(),a=f.control(),b=f.control(),outside={};let finish=f.begin();
 f.point(a);f.event('mousedown',outside,{buttons:1});f.release(a);f.event('click',f.page); //the page's own element, released over a control
 f.press(a);f.release(b);f.event('click',f.page); //from one control to another
 f.press(f.client);f.release(f.client);f.event('click',f.page); //the game window takes its press as messages
 await finish();await f.later();assert.deepEqual([a.clicks,b.clicks],[0,0]);assert.deepEqual(f.flush().map(m=>m[0]),[513,514],'the game\'s press, posted once');
 finish=f.begin();f.press(a);f.release(a);f.event('click',f.page);a.isConnected=false;await finish();await f.later();assert.equal(a.clicks,0,'a control that has gone is not clicked');f.end();
});

test('a key pressed while the boundary has taken the focus from the game client reaches the game once the boundary has ended, once',async()=>{
 for(const focusout of[true,false]){
  const f=setup();f.client.focus();const finish=f.begin({focusout});assert.equal(f.doc.activeElement,f.doc.body);
  const down=f.event('keydown',f.doc.body,{code:'Space',key:' ',keyCode:32});assert.equal(down.defaultPrevented,true,'the game\'s key');assert.deepEqual(f.flush(),[],'held while the game is busy');
  await finish();assert.equal(f.doc.activeElement,f.client,'the focus is the client\'s again');assert.deepEqual(f.flush(),[[256,32]]);assert.deepEqual(f.flush(),[]);
  f.event('keyup',f.client,{code:'Space',key:' ',keyCode:32});assert.deepEqual(f.flush(),[[257,32]]);f.end();
 }
});

test('a camera key held when the boundary begins stays held: the photo is not cancelled by a key-up the player did not give',async()=>{
 const action={code:'Space',vk:32},f=setup({keybinds:{subscribe:()=>()=>{},match:code=>code==='Space'?action:null}});f.client.focus();
 f.event('keydown',f.client,{code:'Space',key:' ',keyCode:32});assert.deepEqual(f.flush(),[[256,32]]);
 const finish=f.begin();await finish();assert.deepEqual(f.flush(),[],'no WM_KEYUP from the boundary\'s own focus change');
 f.event('keyup',f.client,{code:'Space',key:' ',keyCode:32});assert.deepEqual(f.flush(),[[257,32]]);
 // A real loss of focus still releases it.
 f.event('keydown',f.client,{code:'Space',key:' ',keyCode:32});f.flush();f.event('focusout',f.client,{relatedTarget:null});assert.deepEqual(f.flush(),[[257,32]]);f.end();
});

test('a press on the game client inside the boundary gives it the keyboard when the boundary ends; keys elsewhere on the page stay the page\'s',async()=>{
 const f=setup();let finish=f.begin();assert.notEqual(f.doc.activeElement,f.client);
 f.event('keydown',f.doc.body,{code:'Space',key:' ',keyCode:32});f.press(f.client);f.release(f.client);
 await finish();assert.equal(f.doc.activeElement,f.client);assert.deepEqual(f.flush().map(m=>m[0]),[513,514],'the key before the press had no window');
 // The player focused a control of the page outside the container: its keys are not the game's.
 const field={};finish=f.begin();f.doc.activeElement=field;f.event('keydown',field,{code:'Space',key:' ',keyCode:32});await finish();assert.deepEqual(f.flush(),[]);f.end();
});
