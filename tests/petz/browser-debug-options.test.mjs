import test from 'node:test';
import assert from 'node:assert/strict';
import {createBrowserDebugOptions,createBrowserDebugPauseBoundary,runBrowserDebugStep} from '../../web/petz/browser-debug-options.js';
import {createNativeApplicationWindowProcedure} from '../../web/petz/native-application-window-procedure.js';
import {createBrowserMessagePlatform} from '../../web/petz/browser-message-platform.js';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeShellStorage} from '../../web/petz/native-shell-construction.js';
import {createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';
import {createBrowserNativeRuntimeLoop} from '../../web/petz/browser-native-runtime-loop.js';
import {createNativeShellTimer} from '../../web/petz/native-shell-timer.js';
import {createBrowserNativeSaveBoundary} from '../../web/petz/browser-native-save-boundary.js';
import {createBrowserNativeTaskDriver} from '../../web/petz/browser-native-task-driver.js';
import {createBrowserNativePetPersistence} from '../../web/petz/browser-native-pet-persistence.js';
import {runNativeTask} from '../../web/petz/native-runtime-continuation.js';
import {TEST_PETS} from './test-pets.js';
// The pet whose save the debug step writes: the test male cat, by its file name and its storage key.
const CAT=TEST_PETS.maleCat.name,CAT_FILE=`\\Adopted Petz\\${CAT}.pet`;

function fixture(){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),shell=createNativeShellStorage(heap.hostServices.allocateNativePetConstruction(0x764)),views=createNativeHeapRecordViews(heap,heap.hostServices.allocateNativePetConstruction(0x64));views.pointers.add(0);views.pointers.add(0x1c);const application=views.record(0,0x64);application.field1c=heap.hostServices.allocateNativePetConstruction(4);shell.field544=null;
 const lifecycle={field34:3,flag29:0},world={...heap.hostServices,getShlGlobals:()=>shell,getPetLifecycleGlobals:()=>lifecycle,nativeTimerCountdownDiagnostic:()=>{}},jobs=new Map();let id=0,busy=false,state='initialized';
 const loop=createBrowserNativeRuntimeLoop({world,application,shell,now:()=>0,getCursorPosition:()=>({x:0,y:0}),schedule:fn=>{jobs.set(++id,fn);return id;},cancel:id=>jobs.delete(id)}),timer=createNativeShellTimer({...world,...loop.hostServices});
 const snapshot=()=>({state,tick:shell.field368,loop:loop.diagnostics(),stack:heap.stackDiagnostics()}),debug=createBrowserDebugOptions({snapshot,start:loop.start,stop:loop.stop,step:()=>timer.dispatch(application),isBusy:()=>busy});
 return{heap,shell,application,lifecycle,world,loop,jobs,debug,setBusy:v=>busy=v,setState:v=>state=v};
}
test('pause/resume use the actual native timer owner; one step honors its native countdown',async()=>{
 const f=fixture();f.loop.start();assert.equal(f.jobs.size,1);assert.equal(f.debug.status().canPause,true);
 await f.debug.pause();assert.equal(f.jobs.size,0);assert.equal(f.debug.status().canStep,true);assert.equal(f.lifecycle.field34,3);
 await f.debug.step();assert.equal(f.lifecycle.field34,2);assert.equal(f.shell.field368,0,'native countdown may consume a timer without a world tick');assert.equal(f.jobs.size,0);assert.equal(f.debug.status().paused,true);
 await f.debug.resume();assert.equal(f.jobs.size,1);await assert.rejects(f.debug.step(),/Pause the simulation/);f.loop.dispose();
});
test('initialization, failure and caller-owned save/modal boundaries disable mutations',async()=>{
 const f=fixture();f.setBusy(true);assert.equal(f.debug.status().canResume,false);await assert.rejects(f.debug.resume(),/busy/);assert.equal(f.jobs.size,0);f.setBusy(false);
 for(const state of ['prepared','initializing','failed','closing','closed']){f.setState(state);assert.equal(f.debug.status().ready,false);await assert.rejects(f.debug.resume(),/initialized/);await assert.rejects(f.debug.step(),/initialized/);}f.loop.dispose();
});
test('an asynchronous native step excludes reentry and releases its control lock on failure',async()=>{
 let release,running=false,tick=8;const failure=Error('native save failed'),debug=createBrowserDebugOptions({snapshot:()=>({state:'initialized',tick,loop:{running}}),start:()=>running=true,stop:()=>running=false,step:()=>new Promise((_resolve,reject)=>{release=()=>reject(failure);})});
 const pending=debug.step();assert.equal(debug.status().pending,'step');assert.equal(debug.status().canStep,false);await assert.rejects(debug.resume(),/busy/);release();await assert.rejects(pending,e=>e===failure);assert.equal(debug.status().pending,null);assert.equal(debug.status().paused,true);assert.equal(tick,8);await debug.resume();assert.equal(running,true);
});
test('diagnostics are detached serializable observations and unsupported stepping stays unavailable',async()=>{
 const source={state:'initialized',tick:120,scene:'Kitchen',actors:42,stack:{frames:0},loop:{running:false}},debug=createBrowserDebugOptions({snapshot:()=>source,start:()=>{},stop:()=>{}}),status=debug.status();status.runtime.stack.frames=9;assert.equal(source.stack.frames,0);assert.equal(status.canStep,false);await assert.rejects(debug.step(),/unavailable/);const text=JSON.parse(debug.diagnosticsText());assert.equal(text.runtime.tick,120);assert.equal(text.runtime.stack.frames,0);assert.equal(text.runtime.scene,'Kitchen');
});

