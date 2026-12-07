import test from 'node:test';import assert from 'node:assert/strict';
import {createBrowserApplicationClientInput} from '../../web/petz/browser-application-client-input.js';
import {createBrowserApplicationInputPlatform} from '../../web/petz/browser-application-input-platform.js';
import {createBrowserMessagePlatform} from '../../web/petz/browser-message-platform.js';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createBrowserKeybindSettings,BROWSER_KEYBIND_DEFAULTS,BROWSER_KEYBINDS_KEY} from '../../web/petz/browser-keybind-settings.js';
test('key bindings persist independently, reject conflicts and corrupt data, and keep the old state if storage fails',()=>{
 const saved=new Map(),storage={getItem:k=>saved.get(k)??null,setItem:(k,v)=>saved.set(k,v)},settings=createBrowserKeybindSettings({storage});let changed=0;settings.subscribe(()=>changed++);
 const custom={...BROWSER_KEYBIND_DEFAULTS,photo:'KeyP',up:'KeyW',down:'KeyS',left:'KeyA',right:'KeyD'};
 settings.apply(custom);assert.deepEqual(createBrowserKeybindSettings({storage}).snapshot(),custom);assert.equal(settings.match('KeyP').vk,32);assert.equal(settings.match('Space'),null);
 const copy=settings.snapshot();copy.photo='KeyZ';assert.equal(settings.snapshot().photo,'KeyP');
 for(const value of[{...custom,photo:'KeyW'},{...custom,photo:'F5'},{...custom,extra:null},{}])assert.throws(()=>settings.apply(value));
 assert.equal(changed,1);assert.deepEqual(settings.snapshot(),custom);
 storage.setItem=()=>{throw Error('storage full');};assert.throws(()=>settings.apply(BROWSER_KEYBIND_DEFAULTS),/storage full/);assert.deepEqual(settings.snapshot(),custom);
 saved.set(BROWSER_KEYBINDS_KEY,'broken');assert.deepEqual(createBrowserKeybindSettings({storage}).snapshot(),BROWSER_KEYBIND_DEFAULTS);
 saved.set(BROWSER_KEYBINDS_KEY,JSON.stringify({version:1,bindings:{...custom,up:'KeyP'}}));assert.deepEqual(createBrowserKeybindSettings({storage}).snapshot(),BROWSER_KEYBIND_DEFAULTS);
});

test('older bindings gain the menu shortcut only when M is free',()=>{
 const bindings={photo:'KeyP',up:'KeyW',down:null,left:'KeyA',right:'KeyD'};
 for(const [photo,menu] of [['KeyP','KeyM'],['KeyM',null]]){
  const legacy={...bindings,photo};
  const settings=createBrowserKeybindSettings({storage:{getItem:()=>JSON.stringify({version:1,bindings:legacy})}});
  assert.deepEqual(settings.snapshot(),{...legacy,menu});
 }
});

test('menu shortcut toggles once from the game or its gear and follows binding changes',()=>{
 const settings=createBrowserKeybindSettings();
 let toggles=0;
 const f=setup(settings,()=>toggles++);
 try{
  f.client.focus();
  assert.ok(f.event('keydown',{code:'KeyM',keyCode:77}).defaultPrevented);
  f.event('keydown',{code:'KeyM',repeat:true});f.event('keyup',{code:'KeyM',keyCode:77});
  assert.equal(toggles,1);f.flush();assert.deepEqual(f.received,[]);
  assert.equal(f.input.hostServices.getAsyncKeyState(77),0);
  f.doc.activeElement=f.menuButton;
  f.event('keydown',{code:'KeyM'},f.menuButton);f.event('keyup',{code:'KeyM'},f.menuButton);assert.equal(toggles,2);
  settings.apply({...settings.snapshot(),menu:'KeyG'});
  f.event('keydown',{code:'KeyM'},f.menuButton);
  for(const field of ['ctrlKey','altKey','metaKey','shiftKey','isComposing'])f.event('keydown',{code:'KeyG',[field]:true},f.menuButton);
  const edit={closest:()=>null};f.doc.activeElement=edit;
  assert.equal(f.event('keydown',{code:'KeyG'},edit).defaultPrevented,false);
  assert.equal(toggles,2);
  f.client.focus();f.event('keydown',{code:'KeyG'});assert.equal(toggles,3);
  settings.apply({...settings.snapshot(),menu:null});
  f.event('keydown',{code:'KeyG'});assert.equal(toggles,3);
 }finally{f.bridge.dispose();f.input.dispose();f.messages.dispose();}
});

