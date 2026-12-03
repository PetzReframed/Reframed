import {isNativeTaskContinuation,nativeTaskContinuationPending} from './native-runtime-continuation.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';

// Browser ownership for the window-message subset reached by404310. Window
// procedures remain caller-owned; this adapter never updates a world itself.
// Uses browser tasks, not RAF or accumulated simulation steps. Timer messages
// are synthesized only when the posted queue is empty, and overdue periods
// collapse into one delivery. An already synthesized message survives KillTimer.
// periodic (port option): a USER timer expires on its own fixed schedule (SetTimer
// time plus whole intervals; win32k reloads the countdown when it expires, not
// when WM_TIMER is retrieved). At most one WM_TIMER is pending, so expiries that
// pass while the thread is busy collapse into one, and the next message is due
// at the first expiry after the delivery. A late delivery therefore does not
// delay later ones, and a stall never produces a burst of catch-up messages.
// Without it each next deadline is the delivery time plus the interval.
// untilDue() is the time until the next message is due (0 when one is queued).
// https://learn.microsoft.com/en-us/windows/win32/winmsg/wm-timer
// https://learn.microsoft.com/en-us/windows/win32/api/winuser/nf-winuser-settimer
// https://learn.microsoft.com/en-us/windows/win32/api/winuser/nf-winuser-killtimer
// https://learn.microsoft.com/en-us/windows/win32/api/winuser/nf-winuser-peekmessagea
// Supports owned windows, NULL TIMERPROC and unfiltered and original startup keyboard/mouse PeekMessage ranges.
// Input/sent/paint messages and modal pumps require their own recovered owners.
export function createBrowserMessagePlatform(memory, {
 now=()=>performance.now(), schedule=(fn,ms)=>setTimeout(fn,ms), cancel=id=>clearTimeout(id), getCursorPosition, periodic=false,
}={}) {
 const fail=detail=>{throw new Error(`Browser message adapter requires ${detail}.`);};
 if(!memory?.token||![now,schedule,cancel,getCursorPosition].every(x=>typeof x==='function'))fail('native memory, clock, scheduler and cursor provider');
 if(typeof periodic!=='boolean')fail('a boolean periodic timer option');
 const windows=new Map(),queue=[],encoded=new WeakMap();let wake=null,epoch=0,disposed=false,dispatching=false,faulted=false,fault,suspended=false,pendingQuit=null,quitExitCode=null,pendingClose=null,activeClose=null,closePeek=false,pendingTask=null,modalDispatch=false;const activeTasks=[],modal=[];
 const uint=value=>{if(!Number.isInteger(value)||value<0||value>0xffffffff)fail('unsigned DWORD');return value;};
 const signed=value=>{if(!Number.isInteger(value)||value< -0x80000000||value>0x7fffffff)fail('signed screen coordinate');return value;};
 const word=value=>{if(typeof value!=='number')return memory.token(value);if(!Number.isInteger(value)||value< -0x80000000||value>0xffffffff)fail('native message word');return value>>>0;};
 const clock=()=>{const value=now();if(!Number.isFinite(value)||value<0)fail('monotonic milliseconds');return value;};
 const live=()=>{if(disposed)fail('a live adapter');if(faulted)throw fault;};
 function cancelWake(){epoch++;if(wake!==null){cancel(wake);wake=null;}}
 function arm(){
  cancelWake();if(disposed||faulted||dispatching||quitExitCode!==null||suspended&&!modalOpen())return;
  const delay=suspended?modalDue():untilDue();
  if(delay===Infinity)return;
  const generation=epoch;wake=schedule(()=>{if(generation!==epoch||disposed||faulted)return;wake=null;pump();},delay);
 }
 function untilDue(){
  let delay=pendingTask||pendingClose||queue.length||pendingQuit!==null?0:Infinity;
  if(delay!==0){const time=clock();for(const window of windows.values())for(const timer of window.timers.values())delay=Math.min(delay,Math.max(0,timer.deadline-time));}
  return delay;
 }
 function message(hwnd,id,wParam,lParam){
  const point=getCursorPosition();
  const result=Object.freeze({hwnd,message:uint(id),wParam,lParam,time:Math.trunc(clock())>>>0,x:signed(point?.x),y:signed(point?.y)});
  encoded.set(result,[memory.token(hwnd),word(wParam),word(lParam)]);return result;
 }
 // A USER timer reloads on its own schedule (periodic) or from this delivery.
 function expire(timer,time){timer.deadline=periodic?timer.deadline+timer.interval*(Math.floor((time-timer.deadline)/timer.interval)+1):time+timer.interval;}
 function dueTimer(time){let selected=null,hwnd=null;for(const [handle,window]of windows)for(const timer of window.timers.values())if(timer.deadline<=time&&(!selected||timer.deadline<selected.deadline)){selected=timer;hwnd=handle;}return selected?{timer:selected,hwnd}:null;}
 function first(){
  if(queue.length)return queue[0];
  if(pendingQuit!==null)return message(null,0x12,pendingQuit,0);
  const time=clock(),due=dueTimer(time);
  if(!due)return null;
  const result=message(due.hwnd,0x113,due.timer.id,0);
  expire(due.timer,time);queue.push(result);return result;
 }
 function startTask(){const task=pendingTask;pendingTask=null;activeTasks.push(task.request);try{const result=task.start(task.request);if(result?.then)fail('synchronous native task starter');}catch(error){faulted=true;fault=error;cancelWake();throw error;}finally{arm();}}
 function pump(){
  live();if(dispatching)fail('nonreentrant message delivery');
  if(suspended){modalPump();return;}
  if(pendingTask){startTask();return;}
  if(pendingClose){const task=pendingClose;pendingClose=null;activeClose=task.request;try{const result=task.start(task.request);if(result?.then)fail('synchronous close continuation starter');}catch(error){faulted=true;fault=error;cancelWake();throw error;}finally{arm();}return;}
  dispatching=true;
  try{
   const next=first();if(!next)return;
   if(next.hwnd===null&&next.message===0x12){quitExitCode=next.wParam;pendingQuit=null;return;}
   queue.shift();const window=windows.get(next.hwnd);if(!window)fail('live destination window');
   const result=window.dispatch(next);if(result&&typeof result.then==='function')fail('synchronous window procedure');
  }catch(error){faulted=true;fault=error;cancelWake();throw error;}
  finally{dispatching=false;arm();}
 }
 // Modal loops (DialogBox, MessageBox and the common dialogs) of a suspended
 // native task retrieve and dispatch the thread's messages themselves
 // (https://devblogs.microsoft.com/oldnewthing/20050222-00/?p=36393), so
 // WM_TIMER keeps reaching its window: the Shell's 403590 runs 404310 again
 // while +540 is visible. Only timer messages are delivered here; other
 // posted messages wait until the task ends. A modal entry opens delivery and
 // a hold closes it (a native step of a dialog procedure or a nested task in
 // progress); the latest entry decides, and only while a native task owns the
 // suspension. A task queued by such a delivery is nested: it starts from here
 // and runs above the suspended one.
 function modalOpen(){return activeTasks.length>0&&modal.at(-1)?.open===true;}
 function modalDue(){if(pendingTask||queue.some(m=>m.message===0x113))return 0;const time=clock();let delay=Infinity;for(const window of windows.values())for(const timer of window.timers.values())delay=Math.min(delay,Math.max(0,timer.deadline-time));return delay;}
 function modalPump(){
  if(!modalOpen()||closePeek)return;
  if(pendingTask){startTask();return;}
  dispatching=true;modalDispatch=true;
  try{
   let next;const at=queue.findIndex(m=>m.message===0x113);
   if(at>=0)next=queue.splice(at,1)[0];
   else{const time=clock(),due=dueTimer(time);if(!due)return;next=message(due.hwnd,0x113,due.timer.id,0);expire(due.timer,time);}
   const window=windows.get(next.hwnd);if(!window)fail('live destination window');
   const result=window.dispatch(next);if(result&&typeof result.then==='function')fail('synchronous window procedure');
  }catch(error){faulted=true;fault=error;cancelWake();throw error;}
  finally{dispatching=false;modalDispatch=false;arm();}
 }
 function enterModal(open){live();const entry={open};modal.push(entry);arm();let exited=false;return()=>{if(exited)return;exited=true;const at=modal.lastIndexOf(entry);if(at>=0)modal.splice(at,1);if(!disposed&&!faulted)arm();};}
 function createWindow(dispatch){live();if(typeof dispatch!=='function')fail('window procedure');const handle=Object.freeze({kind:'browser-message-window'});windows.set(handle,{dispatch,timers:new Map()});return handle;}
 function destroyWindow(hwnd){
  live();if(!windows.delete(hwnd))return false;
  for(let i=queue.length-1;i>=0;i--)if(queue[i].hwnd===hwnd)queue.splice(i,1);arm();return true;
 }
 function setTimer(hwnd,id,milliseconds,callback){
  live();const window=windows.get(hwnd);if(!window)fail('owned window timer');
  if(callback!==null&&callback!==0)fail('NULL TIMERPROC');if(uint(id)===0)fail('nonzero timer identifier');
  const interval=Math.min(0x7fffffff,Math.max(10,uint(milliseconds)));
  window.timers.set(id,{id,interval,deadline:clock()+interval});arm();return id;
 }
 function killTimer(hwnd,id){live();const removed=windows.get(hwnd)?.timers.delete(uint(id))??false;arm();return removed;}
 function postMessageA(hwnd,id,wParam,lParam){
  live();if(!windows.has(hwnd))return false;if(uint(id)>65535)fail('16-bit window message identifier');
  // Validate both native words before publishing the message. Opaque references
  // retain this heap's identity when copied into MSG; there is no pointer clone.
  queue.push(message(hwnd,id,wParam,lParam));arm();return true;
 }
 // WM_QUIT is a coalesced low-priority thread request, not a window message.
 // https://devblogs.microsoft.com/oldnewthing/20051104-33/?p=33453
 function postQuitMessage(code){live();if(!Number.isInteger(code)||code< -0x80000000||code>0x7fffffff)fail('signed exit code');pendingQuit=code;arm();}
 function peekMessageA(raw,hwnd,min,max,remove){
  live();if(suspended&&!closePeek&&!modalDispatch)fail('message delivery outside an asynchronous save boundary');
  // Import From (404bb3/404c71) removes the 0x862 notice its folder rescan posted to the main window.
  if(hwnd!==null&&hwnd!==0){if(min!==0x862||max!==0x862||remove!==1||!windows.has(hwnd))fail('the main-window 0x862 PM_REMOVE filter');if(!(raw instanceof Uint8Array)||raw.length<28||raw.byteOffset%4)fail('DWORD-aligned28-byte MSG output');const at=queue.findIndex(m=>m.hwnd===hwnd&&m.message===0x862);if(at<0)return false;const next=queue[at],words=encoded.get(next),data=new DataView(raw.buffer,raw.byteOffset,raw.length);data.setUint32(0,words[0],true);data.setUint32(4,next.message,true);data.setUint32(8,words[1],true);data.setUint32(12,words[2],true);data.setUint32(16,next.time,true);data.setInt32(20,next.x,true);data.setInt32(24,next.y,true);queue.splice(at,1);arm();return true;}
  const filtered=min===0x100&&max===0x108||min===0x200&&(max===0x209||max===0x200)||min===0x201&&max===0x209;
  if(!filtered&&(min!==0||max!==0)||(remove!==0&&remove!==1))fail('unfiltered or original startup keyboard/mouse PM_NOREMOVE or PM_REMOVE');
  if(!(raw instanceof Uint8Array)||raw.length<28||raw.byteOffset%4)fail('DWORD-aligned28-byte MSG output');
  const index=filtered?queue.findIndex(m=>m.message===0x12||m.message>=min&&m.message<=max):0,next=filtered?(queue[index]??(queue.length===0&&pendingQuit!==null?first():null)):first();if(!next)return false;
  const owner=nativeRuntimeMemoryFor(raw);if(owner&&owner!==memory)fail('MSG storage from the shared heap');
  if(owner)memory.bytes(raw); // Validate owned storage without taking its lifetime.
  const data=new DataView(raw.buffer,raw.byteOffset,raw.length),words=encoded.get(next);
  data.setUint32(0,words[0],true);data.setUint32(4,next.message,true);
  data.setUint32(8,words[1],true);data.setUint32(12,words[2],true);
  data.setUint32(16,next.time,true);data.setInt32(20,next.x,true);data.setInt32(24,next.y,true);
  if(remove){if(next.hwnd===null&&next.message===0x12)pendingQuit=null;else queue.splice(index,1);}arm();return true;
 }
 // The clock changed rate (General Options > Game Speed): recompute the armed wake's delay.
 function retime(){if(wake!==null)arm();}
 function suspend(){live();if(suspended||dispatching)fail('exclusive suspension outside window dispatch');suspended=true;cancelWake();let released=false;return()=>{if(released)return;released=true;suspended=false;arm();};}
 // These capabilities belong only to the deferred native Exit continuation.
 // Its task begins after WndProc returns, allowing the exclusive save boundary.
 function deferCloseContinuation(request,start){live();if(!request||typeof request!=='object'||typeof start!=='function')fail('owned close continuation');if(pendingClose?.request===request||activeClose===request)return false;if(pendingClose||activeClose||pendingTask)fail('one pending close continuation');pendingClose={request,start};arm();return true;}
 function pendingCloseContinuation(){return activeClose??pendingClose?.request??null;}
 function claimCloseContinuation(request){live();if(activeClose===request)return;if(pendingClose?.request!==request)fail('the queued close continuation');pendingClose=null;activeClose=request;arm();}
 function runCloseContinuation(request,operation){live();if(!suspended||activeClose!==request||closePeek||typeof operation!=='function')fail('exclusive owned close continuation');closePeek=true;try{const value=operation();if(value?.then)fail('synchronous native close continuation');return value;}finally{closePeek=false;}}
 function retireCloseContinuation(request){if(disposed)return;if(activeClose!==request||closePeek)fail('completed owned close continuation');activeClose=null;}
 // A durable native task starts after WndProc returns. A resumed task may
 // enqueue Exit, but its close continuation cannot run until suspension ends.
 function deferNativeTaskContinuation(request,start){live();if(!isNativeTaskContinuation(request)||!nativeTaskContinuationPending(request)||typeof start!=='function')fail('owned pending native task');if(pendingTask?.request===request||activeTasks.includes(request))return false;if(pendingTask||activeTasks.length&&!modalDispatch||pendingClose||activeClose)fail('one pending native continuation');pendingTask={request,start};arm();return true;}
 function claimNativeTaskContinuation(request){live();if(activeTasks.at(-1)===request)return;if(pendingTask?.request!==request)fail('the queued native task');pendingTask=null;activeTasks.push(request);arm();}
 function runNativeTaskContinuation(request,operation){live();if(!suspended||activeTasks.at(-1)!==request||closePeek||modalDispatch||typeof operation!=='function')fail('exclusive owned native task');closePeek=true;try{const value=operation();if(value?.then)fail('synchronous native task resumption');return value;}finally{closePeek=false;}}
 function retireNativeTaskContinuation(request){if(disposed)return;if(activeTasks.at(-1)!==request||closePeek||nativeTaskContinuationPending(request))fail('completed owned native task');activeTasks.pop();arm();}
 function dispose(){if(disposed)return;disposed=true;cancelWake();windows.clear();queue.length=0;pendingClose=activeClose=pendingTask=null;activeTasks.length=0;modal.length=0;}
 const diagnostics=()=>({windows:windows.size,timers:[...windows.values()].reduce((n,w)=>n+w.timers.size,0),queued:queue.length,scheduled:wake!==null,faulted});
 return {deferNativeTaskContinuation,claimNativeTaskContinuation,runNativeTaskContinuation,retireNativeTaskContinuation,enterModal:()=>enterModal(true),holdModal:()=>enterModal(false),ownsWindow:hwnd=>windows.has(hwnd),untilDue,retime,createWindow,destroyWindow,suspend,deferCloseContinuation,pendingCloseContinuation,claimCloseContinuation,runCloseContinuation,retireCloseContinuation,dispose,diagnostics,quitStatus:()=>({pending:pendingQuit,exitCode:quitExitCode}),hostServices:{setTimer,killTimer,postMessageA,postQuitMessage,peekMessageA}};
}
