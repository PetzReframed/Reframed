import test from 'node:test';import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';
import {createNativeApplicationStorage} from '../../web/petz/native-application-construction.js';
import {createNativeApplicationMessages} from '../../web/petz/native-application-messages.js';
import {createNativeShellStorage} from '../../web/petz/native-shell-construction.js';
import {createNativeApplicationCaseMessages} from '../../web/petz/native-application-case-messages.js';
import {createNativeApplicationUpdate} from '../../web/petz/native-application-update.js';
import {createBrowserMessagePlatform} from '../../web/petz/browser-message-platform.js';
import {createBrowserApplicationInputPlatform} from '../../web/petz/browser-application-input-platform.js';
const packed=(x,y)=>((y&65535)<<16)|(x&65535);
function fixture(){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),app=createNativeApplicationStorage(heap.registerStaticStorage(new Uint8Array(0x48))),shell=createNativeShellStorage(heap.registerStaticStorage(new Uint8Array(0x764))),options=createNativeHeapRecordViews(heap,heap.registerStaticStorage(new Uint8Array(0x200))).record(0,0x200);
 const document=new EventTarget();document.defaultView=new EventTarget();const input=createBrowserApplicationInputPlatform({container:{ownerDocument:document,getBoundingClientRect:()=>({left:0,top:0})}});
 const point={x:700,y:500},samples=[],delivered=[],jobs=new Map();let time=0,id=0;
 const world={getShlGlobals:()=>shell,getNativeApplicationGlobals:()=>options,global66a810:{field38:0},getNativeApplicationMessageStackBytes:n=>new Uint8Array(n),getNativeApplicationCaseMessageStackBytes:n=>new Uint8Array(n),defWindowProcA:()=>0,
 getNativeApplicationInputScratch:()=>new Uint8Array(32),getCursorPos:p=>Object.assign(p,point),clientToScreen:(_h,p)=>Object.assign(p,{x:10,y:20}),getClientRect:(_h,r)=>Object.assign(r,{left:0,top:0,right:800,bottom:600}),offsetRect:(r,x,y)=>{r.left+=x;r.right+=x;r.top+=y;r.bottom+=y;},setCapture:()=>{},releaseCapture:()=>{},
 recordNativeApplicationPointerInput:(a,_h,m,lp)=>input.recordApplicationPointer(a,m,lp),sampleNativeApplicationPointerInput:(a,advance,active)=>input.sampleApplicationPointer(a,advance,active),cancelNativeApplicationPointerInput:a=>input.cancelApplicationPointer(a)};
 Object.assign(world,createNativeApplicationCaseMessages(world).hostServices);
 const native=createNativeApplicationMessages(world),prelude=createNativeApplicationUpdate(world),messages=createBrowserMessagePlatform(heap,{now:()=>time,getCursorPosition:()=>point,schedule:(fn,delay)=>{jobs.set(++id,{fn,delay});return id;},cancel:k=>jobs.delete(k)});
 const snapshot=()=>[shell.flag2da,shell.flag2db,shell.flag2ee,shell.flag2ef,shell.field2f8,shell.field2fc];
 const hwnd=messages.createWindow(m=>{delivered.push(m.message);if(m.message===0x113){prelude.inputPrelude(app,true);samples.push(snapshot());}else native.dispatch(app,hwnd,m.message,m.wParam,m.lParam);});Object.assign(shell,{flag28:1,field540:hwnd,field2bc:3,field2c0:4});
 messages.hostServices.setTimer(hwnd,1003,50,null);
 return{app,shell,input,world,prelude,snapshot,samples,delivered,post:(m,x=40,y=60)=>messages.hostServices.postMessageA(hwnd,m,0,packed(x,y)),run:()=>{const [key,job]=jobs.entries().next().value;jobs.delete(key);job.fn();},time:t=>time=t,close(){messages.dispose();input.dispose();assert.equal(heap.stackDiagnostics().frames,0);}};
}
test('accepted short tap survives posted-message draining with its own client points and no extra update',()=>{
 const f=fixture();try{f.post(513,-12,23);f.post(514,45,-67);f.time(50);f.run();f.run();assert.equal(f.samples.length,0);f.run();f.time(100);f.run();
 assert.deepEqual(f.delivered,[513,514,0x113,0x113]);assert.deepEqual(f.samples,[[1,0,0,0,-15,19],[0,1,0,0,42,-71]]);
 }finally{f.close();}
});
test('two rapid taps retain their intervening release and do not consume on nonadvance',()=>{
 const f=fixture();try{for(const m of[513,514,513,514])f.post(m);for(let i=0;i<4;i++)f.run();
 for(let i=1;i<=4;i++){f.time(i*50);f.run();const before=f.snapshot();f.prelude.inputPrelude(f.app,false);assert.deepEqual(f.snapshot(),before);}
 assert.deepEqual(f.samples.map(s=>s.slice(0,2)),[[1,0],[0,1],[1,0],[0,1]]);
 }finally{f.close();}
});
test('inactive native sampling discards queued presses and keeps them cancelled after reactivation',()=>{
 const f=fixture();try{f.post(513);f.post(514);f.run();f.run();f.shell.flag28=0;f.shell.field274=2;f.time(50);f.run();f.shell.flag28=1;f.time(100);f.run();assert.deepEqual(f.samples.map(s=>s.slice(0,2)),[[0,0],[0,0]]);
 }finally{f.close();}
});
test('native double-click pulse waits for prior queued edges and lasts one advancing update',()=>{
 const f=fixture();try{for(const m of[513,514,515,514])f.post(m);for(let i=0;i<4;i++)f.run();for(let i=1;i<=4;i++){f.time(i*50);f.run();}
 assert.deepEqual(f.samples.map(s=>s.slice(0,4)),[[1,0,0,0],[0,1,0,0],[0,0,1,0],[0,0,0,1]]);
 }finally{f.close();}
});

test('ordered cancellation retires a press already posted but not yet sampled',()=>{const f=fixture();try{f.post(513);f.post(31);f.time(50);f.run();f.run();f.run();assert.deepEqual(f.delivered,[513,31,0x113]);assert.deepEqual(f.samples[0].slice(0,4),[0,0,0,0]);assert.equal(f.app.flag2c,0);}finally{f.close();}});
test('a new press after ordered cancellation remains a valid fresh edge',()=>{const f=fixture();try{f.post(513);f.post(31);f.post(513,90,110);f.time(50);f.run();f.run();f.run();f.run();assert.deepEqual(f.delivered,[513,31,513,0x113]);assert.deepEqual(f.samples,[[1,0,0,0,87,106]]);}finally{f.close();}});