test('remapped photo and driving keys reach native messages and held-key polling; old defaults and typing do not',()=>{
 const bindings=createBrowserKeybindSettings();bindings.apply({...BROWSER_KEYBIND_DEFAULTS,photo:'KeyP',up:'KeyW'});const f=setup(bindings),get=f.input.hostServices.getAsyncKeyState;
 try{
  f.client.focus();f.event('keydown',{code:'KeyP',keyCode:80});f.event('keydown',{code:'KeyP',keyCode:80,repeat:true});f.event('keyup',{code:'KeyP',keyCode:80});f.flush();
  assert.deepEqual(f.received.map(m=>[m.message,m.wParam,m.lParam>>>0]),[[0x100,32,0x390001],[0x100,32,0x40390001],[0x101,32,0xc0390001]]);
  f.event('keydown',{code:'KeyW',keyCode:87});assert.equal(get(38),-32767);assert.equal(get(38),-32768);f.event('keyup',{code:'KeyW',keyCode:87});assert.equal(get(38),0);
  f.event('keydown',{code:'Space',keyCode:32});f.event('keyup',{code:'Space',keyCode:32});f.event('keydown',{code:'ArrowUp',keyCode:38});assert.equal(get(38),0);f.event('keyup',{code:'ArrowUp',keyCode:38});f.flush();
  assert.deepEqual(f.received.slice(3).map(m=>[m.message,m.wParam]),[[0x100,38],[0x101,38]]);
  const edit={closest:()=>true};f.doc.activeElement=edit;f.event('keydown',{code:'KeyW',keyCode:87},edit);assert.equal(get(38),0);f.flush();assert.equal(f.received.length,5);
 }finally{f.bridge.dispose();f.input.dispose();f.messages.dispose();}
});

test('changing bindings, moving focus and blurring release remapped controls without releasing touch arrows',()=>{
 for(const cause of['settings','focus','blur','unbind']){
  const bindings=createBrowserKeybindSettings(),f=setup(bindings),get=f.input.hostServices.getAsyncKeyState;
  try{
   f.client.focus();f.event('keydown',{code:'ArrowUp',keyCode:38});assert.equal(get(38),-32767);f.input.setTouchArrow(38,true);
   if(cause==='settings')bindings.apply({...BROWSER_KEYBIND_DEFAULTS,up:'KeyW'});
   else if(cause==='focus')f.event('focusout',{relatedTarget:{}});
   else if(cause==='unbind')f.bridge.unbindWindow(f.hwnd);
   else f.doc.defaultView.dispatchEvent(new Event('blur'));
   if(cause!=='blur')assert.ok(get(38)&0x8000,'touch retains its own key');
   f.input.setTouchArrow(38,false);assert.equal(get(38)&0x8000,0);f.flush();
   assert.deepEqual(f.received.filter(m=>m.message===0x100||m.message===0x101).map(m=>[m.message,m.wParam]),[[0x100,38],[0x101,38]],cause);
   if(cause==='settings'){f.event('keydown',{code:'KeyW',keyCode:87,repeat:true});assert.equal(get(38)&0x8000,0,'repeat after a remap cannot invent a new hold');}
  }finally{f.bridge.dispose();f.input.dispose();f.messages.dispose();}
 }
});
function setup(keybinds=null,toggleMenu=null){const doc=new EventTarget();doc.defaultView=new EventTarget();const container={ownerDocument:doc,clientWidth:500,clientHeight:300,getBoundingClientRect:()=>({left:10,top:20,width:1000,height:600})},input=createBrowserApplicationInputPlatform({container,managedGameKeys:Boolean(keybinds)}),jobs=[],received=[],sent=[],heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),messages=createBrowserMessagePlatform(heap,{getCursorPosition:()=>input.cursorPosition()??{x:0,y:0},schedule:fn=>{jobs.push(fn);return fn;},cancel:()=>{},now:()=>10});
 const client=new EventTarget();Object.assign(client,{style:{touchAction:'auto'},clientWidth:200,clientHeight:100,getBoundingClientRect:()=>({left:50,top:80,width:400,height:200}),contains:t=>t===client,focus:()=>{doc.activeElement=client;},setPointerCapture:id=>captures.add(id),releasePointerCapture:id=>captures.delete(id),hasPointerCapture:id=>captures.has(id)});const captures=new Set(),hwnd=messages.createWindow(m=>received.push(m)),bridge=createBrowserApplicationClientInput({container,keybinds,inputPlatform:input,messagePlatform:messages,sendMessage:(...a)=>{sent.push(a);return 0;}});const menuButton={dataset:{petzMenuToggle:'true'}};
 if(toggleMenu){
  client.dataset={};
  for(const element of [menuButton,client])element.closest=selector=>selector==='[data-menu-shortcut]'?element:null;
 }
 bridge.bindWindow(hwnd,{client,classStyle:11,menuButton:toggleMenu?menuButton:null,toggleMenu});
 const event=(type,values={},target=client)=>{const e=new Event(type,{cancelable:true});const {eventTime,...fields}=values;if(eventTime!==undefined)Object.defineProperty(e,'timeStamp',{value:eventTime});Object.assign(e,{clientX:70,clientY:100,buttons:0,button:0,detail:1,shiftKey:false,ctrlKey:false,...fields});Object.defineProperty(e,'target',{value:target});doc.dispatchEvent(e);return e;};const flush=()=>{while(jobs.length)jobs.shift()();};return{container,doc,client,menuButton,captures,input,bridge,messages,received,sent,hwnd,event,flush};}
