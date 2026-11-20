import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeDirectoryWatchers,initializeNativeDirectoryWatcherGlobals,NATIVE_DIRECTORY_WATCH_THREAD} from '../../web/petz/native-directory-watchers.js';
const globals=['global6597e4','global6597e8','global6597ec','global6597f0','global6597f4','global6597f8'];
function fixture(){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(0xa5)}),events=[],window={},world={...heap.hostServices},shell={field38:Uint8Array.from('C:\\Petz\0',c=>c.charCodeAt(0)),field544:window};let next=40;
 initializeNativeDirectoryWatcherGlobals(world,heap);
 Object.assign(world,{getNativeDirectoryWatcherStackBytes:n=>new Uint8Array(n).fill(0x7d),getShlGlobals:()=>shell,
  createEventA:(attributes,manual,initial,name)=>{assert.equal(attributes,null);assert.equal(name,null);const handle={manual,initial};events.push(['event',handle]);return handle;},
  createDirectoryA:(bytes,security)=>{assert.equal(security,null);events.push(['directory',Buffer.from(bytes).toString().split('\0')[0]]);return 1;},
  createThread:(attributes,size,entry,owner,flags,id)=>{assert.equal(attributes,null);assert.equal(size,0);assert.equal(entry,NATIVE_DIRECTORY_WATCH_THREAD);assert.equal(flags,0);id.field0=++next;events.push(['thread',owner]);return{thread:id.field0};},
  closeHandle:handle=>{events.push(['close',handle]);return 1;},setEvent:handle=>{events.push(['set',handle]);return 1;},resetEvent:handle=>{events.push(['reset',handle]);return 1;},
  postMessageA:(hwnd,message,wparam,lparam)=>{events.push(['post',hwnd,message,wparam,lparam]);return 1;},getLastError:()=>5,
  findFirstChangeNotificationA:(path,recursive,filter)=>{assert.equal(recursive,0);assert.equal(filter,1);events.push(['first',Buffer.from(path).toString().split('\0')[0]]);return{notification:true};},
  findCloseChangeNotification:handle=>{events.push(['close-notification',handle]);return 1;},findNextChangeNotification:handle=>{events.push(['next',handle]);return 1;},
 });
 return{heap,world,shell,window,events,api:createNativeDirectoryWatchers(world,heap)};
}
test('startup creates six real32-byte watcher owners and thirteen events, preserves paths and skips published watchers',()=>{
 const f=fixture();f.api.initialize();assert.deepEqual(f.events.filter(x=>x[0]==='directory').map(x=>x[1]),['C:\\Petz\\Adopted Petz','C:\\Petz\\Resource\\Toyz','C:\\Petz\\Resource\\Clothes','C:\\Petz\\Resource\\Dogz','C:\\Petz\\Resource\\Catz','C:\\Petz\\Resource\\Area']);
 assert.equal(f.events.filter(x=>x[0]==='event').length,13);assert.equal(f.heap.diagnostics().heapAllocations,12);
 for(const [i,name]of globals.entries()){const a=f.world[name];assert.equal(f.heap.bytes(a).length,32);assert.equal(a.field8,f.world.global6597e0);assert.equal(a.field10,41+i);assert.equal(a.flag14,0);assert.equal(a.flag15,0);assert.equal(a.field18.thread,41+i);assert.equal(a.field0.manual,1);assert.equal(a.field0.initial,1);assert.equal(a.field4.manual,0);assert.equal(a.field4.initial,0);}
 const count=f.events.length;f.api.initialize();assert.equal(f.events.length,count);assert.equal(f.heap.stackDiagnostics().frames,0);
});
test('outer constructor captures event/directory imports but reloads shell path and stop handle per watcher',()=>{
 const f=fixture(),oldDirectory=f.world.createDirectoryA,oldEvent=f.world.createEventA,stop={replacement:true};let count=0;
 f.world.createEventA=(...args)=>{const result=oldEvent(...args);if(++count===1)f.world.createDirectoryA=(...args)=>{oldDirectory(...args);f.world.createEventA=()=>assert.fail('uncaptured event');f.world.createDirectoryA=()=>assert.fail('uncaptured directory');f.shell.field38=Uint8Array.from('D:\\Live\0',c=>c.charCodeAt(0));f.world.global6597e0=stop;};return result;};
 f.api.initialize();assert.equal(f.events.find(x=>x[0]==='directory')[1],'C:\\Petz\\Adopted Petz');assert.equal(f.events.filter(x=>x[0]==='directory')[1][1],'D:\\Live\\Resource\\Toyz');for(const name of globals)assert.equal(f.world[name].field8,stop);
});
test('native constructor failure frees unfinished root only, retaining published watchers and allocated constructor string',()=>{
 for(const native of [true,false]){const f=fixture(),failure=Object.assign(Error('directory'),native?{nativeCode:9}:{});let calls=0;f.world.createDirectoryA=()=>{if(++calls===2)throw failure;return 1;};assert.throws(()=>f.api.initialize(),e=>e===failure);assert.ok(f.world.global6597e4);assert.equal(f.world.global6597e8,null);assert.equal(f.heap.diagnostics().heapAllocations,native?3:4);assert.equal(f.heap.stackDiagnostics().frames,native?0:1);}
});
test('out-of-line constructor captures CreateEvent after CreateDirectory, unlike the outer inlined copies',()=>{
 const f=fixture();let called=0;f.world.createDirectoryA=()=>{f.world.createEventA=()=>{called++;return{};};return 1;};f.api.construct(f.world.allocateNativePetConstruction(32),'C:\\Folder');assert.equal(called,2);
});
test('worker observes change, resume and acknowledgement waits before rearming; shutdown retires exact owner',async()=>{
 const f=fixture();f.api.initialize();const owner=f.world.global6597e4,stop=f.world.global6597e0,resume=owner.field0,ack=owner.field4,id=owner.field10;f.events.length=0;const waits=[],results=[1,1,1,0];
 f.world.waitForNativeDirectoryWatcherEvents=async(count,handles,all,timeout)=>{assert.equal(count,2);assert.equal(all,0);assert.equal(timeout,-1);assert.equal(handles[0],stop);assert.equal(owner.fieldc,handles[1]);waits.push(handles[1]);f.world.waitForNativeDirectoryWatcherEvents=()=>assert.fail('wait import must remain captured');return results.shift();};
 assert.equal(await f.api.run(owner),0);assert.equal(waits[1],resume);assert.equal(waits[2],ack);assert.equal(waits[3],waits[0]);
 assert.deepEqual(f.events.filter(x=>['reset','set','post','next','close-notification'].includes(x[0])).map(x=>x[0]),['reset','post','set','next','close-notification']);assert.deepEqual(f.events.find(x=>x[0]==='post'),['post',f.window,0x85f,0x84a50000,id]);assert.equal(f.world.global6597e4,null);assert.equal(f.world.global6597e0,stop);assert.equal(f.heap.diagnostics().heapAllocations,10);
});
test('first notification failure posts captured id with error and retires all handles before the last shared stop',async()=>{
 for(const invalid of [-1,0xffffffff]){const f=fixture();f.api.initialize();for(const name of globals.slice(1))f.api.retire(f.world[name],0);const owner=f.world.global6597e4,id=owner.field10,stop=f.world.global6597e0;f.events.length=0;f.world.findFirstChangeNotificationA=()=>invalid;f.world.getShlGlobals=()=>{owner.field10=999;return f.shell;};assert.equal(await f.api.run(owner),5);assert.deepEqual(f.events.find(x=>x[0]==='post'),['post',f.window,0x85e,5,id]);assert.equal(f.world.global6597e0,null);assert.equal(f.events.at(-1)[1],stop);assert.equal(f.heap.diagnostics().heapAllocations,0);}
});
test('failed initial wait skips callbacks and rearms; rearm failure reports error then closes notification',async()=>{
 const f=fixture();f.api.initialize();const owner=f.world.global6597e4;f.events.length=0;f.world.waitForNativeDirectoryWatcherEvents=async()=>0xffffffff;f.world.findNextChangeNotification=()=>0;assert.equal(await f.api.run(owner),5);assert.equal(f.events.filter(x=>x[0]==='post').length,1);assert.equal(f.events.find(x=>x[0]==='post')[2],0x85e);assert.equal(f.events.some(x=>x[0]==='reset'),false);assert.equal(f.events.filter(x=>x[0]==='close-notification').length,1);
});
test('shutdown at each wait skips subsequent notifications and callback failure preserves reached worker ownership',async()=>{
 for(const phase of [0,1,2]){const f=fixture();f.api.initialize();const owner=f.world.global6597e4;let calls=0;f.world.waitForNativeDirectoryWatcherEvents=async()=>calls++===phase?0:1;assert.equal(await f.api.run(owner),0);assert.equal(calls,phase+1);assert.equal(f.world.global6597e4,null);}
 const f=fixture();f.api.initialize();const owner=f.world.global6597e4,error=Error('platform');f.world.waitForNativeDirectoryWatcherEvents=async()=>{throw error;};await assert.rejects(f.api.run(owner),e=>e===error);assert.equal(f.world.global6597e4,owner);
});
