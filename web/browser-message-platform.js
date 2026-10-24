import {nativeRuntimeMemoryFor} from './native-runtime-memory.js';

// Browser ownership for the window-message subset reached by404310. Window
// procedures remain caller-owned; this adapter never updates a world itself.
// Uses browser tasks, not RAF or accumulated simulation steps. Timer messages
// are synthesized only when the posted queue is empty, and overdue periods
// collapse into one delivery. An already synthesized message survives KillTimer.
// https://learn.microsoft.com/en-us/windows/win32/winmsg/wm-timer
// https://learn.microsoft.com/en-us/windows/win32/api/winuser/nf-winuser-settimer
// https://learn.microsoft.com/en-us/windows/win32/api/winuser/nf-winuser-killtimer
// https://learn.microsoft.com/en-us/windows/win32/api/winuser/nf-winuser-peekmessagea
// Supports owned windows, NULL TIMERPROC and unfiltered and original startup keyboard/mouse PeekMessage ranges.
// Input/sent/paint messages and modal pumps require their own recovered owners.
export function createBrowserMessagePlatform(memory, {
 now=()=>performance.now(), schedule=(fn,ms)=>setTimeout(fn,ms), cancel=id=>clearTimeout(id), getCursorPosition,
}={}) {
 const fail=detail=>{throw new Error(`Browser message adapter requires ${detail}.`);};
 if(!memory?.token||![now,schedule,cancel,getCursorPosition].every(x=>typeof x==='function'))fail('native memory, clock, scheduler and cursor provider');
 const windows=new Map(),queue=[],encoded=new WeakMap();let wake=null,epoch=0,disposed=false,dispatching=false,faulted=false,fault;
 const uint=value=>{if(!Number.isInteger(value)||value<0||value>0xffffffff)fail('unsigned DWORD');return value;};
 const signed=value=>{if(!Number.isInteger(value)||value< -0x80000000||value>0x7fffffff)fail('signed screen coordinate');return value;};
 const word=value=>{if(typeof value!=='number')return memory.token(value);if(!Number.isInteger(value)||value< -0x80000000||value>0xffffffff)fail('native message word');return value>>>0;};
 const clock=()=>{const value=now();if(!Number.isFinite(value)||value<0)fail('monotonic milliseconds');return value;};
 const live=()=>{if(disposed)fail('a live adapter');if(faulted)throw fault;};
 function cancelWake(){epoch++;if(wake!==null){cancel(wake);wake=null;}}
 function arm(){
  cancelWake();if(disposed||faulted||dispatching)return;
  let delay=queue.length?0:Infinity;
  if(delay!==0){const time=clock();for(const window of windows.values())for(const timer of window.timers.values())delay=Math.min(delay,Math.max(0,timer.deadline-time));}
  if(delay===Infinity)return;
  const generation=epoch;wake=schedule(()=>{if(generation!==epoch||disposed||faulted)return;wake=null;pump();},delay);
 }
 function message(hwnd,id,wParam,lParam){
  const point=getCursorPosition();
  const result=Object.freeze({hwnd,message:uint(id),wParam,lParam,time:Math.trunc(clock())>>>0,x:signed(point?.x),y:signed(point?.y)});
  encoded.set(result,[memory.token(hwnd),word(wParam),word(lParam)]);return result;
 }
 function first(){
  if(queue.length)return queue[0];
  const time=clock();let selected=null,hwnd=null;
  for(const [handle,window]of windows)for(const timer of window.timers.values())if(timer.deadline<=time&&(!selected||timer.deadline<selected.deadline)){selected=timer;hwnd=handle;}
  if(!selected)return null;
  const result=message(hwnd,0x113,selected.id,0);
  selected.deadline=time+selected.interval;queue.push(result);return result;
 }
 function pump(){
  live();if(dispatching)fail('nonreentrant message delivery');dispatching=true;
  try{
   const next=first();if(!next)return;
   queue.shift();const window=windows.get(next.hwnd);if(!window)fail('live destination window');
   const result=window.dispatch(next);if(result&&typeof result.then==='function')fail('synchronous window procedure');
  }catch(error){faulted=true;fault=error;cancelWake();throw error;}
  finally{dispatching=false;arm();}
 }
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
 function peekMessageA(raw,hwnd,min,max,remove){
  live();const filtered=min===0x100&&max===0x108||min===0x200&&max===0x209;if((hwnd!==null&&hwnd!==0)||!filtered&&(min!==0||max!==0)||(remove!==0&&remove!==1))fail('unfiltered or original startup keyboard/mouse PM_NOREMOVE or PM_REMOVE');
  if(!(raw instanceof Uint8Array)||raw.length<28||raw.byteOffset%4)fail('DWORD-aligned28-byte MSG output');
  const index=filtered?queue.findIndex(m=>m.message===0x12||m.message>=min&&m.message<=max):0,next=filtered?queue[index]:first();if(!next)return false;
  const owner=nativeRuntimeMemoryFor(raw);if(owner&&owner!==memory)fail('MSG storage from the shared heap');
  if(owner)memory.bytes(raw); // Validate owned storage without taking its lifetime.
  const data=new DataView(raw.buffer,raw.byteOffset,raw.length),words=encoded.get(next);
  data.setUint32(0,words[0],true);data.setUint32(4,next.message,true);
  data.setUint32(8,words[1],true);data.setUint32(12,words[2],true);
  data.setUint32(16,next.time,true);data.setInt32(20,next.x,true);data.setInt32(24,next.y,true);
  if(remove)queue.splice(index,1);arm();return true;
 }
 function dispose(){if(disposed)return;disposed=true;cancelWake();windows.clear();queue.length=0;}
 const diagnostics=()=>({windows:windows.size,timers:[...windows.values()].reduce((n,w)=>n+w.timers.size,0),queued:queue.length,scheduled:wake!==null,faulted});
 return {createWindow,destroyWindow,dispose,diagnostics,hostServices:{setTimer,killTimer,postMessageA,peekMessageA}};
}