test('posts real scaled client coordinates and button/modifier masks, replacing only the second down for CS_DBLCLKS',()=>{const f=setup();f.event('mousedown',{buttons:1,shiftKey:true});f.event('mouseup');f.event('mousedown',{buttons:1,detail:2});f.event('mouseup');f.flush();assert.deepEqual(f.received.map(x=>[x.message,x.wParam,x.lParam]),[[513,5,655370],[514,0,655370],[515,1,655370],[514,0,655370]]);assert.deepEqual(f.received[0].x,30);assert.equal(f.input.hostServices.getAsyncKeyState(1),1);assert.equal(f.doc.activeElement,f.client);f.bridge.dispose();f.input.dispose();});
test('middle-button single and double clicks retain their native messages and do not activate the camera gallery shortcut',()=>{
 const f=setup();let gallery=0;f.bridge.alternatePress(f.client,()=>gallery++);
 try{
  for(const detail of[1,2]){f.event('mousedown',{button:1,buttons:4,detail});f.event('mouseup',{button:1,detail});}
  f.flush();assert.deepEqual(f.received.map(m=>[m.message,m.wParam,m.lParam]),[[0x207,16,655370],[0x208,0,655370],[0x209,16,655370],[0x208,0,655370]]);
  assert.equal(gallery,0);assert.equal(f.bridge.hostServices.getCapture(),null);
  f.event('mousedown',{button:2,buttons:2});f.event('mouseup',{button:2});f.flush();
  assert.equal(gallery,1);assert.equal(f.received.length,4,'right-click opens the gallery without a native photo press');
  f.event('mousedown',{buttons:1});f.event('mouseup');f.flush();
  assert.deepEqual(f.received.slice(-2).map(m=>m.message),[0x201,0x202],'ordinary camera click still reaches the game');
 }finally{f.bridge.dispose();f.input.dispose();f.messages.dispose();}
});
test('native capture owns outside routing, sends synchronous loss notice and unbind retires capture',()=>{const f=setup();f.event('pointerdown',{pointerType:'mouse',pointerId:7,buttons:1});f.event('mousedown',{buttons:1});assert.equal(f.bridge.hostServices.setCapture(f.hwnd),null);assert.ok(f.captures.has(7));f.event('mousemove',{clientX:30,clientY:60,buttons:1},{});f.flush();assert.deepEqual(f.received.at(-1).lParam,(-10<<16)|65526);assert.equal(f.bridge.hostServices.setCapture(f.hwnd),f.hwnd);assert.equal(f.sent.length,0);f.bridge.unbindWindow(f.hwnd);assert.equal(f.bridge.hostServices.getCapture(),null);assert.deepEqual(f.sent,[[f.hwnd,0x215,0,null]]);assert.equal(f.captures.size,0);f.event('mouseup',{},{});f.flush();assert.equal(f.received.length,2);f.bridge.dispose();});
test('focused keyboard preserves repeat, up transition and extended scan bits; unfocused keys stay outside native queue',()=>{const f=setup();f.event('keydown',{code:'Space',keyCode:32});f.flush();assert.equal(f.received.length,0);f.client.focus();f.event('keydown',{code:'ArrowRight',keyCode:39});f.event('keydown',{code:'ArrowRight',keyCode:39,repeat:true});f.event('keyup',{code:'ArrowRight',keyCode:39});f.flush();assert.deepEqual(f.received.map(m=>[m.message,m.wParam,m.lParam>>>0]),[[256,39,0x14d0001],[256,39,0x414d0001],[257,39,0xc14d0001]]);f.bridge.dispose();f.event('keydown',{code:'Space',keyCode:32});f.flush();assert.equal(f.received.length,3);});
test('browser cancellation releases native capture without inventing a button release',()=>{const f=setup();f.event('pointerdown',{pointerType:'mouse',pointerId:9,buttons:1});f.bridge.hostServices.setCapture(f.hwnd);f.event('pointercancel',{pointerId:9});assert.equal(f.bridge.hostServices.getCapture(),null);assert.deepEqual(f.sent,[[f.hwnd,0x215,0,null]]);f.flush();assert.deepEqual(f.received.map(m=>m.message),[31]);f.bridge.dispose();});


test('save suspension queues synchronous capture loss behind posted client input',()=>{const f=setup(),resumeMessages=f.messages.suspend(),resumeInput=f.bridge.suspend();f.event('pointerdown',{pointerType:'mouse',pointerId:9,buttons:1});f.bridge.hostServices.setCapture(f.hwnd);f.event('mousedown',{buttons:1});f.event('pointercancel',{pointerId:9});f.flush();assert.deepEqual(f.sent,[]);assert.deepEqual(f.received,[]);resumeInput();resumeMessages();f.flush();assert.deepEqual(f.received.map(m=>m.message),[0x201,31,0x215]);f.bridge.dispose();});
// Port addition: the wheel over the client posts WM_MOUSEWHEEL (signed delta, key state, screen point) and the page does not scroll.
test('wheel over the client posts WM_MOUSEWHEEL with Windows deltas and key state and keeps the page still',()=>{const f=setup(),wheel=values=>{const e=new Event('wheel',{cancelable:true});const {eventTime,...fields}=values;if(eventTime!==undefined)Object.defineProperty(e,'timeStamp',{value:eventTime});Object.assign(e,{clientX:70,clientY:100,buttons:0,shiftKey:false,ctrlKey:false,deltaMode:0,deltaY:0,...values});f.client.dispatchEvent(e);return e;};
 const events=[wheel({wheelDeltaY:-120,deltaY:100,buttons:1}),wheel({deltaMode:1,deltaY:-3,shiftKey:true}),wheel({deltaY:-50}),wheel({deltaY:0.2}),wheel({ctrlKey:true,wheelDeltaY:120})];f.flush();
 assert.ok(events.every(e=>e.defaultPrevented));
 const point=(40<<16)|30;assert.deepEqual(f.received.map(m=>[m.message,m.wParam>>>0,m.lParam]),[[0x20a,0xff880001,point],[0x20a,0x00780004,point],[0x20a,0x003c0000,point],[0x20a,0x00780008,point]]);
 f.bridge.unbindWindow(f.hwnd);wheel({wheelDeltaY:120});f.flush();assert.equal(f.received.length,4);f.bridge.dispose();});