test('room geometry visibility is live and can change while running or paused without a timer step',async()=>{
 let shown=false,running=true,tick=17;const writes=[],debug=createBrowserDebugOptions({snapshot:()=>({state:'initialized',tick,loop:{running}}),start:()=>running=true,stop:()=>running=false,step:()=>tick++,geometry:{shown:()=>shown,set:value=>{shown=value;writes.push(value);}}});
 assert.equal(debug.status().geometry,false);assert.equal(debug.status().canSetGeometry,true);
 assert.equal((await debug.setGeometry(true)).geometry,true);assert.equal(running,true);assert.equal(tick,17);
 await debug.pause();assert.equal((await debug.setGeometry(false)).geometry,false);assert.equal(running,false);assert.equal(tick,17);
 shown=true;assert.equal(JSON.parse(debug.diagnosticsText()).geometry,true,'diagnostics read current presentation state');assert.deepEqual(writes,[true,false]);
});

test('a pending geometry change excludes pause and step, then releases its lock after failure',async()=>{
 let rejectChange,busy=false;const failure=Error('overlay unavailable'),debug=createBrowserDebugOptions({snapshot:()=>({state:'initialized',loop:{running:false}}),start(){},stop(){},step(){},isBusy:()=>busy,geometry:{shown:()=>false,set:()=>new Promise((_resolve,reject)=>{rejectChange=reject;})}});
 const changing=debug.setGeometry(true);assert.equal(debug.status().pending,'geometry');assert.equal(debug.status().canSetGeometry,false);
 await assert.rejects(debug.setGeometry(false),/busy/);await assert.rejects(debug.step(),/busy/);await assert.rejects(debug.resume(),/busy/);
 rejectChange(failure);await assert.rejects(changing,error=>error===failure);assert.equal(debug.status().pending,null);assert.equal(debug.status().geometry,false);assert.equal(debug.status().canSetGeometry,true);
 busy=true;await assert.rejects(debug.setGeometry(true),/busy/);
});

