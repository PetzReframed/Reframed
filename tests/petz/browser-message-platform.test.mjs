import test from 'node:test';
import assert from 'node:assert/strict';
import {createBrowserMessagePlatform} from '../../web/petz/browser-message-platform.js';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeShellTimer} from '../../web/petz/native-shell-timer.js';

function fixture(options={}){
 const memory=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),jobs=new Map(),received=[];let time=0,next=0,point={x:-23,y:47};
 const platform=createBrowserMessagePlatform(memory,{now:()=>time,getCursorPosition:()=>point,schedule:(fn,delay)=>{const id=++next;jobs.set(id,{fn,at:time+delay});return id;},cancel:id=>jobs.delete(id),...options});
 const hwnd=platform.createWindow(msg=>received.push(msg)),host=platform.hostServices;
 const run=()=>{const job=[...jobs.entries()].sort((a,b)=>a[1].at-b[1].at)[0];assert.ok(job,'scheduled task');assert.ok(job[1].at<=time,'task is due');jobs.delete(job[0]);job[1].fn();};
 return {memory,platform,hwnd,host,jobs,received,run,advance:ms=>{time+=ms;},position:value=>{point=value;}};
}
test('overdue50ms timer delivers once and schedules the next interval without catch-up',()=>{
 const f=fixture();assert.equal(f.host.setTimer(f.hwnd,1003,50,null),1003);assert.equal([...f.jobs.values()][0].at,50);
 f.advance(10000);f.run();assert.equal(f.received.length,1);assert.deepEqual(f.received[0],{hwnd:f.hwnd,message:0x113,wParam:1003,lParam:0,time:10000,x:-23,y:47});
 assert.equal([...f.jobs.values()][0].at,10050);f.advance(50);f.run();assert.equal(f.received.length,2);
 f.host.killTimer(f.hwnd,1003);assert.equal(f.jobs.size,0);f.platform.dispose();
});
test('posted messages precede a due unsynthesized timer and preserve pointer/coordinate snapshots',()=>{
 const f=fixture(),pointer=f.memory.hostServices.allocateNativePetConstruction(4),raw=new Uint8Array(32).fill(0xa5);
 f.host.setTimer(f.hwnd,1003,50,0);f.advance(100);f.host.postMessageA(f.hwnd,0x867,-1,pointer);f.position({x:2,y:3});
 assert.equal(f.host.peekMessageA(raw,null,0,0,0),true);const d=new DataView(raw.buffer);
 assert.equal(f.memory.resolvePointer(d.getUint32(0,true)),f.hwnd);assert.equal(d.getUint32(4,true),0x867);assert.equal(d.getUint32(8,true),0xffffffff);
 assert.equal(f.memory.resolvePointer(d.getUint32(12,true)),pointer);assert.equal(d.getUint32(16,true),100);assert.equal(d.getInt32(20,true),-23);assert.equal(d.getInt32(24,true),47);assert.deepEqual([...raw.slice(28)],[165,165,165,165]);
 assert.equal(f.host.peekMessageA(raw,0,0,0,0),true);assert.equal(f.platform.diagnostics().queued,1);f.run();assert.equal(f.received[0].message,0x867);
 f.run();assert.equal(f.received[1].message,0x113);assert.equal(f.received[1].x,2);assert.deepEqual(f.memory.stackDiagnostics(),{frames:0,bytes:0});
 f.platform.dispose();f.memory.hostServices.freeNativePetConstruction(pointer);
});
test('Peek materializes one timer; KillTimer retains that message, but cancels an unsynthesized expiry',()=>{
 const f=fixture(),raw=new Uint8Array(28);f.host.setTimer(f.hwnd,1003,50,null);f.advance(50);
 f.host.peekMessageA(raw,null,0,0,0);f.advance(500);f.host.peekMessageA(raw,null,0,0,0);assert.equal(f.platform.diagnostics().queued,1);
 assert.equal(f.host.killTimer(f.hwnd,1003),true);f.run();assert.equal(f.received.length,1);assert.equal(f.jobs.size,0);
 f.host.setTimer(f.hwnd,1003,50,null);f.advance(80);assert.equal(f.host.killTimer(f.hwnd,1003),true);assert.equal(f.host.peekMessageA(raw,null,0,0,0),false);assert.equal(f.jobs.size,0);f.platform.dispose();
});
test('replacement resets deadline; window identity separates equal timer IDs and clamps intervals',()=>{
 const f=fixture(),other=f.platform.createWindow(m=>f.received.push(m));f.host.setTimer(f.hwnd,1003,50,null);f.advance(40);f.host.setTimer(f.hwnd,1003,50,null);
 f.host.setTimer(other,1003,1,null);assert.equal([...f.jobs.values()][0].at,50);f.advance(10);f.run();assert.equal(f.received[0].hwnd,other);
 assert.equal(f.platform.destroyWindow(other),true);assert.equal([...f.jobs.values()][0].at,90);f.advance(40);f.run();assert.equal(f.received[1].hwnd,f.hwnd);
 f.host.setTimer(f.hwnd,1003,0xffffffff,null);assert.equal([...f.jobs.values()][0].at,90+0x7fffffff);f.platform.dispose();assert.equal(f.jobs.size,0);
});
test('native fast mode posts one asynchronous continuation only after the queue empties',()=>{
 const f=fixture();f.platform.destroyWindow(f.hwnd);const shell={flag29:0,flag3e6:0,flagb:1},options={field34:0,flag29:0},app={flag11:0,field4:0,field24:0,field0:[]};let updates=0;
 const world={...f.host,getShlGlobals:()=>shell,getPetLifecycleGlobals:()=>options,updateNativeApplication402f30:()=>updates++,getNativeTimerMessageScratch:()=>new Uint8Array(28)},native=createNativeShellTimer(world);
 shell.field544=f.platform.createWindow(msg=>{if(msg.message===0x113)native.dispatch(app);else f.received.push(msg);});native.start();f.advance(50);f.run();assert.equal(updates,1);assert.equal(f.platform.diagnostics().queued,1);
 f.host.postMessageA(shell.field544,0x111,7,0);f.run();assert.equal(updates,2);assert.equal(f.platform.diagnostics().queued,1); // command suppresses another fast post
 f.run();assert.equal(f.received.length,1);assert.equal(updates,2);f.advance(50);shell.flagb=0;f.run();assert.equal(updates,3);assert.equal(f.platform.diagnostics().queued,0);
 native.stop();f.platform.dispose();assert.equal(f.jobs.size,0);
});
test('empty Peek preserves caller storage; removing a message prevents later dispatch',()=>{
 const f=fixture(),raw=f.memory.registerStaticStorage(new Uint8Array(28).fill(0x5a));assert.equal(f.host.peekMessageA(raw,null,0,0,0),false);assert.ok(raw.every(x=>x===0x5a));
 f.host.postMessageA(f.hwnd,0x111,1,0);assert.equal(f.host.peekMessageA(raw,null,0,0,1),true);assert.equal(f.platform.diagnostics().queued,0);assert.equal(f.jobs.size,0);assert.equal(f.received.length,0);
 assert.throws(()=>f.host.peekMessageA(raw,null,0x113,0x113,0),/unfiltered/);assert.throws(()=>f.host.setTimer(f.hwnd,1003,50,()=>{}),/NULL TIMERPROC/);f.platform.dispose();
});
test('window procedure failure stops scheduling and retains the remaining queue for diagnosis',()=>{
 const f=fixture(),error=new Error('unrecovered child'),bad=f.platform.createWindow(()=>{throw error;});f.host.postMessageA(bad,0x111,1,0);f.host.postMessageA(f.hwnd,0x111,2,0);
 assert.throws(f.run,e=>e===error);assert.equal(f.jobs.size,0);assert.equal(f.platform.diagnostics().queued,1);assert.equal(f.platform.diagnostics().faulted,true);assert.throws(()=>f.host.postMessageA(f.hwnd,0x111,3,0),e=>e===error);
 f.platform.dispose();assert.deepEqual(f.platform.diagnostics(),{windows:0,timers:0,queued:0,scheduled:false,faulted:true});
});

