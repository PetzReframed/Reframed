import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';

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
// Supports flags0/RESTORETOMAXIMIZED and reached hide/normal/minimize/maximize/show/restore
// commands. Caller supplies actual viewport geometry and synchronous repaint.
export function createBrowserWindowPlatform(memory){
 const windows=new Map(),fail=n=>{throw Error(`Browser window adapter requires ${n}.`);};
 if(!memory?.bytes)fail('shared native memory');
 const i32=n=>{if(!Number.isInteger(n)||n<-0x80000000||n>0x7fffffff)fail('signed logical coordinate');return n;};
 function rectangle(r){const result={};for(const key of ['left','top','right','bottom'])result[key]=i32(r?.[key]);if(result.right<=result.left||result.bottom<=result.top)fail('positive window rectangle');return result;}
 function data(raw,size){if(nativeRuntimeMemoryFor(raw)!==memory)fail('shared output storage');const b=memory.bytes(raw,0,size);return new DataView(b.buffer,b.byteOffset,b.byteLength);}
 function sync(fn,...args){const value=fn(...args);if(value?.then)fail('synchronous window callbacks');return value;}
 function current(w){return w.desktopBounds??(w.showCmd===3?(w.maximized??rectangle(sync(w.viewport))):w.normal);}
 function setDesktopBounds(hwnd,bounds){
  const w=windows.get(hwnd),before=placementState(w);
  if(bounds){
   if(!w.desktopPlacement)w.desktopPlacement={normal:w.normal,maximized:w.maximized,showCmd:w.showCmd,restoreToMaximized:w.restoreToMaximized};
   w.desktopBounds=rectangle(bounds);
  }else{
   if(!w.desktopPlacement)return;
   Object.assign(w,w.desktopPlacement);w.desktopPlacement=null;w.desktopBounds=null;
  }
  render(w);notifyPosition(w,before);
  const size=client(w),kind=w.showCmd===3?2:0;
  w.lastSize=`${kind}:${size.width}:${size.height}`;
  w.resized?.(kind,size.width,size.height);
 }
 // A window bound with shownTop is drawn no higher than that row of the workspace, which the page shows from
 // there down (browser-game-area.js); its rectangle, the one the game reads, is unchanged.
 function render(w){
  const r=current(w),s=w.element.style;s.position='absolute';s.left=`${r.left}px`;s.top=`${w.desktopBounds?r.top:Math.max(r.top,w.shownTop)}px`;s.width=`${r.right-r.left}px`;s.height=`${r.bottom-r.top}px`;
  s.display=w.visible&&w.showCmd!==2?w.display:'none';w.element.setAttribute?.('aria-hidden',w.visible&&w.showCmd!==2?'false':'true');
 }
 function bindWindow(hwnd,{element,rect,viewport,repaint,visible=true,showCmd=1,maximizeRectangle,resized,positionChanged,clientInsets=()=>({left:0,top:0,right:0,bottom:0}),shownTop=-Infinity}={}){
  if(hwnd===null||hwnd===0||hwnd===undefined||windows.has(hwnd))fail('distinct non-NULL window handle');
  if(!element?.style||typeof viewport!=='function'||typeof repaint!=='function'||typeof clientInsets!=='function'||typeof visible!=='boolean'||![1,2,3].includes(showCmd))fail('DOM container, viewport, repaint and initial show state');
  rectangle(sync(viewport));
  const w={element,viewport,repaint,clientInsets,maximizeRectangle,resized,positionChanged,lastSize:null,maximized:null,normal:rectangle(rect),visible,showCmd,restoreToMaximized:showCmd===3,shownTop,display:element.style.display==='none'?'':element.style.display??'',dirty:false};
  render(w);windows.set(hwnd,w);return hwnd;
 }
 function getWindowPlacement(hwnd,output){
  const w=windows.get(hwnd);if(!w)return false;const d=data(output,44);if(d.getUint32(0,true)!==44)return false;
  const viewport=rectangle(sync(w.viewport)),words=[44,w.restoreToMaximized?2:0,w.showCmd,-1,-1,viewport.left,viewport.top,w.normal.left,w.normal.top,w.normal.right,w.normal.bottom];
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
  const w=windows.get(hwnd);if(!w)return false;
  // USER32 retains a zero-size client at the minimized window origin, without
  // normal chrome insets. This contained workspace hides that owner in place;
  // it has no desktop icon arrangement or off-screen OS sentinel coordinates.
  const r=w.showCmd===2?w.normal:client(w),p=geometry(output,['x','y']),x=p.get(0),y=p.get(1);p.set(0,(x+r.left)|0);p.set(1,(y+r.top)|0);return true;
 }
 function getClientRect(hwnd,output){
  const w=windows.get(hwnd);if(!w)return false;
  const r=w.showCmd===2?{width:0,height:0}:client(w),p=geometry(output,['left','top','right','bottom']);[0,0,r.width|0,r.height|0].forEach((n,i)=>p.set(i,n));return true;
 }
 function offsetRect(output,dx,dy){
  dx=i32(dx);dy=i32(dy);const p=geometry(output,['left','top','right','bottom']),coordinates=[0,1,2,3].map(i=>p.get(i));coordinates.forEach((n,i)=>p.set(i,(n+(i%2?dy:dx))|0));return true;
 }
 // WM_WINDOWPOSCHANGED follows a change of position, size or show state, before
 // the WM_SIZE that DefWindowProc derives from it. WINDOWPOS flags: NOSIZE 1,
 // NOMOVE 2, NOZORDER 4, SHOWWINDOW 0x40, HIDEWINDOW 0x80.
 const placementState=w=>{const r=current(w);return{visible:w.visible,showCmd:w.showCmd,r};};
 function notifyPosition(w,before){
  if(!w.positionChanged)return;const after=placementState(w),a=after.r,b=before.r;
  if(after.visible===before.visible&&after.showCmd===before.showCmd&&a.left===b.left&&a.top===b.top&&a.right===b.right&&a.bottom===b.bottom)return;
  const flags=4|(a.right-a.left===b.right-b.left&&a.bottom-a.top===b.bottom-b.top?1:0)|(a.left===b.left&&a.top===b.top?2:0)|(after.visible===before.visible?0:after.visible?0x40:0x80);
  sync(w.positionChanged,{x:a.left,y:a.top,cx:a.right-a.left,cy:a.bottom-a.top,flags});
 }
 function showWindow(hwnd,command,before){
  const w=windows.get(hwnd);if(!w)return false;if(![0,1,2,3,5,6,7,9].includes(command))fail('supported ShowWindow command');
  const previous=w.visible;before??=placementState(w);
  if((command===3||(command===9&&w.showCmd===2&&w.restoreToMaximized))&&w.maximizeRectangle)w.maximized=rectangle(sync(w.maximizeRectangle,rectangle(sync(w.viewport))));
  if(command===0)w.visible=false;
  else{
   w.visible=true;
   if(command===2||command===6||command===7){if(w.showCmd!==2)w.restoreToMaximized=w.showCmd===3;w.showCmd=2;}
   else if(command!==5){w.showCmd=command===9?(w.showCmd===2&&w.restoreToMaximized?3:1):command;if(command!==9)w.restoreToMaximized=w.showCmd===3;}
   w.dirty=true;
  }
  render(w);notifyPosition(w,before);
  if(w.resized&&command!==0){const r=w.showCmd===2?{width:0,height:0}:client(w),kind=w.showCmd===2?1:w.showCmd===3?2:0,key=`${kind}:${r.width}:${r.height}`;if(key!==w.lastSize){w.lastSize=key;sync(w.resized,kind,r.width,r.height);}}
  return previous;
 }
 // Reorder only the contained workspace and activate its real DOM owner.
 // Hidden/minimized windows stay hidden; no OS/browser window is moved.
 function bringWindowToTop(hwnd){
  const w=windows.get(hwnd);if(!w)return false;const e=w.element;
  if(typeof e.parentElement?.appendChild!=='function'||typeof e.focus!=='function')fail('attached focusable DOM window');
  e.parentElement.appendChild(e);
  if(w.visible&&w.showCmd!==2&&!e.contains?.(e.ownerDocument?.activeElement)){if(!e.hasAttribute?.('tabindex'))e.tabIndex=-1;e.focus({preventScroll:true});}
  return true;
 }
 function setWindowPlacement(hwnd,input){
  const w=windows.get(hwnd);if(!w)return false;const d=data(input,44);if(d.getUint32(0,true)!==44)return false;
  const flags=d.getUint32(4,true);if(flags!==0&&flags!==2)fail('WINDOWPLACEMENT flags0 or RESTORETOMAXIMIZED');const command=d.getUint32(8,true);
  if(![0,1,2,3,5,6,7,9].includes(command))fail('supported placement show command');
  const r=rectangle({left:d.getInt32(28,true),top:d.getInt32(32,true),right:d.getInt32(36,true),bottom:d.getInt32(40,true)}),v=rectangle(sync(w.viewport));
  // Keep an entirely displaced restored window reachable inside the owner.
  // Partly visible placement is preserved, matching the original API contract.
  if(r.right<=v.left||r.left>=v.right||r.bottom<=v.top||r.top>=v.bottom){
   const width=r.right-r.left,height=r.bottom-r.top,left=Math.max(v.left,Math.min(r.left,v.right-width)),top=Math.max(v.top,Math.min(r.top,v.bottom-height));
   r.left=i32(left);r.right=i32(left+width);r.top=i32(top);r.bottom=i32(top+height);
  }
  const before=placementState(w);w.normal=r;w.dirty=true;showWindow(hwnd,command,before);if((command===2||command===6||command===7)&&flags===2)w.restoreToMaximized=true;return true;
 }
 // SetWindowPos with SWP_NOZORDER and only NOSIZE/NOMOVE/NOACTIVATE: the
 // normal rectangle moves or resizes in place; visibility is unchanged.
 // https://learn.microsoft.com/en-us/windows/win32/api/winuser/nf-winuser-setwindowpos
 function setWindowPos(hwnd,_after,x,y,cx,cy,flags){
  const w=windows.get(hwnd);if(!w)return false;if(!(flags&4)||(flags&~0x17))fail('SetWindowPos NOZORDER with NOSIZE/NOMOVE/NOACTIVATE');
  const r=w.normal,left=flags&2?r.left:i32(x),top=flags&2?r.top:i32(y),width=flags&1?r.right-r.left:i32(cx),height=flags&1?r.bottom-r.top:i32(cy);
  const before=placementState(w);w.normal=rectangle({left,top,right:left+width,bottom:top+height});w.dirty=true;render(w);notifyPosition(w,before);return true;
 }
 function invalidate(hwnd){const w=windows.get(hwnd);if(!w)return false;w.dirty=true;return true;}
 // The browser repaints the owned canvas as a whole after a nonempty dirty
 // client intersection. Reached native calls request no background erasure.
 function invalidateRect(hwnd,rect,erase){const w=windows.get(hwnd);if(!w)return false;if(erase!==0&&erase!==false)fail('non-erasing invalidation');if(rect!==null&&rect!==0){const d=data(rect,16),client={};getClientRect(hwnd,client);if(d.getInt32(8,true)<=Math.max(0,d.getInt32(0,true))||d.getInt32(12,true)<=Math.max(0,d.getInt32(4,true))||d.getInt32(0,true)>=client.right||d.getInt32(4,true)>=client.bottom)return true;}return invalidate(hwnd);}
 function updateWindow(hwnd){const w=windows.get(hwnd);if(!w)return false;if(w.dirty){w.dirty=false;try{sync(w.repaint,hwnd);}catch(error){w.dirty=true;throw error;}}return true;}
 const hostServices={isWindowVisible:hwnd=>windows.get(hwnd)?.visible??false,isIconic:hwnd=>windows.get(hwnd)?.showCmd===2,isZoomed:hwnd=>windows.get(hwnd)?.showCmd===3,getWindowPlacement,getWindowRect,setWindowPlacement,setWindowPos,showWindow,bringWindowToTop,updateWindow,invalidateRect,clientToScreen,getClientRect,offsetRect,
  nativeAreaGetWindowPlacement:getWindowPlacement,nativeAreaGetWindowRect:getWindowRect,nativeAreaSetWindowPlacement:setWindowPlacement,nativeAreaShowWindow:showWindow,nativeAreaUpdateWindow:updateWindow};
 return{bindWindow,unbindWindow:hwnd=>windows.delete(hwnd),setDesktopBounds,invalidate,hostServices};
}
