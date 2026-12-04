import test from 'node:test';import assert from 'node:assert/strict';
import {createBrowserApplicationInputPlatform} from '../../web/petz/browser-application-input-platform.js';
function fixture(options,hidden=false){const document=new EventTarget();document.hidden=hidden;document.defaultView=new EventTarget();const container={ownerDocument:document,getBoundingClientRect:()=>({left:100,top:50})};const api=createBrowserApplicationInputPlatform({container,...options});const event=(type,values)=>{const e=new Event(type);Object.assign(e,values);document.dispatchEvent(e);};return{document,api,event};}
test('visibility reports the initial document state and stops with the input owner',()=>{
 const states=[],f=fixture({onVisibilityChange:hidden=>states.push(hidden)},true);
 f.document.hidden=false;f.event('visibilitychange',{});
 f.api.dispose();f.document.hidden=true;f.event('visibilitychange',{});
 assert.deepEqual(states,[true,false]);
});
test('virtual key high bit tracks down state while its low bit is consumed once per observed press',()=>{const f=fixture(),get=f.api.hostServices.getAsyncKeyState;assert.equal(get(17),0);f.event('keydown',{key:'Control',keyCode:17});assert.equal(get(17),-32767);assert.equal(get(17),-32768);f.event('keydown',{key:'Control',keyCode:17});assert.equal(get(17),-32768);f.event('keyup',{key:'Control',keyCode:17});assert.equal(get(17),0);f.event('keydown',{key:'Shift',keyCode:16});f.document.defaultView.dispatchEvent(new Event('blur'));assert.equal(get(16),1);assert.equal(get(16),0);f.api.dispose();assert.throws(()=>get(17),/disposed/);});
test('unavailable browser cursor preserves POINT bytes; actual pointer coordinates stay relative to game container',()=>{const f=fixture(),p=new Uint8Array(8).fill(165);assert.equal(f.api.hostServices.getCursorPos(p),false);assert.ok(p.every(n=>n===165));f.event('pointermove',{clientX:85.5,clientY:72.9});assert.equal(f.api.hostServices.getCursorPos(p),true);assert.deepEqual([...new Int32Array(p.buffer)],[-14,22]);f.api.dispose();});

