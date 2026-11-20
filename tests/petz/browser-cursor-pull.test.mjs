import test from 'node:test';import assert from 'node:assert/strict';
import {createBrowserApplicationInputPlatform} from '../../web/petz/browser-application-input-platform.js';
import {createBrowserApplicationClientInput} from '../../web/petz/browser-application-client-input.js';
import {createBrowserMessagePlatform} from '../../web/petz/browser-message-platform.js';
import {createBrowserWindowPlatform} from '../../web/petz/browser-window-platform.js';
import {createBrowserCursorFrameHost} from '../../web/petz/native-cursor-frame.js';
import {followBrowserCursorPull} from '../../web/petz/browser-cursor-pull.js';
import {createNativeCursorMove} from '../../web/petz/native-cursor-move.js';
import {createNativeApplicationUpdate} from '../../web/petz/native-application-update.js';
import {createNativeApplicationStorage} from '../../web/petz/native-application-construction.js';
import {createNativeShellStorage} from '../../web/petz/native-shell-construction.js';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';

// The pulled pointer (port addition): the original moves the Windows cursor with SetCursorPos (XCursor::SetCursorPosition
// 45f250, each update of a tug-of-war against the hand) and frees it with ClipCursor(NULL). A page cannot move the real
// pointer, so the game's view of it is pulled and the page draws the hand there. Before, no host had either service and
// the first such update stopped with "Native cursor move requires clipCursor."
// The game's container: 1024 by 768 logical pixels shown at their own size in the page's corner.
function page(){
 const doc=new EventTarget();doc.defaultView=new EventTarget();const attributes=new Map();
 const container={ownerDocument:doc,clientWidth:1024,clientHeight:768,getBoundingClientRect:()=>({left:0,top:0,width:1024,height:768}),getAttribute:name=>attributes.get(name)??null};
 const input=createBrowserApplicationInputPlatform({container}),heard=[];input.watchPull?.(pull=>heard.push(pull));
 const pointer=(type,x,y,pointerType='mouse')=>{const e=new Event(type);Object.assign(e,{clientX:x,clientY:y,pointerType});doc.dispatchEvent(e);};
 const view=()=>{const p={};return input.hostServices.getCursorPos(p)?[p.x,p.y]:null;};
 return{doc,container,attributes,input,heard,pointer,view,services:input.hostServices};
}
test('SetCursorPos pulls the game\'s view of the pointer, the mouse moves it on from there, and it rejoins the real pointer without a jump',()=>{
 const f=page(),s=f.services;
 assert.equal(s.setCursorPos(5,5),false,'no pointer seen yet');assert.equal(f.view(),null);
 f.pointer('pointermove',100,100);f.input.observeButton(0,true);
 assert.equal(s.setCursorPos(160,130),true);assert.deepEqual(f.view(),[160,130]);assert.deepEqual(f.input.cursorPosition(),{x:160,y:130});assert.deepEqual(f.input.pullDelta(),{x:60,y:30});assert.deepEqual(f.input.cursorPull(),{x:60,y:30});
 f.pointer('pointermove',110,105);assert.deepEqual(f.view(),[170,135],'button held: the mouse moves the view on from the warp, as Windows does');
 f.input.observeButton(0,false);assert.deepEqual(f.view(),[170,135],'released and still: the view stays where it was');
 f.pointer('pointermove',130,105);assert.deepEqual(f.view(),[181,130],'20 pixels of movement take 10 off the pull');
 let last=181,moves=0;for(let x=150;f.input.cursorPull();x+=20){f.pointer('pointermove',x,105);const [vx]=f.view();assert.ok(vx>last&&vx-last<=21,`never back, never faster than the mouse plus rounding: ${last} -> ${vx}`);last=vx;assert.ok(++moves<10);}
 assert.deepEqual(f.input.pullDelta(),{x:0,y:0});assert.deepEqual(f.view(),[250,105]);assert.equal(f.heard.at(-1),null);assert.deepEqual(f.heard[0],{x:60,y:30});
 f.input.dispose();
});
test('a touch or pen contact and a lost focus end the pull; a finger and the magnified view pull the game only',()=>{
 const f=page(),s=f.services;
 f.pointer('pointermove',100,100);s.setCursorPos(150,150);assert.deepEqual(f.input.cursorPull(),{x:50,y:50});
 f.pointer('pointerdown',300,300,'touch');assert.deepEqual(f.input.pullDelta(),{x:0,y:0},'absolute contact');
 f.pointer('pointermove',310,300,'touch');s.setCursorPos(330,320);assert.deepEqual(f.view(),[330,320]);assert.equal(f.input.cursorPull(),null,'no hand is drawn for a finger');
 f.pointer('pointermove',320,300,'touch');assert.deepEqual(f.view(),[340,320],'a finger moves the pulled view on');
 f.pointer('pointerdown',320,300,'pen');assert.deepEqual(f.input.pullDelta(),{x:0,y:0});
 f.pointer('pointermove',400,400);s.setCursorPos(420,410);assert.deepEqual(f.input.cursorPull(),{x:20,y:10});
 f.doc.defaultView.dispatchEvent(new Event('blur'));assert.deepEqual(f.input.pullDelta(),{x:0,y:0});assert.equal(f.input.cursorPull(),null);
 f.attributes.set('data-view-zoom','2 0 0 0 0 1024 768');f.pointer('pointermove',400,400);s.setCursorPos(10,10);assert.deepEqual(f.view(),[10,10]);assert.equal(f.input.cursorPull(),null,'not drawn over the magnified picture');
 f.input.dispose();
});
test('ClipCursor confines the game\'s view of the pointer and NULL frees it',()=>{
 const f=page(),s=f.services;f.pointer('pointermove',100,100);
 const rect=new Uint8Array(16),d=new DataView(rect.buffer);[0,0,50,60].forEach((v,i)=>d.setInt32(i*4,v,true));
 assert.equal(s.clipCursor(rect),true);assert.deepEqual(f.view(),[49,59]);assert.deepEqual(f.input.cursorPull(),{x:-51,y:-41},'the hand is drawn at the edge');
 assert.equal(s.setCursorPos(500,10),true);assert.deepEqual(f.view(),[49,10],'SetCursorPos keeps inside the clip');
 assert.equal(s.clipCursor(null),true);assert.deepEqual(f.view(),[49,10],'freed, the view stays where it was put');
 assert.throws(()=>s.clipCursor({left:5,top:5,right:5,bottom:9}),/nonempty RECT/);
 assert.equal(s.clipCursor({left:0,top:0,right:30,bottom:30}),true);assert.deepEqual(f.view(),[29,10]);assert.equal(s.clipCursor(0),true);
 f.input.dispose();
});
test('the update after XCursor::SetCursorPosition (45f250) reads the point it was given (402f30), and the mouse moves it on',()=>{
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),f=page(),app=createNativeApplicationStorage(heap.registerStaticStorage(new Uint8Array(0x48))),shell=createNativeShellStorage(heap.registerStaticStorage(new Uint8Array(0x764))),windows=createBrowserWindowPlatform(heap),hwnd={};
 windows.bindWindow(hwnd,{element:{style:{}},rect:{left:10,top:20,right:810,bottom:620},viewport:()=>({left:0,top:0,right:1024,bottom:768}),repaint:()=>{}});
 Object.assign(shell,{flag28:1,field540:hwnd,field2bc:3,field2c0:4});
 // Production's services: the window platform's and the input platform's (browser-native-application.js).
 const world={...windows.hostServices,...f.input.hostServices,getShlGlobals:()=>shell,getNativeApplicationInputScratch:()=>new Uint8Array(32),getNativeCursorMoveStackBytes:n=>new Uint8Array(n)};
 const prelude=createNativeApplicationUpdate(world),read=()=>{prelude.inputPrelude(app,true);return[shell.field2f8,shell.field2fc];};
 f.pointer('pointermove',300,200);assert.deepEqual(read(),[287,176]);f.input.observeButton(0,true);
 const raw=heap.registerStaticStorage(new Uint8Array(8)),point=createNativeHeapRecordViews(heap,raw).record(0,8);point.field0=120;point.field4=90;
 assert.equal(createNativeCursorMove(world).move({},point),true);
 assert.deepEqual(read(),[120,90],'the next update reads the point TuggeeDraw gave');
 f.pointer('pointermove',307,197);assert.deepEqual(read(),[127,87],'the mouse moves it on from there');
 assert.equal(heap.stackDiagnostics().frames,0);f.input.dispose();
});
test('button messages and their MSG point carry the pulled pointer, as Windows reports the cursor',()=>{
 const f=page(),heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),jobs=[],received=[];
 const messages=createBrowserMessagePlatform(heap,{getCursorPosition:()=>f.input.cursorPosition()??{x:0,y:0},schedule:fn=>{jobs.push(fn);return fn;},cancel:()=>{},now:()=>10});
 const client=new EventTarget();Object.assign(client,{style:{},clientWidth:800,clientHeight:600,getBoundingClientRect:()=>({left:10,top:20,width:800,height:600}),contains:t=>t===client,focus(){},setPointerCapture(){},releasePointerCapture(){},hasPointerCapture:()=>false});
 const hwnd=messages.createWindow(m=>received.push(m)),bridge=createBrowserApplicationClientInput({container:f.container,inputPlatform:f.input,messagePlatform:messages,sendMessage:()=>0});bridge.bindWindow(hwnd,{client,classStyle:0});
 const event=(type,x,y,buttons)=>{const e=new Event(type,{cancelable:true});Object.assign(e,{clientX:x,clientY:y,buttons,button:0,detail:1,shiftKey:false,ctrlKey:false});Object.defineProperty(e,'target',{value:client});f.doc.dispatchEvent(e);};
 event('mousedown',110,120,1);f.services.setCursorPos(200,150);event('mouseup',112,121,0);while(jobs.length)jobs.shift()();
 const packed=(x,y)=>((y&65535)<<16)|(x&65535);
 assert.deepEqual(received.map(m=>[m.message,m.lParam,m.x,m.y]),[[0x201,packed(100,100),110,120],[0x202,packed(192,131),202,151]]);
 bridge.dispose();f.input.dispose();messages.dispose();
});
test('the cursor host draws the current hand where the game sees the pulled pointer and gives it back to the client after',()=>{
 const f=page(),s=f.services,children=[],client={style:{cursor:''}},main={};
 f.container.append=element=>children.push(element);f.doc.createElement=tag=>({tag,style:{},dataset:{},hidden:false,attributes:{},setAttribute(k,v){this.attributes[k]=v;}});
 const image=(groupId,hotspotX,hotspotY)=>Object.freeze({groupId,url:`blob:${groupId}`,hotspotX,hotspotY,image:{complete:true,naturalWidth:32,naturalHeight:32}});
 const hand=image(1000,4,2),grab=image(1001,10,12),resources=new Map([[1000,hand],[1001,grab]]);
 const host=createBrowserCursorFrameHost({clientElement:()=>client,resources,getMainWindow:()=>main,pull:{container:f.container,cursorPull:f.input.cursorPull,watchPull:f.input.watchPull}});
 host.setCursorWindowClass(null,main,hand);assert.equal(client.style.cursor,'url("blob:1000") 4 2, auto');assert.equal(children.length,0);
 f.pointer('pointermove',100,100);f.input.observeButton(0,true);s.setCursorPos(160,130);
 assert.equal(children.length,1);const [drawn]=children;
 assert.equal(drawn.tag,'img');assert.equal(drawn.src,'blob:1000');assert.deepEqual(drawn.dataset,{cursorPull:'true',dx:'56',dy:'28'});assert.equal(drawn.hidden,false);assert.equal(drawn.style.pointerEvents,'none');assert.equal(client.style.cursor,'none','the real pointer shows nothing over the client');
 host.setCursorWindowHandle(null,main,grab);assert.equal(drawn.src,'blob:1001');assert.deepEqual([drawn.dataset.dx,drawn.dataset.dy],['50','18']);assert.equal(client.style.cursor,'none');
 host.setCursorWindowHandle(null,main,host.loadSystemCursorResource(null,32512));assert.equal(drawn.hidden,true);assert.equal(client.style.cursor,'default','a system cursor stays on the client');
 host.setCursorWindowHandle(null,main,hand);assert.equal(drawn.hidden,false);assert.equal(client.style.cursor,'none');
 f.input.observeButton(0,false);for(let x=120;f.input.cursorPull();x+=40)f.pointer('pointermove',x,100);
 assert.equal(drawn.hidden,true);assert.equal(client.style.cursor,'url("blob:1000") 4 2, auto');assert.equal(children.length,1);
 f.input.dispose();
});
test('the page keeps the drawn hand at the real pointer plus its offset, at every pointer event and every change of the offset',()=>{
 const doc=new EventTarget(),observers=[];doc.defaultView={MutationObserver:class{constructor(fn){this.fn=fn;observers.push(this);}observe(target,options){this.options=options;}disconnect(){this.fn=null;}}};
 const drawn={hidden:false,dataset:{dx:'56',dy:'28'},style:{left:'0',top:'0'}},container={ownerDocument:doc,clientWidth:1024,clientHeight:768,getBoundingClientRect:()=>({left:50,top:40,width:1024,height:768}),querySelector:selector=>selector===':scope>img[data-cursor-pull]'?drawn:null};
 const follower=followBrowserCursorPull(container),move=(x,y)=>{const e=new Event('pointermove');Object.assign(e,{clientX:x,clientY:y});doc.dispatchEvent(e);};
 move(150,140);assert.deepEqual([drawn.style.left,drawn.style.top],['156px','128px']);
 drawn.dataset.dx='-10';observers[0].fn();assert.equal(drawn.style.left,'90px');assert.deepEqual(observers[0].options.attributeFilter,['data-dx','data-dy','hidden']);
 drawn.hidden=true;move(200,140);assert.equal(drawn.style.left,'90px','a hidden hand stays put');
 drawn.hidden=false;follower.dispose();move(300,300);assert.equal(drawn.style.left,'90px');assert.equal(observers[0].fn,null);
});