test('geometry control rejects unavailable, invalid and uninitialized requests before writing',async()=>{
 const base={snapshot:()=>({state:'initialized',loop:{running:true}}),start(){},stop(){}},unavailable=createBrowserDebugOptions(base);
 assert.equal(unavailable.status().geometry,null);assert.equal(unavailable.status().canSetGeometry,false);await assert.rejects(unavailable.setGeometry(true),/unavailable/);
 let writes=0;const geometry={shown:()=>false,set:()=>writes++},debug=createBrowserDebugOptions({...base,geometry});
 for(const value of [1,'true',null,undefined])await assert.rejects(debug.setGeometry(value),/boolean/);
 for(const state of ['prepared','initializing','failed','closing','closed']){
  const notReady=createBrowserDebugOptions({...base,snapshot:()=>({state}),geometry});assert.equal(notReady.status().canSetGeometry,false);await assert.rejects(notReady.setGeometry(true),/initialized/);
 }
 assert.equal(writes,0);assert.throws(()=>createBrowserDebugOptions({...base,geometry:{shown:()=>false}}),/shown and set/);
 assert.throws(()=>createBrowserDebugOptions({...base,geometry:{shown:()=>null,set(){}}}).status(),/boolean visibility/);
});

test('persistent pause retains synthesized timer and releases ownership around save then reacquires',async()=>{
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),jobs=new Map();let now=0,id=0,delivered=0,inputHeld=false,commit;
 const messages=createBrowserMessagePlatform(heap,{now:()=>now,schedule:fn=>{jobs.set(++id,fn);return id;},cancel:id=>jobs.delete(id),getCursorPosition:()=>({x:0,y:0})}),hwnd=messages.createWindow(()=>delivered++),input={suspend(){assert.equal(inputHeld,false);inputHeld=true;return()=>{inputHeld=false;};}},start=()=>messages.hostServices.setTimer(hwnd,1003,50,null),stop=()=>messages.hostServices.killTimer(hwnd,1003),boundary=createBrowserDebugPauseBoundary({messages,input,start,stop});
 start();now=50;assert.equal(messages.hostServices.peekMessageA(new Uint8Array(28),null,0,0,0),true);boundary.pause();assert.equal(jobs.size,0);assert.equal(messages.diagnostics().queued,1);assert.equal(inputHeld,true);
 const saved=boundary.run(async()=>{assert.equal(inputHeld,false);const resumeMessages=messages.suspend(),resumeInput=input.suspend();try{await new Promise(resolve=>commit=resolve);}finally{resumeInput();resumeMessages();}});
 assert.equal(boundary.active,true);assert.equal(jobs.size,0);commit();await saved;assert.equal(boundary.active,false);assert.equal(inputHeld,true);assert.equal(jobs.size,0);assert.equal(delivered,0);assert.equal(messages.diagnostics().queued,1);
 boundary.resume();assert.equal(inputHeld,false);assert.equal(boundary.paused,false);const [jobId,job]=jobs.entries().next().value;jobs.delete(jobId);job();assert.equal(delivered,1);messages.dispose();
});

test('nested save boundaries, cancellation and successful close preserve exclusive pause ownership',async()=>{
 let messageHeld=false,inputHeld=false,ready=true,starts=0,stops=0;const owner=key=>({suspend(){assert.equal(key==='message'?messageHeld:inputHeld,false);if(key==='message')messageHeld=true;else inputHeld=true;return()=>{if(key==='message')messageHeld=false;else inputHeld=false;};}}),boundary=createBrowserDebugPauseBoundary({messages:owner('message'),input:owner('input'),start:()=>starts++,stop:()=>stops++,canHold:()=>ready});
 boundary.pause();assert.equal(stops,1);await boundary.run(()=>boundary.run(()=>{assert.equal(messageHeld,false);assert.equal(inputHeld,false);return false;}));assert.equal(messageHeld,true);assert.equal(inputHeld,true);assert.equal(starts,0);
 await assert.rejects(boundary.run(async()=>{throw Error('save cancelled');}),/save cancelled/);assert.equal(messageHeld,true);assert.equal(inputHeld,true);
 await boundary.run(()=>{ready=false;});assert.equal(messageHeld,false);assert.equal(inputHeld,false);assert.equal(starts,0);
});