const packed=(x,y)=>((y&65535)<<16)|(x&65535);
const application=()=>({flag2c:0,flag2d:0});
test('pagehide alone releases raw modifiers and cursor pull before the next page visit',()=>{
 const f=fixture(),{getAsyncKeyState,setCursorPos}=f.api.hostServices,drawn=[];
 f.api.watchPull(delta=>drawn.push(delta));
 f.event('pointermove',{pointerType:'mouse',clientX:120,clientY:85});
 assert.equal(setCursorPos(25,31),true);assert.deepEqual(f.api.pullDelta(),{x:5,y:-4});
 f.event('keydown',{key:'Control',keyCode:17});assert.equal(getAsyncKeyState(17),-32767);
 f.event('keydown',{key:'Shift',keyCode:16});
 f.document.defaultView.dispatchEvent(new Event('pagehide'));
 assert.equal(getAsyncKeyState(17),0);
 assert.equal(getAsyncKeyState(16),1,'one unobserved press edge survives just as it does on blur');
 assert.equal(getAsyncKeyState(16),0);
 assert.deepEqual(f.api.cursorPosition(),{x:20,y:35});assert.equal(f.api.cursorPull(),null);
 f.document.hidden=true;f.event('visibilitychange',{});
 assert.deepEqual(drawn,[{x:5,y:-4},null]);
 f.document.hidden=false;f.event('visibilitychange',{});f.document.defaultView.dispatchEvent(new Event('pageshow'));
 f.event('keydown',{key:'Control',keyCode:17});assert.equal(getAsyncKeyState(17),-32767);
 f.api.dispose();
});
function record(f,a,message,x=12,y=23){if(message===513)a.flag2c=1;if(message===514)a.flag2c=0;if(message===516)a.flag2d=1;if(message===517)a.flag2d=0;f.api.recordApplicationPointer(a,message,packed(x,y));}
test('application short tap preserves both sampled edges and their signed message positions',()=>{
 const f=fixture(),a=application();record(f,a,513,-12,23);record(f,a,514,45,-67);
 assert.deepEqual(f.api.sampleApplicationPointer(a,true,true),{left:1,right:0,doubleLeft:0,doubleRight:0,point:{x:-12,y:23}});
 assert.deepEqual(f.api.sampleApplicationPointer(a,true,true),{left:0,right:0,doubleLeft:0,doubleRight:0,point:{x:45,y:-67}});f.api.dispose();
});
test('two clicks preserve a sampled release between presses; nonadvancing reads do not consume input',()=>{
 const f=fixture(),a=application();for(const message of [513,514,513,514])record(f,a,message);
 assert.equal(f.api.sampleApplicationPointer(a,false,true).left,0);
 for(const left of [1,0,1,0]){const sample=f.api.sampleApplicationPointer(a,true,true);assert.equal(sample.left,left);sample.point.x=999;assert.equal(f.api.sampleApplicationPointer(a,false,true).point.x,12);}
 assert.equal(f.api.sampleApplicationPointer(a,true,true).left,0);f.api.dispose();
});
test('held drag follows live cursor after the press, while queued release retains its own point',()=>{
 const f=fixture(),a=application();record(f,a,513,10,20);f.api.sampleApplicationPointer(a,true,true);f.event('pointermove',{clientX:170,clientY:140});
 assert.deepEqual(f.api.sampleApplicationPointer(a,true,true),{left:1,right:0,doubleLeft:0,doubleRight:0,point:null});assert.deepEqual(f.api.cursorPosition(),{x:70,y:90});
 record(f,a,514,80,100);f.event('pointermove',{clientX:500,clientY:500});assert.deepEqual(f.api.sampleApplicationPointer(a,true,true),{left:0,right:0,doubleLeft:0,doubleRight:0,point:{x:80,y:100}});f.api.dispose();
});
test('left and right transitions retain FIFO combined state and are isolated by application',()=>{
 const f=fixture(),a=application(),b=application();for(const message of [513,516,514,517])record(f,a,message);
 assert.equal(f.api.sampleApplicationPointer(b,true,true),null);
 assert.deepEqual([0,1,2,3].map(()=>{const v=f.api.sampleApplicationPointer(a,true,true);return[v.left,v.right];}),[[1,0],[1,1],[0,1],[0,0]]);f.api.dispose();
});
test('inactive sampling and explicit cancellation discard stale presses without manufacturing a new press',()=>{
 const f=fixture(),a=application();record(f,a,513);record(f,a,514);assert.equal(f.api.sampleApplicationPointer(a,true,false),null);assert.equal(f.api.sampleApplicationPointer(a,true,true).left,0);
 record(f,a,513);f.api.cancelApplicationPointer(a);record(f,a,514);assert.equal(f.api.sampleApplicationPointer(a,true,true).left,0);
 record(f,a,513);f.document.defaultView.dispatchEvent(new Event('blur'));assert.equal(f.api.sampleApplicationPointer(a,true,true).left,0);f.api.dispose();
});
test('queued double-click pulses preserve FIFO position and clear only on the next advancing sample',()=>{
 const f=fixture(),a=application();record(f,a,513);record(f,a,514);f.api.recordApplicationPointer(a,515,packed(-3,8));record(f,a,514);f.api.recordApplicationPointer(a,518,packed(7,-2));
 assert.equal(f.api.sampleApplicationPointer(a,true,true).left,1);assert.equal(f.api.sampleApplicationPointer(a,true,true).left,0);
 const double=f.api.sampleApplicationPointer(a,true,true);assert.deepEqual(double,{left:0,right:0,doubleLeft:1,doubleRight:0,point:{x:-3,y:8}});assert.deepEqual(f.api.sampleApplicationPointer(a,false,true),double);
 assert.equal(f.api.sampleApplicationPointer(a,true,true).doubleLeft,0);assert.equal(f.api.sampleApplicationPointer(a,true,true).doubleRight,1);assert.equal(f.api.sampleApplicationPointer(a,true,true).doubleRight,0);f.api.dispose();
});

