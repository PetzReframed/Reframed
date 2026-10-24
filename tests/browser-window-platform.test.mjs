import test from 'node:test';import assert from 'node:assert/strict';
import {createBrowserWindowPlatform} from '../web/browser-window-platform.js';
import {createNativeRuntimeMemory} from '../web/native-runtime-memory.js';
import {createNativeApplicationUpdate} from '../web/native-application-update.js';
import {createNativeShellStorage} from '../web/native-shell-construction.js';
function fixture(){const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(0xa5)}),platform=createBrowserWindowPlatform(heap),hwnd={},element={style:{}},paints=[];let viewport={left:0,top:0,right:800,bottom:600};const rect={left:10,top:20,right:310,bottom:220};platform.bindWindow(hwnd,{element,rect,viewport:()=>viewport,repaint:h=>paints.push(h)});const placement=heap.registerStaticStorage(new Uint8Array(48).fill(0xa5)),data=new DataView(placement.buffer);data.setUint32(0,44,true);return{heap,platform,host:platform.hostServices,hwnd,element,paints,placement,data,viewport:v=>{viewport=v;}};}
test('placement copies exact44 bytes and validates length without touching failed output',()=>{
 const f=fixture();assert.equal(f.host.getWindowPlacement(f.hwnd,f.placement),true);assert.deepEqual(Array.from(new Int32Array(f.placement.buffer,0,11)),[44,0,1,-1,-1,0,0,10,20,310,220]);assert.ok(f.placement.slice(44).every(n=>n===0xa5));
 f.data.setUint32(0,43,true);const before=f.placement.slice();assert.equal(f.host.getWindowPlacement(f.hwnd,f.placement),false);assert.deepEqual(f.placement,before);assert.equal(f.host.getWindowPlacement({},f.placement),false);
});
test('hide/restore and maximize change actual container style while retaining normal rectangle',()=>{
 const f=fixture();assert.equal(f.host.showWindow(f.hwnd,0),true);assert.equal(f.element.style.display,'none');assert.equal(f.host.showWindow(f.hwnd,3),false);assert.equal(f.element.style.width,'800px');assert.equal(f.host.getWindowPlacement(f.hwnd,f.placement),true);assert.equal(f.data.getUint32(8,true),3);assert.equal(f.data.getInt32(36,true),310);
 f.viewport({left:5,top:6,right:905,bottom:706});const out=f.heap.registerStaticStorage(new Uint8Array(16));assert.equal(f.host.getWindowRect(f.hwnd,out),true);assert.deepEqual(Array.from(new Int32Array(out.buffer)),[5,6,905,706]);
 f.host.showWindow(f.hwnd,9);assert.equal(f.element.style.left,'10px');assert.equal(f.element.style.height,'200px');
});
test('native replacement rectangle is copied and only fully displaced placement is recovered',()=>{
 const f=fixture();f.host.getWindowPlacement(f.hwnd,f.placement);for(const[o,v]of[[28,900],[32,700],[36,1200],[40,900]])f.data.setInt32(o,v,true);
 assert.equal(f.host.setWindowPlacement(f.hwnd,f.placement),true);assert.equal(f.element.style.left,'500px');assert.equal(f.element.style.top,'400px');assert.equal(f.data.getInt32(28,true),900,'input is never rewritten');
 for(const[o,v]of[[28,-20],[32,10],[36,280],[40,210]])f.data.setInt32(o,v,true);f.host.setWindowPlacement(f.hwnd,f.placement);assert.equal(f.element.style.left,'-20px');
});
test('UpdateWindow paints invalidated owner synchronously, retaining invalidation on failure',()=>{
 const f=fixture();assert.equal(f.host.updateWindow(f.hwnd),true);assert.deepEqual(f.paints,[]);f.platform.invalidate(f.hwnd);f.host.updateWindow(f.hwnd);f.host.updateWindow(f.hwnd);assert.deepEqual(f.paints,[f.hwnd]);
 const bad={},error=Error('paint');let count=0;f.platform.bindWindow(bad,{element:{style:{}},rect:{left:0,top:0,right:10,bottom:10},viewport:()=>({left:0,top:0,right:50,bottom:50}),repaint:()=>{count++;throw error;}});f.platform.invalidate(bad);assert.throws(()=>f.host.updateWindow(bad),e=>e===error);assert.throws(()=>f.host.updateWindow(bad),e=>e===error);assert.equal(count,2);
 assert.equal(f.platform.unbindWindow(bad),true);assert.equal(f.host.updateWindow(bad),false);
});
test('minimized placement skips geometry consumers and unsupported flags remain explicit',()=>{
 const f=fixture();f.host.showWindow(f.hwnd,2);f.host.getWindowPlacement(f.hwnd,f.placement);assert.equal(f.data.getUint32(8,true),2);assert.equal(f.element.style.display,'none');assert.throws(()=>f.host.getWindowRect(f.hwnd,f.placement),/nonminimized/);
 f.data.setUint32(4,1,true);assert.throws(()=>f.host.setWindowPlacement(f.hwnd,f.placement),/flags0/);assert.throws(()=>f.host.showWindow(f.hwnd,6),/supported/);
});