test('real scheduled native task commit cannot deliver the paused queued timer as an extra step',async()=>{
 const f=fixture();f.loop.dispose();let now=0,running=false,inputHeld=false,commit,notify;const committed=new Promise(resolve=>notify=resolve),messages=createBrowserMessagePlatform(f.heap,{now:()=>now,schedule:setTimeout,cancel:clearTimeout,getCursorPosition:()=>({x:0,y:0})}),input={suspend(){assert.equal(inputHeld,false);inputHeld=true;return()=>{inputHeld=false;};}};
 Object.assign(f.world,messages.hostServices);f.lifecycle.field34=0;f.world.updateNativeApplication402f30Task=function*(){f.shell.field368++;assert.equal(yield {kind:'write',name:CAT,relativePath:CAT_FILE,bytes:new Uint8Array([1,2])},true);};const timer=createNativeShellTimer(f.world),hwnd=messages.createWindow(()=>timer.dispatch(f.application));f.shell.field544=hwnd;
 const start=()=>{running=true;timer.start();},stop=()=>{timer.stop();running=false;},pause=createBrowserDebugPauseBoundary({messages,input,start,stop}),boundary=createBrowserNativeSaveBoundary({container:{inert:false},messages,input,isRunning:()=>running,start,stop}),persistence=await createBrowserNativePetPersistence({store:{loadFiles:async()=>[],commit:()=>new Promise(resolve=>{commit=resolve;notify();})},filesystem:{mountFile:()=>{}},now:()=>1000}),driver=createBrowserNativeTaskDriver({messages,boundary,persistence,onFailure:error=>assert.fail(error)});
 start();now=50;messages.hostServices.peekMessageA(new Uint8Array(28),null,0,0,0);pause.pause();assert.equal(messages.diagnostics().queued,1);
 const operation=pause.run(async()=>{const request=runNativeTask(timer.dispatchTask(f.application));driver.queue(request);await driver.completion(request);});await committed;assert.equal(f.shell.field368,1);await new Promise(resolve=>setTimeout(resolve,15));assert.equal(f.shell.field368,1);assert.equal(messages.diagnostics().queued,1);
 commit({id:1,key:CAT.toLowerCase()+'.pet',path:CAT_FILE,stat:{ctime:1,mtime:1}});await operation;await new Promise(resolve=>setTimeout(resolve,15));assert.equal(f.shell.field368,1);assert.equal(messages.diagnostics().queued,1);assert.equal(messages.diagnostics().scheduled,false);assert.equal(inputHeld,true);pause.resume();messages.dispose();
});

test('synchronous native timer faults use original WndProc recovery; host faults reach application failure once',()=>{
 for(const native of [true,false]){const f=fixture(),fatal=[],quit=[],diagnostics=[],error=Object.assign(Error('step fault'),native?{nativeCode:7}:{});f.lifecycle.field34=0;f.world.global6587c0=f.application;f.world.updateNativeApplication402f30=()=>{throw error;};f.world.postQuitMessage=code=>{quit.push(code);f.loop.hostServices.postQuitMessage(code);};f.world.nativeApplicationDiagnostic=(...args)=>diagnostics.push(args);const handler=createNativeApplicationWindowProcedure(f.world).handleError,run=()=>runBrowserDebugStep(()=>runNativeTask(createNativeShellTimer(f.world).dispatchTask(f.application)),{handleError:handler,onFailure:e=>{fatal.push(e);f.setState('failed');}});
  if(native){assert.equal(run(),0);assert.equal(f.application.field14,7);assert.equal(f.application.flag11,1);assert.deepEqual(quit,[0]);assert.deepEqual(diagnostics,[[0x63abdc,7]]);assert.deepEqual(fatal,[]);}else{assert.throws(run,e=>e===error);assert.deepEqual(fatal,[error]);assert.equal(f.debug.status().ready,false);assert.deepEqual(quit,[]);}f.loop.dispose();}
});