test('pointer cancellation, lost capture and blur order cancellation after posted press',()=>{
 for(const cause of ['pointercancel','lostpointercapture','blur']){const f=setup();let cancelled=0;const original=f.input.cancelApplicationPointers;f.input.cancelApplicationPointers=()=>{cancelled++;original();};f.event('pointerdown',{pointerType:'mouse',pointerId:7,buttons:1});f.event('mousedown',{buttons:1});f.bridge.hostServices.setCapture(f.hwnd);
 if(cause==='blur')f.doc.defaultView.dispatchEvent(new Event('blur'));else f.event(cause,{pointerId:7});f.flush();assert.deepEqual(f.received.map(m=>m.message),[513,31],cause);assert.equal(cancelled,1,cause);f.bridge.dispose();f.input.dispose();}
});
test('ordinary release preserves its queued click and posts no cancellation',()=>{const f=setup();let cancelled=0;f.input.cancelApplicationPointers=()=>cancelled++;f.event('pointerdown',{pointerType:'mouse',pointerId:7,buttons:1});f.event('mousedown',{buttons:1});f.bridge.hostServices.setCapture(f.hwnd);f.event('pointerup',{pointerId:7});f.event('mouseup');f.bridge.hostServices.releaseCapture();f.event('lostpointercapture',{pointerId:7});f.flush();assert.deepEqual(f.received.map(m=>m.message),[513,514]);assert.equal(cancelled,0);f.bridge.dispose();f.input.dispose();});
test('legacy input adapter without cancellation API keeps capture-only cancellation',()=>{const f=setup();delete f.input.cancelApplicationPointers;f.event('pointerdown',{pointerType:'mouse',pointerId:7,buttons:1});f.event('mousedown',{buttons:1});f.bridge.hostServices.setCapture(f.hwnd);f.event('pointercancel',{pointerId:7});f.flush();assert.deepEqual(f.received.map(m=>m.message),[513]);f.bridge.dispose();f.input.dispose();});

test('touch posts scaled left drag once, captures outside movement, and suppresses compatibility mouse',()=>{
 const f=setup();f.event('pointerdown',{pointerType:'touch',pointerId:11,isPrimary:true,buttons:1});assert.ok(f.captures.has(11));
 f.event('pointermove',{pointerType:'touch',pointerId:11,clientX:110,clientY:120,buttons:1},{});f.event('pointerup',{pointerType:'touch',pointerId:11,clientX:110,clientY:120});
 f.event('mousedown',{buttons:1});f.event('mouseup');f.flush();assert.deepEqual(f.received.map(m=>[m.message,m.wParam,m.lParam]),[[513,1,655370],[512,1,1310750],[514,0,1310750]]);assert.equal(f.captures.size,0);assert.equal(f.input.buttonDown(1),false);
 f.event('pointerdown',{pointerType:'mouse',pointerId:3,buttons:1});f.event('mousedown',{buttons:1});f.flush();assert.equal(f.received.at(-1).message,513);f.bridge.dispose();f.input.dispose();
});

test('Lift touch locks right button, ignores second contact, and cancellation clears held state',()=>{
 for(const cause of ['pointercancel','lostpointercapture','blur']){
  const f=setup();let mode='lift';f.client.ownerDocument=f.doc;
  // The game container owns the mode; use the fixture container exposed below.
  f.container.getAttribute=()=>mode;
  f.event('pointerdown',{pointerType:'touch',pointerId:11,isPrimary:true,buttons:1});mode='interact';
  f.event('pointerdown',{pointerType:'touch',pointerId:12,isPrimary:false,buttons:1});f.event('pointerup',{pointerType:'touch',pointerId:12});
  assert.equal(f.input.buttonDown(2),true);const cursor=f.input.cursorPosition();f.event('pointermove',{pointerType:'touch',pointerId:12,clientX:900,clientY:800});assert.deepEqual(f.input.cursorPosition(),cursor,'secondary touch cannot move the native cursor');f.event('pointermove',{pointerType:'touch',pointerId:11,buttons:1});
  if(cause==='blur')f.doc.defaultView.dispatchEvent(new Event('blur'));else f.event(cause,{pointerType:'touch',pointerId:11});f.flush();
  assert.deepEqual(f.received.slice(0,2).map(m=>[m.message,m.wParam]),[[516,2],[512,2]]);assert.equal(f.received.some(m=>m.message===513),false);assert.equal(f.input.buttonDown(2),false);assert.equal(f.captures.size,0);assert.ok(f.received.some(m=>m.message===31));f.bridge.dispose();f.input.dispose();
 }
});

