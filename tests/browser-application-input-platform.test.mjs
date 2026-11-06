import test from 'node:test';import assert from 'node:assert/strict';
import {createBrowserApplicationInputPlatform} from '../web/browser-application-input-platform.js';
function fixture(){const document=new EventTarget();document.defaultView=new EventTarget();const container={ownerDocument:document,getBoundingClientRect:()=>({left:100,top:50})};const api=createBrowserApplicationInputPlatform({container});const event=(type,values)=>{const e=new Event(type);Object.assign(e,values);document.dispatchEvent(e);};return{document,api,event};}
test('virtual key high bit tracks down state while its low bit is consumed once per observed press',()=>{const f=fixture(),get=f.api.hostServices.getAsyncKeyState;assert.equal(get(17),0);f.event('keydown',{key:'Control',keyCode:17});assert.equal(get(17),-32767);assert.equal(get(17),-32768);f.event('keydown',{key:'Control',keyCode:17});assert.equal(get(17),-32768);f.event('keyup',{key:'Control',keyCode:17});assert.equal(get(17),0);f.event('keydown',{key:'Shift',keyCode:16});f.document.defaultView.dispatchEvent(new Event('blur'));assert.equal(get(16),1);assert.equal(get(16),0);f.api.dispose();assert.throws(()=>get(17),/disposed/);});
test('unavailable browser cursor preserves POINT bytes; actual pointer coordinates stay relative to game container',()=>{const f=fixture(),p=new Uint8Array(8).fill(165);assert.equal(f.api.hostServices.getCursorPos(p),false);assert.ok(p.every(n=>n===165));f.event('pointermove',{clientX:85.5,clientY:72.9});assert.equal(f.api.hostServices.getCursorPos(p),true);assert.deepEqual([...new Int32Array(p.buffer)],[-14,22]);f.api.dispose();});

const packed=(x,y)=>((y&65535)<<16)|(x&65535);
const application=()=>({flag2c:0,flag2d:0});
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
