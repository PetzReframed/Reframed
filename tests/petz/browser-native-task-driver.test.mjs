import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createBrowserMessagePlatform} from '../../web/petz/browser-message-platform.js';
import {createBrowserNativeSaveBoundary} from '../../web/petz/browser-native-save-boundary.js';
import {createBrowserNativePetPersistence} from '../../web/petz/browser-native-pet-persistence.js';
import {createBrowserNativeTaskDriver} from '../../web/petz/browser-native-task-driver.js';
import {runNativeTask} from '../../web/petz/native-runtime-continuation.js';
import {TEST_PETS} from './test-pets.js';
async function fixture(){
 const jobs=new Map(),events=[],commits=[];let serial=0,running=true;
 const memory=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)});
 const messages=createBrowserMessagePlatform(memory,{now:()=>0,getCursorPosition:()=>({x:0,y:0}),schedule:fn=>{jobs.set(++serial,fn);return serial;},cancel:id=>jobs.delete(id)});
 const container={inert:false},boundary=createBrowserNativeSaveBoundary({container,messages,input:{suspend:()=>{events.push('input suspend');return()=>events.push('input resume');}},isRunning:()=>running,stop:()=>{running=false;},start:()=>{running=true;}});
 const persistence=await createBrowserNativePetPersistence({store:{loadFiles:async()=>[],commit:request=>new Promise((resolve,reject)=>commits.push({request,resolve,reject}))},filesystem:{mountFile:file=>events.push('mount:'+file.path)},now:()=>1000});
 const errors=[],driver=createBrowserNativeTaskDriver({messages,boundary,persistence,resolveRetry:async()=>4,handleError:error=>{events.push('handle');throw error;},onFailure:error=>errors.push(error)});
 const pump=()=>{const [id,fn]=jobs.entries().next().value; jobs.delete(id);fn();};
 return{messages,boundary,container,driver,events,commits,jobs,pump,errors};
}
// The save of the test male cat.
const write={kind:'write',name:TEST_PETS.maleCat.name,relativePath:`\\Adopted Petz\\${TEST_PETS.maleCat.name}.pet`,bytes:new Uint8Array([1,2])};
const commit=c=>c.resolve({id:1,key:'sire.pet',path:write.relativePath,stat:{ctime:1,mtime:1}});
test('WndProc returns before durable save; native tail and Exit resume once after commit',async()=>{
 const f=await fixture();let request,inside=false;const close={};
 const hwnd=f.messages.createWindow(()=>{inside=true;request=runNativeTask((function*(){f.events.push('native begin');assert.equal(yield write,true);f.events.push('native tail');f.messages.deferCloseContinuation(close,()=>f.events.push('close'));return 9;})());f.driver.queue(request);inside=false;});
 f.messages.hostServices.postMessageA(hwnd,0x113,1,0);f.pump();assert.equal(f.commits.length,0);f.pump();assert.equal(inside,false);assert.equal(f.commits.length,1);assert.equal(f.container.inert,true);assert.equal(f.jobs.size,0);assert.throws(()=>f.messages.hostServices.peekMessageA(new Uint8Array(28),null,0,0,0),/outside/);
 commit(f.commits[0]);assert.equal(await f.driver.completion(request),9);assert.equal(f.container.inert,false);assert.deepEqual(f.events,['native begin','input suspend','mount:'+write.relativePath,'native tail','input resume']);f.pump();assert.equal(f.events.at(-1),'close');f.messages.dispose();
});
test('failed transaction retries while native stack stays owned and mounts only committed bytes',async()=>{
 const f=await fixture();let count=0;const request=runNativeTask((function*(){count++;if(!(yield write)){assert.equal(yield {kind:'retry-dialog'},4);assert.equal(yield write,true);}count++;return true;})());f.driver.queue(request);f.pump();f.commits[0].reject(Error('quota'));await new Promise(r=>setImmediate(r));assert.equal(f.commits.length,2);assert.equal(count,1);assert.equal(f.container.inert,true);assert.equal(f.events.filter(x=>x.startsWith('mount')).length,0);commit(f.commits[1]);assert.equal(await f.driver.completion(request),true);assert.equal(count,2);f.messages.dispose();
});
test('unsupported platform intent unwinds native owner then routes the actual error',async()=>{
 const f=await fixture();let released=0;const request=runNativeTask((function*(){try{yield {kind:'unknown'};}finally{released++;}})());f.driver.queue(request);f.pump();await assert.rejects(f.driver.completion(request),/Unknown native save intent/);assert.equal(released,1);assert.equal(f.events.filter(x=>x==='handle').length,1);assert.equal(f.errors.length,1);assert.equal(f.boundary.saving,false);f.messages.dispose();
});