test('client coordinates follow live placement and maximize bounds in shared POINT and RECT storage',()=>{
 const f=fixture(),raw=f.heap.registerStaticStorage(new Uint8Array(28).fill(0xa5)),d=new DataView(raw.buffer),point=raw.subarray(4,12),rect=raw.subarray(8,24);
 d.setInt32(4,-25,true);d.setInt32(8,-50,true);assert.equal(f.host.clientToScreen(f.hwnd,point),true);assert.deepEqual([d.getInt32(4,true),d.getInt32(8,true)],[-15,-30]);
 f.host.showWindow(f.hwnd,3);f.viewport({left:-200,top:-100,right:700,bottom:600});
 d.setInt32(4,5,true);d.setInt32(8,6,true);f.host.clientToScreen(f.hwnd,point);assert.deepEqual([d.getInt32(4,true),d.getInt32(8,true)],[-195,-94]);
 f.host.getClientRect(f.hwnd,rect);f.host.offsetRect(rect,-200,-100);assert.deepEqual(Array.from(new Int32Array(raw.buffer,8,4)),[-200,-100,700,600]);assert.ok(raw.subarray(0,4).every(n=>n===0xa5));assert.ok(raw.subarray(24).every(n=>n===0xa5));
 const before=raw.slice();f.platform.unbindWindow(f.hwnd);assert.equal(f.host.clientToScreen(f.hwnd,point),false);assert.equal(f.host.getClientRect(f.hwnd,rect),false);assert.deepEqual(raw,before);
});

test('native application input uses owned client geometry after a window moves',()=>{
 const f=fixture(),shell=createNativeShellStorage(f.heap.hostServices.allocateNativePetConstruction(0x764)),app={flag2c:1,flag2d:0,flag2e:1,flag2f:0};shell.field540=f.hwnd;shell.flag28=1;shell.field550=0;shell.flag554=0;shell.field2bc=2;shell.field2c0=3;
 const world={...f.host,getShlGlobals:()=>shell,getNativeApplicationInputScratch:()=>new Uint8Array(32),getCursorPos:p=>{p.x=50;p.y=60;return true;}},api=createNativeApplicationUpdate(world);
 api.inputPrelude(app,true);assert.deepEqual([shell.field2f8,shell.field2fc,shell.flag2da,app.flag2e],[38,37,1,0]);
 f.host.getWindowPlacement(f.hwnd,f.placement);for(const [at,n]of [[28,-20],[32,-30],[36,280],[40,170]])f.data.setInt32(at,n,true);f.host.setWindowPlacement(f.hwnd,f.placement);api.inputPrelude(app,true);assert.deepEqual([shell.field2f8,shell.field2fc],[68,87]);
});

test('native non-erasing invalidation repaints only a live intersecting window and coalesces requests',()=>{const f=fixture(),rect=f.heap.registerStaticStorage(new Uint8Array(16)),d=new Int32Array(rect.buffer);d.set([500,500,510,510]);assert.equal(f.host.invalidateRect(f.hwnd,rect,0),true);f.host.updateWindow(f.hwnd);assert.equal(f.paints.length,0);d.set([1,1,5,5]);f.host.invalidateRect(f.hwnd,rect,0);f.host.invalidateRect(f.hwnd,rect,0);assert.equal(f.paints.length,0);f.host.updateWindow(f.hwnd);assert.deepEqual(f.paints,[f.hwnd]);assert.equal(f.host.invalidateRect({},rect,0),false);assert.throws(()=>f.host.invalidateRect(f.hwnd,rect,1),/non-erasing/);});