test('hiding the game without blur cancels native Lift and mouse capture until a fresh press',()=>{
 for(const pointerType of ['touch','mouse']){
  const f=setup();f.container.getAttribute=()=>'lift';
  try{
   const press=()=>{
    f.event('pointerdown',{pointerType,pointerId:11,isPrimary:true,buttons:pointerType==='touch'?1:2});
    if(pointerType==='mouse')f.event('mousedown',{button:2,buttons:2});
   };
   press();f.flush();f.bridge.hostServices.setCapture(f.hwnd);
   f.doc.hidden=false;f.doc.dispatchEvent(new Event('visibilitychange'));
   assert.equal(f.input.buttonDown(2),true);assert.ok(f.captures.has(11));
   f.doc.hidden=true;f.doc.dispatchEvent(new Event('visibilitychange'));f.flush();
   assert.equal(f.input.buttonDown(2),false);assert.equal(f.captures.size,0);
   assert.ok(f.received.some(m=>m.message===31),'the native window received WM_CANCELMODE');
   assert.equal(f.received.some(m=>m.message===517),false,'hiding did not turn the hold into a right click');
   f.doc.hidden=false;f.doc.dispatchEvent(new Event('visibilitychange'));
   press();f.flush();assert.equal(f.input.buttonDown(2),true);
   assert.equal(f.received.filter(m=>m.message===516).length,2);
  }finally{f.bridge.dispose();f.input.dispose();}
 }
});
test('pagehide releases a held pet and remapped arrow when visibility and blur have not fired',()=>{
 const settings=createBrowserKeybindSettings();settings.apply({...BROWSER_KEYBIND_DEFAULTS,up:'KeyW'});
 const f=setup(settings);
 try{
  f.container.getAttribute=()=> 'lift';
  const press=()=>f.event('pointerdown',{pointerType:'touch',pointerId:11,isPrimary:true,buttons:1});
  press();f.flush();f.bridge.hostServices.setCapture(f.hwnd);
  f.event('keydown',{code:'KeyW',keyCode:87});f.flush();
  assert.ok(f.received.some(m=>m.message===0x100&&m.wParam===38));
  assert.equal(f.input.buttonDown(2),true);
  f.doc.defaultView.dispatchEvent(new Event('pagehide'));f.flush();
  assert.equal(f.input.buttonDown(2),false);assert.equal(f.captures.size,0);
  assert.equal(f.received.filter(m=>m.message===0x101&&m.wParam===38).length,1);
  f.doc.hidden=true;f.doc.dispatchEvent(new Event('visibilitychange'));f.flush();
  assert.equal(f.received.filter(m=>m.message===0x1f).length,1);
  assert.equal(f.received.some(m=>m.message===0x205),false);
  f.doc.hidden=false;f.doc.defaultView.dispatchEvent(new Event('pageshow'));
  press();f.flush();assert.equal(f.input.buttonDown(2),true);
 }finally{f.bridge.dispose();f.input.dispose();}
});
test('touch on DOM controls is not captured or cancelled by the gameplay adapter',()=>{
 const f=setup(),button={closest:()=>({}),};const e=f.event('pointerdown',{pointerType:'touch',pointerId:1,isPrimary:true},button);f.flush();assert.equal(e.defaultPrevented,false);assert.equal(f.received.length,0);assert.equal(f.captures.size,0);f.bridge.dispose();f.input.dispose();
});

test('touch double taps use native double-click messages but moved or changed-button gestures do not',()=>{
 const f=setup();let mode='interact';f.container.getAttribute=()=>mode;
 const tap=id=>{f.event('pointerdown',{pointerType:'touch',pointerId:id,isPrimary:true});f.event('pointerup',{pointerType:'touch',pointerId:id});};tap(1);tap(2);f.flush();assert.deepEqual(f.received.map(m=>m.message),[513,514,515,514]);
 mode='lift';tap(3);tap(4);f.flush();assert.deepEqual(f.received.slice(-4).map(m=>m.message),[516,517,518,517]);
 f.event('pointerdown',{pointerType:'touch',pointerId:5,isPrimary:true});f.event('pointermove',{pointerType:'touch',pointerId:5,clientX:110});f.event('pointerup',{pointerType:'touch',pointerId:5,clientX:110});tap(6);f.flush();assert.equal(f.received.at(-2).message,516);f.bridge.dispose();f.input.dispose();
});
test('a drag first reported at finger release cannot turn the next phone tap into a double click',()=>{
 for(const [mode,down,up,double] of [['interact',513,514,515],['lift',516,517,518]]){
  const f=setup();f.container.getAttribute=()=>mode;
  try{
   const touch=(type,id,x,time)=>f.event(type,{pointerType:'touch',pointerId:id,isPrimary:true,clientX:x,clientY:50,eventTime:time});
   touch('pointerdown',1,50,100);touch('pointerup',1,61,150);
   touch('pointerdown',2,50,190);touch('pointerup',2,50,215);
   touch('pointerdown',3,50,250);touch('pointerup',3,50,275);f.flush();
   assert.deepEqual(f.received.map(m=>m.message),[down,up,down,up,double,up],mode);
  }finally{f.bridge.dispose();f.input.dispose();f.messages.dispose();}
 }
});

