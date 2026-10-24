import {nativeRuntimeMemoryFor} from './native-runtime-memory.js';

// Browser-owned game windows in a contained logical-pixel workspace. Handles
// may also be bound to the message and surface adapters. Placement changes the
// owner's DOM container, never the browser's OS window or Canvas pixel storage.
// The original game's 32-bit WINDOWPLACEMENT is44 bytes (no rcDevice extension).
// https://learn.microsoft.com/en-us/windows/win32/api/winuser/nf-winuser-getwindowplacement
// https://learn.microsoft.com/en-us/windows/win32/api/winuser/nf-winuser-setwindowplacement
// https://learn.microsoft.com/en-us/windows/win32/api/winuser/nf-winuser-showwindow
// https://learn.microsoft.com/en-us/windows/win32/api/winuser/nf-winuser-clienttoscreen
// https://learn.microsoft.com/en-us/windows/win32/api/winuser/nf-winuser-getclientrect
// https://learn.microsoft.com/en-us/windows/win32/api/winuser/nf-winuser-offsetrect
// Supports flags0 and the reached hide/normal/minimized/maximized/show/restore
// commands. Caller supplies actual viewport geometry and synchronous repaint.
export function createBrowserWindowPlatform(memory){
 const windows=new Map(),fail=n=>{throw Error(`Browser window adapter requires ${n}.`);};
 if(!memory?.bytes)fail('shared native memory');
 const i32=n=>{if(!Number.isInteger(n)||n<-0x80000000||n>0x7fffffff)fail('signed logical coordinate');return n;};
 function rectangle(r){const result={};for(const key of ['left','top','right','bottom'])result[key]=i32(r?.[key]);if(result.right<=result.left||result.bottom<=result.top)fail('positive window rectangle');return result;}
 function data(raw,size){if(nativeRuntimeMemoryFor(raw)!==memory)fail('shared output storage');const b=memory.bytes(raw,0,size);return new DataView(b.buffer,b.byteOffset,b.byteLength);}
 function sync(fn,...args){const value=fn(...args);if(value?.then)fail('synchronous window callbacks');return value;}
 function current(w){return w.showCmd===3?rectangle(sync(w.viewport)):w.normal;}
 function render(w){
  const r=current(w),s=w.element.style;s.position='absolute';s.left=`${r.left}px`;s.top=`${r.top}px`;s.width=`${r.right-r.left}px`;s.height=`${r.bottom-r.top}px`;
  s.display=w.visible&&w.showCmd!==2?w.display:'none';w.element.setAttribute?.('aria-hidden',w.visible&&w.showCmd!==2?'false':'true');
 }
 function bindWindow(hwnd,{element,rect,viewport,repaint,visible=true,showCmd=1,clientInsets=()=>({left:0,top:0,right:0,bottom:0})}={}){
  if(hwnd===null||hwnd===0||hwnd===undefined||windows.has(hwnd))fail('distinct non-NULL window handle');
  if(!element?.style||typeof viewport!=='function'||typeof repaint!=='function'||typeof clientInsets!=='function'||typeof visible!=='boolean'||![1,2,3].includes(showCmd))fail('DOM container, viewport, repaint and initial show state');
  rectangle(sync(viewport));
  const w={element,viewport,repaint,clientInsets,normal:rectangle(rect),visible,showCmd,display:element.style.display==='none'?'':element.style.display??'',dirty:false};
  render(w);windows.set(hwnd,w);return hwnd;
 }
 function getWindowPlacement(hwnd,output){
  const w=windows.get(hwnd);if(!w)return false;const d=data(output,44);if(d.getUint32(0,true)!==44)return false;
  const viewport=rectangle(sync(w.viewport)),words=[44,0,w.showCmd,-1,-1,viewport.left,viewport.top,w.normal.left,w.normal.top,w.normal.right,w.normal.bottom];
  words.forEach((n,i)=>d.setInt32(i*4,n,true));return true;
 }
 function getWindowRect(hwnd,output){
  const w=windows.get(hwnd);if(!w)return false;if(w.showCmd===2)fail('a nonminimized window for GetWindowRect');
  const r=current(w),d=data(output,16);[r.left,r.top,r.right,r.bottom].forEach((n,i)=>d.setInt32(i*4,n,true));return true;
 }
 // Client geometry subtracts actual contained window chrome when present;
 // default owners remain borderless. Canvas backing resolution is independent.
 function client(w){const r=current(w),insets=sync(w.clientInsets);for(const key of['left','top','right','bottom'])if(i32(insets?.[key])<0)fail('nonnegative client insets');return{left:r.left+insets.left,top:r.top+insets.top,width:Math.max(0,r.right-r.left-insets.left-insets.right),height:Math.max(0,r.bottom-r.top-insets.top-insets.bottom)};}
 function geometry(output,names){
  if(nativeRuntimeMemoryFor(output)||output instanceof Uint8Array){const d=data(output,names.length*4);return{get:i=>d.getInt32(i*4,true),set:(i,n)=>d.setInt32(i*4,n,true)};}
  if(!output||typeof output!=='object')fail('POINT or RECT output');
  return{get:i=>i32(output[names[i]]),set:(i,n)=>{output[names[i]]=n;}};
 }
 function clientToScreen(hwnd,output){
  const w=windows.get(hwnd);if(!w)return false;if(w.showCmd===2)fail('a nonminimized window for ClientToScreen');
  const r=client(w),p=geometry(output,['x','y']),x=p.get(0),y=p.get(1);p.set(0,(x+r.left)|0);p.set(1,(y+r.top)|0);return true;
 }
 function getClientRect(hwnd,output){
  const w=windows.get(hwnd);if(!w)return false;if(w.showCmd===2)fail('a nonminimized window for GetClientRect');
  const r=client(w),p=geometry(output,['left','top','right','bottom']);[0,0,r.width|0,r.height|0].forEach((n,i)=>p.set(i,n));return true;
 }
 function offsetRect(output,dx,dy){
  dx=i32(dx);dy=i32(dy);const p=geometry(output,['left','top','right','bottom']),coordinates=[0,1,2,3].map(i=>p.get(i));coordinates.forEach((n,i)=>p.set(i,(n+(i%2?dy:dx))|0));return true;
 }
 function showWindow(hwnd,command){
  const w=windows.get(hwnd);if(!w)return false;if(![0,1,2,3,5,9].includes(command))fail('supported ShowWindow command');
  const previous=w.visible;
  if(command===0)w.visible=false;
  else{w.visible=true;if(command===1||command===9)w.showCmd=1;else if(command!==5)w.showCmd=command;w.dirty=true;}
  render(w);return previous;
 }
 function setWindowPlacement(hwnd,input){
  const w=windows.get(hwnd);if(!w)return false;const d=data(input,44);if(d.getUint32(0,true)!==44)return false;
  if(d.getUint32(4,true)!==0)fail('WINDOWPLACEMENT flags0');const command=d.getUint32(8,true);
  if(![0,1,2,3,5,9].includes(command))fail('supported placement show command');
  const r=rectangle({left:d.getInt32(28,true),top:d.getInt32(32,true),right:d.getInt32(36,true),bottom:d.getInt32(40,true)}),v=rectangle(sync(w.viewport));
  // Keep an entirely displaced restored window reachable inside the owner.
  // Partly visible placement is preserved, matching the original API contract.
  if(r.right<=v.left||r.left>=v.right||r.bottom<=v.top||r.top>=v.bottom){
   const width=r.right-r.left,height=r.bottom-r.top,left=Math.max(v.left,Math.min(r.left,v.right-width)),top=Math.max(v.top,Math.min(r.top,v.bottom-height));
   r.left=i32(left);r.right=i32(left+width);r.top=i32(top);r.bottom=i32(top+height);
  }
  w.normal=r;w.dirty=true;showWindow(hwnd,command);return true;
 }
 function invalidate(hwnd){const w=windows.get(hwnd);if(!w)return false;w.dirty=true;return true;}
 // The browser repaints the owned canvas as a whole after a nonempty dirty
 // client intersection. Reached native calls request no background erasure.
 function invalidateRect(hwnd,rect,erase){const w=windows.get(hwnd);if(!w)return false;if(erase!==0&&erase!==false)fail('non-erasing invalidation');if(rect!==null&&rect!==0){const d=data(rect,16),client={};getClientRect(hwnd,client);if(d.getInt32(8,true)<=Math.max(0,d.getInt32(0,true))||d.getInt32(12,true)<=Math.max(0,d.getInt32(4,true))||d.getInt32(0,true)>=client.right||d.getInt32(4,true)>=client.bottom)return true;}return invalidate(hwnd);}
 function updateWindow(hwnd){const w=windows.get(hwnd);if(!w)return false;if(w.dirty){w.dirty=false;try{sync(w.repaint,hwnd);}catch(error){w.dirty=true;throw error;}}return true;}
 const hostServices={isIconic:hwnd=>windows.get(hwnd)?.showCmd===2,getWindowPlacement,getWindowRect,setWindowPlacement,showWindow,updateWindow,invalidateRect,clientToScreen,getClientRect,offsetRect,
  nativeAreaGetWindowPlacement:getWindowPlacement,nativeAreaGetWindowRect:getWindowRect,nativeAreaSetWindowPlacement:setWindowPlacement,nativeAreaShowWindow:showWindow,nativeAreaUpdateWindow:updateWindow};
 return{bindWindow,unbindWindow:hwnd=>windows.delete(hwnd),invalidate,hostServices};
}