test('capture-loss cancellation invalidates every application queue without replaying held input',()=>{const f=fixture(),a=application(),b=application();record(f,a,513);record(f,b,516);f.api.cancelApplicationPointers();for(const app of[a,b])assert.deepEqual(f.api.sampleApplicationPointer(app,true,true),{left:0,right:0,doubleLeft:0,doubleRight:0,point:null});f.api.dispose();});
test('the cursor of a pointer inside a magnified window is the picture point shown there; elsewhere it is unchanged',()=>{
 const document=new EventTarget();document.defaultView=new EventTarget();let view=null;const container={ownerDocument:document,clientWidth:1024,clientHeight:768,getBoundingClientRect:()=>({left:8,top:8,width:512,height:384}),getAttribute:name=>name==='data-view-zoom'?view:null};
 const api=createBrowserApplicationInputPlatform({container}),at=(clientX,clientY)=>{const e=new Event('pointermove');Object.assign(e,{clientX,clientY});document.dispatchEvent(e);return api.cursorPosition();};
 assert.deepEqual(at(108,208),{x:200,y:400},'no view published: the container mapping');
 // Zoom 2, picture moved 300 left and 100 up, in a window at 2,48 that is 1020 wide and 900 tall (it may be taller than the fitted client).
 view='2 -300 -100 2 48 1020 900';
 assert.deepEqual(at(108,208),{x:2+Math.trunc((200-2+300)/2),y:48+Math.trunc((400-48+100)/2)});
 assert.deepEqual(at(108,8+440),{x:251,y:48+Math.trunc((880-48+100)/2)},'the part of the window below the fitted client is the picture too');
 assert.deepEqual(at(108,18),{x:200,y:20},'above the window (the caption and menu bar) nothing changes');
 view='1 0 0 2 48 1020 718';assert.deepEqual(at(108,208),{x:200,y:400});api.dispose();
});
test('a press the two-finger view takes ends with one abandoned release once the game saw it; other cancellations release plainly',()=>{
 const f=fixture(),a=application(),plain={left:0,right:0,doubleLeft:0,doubleRight:0,point:null};
 // The game saw the press; the view's cancellation, then its WM_CANCELMODE: one abandoned release, then plain samples.
 record(f,a,513);assert.equal(f.api.sampleApplicationPointer(a,true,true).left,1);
 f.api.cancelApplicationPointers(true);f.api.cancelApplicationPointer(a);
 assert.deepEqual(f.api.sampleApplicationPointer(a,true,true),{...plain,abandoned:true});assert.deepEqual(f.api.sampleApplicationPointer(a,true,true),plain);
 // Taken before any update saw it: the press is discarded and there is nothing to abandon.
 record(f,a,513);f.api.cancelApplicationPointers(true);assert.deepEqual(f.api.sampleApplicationPointer(a,true,true),plain);
 // A right press (Lift) is abandoned the same way, and a press made after it waits behind the abandoned release.
 record(f,a,516);assert.equal(f.api.sampleApplicationPointer(a,true,true).right,1);f.api.cancelApplicationPointers(true);a.flag2d=0;record(f,a,513);
 assert.deepEqual(f.api.sampleApplicationPointer(a,true,true),{...plain,abandoned:true});assert.equal(f.api.sampleApplicationPointer(a,true,true).left,1);record(f,a,514);f.api.sampleApplicationPointer(a,true,true);
 // Lost capture, a blur and the game's inactive sampling stay plain cancellations.
 record(f,a,513);f.api.sampleApplicationPointer(a,true,true);f.api.cancelApplicationPointers();assert.deepEqual(f.api.sampleApplicationPointer(a,true,true),plain);
 record(f,a,513);f.api.sampleApplicationPointer(a,true,true);f.document.defaultView.dispatchEvent(new Event('blur'));assert.deepEqual(f.api.sampleApplicationPointer(a,true,true),plain);
 record(f,a,513);f.api.sampleApplicationPointer(a,true,true);f.api.cancelApplicationPointers(true);assert.equal(f.api.sampleApplicationPointer(a,true,false),null);assert.deepEqual(f.api.sampleApplicationPointer(a,true,true),plain);
 f.api.dispose();
});