// A tap on a page panel over the game (outside the game's windows) between two taps on the same spot: the second is a
// new single tap, as a click in another window ends a double click on Windows; the next tap then doubles as before.
test('a touch outside the game windows ends a double tap',()=>{
 const f=setup(),panel={};const tap=(id,target=f.client)=>{f.event('pointerdown',{pointerType:'touch',pointerId:id,isPrimary:true},target);f.event('pointerup',{pointerType:'touch',pointerId:id},target);};
 tap(1);tap(2,panel);tap(3);tap(4);f.flush();assert.deepEqual(f.received.map(m=>m.message),[513,514,513,514,515,514]);assert.equal(f.captures.size,0);f.bridge.dispose();f.input.dispose();
});


test('stationary long hold is not the first half of a double tap; cancel and unbind retire touch state',()=>{
 const f=setup();f.container.getAttribute=()=>'lift';
 const pointer=(type,id,time)=>f.event(type,{pointerType:'touch',pointerId:id,isPrimary:true,eventTime:time});
 pointer('pointerdown',1,1000);pointer('pointerup',1,3000);pointer('pointerdown',2,3100);pointer('pointerup',2,3200);f.flush();assert.deepEqual(f.received.map(m=>m.message),[516,517,516,517]);
 pointer('pointerdown',3,4000);pointer('pointercancel',3,4050);pointer('pointerdown',4,4100);f.flush();assert.equal(f.received.at(-1).message,516);assert.equal(f.input.buttonDown(2),true);
 f.bridge.unbindWindow(f.hwnd);assert.equal(f.input.buttonDown(2),false);assert.equal(f.captures.size,0);f.bridge.dispose();f.input.dispose();
});


test('game clients permit pinch zoom without single-finger page pan and restore prior style on disposal',()=>{
 const f=setup();assert.equal(f.client.style.touchAction,'pinch-zoom');f.bridge.dispose();assert.equal(f.client.style.touchAction,'auto');f.input.dispose();
});


test('real mouse hover resumes after touch while compatibility mouse and active-touch interference stay suppressed',()=>{
 const f=setup();try{
  f.event('pointerdown',{pointerType:'touch',pointerId:11,isPrimary:true,buttons:1});
  f.event('pointermove',{pointerType:'mouse',pointerId:1,clientX:200});f.event('mousemove',{clientX:200});
  f.event('pointerup',{pointerType:'touch',pointerId:11});f.flush();assert.deepEqual(f.received.map(m=>m.message),[513,514]);
  f.event('mousemove',{clientX:210});f.event('mousedown',{buttons:1});f.event('mouseup');f.flush();assert.equal(f.received.length,2,'compatibility mouse is still suppressed after release');
  f.event('pointermove',{pointerType:'mouse',pointerId:1,clientX:110,clientY:120});f.event('mousemove',{clientX:110,clientY:120});f.flush();
  assert.deepEqual(f.received.at(-1)&&[f.received.at(-1).message,f.received.at(-1).lParam],[512,1310750]);
  assert.equal(f.received.length,3);assert.equal(f.input.buttonDown(1),false);
 }finally{f.bridge.dispose();f.input.dispose();}
});