test('queued MSG stores pointer words without owning or dereferencing their allocation',()=>{
 const f=fixture(),pointer=f.memory.hostServices.allocateNativePetConstruction(4),token=f.memory.token(pointer),raw=new Uint8Array(28);
 f.host.postMessageA(f.hwnd,0x867,0,pointer);f.memory.hostServices.freeNativePetConstruction(pointer);
 assert.equal(f.host.peekMessageA(raw,null,0,0,1),true);assert.equal(new DataView(raw.buffer).getUint32(12,true),token);assert.equal(f.jobs.size,0);f.platform.dispose();
});
test('startup input drains remove only requested ranges and retain unrelated posted messages',()=>{const f=fixture(),raw=new Uint8Array(28);for(const id of[0x111,0x100,0x200,0x108,0x209])f.host.postMessageA(f.hwnd,id,0,0);for(const [min,max,expected]of[[0x100,0x108,[0x100,0x108]],[0x200,0x209,[0x200,0x209]]]){const found=[];while(f.host.peekMessageA(raw,null,min,max,1))found.push(new DataView(raw.buffer).getUint32(4,true));assert.deepEqual(found,expected);}assert.equal(f.platform.diagnostics().queued,1);f.run();assert.equal(f.received[0].message,0x111);f.platform.dispose();});


