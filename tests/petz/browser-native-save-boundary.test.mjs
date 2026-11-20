import test from 'node:test';import assert from 'node:assert/strict';
import {createBrowserNativeSaveBoundary} from '../../web/petz/browser-native-save-boundary.js';
import {createBrowserMessagePlatform} from '../../web/petz/browser-message-platform.js';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
for(const initiallyRunning of [true,false])for(const fails of [true,false])test(`save awaits commit and restores running=${initiallyRunning}, failure=${fails}`,async()=>{
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),jobs=new Map(),received=[];let serial=0,running=initiallyRunning,inputSuspended=false;
 const messages=createBrowserMessagePlatform(heap,{now:()=>0,getCursorPosition:()=>({x:0,y:0}),schedule:fn=>{jobs.set(++serial,fn);return serial;},cancel:id=>jobs.delete(id)}),hwnd=messages.createWindow(m=>received.push(m.wParam));let refocused=0;const focused={isConnected:true,focus:()=>{assert.equal(inputSuspended,true);refocused++;}},container={inert:false,ownerDocument:{activeElement:focused},contains:element=>element===focused};
 const boundary=createBrowserNativeSaveBoundary({container,messages,input:{suspend:()=>{inputSuspended=true;return()=>inputSuspended=false;}},isRunning:()=>running,start:()=>running=true,stop:()=>running=false});
 let finish;const pending=new Promise((resolve,reject)=>finish=fails?reject:resolve),error=Error('commit failed');messages.hostServices.postMessageA(hwnd,0x111,1,0);
 const operation=boundary.run(()=>pending);assert.equal(boundary.saving,true);assert.equal(container.inert,true);assert.equal(running,false);assert.equal(inputSuspended,true);assert.equal(jobs.size,0);
 messages.hostServices.postMessageA(hwnd,0x111,2,0);await assert.rejects(boundary.run(()=>{}),/already in progress/);assert.deepEqual(received,[]);
 finish(fails?error:17);if(fails)await assert.rejects(operation,e=>e===error);else assert.equal(await operation,17);
 assert.equal(boundary.saving,false);assert.equal(container.inert,false);assert.equal(running,initiallyRunning);assert.equal(inputSuspended,false);assert.equal(refocused,1);
 while(jobs.size){const [id,fn]=jobs.entries().next().value;jobs.delete(id);fn();}assert.deepEqual(received,[1,2]);messages.dispose();
});