test('a primary pen can pick up and release with its barrel button immediately after a finger tap',()=>{
 const f=setup();try{
  f.event('pointerdown',{pointerType:'touch',pointerId:11,isPrimary:true,buttons:1});
  f.event('pointerdown',{pointerType:'pen',pointerId:12,isPrimary:true,button:2,buttons:2});
  f.event('mousedown',{button:2,buttons:2});
  f.event('pointerup',{pointerType:'pen',pointerId:12,isPrimary:true,button:2,buttons:0});
  f.event('mouseup',{button:2,buttons:0});
  f.event('pointerup',{pointerType:'touch',pointerId:11});f.flush();
  assert.deepEqual(f.received.map(m=>m.message),[0x201,0x202]);
  f.event('mousedown',{button:0,buttons:1});f.event('mouseup',{button:0,buttons:0});
  f.event('pointerdown',{pointerType:'pen',pointerId:12,isPrimary:true,button:2,buttons:2});
  f.event('mousedown',{button:2,buttons:2});f.flush();
  assert.deepEqual(f.received.map(m=>m.message),[0x201,0x202,0x204]);
  f.bridge.hostServices.setCapture(f.hwnd);
  assert.equal(f.client.hasPointerCapture(12),true);
  f.event('pointerup',{pointerType:'pen',pointerId:12,isPrimary:true,button:2,buttons:0});
  f.event('mouseup',{button:2,buttons:0});f.flush();
  assert.equal(f.received.at(-1).message,0x205);
 }finally{f.bridge.dispose();f.input.dispose();}
});
// Reproduces a game stop seen in Firefox: the pointer had ended on the page before the worker's request to give
// its capture back arrived; "NotFoundError: Element.releasePointerCapture: Invalid pointer id" stopped the game.
test('a pointer that has already ended has no capture to give back or take: the browser\'s NotFoundError is no fault of the game',()=>{
 const f=setup();try{
  const ended=name=>()=>{throw Object.assign(new Error('Element.releasePointerCapture: Invalid pointer id'),{name});};
  f.event('pointerdown',{pointerType:'pen',pointerId:12,isPrimary:true,button:2,buttons:2});f.event('mousedown',{button:2,buttons:2});
  f.bridge.hostServices.setCapture(f.hwnd);assert.equal(f.client.hasPointerCapture(12),true);
  f.client.releasePointerCapture=ended('NotFoundError');assert.doesNotThrow(()=>f.bridge.hostServices.releaseCapture());
  f.client.setPointerCapture=ended('NotFoundError');assert.doesNotThrow(()=>f.bridge.hostServices.setCapture(f.hwnd));
  // Any other failure is still reported.
  f.client.releasePointerCapture=ended('TypeError');assert.throws(()=>f.bridge.hostServices.releaseCapture(),/Invalid pointer id/);
 }finally{f.bridge.dispose();f.input.dispose();}
});
test('a primary pen losing capture or being cancelled releases the native held button',()=>{
 for(const cause of ['pointercancel','lostpointercapture']){
  const f=setup();try{
   f.event('pointerdown',{pointerType:'pen',pointerId:12,isPrimary:true,button:2,buttons:2});
   f.event('mousedown',{button:2,buttons:2});f.flush();f.bridge.hostServices.setCapture(f.hwnd);
   assert.equal(f.client.hasPointerCapture(12),true);
   if(cause==='lostpointercapture')f.client.releasePointerCapture(12);
   f.event(cause,{pointerType:'pen',pointerId:12,isPrimary:true});f.flush();
   assert.equal(f.input.buttonDown(2),false,cause);assert.equal(f.bridge.diagnostics().captured,false,cause);
   assert.deepEqual(f.received.map(m=>m.message),[0x204,0x1f]);
  }finally{f.bridge.dispose();f.input.dispose();}
 }
});
test('a finger landing during a captured mouse or pen drag preserves the right hand until release',()=>{
 for(const pointerType of ['pen','mouse']){
  const f=setup();try{
   f.event('pointerdown',{pointerType,pointerId:12,isPrimary:true,button:2,buttons:2});
   f.event('mousedown',{button:2,buttons:2});f.flush();f.bridge.hostServices.setCapture(f.hwnd);
   const heldPoint=f.input.cursorPosition();
   const finger={pointerType:'touch',pointerId:17,isPrimary:true,clientX:220,clientY:180,buttons:1};
   const down=f.event('pointerdown',finger);
   f.event('pointermove',{...finger,clientX:240});f.flush();
   assert.deepEqual(f.received.map(m=>m.message),[0x204],pointerType);
   assert.ok(down.defaultPrevented,'the rejected touch cannot synthesize compatibility mouse input');
   assert.deepEqual(f.input.cursorPosition(),heldPoint);
   assert.deepEqual([...f.captures],[12]);
   f.event('pointerup',{...finger,buttons:0});assert.equal(f.input.buttonDown(2),true);
   f.event('pointerup',{pointerType,pointerId:12,isPrimary:true,button:2,buttons:0});
   f.event('mouseup',{button:2,buttons:0});f.flush();f.bridge.hostServices.releaseCapture();
   f.event('pointerdown',finger);f.event('pointerup',{...finger,buttons:0});f.flush();
   assert.deepEqual(f.received.map(m=>m.message),[0x204,0x205,0x201,0x202]);
  }finally{f.bridge.dispose();f.input.dispose();}
 }
});