test('asynchronous save suspension holds posted input and materialized timers in order',()=>{
 const f=fixture();f.host.setTimer(f.hwnd,1003,50,null);f.advance(50);f.host.peekMessageA(new Uint8Array(28),null,0,0,0);
 const resume=f.platform.suspend();f.host.killTimer(f.hwnd,1003);f.host.postMessageA(f.hwnd,0x201,1,2);f.host.postMessageA(f.hwnd,0x1c,0,0);f.advance(1000);
 assert.equal(f.jobs.size,0);assert.equal(f.received.length,0);assert.throws(()=>f.platform.suspend(),/exclusive/);assert.throws(()=>f.host.peekMessageA(new Uint8Array(28),null,0,0,1),/asynchronous save/);
 resume();resume();f.run();f.run();f.run();assert.deepEqual(f.received.map(m=>m.message),[0x113,0x201,0x1c]);assert.equal(f.jobs.size,0);f.platform.dispose();
});


test('Screen Saver startup polls clicks separately from pointer movement',()=>{
 const f=fixture(),raw=new Uint8Array(28),data=new DataView(raw.buffer);
 for(const id of [0x111,0x200,0x202])f.host.postMessageA(f.hwnd,id,0,0);
 for(const [min,max,id] of [[0x201,0x209,0x202],[0x200,0x200,0x200]]){
  assert.equal(f.host.peekMessageA(raw,null,min,max,1),true);assert.equal(data.getUint32(4,true),id);
  assert.equal(f.host.peekMessageA(raw,null,min,max,1),false);
 }
 assert.equal(f.platform.diagnostics().queued,1);f.platform.dispose();
});
test('PostQuitMessage coalesces and remains a low-priority thread request across filtered Peek',()=>{
 const f=fixture(),raw=new Uint8Array(28),d=new DataView(raw.buffer);f.host.postMessageA(f.hwnd,0x867,3,0);f.host.postQuitMessage(1);f.host.postQuitMessage(-7);
 assert.equal(f.host.peekMessageA(raw,null,0x100,0x108,0),false);f.run();assert.equal(f.received.length,1);
 for(const range of [[0,0],[0x100,0x108],[0x200,0x209]]){assert.equal(f.host.peekMessageA(raw,null,...range,0),true);assert.equal(d.getUint32(0,true),0);assert.equal(d.getUint32(4,true),0x12);assert.equal(d.getInt32(8,true),-7);}
 assert.equal(f.host.peekMessageA(raw,null,0x100,0x108,1),true);assert.equal(f.platform.quitStatus().pending,null);assert.equal(f.jobs.size,0);assert.equal(f.received.length,1);
});
test('automatic pump consumes WM_QUIT without dispatching a window procedure or further timers',()=>{
 const f=fixture();f.host.setTimer(f.hwnd,1003,50,null);f.host.postQuitMessage(9);f.advance(100);f.run();assert.equal(f.platform.quitStatus().exitCode,9);assert.equal(f.received.length,0);assert.equal(f.jobs.size,0);assert.equal(f.platform.diagnostics().faulted,false);f.platform.dispose();
});