test('posted input remains queued while native continuation owns the boundary',async()=>{
 const f=await fixture(),delivered=[];const hwnd=f.messages.createWindow(message=>delivered.push(message.message));
 const request=runNativeTask((function*(){yield write;const raw=new Uint8Array(28);assert.equal(f.messages.hostServices.peekMessageA(raw,null,0,0,0),true);assert.equal(new DataView(raw.buffer).getUint32(4,true),0x201);return 1;})());
 f.driver.queue(request);f.pump();f.messages.hostServices.postMessageA(hwnd,0x201,1,0);f.messages.hostServices.postMessageA(hwnd,0x202,0,0);assert.equal(f.jobs.size,0);assert.deepEqual(delivered,[]);commit(f.commits[0]);await f.driver.completion(request);f.pump();f.pump();assert.deepEqual(delivered,[0x201,0x202]);f.messages.dispose();
});

test('public save queued before deferred native start snapshots actors only after committed retirement',async()=>{const f=await fixture(),actors=['retiring pet'];const request=runNativeTask((function*(){yield write;actors.splice(0,1);return 8;})());f.driver.queue(request);assert.ok(f.driver.completion(request) instanceof Promise,'queued ownership needs a completion before the deferred turn');let snapshot=null;const saved=f.driver.runWhenIdle(()=>f.boundary.run(()=>{snapshot=[...actors];return 'saved';}));assert.equal(snapshot,null);assert.equal(f.boundary.saving,false);f.pump();assert.equal(f.commits.length,1);assert.equal(snapshot,null);commit(f.commits[0]);assert.equal(await saved,'saved');assert.deepEqual(snapshot,[]);assert.equal(f.container.inert,false);f.messages.dispose();});

test('public close during active write joins Exit queued by the native tail after ownership release',async()=>{const f=await fixture(),exit={};let confirmations=0;const request=runNativeTask((function*(){yield write;f.events.push('retire actor');f.messages.deferCloseContinuation(exit,()=>assert.fail('public close already joined Exit'));})());f.driver.queue(request);f.pump();const closed=f.driver.runWhenIdle(()=>{assert.equal(f.boundary.saving,false);assert.equal(f.messages.pendingCloseContinuation(),exit);f.messages.claimCloseContinuation(exit);return f.boundary.run(async()=>{confirmations++;assert.equal(f.container.inert,true);f.events.push('cleanup');f.messages.retireCloseContinuation(exit);return true;});});assert.equal(confirmations,0);commit(f.commits[0]);assert.equal(await closed,true);assert.equal(confirmations,1);assert.ok(f.events.indexOf('cleanup')>f.events.indexOf('retire actor'));assert.equal(f.messages.pendingCloseContinuation(),null);assert.equal(f.jobs.size,0);f.messages.dispose();});
test('native task failure rejects waiting public action without running cleanup or roster snapshots',async()=>{const f=await fixture(),error=Error('native owner contract');let publicCalls=0;const request=runNativeTask((function*(){yield write;throw error;})());f.driver.queue(request);const action=f.driver.runWhenIdle(()=>{publicCalls++;});f.pump();commit(f.commits[0]);await assert.rejects(action,e=>e===error);assert.equal(publicCalls,0);assert.deepEqual(f.errors,[error]);assert.equal(f.boundary.saving,false);f.messages.dispose();});
test('public operation acquires idle ownership synchronously and duplicate queue retains one completion',async()=>{const f=await fixture();let started=false;assert.equal(f.driver.runWhenIdle(()=>{started=true;return 4;}),4);assert.equal(started,true);const request=runNativeTask((function*(){yield write;return 6;})());assert.equal(f.driver.queue(request),true);const completion=f.driver.completion(request);assert.equal(f.driver.queue(request),false);assert.equal(f.driver.completion(request),completion);f.pump();assert.equal(f.commits.length,1);commit(f.commits[0]);assert.equal(await completion,6);f.messages.dispose();});