// Tap tolerances are in CSS pixels, whatever scale the game is shown at (this client shows 200 native pixels in 400).
test('a fingertip tap may wander and its double tap may land nearby, measured on the screen',()=>{
 const f=setup();f.container.getAttribute=()=>'interact';
 const down=(id,x,y,time)=>f.event('pointerdown',{pointerType:'touch',pointerId:id,isPrimary:true,clientX:x,clientY:y,eventTime:time}),move=(id,x,y,time)=>f.event('pointermove',{pointerType:'touch',pointerId:id,clientX:x,clientY:y,eventTime:time}),up=(id,x,y,time)=>f.event('pointerup',{pointerType:'touch',pointerId:id,clientX:x,clientY:y,eventTime:time});
 const downs=()=>{f.flush();const rows=f.received.filter(m=>m.message===513||m.message===515).map(m=>m.message);f.received.length=0;return rows;};
 // 8 pixels of wander within the tap, and the second tap 20 pixels from the first: a double click.
 down(1,100,120,1000);move(1,106,125,1040);up(1,106,125,1080);down(2,116,132,1250);up(2,116,132,1300);assert.deepEqual(downs(),[513,515]);
 // The second tap 30 pixels away is a new single tap, and a later tap near it then doubles.
 down(3,100,120,2000);up(3,100,120,2050);down(4,130,120,2200);up(4,130,120,2250);assert.deepEqual(downs(),[513,513]);down(5,128,122,2400);up(5,128,122,2450);assert.deepEqual(downs(),[515]);
 // A drag of more than 10 pixels is not a tap, even when it ends where it began.
 down(6,100,120,3000);move(6,112,120,3040);move(6,100,120,3080);up(6,100,120,3100);down(7,100,120,3200);up(7,100,120,3250);assert.deepEqual(downs(),[513,513]);
 f.bridge.dispose();f.input.dispose();
});
test('a client scrolled by the page reports the content point under the pointer',()=>{
 // The magnified small-screen view: the client's box is the shown part of the picture (here 100 of 200 wide, drawn 400 wide) and it is scrolled to that part.
 const f=setup();f.client.clientWidth=100;f.client.clientHeight=50;f.client.scrollLeft=37;f.client.scrollTop=12.5;
 f.event('mousedown',{buttons:1});f.event('mouseup');f.flush();assert.deepEqual(f.received.map(m=>[m.message,m.lParam]),[[513,(17<<16)|42],[514,(17<<16)|42]]);
 f.client.scrollLeft=0;f.client.scrollTop=0;f.event('mousemove',{clientX:450,clientY:280});f.flush();assert.equal(f.received.at(-1).lParam,(50<<16)|100);f.bridge.dispose();
});
test('a press the browser gives to an ancestor of the inert container during a save reaches the client under the pointer',()=>{
 // browser-native-save-boundary.js keeps the container inert while a save waits; hit testing then skips everything inside it.
 const f=setup(),ancestor={contains:x=>x===f.container},lookups=[];let under=f.client;f.container.inert=true;
 f.doc.elementFromPoint=(x,y)=>{lookups.push([x,y,f.container.inert]);return under;};
 const resumeMessages=f.messages.suspend(),resumeInput=f.bridge.suspend();
 f.event('mousedown',{buttons:1},ancestor);assert.equal(f.container.inert,true);f.event('mouseup',{},ancestor);f.flush();assert.deepEqual(f.received,[]);
 assert.deepEqual(lookups,[[70,100,false],[70,100,false]]); // looked up with the inertness lifted, which is then restored
 resumeInput();resumeMessages();f.flush();assert.deepEqual(f.received.map(m=>[m.message,m.lParam]),[[513,655370],[514,655370]]);
 // The worker handles the event after the save ended: the same lookup, with nothing to lift.
 f.container.inert=false;f.event('mousedown',{buttons:1},ancestor);f.flush();assert.equal(f.received.at(-1).message,513);assert.equal(f.container.inert,false);
 // A dialog, popup or page control under the pointer keeps the press, and movement is not looked up.
 const before=f.received.length;under={closest:()=>null};f.container.inert=true;f.event('mousedown',{buttons:1},ancestor);f.event('mouseup',{},ancestor);under={closest:()=>({})};f.event('mousedown',{buttons:1},ancestor);
 const count=lookups.length;f.event('mousemove',{buttons:0},ancestor);f.flush();assert.equal(f.received.length,before);assert.equal(lookups.length,count);assert.equal(f.container.inert,true);
 // A touch during the save starts its gesture on the client as well.
 under=f.client;f.event('pointerdown',{pointerType:'touch',pointerId:21,isPrimary:true,buttons:1},ancestor);f.event('pointerup',{pointerType:'touch',pointerId:21},ancestor);f.flush();assert.deepEqual(f.received.slice(before).map(m=>m.message),[513,514]);
 f.bridge.dispose();f.input.dispose();
});
test('a touch the phone page takes for its two-finger view asks for an abandoned cancellation; other cancellations do not',()=>{
 for(const [values,abandoned]of [[{viewGesture:true},true],[{},false]]){const f=setup(),calls=[];const original=f.input.cancelApplicationPointers;f.input.cancelApplicationPointers=(...a)=>{calls.push(a[0]===true);return original(...a);};
  f.event('pointerdown',{pointerType:'touch',pointerId:11,isPrimary:true,buttons:1});f.event('pointercancel',{pointerType:'touch',pointerId:11,...values});f.flush();
  assert.deepEqual(calls,[abandoned]);assert.ok(f.received.some(m=>m.message===31));assert.equal(f.captures.size,0);f.bridge.dispose();f.input.dispose();}
 const f=setup(),calls=[];f.input.cancelApplicationPointers=(...a)=>calls.push(a[0]===true);f.event('pointerdown',{pointerType:'touch',pointerId:11,isPrimary:true,buttons:1});f.doc.defaultView.dispatchEvent(new Event('blur'));assert.ok(calls.length>0&&calls.every(abandoned=>!abandoned),'blur stays a plain cancellation');f.bridge.dispose();f.input.dispose();
});

for(const [scale,crop]of [[1,320],[0.5,682]])test(`a cropped room keeps pointer coordinates aligned at scale ${scale}`,()=>{
 const f=setup();
 Object.assign(f.client,{clientWidth:1920,clientHeight:1080,getBoundingClientRect:()=>({left:-crop*scale,top:22,width:1920*scale,height:1080*scale})});
 try{
  f.event('mousedown',{clientX:100,clientY:122,buttons:1});f.flush();
  const message=f.received.at(-1),x=message.lParam&65535,y=message.lParam>>>16;
  assert.equal(x,100/scale+crop);assert.equal(y,100/scale);
  assert.equal(x-448,100/scale+crop-448,'subtract the room drawing origin once to obtain its world coordinate');
 }finally{f.bridge.dispose();f.input.dispose();}
});