test('Exit task runs after synchronous WndProc and holds later messages behind exclusive continuation',()=>{const f=fixture(),order=[],request={},raw=new Uint8Array(28);let resume;const closeWindow=f.platform.createWindow(()=>{order.push('wndproc');assert.equal(f.platform.deferCloseContinuation(request,()=>{order.push('close');resume=f.platform.suspend();}),true);assert.equal(f.platform.deferCloseContinuation(request,()=>assert.fail('duplicate')),false);order.push('returned');});f.host.postMessageA(closeWindow,0x111,0,0);f.host.postMessageA(f.hwnd,0x201,0,0);f.run();assert.deepEqual(order,['wndproc','returned']);f.run();assert.deepEqual(order,['wndproc','returned','close']);assert.equal(f.received.length,0);assert.throws(()=>f.host.peekMessageA(raw,null,0,0,0),/save boundary/);assert.throws(()=>f.platform.runCloseContinuation({},()=>{}),/owned close continuation/);f.platform.runCloseContinuation(request,()=>assert.equal(f.host.peekMessageA(raw,null,0,0,0),true));assert.throws(()=>f.host.peekMessageA(raw,null,0,0,0),/save boundary/);f.platform.retireCloseContinuation(request);resume();f.run();assert.equal(f.received[0].message,0x201);});
test('public close can claim an already queued Exit without starting duplicate work',()=>{const f=fixture(),request={};f.platform.deferCloseContinuation(request,()=>assert.fail('already claimed'));assert.equal(f.platform.pendingCloseContinuation(),request);f.platform.claimCloseContinuation(request);const resume=f.platform.suspend();f.platform.runCloseContinuation(request,()=>{});f.platform.retireCloseContinuation(request);resume();assert.equal(f.jobs.size,0);assert.equal(f.platform.pendingCloseContinuation(),null);});

test('periodic timer keeps its fixed 50 ms schedule and collapses missed expiries into one message',()=>{
 const f=fixture({periodic:true});f.host.setTimer(f.hwnd,1003,50,null);assert.equal(f.platform.untilDue(),50);
 f.advance(53);f.run();assert.equal([...f.jobs.values()][0].at,100); // a late delivery does not move later deadlines
 f.advance(77);assert.equal(f.platform.untilDue(),0);f.run();assert.equal([...f.jobs.values()][0].at,150); // 130: the 100 expiry
 f.advance(20);f.run();assert.equal(f.received.length,3);assert.equal(f.platform.untilDue(),50);
 f.advance(1000);f.run();assert.equal(f.received.length,4);assert.equal(f.platform.untilDue(),50); // 1150: expiries 200..1150 are one message; next 1200
 f.advance(49);assert.equal(f.platform.untilDue(),1);f.advance(1);f.run();assert.equal(f.received.length,5);assert.equal(f.platform.untilDue(),50);
 f.advance(50);f.run();assert.equal(f.platform.untilDue(),50); // delivered exactly on an expiry: next is one interval later
 assert.deepEqual(f.received.map(m=>m.message),Array(6).fill(0x113));
 f.host.postMessageA(f.hwnd,0x867,0,0);assert.equal(f.platform.untilDue(),0);f.run();
 f.host.killTimer(f.hwnd,1003);assert.equal(f.platform.untilDue(),Infinity);assert.throws(()=>fixture({periodic:1}),/periodic timer option/);f.platform.dispose();
});
test('Import From removes only its main-window 0x862 notice (PeekMessageA hwnd, 0x862, 0x862, PM_REMOVE); other filters stay explicit',()=>{
 const f=fixture(),other=f.platform.createWindow(()=>{}),raw=f.memory.registerStaticStorage(new Uint8Array(28));
 f.host.postMessageA(f.hwnd,0x111,1,2);f.host.postMessageA(other,0x862,0,0);f.host.postMessageA(f.hwnd,0x862,0x84a50000,1);
 assert.equal(f.host.peekMessageA(raw,f.hwnd,0x862,0x862,1),true);const d=new DataView(raw.buffer,raw.byteOffset,28);assert.equal(d.getUint32(4,true),0x862);assert.equal(d.getUint32(8,true),0x84a50000);assert.equal(d.getUint32(12,true),1);
 assert.equal(f.platform.diagnostics().queued,2);assert.equal(f.host.peekMessageA(raw,f.hwnd,0x862,0x862,1),false);
 assert.throws(()=>f.host.peekMessageA(raw,f.hwnd,0x862,0x862,0),/0x862 PM_REMOVE/);assert.throws(()=>f.host.peekMessageA(raw,f.hwnd,0,0,1),/0x862 PM_REMOVE/);
});
